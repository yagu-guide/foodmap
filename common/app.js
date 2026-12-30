/* 구장 먹거리 지도 공통 로직 — 구장 데이터 파일(PARK · RAW · SAMPLE_TREND)을 먼저 불러온 뒤 실행한다.
   구장마다 다른 값은 모두 데이터 파일에서 읽고, 여기에는 구장 이름·구역 id를 직접 쓰지 않는다. */
if(typeof PARK==='undefined'||typeof RAW==='undefined'||typeof SAMPLE_TREND==='undefined')throw new Error('[app] 구장 데이터(data.js)가 로드되지 않았습니다. <script src> 순서를 확인하세요.');
if(typeof toast!=='function')throw new Error('[app] common/base.js가 로드되지 않았습니다. data.js·app.js보다 먼저 불러오세요.');
/* 구장 문구·메타·지도 전용 스타일을 문서에 적용 (마크업에는 빈 자리만 둔다) */
(function applyPark(){const P=PARK,M=P.map,q=s=>document.querySelector(s);
document.title=P.meta.title;q('meta[property="og:title"]').content=`${P.meta.title} · ${P.name}`;q('meta[property="og:description"]').content=P.meta.description;
q('.pk').textContent=P.name;document.getElementById('q').placeholder=P.text.search;document.getElementById('foot').textContent=(P.text.updated?`${P.text.updated} 갱신 · `:'')+P.text.foot;
const svg=document.getElementById('map');svg.setAttribute('viewBox',M.viewBox);svg.setAttribute('aria-label',M.label);
const css=[...M.zones,...M.badges].filter(z=>z[5]&&z[5].fs).map(z=>`.z[data-z=${z[0]}] text{font-size:${z[5].fs}px}`).join('');
if(css){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}})();
/* 구장 테마: PARK.theme 값으로 base.css 색 토큰만 덮어쓴다. 빠진 값은 base.css 기본값(앱 브랜드 색)을 그대로 쓴다.
   accent 포인트 색 · accentDark 다크 모드 글자·테두리 색(없으면 accent) · chipBg/chipBgDark 칩 배경 · mapSel 선택 구역 · mapDash 점선
   repBg/repTx(+Dark) 팝업 '대표' 뱃지 · ctaBg/ctaTx(+Dark) 팝업 하단 '네이버 블로그 후기 검색' 버튼 (없으면 base.css 기본: 주황 뱃지·네이버 초록 버튼) */
(function applyTheme(){const T=PARK.theme||{},v=(k,x)=>x?`${k}:${x};`:'';
const light=v('--accent',T.accent)+v('--accent-tx',T.accent)+v('--chip-bg',T.chipBg)+v('--map-sel',T.mapSel||T.accent)+v('--map-dash',T.mapDash||T.accent)+v('--rep-bg',T.repBg)+v('--rep-tx',T.repTx)+v('--cta-bg',T.ctaBg)+v('--cta-tx',T.ctaTx);
const dark=v('--accent-tx',T.accentDark||T.accent)+v('--chip-bg',T.chipBgDark)+v('--rep-bg',T.repBgDark)+v('--rep-tx',T.repTxDark)+v('--cta-bg',T.ctaBgDark)+v('--cta-tx',T.ctaTxDark);
let css=light?`:root{${light}}`:'';if(dark)css+=`@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}:root[data-theme="dark"]{${dark}}`;
if(css){const st=document.createElement('style');st.id='park-theme';st.textContent=css;document.head.appendChild(st)}})();
const ZN=Object.fromEntries(Object.entries(PARK.zones).map(([z,o])=>[z,o.name]));
const zid=l=>l.split(':')[0];
const zoneOf=l=>PARK.zones[zid(l)]||{};
const S=RAW.map(([id,n,t,e,p,l,m,f={}])=>({id,n,t,e:e||'🍽️',p,l:l.split(','),m,k:t.split('·')[0],thin:!!f.thin,noTrend:!!f.noTrend,uv:!!f.unverified}));
/* unverified:1 = 메뉴판 캡처가 없는 매장 → 목록·인기 탭·팝업에 짧은 표시 */
const uvTag=s=>s.uv?'<i class="uv">메뉴판 미확인</i>':'';
const SID=new Map(S.map(s=>[s.id,s]));
const byId=id=>SID.get(id);
const has=(s,z)=>s.l.some(l=>zid(l)===z);
const zst=z=>{const o=(PARK.zones[z]||{}).order;return o?o.map(byId).filter(Boolean):S.filter(s=>has(s,z))};
const locTxt=l=>{const[i,x]=l.split(':');return ZN[i]+(x?` (${x})`:'')};
const sh=l=>{const o=zoneOf(l);return o.short||o.name};const isOutL=l=>!!zoneOf(l).outside;
const sumTxt=s=>{const n=s.l.length;const ins=s.l.filter(l=>!isOutL(l)),f0=ins.length?ins[0]:s.l[0];return n==1?sh(s.l[0]):n==2?sh(f0)+' 외 1곳':`총 ${n}곳`};
/* 한줄 후기 별점 배지(common/reviews.js) — 꺼져 있거나 집계가 없으면 '' → 카드 HTML이 기존과 같다 */
const rvB=s=>window.RV?window.RV.badge(s.id):'',
/* 카드·목록 행: 배지가 없거나 아직 집계 전이면 같은 높이의 빈 줄을 둬서, 집계가 늦게 와도 카드·아래 목록이 밀리지 않게 */
rvSlot=s=>rvB(s)||(window.RV&&window.RV.on&&window.RV.on()?'<i class="rvb rvb-wait" aria-hidden="true">&nbsp;</i>':''),rvOn=()=>!!(window.RV&&window.RV.ready());
const card=(s,f,z)=>`<button type="button" class="card" data-id="${s.id}"${z?` data-z="${z}"`:''} aria-haspopup="dialog"><span class="em" aria-hidden="true">${s.e}</span><span class="nm">${s.n.replace('·','·<wbr>')}</span><span class="kd">${s.k}</span>${rvSlot(s)}${f?`<span class="ft">${f}</span>`:''}</button>`;
const grid=a=>`<div class="cg">${a.join('')}</div>`;

/* ===== v2.0 트렌드 (trend.json 자동 연동 · 실패 시 SAMPLE_TREND 폴백) ===== */
/* 샘플 순위 배열 형식 [점수, 증감, hot] → {score, delta, hot} */
Object.keys(SAMPLE_TREND.scores).forEach(k=>{const v=SAMPLE_TREND.scores[k];if(Array.isArray(v))SAMPLE_TREND.scores[k]={score:v[0],delta:v[1],hot:!!v[2]}});
/* 데이터 참조 점검: 잘못된 id는 화면을 바꾸지 않고 콘솔 경고만 남긴다 */
(function validate(){const w=m=>console.warn('[data] '+m);if(SID.size!==S.length)w('중복된 매장 id가 있습니다');
const chk=(where,id)=>{if(!SID.has(id))w(`${where}: 알 수 없는 매장 id '${id}'`)};
const zchk=(where,z)=>{if(!PARK.zones[z])w(`${where}: 알 수 없는 구역 '${z}'`)};
Object.entries(PARK.zones).forEach(([z,o])=>{(o.order||[]).forEach(id=>chk(`zones.${z}.order`,id));
 (o.near||[]).forEach(g=>{(g.zones||[]).forEach(x=>zchk(`zones.${z}.near`,x));(g.stores||[]).forEach(([id,x])=>{chk(`zones.${z}.near`,id);zchk(`zones.${z}.near`,x)})})});
S.forEach(s=>s.l.forEach(l=>zchk('매장 '+s.id,zid(l))));
PARK.floorOrder.forEach(z=>zchk('floorOrder',z));PARK.chipOrder.forEach(z=>zchk('chipOrder',z));
PARK.seats.forEach(([,a])=>a.forEach(([n,z])=>zchk('seats '+n,z)));[...PARK.map.zones,...PARK.map.badges].forEach(([z])=>zchk('map',z));
Object.keys(SAMPLE_TREND.scores).forEach(id=>chk('SAMPLE_TREND',id))})();
/* 트렌드 키 호환: 매장 id 또는 매장 이름 (따옴표 ' ’·공백·대소문자 차이 허용). 우선순위 id > 이름 > 정규화 일치 */
const nk=v=>String(v).normalize('NFC').replace(/[‘’`]/g,"'").replace(/\s+/g,' ').trim().toLowerCase();
let TR=SAMPLE_TREND,TRI={};
function setTrend(d){TR=d;TRI={};const sc=d.scores||{},nm=new Map();Object.keys(sc).forEach(k=>{if(!nm.has(nk(k)))nm.set(nk(k),sc[k])});
S.forEach(s=>{const v=sc[s.id]||sc[s.n]||nm.get(nk(s.id))||nm.get(nk(s.n));if(v)TRI[s.id]=v});
const known=new Set(S.flatMap(s=>[nk(s.id),nk(s.n)])),miss=Object.keys(sc).filter(k=>!known.has(nk(k)));if(miss.length)console.warn('[trend] 매장과 연결되지 않은 키:',miss)}
setTrend(SAMPLE_TREND);
const isEx=s=>s.noTrend;
const tinfo=s=>TRI[s.id]||{};
const tsc=s=>{const v=tinfo(s).score;return typeof v==='number'?v:0};
const byT=(a,b)=>(tsc(b)-tsc(a))||((b.p||0)-(a.p||0))||a.n.localeCompare(b.n,'ko');
function repMenu(s){const x=s.m.find(v=>v[0]==='!')||s.m.find(v=>v[0]!=='#');return x?x.replace(/^!/,'').split('|')[0]:''}
/* 급상승순 목록 아래 순위 기준 안내(기간·갱신일·샘플 여부) */
const trendNote=()=>`<p class="tnote">${TR.periodLabel||''}${TR.updatedAt?` · ${TR.updatedAt} 기준`:''}</p>`;
function refreshTrend(){zonePanel();renderSorts();renderAll()}
function loadTrend(){try{fetch('./trend.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&d.scores&&typeof d.scores==='object'){setTrend(d);refreshTrend()}}).catch(()=>{})}catch(_){}}

/* 좌석 찾기 (v1.2: 저장·핀 없음, 1회성 구역 이동) */
const SEATS=new Map();PARK.seats.forEach(([,a])=>a.forEach(([n,z,s])=>SEATS.set(n,{z,s:s||n})));
/* 좌석 층 ↔ 매장 구역 층: 화면에 보이는 이름에 적힌 층만 읽는다
   (예: 'LEXUS 1층 테이블석' → [1], '외야 지정석 (1·2층 외야)' → [1,2], '2F 1루' → [2], '3층 외야' → [3]). 안 적혀 있으면 [] */
const flOf=t=>{const m=String(t).match(/(\d)(?:·(\d))?층|(\d)F/);return !m?[]:m[3]?[+m[3]]:m[2]?[+m[1],+m[2]]:[+m[1]]};
const flTxt=a=>a.join('·')+'층';
let seatCtx=null;/* 좌석 찾기로 고른 구역일 때만 {n:좌석명, sf:좌석 층, zf:구역 층, z} (층이 다를 때만 채움) */
function pickZone(z,ctx=null){seatCtx=ctx;sc=1;zx=0;zy=0;applyZ();sel=z;paintMap();zonePanel();paintChips()}
function toMap(){const m=document.querySelector('.mapbox');if(m&&typeof m.scrollIntoView==='function')m.scrollIntoView({behavior:(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)?'auto':'smooth',block:'start'})}
function goMap(z,l,name){pickZone(z);focusOn($('zp'));toMap();const pin=!!(l&&name&&showPin(l,name));if(!pin)hidePin();toast(pin?`${name} · ${l.split(':')[1]}`:`🗺️ ${ZN[z]} 위치로 이동했어요`,pin?3000:0)}
/* 좌석 찾기: 구역을 고른 뒤 매장 패널로 부드럽게 내려간다. 좌석 층과 구역 층이 둘 다 이름에 있고 겹치지 않으면
   동선 판단 없이 '다른 층'이라는 사실만 알린다 */
function goSeat(n){const o=SEATS.get(n);if(!o)return;const sf=flOf(n),zf=flOf(ZN[o.z]);const diff=sf.length&&zf.length&&!zf.some(f=>sf.includes(f));
pickZone(o.z,diff?{n,sf,zf,z:o.z}:null);focusOn($('zp'));const p=$('zp');if(p&&typeof p.scrollIntoView==='function')p.scrollIntoView({behavior:(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)?'auto':'smooth',block:'start'});
toast(`${n} → ${ZN[o.z]} 구역이에요${diff?' (다른 층)':''}`)}
/* 팝업·시트가 열려 있는 동안: 뒤 화면 스크롤을 잠그고, 키보드·화면 낭독기도 뒤 화면으로 나가지 않게 inert 로 막는다 */
function syncLock(){const on=!!($('pop').innerHTML||$('sheet').innerHTML);document.body.style.overflow=on?'hidden':'';document.querySelector('.wrap').inert=on;$('totop').inert=on}
/* 포커스: 열 때 창 안으로, 닫을 때 눌렀던 곳으로. 여는 동안 목록이 다시 그려졌으면(후기 집계 갱신) 같은 자리의 같은 매장 카드를 찾는다 */
const focusOn=e=>{if(e)e.focus({preventScroll:true})};
const sameCards=(box,id)=>[...document.querySelectorAll(`#${box} .card`)].filter(c=>c.dataset.id===id);
let popFrom=null;
function markFrom(c){const b=c&&c.closest('#zp,#sres,#all');popFrom=b?{c,box:b.id,id:c.dataset.id,i:sameCards(b.id,c.dataset.id).indexOf(c)}:null}
function backFrom(){const f=popFrom;popFrom=null;if(f)focusOn(f.c.isConnected?f.c:sameCards(f.box,f.id)[f.i])}
/* 닫힘 애니메이션: 실제 내용은 지금처럼 즉시 비우고(포커스·잠금·검사 동작 그대로), 화면에는 클릭되지 않는 복사본을 잠깐 남겨 사라지게 한다 */
function leaveFx(host){const n=host.firstElementChild;if(!n)return;const src=[n,...n.querySelectorAll('*')],c=n.cloneNode(true),dst=[c,...c.querySelectorAll('*')];
dst.forEach(e=>e.removeAttribute('id'));c.classList.add('out');c.setAttribute('aria-hidden','true');c.inert=true;host.after(c);
src.forEach((e,i)=>{if(e.scrollTop&&dst[i])dst[i].scrollTop=e.scrollTop});let gone=false;const rm=()=>{if(!gone){gone=true;c.remove()}};c.addEventListener('animationend',e=>{if(e.target!==c)rm()});setTimeout(rm,400)}
function closePop(){if(!$('pop').innerHTML)return;leaveFx($('pop'));$('pop').innerHTML='';syncLock();backFrom();window.onPopClose&&window.onPopClose();
if(pinFresh){pinFresh=false;redrawPin(false)}}   /* 팝업 뒤에서 새로 찍힌 핀은 팝업이 걷힐 때 등장 애니메이션을 다시 보여 준다 *//* 훅: common/reviews.js(없으면 무시) */
function closeSheet(){const on=!!$('sheet').innerHTML;leaveFx($('sheet'));$('sheet').innerHTML='';syncLock();if(on)focusOn($('my'))}
/* 티켓 아이콘: 헤더 '좌석 찾기' 버튼과 같은 라인 SVG(컬러 이모지 대신) */
const TK='<svg class="tk" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 11v2M13 17v2"/></svg>';
function openSheet(){let h=`<div class="sov" id="sov"><div class="sheet" role="dialog" aria-modal="true" aria-label="좌석 찾기" tabindex="-1"><div class="sht"><b>${TK}좌석 찾기</b><button id="sx" aria-label="닫기">✕</button></div><div class="sbd"><p class="sg">티켓에 적힌 좌석명을 눌러 주세요.</p>`;
PARK.seats.forEach(([g,a])=>{h+=`<div class="sgl">${g}</div><div class="sgrid">${a.map(([n,z])=>`<button class="sbtn" data-s="${n}"><span>${n.replace(/ \(([^)]*)\)/g,' <span class="nw">($1)</span>')}</span><small>${ZN[z]}</small></button>`).join('')}</div>`});
h+=`</div></div></div>`;
$('sheet').innerHTML=h;syncLock();focusOn(document.querySelector('.sheet'));
$('sov').onclick=e=>{if(e.target.id==='sov'){closeSheet();return}const b=e.target.closest('.sbtn');if(b){closeSheet();goSeat(b.dataset.s)}};
$('sx').onclick=closeSheet}
$('my').onclick=openSheet;

/* 1번 화면 */
$('back').onclick=()=>{location.href=(location.protocol==='file:'?'../index.html':'../');};

/* 지도 */
const tx=a=>a.map(([x,y,t])=>`<text x="${x}" y="${y}">${t}</text>`).join('');
function zoneSvg([id,c,shape,t,r,o={}]){
const shp=typeof shape==='string'?`<polygon class="sh" points="${shape}"/>`:`<rect class="sh" x="${shape[0]}" y="${shape[1]}" width="${shape[2]}" height="${shape[3]}" rx="${shape[4]}"/>`;
const nm=ZN[id];/* 구역(이름이 있는 것)만 키보드·화면 낭독기용 버튼으로: Tab 이동 · Enter/Space 선택(아래 keydown) · 선택 상태 aria-pressed(paintMap) */
return `<g class="z ${c}" data-z="${id}"${nm?` tabindex="0" role="button" aria-label="${nm}" aria-pressed="false"`:''}${o.transform?` transform="${o.transform}"`:''}>${shp}${r?`<text transform="translate(${r[0]} ${r[1]}) rotate(-45)" x="0" y="4">${r[2]}</text>`:tx(t)}</g>`}
/* 점선의 stroke 속성은 CSS가 없을 때의 기본값일 뿐, 실제 색은 app.css의 .dash{stroke:var(--map-dash)}가 정한다 */
function mapSvg(M){
return `<defs><clipPath id="gc"><polygon points="${M.field}"/></clipPath></defs>
<polygon points="${M.field}" fill="#9ccb9a"/>
<g clip-path="url(#gc)">${M.fieldDeco}</g>`+M.zones.map(zoneSvg).join('')+M.badges.map(zoneSvg).join('\n')
+(M.dash?`
<polygon class="dash" points="${M.dash.points}" fill="none" stroke="#1428A0" stroke-width="1.6" stroke-dasharray="4 3" pointer-events="none"/>`:'')
+'\n'+M.gates.map(([x,y,t,st])=>`<text class="gt" x="${x}" y="${y}"${st?` style="${st}"`:''}>${t}</text>`).join('')}
$('map').innerHTML=mapSvg(PARK.map);
/* 매장 핀: 통로 자리에 작은 점 + '매장명 · 통로' 캡슐 라벨.
   · 띄우는 때: 매장 팝업을 열 때(openPop — 넘어온 구역, 없으면 매장이 한 구역뿐일 때 그 구역) · 팝업의 위치 칩을 누를 때(goMap)
   · 조건: 구장 지도에 통로 좌표(PARK.map.aisles)가 있고 위치 메모에 'N번 통로'가 있을 때만 — 없으면(대구, 메모 없는 매장) 아무것도 안 함
   · 지우는 때: 핀을 띄울 때와 구역 선택이 달라지면(다른 구역 선택·선택 해제, paintMap). 팝업을 닫는 것만으로는 지우지 않는다
   다크 모드에서 지도 전체에 걸리는 어둡게 필터를 피하려고 지도와 같은 좌표계의 투명한 층(#pinl)을 #mw 안에 겹친다(확대·이동도 함께 따라감) */
const AIS=PARK.map.aisles||null,SVGNS='http://www.w3.org/2000/svg';let pinOn=false,pinSel=null,pinKey='',pinArgs=null,pinSc=1,pinFresh=false;
const reduced=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function polyAt(P,t){const sg=P.slice(1).map((b,i)=>Math.hypot(b[0]-P[i][0],b[1]-P[i][1]));let d=t*sg.reduce((a,b)=>a+b,0);
for(let i=0;i<sg.length;i++){if(d<=sg[i]){const r=sg[i]?d/sg[i]:0;return[P[i][0]+(P[i+1][0]-P[i][0])*r,P[i][1]+(P[i+1][1]-P[i][1])*r]}d-=sg[i]}return P[P.length-1]}
/* 위치 메모 → 그 구역 통로 선 위의 비율(0~1). 통로 번호가 범위를 벗어나거나 메모가 없으면 null */
function aisT(l){if(!AIS||!l)return null;const[z,m]=l.split(':'),a=AIS[z],r=m&&m.match(/(\d+)(?:\s*~\s*(\d+))?번 통로/);if(!a||!r)return null;
const[f,e]=a.n,k1=+r[1],k2=r[2]?+r[2]:k1;if(k1<f||k2>e)return null;
return ((k1+k2)/2-f+.5)/(e-f+1)}
const aisP=z=>AIS[z].path.split(' ').map(q=>q.split(',').map(Number));
function aislePt(l){const t=aisT(l);return t===null?null:polyAt(aisP(l.split(':')[0]),t)}
/* 핀·라벨이 확대 버튼(.zc)과 겹치면 버튼을 반투명하게(누르기는 그대로) — 지도 귀퉁이 핀이 가려지지 않게 */
function pinDim(on){const zc=document.querySelector('.zc');if(zc)zc.classList.toggle('dimz',!!on)}
const ovl=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
function hidePin(now){pinOn=false;pinKey='';pinDim(false);numDim(false);const L=$('pinl');if(!L)return;L.querySelectorAll('.pin').forEach(g=>{if(now||reduced()){g.remove();return}g.classList.add('out');setTimeout(()=>g.remove(),180)})}
function showPin(l,name,pan=true){const pt=aislePt(l);if(!pt){hidePin();return false}   /* 그릴 수 없으면 이전 매장 핀도 지운다(다른 매장 핀이 남아 엉뚱한 곳을 가리키지 않게) */
const key=name+'|'+l;if(pinOn&&pinKey===key){pinSel=sel;return true}   /* 같은 핀이면 다시 그리지 않음(팝업 → 칩 연속 동작에서 깜빡임 방지) */
hidePin(true);
let L=$('pinl');if(!L){L=document.createElementNS(SVGNS,'svg');L.id='pinl';L.setAttribute('viewBox',PARK.map.viewBox);L.setAttribute('aria-hidden','true');
L.innerHTML='<defs><filter id="pinsh" x="-30%" y="-60%" width="160%" height="240%"><feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#000" flood-opacity=".12"/></filter></defs>';$('mw').append(L)}
const VB=PARK.map.viewBox.split(' ').map(Number),[x,y]=pt,memo=l.split(':')[1].replace(/ 사이$/,'');
/* 화면 배율 역보정: 지도가 좁은 화면에서 줄어들어도(390px ≈ 0.61배) 핀 글자는 실제 화면에서 약 11.5px 이상.
   지도 확대(배율 버튼)와는 무관하게 #mw 의 실제 폭(변형 전)으로 잰다. 넓은 화면(배율 ≥ 0.91)에서는 그대로 1배 */
const kk=($('mw').offsetWidth||VB[2])/VB[2],S=Math.max(1,11.5/12.6/kk)/(sc||1);   /* 지도 확대(sc)만큼 줄여 화면 크기 유지 */
const g=document.createElementNS(SVGNS,'g');g.setAttribute('class','pin');g.setAttribute('transform',`translate(${x} ${y})`);
g.innerHTML=`<g class="pin-k" transform="scale(${+S.toFixed(3)})"><g class="pin-l"><path class="pin-lb" filter="url(#pinsh)"/><text class="pin-t" text-anchor="middle"><tspan class="pin-n">${escH(name)}</tspan><tspan class="pin-s"> · ${escH(memo)}</tspan></text></g>`+
`<circle class="pin-r" r="5.5"/><circle class="pin-d" r="5.5"/></g>`;
L.append(g);
/* 라벨: 캡슐 + 아래 가운데 삼각 꼬리(꼬리 끝과 점 사이 화면 3~4px 틈, 점 = 정확한 좌표). 위쪽 여유가 없으면 캡슐을 점 아래로 뒤집는다.
   캡슐 폭은 실제 글자 길이, 지도 밖으로 나가면 캡슐만 좌우로 당기고 꼬리는 좌표(가운데 0)를 계속 가리킨다.
   아래 값은 역보정 전(pin-k 안쪽) 단위 — 지도 좌표로는 S 배 */
const t=g.querySelector('.pin-t');let w=0;try{w=t.getComputedTextLength()}catch(e){}
if(!w)w=(name.length+memo.length+3)*12.5;w+=18;
const h=23,r=h/2,TW=6,TH=7,GAP=12,fitUp=y-S*(GAP+TH+h)>=VB[1]+2,fitDn=y+S*(GAP+TH+h)<=VB[1]+VB[3]-2;
const dLo=(VB[0]+4-x)/S+w/2,dHi=(VB[0]+VB[2]-4-x)/S-w/2,dTail=w/2-r-TW;   /* 지도 안에 들어오는 dx 범위, 꼬리가 캡슐 안에 남는 한계 */
const clampDx=v=>Math.min(dTail,Math.max(-dTail,Math.min(dHi,Math.max(dLo,v))));
let up=fitUp||!fitDn,dx=clampDx(0);
const b=g.querySelector('.pin-lb');
const draw=()=>{const top=up?-GAP-TH-h:GAP+TH,bot=top+h,x0=dx-w/2,x1=dx+w/2,tx=Math.min(x1-r-TW,Math.max(x0+r+TW,0));
b.setAttribute('d',up?`M${x0+r} ${top}H${x1-r}A${r} ${r} 0 0 1 ${x1-r} ${bot}H${tx+TW}L${tx} ${bot+TH}L${tx-TW} ${bot}H${x0+r}A${r} ${r} 0 0 1 ${x0+r} ${top}Z`
 :`M${x0+r} ${top}H${tx-TW}L${tx} ${top-TH}L${tx+TW} ${top}H${x1-r}A${r} ${r} 0 0 1 ${x1-r} ${bot}H${x0+r}A${r} ${r} 0 0 1 ${x0+r} ${top}Z`);
t.setAttribute('x',dx);t.setAttribute('y',top+16);
g.querySelector('.pin-l').style.transformOrigin=`${tx}px ${up?bot+TH:top-TH}px`};
draw();
/* 확대 버튼(.zc) 피하기: 라벨이 버튼에 걸리면 ① 점 아래로 뒤집기(아래에 자리가 있을 때) ② 원래 위·아래 그대로 왼쪽으로 비켜 서기
   ③ 반대쪽으로 뒤집기 ④ 뒤집고 왼쪽으로 비켜 서기 — 처음으로 안 걸리는 자리에서 멈춘다.
   모두 안 되면 처음 자리로 두고 버튼을 반투명하게(pinDimCheck). 점(정확한 좌표)은 절대 옮기지 않는다 */
{const zc=document.querySelector('.zc'),zr=zc&&zc.getBoundingClientRect();
if(zr&&zr.width){const hit=()=>ovl(b.getBoundingClientRect(),zr),u=(b.getScreenCTM()||{a:1}).a||1,dx0=dx,up0=up;
const tryAt=(u2,shift)=>{if(u2?!fitUp:!fitDn)return false;up=u2;dx=dx0;draw();if(shift&&hit()){dx=clampDx(dx0-(b.getBoundingClientRect().right-zr.left+6)/u);draw()}return !hit()};
if(hit()&&!(up0&&tryAt(false,false))&&!tryAt(up0,true)&&!tryAt(!up0,false)&&!tryAt(!up0,true)){up=up0;dx=dx0;draw()}}}
pinArgs=[l,name];pinSc=sc;
pinOn=true;pinSel=sel;pinKey=key;numDim(true);
if(pan)panToPin();   /* 확대 중이면 핀이 화면 밖에 찍히지 않게 핀 쪽으로 이동(pinOn 이 켜진 뒤여야 동작) */
pinDimCheck();
return true}
/* 확대 중일 때 핀이 지도 상자 가운데 오도록 이동(1배면 아무것도 안 함) */
function panToPin(){if(!pinOn||!pinArgs||sc<=1)return;const pt=aislePt(pinArgs[0]);if(!pt)return;const VB=PARK.map.viewBox.split(' ').map(Number),m=$('mw'),W=m.offsetWidth,H=m.offsetHeight,kk=W/VB[2];zx=-((pt[0]-VB[0])*kk-W/2)*sc;zy=-((pt[1]-VB[1])*kk-H/2)*sc;applyZ()}
function pinDimCheck(){const zc=document.querySelector('.zc'),g=$('pinl')&&$('pinl').querySelector('.pin:not(.out)');if(!zc||!g){pinDim(false);return}const r=zc.getBoundingClientRect();pinDim([g.querySelector('.pin-d'),g.querySelector('.pin-lb')].some(e=>e&&ovl(e.getBoundingClientRect(),r)))}
/* 같은 핀을 새 배율로 다시 그림(화면 크기·지도 확대 변경). still = 등장 애니메이션 생략 */
function redrawPin(still){if(!pinOn||!pinArgs)return;const ps=pinSel;pinKey='';showPin(pinArgs[0],pinArgs[1],false);pinSel=ps;if(still&&$('pinl'))$('pinl').querySelectorAll('.pin').forEach(g=>g.classList.add('still'))}
/* ── 구역 매장 번호(통로 좌표가 있는 구장 = 고척) ──
   구역을 고르면 통로 메모가 읽히는 매장마다 카드 순서대로 1, 2, 3… — 지도(#numl)와 구역 패널 카드에 같은 번호.
   통로순 정렬(aisSort)을 켜면 통로 번호 오름차순(메모 없는 매장은 뒤)으로 카드와 번호를 함께 다시 매긴다 */
let aisSort=true;   /* 기본 = 통로순: 지도 숫자가 한쪽 끝에서 다른 쪽 끝으로 1, 2, 3… 이어짐 */
const aisKey=l=>{const r=l&&(l.split(':')[1]||'').match(/(\d+)(?:\s*~\s*(\d+))?번 통로/);return r?(+r[1]+(r[2]?+r[2]:+r[1]))/2:Infinity};
function zoneNums(z){let list=zst(z).map(s=>{const l=s.l.find(x=>zid(x)===z)||'';return{s,l,memo:l.split(':')[1]||'',n:null}});
if(!AIS||!AIS[z])return null;
if(aisSort)list=list.map((o,i)=>[o,i]).sort((a,b)=>aisKey(a[0].l)-aisKey(b[0].l)||a[1]-b[1]).map(a=>a[0]);
let n=0;list.forEach(o=>{if(aisT(o.l)!==null)o.n=++n});return list}
function numDim(on){const L=$('numl');if(L)L.classList.toggle('dim',!!on)}
/* 뱃지 배치: 각 매장의 통로 위치(선 위 거리 s0)에서 시작해, 서로 겹치면 선을 따라 같은 간격으로 벌린다(묶음 단위로 가운데 정렬).
   그다음 확대 버튼에 걸리는 묶음만 선을 따라 조금씩 밀어 피한다(최대 통로 반 칸). 같은 자리 매장은 번호 순서대로 선 진행 방향에 놓인다 */
let numSc=1;
function drawNums(){let L=$('numl');const list=sel&&AIS&&AIS[sel]?zoneNums(sel):null,it=list?list.filter(o=>o.n):[];
document.querySelector('.mapbox').classList.toggle('nums',!!it.length);
if(!it.length){if(L)L.remove();return}
if(!L){L=document.createElementNS(SVGNS,'svg');L.id='numl';L.setAttribute('viewBox',PARK.map.viewBox);L.setAttribute('aria-hidden','true');$('mw').insertBefore(L,$('pinl'))}
L.classList.toggle('dim',pinOn);numSc=sc;
const VB=PARK.map.viewBox.split(' ').map(Number),kk=($('mw').offsetWidth||VB[2])/VB[2],S=Math.max(1,11.5/12.6/kk)/(sc||1),R=10,Rm=R*S,D=2*Rm+3*S;
const P=aisP(sel),sg=P.slice(1).map((b,i)=>Math.hypot(b[0]-P[i][0],b[1]-P[i][1])),T=sg.reduce((a,b)=>a+b,0);
const B=it.map(o=>({n:o.n,s0:aisT(o.l)*T})).sort((a,b)=>a.s0-b.s0||a.n-b.n);
/* 겹침 풀기: 인접 묶음이 겹치면 합치고, 묶음은 원래 위치들의 평균을 가운데로 D 간격 */
let C=B.map(b=>[b]);const lay=c=>{const m=c.reduce((a,b)=>a+b.s0,0)/c.length,len=(c.length-1)*D;let st=m-len/2;if(len>T-2*Rm)st=(T-len)/2;else st=Math.min(T-Rm-len,Math.max(Rm,st));c.forEach((b,i)=>b.s=st+i*D)};   /* 묶음이 선보다 길면 선 가운데에 두고 양 끝을 연장 */
for(let go=true;go;){go=false;C.forEach(lay);for(let i=0;i+1<C.length;i++)if(C[i+1][0].s-C[i][C[i].length-1].s<D-.01){C.splice(i,2,C[i].concat(C[i+1]));go=true;break}}
const ext=(a,b,d)=>{const l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return[a[0]+(a[0]-b[0])/l*d,a[1]+(a[1]-b[1])/l*d]};
const at=s=>s<0?ext(P[0],P[1],-s):s>T?ext(P[P.length-1],P[P.length-2],s-T):polyAt(P,s/T);   /* 선 밖은 끝 구간 방향으로 연장 */
/* 선 위 거리 s에서 off 만큼 선과 수직으로 비킨 점 */
const ptOf=b=>{const[x,y]=at(b.s);if(!b.off)return[x,y];const[a1,a2]=at(b.s-2),[c1,c2]=at(b.s+2),l=Math.hypot(c1-a1,c2-a2)||1;return[x-(c2-a2)/l*b.off,y+(c1-a1)/l*b.off]};
L.innerHTML='';const g=document.createElementNS(SVGNS,'g');L.append(g);
const nodes=B.map(b=>{b.off=0;const e=document.createElementNS(SVGNS,'g');e.setAttribute('class','num');e.innerHTML=`<circle r="${R}"/><text text-anchor="middle" y="4.3">${b.n}</text>`;g.append(e);return e});
const put=()=>B.forEach(b=>{const[x,y]=ptOf(b);b.x=x;b.y=y});put();   /* 좌표만 계산 — 화면에 쓰는 건 맨 끝에 한 번 */
/* 장애물 피하기(화면 좌표로 판정): ① 묶음째 선을 따라 조금 밀기(최대 통로 반 칸) ② 안 되면 걸린 뱃지만 선 옆으로 비키기 */
const obs=[];   /* 장애물은 확대 버튼만 — 선택 구역의 이름 글자는 번호가 있는 동안 숨긴다(CSS .mapbox.nums) */
const zc=document.querySelector('.zc');if(zc){const r=zc.getBoundingClientRect();if(r.width)obs.push(r)}
/* 지도 단위 → 화면 좌표: 번호 층의 화면 사각형을 한 번만 읽어 계산(viewBox 가운데 맞춤·확대 변형 포함) */
const LR=obs.length?L.getBoundingClientRect():null,us=LR?Math.min(LR.width/VB[2],LR.height/VB[3]):1,ox=LR?LR.left+(LR.width-VB[2]*us)/2:0,oy=LR?LR.top+(LR.height-VB[3]*us)/2:0,rp=Rm*us;
const hitB=b=>{if(!LR)return false;const cx=ox+(b.x-VB[0])*us,cy=oy+(b.y-VB[1])*us,r={left:cx-rp,right:cx+rp,top:cy-rp,bottom:cy+rp};return obs.some(o=>ovl(r,o))};
const bad=c=>c.some(hitB);
const aisW=T/(AIS[sel].n[1]-AIS[sel].n[0]+1);
C.forEach((c,ci)=>{if(!bad(c))return;const base=c.map(b=>b.s),lo=ci?C[ci-1][C[ci-1].length-1].s+D:Rm,hi=ci+1<C.length?C[ci+1][0].s-D:T-Rm;
 for(let k=1;k*2*S<=aisW/2;k++){for(const sgn of[1,-1]){const d=sgn*k*2*S;if(base[0]+d<lo||base[base.length-1]+d>hi)continue;c.forEach((b,i)=>b.s=base[i]+d);put();if(!bad(c))return}}
 c.forEach((b,i)=>b.s=base[i]);put()});
const clear=b=>B.every(o=>o===b||Math.hypot(o.x-b.x,o.y-b.y)>=2*Rm+.6*S)&&(()=>{const[x,y]=[b.x,b.y];return x-Rm>=VB[0]&&x+Rm<=VB[0]+VB[2]&&y-Rm>=VB[1]&&y+Rm<=VB[1]+VB[3]})();
/* ② 묶음째 선 옆으로(같은 거리라 줄이 유지됨) → ③ 그래도 걸린 뱃지만 따로 */
C.forEach(c=>{if(!bad(c))return;for(let k=1;k*S<=3.2*Rm;k++){for(const sgn of[1,-1]){c.forEach(b=>b.off=sgn*k*S);put();if(!bad(c)&&c.every(clear))return}}c.forEach(b=>b.off=0);put()});
B.forEach(b=>{if(!hitB(b))return;const o0=b.off;for(let k=1;k*S<=3.2*Rm;k++){for(const sgn of[1,-1]){b.off=o0+sgn*k*S;put();if(!hitB(b)&&clear(b))return}}b.off=o0;put()});
B.forEach((b,i)=>nodes[i].setAttribute('transform',`translate(${b.x} ${b.y}) scale(${+S.toFixed(3)})`))}
{let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{redrawPin(true);if($('numl'))drawNums()},150)})}
$('zp')&&$('zp').addEventListener('click',e=>{const b=e.target.closest('.aisort');if(!b)return;aisSort=!aisSort;zonePanel();toast(aisSort?'통로순으로 정렬했어요':'기본 순서로 돌렸어요');const nb=$('zp').querySelector('.aisort');nb&&nb.focus()});
let sel=null,hitSet=new Set(),mode='fl';
/* 지도 범례(지도 바로 아래): 해당 표시가 지도에 있을 때만(선택 구역 / 검색·추천 칩 결과 구역), 없으면 줄 자체가 사라짐.
   사용 안내는 지도 아래 구역 안내 박스(#zp) 한 곳으로 통합. 지도 아래에 두어 범례가 생겨도 지도가 밀리지 않는다 */
{const h=document.createElement('div');h.id='mh';h.className='mh';
h.innerHTML='<span class="mh-l"><i class="mh-sel" hidden>선택</i><i class="mh-hit" hidden>검색 결과</i></span>';
document.querySelector('.mapbox').after(h)}
/* 데스크톱(1024px 이상) 2단: 지도·범례·구역 칩을 한 묶음(.mapcol)으로 — 왼쪽에 고정(sticky), 나머지는 오른쪽에서 스크롤. 모바일은 스타일 없는 div 라 지금과 같음 */
{const mb=document.querySelector('.mapbox'),mc=document.createElement('div');mc.className='mapcol';mb.before(mc);mc.append(mb,$('mh'),$('chips'))}
function paintLegend(){const h=$('mh');if(!h)return;h.querySelector('.mh-sel').hidden=sel===null;h.querySelector('.mh-hit').hidden=!hitSet.size}
const mb=document.querySelector('.mapbox'),mw=$('mw');let pinRaf=0,numRaf=0,sc=1,zx=0,zy=0,mv=false,pd=0,ps=1,t1=null,m0=null;
function applyZ(){const W=mw.offsetWidth,H=mw.offsetHeight,mx=(sc-1)*W/2,my=(sc-1)*H/2;zx=Math.min(mx,Math.max(-mx,zx));zy=Math.min(my,Math.max(-my,zy));if(sc<=1){zx=0;zy=0}mw.style.transform=`translate(${zx}px,${zy}px) scale(${sc})`;mb.classList.toggle('zoomed',sc>1);$('zl').textContent=sc.toFixed(1)+'x';if(pinOn){if(pinSc!==sc){if(!pinRaf)pinRaf=setTimeout(()=>{pinRaf=0;if(pinOn&&pinSc!==sc)redrawPin(true)},16)}else pinDimCheck()}
if(numSc!==sc&&$('numl')&&!numRaf)numRaf=setTimeout(()=>{numRaf=0;if(numSc!==sc&&$('numl'))drawNums()},16)}   /* 핀치 중 배율이 연달아 바뀌어도 핀은 16ms에 한 번만 다시 그림 */
function setS(v){sc=Math.round(Math.min(2.5,Math.max(1,v))*100)/100;applyZ()}
function selectZone(id){seatCtx=null;sel=sel===id?null:id;paintMap();zonePanel();paintChips()}
/* 칩을 직접 누르면 줄을 움직이지 않는다. 지도·좌석·팝업으로 구역이 바뀌어 칩이 화면 밖에 있을 때만 보일 만큼 옮긴다 */
let chipTap=false;
function paintChips(){const c=$('chips'),pad=14;c.querySelectorAll('button').forEach(b=>{const on=b.dataset.z===sel;b.textContent=ZN[b.dataset.z];b.classList.toggle('on',on);if(on&&!chipTap){const l=b.offsetLeft,r=l+b.offsetWidth;if(l<c.scrollLeft+pad)c.scrollLeft=l-pad;else if(r>c.scrollLeft+c.clientWidth-pad)c.scrollLeft=r-c.clientWidth+pad}})}
/* 지도 클릭: 구역을 누르면 선택(같은 구역 다시 누르면 해제), 구역이 아닌 빈 배경을 누르면 선택 해제.
   탭과 이동을 구분: 핀치·확대 드래그(mv) 중이었거나, 누른 곳과 뗀 곳이 6px 넘게 떨어졌으면 클릭으로 보지 않는다.
   확대·축소 버튼(.zc)은 자체 처리(전파 막음)라 여기 오지 않고, 혹시 와도 버튼·입력 요소는 건너뛴다 */
let pdn=null;mb.addEventListener('pointerdown',e=>{pdn={x:e.clientX,y:e.clientY}},true);
mb.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const g=e.target.closest&&e.target.closest('.z[role="button"]');if(!g)return;e.preventDefault();selectZone(g.dataset.z)});
mb.addEventListener('click',e=>{const tap=!mv&&!(pdn&&Math.hypot(e.clientX-pdn.x,e.clientY-pdn.y)>6);pdn=null;if(!tap)return;
const g=e.target.closest('.z');if(g){selectZone(g.dataset.z);return}
if(e.target.closest('.zc,button,a,input,select,textarea,label'))return;
if(sel!==null)selectZone(sel)});
document.querySelectorAll('.zc button').forEach(b=>{b.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});b.addEventListener('mousedown',e=>e.stopPropagation());b.addEventListener('click',e=>{e.stopPropagation();const k=b.dataset.k;if(k==='+')setS(sc+.5);else if(k==='-')setS(sc-.5);else{sc=1;zx=0;zy=0;applyZ()}if(k!=='r')panToPin()})});   /* 핀이 떠 있으면 확대 버튼은 핀 쪽으로 확대 */
const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
mb.addEventListener('touchstart',e=>{if(e.touches.length===2){pd=dist(e.touches);ps=sc;t1=null}else if(e.touches.length===1)t1={x:e.touches[0].clientX,y:e.touches[0].clientY,zx,zy}},{passive:false});
mb.addEventListener('touchmove',e=>{if(e.touches.length===2){e.preventDefault();mv=true;if(pd)setS(ps*dist(e.touches)/pd)}else if(e.touches.length===1&&sc>1&&t1){e.preventDefault();const dx=e.touches[0].clientX-t1.x,dy=e.touches[0].clientY-t1.y;if(Math.hypot(dx,dy)>6)mv=true;zx=t1.zx+dx;zy=t1.zy+dy;applyZ()}},{passive:false});
const tend=e=>{if(e.touches.length===1){t1={x:e.touches[0].clientX,y:e.touches[0].clientY,zx,zy};pd=0}else if(!e.touches.length){t1=null;pd=0}setTimeout(()=>{mv=false},80)};
mb.addEventListener('touchend',tend,{passive:false});mb.addEventListener('touchcancel',tend,{passive:false});
mb.addEventListener('mousedown',e=>{if(sc>1)m0={x:e.clientX,y:e.clientY,zx,zy}});
addEventListener('mousemove',e=>{if(!m0)return;if(!e.buttons){m0=null;setTimeout(()=>{mv=false},80);return}   /* 창 밖에서 버튼을 놓았거나 포커스를 잃어 mouseup 을 못 받은 경우: 끌기 끝 */
const dx=e.clientX-m0.x,dy=e.clientY-m0.y;if(Math.hypot(dx,dy)>5)mv=true;zx=m0.zx+dx;zy=m0.zy+dy;applyZ()});
addEventListener('mouseup',()=>{if(m0){m0=null;setTimeout(()=>{mv=false},80)}});addEventListener('blur',()=>{if(m0){m0=null;setTimeout(()=>{mv=false},80)}});
addEventListener('resize',applyZ);
function paintMap(){if(pinOn&&pinSel!==sel)hidePin();paintLegend();$('map').querySelectorAll('.z').forEach(g=>{g.classList.toggle('sel',g.dataset.z===sel);if(g.hasAttribute('aria-pressed'))g.setAttribute('aria-pressed',g.dataset.z===sel?'true':'false');g.classList.toggle('hit',hitSet.has(g.dataset.z))});$('map').classList.toggle('fsel',!!PARK.map.dash&&sel===PARK.map.dash.zone)}

/* 패널은 위치 칩·좌석 찾기로 구역을 옮긴 뒤 포커스를 받는다 → 구역 이름을 읽어 준다 */
$('zp').tabIndex=-1;$('zp').setAttribute('role','region');
function zonePanel(){const el=$('zp');el.setAttribute('aria-label',sel?ZN[sel]:'구역 안내');if(!sel){el.innerHTML='<div class="zinfo" style="border-left-color:var(--ln);color:var(--mu)">지도에서 구역을 누르거나 위 <span class="tkw">‘'+TK+'좌석 찾기’</span>로 티켓 좌석명을 골라 보세요.</div>';drawNums();return}
const Z=PARK.zones[sel],zz=Z.info||[];let h=`<h4>${Z.name}</h4><div class="zinfo"><b>${zz[0]}</b>${zz[1]?`<div class="zs2">${zz[1]}</div>`:''}</div>`;
if(seatCtx&&seatCtx.z===sel)h+=`<p class="zseat" title="${seatCtx.n}">${TK}선택한 좌석은 ${flTxt(seatCtx.sf)}, 이 매장 구역은 ${flTxt(seatCtx.zf)}이에요</p>`;
/* 예외 구역: empty = 입점 매장 없음 안내 / near = 자기 매장 아래에 인근 매장 묶음 */
if(Z.empty)h+=`<div class="zinfo" style="border-left-color:#ff7a00">${Z.empty}</div>`;
else if(Z.near){const top=zst(sel);h+=`<h4>${Z.name} 매장 (${top.length})</h4>`+grid(top.map(s=>card(s)))}
else{const nl=zoneNums(sel);
 if(nl){h=h.replace(`<h4>${Z.name}</h4>`,`<div class="zph"><h4>${Z.name}</h4><button type="button" class="aisort" aria-pressed="${aisSort}">${aisSort?'<svg class="ck" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2.4 6.3 4.9 8.7 9.6 3.5"/></svg>':''}통로순 정렬</button></div>`);
  h+=grid(nl.map(o=>card(o.s).replace('aria-haspopup="dialog">',`aria-haspopup="dialog">${o.n?`<span class="cnum" aria-hidden="true">${o.n}</span>`:''}`).replace(/<\/button>$/,`${o.memo?`<span class="ft ais">${escH(o.memo)}</span>`:''}</button>`)))}
 else h+=grid(zst(sel).map(s=>card(s)))}
(Z.near||[]).forEach(g=>{const it=g.stores?g.stores.map(([id,z])=>[byId(id),z]).filter(([s])=>s):g.zones.flatMap(z=>zst(z).map(s=>[s,z]));
h+=`<h4>${g.title}</h4>`+grid(it.map(([s,z])=>card(s,ZN[z])))});
el.innerHTML=h;drawNums()}

/* 검색 */
/* 검색 — 띄어쓰기 무시 · 여러 단어는 모두 일치(AND) · 가격(6,000원·각 3,000원)은 매칭에서 제외.
   어디서 일치했는지로 지도 강조 구역을 정한다:
   매장 이름·종류 → 매장의 모든 구역 / 구역 이름(2F↔2층 별칭 포함)·위치 메모 → 그 구역 /
   메뉴 → 그 메뉴가 들어 있는 소제목의 구역(소제목이 구역 이름이 아니거나 없으면 매장의 모든 구역 = 기존 동작).
   단어마다 구한 구역을 겹쳐(교집합) 남는 구역만 강조하고, 하나도 안 남으면 그 매장은 결과에서 뺀다 */
const norm=v=>String(v).toLowerCase().replace(/'/g,'’').replace(/\s+/g,'');
const noPrice=t=>String(t).replace(/(각\s*)?\d[\d,]*\s*원/g,' ');
const zText=z=>{const n=ZN[z]||'',o=PARK.zones[z]||{};return [n,o.short||'',n.replace(/(\d)F/g,'$1층'),n.replace(/(\d)층/g,'$1F')]};
const jn=a=>a.map(norm).join('|');/* 칸 사이에 | 를 넣어 서로 다른 칸이 붙어 생기는 가짜 일치를 막는다 */
function sIndex(s){if(s._ix)return s._ix;const all=[...new Set(s.l.map(zid))];let cur=all;const items=[];
s.m.forEach(x=>{if(x[0]==='#'){const z=all.find(z=>ZN[z]===x.slice(1));cur=z?[z]:all;return}
const[a,b='',em='',al='']=x.replace(/^!/,'').split('|');items.push([jn([a,noPrice(b),em,al]),cur])});
return s._ix={top:jn([s.n,s.t]),loc:s.l.map(l=>[jn([...zText(zid(l)),l.split(':')[1]||'']),zid(l)]),items,all}}
function sMatch(s,words){const ix=sIndex(s);let zs=null;
for(const w of words){let z;if(ix.top.includes(w))z=ix.all;else{const set=new Set();ix.loc.forEach(([t,zz])=>{if(t.includes(w))set.add(zz)});ix.items.forEach(([t,c])=>{if(t.includes(w))c.forEach(zz=>set.add(zz))});z=[...set]}
zs=zs?zs.filter(x=>z.includes(x)):z;if(!zs.length)return null}
return zs}
/* 검색 결과 구역별 매장 수: 주황 강조 구역의 지도 라벨 끝에 ' (n)' — 검색을 지우면 원래 라벨로 */
let hitN=new Map();
function paintCounts(){$('map').querySelectorAll('.z').forEach(g=>{g.querySelectorAll('tspan.cnt').forEach(t=>t.remove());const n=hitN.get(g.dataset.z),ts=g.querySelectorAll('text');
if(n&&ts.length){const t=document.createElementNS('http://www.w3.org/2000/svg','tspan');t.setAttribute('class','cnt');t.textContent=` (${n})`;ts[ts.length-1].append(t)}})}
const escH=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function search(){syncKw();const words=$('q').value.split(/\s+/).map(norm).filter(Boolean);hitSet=new Set();hitN=new Map();
if(!words.length){$('sres').innerHTML='';paintMap();paintCounts();return}
const r=[],rz=new Map();S.forEach(s=>{const z=sMatch(s,words);if(z){r.push(s);if(z.length===1&&s.l.length>1)rz.set(s,z[0]);z.forEach(x=>{hitSet.add(x);hitN.set(x,(hitN.get(x)||0)+1)})}});
$('sres').innerHTML=`<h4 style="margin-top:4px">검색 결과 (${r.length})</h4>`+(r.length?grid(r.map(s=>card(s,sumTxt(s),rz.get(s)))):emptyHtml());paintMap();paintCounts()}
/* 검색 0건: 무엇을 해 보면 되는지 + 추천어 칩(누르면 바로 그 검색어로) */
function emptyHtml(){const q=$('q').value.trim(),kw=(PARK.kw||[]).filter(k=>k!==q);
return `<div class="empty"><p class="et">‘${escH(q)}’ 검색 결과가 없어요.</p><p class="es">메뉴 이름을 짧게 줄여 보거나(예: ‘새우’, ‘치킨’) 매장 이름으로 찾아보세요.${kw.length?' 이런 검색어는 어때요?':''}</p>`+
(kw.length?`<div class="ekw" role="group" aria-label="추천 검색어">${kw.map(k=>`<button type="button" data-kw="${escH(k)}">${escH(k)}</button>`).join('')}</div>`:'')+'</div>'}
$('sres').addEventListener('click',e=>{const b=e.target.closest('.ekw button');if(!b)return;$('q').value=b.dataset.kw;search()});
$('q').oninput=search;$('clr').onclick=()=>{$('q').value='';search();$('q').focus()};
/* 추천 키워드 칩: PARK.kw 를 검색창 줄(.sr) 바로 아래 가로 칩으로. 누르면 그 키워드로 검색, 켜진 칩을 다시 누르면 검색어 해제.
   검색어가 칩 키워드와 정확히 같을 때만 그 칩이 켜진다(직접 입력해도 같이 켜짐) */
const KW=PARK.kw||[];
if(KW.length){const box=document.createElement('div');box.id='kw';box.className='kw';box.setAttribute('role','group');box.setAttribute('aria-label','추천 검색어');
box.innerHTML=KW.map(k=>`<button type="button" data-kw="${k}" aria-pressed="false">${k}</button>`).join('');
document.querySelector('.sr').after(box);
box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const q=$('q');q.value=q.value.trim()===b.dataset.kw?'':b.dataset.kw;search()}}
/* 가로 스크롤 칩 페이드: 오른쪽에 더 볼 칩이 있을 때만 .fade */
function fadeEdge(el){if(!el)return;const f=()=>el.classList.toggle('fade',el.scrollWidth-el.clientWidth-el.scrollLeft>2);el.addEventListener('scroll',f,{passive:true});addEventListener('resize',f);addEventListener('load',f);f();setTimeout(f,0);return f}   /* 칩이 나중에 그려지는 경우를 위해 한 번 더 */
const kwFade=fadeEdge($('kw')),qcFade=fadeEdge($('chips'));
function syncKw(){const v=$('q').value.trim();document.querySelectorAll('#kw button').forEach(b=>{const on=b.dataset.kw===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}

/* 전체 매장 — 가로형 줄 목록. 구역(또는 종류)별로 흰 박스 하나에 모은다.
   lrow(매장, 위치 요약, 종류 뱃지 표시 여부): 아이콘 · 이름/대표 메뉴 · 종류 뱃지 · ›   (.card 라 누르면 상세 팝업) */
const lrow=(s,f,kd,z)=>{const r=repMenu(s),sub=r&&f?`${r} · <em>${f}</em>`:r||(f?`<em>${f}</em>`:'');return `<button type="button" class="card lrow" data-id="${s.id}"${z?` data-z="${z}"`:''} aria-haspopup="dialog"><span class="em" aria-hidden="true">${s.e}</span><span class="lm"><b>${s.n}${rvSlot(s)}</b>${sub||s.uv?`<span>${uvTag(s)}${sub}</span>`:''}</span>${kd?`<span class="lk">${s.k}</span>`:''}<i class="la" aria-hidden="true">›</i></button>`};
const list=a=>`<div class="lg">${a.join('')}</div>`;
const SORTS=[['fl','층수순'],['hot','🔥 급상승순'],['ko','가나다순'],['kd','음식 종류별'],['rv','별점순']];/* 별점순: 구장 후기 집계를 받았을 때만(reviews.js) */
/* 급상승순은 실데이터(trend.json: 샘플 아님 + 점수 있음)가 있을 때만 보인다.
   샘플(대구)·빈 점수(고척)면 버튼을 숨겨 임시 순위가 실제 순위처럼 보이지 않게 하고, 보던 중이면 층수순으로 돌린다 */
const hasTrend=()=>!TR.isSample&&Object.keys(TR.scores||{}).length>0;
/* 늦게 생기는 버튼(🔥 급상승순·별점순)은 도착한 순서대로 맨 뒤에 붙여, 이미 보이는 버튼 자리를 밀지 않는다 */
const LATE=[];
function renderSorts(){if(mode==='hot'&&!hasTrend()||mode==='rv'&&!rvOn())mode='fl';const on=k=>k==='hot'?hasTrend():k==='rv'?rvOn():true;
['hot','rv'].forEach(k=>{if(on(k)&&!LATE.includes(k))LATE.push(k)});const keys=[...SORTS.map(([k])=>k).filter(k=>k!=='hot'&&k!=='rv'),...LATE.filter(on)],T=Object.fromEntries(SORTS);
$('sorts').innerHTML=keys.map(k=>`<button data-k="${k}">${T[k]}</button>`).join('')}
renderSorts();
$('sorts').onclick=e=>{const b=e.target.closest('button');if(b){mode=b.dataset.k;renderAll()}};
function renderAll(){$('sorts').querySelectorAll('button').forEach(b=>b.classList.toggle('a',b.dataset.k===mode));
const c=s=>lrow(s,sumTxt(s),1);const SL=S;let h='';
if(mode==='fl')PARK.floorOrder.forEach(z=>{const a=zst(z);if(!a.length)return;h+=`<h4>${ZN[z]} (${a.length})</h4>${list(a.map(s=>lrow(s,'',1,z)))}`});
else if(mode==='ko')h=list([...SL].sort((x,y)=>x.n.localeCompare(y.n,'ko')).map(c));
else if(mode==='rv')h=(SL.some(s=>window.RV.ranked(s.id))?'':'<p class="rvnote">아직 등록된 별점이 없어 기본 순서로 보여 줘요.</p>')+list(window.RV.sort(SL).map(c));
else if(mode==='hot'){const a=SL.filter(s=>!isEx(s)).sort(byT),b=SL.filter(isEx).sort((x,y)=>x.n.localeCompare(y.n,'ko'));h=list([...a,...b].map(c))+trendNote()}
else{const ks=[...new Set(SL.map(s=>s.k))].sort((x,y)=>x.localeCompare(y,'ko'));ks.forEach(k=>{const a=SL.filter(s=>s.k===k);h+=`<h4>${k} (${a.length})</h4>${list(a.map(s=>lrow(s,sumTxt(s),0)))}`})}
$('all').innerHTML=h}
/* 한줄 후기 구장 집계를 받거나 바뀌면 reviews.js 가 부른다 → 배지·별점순 버튼을 다시 그린다 */
window.onReviewStats=()=>{refreshTrend();if($('q').value.trim())search()};

/* 상세 팝업 */
/* 구역 패널(#zp) 카드에서 열면 지금 고른 구역을 넘긴다(지도 구역 선택·구역 칩·좌석 찾기 모두 이 패널을 거친다) */
document.addEventListener('click',e=>{const c=e.target.closest('.card');if(c){markFrom(c);openPop(c.dataset.id,c.closest('#zp')?sel:(c.dataset.z||null))}});
/* 현재 구역 우선: 소제목이 그 구역 이름과 같은 묶음을 맨 위로 올리고 '현재 구역' 표시. 다른 층 묶음은 원래 순서로 아래에.
   구역 정보가 없거나, 소제목 앞에 공통 메뉴가 있거나, 그 구역 소제목이 없으면(대구 '시그니처 푸드' 등) 원래 순서 그대로 */
function zoneFirst(m,z){const h='#'+(ZN[z]||'');if(!z||!m.length||m[0][0]!=='#'||!m.includes(h))return{m,cur:null};
const g=[];m.forEach(x=>{if(x[0]==='#')g.push([x]);else g[g.length-1].push(x)});const i=g.findIndex(a=>a[0]===h);
return{m:[g[i],...g.filter((_,k)=>k!==i)].flat(),cur:h}}
function openPop(id,z){const s=byId(id);if(!s)return;let body='';const zf=zoneFirst(s.m,z);
{const pl=z?s.l.find(l=>zid(l)===z):s.l.length===1?s.l[0]:null,was=pinKey;if(!(pl&&showPin(pl,s.n)))hidePin();else if(pinKey!==was)pinFresh=true}   /* 팝업 뒤 지도에 바로 핀(조건은 위 '매장 핀' 설명) */
zf.m.forEach(x=>{if(x[0]==='#'){body+=x===zf.cur?`<div class="cat cur">${x.slice(1)}<i>현재 구역</i></div>`:`<div class="cat">${x.slice(1)}</div>`;return}
const r=x[0]==='!',[a,b,em]=x.replace(/^!/,'').split('|');
body+=`<div class="mr"><div class="ml"><b>${a}</b>${r?'<i class="rep">대표</i>':''}${b?`<p>${b}</p>`:''}</div><div class="me">${em}</div></div>`});
const thin=s.thin;
document.body.style.overflow='hidden';
$('pop').innerHTML=`<div class="ov" id="ov"><div class="pop" role="dialog" aria-modal="true" aria-labelledby="popT" tabindex="-1"><div class="ph"><button class="x" id="px" aria-label="닫기">✕</button><h3 id="popT">${s.e} ${s.n}</h3><div class="t">${s.t}${s.uv?` ${uvTag(s)}`:''}</div><div class="chips">${s.l.map(l=>`<button data-z="${l.split(':')[0]}" data-l="${l}">${locTxt(l)} ↗</button>`).join('')}</div><p class="chint">위치를 누르면 지도에서 바로 확인할 수 있어요.</p></div>
<div class="pb">${body}<div class="note">※ 가격 및 세부 사이드·토핑 구성은 구장 현장 메뉴판 기준입니다.${thin?'<br>세부 메뉴는 아래 ‘네이버 블로그 후기 검색’으로 확인해 보세요.':''}</div></div>
<div class="pf"><button id="nv">네이버 블로그 후기 검색</button></div></div></div>`;
/* 늘 보이는 스크롤바(데스크톱 마우스 환경)면 그 폭만큼 오른쪽 여백을 줄여 아이콘 박스 오른쪽 끝을 왼쪽 여백(20px)과 맞추고, 소제목 바가 스크롤바에 붙지 않게 표시(.sb) */
{const pb=document.querySelector('#pop .pb'),sw=pb.offsetWidth-pb.clientWidth;if(sw>0){pb.style.paddingRight=Math.max(20-sw,8)+'px';pb.classList.add('sb')}}
syncLock();focusOn(document.querySelector('#pop .pop'));
window.onPopOpen&&window.onPopOpen(s.id,$('pop'));/* 훅: 한줄 후기(common/reviews.js) — 꺼져 있으면 팝업 HTML을 건드리지 않는다 */
const close=closePop;
$('ov').onclick=e=>{if(e.target.id==='ov')close()};$('px').onclick=close;
$('pop').querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{close();goMap(b.dataset.z,b.dataset.l,s.n)});
$('nv').onclick=()=>{const q=PARK.text.naverPrefix+' '+s.n;let w=null;
try{w=window.open('https://search.naver.com/search.naver?ssc=tab.blog.all&query='+encodeURIComponent(q),'_blank')}catch(_){}
if(w){try{w.opener=null}catch(_){}}
else{try{navigator.clipboard.writeText(q)}catch(_){}toast('새 창이 막혀 검색어를 복사했어요. 네이버에 붙여넣어 보세요: '+q)}}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePop();closeSheet()}});
/* 휴대폰 키보드의 '검색' 키: 결과는 입력하는 대로 이미 나오므로 키보드만 내려 결과를 가리지 않게 */
$('q').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)$('q').blur()});
$('chips').innerHTML=PARK.chipOrder.map(z=>`<button data-z="${z}">${ZN[z]}</button>`).join('');
$('chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;chipTap=true;try{selectZone(b.dataset.z)}finally{chipTap=false}};
zonePanel();renderAll();paintMap();loadTrend();
/* ↑ 지도 버튼: 2번 화면에서 지도가 화면 위로 벗어났을 때만 표시 */
let ttq=0;
function updTop(){ttq=0;const s2=$('s2'),m=document.querySelector('.mapbox');let on=false;if(s2&&!s2.classList.contains('hide')&&m){const r=m.getBoundingClientRect();on=r.height>0&&r.bottom<0}$('totop').classList.toggle('show',on)}
const reqTop=()=>{if(!ttq)ttq=requestAnimationFrame(updTop)};
addEventListener('scroll',reqTop,{passive:true});addEventListener('resize',reqTop);document.addEventListener('click',reqTop);
$('totop').onclick=toMap;
