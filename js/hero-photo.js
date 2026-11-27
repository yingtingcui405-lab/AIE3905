/* Preserve the original photograph. Animate its machined rotor surface in place. */
(() => {
 const canvas=document.querySelector('#hero-photo-canvas'),section=document.querySelector('.hero-scroll');if(!canvas||!section)return;
 const img=canvas.parentElement.querySelector('img'),ctx=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
 let time=0,last=0,frame=0,visible=false,ready=false,w=1,h=1,dpr=1,paused=document.documentElement.classList.contains('motion-paused');
 const cx=973,cy=553,rx=246,ry=324;
 const surface=document.createElement("canvas");surface.width=surface.height=640;const sc=surface.getContext("2d");
 function prepareSurface(){sc.setTransform(320/rx,0,0,320/ry,320-cx*320/rx,320-cy*320/ry);sc.drawImage(img,0,0);sc.save();sc.setTransform(1,0,0,1,0,0);sc.beginPath();sc.rect(0,0,320,640);sc.clip();sc.setTransform(-320/rx,0,0,320/ry,320+cx*320/rx,320-cy*320/ry);sc.drawImage(img,0,0);sc.restore()}
 function ellipse(r){ctx.ellipse(cx,cy,rx*r,ry*r,-.035,0,Math.PI*2)}
 function draw(){if(!ready)return;const raw=window.GDCompanyMotion?.get('top').progress ?? Math.min(1,Math.max(0,-section.getBoundingClientRect().top/Math.max(1,section.offsetHeight-innerHeight))),p=paused||reduce.matches?0:raw*raw*(3-2*raw),small=innerWidth<800;
  const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight)*(1+p*(small?.29:.45)),x=(w-img.naturalWidth*scale)*(small?.67:.6+p*.26),y=(h-img.naturalHeight*scale)*.5;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.translate(x,y);ctx.scale(scale,scale);ctx.drawImage(img,0,0);
  // Only the disk's swept surface rotates; caliper, suspension, and body retain the original photograph.
  ctx.save();ctx.beginPath();ellipse(.968);ellipse(.642);ctx.clip('evenodd');ctx.translate(cx,cy);ctx.rotate(-.035);ctx.scale(rx,ry);ctx.rotate(time*.095+p*.75);ctx.drawImage(surface,-1,-1,2,2);ctx.restore();
  // Foreground caliper occludes the rotating disk exactly as it does in the photograph.
  ctx.save();ctx.beginPath();ctx.moveTo(642,762);ctx.lineTo(647,466);ctx.lineTo(740,276);ctx.lineTo(822,254);ctx.lineTo(858,329);ctx.lineTo(827,404);ctx.lineTo(778,627);ctx.lineTo(779,710);ctx.lineTo(751,763);ctx.closePath();ctx.clip();ctx.drawImage(img,0,0);ctx.restore();
  // A restrained studio reflection travels over the brushed surface, never over the background.
  ctx.save();ctx.beginPath();ellipse(.96);ellipse(.64);ctx.clip('evenodd');ctx.globalCompositeOperation='screen';const beam=850+Math.sin(time*.38)*260;const g=ctx.createLinearGradient(beam-90,0,beam+90,0);g.addColorStop(0,'#fff0');g.addColorStop(.5,'#e6f4ff22');g.addColorStop(1,'#fff0');ctx.fillStyle=g;ctx.fillRect(690,210,570,690);ctx.restore();
  section.style.setProperty('--mechanical-progress',String(p));section.dataset.photoFrame=String(Math.floor(time*10));section.dataset.photoPhase=(time*.095+p*.75).toFixed(3);
 }
 window.GDHeroPhoto={getPose:()=>{if(!ready)return null;const raw=window.GDCompanyMotion?.get('top').progress||0,p=paused||reduce.matches?0:raw*raw*(3-2*raw),small=innerWidth<800;const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight)*(1+p*(small?.29:.45)),x=(w-img.naturalWidth*scale)*(small?.67:.6+p*.26),y=(h-img.naturalHeight*scale)*.5;return {cx:x+cx*scale,cy:y+cy*scale,rx:rx*scale,ry:ry*scale,rotation:-.035};}};
 function tick(now){frame=0;if(!visible||document.hidden||reduce.matches||paused)return;const dt=last?now-last:33;if(dt<32){frame=requestAnimationFrame(tick);return}last=now;time+=Math.min(dt,80)/1000;draw();frame=requestAnimationFrame(tick)}
 function start(){if(ready&&visible&&!frame&&!reduce.matches&&!paused&&!document.hidden)frame=requestAnimationFrame(tick)}
 function resize(){w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);draw()}
 function loaded(){prepareSurface();ready=true;canvas.parentElement.classList.add('photo-ready');resize();start()}
 if(img.complete&&img.naturalWidth)loaded();else img.addEventListener('load',loaded,{once:true});
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){draw();start()}else{cancelAnimationFrame(frame);frame=0;last=0}}).observe(section);
 addEventListener('gd:cinema',()=>{if(visible)draw()});addEventListener('yx:motion',e=>{paused=!!e.detail?.paused;cancelAnimationFrame(frame);frame=0;last=0;draw();start()});addEventListener('resize',resize);addEventListener('scroll',()=>{if(reduce.matches)draw()},{passive:true});document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(frame);frame=0;last=0;start()});reduce.addEventListener('change',()=>{cancelAnimationFrame(frame);frame=0;draw();start()});
})();
