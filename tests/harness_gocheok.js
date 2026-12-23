/* 고척 화면 스냅샷 하네스 — tests/snapshot.py가 페이지 사본의 </body> 앞에 주입한다.
   harness_daegu.js와 같은 절차이고, 경로·탭2 복귀 확인 구역·검색어만 고척 기준이다.
   원본 gocheok/index.html은 건드리지 않는다. 페이지 내부 변수 이름에 기대지 않고
   DOM 조작(클릭·입력)만으로 화면 결과를 수집해, 3~5단계 리팩터링 뒤에도 그대로 쓸 수 있다. */
(function(){
const g=id=>document.getElementById(id);
const BASE=location.href.replace(/gocheok\/(index\.html)?(\?.*)?$/,'');
const navs=[];
if(window.navigation)navigation.addEventListener('navigate',e=>{navs.push(e.destination.url.replace(BASE,'{ROOT}/'));e.preventDefault()});
const selZ=()=>[...document.querySelectorAll('#map .z.sel')].map(x=>x.dataset.z);
const hitZ=()=>[...document.querySelectorAll('#map .z.hit')].map(x=>x.dataset.z).sort();
const onChip=()=>[...document.querySelectorAll('#chips button.on')].map(b=>b.dataset.z);
const toastTxt=()=>g('toast').textContent;
const cardName=c=>(c.querySelector('.nm,.tm b,.lm b')||c).textContent;
const vis=id=>!g(id).classList.contains('hide');
function run(){
const R={};
R.initial={zp:g('zp').innerHTML,all:g('all').innerHTML,tp:g('tp').innerHTML,chips:g('chips').innerHTML,sorts:g('sorts').innerHTML,seg:g('seg').innerHTML,map:g('map').innerHTML,header:document.querySelector('.hd').outerHTML,search:document.querySelector('.sr').outerHTML,title:document.title,meta:[...document.querySelectorAll('meta')].map(m=>m.outerHTML)};

/* 정렬 4종 */
R.sorts={};
g('sorts').querySelectorAll('button').forEach(b=>{b.click();R.sorts[b.dataset.k]={label:b.textContent,active:[...g('sorts').querySelectorAll('button.a')].map(x=>x.dataset.k),all:g('all').innerHTML}});
g('sorts').querySelector('button').click();

/* 구역 패널 (칩 순서대로 선택 → 패널·지도 선택 상태) */
R.zones={};
g('chips').querySelectorAll('button').forEach(b=>{b.click();R.zones[b.dataset.z]={zp:g('zp').innerHTML,sel:selZ(),chipOn:onChip()}});
/* 같은 구역 재클릭 시 선택 해제 */
const last=[...g('chips').querySelectorAll('button')].pop();last.click();
R.zoneToggleOff={sel:selZ(),zp:g('zp').innerHTML};
/* 지도 직접 클릭 */
R.mapClick={};
document.querySelectorAll('#map .z').forEach(z=>{z.dispatchEvent(new MouseEvent('click',{bubbles:true}));R.mapClick[z.dataset.z]=selZ();z.dispatchEvent(new MouseEvent('click',{bubbles:true}))});

/* 인기 급상승 탭 */
const tabBtn=t=>g('seg').querySelector(`button[data-t="${t}"]`);
tabBtn(2).click();
R.trend={tp:g('tp').innerHTML,zpVisible:vis('zp'),tpVisible:vis('tp'),seg:g('seg').innerHTML,rows:[...g('tp').querySelectorAll('.trow')].map(cardName)};
/* 탭2 상태에서 지도 구역 클릭 시 탭1로 복귀 */
document.querySelector('#map .z[data-z="2F_3B"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
R.trendToZone={zpVisible:vis('zp'),tpVisible:vis('tp'),sel:selZ()};
document.querySelector('#map .z[data-z="2F_3B"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
tabBtn(1).click();

/* 검색 */
/* 복합 표기(BBQ, 명랑핫도그 · 피자/스테프핫도그 · BBQ, 브뤼셀프라이)와 별칭(PIZZA, 브리쉘) 포함 */
const Q=['치킨','떡볶이',' 떡볶이 ','BBQ','bbq','명랑핫도그','스테프핫도그','피자','PIZZA','pizza','브뤼셀프라이','브리쉘','매머드','아메리카노','크림새우','핫도그','PHILLY','philly','만두','zzz없는검색어',''];
R.search={};
Q.forEach(q=>{g('q').value=q;g('q').dispatchEvent(new Event('input',{bubbles:true}));R.search[JSON.stringify(q)]={sres:g('sres').innerHTML,hit:hitZ()}});
g('q').value='치킨';g('q').dispatchEvent(new Event('input',{bubbles:true}));g('clr').click();
R.searchClear={q:g('q').value,sres:g('sres').innerHTML,hit:hitZ()};

/* 상세 팝업 — 층수순 목록의 모든 매장 카드 */
g('sorts').querySelector('button[data-k="fl"]').click();
const seen=new Map();
g('all').querySelectorAll('.card').forEach(c=>{const n=cardName(c);if(!seen.has(n))seen.set(n,c)});
R.popups={};
seen.forEach((c,n)=>{
 c.click();
 const P={html:g('pop').innerHTML,bodyLock:document.body.style.overflow,chips:[]};
 const nChips=g('pop').querySelectorAll('.chips button').length;
 g('px').click();P.closedByX=g('pop').innerHTML===''&&document.body.style.overflow==='';
 for(let i=0;i<nChips;i++){c.click();const b=g('pop').querySelectorAll('.chips button')[i];const z=b.dataset.z;b.click();P.chips.push({z,sel:selZ(),toast:toastTxt(),closed:g('pop').innerHTML===''})}
 R.popups[n]=P});
/* 닫기 경로: 배경 클릭 · Esc */
const first=seen.values().next().value;
first.click();g('ov').dispatchEvent(new MouseEvent('click',{bubbles:true}));R.popCloseOverlay=g('pop').innerHTML==='';
first.click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));R.popCloseEsc=g('pop').innerHTML==='';
/* 인기 급상승 행 클릭도 같은 팝업 */
tabBtn(2).click();const tr=g('tp').querySelector('.trow');tr.click();R.trendRowPop=g('pop').innerHTML===R.popups[cardName(tr)].html;g('px').click();tabBtn(1).click();

/* 좌석 찾기 시트 */
g('my').click();
R.sheet={html:g('sheet').innerHTML,bodyLock:document.body.style.overflow};
const seats=[...g('sheet').querySelectorAll('.sbtn')].map(b=>b.dataset.s);
g('sx').click();R.sheet.closedByX=g('sheet').innerHTML==='';
R.seats={};
seats.forEach(s=>{g('my').click();g('sheet').querySelector(`.sbtn[data-s="${s}"]`).click();R.seats[s]={sel:selZ(),toast:toastTxt(),zp:g('zp').innerHTML,closed:g('sheet').innerHTML===''}});

/* 뒤로(← 구장) */
g('back').click();
R.nav=navs.slice();
R.navApi=!!window.navigation;
return R}
function out(R){const p=document.createElement('pre');p.id='__snap';p.textContent=btoa(unescape(encodeURIComponent(JSON.stringify(R))));document.body.appendChild(p)}
addEventListener('load',()=>setTimeout(()=>{let R;try{R=run()}catch(e){R={__error:String(e&&e.stack||e)}}out(R)},300));
})();
