/* Original editorial brand carousel and animated network based on the company's map. */
(() => {
 const reduce=matchMedia('(prefers-reduced-motion:reduce)'),root=document.documentElement;
 const dict=()=>window.YX_CONTENT[root.lang.startsWith('zh')?'zh':root.lang==='en'?'en':'ru'];
 const vehicles=[
  ['Mercedes-Benz','mercedes-benz',0],['BMW','bmw',0],['Land Rover','land-rover',0],['Porsche','porsche',0],['Jaguar','jaguar',0],['Audi','audi',0],['Volkswagen','volkswagen',0],
  ['Acura','acura',1],['Lexus','lexus',1],['Infiniti','infiniti',1],['Toyota','toyota',1],['Honda','honda',1],['Nissan','nissan',1],['Mitsubishi','mitsubishi',1],
  ['Geely','geely',2],['BYD','byd',2],['NIO','nio',2],['Hongqi','hongqi',2],['AITO','aito',2],['Chery','chery',2],['Changan','changan',2],['Great Wall','great-wall',2],['Li Auto','li-auto',2]
 ];
 const supplierNames=['BOSCH','SKF','HELLA','Rheinmetall','Schaeffler','LuK','INA','FAG','MAHLE','Nissens','Corteco','ZF','MANN-FILTER','Brembo','DENSO','Continental','Valeo','TEXTAR','BILSTEIN','Hengst','LEMFÖRDER','TRW','Gates','DAYCO','BorgWarner','DANA','Magneti Marelli','febi bilstein','VDO','ULO','AMK','BERU','DELPHI','STABILUS','Vibracoustic','PIERBURG','KS','elring','NEXUS'];
 const crops={'BOSCH':[16,12,274,72],'SKF':[644,18,156,87],'HELLA':[445,215,145,123],'MAHLE':[218,273,221,59],'Nissens':[20,175,168,88],'Corteco':[206,512,128,68],'ZF':[16,592,130,130],'MANN-FILTER':[634,526,164,105],'Brembo':[480,444,180,41],'DENSO':[494,512,128,52],'Schaeffler':[274,663,244,37],'TRW':[528,691,105,36],'LuK':[275,724,57,45],'INA':[345,707,77,78],'FAG':[432,728,81,34],'Continental':[171,584,163,46],'Valeo':[608,206,196,109],'TEXTAR':[18,274,190,70],'BILSTEIN':[16,363,187,91],'Hengst':[16,476,158,105],'LEMFÖRDER':[341,508,131,130],'Gates':[657,640,149,85],'DAYCO':[14,728,250,50],'BorgWarner':[576,737,228,39],'DANA':[26,92,162,79],'Magneti Marelli':[482,575,141,86],'febi bilstein':[535,19,87,93],'VDO':[211,89,102,41],'ULO':[342,84,140,55],'AMK':[247,152,184,49],'BERU':[488,117,122,91],'DELPHI':[618,131,186,72],'STABILUS':[228,216,203,31],'Vibracoustic':[593,325,200,47],'PIERBURG':[526,379,161,66],'KS':[697,391,103,124],'elring':[153,636,109,78],'NEXUS':[320,26,202,60]};
 const showroom=document.querySelector('.brand-showroom');
 if(showroom){
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
  const carousel=showroom.querySelector('.brand-carousel'),index=showroom.querySelector('.brand-index'),focus=showroom.querySelector('[data-focused-brand]'),stage=showroom.querySelector('.brand-stage'),modes=[...showroom.querySelectorAll('[data-brand-mode]')];
  const sticky=showroom.querySelector('.brand-showroom-sticky');
  const room=document.createElement('div');room.className='showroom-room';room.setAttribute('aria-hidden','true');
  room.innerHTML='<div class="showroom-far-wall"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="showroom-light-rail"></div><div class="showroom-floor"></div><div class="showroom-near-frame"><i></i><i></i></div><div class="showroom-exit-glow"></div>';
  sticky.prepend(room);
  const groups=[];let camera=0,targetCamera=0,travel=0,targetTravel=0,selectedMode=-1,selectedItem=-1,owner='idle',visible=false,frame=0,last=0,paused=reduce.matches||root.classList.contains('motion-paused'),lastY=scrollY,autoTimer=0,drag=null,suppressClick=0,lastProgress=-1,appliedOwner='',lastWidth=innerWidth;
  const wrap=(v,n)=>((v%n)+n)%n;
  const nearest=(v,current,n)=>v+Math.round((current-v)/n)*n;
  for(let m=0;m<4;m++){
   const items=m<3?vehicles.filter(v=>v[2]===m).map(v=>({name:v[0],image:'assets/company/vehicle-brands/'+v[1]+'.png'})):supplierNames.map(name=>({name,crop:crops[name]}));
   const layer=document.createElement('div');layer.className='showroom-group';layer.dataset.brandGroup=String(m);
   const list=document.createElement('div');list.className='brand-index-group';list.hidden=m!==0;
   const group={items,layer,list,cards:[],names:[],position:0,target:0,wasOn:false};
   items.forEach((item,i)=>{
    const card=document.createElement('button');card.type='button';card.className='brand-panel';card.tabIndex=-1;card.setAttribute('aria-label',item.name);
    if(item.image){const img=document.createElement('img');img.src=item.image;img.alt=item.name;img.loading='lazy';card.append(img)}
    else if(item.crop){const [x,y,w,h]=item.crop;card.innerHTML=`<svg viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="${item.name}"><defs><clipPath id="showroom-supplier-${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath></defs><g clip-path="url(#showroom-supplier-${i})"><image href="assets/company/history/brand-wall.webp" width="819" height="789"/></g></svg>`}
    else{const word=document.createElement('strong');word.textContent=item.name;card.append(word)}
    const label=document.createElement('span');label.textContent=item.name;card.append(label);card.addEventListener('click',()=>{if(performance.now()>suppressClick)choose(m,i)});layer.append(card);group.cards.push(card);
    const name=document.createElement('button');name.type='button';name.textContent=item.name;name.addEventListener('click',()=>choose(m,i));list.append(name);group.names.push(name);
   });
   carousel.append(layer);index.append(list);groups.push(group);
  }
  // All four layers persist. A group change moves the same camera rather than rebuilding cards at zero.
  function selectReadout(m,i){
   if(m===selectedMode&&i===selectedItem)return;
   selectedMode=m;selectedItem=i;const group=groups[m],n=group.items.length;
   focus.textContent=group.items[i].name;
   showroom.querySelector('.showroom-counter').textContent=String(i+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
   showroom.querySelector('[data-brand-position]').textContent=String(i+1).padStart(2,'0');
   modes.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===m)));
   groups.forEach((g,j)=>{g.list.hidden=j!==m;g.names.forEach((b,k)=>b.setAttribute('aria-pressed',String(j===m&&k===i)))});
   const button=group.names[i];index.scrollTo({left:Math.max(0,button.offsetLeft-index.offsetLeft-index.clientWidth/2+button.offsetWidth/2),behavior:'instant'});
   showroom.dataset.brand=group.items[i].name;showroom.dataset.brandMode=String(m);
  }
  function draw(){
   const compact=innerWidth<=800,w=showroom.clientWidth,spacing=compact?182:Math.min(270,w*.195),shift=compact?w*.7:w*.57;
   const activeMode=clamp(Math.round(camera),0,3),active=wrap(Math.round(groups[activeMode].position),groups[activeMode].items.length);
   groups.forEach((group,m)=>{
    const delta=m-camera,distance=Math.abs(delta),on=distance<1.05;
    group.layer.style.visibility=on?'visible':'hidden';group.layer.style.opacity=String(clamp(1-distance*.93));
    group.layer.style.transform=`translate3d(${delta*shift}px,${distance*24}px,${-distance*320}px) rotateY(${-delta*(compact?8:16)}deg) scale(${1-distance*.12})`;
    group.layer.style.pointerEvents=m===activeMode?'auto':'none';group.layer.setAttribute('aria-hidden',String(m!==activeMode));
    if(!on){if(group.wasOn)group.cards.forEach(card=>{card.tabIndex=-1;card.setAttribute('aria-current','false')});group.wasOn=false;return}
    group.wasOn=true;
    const n=group.items.length;
    group.cards.forEach((card,i)=>{
     let d=wrap(i-group.position,n);if(d>n/2)d-=n;const a=Math.abs(d);
     card.style.transform=`translate3d(${d*spacing}px,${a*(compact?8:15)}px,${-a*(compact?115:190)}px) rotateY(${-Math.sign(d)*Math.min(a,1.7)*(compact?20:29)}deg)`;
     card.style.opacity=String(clamp(1-a*.22));card.style.visibility=on&&a<3.7?'visible':'hidden';card.style.zIndex=String(30-Math.round(a*5));card.tabIndex=m===activeMode&&i===active?0:-1;card.setAttribute('aria-current',String(m===activeMode&&i===active));
    });
   });
   const movement=paused?0:travel*2-1;
   room.style.setProperty('--showroom-far-x',`${-movement*(compact?48:230)}px`);
   room.style.setProperty('--showroom-floor-x',`${-movement*(compact?95:430)}px`);
   room.style.setProperty('--showroom-near-x',`${-movement*(compact?155:840)}px`);
   room.style.setProperty('--showroom-camera-angle',`${movement*(compact?2:6)}deg`);
   room.style.setProperty('--showroom-exit',String(ease((travel-.86)/.14)));
   showroom.style.setProperty('--showroom-progress',travel.toFixed(4));
   showroom.dataset.brandPhase=groups[activeMode].position.toFixed(3);showroom.dataset.showroomCamera=camera.toFixed(4);showroom.dataset.showroomOwner=owner;
   selectReadout(activeMode,active);
  }
  function stop(){cancelAnimationFrame(frame);frame=0;last=0;clearTimeout(autoTimer);autoTimer=0}
  function tick(now){
   frame=0;if(!visible||document.hidden)return;
   const dt=Math.min(.05,last?(now-last)/1000:.016);last=now;const factor=paused?1:1-Math.exp(-dt*8.5);
   camera+=(targetCamera-camera)*factor;travel+=(targetTravel-travel)*factor;
   let moving=Math.abs(targetCamera-camera)+Math.abs(targetTravel-travel);
   groups.forEach(g=>{g.position+=(g.target-g.position)*factor;moving+=Math.abs(g.target-g.position)});
   draw();if(moving>.0005&&!paused)frame=requestAnimationFrame(tick);else{last=0;scheduleAuto()}
  }
  function start(){
   if(paused||document.hidden||!visible){camera=targetCamera;travel=targetTravel;groups.forEach(g=>g.position=g.target);draw();return}
   if(!frame)frame=requestAnimationFrame(tick);
  }
  function scheduleAuto(){
   clearTimeout(autoTimer);autoTimer=0;
   // Idle rotation is allowed only before a visitor takes control; it never overrides a selected brand.
   if(owner==='idle'&&visible&&!paused&&!document.hidden)autoTimer=setTimeout(()=>{const g=groups[Math.round(targetCamera)];g.target+=1;start()},4800);
  }
  function takeManual(){owner='manual';clearTimeout(autoTimer);autoTimer=0}
  function choose(m,i){takeManual();targetCamera=m;const g=groups[m];g.target=nearest(i,g.position,g.items.length);start()}
  function step(direction){takeManual();const m=clamp(Math.round(targetCamera),0,3);groups[m].target=Math.round(groups[m].target)+direction;start()}
  function storyProgress(){const shared=window.GDCompanyMotion?.get('brand-atlas');if(shared)return shared.progress;const r=showroom.getBoundingClientRect();return clamp(-r.top/Math.max(1,showroom.offsetHeight-innerHeight))}
  function followStory(){
   if(owner==='manual'||paused)return;
   const p=storyProgress();
   if(Math.abs(p-lastProgress)<.00001&&appliedOwner===owner&&lastWidth===innerWidth)return;
   lastProgress=p;appliedOwner=owner;lastWidth=innerWidth;
   const scaled=Math.min(3.99999,p*4),m=Math.floor(scaled),local=scaled-m;
   targetTravel=p;
   targetCamera=m+(m<3?ease((local-.67)/.33):0);
   groups.forEach((g,j)=>{
    const localProgress=clamp((scaled-j)/.67);
    // The cinematic pass samples the wall; every supplier remains available in the complete name rail.
    const position=localProgress*Math.min(g.items.length-1,7);
    g.target=nearest(position,g.position,g.items.length);
   });
   start();
  }
  modes.forEach((button,m)=>button.addEventListener('click',()=>{takeManual();targetCamera=m;start()}));
  showroom.querySelector('[data-brand-prev]').addEventListener('click',()=>step(-1));showroom.querySelector('[data-brand-next]').addEventListener('click',()=>step(1));
  showroom.addEventListener('keydown',event=>{
   if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();step(event.key==='ArrowRight'?1:-1)}
   else if(event.key==='Home'||event.key==='End'){event.preventDefault();const m=clamp(Math.round(targetCamera),0,3);choose(m,event.key==='Home'?0:groups[m].items.length-1)}
  });
  stage.style.touchAction='pan-y';
  stage.addEventListener('pointerdown',event=>{if(event.button!==0)return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,position:groups[clamp(Math.round(targetCamera),0,3)].position,mode:clamp(Math.round(targetCamera),0,3),active:false}});
  stage.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.active&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.25){drag.active=true;takeManual();stage.setPointerCapture(event.pointerId)}
   if(!drag.active)return;if(event.cancelable)event.preventDefault();groups[drag.mode].target=drag.position-dx/(innerWidth<=800?170:245);start();
  });
  function endDrag(event){if(!drag||event.pointerId!==drag.id)return;if(drag.active){groups[drag.mode].target=Math.round(groups[drag.mode].target);suppressClick=performance.now()+160;start()}if(stage.hasPointerCapture(event.pointerId))stage.releasePointerCapture(event.pointerId);drag=null}
  stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
  addEventListener('scroll',()=>{const moved=Math.abs(scrollY-lastY)>1;lastY=scrollY;if(moved&&!drag){owner='scroll';clearTimeout(autoTimer);followStory()}},{passive:true});
  addEventListener('gd:cinema',event=>{const nextPaused=!!event.detail.paused||!!event.detail.reduced||reduce.matches;if(nextPaused!==paused){paused=nextPaused;stop();lastProgress=-1;if(paused){targetCamera=Math.round(camera);groups.forEach(g=>g.target=Math.round(g.position));start()}}followStory()});
  addEventListener('yx:motion',event=>{paused=!!event.detail.paused||reduce.matches;stop();lastProgress=-1;if(paused){targetCamera=Math.round(camera);groups.forEach(g=>g.target=Math.round(g.position))}else followStory();start()});
  reduce.addEventListener('change',()=>{paused=reduce.matches||root.classList.contains('motion-paused');stop();lastProgress=-1;followStory();start()});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){followStory();start()}else stop()},{rootMargin:'120px'}).observe(showroom);
  document.addEventListener('visibilitychange',()=>{stop();if(!document.hidden){followStory();start()}});
  addEventListener('resize',()=>{followStory();draw()});addEventListener('yx:language',()=>{selectedMode=-1;draw();followStory()});
  followStory();draw();
 }
 const atlas=document.querySelector('.network-atlas');
 if(atlas){
  const cities=[
   ['济南','Цзинань',697,365,'v5North',''],['北京','Пекин',682,294,'v5North',''],['合肥','Хэфэй',695,444,'v5East',''],['南京','Нанкин',726,421,'v5East',''],['成都','Чэнду',456,483,'v5West',''],['重庆','Чунцин',543,509,'v5West','渝北 / Юйбэй'],['南宁','Наньнин',582,641,'v5South',''],['柳州','Лючжоу',599,600,'v5South',''],['南昌','Наньчан',695,536,'v5Central',''],['福州','Фучжоу',734,559,'v5East','厦门 / Сямынь'],['长沙','Чанша',627,554,'v5Central','衡阳 / Хэнъян'],['贵阳','Гуйян',558,566,'v5West','遵义 / Цзуньи'],['佛山','Фошань',666,623,'v5South','顺德 / Шуньдэ'],['东莞','Дунгуань',707,642,'v5South','虎门 / Хумэнь'],['中山','Чжуншань',676,658,'v5South','珠海 / Чжухай'],['广州','Гуанчжоу',690,630,'v5South','番禺 / Паньюй · 天河 / Тяньхэ · 花都 / Хуаду']
  ];
  const ns='http://www.w3.org/2000/svg',routes=atlas.querySelector('.network-routes'),pins=atlas.querySelector('.network-pins'),switches=atlas.querySelector('.city-switches');let active=0,time=0,last=0,frame=0,visible=false,lock=0,lastAuto=0;
  const buttons=[],paths=[],dots=[];cities.forEach((c,i)=>{const path=document.createElementNS(ns,'path');const tx=870,ty=100+i*36;path.setAttribute('d',`M ${c[2]} ${c[3]} H ${Math.max(c[2]+25,740+i*5)} V ${ty} H ${tx}`);path.classList.add('map-route');path.setAttribute('pathLength','100');routes.append(path);paths.push(path);const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',c[2]);dot.setAttribute('cy',c[3]);dot.setAttribute('r','4');dot.classList.add('map-pin');pins.append(dot);dots.push(dot);const btn=document.createElement('button');btn.type='button';btn.addEventListener('click',()=>{lock=time+12;select(i)});switches.append(btn);buttons.push(btn)});
  const cityEnglish=['Jinan','Beijing','Hefei','Nanjing','Chengdu','Chongqing','Nanning','Liuzhou','Nanchang','Fuzhou','Changsha','Guiyang','Foshan','Dongguan','Zhongshan','Guangzhou'];
  const forwardEnglish={'渝北':'Yubei','厦门':'Xiamen','衡阳':'Hengyang','遵义':'Zunyi','顺德':'Shunde','虎门':'Humen','珠海':'Zhuhai','番禺':'Panyu','天河':'Tianhe','花都':'Huadu'};
  function select(i){active=(i+cities.length)%cities.length;const c=cities[active],zh=root.lang.startsWith('zh'),d=dict();buttons.forEach((b,j)=>{b.textContent=root.lang==='en'?cityEnglish[j]:cities[j][zh?0:1];b.setAttribute('aria-pressed',String(j===active))});paths.forEach((p,j)=>p.classList.toggle('is-active',j===active));dots.forEach((p,j)=>{p.classList.toggle('is-active',j===active);p.setAttribute('r',j===active?'7':'3')});atlas.querySelector('.city-name').textContent=root.lang==='en'?cityEnglish[active]:c[zh?0:1];atlas.querySelector('.city-region').textContent=d[c[4]];atlas.querySelector('.city-forward').textContent=c[5]?(d.v5Forward+' · '+c[5].split(' · ').map(s=>root.lang==='en'?forwardEnglish[s.split(' / ')[0]]:s.split(' / ')[zh?0:1]).join(' · ')):d.v5Service;atlas.querySelector('.network-counter').textContent=String(active+1).padStart(2,'0')+' / 16';atlas.dataset.city=c[1]}
  function tick(now){frame=0;if(!visible||document.hidden||reduce.matches)return;const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;time+=dt;if(time>lock&&time-lastAuto>4){select(active+1);lastAuto=time}atlas.style.setProperty('--map-time',time);atlas.dataset.networkFrame=String(Math.floor(time*10));frame=requestAnimationFrame(tick)}
  function start(){if(!frame&&visible&&!document.hidden&&!reduce.matches)frame=requestAnimationFrame(tick)}
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)start();else{cancelAnimationFrame(frame);frame=0;last=0}}).observe(atlas);
  addEventListener('yx:language',()=>select(active));addEventListener('scroll',()=>{const r=atlas.getBoundingClientRect();atlas.style.setProperty('--map-progress',Math.min(1,Math.max(0,-r.top/Math.max(1,atlas.offsetHeight-innerHeight))))},{passive:true});reduce.addEventListener('change',()=>{cancelAnimationFrame(frame);frame=0;start()});document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(frame);frame=0;last=0;start()});select(0);
 }
})();
