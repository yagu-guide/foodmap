/* 한줄 후기 — 매장 팝업 맨 아래에 별점(1~5, 필수) + 한줄(2~80자, 필수) 후기를 붙인다.
   common/app.js 다음에 일반 <script src>로 불러온다. 패키지 없이 Supabase REST(PostgREST)를 fetch로 직접 부른다.

   켜지는 조건(하나라도 어긋나면 아무것도 그리지 않음 → 팝업 HTML이 기존과 같다):
     · 아래 SUPABASE_URL·SUPABASE_ANON_KEY 가 채워져 있음 (anon key는 공개용 키. 보안은 DB의 RLS가 맡는다)
     · window.__NO_REVIEWS !== 1   (tests/snapshot.py 가 이 값을 넣어 회귀 기준을 네트워크와 떼어 놓는다)
     · PARK.id 가 DB에서 허용한 구장(daegu·gocheok)
   app.js 와의 연결:
     · 팝업 훅  openPop 끝 → onPopOpen(매장 id, #pop), closePop → onPopClose()
     · window.RV = {ready, badge, sort}  → app.js 가 목록 카드 배지·'별점순' 정렬에 쓴다(꺼져 있으면 ready() false, badge '')
     · 구장 집계를 받거나 바뀌면 window.onReviewStats() 를 불러 app.js 가 목록을 다시 그린다

   표시 기준은 아래 REVIEW_BADGE_MIN_COUNT · REVIEW_LOW_COUNT_MODE 두 상수로만 정한다(카드 배지·별점순·팝업 탭 라벨 공통).
     A안(지금): 1건 이상이면 '★ 4.0 (1)'      → MIN_COUNT 1, LOW_MODE 'hide'
     B안      : 3건 이상만 '★ 4.3 (12)', 1~2건은 '(후기 2)' → MIN_COUNT 3, LOW_MODE 'count'
   평균·건수는 review_stats 뷰(전체 기준)에서만 가져온다 — 최근 20개로 평균을 계산하지 않는다.
   서버에서 온 글은 전부 textContent 로 넣는다(innerHTML 금지). 별점은 1~5 정수만 그린다.

   본인 삭제(B안): 등록할 때 브라우저가 만든 비밀 삭제 키(delete_key, 방문자는 읽을 수 없는 칸)를 함께 보내고,
   localStorage 'fm-review-mine' 에 {id, key, expiresAt(5분)} 만 남긴다. 5분 안에만 그 후기에 '삭제' 버튼이 보이고,
   삭제는 RPC delete_my_review(id, key) — 서버도 id·키 일치 + 작성 5분 이내일 때만 지운다(supabase/reviews.sql 5번). */
(function () {
  'use strict';
  /* ── 설정: Supabase 프로젝트 값 (비어 있으면 기능 꺼짐) ── */
  const SUPABASE_URL = 'https://oetmjiprjqgrlrqhqflc.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_cfwWdExF8i9mOcx2JcMJdA_35QlyAyG';  // 공개용(publishable) 키 — 보안은 RLS가 맡는다
  /* window.FOODMAP_REVIEWS = {url, key} 가 있으면 그 값을 쓴다(로컬 시험용) */
  const CFG = window.FOODMAP_REVIEWS || { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };

  /* ── 별점 표시 기준 (A안 → B안 전환은 이 두 줄만 바꾼다) ── */
  const REVIEW_BADGE_MIN_COUNT = 1;      // 평균 별점을 보여 줄 최소 후기 수 · 별점순 정렬 대상 기준. B안: 3
  const REVIEW_LOW_COUNT_MODE = 'hide';  // 1건 이상이지만 기준 미만일 때: 'hide' 숨김(A안) | 'count' '(후기 2)'(B안)

  const PARKS = ['daegu', 'gocheok'];
  const LIST_N = 20, MIN_LEN = 2, MAX_LEN = 80, TIMEOUT = 4000, COOLDOWN = 30000;
  const LS_KEY = 'fm-review-last';
  const MINE_KEY = 'fm-review-mine', DELETE_WINDOW = 5 * 60 * 1000;   // 본인 삭제 가능 시간(서버 RPC와 같은 5분)
  const LINK = /(https?:\/\/|www\.)/i;

  const park = () => (typeof PARK === 'object' && PARK && PARK.id) || '';
  const off = () => window.__NO_REVIEWS === 1 || !CFG || !CFG.url || !CFG.key ||
    typeof fetch !== 'function' || typeof AbortController !== 'function' || !PARKS.includes(park());

  let cur = null;            // 지금 열린 팝업의 매장 id
  const pending = new Set(); // 진행 중인 요청(팝업 닫힘 시 취소)

  /* ── 네트워크 ── */
  function req(path, opt = {}) {
    const c = new AbortController();
    if (!opt.keep) pending.add(c);   // keep: 팝업을 닫아도 취소하지 않는 요청(구장 집계)
    const t = setTimeout(() => c.abort(), TIMEOUT);
    const headers = Object.assign({ apikey: CFG.key, Authorization: 'Bearer ' + CFG.key }, opt.headers || {});
    const o = Object.assign({}, opt, { headers, signal: c.signal, cache: 'no-store' }); delete o.keep;
    return fetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/' + path, o)
      .then(r => r.ok ? r.json() : r.text().then(x => { throw new Error('HTTP ' + r.status + ' ' + x.slice(0, 200)) }))
      .finally(() => { clearTimeout(t); pending.delete(c) });
  }
  const q = v => encodeURIComponent(v);
  const where = id => `park=eq.${q(park())}&store_id=eq.${q(id)}`;
  const getList = id => req(`reviews?select=id,rating,content,created_at&${where(id)}&order=created_at.desc&limit=${LIST_N}`);
  const getStats = id => req(`review_stats?select=cnt,avg_rating&${where(id)}`);
  const postReview = (id, rating, content, key) => req('reviews?select=id,rating,content,created_at', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ park: park(), store_id: id, rating, content, delete_key: key })
  });

  /* ── 값 검사 (서버 값도 믿지 않는다) ── */
  const okRating = v => Number.isInteger(v) && v >= 1 && v <= 5;
  const clean = s => String(s == null ? '' : s).trim();
  const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

  /* ── 집계 → 표시 판단 (카드 배지·정렬이 이 함수를 거친다) ── */
  function toStat(row) {                       // 서버 행 → {cnt, avg} 또는 null(0건·이상값)
    const cnt = row ? Number(row.cnt) : 0, avg = row ? Number(row.avg_rating) : NaN;
    if (!Number.isInteger(cnt) || cnt <= 0) return null;
    return { cnt, avg: isFinite(avg) && avg >= 1 && avg <= 5 ? avg : NaN };
  }
  const ranked = st => !!st && st.cnt >= REVIEW_BADGE_MIN_COUNT && isFinite(st.avg);
  const n = v => Number(v).toLocaleString('ko-KR');   // 후기 수 천 단위 쉼표(1284 → 1,284)
  function statView(st) {                      // → {kind:'avg'|'count', text, label} 또는 null(숨김)
    if (!st) return null;
    if (ranked(st)) return { kind: 'avg', star: '★ ' + st.avg.toFixed(1), text: ` (${n(st.cnt)})`,
      label: `평균 별점 5점 중 ${st.avg.toFixed(1)}점, 후기 ${n(st.cnt)}개` };
    if (REVIEW_LOW_COUNT_MODE === 'count') return { kind: 'count', star: '', text: `(후기 ${n(st.cnt)})`, label: `후기 ${n(st.cnt)}개` };
    return null;
  }
  /* 목록 카드 배지 HTML — 숫자만 들어가므로 이스케이프 대상 없음. 표시 모양을 바꿀 땐 이 함수만 고친다 */
  function badgeHTML(st) {
    const v = statView(st);
    if (!v) return '';
    return `<i class="rvb rvb-${v.kind}" aria-label="${v.label}">${v.star ? `<b>${v.star}</b>` : ''}${v.text}</i>`;
  }

  /* ── 구장 집계 캐시: 페이지 로드 때 한 번, 내 후기 등록·팝업 집계로 갱신 ── */
  const STATS = new Map();   // store_id → {cnt, avg}
  let statsReady = false;
  function setStat(id, st) {
    const a = STATS.get(id), same = (!a && !st) || (a && st && a.cnt === st.cnt && a.avg === st.avg);
    if (st) STATS.set(id, st); else STATS.delete(id);
    return !same;
  }
  const notify = () => { if (typeof window.onReviewStats === 'function') window.onReviewStats() };
  function loadParkStats() {
    if (off() || navigator.onLine === false) return;
    req(`review_stats?select=store_id,cnt,avg_rating&park=eq.${encodeURIComponent(park())}`, { keep: true }).then(d => {
      if (!Array.isArray(d)) return;
      STATS.clear();
      d.forEach(r => { const st = toStat(r); if (st && typeof r.store_id === 'string') STATS.set(r.store_id, st) });
      statsReady = true; style(); notify();
    }, e => console.warn('[reviews] 구장 집계 실패 — 배지·별점순 숨김', e));
  }
  window.RV = {
    on: () => !off() && navigator.onLine !== false,   // 집계가 올 수 있는 상태(카드 배지 자리 확보용)
    ready: () => statsReady && !off(),
    ranked: id => statsReady && !off() && ranked(STATS.get(id)),   // 별점순 정렬 대상인지(0곳이면 app.js 가 안내 문구를 띄움)
    badge: id => (statsReady && !off()) ? badgeHTML(STATS.get(id)) : '',
    /* 별점순: 기준 이상 매장만 평균 내림차순 → 동점이면 건수 내림차순 → 나머지는 원래 순서 그대로 뒤에 */
    sort: list => {
      const idx = new Map(list.map((s, i) => [s, i]));
      const a = list.filter(s => ranked(STATS.get(s.id))), b = list.filter(s => !ranked(STATS.get(s.id)));
      a.sort((x, y) => { const p = STATS.get(x.id), q = STATS.get(y.id); return q.avg - p.avg || q.cnt - p.cnt || idx.get(x) - idx.get(y) });
      return [...a, ...b];
    }
  };
  function ago(iso) {
    const d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
    if (!isFinite(s)) return '';
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  /* ── 본인 삭제용 기록: [{id, key, expiresAt}] — 만료된 건 읽을 때 지운다 ── */
  function readMine() {
    let a = [];
    try { a = JSON.parse(localStorage.getItem(MINE_KEY)) || [] } catch (_) {}
    const now = Date.now(), live = (Array.isArray(a) ? a : []).filter(x => x && Number.isInteger(x.id) && typeof x.key === 'string' && x.expiresAt > now);
    if (live.length !== a.length) writeMine(live);
    return live;
  }
  function writeMine(a) { try { a.length ? localStorage.setItem(MINE_KEY, JSON.stringify(a)) : localStorage.removeItem(MINE_KEY) } catch (_) {} }
  const findMine = id => readMine().find(x => x.id === id);
  const addMine = (id, key) => writeMine([...readMine().filter(x => x.id !== id), { id, key, expiresAt: Date.now() + DELETE_WINDOW }]);
  const dropMine = id => writeMine(readMine().filter(x => x.id !== id));
  function newKey() {                                    // UUID v4 (crypto.randomUUID 가 없으면 getRandomValues 로)
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  const deleteMine = (id, key) => req('rpc/delete_my_review', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_key: key })
  });

  function last() { try { return JSON.parse(localStorage.getItem(LS_KEY)) || {} } catch (_) { return {} } }
  function setLast(text) { try { localStorage.setItem(LS_KEY, JSON.stringify({ t: Date.now(), text })) } catch (_) {} }
  function clearLast() { try { localStorage.removeItem(LS_KEY) } catch (_) {} }   // 본인 삭제 성공 시: 잘못 쓴 글을 지우고 바로 다시 쓸 수 있게

  /* ── DOM 도우미 ── */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style');
    s.textContent = `
.rvl{padding:0 0 2px}
.rvi{padding:9px 0;border-bottom:1px solid var(--ln);font-size:13.5px;line-height:1.45}
.rvi:last-child{border-bottom:0}
.rvl>.rvi:first-child{padding-top:13px}   /* 폼 구분선 → 첫 후기 글자 14px(줄 간격 1px 포함) = 구분선 위 14px 대칭. 후기끼리 사이는 9px */
.rvi .rvhd{display:flex;align-items:center;gap:8px;min-height:20px}
.rvi .rvst{color:var(--star);letter-spacing:1px;font-size:12px}
.rvi .rvt{color:var(--mu);font-size:11px}
.rvi .rvc{color:var(--tx);word-break:break-word;margin-top:2px}
.rvi .rvdel{margin-left:auto;font:inherit;font-size:11px;color:#d14343;background:none;border:1px solid color-mix(in srgb,#d14343 40%,transparent);border-radius:99px;padding:1px 8px;cursor:pointer}
.rvi .rvdel:disabled{opacity:.5;cursor:default}
.rvm{color:var(--mu);font-size:12.5px;padding:14px 0 10px;margin:0}   /* 빈 목록·불러오기 안내: 좌우 0(본문 선). 폼 구분선 → 글자 14px = 안내 글자 → 구분선 14px(대칭) */
.rvm button{margin-left:6px;font:inherit;font-size:12px;color:var(--accent-tx);background:none;border:1px solid var(--ln);border-radius:99px;padding:2px 10px;cursor:pointer}
.rvf{padding:12px 0;border-bottom:1px solid var(--ln)}   /* 박스 없이 아래 구분선으로만 나눔. 좌우 여백 0 → 라벨·입력창·안내가 탭·목록과 같은 본문 20px 선 */
.rvf .rvstars{display:flex;align-items:center;gap:2px;height:28px;margin:0 0 10px}
.rvf .rvlab{font-size:13px;font-weight:600;color:var(--tx);margin-right:8px}   /* float 없이 별 5개와 한 줄(flex 가운데 정렬) */
.rvf .rvr{position:relative;cursor:pointer;font-size:24px;line-height:28px;height:28px;color:color-mix(in srgb,var(--mu) 45%,var(--cd));padding:0 2px}
.rvf .rvr.on{color:var(--star)}
.rvf .rvr input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.rvf .rvr:has(input:focus-visible){outline:2px solid var(--accent-tx);outline-offset:1px;border-radius:4px}
.rvf .rvrow{display:flex;gap:8px;align-items:stretch}
.rvf .rvin{flex:1;min-width:0;box-sizing:border-box;height:36px;font:inherit;font-size:16px;line-height:20px;color:var(--tx);background:var(--cd);border:1px solid color-mix(in srgb,var(--tx) 18%,var(--ln));border-radius:8px;padding:7px 10px}   /* 테두리는 구분선(--ln)보다 살짝 진하게 → 상자 외곽선이 안내 문구보다 먼저 읽힘. 높이 36px 고정(글꼴 따라 34.3px 등 소수점이 되지 않게) */
.rvf .rvin:focus{outline:2px solid var(--accent-tx);outline-offset:-1px}
.rvf .rvgo{box-sizing:border-box;height:36px;font:inherit;font-size:13px;font-weight:700;border:0;border-radius:8px;padding:0 16px;flex:none;background:var(--accent);color:#fff;cursor:pointer}
.rvf .rvgo:disabled{background:var(--ln);color:var(--mu);cursor:default}   /* 비활성: 무채색(라이트·다크 모두 포인트색과 확실히 구분) */
.rvf .rvhp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.rvf .rvfoot{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--mu);margin-top:8px;min-height:15px}   /* 안내·등록 완료 문구: 폼 박스 안쪽 맨 아래 */
.rvf .rvfoot .bad{color:#d14343}
.rvb{font-style:normal;font-weight:600;color:var(--mu);white-space:nowrap}
.rvb b{display:inline;font-size:inherit;line-height:inherit;color:var(--star);font-weight:700}   /* .lm b{display:block} 등 카드 b 규칙이 배지 안까지 오지 않게 */
.lm b .rvb{font-size:12px;margin-left:6px;vertical-align:1px}
.card>.rvb{display:block;font-size:11px;margin-top:2px;height:14px;line-height:14px}   /* 높이 고정: 집계 전 빈 줄(.rvb-wait)과 실제 배지가 같은 높이라 도착해도 카드가 안 커짐 */
.rvtabs{display:flex;gap:6px;margin-top:10px}
.rvtabs button{flex:1;font:inherit;font-size:13px;font-weight:700;padding:7px 0;border:1px solid var(--ln);border-radius:99px;background:var(--cd);color:var(--mu);cursor:pointer}
.rvtabs button[aria-selected="true"]{background:var(--accent);border-color:var(--accent);color:#fff}
.pb.rvmode>:not(.rv){display:none}
.pb:not(.rvmode)>.rv{display:none}
.pb.rvmode>.rv>.rvf:first-child{margin-top:0;padding-top:0}   /* 탭 아래 구분선 → 첫 내용 = 본문 위 여백 14px(메뉴 탭과 같음) */`;
    document.head.appendChild(s);
  }

  /* ── 그리기 ── */
  function item(r, ui) {
    const d = el('div', 'rvi');
    const st = el('span', 'rvst', stars(r.rating));
    st.setAttribute('role', 'img'); st.setAttribute('aria-label', `5점 중 ${r.rating}점`);
    const t = el('span', 'rvt', ago(r.created_at));
    const hd = el('div', 'rvhd'); hd.append(st, t);                                   // 1행: 별점 · 작성 시간 · (내 글이면) 삭제
    d.append(hd, el('div', 'rvc', clean(r.content)));                                // 2행: 본문(최대 80자, 줄바꿈 허용)
    const mine = ui && findMine(r.id);
    if (mine) hd.append(delButton(r.id, mine, d, ui));
    return d;
  }
  /* 5분 안에만 보이는 '삭제' — 만료되면 저절로 사라진다. 삭제 성공 시 목록에서 빼고 집계를 다시 받아 배지·탭·패널을 맞춘다 */
  function delButton(rid, mine, row, ui) {
    const b = el('button', 'rvdel', '삭제'); b.type = 'button';
    b.setAttribute('aria-label', '내가 쓴 이 후기 삭제 (작성 후 5분 안에만 가능)');
    const tm = setTimeout(() => b.remove(), Math.max(0, mine.expiresAt - Date.now()));
    b.onclick = () => {
      if (!findMine(rid)) { b.remove(); return }
      if (typeof window.confirm === 'function' && !window.confirm('이 후기를 삭제할까요?')) return;
      b.disabled = true; b.textContent = '삭제 중…';
      const id = ui.id;
      deleteMine(rid, mine.key).then(ok => {
        clearTimeout(tm);
        dropMine(rid);
        if (ok === true) clearLast();                                                 // 30초 대기·같은 글 반복 기록을 지운다(서버 도배 방지 트리거는 그대로)
        if (cur !== id || !ui.root.isConnected) { loadStatsQuiet(id); return }
        if (ok === true) {
          row.remove(); fitPad(ui.root.parentElement);
          if (!ui.list.querySelector('.rvi')) message(ui, '아직 후기가 없어요. 첫 후기를 남겨 주세요.');
          ui.check && ui.check('후기를 삭제했어요. 바로 다시 쓸 수 있어요.');            // 등록 버튼 상태를 다시 계산하고 안내를 한 번만 표시
        } else {
          b.remove();
          ui.say && ui.say('삭제할 수 있는 시간(5분)이 지났어요.', true);
        }
        loadStats(ui);
      }, e => {
        console.warn('[reviews] 삭제 실패', e);
        if (!b.isConnected) return;
        b.disabled = false; b.textContent = '삭제';
        ui.say && ui.say('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.', true);
      });
    };
    return b;
  }
  const valid = r => r && typeof r === 'object' && okRating(r.rating) && clean(r.content).length > 0;

  /* 팝업 안 집계 표시는 탭 '후기 (n)' 건수뿐(요약 줄 없음). 평균은 목록 카드 배지에서 보인다 */
  /* 팝업 탭 라벨: '후기 ★4.3 (12)'(평균 표시 기준 이상) · '후기 (n)'. 기준은 statView 와 같은 상수를 따른다 */
  function tabLabel(st) {
    const v = statView(st);
    return v && v.kind === 'avg' ? `후기 ★${st.avg.toFixed(1)} (${n(st.cnt)})` : `후기 (${st ? n(st.cnt) : 0})`;
  }
  function renderStats(ui, st) { ui.tabStat(st) }
  function message(ui, text, retry) {
    ui.list.textContent = '';
    const p = el('p', 'rvm', text);
    if (retry) { const b = el('button', null, '다시 시도'); b.type = 'button'; b.onclick = () => load(ui); p.append(b) }
    ui.list.append(p);
  }
  function renderList(ui, data) {
    ui.list.textContent = '';
    const rows = (Array.isArray(data) ? data : []).filter(valid);
    if (!rows.length) { message(ui, '아직 후기가 없어요. 첫 후기를 남겨 주세요.'); return }
    rows.forEach(r => ui.list.append(item(r, ui)));
  }

  function load(ui) {
    const id = ui.id;
    if (navigator.onLine === false) { message(ui, '오프라인이라 후기를 볼 수 없어요.'); return }
    message(ui, '후기를 불러오는 중…');
    const live = () => cur === id && ui.root.isConnected;
    getList(id).then(d => { if (live()) { renderList(ui, d); fitPad(ui.root.parentElement) } },
      e => { if (live()) { console.warn('[reviews] 목록 실패', e); message(ui, '후기를 불러오지 못했어요.', true) } });
    loadStats(ui);
  }
  /* 팝업이 닫힌 뒤 끝난 삭제: 화면 없이 캐시만 맞춘다 */
  function loadStatsQuiet(id) {
    getStats(id).then(d => { if (statsReady && setStat(id, toStat(Array.isArray(d) ? d[0] : null))) notify() }, () => {});
  }
  function loadStats(ui) {
    const id = ui.id;
    getStats(id).then(d => {
      const st = toStat(Array.isArray(d) ? d[0] : null);
      if (statsReady && setStat(id, st)) notify();                                  // 목록 카드 배지도 맞춘다
      if (cur === id && ui.root.isConnected) renderStats(ui, st);
    },
      e => { if (cur === id && ui.root.isConnected) console.warn('[reviews] 집계 실패', e) });
  }

  /* ── 입력 폼 ── */
  function form(ui) {
    const f = el('form', 'rvf'); f.noValidate = true;
    const fs = el('div', 'rvstars'); fs.setAttribute('role', 'radiogroup');
    const lab = el('span', 'rvlab', '별점'); lab.id = 'rv-lab-' + ui.id; fs.setAttribute('aria-labelledby', lab.id); fs.append(lab);
    const labels = [];
    for (let i = 1; i <= 5; i++) {
      const lb = el('label', 'rvr'); const r = el('input');
      r.type = 'radio'; r.name = 'rv-rating-' + ui.id; r.value = String(i);
      lb.setAttribute('aria-label', `5점 중 ${i}점`);
      lb.append(r, document.createTextNode('★'));
      labels.push(lb); fs.append(lb);
    }
    const hp = el('input', 'rvhp'); hp.type = 'text'; hp.name = 'website'; hp.tabIndex = -1;
    hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true');
    const row = el('div', 'rvrow');
    const inp = el('input', 'rvin'); inp.type = 'text'; inp.maxLength = MAX_LEN; inp.autocomplete = 'off';
    inp.placeholder = '한줄 후기 (2~80자)'; inp.setAttribute('aria-label', '한줄 후기');
    const go = el('button', 'rvgo', '등록'); go.type = 'submit'; go.disabled = true;
    row.append(inp, go);
    const foot = el('div', 'rvfoot'); const msg = el('span', null, '별점을 선택해 주세요'); const cnt = el('span', null, `0/${MAX_LEN}`);
    msg.setAttribute('aria-live', 'polite'); foot.append(msg, cnt);
    f.append(fs, hp, row, foot);

    let busy = false, timer = 0;
    const rating = () => { const c = fs.querySelector('input:checked'); return c ? Number(c.value) : 0 };
    const wait = () => { const l = last(); return l.t ? Math.max(0, COOLDOWN - (Date.now() - l.t)) : 0 };
    const say = (t, bad) => { msg.textContent = t; msg.className = bad ? 'bad' : '' };
    ui.say = say; ui.check = m => { check(); if (m) say(m) };
    function check() {
      const r = rating(), text = clean(inp.value), w = wait();
      labels.forEach((lb, i) => lb.classList.toggle('on', i < r));
      cnt.textContent = `${inp.value.length}/${MAX_LEN}`;
      let hint = '', bad = false;
      if (!r) hint = '별점을 선택해 주세요';
      else if (text.length < MIN_LEN) hint = `한줄 후기를 ${MIN_LEN}자 이상 적어 주세요`;
      else if (LINK.test(text)) { hint = '링크는 남길 수 없어요'; bad = true }
      else if (w > 0) { hint = `${Math.ceil(w / 1000)}초 뒤에 다시 등록할 수 있어요`; clearTimeout(timer); timer = setTimeout(check, Math.min(w, 1000)) }
      if (!busy) say(hint, bad);
      go.disabled = busy || !!hint;
      return !hint;
    }
    fs.addEventListener('change', check);
    inp.addEventListener('input', check);
    f.addEventListener('submit', e => {
      e.preventDefault();
      if (busy || !check()) return;
      const r = rating(), text = clean(inp.value);
      if (!okRating(r) || text.length < MIN_LEN || text.length > MAX_LEN) return;   // 버튼 조작 대비 재확인
      if (hp.value) { inp.value = ''; check(); return }                              // 허니팟: 사람에겐 안 보이는 칸
      if (last().text === text) { say('방금 남긴 후기와 같아요', true); return }
      if (navigator.onLine === false) { say('오프라인이라 등록할 수 없어요', true); return }
      busy = true; go.disabled = true; say('등록하는 중…');
      const id = ui.id, key = newKey();
      postReview(id, r, text, key).then(d => {
        setLast(text);
        busy = false;
        const row0 = Array.isArray(d) ? d[0] : null;
        if (row0 && Number.isInteger(row0.id)) addMine(row0.id, key);                 // 팝업을 닫았어도 5분 안엔 다시 열어 지울 수 있게
        if (cur !== id || !ui.root.isConnected) { loadStatsQuiet(id); return }
        if (valid(row0)) {
          const empty = ui.list.querySelector('.rvm'); if (empty) empty.remove();
          ui.list.prepend(item(row0, ui)); fitPad(ui.root.parentElement);
        }
        fs.querySelectorAll('input').forEach(x => { x.checked = false });
        inp.value = '';
        check(); say('등록했어요. 고마워요!');
        loadStats(ui);                                                                // 건수는 직접 +1 하지 않고 다시 받는다
      }, e => {
        busy = false;
        if (cur !== id || !ui.root.isConnected) return;
        console.warn('[reviews] 등록 실패', e);
        check(); say('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', true);             // 입력값은 그대로 둔다
      });
    });
    check();
    return f;
  }

  /* ── app.js 훅 ── */
  /* 본문 오른쪽 여백: app.js 가 팝업을 열 때 메뉴 탭 기준으로 스크롤바 폭만큼 줄여 둔다(.sb).
     탭을 바꾸거나 목록 길이가 바뀌면 스크롤바 유무가 달라지므로 같은 규칙으로 다시 맞춘다 → 오른쪽 끝선이 헤더·메뉴와 같은 20px */
  function fitPad(pb) {
    if (!pb || !pb.isConnected) return;
    pb.style.paddingRight = '';
    const sw = pb.offsetWidth - pb.clientWidth;
    if (sw > 0) pb.style.paddingRight = Math.max(20 - sw, 8) + 'px';
    pb.classList.toggle('sb', sw > 0);
  }

  window.onPopClose = function () {
    cur = null;
    pending.forEach(c => { try { c.abort() } catch (_) {} });
    pending.clear();
  };
  /* 집계가 올 수 있으면 목록을 한 번 다시 그려 배지 빈 자리를 미리 만든다(app.js 가 이 파일보다 먼저 목록을 그렸으므로).
     이 스크립트는 페이지 끝에서 바로 실행되므로 첫 화면을 그리기 전에 끝난다 */
  if (window.RV.on()) notify();
  loadParkStats();

  window.onPopOpen = function (id, pop) {
    window.onPopClose();
    if (off() || !id || !pop) return;
    const pb = pop.querySelector('.pb');
    if (!pb) return;
    style();
    cur = id;
    const root = el('section', 'rv'); root.id = 'rv-panel'; root.setAttribute('role', 'tabpanel'); root.setAttribute('aria-label', '한줄 후기');
    const list = el('div', 'rvl'); list.setAttribute('aria-live', 'polite');
    /* [메뉴] / [후기 (개수)] 탭 — 위치 뱃지 안내(.chint) 바로 아래. 메뉴·안내문은 그대로 두고 .pb 에 rvmode 로 보이기만 바꾼다 */
    const tabs = el('div', 'rvtabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', '메뉴와 후기');
    const tMenu = el('button', null, '메뉴'), tRv = el('button', null, '후기');
    [tMenu, tRv].forEach((b, i) => { b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === 0)) });
    tRv.setAttribute('aria-controls', 'rv-panel');
    const show = rv => { if (rv && !pb.classList.contains('rvmode')) pb.style.minHeight = Math.min(pb.offsetHeight, 240) + 'px';  // 탭 전환 때 팝업이 덜 출렁이게(최대 240px — 빈 후기 아래 큰 여백 방지)
      pb.classList.toggle('rvmode', rv); tMenu.setAttribute('aria-selected', String(!rv)); tRv.setAttribute('aria-selected', String(rv)); pb.scrollTop = 0; fitPad(pb) };
    tMenu.onclick = () => show(false); tRv.onclick = () => show(true);
    tabs.append(tMenu, tRv);
    const anchor = pop.querySelector('.ph .chint') || pop.querySelector('.ph .chips');
    if (anchor) anchor.after(tabs); else pop.querySelector('.ph') && pop.querySelector('.ph').append(tabs);
    const ui = { id, root, list, tabStat: st => {
      tRv.textContent = tabLabel(st);
      const v = statView(st); tRv.setAttribute('aria-label', v ? '후기, ' + v.label : `후기 ${st ? n(st.cnt) : 0}개`);
    } };
    if (statsReady) ui.tabStat(STATS.get(id) || null);
    root.append(form(ui), list);   // 작성 폼 → 후기 목록 (요약 줄 없음 — 건수는 탭 '후기 (n)')
    pb.append(root);
    load(ui);
  };
})();
