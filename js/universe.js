/* Original procedural particle theatre. No remote models, textures or libraries. */
(() => {
  'use strict';
  const section=document.getElementById('universe'),canvas=document.getElementById('universe-canvas');
  if(!section||!canvas)return;
  function fallbackEntrancePose(){
    const r=canvas.getBoundingClientRect(),w=r.width||innerWidth,h=r.height||innerHeight,mobile=innerWidth<=800;
    const pose={cx:r.left+w*(mobile?.5:.67),cy:r.top+h*(mobile?.52:.525),rx:w*(mobile?.25:.18),ry:w*(mobile?.25:.18),rotation:0};
    const points=Array.from({length:65},(_,i)=>{const a=i/64*Math.PI*2;return{x:pose.cx+Math.cos(a)*pose.rx,y:pose.cy+Math.sin(a)*pose.ry}});
    return {...pose,points,canonical:{...pose,cx:pose.cx-r.left,cy:pose.cy-r.top,points:points.map(p=>({x:p.x-r.left,y:p.y-r.top}))},opacity:0,entranceBlend:1,entranceProgress:0,valid:false,source:'static-fallback',space:'viewport'};
  }
  window.GDParticleBridge={getEntrancePose:fallbackEntrancePose};
  function fallbackControls(){section.querySelectorAll('[data-universe-stage]').forEach(button=>button.addEventListener('click',()=>{const index=Number(button.dataset.universeStage);section.querySelectorAll('[data-universe-stage]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));section.querySelectorAll('[data-universe-panel]').forEach((p,i)=>p.hidden=i!==index);section.querySelector('.universe-index').textContent=String(index+1).padStart(2,'0')+' / 04'}))}
  if(!window.THREE){fallbackControls();return;}
  const T=window.THREE,root=document.documentElement;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer:coarse)');
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  let compact=innerWidth<=800,paused=reduce.matches||root.classList.contains('motion-paused'),visible=false,frame=0,last=0,time=0,target=1,current=1,manual=false,manualY=0,active=-1,disposed=false,returnTarget=0,returnCurrent=0,sceneProgress=0,entranceProgress=0,entranceOpacity=0;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'low-power'});renderer.setClearColor(0x000000,0)}catch(_){fallbackControls();return}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100),model=new T.Group();scene.add(model);
  const entranceCamera=new T.PerspectiveCamera(35,1,.1,100),entranceMatrix=new T.Matrix4(),entranceQuaternion=new T.Quaternion();
  function projectRim(viewCamera,matrix,rect){
    const project=(x,y,z)=>{const p=new T.Vector3(x,y,z).applyMatrix4(matrix).project(viewCamera);return{x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2}};
    const center=project(0,0,.17),horizontal=project(2.65,0,.17),vertical=project(0,2.65,.17);
    const points=Array.from({length:65},(_,i)=>{const angle=i/64*Math.PI*2;return project(Math.cos(angle)*2.65,Math.sin(angle)*2.65,.17)});
    return {cx:center.x,cy:center.y,rx:Math.hypot(horizontal.x-center.x,horizontal.y-center.y),ry:Math.hypot(vertical.x-center.x,vertical.y-center.y),rotation:Math.atan2(horizontal.y-center.y,horizontal.x-center.x),points};
  }
  function entrancePose(){
    if(disposed)return fallbackEntrancePose();
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return fallbackEntrancePose();
    const mobile=innerWidth<=800;
    entranceCamera.aspect=rect.width/rect.height;entranceCamera.position.set(0,1.5,mobile?24:14.5);entranceCamera.lookAt(0,0,0);
    entranceCamera.setViewOffset(rect.width,rect.height,-rect.width*(mobile?0:.17),-rect.height*(mobile?.02:.025),rect.width,rect.height);entranceCamera.updateProjectionMatrix();entranceCamera.updateMatrixWorld(true);
    entranceQuaternion.setFromEuler(new T.Euler(.08,-.48+Math.sin(1.7)*.23,Math.sin(1.4)*.06));
    entranceMatrix.compose(new T.Vector3(),entranceQuaternion,new T.Vector3().setScalar(mobile?.88:.90));
    const pose=projectRim(entranceCamera,entranceMatrix,rect);
    return {...pose,canonical:{...pose,cx:pose.cx-rect.left,cy:pose.cy-rect.top,points:pose.points.map(p=>({x:p.x-rect.left,y:p.y-rect.top}))},opacity:Number(canvas.style.opacity)||0,entranceOpacity,entranceProgress,entranceBlend:manual?0:1-T.MathUtils.smoothstep(sceneProgress,.12,.24),progress:sceneProgress,valid:true,source:'three-projection',space:'viewport'};
  }
  window.GDParticleBridge={getEntrancePose:entrancePose,getRotorProjection:()=>{model.updateMatrixWorld(true);camera.updateMatrixWorld(true);return projectRim(camera,model.matrixWorld,canvas.getBoundingClientRect())},getState:()=>({progress:sceneProgress,current,target,returnCurrent,returnTarget,manual,visible,paused,entranceProgress,entranceOpacity,opacity:Number(canvas.style.opacity)||0})};
  let seed=73;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const count=coarse.matches||compact?6500:16000;
  const shapes=Array.from({length:4},()=>new Float32Array(count*3)),seeds=new Float32Array(count);
  function put(shape,i,x,y,z){shapes[shape][i*3]=x;shapes[shape][i*3+1]=y;shapes[shape][i*3+2]=z}
  // Car body, four wheel toroids, greenhouse and longitudinal body lines.
  for(let i=0;i<count;i++){
    const u=random(),v=random(),w=random();seeds[i]=random();
    let x,y,z;
    if(i<count*.29){const wheel=i%4,a=u*Math.PI*2,b=v*Math.PI*2,r=.59+.115*Math.cos(b);x=(wheel<2?-2.25:2.25)+r*Math.cos(a);y=-.7+r*Math.sin(a);z=(wheel%2?1:-1)*1.05+.12*Math.sin(b)}
    else{
      x=(u-.5)*7.1;const roof=1.0*Math.max(0,1-Math.pow((x+.1)/1.8,4));
      if(i%3===0){y=-.3+v*(.6+roof);z=(i%2?1:-1)*(1.06-.18*Math.max(0,y))}
      else{y=.28+roof;z=(v-.5)*2.05*(1-.15*roof)}
      if(i%17===0){y=-.6;z=(i%2?1:-1)*1.08}
    }
    put(0,i,x,y,z);
    // Machined rotor: concentric brake surfaces, hub, radial vents and bolt ring.
    let angle=u*Math.PI*2,r;
    if(i%6===0){r=.54;y=(v-.5)*.7}else if(i%5===0){r=.85+v*1.8;y=(i%2?1:-1)*.11;angle=Math.round(angle*18/Math.PI)*Math.PI/18}else{r=Math.sqrt(.7*.7+v*(2.65*2.65-.7*.7));y=(i%2?1:-1)*.16}
    put(1,i,Math.cos(angle)*r,Math.sin(angle)*r,y+(w-.5)*.04);
    // Three-dimensional warehouse: two rows, six bays, three shelf levels.
    const bay=i%6,level=Math.floor(i/6)%3,row=Math.floor(i/18)%2;
    x=(bay-2.5)*1.12;y=(level-1)*1.0;z=row?1.05:-1.05;
    if(i%7===0){x+=u-.5;y+=v*.8;z+=(w-.5)*.8}
    else if(i%4===0){x+=u-.5;y+=.82;z+=(v-.5)*.85}
    else {x+=(u-.5)*.85;y+=v*.72;z+=(i%2?-.38:.38)}
    put(2,i,x,y-.15,z);
    // Fibonacci globe with latitude accents. A conceptual network, not a live map.
    const gy=1-2*(i+.5)/count,phi=i*2.39996323,gr=Math.sqrt(1-gy*gy),radius=i%9===0?2.74:2.67;
    put(3,i,Math.cos(phi)*gr*radius,gy*radius,Math.sin(phi)*gr*radius);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(shapes[0],3));
  ['aCar','aRotor','aRack','aGlobe'].forEach((name,i)=>geometry.setAttribute(name,new T.BufferAttribute(shapes[i],3)));geometry.setAttribute('aSeed',new T.BufferAttribute(seeds,1));
  const uniforms={uStage:{value:0},uTime:{value:0},uSize:{value:1},uFade:{value:1},uReturn:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 aCar;attribute vec3 aRotor;attribute vec3 aRack;attribute vec3 aGlobe;attribute float aSeed;uniform float uStage;uniform float uTime;uniform float uSize;uniform float uReturn;varying vec3 vColor;varying float vAlpha;
    void main(){float stage=clamp(uStage,0.,3.);float f=fract(stage);float m=smoothstep(.06,.94,f);vec3 a=aCar;vec3 b=aRotor;if(stage>=1.){a=aRotor;b=aRack;}if(stage>=2.){a=aRack;b=aGlobe;}if(stage>=3.){a=aGlobe;b=aGlobe;}
    vec3 p=mix(a,b,m);float burst=sin(m*3.14159265);vec3 flow=vec3(sin(aSeed*29.+p.y*2.+uTime*.35),cos(aSeed*37.+p.z*2.),sin(aSeed*43.+p.x*1.8));p+=flow*burst*(.14+aSeed*.18);p=mix(p,aRotor,smoothstep(0.,1.,uReturn));p.y+=sin(uTime*.7+aSeed*6.28)*.004;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.85+aSeed*.8)*uSize*20./-mv.z,1.,7.);
    float scan=pow(max(0.,1.-abs(p.y-(sin(uTime*.45)*3.))),5.);vColor=mix(vec3(.6,.8,.86),vec3(1.,.25,.08),step(.93,aSeed));vColor+=vec3(.55,.7,.65)*scan;vAlpha=.5+aSeed*.5;}`,
    fragmentShader:`precision mediump float;varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;float glow=smoothstep(.5,.10,r);gl_FragColor=vec4(vColor,glow*vAlpha);}`});
  const points=new T.Points(geometry,material);points.frustumCulled=false;model.add(points);
  // Recognizable silhouettes anchor the particles: body lines, rims, shelves, meridians.
  const contourGroups=Array.from({length:4},()=>new T.Group());contourGroups.forEach(group=>model.add(group));
  function outline(index,vertices,closed=false,color=0xb7ced0){const points=vertices.map(v=>new T.Vector3(...v));if(closed)points.push(points[0].clone());const material=new T.LineBasicMaterial({color,transparent:true,opacity:.7,depthWrite:false});const line=new T.Line(new T.BufferGeometry().setFromPoints(points),material);contourGroups[index].add(line);return line}
  function circle(index,x,y,z,r,plane='xy',color=0xb7ced0){const a=[];for(let n=0;n<=96;n++){const t=n/96*Math.PI*2;a.push(plane==='xy'?[x+Math.cos(t)*r,y+Math.sin(t)*r,z]:[x+Math.cos(t)*r,y,z+Math.sin(t)*r])}outline(index,a,false,color)}
  [-1.05,1.05].forEach(z=>{
    outline(0,[[-3.5,-.5,z],[-3.55,.25,z],[-1.9,.35,z],[-1.2,1.24,z*.84],[1.1,1.24,z*.84],[2,.35,z],[3.5,.24,z],[3.5,-.5,z]]);
    outline(0,[[-3.5,.2,z],[-1.8,.32,z],[2,.32,z],[3.5,.2,z]]);
    [-2.25,2.25].forEach(x=>{circle(0,x,-.7,z,.7);circle(0,x,-.7,z,.44);for(let j=0;j<6;j++){const a=j/6*Math.PI*2;outline(0,[[x,-.7,z],[x+Math.cos(a)*.44,-.7+Math.sin(a)*.44,z]])}});
  });
  [-1.15,1.05].forEach(x=>outline(0,[[x,1.24,-.88],[x,1.24,.88]]));outline(0,[[-3.5,.25,-1.05],[-3.5,.25,1.05]]);outline(0,[[3.5,.24,-1.05],[3.5,.24,1.05]]);
  [.54,.85,2.65].forEach(r=>{circle(1,0,0,.17,r);circle(1,0,0,-.17,r)});
  for(let n=0;n<24;n++){const a=n/24*Math.PI*2;outline(1,[[Math.cos(a)*.85,Math.sin(a)*.85,.18],[Math.cos(a)*2.65,Math.sin(a)*2.65,.18]],false,0x758f95)}
  [-1.45,-.65,.65,1.45].forEach(z=>{[-3.35,-2.23,-1.11,.01,1.13,2.25,3.37].forEach(x=>outline(2,[[x,-1.15,z],[x,1.65,z]],false,0xf36d3b));[-1.15,-.15,.85,1.65].forEach(y=>outline(2,[[-3.35,y,z],[3.37,y,z]]))});
  [-1.15,-.15,.85,1.65].forEach(y=>[-3.35,3.37].forEach(x=>{outline(2,[[x,y,-1.45],[x,y,-.65]]);outline(2,[[x,y,.65],[x,y,1.45]])}));
  for(let i=-2;i<=2;i++){const y=i*.85;circle(3,0,y,0,Math.sqrt(2.69*2.69-y*y),'xz',0x688b95)}
  for(let j=0;j<6;j++){const vertices=[];for(let k=0;k<=96;k++){const a=k/96*Math.PI*2;vertices.push([Math.cos(a)*Math.cos(j*Math.PI/6)*2.69,Math.sin(a)*2.69,Math.cos(a)*Math.sin(j*Math.PI/6)*2.69])}outline(3,vertices,false,0x688b95)}
  // Orbital lines and travelling pulses give the scene depth between morphs.
  const orbitGroup=new T.Group();scene.add(orbitGroup);
  const lineMaterials=[],pulses=[];
  for(let i=0;i<3;i++){
    const coords=[];for(let j=0;j<=180;j++){const a=j/180*Math.PI*2;coords.push(new T.Vector3(Math.cos(a)*(3.8+i*.3),Math.sin(a)*(2.1+i*.4),0))}
    const mat=new T.LineBasicMaterial({color:i===1?0xf34a25:0x527663,transparent:true,opacity:.2});lineMaterials.push(mat);
    const line=new T.Line(new T.BufferGeometry().setFromPoints(coords),mat);line.rotation.x=.75+i*.5;line.rotation.z=i*.6;orbitGroup.add(line);
    const dot=new T.Mesh(new T.SphereGeometry(.035,8,8),new T.MeshBasicMaterial({color:0xff7751}));line.add(dot);pulses.push(dot);
  }
  // Ambient stars are stationary in reduced-motion mode.
  const starPositions=new Float32Array(700*3);for(let i=0;i<700;i++){starPositions[i*3]=(random()-.5)*32;starPositions[i*3+1]=(random()-.5)*18;starPositions[i*3+2]=-5-random()*15}
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(starPositions,3)),new T.PointsMaterial({color:0x738b7d,size:.024,transparent:true,opacity:.45,depthWrite:false}));scene.add(stars);
  // Local post-processing: subtle optical bloom, scan fringe and vignette.
  const renderTarget=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
  const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const postUniforms={uTexture:{value:renderTarget.texture},uPixel:{value:new T.Vector2(1,1)},uShift:{value:0}};
  const postMaterial=new T.ShaderMaterial({uniforms:postUniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.);}',
    fragmentShader:`precision mediump float;varying vec2 vUv;uniform sampler2D uTexture;uniform vec2 uPixel;uniform float uShift;void main(){vec2 d=(vUv-.5)*uShift;vec3 col=texture2D(uTexture,vUv).rgb;col.r=texture2D(uTexture,vUv+d).r;col.b=texture2D(uTexture,vUv-d).b;vec3 blur=vec3(0.);blur+=texture2D(uTexture,vUv+vec2(uPixel.x*2.,0.)).rgb;blur+=texture2D(uTexture,vUv-vec2(uPixel.x*2.,0.)).rgb;blur+=texture2D(uTexture,vUv+vec2(0.,uPixel.y*2.)).rgb;blur+=texture2D(uTexture,vUv-vec2(0.,uPixel.y*2.)).rgb;col+=max(vec3(0.),blur*.25-.16)*.6;col*=1.-.32*length(vUv-.5);col=pow(max(col,vec3(0.)),vec3(1./2.2));gl_FragColor=vec4(col,clamp(max(col.r,max(col.g,col.b)),0.,1.));}`});
  postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),postMaterial));
  const buttons=[...section.querySelectorAll('[data-universe-stage]')],panels=[...section.querySelectorAll('[data-universe-panel]')];
  function updatePanel(index){if(active===index)return;active=index;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));panels.forEach((p,i)=>p.hidden=i!==index);section.querySelector('.universe-index').textContent=String(index+1).padStart(2,'0')+' / 04';section.dataset.stage=String(index)}
  function resize(){const holder=section.firstElementChild;compact=innerWidth<=800;const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.4:1.65));renderer.setSize(w,h,false);renderTarget.setSize(Math.floor(w*renderer.getPixelRatio()),Math.floor(h*renderer.getPixelRatio()));postUniforms.uPixel.value.set(1/renderTarget.width,1/renderTarget.height);camera.aspect=w/h;camera.updateProjectionMatrix();uniforms.uSize.value=renderer.getPixelRatio();drawOnce()}
  function scrollScene(){
    const previousProgress=sceneProgress,wasVisible=visible;const state=window.GDCompanyMotion&&window.GDCompanyMotion.get('universe');
    const r=section.getBoundingClientRect();sceneProgress=state?state.progress:clamp(-r.top/Math.max(1,section.offsetHeight-innerHeight));
    const er=document.getElementById('engineering').getBoundingClientRect();
    visible=r.top<innerHeight&&er.top>0&&r.bottom>0;
    const mix=paused? (er.top<=innerHeight*.45?1:0) : T.MathUtils.smoothstep(sceneProgress,.86,.98);
    // The rail curls for .65 viewport before this section and lands at 6% of its travel.
    entranceProgress=clamp((-r.top+innerHeight*.65)/(innerHeight*.65+.06*Math.max(1,r.height-innerHeight)));
    entranceOpacity=paused?1:T.MathUtils.smoothstep(entranceProgress,.62,1);
    canvas.style.opacity=((1-mix)*entranceOpacity).toFixed(4);
    canvas.style.visibility=mix>.999?'hidden':'visible';
    section.style.setProperty('--particle-heading-opacity',String(paused?1:1-T.MathUtils.smoothstep(sceneProgress,.75,.9)));
    section.style.setProperty('--particle-controls-opacity',String(paused?1:1-T.MathUtils.smoothstep(sceneProgress,.85,.94)));
    const controls=section.querySelector('.universe-controls');if(controls)controls.inert=!paused&&sceneProgress>.94;
    section.dataset.handoff=mix.toFixed(4);
    if(manual&&Math.abs(scrollY-manualY)<8&&visible){start();return;}
    manual=false;
    const progress=clamp((sceneProgress-.24)/.46)*4,whole=Math.floor(progress),fraction=progress-whole;
    target=sceneProgress<.24?1-T.MathUtils.smoothstep(sceneProgress,.12,.24):Math.min(3,whole+T.MathUtils.smoothstep(fraction,.54,.96));
    returnTarget=paused?0:T.MathUtils.smoothstep(sceneProgress,.70,.86);
    if(!wasVisible||Math.abs(sceneProgress-previousProgress)>.25){current=target;returnCurrent=returnTarget;}
    updatePanel(returnTarget>.7?1:Math.round(target));
    if(!visible||mix>.999){cancelAnimationFrame(frame);frame=0;last=0;return;}
    if(paused){current=target;returnCurrent=0;drawOnce()}else start();
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{target=i;returnTarget=0;manual=true;manualY=scrollY;if(paused)current=i;updatePanel(i);drawOnce();start()}));
  function draw(){
    if(disposed)return;
    section.dataset.renderedStage=current.toFixed(2);
    uniforms.uStage.value=current;uniforms.uTime.value=time;uniforms.uReturn.value=returnCurrent;
    section.dataset.rotorReturn=returnCurrent.toFixed(4);
    contourGroups.forEach((group,i)=>{const opacity=Math.max(0,1-Math.abs(current-i)*2)*(1-returnCurrent)+(i===1?returnCurrent:0);group.visible=opacity>.01;group.children.forEach(line=>line.material.opacity=opacity*.52)});
    const f=current-Math.floor(current);postUniforms.uShift.value=0;
    model.rotation.set(current<1?-.16:.08,-.48+Math.sin(current*1.7)*.23,Math.sin(current*1.4)*.06);
    model.scale.setScalar(compact?.88:.90);model.position.set(0,0,0);
    camera.fov=35;camera.position.set(0,1.5,compact?24:14.5);camera.lookAt(0,0,0);
    camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,-canvas.clientWidth*(compact?0:.17),-canvas.clientHeight*(compact?(.02+.13*returnCurrent):.025),canvas.clientWidth,canvas.clientHeight);camera.updateProjectionMatrix();
    const pose=window.GDMechanicalBridge?.getPose();
    if(pose&&returnCurrent>.001){
      camera.position.lerp(pose.camera.position,returnCurrent);camera.quaternion.slerp(pose.camera.quaternion,returnCurrent);
      // Shared view offset, physical radius, orientation and centre: no scene jump at the dissolve.
      model.rotation.set(T.MathUtils.lerp(model.rotation.x,pose.model.rotation.x,returnCurrent),T.MathUtils.lerp(model.rotation.y,pose.model.rotation.y,returnCurrent),T.MathUtils.lerp(model.rotation.z,pose.model.rotation.z,returnCurrent));
      model.position.lerp(pose.model.position,returnCurrent);model.scale.setScalar(T.MathUtils.lerp(compact?.88:.90,2.48/2.65,returnCurrent));
      if(returnCurrent>.999){camera.copy(pose.camera);model.rotation.copy(pose.model.rotation);}
    }
    orbitGroup.position.copy(model.position);orbitGroup.scale.setScalar(.9);orbitGroup.visible=returnCurrent<.95;stars.visible=returnCurrent<.98;
    orbitGroup.rotation.y=Math.sin(time*.1)*.12+current*.16;orbitGroup.rotation.z=current*.12;
    pulses.forEach((dot,i)=>{const a=time*(.15+i*.04)+i*2;dot.position.set(Math.cos(a)*(3.8+i*.3),Math.sin(a)*(2.1+i*.4),0)});
    renderer.setRenderTarget(renderTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(postScene,postCamera);
  }
  function tick(now){frame=0;if(!visible||document.hidden||paused||disposed)return;const dt=last?Math.min(80,now-last):40;if(dt<(compact?31:23)){frame=requestAnimationFrame(tick);return}last=now;time+=dt/1000;current+=(target-current)*(1-Math.exp(-dt/120));returnCurrent+=(returnTarget-returnCurrent)*(1-Math.exp(-dt/100));draw();frame=requestAnimationFrame(tick)}
  function start(){if(!frame&&visible&&!paused&&!document.hidden&&!disposed)frame=requestAnimationFrame(tick)}
  function drawOnce(){if(paused){current=target;returnCurrent=0;}draw()}
  new IntersectionObserver(()=>{scrollScene();if(visible){drawOnce();start()}},{rootMargin:'100px'}).observe(section);
  addEventListener('scroll',scrollScene,{passive:true});addEventListener('gd:cinema',scrollScene);addEventListener('yx:language',()=>{resize();scrollScene()});addEventListener('resize',()=>{resize();scrollScene()});
  addEventListener('yx:motion',event=>{paused=event.detail.paused||reduce.matches;cancelAnimationFrame(frame);frame=0;last=0;if(paused){target=Math.round(target);current=target;updatePanel(target);scrollScene();drawOnce()}else{resize();scrollScene();start()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0}else{scrollScene();start()}});
  reduce.addEventListener('change',()=>{paused=reduce.matches||root.classList.contains('motion-paused');scrollScene();drawOnce();start()});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();disposed=true;cancelAnimationFrame(frame);section.classList.remove('has-webgl');canvas.style.visibility='hidden'});
  // Context restoration keeps all explanatory content and controls available.
  canvas.addEventListener('webglcontextrestored',()=>{disposed=false;canvas.style.visibility='visible';resize();section.classList.add('has-webgl');scrollScene();start()});
  resize();updatePanel(1);section.classList.add('has-webgl');scrollScene();
})();
