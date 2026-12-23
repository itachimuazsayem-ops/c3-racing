import * as THREE from '../vendor/three.module.min.js';

function drawLiveryCanvas(skin) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const p = skin.primary || '#e11d48';
  const s = skin.secondary || '#f8fafc';
  const num = String(skin.number || '03').padStart(2, '0').slice(0, 2);

  // Base metallic coat
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle carbon weave overlay near bottom
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 512; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 512; x += 8) {
      ctx.fillRect(x, y, 4, 4);
    }
  }

  // Pattern
  ctx.fillStyle = s;
  switch (skin.pattern) {
    case 'stripe':
      ctx.fillRect(216, 0, 80, 512);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(204, 0, 12, 512);
      ctx.fillRect(296, 0, 12, 512);
      break;
    case 'chevron':
      for (let i = 0; i < 4; i++) {
        const y = 70 + i * 115;
        ctx.beginPath();
        ctx.moveTo(0, y + 60);
        ctx.lineTo(256, y - 30);
        ctx.lineTo(512, y + 60);
        ctx.lineTo(512, y + 95);
        ctx.lineTo(256, y + 5);
        ctx.lineTo(0, y + 95);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'sidepod':
      ctx.fillRect(0, 0, 118, 512);
      ctx.fillRect(394, 0, 118, 512);
      ctx.fillStyle = p;
      ctx.fillRect(42, 0, 26, 512);
      ctx.fillRect(444, 0, 26, 512);
      break;
    case 'split':
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(512, 0);
      ctx.lineTo(512, 235);
      ctx.lineTo(0, 315);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(0, 250, 512, 16);
      break;
    case 'fade': {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, s);
      grad.addColorStop(0.45, s);
      grad.addColorStop(0.7, p);
      grad.addColorStop(1, p);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      // Speed slashes
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(40 + i * 76, 180, 18, 170);
      }
      break;
    }
    default:
      ctx.fillRect(220, 0, 72, 512);
  }

  // Subtle sponsor line
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('C3 RACING', 256, 465);

  // Number badge texture
  const numCanvas = document.createElement('canvas');
  numCanvas.width = 256;
  numCanvas.height = 160;
  const nctx = numCanvas.getContext('2d');
  nctx.fillStyle = p;
  nctx.fillRect(0, 0, 256, 160);
  nctx.fillStyle = s;
  nctx.fillRect(0, 0, 256, 22);
  nctx.fillRect(0, 138, 256, 22);
  nctx.fillStyle = isLight(p) ? '#111827' : '#ffffff';
  nctx.font = '900 108px Arial, sans-serif';
  nctx.textAlign = 'center';
  nctx.textBaseline = 'middle';
  nctx.fillText(num, 128, 84);

  return { bodyCanvas: c, numCanvas };
}

function isLight(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

/**
 * Builds a stylized 3D Formula 1 car oriented facing +Z.
 * Length ~ 5.2 units, Width ~ 2.25 units, Height ~ 1.25 units.
 */
export function createF1Car(skin, style = { nose: 'standard', wing: 'standard', sidepod: 'standard' }) {
  const root = new THREE.Group();

  const { bodyCanvas, numCanvas } = drawLiveryCanvas(skin);
  const bodyTex = new THREE.CanvasTexture(bodyCanvas);
  bodyTex.colorSpace = THREE.SRGBColorSpace;
  bodyTex.anisotropy = 4;

  const numTex = new THREE.CanvasTexture(numCanvas);
  numTex.colorSpace = THREE.SRGBColorSpace;

  const bodyMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    metalness: 0.55,
    roughness: 0.24,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.secondary || '#f8fafc'),
    metalness: 0.45,
    roughness: 0.28,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.rim || '#fbbf24'),
    metalness: 0.78,
    roughness: 0.22,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.25,
    roughness: 0.62,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    metalness: 0.05,
    roughness: 0.88,
  });
  const numMat = new THREE.MeshStandardMaterial({
    map: numTex,
    metalness: 0.35,
    roughness: 0.3,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    metalness: 0.9,
    roughness: 0.1,
    emissive: 0x082f49,
    emissiveIntensity: 0.4,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff1122,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  // 1. Carbon underfloor plank & diffuser
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 3.6), carbonMat);
  floor.position.set(0, 0.19, -0.15);
  floor.castShadow = true;
  floor.receiveShadow = true;
  root.add(floor);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.55), carbonMat);
  diffuser.position.set(0, 0.28, -2.05);
  diffuser.rotation.x = -0.25;
  root.add(diffuser);

  // 2. Main monocoque fuselage
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 2.35), bodyMat);
  chassis.position.set(0, 0.44, 0.05);
  chassis.castShadow = true;
  root.add(chassis);

  // 3. Sculpted Nose cone (+Z)
  const noseLen = style.nose === 'sleek' ? 1.95 : style.nose === 'low' ? 1.85 : 1.72;
  const noseDrop = style.nose === 'low' ? 0.34 : 0.39;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, noseLen), bodyMat);
  nose.position.set(0, noseDrop, 1.55);
  nose.rotation.x = style.nose === 'low' ? 0.14 : 0.09;
  nose.castShadow = true;
  root.add(nose);

  const noseTip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.55), secondaryMat);
  noseTip.position.set(0, 0.27, 2.42);
  noseTip.rotation.x = 0.06;
  root.add(noseTip);

  // Number plate on nose
  const noseNum = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), numMat);
  noseNum.rotation.x = -Math.PI / 2 + 0.11;
  noseNum.position.set(0, 0.535, 1.48);
  root.add(noseNum);

  // 4. Sidepods (style variations)
  const spWidth = style.sidepod === 'bulge' ? 0.52 : style.sidepod === 'sculpted' ? 0.44 : 0.46;
  [-1, 1].forEach(side => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(spWidth, 0.34, 1.72), bodyMat);
    pod.position.set(side * (0.42 + spWidth * 0.42), 0.38, -0.35);
    pod.castShadow = true;
    root.add(pod);

    // Sidepod air intake
    const intake = new THREE.Mesh(new THREE.BoxGeometry(spWidth * 0.85, 0.22, 0.12), carbonMat);
    intake.position.set(side * (0.42 + spWidth * 0.42), 0.41, 0.52);
    root.add(intake);

    // Tapered rear engine wrap
    const taper = new THREE.Mesh(new THREE.BoxGeometry(spWidth * 0.72, 0.26, 0.85), bodyMat);
    taper.position.set(side * 0.48, 0.34, -1.45);
    taper.rotation.y = side * 0.28;
    root.add(taper);
  });

  // 5. Engine cover, airbox intake & sharkfin with race number
  const engineCover = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 1.6), bodyMat);
  engineCover.position.set(0, 0.68, -0.82);
  engineCover.rotation.x = -0.11;
  engineCover.castShadow = true;
  root.add(engineCover);

  const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.55), secondaryMat);
  airbox.position.set(0, 0.92, -0.22);
  airbox.castShadow = true;
  root.add(airbox);

  const airboxHole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.1), carbonMat);
  airboxHole.position.set(0, 0.94, 0.05);
  root.add(airboxHole);

  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 1.15), numMat);
  sharkFin.position.set(0, 0.94, -1.12);
  sharkFin.rotation.x = -0.05;
  sharkFin.castShadow = true;
  root.add(sharkFin);

  // 6. Cockpit, driver helmet & titanium Halo
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.88), carbonMat);
  cockpit.position.set(0, 0.58, 0.24);
  root.add(cockpit);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), secondaryMat);
  helmet.position.set(0, 0.78, 0.14);
  helmet.castShadow = true;
  root.add(helmet);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, -0.9, 1.8, 0.8, 0.75), visorMat);
  visor.position.set(0, 0.79, 0.175);
  root.add(visor);

  // Halo arc
  const haloArc = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.036, 8, 18, Math.PI), rimMat);
  haloArc.rotation.x = Math.PI / 2 - 0.16;
  haloArc.position.set(0, 0.85, 0.22);
  root.add(haloArc);

  const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 8), rimMat);
  haloPillar.position.set(0, 0.73, 0.51);
  haloPillar.rotation.x = -0.45;
  root.add(haloPillar);

  // 7. Front wing assembly
  const fwWidth = style.wing === 'wide' ? 2.28 : 2.12;
  const fwMain = new THREE.Mesh(new THREE.BoxGeometry(fwWidth, 0.07, 0.44), secondaryMat);
  fwMain.position.set(0, 0.19, 2.38);
  fwMain.castShadow = true;
  root.add(fwMain);

  const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(fwWidth * 0.94, 0.05, 0.22), bodyMat);
  fwFlap.position.set(0, 0.25, 2.22);
  fwFlap.rotation.x = 0.28;
  root.add(fwFlap);

  [-1, 1].forEach(side => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.56), bodyMat);
    endplate.position.set(side * (fwWidth / 2), 0.26, 2.34);
    root.add(endplate);
  });

  // 8. Rear wing assembly
  const rwWidth = style.wing === 'wide' ? 1.56 : 1.42;
  [-0.22, 0.22].forEach(x => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.18), carbonMat);
    pylon.position.set(x, 0.72, -2.14);
    pylon.rotation.x = -0.18;
    root.add(pylon);
  });

  const rwMain = new THREE.Mesh(new THREE.BoxGeometry(rwWidth, 0.07, 0.36), bodyMat);
  rwMain.position.set(0, 0.98, -2.22);
  rwMain.castShadow = true;
  root.add(rwMain);

  const drsFlap = new THREE.Mesh(new THREE.BoxGeometry(rwWidth, 0.06, 0.24), secondaryMat);
  drsFlap.position.set(0, 1.09, -2.30);
  drsFlap.rotation.x = 0.32;
  root.add(drsFlap);

  [-1, 1].forEach(side => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.54), bodyMat);
    ep.position.set(side * (rwWidth / 2), 0.99, -2.22);
    root.add(ep);
  });

  // Twin wing extra vane
  if (style.wing === 'twin') {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(rwWidth * 0.85, 0.05, 0.2), secondaryMat);
    beam.position.set(0, 0.56, -2.18);
    root.add(beam);
  }

  // Rear brake/rain LED
  const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), brakeLightMat);
  brakeLight.position.set(0, 0.34, -2.34);
  root.add(brakeLight);

  // Exhaust boost flame cones
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.9,
  });
  const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.05, 10), flameMat);
  flameOuter.rotation.x = -Math.PI / 2;
  flameOuter.position.set(0, 0.36, -2.85);
  flameOuter.visible = false;
  root.add(flameOuter);

  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
  });
  const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 8), flameCoreMat);
  flameCore.rotation.x = -Math.PI / 2;
  flameCore.position.set(0, 0.36, -2.65);
  flameCore.visible = false;
  root.add(flameCore);

  // 9. Suspension wishbones + 4 open-wheel F1 slick tires
  const wheelConfigs = [
    { x: -0.98, z: 1.52, r: 0.37, w: 0.34, front: true },
    { x: 0.98, z: 1.52, r: 0.37, w: 0.34, front: true },
    { x: -1.04, z: -1.52, r: 0.41, w: 0.46, front: false },
    { x: 1.04, z: -1.52, r: 0.41, w: 0.46, front: false },
  ];

  const wheels = [];
  const frontSteerPivots = [];

  for (const cfg of wheelConfigs) {
    // Wishbone arms connecting body to wheel hub
    const armLen = Math.abs(cfg.x) - 0.35;
    [-0.08, 0.1].forEach(yOff => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.04, 0.09), carbonMat);
      arm.position.set(Math.sign(cfg.x) * (0.35 + armLen / 2), cfg.r + yOff, cfg.z);
      root.add(arm);
    });

    const steerPivot = new THREE.Group();
    steerPivot.position.set(cfg.x, cfg.r, cfg.z);
    root.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r, cfg.r, cfg.w, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    // Painted F1 rim ring (outer & inner)
    const sideSign = Math.sign(cfg.x);
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r * 0.62, 0.032, 6, 18),
      rimMat
    );
    rimRing.rotation.y = Math.PI / 2;
    rimRing.position.x = sideSign * (cfg.w / 2 + 0.008);
    spinGroup.add(rimRing);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.r * 0.48, cfg.r * 0.48, cfg.w + 0.02, 10),
      carbonMat
    );
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    // Spoke cross so wheel rotation is visibly crisp
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.035, cfg.r * 0.85, 0.07), rimMat);
    spinGroup.add(spoke);

    wheels.push(spinGroup);
    if (cfg.front) frontSteerPivots.push(steerPivot);
  }

  // Contact shadow disc under car
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 5.2), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  return {
    root,
    wheels,
    frontSteerPivots,
    drsFlap,
    brakeLightMat,
    flameOuter,
    flameCore,
    bodyMat,
    secondaryMat,
    rimMat,
    numMat,
    bodyTex,
    numTex,
  };
}

export function updateCarLivery(carObj, skin) {
  const { bodyCanvas, numCanvas } = drawLiveryCanvas(skin);
  carObj.bodyTex.image = bodyCanvas;
  carObj.bodyTex.needsUpdate = true;
  carObj.numTex.image = numCanvas;
  carObj.numTex.needsUpdate = true;
  carObj.secondaryMat.color.set(skin.secondary || '#f8fafc');
  carObj.rimMat.color.set(skin.rim || '#fbbf24');
}
