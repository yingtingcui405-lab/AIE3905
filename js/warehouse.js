/* Procedural warehouse chapter: storage zones, picking and consolidation. */
(() => {
  const canvas=document.getElementById('warehouse-canvas'),section=document.getElementById('warehouse');if(!canvas||!section||!window.THREE)return;
  const T=window.THREE,reduced=matchMedia('(prefers-reduced-motion:reduce)');let renderer;
  try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2}catch(_){section.classList.add('warehouse-fallback');return}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,100),world=new T.Group();scene.add(world);
  scene.add(new T.HemisphereLight(0xf2f4ed,0x364036,2.5));const light=new T.DirectionalLight(0xffffff,3);light.position.set(2,9,5);scene.add(light);const rim=new T.DirectionalLight(0xff824c,1.2);rim.position.set(-4,3,-5);scene.add(rim);
  const metal=new T.MeshStandardMaterial({color:0x687e7d,metalness:.72,roughness:.34}),shelfMat=new T.MeshStandardMaterial({color:0x273934,metalness:.65,roughness:.4}),amber=new T.MeshStandardMaterial({color:0xf15c2d,metalness:.25,roughness:.35}),paper=new T.MeshStandardMaterial({color:0xdce2ce,metalness:.05,roughness:.65});
  function box(w,h,d,mat,x,y,z,parent=world){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh}
  box(12,.1,7,new T.MeshStandardMaterial({color:0x18261f,roughness:.9}),0,-.15,0);
  const grid=new T.GridHelper(12,24,0x506454,0x2d4436);grid.position.y=-.085;world.add(grid);
  const zones=[],zoneMats=[];
  for(let zone=0;zone<3;zone++){
    const group=new T.Group();group.position.x=(zone-1)*3.65;world.add(group);zones.push(group);
    const m=new T.MeshStandardMaterial({color:zone===2?0xea784e:zone===1?0x9daea6:0xd4d8c9,roughness:.65});zoneMats.push(m);
    const itemGeo=new T.BoxGeometry(.55,.47,.5),items=new T.InstancedMesh(itemGeo,m,48);group.add(items);let at=0;const dummy=new T.Object3D();
    [-1.5,1.1].forEach(z=>{
      [-1.32,0,1.32].forEach(x=>box(.065,2.8,.08,metal,x,1.3,z,group));
      [-1.32,0,1.32].forEach(x=>box(.065,2.8,.08,metal,x,1.3,z+.7,group));
      [.15,1,1.85,2.7].forEach(y=>{box(2.76,.065,.87,shelfMat,0,y,z+.35,group);box(2.76,.06,.05,amber,0,y+.02,z-.07,group)});
      for(let level=0;level<3;level++)for(let bay=0;bay<4;bay++)for(let depth=0;depth<2;depth++){dummy.position.set(-1+bay*.66,.45+level*.85,z+.1+depth*.36);dummy.scale.set(1,1+(bay%2)*.1,.62);dummy.updateMatrix();items.setMatrixAt(at++,dummy.matrix)}
    });
    // Lighted zone marker on the floor.
    const marker=box(2.7,.018,.18,amber,0,-.07,-2.1,group);marker.userData.zone=zone;
  }
  const conveyor=new T.Group();world.add(conveyor);box(10,.1,.75,shelfMat,0,.12,2.65,conveyor);for(let k=0;k<24;k++)box(.035,.04,.68,metal,-4.8+k*.42,.2,2.65,conveyor);
  const parcels=[];for(let k=0;k<6;k++){const mesh=box(.48,.42,.46,paper,0,.43,2.65,conveyor);box(.07,.015,.47,amber,0,.218,0,mesh);parcels.push(mesh)}
  const picker=new T.Group();world.add(picker);box(.55,.15,.4,amber,0,.15,0,picker);box(.08,1.25,.06,metal,.16,.72,0,picker);box(.42,.06,.45,paper,-.08,.66,0,picker);
  const selectors=[...section.querySelectorAll('[data-warehouse-zone]')],steps=[...section.querySelectorAll('[data-warehouse-process]')];let selected=0,frame=0,visible=false,time=0,last=0,lockedUntil=0;
  function select(index){selected=index;selectors.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));zoneMats.forEach((m,i)=>{m.emissive.setHex(i===index?0x533320:0x000000);m.emissiveIntensity=.4});section.dataset.zone=String(index)}
  selectors.forEach((b,i)=>b.addEventListener('click',()=>{select(i);lockedUntil=time+12;paint();start()}));
  function resize(){const r=canvas.getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();const scale=innerWidth<800?Math.min(1,camera.aspect*.95):1;world.scale.setScalar(scale);paint()}
  function paint(){const phase=time%16,step=Math.floor(phase/4);steps.forEach((el,i)=>el.classList.toggle('is-current',i===step));camera.position.set(10+Math.sin(time*.08)*.8,8.7,12);camera.lookAt(0,.6,0);parcels.forEach((parcel,i)=>parcel.position.x=((time*.65+i*1.7)%10)-5);picker.position.set((selected-1)*3.65,0,Math.sin(time*.7)*.8-.3);picker.children[2].position.y=.55+(Math.sin(time*.8)+1)*.55;zones.forEach((g,i)=>{g.position.y=i===selected?Math.sin(time*.6)*.018:0});renderer.render(scene,camera);section.dataset.process=String(step);section.dataset.warehouseFrame=String(Math.floor(time*10))}
  function tick(now){frame=0;if(!visible||document.hidden||reduced.matches)return;let dt=last?Math.min(.05,(now-last)/1000):.033;last=now;time+=dt;if(time>lockedUntil)select(Math.floor(time/8)%3);paint();frame=requestAnimationFrame(tick)}
  function start(){if(visible&&!frame&&!reduced.matches&&!document.hidden)frame=requestAnimationFrame(tick)}
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){paint();start()}else{cancelAnimationFrame(frame);frame=0;last=0}},{rootMargin:'100px'}).observe(section);
  addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(frame);frame=0;last=0;start()});reduced.addEventListener('change',()=>{cancelAnimationFrame(frame);frame=0;paint();start()});
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);frame=0;section.classList.add('warehouse-fallback')});select(0);resize();
})();
