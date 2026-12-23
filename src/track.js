import * as THREE from '../vendor/three.module.min.js';

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Dark asphalt base
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral grain
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubberized racing line darkening
  const g1 = ctx.createLinearGradient(0, 0, 512, 0);
  g1.addColorStop(0, 'rgba(0,0,0,0)');
  g1.addColorStop(0.25, 'rgba(0,0,0,0.22)');
  g1.addColorStop(0.5, 'rgba(0,0,0,0.08)');
  g1.addColorStop(0.75, 'rgba(0,0,0,0.22)');
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp white track edge lines
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.fillRect(10, 0, 12, 512);
  ctx.fillRect(490, 0, 12, 512);

  // Subtle dashed center guide
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(253, y + 10, 6, 30);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCurbTexture(colA, colB) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = colB;
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBannerTexture(text, bg, accent, w = 512, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(h * 0.48)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2, w - 56);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture(top, mid, bottom) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, top);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(0.62, bottom);
  grad.addColorStop(1.0, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRibbonGeometry(samples, offsetA, offsetB, y, uvLenScale = 0.045) {
  const n = samples.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const ax = s.p.x + s.r.x * offsetA;
    const az = s.p.z + s.r.z * offsetA;
    const bx = s.p.x + s.r.x * offsetB;
    const bz = s.p.z + s.r.z * offsetB;
    const v = (i === n ? s.totalLen : s.s) * uvLenScale;

    positions.push(ax, y, az, bx, y, bz);
    uvs.push(0, v, 1, v);

    if (i < n) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeWallGeometry(samples, offset, height, yBase = 0) {
  const n = samples.length;
  const positions = [];
  const indices = [];
  const flip = offset > 0;

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const x = s.p.x + s.r.x * offset;
    const z = s.p.z + s.r.z * offset;
    positions.push(x, yBase, z, x, yBase + height, z);

    if (i < n) {
      const k = i * 2;
      if (flip) {
        indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      } else {
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildStadiumTrack(trackDef) {
  const group = new THREE.Group();
  const theme = trackDef.theme;
  const width = trackDef.width;
  const halfW = width / 2;

  // 1. Sample smooth closed spline
  const ctrl = trackDef.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'catmullrom', 0.5);
  const N = 320;
  const rawPts = [];
  for (let i = 0; i < N; i++) {
    rawPts.push(curve.getPointAt(i / N));
  }

  let totalLen = 0;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const prev = rawPts[(i - 1 + N) % N];
    const cur = rawPts[i];
    const next = rawPts[(i + 1) % N];
    if (i > 0) totalLen += cur.distanceTo(prev);

    const t = new THREE.Vector3().subVectors(next, prev).normalize();
    // Right normal in XZ plane (for forward vector t, right is (-t.z, 0, t.x))
    const r = new THREE.Vector3(-t.z, 0, t.x).normalize();

    const v1 = new THREE.Vector3().subVectors(cur, prev).normalize();
    const v2 = new THREE.Vector3().subVectors(next, cur).normalize();
    const crossY = v1.x * v2.z - v1.z * v2.x;
    const curvature = crossY; // signed curvature hint for AI braking

    samples.push({ p: cur, t, r, s: totalLen, totalLen: 0, curvature });
  }
  totalLen += rawPts[0].distanceTo(rawPts[N - 1]);
  samples.forEach(sm => { sm.totalLen = totalLen; });

  // 2. Sky dome
  const skyTex = makeSkyTexture(theme.skyTop, theme.skyMid, theme.skyBottom);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(950, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  group.add(skyDome);

  // 3. Stadium infield ground (huge mowed stripe disc)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gctx = grassCanvas.getContext('2d');
  gctx.fillStyle = theme.infield;
  gctx.fillRect(0, 0, 256, 256);
  gctx.fillStyle = theme.infieldAlt;
  for (let y = 0; y < 256; y += 32) gctx.fillRect(0, y, 256, 16);
  const grassTex = new THREE.CanvasTexture(grassCanvas);
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(22, 22);
  grassTex.colorSpace = THREE.SRGBColorSpace;

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(680, 64),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.18;
  ground.receiveShadow = true;
  group.add(ground);

  // 4. Runoff apron
  const apronMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.apron),
    roughness: 0.9,
    metalness: 0.05,
  });
  const apron = new THREE.Mesh(makeRibbonGeometry(samples, -halfW - 9, halfW + 9, -0.06, 0.02), apronMat);
  apron.receiveShadow = true;
  group.add(apron);

  // 5. Main asphalt road surface
  const roadMat = new THREE.MeshStandardMaterial({
    map: makeAsphaltTexture(),
    roughness: 0.78,
    metalness: 0.08,
  });
  const road = new THREE.Mesh(makeRibbonGeometry(samples, -halfW, halfW, 0.0, 0.04), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // 6. Left & right rumble curbs
  const curbTex = makeCurbTexture(theme.curbA, theme.curbB);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.75, metalness: 0.05 });
  group.add(new THREE.Mesh(makeRibbonGeometry(samples, -halfW - 1.9, -halfW + 0.25, 0.045, 0.14), curbMat));
  group.add(new THREE.Mesh(makeRibbonGeometry(samples, halfW - 0.25, halfW + 1.9, 0.045, 0.14), curbMat));

  // 7. Safety barrier walls (inner + outer)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.6,
    metalness: 0.2,
  });
  const topStripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.bannerBg),
    roughness: 0.5,
  });
  const wallOffset = halfW + 8.6;
  [-wallOffset, wallOffset].forEach(off => {
    const wall = new THREE.Mesh(makeWallGeometry(samples, off, 2.35, -0.06), wallMat);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const strip = new THREE.Mesh(makeWallGeometry(samples, off * 0.999, 0.35, 2.29), topStripMat);
    group.add(strip);
  });

  // Trackside sponsor boards around perimeter
  const bannerTexts = ['C3 RACING', 'GRAND PRIX', 'DRS ZONE', 'APEX TURBO'];
  const bannerMats = bannerTexts.map((txt, idx) =>
    new THREE.MeshStandardMaterial({
      map: makeBannerTexture(txt, idx % 2 === 0 ? theme.bannerBg : theme.bannerAlt, '#f8fafc'),
      emissive: new THREE.Color(idx % 2 === 0 ? theme.bannerBg : theme.bannerAlt),
      emissiveIntensity: 0.18,
      roughness: 0.45,
    })
  );
  const boardGeo = new THREE.BoxGeometry(18, 2.2, 0.45);
  for (let i = 0; i < N; i += 14) {
    const sm = samples[i];
    const side = (i % 28 === 0) ? 1 : -1;
    const pos = sm.p.clone().addScaledVector(sm.r, side * (wallOffset + 0.55));
    const board = new THREE.Mesh(boardGeo, bannerMats[(i / 14) % bannerMats.length | 0]);
    board.position.set(pos.x, 2.9, pos.z);
    board.lookAt(sm.p.x, 2.9, sm.p.z);
    group.add(board);
  }

  // 8. Checkered Start/Finish Line + Grid Slot Boxes
  const s0 = samples[0];
  const heading0 = Math.atan2(s0.t.x, s0.t.z);
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.8, 3.6),
    new THREE.MeshStandardMaterial({ map: makeCheckerTexture(), roughness: 0.65 })
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.rotation.z = -heading0;
  finishLine.position.set(s0.p.x, 0.035, s0.p.z);
  group.add(finishLine);

  // Starting grid U-boxes behind the finish line (6 slots staggered 2-by-2)
  const slotLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let slot = 0; slot < 6; slot++) {
    const distBack = 9 + slot * 7.2;
    const sideOffset = (slot % 2 === 0 ? -4.5 : 4.5);
    const idx = ((N - Math.round((distBack / totalLen) * N)) % N + N) % N;
    const sm = samples[idx];
    const boxPos = sm.p.clone().addScaledVector(sm.r, sideOffset);
    const boxHeading = Math.atan2(sm.t.x, sm.t.z);

    const gSlot = new THREE.Group();
    gSlot.position.set(boxPos.x, 0.03, boxPos.z);
    gSlot.rotation.y = boxHeading;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.28), slotLineMat);
    front.rotation.x = -Math.PI / 2;
    front.position.set(0, 0, 2.8);
    gSlot.add(front);
    [-1.5, 1.5].forEach(lx => {
      const sideBar = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.4), slotLineMat);
      sideBar.rotation.x = -Math.PI / 2;
      sideBar.position.set(lx, 0, 1.6);
      gSlot.add(sideBar);
    });
    group.add(gSlot);
  }

  // 9. Start/Finish Gantry Bridge with 5 F1 Starting Lights!
  const gantry = new THREE.Group();
  gantry.position.set(s0.p.x, 0, s0.p.z);
  gantry.rotation.y = heading0;

  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const pillarGeo = new THREE.BoxGeometry(2.2, 14, 2.8);
  [-halfW - 3.6, halfW + 3.6].forEach(px => {
    const pillar = new THREE.Mesh(pillarGeo, trussMat);
    pillar.position.set(px, 7, 0);
    pillar.castShadow = true;
    gantry.add(pillar);
  });

  const bridgeGeo = new THREE.BoxGeometry(width + 10.5, 3.6, 3.2);
  const bridge = new THREE.Mesh(bridgeGeo, trussMat);
  bridge.position.set(0, 12.2, 0);
  bridge.castShadow = true;
  gantry.add(bridge);

  const archSignMat = new THREE.MeshStandardMaterial({
    map: makeBannerTexture('C3 RACING STADIUM', '#0f172a', theme.bannerBg, 1024, 128),
    emissive: new THREE.Color(theme.bannerBg),
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(width + 6, 3.1), archSignMat);
  frontSign.position.set(0, 12.2, -1.65);
  frontSign.rotation.y = Math.PI;
  gantry.add(frontSign);
  const backSign = new THREE.Mesh(new THREE.PlaneGeometry(width + 6, 3.1), archSignMat);
  backSign.position.set(0, 12.2, 1.65);
  gantry.add(backSign);

  // 5 F1 Starting Lights Pods (facing drivers approaching from -Z in gantry space!)
  const startLightPanel = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.3, 0.7), new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.4 }));
  startLightPanel.position.set(0, 9.2, -0.5);
  gantry.add(startLightPanel);

  const startLights = [];
  for (let i = 0; i < 5; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x3b0a0a,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), lMat);
    bulb.position.set(-4.2 + i * 2.1, 9.2, -0.95);
    gantry.add(bulb);
    startLights.push(lMat);
  }
  group.add(gantry);

  // 10. STADIUM BOWL: Massive Tiered Grandstands + Animated Crowd Dots!
  const standCenter = new THREE.Vector3(0, 0, 0);
  const standCount = 18;
  const standMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.standBase),
    roughness: 0.78,
    metalness: 0.15,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.standRoof),
    roughness: 0.55,
    metalness: 0.35,
  });
  const accentBandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.bannerBg),
    emissive: new THREE.Color(theme.bannerBg),
    emissiveIntensity: 0.15,
    roughness: 0.5,
  });

  // Compute outer stadium radius dynamically from track bounding box
  let maxRx = 0, maxRz = 0;
  for (const sm of samples) {
    maxRx = Math.max(maxRx, Math.abs(sm.p.x));
    maxRz = Math.max(maxRz, Math.abs(sm.p.z));
  }
  const rx = maxRx + 64;
  const rz = maxRz + 62;

  // Instanced spectator crowd across all stadium tiers
  const crowdPerStand = 54;
  const totalCrowd = standCount * crowdPerStand;
  const crowdGeo = new THREE.BoxGeometry(2.1, 2.2, 2.1);
  const crowdMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, totalCrowd);
  const crowdPalette = [
    0xef4444, 0xf8fafc, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316, 0xec4899, 0x22d3ee,
  ].map(h => new THREE.Color(h));

  const dummy = new THREE.Object3D();
  let cIdx = 0;

  for (let i = 0; i < standCount; i++) {
    const angle = (i / standCount) * Math.PI * 2;
    const sx = Math.cos(angle) * rx;
    const sz = Math.sin(angle) * rz;

    const stand = new THREE.Group();
    stand.position.set(sx, 0, sz);
    stand.lookAt(standCenter.x, 0, standCenter.z);

    // 4 stepped concrete tiers
    const standW = 92;
    for (let t = 0; t < 4; t++) {
      const h = 7 + t * 7.5;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(standW, h, 8.5), standMat);
      tier.position.set(0, h / 2 - 0.2, -t * 7.8);
      stand.add(tier);
    }

    // Glowing fascia ribbon
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(standW, 1.4, 0.8), accentBandMat);
    fascia.position.set(0, 6.2, 4.4);
    stand.add(fascia);

    // Cantilever roof canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(standW + 4, 2.1, 34), roofMat);
    roof.position.set(0, 39, -11);
    roof.rotation.x = 0.08;
    stand.add(roof);

    // Roof pillars
    [-standW / 2 + 4, 0, standW / 2 - 4].forEach(px => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 38, 2.2), trussMat);
      p.position.set(px, 19, -24);
      stand.add(p);
    });

    group.add(stand);

    // Populate animated crowd dots on this grandstand
    stand.updateMatrixWorld(true);
    for (let t = 0; t < 3; t++) {
      for (let seat = 0; seat < crowdPerStand / 3; seat++) {
        const lx = -standW * 0.44 + (seat / (crowdPerStand / 3 - 1)) * standW * 0.88 + (Math.random() - 0.5) * 1.6;
        const ly = 8.4 + t * 7.5 + Math.random() * 0.35;
        const lz = 1.6 - t * 7.8;
        const worldPos = new THREE.Vector3(lx, ly, lz).applyMatrix4(stand.matrixWorld);
        dummy.position.copy(worldPos);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 0.8 + Math.random() * 0.5, 1);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(cIdx, dummy.matrix);
        crowdMesh.setColorAt(cIdx, crowdPalette[Math.floor(Math.random() * crowdPalette.length)]);
        cIdx++;
      }
    }
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  group.add(crowdMesh);

  // 11. Giant Stadium Floodlight Towers (8 around bowl)
  const lightBulbMat = new THREE.MeshBasicMaterial({ color: theme.floodColor });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.18;
    const tx = Math.cos(a) * (rx + 18);
    const tz = Math.sin(a) * (rz + 18);
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);
    tower.lookAt(0, 12, 0);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.5, 68, 8), trussMat);
    mast.position.y = 34;
    tower.add(mast);

    const head = new THREE.Mesh(new THREE.BoxGeometry(20, 9, 2.5), trussMat);
    head.position.set(0, 66, 2);
    head.rotation.x = 0.35;
    tower.add(head);

    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 6.8), lightBulbMat);
    lamps.position.set(0, 65.2, 3.6);
    lamps.rotation.x = 0.35;
    tower.add(lamps);

    group.add(tower);
  }

  // 12. Infield center decorative C3 Racing arena sculpture / logo pad
  const padMesh = new THREE.Mesh(
    new THREE.CircleGeometry(34, 32),
    new THREE.MeshStandardMaterial({
      map: makeBannerTexture('C3', theme.bannerBg, theme.standRoof),
      roughness: 0.7,
    })
  );
  padMesh.rotation.x = -Math.PI / 2;
  padMesh.position.set(-20, -0.1, 10);
  group.add(padMesh);

  // Helper: project world (x,z) onto closest track sample
  function projectToTrack(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx >= 0) {
      const window = 26;
      for (let off = -window; off <= window; off++) {
        const idx = ((hintIdx + off) % N + N) % N;
        const p = samples[idx].p;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
      if (bestDistSq < 1800) {
        const sm = samples[bestIdx];
        const lateral = (x - sm.p.x) * sm.r.x + (z - sm.p.z) * sm.r.z;
        return { idx: bestIdx, sample: sm, lateral, dist: Math.sqrt(bestDistSq), progress: bestIdx / N };
      }
    }

    for (let i = 0; i < N; i++) {
      const p = samples[i].p;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    const sm = samples[bestIdx];
    const lateral = (x - sm.p.x) * sm.r.x + (z - sm.p.z) * sm.r.z;
    return { idx: bestIdx, sample: sm, lateral, dist: Math.sqrt(bestDistSq), progress: bestIdx / N };
  }

  function setStartLights(redCount, green = false) {
    for (let i = 0; i < 5; i++) {
      const m = startLights[i];
      if (green) {
        m.color.setHex(0x22c55e);
        m.emissive.setHex(0x16a34a);
        m.emissiveIntensity = 2.4;
      } else if (i < redCount) {
        m.color.setHex(0xff2233);
        m.emissive.setHex(0xff1122);
        m.emissiveIntensity = 2.6;
      } else {
        m.color.setHex(0x3b0a0a);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
  }

  // Starting grid transform helper (slot 0 = front left, slot 5 = back right; player starts P6 or P4 for exciting overtakes!)
  function getGridSlot(slot) {
    const distBack = 9 + slot * 7.2;
    const sideOffset = (slot % 2 === 0 ? -4.5 : 4.5);
    const idx = ((N - Math.round((distBack / totalLen) * N)) % N + N) % N;
    const sm = samples[idx];
    const pos = sm.p.clone().addScaledVector(sm.r, sideOffset);
    const heading = Math.atan2(sm.t.x, sm.t.z);
    return { x: pos.x, z: pos.z, heading, idx, lateral: sideOffset };
  }

  return {
    group,
    samples,
    N,
    totalLen,
    width,
    halfW,
    wallOffset,
    crowdMesh,
    projectToTrack,
    setStartLights,
    getGridSlot,
  };
}
