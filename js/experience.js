/* Original local interactions: cinematic history, browsable source material. */
(() => {
  'use strict';

  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const root=document.documentElement, reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches||root.classList.contains('motion-paused');
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const dictionary=()=>window.YX_CONTENT[root.lang.startsWith('zh')?'zh':root.lang==='en'?'en':'ru'];
  const history=$('#heritage'), track=$('.heritage-track'), cards=$$('[data-history-card]'), windowEl=$('.heritage-window');
  const historyButtons=$$('[data-history-step]');
  let smooth=0,target=0,frame=0,visible=false,previous=0;
  function historyProgress(){
    if(!history||innerWidth<=800||paused)return;
    const r=history.getBoundingClientRect();
    target=clamp(-r.top/Math.max(1,history.offsetHeight-innerHeight));
    if(visible&&!frame)frame=requestAnimationFrame(paintHistory);
  }
  function setHistoryButtons(i){historyButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))}
  function paintHistory(now){
    frame=0;if(!visible||paused||innerWidth<=800)return;
    const dt=Math.min(50,previous?now-previous:16);previous=now;
    smooth+=(target-smooth)*(1-Math.exp(-dt/100));
    const cardWidth=cards[0].offsetWidth+30;
    track.style.transform=`translate3d(${-smooth*cardWidth*(cards.length-1)}px,0,0)`;
    cards.forEach((card,i)=>{
      const distance=i-smooth*(cards.length-1);
      card.style.setProperty('--card-angle',`${clamp(distance,-1,1)*-10}deg`);
      card.style.setProperty('--image-drift',`${clamp(distance,-1,1)*-3}%`);
    });
    history.style.setProperty('--history-progress',String(Math.max(.01,smooth)));
    setHistoryButtons(Math.round(smooth*(cards.length-1)));
    if(Math.abs(target-smooth)>.0002)frame=requestAnimationFrame(paintHistory);
  }
  if(history)new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)historyProgress();else{cancelAnimationFrame(frame);frame=0}},{rootMargin:'100px'}).observe(history);
  historyButtons.forEach((button,i)=>button.addEventListener('click',()=>{
    if(innerWidth<=800){windowEl.scrollTo({left:cards[i].offsetLeft-cards[0].offsetLeft,behavior:paused?'instant':'smooth'});setHistoryButtons(i)}
    else if(!paused){window.scrollTo({top:scrollY+history.getBoundingClientRect().top+i/(cards.length-1)*(history.offsetHeight-innerHeight)+1,behavior:'smooth'})}
  }));
  windowEl?.addEventListener('scroll',()=>{if(innerWidth<=800)setHistoryButtons(Math.round(windowEl.scrollLeft/(cards[0].offsetWidth+18)))},{passive:true});
  addEventListener('scroll',historyProgress,{passive:true});addEventListener('resize',historyProgress);
  // Vehicle filtering leaves a readable, ordinary list if scripting is unavailable.
  $$('[data-brand-filter]').forEach(button=>button.addEventListener('click',()=>{
    const chosen=button.dataset.brandFilter;
    $$('[data-brand-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    $$('[data-brand-group]').forEach(item=>{item.hidden=chosen!=='all'&&item.dataset.brandGroup!==chosen});
  }));
  // Semantic tabs: full keyboard support, translated content stays in the DOM.
  const tabs=$$('[data-lab-tab]');
  function selectLab(index,focus=false){tabs.forEach((b,i)=>{b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;$('#lab-panel-'+i).hidden=i!==index});if(focus)tabs[index].focus()}
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>selectLab(i));
    tab.addEventListener('keydown',event=>{let next=i;if(event.key==='ArrowRight'||event.key==='ArrowDown')next=(i+1)%tabs.length;else if(event.key==='ArrowLeft'||event.key==='ArrowUp')next=(i+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();selectLab(next,true)});
  });
  // Real documents in a perspective gallery; prev/next remain the primary controls.
  const deck=$('.certificate-deck'), certs=$$('[data-cert-index]');let certIndex=0;
  function arrangeCertificates(){certs.forEach((card,i)=>{
    let delta=i-certIndex;if(delta>4)delta-=certs.length;if(delta< -4)delta+=certs.length;
    card.style.setProperty('--cert-offset',delta);card.style.setProperty('--cert-depth',Math.abs(delta));card.style.setProperty('--cert-angle',Math.sign(delta));card.style.setProperty('--cert-z',10-Math.abs(delta));card.style.setProperty('--cert-opacity',Math.max(0,1-Math.abs(delta)*.2));
    card.tabIndex=i===certIndex?0:-1;card.setAttribute('aria-current',String(i===certIndex));
  });if($('[data-cert-count]'))$('[data-cert-count]').textContent=String(certIndex+1).padStart(2,'0')+' / 09'}
  function moveCert(d){certIndex=(certIndex+d+certs.length)%certs.length;arrangeCertificates()}
  $('[data-cert-prev]')?.addEventListener('click',()=>moveCert(-1));$('[data-cert-next]')?.addEventListener('click',()=>moveCert(1));
  deck?.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();moveCert(e.key==='ArrowRight'?1:-1);certs[certIndex].focus()}if(e.key==='Home'){e.preventDefault();certIndex=0;arrangeCertificates();certs[0].focus()}if(e.key==='End'){e.preventDefault();certIndex=8;arrangeCertificates();certs[8].focus()}});
  let startX=0,startY=0,swiped=false;
  deck?.addEventListener('pointerdown',e=>{startX=e.clientX;startY=e.clientY;swiped=false});
  deck?.addEventListener('pointerup',e=>{const dx=e.clientX-startX,dy=e.clientY-startY;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){swiped=true;moveCert(dx<0?1:-1)}});
  arrangeCertificates();
  // Native dialog traps focus and supports Escape. No external media requests.
  const dialog=$('#image-dialog'),viewer=$('.image-dialog-scroll'),image=viewer.querySelector('img');let returnFocus=null,titleKey='';
  $$('[data-image-view]').forEach(button=>button.addEventListener('click',e=>{
    if(button.hasAttribute('data-cert-index')&&swiped){swiped=false;return}
    if(button.hasAttribute('data-cert-index')&&Number(button.dataset.certIndex)!==certIndex){certIndex=Number(button.dataset.certIndex);arrangeCertificates();return}
    returnFocus=button;titleKey=button.dataset.imageTitle;image.src=button.dataset.imageView;image.alt=button.textContent.trim();$('#image-dialog-title').textContent=dictionary()[titleKey]||image.alt;
    viewer.classList.remove('is-zoomed');dialog.showModal();
  }));
  $('[data-close-image]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('close',()=>{returnFocus?.focus({preventScroll:true})});
  image.addEventListener('click',()=>viewer.classList.toggle('is-zoomed'));
  addEventListener('yx:language',()=>{if(dialog.open)$('#image-dialog-title').textContent=dictionary()[titleKey]||'';historyProgress()});
  addEventListener('yx:motion',event=>{paused=event.detail.paused||reduce.matches;if(paused){cancelAnimationFrame(frame);frame=0;$$('video').forEach(v=>v.pause())}else historyProgress()});
  // Pause media when leaving its viewport; never autoplay or resume sound.
  $$('video').forEach(video=>new IntersectionObserver(([e])=>{if(!e.isIntersecting)video.pause()},{threshold:0}).observe(video));
  historyProgress();
})();
