/* One measured timeline for the company story. Native document scrolling is never intercepted. */
(() => {
  'use strict';
  if (document.body.dataset.page !== 'company') return;
  const body=document.body,root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
  const ids=['top','about','manifesto','heritage','brand-atlas','portfolio','universe','engineering','expertise','capabilities','team','archive','questions','contact'];
  const manifesto=document.querySelector('.manifesto');if(manifesto&&!manifesto.id)manifesto.id='manifesto';
  const nodes=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]).filter(x=>x[1]));
  const world=document.createElement('div');world.className='company-world';world.setAttribute('aria-hidden','true');world.innerHTML='<canvas class="company-world-canvas"></canvas><div class="company-world-grain"></div>';
  const visual=document.querySelector('.hero-visual.photo-motion');if(visual)world.append(visual);body.prepend(world);body.classList.add('company-cinema');
  const canvas=world.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  let bounds={},state={},frame=0,dirty=true,paused=root.classList.contains('motion-paused'),lastY=scrollY,lastTime=0,paintCount=0;
  let w=innerWidth,h=innerHeight,dpr=1;
  // Graphite, cold steel and pale aluminium share the same luminance progression.
  // Warmth belongs to the narrow optical edge, not a green/orange fog over the whole page.
  const palette=[[8,10,14],[13,17,23],[11,15,20],[16,20,26],[12,16,22],[153,161,169],[7,12,18],[10,14,20],[15,20,27],[20,26,33],[14,19,26],[199,205,211],[220,225,229],[15,20,27]];
  function measure(){
    const y=scrollY;w=innerWidth;h=innerHeight;bounds={};
    Object.entries(nodes).forEach(([id,el])=>{const r=el.getBoundingClientRect();bounds[id]={top:r.top+y,height:r.height}});
    const nextDpr=Math.min(devicePixelRatio||1,w<801?1.1:1.5);
    if(canvas.width!==Math.round(w*nextDpr)||canvas.height!==Math.round(h*nextDpr)){dpr=nextDpr;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    dirty=false;
  }
  function sectionAt(id,y=scrollY){const b=bounds[id];if(!b)return {progress:0,enter:0,exit:0,top:0,height:0,visible:false};return {...b,progress:clamp((y-b.top)/Math.max(1,b.height-h)),enter:clamp((y+h-b.top)/h),exit:clamp((y-(b.top+b.height-h))/h),visible:b.top<y+h&&b.top+b.height>y}}
  function background(y,sections){
    if(!ctx)return;
    let i=0;while(i<ids.length-1&&y+h*.52>(bounds[ids[i+1]]?.top??Infinity)+h*.4)i++;
    const next=Math.min(i+1,ids.length-1),boundary=bounds[ids[next]]?.top??Infinity;
    const blend=i===next?0:ease((y+h*.52-boundary+h*.4)/(h*.8));
    const color=palette[i].map((n,j)=>Math.round(n+(palette[next][j]-n)*blend));
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=`rgb(${color})`;ctx.fillRect(0,0,w,h);
    const progress=state.paused?i:i+blend,small=w<801;
    const vanX=w*(.68+Math.sin(progress*.8)*.12),vanY=h*(.52+Math.cos(progress*.65)*.08);
    const light=clamp((color[0]+color[1]+color[2])/570),travel=state.paused?0:Math.sin(progress*.45);
    const ambient=ctx.createLinearGradient(0,0,w,h);ambient.addColorStop(0,'#05070b30');ambient.addColorStop(.42,'#080b1000');ambient.addColorStop(.72,'#b6c6db14');ambient.addColorStop(1,'#03060a36');ctx.fillStyle=ambient;ctx.fillRect(0,0,w,h);
    const cool=ctx.createRadialGradient(w*.77,h*.16,0,w*.77,h*.16,w*.64);cool.addColorStop(0,`rgba(166,188,215,${.065+light*.035})`);cool.addColorStop(.62,'#91a4bb05');cool.addColorStop(1,'#91a4bb00');ctx.fillStyle=cool;ctx.fillRect(0,0,w,h);
    const copper=ctx.createRadialGradient(w*1.04,h*(.55+travel*.09),0,w*1.04,h*.55,w*.38);copper.addColorStop(0,'#a7784b18');copper.addColorStop(.4,'#a7784b06');copper.addColorStop(1,'#a7784b00');ctx.fillStyle=copper;ctx.fillRect(0,0,w,h);
    // A broad, barely raised brushed facet catches a narrow studio reflection.
    // It moves with the existing chapter progress; the canvas never owns an idle animation.
    const facetX=w*(.76+travel*.035),facetWidth=w*(small?.34:.23);
    const facet=ctx.createLinearGradient(facetX-facetWidth,0,facetX+facetWidth,0);facet.addColorStop(0,'#d7e0eb00');facet.addColorStop(.42,'#d7e0eb03');facet.addColorStop(.48,'#d7e0eb0a');facet.addColorStop(.50,'#e1e8ee12');facet.addColorStop(.53,'#6a748009');facet.addColorStop(.75,'#15202a00');facet.addColorStop(1,'#15202a00');
    ctx.save();ctx.transform(1,0,-.29,1,h*.18,0);ctx.fillStyle=facet;ctx.fillRect(facetX-facetWidth,-h*.1,facetWidth*2,h*1.2);ctx.restore();
    // Etched floor guides share the original vanishing point, with less grid noise.
    ctx.lineWidth=.65;ctx.strokeStyle=`rgba(${light>.5?'52,65,80':'174,192,211'},${light>.5?.09:.075})`;
    const drift=state.paused?0:(y*.04)%(h*.18);
    for(let n=-3;n<=5;n++){ctx.beginPath();ctx.moveTo(vanX+(n-1)*17,vanY);ctx.lineTo(w*.5+n*w*.31+travel*w*.08,h*1.6);ctx.stroke()}
    for(let n=0;n<5;n++){const yy=vanY+Math.pow((n+1)/5,2)*h*.8+drift*.22;ctx.beginPath();ctx.moveTo(0,yy);ctx.lineTo(w,yy);ctx.stroke()}
    // Short engraved ruler marks stay at the periphery and never compete with copy.
    ctx.strokeStyle=light>.5?'#53627420':'#c5d1df18';ctx.lineWidth=.7;
    const edge=w-(small?10:24);ctx.beginPath();ctx.moveTo(edge,h*.16);ctx.lineTo(edge,h*.88);ctx.stroke();
    for(let n=0;n<=20;n++){const yy=h*(.16+n*.036);ctx.beginPath();ctx.moveTo(edge-(n%5===0?9:4),yy);ctx.lineTo(edge,yy);ctx.stroke()}
    const vignette=ctx.createLinearGradient(0,0,w,0);vignette.addColorStop(0,'#03070c1c');vignette.addColorStop(.38,'#03070c00');vignette.addColorStop(.86,'#03070c00');vignette.addColorStop(1,'#03070c18');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
    // The recognizable rotor/rail and measured supply path are drawn by company-continuity/flow.
    // Keep the common space quiet: its light follows section boundaries, never a solid section edge.

  }
  function render(now){
    frame=0;if(document.hidden)return;if(dirty)measure();const y=scrollY,sections={};ids.forEach(id=>sections[id]=sectionAt(id,y));
    state={scrollY:y,width:w,height:h,reduced:reduce.matches,paused:paused||reduce.matches,sections,direction:y>=lastY?1:-1};lastY=y;
    const still=state.paused,top=sections.top,about=sections.about,ware=sections.manifesto;
    const push=still?0:ease(top.progress),exit=still?about.enter:ease((about.enter-.12)/.76);
    body.style.setProperty('--hero-presence',String(1-exit));
    body.style.setProperty('--hero-iris',`${150-exit*150}%`);
    body.style.setProperty('--hero-iris-x',`${72-exit*28}%`);
    nodes.top.style.setProperty('--hero-title-x',`${-push*(w<801?8:16)}vw`);
    nodes.top.style.setProperty('--hero-title-opacity',String(still?1:1-ease((top.progress-.2)/.63)));
    nodes.top.style.setProperty('--hero-camera',String(1+push*(w<801?.29:.45)));
    const p=still?.6:ware.progress,opening=ease(p/.62),retreat=0;
    manifesto.style.setProperty('--warehouse-opening',opening);
    manifesto.style.setProperty('--warehouse-left',`${(1-opening)*19+retreat*(w<801?6:43)}%`);
    manifesto.style.setProperty('--warehouse-right',`${(1-opening)*19+retreat*7}%`);
    manifesto.style.setProperty('--warehouse-top',`${(1-opening)*43+retreat*15}%`);
    manifesto.style.setProperty('--warehouse-bottom',`${(1-opening)*7+retreat*10}%`);
    manifesto.style.setProperty('--warehouse-scale',String(1.17-opening*.17));
    manifesto.style.setProperty('--warehouse-copy-opacity',String(1-retreat*.8));
    nodes.heritage.style.setProperty('--heritage-light-x',`${20+sections.heritage.progress*65}%`);
    const team=sections.team;nodes.team.style.setProperty('--film-scale',String(still?1:.89+.11*ease(team.enter)));
    nodes.team.style.setProperty('--film-radius',`${18*(1-ease(team.enter))}px`);
    body.dataset.cinemaChapter=ids.filter(id=>sections[id].top<y+h*.5).pop()||'top';
    background(y,sections);paintCount++;body.dataset.cinemaPaints=paintCount;
    window.dispatchEvent(new CustomEvent('gd:cinema',{detail:state}));lastTime=now;
  }
  function schedule(remeasure=false){if(remeasure)dirty=true;if(!frame&&!document.hidden)frame=requestAnimationFrame(render)}
  window.GDCompanyMotion={get:id=>sectionAt(id),get state(){return state},refresh:()=>schedule(true),clamp,ease};
  addEventListener('scroll',()=>schedule(),{passive:true});addEventListener('resize',()=>schedule(true),{passive:true});
  addEventListener('yx:language',()=>schedule(true));addEventListener('yx:motion',e=>{paused=!!e.detail?.paused;schedule(true)});
  reduce.addEventListener('change',()=>schedule(true));addEventListener('pageshow',()=>schedule(true));addEventListener('hashchange',()=>schedule(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0}else schedule(true)});
  if('ResizeObserver'in window){const observer=new ResizeObserver(()=>schedule(true));Object.values(nodes).forEach(el=>observer.observe(el))}
  document.querySelectorAll('img,video').forEach(el=>{el.addEventListener('load',()=>schedule(true),{once:true});el.addEventListener('loadedmetadata',()=>schedule(true),{once:true})});
  document.fonts?.ready.then(()=>schedule(true));addEventListener('load',()=>schedule(true),{once:true});schedule(true);
})();
