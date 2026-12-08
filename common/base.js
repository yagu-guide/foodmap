/* 공통 유틸 — 루트(구장 선택)와 구장 화면이 함께 쓴다. 다른 스크립트보다 먼저 불러온다.
   페이지에 <div id="toast" class="toast hide"></div> 가 있어야 toast()가 동작한다. */
const $=i=>document.getElementById(i);
let toastT;function toast(m){const t=$('toast');t.textContent=m;t.classList.remove('hide');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hide'),1800)}
