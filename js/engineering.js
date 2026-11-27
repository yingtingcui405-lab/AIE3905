/* Original, unbranded mechanical study. Three.js is bundled locally for file:// use. */
function buildMechanicalStage(config) {
  'use strict';

  var stage = document.querySelector(config.stage);
  var isHero = !!config.hero;
  var canvas = document.getElementById(config.canvas);
  var section = document.getElementById(config.section);
  if (!stage || !canvas || !section) return;

  // Both chapters share one pinned visual plane. Only semantic text remains in each section.
  var universe = document.getElementById('universe'), bridge = null, sharedLayer = null;
  if (!isHero && universe && universe.nextElementSibling === section) {
    bridge = document.createElement('div'); bridge.className = 'mechanics-chapters';
    universe.before(bridge);
    sharedLayer = document.createElement('div'); sharedLayer.className = 'mechanics-scene-layer';
    bridge.append(sharedLayer, universe, section);
    var particleCanvas = document.getElementById('universe-canvas');
    if (particleCanvas) sharedLayer.append(particleCanvas);
    sharedLayer.append(stage);
    var axisTrace = document.createElement('div'); axisTrace.className = 'mechanics-axis-trace';
    axisTrace.setAttribute('aria-hidden', 'true'); sharedLayer.append(axisTrace);
  }
  var renderer, scene, camera, observer, frame = 0, disposed = false;
  var inView = false, dragging = false, paused = false, lastTime = 0;
  var userExploded = false, explosion = 0, scrollProgress = 0, hasInteracted = false;
  var controlY = scrollY, cameraProgress = 0, bridgeMix = 0, bridgeVisible = false, controlMode = 'scroll', buttonExploded = null, manualExplosion = 0;
  var viewMode = 'solid', viewBlend = 0, elapsed = 0;
  var outlineReady = false, outlineMeshes = [];
  var dragX = 0, dragY = 0, targetDragX = 0, targetDragY = 0;
  var pointer = { x: 0, y: 0 }, lastPointer = { x: 0, y: 0 };
  var cameraPointer = { x: 0, y: 0 };
  var reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = reducedQuery.matches;
  var resources = [], explodeParts = [];
  var THREE = window.THREE;

  function fallback() {
    stage.classList.add('webgl-fallback');
    stage.classList.remove('webgl-ready');
    canvas.hidden = true;
    if (renderer) renderer.dispose();
    if (bridge) {
      var fallbackPosition = function(){var r=section.getBoundingClientRect();stage.style.opacity=r.top<innerHeight*.55&&r.bottom>0?'1':'0';stage.style.pointerEvents='none';};
      window.addEventListener('scroll',fallbackPosition,{passive:true});window.addEventListener('gd:cinema',fallbackPosition);fallbackPosition();
    }
  }

  var sceneAPI = {
    setExploded: function (value) {
      userExploded = !!value; manualExplosion = userExploded ? 1 : 0;
      hasInteracted = true; controlMode = 'manual'; controlY = scrollY;
      if (reduced || paused) explosion = userExploded ? 1 : 0;
      requestFrame();
    },
    setMotion: function (value) {
      paused = !value;
      requestFrame();
    },
    setView: function (value) {
      if (value !== 'solid' && value !== 'xray') return;
      viewMode = value;
      if (reduced || paused) viewBlend = value === 'xray' ? 1 : 0;
      stage.setAttribute('data-scene-view', value);
      if (value === 'xray' && scene && !disposed) buildOutlines();
      requestFrame();
    },
    getState: function () { return {progress:scrollProgress, camera:cameraProgress, explosion:explosion, control:controlMode, bridge:bridgeMix, rendering:inView && !document.hidden, paused:paused || reduced, drag:[dragX,dragY], rotation:model ? model.rotation.toArray().slice(0,3) : null, cameraPosition:camera ? camera.position.toArray() : null}; },
    destroy: destroy
  };
  if(!isHero) window.YXScene=sceneAPI;
  // Read-only geometry bridge: the continuation uses the model's axis, never a viewport line.
  function axisProjection() {
    var rect=canvas.getBoundingClientRect(), width=rect.width || innerWidth, height=rect.height || innerHeight;
    if (!THREE || !camera || !model || !axis || disposed || !renderer) {
      return {start:{x:rect.left+width*.70,y:rect.top+height*.53},end:{x:rect.left+width*.35,y:rect.top+height*.58},center:{x:rect.left+width*.53,y:rect.top+height*.55},valid:false,source:'static-fallback',space:'viewport',opacity:0,progress:scrollProgress};
    }
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    function project(point) {
      var p=point.applyMatrix4(axis.matrixWorld).project(camera);
      return {x:rect.left+(p.x+1)*width/2,y:rect.top+(1-p.y)*height/2};
    }
    var positions=axis.geometry.attributes.position;
    return {start:project(new THREE.Vector3().fromBufferAttribute(positions,0)),end:project(new THREE.Vector3().fromBufferAttribute(positions,positions.count-1)),center:project(new THREE.Vector3()),valid:true,source:'three-projection',space:'viewport',opacity:axis.visible?axisMaterial.opacity*(Number(stage.style.opacity)||0):0,progress:scrollProgress};
  }
  if (bridge) window.GDMechanicalBridge = {getPose:function(){return camera && model && !disposed ? {camera:camera,model:model} : null;},getAxisProjection:axisProjection};
  var lastPublishedAxis = null;
  function publishAxisFrame() {
    if (!bridge || !inView || document.hidden || disposed) return;
    var next=axisProjection(), previous=lastPublishedAxis;
    var changed=!previous || Math.abs(next.opacity-previous.opacity)>.01 || ['start','end','center'].some(function(key){return Math.hypot(next[key].x-previous[key].x,next[key].y-previous[key].y)>.25;});
    if (!changed) return;
    lastPublishedAxis=next;
    // Consumers redraw from this rendered pose; they must not request another mechanical frame.
    window.dispatchEvent(new CustomEvent('gd:mechanical-frame',{detail:{axisProjection:next,progress:scrollProgress,explosion:explosion,control:controlMode}}));
  }
  function updateInteractionHint() {
    if (isHero) return;
    var hint=section.querySelector('[data-i18n="dragHint"]');
    if (!hint) return;
    var mobile=innerWidth<=800 || window.matchMedia('(pointer:coarse)').matches;
    var lang=(document.documentElement.lang || 'ru').split('-')[0];
    var labels=mobile?{zh:'滚动查看 · 点击按钮拆装',en:'Scroll to explore · Tap to disassemble',ru:'Листайте · Нажмите кнопку для разборки'}:{zh:'拖动旋转模型',en:'Drag to rotate the model',ru:'Потяните, чтобы повернуть модель'};
    hint.textContent=labels[lang] || labels.en;
    var icon=hint.previousElementSibling;if(icon)icon.textContent=mobile?'↕':'↔';
    hint.parentElement.dataset.interaction=mobile?'scroll-and-button':'pointer-drag';
    var body=section.querySelector('[data-i18n="engineeringBody"]');
    var mobileBody={zh:'制动盘、轮毂、轴承与紧固件，协同完成每一次运转。滚动查看结构，点击按钮拆装。',en:'The brake disc, hub, bearing and fasteners work together. Scroll to explore, or tap the button to disassemble and reassemble.',ru:'Диск, ступица, подшипник и крепёж работают вместе. Листайте, чтобы рассмотреть узел. Нажмите кнопку для разборки или сборки.'};
    var desktopBody=window.YX_CONTENT && window.YX_CONTENT[lang] && window.YX_CONTENT[lang].engineeringBody;
    if(body && (mobile || desktopBody))body.textContent=mobile?(mobileBody[lang] || mobileBody.en):desktopBody;
  }
  updateInteractionHint();
  window.addEventListener('yx:language',updateInteractionHint);
  window.addEventListener('resize',updateInteractionHint,{passive:true});
  if (!THREE) { fallback(); return; }

  function track(resource) { resources.push(resource); return resource; }
  function mesh(geometry, material) {
    return new THREE.Mesh(track(geometry), material);
  }
  function material(properties) {
    return track(new THREE.MeshStandardMaterial(properties));
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 70);
    camera.position.set(4.6, 2.55, 9.1);
    camera.lookAt(0, 0, 0);
  } catch (error) { fallback(); return; }

  // A procedural studio panorama, generated in memory; no external images or fetches.
  var environmentCanvas = document.createElement('canvas');
  environmentCanvas.width = 1024;
  environmentCanvas.height = 512;
  var ec = environmentCanvas.getContext('2d');
  ec.fillStyle = '#242a31';
  ec.fillRect(0, 0, 1024, 512);
  var ambience = ec.createLinearGradient(0, 0, 0, 512);
  ambience.addColorStop(0, '#92989f');
  ambience.addColorStop(0.36, '#525a63');
  ambience.addColorStop(0.65, '#191e25');
  ambience.addColorStop(1, '#41454a');
  ec.fillStyle = ambience;
  ec.fillRect(0, 0, 1024, 512);
  function softbox(x, y, width, height, strength) {
    var glow = ec.createRadialGradient(x + width / 2, y + height / 2, 1, x + width / 2, y + height / 2, width * 0.9);
    glow.addColorStop(0, 'rgba(255,255,255,' + strength + ')');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ec.fillStyle = glow;
    ec.fillRect(x - width, y - height, width * 3, height * 3);
    ec.fillStyle = 'rgba(250,252,255,' + strength + ')';
    ec.fillRect(x, y, width, height);
  }
  softbox(90, 70, 110, 280, 0.95);
  softbox(410, 30, 230, 50, 0.95);
  softbox(740, 100, 65, 270, 0.82);
  softbox(900, 190, 110, 100, 0.55);
  var environmentTexture = track(new THREE.CanvasTexture(environmentCanvas));
  environmentTexture.mapping = THREE.EquirectangularReflectionMapping;
  environmentTexture.colorSpace = THREE.SRGBColorSpace;
  var generator = new THREE.PMREMGenerator(renderer);
  var environmentTarget = generator.fromEquirectangular(environmentTexture);
  resources.push(environmentTarget);
  scene.environment = environmentTarget.texture;
  generator.dispose();

  scene.add(new THREE.HemisphereLight(0xe2ebff, 0x33303a, 1.1));
  function light(color, intensity, x, y, z) {
    var item = new THREE.DirectionalLight(color, intensity);
    item.position.set(x, y, z);
    scene.add(item);
  }
  light(0xffffff, 4.0, -3, 6, 6);
  light(0xb7d2ff, 2.3, 5, 2, -3);
  light(0xff6b42, 0.85, -5, -2, -2);
  light(0xffffff, 1.8, 2, -4, 5);

  var steel = material({ color: 0xadb5be, metalness: 0.96, roughness: 0.22, envMapIntensity: 1.15 });
  var machined = material({ color: 0xc5cbd2, metalness: 1, roughness: 0.17, envMapIntensity: 1.08 });
  var darkSteel = material({ color: 0x343e49, metalness: 0.89, roughness: 0.31, envMapIntensity: 1.2 });
  var graphite = material({ color: 0x171b22, metalness: 0.3, roughness: 0.77 });
  var grooveMaterial = material({ color: 0x69737c, metalness: 0.98, roughness: 0.39 });
  var orange = track(new THREE.MeshPhysicalMaterial({ color: 0xff4d24, metalness: 0.42, roughness: 0.3, clearcoat: 0.65, clearcoatRoughness: 0.24 }));
  var socketMaterial = material({ color: 0x131922, metalness: 0.84, roughness: 0.4 });

  var model = new THREE.Group();
  model.rotation.set(-0.11, -0.18, -0.12);
  scene.add(model);

  function ringShape(outerRadius, innerRadius, holes) {
    var shape = new THREE.Shape();
    shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
    var bore = new THREE.Path();
    bore.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
    shape.holes.push(bore);
    (holes || []).forEach(function (hole) {
      var path = new THREE.Path();
      // Small drilled holes need only 16 sides; keep the large visible rim smooth.
      for (var side = 0; side <= 16; side++) {
        var angle = -side / 16 * Math.PI * 2 + (hole.angle || 0);
        var hx = hole.x + Math.cos(angle) * (hole.rx || hole.r);
        var hy = hole.y + Math.sin(angle) * (hole.ry || hole.r);
        if (!side) path.moveTo(hx, hy); else path.lineTo(hx, hy);
      }
      shape.holes.push(path);
    });
    return shape;
  }
  function extrude(shape, depth, bevel) {
    var geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth, bevelEnabled: !!bevel, bevelSegments: 2,
      steps: 1, bevelSize: bevel || 0, bevelThickness: bevel || 0, curveSegments: 64
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  }
  function ring(outerRadius, innerRadius, depth, material, z, bevel, holes) {
    var item = mesh(extrude(ringShape(outerRadius, innerRadius, holes), depth, bevel), material);
    item.position.z = z || 0;
    return item;
  }
  function cylinder(radius, depth, material, x, y, z, segments) {
    var item = mesh(new THREE.CylinderGeometry(radius, radius, depth, segments || 48), material);
    item.rotation.x = Math.PI / 2;
    item.position.set(x || 0, y || 0, z || 0);
    return item;
  }
  function torus(radius, tube, material, z, segments) {
    var item = mesh(new THREE.TorusGeometry(radius, tube, 7, segments || 96), material);
    item.position.z = z || 0;
    return item;
  }
  function part(group, z, deltaZ, deltaX, deltaY, delay) {
    group.position.z = z;
    model.add(group);
    explodeParts.push({ group: group, z: z, dz: deltaZ, dx: deltaX || 0, dy: deltaY || 0, delay: delay || 0 });
    return group;
  }

  // Rear flange, hub barrel, and six machined lugs.
  var hub = new THREE.Group();
  hub.add(ring(0.83, 0.38, 0.71, darkSteel, -0.2, 0.025));
  hub.add(ring(1.15, 0.39, 0.18, machined, 0.12, 0.023));
  hub.add(ring(0.84, 0.41, 0.1, steel, -0.62, 0.02));
  for (var h = 0; h < 6; h++) {
    var ha = h * Math.PI / 3;
    var lug = cylinder(0.255, 0.2, darkSteel, Math.cos(ha) * 1.03, Math.sin(ha) * 1.03, 0.105, 32);
    hub.add(lug);
    hub.add(cylinder(0.105, 0.23, socketMaterial, Math.cos(ha) * 1.03, Math.sin(ha) * 1.03, 0.12));
  }
  part(hub, -0.64, -1.65, 0, 0, 0.24);

  // Two perforated annular faces with a real ventilated gap between them.
  var rotor = new THREE.Group();
  var rotorHoles = [];
  for (var i = 0; i < 24; i++) {
    var a = i * Math.PI / 12;
    rotorHoles.push({ x: Math.cos(a) * 2.11, y: Math.sin(a) * 2.11, r: 0.071 });
    rotorHoles.push({ x: Math.cos(a + 0.09) * 1.78, y: Math.sin(a + 0.09) * 1.78, r: 0.067 });
  }
  rotor.add(ring(2.48, 1.29, 0.105, steel, -0.152, 0.012, rotorHoles));
  rotor.add(ring(2.48, 1.29, 0.105, machined, 0.152, 0.012, rotorHoles));
  for (var v = 0; v < 40; v++) {
    var va = v * Math.PI / 20;
    var fin = mesh(new THREE.BoxGeometry(1.04, 0.04, 0.21), darkSteel);
    fin.position.set(Math.cos(va) * 1.9, Math.sin(va) * 1.9, 0);
    fin.rotation.z = va + 0.12;
    rotor.add(fin);
  }
  // Concentric machining marks give the faces scale and a brushed finish.
  [1.38, 1.43, 1.48, 1.53, 2.31, 2.35, 2.39, 2.43].forEach(function (radius) {
    rotor.add(torus(radius, 0.005, grooveMaterial, 0.216));
  });
  var lugHoles = [];
  for (var l = 0; l < 6; l++) {
    var la = l * Math.PI / 3;
    lugHoles.push({ x: Math.cos(la) * 0.97, y: Math.sin(la) * 0.97, r: 0.115 });
  }
  rotor.add(ring(1.31, 0.41, 0.19, darkSteel, 0.07, 0.018, lugHoles));
  rotor.add(ring(1.16, 0.42, 0.07, steel, 0.205, 0.012, lugHoles));
  rotor.add(ring(0.76, 0.42, 0.2, machined, 0.3, 0.014));
  rotor.add(torus(0.82, 0.012, grooveMaterial, 0.25));
  part(rotor, 0, -0.28, 0, 0, 0.3);

  // The bearing is built from separate races and twelve visible steel balls.
  var bearing = new THREE.Group();
  bearing.add(ring(0.89, 0.72, 0.19, darkSteel, 0, 0.022));
  bearing.add(ring(0.53, 0.35, 0.22, machined, 0, 0.018));
  bearing.add(torus(0.72, 0.03, machined, -0.065));
  bearing.add(torus(0.72, 0.025, machined, 0.08));
  bearing.add(torus(0.535, 0.02, darkSteel, 0.07));
  var ballGeometry = track(new THREE.SphereGeometry(0.112, 20, 12));
  for (var b = 0; b < 12; b++) {
    var ba = b * Math.PI / 6;
    var ball = new THREE.Mesh(ballGeometry, machined);
    ball.position.set(Math.cos(ba) * 0.625, Math.sin(ba) * 0.625, 0.015);
    bearing.add(ball);
  }
  part(bearing, 0.5, 1.55, 0, 0, 0.17);

  // Washer and six independent hex-head fasteners.
  var fasteners = new THREE.Group();
  for (var f = 0; f < 6; f++) {
    var fa = f * Math.PI / 3;
    var fx = Math.cos(fa) * 0.97, fy = Math.sin(fa) * 0.97;
    var bolt = new THREE.Group();
    bolt.position.set(fx, fy, 0);
    bolt.add(cylinder(0.075, 0.4, darkSteel, 0, 0, -0.15, 24));
    var washer = ring(0.185, 0.08, 0.028, machined, 0.06, 0.005);
    bolt.add(washer);
    bolt.add(cylinder(0.145, 0.13, machined, 0, 0, 0.125, 6));
    bolt.add(cylinder(0.06, 0.004, socketMaterial, 0, 0, 0.192, 6));
    fasteners.add(bolt);
  }
  part(fasteners, 0.4, 2.9, 0, 0, 0.09);

  var cap = new THREE.Group();
  cap.add(ring(0.35, 0.19, 0.15, darkSteel, 0, 0.012));
  cap.add(ring(0.295, 0.19, 0.1, machined, 0.1, 0.009));
  part(cap, 0.65, 4.05, 0, 0, 0.01);

  // Sculpted caliper; rounded silhouette and separate pad, bridge, and cover pieces.
  var caliper = new THREE.Group();
  function caliperShape() {
    var shape = new THREE.Shape();
    shape.moveTo(-0.39, -0.63);
    shape.quadraticCurveTo(-0.39, -0.9, -0.12, -0.95);
    shape.lineTo(0.32, -0.84);
    shape.quadraticCurveTo(0.53, -0.8, 0.57, -0.54);
    shape.lineTo(0.57, 0.55);
    shape.quadraticCurveTo(0.54, 0.79, 0.32, 0.84);
    shape.lineTo(-0.12, 0.95);
    shape.quadraticCurveTo(-0.39, 0.9, -0.39, 0.63);
    shape.lineTo(-0.28, 0.28);
    shape.lineTo(-0.28, -0.28);
    shape.closePath();
    return shape;
  }
  var body = mesh(extrude(caliperShape(), 0.34, 0.055), orange);
  body.position.z = 0.46;
  caliper.add(body);
  var backBody = mesh(extrude(caliperShape(), 0.17, 0.04), darkSteel);
  backBody.position.z = -0.39;
  caliper.add(backBody);
  [-0.57, 0.57].forEach(function (y) {
    var bridge = mesh(new THREE.BoxGeometry(0.71, 0.24, 0.74), orange);
    bridge.position.set(0.15, y, 0.02);
    caliper.add(bridge);
    caliper.add(cylinder(0.09, 0.05, darkSteel, 0.2, y, 0.68, 6));
  });
  var pad = mesh(new THREE.BoxGeometry(0.48, 1.22, 0.11), graphite);
  pad.position.set(-0.1, 0, 0.25);
  caliper.add(pad);
  // Three slender recessed cover details, deliberately without branding.
  [-0.16, 0, 0.16].forEach(function (x) {
    var rib = mesh(new THREE.BoxGeometry(0.022, 0.72, 0.008), darkSteel);
    rib.position.set(x + 0.02, 0, 0.687);
    rib.rotation.z = -0.08;
    caliper.add(rib);
  });
  caliper.position.x = 2.04;
  caliper.position.y = 0.05;
  caliper.rotation.z = -0.08;
  model.add(caliper);

  // Suspension, spring and forged links: real geometry, with mechanical motion.
  var suspension = new THREE.Group(), springMesh, shockRod, upperMount;
  if(isHero){
    var coilPoints=[];
    for(var cp=0;cp<=500;cp++){var u=cp/500,ca=u*Math.PI*2*7.5;coilPoints.push(new THREE.Vector3(Math.cos(ca)*.51,u*3.6,Math.sin(ca)*.51))}
    springMesh=mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPoints),240,.075,10,false),orange);
    suspension.add(springMesh);
    var shock=mesh(new THREE.CylinderGeometry(.19,.24,3.55,48),darkSteel);shock.position.y=1.7;suspension.add(shock);
    shockRod=mesh(new THREE.CylinderGeometry(.085,.085,4.2,40),machined);shockRod.position.y=2.3;suspension.add(shockRod);
    upperMount=mesh(new THREE.CylinderGeometry(.65,.57,.2,48),darkSteel);upperMount.position.y=3.8;suspension.add(upperMount);
    var springSeat=mesh(new THREE.CylinderGeometry(.63,.66,.16,48),steel);springSeat.position.y=-.1;suspension.add(springSeat);
    suspension.position.set(-.7,1.15,-.65);suspension.rotation.z=-.18;model.add(suspension);
    function linkTube(vertices,thickness){var curve=new THREE.CatmullRomCurve3(vertices.map(function(v){return new THREE.Vector3(v[0],v[1],v[2])}));return mesh(new THREE.TubeGeometry(curve,45,thickness,12,false),machined)}
    suspension.add(linkTube([[0,-1.5,0],[1.8,-1.95,-1.4],[2.65,-2.2,-1.6]],.14));
    suspension.add(linkTube([[0,-1.5,0],[-1.8,-2.05,-1.2],[-2.8,-2.2,-1.6]],.14));
    suspension.add(linkTube([[-2.8,-2.2,-1.6],[0,-2.3,-2],[2.65,-2.2,-1.6]],.13));
  }

  // Capture only the mechanical surfaces. Technical overlays do not affect materials.
  var mechanicalMeshes = [];
  model.traverse(function (item) { if (item.isMesh) mechanicalMeshes.push(item); });
  var surfaceMaterials = [steel, machined, darkSteel, graphite, grooveMaterial, orange, socketMaterial];
  var outlineMaterial = track(new THREE.LineBasicMaterial({
    color: 0xb4e9e5, transparent: true, opacity: 0,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
  }));
  var warmOutlineMaterial = track(new THREE.LineBasicMaterial({
    color: 0xff764e, transparent: true, opacity: 0,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
  }));
  function buildOutlines() {
    if (outlineReady || !mechanicalMeshes) return;
    outlineReady = true;
    var cache = {};
    mechanicalMeshes.forEach(function (item) {
      var geometry = cache[item.geometry.uuid];
      if (!geometry) {
        geometry = track(new THREE.EdgesGeometry(item.geometry, 24));
        cache[item.geometry.uuid] = geometry;
      }
      var lines = new THREE.LineSegments(geometry, item.material === orange ? warmOutlineMaterial : outlineMaterial);
      lines.renderOrder = 4;
      lines.visible = false;
      item.add(lines);
      outlineMeshes.push(lines);
    });
  }

  // Low-cost glowing orbits: no post-processing, remote textures, or large particles.
  var orbit = new THREE.Group();
  var orbitMaterial = track(new THREE.LineBasicMaterial({ color: 0x7e9c99, transparent: true, opacity: 0.22, depthWrite: false }));
  [2.86, 3.06].forEach(function (radius, index) {
    var points = [];
    for (var p = 0; p <= 100; p++) {
      var angle = (p / 100) * Math.PI * (index ? 1.13 : 1.63) + (index ? 1.1 : 0.25);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, -0.35));
    }
    orbit.add(new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(points)), orbitMaterial));
  });
  model.add(orbit);

  var tickPoints = [];
  for (var ti = 0; ti < 60; ti++) {
    var ta = ti * Math.PI / 30;
    tickPoints.push(new THREE.Vector3(Math.cos(ta) * 2.81, Math.sin(ta) * 2.81, -0.35));
    tickPoints.push(new THREE.Vector3(Math.cos(ta) * (ti % 5 === 0 ? 2.91 : 2.85), Math.sin(ta) * (ti % 5 === 0 ? 2.91 : 2.85), -0.35));
  }
  orbit.add(new THREE.LineSegments(track(new THREE.BufferGeometry().setFromPoints(tickPoints)), orbitMaterial));

  var glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  var gc = glowCanvas.getContext('2d');
  var glowGradient = gc.createRadialGradient(32, 32, 1, 32, 32, 32);
  glowGradient.addColorStop(0, 'rgba(255,218,177,1)');
  glowGradient.addColorStop(0.16, 'rgba(255,111,56,.85)');
  glowGradient.addColorStop(0.46, 'rgba(255,77,36,.18)');
  glowGradient.addColorStop(1, 'rgba(255,77,36,0)');
  gc.fillStyle = glowGradient;
  gc.fillRect(0, 0, 64, 64);
  var glowMap = track(new THREE.CanvasTexture(glowCanvas));
  var photonMaterial = track(new THREE.SpriteMaterial({ map: glowMap, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  var photons = [];
  for (var ph = 0; ph < 2; ph++) {
    var photon = new THREE.Sprite(photonMaterial);
    photon.scale.setScalar(ph ? 0.27 : 0.4);
    orbit.add(photon);
    photons.push(photon);
  }

  var scanner = new THREE.Group();
  var scanMaterial = track(new THREE.MeshBasicMaterial({
    color: 0xff6b3e, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  var scanGlowMaterial = track(new THREE.MeshBasicMaterial({
    color: 0xff5d30, transparent: true, opacity: 0.08,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
  scanner.add(torus(2.6, 0.009, scanMaterial, 0));
  scanner.add(mesh(new THREE.RingGeometry(2.55, 2.66, 96), scanGlowMaterial));
  var scanMarkers = new THREE.Group();
  var markerGeometry = track(new THREE.BoxGeometry(0.11, 0.025, 0.025));
  for (var sm = 0; sm < 4; sm++) {
    var sa = sm * Math.PI / 2;
    var marker = new THREE.Mesh(markerGeometry, scanMaterial);
    marker.position.set(Math.cos(sa) * 2.65, Math.sin(sa) * 2.65, 0);
    marker.rotation.z = sa;
    scanMarkers.add(marker);
  }
  scanner.add(scanMarkers);
  model.add(scanner);

  var axisMaterial = track(new THREE.LineDashedMaterial({ color: 0x9cc5be, dashSize: 0.09, gapSize: 0.1, transparent: true, opacity: 0, depthWrite: false }));
  var axis = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, -2.8), new THREE.Vector3(0, 0, 4.95)
  ])), axisMaterial);
  axis.computeLineDistances();
  model.add(axis);

  // Fit transformed part bounds, rather than guessing a zoom from screen width.
  // This keeps the complete assembly inside narrow mobile canvases, including drag.
  var fittingParts = explodeParts.map(function (item) { return item.group; }).concat(isHero?[caliper,suspension]:[caliper]);
  var fittingCorners = [];
  var fitPoints = [], fittedBox = new THREE.Box3(), cameraTarget = new THREE.Vector3();
  var cameraDirection = new THREE.Vector3(), cameraRight = new THREE.Vector3(), cameraUp = new THREE.Vector3();
  var worldUp = new THREE.Vector3(0, 1, 0), fitRelative = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  fittingParts.forEach(function (group) {
    var bounds = new THREE.Box3();
    var inverse = group.matrixWorld.clone().invert();
    group.traverse(function (item) {
      if (!item.isMesh) return;
      if (!item.geometry.boundingBox) item.geometry.computeBoundingBox();
      bounds.union(item.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, item.matrixWorld)));
    });
    var corners = [];
    [bounds.min.x, bounds.max.x].forEach(function (x) {
      [bounds.min.y, bounds.max.y].forEach(function (y) {
        [bounds.min.z, bounds.max.z].forEach(function (z) {
          corners.push(new THREE.Vector3(x, y, z));
          fitPoints.push(new THREE.Vector3());
        });
      });
    });
    fittingCorners.push({ group: group, corners: corners });
  });

  var width = 1, height = 1;
  function frameAssembly() {
    model.updateMatrixWorld(true);
    fittedBox.makeEmpty();
    var pointIndex = 0;
    fittingCorners.forEach(function (part) {
      part.corners.forEach(function (corner) {
        var point = fitPoints[pointIndex++];
        point.copy(corner).applyMatrix4(part.group.matrixWorld);
        fittedBox.expandByPoint(point);
      });
    });
    fittedBox.getCenter(cameraTarget);
    if (bridge) {
      cameraTarget.multiplyScalar(THREE.MathUtils.smoothstep(cameraProgress, .08, .45));
      var orbitAngle = THREE.MathUtils.smoothstep(cameraProgress, .05, .82) * (innerWidth <= 800 ? .80 : .98);
      cameraDirection.set(Math.sin(orbitAngle), .035 + Math.sin(orbitAngle) * .24, Math.cos(orbitAngle)).normalize();
    } else cameraDirection.set(4.6 + explosion * 2.5 + cameraPointer.x * 0.2, 2.55 + explosion * 0.45 + cameraPointer.y * 0.14, 9.1 - explosion * 0.4).normalize();
    cameraRight.crossVectors(worldUp, cameraDirection).normalize();
    cameraUp.crossVectors(cameraDirection, cameraRight).normalize();
    var margin = isHero ? (width < 600 ? 0.9 : 1.06) : (width < 600 ? 0.92 : 0.86);
    var tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * margin;
    var tanX = tanY * camera.aspect * (bridge ? (innerWidth <= 800 ? .94 : .60) : 1);
    var distance = bridge ? 12 : (isHero ? 6.8 : 8.9);
    fitPoints.forEach(function (point) {
      fitRelative.copy(point).sub(cameraTarget);
      var depth = fitRelative.dot(cameraDirection);
      distance = Math.max(distance, depth + Math.abs(fitRelative.dot(cameraRight)) / tanX, depth + Math.abs(fitRelative.dot(cameraUp)) / tanY);
    });
    camera.position.copy(cameraTarget).addScaledVector(cameraDirection, distance);
    camera.lookAt(cameraTarget);
    if (bridge) camera.setViewOffset(width, height, -width * (innerWidth <= 800 ? 0 : .17), -height * (innerWidth <= 800 ? .15 : .025), width, height);
  }

  function resize() {
    if (disposed) return;
    var bounds = stage.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    // Keep the visible axis inside the narrow view without changing the assembly.
    if (axis) {axis.geometry.attributes.position.setXYZ(1,0,0,innerWidth<=800?4.25:4.95);axis.geometry.attributes.position.needsUpdate=true;axis.computeLineDistances();}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1.25 : 1.7));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateScroll();
    requestFrame();
  }
  var resizeObserver;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
  } else window.addEventListener('resize', resize, { passive: true });

  function updateScroll() {
    var bounds = section.getBoundingClientRect(), viewHeight = window.innerHeight || 800;
    var state = window.GDCompanyMotion && window.GDCompanyMotion.get('engineering');
    var particleState = window.GDCompanyMotion && window.GDCompanyMotion.get('universe');
    var travel = Math.max(bounds.height - viewHeight, viewHeight * .45);
    scrollProgress = state ? state.progress : THREE.MathUtils.clamp(-bounds.top / travel, 0, 1);
    if (bridge) {
      var ur = universe.getBoundingClientRect();
      var up = particleState ? particleState.progress : THREE.MathUtils.clamp(-ur.top / Math.max(1, ur.height - viewHeight), 0, 1);
      bridgeMix = paused || reduced ? (bounds.top <= viewHeight * .45 ? 1 : 0) : THREE.MathUtils.smoothstep(up, .86, .98);
      var exitProgress=THREE.MathUtils.clamp(1-bounds.bottom/viewHeight,0,1);
      var exitOpacity=1-THREE.MathUtils.smoothstep(exitProgress,0,.55);
      stage.style.opacity = (bridgeMix*exitOpacity).toFixed(4);
      section.style.setProperty('--mechanics-copy-y', (paused || reduced ? 0 : -Math.max(0,bounds.top)) + 'px');
      section.style.setProperty('--mechanics-copy-opacity', String(bridgeMix));
      stage.style.pointerEvents = bridgeMix > .96 && exitOpacity > .05 ? 'auto' : 'none';
      bridgeVisible = bounds.bottom > 0 && up > .84 && ur.top < 0 && exitOpacity>.001;
      inView = bridgeVisible;
      if (!inView) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
      bridge.style.setProperty('--mechanics-axis', String(THREE.MathUtils.smoothstep(scrollProgress, .62, .95)));
      bridge.dataset.bridge = bridgeMix.toFixed(3);
      bridge.dataset.control = controlMode;
    } else if (!observer) inView = bounds.bottom > 0 && bounds.top < viewHeight;
    if (hasInteracted && !dragging && Math.abs(scrollY - controlY) > 8) {
      hasInteracted = false; controlMode = 'scroll';
      targetDragX = 0; targetDragY = 0;
    }
    // Refresh the canonical entry pose even after a fast reverse jump skips the dissolve.
    if (bridge && !inView && scrollProgress === 0 && !hasInteracted && (cameraProgress > .001 || explosion > .001)) {
      cameraProgress=0;explosion=0;dragX=dragY=targetDragX=targetDragY=0;
      model.rotation.set(-.11,-.18,-.12);
      explodeParts.forEach(function(part){part.group.position.set(0,0,part.z);});
      caliper.position.set(2.04,.05,0);caliper.rotation.y=0;
      rotor.rotation.z=hub.rotation.z=fasteners.rotation.z=bearing.rotation.z=0;
      frameAssembly();
    }
    requestFrame();
  }
  function requestFrame() {
    if (disposed || frame || document.hidden || !inView) return;
    frame = requestAnimationFrame(render);
  }
  function render(time) {
    frame = 0;
    if (disposed || document.hidden || !inView) return;
    var dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60;
    lastTime = time;
    var smooth = 1 - Math.exp(-dt * 5.5);
    var motion = !paused && !reduced;
    if (motion) elapsed += dt;
    var automaticExplosion = isHero ? THREE.MathUtils.smoothstep(scrollProgress,.2,.8)*.24 : THREE.MathUtils.smoothstep(scrollProgress,.22,.9);
    var cameraTargetProgress = hasInteracted ? cameraProgress : scrollProgress;
    cameraProgress += (cameraTargetProgress - cameraProgress) * (motion ? smooth : 1);
    section.style.setProperty('--mechanical-progress',scrollProgress.toFixed(4));
    if(isHero){springMesh.scale.y=1-(.09+.08*Math.sin(elapsed*.8))*Math.sin(Math.PI*Math.min(1,scrollProgress+.3));upperMount.position.y=3.8*springMesh.scale.y;shockRod.position.y=2.3-(1-springMesh.scale.y)*1.4;}
    var targetExplosion = hasInteracted ? manualExplosion : (motion ? automaticExplosion : 0);
    targetExplosion = THREE.MathUtils.clamp(targetExplosion, 0, 1);
    var requestedExploded = targetExplosion >= .5;
    if (buttonExploded !== requestedExploded) {buttonExploded=requestedExploded;window.dispatchEvent(new CustomEvent('gd:mechanical-state',{detail:{exploded:requestedExploded}}));}
    explosion += (targetExplosion - explosion) * (motion ? smooth : 1);
    if (Math.abs(targetExplosion - explosion) < 0.0002) explosion = targetExplosion;
    dragX += (targetDragX - dragX) * (motion ? smooth : 1);
    dragY += (targetDragY - dragY) * (motion ? smooth : 1);
    model.rotation.x = -0.11 + dragY - explosion * 0.11;
    model.rotation.y = (isHero?-.55+scrollProgress*.7:-.18) + dragX - explosion * .18;
    model.rotation.z = -0.12 + explosion * 0.12;
    var rotation = isHero ? elapsed*.26 : cameraProgress*.38;
    rotor.rotation.z=rotation;hub.rotation.z=rotation;fasteners.rotation.z=rotation;bearing.rotation.z=rotation*.6;
    stage.dataset.mechanicalFrame=String(Math.floor(elapsed*10));
    stage.dataset.explosion=explosion.toFixed(4);stage.dataset.cameraProgress=cameraProgress.toFixed(4);stage.dataset.control=controlMode;stage.dataset.rotationX=model.rotation.x.toFixed(4);stage.dataset.rotationY=model.rotation.y.toFixed(4);
    explodeParts.forEach(function (part) {
      var phase = THREE.MathUtils.smoothstep(explosion, part.delay, 1);
      part.group.position.z = part.z + part.dz * phase * (bridge ? (innerWidth <= 800 ? .82 : 1.22) : 1);
      part.group.position.x = part.dx * phase;
      part.group.position.y = part.dy * phase;
    });
    caliper.position.x = 2.04 + THREE.MathUtils.smoothstep(explosion,0,.5) * 1.05;
    caliper.position.z = THREE.MathUtils.smoothstep(explosion,0,.65) * 1.2;
    caliper.rotation.y = explosion * 0.12;

    var viewTarget = viewMode === 'xray' ? 1 : 0;
    if (motion) viewBlend += (viewTarget - viewBlend) * smooth;
    if (Math.abs(viewTarget - viewBlend) < 0.001) viewBlend = viewTarget;
    surfaceMaterials.forEach(function (surface) {
      surface.transparent = viewBlend > 0.001;
      surface.opacity = 1 - viewBlend * (surface === orange ? 0.78 : 0.91);
      surface.depthWrite = viewBlend < 0.35;
    });
    outlineMaterial.opacity = viewBlend * 0.56;
    warmOutlineMaterial.opacity = viewBlend * 0.82;
    outlineMeshes.forEach(function (lines) { lines.visible = viewBlend > 0.001; });

    var scanPhase = (elapsed * 0.14) % 1;
    var scanExtent = 0.55 + explosion * 6.6;
    scanner.position.z = -0.3 - explosion * 2.1 + scanPhase * scanExtent;
    scanMarkers.rotation.z = elapsed * 0.25;
    scanMaterial.opacity = (0.35 + viewBlend * 0.3) * (0.62 + Math.sin(scanPhase * Math.PI) * 0.38);
    scanGlowMaterial.opacity = 0.045 + viewBlend * 0.065;
    orbitMaterial.opacity = 0.17 + viewBlend * 0.18;
    orbit.rotation.z = -elapsed * 0.055;
    photons.forEach(function (photon, index) {
      var angle = elapsed * (index ? -0.44 : 0.3) + index * Math.PI;
      var radius = index ? 3.06 : 2.86;
      photon.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -0.35);
    });
    axisMaterial.color.setHex(0xff713f);
    axisMaterial.opacity = explosion * (0.34 + viewBlend * 0.17);
    axis.visible = explosion > 0.03;
    if (motion) {
      cameraPointer.x += (pointer.x - cameraPointer.x) * smooth;
      cameraPointer.y += (pointer.y - cameraPointer.y) * smooth;
    }
    orbit.visible=false;scanner.visible=false;
    frameAssembly();
    renderer.render(scene, camera);
    publishAxisFrame();
    stage.classList.add('webgl-ready');
    if (motion || dragging) requestFrame();
  }

  function pointerMove(event) {
    if (isHero || (event.pointerType !== 'mouse' && !dragging)) return;
    var rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) / rect.width * 2 - 1;
    pointer.y = 1 - (event.clientY - rect.top) / rect.height * 2;
    if (dragging) {
      targetDragX += (event.clientX - lastPointer.x) * 0.006;
      targetDragY = THREE.MathUtils.clamp(targetDragY + (event.clientY - lastPointer.y) * 0.004, -0.7, 0.7);
      lastPointer.x = event.clientX;
      lastPointer.y = event.clientY;
    }
    requestFrame();
  }
  function pointerDown(event) {
    // Leave touch gestures to page scrolling. Desktop and stylus can rotate the model.
    if (isHero || event.pointerType === 'touch' || event.button !== 0) return;
    dragging = true; hasInteracted = true; controlMode = 'manual'; controlY = scrollY; userExploded = explosion > .5; manualExplosion = explosion;
    lastPointer.x = event.clientX;
    lastPointer.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
    requestFrame();
  }
  function pointerUp(event) {
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    canvas.classList.remove('is-dragging');
  }
  function pointerLeave() { pointer.x = 0; pointer.y = 0; }
  function visibilityChange() {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
    else requestFrame();
  }
  function motionChange(event) {
    paused = !!(event.detail && event.detail.paused);
    requestFrame();
  }
  function preferenceChange() { reduced = reducedQuery.matches; requestFrame(); }
  function contextLost(event) {
    event.preventDefault();
    destroy();
    fallback();
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    if (observer) observer.disconnect();
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', updateScroll);
    window.removeEventListener('gd:cinema', updateScroll);
    window.removeEventListener('yx:motion', motionChange);
    document.removeEventListener('visibilitychange', visibilityChange);
    canvas.removeEventListener('pointerdown', pointerDown);
    canvas.removeEventListener('pointermove', pointerMove);
    canvas.removeEventListener('pointerup', pointerUp);
    canvas.removeEventListener('pointercancel', pointerUp);
    canvas.removeEventListener('pointerleave', pointerLeave);
    canvas.removeEventListener('webglcontextlost', contextLost);
    if (reducedQuery.removeEventListener) reducedQuery.removeEventListener('change', preferenceChange);
    else reducedQuery.removeListener(preferenceChange);
    resources.forEach(function (resource) { if (resource.dispose) resource.dispose(); });
    if (renderer) renderer.dispose();
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('pointerleave', pointerLeave);
  canvas.addEventListener('webglcontextlost', contextLost);
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('gd:cinema', updateScroll);
  window.addEventListener('yx:language', updateScroll);
  window.addEventListener('yx:motion', motionChange);
  document.addEventListener('visibilitychange', visibilityChange);
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', preferenceChange);
  else reducedQuery.addListener(preferenceChange);
  if ('IntersectionObserver' in window && !bridge) {
    observer = new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (inView) { lastTime = 0; stage.classList.add('is-visible'); updateScroll(); requestFrame(); }
      else { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
    }, { rootMargin: '70px', threshold: 0 });
    observer.observe(stage);
  } else {
    inView = true;
    stage.classList.add('is-visible');
  }
  resize();
  if (bridge) { frameAssembly(); updateScroll(); }
}

buildMechanicalStage({stage:".engineering-stage",canvas:"engineering-canvas",section:"engineering",hero:false});
