/* 한줄 후기 — 매장 팝업 맨 아래에 별점(1~5, 필수) + 한줄(2~80자, 필수) 후기를 붙인다.
   common/app.js 다음에 일반 <script src>로 불러온다. 패키지 없이 Supabase REST(PostgREST)를 fetch로 직접 부른다.

   켜지는 조건(하나라도 어긋나면 아무것도 그리지 않음 → 팝업 HTML이 기존과 같다):
     · 아래 SUPABASE_URL·SUPABASE_ANON_KEY 가 채워져 있음 (anon key는 공개용 키. 보안은 DB의 RLS가 맡는다)
     · window.__NO_REVIEWS !== 1   (tests/snapshot.py 가 이 값을 넣어 회귀 기준을 네트워크와 떼어 놓는다)
     · PARK.id 가 DB에서 허용한 구장(daegu·gocheok)
   app.js 와의 연결은 훅 두 개뿐: openPop 끝 → onPopOpen(매장 id, #pop), closePop → onPopClose().

   표시 규칙: 소제목 '💬 한줄 후기' 뒤에 평균은 3건 이상일 때만 '★ 4.3 (12)', 1~2건이면 '(2)'만.
   평균·건수는 review_stats 뷰(전체 기준)에서만 가져온다 — 최근 20개로 평균을 계산하지 않는다.
   서버에서 온 글은 전부 textContent 로 넣는다(innerHTML 금지). 별점은 1~5 정수만 그린다. */
(function () {
  'use strict';
  /* ── 설정: Supabase 프로젝트 값 (비어 있으면 기능 꺼짐) ── */
  const SUPABASE_URL = 'https://oetmjiprjqgrlrqhqflc.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_cfwWdExF8i9mOcx2JcMJdA_35QlyAyG';  // 공개용(publishable) 키 — 보안은 RLS가 맡는다
  /* window.FOODMAP_REVIEWS = {url, key} 가 있으면 그 값을 쓴다(로컬 시험용) */
  const CFG = window.FOODMAP_REVIEWS || { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };

  const PARKS = ['daegu', 'gocheok'];
  const LIST_N = 20, MIN_AVG = 3, MIN_LEN = 2, MAX_LEN = 80, TIMEOUT = 4000, COOLDOWN = 30000;
  const LS_KEY = 'fm-review-last';
  const LINK = /(https?:\/\/|www\.)/i;

  const park = () => (typeof PARK === 'object' && PARK && PARK.id) || '';
  const off = () => window.__NO_REVIEWS === 1 || !CFG || !CFG.url || !CFG.key ||
    typeof fetch !== 'function' || typeof AbortController !== 'function' || !PARKS.includes(park());

  let cur = null;            // 지금 열린 팝업의 매장 id
  const pending = new Set(); // 진행 중인 요청(팝업 닫힘 시 취소)

  /* ── 네트워크 ── */
  function req(path, opt = {}) {
    const c = new AbortController();
    pending.add(c);
    const t = setTimeout(() => c.abort(), TIMEOUT);
    const headers = Object.assign({ apikey: CFG.key, Authorization: 'Bearer ' + CFG.key }, opt.headers || {});
    return fetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/' + path, Object.assign({}, opt, { headers, signal: c.signal, cache: 'no-store' }))
      .then(r => r.ok ? r.json() : r.text().then(x => { throw new Error('HTTP ' + r.status + ' ' + x.slice(0, 200)) }))
      .finally(() => { clearTimeout(t); pending.delete(c) });
  }
  const q = v => encodeURIComponent(v);
  const where = id => `park=eq.${q(park())}&store_id=eq.${q(id)}`;
  const getList = id => req(`reviews?select=id,rating,content,created_at&${where(id)}&order=created_at.desc&limit=${LIST_N}`);
  const getStats = id => req(`review_stats?select=cnt,avg_rating&${where(id)}`);
  const postReview = (id, rating, content) => req('reviews?select=id,rating,content,created_at', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ park: park(), store_id: id, rating, content })
  });

  /* ── 값 검사 (서버 값도 믿지 않는다) ── */
  const okRating = v => Number.isInteger(v) && v >= 1 && v <= 5;
  const clean = s => String(s == null ? '' : s).trim();
  const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  function ago(iso) {
    const d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
    if (!isFinite(s)) return '';
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  function last() { try { return JSON.parse(localStorage.getItem(LS_KEY)) || {} } catch (_) { return {} } }
  function setLast(text) { try { localStorage.setItem(LS_KEY, JSON.stringify({ t: Date.now(), text })) } catch (_) {} }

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
.rv .rvh{display:flex;align-items:center;gap:6px}
.rv .rvs{margin-left:auto;font-weight:700;color:var(--tx)}
.rv .rvs b{color:#f5a524;font-weight:700}
.rvl{padding:2px 0}
.rvi{padding:9px 0;border-bottom:1px solid var(--ln);font-size:13.5px;line-height:1.45}
.rvi:last-child{border-bottom:0}
.rvi .rvst{color:#f5a524;letter-spacing:1px;font-size:12px;margin-right:6px}
.rvi .rvc{color:var(--tx);word-break:break-word}
.rvi .rvt{display:block;color:var(--mu);font-size:11px;margin-top:2px}
.rvm{color:var(--mu);font-size:12.5px;padding:10px 0;margin:0}
.rvm button{margin-left:6px;font:inherit;font-size:12px;color:var(--accent-tx);background:none;border:1px solid var(--ln);border-radius:99px;padding:2px 10px;cursor:pointer}
.rvf{padding:10px 0 4px;border-top:1px solid var(--ln);margin-top:4px}
.rvf fieldset{border:0;margin:0 0 6px;padding:0;display:flex;align-items:center;gap:2px}
.rvf legend{float:left;font-size:12px;color:var(--mu);margin-right:8px;padding:0}
.rvf .rvr{position:relative;cursor:pointer;font-size:24px;line-height:1;color:var(--ln);padding:2px}
.rvf .rvr.on{color:#f5a524}
.rvf .rvr input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.rvf .rvr:has(input:focus-visible){outline:2px solid var(--accent-tx);outline-offset:1px;border-radius:4px}
.rvf .rvrow{display:flex;gap:6px;align-items:stretch}
.rvf .rvin{flex:1;min-width:0;font:inherit;font-size:14px;color:var(--tx);background:var(--cd);border:1px solid var(--ln);border-radius:8px;padding:8px 10px}
.rvf .rvin:focus{outline:2px solid var(--accent-tx);outline-offset:-1px}
.rvf .rvgo{font:inherit;font-size:13px;font-weight:700;border:0;border-radius:8px;padding:0 14px;background:var(--accent);color:#fff;cursor:pointer}
.rvf .rvgo:disabled{opacity:.4;cursor:default}
.rvf .rvhp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.rvf .rvfoot{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--mu);margin-top:4px;min-height:15px}
.rvf .rvfoot .bad{color:#d14343}`;
    document.head.appendChild(s);
  }

  /* ── 그리기 ── */
  function item(r) {
    const d = el('div', 'rvi');
    const st = el('span', 'rvst', stars(r.rating));
    st.setAttribute('role', 'img'); st.setAttribute('aria-label', `5점 중 ${r.rating}점`);
    d.append(st, el('span', 'rvc', clean(r.content)), el('span', 'rvt', ago(r.created_at)));
    return d;
  }
  const valid = r => r && typeof r === 'object' && okRating(r.rating) && clean(r.content).length > 0;

  function renderStats(ui, data) {
    ui.stats.textContent = '';
    const row = Array.isArray(data) ? data[0] : null;
    const cnt = row ? Number(row.cnt) : 0;
    const avg = row ? Number(row.avg_rating) : NaN;
    if (!Number.isInteger(cnt) || cnt <= 0) return;
    if (cnt >= MIN_AVG && isFinite(avg) && avg >= 1 && avg <= 5) {
      ui.stats.append(el('b', null, '★ ' + avg.toFixed(1)), document.createTextNode(` (${cnt})`));
      ui.stats.setAttribute('aria-label', `평균 별점 5점 중 ${avg.toFixed(1)}점, 후기 ${cnt}개`);
    } else {
      ui.stats.textContent = `(${cnt})`;
      ui.stats.setAttribute('aria-label', `후기 ${cnt}개`);
    }
  }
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
    rows.forEach(r => ui.list.append(item(r)));
  }

  function load(ui) {
    const id = ui.id;
    if (navigator.onLine === false) { message(ui, '오프라인이라 후기를 볼 수 없어요.'); return }
    message(ui, '후기를 불러오는 중…');
    const live = () => cur === id && ui.root.isConnected;
    getList(id).then(d => { if (live()) renderList(ui, d) },
      e => { if (live()) { console.warn('[reviews] 목록 실패', e); message(ui, '후기를 불러오지 못했어요.', true) } });
    loadStats(ui);
  }
  function loadStats(ui) {
    const id = ui.id;
    getStats(id).then(d => { if (cur === id && ui.root.isConnected) renderStats(ui, d) },
      e => { if (cur === id && ui.root.isConnected) { console.warn('[reviews] 집계 실패', e); ui.stats.textContent = '' } });
  }

  /* ── 입력 폼 ── */
  function form(ui) {
    const f = el('form', 'rvf'); f.noValidate = true;
    const fs = el('fieldset'); fs.append(el('legend', null, '별점'));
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
      const id = ui.id;
      postReview(id, r, text).then(d => {
        setLast(text);
        busy = false;
        if (cur !== id || !ui.root.isConnected) return;
        const row0 = Array.isArray(d) ? d[0] : null;
        if (valid(row0)) {
          const empty = ui.list.querySelector('.rvm'); if (empty) empty.remove();
          ui.list.prepend(item(row0));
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
  window.onPopClose = function () {
    cur = null;
    pending.forEach(c => { try { c.abort() } catch (_) {} });
    pending.clear();
  };
  window.onPopOpen = function (id, pop) {
    window.onPopClose();
    if (off() || !id || !pop) return;
    const pb = pop.querySelector('.pb');
    if (!pb) return;
    style();
    cur = id;
    const root = el('section', 'rv'); root.setAttribute('aria-label', '한줄 후기');
    const head = el('div', 'cat rvh', '💬 한줄 후기'); const stats = el('span', 'rvs'); head.append(stats);
    const list = el('div', 'rvl'); list.setAttribute('aria-live', 'polite');
    const ui = { id, root, stats, list };
    root.append(head, list, form(ui));
    pb.append(root);
    load(ui);
  };
})();
