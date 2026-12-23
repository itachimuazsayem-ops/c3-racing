export const CARS = [
  {
    id: 'vortex-r1',
    name: 'C3 Vortex R1',
    team: 'C3 Works',
    price: 0,
    stats: { speed: 74, accel: 76, handling: 78, nitro: 72 },
    style: { nose: 'standard', wing: 'standard', sidepod: 'standard' },
    defaultSkin: {
      primary: '#e11d48',
      secondary: '#f8fafc',
      rim: '#fbbf24',
      pattern: 'stripe',
      number: '03',
    },
  },
  {
    id: 'silver-x7',
    name: 'Silver Arrow X7',
    team: 'Nordic Aero',
    price: 450,
    stats: { speed: 80, accel: 79, handling: 82, nitro: 76 },
    style: { nose: 'sleek', wing: 'twin', sidepod: 'sculpted' },
    defaultSkin: {
      primary: '#cbd5e1',
      secondary: '#06b6d4',
      rim: '#06b6d4',
      pattern: 'sidepod',
      number: '07',
    },
  },
  {
    id: 'blaze-f9',
    name: 'Scuderia Blaze F9',
    team: 'Rosso Corsa',
    price: 850,
    stats: { speed: 85, accel: 84, handling: 80, nitro: 80 },
    style: { nose: 'low', wing: 'wide', sidepod: 'bulge' },
    defaultSkin: {
      primary: '#dc2626',
      secondary: '#facc15',
      rim: '#facc15',
      pattern: 'chevron',
      number: '16',
    },
  },
  {
    id: 'papaya-m4',
    name: 'Papaya Apex M4',
    team: 'Apex Woking',
    price: 1350,
    stats: { speed: 84, accel: 88, handling: 89, nitro: 83 },
    style: { nose: 'sleek', wing: 'wide', sidepod: 'sculpted' },
    defaultSkin: {
      primary: '#f97316',
      secondary: '#0ea5e9',
      rim: '#38bdf8',
      pattern: 'split',
      number: '04',
    },
  },
  {
    id: 'azure-rb8',
    name: 'Azure Bull RB8',
    team: 'Volt Racing',
    price: 2000,
    stats: { speed: 90, accel: 91, handling: 90, nitro: 86 },
    style: { nose: 'low', wing: 'twin', sidepod: 'sculpted' },
    defaultSkin: {
      primary: '#1d4ed8',
      secondary: '#facc15',
      rim: '#ef4444',
      pattern: 'fade',
      number: '01',
    },
  },
  {
    id: 'emerald-v2',
    name: 'Emerald Stratos V2',
    team: 'Britannia GP',
    price: 2800,
    stats: { speed: 94, accel: 89, handling: 91, nitro: 90 },
    style: { nose: 'standard', wing: 'wide', sidepod: 'bulge' },
    defaultSkin: {
      primary: '#059669',
      secondary: '#a3e635',
      rim: '#a3e635',
      pattern: 'stripe',
      number: '14',
    },
  },
  {
    id: 'phantom-z',
    name: 'Phantom Carbon Z',
    team: 'Obsidian Lab',
    price: 3800,
    stats: { speed: 96, accel: 95, handling: 94, nitro: 95 },
    style: { nose: 'sleek', wing: 'twin', sidepod: 'sculpted' },
    defaultSkin: {
      primary: '#18181b',
      secondary: '#22d3ee',
      rim: '#22d3ee',
      pattern: 'chevron',
      number: '77',
    },
  },
  {
    id: 'hyperion-01',
    name: 'Hyperion Crown 01',
    team: 'C3 Legend',
    price: 5500,
    stats: { speed: 100, accel: 99, handling: 98, nitro: 100 },
    style: { nose: 'low', wing: 'wide', sidepod: 'sculpted' },
    defaultSkin: {
      primary: '#f8fafc',
      secondary: '#fb7185',
      rim: '#fbbf24',
      pattern: 'fade',
      number: '99',
    },
  },
];

export const PAINT_SWATCHES = [
  '#e11d48', '#dc2626', '#f97316', '#facc15',
  '#a3e635', '#10b981', '#06b6d4', '#2563eb',
  '#7c3aed', '#ec4899', '#f8fafc', '#18181b',
];

export const LIVERY_PATTERNS = [
  { id: 'stripe', label: 'Center Stripe' },
  { id: 'chevron', label: 'Twin Chevron' },
  { id: 'sidepod', label: 'Sidepod Flow' },
  { id: 'split', label: 'Aero Split' },
  { id: 'fade', label: 'Velocity Fade' },
];

export const TRACKS = [
  {
    id: 'c3-arena',
    name: 'C3 Arena GP',
    subtitle: 'Sunset Stadium',
    laps: 3,
    width: 26,
    aiSkill: 0.90,
    rewards: [350, 220, 140, 90, 60, 40],
    theme: {
      skyTop: '#1e293b',
      skyMid: '#7c3a5d',
      skyBottom: '#f59e0b',
      fogColor: '#8d4c5b',
      fogDensity: 0.00145,
      infield: '#1f5e3b',
      infieldAlt: '#1a5233',
      apron: '#334155',
      curbA: '#ef4444',
      curbB: '#f8fafc',
      standBase: '#28303e',
      standRoof: '#e2e8f0',
      floodColor: 0xffe0b2,
      hemiSky: 0xffd2a6,
      hemiGround: 0x1e3528,
      hemiInt: 0.85,
      dirColor: 0xffb36b,
      dirInt: 1.35,
      dirPos: [180, 130, -140],
      ambientInt: 0.35,
      bannerBg: '#e11d48',
      bannerAlt: '#0ea5e9',
    },
    points: [
      [-120, 130], [0, 130], [120, 130], [225, 80], [220, -45],
      [130, -125], [30, -90], [-70, -145], [-205, -95], [-230, 35],
    ],
  },
  {
    id: 'volt-dome',
    name: 'Volt Night Dome',
    subtitle: 'Night Floodlight Arena',
    laps: 3,
    width: 26,
    aiSkill: 0.96,
    rewards: [550, 350, 220, 140, 95, 65],
    theme: {
      skyTop: '#020617',
      skyMid: '#0f172a',
      skyBottom: '#1e1b4b',
      fogColor: '#0b1120',
      fogDensity: 0.00165,
      infield: '#0f3d2e',
      infieldAlt: '#0c3326',
      apron: '#1e293b',
      curbA: '#06b6d4',
      curbB: '#f8fafc',
      standBase: '#172033',
      standRoof: '#334155',
      floodColor: 0xdbeafe,
      hemiSky: 0x60a5fa,
      hemiGround: 0x0f172a,
      hemiInt: 0.72,
      dirColor: 0xe0f2fe,
      dirInt: 1.25,
      dirPos: [-160, 170, 150],
      ambientInt: 0.42,
      bannerBg: '#06b6d4',
      bannerAlt: '#7c3aed',
    },
    points: [
      [-130, 140], [0, 140], [135, 140], [245, 70], [225, -80],
      [105, -155], [10, -108], [-95, -160], [-230, -95], [-240, 50],
    ],
  },
  {
    id: 'emerald-bowl',
    name: 'Emerald Grand Bowl',
    subtitle: 'Championship Daylight',
    laps: 4,
    width: 26,
    aiSkill: 1.02,
    rewards: [800, 520, 330, 210, 140, 95],
    theme: {
      skyTop: '#1d4ed8',
      skyMid: '#38bdf8',
      skyBottom: '#e0f2fe',
      fogColor: '#b7def7',
      fogDensity: 0.00105,
      infield: '#166534',
      infieldAlt: '#15803d',
      apron: '#475569',
      curbA: '#ef4444',
      curbB: '#f8fafc',
      standBase: '#334155',
      standRoof: '#f1f5f9',
      floodColor: 0xffffff,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x166534,
      hemiInt: 0.95,
      dirColor: 0xfffbeb,
      dirInt: 1.5,
      dirPos: [140, 220, 120],
      ambientInt: 0.35,
      bannerBg: '#059669',
      bannerAlt: '#f59e0b',
    },
    points: [
      [-145, 155], [0, 155], [145, 155], [275, 85], [265, -75],
      [155, -160], [25, -125], [-85, -165], [-220, -125], [-280, -10], [-245, 105],
    ],
  },
];

export const AI_RIVALS = [
  { name: 'K. Vance', num: '44', primary: '#1e293b', secondary: '#06b6d4', rim: '#22d3ee', pattern: 'sidepod', pace: 1.03 },
  { name: 'L. Rossi', num: '55', primary: '#dc2626', secondary: '#fde047', rim: '#fde047', pattern: 'chevron', pace: 0.99 },
  { name: 'M. Sato', num: '22', primary: '#2563eb', secondary: '#f8fafc', rim: '#ef4444', pattern: 'stripe', pace: 0.96 },
  { name: 'A. Mercer', num: '81', primary: '#f97316', secondary: '#0f172a', rim: '#38bdf8', pattern: 'split', pace: 0.93 },
  { name: 'E. Lindqvist', num: '12', primary: '#059669', secondary: '#f8fafc', rim: '#a3e635', pattern: 'fade', pace: 0.89 },
];

export function statToPhysics(stats) {
  const sp = stats.speed / 100;
  const ac = stats.accel / 100;
  const hd = stats.handling / 100;
  const ni = stats.nitro / 100;
  return {
    maxSpeed: 56 + sp * 19,          // world units/s (displayed ~260–345 km/h)
    accel: 24 + ac * 16,
    brake: 42 + hd * 14,
    steerRate: 2.0 + hd * 0.78,
    grip: 7.2 + hd * 3.8,
    nitroBoost: 15 + ni * 10,
    nitroBurn: 36 - ni * 8,
    nitroRegen: 6.5 + ni * 4.5,
  };
}

const SAVE_KEY = 'c3_racing_save_v1';

export function createDefaultSave() {
  const skinsByCar = {};
  CARS.forEach(c => { skinsByCar[c.id] = { ...c.defaultSkin }; });
  return {
    coins: 200,
    ownedCars: ['vortex-r1'],
    selectedCarId: 'vortex-r1',
    selectedTrackId: 'c3-arena',
    skinsByCar,
    wins: 0,
    racesCompleted: 0,
    bestTimes: {},
    soundOn: true,
    cameraMode: 0,
  };
}

export function loadSave() {
  const def = createDefaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);
    const merged = { ...def, ...parsed };
    merged.skinsByCar = { ...def.skinsByCar, ...(parsed.skinsByCar || {}) };
    if (!Array.isArray(merged.ownedCars) || !merged.ownedCars.includes('vortex-r1')) {
      merged.ownedCars = ['vortex-r1', ...(Array.isArray(merged.ownedCars) ? merged.ownedCars : [])];
    }
    if (!CARS.some(c => c.id === merged.selectedCarId)) merged.selectedCarId = 'vortex-r1';
    if (!TRACKS.some(t => t.id === merged.selectedTrackId)) merged.selectedTrackId = 'c3-arena';
    return merged;
  } catch (_) {
    return def;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (_) {}
}
