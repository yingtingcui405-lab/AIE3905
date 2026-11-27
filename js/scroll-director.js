/* Bounded wheel motion. The document remains native, selectable and keyboard-scrollable. */
(() => {
  // Company story animates the camera; leave wheel, touch and keyboard scrolling native.
  if (document.body.dataset.page === "company") return;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let destination=scrollY,frame=0,last=0,own=false;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function nested(target,dy){for(let el=target;el&&el!==document.body;el=el.parentElement){if(el.matches('dialog,input,textarea,select,video,[contenteditable="true"]'))return true;const st=getComputedStyle(el);if(/auto|scroll/.test(st.overflowY)&&el.scrollHeight>el.clientHeight+2){if(dy>0&&el.scrollTop+el.clientHeight<el.scrollHeight-1||dy<0&&el.scrollTop>0)return true}}return false}
  function cap(){let speed=1200;document.querySelectorAll('[data-scroll-cap]').forEach(section=>{const r=section.getBoundingClientRect();if(r.top<innerHeight*.4&&r.bottom>innerHeight*.65)speed=Math.min(speed,Number(section.dataset.scrollCap)||1200)});return speed}
  function tick(now){frame=0;const dt=Math.min(.035,last?(now-last)/1000:.016);last=now;const difference=destination-scrollY;if(Math.abs(difference)<.6){last=0;return}const max=cap()*dt;const step=clamp(difference*(1-Math.exp(-dt*12)),-max,max);own=true;window.scrollTo({top:scrollY+step,behavior:'instant'});own=false;frame=requestAnimationFrame(tick)}
  addEventListener('wheel',event=>{
    if(reduced.matches||event.ctrlKey||event.metaKey||event.altKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||nested(event.target,event.deltaY)||document.querySelector('dialog[open]'))return;
    const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);if(!dy)return;
    const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
    if((scrollY<=0&&dy<0)||(scrollY>=max-1&&dy>0))return;
    event.preventDefault();if(!frame||Math.sign(dy)!==Math.sign(destination-scrollY))destination=scrollY;
    // Discard excessive accumulated momentum; a fast fling cannot queue many screens.
    destination=clamp(destination+clamp(dy,-170,170),Math.max(0,scrollY-240),Math.min(max,scrollY+240));
    if(!frame)frame=requestAnimationFrame(tick);
  },{passive:false});
  function cancel(){cancelAnimationFrame(frame);frame=0;last=0;destination=scrollY}
  addEventListener('pointerdown',cancel,{passive:true});addEventListener('touchstart',cancel,{passive:true});addEventListener('keydown',cancel);addEventListener('hashchange',cancel);addEventListener('resize',cancel);
  addEventListener('scroll',()=>{if(!frame&&!own)destination=scrollY},{passive:true});
  reduced.addEventListener('change',cancel);
})();
