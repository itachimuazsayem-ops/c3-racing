import * as THREE from '../vendor/three.module.min.js';
import {
  CARS,
  PAINT_SWATCHES,
  LIVERY_PATTERNS,
  TRACKS,
  AI_RIVALS,
  statToPhysics,
  loadSave,
  writeSave,
} from './data.js';
import { createF1Car, updateCarLivery } from './carMesh.js';
import { buildStadiumTrack } from './track.js';
import { SoundEngine } from './audio.js';

// ---------- Persistent State ----------
const save = loadSave();
const sound = new SoundEngine(save.soundOn);

let mode = 'menu'; // 'menu' | 'garage' | 'countdown' | 'racing' | 'paused' | 'finished'
let garageTab = 'cars'; // 'cars' | 'skins'
let previewCarId = save.selectedCarId;
let garageYaw = 0.58;
let garagePitch = 0.24;
let isOrbitDragging = false;
let lastOrbitX = 0;
let lastOrbitY = 0;

// ---------- Three.js Setup ----------
const canvasWrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 1600);

// Dynamic lights updated per stadium theme
const hemiLight = new THREE.HemisphereLight(0xffd2a6, 0x1e3528, 0.85);
scene.add(hemiLight);
const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffb36b, 1.35);
dirLight.position.set(180, 130, -140);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 20;
dirLight.shadow.camera.far = 700;
const sc = 260;
dirLight.shadow.camera.left = -sc;
dirLight.shadow.camera.right = sc;
dirLight.shadow.camera.top = sc;
dirLight.shadow.camera.bottom = -sc;
scene.add(dirLight);

// Extra stadium rim light for crisp car silhouettes in showroom & racing
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
rimLight.position.set(-140, 80, 140);
scene.add(rimLight);

// ---------- Showroom Turntable ----------
const showroomGroup = new THREE.Group();
scene.add(showroomGroup);
const turntable = new THREE.Mesh(
  new THREE.CylinderGeometry(4.2, 4.7, 0.35, 48),
  new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.65, roughness: 0.3 })
);
turntable.position.y = 0.175;
turntable.receiveShadow = true;
showroomGroup.add(turntable);
const turnRing = new THREE.Mesh(
  new THREE.TorusGeometry(4.25, 0.08, 10, 64),
  new THREE.MeshBasicMaterial({ color: 0x00e5ff })
);
turnRing.rotation.x = Math.PI / 2;
turnRing.position.y = 0.35;
showroomGroup.add(turnRing);

let showroomCarObj = null;

// ---------- Particle System (Sparks / Tire Smoke / Boost) ----------
const MAX_PARTICLES = 120;
const particles = [];
const particleGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
for (let i = 0; i < MAX_PARTICLES; i++) {
  const m = new THREE.Mesh(
    particleGeo,
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
  );
  m.visible = false;
  scene.add(m);
  particles.push({ mesh: m, life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 });
}
let pCursor = 0;
function spawnParticle(x, y, z, vx, vy, vz, colorHex, maxLife = 0.38, scale = 1) {
  const p = particles[pCursor];
  pCursor = (pCursor + 1) % MAX_PARTICLES;
  p.mesh.position.set(x, y, z);
  p.mesh.material.color.setHex(colorHex);
  p.mesh.material.opacity = 0.9;
  p.mesh.scale.setScalar(scale);
  p.mesh.visible = true;
  p.vx = vx; p.vy = vy; p.vz = vz;
  p.life = maxLife; p.maxLife = maxLife;
}

// ---------- Track & Racers State ----------
let currentTrackDef = TRACKS.find(t => t.id === save.selectedTrackId) || TRACKS[0];
let track = null;
let racers = [];
let playerRacer = null;
let raceClock = 0;
let countdownTimer = 0;
let countdownStage = -1;
let cameraShake = 0;
let lastHudTick = 0;
let cleanRaceHits = 0;
let fastestLapPlayer = Infinity;
let finishResults = [];

const camPosSmooth = new THREE.Vector3();
const camLookSmooth = new THREE.Vector3();
const tmpVec = new THREE.Vector3();
const tmpVec2 = new THREE.Vector3();

// ---------- Input ----------
const keys = {
  left: false, right: false, up: false, down: false, boost: false,
};
const touchInput = {
  left: false, right: false, brake: false, boost: false,
};

function bindKey(e, down) {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = down;
  else if (k === 'arrowright' || k === 'd') keys.right = down;
  else if (k === 'arrowup' || k === 'w') keys.up = down;
  else if (k === 'arrowdown' || k === 's') keys.down = down;
  else if (k === ' ' || k === 'shift') { keys.boost = down; if (mode === 'racing') e.preventDefault(); }
  else if (down && k === 'c' && (mode === 'racing' || mode === 'countdown')) {
    save.cameraMode = (save.cameraMode + 1) % 3;
    writeSave(save);
    updateCamBadge();
  } else if (down && (k === 'escape' || k === 'p')) {
    if (mode === 'racing') togglePause();
    else if (mode === 'paused') togglePause();
    else if (mode === 'garage') setMode('menu');
  } else if (down && k === 'r' && mode === 'racing') {
    startRace();
  }
}
window.addEventListener('keydown', e => { sound.unlock(); bindKey(e, true); });
window.addEventListener('keyup', e => bindKey(e, false));

// ---------- DOM Refs ----------
const uiMenu = document.getElementById('ui-menu');
const uiGarage = document.getElementById('ui-garage');
const uiHud = document.getElementById('ui-hud');
const uiPause = document.getElementById('ui-pause');
const uiFinish = document.getElementById('ui-finish');
const countdownEl = document.getElementById('countdown-banner');
const wrongWayEl = document.getElementById('wrong-way');
const draftBadge = document.getElementById('draft-badge');
const touchControls = document.getElementById('touch-controls');

const coinEls = document.querySelectorAll('.coin-balance');
const trackChipsEl = document.getElementById('track-chips');
const menuCarNameEl = document.getElementById('menu-car-name');
const menuWinsEl = document.getElementById('menu-wins');
const toastEl = document.getElementById('toast');

const garageListEl = document.getElementById('garage-list');
const skinPanelEl = document.getElementById('skin-panel');
const garageCarTitle = document.getElementById('garage-car-title');
const garageCarTeam = document.getElementById('garage-car-team');
const garageActionBtn = document.getElementById('garage-action-btn');
const statSpeed = document.getElementById('stat-speed');
const statAccel = document.getElementById('stat-accel');
const statHand = document.getElementById('stat-hand');
const statNitro = document.getElementById('stat-nitro');
const valSpeed = document.getElementById('val-speed');
const valAccel = document.getElementById('val-accel');
const valHand = document.getElementById('val-hand');
const valNitro = document.getElementById('val-nitro');

const hudPos = document.getElementById('hud-pos');
const hudLap = document.getElementById('hud-lap');
const hudTime = document.getElementById('hud-time');
const hudSpeed = document.getElementById('hud-speed');
const hudGear = document.getElementById('hud-gear');
const hudNitroFill = document.getElementById('hud-nitro-fill');
const hudTrackName = document.getElementById('hud-track-name');
const hudBoard = document.getElementById('hud-leaderboard');
const minimap = document.getElementById('minimap');
const mmCtx = minimap.getContext('2d');
const soundBtn = document.getElementById('sound-btn');
const camBtn = document.getElementById('cam-btn');

const finishRankEl = document.getElementById('finish-rank');
const finishSubEl = document.getElementById('finish-sub');
const finishTableEl = document.getElementById('finish-table');
const finishCoinsEl = document.getElementById('finish-coins');
const finishBreakdownEl = document.getElementById('finish-breakdown');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function updateCoinsUI() {
  coinEls.forEach(el => { el.textContent = save.coins.toLocaleString(); });
}

function updateCamBadge() {
  const labels = ['CHASE', 'LOW', 'T-CAM'];
  camBtn.textContent = labels[save.cameraMode] || 'CHASE';
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.00';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

function getCarDef(id) {
  return CARS.find(c => c.id === id) || CARS[0];
}

function getCarSkin(id) {
  if (!save.skinsByCar[id]) save.skinsByCar[id] = { ...getCarDef(id).defaultSkin };
  return save.skinsByCar[id];
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

// ---------- Track Loading ----------
function loadStadium(trackId) {
  currentTrackDef = TRACKS.find(t => t.id === trackId) || TRACKS[0];
  save.selectedTrackId = currentTrackDef.id;
  writeSave(save);

  if (track) {
    scene.remove(track.group);
  }
  clearRacers();

  track = buildStadiumTrack(currentTrackDef);
  scene.add(track.group);

  // Position showroom turntable nicely on the main straight right in front of the gantry
  const s0 = track.samples[0];
  const backIdx = track.N - 10;
  const sm = track.samples[backIdx];
  showroomGroup.position.set(sm.p.x, 0, sm.p.z);

  // Theme lighting & fog
  const th = currentTrackDef.theme;
  scene.fog = new THREE.FogExp2(th.fogColor, th.fogDensity);
  hemiLight.color.setHex(th.hemiSky);
  hemiLight.groundColor.setHex(th.hemiGround);
  hemiLight.intensity = th.hemiInt;
  ambientLight.intensity = th.ambientInt;
  dirLight.color.setHex(th.dirColor);
  dirLight.intensity = th.dirInt;
  dirLight.position.set(...th.dirPos);

  buildShowroomCar(previewCarId);
  renderTrackChips();
}

function buildShowroomCar(carId) {
  if (showroomCarObj) {
    showroomGroup.remove(showroomCarObj.root);
    showroomCarObj = null;
  }
  const def = getCarDef(carId);
  const skin = getCarSkin(carId);
  showroomCarObj = createF1Car(skin, def.style);
  showroomCarObj.root.position.set(0, 0.35, 0);
  showroomGroup.add(showroomCarObj.root);
}

function clearRacers() {
  for (const r of racers) {
    scene.remove(r.obj.root);
  }
  racers = [];
  playerRacer = null;
}

// ---------- Mode Switching ----------
function setMode(next) {
  mode = next;
  uiMenu.classList.toggle('hidden', next !== 'menu');
  uiGarage.classList.toggle('hidden', next !== 'garage');
  uiHud.classList.toggle('hidden', !(next === 'countdown' || next === 'racing' || next === 'paused'));
  uiPause.classList.toggle('hidden', next !== 'paused');
  uiFinish.classList.toggle('hidden', next !== 'finished');
  touchControls.classList.toggle('hidden', next !== 'racing');

  if (next === 'menu' || next === 'garage') {
    showroomGroup.visible = true;
    clearRacers();
    sound.updateEngine(0, 1, false, false, false);
    countdownEl.classList.add('hidden');
    wrongWayEl.classList.add('hidden');
    draftBadge.classList.add('hidden');
    if (track) track.setStartLights(0, false);
    if (next === 'menu') {
      previewCarId = save.selectedCarId;
      buildShowroomCar(previewCarId);
      menuCarNameEl.textContent = getCarDef(save.selectedCarId).name;
      menuWinsEl.textContent = `${save.wins} WIN${save.wins === 1 ? '' : 'S'}`;
    } else {
      previewCarId = save.selectedCarId;
      buildShowroomCar(previewCarId);
      renderGarage();
    }
  } else {
    showroomGroup.visible = false;
  }
  updateCoinsUI();
}

// ---------- Start Race ----------
function startRace() {
  sound.unlock();
  clearRacers();

  const pDef = getCarDef(save.selectedCarId);
  const pSkin = getCarSkin(save.selectedCarId);
  const pPhys = statToPhysics(pDef.stats);

  // Player starts P4 (index 3) so you immediately have rivals ahead AND behind!
  const playerSlotIdx = 3;
  const slots = [0, 1, 2, 3, 4, 5];

  let aiIdx = 0;
  for (const slot of slots) {
    const g = track.getGridSlot(slot);
    if (slot === playerSlotIdx) {
      const obj = createF1Car(pSkin, pDef.style);
      obj.root.position.set(g.x, 0, g.z);
      obj.root.rotation.y = g.heading;
      scene.add(obj.root);

      const racer = {
        id: 'player',
        name: 'YOU',
        num: pSkin.number,
        color: pSkin.primary,
        isPlayer: true,
        obj,
        phys: pPhys,
        x: g.x,
        z: g.z,
        heading: g.heading,
        speed: 0,
        steerVisual: 0,
        wheelRot: 0,
        nitro: 100,
        boosting: false,
        drafting: false,
        offTrack: false,
        sampleIdx: g.idx,
        lastProgress: g.idx / track.N,
        lap: 1,
        lapStartTime: 0,
        bestLap: Infinity,
        totalProgress: -0.05 + (5 - slot) * 0.002,
        finished: false,
        finishTime: 0,
        wrongWay: false,
        targetLane: g.lateral,
        bumpCooldown: 0,
      };
      racers.push(racer);
      playerRacer = racer;
    } else {
      const rival = AI_RIVALS[aiIdx % AI_RIVALS.length];
      aiIdx++;
      const carStyle = CARS[(aiIdx * 2) % CARS.length].style;
      const obj = createF1Car(
        { primary: rival.primary, secondary: rival.secondary, rim: rival.rim, pattern: rival.pattern, number: rival.num },
        carStyle
      );
      obj.root.position.set(g.x, 0, g.z);
      obj.root.rotation.y = g.heading;
      scene.add(obj.root);

      const baseTop = 58 + currentTrackDef.aiSkill * 11;
      const aiMax = baseTop * rival.pace;
      const racer = {
        id: 'ai-' + aiIdx,
        name: rival.name,
        num: rival.num,
        color: rival.primary,
        isPlayer: false,
        obj,
        phys: {
          maxSpeed: aiMax,
          accel: 25 + rival.pace * 9,
          brake: 45,
          steerRate: 2.5,
          grip: 10,
          nitroBoost: 8,
        },
        x: g.x,
        z: g.z,
        heading: g.heading,
        speed: 0,
        steerVisual: 0,
        wheelRot: 0,
        nitro: 100,
        boosting: false,
        drafting: false,
        offTrack: false,
        sampleIdx: g.idx,
        lastProgress: g.idx / track.N,
        lap: 1,
        lapStartTime: 0,
        bestLap: Infinity,
        totalProgress: -0.05 + (5 - slot) * 0.002,
        finished: false,
        finishTime: 0,
        wrongWay: false,
        targetLane: g.lateral,
        preferredLane: ((aiIdx % 3) - 1) * 5.2,
        laneTimer: 1 + Math.random() * 2,
        paceFactor: rival.pace,
        bumpCooldown: 0,
      };
      racers.push(racer);
    }
  }

  raceClock = 0;
  countdownTimer = 0;
  countdownStage = -1;
  cleanRaceHits = 0;
  fastestLapPlayer = Infinity;
  finishResults = [];
  hudTrackName.textContent = `${currentTrackDef.name} · ${currentTrackDef.laps} Laps`;
  updateCamBadge();

  // Snap chase camera behind player immediately
  const fx = Math.sin(playerRacer.heading);
  const fz = Math.cos(playerRacer.heading);
  camPosSmooth.set(playerRacer.x - fx * 13.5, 6.2, playerRacer.z - fz * 13.5);
  camLookSmooth.set(playerRacer.x + fx * 12, 1.5, playerRacer.z + fz * 12);
  camera.position.copy(camPosSmooth);
  camera.lookAt(camLookSmooth);

  track.setStartLights(0, false);
  countdownEl.textContent = 'GRID READY';
  countdownEl.style.color = '#f8fafc';
  countdownEl.classList.remove('hidden');

  setMode('countdown');
}

function togglePause() {
  if (mode === 'racing') {
    setMode('paused');
    sound.updateEngine(0, 1, false, false, false);
  } else if (mode === 'paused') {
    mode = 'racing';
    uiPause.classList.add('hidden');
    touchControls.classList.remove('hidden');
  }
}

// ---------- Track Chips on Menu ----------
function renderTrackChips() {
  trackChipsEl.innerHTML = TRACKS.map(t => {
    const active = t.id === currentTrackDef.id;
    const best = save.bestTimes[t.id];
    return `<button type="button" class="track-chip ${active ? 'active' : ''}" data-track="${t.id}">
      <div class="tc-top"><span>${t.name}</span><span class="tc-prize">🪙 ${t.rewards[0]}</span></div>
      <div class="tc-sub">${t.subtitle} · ${t.laps} laps${best ? ` · Best ${formatTime(best)}` : ''}</div>
    </button>`;
  }).join('');
  trackChipsEl.querySelectorAll('.track-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      sound.unlock();
      loadStadium(btn.dataset.track);
    });
  });
}

// ---------- Garage & Skin Customizer ----------
function renderGarage() {
  const def = getCarDef(previewCarId);
  const owned = save.ownedCars.includes(def.id);
  const equipped = save.selectedCarId === def.id;

  garageCarTitle.textContent = def.name;
  garageCarTeam.textContent = def.team;

  statSpeed.style.width = `${def.stats.speed}%`; valSpeed.textContent = def.stats.speed;
  statAccel.style.width = `${def.stats.accel}%`; valAccel.textContent = def.stats.accel;
  statHand.style.width = `${def.stats.handling}%`; valHand.textContent = def.stats.handling;
  statNitro.style.width = `${def.stats.nitro}%`; valNitro.textContent = def.stats.nitro;

  if (equipped) {
    garageActionBtn.textContent = 'EQUIPPED';
    garageActionBtn.className = 'btn btn-equipped';
    garageActionBtn.disabled = true;
  } else if (owned) {
    garageActionBtn.textContent = 'SELECT CAR';
    garageActionBtn.className = 'btn btn-primary';
    garageActionBtn.disabled = false;
  } else {
    const canAfford = save.coins >= def.price;
    garageActionBtn.textContent = `BUY · 🪙 ${def.price.toLocaleString()}`;
    garageActionBtn.className = `btn ${canAfford ? 'btn-gold' : 'btn-locked'}`;
    garageActionBtn.disabled = false;
  }

  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === garageTab);
  });
  garageListEl.classList.toggle('hidden', garageTab !== 'cars');
  skinPanelEl.classList.toggle('hidden', garageTab !== 'skins');

  // Cars list
  garageListEl.innerHTML = CARS.map(c => {
    const isOwned = save.ownedCars.includes(c.id);
    const isSel = c.id === previewCarId;
    const isEq = c.id === save.selectedCarId;
    const skin = getCarSkin(c.id);
    return `<button type="button" class="car-item ${isSel ? 'selected' : ''}" data-car="${c.id}">
      <div class="car-swatch" style="background:linear-gradient(135deg,${skin.primary} 55%,${skin.secondary} 55%)"></div>
      <div class="car-item-info">
        <strong>${c.name}</strong>
        <span>${c.team}</span>
      </div>
      <span class="car-tag ${isEq ? 'tag-eq' : isOwned ? 'tag-own' : 'tag-price'}">${isEq ? 'ON' : isOwned ? 'OWNED' : `🪙 ${c.price}`}</span>
    </button>`;
  }).join('');

  garageListEl.querySelectorAll('.car-item').forEach(btn => {
    btn.addEventListener('click', () => {
      previewCarId = btn.dataset.car;
      buildShowroomCar(previewCarId);
      renderGarage();
    });
  });

  // Skin editor
  const skin = getCarSkin(previewCarId);
  const renderSwatches = (key, cur) => PAINT_SWATCHES.map(hex =>
    `<button type="button" class="swatch ${cur.toLowerCase() === hex.toLowerCase() ? 'active' : ''}" style="background:${hex}" data-key="${key}" data-hex="${hex}" aria-label="${key} ${hex}"></button>`
  ).join('');

  skinPanelEl.innerHTML = `
    <div class="skin-block">
      <div class="skin-label"><span>Primary Paint</span><input type="color" id="pick-primary" value="${skin.primary}" /></div>
      <div class="swatch-grid">${renderSwatches('primary', skin.primary)}</div>
    </div>
    <div class="skin-block">
      <div class="skin-label"><span>Accent / Stripe</span><input type="color" id="pick-secondary" value="${skin.secondary}" /></div>
      <div class="swatch-grid">${renderSwatches('secondary', skin.secondary)}</div>
    </div>
    <div class="skin-block">
      <div class="skin-label"><span>Rims &amp; Halo Trim</span><input type="color" id="pick-rim" value="${skin.rim}" /></div>
      <div class="swatch-grid">${renderSwatches('rim', skin.rim)}</div>
    </div>
    <div class="skin-block">
      <div class="skin-label"><span>Livery Pattern</span></div>
      <div class="pattern-grid">
        ${LIVERY_PATTERNS.map(pt =>
          `<button type="button" class="pat-btn ${skin.pattern === pt.id ? 'active' : ''}" data-pat="${pt.id}">${pt.label}</button>`
        ).join('')}
      </div>
    </div>
    <div class="skin-block">
      <div class="skin-label"><span>Racing Number</span><span class="muted">01–99</span></div>
      <input type="number" id="input-num" min="1" max="99" value="${parseInt(skin.number, 10) || 3}" class="num-input" />
    </div>
  `;

  const applySkinChange = () => {
    writeSave(save);
    if (showroomCarObj) updateCarLivery(showroomCarObj, skin);
  };

  skinPanelEl.querySelectorAll('.swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      skin[sw.dataset.key] = sw.dataset.hex;
      applySkinChange();
      renderGarage();
    });
  });
  skinPanelEl.querySelector('#pick-primary').addEventListener('input', e => {
    skin.primary = e.target.value; applySkinChange();
  });
  skinPanelEl.querySelector('#pick-secondary').addEventListener('input', e => {
    skin.secondary = e.target.value; applySkinChange();
  });
  skinPanelEl.querySelector('#pick-rim').addEventListener('input', e => {
    skin.rim = e.target.value; applySkinChange();
  });
  skinPanelEl.querySelectorAll('.pat-btn').forEach(pb => {
    pb.addEventListener('click', () => {
      skin.pattern = pb.dataset.pat;
      applySkinChange();
      renderGarage();
    });
  });
  skinPanelEl.querySelector('#input-num').addEventListener('input', e => {
    const v = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1));
    skin.number = String(v).padStart(2, '0');
    applySkinChange();
  });
}

garageActionBtn.addEventListener('click', () => {
  sound.unlock();
  const def = getCarDef(previewCarId);
  if (save.ownedCars.includes(def.id)) {
    save.selectedCarId = def.id;
    writeSave(save);
    showToast(`${def.name} equipped!`);
    renderGarage();
  } else if (save.coins >= def.price) {
    save.coins -= def.price;
    save.ownedCars.push(def.id);
    save.selectedCarId = def.id;
    writeSave(save);
    sound.playCoin();
    updateCoinsUI();
    showToast(`Purchased ${def.name}!`);
    renderGarage();
  } else {
    const need = def.price - save.coins;
    showToast(`Need ${need.toLocaleString()} more coins — win races!`);
  }
});

// Garage drag-to-orbit on canvas
renderer.domElement.addEventListener('pointerdown', e => {
  if (mode !== 'garage') return;
  isOrbitDragging = true;
  lastOrbitX = e.clientX;
  lastOrbitY = e.clientY;
});
window.addEventListener('pointermove', e => {
  if (!isOrbitDragging || mode !== 'garage') return;
  const dx = e.clientX - lastOrbitX;
  const dy = e.clientY - lastOrbitY;
  lastOrbitX = e.clientX;
  lastOrbitY = e.clientY;
  garageYaw -= dx * 0.009;
  garagePitch = Math.max(0.08, Math.min(0.68, garagePitch + dy * 0.005));
});
window.addEventListener('pointerup', () => { isOrbitDragging = false; });

// ---------- Physics & AI Update ----------
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function updateCountdown(dt) {
  countdownTimer += dt;
  // Classic F1 5-red-lights sequence: 0.5, 1.1, 1.7, 2.3, 2.9 -> GO at 3.8
  let stage = Math.min(5, Math.floor((countdownTimer + 0.1) / 0.62));
  if (countdownTimer >= 3.75) {
    track.setStartLights(0, true);
    sound.playCountdownGo();
    countdownEl.textContent = 'LIGHTS OUT — GO!';
    countdownEl.style.color = '#22c55e';
    setMode('racing');
    setTimeout(() => {
      if (mode === 'racing') countdownEl.classList.add('hidden');
      if (track) track.setStartLights(0, false);
    }, 950);
    return;
  }
  if (stage !== countdownStage && stage >= 1 && stage <= 5) {
    countdownStage = stage;
    track.setStartLights(stage, false);
    sound.playCountdownRed();
    countdownEl.textContent = `${stage} / 5`;
    countdownEl.style.color = '#ff3344';
  }
}

function updateRacer(r, dt) {
  if (r.bumpCooldown > 0) r.bumpCooldown -= dt;

  const proj = track.projectToTrack(r.x, r.z, r.sampleIdx);
  r.sampleIdx = proj.idx;

  // Slipstream drafting check
  let drafting = false;
  if (!r.finished && r.speed > 28) {
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    for (const o of racers) {
      if (o === r) continue;
      const dx = o.x - r.x;
      const dz = o.z - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.5 && dist < 24) {
        const dot = (dx * fx + dz * fz) / dist;
        if (dot > 0.94) { drafting = true; break; }
      }
    }
  }
  r.drafting = drafting;

  let throttle = 0;
  let brake = 0;
  let steer = 0;
  let wantBoost = false;

  if (r.isPlayer && !r.finished) {
    const mobileActive = touchControls.offsetParent !== null && (touchInput.left || touchInput.right || touchInput.brake || touchInput.boost);
    steer = (keys.left || touchInput.left ? 1 : 0) - (keys.right || touchInput.right ? 1 : 0);
    // Auto-throttle assists mobile players slightly, manual W/Up always works
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const brakePressed = keys.down || touchInput.brake;
    const gasPressed = keys.up || (isCoarse && !brakePressed);
    throttle = gasPressed ? 1 : 0;
    brake = brakePressed ? 1 : 0;
    wantBoost = (keys.boost || touchInput.boost) && r.nitro > 4;
    if (mobileActive && !brakePressed && !keys.up) throttle = 1;
  } else {
    // Smart Competitive AI Driver
    r.laneTimer -= dt;
    if (r.laneTimer <= 0) {
      r.laneTimer = 1.6 + Math.random() * 2.4;
      r.preferredLane = (Math.random() - 0.5) * (track.width * 0.58);
    }

    // Simple look-ahead avoidance if another car is directly ahead
    let avoidShift = 0;
    for (const o of racers) {
      if (o === r) continue;
      const dx = o.x - r.x;
      const dz = o.z - r.z;
      const d = Math.hypot(dx, dz);
      if (d < 14 && d > 2.2) {
        const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
        if ((dx * fx + dz * fz) / d > 0.72) {
          const rx = Math.cos(r.heading), rz = -Math.sin(r.heading);
          const side = dx * rx + dz * rz;
          avoidShift = side > 0 ? -5.8 : 5.8;
        }
      }
    }

    const lookAhead = 12;
    const targetIdx = (proj.idx + lookAhead) % track.N;
    const farIdx = (proj.idx + 22) % track.N;
    const tSample = track.samples[targetIdx];
    const desiredLane = Math.max(-track.halfW + 3.2, Math.min(track.halfW - 3.2, r.preferredLane + avoidShift));
    r.targetLane += (desiredLane - r.targetLane) * Math.min(1, dt * 2.8);

    const tx = tSample.p.x + tSample.r.x * r.targetLane;
    const tz = tSample.p.z + tSample.r.z * r.targetLane;
    const targetHeading = Math.atan2(tx - r.x, tz - r.z);
    const diff = wrapAngle(targetHeading - r.heading);
    steer = Math.max(-1, Math.min(1, diff * 2.6));

    // Look ahead curvature for smart corner braking
    const curveAhead = Math.abs(tSample.curvature) + Math.abs(track.samples[farIdx].curvature);
    const speedCap = curveAhead > 0.055 ? 0.66 : curveAhead > 0.032 ? 0.82 : 1.0;

    // Gentle competitive rubber-banding so packs stay fun without cheating
    let rubber = 1.0;
    if (playerRacer && !r.finished && !playerRacer.finished) {
      const gap = r.totalProgress - playerRacer.totalProgress;
      if (gap > 0.25) rubber = 0.92;
      else if (gap < -0.22) rubber = 1.08;
    }

    const goalSpeed = r.phys.maxSpeed * speedCap * rubber * (r.finished ? 0.65 : 1.0);
    if (r.speed < goalSpeed) throttle = 1;
    else brake = 0.5;
    wantBoost = !r.finished && r.drafting && curveAhead < 0.025 && Math.random() < 0.45;
  }

  // DRS / Nitro energy
  r.boosting = wantBoost && throttle > 0.1;
  if (r.isPlayer) {
    if (r.boosting) {
      r.nitro = Math.max(0, r.nitro - r.phys.nitroBurn * dt);
    } else {
      const bonus = r.drafting ? 18 : 0;
      r.nitro = Math.min(100, r.nitro + (r.phys.nitroRegen + bonus) * dt);
    }
  }

  // Off-track check
  const absLat = Math.abs(proj.lateral);
  r.offTrack = absLat > track.halfW + 1.2;

  const topSpeed = r.phys.maxSpeed
    + (r.boosting ? r.phys.nitroBoost : 0)
    + (r.drafting ? 6.5 : 0);
  const effectiveMax = r.offTrack ? topSpeed * 0.62 : topSpeed;

  if (throttle > 0) {
    const accelBoost = r.boosting ? 1.55 : r.drafting ? 1.18 : 1.0;
    r.speed += r.phys.accel * accelBoost * throttle * dt;
  }
  if (brake > 0) {
    r.speed -= r.phys.brake * brake * dt;
  }
  // Aerodynamic drag / rolling resistance
  const drag = r.offTrack ? 2.4 : (throttle > 0 ? 0.01 : 0.72);
  r.speed -= r.speed * drag * dt;
  r.speed = Math.max(-14, Math.min(effectiveMax, r.speed));

  // Turning response (scales cleanly with speed)
  const speedRatio = Math.min(1, Math.abs(r.speed) / 36);
  const dirSign = r.speed >= 0 ? 1 : -1;
  const steerSens = r.phys.steerRate * (0.35 + speedRatio * 0.78) * (r.offTrack ? 0.85 : 1.0);
  r.heading = wrapAngle(r.heading + steer * steerSens * dt * dirSign);

  // Subtle cornering scrub drag & smoke
  const hardTurn = Math.abs(steer) > 0.7 && Math.abs(r.speed) > 36;
  if (hardTurn) {
    r.speed -= 4.2 * dt;
  }

  // Integrate position
  const vx = Math.sin(r.heading) * r.speed;
  const vz = Math.cos(r.heading) * r.speed;
  r.x += vx * dt;
  r.z += vz * dt;

  // Barrier wall collision clamp
  const postProj = track.projectToTrack(r.x, r.z, r.sampleIdx);
  const wallLimit = track.wallOffset - 1.75;
  if (Math.abs(postProj.lateral) > wallLimit) {
    const sign = Math.sign(postProj.lateral);
    r.x = postProj.sample.p.x + postProj.sample.r.x * (sign * wallLimit);
    r.z = postProj.sample.p.z + postProj.sample.r.z * (sign * wallLimit);
    if (r.speed > 12) {
      r.speed *= 0.82;
      if (r.isPlayer && r.bumpCooldown <= 0) {
        cameraShake = Math.min(0.85, cameraShake + 0.42);
        sound.playBump(0.5);
        cleanRaceHits++;
        r.bumpCooldown = 0.25;
      }
      // Wall sparks
      for (let i = 0; i < 3; i++) {
        spawnParticle(
          r.x, 0.5, r.z,
          (Math.random() - 0.5) * 12, 3 + Math.random() * 6, (Math.random() - 0.5) * 12,
          0xfacc15, 0.3, 0.7
        );
      }
    }
  }

  // Wrong-way check
  const dotForward = Math.sin(r.heading) * postProj.sample.t.x + Math.cos(r.heading) * postProj.sample.t.z;
  r.wrongWay = r.isPlayer && dotForward < -0.25 && Math.abs(r.speed) > 4;

  // Lap & progress tracking
  const curProg = postProj.idx / track.N;
  const delta = curProg - r.lastProgress;
  // Crossed start/finish line forward (from ~0.95 to ~0.05)
  if (delta < -0.55) {
    if (r.totalProgress >= 0.5) {
      const lapTime = raceClock - r.lapStartTime;
      if (lapTime > 4) {
        r.bestLap = Math.min(r.bestLap, lapTime);
        if (r.isPlayer) fastestLapPlayer = Math.min(fastestLapPlayer, lapTime);
      }
      r.lapStartTime = raceClock;
      r.lap++;
      if (r.isPlayer && r.lap <= currentTrackDef.laps) {
        sound.playLap();
        showToast(r.lap === currentTrackDef.laps ? 'FINAL LAP!' : `Lap ${r.lap} / ${currentTrackDef.laps}`);
      }
      if (r.lap > currentTrackDef.laps && !r.finished) {
        r.finished = true;
        r.finishTime = raceClock;
        if (r.isPlayer) {
          completeRace();
        }
      }
    }
  }
  r.lastProgress = curProg;
  // Handle starting grid slightly behind finish line cleanly
  if (r.lap === 1 && curProg > 0.75 && r.totalProgress < 0.25) {
    r.totalProgress = curProg - 1;
  } else {
    r.totalProgress = (r.lap - 1) + curProg;
  }

  // Visuals: position, rotation, steering wheels, rolling tires, brake LED, flames
  r.obj.root.position.set(r.x, 0, r.z);
  r.obj.root.rotation.order = 'YXZ';
  r.obj.root.rotation.y = r.heading;
  // Subtle chassis roll on turns
  r.obj.root.rotation.z = THREE.MathUtils.lerp(r.obj.root.rotation.z, steer * Math.min(1, r.speed / 55) * 0.045, dt * 8);

  r.steerVisual = THREE.MathUtils.lerp(r.steerVisual, steer * 0.42, dt * 10);
  r.obj.frontSteerPivots.forEach(p => { p.rotation.y = r.steerVisual; });
  r.wheelRot += r.speed * dt * 2.1;
  r.obj.wheels.forEach(w => { w.rotation.x = r.wheelRot; });

  r.obj.drsFlap.rotation.x = r.boosting ? 0.02 : 0.32;
  r.obj.brakeLightMat.emissiveIntensity = brake > 0 ? 2.4 : 0.35;

  const showFlame = r.boosting;
  r.obj.flameOuter.visible = showFlame;
  r.obj.flameCore.visible = showFlame;
  if (showFlame) {
    const fl = 0.85 + Math.random() * 0.55;
    r.obj.flameOuter.scale.set(1, fl, 1);
    r.obj.flameCore.scale.set(1, fl * 0.9, 1);
  }

  // Particles for boost / hard corner smoke / off-track dust
  if ((hardTurn || r.offTrack) && r.speed > 20 && Math.random() < 0.55) {
    const col = r.offTrack ? 0x854d0e : 0xd1d5db;
    const bx = r.x - Math.sin(r.heading) * 1.8 + (Math.random() - 0.5) * 1.4;
    const bz = r.z - Math.cos(r.heading) * 1.8 + (Math.random() - 0.5) * 1.4;
    spawnParticle(bx, 0.25, bz, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3, col, 0.34, 1.2);
  }
}

function resolveCarCollisions() {
  const minDist = 2.65;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < minDist) {
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minDist - d) * 0.52;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;

        const impactSpeed = Math.abs(a.speed - b.speed);
        a.speed *= 0.97;
        b.speed *= 0.97;

        if ((a.isPlayer || b.isPlayer) && a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
          cameraShake = Math.min(0.75, cameraShake + 0.28);
          sound.playBump(Math.min(1, impactSpeed / 25));
          cleanRaceHits++;
          a.bumpCooldown = 0.28;
          b.bumpCooldown = 0.28;
        }
        const mx = (a.x + b.x) * 0.5;
        const my = 0.65;
        const mz = (a.z + b.z) * 0.5;
        for (let k = 0; k < 4; k++) {
          spawnParticle(mx, my, mz, (Math.random() - 0.5) * 14, 3 + Math.random() * 6, (Math.random() - 0.5) * 14, 0xfff08a, 0.28, 0.65);
        }
      }
    }
  }
}

function getStandings() {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

// ---------- Complete Race & Coin Economy ----------
function completeRace() {
  const standings = getStandings();
  // Estimate finish times for AI drivers still on track so full results table looks clean
  const finishList = standings.map((r, i) => {
    let time = r.finishTime;
    if (!r.finished) {
      const remProg = Math.max(0.01, currentTrackDef.laps - r.totalProgress);
      const estSecPerLap = Math.max(14, raceClock / Math.max(0.4, r.totalProgress));
      time = raceClock + remProg * estSecPerLap;
    }
    return { name: r.name, num: r.num, color: r.color, isPlayer: r.isPlayer, pos: i + 1, time };
  });

  finishResults = finishList;
  const playerRank = finishList.find(f => f.isPlayer)?.pos || 6;
  const basePrize = currentTrackDef.rewards[playerRank - 1] || 40;
  const cleanBonus = cleanRaceHits <= 2 ? 60 : 0;
  const fastestBonus = fastestLapPlayer < 36 ? 50 : 0;
  const totalCoinsEarned = basePrize + cleanBonus + fastestBonus;

  save.coins += totalCoinsEarned;
  save.racesCompleted++;
  if (playerRank === 1) save.wins++;
  const prevBest = save.bestTimes[currentTrackDef.id];
  if (!prevBest || playerRacer.finishTime < prevBest) {
    save.bestTimes[currentTrackDef.id] = playerRacer.finishTime;
  }
  writeSave(save);

  sound.updateEngine(0, 1, false, false, false);
  sound.playFinish(playerRank === 1);

  finishRankEl.textContent = playerRank === 1 ? '🏆 1st PLACE!' : `${ordinal(playerRank)} PLACE`;
  finishRankEl.style.color = playerRank === 1 ? '#facc15' : playerRank <= 3 ? '#38bdf8' : '#f8fafc';
  finishSubEl.textContent = `${currentTrackDef.name} · ${formatTime(playerRacer.finishTime)}${fastestLapPlayer < Infinity ? ` · Best Lap ${formatTime(fastestLapPlayer)}` : ''}`;

  finishCoinsEl.textContent = `+${totalCoinsEarned.toLocaleString()}`;
  const parts = [`P${playerRank} Prize: +${basePrize}`];
  if (cleanBonus) parts.push(`Clean Race: +${cleanBonus}`);
  if (fastestBonus) parts.push(`Fastest Lap: +${fastestBonus}`);
  finishBreakdownEl.textContent = parts.join('  ·  ');

  finishTableEl.innerHTML = finishList.map(row => `
    <div class="res-row ${row.isPlayer ? 'me' : ''}">
      <span class="res-pos">P${row.pos}</span>
      <span class="res-dot" style="background:${row.color}"></span>
      <span class="res-name">${row.name} <small>#${row.num}</small></span>
      <span class="res-time">${formatTime(row.time)}</span>
    </div>
  `).join('');

  setMode('finished');
}

// ---------- HUD & Minimap ----------
function drawMinimap() {
  const w = minimap.width;
  const h = minimap.height;
  mmCtx.clearRect(0, 0, w, h);

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const sm of track.samples) {
    minX = Math.min(minX, sm.p.x); maxX = Math.max(maxX, sm.p.x);
    minZ = Math.min(minZ, sm.p.z); maxZ = Math.max(maxZ, sm.p.z);
  }
  const pad = 16;
  const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxZ - minZ));
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const toMap = (x, z) => [w / 2 + (x - cx) * scale, h / 2 + (z - cz) * scale];

  mmCtx.beginPath();
  track.samples.forEach((sm, i) => {
    const [mx, my] = toMap(sm.p.x, sm.p.z);
    if (i === 0) mmCtx.moveTo(mx, my);
    else mmCtx.lineTo(mx, my);
  });
  mmCtx.closePath();
  mmCtx.strokeStyle = 'rgba(255,255,255,0.28)';
  mmCtx.lineWidth = 6;
  mmCtx.stroke();

  // Start line tick
  const [sx, sy] = toMap(track.samples[0].p.x, track.samples[0].p.z);
  mmCtx.fillStyle = '#ffffff';
  mmCtx.fillRect(sx - 3, sy - 3, 6, 6);

  // Cars
  for (const r of racers) {
    const [mx, my] = toMap(r.x, r.z);
    mmCtx.beginPath();
    mmCtx.arc(mx, my, r.isPlayer ? 5.2 : 3.5, 0, Math.PI * 2);
    mmCtx.fillStyle = r.isPlayer ? '#00e5ff' : r.color;
    mmCtx.fill();
    if (r.isPlayer) {
      mmCtx.strokeStyle = '#ffffff';
      mmCtx.lineWidth = 1.6;
      mmCtx.stroke();
    }
  }
}

function updateHUD() {
  if (!playerRacer) return;
  const standings = getStandings();
  const rank = standings.indexOf(playerRacer) + 1;
  hudPos.innerHTML = `${ordinal(rank)}<span>/6</span>`;
  hudLap.textContent = `${Math.min(playerRacer.lap, currentTrackDef.laps)}/${currentTrackDef.laps}`;
  hudTime.textContent = formatTime(raceClock);

  const kmh = Math.max(0, Math.round(Math.abs(playerRacer.speed) * 4.45));
  const gear = Math.max(1, Math.min(8, Math.floor(kmh / 42) + 1));
  hudSpeed.textContent = kmh;
  hudGear.textContent = playerRacer.speed < -1 ? 'R' : String(gear);
  hudNitroFill.style.width = `${playerRacer.nitro.toFixed(0)}%`;

  wrongWayEl.classList.toggle('hidden', !playerRacer.wrongWay);
  draftBadge.classList.toggle('hidden', !playerRacer.drafting && !playerRacer.boosting);
  if (playerRacer.boosting) {
    draftBadge.textContent = 'DRS BOOST';
    draftBadge.style.color = '#00e5ff';
  } else if (playerRacer.drafting) {
    draftBadge.textContent = 'SLIPSTREAM';
    draftBadge.style.color = '#facc15';
  }

  hudBoard.innerHTML = standings.slice(0, 6).map((r, i) => `
    <div class="lb-row ${r.isPlayer ? 'me' : ''}">
      <span class="lb-pos">${i + 1}</span>
      <span class="lb-bar" style="background:${r.color}"></span>
      <span class="lb-name">${r.isPlayer ? 'YOU' : r.name.split(' ')[1]}</span>
    </div>
  `).join('');

  drawMinimap();
  sound.updateEngine(kmh / 330, gear, mode === 'racing', playerRacer.boosting, playerRacer.offTrack || Math.abs(playerRacer.steerVisual) > 0.25 && kmh > 140);
}

// ---------- Camera Update ----------
function updateCamera(dt, elapsed) {
  if (mode === 'menu') {
    const a = elapsed * 0.28;
    const base = showroomGroup.position;
    camera.position.set(base.x + Math.sin(a) * 11.2, 4.2 + Math.sin(elapsed * 0.5) * 0.25, base.z + Math.cos(a) * 11.2);
    camera.lookAt(base.x, 1.1, base.z);
    if (showroomCarObj) {
      showroomCarObj.root.rotation.y = elapsed * 0.22;
      showroomCarObj.wheels.forEach(w => { w.rotation.x = 0; });
    }
    return;
  }

  if (mode === 'garage') {
    const base = showroomGroup.position;
    const dist = 9.2;
    const cx = base.x + Math.sin(garageYaw) * Math.cos(garagePitch) * dist;
    const cy = 0.8 + Math.sin(garagePitch) * dist;
    const cz = base.z + Math.cos(garageYaw) * Math.cos(garagePitch) * dist;
    camera.position.lerp(tmpVec.set(cx, cy, cz), Math.min(1, dt * 10));
    camera.lookAt(base.x, 0.9, base.z);
    if (showroomCarObj && !isOrbitDragging) {
      showroomCarObj.root.rotation.y += dt * 0.2;
    }
    return;
  }

  if (mode === 'finished' && playerRacer) {
    const a = elapsed * 0.55;
    camera.position.set(playerRacer.x + Math.sin(a) * 10.5, 3.8, playerRacer.z + Math.cos(a) * 10.5);
    camera.lookAt(playerRacer.x, 1.0, playerRacer.z);
    return;
  }

  if (!playerRacer) return;

  const fx = Math.sin(playerRacer.heading);
  const fz = Math.cos(playerRacer.heading);

  let desiredPos, desiredLook, targetFov = 62;
  if (save.cameraMode === 0) {
    // Classic Broadcast Chase Cam
    desiredPos = tmpVec.set(playerRacer.x - fx * 12.6, 5.4, playerRacer.z - fz * 12.6);
    desiredLook = tmpVec2.set(playerRacer.x + fx * 13, 1.35, playerRacer.z + fz * 13);
    targetFov = 62 + (playerRacer.boosting ? 11 : (playerRacer.speed / 75) * 6);
  } else if (save.cameraMode === 1) {
    // Close Low Chase Cam
    desiredPos = tmpVec.set(playerRacer.x - fx * 9.0, 3.1, playerRacer.z - fz * 9.0);
    desiredLook = tmpVec2.set(playerRacer.x + fx * 16, 1.0, playerRacer.z + fz * 16);
    targetFov = 68 + (playerRacer.boosting ? 12 : 6);
  } else {
    // Authentic F1 T-Cam / Overhead Cockpit Cam
    desiredPos = tmpVec.set(playerRacer.x - fx * 0.45, 1.55, playerRacer.z - fz * 0.45);
    desiredLook = tmpVec2.set(playerRacer.x + fx * 28, 0.95, playerRacer.z + fz * 28);
    targetFov = 74 + (playerRacer.boosting ? 10 : 0);
  }

  const smooth = save.cameraMode === 2 ? Math.min(1, dt * 24) : Math.min(1, dt * 7.8);
  camPosSmooth.lerp(desiredPos, smooth);
  camLookSmooth.lerp(desiredLook, Math.min(1, dt * 11));

  // Screen shake
  cameraShake = Math.max(0, cameraShake - dt * 2.2);
  const sh = cameraShake * 0.45;
  camera.position.set(
    camPosSmooth.x + (Math.random() - 0.5) * sh,
    camPosSmooth.y + (Math.random() - 0.5) * sh * 0.6,
    camPosSmooth.z + (Math.random() - 0.5) * sh
  );
  camera.lookAt(camLookSmooth);

  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 6);
    camera.updateProjectionMatrix();
  }
}

// ---------- Main Loop ----------
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Gentle animated crowd cheer wave in the stadium!
  if (track && track.crowdMesh) {
    track.crowdMesh.position.y = Math.sin(elapsed * 4.2) * 0.22;
  }

  if (mode === 'countdown') {
    updateCountdown(dt);
    // Slight rev smoke on grid
    if (playerRacer && Math.random() < 0.25) {
      spawnParticle(
        playerRacer.x - Math.sin(playerRacer.heading) * 2.4, 0.35,
        playerRacer.z - Math.cos(playerRacer.heading) * 2.4,
        (Math.random() - 0.5) * 2, 1.8, (Math.random() - 0.5) * 2,
        0x94a3b8, 0.32, 0.9
      );
    }
    updateHUD();
  } else if (mode === 'racing') {
    raceClock += dt;
    for (const r of racers) updateRacer(r, dt);
    resolveCarCollisions();
    lastHudTick += dt;
    if (lastHudTick >= 0.05) {
      lastHudTick = 0;
      updateHUD();
    }
  } else if (mode === 'finished') {
    for (const r of racers) {
      if (!r.isPlayer) updateRacer(r, dt);
    }
  }

  // Update particles
  for (const p of particles) {
    if (p.life > 0) {
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 14 * dt;
        p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      }
    }
  }

  updateCamera(dt, elapsed);
  renderer.render(scene, camera);
}

// ---------- Wire Buttons & Touch Controls ----------
document.getElementById('btn-play').addEventListener('click', () => startRace());
document.getElementById('btn-garage').addEventListener('click', () => { sound.unlock(); setMode('garage'); });
document.getElementById('btn-garage-back').addEventListener('click', () => setMode('menu'));
document.getElementById('btn-garage-race').addEventListener('click', () => {
  const def = getCarDef(previewCarId);
  if (save.ownedCars.includes(def.id)) {
    save.selectedCarId = def.id;
    writeSave(save);
  }
  startRace();
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    garageTab = btn.dataset.tab;
    renderGarage();
  });
});

document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-restart').addEventListener('click', () => startRace());
document.getElementById('btn-quit').addEventListener('click', () => setMode('menu'));

document.getElementById('btn-finish-retry').addEventListener('click', () => startRace());
document.getElementById('btn-finish-garage').addEventListener('click', () => setMode('garage'));
document.getElementById('btn-finish-next').addEventListener('click', () => {
  const nextIdx = (TRACKS.findIndex(t => t.id === currentTrackDef.id) + 1) % TRACKS.length;
  loadStadium(TRACKS[nextIdx].id);
  startRace();
});

soundBtn.addEventListener('click', () => {
  save.soundOn = !save.soundOn;
  sound.setEnabled(save.soundOn);
  writeSave(save);
  soundBtn.textContent = save.soundOn ? 'SFX ON' : 'MUTED';
});
soundBtn.textContent = save.soundOn ? 'SFX ON' : 'MUTED';

camBtn.addEventListener('click', () => {
  save.cameraMode = (save.cameraMode + 1) % 3;
  writeSave(save);
  updateCamBadge();
});

// Touch controls
function bindTouch(id, prop) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); sound.unlock(); touchInput[prop] = true; el.classList.add('pressed'); };
  const off = e => { e.preventDefault(); touchInput[prop] = false; el.classList.remove('pressed'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
}
bindTouch('tc-left', 'left');
bindTouch('tc-right', 'right');
bindTouch('tc-brake', 'brake');
bindTouch('tc-boost', 'boost');

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Boot ----------
loadStadium(save.selectedTrackId);
setMode('menu');
animate();
