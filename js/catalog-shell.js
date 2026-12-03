/* A lightweight, three-language shell for catalogue and enquiry pages. */
(() => {
'use strict';
const supported=['zh','ru','en'];
let saved;try{saved=localStorage.getItem('yx-language')}catch{}
let language=supported.includes(saved)?saved:'ru';
const L=window.GDCatalogLanguages;
const label=k=>L.patches[language][k]||L.patches.en[k]||k;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(){
 document.documentElement.lang=language==='zh'?'zh-CN':language;
 document.title='GD-STAR — '+label('catalog');
 const detail=location.pathname.endsWith('/product.html');
 document.querySelector('#site-header').innerHTML=window.GDSiteShell.header(language,'products',true);
 document.querySelector('#site-footer').innerHTML=window.GDSiteShell.footer(language,'products',true);
 window.GDSiteShell.translate(language);window.GDSiteShell.bindMenu(language);
 const skip=document.querySelector('.skip-link');if(skip)skip.textContent=label('skip');
 document.querySelector('#store-language').addEventListener('change',e=>{language=e.target.value;try{localStorage.setItem('yx-language',language)}catch{}render();document.querySelectorAll('dialog[open]').forEach(d=>d.close());window.dispatchEvent(new CustomEvent('yx:language',{detail:{language}}));counts();});
 counts();
}
function counts(){
 if(!window.GD)return;
 const cart=document.querySelector('[data-cart-count]');
 if(cart)cart.textContent=window.GD.items('cart').length;
}
window.addEventListener('gd:lists',counts);window.addEventListener('gd:language',counts);window.addEventListener('gd:source',counts);
document.addEventListener('DOMContentLoaded',counts,{once:true});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){const button=document.querySelector('.menu-toggle');if(button?.getAttribute('aria-expanded')==='true')button.click();}});
window.addEventListener('resize',()=>{const button=document.querySelector('.menu-toggle');if(innerWidth>800&&button?.getAttribute('aria-expanded')==='true')button.click();});
render();
})();
