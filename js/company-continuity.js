/* Company-only visual match cuts. Geometry is measured, scroll is never intercepted. */
(() => {
  'use strict';
  if (document.body.dataset.page !== 'company') return;
  const body = document.body, root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'company-continuity-layer'; canvas.setAttribute('aria-hidden', 'true'); body.append(canvas);
  const ctx = canvas.getContext('2d');
  const portal = document.querySelector('.photo-portal'), history = document.querySelector('[data-history-card="0"]');
  const warehouse = document.createElement('div'); warehouse.className = 'warehouse-match-frame'; warehouse.setAttribute('aria-hidden', 'true');
  const image = document.createElement('img'); image.src = portal.querySelector('img').getAttribute('src'); image.alt = ''; warehouse.append(image); body.append(warehouse);
  const clamp = v => Math.max(0, Math.min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a,b,t) => a+(b-a)*t;
  let w=innerWidth, h=innerHeight, dpr=1, frame=0, diagnostic={}, paused=false;
  function size() {
    w=innerWidth; h=innerHeight; dpr=Math.min(devicePixelRatio||1,w<801?1.15:1.5);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    // A classic scrollbar makes CSS 100% narrower than innerWidth. Keep canvas units
    // equal to DOM viewport pixels so photo masks cannot drift inward at the right edge.
    canvas.style.width=w+'px';canvas.style.height=h+'px';
  }
  function path(points) { ctx.beginPath(); points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); }
  function offsetPath(points,distance) {
    return points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],len=Math.hypot(b.x-a.x,b.y-a.y)||1;return{x:p.x-(b.y-a.y)/len*distance,y:p.y+(b.x-a.x)/len*distance};});
  }
  function protectContent() {
    const protectedRects=[];
    // Each subtraction gets its own clip. Overlapping protected areas must stay excluded,
    // rather than becoming visible again under an even-odd mask with multiple holes.
    for(const el of document.querySelectorAll('#portfolio .range-heading,#portfolio .range-tabs,#portfolio .range-copy,#portfolio .range-visual,#universe .universe-heading,#universe .universe-readout')){
      if(el.closest('[hidden]')||!el.getClientRects().length)continue;
      const r=el.getBoundingClientRect();if(r.bottom<=0||r.top>=h||!r.width||!r.height)continue;
      const gap=el.matches('.range-visual')?2:6;
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(r.left-gap,r.top-gap,r.width+gap*2,r.height+gap*2);ctx.clip('evenodd');
      protectedRects.push({type:el.matches('.range-visual')?'photo':'copy',left:r.left,top:r.top,width:r.width,height:r.height});
    }
    diagnostic.occlusions=protectedRects;
  }
  function band(points, alpha, thickness=12, holes=true) {
    if(alpha<.002 || points.length<2)return;
    ctx.save(); ctx.globalAlpha=alpha; ctx.lineCap='round'; ctx.lineJoin='round';
    path(points);ctx.lineWidth=thickness+2;ctx.strokeStyle='#05090da8';ctx.shadowBlur=7;ctx.shadowOffsetY=2;ctx.shadowColor='#0008';ctx.stroke();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    const metal=ctx.createLinearGradient(0,h*.2,w,h*.8);
    [[0,'#26333c'],[.24,'#6e7d85'],[.42,'#bdc8cd'],[.49,'#71818b'],[.67,'#26333c'],[1,'#63727c']].forEach(([p,c])=>metal.addColorStop(p,c));
    path(points);ctx.lineWidth=thickness;ctx.strokeStyle=metal;ctx.stroke();
    path(points);ctx.lineWidth=thickness*.64;ctx.strokeStyle='#152029b8';ctx.stroke();
    path(offsetPath(points,-thickness*.42));ctx.lineWidth=.8;ctx.strokeStyle='#e6edf1b3';ctx.stroke();
    // Fine longitudinal machining marks and one narrow copper reflection; no broad neon wash.
    [-.20,-.07,.13].forEach(n=>{path(offsetPath(points,thickness*n));ctx.lineWidth=.4;ctx.strokeStyle='#d6e0e333';ctx.stroke();});
    const warmEdge=offsetPath(points,thickness*.43);
    path(warmEdge);ctx.lineWidth=w<801?1.1:1.35;ctx.strokeStyle='#d39763';ctx.shadowBlur=5;ctx.shadowColor='#d77d435e';ctx.stroke();ctx.shadowBlur=0;
    const glintAt=Math.round((.19+clamp(scrollY/(document.documentElement.scrollHeight||1))*.58)*points.length);
    path(warmEdge.slice(Math.max(0,glintAt-7),Math.min(points.length,glintAt+8)));ctx.lineWidth=1.6;ctx.strokeStyle='#ffe1ae';ctx.stroke();
    if(holes)for(let group=0;group<12;group++)for(let j=0;j<3;j++){
      const i=Math.min(points.length-1,Math.round((group/12+j*.013)* (points.length-1))),p=points[i];
      ctx.beginPath();ctx.arc(p.x,p.y,w<801?1.25:1.9,0,Math.PI*2);ctx.fillStyle='#080f15';ctx.fill();ctx.strokeStyle='#c1cbd680';ctx.lineWidth=.65;ctx.stroke();
    }
    ctx.restore();
  }
  function ellipsePoints(pose,start=-Math.PI*.7,span=Math.PI*2) {
    const angle=pose.rotation||0,ca=Math.cos(angle),sa=Math.sin(angle);
    return Array.from({length:181},(_,i)=>{const a=start+span*i/180,x=Math.cos(a)*pose.rx,y=Math.sin(a)*pose.ry;return{x:pose.cx+x*ca-y*sa,y:pose.cy+x*sa+y*ca};});
  }
  function heroCue(s) {
    const top=s.sections.top,about=s.sections.about;
    const start=top.top+(top.height-h)*.62, end=about.top+h*.42;
    const p=clamp((s.scrollY-start)/Math.max(1,end-start));
    if(p<=0||p>=1)return;
    const actual=window.GDHeroPhoto?.getPose();
    const base=actual||{cx:w*.65,cy:h*.53,rx:w*.27,ry:h*.47,rotation:-.035};
    const sweep=smooth((p-.15)/.7),alpha=smooth(p/.18)*(1-smooth((p-.76)/.24));
    const pose={cx:base.cx- w*(w<801?.72:1.0)*sweep,cy:base.cy+h*.03*sweep,rx:base.rx*(1+sweep*.45),ry:base.ry*(1+sweep*.45),rotation:base.rotation};
    band(ellipsePoints(pose,-Math.PI*.87,Math.PI*1.56),alpha,w<801?15:24);
    diagnostic.hero={progress:p,pose,alpha};
  }
  function sourceRail(s) {
    const sec=s.sections,brand=sec['brand-atlas'],universe=sec.universe,portfolio=sec.portfolio;
    const start=brand.top+(brand.height-h)*.84,finish=universe.top+(universe.height-h)*.10;
    if(s.scrollY<start||s.scrollY>finish)return;
    const coilStart=universe.top-h*.68,coilEnd=universe.top;
    const coil=smooth((s.scrollY-coilStart)/(coilEnd-coilStart));
    const pose=window.GDParticleBridge?.getEntrancePose();
    const target=pose||{cx:w*.67,cy:h*.52,rx:Math.min(w*.23,h*.35),ry:Math.min(w*.24,h*.37),rotation:-.08};
    const reference=target.canonical||target;
    const finalPose={cx:lerp(reference.cx,target.cx,coil),cy:lerp(reference.cy,target.cy,coil),rx:target.rx,ry:target.ry,rotation:target.rotation||0};
    const traverse=clamp((s.scrollY-(portfolio.top-h*.7))/Math.max(h*.8,portfolio.height+h*.7));
    const lineY=h*(w<801?.44:.21)+traverse*h*(w<801?.30:.57);
    // Unroll an open arc, rather than interpolating a straight line to a closed ellipse:
    // the latter crosses itself midway. Arc angle grows monotonically from 0 to 2π.
    const bend=Math.max(.0001,coil),radiusX=lerp(w*1.34/(Math.PI*2),finalPose.rx,coil);
    const angle=lerp(-.08,finalPose.rotation||0,coil),ca=Math.cos(angle),sa=Math.sin(angle);
    const center={x:lerp(w*.51,finalPose.cx,coil),y:lerp(lineY,finalPose.cy,coil)};
    const points=Array.from({length:181},(_,i)=>{const a=(i/180-.5)*Math.PI*2*bend;
      const x=Math.sin(a)*radiusX/bend,y=(1-Math.cos(a))*finalPose.ry/bend-finalPose.ry*coil;
      return{x:center.x+x*ca-y*sa,y:center.y+x*sa+y*ca};});
    const appear=smooth((s.scrollY-start)/(h*.32));
    const dissolve=smooth((s.scrollY-(universe.top+(universe.height-h)*.015))/Math.max(1,(universe.height-h)*.075));
    const alpha=appear*(1-dissolve);
    band(points,alpha,w<801?8:14);
    if(coil>.84){
      const hub={...finalPose,rx:finalPose.rx*.26,ry:finalPose.ry*.26};
      band(ellipsePoints(hub),alpha*smooth((coil-.84)/.16),w<801?3:5,false);
      ctx.save();ctx.globalAlpha=alpha*smooth((coil-.88)/.12);ctx.strokeStyle='#e9b589';ctx.lineWidth=1;
      for(let i=0;i<5;i++){const a=i/5*Math.PI*2;ctx.beginPath();ctx.ellipse(finalPose.cx+Math.cos(a)*finalPose.rx*.4,finalPose.cy+Math.sin(a)*finalPose.ry*.4,w<801?2:3,w<801?3:4,0,0,Math.PI*2);ctx.stroke();}ctx.restore();
    }
    diagnostic.rail={progress:clamp((s.scrollY-start)/(finish-start)),coil,alpha,pose:finalPose,particlePose:pose||null,start,coilStart,coilEnd,finish};
    body.dataset.railCoil=coil.toFixed(4);body.dataset.railOpacity=alpha.toFixed(4);
  }
  function warehouseCut(s) {
    const heritage=s.sections.heritage;
    const start=heritage.top-h*.82, end=heritage.top+(w<801?h*.28:h*.06), p=clamp((s.scrollY-start)/Math.max(1,end-start));
    const active=!s.paused&&!s.reduced&&p>0&&p<1;
    portal.style.opacity=active?'0':'';
    history.querySelector('img').style.opacity=active?'0':'';
    warehouse.style.visibility=active?'visible':'hidden';
    if(!active){diagnostic.warehouse={active:false,progress:p};return;}
    const target=history.getBoundingClientRect(),t=smooth(p);
    const from={left:0,top:-h*.18,width:w,height:h};
    const to={left:target.left,top:target.top,width:target.width,height:target.height};
    const rect={left:lerp(from.left,to.left,t),top:lerp(from.top,to.top,t),width:lerp(from.width,to.width,t),height:lerp(from.height,to.height,t)};
    warehouse.style.left=rect.left+'px';warehouse.style.top=rect.top+'px';warehouse.style.width=rect.width+'px';warehouse.style.height=rect.height+'px';
    warehouse.style.opacity=String(1-smooth((p-.84)/.16));
    // Reveal the identical target underneath as the same photograph reaches its measured frame.
    history.querySelector('img').style.opacity=String(smooth((p-.84)/.16));
    diagnostic.warehouse={active:true,progress:p,rect,target:to,source:image.getAttribute('src'),objectPosition:'50% 50%'};
  }
  function paint() {
    frame=0;if(document.hidden||!ctx)return;
    const s=window.GDCompanyMotion?.state;if(!s?.sections)return;
    if(w!==innerWidth||h!==innerHeight)size();
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);diagnostic={scrollY:scrollY};
    paused=s.paused||s.reduced;
    warehouseCut(s);
    ctx.save();protectContent();
    if(!paused){heroCue(s);sourceRail(s);}
    else if(s.sections.portfolio.visible){
      band([{x:w*.08,y:h*.84},{x:w*.92,y:h*.84}],.36,6,false);
    }
    ctx.restore();
  }
  function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(paint);}
  window.GDContinuity={getState:()=>diagnostic,refresh:schedule};
  addEventListener('gd:cinema',schedule);addEventListener('resize',()=>{size();schedule();});
  addEventListener('yx:language',schedule);addEventListener('yx:motion',schedule);
  // Tabs can change the visible photograph without changing the scroll position.
  const portfolio=document.getElementById('portfolio');
  if(portfolio&&'MutationObserver'in window)new MutationObserver(schedule).observe(portfolio,{subtree:true,attributes:true,attributeFilter:['hidden','aria-selected']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0}else schedule();});
  size();schedule();
})();
