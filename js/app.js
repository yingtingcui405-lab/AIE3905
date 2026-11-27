(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const root = document.documentElement;
  const page = document.body.dataset.page || 'company';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lang = 'ru';
  let paused = reduced.matches;
  let exploded = false;
  try { lang = ['zh','ru','en'].includes(localStorage.getItem('yx-language')) ? localStorage.getItem('yx-language') : 'ru'; paused = reduced.matches; } catch (_) {}
  const t = key => (window.YX_CONTENT[lang] || window.YX_CONTENT.ru)[key] || key;
  $('#site-header').innerHTML=window.GDSiteShell.header(lang,page);
  $('#site-footer').innerHTML=window.GDSiteShell.footer(lang,page);
  $('#dialog-root').innerHTML = `<dialog class="inquiry-dialog" aria-labelledby="dialog-title"><button class="dialog-close" aria-label="${t('closeDialog')}" data-i18n-aria="closeDialog">×</button><p class="eyebrow" data-i18n="dialogEyebrow">${t('dialogEyebrow')}</p><h2 id="dialog-title" data-i18n="dialogTitle">${t('dialogTitle')}</h2><p class="dialog-intro" data-i18n="dialogIntro">${t('dialogIntro')}</p><div class="dialog-contacts"><a href="mailto:gzgj88@gdcarparts.com">gzgj88@gdcarparts.com ↗</a><a href="tel:+8613711961057">+86 137 1196 1057 ↗</a></div><form class="inquiry-form"><div class="form-row"><label><span data-i18n="formName">${t('formName')}</span><input name="name" maxlength="150" autocomplete="organization" placeholder="${t('formNamePlaceholder')}" data-i18n-placeholder="formNamePlaceholder"></label><label><span data-i18n="formBrand">${t('formBrand')}</span><select name="brand"><option>Mercedes-Benz</option><option>BMW</option><option>Land Rover</option><option>Porsche</option><option value="Other" data-i18n="formOther">${t('formOther')}</option></select></label></div><label><span data-i18n="formParts">${t('formParts')}</span><textarea name="parts" required minlength="3" maxlength="5000" placeholder="${t('formPartsPlaceholder')}" data-i18n-placeholder="formPartsPlaceholder"></textarea></label><label><span data-i18n="formCity">${t('formCity')}</span><input name="city" maxlength="150" autocomplete="address-level2" placeholder="${t('formCityPlaceholder')}" data-i18n-placeholder="formCityPlaceholder"></label><div class="form-actions"><button type="submit" name="action" value="email" class="button button-dark"><span data-i18n="formEmail">${t('formEmail')}</span><span>↗</span></button><button type="submit" name="action" value="download" class="button button-outline"><span data-i18n="formDownload">${t('formDownload')}</span><span>↓</span></button></div><p class="form-note" data-i18n="formNote">${t('formNote')}</p><p class="form-status" role="status" aria-live="polite"></p></form></dialog>`;
  const dialog = $('.inquiry-dialog');
  let lastFocus = null;
  function setMenu(open){const btn=$('.menu-toggle');btn.setAttribute('aria-expanded',String(open));btn.setAttribute('aria-label',t(open?'closeMenu':'menu'));$('#mobile-nav').hidden=!open;}
  $('.menu-toggle').addEventListener('click',()=>setMenu($('.menu-toggle').getAttribute('aria-expanded')!=='true'));
  $$('#mobile-nav a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)});
  $$('[data-inquiry]').forEach(button=>button.addEventListener('click',()=>{setMenu(false);lastFocus=document.activeElement;$('.form-status').textContent='';dialog.showModal();document.body.classList.add('dialog-open')}));
  $('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');lastFocus?.focus()});
  $('.inquiry-form').addEventListener('submit',event=>{
    event.preventDefault(); const form=event.currentTarget; if(!form.reportValidity())return;
    const data=new FormData(form); if(!String(data.get('parts')).trim()){form.elements.parts.setCustomValidity(lang==='en'?'Enter the parts you need':lang==='zh'?'请填写配件需求':'Укажите нужные запчасти');form.elements.parts.reportValidity();return}
    const cleanLabel=k=>t(k).replace(/<[^>]+>/g,'');
    const value = `${t('draftTitle')}\n${new Date().toISOString().slice(0,10)}\n\n${cleanLabel('formName')}: ${data.get('name')||'—'}\n${cleanLabel('formBrand')}: ${data.get('brand')==='Other'?t('formOther'):data.get('brand')}\n${cleanLabel('formCity')}: ${data.get('city')||'—'}\n\n${cleanLabel('formParts')}\n${data.get('parts')}\n\n${t('draftDisclaimer')}\n`;
    if(event.submitter?.value === 'email'){
      const subject = encodeURIComponent(t('draftTitle'));
      window.location.href = 'mailto:gzgj88@gdcarparts.com?subject='+subject+'&body='+encodeURIComponent(value);
      $('.form-status').textContent=t('formEmailStatus');
      return;
    }
    const url=URL.createObjectURL(new Blob(['\ufeff'+value],{type:'text/plain;charset=utf-8'})); const a=document.createElement('a');a.href=url;a.download='GD-STAR-request-'+new Date().toISOString().slice(0,10)+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);$('.form-status').textContent=t('formSuccess');
  });
  $('.inquiry-form textarea').addEventListener('input',e=>e.target.setCustomValidity(''));
  function updateMotionButton(){const btn=$('[data-motion]');if(!btn)return;btn.disabled=reduced.matches;btn.setAttribute('aria-pressed',String(paused));const label=reduced.matches?'motionReduced':paused?'resumeMotion':'pauseMotion';btn.setAttribute('aria-label',t(label));$('.motion-icon',btn).textContent=paused?'▷':'Ⅱ';$('[data-i18n]',btn).textContent=t(label)}
  function translate(){root.lang=lang==='zh'?'zh-CN':lang;const meta=$('meta[name=description]');if(meta)meta.content=t(page==='company'?'aboutBody':'v5MapBody');$$('[data-i18n]').forEach(el=>{el.innerHTML=t(el.dataset.i18n)});$$('[data-i18n-alt]').forEach(el=>el.alt=t(el.dataset.i18nAlt));$$('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));$$('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));window.GDSiteShell.translate(lang);document.title=t(page==='company'?'pageTitle':page==='products'?'productsTitle':'logisticsTitle');if(matchMedia('(pointer:coarse)').matches&&$('[data-i18n=dragHint]'))$('[data-i18n=dragHint]').textContent=t('touchHint');$('.desktop-nav').setAttribute('aria-label',t('navLabel'));$('#mobile-nav').setAttribute('aria-label',t('navLabel'));updateMotionButton();updateExplodeButton();setMenu(false);window.dispatchEvent(new CustomEvent('yx:language',{detail:{language:lang}}));}
  $('[data-language]').addEventListener('change',e=>{lang=e.target.value;try{localStorage.setItem('yx-language',lang)}catch(_){}translate()});
  function updateExplodeButton(){const btn=$('[data-explode]');if(!btn)return;btn.setAttribute('aria-pressed',String(exploded));$('[data-i18n]',btn).textContent=t(exploded?'assemble':'explode');btn.lastElementChild.textContent=exploded?'−':'+'}
  window.addEventListener('gd:mechanical-state',event=>{exploded=!!event.detail?.exploded;updateExplodeButton()});
  $('[data-explode]')?.addEventListener('click',()=>{exploded=!exploded;window.YXScene?.setExploded(exploded);updateExplodeButton()});
  $$('.scene-view-controls [data-scene-view]').forEach(button=>button.addEventListener('click',()=>{
    $$('.scene-view-controls [data-scene-view]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
    window.YXScene?.setView(button.dataset.sceneView);
  }));
  const rangeTabs=$$('[data-range]');
  function selectRange(button,focus=false){
    rangeTabs.forEach(tab=>{const active=tab===button;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;document.getElementById(tab.getAttribute('aria-controls')).hidden=!active});
    if(focus)button.focus();
  }
  rangeTabs.forEach((button,index)=>{
    button.addEventListener('click',()=>selectRange(button));
    button.addEventListener('keydown',event=>{
      let next=index;
      if(event.key==='ArrowRight')next=(index+1)%rangeTabs.length;
      else if(event.key==='ArrowLeft')next=(index+rangeTabs.length-1)%rangeTabs.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=rangeTabs.length-1;
      else return;
      event.preventDefault();selectRange(rangeTabs[next],true);
    });
  });
  $('[data-copy-email]')?.addEventListener('click',async()=>{
    const status=$('.copy-status');
    try { if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText('gzgj88@gdcarparts.com');status.textContent=t('contactCopied'); }
    catch(_){status.textContent=t('contactCopyFallback');}
  });
  function applyMotion(){if(reduced.matches)paused=true;root.classList.toggle('motion-paused',paused);window.dispatchEvent(new CustomEvent('yx:motion',{detail:{paused}}));window.YXScene?.setMotion(!paused);updateMotionButton()}
  $('[data-motion]')?.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('yx-motion',paused?'paused':'running')}catch(_){}applyMotion()});
  reduced.addEventListener('change',e=>{paused=e.matches;applyMotion()});
  translate();applyMotion();window.addEventListener('load',applyMotion,{once:true});
  const reveals=$$('.reveal');
  if('IntersectionObserver' in window){root.classList.add('js-enabled');const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');io.unobserve(entry.target)}}),{threshold:.12});reveals.forEach(el=>io.observe(el));
    const stats=new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)return;stats.unobserve(entry.target);const el=entry.target;const end=Number(el.dataset.counter);const start=Number(el.dataset.start)||0;const format=n=>end===2007?String(n):n.toLocaleString('ru-RU');if(paused){el.textContent=format(end);return}const began=performance.now();const tick=now=>{const p=Math.min((now-began)/1400,1);el.textContent=format(Math.round(start+(end-start)*(1-Math.pow(1-p,3))));if(p<1&&!paused)requestAnimationFrame(tick);else el.textContent=format(end)};requestAnimationFrame(tick)}),{threshold:.65});$$('[data-counter]').forEach(el=>stats.observe(el));}
  const engineering=$('#engineering');const chapters=$$('[data-chapter]');const rail=$('.chapter-rail');let queued=false;
  function onScroll(){queued=false;const y=window.scrollY;$('#site-header').classList.toggle('scrolled',y>35);const max=root.scrollHeight-window.innerHeight;root.style.setProperty('--reading-progress',String(max>0?y/max:0));if(rail){rail.classList.toggle('is-visible',y>window.innerHeight*.75);let current=chapters[0];chapters.forEach(a=>{if(document.getElementById(a.dataset.chapter).getBoundingClientRect().top<window.innerHeight*.4)current=a});chapters.forEach(a=>{if(a===current)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}if(engineering){const rect=engineering.getBoundingClientRect();const p=Math.min(1,Math.max(0,-rect.top/(engineering.offsetHeight-window.innerHeight)));engineering.style.setProperty('--scene-progress',String(p))}}
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(onScroll)}},{passive:true});window.addEventListener('resize',()=>{onScroll();if(window.innerWidth>800)setMenu(false)},{passive:true});onScroll();
  $$('.service').forEach(el=>el.addEventListener('toggle',()=>{if(el.open)$$('.service').forEach(other=>{if(other!==el)other.open=false})}));
})();
