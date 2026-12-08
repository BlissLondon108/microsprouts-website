/* Phone/tablet menu dismissal. Existing navigation handlers remain authoritative. */
(()=>{
 "use strict";
 const toggle=document.getElementById("menu-toggle");
 const root=document.getElementById("hero")||document.querySelector(".interior-head");
 const nav=toggle?.closest(".comp-nav");
 if(!root||!nav||!toggle)return;
 const narrow=window.matchMedia("(max-width: 900px)");
 const close=(focus=false)=>{
  if(!root.classList.contains("menu-open"))return;
  root.classList.remove("menu-open");
  toggle.setAttribute("aria-expanded","false");
  if(focus)toggle.focus();
 };
 document.addEventListener("pointerdown",event=>{
  if(narrow.matches&&(!nav.contains(event.target)||event.target.closest("#open-cart")))close();
 });
 document.addEventListener("keydown",event=>{
  if(narrow.matches&&event.key==="Escape")close(true);
 },true);
 narrow.addEventListener?.("change",()=>close());
})();
