/* 공통 유틸 — 루트(구장 선택)와 구장 화면이 함께 쓴다. 다른 스크립트보다 먼저 불러온다.
   페이지에 <div id="toast" class="toast hide"></div> 가 있어야 toast()가 동작한다. */
const $=i=>document.getElementById(i);
/* 토스트: 처음엔 hide(display:none) 로 숨겨 두고, 보일 땐 .on 을 붙였다 떼어 부드럽게 나타나고 사라지게 한다 */
let toastT;function toast(m,ms){const t=$('toast');t.textContent=m;if(t.classList.contains('hide')){t.classList.remove('hide');void t.offsetWidth}t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms||1800)}
/* iOS 사파리는 터치 리스너가 있어야 :active(누름 표시)가 켜진다 */
document.addEventListener('touchstart',()=>{},{passive:true});
