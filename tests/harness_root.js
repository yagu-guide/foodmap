/* 루트(구장 선택) 화면 스냅샷 하네스 — tests/snapshot.py가 페이지 사본에 주입한다.
   마크업 속성(data-p → data-id 등)은 바뀔 수 있으므로, 사용자가 보는 결과
   (버튼 글자·상태 클래스·태그 문구)와 클릭 결과(이동 경로 또는 토스트)를 기록한다. */
(function(){
const g=id=>document.getElementById(id);
const BASE=location.href.replace(/(index\.html)?(\?.*)?$/,'');
let navs=[];
if(window.navigation)navigation.addEventListener('navigate',e=>{navs.push(e.destination.url.replace(BASE,'{ROOT}/'));e.preventDefault()});
function run(){
const R={title:document.title,meta:[...document.querySelectorAll('meta')].map(m=>m.outerHTML),heading:g('s1').querySelector('h1').outerHTML+g('s1').querySelector('.sub').outerHTML};
R.parks=[...g('g9').querySelectorAll('.st')].map(b=>({tagName:b.tagName,className:b.className,text:[...b.children].map(c=>({cls:c.className,text:c.textContent}))}));
R.clicks=[...g('g9').querySelectorAll('.st')].map(b=>{navs=[];g('toast').textContent='';
 /* 버튼 안쪽 글자를 눌러도 동작해야 한다(closest 위임) */
 (b.querySelector('.nm0')||b).dispatchEvent(new MouseEvent('click',{bubbles:true}));
 return {name:b.querySelector('.nm0').textContent,nav:navs.slice(),toast:g('toast').textContent}});
navs=[];g('toast').textContent='';g('g9').dispatchEvent(new MouseEvent('click',{bubbles:true}));R.gridGapClick={nav:navs.slice(),toast:g('toast').textContent};
R.navApi=!!window.navigation;
return R}
function out(R){const p=document.createElement('pre');p.id='__snap';p.textContent=btoa(unescape(encodeURIComponent(JSON.stringify(R))));document.body.appendChild(p)}
addEventListener('load',()=>setTimeout(()=>{let R;try{R=run()}catch(e){R={__error:String(e&&e.stack||e)}}out(R)},300));
})();
