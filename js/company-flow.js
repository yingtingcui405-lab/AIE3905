/* A measured, reversible route from the assembly axis to the real enquiry button. */
(() => {
  'use strict';
  if (document.body.dataset.page !== 'company') return;
  const body = document.body, root = document.documentElement;
  const engineering = document.getElementById('engineering');
  const contactButton = document.querySelector('#contact .contact-circle');
  if (!engineering || !contactButton) return;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const ease = n => { n = clamp(n); return n * n * (3 - 2 * n); };
  const canvas = document.createElement('canvas');
  canvas.className = 'company-flow-layer'; canvas.setAttribute('aria-hidden', 'true');
  body.append(canvas); body.classList.add('company-flow-ready');
  const ctx = canvas.getContext('2d');
  let width = innerWidth, height = innerHeight, dpr = 1, frame = 0, dirty = true;
  let anchors = [], marked = [], rects = {}, state = {}, paints = 0;
  let paused = root.classList.contains('motion-paused');
  const sectionIds = ['engineering', 'expertise', 'capabilities', 'team', 'archive', 'questions', 'contact'];
  const rect = el => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {left:r.left, right:r.right, top:r.top + scrollY, bottom:r.bottom + scrollY,
      width:r.width, height:r.height, cx:r.left + r.width / 2, cy:r.top + scrollY + r.height / 2};
  };
  function anchor(el, mode, label) {
    if (!el || el.closest('[hidden]')) return;
    const r = rect(el); if (!r || !r.width || !r.height) return;
    const gap = width <= 800 ? 10 : 23;
    const item = {x:Math.max(width <= 800 ? 12 : 24, r.left - gap), y:r.cy, label, el};
    if (mode === 'top') item.y = r.top;
    if (mode === 'bottom') item.y = r.bottom;
    if (mode === 'left-top') { item.x = Math.max(12, r.left - gap); item.y = r.top + 18; }
    if (mode === 'left-bottom') { item.x = Math.max(12, r.left - gap); item.y = r.bottom - 18; }
    anchors.push(item); return item;
  }
  function measure() {
    width = innerWidth; height = innerHeight; dpr = Math.min(devicePixelRatio || 1, width <= 800 ? 1.25 : 1.5);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    const cw = Math.round(width*dpr), ch = Math.round(height*dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    sectionIds.forEach(id => rects[id] = rect(document.getElementById(id)));
    anchors = [];
    document.querySelectorAll('#expertise .service summary').forEach((el,i) => anchor(el, 'center', `service-${i+1}`));
    // Stay outside reading panels. Cross the empty section gap, not the heading text.
    const cap = rects.capabilities, lab = document.querySelector('#capabilities [role=tabpanel]:not([hidden])');
    if (cap && lab) {
      const first=rect(lab.querySelector('.lab-flow li')),outer=width-(width<=800?12:42);
      anchors.push({x:outer,y:cap.top+27,label:'capability-entry'});
      // Turn only in the empty band below the panel title; never draw across its words.
      if(first){anchors.push({x:outer,y:first.top-17,label:'capability-turn'});anchors.push({x:Math.max(12,first.left-(width<=800?10:23)),y:first.top-17,label:'capability-channel'});}
      lab.querySelectorAll('.lab-flow li').forEach((el,i) => anchor(el,'center',`check-${i+1}`));
    }
    const film = document.querySelector('#team video'), team = rects.team;
    if (film && team) {
      const r=rect(film), heading=rect(document.querySelector('#team .expanded-heading')),x=Math.max(12,heading.left-(width<=800?10:23));
      anchors.push({x,y:team.top+25,label:'team-entry'});
      anchors.push({x,y:r.top-22,label:'film-approach'});
      anchor(film,'left-top','film-in'); anchor(film,'left-bottom','film-out');
    }
    const archive = document.querySelector('#archive .expanded-heading');
    anchor(archive,'left-top','archive-in');
    const deck = document.querySelector('#archive .certificate-deck');
    const deckPoint=anchor(deck,'left-bottom','archive-out');
    // The certificate cards project beyond their deck. Keep the route on the page edge.
    if(deckPoint) deckPoint.x=Math.max(12,width*.04);
    const questions = rects.questions, faq = document.querySelector('#questions .faq-list');
    if (questions && faq) {
      const r=rect(faq); anchors.push({x:Math.max(12,r.left-(width<=800?10:23)),y:questions.top+18,label:'questions-entry'});
      faq.querySelectorAll('summary').forEach((el,i)=>anchor(el,'center',`question-${i+1}`));
    }
    // The final point is sampled again per paint so a magnetic-button hover stays attached.
    const c=rect(contactButton), radius=Math.min(c.width,c.height)/2;
    if(width<=800){
      const outer=width-12,edgeY=c.cy-radius-7;
      anchors.push({x:outer,y:rects.contact.top+12,label:'contact-outer-entry'});
      anchors.push({x:outer,y:edgeY-35,label:'contact-outer-turn'});
    }
    anchors.push({x:c.cx,y:c.cy-radius-7,label:'enquiry-edge',el:contactButton});
    dirty=false;
  }
  function projection() {
    const measured=window.GDMechanicalBridge?.getAxisProjection?.();
    if(measured && measured.start && measured.end &&
      [measured.start.x,measured.start.y,measured.end.x,measured.end.y].every(Number.isFinite)) {
      return {start:measured.start,end:measured.end,opacity:measured.opacity ?? 1,source:measured.source || 'model-projection'};
    }
    const r=document.querySelector('.mechanics-scene-layer')?.getBoundingClientRect();
    const y=(r?.top||0)+height*(width<=800?.65:.55);
    return {start:{x:width*(width<=800?.5:.68),y},end:{x:width*(width<=800?.67:.83),y:y-height*.035},opacity:1,source:'calibrated-fallback'};
  }
  function samplePath(points) {
    const samples=[], lengths=[]; let length=0;
    for(let i=0;i<points.length-1;i++) {
      const a=points[i],b=points[i+1],dy=b.y-a.y,dx=b.x-a.x;
      const steps=Math.max(10,Math.min(48,Math.ceil(Math.hypot(dx,dy)/24)));
      const c1={x:a.x,y:a.y+dy*.42},c2={x:b.x,y:b.y-dy*.42};
      // Preserve the actual projected direction during the short mechanical overlap.
      if(i===0){c1.x=a.x+dx/3;c1.y=a.y+dy/3;c2.x=a.x+dx*2/3;c2.y=a.y+dy*2/3;}
      for(let k=i?1:0;k<=steps;k++) {
        const t=k/steps,v=1-t;
        const p={x:v*v*v*a.x+3*v*v*t*c1.x+3*v*t*t*c2.x+t*t*t*b.x,
          y:v*v*v*a.y+3*v*v*t*c1.y+3*v*t*t*c2.y+t*t*t*b.y};
        const prev=samples[samples.length-1]; if(prev)length+=Math.hypot(p.x-prev.x,p.y-prev.y);
        p.length=length; samples.push(p);
      }
      lengths.push(length);
    }
    return {samples,length,lengths};
  }
  function atLength(path,value) {
    const list=path.samples;if(!list.length)return{x:0,y:0};
    value=clamp(value,0,path.length);
    for(let i=1;i<list.length;i++)if(list[i].length>=value){
      const a=list[i-1],b=list[i],p=(value-a.length)/Math.max(.001,b.length-a.length);
      return{x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p};
    }
    return list[list.length-1];
  }
  function lengthAtY(path,y,minLength) {
    const list=path.samples,spread=height*.10;let result=minLength;
    // Accumulate travelled arc length over a small scroll window. Horizontal turns receive
    // actual travel time instead of jumping across the screen at one exact scroll pixel.
    for(let i=1;i<list.length;i++){
      const a=list[i-1],b=list[i];if(b.length<=minLength)continue;
      const span=b.length-Math.max(a.length,minLength),midY=(a.y+b.y)/2;
      result+=span*ease((y-midY+spread)/(spread*2));
    }
    return clamp(result,minLength,path.length);
  }
  function stroke(path,start,end,color,lineWidth,glow=0) {
    if(end<=start)return;
    const a=atLength(path,start),b=atLength(path,end);
    ctx.beginPath();ctx.moveTo(a.x,a.y-scrollY);
    path.samples.forEach(p=>{if(p.length>start&&p.length<end)ctx.lineTo(p.x,p.y-scrollY)});
    ctx.lineTo(b.x,b.y-scrollY);ctx.strokeStyle=color;ctx.lineWidth=lineWidth;ctx.shadowColor='#fb6e36';ctx.shadowBlur=glow;ctx.stroke();ctx.shadowBlur=0;
  }
  function draw() {
    frame=0;if(document.hidden)return;if(dirty)measure();
    const y=scrollY,eng=window.GDCompanyMotion?.get('engineering');
    const e=rects.engineering,c=rect(contactButton),radius=Math.min(c.width,c.height)/2;
    const staticMode=paused||reduce.matches;
    const p=eng?eng.progress:clamp((y-e.top)/Math.max(1,e.height-height));
    const visible=e && p>=.68 && y<rects.contact.bottom+height*.1;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    contactButton.style.setProperty('--flow-arrival','0');
    if(!visible){marked.forEach(el=>el.classList.remove('is-flow-active'));marked=[];state={phase:'idle',progress:0,visible:false,paused:staticMode,paints};return;}
    // These few reading anchors also move during reveals and the video-scale transition.
    // Group their layout reads before painting so the route follows the actual visible edges.
    measure();
    const axis=projection(),a={x:axis.start.x,y:axis.start.y+y,label:'axis-start'},b={x:axis.end.x,y:axis.end.y+y,label:'axis-end'};
    const ending={x:c.cx,y:c.cy-radius-7,label:'enquiry-edge',el:contactButton};
    const route=anchors.slice(0,-1).map(item=>({...item}));route.push(ending);
    const exitBlend=ease((y-(e.bottom-height))/(height*.55));
    // Once the actual assembly fades, its two points retire into the service margin.
    // During the mechanical overlap they remain exact projected model coordinates.
    if(exitBlend>0&&route.length){
      const rail=route[0].x;
      a.x+=(rail-a.x)*exitBlend;a.y+=(rects.expertise.top-height*.28-a.y)*exitBlend;
      b.x+=(rail-b.x)*exitBlend;b.y+=(rects.expertise.top-32-b.y)*exitBlend;
    }
    // All content anchors are after the mechanical stage; no inferred business steps are added.
    const points=[a,b,...route],path=samplePath(points),axisLength=path.lengths[0]||1;
    const mechanical=e.top+e.height-height;
    const departure=ease((p-.68)/.32),scanY=y+height*.55;
    let travelled=y<mechanical?axisLength*departure:lengthAtY(path,scanY,axisLength);
    if(y>=mechanical && scanY<b.y)travelled=axisLength;
    const arrival=clamp((y-(ending.y-height*.75))/(height*.20));
    if(arrival>0){const lastLength=path.lengths[path.lengths.length-2]||0;travelled=Math.max(travelled,lastLength+(path.length-lastLength)*ease(arrival));}
    travelled=clamp(travelled,0,path.length);const tip=atLength(path,travelled);
    const isLight=(rects.archive.top<scanY&&rects.questions.bottom>scanY);
    const alpha=ease((p-.66)/.13);
    ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';
    // Low-contrast physical channel, a warm completed route, and a compact travelling highlight.
    stroke(path,0,path.length,isLight?'rgba(108,61,29,.23)':'rgba(234,135,79,.19)',width<=800?1.1:1.35);
    stroke(path,0,staticMode?path.length:travelled,isLight?'rgba(163,66,26,.55)':'rgba(247,135,73,.55)',width<=800?1.45:1.8);
    if(!staticMode) {
      stroke(path,Math.max(0,travelled-(width<=800?115:220)),travelled,isLight?'#b54f25':'#ffae6b',width<=800?2.1:2.8,12);
      ctx.beginPath();ctx.arc(tip.x,tip.y-y,width<=800?3.2:4.4,0,Math.PI*2);ctx.fillStyle=isLight?'#b64b23':'#ffcf91';ctx.shadowColor='#ff7a38';ctx.shadowBlur=19;ctx.fill();ctx.shadowBlur=0;
    }
    const activeNodes=[],currentMarked=[];
    route.forEach((item,i)=>{
      const distance=path.lengths[i+1]||0,active=staticMode||Math.abs(travelled-distance)<height*.26;
      if(item.el&&item.el!==contactButton){item.el.classList.toggle('is-flow-active',active);currentMarked.push(item.el);}
      if(item.label==='enquiry-edge')return;
      if(item.y-y < -20 || item.y-y>height+20)return;
      const r=active?5.2:3;
      ctx.beginPath();ctx.arc(item.x,item.y-y,r,0,Math.PI*2);ctx.fillStyle=isLight?'#dbe2dc':'#16221e';ctx.fill();ctx.strokeStyle=active?(isLight?'#a34d26':'#ffb87b'):(isLight?'#a77655':'#a86b42');ctx.lineWidth=active?1.8:1;ctx.stroke();
      if(active){activeNodes.push(item.label);ctx.beginPath();ctx.moveTo(item.x+9,item.y-y);ctx.lineTo(item.x+(width<=800?14:19),item.y-y);ctx.stroke();}
    });
    marked.forEach(el=>{if(!currentMarked.includes(el))el.classList.remove('is-flow-active')});marked=currentMarked;
    // A rotor-like rim resolves precisely around the actual CTA, never around a decorative surrogate.
    if(arrival>0||staticMode){
      const cx=c.cx,cy=c.cy-y,rr=radius+7;
      const burst=staticMode?.12:Math.sin(Math.PI*arrival)*.8;
      contactButton.style.setProperty('--flow-arrival',String(burst));
      ctx.beginPath();ctx.arc(cx,cy,rr,-Math.PI/2,-Math.PI/2+Math.PI*2*(staticMode?1:ease(arrival)));
      ctx.strokeStyle=isLight?'#bd5b29':`rgba(255,169,100,${.3+burst*.65})`;ctx.lineWidth=2+burst*2;ctx.shadowBlur=burst*23;ctx.shadowColor='#ff672d';ctx.stroke();ctx.shadowBlur=0;
      for(let n=0;n<8;n++){const angle=n*Math.PI/4-Math.PI/2,light=staticMode||n/8<arrival;ctx.beginPath();ctx.arc(cx+Math.cos(angle)*(rr+7),cy+Math.sin(angle)*(rr+7),width<=800?1.8:2.3,0,Math.PI*2);ctx.fillStyle=light?'#ffb87b':'#b77a4640';ctx.fill();}
    }
    ctx.globalAlpha=1;paints++;
    const progress=path.length?travelled/path.length:0;
    state={phase:arrival>=1?'settled':arrival>0?'arrival':p<1?'axis':'flow',progress,visible:true,paused:staticMode,reduced:reduce.matches,
      axis,points:points.map(item=>({x:item.x,y:item.y-y,documentY:item.y,label:item.label})),
      tip:{x:tip.x,y:tip.y-y},contact:{center:{x:c.cx,y:c.cy-y},radius,edge:{x:ending.x,y:ending.y-y}},
      endpointError:Math.abs(Math.hypot(ending.x-c.cx,ending.y-c.cy)-(radius+7)),arrival,activeNodes,paints};
    canvas.dataset.phase=state.phase;canvas.dataset.progress=progress.toFixed(5);
  }
  function schedule(remeasure=false){if(remeasure)dirty=true;if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);}
  window.GDCinematicFlow={getState:()=>state,refresh:()=>schedule(true)};
  addEventListener('gd:cinema',()=>schedule());addEventListener('scroll',()=>schedule(),{passive:true});
  // A scroll jump sets a camera target; the model then settles over several real render frames.
  // Paint from that producer's completed frame, not from the earlier scroll event. No idle loop.
  addEventListener('gd:mechanical-frame',()=>{
    if(document.hidden)return;
    const current=window.GDCompanyMotion?.get('engineering');
    if(!current||!current.visible||current.progress<.66||current.exit>.6)return;
    if(frame){cancelAnimationFrame(frame);frame=0;}
    draw();
  });
  addEventListener('resize',()=>schedule(true),{passive:true});addEventListener('yx:language',()=>schedule(true));
  addEventListener('yx:motion',e=>{paused=!!e.detail?.paused;schedule(true)});reduce.addEventListener('change',()=>schedule(true));
  document.addEventListener('toggle',()=>schedule(true),true);document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0}else schedule(true)});
  const observer=new ResizeObserver(()=>schedule(true));sectionIds.forEach(id=>{const el=document.getElementById(id);if(el)observer.observe(el)});observer.observe(contactButton);
  const mutations=new MutationObserver(()=>schedule(true));
  document.querySelectorAll('#capabilities,#expertise,#team,#archive,#questions,#contact').forEach(el=>mutations.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']}));
  contactButton.addEventListener('pointermove',()=>schedule());contactButton.addEventListener('pointerleave',()=>schedule());
  document.fonts?.ready.then(()=>schedule(true));addEventListener('load',()=>schedule(true),{once:true});schedule(true);
})();
