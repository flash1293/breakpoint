import * as THREE from 'three';
import {
  ARENA,
  BARREL,
  BLOCK_TYPES,
  BRIDGES,
  CANAL,
  CELL,
  CHUNK_CELLS,
  CHUNK_LEN,
  CORRIDOR,
  DECK_Y,
  DISTRICTS,
  NUM_CHUNKS,
  RAMP_LEN,
  SITES,
  TARGET,
} from './config.js';
import {
  createBlockTextures,
  createGroundTexture,
  createZoneDecalTexture,
  createSpawnStripTexture,
  createWindowTextures,
  createHazardBandTexture,
  createWaterTexture,
  createRampTexture,
  createNeonSignTexture,
  createHoloBillboardTexture,
  createHazardSignTexture,
  createHazardZoneTexture,
  createHoloTowerTexture,
  createBladeSignTexture,
  createMarqueeBandTexture,
  createShopfrontTexture,
  mulberry32,
} from './textures.js';
import { CACHE_ROUTES, STATIC_SPOTS } from './pickups.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CarSystem } from './cars.js';
import { RainFX } from './rain_fx.js';
import { getBarrelMaterials } from './prop_materials.js';

const keyOf = (c, iy, iz) => `${c},${iy},${iz}`;
const HALF = CELL / 2;
const FALL_GRAVITY = 25;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _dq = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _identityQuat = new THREE.Quaternion();
const _blockMatrix = new THREE.Matrix4();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
const _blockScaleVec = new THREE.Vector3();
const _fcDir = new THREE.Vector3();
const _fcPoint = new THREE.Vector3();
const _fcLocal = new THREE.Vector3();
const _fcQuat = new THREE.Quaternion();
const _dressMatrix = new THREE.Matrix4();
const _dressQuat = new THREE.Quaternion();
const _dressEuler = new THREE.Euler();
const _dressPos = new THREE.Vector3();
const _dressScale = new THREE.Vector3();
const _dressCorner = new THREE.Vector3();
const ATTACHMENT_SUPPORT_TOL = 0.08;

function integrateQuat(q, w, dt) {
  const len = w.length();
  if (len < 1e-6) return;
  _axis.copy(w).divideScalar(len);
  _dq.setFromAxisAngle(_axis, len * dt);
  q.premultiply(_dq).normalize();
}

/** Per-district neon accent used by road signs and skyline landmarks. */
const DISTRICT_ACCENTS = ['#35e6ff', '#ff9a2e', '#ff5fd2', '#9d7bff', '#ff3f6e'];

/**
 * Per-district atmosphere: lighting rig, fog, sky shader palette, accent light,
 * ground/water tint and the reactor glow weight. `world.update` blends these
 * continuously by the player's continuous chunk coordinate so crossing a chunk
 * boundary is a smooth crossfade instead of a hard pop.
 */
const DISTRICT_AMBIENCE = [
  {
    // HARBOR ROW — TIDAL MONSOON DOCKS: cool cyan/teal rain-slick marine night.
    fog: { color: '#0c2740', near: 42, far: 205 },
    hemi: { sky: '#357a9e', ground: '#14202e', intensity: 0.56 },
    key: { color: '#b2dcff', intensity: 1.55 },
    fill: { color: '#4f9ac4', intensity: 0.48 },
    sky: {
      top: '#041225', mid: '#0a243c', horizon: '#17465a', low: '#06141f',
      moon: '#e4f6ff', haze: '#33b4c4', hazeAmount: 0.3, stars: 0.55,
      storm: 0, stormA: '#35e6ff', stormB: '#ff5fd2',
    },
    accent: { color: '#35e6ff', intensity: 260, y: 12 },
    ground: { color: '#bce2ef', emissive: '#0b3446', emissiveIntensity: 0.3 },
    water: { color: '#c8f0ff', emissive: '#0e4a5c', emissiveIntensity: 0.8 },
  },
  {
    // IRONWORKS — MOLTEN FOUNDRY: amber furnace glow, soot and steel.
    fog: { color: '#2a1409', near: 28, far: 170 },
    hemi: { sky: '#8a4a22', ground: '#1a0d08', intensity: 0.46 },
    key: { color: '#ffb066', intensity: 1.08 },
    fill: { color: '#c25a1e', intensity: 0.52 },
    sky: {
      top: '#130a08', mid: '#28120a', horizon: '#54210b', low: '#0c0705',
      moon: '#ffd2a0', haze: '#d8611c', hazeAmount: 0.4, stars: 0.16,
      storm: 0.12, stormA: '#ff7a2e', stormB: '#ffd27a',
    },
    accent: { color: '#ff7a2e', intensity: 300, y: 12 },
    ground: { color: '#d8b493', emissive: '#3a1505', emissiveIntensity: 0.36 },
    water: { color: '#e8c0a0', emissive: '#4a1a06', emissiveIntensity: 0.8 },
  },
  {
    // OLD TOWN — GASLIGHT ECLIPSE: warm sepia/violet dusk, gas lantern halos.
    fog: { color: '#2a1a26', near: 32, far: 180 },
    hemi: { sky: '#7a5266', ground: '#1e1410', intensity: 0.5 },
    key: { color: '#e8c098', intensity: 1.0 },
    fill: { color: '#8a5a9a', intensity: 0.48 },
    sky: {
      top: '#140c20', mid: '#2a1830', horizon: '#5a2e42', low: '#0d0810',
      moon: '#ffe0c0', haze: '#c07a86', hazeAmount: 0.36, stars: 0.42,
      storm: 0.05, stormA: '#a06bff', stormB: '#ff5fd2',
    },
    accent: { color: '#ff8ad8', intensity: 240, y: 11 },
    ground: { color: '#c8ac92', emissive: '#2a1420', emissiveIntensity: 0.34 },
    water: { color: '#d8c0f0', emissive: '#2a1440', emissiveIntensity: 0.8 },
  },
  {
    // CIVIC MILE — AEGIS PLAZA: bright polished civic stone, cool cyan/gold.
    fog: { color: '#10293e', near: 55, far: 250 },
    hemi: { sky: '#9fd0ff', ground: '#26303c', intensity: 0.72 },
    key: { color: '#eaf4ff', intensity: 1.85 },
    fill: { color: '#a8c8ea', intensity: 0.56 },
    sky: {
      top: '#061326', mid: '#0c2844', horizon: '#1e4e70', low: '#081522',
      moon: '#ffffff', haze: '#4fc8e8', hazeAmount: 0.22, stars: 0.72,
      storm: 0, stormA: '#6fe8ff', stormB: '#ffd76a',
    },
    accent: { color: '#6fe8ff', intensity: 280, y: 12 },
    ground: { color: '#e2ecef', emissive: '#0c2a38', emissiveIntensity: 0.3 },
    water: { color: '#d8f4ff', emissive: '#0e4058', emissiveIntensity: 0.8 },
  },
  {
    // THE CORE — REACTOR STORM: crimson/cyan energy storm, dark steel contrast.
    fog: { color: '#260a16', near: 24, far: 185 },
    hemi: { sky: '#8a2044', ground: '#140a12', intensity: 0.46 },
    key: { color: '#ff9ab0', intensity: 1.05 },
    fill: { color: '#ff3a5e', intensity: 0.5 },
    sky: {
      top: '#0a0412', mid: '#260818', horizon: '#620f26', low: '#0c0508',
      moon: '#ffb0c0', haze: '#ff2e5e', hazeAmount: 0.48, stars: 0.22,
      storm: 1, stormA: '#ff2e5e', stormB: '#35f0ff',
    },
    accent: { color: '#ff2e5e', intensity: 380, y: 14 },
    ground: { color: '#c49aa4', emissive: '#3a0a18', emissiveIntensity: 0.42 },
    water: { color: '#ffc0d0', emissive: '#5a1020', emissiveIntensity: 1.0 },
  },
];

/**
 * Two GPU particle layers (weather + ambient) per district. Positions are
 * animated entirely in the vertex shader around the camera, so 500+ particles
 * cost two draw calls and zero per-frame JS allocations. Layers crossfade to
 * zero opacity at chunk boundaries before switching behaviour.
 */
const DISTRICT_PARTICLES = [
  {
    weather: { mode: 0, colorA: '#bfeaff', colorB: '#ff8fe6', size: 1.15, opacity: 0.85 },
    ambient: { mode: 2, colorA: '#7fd8ea', colorB: '#d0f4ff', size: 8.5, opacity: 0.36 },
  },
  {
    weather: { mode: 1, colorA: '#ff9a3a', colorB: '#ffd27a', size: 0.42, opacity: 0.95 },
    ambient: { mode: 2, colorA: '#b89a88', colorB: '#ffb070', size: 10.5, opacity: 0.3 },
  },
  {
    weather: { mode: 2, colorA: '#d8a8c0', colorB: '#ffc890', size: 8.0, opacity: 0.55 },
    ambient: { mode: 3, colorA: '#ffb870', colorB: '#ff8fd8', size: 0.45, opacity: 0.8 },
  },
  {
    weather: { mode: 3, colorA: '#bff4ff', colorB: '#ffe6a0', size: 0.4, opacity: 0.85 },
    ambient: { mode: 3, colorA: '#9d7bff', colorB: '#6fe8ff', size: 0.9, opacity: 0.55 },
  },
  {
    weather: { mode: 4, colorA: '#ff6a5e', colorB: '#7ff4ff', size: 0.62, opacity: 0.9 },
    ambient: { mode: 4, colorA: '#ff2e5e', colorB: '#35f0ff', size: 1.15, opacity: 0.55 },
  },
];

const _ambC1 = new THREE.Color();
const _ambC2 = new THREE.Color();

/**
 * Direction from the yard toward the moon (also the key light direction).
 * Chosen low enough to hang visibly over the corridor and menu skyline while
 * still throwing long, readable night shadows.
 */
const MOON_DIR = new THREE.Vector3(-0.17, 0.27, -0.947).normalize();

// ===========================================================================
// District kill hazards
// ===========================================================================
// Landmark/site hazards. `prop` entries are freshly built hazard props (blocks
// owned by _buildHazardProps); entries with `center`/`probeCells` watch an
// existing district site. World handles trigger detection, fuse timers, block
// destruction via applyExplosion, FX/audio and queues damage events for main.
const HAZARD_TUNING = {
  gasometer: {
    fuse: 0.45,
    radius: 22,
    blockDamage: 430,
    enemyDamage: 320,
    score: 800,
    playerDamage: 55,
    triggerRatio: 0.45,
    accent: '#ff8a2a',
    zoneColor: 0xff7a2a,
    label: 'METHANE',
    sub: 'FLAMMABLE GAS // IGNITION RISK',
  },
  water_tower: {
    fuse: 0.6,
    radius: 13,
    blockDamage: 230,
    enemyDamage: 165,
    score: 400,
    playerDamage: 36,
    triggerRatio: 0.45,
    accent: '#63d8ff',
    zoneColor: 0x35c8ff,
    label: 'TOWER',
    sub: 'STRUCTURAL COLLAPSE // STAND CLEAR',
  },
  crane: {
    fuse: 0.6,
    radius: 10,
    blockDamage: 250,
    enemyDamage: 220,
    score: 450,
    playerDamage: 32,
    triggerRatio: 0.45,
    accent: '#ffd23f',
    zoneColor: 0xffc23a,
    label: 'LOAD',
    sub: 'SUSPENDED LOAD // HOIST DROP',
  },
  transformer: {
    fuse: 0.25,
    radius: 13,
    blockDamage: 120,
    enemyDamage: 110,
    score: 300,
    playerDamage: 18,
    triggerRatio: 0.5,
    accent: '#59f2ff',
    zoneColor: 0x52f0ff,
    label: 'HIGH VOLT',
    sub: 'ARC FLASH // ELECTROCUTION',
    stun: 1.4,
    shieldBreak: true,
  },
  fuel_depot: {
    fuse: 0.3,
    radius: 11,
    blockDamage: 210,
    enemyDamage: 185,
    score: 350,
    playerDamage: 38,
    triggerRatio: 0.5,
    accent: '#ff6a3a',
    zoneColor: 0xff5a2a,
    label: 'FUEL',
    sub: 'CHAIN BLAST // EXPLOSIVE',
  },
};

const HAZARD_SPECS = [
  // 0 — HARBOR ROW
  [
    { id: 'harbor-water-tower', kind: 'water_tower', site: 'WATER TOWER', name: 'HARBOR WATER TOWER', prop: { type: 'water_tower', c: 22, iz: 11 } },
    { id: 'harbor-substation', kind: 'transformer', site: 'SUBSTATION', name: 'HARBOR SUBSTATION', prop: { type: 'substation', c: -12, iz: -7 } },
    { id: 'harbor-fuel-depot', kind: 'fuel_depot', site: 'FUEL DEPOT', name: 'HARBOR FUEL DEPOT', prop: { type: 'fuel_depot', c: 13, iz: 20 } },
  ],
  // 1 — IRONWORKS
  [
    {
      id: 'ironworks-gasometer', kind: 'gasometer', site: 'GASOMETER', name: 'GASOMETER METHANE BLAST',
      center: { cx: -20.4, cz: -56.4, cy: 4.8 },
      probeCells: [[-10, 3, -25], [-7, 3, -25], [-10, 3, -22], [-7, 3, -22], [-9, 4, -24], [-9, 5, -24], [-8, 4, -23]],
    },
    {
      id: 'ironworks-water-tower', kind: 'water_tower', site: 'WATER TOWER', name: 'IRONWORKS WATER TOWER',
      center: { cx: 34.8, cz: 44.4, cy: 1.2 }, topY: 6 * CELL,
      probeCells: [[14, 1, 18], [15, 1, 18], [14, 1, 19], [15, 1, 19], [14, 3, 18], [15, 3, 19], [15, 5, 19]],
    },
    {
      id: 'ironworks-fuel-depot', kind: 'fuel_depot', site: 'FUEL DEPOT', name: 'IRONWORKS FUEL DEPOT',
      center: { cx: -60, cz: -14.4, cy: 1.1 },
      probeCells: [[-26, 3, -6], [-25, 3, -6], [-24, 3, -6], [-26, 1, -6], [-24, 2, -6]],
    },
    { id: 'ironworks-substation', kind: 'transformer', site: 'SUBSTATION', name: 'IRONWORKS SUBSTATION', prop: { type: 'substation', c: 7, iz: 11 } },
  ],
  // 2 — OLD TOWN
  [
    { id: 'oldtown-water-tower', kind: 'water_tower', site: 'WATER TOWER', name: 'OLD TOWN WATER TOWER', prop: { type: 'water_tower', c: -14, iz: 18 } },
    { id: 'oldtown-substation', kind: 'transformer', site: 'SUBSTATION', name: 'OLD TOWN SUBSTATION', prop: { type: 'substation', c: -17, iz: 5 } },
    {
      id: 'oldtown-fuel-depot', kind: 'fuel_depot', site: 'FUEL DEPOT', name: 'OLD TOWN FUEL DEPOT',
      center: { cx: 43.2, cz: -12, cy: 1.1 },
      probeCells: [[17, 3, -5], [18, 3, -5], [19, 3, -5], [17, 1, -5], [19, 2, -5]],
    },
  ],
  // 3 — CIVIC MILE
  [
    {
      id: 'civic-crane', kind: 'crane', site: 'CONSTRUCTION SITE', name: 'CIVIC CRANE LOAD DROP',
      center: { cx: -60, cz: 31.2, cy: 1.2 }, region: { cMin: -25, cMax: -22, izMin: 13, izMax: 13 },
      probeCells: [[-25, 1, 13], [-25, 5, 13], [-25, 9, 13], [-24, 12, 13], [-22, 12, 13]],
    },
    {
      id: 'civic-waterworks', kind: 'water_tower', site: 'WATERWORKS', name: 'WATERWORKS TANK',
      center: { cx: -40.8, cz: 55.2, cy: 1.2 }, topY: 7 * CELL,
      probeCells: [[-18, 1, 22], [-16, 1, 22], [-18, 1, 24], [-16, 1, 24], [-18, 3, 23], [-17, 4, 22], [-17, 6, 23]],
    },
    { id: 'civic-substation', kind: 'transformer', site: 'SUBSTATION', name: 'CIVIC SUBSTATION', prop: { type: 'substation', c: 7, iz: 17 } },
    {
      id: 'civic-fuel-depot', kind: 'fuel_depot', site: 'FUEL DEPOT', name: 'CIVIC FUEL DEPOT',
      center: { cx: 60, cz: 36, cy: 1.1 },
      probeCells: [[24, 3, 15], [25, 3, 15], [26, 3, 15], [24, 1, 15], [26, 2, 15]],
    },
  ],
  // 4 — THE CORE
  [
    { id: 'core-water-tower', kind: 'water_tower', site: 'WATER TOWER', name: 'CORE WATER TOWER', prop: { type: 'water_tower', c: 7, iz: 10 } },
    { id: 'core-substation', kind: 'transformer', site: 'SUBSTATION', name: 'CORE SUBSTATION', prop: { type: 'substation', c: 18, iz: -11 } },
    {
      id: 'core-fuel-depot', kind: 'fuel_depot', site: 'FUEL DEPOT', name: 'CORE FUEL DEPOT',
      center: { cx: 43.2, cz: -12, cy: 1.1 },
      probeCells: [[17, 3, -5], [18, 3, -5], [19, 3, -5], [17, 1, -5], [19, 2, -5]],
    },
  ],
];

/** Rooftop neon crowns attached (support-aware) to one low roof per chunk. */
const ROOF_CROWNS = [
  { cMin: -28, cMax: -26, izMin: 14, izMax: 17, iy: 2, tone: 'neon' },
  { cMin: 17, cMax: 21, izMin: -15, izMax: -13, iy: 2, tone: 'neonAlt' },
  { cMin: -28, cMax: -24, izMin: 14, izMax: 15, iy: 3, tone: 'neon' },
  { cMin: -18, cMax: -16, izMin: 22, izMax: 24, iy: 3, tone: 'neonAlt' },
  { cMin: 17, cMax: 19, izMin: -5, izMax: -5, iy: 3, tone: 'neon' },
];

/** Holo kiosk / drone pad cells (chunk-local grid cells; validated flat+free). */
const CYBER_PROP_CELLS = [
  { kiosks: [[18, 16], [-14, -8]], pad: [22, -6] },
  { kiosks: [[18, 16], [-14, -11]], pad: [22, -6] },
  { kiosks: [[18, 16], [-14, -8]], pad: [22, -6] },
  { kiosks: [[18, 16], [-14, -11]], pad: [22, -6] },
  { kiosks: [[18, 16], [-13, -7]], pad: [22, -6] },
];

/**
 * Support-aware neon dressing specs for the destructible landmark towers
 * (chunk-local cells). `iyMax` is the top full shell level; `extra` lists
 * upper spire / chimney / clock-tower columns (c, iz, iy0, iy1) that exist as
 * continuous vertical block stacks. Every entry is tied to real blocks via
 * probes so the neon drops with the structure when it collapses.
 */
const TOWER_NEON = [
  // 0 — HARBOR ROW: Meridian Tower, Atlas Bank, Harbor House
  [
    { c0: -2, c1: 1, z0: -12, z1: -9, iyMax: 12, holo: true, extra: [[0, -10, 13, 17]] },
    { c0: 8, c1: 10, z0: -12, z1: -10, iyMax: 11, holo: true, extra: [[9, -11, 12, 14]] },
    { c0: -18, c1: -15, z0: 15, z1: 18, iyMax: 8, holo: false, extra: [[-17, 16, 9, 11]] },
  ],
  // 1 — IRONWORKS: Meridian Tower, Northstar Tower, Ironworks Hall chimneys
  [
    { c0: -2, c1: 1, z0: -12, z1: -9, iyMax: 12, holo: true, extra: [[0, -10, 13, 17]] },
    { c0: -22, c1: -19, z0: -24, z1: -21, iyMax: 10, holo: true, extra: [[-21, -23, 11, 14]] },
    { c0: -12, c1: -9, z0: -11, z1: -9, iyMax: 3, holo: false, extra: [[-12, -11, 4, 10], [-9, -11, 4, 10]] },
  ],
  // 2 — OLD TOWN: Meridian Tower, Graphite Hotel, Old Town Inn
  [
    { c0: -2, c1: 1, z0: -12, z1: -9, iyMax: 12, holo: true, extra: [[0, -10, 13, 17]] },
    { c0: -12, c1: -9, z0: -11, z1: -9, iyMax: 9, holo: true, extra: [[-11, -10, 10, 11]] },
    { c0: 14, c1: 16, z0: -20, z1: -18, iyMax: 5, holo: true, extra: [[15, -19, 6, 7]] },
  ],
  // 3 — CIVIC MILE: Civic Tower, Meridian Tower, Atlas Bank
  [
    { c0: -3, c1: 1, z0: -25, z1: -22, iyMax: 13, holo: true, extra: [[-1, -24, 14, 19]] },
    { c0: -2, c1: 1, z0: -12, z1: -9, iyMax: 12, holo: true, extra: [[0, -10, 13, 17]] },
    { c0: 8, c1: 10, z0: -12, z1: -10, iyMax: 11, holo: false, extra: [[9, -11, 12, 14]] },
  ],
  // 4 — THE CORE: Core Twin Spire, Core Annex Tower, Meridian Tower
  [
    { c0: 6, c1: 9, z0: -25, z1: -22, iyMax: 10, holo: true, extra: [[7, -24, 11, 17]] },
    { c0: -18, c1: -16, z0: -25, z1: -23, iyMax: 10, holo: true, extra: [[-17, -24, 11, 13]] },
    { c0: -2, c1: 1, z0: -12, z1: -9, iyMax: 12, holo: true, extra: [[0, -10, 13, 17]] },
  ],
];

/** Resolve local centre / footprint / marker probes for a hazard spec. */
function hazardGeometry(spec) {
  const kind = spec.kind;
  let cx;
  let cz;
  let cy;
  let halfW = 2.4;
  let halfD = 2.4;
  let topY = 2 * CELL;
  const probes = [];
  if (spec.prop) {
    const p = spec.prop;
    if (p.type === 'water_tower') {
      cx = (p.c + 0.5) * CELL;
      cz = (p.iz + 0.5) * CELL;
      cy = 1.2;
      halfW = 2.4;
      halfD = 2.4;
      topY = 6 * CELL;
      for (const [cc, iz] of [[p.c, p.iz], [p.c + 1, p.iz], [p.c, p.iz + 1], [p.c + 1, p.iz + 1]]) {
        probes.push([cc * CELL, CELL + HALF, iz * CELL]);
        probes.push([cc * CELL, 3 * CELL + HALF, iz * CELL]);
      }
    } else if (p.type === 'substation') {
      cx = (p.c + 0.5) * CELL;
      cz = (p.iz + 0.5) * CELL;
      cy = 1.4;
      halfW = 2.4;
      halfD = 2.4;
      topY = 2 * CELL;
      for (const [cc, iz] of [[p.c, p.iz], [p.c + 1, p.iz], [p.c, p.iz + 1], [p.c + 1, p.iz + 1]]) {
        probes.push([cc * CELL, CELL + HALF, iz * CELL]);
      }
    } else {
      // fuel depot: 3 wide (x) x 1 deep (z), 4 layers
      cx = (p.c + 1) * CELL;
      cz = (p.iz + 0.5) * CELL;
      cy = 1.1;
      halfW = 3.6;
      halfD = 1.2;
      topY = 4 * CELL;
      for (const dc of [0, 1, 2]) probes.push([(p.c + dc) * CELL, 3 * CELL + HALF, p.iz * CELL]);
    }
  } else {
    cx = spec.center.cx;
    cz = spec.center.cz;
    cy = spec.center.cy;
    if (kind === 'gasometer') {
      halfW = 4.8;
      halfD = 4.8;
      topY = 6 * CELL;
    } else if (kind === 'water_tower') {
      halfW = 2.4;
      halfD = 2.4;
      topY = spec.topY ?? (spec.site === 'WATERWORKS' ? 7 * CELL : 6 * CELL);
    } else if (kind === 'crane') {
      halfW = 2.4;
      halfD = 2.4;
      topY = 13 * CELL;
    } else if (kind === 'fuel_depot') {
      halfW = 3.6;
      halfD = 1.2;
      topY = 4 * CELL;
    }
    for (const [cc, iy, iz] of spec.probeCells || []) {
      probes.push([cc * CELL, iy * CELL + HALF, iz * CELL]);
    }
  }
  return { cx, cz, cy, halfW, halfD, topY, probes };
}

/** Soft radial additive glow texture for lamp halos and ground light pools. */
function createNightGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Glowing district gateway sign (procedural canvas, built once). */
function createDistrictSignTexture(label, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#141b23');
  bg.addColorStop(1, '#080c11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = accent;
  ctx.font = 'bold 62px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 82);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Subtle spray-paint wall decal (procedural canvas, built once, shared). */
function createGraffitiTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const colors = ['#3d8a88', '#e07a2f', '#e4dfd2', '#40566b'];
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.5 + (i % 3) * 0.14;
    ctx.lineWidth = 8 + (i % 4) * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20 + i * 34, 40 + (i % 3) * 26);
    ctx.bezierCurveTo(60 + i * 30, 10, 100 + i * 22, 118, 200 + (i % 2) * 20, 42 + (i % 2) * 30);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#e07a2f';
  ctx.fillRect(36, 82, 84, 14);
  ctx.fillStyle = '#3d8a88';
  ctx.fillRect(132, 26, 62, 12);
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Muted daytime storefront sign panel (built once, shared). */
function createShopSignTexture(label, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = fg;
  ctx.font = 'bold 30px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ===========================================================================
// World: sunlit city yard, destructible blocks, bridges, structural integrity,
// rigid-body falling debris, barrels and vehicles.
// ===========================================================================
export class World {
  constructor(scene, renderer, fx, audio) {
    this.scene = scene;
    this.renderer = renderer;
    this.fx = fx;
    this.audio = audio;

    this.blocks = new Map();
    this.barrels = [];
    this.falling = [];
    this.totalBlocks = 0;
    this.destroyedTotal = 0;
    this.rand = mulberry32(2025);
    this.time = 0;
    // Ring buffer of recent destroyed blocks for the movement diagnostics report.
    this._recentRemoved = [];
    this._fxBudget = 3;

    // Seamless boxes: adjacent blocks read as continuous building facade.
    this.blockGeo = new THREE.BoxGeometry(1, 1, 1);
    this.blockScale = CELL * 1.001;
    this.fallHalf = (CELL / 2) * 0.985;

    this.materials = this._createBlockMaterials();
    this.roofMat = new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.96, metalness: 0.02 });
    this.roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x41454a, roughness: 0.95, metalness: 0.04 });
    for (const type of Object.keys(this.materials)) {
      const m = this.materials[type];
      const top = type === 'wood' ? m.base : this.roofMat;
      const topCracked = type === 'wood' ? m.cracked : this.roofMat;
      m.baseFaces = [m.base, m.base, top, m.base, m.base, m.base];
      m.crackedFaces = [m.cracked, m.cracked, topCracked, m.cracked, m.cracked, m.cracked];
    }
    this.dynamicGroup = new THREE.Group();
    this.dynamicGroup.name = 'dynamic-yard';
    scene.add(this.dynamicGroup);
    this.fallingGroup = new THREE.Group();
    this.fallingGroup.name = 'falling-blocks';
    scene.add(this.fallingGroup);

    // Level bounds (corridor of streamed chunks along -Z)
    this.zMax = CORRIDOR.maxZ;
    this.zMin = CORRIDOR.minZ;
    this.wallMinZ = CORRIDOR.wallMinZ;
    this.wallMaxZ = CORRIDOR.wallMaxZ;
    this.chunks = new Map();
    this._chunkCtx = null;
    this.target = {
      chunk: TARGET.chunk,
      x: TARGET.localX,
      z: TARGET.localZ - TARGET.chunk * CHUNK_LEN,
      radius: TARGET.radius,
      reached: false,
    };

    this._chunkAttachments = new Map();
    this._attachmentIndex = new Map();

    // District kill hazards + rooftop/cyberpunk static helpers.
    this.hazards = new Map();
    this._hazardByBlock = new Map();
    this.hazardEvents = [];
    this._hazardFallers = [];
    this._hazardZones = [];
    this.coreFx = null;

    this._buildSky();
    this._buildLights();
    this._setupAmbience();
    this._buildBarrelTemplates();
    this._initStaticAssets();
    this._nightGlow = { lamps: [], pools: [], halos: [] };
    this._buildWorldStatic();
    this._buildAmbienceParticles();
    this.rainFx = new RainFX(this);

    this.fx.setGroundProvider((x, z) => this.groundHeightAt(x, z));
    this.cars = new CarSystem(this);

    this.reset();
  }

  // ---- chunk helpers ------------------------------------------------------

  chunkIndexAtZ(z) {
    return Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-z / CHUNK_LEN + 0.5)));
  }

  localZ(z, chunkIndex) {
    return z + chunkIndex * CHUNK_LEN;
  }

  isLoadedAt(x, z) {
    if (Math.abs(x) > ARENA.wall + 2) return false;
    const k = Math.floor(-z / CHUNK_LEN + 0.5);
    return this.chunks.has(k);
  }

  districtNameAt(z) {
    const k = Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-z / CHUNK_LEN + 0.5)));
    return DISTRICTS[k] || 'THE CORE';
  }

  /** Is a point inside a static perimeter wall (used by hitscan/projectiles)? */
  hitsPerimeter(pos, inset = 0.34, maxY = 1.45) {
    if (pos.y > maxY) return false;
    if (Math.abs(pos.x) >= ARENA.wall - inset) return true;
    if (pos.z >= this.wallMaxZ - inset || pos.z <= this.wallMinZ + inset) return true;
    return false;
  }

  outOfBounds(pos, margin = 8, maxY = 78) {
    return (
      Math.abs(pos.x) > ARENA.wall + margin ||
      pos.z > this.wallMaxZ + margin ||
      pos.z < this.wallMinZ - margin ||
      pos.y > maxY
    );
  }

  // =========================================================================
  // Terrain helpers
  // =========================================================================

  inCanal(x, z) {
    const k = this.chunkIndexAtZ(z);
    const lz = z + k * CHUNK_LEN;
    // outside the corridor chunks fall back to nearest chunk mapping
    return lz > CANAL.zMin && lz < CANAL.zMax;
  }

  /**
   * Terrain height under a point: canal floor, bridge ramps or flat street.
   * Bridge decks themselves are destructible blocks (top at y = DECK_Y).
   */
  groundHeightAt(x, z) {
    // map global Z into the repeating chunk-local frame ([-69.6, 69.6])
    const k = Math.floor(-z / CHUNK_LEN + 0.5);
    const lz = z + k * CHUNK_LEN;
    if (lz > CANAL.zMin && lz < CANAL.zMax) return CANAL.floor;
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      if (x < xMin || x >= xMax) continue;
      if (lz >= CANAL.zMax && lz < CANAL.zMax + RAMP_LEN) {
        return ((CANAL.zMax + RAMP_LEN - lz) / RAMP_LEN) * DECK_Y;
      }
      if (lz <= CANAL.zMin && lz > CANAL.zMin - RAMP_LEN) {
        return ((lz - (CANAL.zMin - RAMP_LEN)) / RAMP_LEN) * DECK_Y;
      }
    }
    return 0;
  }

  // =========================================================================
  // Materials, sky, light
  // =========================================================================

  _createBlockMaterials() {
    const tex = createBlockTextures();
    const make = (type, opts) => {
      const params = {
        roughness: opts.roughness,
        metalness: opts.metalness,
        color: opts.color ?? 0xffffff,
      };
      return {
        base: new THREE.MeshStandardMaterial({ map: tex[type].base, ...params }),
        cracked: new THREE.MeshStandardMaterial({ map: tex[type].cracked, ...params }),
      };
    };
    this.markerYellow = new THREE.MeshStandardMaterial({
      color: 0xf2c230,
      roughness: 0.78,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.markerWhite = new THREE.MeshStandardMaterial({
      color: 0xe9e4d6,
      roughness: 0.82,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    return {
      concrete: make('concrete', { roughness: 0.93, metalness: 0.02 }),
      brick: make('brick', { roughness: 0.9, metalness: 0.0 }),
      wood: make('wood', { roughness: 0.84, metalness: 0.0 }),
      metal: make('metal', { roughness: 0.55, metalness: 0.18, color: 0xf47c40 }),
      steel: make('steel', { roughness: 0.5, metalness: 0.2, color: 0x66addb }),
      glass: make('glass', { roughness: 0.24, metalness: 0.14 }),
    };
  }

  _buildSky() {
    const skyGeo = new THREE.SphereGeometry(420, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color('#050a1a') },
        midColor: { value: new THREE.Color('#0a1430') },
        horizonColor: { value: new THREE.Color('#1b2340') },
        lowColor: { value: new THREE.Color('#070b16') },
        moonColor: { value: new THREE.Color('#e9f0ff') },
        moonDirection: { value: MOON_DIR.clone() },
        hazeColor: { value: new THREE.Color('#7a4260') },
        uHaze: { value: 0.18 },
        uStars: { value: 1.0 },
        uStorm: { value: 0.0 },
        stormA: { value: new THREE.Color('#ff2e5e') },
        stormB: { value: new THREE.Color('#35f0ff') },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = worldPos.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 lowColor;
        uniform vec3 moonColor;
        uniform vec3 moonDirection;
        uniform vec3 hazeColor;
        uniform vec3 stormA;
        uniform vec3 stormB;
        uniform float uHaze;
        uniform float uStars;
        uniform float uStorm;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.03 + vec2(17.1, 9.2);
            a *= 0.5;
          }
          return v;
        }

        // One crisp procedural star layer over the planar sky projection.
        vec3 starLayer(vec2 uv, float scale, float threshold, float sizeK, float bright, float speed, float seed) {
          vec2 g = uv * scale;
          vec2 cell = floor(g);
          vec2 f = fract(g);
          float h1 = hash21(cell + seed);
          if (h1 < threshold) return vec3(0.0);
          float h2 = hash21(cell + seed + 31.7);
          float h3 = hash21(cell + seed + 71.3);
          vec2 c = vec2(0.5) + (vec2(h2, h3) - 0.5) * 0.7;
          float d = length(f - c);
          float rad = sizeK * (0.55 + 0.65 * h2);
          float core = 1.0 - smoothstep(rad, rad + 0.06, d);
          float halo = (1.0 - smoothstep(rad * 0.5, rad * 2.6, d)) * 0.06;
          float tw = 0.62 + 0.38 * sin(uTime * (1.0 + speed * h3) + h2 * 6.2831853);
          vec3 tint = mix(vec3(0.74, 0.83, 1.0), vec3(1.0, 0.9, 0.76), step(0.8, h2));
          return tint * (core + halo) * tw * bright;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          // Deep indigo gradient by elevation.
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.18, 0.76, h));
          col = mix(col, lowColor, smoothstep(0.0, 0.18, -h));

          // City haze hugging the horizon, tinted per district.
          float az = atan(dir.z, dir.x);
          float hazeN = fbm(vec2(az * 2.1 + 3.0, uTime * 0.01));
          float horizonBand = exp(-max(h, 0.0) * 9.0);
          vec3 cityHaze = mix(hazeColor, hazeColor * vec3(1.35, 0.95, 0.78), smoothstep(0.35, 0.7, hazeN));
          col += cityHaze * horizonBand * uHaze * (0.6 + 0.7 * smoothstep(0.3, 0.8, hazeN));

          // Twinkling stars: crisp, denser high up, sparse and shimmering low.
          if (h > 0.012) {
            vec2 suv = dir.xz / (h + 1.15);
            float highEl = smoothstep(0.12, 0.62, h);
            vec3 sc = vec3(0.0);
            sc += starLayer(suv, 96.0, mix(0.92, 0.72, highEl), 0.07, 0.95, 1.6, 3.1);
            sc += starLayer(suv, 48.0, 0.9, 0.06, 1.6, 2.2, 11.7);
            sc += starLayer(suv * 1.45, 140.0, 0.94, 0.09, 0.65, 3.0, 23.9) * smoothstep(0.26, 0.7, h);
            sc += starLayer(suv, 76.0, 0.92, 0.05, 0.55, 4.5, 41.3) * (1.0 - smoothstep(0.1, 0.28, h));
            col += sc * smoothstep(0.012, 0.11, h) * 1.3 * uStars;
          }

          // Reactor storm (The Core): rolling crimson/cyan cloud deck, horizon
          // flare and jagged lightning-like energy streaks. uStorm fades it in.
          if (uStorm > 0.002) {
            vec2 q = vec2(az * 1.35 + uTime * 0.016, h * 2.4 - uTime * 0.028);
            float n1 = fbm(q * 1.55 + vec2(3.1, uTime * 0.02));
            float n2 = fbm(q * 3.0 + vec2(n1 * 1.9, -uTime * 0.05));
            float deck = smoothstep(0.36, 0.7, n1 * 0.62 + n2 * 0.55) * smoothstep(-0.04, 0.34, h);
            vec3 cloudCol = mix(stormA * 0.42, stormB * 0.5, smoothstep(0.32, 0.74, n2));
            cloudCol += stormA * 0.28 * smoothstep(0.55, 0.9, n1);
            cloudCol *= 0.45 + 0.55 * smoothstep(0.2, 0.8, n2);
            col = mix(col, col * 0.42 + cloudCol * 0.78, deck * uStorm);

            float tSlot = floor(uTime * 2.1);
            float bRand = hash21(vec2(tSlot, 7.31));
            float bOn = step(0.55, bRand);
            float bPhase = fract(uTime * 2.1);
            float flash = exp(-bPhase * 8.5) * bOn * (0.7 + 0.3 * sin(bPhase * 46.0));
            float bAz = (hash21(vec2(tSlot, 13.17)) - 0.5) * 5.2;
            float dAz = abs(az - bAz + 0.05 * sin(h * 36.0 + tSlot * 5.3));
            float dAz2 = abs(az - bAz - 0.07 + 0.04 * sin(h * 49.0 + tSlot * 3.7));
            float bolt = exp(-dAz * dAz * 520.0) * smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.24, 0.6, h));
            float bolt2 = exp(-dAz2 * dAz2 * 900.0) * smoothstep(0.04, 0.16, h) * (1.0 - smoothstep(0.18, 0.42, h));
            vec3 boltCol = mix(stormB, vec3(1.0), 0.5);
            col += boltCol * (bolt * 1.7 + bolt2 * 0.9) * flash * uStorm;
            col += stormA * exp(-max(h, 0.0) * 4.2) * (0.32 + 0.55 * flash) * uStorm;
          }

          // Moon disc with mare/crater mottling and a cool halo.
          vec3 mdir = normalize(moonDirection);
          float md = dot(dir, mdir);
          float ang = acos(clamp(md, -1.0, 1.0));
          float moonR = 0.052;
          float disc = 1.0 - smoothstep(moonR * 0.93, moonR, ang);
          float moonVis = 1.0 - 0.72 * uStorm;
          if (disc > 0.0) {
            vec3 mright = normalize(cross(vec3(0.0, 1.0, 0.0), mdir));
            vec3 mup = cross(mdir, mright);
            vec2 muv = vec2(dot(dir, mright), dot(dir, mup)) / moonR;
            float mottle = fbm(muv * 2.4 + vec2(4.2, 1.7));
            float mare = smoothstep(0.42, 0.68, mottle);
            vec3 moonCol = mix(vec3(0.92, 0.95, 1.0), vec3(0.62, 0.7, 0.86), mare * 0.52);
            float limb = sqrt(max(0.0, 1.0 - dot(muv, muv)));
            moonCol *= 0.7 + 0.4 * limb;
            col = mix(col, moonCol * 1.9, disc * moonVis);
          }
          float sdp = max(md, 0.0);
          col += moonColor * (pow(sdp, 1600.0) * 0.55 + pow(sdp, 140.0) * 0.2 + pow(sdp, 16.0) * 0.07 + pow(sdp, 4.0) * 0.02) * moonVis;

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);
    this.sky = sky;
    this.skyMat = skyMat;
  }

  _buildLights() {
    // Cool moonlit ambient: deep blue sky bounce, near-black plum ground bounce.
    const hemi = new THREE.HemisphereLight(0x3a4f8a, 0x1b1622, 0.60);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const moon = new THREE.DirectionalLight(0x9fb8ff, 1.68);
    moon.position.copy(MOON_DIR).multiplyScalar(66);
    moon.target.position.set(-1, 0, -5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.camera.near = 6;
    moon.shadow.camera.far = 150;
    moon.shadow.camera.left = -46;
    moon.shadow.camera.right = 46;
    moon.shadow.camera.top = 46;
    moon.shadow.camera.bottom = -46;
    moon.shadow.bias = -0.00035;
    moon.shadow.normalBias = 0.045;
    moon.shadow.radius = 1.6;
    this.scene.add(moon);
    this.scene.add(moon.target);
    this.keyLight = moon;
    this.moonLight = moon;

    // Soft cool/warm bounce from the camera side so silhouettes stay readable.
    const fill = new THREE.DirectionalLight(0x8f96c8, 0.34);
    fill.position.set(30, 22, 36);
    this.scene.add(fill);
    this.fillLight = fill;

    // District accent light: one shared point light that glides down the avenue
    // just ahead of the camera, tinted per district (cyan harbour, amber forge,
    // gaslight violet, crisp civic cyan, crimson reactor storm).
    const accent = new THREE.PointLight(0x35e6ff, 0, 62, 2);
    accent.position.set(0, 16, 40);
    accent.castShadow = false;
    this.scene.add(accent);
    this.accentLight = accent;

    // Reactor citadel glow at the Core extraction compound: pulses crimson/cyan
    // and only wakes up as the player enters the Core approach (not a shadow light).
    const reactor = new THREE.PointLight(0xff2e5e, 0, 155, 2);
    reactor.position.set(0, 22, -(NUM_CHUNKS - 1) * CHUNK_LEN + TARGET.localZ);
    reactor.castShadow = false;
    this.scene.add(reactor);
    this.coreReactorLight = reactor;
  }

  /** Keep the crisp 2048px shadow window centred on the action. */
  updateShadowFocus(x, z) {
    const moon = this.keyLight;
    if (!moon) return;
    moon.target.position.set(x, 0, z);
    moon.position.set(x + MOON_DIR.x * 66, MOON_DIR.y * 66, z + MOON_DIR.z * 66);
  }

  // =========================================================================
  // District ambience: per-district lighting, fog, sky, glow and particles
  // =========================================================================

  _setupAmbience() {
    const col = (hex) => new THREE.Color(hex);
    this._ambPal = DISTRICT_AMBIENCE.map((p) => ({
      fogColor: col(p.fog.color), fogNear: p.fog.near, fogFar: p.fog.far,
      hemiSky: col(p.hemi.sky), hemiGround: col(p.hemi.ground), hemiInt: p.hemi.intensity,
      keyColor: col(p.key.color), keyInt: p.key.intensity,
      fillColor: col(p.fill.color), fillInt: p.fill.intensity,
      skyTop: col(p.sky.top), skyMid: col(p.sky.mid), skyHorizon: col(p.sky.horizon),
      skyLow: col(p.sky.low), skyMoon: col(p.sky.moon), skyHaze: col(p.sky.haze),
      skyHazeAmt: p.sky.hazeAmount, skyStars: p.sky.stars, skyStorm: p.sky.storm,
      skyStormA: col(p.sky.stormA), skyStormB: col(p.sky.stormB),
      accentColor: col(p.accent.color), accentInt: p.accent.intensity, accentY: p.accent.y,
      groundColor: col(p.ground.color), groundEmissive: col(p.ground.emissive),
      groundEmissiveInt: p.ground.emissiveIntensity,
      waterColor: col(p.water.color), waterEmissive: col(p.water.emissive),
      waterEmissiveInt: p.water.emissiveIntensity,
    }));
    this._ambP = DISTRICT_PARTICLES.map((p) => ({
      weather: {
        mode: p.weather.mode, colorA: col(p.weather.colorA), colorB: col(p.weather.colorB),
        size: p.weather.size, opacity: p.weather.opacity,
      },
      ambient: {
        mode: p.ambient.mode, colorA: col(p.ambient.colorA), colorB: col(p.ambient.colorB),
        size: p.ambient.size, opacity: p.ambient.opacity,
      },
    }));
    const p0 = this._ambPal[0];
    this._amb = {
      fogColor: p0.fogColor.clone(), fogNear: p0.fogNear, fogFar: p0.fogFar,
      hemiSky: p0.hemiSky.clone(), hemiGround: p0.hemiGround.clone(), hemiInt: p0.hemiInt,
      keyColor: p0.keyColor.clone(), keyInt: p0.keyInt,
      fillColor: p0.fillColor.clone(), fillInt: p0.fillInt,
      skyTop: p0.skyTop.clone(), skyMid: p0.skyMid.clone(), skyHorizon: p0.skyHorizon.clone(),
      skyLow: p0.skyLow.clone(), skyMoon: p0.skyMoon.clone(), skyHaze: p0.skyHaze.clone(),
      skyHazeAmt: p0.skyHazeAmt, skyStars: p0.skyStars, skyStorm: p0.skyStorm,
      skyStormA: p0.skyStormA.clone(), skyStormB: p0.skyStormB.clone(),
      accentColor: p0.accentColor.clone(), accentInt: p0.accentInt, accentY: p0.accentY,
      groundColor: p0.groundColor.clone(), groundEmissive: p0.groundEmissive.clone(),
      groundEmissiveInt: p0.groundEmissiveInt,
      waterColor: p0.waterColor.clone(), waterEmissive: p0.waterEmissive.clone(),
      waterEmissiveInt: p0.waterEmissiveInt,
    };
    this._ambBlend = { d: 0, k: 0, t: 0, cross: 1, coreW: 0, weatherMode: 0, ambientMode: 0 };
    this._ambLayers = [];
    this._ambParticleCount = 0;
    this._ambSnap = true;
    this._rainWeight = 0;
    this._updateAmbience(1 / 60);
  }

  _buildAmbienceParticles() {
    const VERT = /* glsl */ `
      uniform float uTime;
      uniform float uMode;
      uniform float uSize;
      uniform float uOpacity;
      uniform float uViewScale;
      uniform vec3 uAnchor;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      attribute float aSeed;
      attribute float aSize;
      attribute float aKind;
      varying float vAlpha;
      varying vec3 vTint;
      varying float vKind;
      void main() {
        vec3 b = position;
        float seed = aSeed;
        vec3 p;
        float alpha = 1.0;
        if (uMode < 0.5) {
          // Rain: fast falling streaks slanted by wind.
          float fall = 20.0 + seed * 12.0;
          float y = mod(b.y * 34.0 - uTime * fall, 34.0);
          float x = b.x * 64.0 + y * 0.22;
          p = vec3(mod(x, 64.0) - 32.0, y, b.z * 64.0 - 32.0);
          alpha = 0.55 + 0.45 * seed;
        } else if (uMode < 1.5) {
          // Foundry embers: slow rising sparks with sway and flicker.
          float rise = 1.2 + seed * 2.6;
          float y = mod(b.y * 26.0 + uTime * rise, 26.0);
          float sway = sin(uTime * (1.3 + seed * 2.0) + seed * 40.0) * (0.8 + seed);
          p = vec3(
            mod(b.x * 64.0 + sway + uTime * 0.5, 64.0) - 32.0,
            y,
            mod(b.z * 64.0 + cos(uTime * 0.9 + seed * 17.0) * 1.2, 64.0) - 32.0
          );
          alpha = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (2.2 + seed * 3.0) + seed * 25.0), 1.5);
        } else if (uMode < 2.5) {
          // Low drifting mist / fog wisps / steam plumes.
          float y = 0.4 + b.y * 5.5;
          float x = mod(b.x * 64.0 + uTime * (0.35 + seed * 0.5), 64.0) - 32.0;
          float z = mod(b.z * 64.0 + uTime * 0.2 * (seed - 0.5) * 2.0, 64.0) - 32.0;
          p = vec3(x, y + sin(uTime * 0.4 + seed * 13.0) * 0.5, z);
          alpha = 0.22 + 0.3 * (0.5 + 0.5 * sin(uTime * 0.5 + seed * 20.0));
        } else if (uMode < 3.5) {
          // Floating holo motes / gaslight dust.
          float rise = 0.5 + seed * 1.1;
          float y = mod(b.y * 16.0 + uTime * rise, 16.0);
          p = vec3(
            mod(b.x * 64.0 + sin(uTime * 0.5 + seed * 30.0) * 1.6, 64.0) - 32.0,
            y,
            mod(b.z * 64.0 + cos(uTime * 0.4 + seed * 21.0) * 1.6, 64.0) - 32.0
          );
          alpha = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * (1.6 + seed * 2.4) + seed * 40.0), 2.0);
        } else {
          // Reactor sparks and fast energy streaks.
          float rise = 2.0 + seed * 4.5 + aKind * 8.0;
          float y = mod(b.y * 30.0 + uTime * rise, 30.0);
          float turb = sin(uTime * (1.4 + seed * 2.0) + seed * 33.0) * (1.0 + y * 0.08);
          p = vec3(
            mod(b.x * 64.0 + turb, 64.0) - 32.0,
            y,
            mod(b.z * 64.0 + cos(uTime * 1.1 + seed * 19.0) * 1.6, 64.0) - 32.0
          );
          alpha = aKind > 0.5
            ? 0.45 + 0.5 * sin(uTime * 9.0 + seed * 30.0)
            : 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (2.4 + seed * 3.4) + seed * 40.0), 1.4);
        }
        vec3 wp = vec3(uAnchor.x + p.x, p.y, uAnchor.z + p.z);
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(1.0, -mv.z);
        float size = uSize * aSize;
        if (uMode > 4.5) size *= 1.0 + aKind * 2.2;
        gl_PointSize = clamp(size * uViewScale / dist, 1.0, 96.0);
        float nearFade = (uMode > 1.5 && uMode < 2.5) ? smoothstep(2.0, 9.0, dist) : smoothstep(0.5, 3.0, dist);
        vAlpha = alpha * uOpacity * nearFade * (1.0 - smoothstep(38.0, 58.0, dist));
        vTint = mix(uColorA, uColorB, 0.5 + 0.5 * sin(seed * 43.0));
        vKind = aKind;
      }
    `;
    const FRAG = /* glsl */ `
      uniform float uMode;
      varying float vAlpha;
      varying vec3 vTint;
      varying float vKind;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float a;
        if (uMode < 0.5) {
          float streak = 1.0 - smoothstep(0.015, 0.06, abs(uv.x));
          float len = 1.0 - smoothstep(0.22, 0.5, abs(uv.y));
          a = streak * len * 0.85;
        } else if (uMode > 4.5) {
          if (vKind > 0.5) {
            float streak = 1.0 - smoothstep(0.03, 0.11, abs(uv.x));
            float len = 1.0 - smoothstep(0.15, 0.5, abs(uv.y));
            a = streak * len;
          } else {
            float d = length(uv);
            a = pow(max(0.0, 1.0 - d * 2.0), 2.0);
          }
        } else if (uMode > 1.5 && uMode < 2.5) {
          float d = length(uv);
          a = pow(max(0.0, 1.0 - d * 2.0), 1.7) * 0.55;
        } else {
          float d = length(uv);
          float core = pow(max(0.0, 1.0 - d * 2.4), 3.0);
          float halo = pow(max(0.0, 1.0 - d * 1.6), 1.4) * 0.35;
          a = core + halo;
        }
        if (a * vAlpha < 0.004) discard;
        gl_FragColor = vec4(vTint * (0.6 + a * 1.8), a * vAlpha);
        #include <colorspace_fragment>
      }
    `;
    const makeGeo = (count, streakEvery) => {
      const pos = new Float32Array(count * 3);
      const seed = new Float32Array(count);
      const size = new Float32Array(count);
      const kind = new Float32Array(count);
      const rand = mulberry32(0x51a7 + count);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = rand();
        pos[i * 3 + 1] = rand();
        pos[i * 3 + 2] = rand();
        seed[i] = rand();
        size[i] = 0.65 + rand() * 0.9;
        kind[i] = streakEvery > 0 && i % streakEvery === 0 ? 1 : 0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
      return geo;
    };
    const makeMat = () => new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMode: { value: 0 },
        uSize: { value: 10 },
        uOpacity: { value: 0 },
        uViewScale: { value: 620 },
        uAnchor: { value: new THREE.Vector3() },
        uColorA: { value: new THREE.Color('#ffffff') },
        uColorB: { value: new THREE.Color('#ffffff') },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const weatherGeo = makeGeo(360, 0);
    const ambientGeo = makeGeo(170, 7);
    const weather = new THREE.Points(weatherGeo, makeMat());
    weather.name = 'ambience-weather';
    weather.frustumCulled = false;
    weather.renderOrder = 3;
    const ambient = new THREE.Points(ambientGeo, makeMat());
    ambient.name = 'ambience-ambient';
    ambient.frustumCulled = false;
    ambient.renderOrder = 2;
    this.scene.add(weather);
    this.scene.add(ambient);
    this._ambLayers = [
      { key: 'weather', points: weather, mat: weather.material },
      { key: 'ambient', points: ambient, mat: ambient.material },
    ];
    this._ambParticleCount = 360 + 170;
  }

  /**
   * Blend district lighting/fog/sky/water/glow toward the player's continuous
   * chunk coordinate. Called from updateNightAtmosphere (gameplay + menu).
   * Uses only preallocated Color/number slots: no per-frame allocations.
   */
  _updateAmbience(dt) {
    const pal = this._ambPal;
    const cur = this._amb;
    if (!pal || !cur) return;
    const game = this.game;
    const player = game && game.player;
    const cam = game && game.camera;
    const z = player && player.pos ? player.pos.z : 63.2;
    const maxK = NUM_CHUNKS - 1;
    const c = Math.max(0, Math.min(maxK, -z / CHUNK_LEN));
    const k0 = Math.min(maxK - 1, Math.floor(c));
    const k1 = Math.min(maxK, k0 + 1);
    const u = Math.max(0, Math.min(1, c - k0));
    // Hold each district's identity across its interior and crossfade smoothly
    // over a ~28m band centred on the chunk boundary (smoothstep eased).
    const bt = Math.max(0, Math.min(1, (u - 0.42) / 0.16));
    const t = bt * bt * (3 - 2 * bt);
    const A = pal[k0];
    const B = pal[k1];
    const s = this._ambSnap ? 1 : 1 - Math.exp(-4.2 * Math.min(0.1, Math.max(0.0001, dt)));
    const lerpN = (cv, a, b) => cv + (a + (b - a) * t - cv) * s;
    const lerpC = (c, a, b) => {
      _ambC1.lerpColors(a, b, t);
      c.lerp(_ambC1, s);
    };

    cur.fogNear = lerpN(cur.fogNear, A.fogNear, B.fogNear);
    cur.fogFar = lerpN(cur.fogFar, A.fogFar, B.fogFar);
    lerpC(cur.fogColor, A.fogColor, B.fogColor);
    lerpC(cur.hemiSky, A.hemiSky, B.hemiSky);
    lerpC(cur.hemiGround, A.hemiGround, B.hemiGround);
    cur.hemiInt = lerpN(cur.hemiInt, A.hemiInt, B.hemiInt);
    lerpC(cur.keyColor, A.keyColor, B.keyColor);
    cur.keyInt = lerpN(cur.keyInt, A.keyInt, B.keyInt);
    lerpC(cur.fillColor, A.fillColor, B.fillColor);
    cur.fillInt = lerpN(cur.fillInt, A.fillInt, B.fillInt);
    lerpC(cur.skyTop, A.skyTop, B.skyTop);
    lerpC(cur.skyMid, A.skyMid, B.skyMid);
    lerpC(cur.skyHorizon, A.skyHorizon, B.skyHorizon);
    lerpC(cur.skyLow, A.skyLow, B.skyLow);
    lerpC(cur.skyMoon, A.skyMoon, B.skyMoon);
    lerpC(cur.skyHaze, A.skyHaze, B.skyHaze);
    cur.skyHazeAmt = lerpN(cur.skyHazeAmt, A.skyHazeAmt, B.skyHazeAmt);
    cur.skyStars = lerpN(cur.skyStars, A.skyStars, B.skyStars);
    cur.skyStorm = lerpN(cur.skyStorm, A.skyStorm, B.skyStorm);
    lerpC(cur.skyStormA, A.skyStormA, B.skyStormA);
    lerpC(cur.skyStormB, A.skyStormB, B.skyStormB);
    lerpC(cur.accentColor, A.accentColor, B.accentColor);
    cur.accentInt = lerpN(cur.accentInt, A.accentInt, B.accentInt);
    cur.accentY = lerpN(cur.accentY, A.accentY, B.accentY);
    lerpC(cur.groundColor, A.groundColor, B.groundColor);
    lerpC(cur.groundEmissive, A.groundEmissive, B.groundEmissive);
    cur.groundEmissiveInt = lerpN(cur.groundEmissiveInt, A.groundEmissiveInt, B.groundEmissiveInt);
    lerpC(cur.waterColor, A.waterColor, B.waterColor);
    lerpC(cur.waterEmissive, A.waterEmissive, B.waterEmissive);
    cur.waterEmissiveInt = lerpN(cur.waterEmissiveInt, A.waterEmissiveInt, B.waterEmissiveInt);

    const fog = this.scene.fog;
    if (fog) {
      fog.color.copy(cur.fogColor);
      fog.near = cur.fogNear;
      fog.far = cur.fogFar;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(cur.hemiSky);
      this.hemiLight.groundColor.copy(cur.hemiGround);
      this.hemiLight.intensity = cur.hemiInt;
    }
    if (this.keyLight) {
      this.keyLight.color.copy(cur.keyColor);
      this.keyLight.intensity = cur.keyInt;
    }
    if (this.fillLight) {
      this.fillLight.color.copy(cur.fillColor);
      this.fillLight.intensity = cur.fillInt;
    }
    if (this.skyMat) {
      const U = this.skyMat.uniforms;
      U.topColor.value.copy(cur.skyTop);
      U.midColor.value.copy(cur.skyMid);
      U.horizonColor.value.copy(cur.skyHorizon);
      U.lowColor.value.copy(cur.skyLow);
      U.moonColor.value.copy(cur.skyMoon);
      U.hazeColor.value.copy(cur.skyHaze);
      U.uHaze.value = cur.skyHazeAmt;
      U.uStars.value = cur.skyStars;
      U.uStorm.value = cur.skyStorm;
      U.stormA.value.copy(cur.skyStormA);
      U.stormB.value.copy(cur.skyStormB);
    }
    const assets = this.assets;
    if (assets) {
      const gm = assets.ground;
      if (gm) {
        for (const m of [gm.northMat, gm.southMat]) {
          if (!m) continue;
          m.color.copy(cur.groundColor);
          m.emissive.copy(cur.groundEmissive);
          m.emissiveIntensity = cur.groundEmissiveInt;
        }
        if (gm.waterMat) {
          gm.waterMat.color.copy(cur.waterColor);
          gm.waterMat.emissive.copy(cur.waterEmissive);
          gm.waterMat.emissiveIntensity = cur.waterEmissiveInt;
        }
      }
    }

    const anchorZ = cam && cam.position ? cam.position.z : z;
    const anchorX = cam && cam.position ? cam.position.x : 0;
    if (this.accentLight) {
      const lz = Math.max(-maxK * CHUNK_LEN - 66, Math.min(64, anchorZ - 15));
      this.accentLight.position.set(0, cur.accentY + 4, lz);
      this.accentLight.color.copy(cur.accentColor);
      const flick = 0.9 + 0.1 * Math.sin(this.time * 2.7);
      this.accentLight.intensity = cur.accentInt * flick;
    }
    const coreW = Math.max(0, Math.min(1, (k0 + t - 3.18) / 0.82));
    if (this.coreReactorLight) {
      const L = this.coreReactorLight;
      const pulse = 0.62 + 0.38 * Math.sin(this.time * 2.3) * Math.sin(this.time * 0.9 + 1.3);
      const alt = 0.5 + 0.5 * Math.sin(this.time * 1.7 + 0.4);
      _ambC2.lerpColors(pal[4].accentColor, pal[4].skyStormB, 0.25 + 0.25 * alt);
      L.color.copy(_ambC2);
      L.intensity = coreW * (300 + 190 * pulse);
    }

    this._ambBlend.d = c;
    this._ambBlend.k = k0;
    this._ambBlend.t = t;
    this._ambBlend.coreW = coreW;

    // Particle layers: crossfade to zero opacity at the boundary, switch mode at midpoint.
    // Harbor (mode 0) weather is rendered by this.rainFx; the legacy weather
    // points stay hidden there while its opacity/mode values still drive the
    // crossfade weight and the debug snapshot fields.
    let rainWeight = 0;
    const layers = this._ambLayers;
    if (layers && layers.length > 0) {
      const PA = this._ambP[k0];
      const PB = this._ambP[k1];
      const cross = Math.abs(1 - 2 * t);
      this._ambBlend.cross = cross;
      const viewScale = this.renderer && this.renderer.domElement ? this.renderer.domElement.height * 0.68 : 620;
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        const a = PA[layer.key];
        const b = PB[layer.key];
        const mode = t < 0.5 ? a.mode : b.mode;
        _ambC1.lerpColors(a.colorA, b.colorA, t);
        _ambC2.lerpColors(a.colorB, b.colorB, t);
        const u = layer.mat.uniforms;
        u.uTime.value = this.time;
        u.uMode.value = mode;
        u.uSize.value = a.size + (b.size - a.size) * t;
        u.uOpacity.value = (a.opacity + (b.opacity - a.opacity) * t) * cross;
        u.uColorA.value.copy(_ambC1);
        u.uColorB.value.copy(_ambC2);
        u.uAnchor.value.set(anchorX, 0, anchorZ);
        u.uViewScale.value = viewScale;
        const harborRain = layer.key === 'weather' && mode < 0.5 && !!this.rainFx;
        layer.points.visible = u.uOpacity.value > 0.01 && !harborRain;
        if (layer.key === 'weather') {
          this._ambBlend.weatherMode = mode;
          if (harborRain) rainWeight = Math.max(0, Math.min(1, u.uOpacity.value / Math.max(0.001, a.opacity)));
        } else {
          this._ambBlend.ambientMode = mode;
        }
      }
    }
    this._rainWeight = rainWeight;
    this._ambSnap = false;
  }

  /** Pulse/rotate the Core reactor rings, arcs and energy columns. */
  _updateCoreFx(dt) {
    const fx = this.coreFx;
    if (!fx) return;
    const t = this.time;
    for (let i = 0; i < fx.spin.length; i++) {
      const s = fx.spin[i];
      s.mesh.rotation[s.axis] += dt * s.speed;
    }
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1.3);
    for (let i = 0; i < fx.pulse.length; i++) {
      const p = fx.pulse[i];
      p.mat.opacity = p.base * (0.72 + 0.28 * pulse);
    }
    const glow = 0.78 + 0.34 * pulse;
    for (let i = 0; i < fx.glowMats.length; i++) {
      const g = fx.glowMats[i];
      g.mat.color.copy(g.base).multiplyScalar(glow);
    }
  }

  /** Snapshot of the blended district atmosphere (debug / test hook). */
  getAmbienceSnapshot() {
    const cur = this._amb;
    if (!cur) return null;
    const hex = (c) => `#${c.getHexString()}`;
    const c = this._ambBlend.d;
    const k0 = this._ambBlend.k;
    const layers = this._ambLayers || [];
    const layerInfo = (i) => {
      const L = layers[i];
      if (!L) return { mode: 0, opacity: 0 };
      const u = L.mat.uniforms;
      return { mode: u.uMode.value, opacity: +u.uOpacity.value.toFixed(3), size: +u.uSize.value.toFixed(1), visible: L.points.visible };
    };
    return {
      district: Math.max(0, Math.min(NUM_CHUNKS - 1, Math.round(c))),
      chunk: k0,
      blend: +this._ambBlend.t.toFixed(3),
      fog: { color: hex(cur.fogColor), near: +cur.fogNear.toFixed(1), far: +cur.fogFar.toFixed(1) },
      hemi: { sky: hex(cur.hemiSky), ground: hex(cur.hemiGround), intensity: +cur.hemiInt.toFixed(3) },
      key: { color: hex(cur.keyColor), intensity: +cur.keyInt.toFixed(3) },
      fill: { color: hex(cur.fillColor), intensity: +cur.fillInt.toFixed(3) },
      sky: {
        top: hex(cur.skyTop), mid: hex(cur.skyMid), horizon: hex(cur.skyHorizon), low: hex(cur.skyLow),
        moon: hex(cur.skyMoon), haze: hex(cur.skyHaze), hazeAmount: +cur.skyHazeAmt.toFixed(3),
        stars: +cur.skyStars.toFixed(3), storm: +cur.skyStorm.toFixed(3),
        stormA: hex(cur.skyStormA), stormB: hex(cur.skyStormB),
      },
      accent: {
        color: hex(cur.accentColor),
        intensity: this.accentLight ? +this.accentLight.intensity.toFixed(1) : 0,
        pos: this.accentLight ? this.accentLight.position.toArray().map((n) => +n.toFixed(2)) : null,
      },
      ground: { color: hex(cur.groundColor), emissiveIntensity: +cur.groundEmissiveInt.toFixed(2) },
      water: { color: hex(cur.waterColor), emissive: hex(cur.waterEmissive) },
      particles: {
        count: this._ambParticleCount,
        weather: layerInfo(0),
        ambient: layerInfo(1),
        snapshots: layers.length,
      },
      rain: this.rainFx ? this.rainFx.getSnapshot() : null,
      coreWeight: +this._ambBlend.coreW.toFixed(3),
      reactorLight: this.coreReactorLight ? +this.coreReactorLight.intensity.toFixed(1) : 0,
      coreFx: this.coreFx ? {
        stats: { ...this.coreFx.stats },
        spin: this.coreFx.spin.length,
        attachments: this.coreFx.attached.length,
      } : null,
      mergeStats: this.staticMergeStats ? { ...this.staticMergeStats } : null,
    };
  }

  // =========================================================================
  // Ground, canal, quay walls, decals
  // =========================================================================

  // =========================================================================
  // Chunked corridor: shared static assets + per-chunk city tiles
  // =========================================================================

  _initStaticAssets() {
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const hc = CHUNK_LEN / 2;
    const groundW = 260;
    const northDepth = CANAL.zMin + hc;
    const southDepth = hc - CANAL.zMax;
    const canalMid = (CANAL.zMin + CANAL.zMax) / 2;
    const canalWidth = CANAL.zMax - CANAL.zMin;

    const groundMat = (w, d) => {
      const tex = createGroundTexture();
      tex.anisotropy = aniso;
      tex.repeat.set(w / 8, d / 8);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.02 });
    };
    const northMat = groundMat(groundW, northDepth);
    const southMat = groundMat(groundW, southDepth);

    const waterTex = createWaterTexture();
    waterTex.anisotropy = aniso;
    waterTex.repeat.set(16, 2.2);
    this.waterTex = waterTex;
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0xffffff,
      roughness: 0.13,
      metalness: 0.28,
      emissive: 0x0a2238,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.waterMat = waterMat;

    const zoneTex = createZoneDecalTexture();
    zoneTex.anisotropy = aniso;
    const zoneMat = new THREE.MeshStandardMaterial({
      map: zoneTex,
      transparent: true,
      opacity: 0.82,
      roughness: 1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stripTex = createSpawnStripTexture();
    stripTex.anisotropy = aniso;
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    const rampTop = new THREE.MeshStandardMaterial({ map: createRampTexture(), roughness: 0.92, metalness: 0.03 });
    const rampSide = new THREE.MeshStandardMaterial({ color: 0x9fa4a8, roughness: 0.9, metalness: 0.03 });
    const abutMat = new THREE.MeshStandardMaterial({ color: 0xb7b3a8, roughness: 0.92, metalness: 0.02 });
    const rampMats = [rampSide, rampSide, rampTop, rampSide, rampSide, rampSide];
    const slopeLen = Math.hypot(RAMP_LEN, DECK_Y);
    const ang = Math.atan2(DECK_Y, RAMP_LEN);
    const thick = 0.32;
    const ramps = BRIDGES.map((b) => {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      const width = xMax - xMin;
      return {
        width,
        cx: (xMin + xMax) / 2,
        geo: new THREE.BoxGeometry(width, thick, slopeLen),
      };
    });
    // Solid embankment wedge under each ramp slab: the terrain collision
    // treats the full ramp footprint as solid from the ground up, so render
    // the same solid volume (high at the deck end, tapering to street level).
    const rampWedgeGeo = (() => {
      const A = [-0.5, 0, -0.5];
      const B = [0.5, 0, -0.5];
      const C = [0.5, 0, 0.5];
      const D = [-0.5, 0, 0.5];
      const E = [-0.5, 1, -0.5];
      const F = [0.5, 1, -0.5];
      const tris = [
        [A, D, E], [B, F, C],
        [A, B, C], [A, C, D],
        [E, D, C], [E, C, F],
        [A, E, F], [A, F, B],
      ];
      const arr = [];
      for (const t of tris) for (const v of t) arr.push(v[0], v[1], v[2]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      geo.computeVertexNormals();
      return geo;
    })();

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.6, metalness: 0.45 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, roughness: 0.35, emissive: 0xffd992, emissiveIntensity: 2.6 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.92, metalness: 0.02 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.85, metalness: 0.04 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf07b2f, roughness: 0.7, metalness: 0.05 });
    const quayMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ac, roughness: 0.92, metalness: 0.02 });
    const quayTrim = new THREE.MeshStandardMaterial({ color: 0x7f858a, roughness: 0.85, metalness: 0.05 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3f4a4d, roughness: 0.96, metalness: 0.0 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xaaa79e, roughness: 0.9, metalness: 0.02 });

    const winTex = createWindowTextures();
    const winMats = winTex.map((map) => new THREE.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: 1.05,
      roughness: 0.86,
      metalness: 0.0,
    }));
    const hazeMat = new THREE.MeshBasicMaterial({ color: 0xbccaf0, map: winTex[1] });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4c35, roughness: 0.92 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c9c4a, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x73b257, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4a8643, roughness: 0.9, flatShading: true }),
    ];
    const craneDark = new THREE.MeshStandardMaterial({ color: 0x535b63, roughness: 0.62, metalness: 0.35 });
    const craneAccent = new THREE.MeshStandardMaterial({ color: 0xf4b731, roughness: 0.55, metalness: 0.2 });
    const craneBeacon = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff4a2a, emissiveIntensity: 2.2 });
    const craneLine = new THREE.LineBasicMaterial({ color: 0x3e454c, transparent: true, opacity: 0.85 });
    const craneGlass = new THREE.MeshBasicMaterial({ color: 0x9ecdf2 });

    // Street dressing + skyline landmark palette (shared across chunks).
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb4b0a4, roughness: 0.96, metalness: 0.02 });
    const kerbMat = new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.9, metalness: 0.03 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.6, metalness: 0.45 });
    const landmarkSteel = new THREE.MeshStandardMaterial({ color: 0x5a636c, roughness: 0.62, metalness: 0.3 });
    const landmarkBrick = new THREE.MeshStandardMaterial({ color: 0x9a5a43, roughness: 0.9, metalness: 0.0 });
    const landmarkStone = new THREE.MeshStandardMaterial({ color: 0xd6d0c2, roughness: 0.88, metalness: 0.02 });
    const landmarkCone = new THREE.MeshStandardMaterial({ color: 0x4c6a7c, roughness: 0.72, metalness: 0.12 });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x7df4ff, toneMapped: false });
    const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffb24a, toneMapped: false });
    const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffe6b0, toneMapped: false });
    const glowRose = new THREE.MeshBasicMaterial({ color: 0xff5fd2, toneMapped: false });
    const signMats = DISTRICTS.map((label, i) => new THREE.MeshBasicMaterial({
      map: createDistrictSignTexture(label, DISTRICT_ACCENTS[i % DISTRICT_ACCENTS.length]),
      toneMapped: false,
    }));

    // Muted daylight palette for static street dressing (shared across chunks).
    const dressWood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.88, metalness: 0.0 });
    const dressWoodDark = new THREE.MeshStandardMaterial({ color: 0x5f4a33, roughness: 0.9, metalness: 0.0 });
    const dressConcrete = new THREE.MeshStandardMaterial({ color: 0xa2a5a4, roughness: 0.93, metalness: 0.02 });
    const dressCream = new THREE.MeshStandardMaterial({ color: 0xcfc9ba, roughness: 0.9, metalness: 0.02 });
    const dressSteel = new THREE.MeshStandardMaterial({ color: 0x707a82, roughness: 0.55, metalness: 0.35 });
    const dressRed = new THREE.MeshStandardMaterial({ color: 0xb8452f, roughness: 0.7, metalness: 0.06 });
    const dressTeal = new THREE.MeshStandardMaterial({ color: 0x3d8a88, roughness: 0.72, metalness: 0.08 });
    const dressBlue = new THREE.MeshStandardMaterial({ color: 0x3f6f96, roughness: 0.72, metalness: 0.08 });
    const dressWhite = new THREE.MeshStandardMaterial({ color: 0xe4dfd2, roughness: 0.86, metalness: 0.0 });
    const dressGlass = new THREE.MeshStandardMaterial({ color: 0x8fb6c6, roughness: 0.25, metalness: 0.2 });
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x1f3048,
      roughness: 0.06,
      metalness: 0.55,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const graffitiMat = new THREE.MeshStandardMaterial({
      map: createGraffitiTexture(),
      transparent: true,
      opacity: 0.42,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const shopSignMats = [
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('MARKET', '#2f6f70', '#efe9da'), toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('CAFE', '#c96a32', '#f4eee0'), toneMapped: false }),
    ];

    // Per-district section identity: coloured quay/pocket paving + pocket signs.
    const sectionFloors = [
      new THREE.MeshStandardMaterial({ color: 0x4d6f6c, roughness: 0.93, metalness: 0.03, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      new THREE.MeshStandardMaterial({ color: 0x5c5145, roughness: 0.95, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      new THREE.MeshStandardMaterial({ color: 0x8a7860, roughness: 0.96, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      new THREE.MeshStandardMaterial({ color: 0xb9ae95, roughness: 0.92, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      new THREE.MeshStandardMaterial({ color: 0x353f4a, roughness: 0.76, metalness: 0.18, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    ];
    const sectionSignMats = [
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('QUAY MARKET', '#1f4f52', '#f2ead8'), toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('IRONWORKS YARD', '#3a3f45', '#ffb24a'), toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('OLD TOWN ARCADE', '#5c3a26', '#f2e3c4'), toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('CIVIC MALL', '#3d4f5c', '#e8f4ff'), toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: createShopSignTexture('CORE APPROACH', '#141b23', '#ff5fd2'), toneMapped: false }),
    ];

    // ---- cyberpunk city identity + hazard markers (shared, merge-friendly) --
    // District neon identities: Harbor cyan/magenta, Ironworks orange/amber/cyan,
    // Old Town pink/purple/teal, Civic cyan/violet/gold, Core hot-pink/cyan/red.
    const cyberPaletteDefs = [
      { main: 0x35e6ff, alt: 0xff4fd8, warm: 0xffb24a },
      { main: 0xff7a2e, alt: 0x35e6ff, warm: 0xffc23a },
      { main: 0xff4fd8, alt: 0xa06bff, warm: 0x3ff0d8 },
      { main: 0x6fe8ff, alt: 0x9d7bff, warm: 0xffd76a },
      { main: 0xff2e5e, alt: 0x35f0ff, warm: 0xff5fb8 },
    ];
    const hexCss = (n) => `#${n.toString(16).padStart(6, '0')}`;
    const cyberPalettes = cyberPaletteDefs.map((p) => ({
      main: p.main,
      alt: p.alt,
      warm: p.warm,
      mainCss: hexCss(p.main),
      altCss: hexCss(p.alt),
      warmCss: hexCss(p.warm),
      neon: new THREE.MeshBasicMaterial({ color: p.main, toneMapped: false }),
      neonAlt: new THREE.MeshBasicMaterial({ color: p.alt, toneMapped: false }),
      neonWarm: new THREE.MeshBasicMaterial({ color: p.warm, toneMapped: false }),
      neonDim: new THREE.MeshBasicMaterial({ color: new THREE.Color(p.main).multiplyScalar(0.42).getHex(), toneMapped: false }),
    }));
    const neonSignTextures = [
      ['NEO DOCKS', '#35e6ff', 'HARBOR DISTRICT // PIER 09'],
      ['SYNTH RAMEN', '#ff4fd8', 'OPEN ALL NIGHT // 24H'],
      ['MEGA MART', '#ffb24a', 'HYPER CONSUMER GOODS'],
      ['ZERO//G', '#a06bff', 'ZERO-GRAV CLUB // LEVEL B2'],
      ['KIRA-9', '#ff3b4e', 'AUTONOMOUS SECURITY GRID'],
      ['AETHER', '#4dffc3', 'CLOUD DISTRICT TRANSIT'],
      ['PIXEL BAR', '#ffb24a', 'HARBOR ROW // DOCK LEVEL'],
      ['HOLO MART', '#4dffc3', 'NEURAL GOODS // 24H'],
      ['NIGHT OWL', '#ff5fd2', 'OLD TOWN JAZZ // LATE'],
      ['CIVIC NET', '#9d7bff', 'MUNICIPAL DATA GRID'],
      ['REDLINE', '#ff2e5e', 'CORE EXPRESS // NO STOP'],
      ['LOTUS//9', '#35f0ff', 'SYNTH GARDEN LOUNGE'],
    ];
    const neonSignMats = neonSignTextures.map(([label, accent, sub]) => new THREE.MeshBasicMaterial({
      map: createNeonSignTexture(label, accent, sub),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const holoMats = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => new THREE.MeshBasicMaterial({
      map: createHoloBillboardTexture(v),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const holoTowerMats = cyberPaletteDefs.map((p) => new THREE.MeshBasicMaterial({
      map: createHoloTowerTexture(hexCss(p.main)),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const bladeTextures = [
      ['RAMEN', '#ff4fd8', '#35e6ff'],
      ['DOCK 9', '#35e6ff', '#ff4fd8'],
      ['FORGE', '#ff9a2e', '#ffd23f'],
      ['SCRAP', '#ffd23f', '#35e6ff'],
      ['ARCADE', '#ff5fd2', '#a06bff'],
      ['LANTERN', '#3ff0d8', '#ff5fd2'],
      ['CIVIC', '#9d7bff', '#ffd76a'],
      ['DATA', '#6fe8ff', '#9d7bff'],
      ['SYNTH', '#ff2e5e', '#35f0ff'],
      ['CORE', '#ff5fb8', '#ff2e5e'],
    ];
    const bladeMats = bladeTextures.map(([label, a, b], i) => new THREE.MeshBasicMaterial({
      map: createBladeSignTexture(label, a, b, i),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const marqueeMats = cyberPalettes.map((p, i) => new THREE.MeshBasicMaterial({
      map: createMarqueeBandTexture(p.mainCss, p.altCss, i),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const storefrontDefs = [
      ['QUAY MART', '#35e6ff', '#ffb24a'],
      ['FORGE BAR', '#ff9a2e', '#ffd23f'],
      ['OLDTOWN INN', '#ff5fd2', '#3ff0d8'],
      ['CIVIC ARCADE', '#9d7bff', '#ffd76a'],
      ['CORE CLUB', '#ff2e5e', '#35f0ff'],
    ];
    const storefrontMats = storefrontDefs.map(([label, a, b], i) => new THREE.MeshBasicMaterial({
      map: createShopfrontTexture(label, a, b, i),
      toneMapped: false,
      side: THREE.DoubleSide,
    }));
    const hazardSignMats = {};
    const hazardLampMats = {};
    for (const [kind, t] of Object.entries(HAZARD_TUNING)) {
      hazardSignMats[kind] = new THREE.MeshBasicMaterial({
        map: createHazardSignTexture(t.label, t.accent, t.sub),
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      hazardLampMats[kind] = new THREE.MeshBasicMaterial({ color: new THREE.Color(t.accent).getHex(), toneMapped: false });
    }
    const hazardZoneMat = new THREE.MeshBasicMaterial({
      map: createHazardZoneTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hazardZoneGeo = new THREE.PlaneGeometry(1, 1);
    hazardZoneGeo.rotateX(-Math.PI / 2);

    // ---- district identity palettes -------------------------------------
    // Skyline facades: the shared procedural window maps re-tinted/re-lit per
    // district so each skyline has its own material identity at night.
    const districtWinDefs = [
      { maps: [0, 1, 2], color: 0xb9e2f2, emissive: 0xd8f4ff, intensity: 0.95, roughness: 0.62, metalness: 0.14 }, // Harbor wet cool
      { maps: [0, 2, 3], color: 0x9a7a68, emissive: 0xffb070, intensity: 0.82, roughness: 0.92, metalness: 0.04 }, // Ironworks soot
      { maps: [0, 1, 2], color: 0xd9b88f, emissive: 0xffc890, intensity: 0.9, roughness: 0.9, metalness: 0.0 }, // Old Town warm sepia
      { maps: [1, 3, 4], color: 0xeef6ff, emissive: 0xe4f4ff, intensity: 1.3, roughness: 0.36, metalness: 0.24 }, // Civic clean bright
      { maps: [2, 3, 5], color: 0x8f7384, emissive: 0xffb0c8, intensity: 1.15, roughness: 0.5, metalness: 0.34 }, // Core dark steel
    ];
    const districtWinMats = districtWinDefs.map((d) => d.maps.map((idx) => new THREE.MeshStandardMaterial({
      map: winTex[idx % winTex.length],
      emissiveMap: winTex[idx % winTex.length],
      emissive: d.emissive,
      emissiveIntensity: d.intensity,
      color: d.color,
      roughness: d.roughness,
      metalness: d.metalness,
    })));
    const districtHazeMats = [0x9fd8e8, 0xb08060, 0xc09aa8, 0xc4e4ff, 0xc06a84].map((c) =>
      new THREE.MeshBasicMaterial({ color: c, map: winTex[1] }));
    const skylineTrim = new THREE.MeshStandardMaterial({ color: 0x2c323d, roughness: 0.84, metalness: 0.16 });
    const skylineRoof = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.86, metalness: 0.14 });

    const vibe = {
      steelDark: new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.55, metalness: 0.5 }),
      steelBlue: new THREE.MeshStandardMaterial({ color: 0x44566a, roughness: 0.5, metalness: 0.45 }),
      brickSoot: new THREE.MeshStandardMaterial({ color: 0x4a342c, roughness: 0.94, metalness: 0.02 }),
      brickWarm: new THREE.MeshStandardMaterial({ color: 0x7a4a38, roughness: 0.9, metalness: 0.0 }),
      timber: new THREE.MeshStandardMaterial({ color: 0x4a3323, roughness: 0.92, metalness: 0.0 }),
      plaster: new THREE.MeshStandardMaterial({ color: 0xb9a98f, roughness: 0.93, metalness: 0.0 }),
      stoneLight: new THREE.MeshStandardMaterial({ color: 0xe4e0d5, roughness: 0.55, metalness: 0.08 }),
      civicPolish: new THREE.MeshStandardMaterial({ color: 0xcfe0ea, roughness: 0.28, metalness: 0.22 }),
      containerTeal: new THREE.MeshStandardMaterial({ color: 0x1f6f78, roughness: 0.62, metalness: 0.25 }),
      containerMagenta: new THREE.MeshStandardMaterial({ color: 0x8a2f68, roughness: 0.62, metalness: 0.25 }),
      containerOrange: new THREE.MeshStandardMaterial({ color: 0xb85a24, roughness: 0.68, metalness: 0.2 }),
      containerBlue: new THREE.MeshStandardMaterial({ color: 0x2c4f82, roughness: 0.62, metalness: 0.25 }),
      buoyRed: new THREE.MeshStandardMaterial({ color: 0xb03a2a, roughness: 0.6, metalness: 0.1 }),
      furnaceGlow: new THREE.MeshStandardMaterial({ color: 0x3a1c10, emissive: 0xff7a22, emissiveIntensity: 1.7, roughness: 0.6, metalness: 0.2 }),
      slagGlow: new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }),
      ironDark: new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.62, metalness: 0.55 }),
      lanternGlass: new THREE.MeshBasicMaterial({ color: 0xffd089, toneMapped: false }),
      civicLight: new THREE.MeshBasicMaterial({ color: 0xdff6ff, toneMapped: false }),
      civicGold: new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }),
      coreSteel: new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.42, metalness: 0.68 }),
      corePlate: new THREE.MeshStandardMaterial({ color: 0x2c2130, roughness: 0.5, metalness: 0.52 }),
      coreRed: new THREE.MeshBasicMaterial({ color: 0xff2e5e, toneMapped: false }),
      coreCyan: new THREE.MeshBasicMaterial({ color: 0x35f0ff, toneMapped: false }),
      coreRedDim: new THREE.MeshBasicMaterial({ color: 0x8a1430, toneMapped: false }),
      coreCyanDim: new THREE.MeshBasicMaterial({ color: 0x14606e, toneMapped: false }),
      coreWhite: new THREE.MeshBasicMaterial({ color: 0xffd8e4, toneMapped: false }),
      tarpTeal: new THREE.MeshStandardMaterial({ color: 0x1f6f72, roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide }),
      tarpMagenta: new THREE.MeshStandardMaterial({ color: 0x7a2a5a, roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide }),
      tarpCanvas: new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide }),
      glassTower: new THREE.MeshStandardMaterial({ color: 0x2a4a62, roughness: 0.16, metalness: 0.55, emissive: 0x0c3a4c, emissiveIntensity: 0.55 }),
      glassTowerWarm: new THREE.MeshStandardMaterial({ color: 0x3a3050, roughness: 0.2, metalness: 0.45, emissive: 0x2a1440, emissiveIntensity: 0.5 }),
    };
    const vibeFx = {
      coreBeam: new THREE.MeshBasicMaterial({ color: 0x35f0ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      coreBeamRed: new THREE.MeshBasicMaterial({ color: 0xff2e5e, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      coreShock: new THREE.MeshBasicMaterial({ color: 0xff5f8e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      coreArc: new THREE.MeshBasicMaterial({ color: 0x6ff4ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      spotlight: new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      holoArc: new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    };
    const vibeGeo = {
      arc: new THREE.TorusGeometry(1, 0.035, 6, 32, Math.PI * 1.25),
      ringThin: new THREE.TorusGeometry(1, 0.028, 6, 64),
      beamCyl: new THREE.CylinderGeometry(1, 1, 1, 12, 1, true),
      spotCone: new THREE.CylinderGeometry(0.16, 1, 1, 12, 1, true),
    };

    this.assets = {
      unitPlane: new THREE.PlaneGeometry(1, 1),
      unitBox: this.blockGeo,
      groundW,
      northDepth,
      southDepth,
      zoneMat,
      stripMat,
      ground: {
        northGeo: new THREE.PlaneGeometry(groundW, northDepth),
        northMat,
        northZ: -hc + northDepth / 2,
        southGeo: new THREE.PlaneGeometry(groundW, southDepth),
        southMat,
        southZ: CANAL.zMax + southDepth / 2,
        bedGeo: new THREE.PlaneGeometry(groundW, canalWidth + 0.6),
        bedMat,
        waterGeo: new THREE.PlaneGeometry(groundW, canalWidth + 0.2),
        waterMat,
        canalMid,
        canalWidth,
      },
      quayMat,
      quayTrim,
      bandMat,
      apronMat: new THREE.MeshStandardMaterial({ color: 0x767d86, roughness: 0.96, metalness: 0.02 }),
      ramps,
      rampWedgeGeo,
      rampSideMat: rampSide,
      rampMats,
      rampAng: ang,
      rampThick: thick,
      slopeLen,
      abutMat,
      poleMat,
      lampMat,
      wallMat,
      stripeMat,
      orangeMat,
      winMats,
      hazeMat,
      trunkMat,
      leafMats,
      trunkGeo: new THREE.CylinderGeometry(0.22, 0.34, 3.0, 7),
      leafGeo: new THREE.IcosahedronGeometry(1, 1),
      crane: { dark: craneDark, accent: craneAccent, beacon: craneBeacon, line: craneLine, glass: craneGlass },
      street: {
        sidewalkMat,
        kerbMat,
        bollardMat,
        signGeo: new THREE.PlaneGeometry(1, 1),
        signMats,
      },
      dress: {
        mat: {
          dark: bollardMat,
          concrete: dressConcrete,
          cream: dressCream,
          wood: dressWood,
          woodDark: dressWoodDark,
          steel: dressSteel,
          orange: orangeMat,
          red: dressRed,
          teal: dressTeal,
          blue: dressBlue,
          white: dressWhite,
          glass: dressGlass,
          greenA: leafMats[0],
          greenB: leafMats[1],
          greenC: leafMats[2],
          puddle: puddleMat,
          graffiti: graffitiMat,
          signA: shopSignMats[0],
          signB: shopSignMats[1],
          glow: glowWarm,
        },
        geo: {
          box: this.blockGeo,
          cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
          cone: new THREE.ConeGeometry(1, 1, 10),
          sphere: new THREE.SphereGeometry(1, 10, 8),
          tire: new THREE.TorusGeometry(0.33, 0.13, 6, 14),
          leaf: new THREE.IcosahedronGeometry(1, 1),
          plane: new THREE.PlaneGeometry(1, 1),
        },
        cableMat: new THREE.LineBasicMaterial({ color: 0x3a3f45, transparent: true, opacity: 0.85 }),
      },
      section: {
        floor: sectionFloors,
        sign: sectionSignMats,
      },
      cyber: {
        palettes: cyberPalettes,
        signs: neonSignMats,
        holos: holoMats,
        holoTowers: holoTowerMats,
        blades: bladeMats,
        marquees: marqueeMats,
        storefronts: storefrontMats,
        dark: new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.5, metalness: 0.55 }),
        chrome: new THREE.MeshStandardMaterial({ color: 0x9fb2c4, roughness: 0.22, metalness: 0.82 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x142a3a, roughness: 0.16, metalness: 0.5, emissive: 0x0b2c3e, emissiveIntensity: 0.7 }),
        deck: new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.5, metalness: 0.4 }),
      },
      hazard: {
        bandMat: new THREE.MeshStandardMaterial({
          map: createHazardBandTexture(),
          roughness: 0.55,
          metalness: 0.1,
          emissive: 0x3a2a06,
          emissiveIntensity: 0.7,
        }),
        signMats: hazardSignMats,
        lampMats: hazardLampMats,
        zoneMat: hazardZoneMat,
        zoneGeo: hazardZoneGeo,
      },
      landmark: {
        steel: landmarkSteel,
        brick: landmarkBrick,
        stone: landmarkStone,
        cone: landmarkCone,
        glowCyan,
        glowAmber,
        glowWarm,
        glowRose,
        cylGeo: new THREE.CylinderGeometry(1, 1, 1, 18),
        coneGeo: new THREE.ConeGeometry(1, 1, 18),
        pyramidGeo: new THREE.ConeGeometry(1, 1, 4),
        sphereGeo: new THREE.SphereGeometry(1, 18, 12),
        torusGeo: new THREE.TorusGeometry(1, 0.055, 8, 44),
        discGeo: new THREE.CircleGeometry(1, 24),
      },
      target: {
        beamMat: new THREE.MeshBasicMaterial({
          color: 0x7ff4ff,
          transparent: true,
          opacity: 0.26,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: true,
          toneMapped: false,
        }),
        ringMat: new THREE.MeshBasicMaterial({
          color: 0x9dfcff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: true,
          toneMapped: false,
        }),
        beamGeo: new THREE.CylinderGeometry(0.95, 0.42, 48, 20, 1, true),
        ringGeo: (() => {
          const rg = new THREE.RingGeometry(TARGET.radius - 0.34, TARGET.radius, 56);
          rg.rotateX(-Math.PI / 2);
          return rg;
        })(),
        ring2Geo: (() => {
          const rg = new THREE.RingGeometry(TARGET.radius + 0.9, TARGET.radius + 1.12, 56);
          rg.rotateX(-Math.PI / 2);
          return rg;
        })(),
        decalGeo: new THREE.PlaneGeometry(16, 16),
        decalMat: new THREE.MeshStandardMaterial({
          map: zoneTex,
          color: 0x8ff2ff,
          transparent: true,
          opacity: 0.62,
          roughness: 1,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      },
      districtWinMats,
      districtHazeMats,
      skyline: { trim: skylineTrim, roof: skylineRoof },
      vibe,
      vibeFx,
      vibeGeo,
      materials: new Set(Object.values(this.materials).flatMap((m) => [m.base, m.cracked])),
    };
  }

  /** Ground, canal, ramps, perimeters, skylines and target beacon are global,
   *  so streaming chunks never makes the horizon or terrain pop in. */
  _buildWorldStatic() {
    this.staticWorld = new THREE.Group();
    this.staticWorld.name = 'world-static';
    this.scene.add(this.staticWorld);
    for (let k = 0; k < NUM_CHUNKS; k++) {
      const g = new THREE.Group();
      g.name = `static-chunk-${k}`;
      g.position.z = -k * CHUNK_LEN;
      this.staticWorld.add(g);
      this._buildChunkStatic(k, g);
    }
    this._buildHazardZoneMeshes();
    this._buildNightGlowMeshes();
    this._mergeStaticWorld();
  }

  /** One additive instanced decal per district hazard warning zone. */
  _buildHazardZoneMeshes() {
    const zones = this._hazardZones;
    if (!zones || zones.length === 0) return;
    const H = this.assets.hazard;
    const mesh = new THREE.InstancedMesh(H.zoneGeo, H.zoneMat, zones.length);
    mesh.name = 'hazard-zones';
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      dummy.position.set(z.x, z.y ?? 0.036, z.z);
      dummy.rotation.set(0, z.ry || 0, 0);
      dummy.scale.set(z.scale, 1, z.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      c.setHex(z.color ?? 0xffb24a).multiplyScalar(z.alpha ?? 0.9);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.staticWorld.add(mesh);
  }

  /**
   * Night glow dressing: one instanced additive ground-pool mesh for every
   * street lamp / neon gateway / storefront / plaza (per-instance colour) and
   * one Points draw for all lamp-head halos. Added after the chunk meshes are
   * built and deliberately skipped by the static merge (instanced/Points).
   */
  _buildNightGlowMeshes() {
    const NG = this._nightGlow;
    if (!NG) return;
    const glowTex = createNightGlowTexture();

    const pools = NG.pools;
    if (pools.length > 0) {
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: true,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, pools.length);
      mesh.name = 'night-ground-pools';
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();
      for (let i = 0; i < pools.length; i++) {
        const p = pools[i];
        dummy.position.set(p.x, p.y ?? 0.042, p.z);
        dummy.rotation.set(0, (i * 1.618) % Math.PI, 0);
        dummy.scale.set(p.r * 2, 1, p.r * (p.elong ?? 2.0));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        c.setHex(p.color ?? 0xffb868).multiplyScalar(p.alpha ?? 0.6);
        mesh.setColorAt(i, c);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.staticWorld.add(mesh);
    }

    const lamps = NG.lamps;
    if (lamps.length > 0) {
      const n = lamps.length / 3;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lamps), 3));
      const cols = new Float32Array(n * 3);
      const c = new THREE.Color(0xffe2ac);
      for (let i = 0; i < n; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const mat = new THREE.PointsMaterial({
        map: glowTex,
        size: 2.6,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const halos = new THREE.Points(geo, mat);
      halos.name = 'lamp-halos';
      halos.frustumCulled = false;
      this.staticWorld.add(halos);
    }

    // Coloured neon halo points (sign, beacon, crown and arch glow spots),
    // one additive Points draw for the whole city.
    const neonHalos = NG.halos;
    if (neonHalos && neonHalos.length > 0) {
      const n = neonHalos.length;
      const pos = new Float32Array(n * 3);
      const cols = new Float32Array(n * 3);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const h = neonHalos[i];
        pos[i * 3] = h.x;
        pos[i * 3 + 1] = h.y;
        pos[i * 3 + 2] = h.z;
        c.setHex(h.color ?? 0x35e6ff);
        const gain = h.gain ?? 0.9;
        cols[i * 3] = c.r * gain;
        cols[i * 3 + 1] = c.g * gain;
        cols[i * 3 + 2] = c.b * gain;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const mat = new THREE.PointsMaterial({
        map: glowTex,
        size: 2.9,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.name = 'neon-halos';
      pts.frustumCulled = false;
      this.staticWorld.add(pts);
    }
  }

  /**
   * Collapse the global static world into one mesh per material / shadow flag /
   * attribute layout, cutting hundreds of static draw calls to a few dozen.
   * Original geometries and materials are left untouched (dynamic blocks, cars
   * and enemies still share them); only the per-object Mesh nodes are replaced.
   * Transparent/additive surfaces, lines, instanced dressing, material arrays
   * and the animated target beacon stay as individual meshes.
   */
  _mergeStaticWorld() {
    this.staticWorld.updateMatrixWorld(true);
    const buckets = new Map();
    const removeList = [];
    let skipped = 0;
    this.staticWorld.traverse((obj) => {
      if (!obj.isMesh || obj.isInstancedMesh) {
        if (obj.isMesh || obj.isLine || obj.isSprite || obj.isPoints) skipped++;
        return;
      }
      const mat = obj.material;
      const geo = obj.geometry;
      let eligible = true;
      if (!geo || !geo.attributes || !geo.attributes.position || !mat || Array.isArray(mat)) eligible = false;
      else if (mat.transparent || mat.blending === THREE.AdditiveBlending || mat.depthWrite === false) eligible = false;
      else if (obj.children.length > 0) eligible = false;
      else if (this.targetBeacon && (obj === this.targetBeacon.beam || obj === this.targetBeacon.ring || obj === this.targetBeacon.ring2)) eligible = false;
      if (eligible) {
        for (let n = obj; n; n = n.parent) {
          if (n.userData && n.userData.noMerge) {
            eligible = false;
            break;
          }
        }
      }
      if (!eligible) {
        skipped++;
        return;
      }
      const attrSig = Object.keys(geo.attributes)
        .sort()
        .map((name) => `${name}:${geo.attributes[name].itemSize}`)
        .join(',');
      const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${obj.renderOrder}|${attrSig}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = [];
        buckets.set(key, bucket);
      }
      bucket.push(obj);
    });

    let mergedCount = 0;
    for (const list of buckets.values()) {
      const parts = [];
      for (const obj of list) {
        const src = obj.geometry;
        const part = src.index ? src.toNonIndexed() : src.clone();
        part.applyMatrix4(obj.matrixWorld);
        parts.push(part);
      }
      const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
      if (!merged) {
        skipped += list.length;
        continue;
      }
      for (const part of parts) if (part !== merged) part.dispose();
      const first = list[0];
      const mesh = new THREE.Mesh(merged, first.material);
      mesh.name = 'static-merged';
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      this.staticWorld.add(mesh);
      removeList.push(...list);
      mergedCount++;
    }
    for (const obj of removeList) if (obj.parent) obj.parent.remove(obj);

    // prune groups that no longer carry any renderable child
    const prune = (node) => {
      for (let i = node.children.length - 1; i >= 0; i--) {
        const child = node.children[i];
        if (child.isGroup) {
          prune(child);
          if (child.children.length === 0) node.remove(child);
        }
      }
    };
    prune(this.staticWorld);
    this.staticMergeStats = {
      sourceMeshes: removeList.length,
      mergedMeshes: mergedCount,
      skippedMeshes: skipped,
    };
  }

  _buildChunkStatic(k, g) {
    const A = this.assets;
    const G = A.ground;
    const hc = CHUNK_LEN / 2;
    const addMesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = false, recv = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.scale.set(sx, sy, sz);
      m.castShadow = cast;
      m.receiveShadow = recv;
      g.add(m);
      return m;
    };
    const plane = (geo, mat, x, y, z, sx = 1, sz = 1) =>
      addMesh(geo, mat, x, y, z, -Math.PI / 2, 0, 0, sx, sz, 1, false, true);

    // ---- ground + canal ------------------------------------------------
    plane(G.northGeo, G.northMat, 0, 0, G.northZ);
    plane(G.southGeo, G.southMat, 0, 0, G.southZ);
    plane(G.bedGeo, G.bedMat, 0, CANAL.floor - 0.03, G.canalMid);
    const water = plane(G.waterGeo, G.waterMat, 0, CANAL.water, G.canalMid);
    water.renderOrder = 1;

    for (const side of [-1, 1]) {
      const qz = side < 0 ? CANAL.zMin + 0.16 : CANAL.zMax - 0.16;
      addMesh(A.unitBox, A.quayMat, 0, -0.65, qz, 0, 0, 0, 260, 1.55, 0.32, false, true);
      addMesh(A.unitBox, A.quayTrim, 0, 0.12, qz, 0, 0, 0, 260, 0.08, 0.4, false, true);
      const bz = side < 0 ? CANAL.zMin - 0.95 : CANAL.zMax + 0.95;
      plane(A.unitPlane, A.bandMat, 0, 0.014, bz, 260, 1.7);
    }

    if (k === 0) {
      plane(A.unitPlane, A.zoneMat, 0, 0.018, -8.8, 21.5, 21.5).renderOrder = 2;
      plane(A.unitPlane, A.stripMat, 0, 0.02, 60.4, 7.6, 1.42).renderOrder = 3;
      plane(A.unitPlane, A.apronMat, 0, -0.02, hc + 32, 260, 64);
    }
    if (k === NUM_CHUNKS - 1) {
      plane(A.unitPlane, A.apronMat, 0, -0.02, -hc - 32, 260, 64);
    }

    // ---- bridge ramps + abutments + lamps ------------------------------
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const r = A.ramps[i];
      const ang = A.rampAng;
      const thick = A.rampThick;
      const sMesh = addMesh(r.geo, A.rampMats, r.cx, DECK_Y / 2 - (thick / 2) * Math.cos(ang), CANAL.zMax + RAMP_LEN / 2 - (thick / 2) * Math.sin(ang), ang, 0, 0, 1, 1, 1, true, true);
      const nMesh = addMesh(r.geo, A.rampMats, r.cx, DECK_Y / 2 - (thick / 2) * Math.cos(ang), CANAL.zMin - RAMP_LEN / 2 + (thick / 2) * Math.sin(ang), -ang, 0, 0, 1, 1, 1, true, true);
      sMesh.receiveShadow = true;
      nMesh.receiveShadow = true;
      // Solid embankments under the slabs: the heightfield blocks the full
      // ramp footprint, so the visible ramp must read as a solid wedge rather
      // than a floating slab with open space below its side edges.
      const embankW = r.width - 0.04;
      const embankH = DECK_Y - 0.05;
      addMesh(A.rampWedgeGeo, A.rampSideMat, r.cx, 0, CANAL.zMax + RAMP_LEN / 2, 0, 0, 0, embankW, embankH, RAMP_LEN, true, true);
      addMesh(A.rampWedgeGeo, A.rampSideMat, r.cx, 0, CANAL.zMin - RAMP_LEN / 2, 0, Math.PI, 0, embankW, embankH, RAMP_LEN, true, true);
      for (const side of [-1, 1]) {
        const az = side > 0 ? CANAL.zMax + 0.42 : CANAL.zMin - 0.42;
        addMesh(A.unitBox, A.abutMat, r.cx, 0.98, az, 0, 0, 0, r.width - 0.15, 2.0, 0.84, true, true);
      }
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      for (const sx of [-1, 1]) {
        const x = sx < 0 ? xMin - 0.38 : xMax + 0.38;
        for (const z of [CANAL.zMax + 1.35, CANAL.zMin - 1.35]) {
          addMesh(A.unitBox, A.poleMat, x, 2.35, z, 0, 0, 0, 0.13, 4.7, 0.13, true, false);
          const dir = sx < 0 ? 1 : -1;
          addMesh(A.unitBox, A.poleMat, x + dir * 0.42, 4.62, z, 0, 0, 0, 0.95, 0.1, 0.1, false, false);
          const lampX = x + dir * 0.82;
          addMesh(A.unitBox, A.lampMat, lampX, 4.56, z, 0, 0, 0, 0.46, 0.14, 0.26, false, false);
          if (this._nightGlow) {
            const gz = z - k * CHUNK_LEN;
            this._nightGlow.lamps.push(lampX, 4.56, gz);
            this._nightGlow.pools.push({ x: lampX, y: 0.042, z: gz, r: 4.6, elong: 2.5, color: 0xffb45e, alpha: 0.72 });
          }
        }
      }
    }

    // ---- corridor side walls + end caps --------------------------------
    for (const sx of [-1, 1]) {
      addMesh(A.unitBox, A.wallMat, sx * ARENA.wall, 1.25, 0, 0, 0, 0, 0.55, 2.5, CHUNK_LEN + 0.1, true, true);
      addMesh(A.unitBox, A.stripeMat, sx * ARENA.wall, 2.55, 0, 0, 0, 0, 0.65, 0.12, CHUNK_LEN + 0.1, true, false);
      for (let z = -hc + 8; z <= hc - 8; z += 13) {
        addMesh(A.unitBox, A.orangeMat, sx * (ARENA.wall - (sx > 0 ? 0.3 : -0.3)), 1.55, z, 0, 0, 0, 0.05, 0.25, 1.6, false, false);
      }
    }
    if (k === 0) {
      addMesh(A.unitBox, A.wallMat, 0, 1.25, hc - 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 2.5, 0.55, true, true);
      addMesh(A.unitBox, A.stripeMat, 0, 2.55, hc - 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 0.12, 0.65, true, false);
    }
    if (k === NUM_CHUNKS - 1) {
      addMesh(A.unitBox, A.wallMat, 0, 1.25, -hc + 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 2.5, 0.55, true, true);
      addMesh(A.unitBox, A.stripeMat, 0, 2.55, -hc + 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 0.12, 0.65, true, false);
    }

    this._buildChunkBackdrop(g, k);
    if (k % 2 === 0) this._buildChunkCrane(g, k);
    this._buildChunkTrees(g, k);
    this._buildChunkStreetDetails(g, k);
    this._buildChunkSectionDetails(g, k);
    this._buildChunkDressing(g, k);
    this._buildChunkLandmark(g, k);
    this._buildChunkCyber(g, k);
    this._buildChunkNeon(g, k);
    this._buildChunkDistrictVibe(g, k);
    if (k === NUM_CHUNKS - 1) this._buildTargetBeacon(g);
  }

  _buildChunkBackdrop(g, k) {
    const A = this.assets;
    const C = A.cyber;
    const pal = C.palettes[k % C.palettes.length];
    const rand = mulberry32(55119 + k * 977);
    // Separate RNG so neon dressing never shifts the original skyline layout.
    const nrand = mulberry32(0x51de + k * 977);
    // Separate RNG for facade/roofline architecture detail.
    const drand = mulberry32(0xdec0 + k * 977);
    const winSet = (A.districtWinMats && A.districtWinMats[k]) || A.winMats;
    const hazeMatK = (A.districtHazeMats && A.districtHazeMats[k]) || A.hazeMat;
    const trimMat = A.skyline.trim;
    const roofMat = A.skyline.roof;
    const bx = A.unitBox;
    const roofCyl = A.landmark.cylGeo;
    const addBuilding = (x, z, w, d, h, mat, rot) => {
      const m = new THREE.Mesh(bx, mat);
      m.position.set(x, h / 2 - 0.1, z);
      m.scale.set(w, h, d);
      m.rotation.y = rot;
      g.add(m);
      // ---- layered skyline architecture: cornice, belt courses, setbacks,
      // corner piers, rooftop plant, water tank and antenna masts ----------
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const gx = (lx, lz) => x + lx * c + lz * s;
      const gz = (lx, lz) => z - lx * s + lz * c;
      const part = (px, py, pz, sx, sy, sz, pmat, pry = rot) => {
        const pm = new THREE.Mesh(bx, pmat);
        pm.position.set(px, py, pz);
        pm.scale.set(sx, sy, sz);
        pm.rotation.y = pry;
        g.add(pm);
      };
      // cornice band + parapet cap
      part(x, h - 0.9, z, w + 1.0, 0.7, d + 1.0, trimMat);
      part(x, h - 0.15, z, w + 0.5, 0.35, d + 0.5, roofMat);
      // mid-floor belt course
      if (h > 16 && drand() < 0.75) {
        part(x, h * (0.52 + drand() * 0.14), z, w + 0.55, 0.34, d + 0.55, trimMat);
      }
      // corner piers / vertical fins
      if (drand() < 0.7) {
        const pn = drand() < 0.5 ? 4 : 2;
        for (let i = 0; i < pn; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const face = i < 2 ? 1 : -1;
          const lx = pn === 4 ? side * (w * 0.5 - 0.35) : side * (w * 0.34);
          const lz = face * (d * 0.5 + 0.08);
          part(gx(lx, lz), h * 0.5, gz(lx, lz), 0.5, h - 0.6, 0.22, trimMat);
        }
      }
      // stepped setback crown on taller blocks
      if (h > 28 && drand() < 0.68) {
        const sw = w * (0.56 + drand() * 0.14);
        const sd = d * (0.56 + drand() * 0.14);
        const sh = 2.8 + drand() * 5.5;
        part(x, h + sh * 0.5, z, sw, sh, sd, mat);
        part(x, h + sh + 0.2, z, sw + 0.8, 0.4, sd + 0.8, trimMat);
        if (drand() < 0.55) {
          const tw = sw * 0.5;
          const td = sd * 0.5;
          const th = 2.4 + drand() * 3.4;
          part(x, h + sh + 0.4 + th * 0.5, z, tw, th, td, roofMat);
          part(x, h + sh + th + 0.75, z, tw * 0.7, 1.8, td * 0.7, trimMat);
        }
      }
      // rooftop plant: AC boxes, water tank or antenna mast
      const topY = h - 0.1;
      const acCount = 1 + ((drand() * 3) | 0);
      for (let i = 0; i < acCount; i++) {
        const lx = (drand() - 0.5) * w * 0.62;
        const lz = (drand() - 0.5) * d * 0.62;
        const aw = 1.2 + drand() * 1.8;
        part(gx(lx, lz), topY + 0.55, gz(lx, lz), aw, 1.1, aw * 0.8, roofMat);
        if (drand() < 0.5) part(gx(lx, lz), topY + 1.2, gz(lx, lz), aw * 0.5, 0.22, aw * 0.5, trimMat);
      }
      if (drand() < 0.42) {
        const lx = (drand() - 0.5) * w * 0.44;
        const lz = (drand() - 0.5) * d * 0.44;
        const r = 1.1 + drand() * 0.9;
        const th = 2.4 + drand() * 1.8;
        const tank = new THREE.Mesh(roofCyl, roofMat);
        tank.position.set(gx(lx, lz), topY + 0.7 + th * 0.5, gz(lx, lz));
        tank.scale.set(r, th, r);
        g.add(tank);
        part(gx(lx, lz), topY + 2.2 + th, gz(lx, lz), r * 1.1, 0.3, r * 1.1, trimMat);
      }
      if (drand() < 0.6) {
        const lx = (drand() - 0.5) * w * 0.5;
        const lz = (drand() - 0.5) * d * 0.5;
        const ah = 3.5 + drand() * 6.5;
        part(gx(lx, lz), topY + ah * 0.5, gz(lx, lz), 0.2, ah, 0.2, trimMat);
        part(gx(lx, lz), topY + ah * 0.72, gz(lx, lz), 1.5, 0.14, 0.14, trimMat);
        part(gx(lx, lz), topY + ah * 0.86, gz(lx, lz), 0.9, 0.12, 0.12, trimMat);
      }
    };
    const neonMesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const halo = (x, y, z, color, gain = 0.78) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: z - k * CHUNK_LEN, color, gain });
    };
    // Neon dressing on a static backdrop tower: facade LED bands, corner
    // seams, roofline crown, glowing shopfront / marquee, vertical blade sign
    // and an optional rooftop holo billboard. All shared materials (merged).
    // `axis` picks which footprint face looks toward the corridor (X for the
    // canyon rows, Z for the end-cap skylines).
    let neonIdx = 0;
    const decorate = (kind, x, z, w, d, h, rot, axis = 'x') => {
      const idx = neonIdx++;
      const inwardX = x >= 0 ? -1 : 1;
      const inwardZ = z >= 0 ? -1 : 1;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const wx = (lx, lz) => x + lx * c + lz * s;
      const wz = (lx, lz) => z - lx * s + lz * c;
      const roofY = h - 0.1;
      const faceLen = axis === 'x' ? d : w;
      // Local point `off` metres outward from the inward face, `along` along it.
      const fp = (off, along) => (axis === 'x'
        ? [wx(inwardX * (w * 0.5 + off), along), wz(inwardX * (w * 0.5 + off), along)]
        : [wx(along, inwardZ * (d * 0.5 + off)), wz(along, inwardZ * (d * 0.5 + off))]);
      const faceRy = axis === 'x'
        ? (inwardX > 0 ? Math.PI / 2 : -Math.PI / 2) + rot
        : (inwardZ > 0 ? 0 : Math.PI) + rot;
      const bandMats = [pal.neon, pal.neonAlt, pal.neonWarm];
      const seamMat = nrand() > 0.5 ? pal.neon : pal.neonAlt;
      const bands = kind === 'haze' ? 1 : kind === 'tall' ? 3 : 2;
      for (let b = 0; b < bands; b++) {
        const fy = kind === 'haze'
          ? h * (0.62 + nrand() * 0.2)
          : kind === 'tall'
            ? h * (0.27 + b * 0.23 + nrand() * 0.06)
            : h * (0.36 + b * 0.3 + nrand() * 0.06);
        const mat = bandMats[(idx + b + (nrand() > 0.72 ? 1 : 0)) % bandMats.length];
        const [px, pz] = fp(0.08, 0);
        const len = faceLen * 0.86;
        if (axis === 'x') neonMesh(bx, mat, px, fy, pz, 0.16, 0.17, len, 0, rot, 0);
        else neonMesh(bx, mat, px, fy, pz, len, 0.17, 0.16, 0, rot, 0);
      }
      if (kind !== 'haze') {
        for (const so of [-1, 1]) {
          const [px, pz] = fp(0.09, so * (faceLen * 0.5 - 0.24));
          neonMesh(bx, seamMat, px, h * 0.5 - 0.1, pz, 0.15, h * 0.82, 0.15, 0, rot, 0);
        }
      } else {
        const [px, pz] = fp(0.09, 0);
        neonMesh(bx, seamMat, px, h * 0.5, pz, 0.15, h * 0.72, 0.15, 0, rot, 0);
      }
      // roofline neon crown + beacons
      const crownMat = kind === 'haze' ? pal.neon : (nrand() > 0.5 ? pal.neon : pal.neonWarm);
      const cy = roofY + 0.06;
      for (const sz of [-1, 1]) {
        neonMesh(bx, crownMat, wx(0, sz * d * 0.5), cy, wz(0, sz * d * 0.5), w + 0.2, 0.14, 0.14, 0, rot, 0);
      }
      for (const sx of [-1, 1]) {
        neonMesh(bx, pal.neonAlt, wx(sx * w * 0.5, 0), cy, wz(sx * w * 0.5, 0), 0.14, 0.14, d + 0.2, 0, rot, 0);
      }
      for (const s2 of [-1, 1]) {
        const lx = axis === 'x' ? inwardX * (w * 0.5 - 0.35) : s2 * (w * 0.5 - 0.35);
        const lz = axis === 'x' ? s2 * (d * 0.5 - 0.35) : inwardZ * (d * 0.5 - 0.35);
        neonMesh(bx, pal.neonWarm, wx(lx, lz), roofY + 0.44, wz(lx, lz), 0.32, 0.42, 0.32, 0, rot, 0);
      }
      {
        const [hx, hz] = fp(0.8, 0);
        halo(hx, roofY + 0.65, hz, crownMat === pal.neonWarm ? pal.warm : pal.main, 0.72);
      }
      // glowing shopfront + marquee band above the perimeter wall line
      if (kind === 'near' && nrand() < 0.8) {
        const sw = Math.max(3.4, faceLen * 0.62);
        const sh = Math.min(3.4, sw * 0.5);
        const sy = 2.5 + sh * 0.5;
        const [px, pz] = fp(0.12, 0);
        neonMesh(A.unitPlane, C.storefronts[k % C.storefronts.length], px, sy, pz, sw, sh, 1, 0, faceRy, 0);
        neonMesh(A.unitPlane, C.marquees[k % C.marquees.length], px, sy + sh * 0.5 + 0.36, pz, sw * 0.97, 0.56, 1, 0, faceRy, 0);
        const [hx, hz] = fp(1.0, 0);
        halo(hx, sy + 0.3, hz, pal.main, 0.64);
      }
      // projecting vertical blade sign
      const bladeChance = kind === 'haze' ? 0 : kind === 'tall' ? 0.52 : 0.68;
      if (nrand() < bladeChance) {
        const bmat = C.blades[(idx * 2 + k * 3 + ((nrand() * C.blades.length) | 0)) % C.blades.length];
        const bw = kind === 'tall' ? 2.2 + nrand() * 0.6 : 2.1 + nrand() * 0.5;
        const bh = bw * 3.1;
        const along = (nrand() - 0.5) * faceLen * 0.34;
        const minY = bh * 0.5 + 2.8;
        const maxY = Math.max(minY + 0.2, h - bh * 0.5 - 1.3);
        const by = Math.min(maxY, 5.2 + bh * 0.5 + nrand() * 4.0);
        const off = 0.85 + bw * 0.5;
        const [px, pz] = fp(off, along);
        const bladeRy = axis === 'x' ? rot : Math.PI / 2 + rot;
        neonMesh(A.unitPlane, bmat, px, by, pz, bw, bh, 1, 0, bladeRy, 0);
        const [ax, az] = fp(0.45, along);
        for (const oy of [-0.42, 0.42]) {
          if (axis === 'x') neonMesh(bx, C.dark, ax, by + oy * bh, az, 0.95, 0.1, 0.12, 0, rot, 0);
          else neonMesh(bx, C.dark, ax, by + oy * bh, az, 0.12, 0.1, 0.95, 0, rot, 0);
        }
        if (axis === 'x') {
          neonMesh(bx, pal.neonAlt, px, by + bh * 0.5 + 0.1, pz, 0.14, 0.12, bw + 0.16, 0, rot, 0);
          neonMesh(bx, pal.neonWarm, px, by - bh * 0.5 - 0.1, pz, 0.14, 0.12, bw + 0.16, 0, rot, 0);
        } else {
          neonMesh(bx, pal.neonAlt, px, by + bh * 0.5 + 0.1, pz, bw + 0.16, 0.12, 0.14, 0, rot, 0);
          neonMesh(bx, pal.neonWarm, px, by - bh * 0.5 - 0.1, pz, bw + 0.16, 0.12, 0.14, 0, rot, 0);
        }
        halo(px, by + bh * 0.45, pz, pal.alt, 0.6);
      }
      // rooftop holo billboard on tall towers
      const holoChance = kind === 'tall' ? 0.56 : kind === 'haze' ? 0.38 : 0.26;
      if (nrand() < holoChance) {
        const hm = C.holos[(idx + k * 2) % C.holos.length];
        const hw = kind === 'haze' ? 5.6 : 4.4;
        const hh = hw * 1.5;
        const baseY = roofY + 0.4 + hh * 0.5 + 0.6;
        const postH = hh * 0.5 + 0.6;
        const postY = roofY + 0.4 + postH * 0.5;
        if (axis === 'x') {
          const lx = inwardX * Math.min(w * 0.5 - 1.2, 2.4);
          for (const pz of [-hw * 0.42, hw * 0.42]) {
            neonMesh(bx, C.chrome, wx(lx, pz), postY, wz(lx, pz), 0.16, postH, 0.16, 0, rot, 0);
          }
          neonMesh(A.unitPlane, hm, wx(lx, 0), baseY, wz(lx, 0), hw, hh, 1, 0, faceRy, 0);
          neonMesh(bx, pal.neon, wx(lx + inwardX * 0.12, 0), baseY + hh * 0.5 + 0.12, wz(lx + inwardX * 0.12, 0), 0.16, 0.14, hw + 0.3, 0, rot, 0);
          neonMesh(bx, pal.neonAlt, wx(lx + inwardX * 0.12, 0), baseY - hh * 0.5 - 0.12, wz(lx + inwardX * 0.12, 0), 0.16, 0.14, hw + 0.3, 0, rot, 0);
          halo(wx(lx, 0), baseY + hh * 0.4, wz(lx, 0), pal.alt, 0.72);
        } else {
          const lz = inwardZ * Math.min(d * 0.5 - 1.2, 2.4);
          for (const px of [-hw * 0.42, hw * 0.42]) {
            neonMesh(bx, C.chrome, wx(px, lz), postY, wz(px, lz), 0.16, postH, 0.16, 0, rot, 0);
          }
          neonMesh(A.unitPlane, hm, wx(0, lz), baseY, wz(0, lz), hw, hh, 1, 0, faceRy, 0);
          neonMesh(bx, pal.neon, wx(0, lz + inwardZ * 0.12), baseY + hh * 0.5 + 0.12, wz(0, lz + inwardZ * 0.12), hw + 0.3, 0.14, 0.16, 0, rot, 0);
          neonMesh(bx, pal.neonAlt, wx(0, lz + inwardZ * 0.12), baseY - hh * 0.5 - 0.12, wz(0, lz + inwardZ * 0.12), hw + 0.3, 0.14, 0.16, 0, rot, 0);
          halo(wx(0, lz), baseY + hh * 0.4, wz(0, lz), pal.alt, 0.72);
        }
      }
    };
    const hc = CHUNK_LEN / 2;
    for (const sx of [-1, 1]) {
      // near canyon wall just outside the perimeter
      let z = -hc + 4 + rand() * 6;
      while (z < hc - 4) {
        const w = 10 + rand() * 9;
        const d = 9 + rand() * 9;
        const x = sx * (ARENA.wall + 12 + w * 0.5 + rand() * 16);
        let h = 15 + rand() * 24;
        if ((Math.round((z + hc) / 16) + k) % 4 === 0) h *= 1.35;
        const mat = winSet[(rand() * winSet.length) | 0];
        const rot = (rand() - 0.5) * 0.2;
        addBuilding(x, z, w, d, h, mat, rot);
        decorate('near', x, z, w, d, h, rot, 'x');
        z += d + 4 + rand() * 8;
      }
      // second, taller row
      z = -hc + rand() * 10;
      while (z < hc) {
        const w = 16 + rand() * 14;
        const d = 15 + rand() * 14;
        const x = sx * (ARENA.wall + 46 + w * 0.5 + rand() * 24);
        const h = 28 + rand() * 38;
        const mat = winSet[(rand() * winSet.length) | 0];
        const rot = (rand() - 0.5) * 0.4;
        addBuilding(x, z, w, d, h, mat, rot);
        decorate('tall', x, z, w, d, h, rot, 'x');
        z += d + 8 + rand() * 12;
      }
      // far haze silhouettes
      for (let i = 0; i < 5; i++) {
        const w = 26 + rand() * 22;
        const d = 26 + rand() * 22;
        const x = sx * (ARENA.wall + 104 + w * 0.5 + rand() * 40);
        const zz = -hc + rand() * CHUNK_LEN;
        const h = 44 + rand() * 52;
        const rot = (rand() - 0.5) * 0.6;
        addBuilding(x, zz, w, d, h, hazeMatK, rot);
        decorate('haze', x, zz, w, d, h, rot, 'x');
      }
    }
    // end-cap skylines beyond the corridor walls
    const capNorth = k === NUM_CHUNKS - 1;
    if (k === 0 || capNorth) {
      const dir = capNorth ? -1 : 1;
      let x = -78;
      while (x <= 78) {
        const w = 14 + rand() * 12;
        const d = 14 + rand() * 10;
        const z = dir * (hc + 26 + rand() * 18);
        const h = 20 + rand() * 34 + (capNorth ? 8 : 0);
        const bxx = x + rand() * 4;
        const mat = winSet[(rand() * winSet.length) | 0];
        const rot = (rand() - 0.5) * 0.3;
        addBuilding(bxx, z, w, d, h, mat, rot);
        decorate('near', bxx, z, w, d, h, rot, 'z');
        x += w + 5 + rand() * 6;
      }
      for (let i = 0; i < 4; i++) {
        const w = 30 + rand() * 14;
        const h = 46 + rand() * 32;
        const xx = -65 + i * 42 + rand() * 10;
        const zz = dir * (hc + 62 + rand() * 20);
        const rot = (rand() - 0.5) * 0.4;
        addBuilding(xx, zz, w, w, h, hazeMatK, rot);
        decorate('haze', xx, zz, w, w, h, rot, 'z');
      }
    }
  }

  _buildChunkCrane(g, k) {
    const C = this.assets.crane;
    const rand = mulberry32(881 + k * 313);
    const sx = k % 4 === 0 ? -1 : k % 4 === 2 ? 1 : -1;
    const x = sx * (ARENA.wall + 19 + rand() * 6);
    const z = -20 + rand() * 55 - 25;
    const mastH = 34 + rand() * 8;
    const jib = 27 + rand() * 7;
    const rotY = sx < 0 ? 0.5 : -0.5;
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rotY;
    const box = (mat, w, h, d, px, py, pz) => {
      const m = new THREE.Mesh(C_dummyBox, mat);
      m.scale.set(w, h, d);
      m.position.set(px, py, pz);
      cg.add(m);
    };
    const C_dummyBox = this.assets.unitBox;
    box(C.dark, 1.15, mastH, 1.15, 0, mastH / 2, 0);
    for (let y = 3; y < mastH; y += 4.2) box(C.dark, 1.55, 0.16, 1.55, 0, y, 0);
    box(C.dark, jib, 0.72, 0.78, jib / 2 - 2, mastH + 0.25, 0);
    box(C.dark, 7.5, 0.6, 0.68, -4.25, mastH + 0.2, 0);
    box(C.dark, 2.6, 2.1, 1.7, -6.4, mastH - 0.7, 0);
    box(C.accent, 2.1, 2.3, 2.2, 0.9, mastH - 1.65, 1.5);
    box(C.glass, 1.4, 0.85, 0.06, 0.9, mastH - 1.2, 2.63);
    box(C.dark, 0.42, 5.2, 0.42, 0, mastH + 2.8, 0);
    const tx = jib * 0.6;
    box(C.accent, 1.25, 0.85, 1.1, tx, mastH - 0.35, 0);
    const line = (a, b) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      cg.add(new THREE.Line(geo, C.line));
    };
    const apex = new THREE.Vector3(0, mastH + 5.3, 0);
    line(apex, new THREE.Vector3(jib - 2.2, mastH + 0.7, 0));
    line(apex, new THREE.Vector3(jib * 0.55 - 2, mastH + 0.7, 0));
    line(apex, new THREE.Vector3(-7.6, mastH + 0.5, 0));
    line(new THREE.Vector3(tx, mastH - 0.7, 0), new THREE.Vector3(tx, mastH * 0.43, 0));
    box(C.dark, 0.8, 1.05, 0.8, tx, mastH * 0.43 - 0.5, 0);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), C.beacon);
    b.position.set(0, mastH + 5.55, 0);
    cg.add(b);
    g.add(cg);
  }

  _buildChunkTrees(g, k) {
    const A = this.assets;
    const rand = mulberry32(31337 + k * 401);
    const addTree = (x, z, s = 1) => {
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      const trunk = new THREE.Mesh(A.trunkGeo, A.trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      tg.add(trunk);
      const mat = A.leafMats[(rand() * A.leafMats.length) | 0];
      const blobs = [
        [0, 4.3, 0, 2.3],
        [1.0, 3.5, 0.5, 1.55],
        [-0.9, 3.6, -0.55, 1.5],
      ];
      for (const [bx, by, bz, bs] of blobs) {
        const leaf = new THREE.Mesh(A.leafGeo, mat);
        leaf.position.set(bx * s, by * s, bz * s);
        leaf.scale.set(bs * s, bs * s * 0.9, bs * s);
        leaf.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        leaf.castShadow = true;
        tg.add(leaf);
      }
      g.add(tg);
    };
    const hc = CHUNK_LEN / 2;
    for (const sx of [-1, 1]) {
      for (let z = -hc + 10; z <= hc - 10; z += 17 + rand() * 8) {
        if (z > -2 && z < 17) continue;
        addTree(sx * (ARENA.wall + 4.6 + rand() * 5.5), z, 0.9 + rand() * 0.5);
      }
    }
    addTree(37.2, 63.6, 1.25);
    addTree(-37.2, 64.0, 1.15);
    addTree(61.0, -28.0, 1.1);
    addTree(-61.0, -30.0, 1.1);
    // street trees lining the plaza lanes and the north boulevard
    addTree(18.0, 49.2, 1.0);
    addTree(-18.0, 49.2, 1.0);
    addTree(26.4, -40.8, 0.95);
    addTree(-26.4, -40.8, 0.95);
  }

  /**
   * Static street dressing shared by every chunk: raised pavements, zebra
   * crossings, lane dashes, kerb bollards and the neon district gateway sign.
   * All cheap: merged into two instanced meshes plus a handful of boxes.
   */
  _buildChunkStreetDetails(g, k) {
    const A = this.assets;
    const S = A.street;
    const addMesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const dummy = new THREE.Object3D();
    const flatQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

    // raised pavements flanking the central boulevard (split around the canal)
    for (const sx of [-1, 1]) {
      const x = sx * 15.7;
      addMesh(A.unitBox, S.sidewalkMat, x, 0.03, 42.2, 2.2, 0.06, 46.0);
      addMesh(A.unitBox, S.sidewalkMat, x, 0.03, -34.5, 2.2, 0.06, 61.4);
      addMesh(A.unitBox, S.kerbMat, sx * 14.55, 0.055, 42.2, 0.16, 0.11, 46.0);
      addMesh(A.unitBox, S.kerbMat, sx * 14.55, 0.055, -34.5, 0.16, 0.11, 61.4);
    }

    // zebra crossings on the south plaza and on the north bank
    const zebraZ = [33.6, -16.8];
    const zebraCount = zebraZ.length * 10;
    const zebra = new THREE.InstancedMesh(A.unitPlane, this.markerWhite, zebraCount);
    let zi = 0;
    for (const z of zebraZ) {
      for (let i = 0; i < 10; i++) {
        dummy.position.set(-10.8 + i * 2.4, 0.032, z);
        dummy.quaternion.copy(flatQuat);
        dummy.scale.set(0.62, 2.5, 1);
        dummy.updateMatrix();
        zebra.setMatrixAt(zi++, dummy.matrix);
      }
    }
    zebra.instanceMatrix.needsUpdate = true;
    zebra.frustumCulled = false;
    zebra.receiveShadow = true;
    g.add(zebra);

    // yellow lane dashes along the centre road
    const dashZ = [21.6, 26.4, 38.4, 43.2, 48.0, 52.8, 57.6, -19.2, -14.4, -9.6];
    const dashes = new THREE.InstancedMesh(A.unitPlane, this.markerYellow, dashZ.length);
    for (let i = 0; i < dashZ.length; i++) {
      dummy.position.set(0, 0.03, dashZ[i]);
      dummy.quaternion.copy(flatQuat);
      dummy.scale.set(0.26, 2.1, 1);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    dashes.frustumCulled = false;
    dashes.receiveShadow = true;
    g.add(dashes);

    // kerb bollards (skipping the parked-car strip on the west kerb)
    const bollardPos = [];
    for (const z of [19.2, 26.4, 30.0, 37.2, 40.8, 44.4, 48.0, 51.6, 55.2]) {
      bollardPos.push([13.8, z]);
      if (z > 23.7) bollardPos.push([-13.8, z]);
    }
    for (const z of [-18.0, -14.4, -10.8, -7.2]) {
      bollardPos.push([13.8, z], [-13.8, z]);
    }
    const bollards = new THREE.InstancedMesh(A.unitBox, S.bollardMat, bollardPos.length);
    for (let i = 0; i < bollardPos.length; i++) {
      dummy.position.set(bollardPos[i][0], 0.44, bollardPos[i][1]);
      dummy.quaternion.identity();
      dummy.scale.set(0.18, 0.88, 0.18);
      dummy.updateMatrix();
      bollards.setMatrixAt(i, dummy.matrix);
    }
    bollards.instanceMatrix.needsUpdate = true;
    bollards.frustumCulled = false;
    bollards.castShadow = true;
    g.add(bollards);

    // neon district gateway signs: one on the south plaza, one on the north bank
    const glow = [A.landmark.glowAmber, A.landmark.glowAmber, A.landmark.glowWarm, A.landmark.glowCyan, A.landmark.glowRose][k % 5];
    const signPoolColors = [0xffb54a, 0xff7a3a, 0xffd56b, 0x67d8ff, 0xff5fd2];
    const addSign = (x, z, doublePost) => {
      const posts = doublePost ? [x - 1.05, x + 1.05] : [x];
      for (const px of posts) {
        addMesh(A.unitBox, S.bollardMat, px, 2.45, z, 0.17, 4.9, 0.17);
      }
      addMesh(A.unitBox, A.crane.dark, x, 4.72, z, 2.86, 1.02, 0.16);
      addMesh(A.unitBox, glow, x, 4.14, z + 0.1, 2.3, 0.07, 0.06);
      const panel = new THREE.Mesh(S.signGeo, S.signMats[k % S.signMats.length]);
      panel.position.set(x, 4.72, z + 0.09);
      panel.scale.set(2.68, 0.84, 1);
      g.add(panel);
      addMesh(A.unitBox, S.bollardMat, x, 0.14, z, 2.5, 0.28, 0.3);
      if (this._nightGlow) {
        this._nightGlow.pools.push({ x, y: 0.044, z: z - k * CHUNK_LEN, r: 5.2, elong: 1.85, color: signPoolColors[k % signPoolColors.length], alpha: 0.6 });
      }
    };
    addSign(-17.4, 52.8, true);
    addSign(15.8, -30.4, false);
  }

  /**
   * Per-district section identity: coloured quay promenade decks, a distinct
   * ground pocket per district, cheap pocket landmarks (quay market stalls,
   * pipe rack, timber arcade, mall planter row, Core pylons), pocket signage
   * and a double-sided overhead district banner across the central avenue.
   * Everything here is static and opaque, so the static merge collapses it
   * into the shared batches without changing destructible block counts.
   */
  _buildChunkSectionDetails(g, k) {
    const A = this.assets;
    const S = A.street;
    const D = A.dress;
    const L = A.landmark;
    const addMesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, cast = false, recv = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = recv;
      g.add(m);
      return m;
    };
    const box = (mat, x, y, z, w, h, d, ry = 0, cast = false) =>
      addMesh(A.unitBox, mat, x, y, z, w, h, d, 0, ry, 0, cast, true);
    const cyl = (mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0, cast = false) =>
      addMesh(L.cylGeo, mat, x, y, z, r, h, r, rx, ry, rz, cast, true);
    const pad = (mat, x, z, w, d) => addMesh(A.unitPlane, mat, x, 0.016, z, w, d, 1, -Math.PI / 2, 0, 0, false, true);
    const leaf = (mat, x, y, z, r) => addMesh(D.geo.leaf, mat, x, y, z, r, r * 0.85, r);

    const planterBox = (x, z, w, d, leafMat) => {
      box(D.mat.concrete, x, 0.28, z, w, 0.56, d);
      box(D.mat.woodDark, x, 0.57, z, w - 0.16, 0.05, d - 0.16);
      leaf(leafMat, x, 0.95, z, 0.48);
      leaf(D.mat.greenB, x + 0.3, 0.84, z - 0.2, 0.3);
    };

    const pocketSign = (x, z, mat) => {
      box(D.mat.steel, x, 1.35, z, 0.14, 2.7, 0.14, 0, true);
      box(D.mat.dark, x, 2.55, z, 2.62, 0.74, 0.12);
      addMesh(S.signGeo, mat, x, 2.55, z + 0.075, 2.5, 0.62, 1, 0, 0, 0, false, false);
    };

    const marketStall = (x, z, awningMat) => {
      for (const ox of [-0.86, 0.86]) {
        for (const oz of [-0.62, 0.62]) box(D.mat.woodDark, x + ox, 1.05, z + oz, 0.1, 2.1, 0.1, 0, true);
      }
      box(D.mat.wood, x, 0.42, z, 1.7, 0.84, 0.78, 0, true);
      box(D.mat.cream, x, 0.87, z, 1.78, 0.06, 0.86);
      box(awningMat, x, 2.16, z, 2.14, 0.1, 1.72, 0, true);
      box(D.mat.white, x, 2.23, z, 2.18, 0.04, 0.22);
    };

    const drum = (x, z) => {
      cyl(D.mat.dark, x, 0.45, z, 0.33, 0.9, 0, 0, 0, true);
      cyl(D.mat.orange, x, 0.78, z, 0.345, 0.12);
    };

    const pylon = (x, z, h, bandMat, capMat) => {
      box(D.mat.steel, x, h / 2, z, 0.34, h, 0.34, 0, true);
      box(bandMat, x, h - 0.3, z, 0.46, 0.26, 0.46);
      addMesh(L.sphereGeo, capMat, x, h + 0.12, z, 0.22, 0.22, 0.22);
    };

    const districtBanner = (z) => {
      for (const sx of [-5.2, 5.2]) box(D.mat.steel, sx, 4.2, z, 0.26, 8.4, 0.26, 0, true);
      box(D.mat.steel, 0, 8.24, z, 10.66, 0.22, 0.3, 0, true);
      box(D.mat.dark, 0, 6.95, z, 8.32, 2.5, 0.14, 0, true);
      addMesh(S.signGeo, S.signMats[k], 0, 6.95, z + 0.085, 8.0, 2.5, 1, 0, 0, 0, false, false);
      addMesh(S.signGeo, S.signMats[k], 0, 6.95, z - 0.085, 8.0, 2.5, 1, 0, Math.PI, 0, false, false);
    };

    // coloured quay promenade decks flanking the bridge piers + gateway banner
    pad(A.section.floor[k], -30.0, 14.2, 9.0, 2.8);
    pad(A.section.floor[k], 30.0, 14.2, 9.0, 2.8);
    districtBanner(-43.2);
    if (this._nightGlow) {
      const accentPools = [0xffb45e, 0xff8a3a, 0xffc070, 0x9fd8ff, 0x7fe8ff];
      const gp = (lx, lz, r, color, alpha) => {
        this._nightGlow.pools.push({ x: lx, y: 0.046, z: lz - k * CHUNK_LEN, r, color, alpha });
      };
      gp(0, -43.2, 9.0, accentPools[k % accentPools.length], 0.5);
      gp(0, 27.6, 8.5, accentPools[k % accentPools.length], 0.46);
      gp(0, -33.6, 7.5, accentPools[k % accentPools.length], 0.42);
      if (k === 2) gp(-49.2, 30.6, 4.6, 0xffb060, 0.6);
      if (k === 3) gp(17.8, 27.6, 4.2, 0x9fe8ff, 0.45);
      if (k === 4) gp(-11.0, -33.6, 4.6, 0xff5fd2, 0.46);
    }

    if (k === 0) {
      // HARBOR ROW: quay market stalls and a paved south-plaza pocket
      pad(A.section.floor[0], 0, 27.6, 20.0, 4.6);
      marketStall(-32.5, 14.2, D.mat.teal);
      marketStall(-29.8, 14.2, D.mat.orange);
      marketStall(-27.1, 14.2, D.mat.teal);
      planterBox(-10.8, 27.6, 2.2, 0.9, D.mat.greenA);
      planterBox(10.8, 27.6, 2.2, 0.9, D.mat.greenB);
      pocketSign(-35.2, 13.6, A.section.sign[0]);
    } else if (k === 1) {
      // IRONWORKS: loading yard with pipe rack, drums and hazard stripes
      pad(A.section.floor[1], -42.0, 27.6, 16.0, 4.6);
      box(D.mat.steel, -45.6, 1.45, 28.4, 0.32, 2.9, 0.32, 0, true);
      box(D.mat.steel, -38.4, 1.45, 28.4, 0.32, 2.9, 0.32, 0, true);
      box(D.mat.steel, -42.0, 2.75, 28.4, 7.8, 0.26, 0.34, 0, true);
      cyl(L.steel, -42.0, 2.32, 28.4, 0.2, 8.8, 0, 0, Math.PI / 2, true);
      cyl(A.orangeMat, -42.0, 1.84, 28.4, 0.13, 8.8, 0, 0, Math.PI / 2);
      for (const x of [-49.2, -42.0, -34.8]) box(A.orangeMat, x, 0.035, 27.6, 0.55, 0.02, 4.1);
      drum(-48.0, 26.4);
      drum(-47.0, 26.9);
      drum(-46.4, 27.8);
      pocketSign(-33.6, 27.6, A.section.sign[1]);
      // north works-yard pocket
      pad(A.section.floor[1], 0, -33.6, 20.0, 4.2);
      for (const sx of [-1, 1]) {
        box(D.mat.steel, sx * 10.5, 0.9, -33.6, 0.3, 1.8, 0.3, 0, true);
        box(A.orangeMat, sx * 10.5, 1.32, -33.6, 0.38, 0.28, 0.38);
      }
    } else if (k === 2) {
      // OLD TOWN: cobbled plaza and timber arcade with hanging lanterns
      pad(A.section.floor[2], -46.0, 28.0, 14.0, 4.4);
      for (const x of [-52.8, -50.4, -48.0, -45.6]) box(D.mat.woodDark, x, 1.5, 30.6, 0.22, 3.0, 0.22, 0, true);
      box(D.mat.wood, -49.2, 3.06, 30.6, 8.6, 0.26, 0.32, 0, true);
      for (const x of [-51.6, -49.2, -46.8]) {
        box(D.mat.dark, x, 2.88, 30.6, 0.05, 0.36, 0.05);
        box(L.glowWarm, x, 2.62, 30.6, 0.26, 0.34, 0.26);
      }
      pocketSign(-41.2, 28.2, A.section.sign[2]);
      // north residential pocket
      pad(A.section.floor[2], 0, -33.6, 16.0, 4.0);
      planterBox(-7.6, -33.6, 2.2, 0.9, D.mat.greenC);
      planterBox(7.6, -33.6, 2.2, 0.9, D.mat.greenA);
    } else if (k === 3) {
      // CIVIC MILE: formal mall paving, planter row and light columns
      pad(A.section.floor[3], 0, 27.6, 34.0, 5.0);
      const mallLeaves = [D.mat.greenA, D.mat.greenB, D.mat.greenC, D.mat.greenB];
      const mallX = [-12, -4, 4, 12];
      for (let i = 0; i < mallX.length; i++) planterBox(mallX[i], 27.6, 2.2, 0.9, mallLeaves[i]);
      for (const sx of [-1, 1]) pylon(sx * 17.8, 27.6, 4.0, L.glowCyan, L.glowWarm);
      pocketSign(20.6, 27.6, A.section.sign[3]);
      // north civic forecourt
      pad(A.section.floor[3], 0, -33.6, 18.0, 4.0);
      planterBox(-4.6, -33.6, 2.2, 0.9, D.mat.greenB);
      planterBox(4.6, -33.6, 2.2, 0.9, D.mat.greenA);
    } else {
      // THE CORE: glowing steel approach decks south and north
      pad(A.section.floor[4], 0, 27.6, 20.0, 4.6);
      for (const sx of [-1, 1]) {
        pylon(sx * 10.6, 27.6, 3.4, L.glowCyan, L.glowRose);
        box(L.glowCyan, sx * 9.6, 0.035, 27.6, 0.12, 0.02, 4.2);
      }
      pocketSign(13.6, 27.6, A.section.sign[4]);
      pad(A.section.floor[4], 0, -33.6, 26.0, 4.6);
      for (const sx of [-1, 1]) {
        pylon(sx * 11.0, -33.6, 4.6, L.glowCyan, L.glowRose);
        box(L.glowCyan, sx * 9.8, 0.035, -33.6, 0.14, 0.02, 4.2);
      }
    }
  }

  /**
   * Per-district visual identity layer: unmistakable architecture, silhouette,
   * wall fixtures, glow dressing and street furniture per district. Everything
   * here is deterministic, visual-only (no collision changes) and opaque/merged
   * unless it is a deliberately dynamic additive glow or light cone.
   */
  _buildChunkDistrictVibe(g, k) {
    const A = this.assets;
    const V = A.vibe;
    const L = A.landmark;
    const C = A.cyber;
    const D = A.dress;
    const FX = A.vibeFx;
    const pal = C.palettes[k % C.palettes.length];
    const SEED = 0x51be + k * 1319;

    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, cast = false, recv = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = recv;
      g.add(m);
      return m;
    };
    const box = (mat, x, y, z, w, h, d, ry = 0, cast = false, rz = 0) =>
      add(A.unitBox, mat, x, y, z, w, h, d, 0, ry, rz, cast, true);
    const cyl = (mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0, cast = false) =>
      add(L.cylGeo, mat, x, y, z, r, h, r, rx, ry, rz, cast, true);
    const halo = (x, y, z, color, gain = 0.8) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: z - k * CHUNK_LEN, color, gain });
    };
    const pool = (x, z, r, color, alpha = 0.42, elong = 1.8) => {
      if (this._nightGlow) this._nightGlow.pools.push({ x, y: 0.044, z: z - k * CHUNK_LEN, r, elong, color, alpha });
    };
    // Straight cylindrical strut between two points (cables, braces, stays).
    const strut = (mat, x1, y1, z1, x2, y2, z2, r = 0.12) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.001) return null;
      const m = new THREE.Mesh(L.cylGeo, mat);
      m.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
      _axis.set(dx / len, dy / len, dz / len);
      m.quaternion.setFromUnitVectors(_upVec, _axis);
      m.scale.set(r, len, r);
      m.castShadow = false;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    if (k === 0) {
      // ===================================================================
      // HARBOR ROW — TIDAL MONSOON DOCKS
      // ===================================================================
      const rand = mulberry32(SEED);

      // --- portal gantry cranes straddling the quay outside the walls ---
      const gantry = (side, z, sc) => {
        const x = side * (ARENA.wall + 17);
        const H = 25 * sc;
        const W = 9 * sc;
        const D = 7 * sc;
        const inw = -side;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            box(V.steelBlue, x + sx * W * 0.5, H * 0.5, z + sz * D * 0.5, 0.62 * sc, H, 0.62 * sc, 0, true);
            box(V.steelDark, x + sx * W * 0.5, 1.0, z + sz * D * 0.5, 1.5 * sc, 1.4 * sc, 1.5 * sc);
          }
          box(V.steelBlue, x + sx * W * 0.5, H * 0.42, z, 0.48 * sc, 0.48 * sc, D * 1.02, 0, true);
          box(V.steelBlue, x + sx * W * 0.5, H * 0.78, z, 0.48 * sc, 0.48 * sc, D * 1.02);
        }
        for (const sz of [-1, 1]) {
          box(V.steelBlue, x, H * 0.42, z + sz * D * 0.5, W * 1.02, 0.48 * sc, 0.48 * sc, 0, true);
          box(V.steelBlue, x, H * 0.78, z + sz * D * 0.5, W * 1.02, 0.48 * sc, 0.48 * sc);
        }
        // top deck + machinery house
        box(V.steelDark, x, H + 0.4, z, W + 1.6, 0.8, D + 1.2, 0, true);
        box(V.containerOrange, x, H + 2.2, z, W * 0.55, 3.2, D * 0.62, 0, true);
        box(V.steelDark, x, H + 4.0, z, W * 0.62, 0.5, D * 0.7);
        box(V.containerTeal, x, H + 1.2, z, W * 0.57, 0.55, D * 0.64);
        // boom reaching inward over the quay/wall edge, back stays, cab
        const boomY = H + 3.4;
        const tipX = x + inw * 18.5 * sc;
        box(V.steelBlue, x + inw * 9 * sc, boomY, z, 20 * sc, 1.0, 1.2, 0, true);
        box(V.steelDark, x + inw * 9 * sc, boomY - 0.7, z, 20 * sc, 0.22, 0.5);
        strut(V.steelDark, x, H + 6.4, z, x + inw * 17.4 * sc, boomY + 0.4, z, 0.16);
        strut(V.steelDark, x - inw * 6.0 * sc, H + 4.6, z, x + inw * 15.5 * sc, boomY + 0.4, z, 0.14);
        box(V.containerOrange, x + inw * 12.5 * sc, boomY - 2.2, z, 3.0, 2.6, 3.2, 0, true);
        box(C.glass, x + inw * 12.5 * sc, boomY - 2.1, z + 1.66, 2.4, 1.5, 0.08);
        // suspended container + spreader, held clear above the wall line
        const hookY = H * 0.64;
        box(V.steelDark, tipX, (boomY + hookY) * 0.5 + 1.2, z, 0.14, boomY - hookY - 1.6, 0.14);
        box(V.steelDark, tipX, hookY + 1.75, z, 3.4, 0.42, 3.4);
        const cMat = [V.containerTeal, V.containerMagenta, V.containerOrange][(side > 0 ? 1 : 0) % 3];
        box(cMat, tipX, hookY, z, 7.0 * sc, 2.5, 3.0, 0, true);
        box(V.steelDark, tipX, hookY + 1.28, z, 7.15 * sc, 0.16, 3.14);
        box(V.steelDark, tipX, hookY - 1.28, z, 7.15 * sc, 0.14, 3.14);
        // aircraft warning lights
        box(V.containerOrange, x, H + 5.2, z, 0.4, 0.4, 0.4);
        add(L.sphereGeo, pal.neonWarm, x, H + 5.6, z, 0.32, 0.32, 0.32);
        halo(x, H + 5.9, z, pal.warm, 0.8);
        halo(tipX, boomY + 0.8, z, pal.main, 0.7);
      };
      gantry(1, 18, 1.0);
      gantry(-1, -26, 1.12);

      // --- stacked shipping containers on the quay yards ---
      const containerMats = [V.containerTeal, V.containerMagenta, V.containerOrange, V.containerBlue];
      const containerStack = (x, z, levels, alongZ) => {
        for (let lv = 0; lv < levels; lv++) {
          const mat = containerMats[(lv * 2 + ((rand() * 4) | 0)) % containerMats.length];
          const w = alongZ ? 2.6 : 6.4;
          const d = alongZ ? 6.4 : 2.6;
          const ox = lv > 0 ? (rand() - 0.5) * 0.5 : 0;
          const oy = 1.35 + lv * 2.72;
          box(mat, x + ox, oy, z, w, 2.6, d, 0, true);
          box(V.steelDark, x + ox, oy + 1.3, z, w + 0.12, 0.16, d + 0.12);
          box(V.steelDark, x + ox, oy - 1.28, z, w + 0.12, 0.14, d + 0.12);
          if (!alongZ) {
            for (const ex of [-w * 0.5 + 0.1, w * 0.5 - 0.1]) box(V.steelDark, x + ox + ex, oy, z, 0.14, 2.55, d + 0.1);
          } else {
            for (const ez of [-d * 0.5 + 0.1, d * 0.5 - 0.1]) box(V.steelDark, x + ox, oy, z + ez, w + 0.1, 2.55, 0.14);
          }
        }
      };
      for (const sx of [-1, 1]) {
        const xa = sx * 78.5;
        containerStack(xa, -58, 3, false);
        containerStack(xa + sx * 7.4, -58, 2, true);
        containerStack(xa, -40, 2, false);
        containerStack(xa - sx * 7.2, -22, 3, true);
        containerStack(xa, 22, 3, false);
        containerStack(xa + sx * 7.4, 22, 2, false);
        containerStack(xa, 38, 2, true);
        containerStack(xa - sx * 6.8, 52, 3, false);
      }

      // --- canal buoys with cyan/magenta beacons ---
      const buoyXs = [-62, -54, -40, -30, 26, 36, 52, 60];
      for (let i = 0; i < buoyXs.length; i++) {
        const bx = buoyXs[i];
        const bz = 7.2 + (rand() - 0.5) * 2.2;
        cyl(V.buoyRed, bx, CANAL.water + 0.22, bz, 0.46, 1.15);
        cyl(V.steelDark, bx, CANAL.water + 0.86, bz, 0.32, 0.32);
        add(L.coneGeo, i % 2 === 0 ? V.containerTeal : V.containerOrange, bx, CANAL.water + 1.42, bz, 0.36, 0.85, 0.36);
        add(L.sphereGeo, pal.neonWarm, bx, CANAL.water + 1.92, bz, 0.14, 0.14, 0.14);
        halo(bx, CANAL.water + 2.05, bz, i % 2 === 0 ? pal.main : pal.alt, 0.66);
      }

      // --- waterfront lamp posts along both quay promenades ---
      const promLamps = [[-58, 13.2], [-46, 13.2], [46, 13.2], [58, 13.2], [-52, 0.6], [52, 0.6]];
      for (const [lx, lz] of promLamps) {
        box(V.steelDark, lx, 0.18, lz, 0.34, 0.36, 0.34);
        cyl(V.steelDark, lx, 2.1, lz, 0.09, 3.8);
        const dir = lx < 0 ? 1 : -1;
        box(V.steelDark, lx + dir * 0.42, 3.86, lz, 0.9, 0.08, 0.08);
        box(V.steelDark, lx + dir * 0.82, 3.74, lz, 0.44, 0.16, 0.26);
        box(V.civicLight, lx + dir * 0.82, 3.63, lz, 0.34, 0.07, 0.2);
        halo(lx + dir * 0.82, 3.56, lz, 0x9fe8ff, 0.78);
        pool(lx + dir * 1.2, lz, 4.2, 0x4fc8e8, 0.42, 1.8);
      }

      // --- tarps and awnings over the quay market stalls ---
      const tarps = [[-32.5, 14.2, V.tarpTeal], [-29.8, 14.2, V.tarpMagenta], [-27.1, 14.2, V.tarpCanvas]];
      for (const [tx, tz, tm] of tarps) {
        box(tm, tx, 2.62, tz, 2.7, 0.07, 2.1, 0, true, 0.16);
        box(tm, tx + 1.28, 2.34, tz, 0.5, 0.55, 2.1, 0, false, 0.1);
        box(V.timber, tx - 1.26, 0.55, tz - 0.86, 0.14, 1.1, 0.14);
        box(V.timber, tx - 1.26, 0.55, tz + 0.86, 0.14, 1.1, 0.14);
        box(V.timber, tx + 1.26, 2.42, tz - 0.86, 0.12, 2.4, 0.12);
        box(V.timber, tx + 1.26, 2.42, tz + 0.86, 0.12, 2.4, 0.12);
      }

      // --- striped quay lighthouse on the west side ---
      const LH = -88;
      const LZ = -58;
      cyl(V.stoneLight, LH, 2.6, LZ, 4.6, 5.2, 0, 0, 0, true);
      cyl(V.containerTeal, LH, 12.4, LZ, 2.9, 14.4, 0, 0, 0, true);
      cyl(V.stoneLight, LH, 14.4, LZ, 2.65, 4.6);
      cyl(V.containerTeal, LH, 18.2, LZ, 2.4, 3.2);
      cyl(V.stoneLight, LH, 21.2, LZ, 2.15, 2.8);
      cyl(V.steelDark, LH, 22.8, LZ, 2.75, 0.6);
      cyl(V.lanternGlass, LH, 24.4, LZ, 1.7, 2.6);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        box(V.steelDark, LH + Math.cos(a) * 1.85, 24.4, LZ + Math.sin(a) * 1.85, 0.18, 2.7, 0.18);
      }
      add(L.coneGeo, V.steelDark, LH, 26.6, LZ, 2.5, 2.2, 2.5);
      add(L.sphereGeo, pal.neonWarm, LH, 27.9, LZ, 0.34, 0.34, 0.34);
      halo(LH, 24.6, LZ, 0x9fe8ff, 1.0);
      halo(LH, 28.1, LZ, pal.warm, 0.75);

      // --- wall-mounted dock dressing: fenders, hanging tarps, life rings, dock lamps ---
      const wallZ = [-64, -48, -32, -22, -6, 2, 30, 36, 62];
      for (let i = 0; i < wallZ.length; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const z = wallZ[i];
        const wx = sx * 68.52;
        if (i % 3 === 0) {
          box(V.timber, wx, 1.1, z - 0.9, 0.26, 2.0, 0.34);
          box(V.timber, wx, 1.1, z + 0.9, 0.26, 2.0, 0.34);
          box(V.timber, wx, 1.9, z, 0.22, 0.26, 2.2);
          box(V.steelDark, wx, 0.35, z, 0.3, 0.3, 2.2);
        } else if (i % 3 === 1) {
          box(i % 2 === 0 ? V.tarpTeal : V.tarpMagenta, wx, 2.1, z, 0.08, 2.4, 3.0);
          box(V.timber, wx - sx * 0.05, 3.36, z, 0.14, 0.14, 3.2);
          add(L.torusGeo, V.containerOrange, sx * 68.32, 1.5, z + 2.3, 0.42, 0.42, 0.42, 0, Math.PI / 2, 0);
        } else {
          box(V.steelDark, wx, 3.0, z, 0.16, 0.16, 0.16);
          box(V.steelDark, sx * 68.12, 3.04, z, 0.9, 0.12, 0.12);
          box(V.steelDark, sx * 67.72, 2.9, z, 0.42, 0.18, 0.3);
          box(V.civicLight, sx * 67.72, 2.78, z, 0.32, 0.08, 0.22);
          halo(sx * 67.6, 2.72, z, 0x7fe8ff, 0.8);
          pool(sx * 64.5, z, 5.4, 0x4fc8e8, 0.42, 1.8);
          cyl(V.timber, sx * 68.3, 0.4, z + 2.2, 0.26, 0.8);
          add(L.torusGeo, V.tarpCanvas, sx * 68.03, 0.62, z + 2.2, 0.34, 0.34, 0.34, Math.PI / 2, 0, 0);
        }
      }
      // rope coils and crab pots tucked behind the wall line
      for (const [cx, cz] of [[-70.8, 14.2], [70.8, -44], [-70.8, -52]]) {
        cyl(V.timber, cx, 0.45, cz, 0.75, 0.9);
        add(L.torusGeo, V.tarpCanvas, cx, 0.94, cz, 0.62, 0.62, 0.62, Math.PI / 2, 0, 0);
        box(V.containerOrange, cx + 1.6, 0.45, cz + 0.8, 1.0, 0.9, 0.9);
      }
      return;
    }

    if (k === 1) {
      // ===================================================================
      // IRONWORKS — MOLTEN FOUNDRY
      // ===================================================================
      // --- glowing furnace mouths set into both corridor walls ---
      const ventZ = [-62, -46, -34, -22, -8, 2, 30, 44, 60];
      for (let i = 0; i < ventZ.length; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const z = ventZ[i];
        const wx = sx * 68.45;
        box(V.brickSoot, wx, 1.5, z, 0.55, 2.7, 3.6);
        box(V.ironDark, sx * 68.12, 1.42, z, 0.26, 2.15, 2.5);
        box(V.furnaceGlow, sx * 67.96, 1.42, z, 0.12, 1.85, 2.1);
        for (const gy of [0.75, 1.42, 2.09]) box(V.ironDark, sx * 67.88, gy, z, 0.1, 0.14, 2.15);
        box(V.steelDark, sx * 68.34, 2.95, z, 0.72, 0.36, 4.0);
        box(V.steelDark, sx * 68.54, 0.22, z, 0.5, 0.44, 3.8);
        box(V.furnaceGlow, sx * 68.25, 3.35, z, 0.3, 0.9, 0.6);
        halo(sx * 67.7, 1.6, z, 0xff8a2a, 0.95);
        halo(sx * 68.1, 3.8, z, 0xffb24a, 0.6);
        pool(sx * 62.5, z, 7.0, 0xff6a20, 0.5, 2.0);
      }

      // --- tall brick/steel smokestacks beyond the walls ---
      const stackDefs = [[-84, -48, 46, 3.0], [-80, 34, 40, 2.6], [84, -34, 44, 2.9], [81, 46, 38, 2.5]];
      for (let si = 0; si < stackDefs.length; si++) {
        const [sx, sz, sh, sr] = stackDefs[si];
        box(V.brickSoot, sx, 2.2, sz, sr * 3.0, 4.4, sr * 3.0, 0, true);
        cyl(V.brickSoot, sx, 4.4 + sh * 0.3, sz, sr, sh * 0.6, 0, 0, 0, true);
        cyl(V.brickSoot, sx, 4.4 + sh * 0.82, sz, sr * 0.78, sh * 0.44);
        cyl(V.furnaceGlow, sx, 4.4 + sh * 0.62, sz, sr * 0.92, 0.8, 0, 0, 0, true);
        cyl(V.steelDark, sx, 4.4 + sh * 1.05, sz, sr * 0.92, 1.3);
        add(L.sphereGeo, pal.neonWarm, sx, 4.4 + sh * 1.05 + 1.4, sz, 0.44, 0.44, 0.44);
        for (const fy of [0.25, 0.45]) cyl(V.ironDark, sx, 4.4 + sh * fy, sz, sr * 0.9 + 0.12, 0.5);
        box(V.ironDark, sx + sr + 0.14, 4.4 + sh * 0.5, sz, 0.1, sh, 0.4);
        halo(sx, 4.4 + sh * 1.05 + 1.7, sz, 0xff9a3a, 0.9);
      }

      // --- storage tanks / boiler drums with glowing level bands ---
      const tankDefs = [[-86, 20, 5.2, 11], [86, -16, 5.6, 12.5], [-82, 58, 4.4, 9], [82, 42, 4.2, 8.5]];
      for (let ti = 0; ti < tankDefs.length; ti++) {
        const [tx, tz, tr, th] = tankDefs[ti];
        cyl(V.steelBlue, tx, th * 0.5, tz, tr, th, 0, 0, 0, true);
        add(L.sphereGeo, V.steelDark, tx, th, tz, tr, tr * 0.42, tr);
        for (const fy of [0.28, 0.58, 0.86]) cyl(V.ironDark, tx, th * fy, tz, tr + 0.14, 0.46);
        cyl(V.furnaceGlow, tx, th * 0.72, tz, tr + 0.18, 0.3);
        box(V.ironDark, tx + tr + 0.16, th * 0.5, tz, 0.12, th, 0.5);
        cyl(V.steelDark, tx - tr * 0.5, th * 0.3, tz + tr + 2.2, 0.42, 5.6, Math.PI / 2, 0, 0);
        halo(tx, th + tr * 0.5 + 0.8, tz, 0xff9a3a, 0.8);
      }

      // --- pipe bridges, service racks and wall catwalks ---
      for (const sx of [-1, 1]) {
        const px = sx * 72.4;
        for (const [z0, z1] of [[-64, -12], [16, 64]]) {
          const zc = (z0 + z1) * 0.5;
          const len = z1 - z0;
          cyl(V.steelBlue, px, 5.6, zc, 0.85, len, Math.PI / 2);
          cyl(V.steelDark, px, 7.0, zc, 0.4, len, Math.PI / 2);
          cyl(V.furnaceGlow, px - sx * 0.5, 8.1, zc, 0.16, len, Math.PI / 2);
          for (const fz of [z0 + 6, zc, z1 - 6]) {
            cyl(V.ironDark, px, 5.6, fz, 1.05, 0.5, Math.PI / 2);
            box(V.ironDark, px, 3.1, fz, 0.42, 5.2, 0.42);
            box(V.ironDark, px - sx * 1.6, 0.9, fz, 0.3, 1.8, 0.3);
            strut(V.ironDark, px, 8.4, fz, px - sx * 2.2, 5.9, fz, 0.12);
          }
        }
        // catwalks mounted high on the corridor wall face
        for (const [z0, z1] of [[-58, -42], [-18, 0], [24, 46]]) {
          const zc = (z0 + z1) * 0.5;
          const len = z1 - z0;
          const wx = sx * 68.05;
          box(V.ironDark, wx, 5.4, zc, 1.15, 0.14, len);
          box(V.ironDark, sx * 67.48, 6.25, zc, 0.08, 0.08, len);
          box(V.ironDark, sx * 67.48, 5.85, zc, 0.06, 0.06, len);
          for (let z = z0 + 1.5; z < z1; z += 4.2) {
            box(V.ironDark, sx * 67.48, 5.85, z, 0.08, 0.94, 0.08);
            strut(V.ironDark, sx * 68.5, 4.5, z, sx * 67.62, 5.34, z, 0.09);
          }
          // amber work lights along the catwalk
          for (let z = z0 + 3; z < z1; z += 9.5) {
            box(V.steelDark, sx * 68.0, 6.55, z, 0.3, 0.2, 0.6);
            box(V.furnaceGlow, sx * 67.82, 6.45, z, 0.12, 0.1, 0.46);
            halo(sx * 67.6, 6.4, z, 0xffb24a, 0.62);
          }
        }
      }

      // --- glowing slag channels running along both kerbs ---
      for (const sx of [-1, 1]) {
        const cx = sx * 63.2;
        for (const [z0, z1] of [[14, 64], [-64, 0]]) {
          const zc = (z0 + z1) * 0.5;
          const len = z1 - z0;
          box(V.ironDark, cx, 0.05, zc, 1.5, 0.1, len);
          box(V.steelDark, cx - 0.72, 0.11, zc, 0.18, 0.22, len);
          box(V.steelDark, cx + 0.72, 0.11, zc, 0.18, 0.22, len);
          for (let z = z0 + 2.4; z < z1 - 1; z += 5.2) {
            box(Math.floor(z / 5.2) % 2 === 0 ? V.slagGlow : V.furnaceGlow, cx, 0.115, z, 0.62, 0.05, 3.2);
          }
        }
        for (const cz of [24, -12, -44]) {
          box(V.ironDark, sx * 64.4, 0.05, cz, 3.4, 0.1, 1.15);
          box(V.furnaceGlow, cx + sx * 1.2, 0.115, cz, 1.8, 0.05, 0.4);
          pool(sx * 60.5, cz, 6.4, 0xff7a2a, 0.46, 1.9);
          halo(sx * 63.2, 0.4, cz, 0xff8a2a, 0.55);
        }
        pool(sx * 63.2, 38, 9.0, 0xff6a20, 0.4, 1.4);
        pool(sx * 63.2, -30, 9.0, 0xff6a20, 0.4, 1.4);
      }

      // --- wall flues, valves and vertical service pipes ---
      const pipeZ = [-58, -40, -26, -6, 12, 34, 50, 64];
      for (let i = 0; i < pipeZ.length; i++) {
        const sx = i % 2 === 0 ? 1 : -1;
        const z = pipeZ[i];
        cyl(V.steelBlue, sx * 68.42, 2.6, z, 0.14, 5.2);
        cyl(V.furnaceGlow, sx * 68.42, 5.2, z, 0.17, 0.24);
        for (const y of [1.2, 4.0]) box(V.ironDark, sx * 68.5, y, z, 0.3, 0.16, 0.5);
        box(V.steelDark, sx * 68.34, 2.2, z + 0.55, 0.2, 0.2, 0.9);
        add(L.torusGeo, V.containerOrange, sx * 68.18, 2.2, z + 1.0, 0.3, 0.3, 0.3, 0, Math.PI / 2, 0);
        cyl(V.ironDark, sx * 68.5, 1.3, z - 0.75, 0.22, 2.6);
        cyl(V.steelDark, sx * 68.5, 2.66, z - 0.75, 0.32, 0.2);
      }

      // --- crucibles, ingot stacks and glowing slag on the yards ---
      for (const [cx, cz] of [[-75.5, 44], [-72.2, 49], [75.5, -52], [72.6, 32]]) {
        cyl(V.brickSoot, cx, 1.2, cz, 1.6, 2.4, 0, 0, 0, true);
        add(L.coneGeo, V.furnaceGlow, cx, 2.6, cz, 1.4, 0.8, 1.4);
        halo(cx, 3.3, cz, 0xff7a2a, 0.85);
        for (let i = 0; i < 3; i++) box(V.steelDark, cx + 2.6 + i * 1.35, 0.28 + (i % 2) * 0.5, cz + 0.9, 1.2, 0.5, 0.85);
      }
      return;
    }

    if (k === 2) {
      // ===================================================================
      // OLD TOWN — GASLIGHT ECLIPSE
      // ===================================================================
      // --- wrought-iron gas lanterns on wall brackets (warm halos) ---
      const lanternZ = [-64, -48, -34, -22, -6, 2, 28, 36, 60];
      for (let i = 0; i < lanternZ.length; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const z = lanternZ[i];
        const wx = sx * 68.55;
        box(V.ironDark, wx, 3.5, z, 0.16, 0.7, 0.9);
        strut(V.ironDark, sx * 68.3, 3.2, z, sx * 67.42, 3.34, z, 0.07);
        box(V.ironDark, sx * 67.42, 3.3, z, 0.86, 0.1, 0.14);
        box(V.ironDark, sx * 67.0, 3.2, z, 0.07, 0.24, 0.07);
        box(V.ironDark, sx * 67.0, 2.66, z, 0.34, 0.1, 0.34);
        box(V.lanternGlass, sx * 67.0, 2.88, z, 0.26, 0.38, 0.26);
        for (const [ox, oz] of [[-0.16, -0.16], [-0.16, 0.16], [0.16, -0.16], [0.16, 0.16]]) {
          box(V.ironDark, sx * 67.0 + ox, 2.88, z + oz, 0.045, 0.42, 0.045);
        }
        add(L.pyramidGeo, V.ironDark, sx * 67.0, 3.22, z, 0.3, 0.24, 0.3, 0, Math.PI / 4, 0);
        add(L.sphereGeo, V.ironDark, sx * 67.0, 2.44, z, 0.07, 0.1, 0.07);
        halo(sx * 67.0, 2.9, z, 0xffc070, 0.95);
        halo(sx * 66.6, 2.9, z, 0xff9a50, 0.5);
        pool(sx * 63.2, z, 5.6, 0xffb060, 0.52, 1.9);
      }

      // --- free-standing wrought-iron gas lamp posts along both quay promenades ---
      const postDefs = [[-62, 13.1], [-34, 13.1], [-54, 0.7], [-28, 0.7], [28, 0.7], [54, 0.7], [34, 13.1], [62, 13.1]];
      for (const [lx, lz] of postDefs) {
        const dir = lx < 0 ? 1 : -1;
        box(V.ironDark, lx, 0.25, lz, 0.46, 0.5, 0.46);
        cyl(V.ironDark, lx, 2.0, lz, 0.09, 3.6);
        strut(V.ironDark, lx, 3.7, lz, lx + dir * 0.66, 3.98, lz, 0.06);
        box(V.ironDark, lx + dir * 0.78, 3.86, lz, 0.09, 0.24, 0.09);
        box(V.ironDark, lx + dir * 0.78, 3.44, lz, 0.36, 0.1, 0.36);
        box(V.lanternGlass, lx + dir * 0.78, 3.66, lz, 0.27, 0.4, 0.27);
        for (const [ox, oz] of [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]]) {
          box(V.ironDark, lx + dir * 0.78 + ox, 3.66, lz + oz, 0.045, 0.44, 0.045);
        }
        add(L.pyramidGeo, V.ironDark, lx + dir * 0.78, 4.02, lz, 0.32, 0.26, 0.32, 0, Math.PI / 4, 0);
        halo(lx + dir * 0.78, 3.66, lz, 0xffc070, 0.95);
        pool(lx + dir * 1.0, lz, 5.2, 0xffb060, 0.52, 1.9);
      }

      // --- wrought-iron gas lantern rows along both inner sidewalks ---
      const sideLamps = [[-58, -1], [-47, 1], [-35, -1], [-23, 1], [18.5, 1], [27.5, -1], [34.5, 1], [42.5, -1], [49.5, 1], [56.5, -1], [-25.5, 1], [-33.5, -1], [-39.5, 1], [-54.5, -1], [-61, 1]];
      for (const [lz, side] of sideLamps) {
        const lx = side * 15.5;
        const dir = -side;
        box(V.ironDark, lx, 0.32, lz, 0.5, 0.64, 0.5);
        box(V.ironDark, lx, 0.7, lz, 0.34, 0.16, 0.34);
        cyl(V.ironDark, lx, 2.2, lz, 0.085, 3.2);
        strut(V.ironDark, lx, 3.75, lz, lx + dir * 0.62, 4.02, lz, 0.055);
        box(V.ironDark, lx + dir * 0.74, 3.9, lz, 0.08, 0.22, 0.08);
        box(V.ironDark, lx + dir * 0.74, 3.46, lz, 0.36, 0.1, 0.36);
        box(V.lanternGlass, lx + dir * 0.74, 3.68, lz, 0.27, 0.4, 0.27);
        for (const [ox, oz] of [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]]) {
          box(V.ironDark, lx + dir * 0.74 + ox, 3.68, lz + oz, 0.045, 0.44, 0.045);
        }
        add(L.pyramidGeo, V.ironDark, lx + dir * 0.74, 4.04, lz, 0.32, 0.26, 0.32, 0, Math.PI / 4, 0);
        halo(lx + dir * 0.74, 3.68, lz, 0xffc070, 0.95);
        pool(lx + dir * 1.5, lz, 4.6, 0xffb060, 0.5, 1.8);
      }

      // --- historic gabled townhouses outside both walls ---
      const houseDefs = [
        [-80, -58, 11, 11, 15, V.brickWarm], [80, -58, 10, 11, 13, V.plaster],
        [-82, -34, 12, 12, 17, V.plaster], [81, -32, 11, 11, 16, V.brickWarm],
        [-80, -18, 10, 12, 14, V.brickWarm], [82, -16, 12, 12, 18, V.plaster],
        [-81, 20, 11, 11, 15, V.plaster], [80, 20, 10, 12, 14, V.brickWarm],
        [-82, 36, 12, 11, 18, V.brickWarm], [81, 36, 11, 11, 16, V.plaster],
        [-80, 52, 10, 12, 14, V.plaster], [82, 52, 12, 11, 17, V.brickWarm],
      ];
      for (let hi = 0; hi < houseDefs.length; hi++) {
        const [hx, hz, w, d, h, mat] = houseDefs[hi];
        const side = hx < 0 ? 1 : -1;
        const faceX = hx + side * (w * 0.5 + 0.06);
        box(mat, hx, h * 0.5, hz, w, h, d, 0, true);
        box(V.ironDark, hx, 0.5, hz, w + 0.24, 1.0, d + 0.24);
        for (const fy of [h * 0.35, h * 0.68]) box(V.timber, hx, fy, hz, w + 0.18, 0.28, d + 0.18);
        add(L.pyramidGeo, V.ironDark, hx, h + 3.4, hz, w * 0.82, 7.2, d * 0.82, 0, Math.PI / 4, 0);
        add(L.coneGeo, V.ironDark, hx, h + 7.0, hz, 0.28, 1.6, 0.28);
        box(V.brickSoot, hx + side * 1.5, h + 5.6, hz - d * 0.24, 1.2, 4.2, 1.2, 0, true);
        box(V.ironDark, hx + side * 1.5, h + 7.8, hz - d * 0.24, 1.5, 0.34, 1.5);
        const dz = hz + (hi % 2 === 0 ? -d * 0.2 : d * 0.2);
        box(V.timber, hx + side * (w * 0.28), h + 2.0, dz, 1.6, 2.2, 1.8);
        box(V.lanternGlass, faceX + side * 0.02, h + 2.1, dz, 0.06, 1.1, 1.1);
        // warm lit windows down the corridor-facing facade
        const rows = Math.max(2, Math.floor(h / 5.5));
        for (let r = 0; r < rows; r++) {
          const wy = 3.1 + r * ((h - 4.2) / Math.max(1, rows - 1));
          for (const wz of [-d * 0.28, 0, d * 0.28]) {
            if ((r + hi) % 3 === 0 && wz === 0) continue;
            box(V.ironDark, faceX + side * 0.02, wy, hz + wz, 0.12, 1.9, 1.15);
            box(V.lanternGlass, faceX + side * 0.09, wy, hz + wz, 0.05, 1.5, 0.8);
            box(V.timber, faceX + side * 0.11, wy, hz + wz, 0.05, 0.08, 1.0);
          }
        }
        // small wrought-iron balcony on the first floor
        box(V.ironDark, faceX + side * 0.3, 5.0, hz, 0.72, 0.1, d * 0.55);
        box(V.ironDark, faceX + side * 0.62, 5.5, hz, 0.07, 0.07, d * 0.55);
        for (let bz = -d * 0.26; bz <= d * 0.26 + 0.01; bz += d * 0.13) {
          box(V.ironDark, faceX + side * 0.62, 5.28, hz + bz, 0.05, 0.48, 0.05);
        }
        halo(faceX + side * 0.5, h * 0.55, hz, 0xffb070, 0.62);
        pool(hx + side * (w * 0.5 + 3.2), hz, 6.0, 0xff9a50, 0.34, 1.9);
      }

      // --- old bell tower with glowing clock faces (east side) ---
      const BT = 84;
      const BZ = -2;
      box(V.brickWarm, BT, 2.5, BZ, 6.4, 5.0, 6.4, 0, true);
      box(V.plaster, BT, 15.5, BZ, 5.0, 21.0, 5.0, 0, true);
      for (const fy of [8.0, 13.0, 18.0, 23.0]) box(V.ironDark, BT, fy, BZ, 5.5, 0.4, 5.5);
      for (const [nx, nz, ry] of [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]] ) {
        add(L.discGeo, V.ironDark, BT + nx * 2.56, 20.5, BZ + nz * 2.56, 1.5, 1.5, 1, 0, ry, 0);
        add(L.discGeo, V.lanternGlass, BT + nx * 2.62, 20.5, BZ + nz * 2.62, 1.15, 1.15, 1, 0, ry, 0);
      }
      add(L.pyramidGeo, V.ironDark, BT, 30.5, BZ, 4.6, 9.0, 4.6, 0, Math.PI / 4, 0);
      add(L.sphereGeo, V.lanternGlass, BT, 35.2, BZ, 0.32, 0.32, 0.32);
      halo(BT, 20.5, BZ, 0xffc070, 0.9);
      halo(BT, 35.4, BZ, 0xffb060, 0.7);
      return;
    }

    if (k === 3) {
      // ===================================================================
      // CIVIC MILE — AEGIS PLAZA
      // ===================================================================
      // --- polished stone paving inlays and kerb strips ---
      for (const sx of [-1, 1]) {
        box(V.civicPolish, sx * 14.4, 0.075, 42.2, 0.6, 0.05, 46.0);
        box(V.civicPolish, sx * 14.4, 0.075, -34.5, 0.6, 0.05, 61.4);
        box(V.civicPolish, sx * 16.9, 0.07, 42.2, 0.3, 0.04, 46.0);
        box(V.civicPolish, sx * 16.9, 0.07, -34.5, 0.3, 0.04, 61.4);
      }
      for (const [px, pz, pw, pd] of [[0, 27.6, 31.0, 0.28], [0, 27.6, 0.28, 4.2], [0, -33.6, 15.0, 0.26], [-8, 27.6, 0.24, 4.2], [8, 27.6, 0.24, 4.2]]) {
        box(V.civicPolish, px, 0.075, pz, pw, 0.045, pd);
      }

      // --- bright sleek holo arches framing the avenue ---
      for (let ai = 0; ai < 2; ai++) {
        const z = ai === 0 ? 38 : -6;
        for (const sx of [-1, 1]) {
          box(V.stoneLight, sx * 14.3, 0.35, z, 1.5, 0.7, 1.5, 0, true);
          box(V.stoneLight, sx * 14.3, 2.2, z, 0.72, 3.2, 0.72, 0, true);
          box(V.civicLight, sx * 14.3, 2.2, z + 0.38, 0.16, 2.6, 0.05);
          box(V.civicLight, sx * 14.3, 2.2, z - 0.38, 0.16, 2.6, 0.05);
          box(V.stoneLight, sx * 14.3, 5.4, z, 0.9, 3.2, 0.9, 0, true);
          box(V.civicGold, sx * 14.3, 4.4, z + 0.47, 0.2, 0.22, 0.06);
          box(V.civicGold, sx * 14.3, 6.4, z + 0.47, 0.2, 0.22, 0.06);
        }
        box(V.stoneLight, 0, 7.3, z, 29.5, 0.52, 0.78, 0, true);
        box(V.stoneLight, 0, 7.0, z, 26.0, 0.24, 0.6);
        box(V.civicLight, 0, 6.72, z + 0.34, 25.6, 0.12, 0.12);
        box(V.civicLight, 0, 6.72, z - 0.34, 25.6, 0.12, 0.12);
        box(V.civicGold, 0, 7.66, z, 21.5, 0.1, 0.5);
        const holo = C.holos[(ai + 3) % C.holos.length];
        box(C.dark, 0, 9.35, z, 8.4, 3.0, 0.16);
        add(A.unitPlane, holo, 0, 9.35, z + 0.1, 7.9, 2.76, 1, 0, 0, 0, false, false);
        add(A.unitPlane, holo, 0, 9.35, z - 0.1, 7.9, 2.76, 1, 0, Math.PI, 0, false, false);
        box(V.civicLight, 0, 10.74, z, 8.5, 0.12, 0.2);
        box(V.civicGold, 0, 7.96, z, 8.5, 0.12, 0.2);
        for (const sx of [-1, 1]) box(V.stoneLight, sx * 3.6, 8.5, z, 0.22, 2.9, 0.24);
        pool(0, z, 9.0, 0x6fe8ff, 0.42, 1.3);
        halo(0, 9.8, z, 0x9fe8ff, 0.9);
        halo(0, 7.6, z, 0xffe2a0, 0.62);
      }

      // --- holo rings around the rotunda + floating above the avenue ---
      const cpal = C.palettes[3];
      add(L.torusGeo, cpal.neon, 82, 26, -20, 11.5, 11.5, 11.5, 1.15, 0, 0.25);
      add(L.torusGeo, cpal.neonAlt, 82, 30, -20, 9.2, 9.2, 9.2, 1.35, 0, -0.2);
      add(L.torusGeo, cpal.neonWarm, 82, 34, -20, 6.8, 6.8, 6.8, 1.55, 0, 0.35);
      halo(82, 27, -20, pal.main, 0.8);
      halo(82, 33, -20, pal.alt, 0.75);
      const ringDefs = [
        [0, 19.5, 22, 4.6, cpal.neon, pal.main], [0, 22.0, 22, 3.2, cpal.neonAlt, pal.alt],
        [0, 20.5, -2, 5.2, cpal.neon, pal.main], [0, 24.2, 30, 3.4, cpal.neonWarm, pal.warm],
      ];
      for (const [rx, ry, rz, rs, rm, col] of ringDefs) {
        add(L.torusGeo, rm, rx, ry, rz, rs, rs, rs, Math.PI / 2, 0, 0);
        halo(rx, ry, rz, col, 0.75);
        halo(rx, ry - 0.4, rz, col, 0.45);
      }

      // --- advertising monoliths beyond the walls ---
      const monolithZ = [-56, -40, -18, 24, 44, 60];
      for (let i = 0; i < monolithZ.length; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const x = sx * (74.5 + (i % 3) * 1.6);
        const z = monolithZ[i];
        const H = 12 + (i % 3) * 2.4;
        box(V.stoneLight, x, 0.35, z, 4.4, 0.7, 2.2, 0, true);
        box(V.stoneLight, x, H * 0.5 + 0.7, z, 1.1, H - 0.7, 4.0, 0, true);
        box(V.civicPolish, x, H * 0.5 + 0.7, z, 1.24, H - 1.0, 4.14);
        box(C.dark, x - sx * 0.66, H * 0.56, z, 0.12, H * 0.68, 3.1);
        add(A.unitPlane, C.holos[(i + 5) % C.holos.length], x - sx * 0.74, H * 0.56, z, 3.0, H * 0.66, 1, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0, false, false);
        add(A.unitPlane, C.holos[(i + 2) % C.holos.length], x + sx * 0.66, H * 0.56, z, 3.0, H * 0.66, 1, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0, false, false);
        box(V.civicGold, x, H + 0.82, z, 1.5, 0.18, 4.3);
        box(V.civicLight, x, H - 0.1, z, 1.26, 0.14, 4.2);
        box(V.civicLight, x - sx * 0.6, H * 0.5, z + 2.03, 0.14, H * 0.86, 0.08);
        box(V.civicLight, x - sx * 0.6, H * 0.5, z - 2.03, 0.14, H * 0.86, 0.08);
        box(C.chrome, x, H + 1.6, z, 0.14, 1.5, 0.14);
        box(V.civicLight, x, H + 2.4, z, 0.26, 0.26, 0.26);
        halo(x - sx * 0.9, H * 0.62, z, pal.main, 0.82);
        halo(x, H + 2.6, z, pal.warm, 0.7);
      }

      // --- glass civic towers with white stone fins and halo crowns ---
      const towerDefs = [[-86, -50, 10, 10, 44], [86, -40, 11, 11, 48], [-87, -6, 10, 10, 40], [87, 30, 12, 11, 46]];
      for (const [tx, tz, tw, td, th] of towerDefs) {
        box(V.glassTower, tx, th * 0.5, tz, tw, th, td, 0, true);
        box(V.stoneLight, tx, 1.2, tz, tw + 1.6, 2.4, td + 1.6, 0, true);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            box(V.stoneLight, tx + sx * (tw * 0.5), th * 0.5, tz + sz * (td * 0.5), 0.9, th, 0.9, 0, true);
          }
        }
        const tiers = Math.floor(th / 9);
        for (let i = 1; i < tiers; i++) box(V.stoneLight, tx, (th / tiers) * i, tz, tw + 0.4, 0.5, td + 0.4);
        box(V.stoneLight, tx, th + 0.5, tz, tw + 1.0, 1.0, td + 1.0);
        box(V.glassTower, tx, th + 3.0, tz, tw * 0.6, 4.2, td * 0.6);
        box(V.stoneLight, tx, th + 5.4, tz, tw * 0.66, 0.6, td * 0.66);
        box(V.civicLight, tx, th + 6.0, tz, tw * 0.5, 0.3, td * 0.5);
        box(V.civicLight, tx, th * 0.82, tz + td * 0.5 + 0.06, tw * 0.8, 0.36, 0.1);
        box(V.civicGold, tx, th * 0.45, tz + td * 0.5 + 0.06, tw * 0.8, 0.3, 0.1);
        add(L.torusGeo, cpal.neon, tx, th + 8.4, tz, 4.2, 4.2, 4.2, Math.PI / 2, 0, 0);
        box(V.civicGold, tx, th + 11.0, tz, 0.2, 4.4, 0.2);
        halo(tx, th + 9.4, tz, pal.main, 0.85);
        halo(tx, th + 13.4, tz, pal.warm, 0.8);
      }

      // --- security searchlights on the wall tops with additive cones ---
      for (const [hx, hz, tx, tz] of [[-68.3, -42, -44, -44], [68.3, -16, 44, -18], [-68.3, 24, -44, 26], [68.3, 48, 44, 50]]) {
        const s = Math.sign(tx);
        box(V.steelDark, hx, 4.6, hz, 0.3, 4.2, 0.3, 0, true);
        box(V.stoneLight, hx, 2.8, hz, 0.9, 0.6, 0.9);
        box(V.steelDark, hx, 6.85, hz, 0.9, 0.5, 0.7);
        box(V.steelDark, hx + s * 0.42, 6.7, hz, 0.36, 0.36, 0.36);
        box(V.civicLight, hx + s * 0.62, 6.7, hz, 0.1, 0.26, 0.26);
        halo(hx + s * 0.7, 6.7, hz, 0xdff6ff, 1.0);
        const headX = hx + s * 0.62;
        const headY = 6.7;
        const dx = tx - headX;
        const dy = 0.25 - headY;
        const dz = tz - hz;
        const len = Math.hypot(dx, dy, dz);
        const cone = new THREE.Mesh(A.vibeGeo.spotCone, FX.spotlight);
        cone.position.set((headX + tx) * 0.5, (headY + 0.25) * 0.5, (hz + tz) * 0.5);
        _axis.set(-dx / len, -dy / len, -dz / len);
        cone.quaternion.setFromUnitVectors(_upVec, _axis);
        cone.scale.set(3.4, len, 3.4);
        cone.frustumCulled = false;
        g.add(cone);
        pool(tx, tz, 7.5, 0xbfeaff, 0.42, 1.3);
      }

      // --- neat planter rows and clipped hedges on the south mall ---
      for (const hx of [-8.2, 0, 8.2]) {
        box(V.stoneLight, hx, 0.42, 27.6, 2.5, 0.84, 0.9, 0, true);
        box(V.stoneLight, hx, 0.87, 27.6, 2.34, 0.08, 0.76);
        box(D.mat.greenB, hx, 1.18, 27.6, 2.1, 0.56, 0.62);
        add(L.sphereGeo, D.mat.greenA, hx - 1.4, 0.95, 27.6, 0.34, 0.34, 0.34);
        add(L.sphereGeo, D.mat.greenB, hx + 1.4, 0.95, 27.6, 0.34, 0.34, 0.34);
      }

      // --- sleek holo banners mounted on the corridor walls ---
      const bannerZ = [-62, -48, -30, -4, 14, 30, 44, 62];
      for (let i = 0; i < bannerZ.length; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const z = bannerZ[i];
        box(V.stoneLight, sx * 68.56, 5.1, z, 0.18, 5.6, 2.3);
        add(A.unitPlane, C.holoTowers[3], sx * 68.44, 5.1, z, 1.7, 4.9, 1, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0, false, false);
        box(V.civicLight, sx * 68.36, 7.95, z, 0.1, 0.12, 2.4);
        box(V.civicGold, sx * 68.36, 2.25, z, 0.1, 0.12, 2.4);
        halo(sx * 67.8, 5.2, z, pal.main, 0.62);
      }
      return;
    }

    // THE CORE — REACTOR STORM (dedicated megastructure builder)
    this._buildCoreReactor(g, k);
  }

  /**
   * THE CORE — REACTOR STORM megastructure pass: citadel reactor rings and
   * containment column around the extraction compound, reactor corner pylons
   * with energy beams, three armored Core gates framing the avenue, kerb
   * conduits, glowing chevrons, reactor wall vents, titan pylons outside the
   * walls with overhead conduits, floating holo arcs and the far skyline's
   * titan spire + twin mega halos. Additive pieces register in `this.coreFx`
   * for pulsing/rotation; opaque structure merges in the static pass.
   */
  _buildCoreReactor(g, k) {
    const A = this.assets;
    const V = A.vibe;
    const L = A.landmark;
    const C = A.cyber;
    const FX = A.vibeFx;
    const S = A.street;
    const pal = C.palettes[4];

    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, cast = false, recv = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = recv;
      g.add(m);
      return m;
    };
    const box = (mat, x, y, z, w, h, d, ry = 0, cast = false, rz = 0) =>
      add(A.unitBox, mat, x, y, z, w, h, d, 0, ry, rz, cast, true);
    const cyl = (mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0, cast = false) =>
      add(L.cylGeo, mat, x, y, z, r, h, r, rx, ry, rz, cast, true);
    const halo = (x, y, z, color, gain = 0.8) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: z - k * CHUNK_LEN, color, gain });
    };
    const pool = (x, z, r, color, alpha = 0.42, elong = 1.8) => {
      if (this._nightGlow) this._nightGlow.pools.push({ x, y: 0.044, z: z - k * CHUNK_LEN, r, elong, color, alpha });
    };
    const strut = (mat, x1, y1, z1, x2, y2, z2, r = 0.14, geo = L.cylGeo) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.001) return null;
      const m = new THREE.Mesh(geo, mat);
      m.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
      _axis.set(dx / len, dy / len, dz / len);
      m.quaternion.setFromUnitVectors(_upVec, _axis);
      m.scale.set(r, len, r);
      m.castShadow = false;
      m.receiveShadow = false;
      g.add(m);
      return m;
    };

    const fx = {
      stats: { rings: 0, arcs: 0, gates: 0, pylons: 0, beams: 0, columns: 0, wallVents: 0, conduits: 0 },
      spin: [],
      pulse: [],
      glowMats: [],
      attached: [],
    };
    const attachFx = (m) => {
      if (!m) return m;
      m.frustumCulled = false;
      fx.attached.push(m);
      return m;
    };
    const spin = (m, axis, speed) => {
      fx.spin.push({ mesh: m, axis, speed });
      return m;
    };

    const CX = 0;
    const CZ = TARGET.localZ; // extraction compound centre

    // ---- 1. reactor megastructure rings around the compound ---------------
    const ringSpecs = [
      { x: -2.4, y: 25.0, r: 12.6, rx: 1.12, rz: 0.3, speed: 0.14, fxMat: FX.coreShock, structure: V.coreSteel, trim: V.coreRed },
      { x: -2.4, y: 25.0, r: 10.0, rx: 1.28, rz: -0.34, speed: -0.19, fxMat: FX.coreBeam, structure: V.corePlate, trim: V.coreCyan },
      { x: -2.4, y: 14.5, r: 8.2, rx: 1.55, rz: 0.14, speed: 0.24, fxMat: FX.coreBeamRed, structure: V.coreSteel, trim: V.coreRed },
    ];
    for (let i = 0; i < ringSpecs.length; i++) {
      const rs = ringSpecs[i];
      add(L.torusGeo, rs.structure, rs.x, rs.y, CZ, rs.r, rs.r, rs.r, rs.rx, 0, rs.rz, true);
      add(A.vibeGeo.ringThin, rs.trim, rs.x, rs.y, CZ, rs.r + 1.4, rs.r + 1.4, rs.r + 1.4, rs.rx, 0, rs.rz);
      // clamp nodes seated on the structural ring (rotated with it)
      for (let ci = 0; ci < 4; ci++) {
        const ca = (ci / 4) * Math.PI * 2 + 0.4;
        const lx = Math.cos(ca) * rs.r;
        const ly = Math.sin(ca) * rs.r;
        const x1 = lx * Math.cos(rs.rz) - ly * Math.sin(rs.rz);
        const y1 = lx * Math.sin(rs.rz) + ly * Math.cos(rs.rz);
        const ny = rs.y + y1 * Math.cos(rs.rx);
        const nz = CZ + y1 * Math.sin(rs.rx);
        box(ci % 2 === 0 ? V.coreRed : V.coreCyan, rs.x + x1, ny, nz, 1.3, 1.3, 1.3, 0, true, rs.rz);
      }
      const glow = new THREE.Mesh(A.vibeGeo.ringThin, rs.fxMat);
      glow.position.set(rs.x, rs.y, CZ);
      glow.rotation.set(rs.rx, 0, rs.rz);
      glow.scale.setScalar(rs.r + 0.7);
      glow.name = 'core-reactor-ring';
      g.add(glow);
      attachFx(spin(glow, 'y', rs.speed));
      fx.stats.rings++;
      halo(rs.x, rs.y + rs.r * 0.5, CZ, rs.fxMat === FX.coreBeam ? pal.alt : pal.main, 0.95);
      halo(rs.x - rs.r * 0.7, rs.y, CZ, pal.main, 0.78);
    }

    // ---- 2. suspended containment column over the extraction beacon --------
    const colOuter = new THREE.Mesh(A.vibeGeo.beamCyl, FX.coreBeamRed);
    colOuter.position.set(CX, 26, CZ);
    colOuter.scale.set(5.6, 52, 5.6);
    colOuter.name = 'core-energy-column';
    g.add(colOuter);
    attachFx(colOuter);
    const colInner = new THREE.Mesh(A.vibeGeo.beamCyl, FX.coreBeam);
    colInner.position.set(CX, 30, CZ);
    colInner.scale.set(3.4, 60, 3.4);
    g.add(colInner);
    attachFx(colInner);
    fx.stats.columns += 2;
    for (let i = 0; i < 4; i++) {
      const y = 9 + i * 7.4;
      const r = 4.6 + (i % 2) * 1.5;
      const band = new THREE.Mesh(A.vibeGeo.ringThin, i % 2 === 0 ? FX.coreArc : FX.coreShock);
      band.position.set(CX, y, CZ);
      band.rotation.set(Math.PI / 2 + 0.12, i * 0.9, 0.08);
      band.scale.setScalar(r);
      g.add(band);
      attachFx(spin(band, 'y', i % 2 === 0 ? 0.72 : -0.58));
      fx.stats.rings++;
    }
    // twin containment conduit masts in the empty gaps flanking the yard
    for (const sx of [-1, 1]) {
      const px = sx * 8;
      box(V.corePlate, px, 0.8, CZ, 1.3, 1.6, 1.3, 0, true);
      box(V.coreSteel, px, 9.5, CZ, 0.6, 17.4, 0.6, 0, true);
      box(sx < 0 ? V.coreRed : V.coreCyan, px, 10.5, CZ + 0.34, 0.24, 14.5, 0.08);
      box(sx < 0 ? V.coreRed : V.coreCyan, px, 10.5, CZ - 0.34, 0.24, 14.5, 0.08);
      for (const fy of [4.5, 9.5, 14.5]) box(V.corePlate, px, fy, CZ, 1.15, 0.4, 1.15);
      add(L.torusGeo, sx < 0 ? V.coreCyan : V.coreRed, px, 17.6, CZ, 1.1, 1.1, 1.1, Math.PI / 2, 0, 0);
      add(L.sphereGeo, V.coreWhite, px, 19.0, CZ, 0.34, 0.34, 0.34);
      halo(px, 19.5, CZ, sx < 0 ? pal.alt : pal.main, 0.8);
    }

    // ---- 3. reactor corner pylons + arcing energy beams --------------------
    const reactorPylon = (px, pz, h) => {
      box(V.coreSteel, px, 0.7, pz, 3.2, 1.4, 3.2, 0, true);
      box(V.corePlate, px, 2.05, pz, 2.2, 1.3, 2.2, 0, true);
      box(V.coreSteel, px, h * 0.5, pz, 1.5, h, 1.5, 0, true);
      box(V.corePlate, px, h * 0.5, pz, 1.9, h * 0.22, 1.9);
      for (const fy of [0.3, 0.54, 0.76]) box(fy < 0.5 ? V.coreRed : V.coreCyan, px, h * fy, pz, 1.66, 0.24, 1.66);
      box(V.coreRed, px, h * 0.5, pz + 0.82, 0.2, h * 0.84, 0.1);
      box(V.coreCyan, px + 0.82, h * 0.5, pz, 0.1, h * 0.84, 0.2);
      box(V.corePlate, px, h * 0.94, pz, 2.5, 0.5, 2.5);
      add(L.coneGeo, V.coreSteel, px, h + 1.5, pz, 1.2, 3.0, 1.2, 0, Math.PI / 4, 0);
      add(L.torusGeo, V.coreCyan, px, h * 0.87, pz, 2.1, 2.1, 2.1, Math.PI / 2, 0, 0);
      add(L.sphereGeo, V.coreWhite, px, h + 3.3, pz, 0.42, 0.42, 0.42);
      halo(px, h + 3.6, pz, pal.main, 0.92);
      halo(px, h * 0.6, pz, pal.alt, 0.72);
      const beam = strut(FX.coreBeam, px, h * 0.9, pz, CX, 14.5, CZ, 0.24, A.vibeGeo.beamCyl);
      attachFx(beam);
      fx.stats.beams++;
      fx.stats.pylons++;
    };
    reactorPylon(-13.2, -47.4, 17);
    reactorPylon(13.2, -47.4, 17);
    reactorPylon(-13.2, -67.2, 18);
    reactorPylon(13.2, -67.2, 18);

    // ---- 4. armored Core gates framing the avenue ---------------------------
    const gateZ = [40, 14, -36];
    for (let gi = 0; gi < gateZ.length; gi++) {
      const z = gateZ[gi];
      for (const sx of [-1, 1]) {
        box(V.coreSteel, sx * 14.7, 0.8, z, 2.6, 1.6, 2.8, 0, true);
        box(V.corePlate, sx * 14.7, 2.1, z, 2.0, 1.2, 2.2);
        for (let seg = 0; seg < 4; seg++) {
          box(seg % 2 === 0 ? V.coreSteel : V.corePlate, sx * 14.7, 3.4 + seg * 2.1, z, 1.55, 2.0, 1.75, 0, true);
          box(seg % 2 === 0 ? V.coreRed : V.coreCyan, sx * 14.7, 3.4 + seg * 2.1, z + 0.9, 0.2, 1.5, 0.08);
          box(seg % 2 === 0 ? V.coreCyanDim : V.coreRedDim, sx * 14.7 - sx * 0.8, 3.4 + seg * 2.1, z, 0.08, 1.6, 0.9);
        }
        box(V.corePlate, sx * 14.7, 11.9, z, 2.1, 0.7, 2.3, 0, true);
        strut(V.coreSteel, sx * 16.6, 0.5, z, sx * 15.4, 6.4, z, 0.34);
        strut(V.coreSteel, sx * 12.8, 0.5, z, sx * 14.0, 6.4, z, 0.34);
        strut(V.corePlate, sx * 16.2, 8.6, z, sx * 15.4, 11.4, z, 0.26);
        halo(sx * 14.7, 12.4, z, sx < 0 ? pal.main : pal.alt, 0.8);
        pool(sx * 12.4, z, 5.2, sx < 0 ? pal.main : pal.alt, 0.4, 1.6);
      }
      // crossbeam truss + central reactor node + district sign
      box(V.coreSteel, 0, 12.5, z, 31.0, 0.8, 1.5, 0, true);
      box(V.corePlate, 0, 13.35, z, 27.0, 0.7, 1.1);
      box(V.coreRed, 0, 12.94, z + 0.78, 29.0, 0.16, 0.12);
      box(V.coreCyan, 0, 12.94, z - 0.78, 29.0, 0.16, 0.12);
      box(V.coreCyan, 0, 11.76, z + 0.7, 27.6, 0.12, 0.1);
      box(V.coreRed, 0, 11.76, z - 0.7, 27.6, 0.12, 0.1);
      box(V.corePlate, 0, 13.6, z, 4.4, 3.0, 1.9, 0, true);
      add(L.torusGeo, V.coreCyan, 0, 13.6, z + 1.0, 1.9, 1.9, 1.9, 0, 0, 0);
      add(L.sphereGeo, V.coreWhite, 0, 13.6, z + 1.0, 0.62, 0.62, 0.62);
      box(V.coreRed, 0, 15.32, z, 3.6, 0.3, 1.9);
      box(C.dark, 0, 10.6, z, 8.8, 2.5, 0.34, 0, true);
      add(A.unitPlane, S.signMats[4], 0, 10.6, z + 0.19, 8.2, 2.05, 1, 0, 0, 0, false, false);
      add(A.unitPlane, S.signMats[4], 0, 10.6, z - 0.19, 8.2, 2.05, 1, 0, Math.PI, 0, false, false);
      for (const sx of [-1, 1]) box(V.coreCyan, sx * 4.25, 10.6, z, 0.14, 2.6, 0.54);
      // horizontal energy beam under the truss (pulses with the reactor)
      const gateBeam = new THREE.Mesh(A.vibeGeo.beamCyl, gi === 1 ? FX.coreBeamRed : FX.coreBeam);
      gateBeam.position.set(0, 11.55, z);
      gateBeam.rotation.z = Math.PI / 2;
      gateBeam.scale.set(0.55, 28.6, 0.55);
      gateBeam.name = 'core-gate';
      g.add(gateBeam);
      attachFx(gateBeam);
      fx.stats.beams++;
      fx.stats.gates++;
      pool(0, z, 10.0, pal.main, 0.4, 1.25);
      halo(0, 13.6, z, pal.alt, 0.95);
      halo(0, 11.2, z, pal.main, 0.8);
    }

    // ---- 5. avenue energy conduits, kerb nodes + citadel chevrons ----------
    for (const sx of [-1, 1]) {
      box(V.coreCyanDim, sx * 13.9, 0.075, 40, 0.24, 0.09, 52.0);
      box(V.coreCyanDim, sx * 13.9, 0.075, -32, 0.24, 0.09, 68.0);
      box(V.coreRedDim, sx * 12.9, 0.06, 40, 0.14, 0.06, 52.0);
      box(V.coreRedDim, sx * 12.9, 0.06, -32, 0.14, 0.06, 68.0);
      for (let z = -64; z <= 64; z += 11) {
        if (z > 2 && z < 12) continue;
        box(z % 22 === 0 ? V.coreRed : V.coreCyan, sx * 13.9, 0.1, z, 0.5, 0.1, 1.1);
        halo(sx * 13.9, 0.35, z, z % 22 === 0 ? pal.main : pal.alt, 0.55);
        fx.stats.conduits++;
      }
    }
    for (let z = -37.5; z >= -43; z -= 1.9) {
      const mat = z > -41 ? V.coreCyan : V.coreRed;
      for (const sx of [-1, 1]) box(mat, sx * 2.4, 0.05, z, 3.4, 0.05, 0.32, 0, false, sx * 0.5);
      pool(0, z, 6.2, 0xff2e5e, 0.34, 1.2);
    }

    // ---- 6. reactor vents and armored panels on both corridor walls --------
    const wallZ = [-64, -50, -36, -24, -10, 2, 26, 38, 54, 62];
    for (let i = 0; i < wallZ.length; i++) {
      const sx = i % 2 === 0 ? -1 : 1;
      const z = wallZ[i];
      if (i % 2 === 0) {
        cyl(V.corePlate, sx * 68.5, 2.4, z, 1.35, 0.24, 0, 0, Math.PI / 2);
        add(L.torusGeo, i % 4 === 0 ? V.coreRed : V.coreCyan, sx * 68.36, 2.4, z, 1.05, 1.05, 1.05, 0, Math.PI / 2, 0);
        add(L.sphereGeo, V.coreSteel, sx * 68.32, 2.4, z, 0.55, 0.55, 0.5);
        cyl(V.coreSteel, sx * 68.56, 1.1, z - 1.75, 0.24, 2.2);
        cyl(V.corePlate, sx * 68.56, 2.32, z - 1.75, 0.34, 0.3);
        box(i % 4 === 0 ? V.coreRed : V.coreCyan, sx * 68.46, 4.3, z, 0.12, 0.18, 2.8);
        halo(sx * 67.9, 2.4, z, i % 4 === 0 ? pal.main : pal.alt, 0.85);
        pool(sx * 63.0, z, 5.8, i % 4 === 0 ? pal.main : pal.alt, 0.42, 1.9);
        fx.stats.wallVents++;
      } else {
        box(V.coreSteel, sx * 68.55, 1.7, z, 0.36, 3.0, 3.4);
        box(V.corePlate, sx * 68.32, 1.7, z, 0.18, 2.4, 2.8);
        box(i % 4 === 1 ? V.coreRed : V.coreCyan, sx * 68.2, 1.7, z, 0.08, 1.7, 0.3);
        for (const oz of [-1.1, 1.1]) box(V.corePlate, sx * 68.18, 1.7, z + oz, 0.14, 2.5, 0.2);
        box(V.coreSteel, sx * 68.4, 3.6, z, 0.5, 0.3, 3.8);
        cyl(V.corePlate, sx * 68.42, 4.9, z, 0.16, 2.4);
        cyl(i % 4 === 1 ? V.coreRed : V.coreCyan, sx * 68.42, 6.05, z, 0.2, 0.22);
        halo(sx * 67.9, 1.9, z, i % 4 === 1 ? pal.main : pal.alt, 0.72);
        pool(sx * 63.0, z, 5.4, i % 4 === 1 ? pal.main : pal.alt, 0.38, 1.9);
      }
    }

    // ---- 7. titan pylons outside the walls + overhead energy conduits ------
    const titanZ = [-58, -30, -4, 26, 54];
    for (const sx of [-1, 1]) {
      let prev = null;
      for (let i = 0; i < titanZ.length; i++) {
        const z = titanZ[i];
        const x = sx * (ARENA.wall + 2.5);
        const H = 27 + (i % 2) * 6;
        box(V.coreSteel, x, 1.4, z, 4.0, 2.8, 4.0, 0, true);
        box(V.corePlate, x, 3.8, z, 3.0, 1.8, 3.0, 0, true);
        box(V.coreSteel, x, H * 0.5, z, 2.1, H, 2.1, 0, true);
        for (const fy of [0.24, 0.44, 0.64, 0.84]) box(fy < 0.5 ? V.coreRed : V.coreCyan, x, H * fy, z, 2.34, 0.34, 2.34);
        strut(V.corePlate, x + sx * 2.3, 2.0, z, x + sx * 1.0, H * 0.45, z, 0.3);
        strut(V.corePlate, x - sx * 2.3, 2.0, z, x - sx * 1.0, H * 0.45, z, 0.3);
        box(V.coreSteel, x, H * 0.92, z, 3.6, 0.8, 3.6);
        box(V.coreRed, x - sx * 1.86, H * 0.92, z, 0.12, 2.4, 2.8);
        add(L.torusGeo, V.coreCyan, x, H + 1.4, z, 3.0, 3.0, 3.0, Math.PI / 2, 0, 0);
        add(L.torusGeo, V.coreRed, x, H + 1.4, z, 2.1, 2.1, 2.1, 0, 0, 0.4);
        add(L.coneGeo, V.coreSteel, x, H + 4.2, z, 1.5, 4.0, 1.5, 0, Math.PI / 4, 0);
        add(L.sphereGeo, V.coreWhite, x, H + 6.6, z, 0.46, 0.46, 0.46);
        halo(x, H + 6.9, z, pal.main, 0.95);
        halo(x, H + 1.4, z, pal.alt, 0.8);
        fx.stats.pylons++;
        // sky-reaching energy column on two pylons per side
        if (i === 1 || i === 3) {
          const up = new THREE.Mesh(A.vibeGeo.beamCyl, FX.coreArc);
          up.position.set(x, H + 20, z);
          up.scale.set(0.3, 26, 0.3);
          up.name = 'core-energy-column';
          g.add(up);
          attachFx(up);
          fx.stats.columns++;
        }
        if (prev) {
          const zc = (prev.z + z) * 0.5;
          const len = Math.abs(z - prev.z);
          box(V.coreRedDim, x, prev.H * 0.98 - 1.6, zc, 0.34, 0.34, len);
          box(V.coreCyan, x, prev.H * 0.98 - 1.6, zc, 0.14, 0.14, len * 0.86);
          const arc = new THREE.Mesh(A.vibeGeo.beamCyl, FX.coreArc);
          arc.position.set(x, prev.H * 0.98 - 6.2, zc);
          arc.rotation.x = Math.PI / 2;
          arc.scale.set(0.26, len, 0.26);
          g.add(arc);
          attachFx(arc);
          fx.stats.beams++;
        }
        prev = { z, H };
      }
    }

    // ---- 8. floating holo arcs sweeping above the avenue --------------------
    const arcDefs = [
      { z: 34, y: 25.0, r: 8.8, rx: 0.62, rz: 0.3, ry: 0.2, mat: FX.holoArc, speed: 0.26 },
      { z: 21, y: 27.5, r: 7.2, rx: 1.08, rz: -0.38, ry: 0.7, mat: FX.coreArc, speed: -0.32 },
      { z: -4, y: 26.0, r: 9.4, rx: 0.52, rz: 0.52, ry: 1.3, mat: FX.coreShock, speed: 0.24 },
      { z: -46, y: 31.0, r: 11.2, rx: 0.92, rz: -0.3, ry: 0.4, mat: FX.holoArc, speed: -0.28 },
    ];
    for (const ad of arcDefs) {
      const arc = new THREE.Mesh(A.vibeGeo.arc, ad.mat);
      arc.position.set(0, ad.y, ad.z);
      arc.rotation.set(ad.rx, ad.ry, ad.rz);
      arc.scale.setScalar(ad.r);
      arc.name = 'core-holo-arc';
      g.add(arc);
      attachFx(spin(arc, 'y', ad.speed));
      fx.stats.arcs++;
      halo(0, ad.y + ad.r * 0.35, ad.z, pal.alt, 0.72);
    }

    // ---- 9. far skyline: titan spire flankers + twin mega halos ------------
    for (const sx of [-1, 1]) {
      const tx = sx * 48;
      const tz = -150;
      box(V.coreSteel, tx, 20, tz, 14, 40, 14, 0, true);
      box(V.corePlate, tx, 48, tz, 11, 20, 11, 0, true);
      box(V.coreSteel, tx, 68, tz, 7, 22, 7);
      box(sx < 0 ? V.coreRed : V.coreCyan, tx, 40.5, tz + 7.1, 12, 1.4, 0.4);
      box(sx < 0 ? V.coreCyan : V.coreRed, tx, 58.5, tz + 5.6, 9, 1.2, 0.4);
      add(L.torusGeo, sx < 0 ? V.coreRed : V.coreCyan, tx, 82, tz, 10.5, 10.5, 10.5, Math.PI / 2, 0, 0);
      add(L.torusGeo, V.coreCyan, tx, 82, tz, 7.0, 7.0, 7.0, 0, 0, 0.3);
      add(L.coneGeo, V.coreSteel, tx, 96, tz, 4.5, 14, 4.5, 0, Math.PI / 4, 0);
      add(L.sphereGeo, V.coreWhite, tx, 104, tz, 1.2, 1.2, 1.2);
      strut(V.corePlate, tx - sx * 10, 24, tz, tx - sx * 3.5, 56, tz, 0.9);
      halo(tx, 84, tz, sx < 0 ? pal.main : pal.alt, 0.9);
      halo(tx, 105, tz, pal.alt, 0.85);
      const cond = strut(FX.coreArc, tx - sx * 4, 80, tz, sx * 10, 74, tz, 0.45, A.vibeGeo.beamCyl);
      attachFx(cond);
      fx.stats.beams++;
      fx.stats.pylons++;
    }
    const megaHalos = [
      [0, 76, -150, 36, 1.12, 0.22, V.coreSteel, FX.coreShock, 0.1],
      [0, 99, -150, 26, 1.34, -0.28, V.corePlate, FX.coreBeam, -0.14],
    ];
    for (const [hx, hy, hz, hr, rx, rz, sm, fm, sp] of megaHalos) {
      add(L.torusGeo, sm, hx, hy, hz, hr, hr, hr, rx, 0, rz, true);
      add(A.vibeGeo.ringThin, hx < 0 ? V.coreRed : V.coreCyan, hx, hy, hz, hr + 2.2, hr + 2.2, hr + 2.2, rx, 0, rz);
      const glow = new THREE.Mesh(A.vibeGeo.ringThin, fm);
      glow.position.set(hx, hy, hz);
      glow.rotation.set(rx, 0, rz);
      glow.scale.setScalar(hr + 1.1);
      g.add(glow);
      attachFx(spin(glow, 'y', sp));
      fx.stats.rings += 2;
      halo(hx, hy + hr * 0.4, hz, pal.main, 0.9);
      halo(hx - hr * 0.6, hy, hz, pal.alt, 0.8);
    }

    fx.pulse.push(
      { mat: FX.coreBeam, base: 0.2 },
      { mat: FX.coreBeamRed, base: 0.24 },
      { mat: FX.coreShock, base: 0.48 },
      { mat: FX.coreArc, base: 0.42 },
    );
    fx.glowMats.push(
      { mat: V.coreRed, base: V.coreRed.color.clone() },
      { mat: V.coreCyan, base: V.coreCyan.color.clone() },
    );
    this.coreFx = fx;
  }

  /**
   * Static street and skyline dressing: furniture, cafe terraces, planters,
   * puddles, storefront awnings, fire escapes, cables and utility details.
   * Ground-fixed items are pooled into one InstancedMesh per geometry/material;
   * building-attached items become per-detail groups (userData.noMerge) whose
   * support blocks are resolved on chunk load so they can be dropped on demand.
   */
  _buildChunkDressing(g, k) {
    const A = this.assets;
    const D = A.dress;
    const rand = mulberry32(7741 + k * 619);
    const group = new THREE.Group();
    group.name = `street-dressing-${k}`;
    g.add(group);

    const buckets = new Map();
    const attachments = [];
    const detailNoShadow = new Set(['puddle', 'graffiti', 'signA', 'signB', 'glow']);
    let detail = null;

    const push = (geoKey, matKey, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      if (detail) {
        detail.items.push([geoKey, matKey, x, y, z, sx, sy, sz, rx, ry, rz]);
        return;
      }
      const key = `${geoKey}|${matKey}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push([x, y, z, sx, sy, sz, rx, ry, rz]);
    };

    // ---- support-dependent attachments ---------------------------------
    // Building-attached details (storefront signs/awnings, wall pipes and
    // vents, rooftop ACs, fire escapes, graffiti, hanging cables) live in
    // their own small groups so they can be hidden and broken away when the
    // destructible blocks that hold them are destroyed. Each detail records
    // probe points on its supporting blocks; chunk loads resolve these to
    // concrete block keys and register them in this._attachmentIndex.
    const beginDetail = (type, opts = {}) => {
      detail = {
        type,
        rule: opts.rule || 'any',
        debrisCount: opts.debrisCount || 5,
        items: [],
        probes: [],
        linePts: null,
      };
    };
    const addProbe = (x, y, z) => {
      if (detail) detail.probes.push([x, y, z]);
    };
    const addFaceProbes = (face, x, y, z, w, yLevels = null) => {
      if (!detail) return;
      const along = w ? [-0.3 * w, 0, 0.3 * w] : [0];
      const levels = yLevels || [y];
      for (const yy of levels) {
        for (const o of along) {
          if (face === 'S') addProbe(x + o, yy, z - 0.15);
          else if (face === 'N') addProbe(x + o, yy, z + 0.15);
          else if (face === 'E') addProbe(x - 0.15, yy, z + o);
          else addProbe(x + 0.15, yy, z + o);
        }
      }
    };
    const endDetail = () => {
      const d = detail;
      detail = null;
      if (!d) return;
      const attGroup = new THREE.Group();
      attGroup.name = `attach-${d.type}`;
      attGroup.userData.noMerge = true;
      const matBuckets = new Map();
      const palette = [];
      const totalBox = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
      for (const it of d.items) {
        const [geoKey, matKey, x, y, z, sx, sy, sz, rx, ry, rz] = it;
        const geo = D.geo[geoKey];
        if (!geo) continue;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const mat = D.mat[matKey] || D.mat.dark;
        _dressEuler.set(rx, ry, rz);
        _dressQuat.setFromEuler(_dressEuler);
        _dressPos.set(x, y, z);
        _dressScale.set(sx, sy, sz);
        _dressMatrix.compose(_dressPos, _dressQuat, _dressScale);
        const bb = geo.boundingBox;
        for (let cx = 0; cx < 2; cx++) {
          for (let cy = 0; cy < 2; cy++) {
            for (let cz = 0; cz < 2; cz++) {
              _dressCorner.set(cx ? bb.max.x : bb.min.x, cy ? bb.max.y : bb.min.y, cz ? bb.max.z : bb.min.z).applyMatrix4(_dressMatrix);
              if (_dressCorner.x < totalBox[0]) totalBox[0] = _dressCorner.x;
              if (_dressCorner.x > totalBox[1]) totalBox[1] = _dressCorner.x;
              if (_dressCorner.y < totalBox[2]) totalBox[2] = _dressCorner.y;
              if (_dressCorner.y > totalBox[3]) totalBox[3] = _dressCorner.y;
              if (_dressCorner.z < totalBox[4]) totalBox[4] = _dressCorner.z;
              if (_dressCorner.z > totalBox[5]) totalBox[5] = _dressCorner.z;
            }
          }
        }
        let bucket = matBuckets.get(matKey);
        if (!bucket) {
          bucket = { mat, parts: [] };
          matBuckets.set(matKey, bucket);
        }
        const part = geo.index ? geo.toNonIndexed() : geo.clone();
        part.applyMatrix4(_dressMatrix);
        bucket.parts.push(part);
        if (mat.color) {
          const hex = `#${mat.color.getHexString()}`;
          if (palette.length < 6 && !palette.includes(hex)) palette.push(hex);
        }
      }
      for (const [matKey, bucket] of matBuckets) {
        const merged = bucket.parts.length === 1 ? bucket.parts[0] : mergeGeometries(bucket.parts, false);
        if (!merged) {
          for (const part of bucket.parts) part.dispose();
          continue;
        }
        for (const part of bucket.parts) if (part !== merged) part.dispose();
        const mesh = new THREE.Mesh(merged, bucket.mat);
        mesh.castShadow = !detailNoShadow.has(matKey);
        mesh.receiveShadow = matKey !== 'puddle' && matKey !== 'glow';
        attGroup.add(mesh);
      }
      if (d.linePts && d.linePts.length > 0) {
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(d.linePts, 3));
        const lines = new THREE.LineSegments(lineGeo, D.cableMat);
        lines.name = 'attach-cable-line';
        attGroup.add(lines);
      }
      if (attGroup.children.length === 0) return;
      const baseZ = -k * CHUNK_LEN;
      const entry = {
        id: `${k}:${d.type}:${attachments.length}`,
        chunk: k,
        type: d.type,
        group: attGroup,
        probes: d.probes,
        supports: new Set(),
        minSupports: 1,
        rule: d.rule,
        removed: false,
        debrisCount: d.debrisCount,
        palette: palette.length > 0 ? palette : ['#8f9498', '#5a5f64'],
        pos: new THREE.Vector3((totalBox[0] + totalBox[1]) * 0.5, (totalBox[2] + totalBox[3]) * 0.5, (totalBox[4] + totalBox[5]) * 0.5 + baseZ),
      };
      group.add(attGroup);
      attachments.push(entry);
    };
    const groundY = (x, z) => {
      const ax = Math.abs(x);
      if (ax >= 14.6 && ax <= 16.8 && ((z >= 19.2 && z <= 65.2) || (z >= -65.2 && z <= -3.8))) return 0.06;
      return 0;
    };
    const rot2 = (dx, dz, ry) => [dx * Math.cos(ry) + dz * Math.sin(ry), -dx * Math.sin(ry) + dz * Math.cos(ry)];
    const box = (mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => push('box', mat, x, y, z, w, h, d, rx, ry, rz);
    const cyl = (mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0) => push('cyl', mat, x, y, z, r, h, r, rx, ry, rz);
    const coneShape = (mat, x, y, z, r, h) => push('cone', mat, x, y, z, r, h, r);
    const sph = (mat, x, y, z, r, sy = null) => push('sphere', mat, x, y, z, r, sy ?? r, r);

    // ---- street furniture builders --------------------------------------
    const bench = (x, z, ry) => {
      const gy = groundY(x, z);
      for (let i = -1; i <= 1; i++) {
        const [dx, dz] = rot2(0, i * 0.19, ry);
        box('wood', x + dx, gy + 0.46, z + dz, 1.7, 0.07, 0.16, ry);
      }
      for (const h of [0.72, 0.92]) {
        const [dx, dz] = rot2(0, -0.3, ry);
        box('wood', x + dx, gy + h, z + dz, 1.7, 0.09, 0.06, ry);
      }
      for (const sx of [-0.72, 0.72]) {
        const [dx, dz] = rot2(sx, -0.02, ry);
        box('dark', x + dx, gy + 0.23, z + dz, 0.09, 0.46, 0.52, ry);
        const [bx, bz] = rot2(sx, -0.31, ry);
        box('dark', x + bx, gy + 0.72, z + bz, 0.07, 0.86, 0.07, ry);
        const [ax, az] = rot2(sx, 0.02, ry);
        box('dark', x + ax, gy + 0.66, z + az, 0.07, 0.06, 0.5, ry);
      }
    };
    const tippedBench = (x, z, ry) => {
      const gy = groundY(x, z);
      box('wood', x, gy + 0.12, z, 1.7, 0.09, 0.5, ry, 0, 1.42);
      const [dx, dz] = rot2(0.1, 0.42, ry);
      box('wood', x + dx, gy + 0.3, z + dz, 1.55, 0.09, 0.24, ry + 0.25, 0.15, 1.2);
      const [lx, lz] = rot2(-0.6, -0.2, ry);
      box('dark', x + lx, gy + 0.16, z + lz, 0.1, 0.3, 0.46, ry, 0, 1.2);
      const [mx, mz] = rot2(0.62, -0.16, ry);
      box('dark', x + mx, gy + 0.15, z + mz, 0.1, 0.28, 0.44, ry, 0, 1.32);
    };
    const trashCan = (x, z, tipped = false, mat = 'steel') => {
      const gy = groundY(x, z);
      const ry = rand() * Math.PI * 2;
      if (!tipped) {
        cyl('dark', x, gy + 0.45, z, 0.33, 0.88);
        cyl(mat, x, gy + 0.9, z, 0.36, 0.08);
        cyl('dark', x, gy + 0.06, z, 0.3, 0.05);
      } else {
        cyl('dark', x, gy + 0.33, z, 0.33, 0.88, Math.PI / 2, 0, ry);
        const [dx, dz] = rot2(0.52, 0.4, ry);
        cyl('steel', x + dx, gy + 0.05, z + dz, 0.36, 0.07, Math.PI / 2, 0, ry + 0.1);
        for (let i = 0; i < 3; i++) {
          const [px, pz] = rot2(0.3 + rand() * 0.9, -0.4 + rand() * 0.7, ry);
          box('white', x + px, gy + 0.025, z + pz, 0.34, 0.02, 0.26, rand() * Math.PI);
        }
      }
    };
    const hydrant = (x, z) => {
      const gy = groundY(x, z);
      cyl('dark', x, gy + 0.05, z, 0.2, 0.1);
      cyl('red', x, gy + 0.38, z, 0.15, 0.58);
      cyl('red', x, gy + 0.7, z, 0.19, 0.09);
      sph('red', x, gy + 0.78, z, 0.17, 0.12);
      cyl('red', x, gy + 0.48, z, 0.075, 0.44, 0, 0, Math.PI / 2);
      box('red', x, gy + 0.48, z, 0.14, 0.14, 0.18);
    };
    const trafficCone = (x, z) => {
      const gy = groundY(x, z);
      box('dark', x, gy + 0.03, z, 0.42, 0.06, 0.42);
      coneShape('orange', x, gy + 0.32, z, 0.19, 0.54);
      cyl('white', x, gy + 0.3, z, 0.125, 0.09);
    };
    const puddle = (x, z) => {
      const sx = 1.2 + rand() * 1.8;
      const sy = 0.75 + rand() * 1.0;
      push('plane', 'puddle', x, 0.024 + rand() * 0.002, z, sx, sy, 1, -Math.PI / 2, 0, rand() * Math.PI);
    };
    const manhole = (x, z) => {
      cyl('steel', x, 0.022, z, 0.44, 0.035);
      cyl('dark', x, 0.03, z, 0.36, 0.02);
    };
    const drain = (x, z) => {
      box('dark', x, 0.022, z, 0.95, 0.04, 0.46, Math.PI / 2);
      for (let i = -2; i <= 2; i++) {
        box('steel', x, 0.045, z + i * 0.17, 0.06, 0.012, 0.38);
      }
    };
    const planter = (x, z, w = 1.5, d = 0.64, ry = 0, mat = 'concrete') => {
      const gy = groundY(x, z);
      box(mat, x, gy + 0.28, z, w, 0.56, d, ry);
      box('woodDark', x, gy + 0.57, z, w - 0.16, 0.05, d - 0.16, ry);
      const bushCount = 2 + ((rand() * 2) | 0);
      for (let i = 0; i < bushCount; i++) {
        const [dx, dz] = rot2((i - (bushCount - 1) / 2) * (w * 0.45), (rand() - 0.5) * 0.12, ry);
        const r = 0.34 + rand() * 0.2;
        push('leaf', i % 3 === 0 ? 'greenB' : i % 3 === 1 ? 'greenA' : 'greenC', x + dx, gy + 0.66 + r * 0.55, z + dz, r, r * 0.85, r, rand() * 0.6, rand() * Math.PI, rand() * 0.6);
      }
      for (let i = 0; i < 3; i++) {
        const [dx, dz] = rot2((rand() - 0.5) * w * 0.65, (rand() - 0.5) * d * 0.55, ry);
        box(i % 2 === 0 ? 'orange' : 'white', x + dx, gy + 0.76 + rand() * 0.12, z + dz, 0.1, 0.09, 0.1, rand() * Math.PI);
      }
    };
    const tireStack = (x, z, n = 2) => {
      const gy = groundY(x, z);
      for (let i = 0; i < n; i++) {
        const s = 0.82 + rand() * 0.12;
        push('tire', 'dark', x + (rand() - 0.5) * 0.12, gy + 0.14 + i * 0.25, z + (rand() - 0.5) * 0.12, s, s, s, -Math.PI / 2, rand() * Math.PI, 0);
      }
    };
    const pallet = (x, z, ry = 0, stacked = 1) => {
      const gy = groundY(x, z);
      for (let s = 0; s < stacked; s++) {
        const y = gy + 0.07 + s * 0.17;
        box('wood', x, y, z, 1.15, 0.1, 0.95, ry + s * 0.12);
        const [dx, dz] = rot2(0.28 * (s % 2 ? -1 : 1), 0, ry);
        box('woodDark', x + dx, y + 0.075, z + dz, 1.0, 0.05, 0.8, ry + 0.05);
      }
    };
    const carton = (x, z, s = 0.62, ry = 0, mat = 'wood') => {
      const gy = groundY(x, z);
      box(mat, x, gy + s * 0.5, z, s, s, s * 0.86, ry);
      box('cream', x, gy + s * 0.93, z, s * 0.28, 0.02, s * 0.9, ry);
    };
    const newsBox = (x, z, ry, mat = 'teal') => {
      const gy = groundY(x, z);
      box('dark', x, gy + 0.24, z, 0.44, 0.48, 0.38, ry);
      box(mat, x, gy + 0.78, z, 0.52, 0.56, 0.44, ry);
      box('dark', x, gy + 1.08, z, 0.57, 0.05, 0.48, ry);
      const [wx, wz] = rot2(0, 0.235, ry);
      box('white', x + wx, gy + 0.82, z + wz, 0.34, 0.22, 0.02, ry);
    };
    const mailbox = (x, z, ry) => {
      const gy = groundY(x, z);
      for (const sx of [-0.24, 0.24]) {
        for (const sz of [-0.17, 0.17]) {
          const [dx, dz] = rot2(sx, sz, ry);
          box('dark', x + dx, gy + 0.22, z + dz, 0.07, 0.44, 0.07, ry);
        }
      }
      box('blue', x, gy + 0.7, z, 0.66, 0.5, 0.5, ry);
      box('cream', x, gy + 0.99, z, 0.68, 0.08, 0.52, ry);
      const [fx, fz] = rot2(0, 0.27, ry);
      box('white', x + fx, gy + 0.72, z + fz, 0.3, 0.16, 0.02, ry);
    };
    const parkingMeter = (x, z) => {
      const gy = groundY(x, z);
      cyl('dark', x, gy + 0.6, z, 0.045, 1.2);
      box('dark', x, gy + 1.33, z, 0.22, 0.3, 0.16);
      box('teal', x, gy + 1.36, z + 0.085, 0.11, 0.1, 0.02);
    };
    const busStop = (x, z) => {
      const gy = groundY(x, z);
      cyl('dark', x, gy + 0.06, z, 0.2, 0.12);
      cyl('dark', x, gy + 1.35, z, 0.045, 2.6);
      box('teal', x, gy + 2.5, z, 0.6, 0.5, 0.07);
      box('white', x, gy + 2.5, z + 0.045, 0.44, 0.32, 0.02);
      box('steel', x, gy + 1.9, z, 0.34, 0.24, 0.05);
    };
    const streetClock = (x, z) => {
      const gy = groundY(x, z);
      cyl('dark', x, gy + 0.08, z, 0.24, 0.16);
      cyl('dark', x, gy + 1.7, z, 0.085, 3.3);
      cyl('dark', x, gy + 3.55, z, 0.46, 0.18, Math.PI / 2);
      cyl('cream', x, gy + 3.55, z + 0.1, 0.38, 0.03, Math.PI / 2);
      box('dark', x, gy + 3.65, z + 0.125, 0.05, 0.26, 0.02);
      box('dark', x + 0.09, gy + 3.58, z + 0.125, 0.2, 0.05, 0.02, 0, 0, -0.5);
      sph('dark', x, gy + 4.08, z, 0.1);
    };
    const roadBarrier = (x, z, ry) => {
      const gy = groundY(x, z);
      for (const sx of [-0.72, 0.72]) {
        const [dx, dz] = rot2(sx, 0, ry);
        box('dark', x + dx, gy + 0.42, z + dz, 0.1, 0.84, 0.5, ry);
        box('dark', x + dx, gy + 0.05, z + dz, 0.18, 0.1, 0.74, ry);
      }
      box('orange', x, gy + 0.78, z, 1.95, 0.32, 0.1, ry);
      for (const off of [-0.46, 0.46]) {
        const [dx, dz] = rot2(off, 0, ry);
        box('white', x + dx, gy + 0.78, z + dz, 0.24, 0.34, 0.105, ry);
      }
      const [lx, lz] = rot2(-0.94, 0, ry);
      box('glow', x + lx, gy + 1.0, z + lz, 0.12, 0.12, 0.12, ry);
    };
    const tarpFence = (x, z, len, ry, mat = 'orange') => {
      const gy = 0;
      const posts = Math.max(2, Math.round(len / 1.4) + 1);
      for (let i = 0; i < posts; i++) {
        const off = -len / 2 + (len * i) / (posts - 1);
        const [dx, dz] = rot2(off, 0, ry);
        cyl('steel', x + dx, gy + 1.0, z + dz, 0.05, 2.0);
      }
      box(mat, x, gy + 1.05, z, len, 1.55, 0.06, ry);
      box('cream', x, gy + 0.42, z, len, 0.16, 0.08, ry);
      const [bx, bz] = rot2(0, 0.07, ry);
      box('steel', x + bx, gy + 1.86, z + bz, len, 0.08, 0.08, ry);
    };
    const bike = (x, z, ry, mat = 'teal') => {
      const gy = groundY(x, z);
      const wheelY = gy + 0.33;
      for (const dz of [-0.52, 0.52]) {
        const [dx, dz2] = rot2(0, dz, ry);
        push('tire', 'dark', x + dx, wheelY, z + dz2, 0.72, 0.72, 0.72, 0, ry + Math.PI / 2, 0);
      }
      const [tx, tz] = rot2(0, 0.02, ry);
      box(mat, x + tx, gy + 0.64, z + tz, 0.06, 0.07, 0.82, ry);
      const [dx2, dz2] = rot2(0, -0.16, ry);
      box(mat, x + dx2, gy + 0.48, z + dz2, 0.05, 0.06, 0.74, ry, 0.5, 0);
      const [sx, sz] = rot2(0, -0.32, ry);
      box(mat, x + sx, gy + 0.62, z + sz, 0.05, 0.52, 0.05, ry, 0.22, 0);
      const [hx, hz] = rot2(0, 0.5, ry);
      box('dark', x + hx, gy + 0.94, z + hz, 0.46, 0.05, 0.05, ry);
      box('dark', x + hx, gy + 0.8, z + hz, 0.05, 0.3, 0.05, ry);
      const [sdx, sdz] = rot2(0, -0.34, ry);
      box('dark', x + sdx, gy + 0.92, z + sdz, 0.16, 0.06, 0.3, ry);
    };
    const fallenBike = (x, z, ry, mat = 'teal') => {
      const gy = groundY(x, z);
      for (const dz of [-0.5, 0.5]) {
        const [dx, dz2] = rot2(0, dz, ry);
        push('tire', 'dark', x + dx, gy + 0.09, z + dz2, 0.72, 0.72, 0.72, -Math.PI / 2, ry, 0);
      }
      box(mat, x, gy + 0.15, z, 0.07, 0.06, 0.94, ry, 0, 0.14);
      const [dx2, dz2] = rot2(0.16, -0.08, ry);
      box(mat, x + dx2, gy + 0.2, z + dz2, 0.06, 0.05, 0.7, ry, 0.25, 0.7);
      const [hx, hz] = rot2(0, 0.5, ry);
      box('dark', x + hx, gy + 0.14, z + hz, 0.42, 0.05, 0.05, ry);
      const [sx, sz] = rot2(0.24, -0.32, ry);
      box('dark', x + sx, gy + 0.13, z + sz, 0.3, 0.05, 0.16, ry + 0.3, 0, 0.5);
    };
    const bikeRack = (x, z, ry = 0, bikes = 2) => {
      const gy = groundY(x, z);
      for (const off of [-0.62, 0, 0.62]) {
        const [dx, dz] = rot2(off, 0, ry);
        for (const side of [-0.24, 0.24]) {
          const [px, pz] = rot2(off, side, ry);
          cyl('steel', x + px, gy + 0.45, z + pz, 0.035, 0.9);
        }
        box('steel', x + dx, gy + 0.9, z + dz, 0.5, 0.055, 0.06, ry + Math.PI / 2);
      }
      const mats = ['teal', 'orange', 'blue'];
      for (let i = 0; i < bikes; i++) {
        const [bx, bz] = rot2(-0.62 + i * 0.62, 0.72, ry);
        bike(x + bx, z + bz, ry + 0.14 + i * 0.1, mats[(i + k) % mats.length]);
      }
    };
    const cafeSet = (x, z, ry, canopy = 'teal') => {
      const gy = groundY(x, z);
      cyl('dark', x, gy + 0.03, z, 0.3, 0.06);
      cyl('dark', x, gy + 0.38, z, 0.05, 0.7);
      cyl('cream', x, gy + 0.76, z, 0.55, 0.055);
      for (const a of [0.7, 2.5, 4.2]) {
        const ang = ry + a;
        const cx = x + Math.cos(ang) * 0.95;
        const cz = z + Math.sin(ang) * 0.95;
        box('wood', cx, gy + 0.44, cz, 0.38, 0.055, 0.38, -ang);
        box('wood', cx + Math.cos(ang) * 0.19, gy + 0.68, cz + Math.sin(ang) * 0.19, 0.38, 0.34, 0.055, -ang);
        box('dark', cx, gy + 0.21, cz, 0.07, 0.42, 0.36, -ang);
      }
      cyl('dark', x, gy + 1.25, z, 0.035, 2.5);
      coneShape(canopy, x, gy + 2.32, z, 1.28, 0.46);
      sph('dark', x, gy + 2.6, z, 0.07, 0.06);
    };
    const aFrame = (x, z, ry) => {
      const gy = groundY(x, z);
      box('wood', x, gy + 0.42, z, 0.62, 0.6, 0.06, ry, 0.18, 0);
      box('white', x, gy + 0.46, z + 0.04, 0.5, 0.4, 0.02, ry, 0.18, 0);
    };
    const roofAc = (x, z, roofY) => {
      box('steel', x, roofY + 0.36, z, 1.25, 0.72, 0.95);
      box('dark', x, roofY + 0.76, z, 1.3, 0.1, 1.0);
      cyl('dark', x, roofY + 0.84, z, 0.27, 0.06);
      box('dark', x - 0.45, roofY + 0.14, z + 0.5, 0.18, 0.28, 0.12);
    };
    const fireEscape = (x, faceZ, levels) => {
      for (let li = 0; li < levels.length; li++) {
        const y = levels[li];
        box('dark', x, y, faceZ + 0.52, 2.8, 0.1, 1.0);
        for (const rh of [0.55, 0.98]) box('dark', x, y + rh, faceZ + 1.0, 2.8, 0.05, 0.05);
        for (const px of [-1.35, 0, 1.35]) box('dark', x + px, y + 0.52, faceZ + 1.0, 0.06, 1.0, 0.06);
        for (const px of [-1.4, 1.4]) {
          box('dark', x + px, y + 0.52, faceZ + 0.52, 0.06, 1.0, 0.06);
          box('dark', x + px, y + 0.98, faceZ + 0.52, 0.05, 0.05, 0.95);
        }
        if (li < levels.length - 1) {
          const dy = levels[li + 1] - y;
          const run = 2.0;
          const len = Math.hypot(dy, run);
          const dir = li % 2 === 0 ? 1 : -1;
          box('dark', x, y + dy / 2, faceZ + 0.52, len, 0.08, 0.72, 0, 0, dir * Math.atan2(dy, run));
        }
      }
      const first = levels[0];
      for (const sx of [-0.26, 0.26]) cyl('dark', x + 0.85 + sx, first / 2, faceZ + 0.95, 0.035, first);
      const rungs = Math.max(4, Math.round(first / 0.55));
      for (let i = 1; i < rungs; i++) box('dark', x + 0.85, (first * i) / rungs, faceZ + 0.95, 0.56, 0.045, 0.045);
    };
    const storefront = (face, x, y, z, w, awningMat, signMat) => {
      const isZ = face === 'S' || face === 'N';
      let ox = 0;
      let oz = 0;
      let rx = 0;
      let rz = 0;
      let sry = 0;
      if (face === 'S') { oz = 1; rx = 0.2; sry = 0; }
      else if (face === 'N') { oz = -1; rx = -0.2; sry = Math.PI; }
      else if (face === 'E') { ox = 1; rz = -0.2; sry = Math.PI / 2; }
      else { ox = -1; rz = 0.2; sry = -Math.PI / 2; }
      box(awningMat, x + ox * 0.62, y, z + oz * 0.62, isZ ? w : 1.12, 0.12, isZ ? 1.12 : w, 0, rx, rz);
      box(awningMat, x + ox * 1.12, y - 0.16, z + oz * 1.12, isZ ? w : 0.05, 0.22, isZ ? 0.05 : w);
      box('dark', x + ox * 0.08, y + 0.62, z + oz * 0.08, isZ ? w * 0.86 : 0.1, 0.56, isZ ? 0.1 : w * 0.86);
      push('plane', signMat, x + ox * 0.145, y + 0.62, z + oz * 0.145, w * 0.78, 0.44, 1, 0, sry, 0);
    };
    const graffiti = (face, x, y, z, w, h) => {
      let ox = 0;
      let oz = 0;
      let sry = 0;
      if (face === 'S') sry = 0;
      else if (face === 'N') { sry = Math.PI; oz = -1; }
      else if (face === 'E') { sry = Math.PI / 2; ox = 1; }
      else { sry = -Math.PI / 2; ox = -1; }
      if (face === 'S') oz = 1;
      push('plane', 'graffiti', x + ox * 0.04, y, z + oz * 0.04, w, h, 1, 0, sry, 0);
    };
    const vent = (face, x, y, z, w = 0.9, h = 0.5) => {
      const isZ = face === 'S' || face === 'N';
      let ox = 0;
      let oz = 0;
      if (face === 'S') oz = 1;
      else if (face === 'N') oz = -1;
      else if (face === 'E') ox = 1;
      else ox = -1;
      box('dark', x + ox * 0.05, y, z + oz * 0.05, isZ ? w : 0.1, h, isZ ? 0.1 : w);
      box('steel', x + ox * 0.11, y, z + oz * 0.11, isZ ? w * 0.72 : 0.03, h * 0.62, isZ ? 0.03 : w * 0.72);
    };
    const pipeV = (face, x, z, y0, y1) => {
      let ox = 0;
      let oz = 0;
      if (face === 'S') oz = 1;
      else if (face === 'N') oz = -1;
      else if (face === 'E') ox = 1;
      else ox = -1;
      cyl('steel', x + ox * 0.09, (y0 + y1) / 2, z + oz * 0.09, 0.075, y1 - y0);
    };
    const pipeH = (x0, x1, y, z, oz = 1) => {
      cyl('steel', (x0 + x1) / 2, y, z + oz * 0.09, 0.07, Math.abs(x1 - x0), 0, 0, Math.PI / 2);
    };

    // ---- puddles, manholes and drain grates -----------------------------
    const puddleBase = [
      [-8.2, 20.6], [6.8, 21.4], [-3.6, 27.6], [8.4, 28.4], [-17.4, 43.2], [11.0, 52.6],
      [-6.8, 59.2], [7.6, 63.0], [-8.8, -21.4], [6.4, -25.6], [-4.6, -37.8], [9.2, -44.6],
      [-10.2, -55.8], [5.4, -59.4], [-5.8, 30.6], [-9.8, 36.2],
    ];
    for (let i = 0; i < 9; i++) {
      const spot = puddleBase[(i * 3 + k * 2) % puddleBase.length];
      puddle(spot[0] + (rand() - 0.5) * 0.7, spot[1] + (rand() - 0.5) * 0.7);
    }
    const manholeBase = [[-3.2, 27.6], [4.4, 40.6], [-5.4, 53.2], [3.4, -34.4], [-4.6, -46.8], [5.8, -59.8]];
    for (let i = 0; i < 3; i++) {
      const spot = manholeBase[(i + k) % manholeBase.length];
      manhole(spot[0], spot[1]);
    }
    const drainBase = [[13.9, 19.8], [-13.9, 30.4], [13.9, 47.6], [-13.9, 58.6], [13.9, -19.6], [-13.9, -38.4], [13.9, -50.2], [-13.9, -60.4]];
    for (let i = 0; i < 4; i++) {
      const spot = drainBase[(i * 2 + k) % drainBase.length];
      drain(spot[0], spot[1]);
    }

    // ---- banner furniture along the sidewalks and plazas ---------------
    const benchSets = [
      [[15.85, 27.6, -Math.PI / 2], [-15.85, 43.4, Math.PI / 2], [15.85, 50.4, -Math.PI / 2], [15.85, -27.4, -Math.PI / 2]],
      [[-15.85, 28.8, Math.PI / 2], [15.85, 43.2, -Math.PI / 2], [-15.85, 52.8, Math.PI / 2], [-15.85, -27.4, Math.PI / 2]],
      [[15.85, 27.4, -Math.PI / 2], [-15.85, 43.0, Math.PI / 2], [15.85, 50.6, -Math.PI / 2], [15.85, -27.4, -Math.PI / 2]],
      [[-15.85, 28.8, Math.PI / 2], [15.85, 42.8, -Math.PI / 2], [-15.85, 52.8, Math.PI / 2], [-15.85, -27.4, Math.PI / 2]],
      [[15.85, 27.0, -Math.PI / 2], [-15.85, 43.2, Math.PI / 2], [15.85, 50.0, -Math.PI / 2], [15.85, -27.4, -Math.PI / 2]],
    ];
    for (const [x, z, ry] of benchSets[k]) bench(x, z, ry);
    const tippedBenchSpots = [[12.6, 61.8, 0.5], [-12.4, 63.2, -0.4], [-9.6, -33.4, 0.3], [12.6, 63.4, -0.3], [-12.8, 61.6, 0.4]];
    tippedBench(...tippedBenchSpots[k]);

    const canSpots = [
      [[15.2, 26.2], [-15.2, 44.6], [15.2, 49.2], [-15.2, 28.6], [15.2, -26.2], [-15.2, -33.4], [15.2, -48.2], [-15.2, -55.0]],
      [[-15.2, 26.4], [15.2, 44.4], [-15.2, 49.0], [15.2, 28.8], [-15.2, -26.4], [15.2, -33.2], [-15.2, -48.4], [15.2, -55.2]],
      [[15.2, 26.0], [-15.2, 44.2], [15.2, 49.4], [-15.2, 28.4], [15.2, -26.6], [-15.2, -33.0], [15.2, -48.0], [-15.2, -54.8]],
      [[-15.2, 26.2], [15.2, 44.0], [-15.2, 49.2], [15.2, 28.6], [-15.2, -26.2], [15.2, -33.4], [-15.2, -48.2], [15.2, -55.0]],
      [[15.2, 25.8], [-15.2, 44.4], [15.2, 49.0], [-15.2, 28.2], [15.2, -26.4], [-15.2, -33.6], [15.2, -48.4], [-15.2, -55.2]],
    ];
    for (let i = 0; i < canSpots[k].length; i++) {
      const [x, z] = canSpots[k][i];
      trashCan(x, z, false, i % 3 === 0 ? 'dark' : 'steel');
    }
    const tippedCanSpots = [[13.0, 43.6], [-13.4, 60.4], [13.2, 43.8], [-13.2, 61.0], [13.2, 43.4]];
    trashCan(tippedCanSpots[k][0], tippedCanSpots[k][1], true);
    const tippedCanSpots2 = [[-32.6, 36.8], [46.6, 35.6], [-23.4, 33.6], [55.0, 40.6], [-32.6, 36.8]];
    trashCan(tippedCanSpots2[k][0], tippedCanSpots2[k][1], true);

    const hydrantSets = [
      [[14.9, 25.0], [-14.9, 44.4], [14.9, -30.6]],
      [[-14.9, 28.6], [14.9, 44.2], [-14.9, -30.4]],
      [[14.9, 28.4], [-14.9, 44.0], [14.9, -28.8]],
      [[-14.9, 28.2], [14.9, 43.8], [-14.9, -30.0]],
      [[14.9, 28.0], [-14.9, 44.2], [14.9, -29.4]],
    ];
    for (const [x, z] of hydrantSets[k]) hydrant(x, z);

    const planterSets = [
      [[15.5, 20.4], [-16.0, 33.0], [16.0, 46.6], [-16.0, 46.4], [16.0, -22.8]],
      [[-16.0, 33.0], [15.5, 20.6], [-16.0, 46.8], [16.0, 46.4], [-16.0, -22.8]],
      [[15.5, 20.8], [-16.0, 33.0], [16.0, 46.8], [-16.0, 46.6], [16.0, -22.6]],
      [[-16.0, 33.0], [15.5, 20.4], [-16.0, 46.4], [16.0, 46.8], [-16.0, -22.6]],
      [[15.5, 20.6], [-16.0, 33.0], [16.0, 46.4], [-16.0, 46.8], [16.0, -23.0]],
    ];
    for (let i = 0; i < planterSets[k].length; i++) {
      const [x, z] = planterSets[k][i];
      planter(x, z, 1.5, 0.62, Math.PI / 2, i % 2 === 0 ? 'concrete' : 'wood');
    }

    // ---- traffic cones, road-work barriers, tarp fences ----------------
    // roadworks cluster sits in the open centre lane between the barricade rows
    const coneSets = [
      [[-5.2, 33.4], [-4.4, 34.4], [-5.7, 35.1], [-10.2, 34.4], [-9.4, 35.4], [9.8, 62.8], [10.6, 63.9]],
      [[-5.4, 33.2], [-4.6, 34.2], [-5.9, 35.0], [-10.2, 34.4], [-9.4, 35.4], [9.9, 62.4], [10.8, 63.6]],
      [[-5.2, 33.4], [-4.4, 34.4], [-5.7, 35.1], [-10.2, 34.4], [-9.4, 35.4], [10.0, 62.6], [10.8, 63.8]],
      [[-5.2, 33.4], [-4.4, 34.4], [-5.7, 35.1], [-54.6, 32.4], [-53.8, 33.6], [10.1, 62.2], [11.0, 63.4]],
      [[-5.2, 33.4], [-4.4, 34.4], [-5.7, 35.1], [-10.2, 34.4], [-9.4, 35.4], [9.8, 62.4], [10.6, 63.6]],
    ];
    for (const [x, z] of coneSets[k]) trafficCone(x, z);
    const barrierSets = [
      [[-10.4, 33.6, 0.25], [10.6, 33.4, -0.2]],
      [[-10.4, 33.4, -0.25], [10.6, 33.2, 0.2]],
      [[-10.4, 33.6, 0.2], [10.6, 33.4, -0.25]],
      [[-53.6, 31.8, 0.3], [10.6, 33.6, -0.2]],
      [[-10.4, 33.4, 0.2], [10.6, 33.2, -0.25]],
    ];
    for (const [x, z, ry] of barrierSets[k]) roadBarrier(x, z, ry);
    const tarpSets = [
      [[-24.8, 19.8, 2.8, 0.12, 'orange']],
      [[42.6, 22.4, 2.8, -0.15, 'teal']],
      [[-46.0, 22.0, 2.8, 0.18, 'orange']],
      [[-53.2, 36.6, 3.2, 0.1, 'teal']],
      [[37.0, 22.6, 3.0, -0.12, 'orange']],
    ];
    for (const [x, z, len, ry, mat] of tarpSets[k]) tarpFence(x, z, len, ry, mat);

    // ---- pallets, cartons and tire stacks -------------------------------
    pallet(-31.6, 63.2, 0.15, 2);
    pallet(29.4, 63.0, -0.15, 1);
    carton(-30.6, 62.6, 0.6, 0.3);
    carton(-32.4, 62.4, 0.48, 0.9, 'cream');
    carton(30.6, 62.6, 0.55, 0.5);
    carton(-7.6, 49.9, 0.52, 0.4);
    carton(-7.2, 50.5, 0.4, 0.9, 'cream');
    pallet(-33.4, -15.8, 0.3, 1);
    carton(-32.6, -15.0, 0.46, 0.6);
    const tireSets = [
      [[13.4, 64.6, 3], [-47.2, 18.4, 2]],
      [[13.6, 64.8, 3], [43.4, 20.8, 2]],
      [[13.2, 64.4, 2], [-47.6, 18.6, 3]],
      [[13.4, 64.6, 2], [43.4, 21.0, 3]],
      [[13.2, 64.8, 3], [43.4, 21.0, 2]],
    ];
    for (const [x, z, n] of tireSets[k]) tireStack(x, z, n);

    // ---- news boxes, mailboxes, meters, bus stops, clocks ----------------
    const newsSets = [
      [[-19.8, 62.2, 0, 'teal'], [-18.6, 62.2, 0, 'orange'], [17.2, 62.1, 0, 'teal']],
      [[-20.0, 62.2, 0, 'orange'], [16.8, 62.1, 0, 'teal'], [-36.6, -12.3, 0, 'blue']],
      [[-19.6, 62.2, 0, 'teal'], [17.4, 62.1, 0, 'orange'], [31.2, -12.4, 0, 'teal']],
      [[-19.4, 62.2, 0, 'blue'], [17.2, 62.2, 0, 'teal'], [-36.2, -12.2, 0, 'orange']],
      [[-19.8, 62.2, 0, 'teal'], [17.0, 62.1, 0, 'orange'], [33.2, -12.4, 0, 'blue']],
    ];
    for (const [x, z, ry, mat] of newsSets[k]) newsBox(x, z, ry, mat);
    const mailboxSets = [[15.2, 49.8, -Math.PI / 2], [-15.2, 49.4, Math.PI / 2], [15.2, 49.6, -Math.PI / 2], [-15.2, 49.2, Math.PI / 2], [15.2, 49.4, -Math.PI / 2]];
    mailbox(...mailboxSets[k]);
    const meterSets = [
      [[14.8, 26.8], [14.8, 35.2], [14.8, 46.2]],
      [[-14.8, 29.6], [-14.8, 33.4], [14.8, 21.4]],
      [[14.8, 27.2], [14.8, 35.2], [-14.8, 29.4]],
      [[14.8, 27.0], [14.8, 36.0], [-14.8, 29.8]],
      [[14.8, 21.0], [14.8, 47.4], [-14.8, 47.6]],
    ];
    for (const [x, z] of meterSets[k]) parkingMeter(x, z);
    const busSets = [[15.2, -29.4], [36.8, -32.6], [15.2, 21.0], [15.2, 44.4], [-15.2, 44.2]];
    busStop(busSets[k][0], busSets[k][1]);
    const clockSets = [[15.4, 48.6], [-15.4, 48.4], [15.4, -25.4], [-15.4, 48.2], [15.4, -30.4]];
    streetClock(clockSets[k][0], clockSets[k][1]);

    // ---- bike racks and cafe terraces -----------------------------------
    const rackSets = [
      [[-52.8, 34.6, 0.35, 2]],
      [[36.8, -33.6, 0.2, 3]],
      [[54.6, 33.8, -0.4, 2]],
      [[36.6, -30.8, 0.3, 2]],
      [[54.8, 30.2, -0.3, 3]],
    ];
    for (const [x, z, ry, bikes] of rackSets[k]) bikeRack(x, z, ry, bikes);
    const fallenBikes = [[13.6, 21.6, 0.4, 'orange'], [-13.4, 43.4, 0.8, 'teal'], [13.6, 43.8, 0.6, 'orange'], [13.6, 43.4, 0.5, 'teal'], [13.8, 43.0, 0.4, 'orange']];
    fallenBike(...fallenBikes[k]);
    const cafeSets = [
      [[-54.8, 34.8, 0.4, 'teal'], [-53.4, 48.8, 1.2, 'orange'], [-10.4, 50.6, 0.2, 'teal']],
      [[-46.4, 32.0, 0.6, 'orange'], [44.8, 36.4, 1.0, 'teal'], [-10.6, 50.8, 0.4, 'orange']],
      [[-28.6, 33.0, 0.5, 'teal'], [30.0, 36.0, 0.9, 'orange'], [-10.2, 50.4, 0.3, 'teal']],
      [[49.8, 36.0, 0.6, 'orange'], [53.4, 39.6, 1.1, 'teal'], [-10.4, 50.8, 0.2, 'orange']],
      [[-28.6, 33.0, 0.4, 'teal'], [49.8, 36.0, 0.9, 'orange'], [-10.6, 50.6, 0.3, 'teal']],
    ];
    for (const [x, z, ry, mat] of cafeSets[k]) {
      cafeSet(x, z, ry, mat);
      aFrame(x + Math.cos(ry) * 1.5, z + Math.sin(ry) * 1.5, ry + 0.4);
    }

    // ---- extra shrubs flanking tree pits --------------------------------
    const shrubSets = [
      [[15.9, 22.8], [-15.9, 48.4], [15.9, 44.2]],
      [[-15.9, 25.0], [15.9, 48.2], [-15.9, 36.0]],
      [[15.9, 22.6], [-15.9, 48.6], [15.9, 44.0]],
      [[-15.9, 25.0], [15.9, 48.0], [-15.9, 36.0]],
      [[15.9, 22.4], [-15.9, 48.4], [15.9, 44.4]],
    ];
    for (let i = 0; i < 3; i++) {
      const [sx, sz] = shrubSets[k][i];
      const gy = groundY(sx, sz);
      const r = 0.42 + rand() * 0.18;
      push('leaf', i % 2 ? 'greenB' : 'greenA', sx, gy + 0.42 + r * 0.45, sz, r, r * 0.8, r, rand() * 0.5, rand() * Math.PI, rand() * 0.5);
      box('cream', sx + 0.18, gy + 0.18, sz + 0.16, 0.46, 0.36, 0.46, rand() * 0.6);
    }

    // ---- storefront awnings + signs -------------------------------------
    const storefronts = [
      [['S', -19.9, 3.15, 61.2, 2.2, 'teal', 'signA'], ['S', -17.1, 3.15, 61.2, 2.2, 'orange', 'signB'], ['S', 18.6, 3.15, 61.2, 2.4, 'orange', 'signA'], ['W', 58.8, 3.15, 43.2, 2.6, 'teal', 'signB']],
      [['S', -18.8, 3.15, 61.2, 2.4, 'teal', 'signA'], ['S', 19.2, 3.15, 61.2, 2.4, 'orange', 'signB'], ['E', -8.4, 3.15, 46.8, 2.0, 'orange', 'signA'], ['S', -28.8, 3.15, -20.4, 2.0, 'teal', 'signB']],
      [['S', -37.2, 3.15, -13.2, 2.4, 'orange', 'signB'], ['S', 32.4, 3.15, -13.2, 2.4, 'teal', 'signA'], ['S', -17.4, 3.15, 61.2, 2.4, 'orange', 'signB'], ['S', 19.8, 3.15, 61.2, 2.4, 'teal', 'signA'], ['S', 21.6, 3.15, -22.8, 2.4, 'teal', 'signB']],
      [['S', -20.2, 3.15, 61.2, 2.2, 'teal', 'signA'], ['S', -17.4, 3.15, 61.2, 2.2, 'orange', 'signB'], ['E', -8.4, 3.15, 46.8, 2.0, 'orange', 'signA'], ['S', 18.8, 3.15, 61.2, 2.4, 'teal', 'signB'], ['W', 46.8, 3.15, 50.4, 2.2, 'orange', 'signB']],
      [['S', -19.2, 3.15, 61.2, 2.4, 'teal', 'signA'], ['S', 19.4, 3.15, 61.2, 2.4, 'orange', 'signB'], ['E', -8.4, 3.15, 46.4, 2.0, 'teal', 'signB'], ['S', -37.2, 3.15, -13.2, 2.4, 'orange', 'signA']],
    ];
    for (const [face, x, y, z, w, awnMat, signMat] of storefronts[k]) {
      beginDetail('storefront', { rule: 'all', debrisCount: 6 });
      addFaceProbes(face, x, y, z, w);
      storefront(face, x, y, z, w, awnMat, signMat);
      endDetail();
      if (this._nightGlow) {
        this._nightGlow.pools.push({
          x,
          y: 0.046,
          z: z - k * CHUNK_LEN,
          r: 3.4,
          color: signMat === 'signA' ? 0x62e6d4 : 0xffa04a,
          alpha: 0.5,
        });
      }
    }

    // ---- subtle graffiti decals -----------------------------------------
    const graffitiSets = [
      [['S', -3.2, 1.9, -20.4, 2.6, 1.4], ['S', -21.4, 1.85, 61.2, 1.6, 1.1], ['S', -37.2, 1.8, -13.2, 1.6, 1.0]],
      [['S', 19.2, 1.9, -22.8, 2.4, 1.3], ['E', -8.4, 1.85, 47.8, 1.6, 1.1], ['S', 21.2, 1.85, 61.2, 1.6, 1.1]],
      [['S', 19.2, 1.9, -22.8, 2.2, 1.2], ['S', 32.4, 1.8, -13.2, 1.6, 1.0], ['S', -21.2, 1.85, 61.2, 1.6, 1.1]],
      [['S', 48.4, 1.9, -49.2, 2.4, 1.3], ['S', 21.4, 1.85, 61.2, 1.6, 1.1], ['E', -8.4, 1.85, 47.8, 1.6, 1.1]],
      [['S', 16.8, 1.9, -51.6, 2.4, 1.3], ['S', -21.2, 1.85, 61.2, 1.6, 1.1], ['S', 32.4, 1.8, -13.2, 1.6, 1.0]],
    ];
    for (const [face, x, y, z, w, h] of graffitiSets[k]) {
      beginDetail('graffiti', { rule: 'all', debrisCount: 4 });
      addFaceProbes(face, x, y, z, w);
      graffiti(face, x, y, z, w, h);
      endDetail();
    }

    // ---- wall vents and service pipes -----------------------------------
    const ventSets = [
      [['S', -4.2, 2.6, -20.4], ['S', -16.6, 2.6, 61.2], ['E', -34.8, 2.4, -15.6]],
      [['S', 23.6, 2.6, -22.8], ['S', -28.6, 2.7, -20.4], ['S', 16.4, 2.6, 61.2]],
      [['S', 19.4, 2.6, -22.8], ['S', -16.4, 2.6, 61.2], ['S', -37.2, 2.5, -13.2]],
      [['S', 48.6, 2.6, -49.2], ['S', 17.0, 2.6, 61.2], ['W', 46.8, 2.5, 50.4]],
      [['S', 21.6, 2.6, -51.6], ['S', -16.6, 2.6, 61.2]],
    ];
    for (const [face, x, y, z] of ventSets[k]) {
      beginDetail('vent', { rule: 'all', debrisCount: 4 });
      addFaceProbes(face, x, y, z, 0);
      vent(face, x, y, z);
      endDetail();
    }
    const attachPipeV = (face, x, z, y0, y1) => {
      beginDetail('pipe', { rule: 'all', debrisCount: 4 });
      const iy0 = Math.floor(y0 / CELL);
      const iy1 = Math.floor((y1 - 0.01) / CELL);
      const levels = [];
      for (let iy = iy0; iy <= iy1; iy++) levels.push(iy * CELL + HALF);
      addFaceProbes(face, x, y0, z, 0, levels);
      pipeV(face, x, z, y0, y1);
      endDetail();
    };
    const attachPipeH = (x0, x1, y, z, oz = 1) => {
      beginDetail('pipe', { rule: 'all', debrisCount: 4 });
      const c0 = Math.round(Math.min(x0, x1) / CELL);
      const c1 = Math.round(Math.max(x0, x1) / CELL);
      for (let c = c0; c <= c1; c++) addProbe(c * CELL, y, z - oz * 0.15);
      pipeH(x0, x1, y, z, oz);
      endDetail();
    };
    attachPipeV('S', 3.2, -20.4, 0.2, 9.0);
    attachPipeV('E', -8.4, 48.4, 0.2, 7.0);
    if (k === 1) attachPipeH(-22.2, -16.2, 2.55, 61.2);
    else if (k === 2 || k === 3 || k === 4) attachPipeH(16.2, 22.2, 2.55, 61.2);
    else attachPipeH(-22.2, -16.2, 2.55, 61.2);

    // ---- rooftop AC units on flat low roofs (blocks sit at 7.2 / 9.6 m) --
    const attachRoofAc = (x, z, roofY) => {
      beginDetail('roofAc', { rule: 'all', debrisCount: 8 });
      for (const dx of [-0.3, 0.3]) {
        for (const dz of [-0.25, 0.25]) addProbe(x + dx, roofY - 0.15, z + dz);
      }
      roofAc(x, z, roofY);
      endDetail();
    };
    attachRoofAc(-17.2, 59.6, 7.2);
    attachRoofAc(17.0, 59.6, 7.2);
    attachRoofAc(-9.8, 45.6, 7.2);
    if (k === 0) {
      attachRoofAc(-37.2, -15.6, 7.2);
      attachRoofAc(63.6, 43.2, 7.2);
    } else if (k === 1) {
      attachRoofAc(32.4, -15.6, 7.2);
      attachRoofAc(51.6, 50.4, 7.2);
    } else if (k === 2) {
      attachRoofAc(-37.2, -15.6, 7.2);
    } else if (k === 3) {
      attachRoofAc(27.6, 52.8, 9.6);
      attachRoofAc(51.6, 50.4, 7.2);
    } else {
      attachRoofAc(29.2, 52.8, 9.6);
      attachRoofAc(32.4, -15.6, 7.2);
    }

    // ---- fire escapes on one landmark tower per chunk -------------------
    const escapes = [
      [-1.2, -20.4, [9.6, 14.4, 19.2, 24.0]],
      [21.6, -22.8, [9.6, 14.4, 19.2, 24.0]],
      [21.6, -22.8, [4.8, 9.6]],
      [50.4, -49.2, [9.6, 14.4, 19.2]],
      [19.2, -51.6, [9.6, 14.4, 19.2, 24.0]],
    ];
    const esc = escapes[k];
    beginDetail('fireEscape', { rule: 'majority', debrisCount: 10 });
    for (const levelY of esc[2]) {
      for (const ox of [-1.05, 0, 1.05]) addProbe(esc[0] + ox, levelY + 0.4, esc[1] - 0.15);
    }
    fireEscape(esc[0], esc[1], esc[2]);
    endDetail();

    // ---- hanging cables and string lights across side lanes -------------
    const cableSets = [
      [[-15.6, 7.1, 59.0, 15.6, 7.1, 59.0, 1.0, true], [3.6, 11.6, -20.8, 18.0, 10.8, -23.4, 0.9, false], [-34.8, 11.0, 42.0, -32.4, 9.0, 51.0, 1.0, false]],
      [[-8.4, 7.1, 47.2, 22.8, 9.4, 52.4, 1.2, true], [18.0, 11.0, -24.2, 3.6, 11.8, -21.6, 0.9, false]],
      [[-15.6, 7.1, 59.0, 15.6, 7.1, 59.0, 1.0, true], [25.2, 10.8, -23.4, 3.6, 11.2, -21.6, 0.9, false]],
      [[-22.8, 9.4, 52.8, 22.8, 9.4, 52.8, 1.3, true], [45.6, 10.6, -52.2, 39.6, 9.6, -44.4, 0.9, false]],
      [[-15.6, 7.1, 59.0, 15.6, 7.1, 59.0, 1.0, true], [22.8, 11.2, -52.0, 45.6, 10.8, -51.2, 1.2, false]],
    ];
    for (const [ax, ay, az, bx, by, bz, sag, lights] of cableSets[k]) {
      beginDetail('cable', { debrisCount: 5 });
      addProbe(ax, ay, az);
      addProbe(bx, by, bz);
      const seg = 14;
      let prev = null;
      const linePts = [];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const y = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag;
        if (prev) linePts.push(prev[0], prev[1], prev[2], x, y, z);
        prev = [x, y, z];
        if (lights && i > 0 && i < seg && i % 2 === 0) sph('glow', x, y - 0.12, z, 0.1, 0.13);
      }
      detail.linePts = linePts;
      endDetail();
    }

    // ---- finalise pooled instanced meshes -------------------------------
    const noShadow = new Set(['puddle', 'graffiti', 'signA', 'signB', 'glow']);
    const dummy = new THREE.Object3D();
    for (const [key, items] of buckets) {
      const sep = key.indexOf('|');
      const geoKey = key.slice(0, sep);
      const matKey = key.slice(sep + 1);
      const im = new THREE.InstancedMesh(D.geo[geoKey], D.mat[matKey] || D.mat.dark, items.length);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it[0], it[1], it[2]);
        dummy.rotation.set(it[6], it[7], it[8]);
        dummy.scale.set(it[3], it[4], it[5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = !noShadow.has(matKey) && geoKey !== 'plane';
      im.receiveShadow = matKey !== 'puddle' && matKey !== 'glow';
      im.name = `dress-${geoKey}-${matKey}`;
      group.add(im);
    }
    this._chunkAttachments.set(k, attachments);
  }

  /**
   * Cheap static skyline landmark outside the corridor wall, one per district,
   * giving each chunk a recognisable silhouette above the backdrop blocks.
   */
  _buildChunkLandmark(g, k) {
    const A = this.assets;
    const L = A.landmark;
    const pal = A.cyber.palettes[k % A.cyber.palettes.length];
    const add = (geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const halo = (x, y, z, color, gain = 0.8) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: z - k * CHUNK_LEN, color, gain });
    };
    const pool = (x, z, r, color, alpha = 0.4, elong = 1.7) => {
      if (this._nightGlow) this._nightGlow.pools.push({ x, y: 0.046, z: z - k * CHUNK_LEN, r, elong, color, alpha });
    };

    if (k === 0) {
      // HARBOR ROW: a big ferris wheel on the east quay side
      const wheel = new THREE.Group();
      wheel.position.set(80, 0, 24);
      wheel.rotation.y = -Math.PI / 2;
      g.add(wheel);
      const rim = new THREE.Mesh(L.torusGeo, L.steel);
      rim.position.y = 19;
      rim.scale.setScalar(15);
      wheel.add(rim);
      const rim2 = new THREE.Mesh(L.torusGeo, L.steel);
      rim2.position.y = 19;
      rim2.scale.setScalar(11.4);
      wheel.add(rim2);
      const spokePts = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        spokePts.push(new THREE.Vector3(0, 19, 0), new THREE.Vector3(Math.cos(a) * 12.6, 19 + Math.sin(a) * 12.6, 0));
      }
      wheel.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokePts), A.crane.line));
      const gondolas = new THREE.InstancedMesh(A.unitBox, A.crane.accent, 12);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * 15, 19 + Math.sin(a) * 15 - 1.1, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(2.1, 1.6, 1.5);
        dummy.updateMatrix();
        gondolas.setMatrixAt(i, dummy.matrix);
      }
      gondolas.frustumCulled = false;
      wheel.add(gondolas);
      const hub = new THREE.Mesh(L.cylGeo, A.crane.accent);
      hub.position.y = 19;
      hub.rotation.x = Math.PI / 2;
      hub.scale.set(1.5, 2.8, 1.5);
      wheel.add(hub);
      const hubLight = new THREE.Mesh(L.sphereGeo, L.glowAmber);
      hubLight.position.set(0, 19, 1.7);
      hubLight.scale.setScalar(1.3);
      wheel.add(hubLight);
      for (const sz of [-2.4, 2.4]) {
        const leg = new THREE.Mesh(A.unitBox, L.steel);
        leg.position.set(0, 10, sz);
        leg.scale.set(1.0, 20, 1.0);
        wheel.add(leg);
      }
      const brace = new THREE.Mesh(A.unitBox, L.steel);
      brace.position.set(0, 9, 0);
      brace.scale.set(0.7, 0.7, 5.2);
      wheel.add(brace);
      add(A.unitBox, A.crane.dark, 80, 0.4, 24, 5.5, 0.8, 7.5);
      add(L.cylGeo, L.glowCyan, 80, 0.9, 24, 2.2, 0.18, 2.2);
      // cyber wheel: glowing cyan/magenta neon rims and lit legs
      const neonRim = new THREE.Mesh(L.torusGeo, pal.neon);
      neonRim.position.set(0, 19, 0.22);
      neonRim.scale.setScalar(15.08);
      wheel.add(neonRim);
      const neonRim2 = new THREE.Mesh(L.torusGeo, pal.neonAlt);
      neonRim2.position.set(0, 19, -0.22);
      neonRim2.scale.setScalar(11.46);
      wheel.add(neonRim2);
      for (const sz of [-2.4, 2.4]) {
        const legNeon = new THREE.Mesh(A.unitBox, pal.neonAlt);
        legNeon.position.set(0, 10, sz + (sz > 0 ? 0.16 : -0.16));
        legNeon.scale.set(0.24, 19, 0.18);
        wheel.add(legNeon);
      }
      const ringNeon = new THREE.Mesh(L.torusGeo, pal.neonWarm);
      ringNeon.position.set(0, 19, 0.6);
      ringNeon.scale.setScalar(4.4);
      wheel.add(ringNeon);
      halo(80, 19.6, 24, pal.main, 0.95);
      halo(80, 34.5, 24, pal.alt, 0.85);
      pool(80, 24, 10, pal.main, 0.55, 1.6);
    } else if (k === 1) {
      // IRONWORKS: blast furnace stack cluster and overhead pipe bridge
      add(A.unitBox, L.brick, -83, 6, -12, 16, 12, 24);
      add(A.unitBox, L.steel, -80, 17, -4, 8, 10, 8);
      add(A.unitBox, L.cone, -80, 24, -4, 5, 5, 5);
      const stacks = [
        [-77, -22, 2.6, 38],
        [-84, -14, 3.0, 46],
        [-78, -4, 2.3, 52],
      ];
      for (const [x, z, r, h] of stacks) {
        add(L.cylGeo, L.brick, x, h / 2, z, r, h, r);
        add(L.cylGeo, A.crane.dark, x, h + 0.7, z, r + 0.35, 1.4, r + 0.35);
        add(L.cylGeo, L.glowAmber, x, h * 0.72, z, r + 0.12, 1.0, r + 0.12);
        add(L.sphereGeo, A.crane.beacon, x, h + 2.0, z, 0.6, 0.6, 0.6);
      }
      add(A.unitBox, A.crane.dark, -80, 21, -18, 3, 2.2, 22, 0, 0.5, 0);
      add(A.unitBox, A.crane.dark, -81, 27, -8, 2.4, 2.0, 26, 0, -0.4, 0);
      add(L.cylGeo, L.glowAmber, -77, 21, -22, 2.7, 0.5, 2.7);
      // cyber foundry: orange/amber/cyan neon furnace trim, stack bands and halos
      add(A.unitBox, pal.neon, -83, 12.12, -12, 16.3, 0.18, 24.3);
      add(A.unitBox, pal.neonWarm, -83, 6.5, -24.16, 15.4, 0.24, 0.2);
      for (const sx of [-1, 1]) {
        add(A.unitBox, pal.neonAlt, -83 + sx * 8.15, 6, -12, 0.2, 11.8, 24.1);
        add(A.unitBox, pal.neonAlt, -80 + sx * 4.15, 17, -4, 0.2, 9.6, 0.2);
      }
      for (const [x, z, r, h] of stacks) {
        add(L.cylGeo, pal.neonAlt, x, h * 0.44, z, r + 0.16, 0.9, r + 0.16);
        add(L.cylGeo, pal.neonWarm, x, h * 0.92, z, r + 0.16, 0.7, r + 0.16);
        halo(x, h + 2.4, z, pal.warm, 0.85);
        halo(x, h * 0.44, z, pal.alt, 0.7);
      }
      add(A.unitBox, pal.neonAlt, -80, 19.88, -18, 3.1, 0.14, 22.2, 0, 0.5, 0);
      add(A.unitBox, pal.neon, -81, 25.98, -8, 2.5, 0.14, 26.2, 0, -0.4, 0);
      halo(-80, 24.2, -4, pal.main, 0.8);
      pool(-80, -14, 11, pal.main, 0.5, 1.7);
    } else if (k === 2) {
      // OLD TOWN: cathedral nave, bell tower, clock face and spire
      add(A.unitBox, L.brick, -81, 10, 12, 18, 20, 30);
      add(A.unitBox, A.crane.dark, -81, 21.4, 12, 19, 2.8, 31);
      add(A.unitBox, L.stone, -76, 20, -4, 9, 40, 9);
      add(L.pyramidGeo, L.cone, -76, 48, -4, 7.4, 16, 7.4, 0, Math.PI / 4, 0);
      add(L.discGeo, A.crane.dark, -71.42, 35, -4, 4.1, 4.1, 1, 0, Math.PI / 2, 0);
      add(L.discGeo, L.glowWarm, -71.34, 35, -4, 3.3, 3.3, 1, 0, Math.PI / 2, 0);
      add(A.unitBox, A.crane.dark, -76, 40.4, -4, 10, 0.8, 10);
      for (const z of [4, 22]) {
        add(A.unitBox, L.stone, -73, 13, z, 4, 26, 4);
        add(L.pyramidGeo, L.cone, -73, 29, z, 3.1, 8, 3.1, 0, Math.PI / 4, 0);
      }
      add(L.cylGeo, L.glowAmber, -76, 56.8, -4, 0.5, 1.6, 0.5);
      // cyber gothic: pink/purple/teal neon cornices, bell tower bands and rose ring
      add(A.unitBox, pal.neon, -81, 20.14, 12, 18.5, 0.2, 30.5);
      add(A.unitBox, pal.neonAlt, -71.88, 10, 12, 0.2, 19.6, 0.26);
      add(A.unitBox, pal.neonAlt, -90.12, 10, 12, 0.2, 19.6, 0.26);
      for (const z of [4, 22]) {
        add(A.unitBox, pal.neonWarm, -73, 26.1, z, 4.2, 0.28, 4.2);
        add(A.unitBox, pal.neonAlt, -71.62, 13, z, 0.16, 25.6, 0.2);
      }
      for (const y of [16, 24, 32, 38]) {
        add(A.unitBox, pal.neonAlt, -76, y, -4, 9.35, 0.42, 9.35);
      }
      for (const sz of [-1, 1]) {
        add(A.unitBox, pal.neon, -71.42, 20, -4 + sz * 4.35, 0.22, 39.4, 0.22);
      }
      add(L.torusGeo, pal.neon, -71.18, 35, -4, 4.35, 4.35, 4.35, 0, Math.PI / 2, 0);
      add(L.cylGeo, pal.neonWarm, -76, 56.9, -4, 0.85, 2.5, 0.85);
      halo(-76, 35, -4, pal.main, 0.9);
      halo(-76, 57.8, -4, pal.alt, 0.8);
      halo(-72, 20, 12, pal.main, 0.68);
      pool(-76, -4, 12, pal.main, 0.5, 1.7);
    } else if (k === 3) {
      // CIVIC MILE: domed civic rotunda plus a glowing relay mast
      add(L.cylGeo, L.stone, 82, 1.0, -20, 10, 2.0, 10);
      add(L.cylGeo, L.stone, 82, 8.0, -20, 8.5, 14, 8.5);
      add(L.cylGeo, A.crane.dark, 82, 15.4, -20, 8.9, 1.2, 8.9);
      add(L.sphereGeo, L.cone, 82, 20, -20, 8.4, 7.6, 8.4);
      add(L.cylGeo, L.stone, 82, 29.6, -20, 2.6, 6.0, 2.6);
      add(L.pyramidGeo, L.cone, 82, 36.4, -20, 3.0, 7.8, 3.0, 0, Math.PI / 4, 0);
      add(L.cylGeo, L.glowCyan, 82, 28.6, -20, 3.1, 0.6, 3.1);
      add(A.unitBox, L.steel, 72, 23, 14, 2.0, 46, 2.0);
      for (const y of [30, 37, 43]) add(A.unitBox, L.glowCyan, 72, y, 14, 2.8, 0.6, 2.8);
      add(L.sphereGeo, A.crane.beacon, 72, 47, 14, 0.8, 0.8, 0.8);
      add(A.unitBox, L.steel, 72, 36, 14, 9, 0.5, 0.5);
      // cyber civic: cyan/violet/gold dome rings, cornices and relay mast glow
      add(L.cylGeo, pal.neon, 82, 15.3, -20, 9.15, 0.52, 9.15);
      add(L.cylGeo, pal.neonWarm, 82, 16.3, -20, 8.72, 0.34, 8.72);
      add(L.torusGeo, pal.neonAlt, 82, 20, -20, 8.78, 8.78, 8.78, Math.PI / 2, 0, 0);
      add(L.cylGeo, pal.neonAlt, 82, 24.4, -20, 6.1, 0.4, 6.1);
      add(L.cylGeo, pal.neonWarm, 82, 32.4, -20, 3.05, 0.42, 3.05);
      for (const y of [20, 26, 34, 40]) {
        add(A.unitBox, pal.neonAlt, 72, y, 14, 2.42, 0.46, 2.42);
      }
      add(A.unitBox, pal.neon, 72, 23, 15.1, 0.2, 44.0, 0.16);
      add(A.unitBox, pal.neonWarm, 72, 44.4, 14.6, 2.6, 0.5, 2.6);
      halo(82, 29.2, -20, pal.main, 0.9);
      halo(72, 47.8, 14, pal.warm, 0.85);
      halo(82, 16, -20, pal.alt, 0.7);
      pool(82, -20, 12, pal.main, 0.5, 1.7);
    } else {
      // THE CORE: mega spire with twin halos rising over the north end cap
      add(A.unitBox, L.steel, 0, 48, -150, 16, 96, 16);
      for (const y of [40, 68, 88]) add(A.unitBox, L.glowRose, 0, y, -150, 18, 1.6, 18);
      add(A.unitBox, L.steel, -13, 58, -150, 12, 22, 12);
      add(A.unitBox, L.steel, 13, 58, -150, 12, 22, 12);
      add(L.torusGeo, L.glowRose, 0, 74, -150, 25, 25, 25, Math.PI / 2, 0, 0);
      add(L.torusGeo, L.glowCyan, 0, 92, -150, 16, 16, 16, Math.PI / 2, 0, 0);
      add(L.pyramidGeo, L.cone, 0, 110, -150, 7.2, 28, 7.2, 0, Math.PI / 4, 0);
      add(L.sphereGeo, L.glowCyan, 0, 125, -150, 1.5, 1.5, 1.5);
      add(A.unitBox, L.steel, -26, 24, -140, 10, 48, 10);
      add(A.unitBox, L.steel, 26, 20, -140, 10, 40, 10);
      add(A.unitBox, L.glowRose, -26, 48, -140, 11, 1.2, 11);
      add(A.unitBox, L.glowCyan, 26, 40, -140, 11, 1.2, 11);
      // cyber core: red/hot-pink/cyan seams, extra rings and spire halos
      add(A.unitBox, pal.neon, 0, 48, -141.86, 0.5, 92, 0.32);
      for (const sx of [-1, 1]) {
        add(A.unitBox, pal.neonAlt, sx * 8.1, 48, -141.9, 0.34, 92, 0.32);
        add(A.unitBox, pal.neonAlt, sx * 8.1, 48, -158.1, 0.34, 92, 0.32);
      }
      for (const y of [54, 78, 96]) add(A.unitBox, pal.neon, 0, y, -150, 16.9, 1.1, 16.9);
      add(L.torusGeo, pal.neonAlt, 0, 60, -150, 22.4, 22.4, 22.4, Math.PI / 2, 0, 0);
      add(L.torusGeo, pal.neonWarm, 0, 82, -150, 18.2, 18.2, 18.2, Math.PI / 2, 0, 0);
      add(A.unitBox, pal.neonWarm, 0, 106, -150, 1.1, 18, 1.1);
      for (const sx of [-1, 1]) {
        add(A.unitBox, pal.neonAlt, sx * 26, 24, -134.9, 0.32, 46, 0.3);
        add(A.unitBox, pal.neon, sx * 26, 24, -145.1, 0.32, 46, 0.3);
        add(A.unitBox, pal.neon, sx * 26, 48.4, -140, 1.0, 0.7, 10.0);
        halo(sx * 26, 49.2, -140, sx < 0 ? pal.main : pal.alt, 0.84);
      }
      halo(0, 97, -150, pal.main, 0.95);
      halo(0, 125, -150, pal.alt, 1.0);
      halo(0, 60, -150, pal.alt, 0.75);
      pool(0, -140, 16, pal.main, 0.5, 1.6);
    }
  }

  /**
   * Cyberpunk visual pass + support-aware rooftop rails / hazard markers.
   * Opaque shared-material meshes merge in _mergeStaticWorld; additive glow
   * pools go to the single instanced night-glow pass; rails, neon crowns and
   * hazard signage live in attachment groups so they fall with their blocks.
   */
  _buildChunkCyber(g, k) {
    const A = this.assets;
    const C = A.cyber;
    const H = A.hazard;
    const pal = C.palettes[k % C.palettes.length];
    const rand = mulberry32(0xc1b3 + k * 977);

    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, cast = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = cast;
      m.receiveShadow = false;
      g.add(m);
      return m;
    };
    const box = (mat, x, y, z, w, h, d, ry = 0, cast = false) => add(A.unitBox, mat, x, y, z, w, h, d, 0, ry, 0, cast);
    const plane = (mat, x, y, z, w, h, ry = 0) => add(A.unitPlane, mat, x, y, z, w, h, 1, 0, ry, 0, false);
    const pool = (x, zLocal, r, color, alpha = 0.45, elong = 1.7) => {
      if (this._nightGlow) this._nightGlow.pools.push({ x, y: 0.046, z: zLocal - k * CHUNK_LEN, r, elong, color, alpha });
    };
    const halo = (x, y, zLocal, color, gain = 0.8) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: zLocal - k * CHUNK_LEN, color, gain });
    };

    // ---- 1. LED strips: corridor walls, quay walls, kerb edges -----------
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = -52 + i * 34 + (sx > 0 ? 11 : 0);
        box(i % 2 === 0 ? pal.neon : pal.neonDim, sx * 68.68, 1.92, z, 0.06, 0.12, 12.0);
        box(pal.neonAlt, sx * 68.68, 0.34, z + 8, 0.05, 0.08, 5.0);
      }
      for (let i = 0; i < 3; i++) {
        const z = -44 + i * 41 + (sx > 0 ? 18 : 0);
        box(C.chrome, sx * 68.32, 1.35, z, 0.42, 2.7, 0.42, 0, true);
        box(pal.neon, sx * 67.98, 1.6, z, 0.05, 1.4, 0.1);
      }
      box(pal.neonDim, sx * 14.42, 0.085, 42.2, 0.07, 0.05, 44.0);
      box(pal.neonDim, sx * 14.42, 0.085, -34.5, 0.07, 0.05, 59.6);
    }
    box(pal.neon, 0, -0.08, CANAL.zMin + 0.36, 252, 0.09, 0.06);
    box(pal.neonAlt, 0, -0.08, CANAL.zMax - 0.36, 252, 0.09, 0.06);
    pool(-27, CANAL.zMin - 1.3, 12, pal.main, 0.34, 0.32);
    pool(29, CANAL.zMax + 1.3, 12, pal.alt, 0.32, 0.32);

    // ---- 2. District gate neon arch over the central avenue --------------
    const archZ = 57.5;
    for (const sx of [-1, 1]) {
      box(C.dark, sx * 13.9, 3.7, archZ, 0.44, 7.4, 0.44, 0, true);
      box(C.chrome, sx * 13.9, 0.28, archZ, 0.78, 0.56, 0.78, 0, true);
      box(pal.neon, sx * 13.9, 3.7, archZ + 0.24, 0.1, 6.9, 0.05);
      box(pal.neonAlt, sx * 13.9, 3.7, archZ - 0.24, 0.1, 6.9, 0.05);
    }
    box(C.dark, 0, 7.35, archZ, 28.2, 0.62, 0.52, 0, true);
    box(pal.neon, 0, 7.03, archZ, 27.0, 0.1, 0.58);
    box(pal.neonWarm, 0, 7.69, archZ, 27.4, 0.08, 0.56);
    box(C.dark, 0, 8.85, archZ, 10.6, 2.1, 0.24);
    const gateSign = A.street.signMats[k % A.street.signMats.length];
    plane(gateSign, 0, 8.85, archZ + 0.14, 10.0, 1.9, 0);
    plane(gateSign, 0, 8.85, archZ - 0.14, 10.0, 1.9, Math.PI);
    box(pal.neonWarm, -5.4, 8.85, archZ, 0.14, 2.2, 0.42);
    box(pal.neonWarm, 5.4, 8.85, archZ, 0.14, 2.2, 0.42);
    pool(0, archZ - 1.2, 8.0, pal.main, 0.42, 1.3);
    halo(0, 8.9, archZ, pal.main, 0.9);
    pool(0, archZ - 5.4, 5.4, pal.warm, 0.34, 1.8);

    // ---- 3. Neon signage on the corridor walls + holo billboards ---------
    const wallSigns = [
      { side: -1, z: 32, mat: 0 },
      { side: 1, z: 8, mat: 1 },
      { side: -1, z: -28, mat: 2 },
      { side: 1, z: -52, mat: 3 },
    ];
    for (const ws of wallSigns) {
      const signIdx = (ws.mat + k) % C.signs.length;
      const x = ws.side * 68.5;
      const ry = ws.side < 0 ? Math.PI / 2 : -Math.PI / 2;
      plane(C.signs[signIdx], x, 4.2, ws.z, 9.0, 3.05, ry);
      box(C.dark, ws.side * 68.6, 4.2, ws.z, 0.1, 3.3, 9.3);
      box(pal.neon, ws.side * 68.5, 5.95, ws.z, 0.06, 0.1, 9.0);
      for (const pz of [-3.6, 3.6]) {
        box(C.dark, ws.side * 68.6, 2.6, ws.z + pz, 0.16, 5.2, 0.16, 0, true);
      }
      pool(ws.side * 62, ws.z, 4.2, pal.main, 0.28, 2.2);
      halo(ws.side * 68.1, 4.4, ws.z, pal.main, 0.8);
    }

    // Free-standing holo billboard monoliths outside the corridor walls.
    const holoZ = [-42, -8, 26, 50];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const z = holoZ[(i + (sx > 0 ? 1 : 0) + k) % holoZ.length] + (rand() - 0.5) * 6;
        const x = sx * (76 + rand() * 4);
        const w = 6.2 + rand() * 1.8;
        const h = 14 + rand() * 8;
        box(C.dark, x, h / 2, z, w + 0.8, h, 1.4, 0, true);
        box(C.chrome, x, h + 0.7, z, w + 1.1, 0.5, 1.6);
        box(pal.neon, x, h + 1.0, z, w + 0.9, 0.1, 1.7);
        box(pal.neonAlt, x - sx * (w * 0.5 + 0.45), h / 2, z, 0.08, h * 0.82, 0.1);
        const holoMat = C.holos[(i + k + (sx > 0 ? 2 : 0)) % C.holos.length];
        plane(holoMat, x, h * 0.56, z + 0.74, w * 0.72, h * 0.72, 0);
        const stripMat = C.holoTowers[k % C.holoTowers.length];
        const sideH = h * 0.78;
        plane(stripMat, x - sx * (w * 0.5 + 0.44), sideH * 0.5, z, sideH * 0.25, sideH, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        box(C.chrome, x - sx * 1.4, h + 2.2, z, 0.12, 3.2, 0.12);
        box(C.chrome, x + sx * 0.9, h + 1.9, z, 0.1, 2.6, 0.1);
        box(pal.neonWarm, x - sx * 1.4, h + 3.9, z, 0.22, 0.22, 0.22);
        pool(sx * 62, z, 4.4, pal.main, 0.3, 1.9);
        halo(x, h * 0.72, z, pal.main, 0.78);
        halo(x - sx * 1.4, h + 3.9, z, pal.warm, 0.7);
      }
    }

    // Skyline holo towers beyond the corridor (far backdrop, merged).
    for (const sx of [-1, 1]) {
      const x = sx * (ARENA.wall + 9.5 + rand() * 2.0);
      const z = -55 + rand() * 110;
      const h = 26 + rand() * 15;
      box(C.dark, x, h / 2, z, 7.5, h, 7.5, 0, true);
      box(C.chrome, x, h + 1.0, z, 8.4, 0.9, 8.4);
      const stripMat = C.holoTowers[k % C.holoTowers.length];
      const faceX = x - sx * 3.86;
      const ry = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      plane(stripMat, faceX, h * 0.62, z, h * 0.3, h * 0.72, ry);
      plane(stripMat, x, h * 0.62, z + 3.81, 5.2, h * 0.72, 0);
      box(pal.neon, x, h + 1.65, z, 8.2, 0.12, 8.2);
      box(pal.neonWarm, x, h + 2.1, z, 0.28, 0.28, 0.28);
      box(pal.neon, x - sx * 3.78, h * 0.5, z + 3.78, 0.12, h * 0.94, 0.12);
      halo(x, h + 2.4, z, pal.warm, 0.74);
      halo(faceX, h * 0.62, z, pal.main, 0.66);
    }

    // ---- 4. Holo kiosks + drone pad (validated free cells) ----------------
    const cp = CYBER_PROP_CELLS[k] || CYBER_PROP_CELLS[0];
    for (const [kc, kz] of cp.kiosks) {
      const x = kc * CELL;
      const z = kz * CELL;
      box(C.dark, x, 0.09, z, 1.5, 0.18, 1.25, 0, true);
      box(C.dark, x, 1.02, z, 0.95, 1.7, 0.62, 0, true);
      box(C.chrome, x, 1.92, z, 1.06, 0.12, 0.72);
      box(pal.neon, x, 0.2, z, 1.08, 0.06, 0.7);
      plane(pal.neonAlt, x, 1.25, z + 0.33, 0.72, 0.9, 0);
      plane(C.signs[(k + kc + 6) % C.signs.length], x, 2.42, z + 0.02, 1.7, 0.58, 0);
      box(C.chrome, x, 2.2, z, 0.07, 0.36, 0.07);
      pool(x, z, 2.6, pal.alt, 0.38, 1.5);
      halo(x, 2.62, z, pal.alt, 0.68);
    }
    {
      const [pc, pz] = cp.pad;
      const x = pc * CELL;
      const z = pz * CELL;
      add(A.landmark.cylGeo, C.dark, x, 0.09, z, 1.75, 0.18, 1.75, 0, 0, 0, true);
      add(A.landmark.torusGeo, pal.neon, x, 0.2, z, 1.35, 1.35, 1.35, Math.PI / 2, 0, 0);
      add(A.landmark.cylGeo, pal.neonWarm, x, 0.21, z, 0.42, 0.04, 0.42);
      box(C.chrome, x + 2.0, 1.5, z, 0.1, 3.0, 0.1);
      box(pal.neon, x + 2.0, 3.05, z, 0.26, 0.26, 0.26);
      pool(x, z, 3.0, pal.warm, 0.34, 1.5);
      halo(x + 2.0, 3.2, z, pal.warm, 0.72);
      halo(x, 0.35, z, pal.main, 0.46);
    }

    // ---- 5. Rooftop route rails + neon edge lighting (support-aware) ------
    for (const route of CACHE_ROUTES[k] || []) {
      const items = [];
      const probes = [];
      const deck = (c0, iz0, levels, openSide) => {
        const topY = levels * CELL;
        const cx = (c0 + 0.5) * CELL;
        const cz = (iz0 + 0.5) * CELL;
        const half = CELL;
        const railH = 0.92;
        for (let dc = 0; dc <= 1; dc++) {
          for (let dz = 0; dz <= 1; dz++) {
            probes.push([(c0 + dc) * CELL, (levels - 1) * CELL + HALF, (iz0 + dz) * CELL]);
          }
        }
        // neon edge strips framing the deck
        items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: topY + 0.045, z: cz - half + 0.07, sx: 2 * half, sy: 0.07, sz: 0.09 });
        items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: topY + 0.045, z: cz + half - 0.07, sx: 2 * half, sy: 0.07, sz: 0.09 });
        items.push({ geo: A.unitBox, mat: pal.neon, x: cx - half + 0.07, y: topY + 0.045, z: cz, sx: 0.09, sy: 0.07, sz: 2 * half });
        items.push({ geo: A.unitBox, mat: pal.neon, x: cx + half - 0.07, y: topY + 0.045, z: cz, sx: 0.09, sy: 0.07, sz: 2 * half });
        const sides = [
          { id: 'N', x: cx, z: cz - half + 0.09, alongZ: false, len: 2 * half - 0.18 },
          { id: 'S', x: cx, z: cz + half - 0.09, alongZ: false, len: 2 * half - 0.18 },
          { id: 'W', x: cx - half + 0.09, z: cz, alongZ: true, len: 2 * half - 0.18 },
          { id: 'E', x: cx + half - 0.09, z: cz, alongZ: true, len: 2 * half - 0.18 },
        ];
        for (const side of sides) {
          if (side.id === openSide) continue;
          items.push({
            geo: A.unitBox, mat: C.chrome, x: side.x, y: topY + railH, z: side.z,
            sx: side.alongZ ? 0.07 : side.len, sy: 0.07, sz: side.alongZ ? side.len : 0.07,
          });
          for (let i = 0; i <= 4; i++) {
            const t = -side.len * 0.5 + (side.len * i) / 4;
            items.push({
              geo: A.unitBox, mat: C.dark,
              x: side.x + (side.alongZ ? 0 : t), y: topY + railH * 0.5, z: side.z + (side.alongZ ? t : 0),
              sx: 0.06, sy: railH, sz: 0.06,
            });
          }
          items.push({
            geo: A.unitBox, mat: pal.neonAlt, x: side.x, y: topY + 0.6, z: side.z,
            sx: side.alongZ ? 0.045 : side.len * 0.92, sy: 0.045, sz: side.alongZ ? side.len * 0.92 : 0.045,
          });
        }
        // corner beacon mast
        const bx = cx - half + 0.16;
        const bz = cz - half + 0.16;
        items.push({ geo: A.unitBox, mat: C.chrome, x: bx, y: topY + 0.85, z: bz, sx: 0.08, sy: 1.7, sz: 0.08 });
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: bx, y: topY + 1.78, z: bz, sx: 0.22, sy: 0.22, sz: 0.22 });
      };
      const openUpper = route.lowerCells ? (route.lowerCells[1] > route.cells[1] ? 'S' : 'N') : 'S';
      deck(route.cells[0], route.cells[1], route.levels, openUpper);
      if (route.lowerCells) {
        deck(route.lowerCells[0], route.lowerCells[1], 2, route.lowerCells[1] > route.cells[1] ? 'N' : 'S');
      }
      // holo terminal beside the cache on the upper deck
      const ucx = (route.cells[0] + 0.5) * CELL;
      const ucz = (route.cells[1] + 0.5) * CELL;
      const utop = route.levels * CELL;
      items.push({ geo: A.unitBox, mat: C.dark, x: ucx + CELL - 0.42, y: utop + 0.42, z: ucz + CELL - 0.42, sx: 0.52, sy: 0.72, sz: 0.46 });
      items.push({ geo: A.unitBox, mat: pal.neonAlt, x: ucx + CELL - 0.42, y: utop + 0.62, z: ucz + CELL - 0.68, sx: 0.36, sy: 0.24, sz: 0.04 });
      this._addCyberAttachment(k, g, 'rooftop-rail', probes, items, {
        rule: 'all', debrisCount: 7, palette: ['#9fb2c4', '#ffcf3f'],
      });
      pool(ucx, ucz, 4.6, pal.main, 0.3, 1.4);
    }

    // ---- 6. Hazard signage, warning lights + ground zone decals -----------
    for (const spec of HAZARD_SPECS[k] || []) {
      const t = HAZARD_TUNING[spec.kind];
      const geo = hazardGeometry(spec);
      const { cx, cz, halfW, halfD, topY, probes } = geo;
      const faceDir = cx >= 0 ? -1 : 1;
      const items = [];
      const signW = spec.kind === 'gasometer' ? 4.6 : spec.kind === 'fuel_depot' ? 2.4 : spec.kind === 'water_tower' ? 3.4 : 3.2;
      const signH = signW / 3.2;
      const signY = spec.kind === 'gasometer' ? 5.4 : spec.kind === 'water_tower' ? 4.6 : spec.kind === 'crane' ? 4.4 : spec.kind === 'transformer' ? 2.6 : 5.8;
      const bandY = spec.kind === 'gasometer' ? 2.6 : spec.kind === 'water_tower' ? 1.5 : spec.kind === 'crane' ? 2.1 : spec.kind === 'transformer' ? 1.0 : 8.4;
      const bandD = spec.kind === 'gasometer' ? 9.4 : spec.kind === 'water_tower' ? 4.6 : spec.kind === 'crane' ? 2.2 : spec.kind === 'transformer' ? 4.6 : 2.2;
      items.push({ geo: A.unitBox, mat: H.bandMat, x: cx + faceDir * (halfW + 0.05), y: bandY, z: cz, sx: 0.08, sy: 0.62, sz: bandD });
      items.push({
        geo: A.unitPlane, mat: H.signMats[spec.kind], x: cx + faceDir * (halfW + 0.38), y: signY, z: cz,
        sx: signW, sy: signH, sz: 1, ry: faceDir > 0 ? Math.PI / 2 : -Math.PI / 2,
      });
      const lamps = [];
      if (spec.kind === 'gasometer') {
        lamps.push([cx, topY + 0.45, cz]);
        lamps.push([cx + faceDir * (halfW - 0.5), topY - 0.5, cz + halfD - 0.6]);
        lamps.push([cx + faceDir * (halfW - 0.5), topY - 0.5, cz - halfD + 0.6]);
      } else if (spec.kind === 'water_tower') {
        lamps.push([cx, topY + 0.45, cz]);
        lamps.push([cx + faceDir * (halfW - 0.25), topY - 2.3, cz]);
      } else if (spec.kind === 'crane') {
        lamps.push([cx + faceDir * 1.0, 6.4, cz]);
        lamps.push([cx, 10.6, cz]);
        // suspended load visual (matches the load dropped when the crane fails)
        items.push({ geo: A.unitBox, mat: C.dark, x: cx + faceDir * 1.9, y: 8.2, z: cz, sx: 0.08, sy: 2.2, sz: 0.08 });
        items.push({ geo: A.unitBox, mat: H.bandMat, x: cx + faceDir * 1.9, y: 6.9, z: cz, sx: 1.4, sy: 1.15, sz: 1.4 });
        lamps.push([cx + faceDir * 1.9, 7.6, cz]);
      } else if (spec.kind === 'transformer') {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            lamps.push([cx + sx * (halfW - 0.45), topY + 0.35, cz + sz * (halfD - 0.45)]);
          }
        }
      } else {
        lamps.push([cx - 2.5, topY + 0.35, cz]);
        lamps.push([cx + 2.5, topY + 0.35, cz]);
      }
      for (const [lx, ly, lz] of lamps) {
        items.push({ geo: A.unitBox, mat: H.lampMats[spec.kind], x: lx, y: ly, z: lz, sx: 0.3, sy: 0.3, sz: 0.3 });
      }
      this._addCyberAttachment(k, g, `hazard-${spec.kind}`, probes, items, {
        rule: 'majority', debrisCount: 8, palette: [t.accent, '#ffcf3f', '#2a2f36'],
      });
      this._hazardZones.push({
        x: cx, y: 0.036, z: cz - k * CHUNK_LEN,
        ry: (k * 0.7 + cx * 0.013) % Math.PI,
        scale: t.radius * 1.9, color: t.zoneColor, alpha: 0.85,
      });
      pool(cx, cz, Math.min(9, t.radius * 0.6), t.zoneColor, 0.3, 1.5);
    }

    // ---- 7. Rooftop neon crown on one low roof (support-aware) ------------
    const crown = ROOF_CROWNS[k];
    if (crown) {
      const topY = (crown.iy + 1) * CELL;
      const xMin = (crown.cMin - 0.5) * CELL + 0.08;
      const xMax = (crown.cMax + 0.5) * CELL - 0.08;
      const zMin = (crown.izMin - 0.5) * CELL + 0.08;
      const zMax = (crown.izMax + 0.5) * CELL - 0.08;
      const cx = (xMin + xMax) * 0.5;
      const cz = (zMin + zMax) * 0.5;
      const w = xMax - xMin;
      const d = zMax - zMin;
      const items = [];
      const probes = [];
      for (let cc = crown.cMin; cc <= crown.cMax; cc++) {
        for (let iz = crown.izMin; iz <= crown.izMax; iz++) {
          const edgeC = cc === crown.cMin || cc === crown.cMax;
          const edgeZ = iz === crown.izMin || iz === crown.izMax;
          if (edgeC || edgeZ) probes.push([cc * CELL, crown.iy * CELL + HALF, iz * CELL]);
        }
      }
      items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: topY + 0.07, z: zMin, sx: w, sy: 0.09, sz: 0.1 });
      items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: topY + 0.07, z: zMax, sx: w, sy: 0.09, sz: 0.1 });
      items.push({ geo: A.unitBox, mat: pal[crown.tone], x: xMin, y: topY + 0.07, z: cz, sx: 0.1, sy: 0.09, sz: d });
      items.push({ geo: A.unitBox, mat: pal[crown.tone], x: xMax, y: topY + 0.07, z: cz, sx: 0.1, sy: 0.09, sz: d });
      for (const [lx, lz] of [[xMin, zMin], [xMax, zMin], [xMin, zMax], [xMax, zMax]]) {
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: lx, y: topY + 0.28, z: lz, sx: 0.2, sy: 0.44, sz: 0.2 });
      }
      this._addCyberAttachment(k, g, 'roof-crown', probes, items, {
        rule: 'majority', debrisCount: 6, palette: ['#ffcf3f', '#8f9498'],
      });
      pool(cx, cz, Math.min(8, Math.max(w, d) * 0.7), pal.main, 0.26, 1.5);
      halo(cx, topY + 0.55, cz, pal.main, 0.62);
    }
  }


  /**
   * Neon overload pass: corridor-wall LED rails, blade signs and glowing
   * storefront bays; quay bollards and neon bridgehead arches; street light
   * pylons and glow pools; kiosk / pad storefront glow; floating skyline holo
   * rings; and support-aware neon on the destructible landmark towers.
   * Static pieces merge in _mergeStaticWorld; tower neon uses the attachment
   * system so it drops with its supporting blocks.
   */
  _buildChunkNeon(g, k) {
    const A = this.assets;
    const C = A.cyber;
    const pal = C.palettes[k % C.palettes.length];
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const box = (mat, x, y, z, w, h, d, ry = 0) => add(A.unitBox, mat, x, y, z, w, h, d, 0, ry, 0);
    const plane = (mat, x, y, z, w, h, ry = 0) => add(A.unitPlane, mat, x, y, z, w, h, 1, 0, ry, 0);
    const pool = (x, zLocal, r, color, alpha = 0.45, elong = 1.7) => {
      if (this._nightGlow) this._nightGlow.pools.push({ x, y: 0.046, z: zLocal - k * CHUNK_LEN, r, elong, color, alpha });
    };
    const halo = (x, y, zLocal, color, gain = 0.8) => {
      if (this._nightGlow) this._nightGlow.halos.push({ x, y, z: zLocal - k * CHUNK_LEN, color, gain });
    };
    const store = C.storefronts[k % C.storefronts.length];
    const marq = C.marquees[k % C.marquees.length];

    // ---- 1. Corridor-wall LED rails, light posts, blade signs, storefronts
    const bladeZ = [-40, 18, 48];
    const portalZ = [-54, -12, 22, 56];
    for (const sx of [-1, 1]) {
      const ix = sx * 68.6;
      const inwardRy = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const z = -58 + i * 23.2;
        box(i % 2 === 0 ? pal.neon : pal.neonDim, ix, 2.3, z, 0.08, 0.1, 20.8);
      }
      for (let i = 0; i < 7; i++) {
        const z = -60 + i * 19.5 + (sx > 0 ? 3.2 : 0);
        box(i % 2 === 0 ? pal.neonAlt : pal.neon, ix, 0.55, z, 0.07, 0.08, 12.0);
      }
      for (let i = 0; i < 6; i++) {
        const z = -55 + i * 22.6 + (sx > 0 ? 8 : 0);
        box(C.dark, sx * 68.85, 1.25, z, 0.24, 2.5, 0.24);
        box(pal.neon, ix, 1.3, z, 0.07, 2.05, 0.1);
        box(pal.neonAlt, ix, 2.42, z, 0.2, 0.12, 0.32);
        box(pal.neonWarm, ix, 0.16, z, 0.26, 0.14, 0.26);
        halo(sx * 68.2, 2.5, z, pal.main, 0.55);
      }
      for (let i = 0; i < bladeZ.length; i++) {
        const z = bladeZ[i];
        const bx = sx * 67.95;
        const bm = C.blades[(k * 2 + i + (sx > 0 ? 1 : 0)) % C.blades.length];
        box(C.dark, bx, 5.35, z, 2.15, 5.9, 0.14);
        plane(bm, bx, 5.35, z + 0.093, 1.95, 5.6, 0);
        plane(bm, bx, 5.35, z - 0.093, 1.95, 5.6, Math.PI);
        box(pal.neon, bx, 8.34, z, 2.3, 0.1, 0.18);
        box(pal.neonAlt, bx, 2.36, z, 2.3, 0.1, 0.18);
        for (const ay of [8.25, 2.45]) box(C.chrome, sx * 68.35, ay, z, 1.02, 0.12, 0.14);
        halo(bx, 5.35, z, pal.alt, 0.78);
        pool(sx * 62, z, 4.6, pal.main, 0.36, 2.2);
      }
      for (let i = 0; i < portalZ.length; i++) {
        const z = portalZ[i] + (k % 2 === 0 ? 0 : 4) + (sx > 0 ? 2 : 0);
        box(C.dark, sx * 68.55, 2.05, z, 0.2, 3.2, 6.4);
        plane(store, sx * 68.38, 2.05, z, 5.6, 2.5, inwardRy);
        plane(marq, sx * 68.34, 3.62, z, 5.8, 0.58, inwardRy);
        box(pal.neon, sx * 68.31, 0.62, z, 0.06, 0.09, 5.8);
        box(pal.neonAlt, sx * 68.31, 4.28, z, 0.06, 0.09, 5.8);
        halo(sx * 67.6, 2.8, z, pal.main, 0.7);
        pool(sx * 63.5, z, 5.0, pal.main, 0.34, 1.7);
      }
    }

    // ---- 2. Quay bollards, edge light lines and neon bridgehead arches
    const bridgeSpans = BRIDGES.map((b) => [
      (b.cols[0] - 0.5) * CELL - 0.95,
      (b.cols[b.cols.length - 1] + 0.5) * CELL + 0.95,
    ]);
    for (const side of [-1, 1]) {
      const zq = side > 0 ? CANAL.zMax + 0.95 : CANAL.zMin - 0.95;
      let bi = 0;
      for (let x = -64; x <= 64; x += 10.5) {
        if (bridgeSpans.some(([a, b]) => x > a - 0.4 && x < b + 0.4)) continue;
        const cmat = bi % 2 === 0 ? pal.neon : pal.neonAlt;
        const chex = bi % 2 === 0 ? pal.main : pal.alt;
        box(C.chrome, x, 0.48, zq, 0.15, 0.96, 0.15);
        box(C.dark, x, 0.08, zq, 0.3, 0.16, 0.3);
        box(cmat, x, 1.04, zq, 0.2, 0.16, 0.2);
        box(pal.neonWarm, x, 0.72, zq + side * 0.1, 0.1, 0.12, 0.06);
        pool(x, zq - side * 0.8, 2.2, chex, 0.4, 1.6);
        halo(x, 1.25, zq, chex, 0.55);
        bi++;
      }
      for (let i = 0; i < 9; i++) {
        const x = -62 + i * 15.5;
        if (bridgeSpans.some(([a, b]) => x > a - 5 && x < b + 5)) continue;
        box(i % 2 === 0 ? pal.neonAlt : pal.neonWarm, x, 0.1, zq - side * 0.82, 9.2, 0.05, 0.08);
      }
    }
    for (const bridge of BRIDGES) {
      const xMin = (bridge.cols[0] - 0.5) * CELL;
      const xMax = (bridge.cols[bridge.cols.length - 1] + 0.5) * CELL;
      const cx = (xMin + xMax) * 0.5;
      const w = xMax - xMin;
      for (const side of [-1, 1]) {
        const z = side > 0 ? CANAL.zMax + 2.6 : CANAL.zMin - 2.6;
        for (const px of [xMin - 0.92, xMax + 0.92]) {
          box(C.dark, px, 2.3, z, 0.26, 4.6, 0.26);
          box(C.chrome, px, 0.18, z, 0.56, 0.36, 0.56);
          box(pal.neon, px, 2.5, z + 0.15, 0.07, 4.0, 0.06);
          box(pal.neonAlt, px, 2.5, z - 0.15, 0.07, 4.0, 0.06);
          box(pal.neonWarm, px, 4.72, z, 0.3, 0.3, 0.3);
          halo(px, 4.7, z, pal.warm, 0.62);
        }
        box(C.dark, cx, 4.86, z, w + 2.36, 0.34, 0.32);
        box(pal.neon, cx, 4.64, z, w + 1.9, 0.1, 0.2);
        box(pal.neonAlt, cx, 5.06, z, w + 2.1, 0.08, 0.22);
        const mw = Math.min(w * 0.86, 7.6);
        plane(marq, cx, 4.28, z + 0.02, mw, 0.5, 0);
        plane(marq, cx, 4.28, z - 0.02, mw, 0.5, Math.PI);
        pool(cx, z + side * 1.2, 5.6, side > 0 ? pal.main : pal.alt, 0.42, 1.4);
        halo(cx, 5.1, z, pal.main, 0.8);
      }
    }

    // ---- 3. Street-level neon pylons, sidewalk guide lines and pools -----
    const pylonDefs = [
      [15.9, 23.6, 1], [-15.9, 31.0, -1], [15.9, 37.4, 1], [-15.9, 45.2, -1],
      [15.9, 53.2, 1], [-15.9, 59.4, -1], [-15.9, -21.8, -1], [15.9, -30.4, 1],
      [-15.9, -36.2, -1], [15.9, -42.4, 1], [-15.9, -50.6, -1], [15.9, -57.6, 1],
    ];
    for (let i = 0; i < pylonDefs.length; i++) {
      const [px, pz, side] = pylonDefs[i];
      const mat = i % 3 === 0 ? pal.neonWarm : i % 2 === 0 ? pal.neonAlt : pal.neon;
      const chex = i % 3 === 0 ? pal.warm : i % 2 === 0 ? pal.alt : pal.main;
      box(C.dark, px, 0.18, pz, 0.34, 0.24, 0.34);
      box(C.chrome, px, 1.3, pz, 0.12, 2.3, 0.12);
      box(mat, px, 1.95, pz, 0.17, 0.62, 0.17);
      box(mat, px - side * 0.24, 2.18, pz, 0.4, 0.08, 0.08);
      box(C.dark, px, 2.46, pz, 0.25, 0.14, 0.25);
      box(pal.neonWarm, px, 2.62, pz, 0.15, 0.15, 0.15);
      pool(px - side * 0.7, pz, 2.6, chex, 0.42, 1.8);
      halo(px, 2.62, pz, chex, 0.62);
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const z = -60 + i * 11 + (sx > 0 ? 2.4 : 0);
        box(i % 2 === 0 ? pal.neonDim : pal.neon, sx * 14.62, 0.09, z, 0.07, 0.05, 5.2);
      }
    }
    const accentZ = [-58, -44, -30, -18, 22, 34, 46, 58];
    for (let i = 0; i < accentZ.length; i++) {
      const sx = i % 2 === 0 ? 1 : -1;
      const c = i % 3 === 0 ? pal.warm : i % 3 === 1 ? pal.main : pal.alt;
      pool(sx * 11.5, accentZ[i], 4.4 + (i % 3) * 0.6, c, 0.26, 1.9);
    }

    // ---- 4. Kiosk storefront glow, blade signs and drone pad rings --------
    const cp = CYBER_PROP_CELLS[k] || CYBER_PROP_CELLS[0];
    for (let ki = 0; ki < cp.kiosks.length; ki++) {
      const [kc, kz] = cp.kiosks[ki];
      const x = kc * CELL;
      const z = kz * CELL;
      plane(store, x + 0.49, 1.25, z, 0.96, 0.78, Math.PI / 2);
      plane(store, x - 0.49, 1.25, z, 0.96, 0.78, -Math.PI / 2);
      plane(marq, x, 2.1, z + 0.36, 1.6, 0.3, 0);
      plane(marq, x, 2.1, z - 0.36, 1.6, 0.3, Math.PI);
      box(pal.neon, x, 2.28, z + 0.34, 1.7, 0.07, 0.08);
      box(pal.neonAlt, x, 0.22, z + 0.36, 1.5, 0.06, 0.08);
      const sxP = x + 1.0;
      const szP = z - 0.55;
      const bm = C.blades[(k * 2 + ki) % C.blades.length];
      box(C.chrome, sxP, 1.35, szP, 0.12, 2.7, 0.12);
      box(C.dark, sxP, 3.05, szP, 0.86, 2.1, 0.1);
      plane(bm, sxP, 3.05, szP + 0.07, 0.76, 1.98, 0);
      plane(bm, sxP, 3.05, szP - 0.07, 0.76, 1.98, Math.PI);
      box(pal.neonWarm, sxP, 4.2, szP, 1.0, 0.12, 0.18);
      halo(sxP, 3.4, szP, pal.alt, 0.7);
      halo(x, 2.5, z, pal.alt, 0.62);
      pool(x, z, 3.4, ki % 2 === 0 ? pal.main : pal.alt, 0.48, 1.7);
    }
    {
      const [pc, pz] = cp.pad;
      const x = pc * CELL;
      const z = pz * CELL;
      add(A.landmark.torusGeo, pal.neonAlt, x, 0.14, z, 2.05, 2.05, 2.05, Math.PI / 2, 0, 0);
      add(A.landmark.torusGeo, pal.neonWarm, x, 0.26, z, 0.9, 0.9, 0.9, Math.PI / 2, 0, 0);
      for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
        box(C.chrome, x + ox, 0.7, z + oz, 0.12, 1.4, 0.12);
        box(pal.neon, x + ox, 1.48, z + oz, 0.2, 0.2, 0.2);
        halo(x + ox, 1.56, z + oz, pal.main, 0.52);
      }
      pool(x, z, 4.2, pal.alt, 0.42, 1.6);
      halo(x, 1.7, z, pal.main, 0.66);
    }

    // ---- 5. Floating skyline holo rings / beacon columns -------------------
    const ringDefs = [
      { x: -86, y: 67, z: -34, s: 5.5, m: pal.neon, c: pal.neonAlt, col: pal.main, flat: false },
      { x: 92, y: 74, z: 2, s: 6.4, m: pal.neonAlt, c: pal.neonWarm, col: pal.alt, flat: true },
      { x: -95, y: 81, z: 38, s: 7.2, m: pal.neonWarm, c: pal.neon, col: pal.warm, flat: false },
    ];
    for (let i = 0; i < ringDefs.length; i++) {
      const R = ringDefs[i];
      const zz = R.z + (k - 2) * 12 + (i % 2 === 0 ? 0 : 5);
      add(A.landmark.torusGeo, R.m, R.x, R.y, zz, R.s, R.s, R.s, R.flat ? Math.PI / 2 : 0, 0, 0);
      add(A.landmark.torusGeo, R.c, R.x, R.y, zz, R.s * 0.62, R.s * 0.62, R.s * 0.62, R.flat ? Math.PI / 2 : 0, 0, 0);
      add(A.landmark.sphereGeo, R.c, R.x, R.y, zz, 0.85, 0.85, 0.85);
      add(A.unitBox, R.m, R.x, R.y - R.s - 5.5, zz, 0.16, 10, 0.16);
      halo(R.x, R.y, zz, R.col, 0.95);
      halo(R.x, R.y - R.s, zz, R.col, 0.55);
    }

    // ---- 6. Support-aware neon dressing on destructible landmark towers ---
    const towerSpecs = TOWER_NEON[k] || [];
    for (let ti = 0; ti < towerSpecs.length; ti++) {
      const spec = towerSpecs[ti];
      const { c0, c1, z0, z1, iyMax } = spec;
      const xMin = (c0 - 0.5) * CELL;
      const xMax = (c1 + 0.5) * CELL;
      const zMin = (z0 - 0.5) * CELL;
      const zMax = (z1 + 0.5) * CELL;
      const cx = (xMin + xMax) * 0.5;
      const cz = (zMin + zMax) * 0.5;
      const w = xMax - xMin;
      const d = zMax - zMin;
      const topY = (iyMax + 1) * CELL;
      const items = [];
      const probes = [];
      const probe = (c, iy, iz) => probes.push([c * CELL, iy * CELL + HALF, iz * CELL]);
      for (const [pc, pz] of [[c0, z0], [c1, z0], [c0, z1], [c1, z1]]) {
        for (let iy = 0; iy <= iyMax; iy++) probe(pc, iy, pz);
      }
      const probeLevels = [...new Set([0, Math.floor(iyMax / 2), iyMax])];
      for (const iy of probeLevels) {
        for (let c = c0; c <= c1; c++) { probe(c, iy, z0); probe(c, iy, z1); }
        for (let iz = z0; iz <= z1; iz++) { probe(c0, iy, iz); probe(c1, iy, iz); }
      }
      const corners = [
        [xMin - 0.05, zMin - 0.05], [xMax + 0.05, zMin - 0.05],
        [xMin - 0.05, zMax + 0.05], [xMax + 0.05, zMax + 0.05],
      ];
      const stripH = topY - 0.7;
      const stripY = 0.35 + stripH * 0.5;
      corners.forEach(([px, pz], i) => {
        items.push({
          geo: A.unitBox, mat: i % 2 === 0 ? pal.neon : pal.neonAlt,
          x: px, y: stripY, z: pz, sx: 0.13, sy: stripH, sz: 0.13,
        });
      });
      const bandFracs = topY >= 26 ? [0.32, 0.62, 0.88] : topY >= 14 ? [0.4, 0.72] : [0.52];
      for (let bi = 0; bi < bandFracs.length; bi++) {
        const fy = topY * bandFracs[bi];
        const mat = bi === bandFracs.length - 1 ? pal.neonWarm : (bi % 2 === 0 ? pal.neon : pal.neonAlt);
        items.push({ geo: A.unitBox, mat, x: cx, y: fy, z: zMax + 0.07, sx: w + 0.16, sy: 0.14, sz: 0.1 });
        items.push({ geo: A.unitBox, mat, x: cx, y: fy, z: zMin - 0.07, sx: w + 0.16, sy: 0.14, sz: 0.1 });
        items.push({ geo: A.unitBox, mat, x: xMin - 0.07, y: fy, z: cz, sx: 0.1, sy: 0.14, sz: d + 0.16 });
        items.push({ geo: A.unitBox, mat, x: xMax + 0.07, y: fy, z: cz, sx: 0.1, sy: 0.14, sz: d + 0.16 });
        if (bi === 0 || (bi === 1 && bandFracs.length > 2)) {
          items.push({
            geo: A.unitPlane, mat: marq, x: cx, y: fy + 0.34, z: zMax + 0.12,
            sx: Math.min(w * 0.82, 9.0), sy: 0.56, sz: 1, ry: 0,
          });
        }
      }
      if (spec.holo) {
        const hw = Math.min(w * 0.62, 4.8);
        const hh = hw * 1.5;
        const hy = Math.max(topY * 0.62, hh * 0.5 + 2.2);
        items.push({
          geo: A.unitPlane, mat: C.holos[(ti + k) % C.holos.length],
          x: cx, y: hy, z: zMax + 0.13, sx: hw, sy: hh, sz: 1, ry: 0,
        });
        items.push({ geo: A.unitBox, mat: pal.neonAlt, x: cx, y: hy + hh * 0.5 + 0.12, z: zMax + 0.16, sx: hw + 0.32, sy: 0.14, sz: 0.12 });
        items.push({ geo: A.unitBox, mat: pal.neonAlt, x: cx, y: hy - hh * 0.5 - 0.12, z: zMax + 0.16, sx: hw + 0.32, sy: 0.14, sz: 0.12 });
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: cx - hw * 0.5 - 0.12, y: hy, z: zMax + 0.16, sx: 0.14, sy: hh + 0.32, sz: 0.12 });
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: cx + hw * 0.5 + 0.12, y: hy, z: zMax + 0.16, sx: 0.14, sy: hh + 0.32, sz: 0.12 });
      }
      const crownY = topY + 0.08;
      items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: crownY, z: zMin, sx: w + 0.24, sy: 0.12, sz: 0.12 });
      items.push({ geo: A.unitBox, mat: pal.neon, x: cx, y: crownY, z: zMax, sx: w + 0.24, sy: 0.12, sz: 0.12 });
      items.push({ geo: A.unitBox, mat: pal.neonAlt, x: xMin, y: crownY, z: cz, sx: 0.12, sy: 0.12, sz: d + 0.24 });
      items.push({ geo: A.unitBox, mat: pal.neonAlt, x: xMax, y: crownY, z: cz, sx: 0.12, sy: 0.12, sz: d + 0.24 });
      for (const [px, pz] of corners) {
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: px, y: topY + 0.34, z: pz, sx: 0.26, sy: 0.42, sz: 0.26 });
      }
      for (const [ec, eiz, ey0, ey1] of spec.extra || []) {
        for (let iy = ey0; iy <= ey1; iy++) probe(ec, iy, eiz);
        const ex = ec * CELL;
        const ez = eiz * CELL;
        const y0 = ey0 * CELL;
        const y1 = (ey1 + 1) * CELL;
        const ey = (y0 + y1) * 0.5;
        const eh = y1 - y0;
        items.push({ geo: A.unitBox, mat: pal.neonAlt, x: ex + HALF + 0.04, y: ey, z: ez, sx: 0.1, sy: eh, sz: 0.1 });
        items.push({ geo: A.unitBox, mat: pal.neon, x: ex, y: ey, z: ez + HALF + 0.04, sx: 0.1, sy: eh, sz: 0.1 });
        items.push({ geo: A.unitBox, mat: pal.neonWarm, x: ex, y: y1 + 0.22, z: ez, sx: 0.28, sy: 0.4, sz: 0.28 });
        halo(ex, y1 + 0.55, ez, pal.alt, 0.72);
      }
      this._addCyberAttachment(k, g, 'tower-neon', probes, items, {
        rule: 'majority', debrisCount: 9, palette: [pal.mainCss, pal.altCss, pal.warmCss],
      });
      pool(cx, cz, Math.min(10, Math.max(w, d) * 0.85), pal.main, 0.36, 1.6);
      halo(cx, topY + 0.55, cz, pal.main, 0.8);
    }
  }

  /**
   * Support-aware detail group: merges `items` per material and registers the
   * group with the chunk attachment index (chunk-local coords/probes).
   */
  _addCyberAttachment(k, g, type, probes, items, opts = {}) {
    if (!items || items.length === 0 || !probes || probes.length === 0) return null;
    const attGroup = new THREE.Group();
    attGroup.name = `attach-${type}`;
    attGroup.userData.noMerge = true;
    const buckets = new Map();
    const palette = opts.palette ? [...opts.palette] : [];
    const boxMin = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (const it of items) {
      const geo = it.geo;
      if (!geo) continue;
      if (!geo.boundingBox) geo.computeBoundingBox();
      _dressEuler.set(it.rx || 0, it.ry || 0, it.rz || 0);
      _dressQuat.setFromEuler(_dressEuler);
      _dressPos.set(it.x, it.y, it.z);
      _dressScale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
      _dressMatrix.compose(_dressPos, _dressQuat, _dressScale);
      const bb = geo.boundingBox;
      for (let c = 0; c < 8; c++) {
        _dressCorner.set(c & 1 ? bb.max.x : bb.min.x, c & 2 ? bb.max.y : bb.min.y, c & 4 ? bb.max.z : bb.min.z).applyMatrix4(_dressMatrix);
        if (_dressCorner.x < boxMin[0]) boxMin[0] = _dressCorner.x;
        if (_dressCorner.x > boxMin[1]) boxMin[1] = _dressCorner.x;
        if (_dressCorner.y < boxMin[2]) boxMin[2] = _dressCorner.y;
        if (_dressCorner.y > boxMin[3]) boxMin[3] = _dressCorner.y;
        if (_dressCorner.z < boxMin[4]) boxMin[4] = _dressCorner.z;
        if (_dressCorner.z > boxMin[5]) boxMin[5] = _dressCorner.z;
      }
      let bucket = buckets.get(it.mat);
      if (!bucket) {
        bucket = { mat: it.mat, parts: [] };
        buckets.set(it.mat, bucket);
      }
      const part = geo.index ? geo.toNonIndexed() : geo.clone();
      part.applyMatrix4(_dressMatrix);
      bucket.parts.push(part);
      if (palette.length < 6 && it.mat && it.mat.color) {
        const hex = `#${it.mat.color.getHexString()}`;
        if (!palette.includes(hex)) palette.push(hex);
      }
    }
    for (const bucket of buckets.values()) {
      const merged = bucket.parts.length === 1 ? bucket.parts[0] : mergeGeometries(bucket.parts, false);
      if (!merged) {
        for (const part of bucket.parts) part.dispose();
        continue;
      }
      for (const part of bucket.parts) if (part !== merged) part.dispose();
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.mat.isMeshStandardMaterial === true;
      mesh.receiveShadow = false;
      attGroup.add(mesh);
    }
    if (attGroup.children.length === 0) return null;
    const baseZ = -k * CHUNK_LEN;
    let list = this._chunkAttachments.get(k);
    if (!list) {
      list = [];
      this._chunkAttachments.set(k, list);
    }
    const entry = {
      id: `${k}:${type}:${list.length}`,
      chunk: k,
      type,
      group: attGroup,
      probes,
      supports: new Set(),
      minSupports: 1,
      rule: opts.rule || 'any',
      removed: false,
      debrisCount: opts.debrisCount || 6,
      palette: palette.length > 0 ? palette.slice(0, 6) : ['#8f9498', '#5a5f64'],
      pos: new THREE.Vector3(
        (boxMin[0] + boxMin[1]) * 0.5,
        (boxMin[2] + boxMin[3]) * 0.5,
        (boxMin[4] + boxMin[5]) * 0.5 + baseZ,
      ),
    };
    list.push(entry);
    g.add(attGroup);
    return entry;
  }

  _buildTargetBeacon(g) {
    const T = this.assets.target;
    const z = TARGET.localZ;
    const decal = new THREE.Mesh(T.decalGeo, T.decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.03, z);
    decal.renderOrder = 2;
    g.add(decal);
    const beam = new THREE.Mesh(T.beamGeo, T.beamMat);
    beam.position.set(0, 24, z);
    beam.renderOrder = 3;
    g.add(beam);
    const ring = new THREE.Mesh(T.ringGeo, T.ringMat);
    ring.position.set(0, 0.06, z);
    g.add(ring);
    const ring2 = new THREE.Mesh(T.ring2Geo, T.ringMat);
    ring2.position.set(0, 0.07, z);
    g.add(ring2);
    this.targetBeacon = { group: g, beam, ring, ring2, chunk: NUM_CHUNKS - 1 };
  }

  _buildTargetFortress(add) {
    const site = 'EXTRACTION';
    const opts = { capacity: 34 };
    // Courtyard walls: cols -4..4, rows iz -27..-21, beacon at (0, -24)
    for (let c = -4; c <= 4; c++) {
      for (let iy = 0; iy <= 2; iy++) {
        add(c, iy, -27, iy === 2 ? 'steel' : 'concrete', site, opts);
      }
    }
    for (const c of [-4, 4]) {
      for (let iz = -26; iz <= -21; iz++) {
        for (let iy = 0; iy <= 2; iy++) {
          add(c, iy, iz, iy === 2 ? 'metal' : 'concrete', site, opts);
        }
      }
    }
    for (const c of [-3, -2, 2, 3]) {
      for (let iy = 0; iy <= 2; iy++) add(c, iy, -21, iy === 2 ? 'steel' : 'concrete', site, opts);
    }
    // Heavy crate barricade sealing the south gate
    for (const c of [-1, 0, 1]) {
      add(c, 0, -21, 'wood', site);
      add(c, 1, -21, 'wood', site);
      add(c, 2, -21, 'metal', site, opts);
    }
    add(0, 3, -21, 'concrete', site, opts);
    // outer chicane crates + cover inside the yard
    for (const c of [-2, 2]) add(c, 0, -20, 'wood', 'CRATE STACKS');
    add(-2, 1, -20, 'wood', 'CRATE STACKS');
    add(-3, 0, -23, 'wood', 'CRATE STACKS');
    add(-3, 1, -23, 'wood', 'CRATE STACKS');
    add(3, 0, -23, 'wood', 'CRATE STACKS');
    add(3, 1, -23, 'wood', 'CRATE STACKS');
    add(-3, 0, -25, 'metal', site, opts);
    add(3, 0, -25, 'metal', site, opts);
  }

  _groundMaterial(width, depth, tile = 8) {
    const tex = createGroundTexture();
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    tex.repeat.set(width / tile, depth / tile);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.02 });
  }

  _buildGround() {
    const spanX = 920;
    const spanZ = 920;
    const gMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.02 });

    // split the world ground around the canal cut
    const northDepth = CANAL.zMin - (-spanZ / 2);
    const north = new THREE.Mesh(new THREE.PlaneGeometry(spanX, northDepth), this._groundMaterial(spanX, northDepth));
    north.rotation.x = -Math.PI / 2;
    north.position.set(0, 0, -spanZ / 2 + northDepth / 2);
    north.receiveShadow = true;
    this.scene.add(north);

    const southDepth = spanZ / 2 - CANAL.zMax;
    const south = new THREE.Mesh(new THREE.PlaneGeometry(spanX, southDepth), this._groundMaterial(spanX, southDepth));
    south.rotation.x = -Math.PI / 2;
    south.position.set(0, 0, CANAL.zMax + southDepth / 2);
    south.receiveShadow = true;
    this.scene.add(south);

    // canal bed
    const canalMid = (CANAL.zMin + CANAL.zMax) / 2;
    const canalWidth = CANAL.zMax - CANAL.zMin;
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3f4a4d, roughness: 0.96, metalness: 0.0 });
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(spanX, canalWidth + 0.6), bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, CANAL.floor - 0.03, canalMid);
    bed.receiveShadow = true;
    this.scene.add(bed);

    // water
    const waterTex = createWaterTexture();
    waterTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    waterTex.repeat.set(54, 2.2);
    this.waterTex = waterTex;
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(spanX, canalWidth + 0.2), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, CANAL.water, canalMid);
    water.receiveShadow = true;
    water.renderOrder = 1;
    this.scene.add(water);

    // quay walls (visible vertical faces lining the cut)
    const quayMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ac, roughness: 0.92, metalness: 0.02 });
    const quayTrim = new THREE.MeshStandardMaterial({ color: 0x7f858a, roughness: 0.85, metalness: 0.05 });
    for (const side of [-1, 1]) {
      const z = side < 0 ? CANAL.zMin + 0.16 : CANAL.zMax - 0.16;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(spanX, 1.55, 0.32), quayMat);
      wall.position.set(0, -0.65, z);
      wall.receiveShadow = true;
      wall.castShadow = false;
      this.scene.add(wall);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.08, 0.4), quayTrim);
      trim.position.set(0, 0.12, z);
      trim.receiveShadow = true;
      this.scene.add(trim);

      // pale waterfront pavement strip
      const bandZ = side < 0 ? CANAL.zMin - 0.95 : CANAL.zMax + 0.95;
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xaaa79e, roughness: 0.9, metalness: 0.02 });
      const band = new THREE.Mesh(new THREE.PlaneGeometry(spanX, 1.7), bandMat);
      band.rotation.x = -Math.PI / 2;
      band.position.set(0, 0.014, bandZ);
      band.receiveShadow = true;
      this.scene.add(band);
    }

    // painted demolition zone on the north plaza
    const zoneTex = createZoneDecalTexture();
    zoneTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const zoneMat = new THREE.MeshStandardMaterial({
      map: zoneTex,
      transparent: true,
      opacity: 0.82,
      roughness: 1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(21.5, 21.5), zoneMat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(0, 0.018, -8.8);
    zone.receiveShadow = true;
    zone.renderOrder = 2;
    this.scene.add(zone);

    // staging strip in front of spawn
    const stripTex = createSpawnStripTexture();
    stripTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.42), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.02, 60.4);
    strip.receiveShadow = true;
    strip.renderOrder = 3;
    this.scene.add(strip);

    // deterministic seed for untouched rng helpers
    this._groundMat = gMat;
  }

  // =========================================================================
  // Static environment: ramps, perimeter, lamps, skyline, cranes, trees
  // =========================================================================

  _buildRamps() {
    const slopeLen = Math.hypot(RAMP_LEN, DECK_Y);
    const ang = Math.atan2(DECK_Y, RAMP_LEN);
    const thick = 0.32;
    const topMat = new THREE.MeshStandardMaterial({ map: createRampTexture(), roughness: 0.92, metalness: 0.03 });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x9fa4a8, roughness: 0.9, metalness: 0.03 });
    const abutMat = new THREE.MeshStandardMaterial({ color: 0xb7b3a8, roughness: 0.92, metalness: 0.02 });
    this.rampMats = { topMat, sideMat, abutMat };

    for (const b of BRIDGES) {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      const width = xMax - xMin;
      const cx = (xMin + xMax) / 2;
      const geo = new THREE.BoxGeometry(width, thick, slopeLen);
      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

      // south ramp: high at canal edge, low towards spawn (+Z)
      const sMesh = new THREE.Mesh(geo, mats);
      sMesh.position.set(
        cx,
        DECK_Y / 2 - (thick / 2) * Math.cos(ang),
        CANAL.zMax + RAMP_LEN / 2 - (thick / 2) * Math.sin(ang),
      );
      sMesh.rotation.x = ang;
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      this.scene.add(sMesh);

      // north ramp: low at -Z, high at canal edge
      const nMesh = new THREE.Mesh(geo, mats);
      nMesh.position.set(
        cx,
        DECK_Y / 2 - (thick / 2) * Math.cos(ang),
        CANAL.zMin - RAMP_LEN / 2 + (thick / 2) * Math.sin(ang),
      );
      nMesh.rotation.x = -ang;
      nMesh.castShadow = true;
      nMesh.receiveShadow = true;
      this.scene.add(nMesh);

      // abutments tucked under the high ends of the ramps
      for (const side of [-1, 1]) {
        const z = side > 0 ? CANAL.zMax + 0.42 : CANAL.zMin - 0.42;
        const abut = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 2.0, 0.84), abutMat);
        abut.position.set(cx, 0.98, z);
        abut.castShadow = true;
        abut.receiveShadow = true;
        this.scene.add(abut);
      }
    }
  }

  _buildStreetLamps() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.6, metalness: 0.45 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.4, emissive: 0xffedc2, emissiveIntensity: 0.7 });
    const poleGeo = new THREE.BoxGeometry(0.13, 4.7, 0.13);
    const armGeo = new THREE.BoxGeometry(0.95, 0.1, 0.1);
    const headGeo = new THREE.BoxGeometry(0.46, 0.14, 0.26);
    for (const b of BRIDGES) {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      for (const sx of [-1, 1]) {
        const x = sx < 0 ? xMin - 0.38 : xMax + 0.38;
        for (const z of [CANAL.zMax + 1.35, CANAL.zMin - 1.35]) {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.y = 2.35;
          pole.castShadow = true;
          g.add(pole);
          const dir = sx < 0 ? 1 : -1;
          const arm = new THREE.Mesh(armGeo, poleMat);
          arm.position.set(dir * 0.42, 4.62, 0);
          g.add(arm);
          const head = new THREE.Mesh(headGeo, lampMat);
          head.position.set(dir * 0.82, 4.56, 0);
          g.add(head);
          this.scene.add(g);
        }
      }
    }
  }

  _buildPerimeter() {
    const half = ARENA.wall;
    const len = half * 2;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.92, metalness: 0.02 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.85, metalness: 0.04 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf07b2f, roughness: 0.7, metalness: 0.05 });

    const bodyX = new THREE.BoxGeometry(len, 1.18, 0.55);
    const bodyZ = new THREE.BoxGeometry(0.55, 1.18, len);
    const capX = new THREE.BoxGeometry(len, 0.1, 0.65);
    const capZ = new THREE.BoxGeometry(0.65, 0.1, len);
    const tagX = new THREE.BoxGeometry(1.5, 0.2, 0.05);
    const tagZ = new THREE.BoxGeometry(0.05, 0.2, 1.5);

    const sides = [
      [0, half, true],
      [0, -half, true],
      [half, 0, false],
      [-half, 0, false],
    ];
    for (const [x, z, alongX] of sides) {
      const body = new THREE.Mesh(alongX ? bodyX : bodyZ, wallMat);
      body.position.set(x, 0.59, z);
      body.castShadow = true;
      body.receiveShadow = true;
      this.scene.add(body);

      const cap = new THREE.Mesh(alongX ? capX : capZ, stripeMat);
      cap.position.set(x, 1.23, z);
      cap.castShadow = true;
      this.scene.add(cap);

      if (alongX) {
        const inner = z > 0 ? half - 0.3 : -half + 0.3;
        for (let t = -half + 6; t <= half - 6; t += 12) {
          const tag = new THREE.Mesh(tagX, orangeMat);
          tag.position.set(t, 0.86, inner);
          this.scene.add(tag);
        }
      } else {
        const inner = x > 0 ? half - 0.3 : -half + 0.3;
        for (let t = -half + 6; t <= half - 6; t += 12) {
          const tag = new THREE.Mesh(tagZ, orangeMat);
          tag.position.set(inner, 0.86, t);
          this.scene.add(tag);
        }
      }
    }
  }

  _buildBackdrop() {
    const rand = mulberry32(55119);
    const winTex = createWindowTextures();
    const mats = winTex.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.0 }));
    const bx = new THREE.BoxGeometry(1, 1, 1);
    const addBuilding = (x, z, w, d, h, mat, rot) => {
      const m = new THREE.Mesh(bx, mat);
      m.position.set(x, h / 2 - 0.1, z);
      m.scale.set(w, h, d);
      m.rotation.y = rot;
      this.scene.add(m);
    };

    // near ring around the expanded yard
    const count = 72;
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 700) {
      guard++;
      const a = (placed / count) * Math.PI * 2 + (rand() - 0.5) * 0.09 + guard * 0.004;
      const r = 102 + rand() * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 24) continue; // keep the canal corridor open
      if (Math.hypot(x, z) < 98) continue;
      const w = 11 + rand() * 10;
      const d = 11 + rand() * 10;
      let h = 14 + rand() * 20 + (r - 98) * 0.16;
      if (z < -25) h += 14; // big skyline behind the towers
      if (placed % 5 === 0) h *= 1.45;
      addBuilding(x, z, w, d, h, mats[(rand() * mats.length) | 0], -a + Math.PI / 2 + (rand() - 0.5) * 0.35);
      placed++;
    }

    // far haze layer dissolving into the fog
    const hazeMat = new THREE.MeshLambertMaterial({ color: 0xa9c6e2, map: winTex[1] });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + rand() * 0.14;
      const r = 185 + rand() * 55;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 30) continue;
      const w = 20 + rand() * 22;
      const h = 34 + rand() * 48 + (z < -40 ? 22 : 0);
      addBuilding(x, z, w, w * (0.7 + rand() * 0.5), h, hazeMat, rand() * Math.PI);
    }
  }

  _buildCranes() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x535b63, roughness: 0.62, metalness: 0.35 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xf4b731, roughness: 0.55, metalness: 0.2 });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3e454c, transparent: true, opacity: 0.85 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff3b2a, emissiveIntensity: 1.6 });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const box = (parent, mat, w, h, d, x, y, z) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const addLine = (parent, a, b) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      parent.add(new THREE.Line(geo, lineMat));
    };

    const makeCrane = (x, z, rotY, jib, mastH) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      box(g, dark, 1.15, mastH, 1.15, 0, mastH / 2, 0);
      for (let y = 3; y < mastH; y += 4.2) box(g, dark, 1.55, 0.16, 1.55, 0, y, 0);
      box(g, dark, jib, 0.72, 0.78, jib / 2 - 2, mastH + 0.25, 0);
      box(g, dark, 7.5, 0.6, 0.68, -4.25, mastH + 0.2, 0);
      box(g, dark, 2.6, 2.1, 1.7, -6.4, mastH - 0.7, 0);
      box(g, accent, 2.1, 2.3, 2.2, 0.9, mastH - 1.65, 1.5);
      box(g, new THREE.MeshBasicMaterial({ color: 0x9ecdf2 }), 1.4, 0.85, 0.06, 0.9, mastH - 1.2, 2.63);
      box(g, dark, 0.42, 5.2, 0.42, 0, mastH + 2.8, 0);
      const apex = new THREE.Vector3(0, mastH + 5.3, 0);
      addLine(g, apex, new THREE.Vector3(jib - 2.2, mastH + 0.7, 0));
      addLine(g, apex, new THREE.Vector3(jib * 0.55 - 2, mastH + 0.7, 0));
      addLine(g, apex, new THREE.Vector3(-7.6, mastH + 0.5, 0));
      const tx = jib * 0.6;
      box(g, accent, 1.25, 0.85, 1.1, tx, mastH - 0.35, 0);
      addLine(g, new THREE.Vector3(tx, mastH - 0.7, 0), new THREE.Vector3(tx, mastH * 0.43, 0));
      box(g, dark, 0.8, 1.05, 0.8, tx, mastH * 0.43 - 0.5, 0);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), beaconMat);
      b.position.set(0, mastH + 5.55, 0);
      g.add(b);
      this.scene.add(g);
    };

    makeCrane(-86, -94, 0.5, 36, 42);
    makeCrane(90, -80, -0.55, 32, 38);
    makeCrane(74, 88, 2.35, 28, 34);
  }

  _buildPylons() {
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x4a5159, roughness: 0.6, metalness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.4, emissive: 0xffedc2, emissiveIntensity: 0.55 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff3b2a, emissiveIntensity: 1.4 });
    const c = ARENA.wall + 0.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = new THREE.Group();
        g.position.set(sx * c, 0, sz * c);
        const mast = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.4, 0.28), mastMat);
        mast.position.y = 4.2;
        mast.castShadow = true;
        g.add(mast);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), mastMat);
        arm.position.set(-sx * 0.55, 8.2, -sz * 0.55);
        arm.rotation.y = Math.atan2(-sz, -sx) + Math.PI / 2;
        g.add(arm);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.36), lampMat);
        lamp.position.set(-sx * 1.15, 8.1, -sz * 1.15);
        lamp.rotation.y = Math.atan2(-sz, -sx) + Math.PI / 2;
        g.add(lamp);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), beaconMat);
        beacon.position.set(0, 8.56, 0);
        g.add(beacon);
        this.scene.add(g);
      }
    }
  }

  _buildTrees() {
    const rand = mulberry32(31337);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4c35, roughness: 0.92 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c9c4a, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x73b257, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4a8643, roughness: 0.9, flatShading: true }),
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.0, 7);
    const leafGeo = new THREE.IcosahedronGeometry(1, 1);

    const addTree = (x, z, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      g.add(trunk);
      const mat = leafMats[(rand() * leafMats.length) | 0];
      const blobs = [
        [0, 4.3, 0, 2.3],
        [1.0, 3.5, 0.5, 1.55],
        [-0.9, 3.6, -0.55, 1.5],
      ];
      for (const [bx, by, bz, bs] of blobs) {
        const leaf = new THREE.Mesh(leafGeo, mat);
        leaf.position.set(bx * s, by * s, bz * s);
        leaf.scale.set(bs * s, bs * s * 0.9, bs * s);
        leaf.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        leaf.castShadow = true;
        g.add(leaf);
      }
      this.scene.add(g);
    };

    // tree-lined boulevards just outside the perimeter wall
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const r = ARENA.wall + 4.6 + rand() * 5.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 13) continue;
      addTree(x, z, 0.95 + rand() * 0.5);
    }
    // feature trees flanking the south plaza entrance
    addTree(37.2, 63.6, 1.25);
    addTree(-37.2, 64.0, 1.15);
    addTree(61.0, -28.0, 1.1);
    addTree(-61.0, -30.0, 1.1);
  }

  // =========================================================================
  // Barrels
  // =========================================================================

  _buildBarrelTemplates() {
    this.barrelGeo = {
      body: new THREE.CylinderGeometry(BARREL.radius, BARREL.radius, 1.06, 22),
      band: new THREE.CylinderGeometry(BARREL.radius + 0.008, BARREL.radius + 0.008, 0.2, 22, 1, true),
      rib: new THREE.TorusGeometry(BARREL.radius + 0.012, 0.028, 8, 26),
      lid: new THREE.CylinderGeometry(BARREL.radius - 0.03, BARREL.radius - 0.03, 0.06, 22),
      rim: new THREE.TorusGeometry(BARREL.radius - 0.02, 0.035, 8, 26),
      beacon: new THREE.SphereGeometry(0.085, 12, 10),
    };
    // Shared procedural kit materials: red hazard drum wrap with warning labels,
    // textured lid, hazard band and metal ribs/rim. Cached across resets.
    this.barrelMats = getBarrelMaterials();
  }

  _makeBarrel(x, zLocal) {
    const ctx = this._chunkCtx;
    const baseZ = ctx ? ctx.baseZ : 0;
    const z = zLocal + baseZ;
    const y = this.groundHeightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = this.rand() * Math.PI * 2;
    g.scale.setScalar(1.14);

    const body = new THREE.Mesh(this.barrelGeo.body, this.barrelMats.body);
    body.position.y = 0.56;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const band = new THREE.Mesh(this.barrelGeo.band, this.barrelMats.band);
    band.position.y = 0.62;
    g.add(band);
    for (const yy of [0.14, 1.03]) {
      const rib = new THREE.Mesh(this.barrelGeo.rib, this.barrelMats.metal);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = yy;
      rib.castShadow = true;
      g.add(rib);
    }
    const lid = new THREE.Mesh(this.barrelGeo.lid, this.barrelMats.lid);
    lid.position.y = 1.1;
    g.add(lid);
    const rim = new THREE.Mesh(this.barrelGeo.rim, this.barrelMats.metal);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.115;
    g.add(rim);
    const beacon = new THREE.Mesh(this.barrelGeo.beacon, this.barrelMats.beacon);
    beacon.position.set(0.17, 1.17, 0.09);
    g.add(beacon);

    this.dynamicGroup.add(g);
    return {
      group: g,
      x,
      z,
      y,
      baseY: y,
      chunk: ctx ? ctx.index : 0,
      hp: BARREL.hp,
      armed: false,
      fuse: 0,
      fuseTotal: 0,
      dead: false,
      phase: this.rand() * Math.PI * 2,
    };
  }

  // =========================================================================
  // Destructible layout
  // =========================================================================

  _add(c, iy, izLocal, type, site, opts = {}) {
    const ctx = this._chunkCtx;
    if (!ctx) return null;
    const iz = izLocal + ctx.offset;
    const key = keyOf(c, iy, iz);
    if (this.blocks.has(key)) return null;
    const def = BLOCK_TYPES[type];
    const capacity = opts.capacity ?? def.capacity;
    const b = {
      key,
      c,
      iy,
      iz,
      type,
      site,
      chunk: ctx.index,
      hp: def.hp,
      maxHp: def.hp,
      damaged: false,
      pos: new THREE.Vector3(c * CELL, iy * CELL + HALF, iz * CELL),
      quat: new THREE.Quaternion(),
      score: def.score,
      capacity,
      baseCapacity: capacity,
      weight: 1,
      baseIndex: -1,
      crackedIndex: -1,
      visual: null,
    };
    this.blocks.set(key, b);
    ctx.blockKeys.add(key);
    ctx.blockList.push(b);
    return b;
  }

  /** Build one InstancedMesh per block type (+ cracked variant) for a chunk. */
  _finalizeChunkVisuals(chunk) {
    chunk.instances = {};
    _blockScaleVec.setScalar(this.blockScale);
    const byType = {};
    for (const b of chunk.blockList) {
      let list = byType[b.type];
      if (!list) {
        list = [];
        byType[b.type] = list;
      }
      list.push(b);
    }
    for (const [type, list] of Object.entries(byType)) {
      const mats = this.materials[type];
      const base = new THREE.InstancedMesh(this.blockGeo, mats.baseFaces, list.length);
      const cracked = new THREE.InstancedMesh(this.blockGeo, mats.crackedFaces, list.length);
      base.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      cracked.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      base.frustumCulled = false;
      cracked.frustumCulled = false;
      base.castShadow = type !== 'glass';
      base.receiveShadow = true;
      cracked.castShadow = type !== 'glass';
      cracked.receiveShadow = true;
      cracked.count = 0;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        b.baseIndex = i;
        _blockMatrix.compose(b.pos, _identityQuat, _blockScaleVec);
        base.setMatrixAt(i, _blockMatrix);
      }
      base.instanceMatrix.needsUpdate = true;
      this.dynamicGroup.add(base);
      this.dynamicGroup.add(cracked);
      chunk.instances[type] = { base, cracked, crackedCount: 0 };
    }
    chunk.byType = byType;
    chunk.blockList = [];
  }

  _removeBlockVisual(b) {
    const chunk = this.chunks.get(b.chunk);
    if (!chunk || !chunk.instances) return;
    const set = chunk.instances[b.type];
    if (!set) return;
    if (b.damaged && b.crackedIndex >= 0) {
      set.cracked.setMatrixAt(b.crackedIndex, _zeroMatrix);
      set.cracked.instanceMatrix.needsUpdate = true;
    } else if (b.baseIndex >= 0) {
      set.base.setMatrixAt(b.baseIndex, _zeroMatrix);
      set.base.instanceMatrix.needsUpdate = true;
    }
    b.baseIndex = -1;
    b.crackedIndex = -1;
  }

  _crackBlockVisual(b) {
    if (b.damaged) return;
    b.damaged = true;
    const chunk = this.chunks.get(b.chunk);
    if (!chunk || !chunk.instances) return;
    const set = chunk.instances[b.type];
    if (!set) return;
    if (b.baseIndex >= 0) {
      set.base.setMatrixAt(b.baseIndex, _zeroMatrix);
      set.base.instanceMatrix.needsUpdate = true;
    }
    const idx = set.crackedCount++;
    b.crackedIndex = idx;
    _blockScaleVec.setScalar(this.blockScale);
    _blockMatrix.compose(b.pos, _identityQuat, _blockScaleVec);
    set.cracked.setMatrixAt(idx, _blockMatrix);
    set.cracked.count = set.crackedCount;
    set.cracked.instanceMatrix.needsUpdate = true;
  }

  _makeFallingMesh(b) {
    const mats = b.damaged ? this.materials[b.type].crackedFaces : this.materials[b.type].baseFaces;
    const mesh = new THREE.Mesh(this.blockGeo, mats);
    mesh.scale.setScalar(this.blockScale);
    mesh.position.copy(b.pos);
    mesh.quaternion.copy(b.quat || _identityQuat);
    mesh.castShadow = b.type !== 'glass';
    mesh.receiveShadow = true;
    return mesh;
  }

  _attachRoadDecals(block, bridge) {
    // Road markings are provided by the bridge textures; per-block meshes are
    // avoided so buildings stay on fast instanced rendering paths.
    return;
    const mesh = block.mesh;
    const makePlane = (w, h, mat) => {
      const geo = new THREE.PlaneGeometry(w, h);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 2;
      mesh.add(m);
      return m;
    };
    const col = block.c;
    if (col === bridge.cols[1]) {
      for (const dz of [-0.24, 0.24]) {
        const dash = makePlane(0.036, 0.28, this.markerYellow);
        dash.position.set(0, 0.5035, dz);
      }
    } else if (col === bridge.cols[0]) {
      const line = makePlane(0.04, 0.94, this.markerWhite);
      line.position.set(-0.44, 0.5035, 0);
    } else if (col === bridge.cols[2]) {
      const line = makePlane(0.04, 0.94, this.markerWhite);
      line.position.set(0.44, 0.5035, 0);
    }
  }

  _buildStructures(chunkIndex = 0) {
    const add = (c, iy, iz, type, site, opts) => this._add(c, iy, iz, type, site, opts);
    const isFinal = chunkIndex === NUM_CHUNKS - 1;

    // ---------------------------------------------------------------------
    // FIVE BRIDGES: 3-wide deck over canal cells iz 2..4, single row of piers
    // under the centre row. Each block is weak under load (capacity 4.2), so
    // knocking out a pier or enough deck blocks drops the whole span.
    // ---------------------------------------------------------------------
    for (const bridge of BRIDGES) {
      for (let iz = 2; iz <= 4; iz++) {
        for (const col of bridge.cols) {
          add(col, 0, iz, bridge.deck, bridge.name, { capacity: 4.2 });
        }
      }
      for (const col of bridge.cols) add(col, -1, 3, bridge.pier, bridge.name, { capacity: 4.2 });
    }

    // =====================================================================
    // NORTH DISTRICT
    // =====================================================================

    // --- MERIDIAN TOWER: 4x4, 12 storeys + roof + crown + spire (43.2 m) ---
    const tower = SITES.tower;
    const tCols = [-2, -1, 0, 1];
    const tRow = [-12, -11, -10, -9];
    for (let iy = 0; iy <= 11; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = tCols[ci];
          const iz = tRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 11 || iy % 3 === 0) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, tower);
        }
      }
    }
    for (const c of tCols) for (const iz of tRow) add(c, 12, iz, 'concrete', tower);
    for (let iy = 13; iy <= 15; iy++) {
      for (const c of [-1, 0]) for (const iz of [-11, -10]) add(c, iy, iz, iy === 13 ? 'concrete' : iy === 14 ? 'glass' : 'steel', tower);
    }
    add(0, 16, -10, 'steel', tower);
    add(0, 17, -10, 'steel', tower);

    // --- ATLAS BANK: 3x3, 11 storeys + roof + spire (36 m) ----------------
    // OLD TOWN swaps the glass bank for its brick town hall + clock tower.
    if (chunkIndex === 2) {
      this._buildOldTownHall(add);
    } else {
    const bank = SITES.bank;
    const bCols = [8, 9, 10];
    const bRow = [-12, -11, -10];
    for (let iy = 0; iy <= 10; iy++) {
      for (let ci = 0; ci < 3; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 2 && ri !== 0 && ri !== 2) continue;
          const c = bCols[ci];
          const iz = bRow[ri];
          const corner = (ci === 0 || ci === 2) && (ri === 0 || ri === 2);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 10 || iy === 4 || iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, bank);
        }
      }
    }
    for (const c of bCols) for (const iz of bRow) add(c, 11, iz, 'concrete', bank);
    for (let iy = 12; iy <= 14; iy++) add(9, iy, -11, iy === 12 ? 'concrete' : 'steel', bank);
    }

    // --- GRAPHITE HOTEL: 4x3, 9 storeys + roof + penthouse (28.8 m) --------
    // IRONWORKS replaces the hotel with a sawtooth-roofed factory hall.
    if (chunkIndex === 1) {
      this._buildIronworksHall(add);
    } else {
    const hotel = SITES.hotel;
    const hCols = [-12, -11, -10, -9];
    const hRow = [-11, -10, -9];
    for (let iy = 0; iy <= 8; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          const c = hCols[ci];
          const iz = hRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 2);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'brick';
          add(c, iy, iz, type, hotel);
        }
      }
    }
    for (const c of hCols) for (const iz of hRow) add(c, 9, iz, 'concrete', hotel);
    for (const c of [-11, -10]) for (const iz of [-10, -9]) add(c, 10, iz, 'brick', hotel);
    add(-11, 11, -10, 'metal', hotel);
    add(-10, 11, -10, 'metal', hotel);
    }

    // --- PLAZA KIOSK: 2x2, 3 storeys --------------------------------------
    const kiosk = SITES.kiosk;
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 0, iz, 'concrete', kiosk);
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 1, iz, 'brick', kiosk);
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 2, iz, 'concrete', kiosk);

    if (isFinal) {
      // Final chunk: the mega tower plot is replaced by the barricaded extraction compound
      this._buildTargetFortress(add);
    } else if (chunkIndex === 3) {
      // CIVIC MILE: wider stepped civic tower replaces the Citadel footprint
      this._buildCivicTower(add);
    } else {
    // --- THE CITADEL: 4x4 mega tower, 20 levels tall (48 m) ---------------
    const citadel = SITES.citadel;
    const ciCols = [-2, -1, 0, 1];
    const ciRow = [-25, -24, -23, -22];
    for (let iy = 0; iy <= 13; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = ciCols[ci];
          const iz = ciRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 2) type = 'concrete';
          else if (iy === 13 || iy === 4 || iy === 8 || iy === 12) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, citadel);
        }
      }
    }
    for (const c of ciCols) for (const iz of ciRow) add(c, 14, iz, 'concrete', citadel);
    for (let iy = 15; iy <= 17; iy++) {
      for (const c of [-1, 0]) for (const iz of [-24, -23]) add(c, iy, iz, iy === 15 ? 'concrete' : iy === 16 ? 'glass' : 'steel', citadel);
    }
    add(0, 18, -23, 'steel', citadel);
    add(0, 19, -23, 'steel', citadel);
    }

    // --- NORTHSTAR TOWER: 4x4, 10 storeys + crown + spire (36 m) ----------
    const northstar = SITES.northstar;
    const nCols = [-22, -21, -20, -19];
    const nRow = [-24, -23, -22, -21];
    for (let iy = 0; iy <= 9; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = nCols[ci];
          const iz = nRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 4 || iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, northstar);
        }
      }
    }
    for (const c of nCols) for (const iz of nRow) add(c, 10, iz, 'concrete', northstar);
    for (const c of [-21, -20]) for (const iz of [-23, -22]) add(c, 11, iz, 'concrete', northstar);
    for (const c of [-21, -20]) for (const iz of [-23, -22]) add(c, 12, iz, 'glass', northstar);
    add(-21, 13, -23, 'steel', northstar);
    add(-21, 14, -23, 'steel', northstar);

    // --- HARBOR EXCHANGE: 4x4, 9 storeys + roof + crown + tank (31.2 m) ---
    const exchange = SITES.exchange;
    const eCols = [19, 20, 21, 22];
    const eRow = [-24, -23, -22, -21];
    for (let iy = 0; iy <= 8; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = eCols[ci];
          const iz = eRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 2 || iy === 3 || iy === 6 || iy === 7) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, exchange);
        }
      }
    }
    for (const c of eCols) for (const iz of eRow) add(c, 9, iz, 'concrete', exchange);
    for (const c of [20, 21]) for (const iz of [-23, -22]) add(c, 10, iz, 'brick', exchange);
    for (const c of [20, 21]) for (const iz of [-23, -22]) add(c, 11, iz, 'steel', exchange);
    add(20, 12, -23, 'metal', exchange);

    // --- FOUNDRY LOFTS: 3x4, 6 storeys + roof + tanks (19.2 m) ------------
    const lofts = SITES.lofts;
    for (let iy = 0; iy <= 5; iy++) {
      for (let c = -17; c <= -15; c++) {
        for (let iz = -20; iz <= -17; iz++) {
          const edge = c === -17 || c === -15 || iz === -20 || iz === -17;
          if (!edge) continue;
          const corner = (c === -17 || c === -15) && (iz === -20 || iz === -17);
          let type;
          if (iy <= 1 || iy === 5) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 3) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, lofts);
        }
      }
    }
    for (let c = -17; c <= -15; c++) for (let iz = -20; iz <= -17; iz++) add(c, 6, iz, 'concrete', lofts);
    add(-16, 7, -19, 'metal', lofts);
    add(-16, 7, -18, 'metal', lofts);

    // --- DOCK HOUSE: 3x3, 7 storeys + roof + crown (24 m) -----------------
    // OLD TOWN swaps the glass dock house for a brick coaching inn.
    if (chunkIndex === 2) {
      this._buildOldTownInn(add);
    } else {
    const dockhouse = SITES.dockhouse;
    for (let iy = 0; iy <= 6; iy++) {
      for (let c = 14; c <= 16; c++) {
        for (let iz = -20; iz <= -18; iz++) {
          const edge = c === 14 || c === 16 || iz === -20 || iz === -18;
          if (!edge) continue;
          const corner = (c === 14 || c === 16) && (iz === -20 || iz === -18);
          let type;
          if (iy <= 1 || iy === 6) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, dockhouse);
        }
      }
    }
    for (let c = 14; c <= 16; c++) for (let iz = -20; iz <= -18; iz++) add(c, 7, iz, 'concrete', dockhouse);
    add(15, 8, -19, 'steel', dockhouse);
    add(15, 9, -19, 'metal', dockhouse);
    }

    // --- CANAL KIOSK & HARBOR KIOSK ---------------------------------------
    const canalKiosk = 'CANAL KIOSK';
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 0, iz, 'concrete', canalKiosk);
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 1, iz, 'wood', canalKiosk);
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 2, iz, 'concrete', canalKiosk);

    const harborKiosk = 'HARBOR KIOSK';
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 0, iz, 'concrete', harborKiosk);
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 1, iz, 'brick', harborKiosk);
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 2, iz, 'concrete', harborKiosk);

    // =====================================================================
    // SOUTH DISTRICT (spawn side)
    // =====================================================================

    // --- HARBOR HOUSE: 4x4, 8 storeys + roof + crown + tank (28.8 m) ------
    const harborHouse = SITES.harborHouse;
    const hhCols = [-18, -17, -16, -15];
    const hhRow = [15, 16, 17, 18];
    for (let iy = 0; iy <= 7; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = hhCols[ci];
          const iz = hhRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1 || iy === 7) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 2 || iy === 4 || iy === 6) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, harborHouse);
        }
      }
    }
    for (const c of hhCols) for (const iz of hhRow) add(c, 8, iz, 'concrete', harborHouse);
    for (const c of [-17, -16]) for (const iz of [16, 17]) add(c, 9, iz, 'glass', harborHouse);
    for (const c of [-17, -16]) for (const iz of [16, 17]) add(c, 10, iz, 'steel', harborHouse);
    add(-17, 11, 16, 'metal', harborHouse);

    // --- EASTGATE TOWER: 3x3, 10 storeys + roof + spire (33.6 m) ----------
    const eastgate = SITES.eastgate;
    for (let iy = 0; iy <= 9; iy++) {
      for (let c = 15; c <= 17; c++) {
        for (let iz = 14; iz <= 16; iz++) {
          const edge = c === 15 || c === 17 || iz === 14 || iz === 16;
          if (!edge) continue;
          const corner = (c === 15 || c === 17) && (iz === 14 || iz === 16);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 4 || iy === 7) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, eastgate);
        }
      }
    }
    for (let c = 15; c <= 17; c++) for (let iz = 14; iz <= 16; iz++) add(c, 10, iz, 'concrete', eastgate);
    for (let iy = 11; iy <= 13; iy++) add(16, iy, 15, iy === 11 ? 'concrete' : 'steel', eastgate);

    // --- BRICKYARD LOFTS: 4x4, 7 storeys + roof + crown + tank (24 m) -----
    const brickyard = SITES.brickyard;
    const byCols = [-23, -22, -21, -20];
    const byRow = [16, 17, 18, 19];
    for (let iy = 0; iy <= 6; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = byCols[ci];
          const iz = byRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1 || iy === 6) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'brick';
          add(c, iy, iz, type, brickyard);
        }
      }
    }
    for (const c of byCols) for (const iz of byRow) add(c, 7, iz, 'concrete', brickyard);
    for (const c of [-22, -21]) for (const iz of [17, 18]) add(c, 8, iz, 'brick', brickyard);
    add(-22, 9, 17, 'metal', brickyard);

    // --- PARKING GARAGE: 4x3, 3 open decks + roof (9.6 m) -----------------
    const garage = SITES.garage;
    const gCols = [10, 11, 12, 13];
    const gRow = [21, 22, 23];
    for (let iy = 0; iy <= 2; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          add(gCols[ci], iy, gRow[ri], iy === 1 ? 'metal' : 'concrete', garage);
        }
      }
    }
    for (const c of gCols) for (const iz of gRow) add(c, 3, iz, 'concrete', garage);

    // --- WEST DEPOT: 4x3, 3 decks + roof (9.6 m) --------------------------
    const westDepot = SITES.westDepot;
    const wdCols = [-13, -12, -11, -10];
    const wdRow = [21, 22, 23];
    for (let iy = 0; iy <= 2; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          add(wdCols[ci], iy, wdRow[ri], iy === 0 ? 'concrete' : iy === 1 ? 'brick' : 'steel', westDepot);
        }
      }
    }
    for (const c of wdCols) for (const iz of wdRow) add(c, 3, iz, 'metal', westDepot);

    // --- WEST MARKET: 3x2 solid low block (7.2 m) -------------------------
    const westMarket = SITES.westMarket;
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 0, iz, 'brick', westMarket);
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 1, iz, 'wood', westMarket);
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 2, iz, 'metal', westMarket);

    // --- EAST GARAGE: 3x2 solid low block (7.2 m) -------------------------
    const eastGarage = SITES.eastGarage;
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 0, iz, 'concrete', eastGarage);
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 1, iz, 'metal', eastGarage);
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 2, iz, 'concrete', eastGarage);

    // --- SITE OFFICE: 2x2, 3 storeys (7.2 m) ------------------------------
    const office = SITES.office;
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 0, iz, 'concrete', office);
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 1, iz, 'brick', office);
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 2, iz, 'concrete', office);

    // --- STEELWORKS: 4x3, 2 storeys + roof (7.2 m) ------------------------
    const steelworks = SITES.steelworks;
    for (let iy = 0; iy <= 1; iy++) {
      for (let c = 20; c <= 23; c++) {
        for (let iz = 20; iz <= 22; iz++) {
          const edge = c === 20 || c === 23 || iz === 20 || iz === 22;
          if (!edge) continue;
          add(c, iy, iz, iy === 1 ? 'metal' : 'steel', steelworks);
        }
      }
    }
    for (let c = 20; c <= 23; c++) for (let iz = 20; iz <= 22; iz++) add(c, 2, iz, 'steel', steelworks);

    // --- CRATE STACKS -----------------------------------------------------
    const crates = SITES.crates;
    for (const c of [-8, -7]) for (const iz of [16, 17]) add(c, 0, iz, 'wood', crates);
    for (const c of [-8, -7]) add(c, 1, 16, 'wood', crates);
    for (const c of [4, 5]) for (const iz of [15, 16]) add(c, 0, iz, 'wood', crates);
    for (const c of [4, 5]) add(c, 1, 15, 'wood', crates);
    for (const c of [-12, -11]) for (const iz of [25, 26]) add(c, 0, iz, 'wood', crates);
    add(-12, 1, 25, 'wood', crates);
    for (const c of [10, 11]) for (const iz of [25, 26]) add(c, 0, iz, 'wood', crates);
    for (const c of [10, 11]) add(c, 1, 25, 'wood', crates);

    // --- BARRICADES -------------------------------------------------------
    const barricade = SITES.barricade;
    for (const c of [-5, -4, -3]) add(c, 0, 13, 'concrete', barricade);
    add(-4, 1, 13, 'concrete', barricade);
    for (const c of [3, 4, 5]) add(c, 0, 13, 'concrete', barricade);
    add(4, 1, 13, 'concrete', barricade);
    for (const c of [-5, -4, -3]) add(c, 0, 23, 'concrete', barricade);
    add(-4, 1, 23, 'concrete', barricade);
    for (const c of [3, 4, 5]) add(c, 0, 24, 'concrete', barricade);
    add(4, 1, 24, 'concrete', barricade);

    // =====================================================================
    // CORRIDOR BLOCKADES — the route cannot simply be sprinted through
    // =====================================================================

    // 1) North quarantine wall at every inter-district boundary, fully
    //    spanning the corridor with a heavy blast gate in the middle.
    if (chunkIndex < NUM_CHUNKS - 1) {
      const wallSite = 'QUARANTINE WALL';
      const gateSite = 'BLAST GATE';
      const opts = { capacity: 34 };
      for (let c = -28; c <= 28; c++) {
        if (Math.abs(c) <= 2) {
          add(c, 0, -29, 'metal', gateSite, opts);
          add(c, 1, -29, 'concrete', gateSite, opts);
          add(c, 2, -29, 'steel', gateSite, opts);
        } else {
          const mat = c % 6 === 0 ? 'steel' : c % 9 === 0 ? 'metal' : 'concrete';
          add(c, 0, -29, mat, wallSite, { capacity: 32 });
          add(c, 1, -29, c % 5 === 0 ? 'steel' : 'concrete', wallSite, { capacity: 32 });
          if (c % 7 === 0) add(c, 2, -29, 'steel', wallSite, { capacity: 32 });
        }
      }
      // Second skin one cell south (iz = -28, z = -67.2) makes the boundary
      // two cells deep. Materials are inverted against the outer wall so the
      // pair reads as a reinforced double gate.
      for (let c = -28; c <= 28; c++) {
        if (Math.abs(c) <= 2) {
          add(c, 0, -28, 'concrete', gateSite, opts);
          add(c, 1, -28, 'steel', gateSite, opts);
          add(c, 2, -28, 'metal', gateSite, opts);
        } else {
          const mat = c % 5 === 0 ? 'concrete' : c % 4 === 0 ? 'metal' : 'steel';
          add(c, 0, -28, c % 8 === 0 ? 'metal' : 'concrete', wallSite, { capacity: 32 });
          add(c, 1, -28, mat, wallSite, { capacity: 32 });
          if (c % 6 === 0) add(c, 2, -28, 'concrete', wallSite, { capacity: 32 });
        }
      }
    }

    // 2) Staggered one-storey chicanes either side of the canal: tall enough
    //    that you must zig-zag, smash through, or find a blown gap.
    {
      const zigSite = 'BARRICADE LINE';
      const zigMat = ['concrete', 'concrete', 'steel', 'concrete', 'brick'];
      const addRow = (iz, c0, c1, flip) => {
        for (let c = c0; c <= c1; c++) {
          const idx = flip ? c1 - c : c - c0;
          add(c, 0, iz, zigMat[Math.abs(idx) % zigMat.length], zigSite, { capacity: 30 });
          if (Math.abs(idx) % 8 === 0) add(c, 1, iz, 'steel', zigSite, { capacity: 30 });
        }
      };
      if (chunkIndex % 2 === 0) {
        addRow(10, -28, 0, false);
        addRow(7, 0, 28, true);
      } else {
        addRow(10, 0, 28, true);
        addRow(7, -28, 0, false);
      }
    }

    // 3) Staggered low concrete teeth just south of the canal ramps add extra cover
    {
      const teethSite = 'ROAD TEETH';
      const cols = chunkIndex % 2 === 0 ? [-21, -19, 19, 21] : [-21, -19, 19, 21];
      for (const c of cols) {
        for (const iz of chunkIndex % 2 === 0 ? [11, 12] : [8, 9]) add(c, 0, iz, 'concrete', teethSite, { capacity: 26 });
      }
    }

    // 3b) Bridgehead barricades on the north bank (local iz = -2 / -3). The
    //     ramp foot sits at z = -3.6, so both rows are on flat street ground
    //     (y = 0). Each bridge lane keeps its middle column open at iz = -2
    //     while the iz = -3 row clamps it, forcing a narrow zig-zag or a
    //     breach. Bridge decks (iz 2..4) and the canal cut stay untouched.
    {
      const site = 'BRIDGEHEAD BARRICADE';
      const lanes = ['main', 'east', 'west'];
      const styles = [
        { side: [['wood', 'steel'], ['concrete', 'steel']], mid: ['concrete', 'steel'], low: 'wood' },
        { side: [['concrete', 'steel'], ['wood', 'concrete']], mid: ['steel', 'concrete'], low: 'wood' },
        { side: [['steel', 'wood'], ['concrete', 'steel']], mid: ['concrete', 'wood'], low: 'concrete' },
      ];
      for (let li = 0; li < lanes.length; li++) {
        const bridge = BRIDGES.find((b) => b.id === lanes[li]);
        if (!bridge) continue;
        const [left, mid, right] = bridge.cols;
        const st = styles[(li + chunkIndex) % styles.length];
        add(left, 0, -2, st.side[0][0], site);
        add(left, 1, -2, st.side[0][1], site);
        add(right, 0, -2, st.side[1][0], site);
        add(right, 1, -2, st.side[1][1], site);
        add(mid, 0, -3, st.mid[0], site);
        add(mid, 1, -3, st.mid[1], site);
        const lowCol = (chunkIndex + li) % 2 === 0 ? left : right;
        add(lowCol, 0, -3, st.low, site);
      }
    }

    // 3c) Extra concrete teeth around the chicane rows, plus a low staggered
    //     checkpoint across the centre road at iz = 27 (z = 64.8). Only
    //     chunks 1..4 get the checkpoint so chunk 0's spawn staging strip
    //     (z ~ 60.4) stays completely open.
    {
      const teethSite = 'ROAD TEETH';
      const rows = chunkIndex % 2 === 0 ? [11, 12] : [8, 9];
      for (const c of [-27, -24, 24, 27]) {
        for (const iz of rows) add(c, 0, iz, 'concrete', teethSite, { capacity: 26 });
      }
      if (chunkIndex > 0) {
        const site = 'CHECKPOINT';
        const rowTypes = ['concrete', 'steel', 'wood', 'wood', 'wood', 'steel', 'concrete'];
        for (let c = -3; c <= 3; c++) add(c, 0, 27, rowTypes[c + 3], site);
        // 2-high accent pillars at both kerbs of the road
        for (const c of [-3, 3]) add(c, 1, 27, 'steel', site);
      }
    }

    // 4) District landmark structures (varied per chunk; all destructible)
    if (chunkIndex === 0 || chunkIndex === 2) {
      // Shipping container stacks in the south-west freight yard
      const site = 'FREIGHT STACK';
      const c0 = -19;
      const z0 = 20;
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = z0; iz <= z0 + 1; iz++) {
          add(c, 0, iz, (c + iz) % 2 === 0 ? 'metal' : 'steel', site, { capacity: 26 });
          add(c, 1, iz, (c + iz) % 2 === 0 ? 'steel' : 'metal', site, { capacity: 26 });
        }
      }
      add(c0, 2, z0, 'wood', site);
      add(c0 + 1, 2, z0, 'wood', site);
      add(c0 + 2, 2, z0, 'metal', site);
      add(c0 + 3, 2, z0 + 1, 'steel', site);
      add(c0 + 1, 2, z0 + 1, 'metal', site);
    } else if (chunkIndex === 1 || chunkIndex === 3) {
      if (chunkIndex === 3) {
        // CIVIC MILE: low pumping house carrying an elevated rooftop tank
        this._buildWaterworks(add);
      } else {
      // Legged water tower on the opposite side of the map
      const site = 'WATER TOWER';
      const c0 = chunkIndex === 1 ? 14 : -18;
      const z0 = chunkIndex === 1 ? 18 : 22;
      for (const dc of [0, 1]) {
        for (const dz of [0, 1]) {
          for (let iy = 0; iy <= 2; iy++) {
            add(c0 + dc, iy, z0 + dz, iy === 0 ? 'concrete' : iy === 1 ? 'steel' : 'wood', site, { capacity: 24 });
          }
          add(c0 + dc, 3, z0 + dz, 'steel', site, { capacity: 26 });
          add(c0 + dc, 4, z0 + dz, 'steel', site, { capacity: 26 });
        }
      }
      add(c0, 5, z0, 'metal', site);
      add(c0 + 1, 5, z0 + 1, 'metal', site);
      }
    } else if (chunkIndex === NUM_CHUNKS - 1) {
      // Outer defence ring in front of the extraction compound
      const site = 'OUTER BARRICADE';
      const opts = { capacity: 32 };
      for (let c = -9; c <= -3; c++) {
        add(c, 0, -19, 'concrete', site, opts);
        add(c, 1, -19, c % 2 === 0 ? 'steel' : 'concrete', site, opts);
      }
      for (let c = 3; c <= 9; c++) {
        add(c, 0, -19, 'concrete', site, opts);
        add(c, 1, -19, c % 2 === 0 ? 'steel' : 'concrete', site, opts);
      }
      for (const c of [-1, 0, 1]) {
        add(c, 0, -19, 'wood', 'CRATE STACKS');
        add(c, 1, -19, 'wood', 'CRATE STACKS');
      }
      add(0, 2, -19, 'metal', site, opts);
      // Bastion blocks flanking the approach
      for (const sx of [-1, 1]) {
        for (let iy = 0; iy <= 1; iy++) {
          add(sx * 10, iy, -20, iy === 0 ? 'steel' : 'metal', site, opts);
          add(sx * 11, iy, -20, iy === 0 ? 'steel' : 'metal', site, opts);
        }
      }
      // Extra extraction-zone cover inside the yard
      add(-2, 0, -24, 'metal', 'EXTRACTION', opts);
      add(2, 0, -24, 'metal', 'EXTRACTION', opts);
      add(-2, 1, -24, 'wood', 'EXTRACTION');
      add(2, 1, -24, 'wood', 'EXTRACTION');
      // Low approach bastions guarding the north avenues before the outer
      // ring, one pair per flank at iz = -14 (z = -33.6).
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 4; i++) add(sx * (13 + i), 0, -14, i === 1 ? 'steel' : 'concrete', site, opts);
        add(sx * 13, 1, -14, 'steel', site, opts);
        add(sx * 16, 1, -14, 'steel', site, opts);
      }
    }

    // 5) A few tall billboard signs along the route (chunk-specific placement)
    {
      const site = 'BILLBOARD';
      const defs = [
        { c: -23, iz: 12 },
        { c: 23, iz: 15 },
        { c: 24, iz: 9 },
        { c: 24, iz: 10 },
        { c: -22, iz: -18 },
      ];
      const d = defs[chunkIndex % defs.length];
      // support mast
      for (let iy = 0; iy <= 3; iy++) add(d.c, iy, d.iz, 'steel', site, { capacity: 26 });
      // panel (3 wide x 2 high), facing the road
      const dir = d.c < 0 ? 1 : -1;
      for (let k = 0; k < 3; k++) {
        for (let iy = 3; iy <= 4; iy++) {
          add(d.c + dir * (k + 1), iy, d.iz, (k + iy) % 2 === 0 ? 'wood' : 'metal', site, { capacity: 20 });
        }
      }
      add(d.c + dir, 2, d.iz, 'concrete', site, { capacity: 24 });
    }

    // 6) District signature structures: each chunk gets its own landmarks
    if (chunkIndex === 0) {
      this._buildHarborMarket(add);
      this._buildHarborWarehouse(add);
      this._buildHarborFireStation(add);
    } else if (chunkIndex === 1) {
      this._buildGasometer(add);
      this._buildBusDepot(add);
    } else if (chunkIndex === 2) {
      this._buildOldTownArcade(add);
      this._buildOldTownMonument(add);
    } else if (chunkIndex === 3) {
      this._buildConstructionSite(add);
      this._buildSiloCluster(add);
    } else {
      this._buildCoreTwinTower(add);
      this._buildCoreAnnexTower(add);
      this._buildCoreSkybridge(add);
      this._buildOuterRingReinforcement(add);
    }

    this._buildDistrictProps(add, chunkIndex);
    this._buildRooftopRoutes(add, chunkIndex);
    this._buildHazardProps(add, chunkIndex);
    this._buildMicroProps(add, chunkIndex);
  }

  /** Landing surface check for generated rooftop / hazard prop blocks. */
  _propBlockFree(c, iz, w, d, h, chunkIndex) {
    const ctx = this._chunkCtx;
    if (!ctx) return false;
    const offset = ctx.offset;
    const baseZ = ctx.baseZ;
    for (let dc = 0; dc < w; dc++) {
      for (let dz = 0; dz < d; dz++) {
        const cc = c + dc;
        const llz = iz + dz;
        if (cc < -26 || cc > 26 || llz < -26 || llz > 25) return false;
        for (let iy = 0; iy < h; iy++) {
          if (this.blocks.has(keyOf(cc, iy, llz + offset))) return false;
        }
        if (Math.abs(this.groundHeightAt(cc * CELL, baseZ + llz * CELL)) > 0.05) return false;
        if (Math.abs(cc) <= 6) return false; // keep the central road open
        if (chunkIndex === NUM_CHUNKS - 1 && cc >= -7 && cc <= 7 && llz >= -27 && llz <= -16) return false;
        const wx = cc * CELL;
        const wz = llz * CELL;
        for (const spot of STATIC_SPOTS) {
          if (Math.abs(spot.x - wx) < 3.0 && Math.abs(spot.z - wz) < 3.0) return false;
        }
      }
    }
    return true;
  }

  /**
   * Elevated rooftop route platforms shared with pickups.js (CACHE_ROUTES):
   * 2x2 solid decks, 2 blocks high (4.8 m top) or 3 blocks high (7.2 m) with
   * an adjacent 4.8 m step. Built as real blocks so they carry integrity,
   * collisions and support-aware rails/neon (see _buildChunkCyber).
   */
  _buildRooftopRoutes(add, chunkIndex) {
    const routes = CACHE_ROUTES[chunkIndex];
    if (!routes) return;
    const site = 'ROOFTOP ROUTE';
    const deck = (c0, iz0, levels) => {
      for (let iy = 0; iy < levels; iy++) {
        const type = iy === 0 ? 'concrete' : iy % 2 === 1 ? 'steel' : 'concrete';
        for (let dc = 0; dc <= 1; dc++) {
          for (let dz = 0; dz <= 1; dz++) {
            add(c0 + dc, iy, iz0 + dz, type, site);
          }
        }
      }
    };
    for (const route of routes) {
      deck(route.cells[0], route.cells[1], route.levels);
      if (route.lowerCells) deck(route.lowerCells[0], route.lowerCells[1], 2);
    }
  }

  /** New hazard-bearing props (water tower, substation, fuel depot). */
  _buildHazardProps(add, chunkIndex) {
    const specs = HAZARD_SPECS[chunkIndex];
    if (!specs) return;
    const free = (c, iz, w, d, h) => this._propBlockFree(c, iz, w, d, h, chunkIndex);
    const buildWaterTower = (c, iz) => {
      if (!free(c, iz, 2, 2, 6)) return;
      const site = 'WATER TOWER';
      const opts = { capacity: 24 };
      for (let iy = 0; iy <= 4; iy++) {
        const type = iy === 0 ? 'concrete' : iy === 1 ? 'steel' : iy === 2 ? 'concrete' : iy === 3 ? 'steel' : 'wood';
        for (const dc of [0, 1]) {
          for (const dz of [0, 1]) add(c + dc, iy, iz + dz, type, site, opts);
        }
      }
      add(c, 5, iz, 'metal', site, { capacity: 26 });
      add(c + 1, 5, iz + 1, 'metal', site, { capacity: 26 });
    };
    const buildSubstation = (c, iz) => {
      if (!free(c, iz, 2, 2, 2)) return;
      const site = 'SUBSTATION';
      for (const dc of [0, 1]) {
        for (const dz of [0, 1]) {
          add(c + dc, 0, iz + dz, dc === dz ? 'steel' : 'concrete', site, { capacity: 22 });
          add(c + dc, 1, iz + dz, (dc + dz) % 2 === 0 ? 'metal' : 'glass', site, { capacity: 18 });
        }
      }
    };
    const buildFuelDepot = (c, iz) => {
      if (!free(c, iz, 3, 1, 4)) return;
      const site = 'FUEL DEPOT';
      for (let dc = 0; dc < 3; dc++) add(c + dc, 0, iz, 'concrete', site);
      for (const dc of [0, 2]) {
        add(c + dc, 1, iz, 'metal', site);
        add(c + dc, 2, iz, 'steel', site);
      }
      for (let dc = 0; dc < 3; dc++) add(c + dc, 3, iz, 'steel', site);
    };
    for (const spec of specs) {
      const p = spec.prop;
      if (!p) continue;
      if (p.type === 'water_tower') buildWaterTower(p.c, p.iz);
      else if (p.type === 'substation') buildSubstation(p.c, p.iz);
      else if (p.type === 'fuel_depot') buildFuelDepot(p.c, p.iz);
    }
  }

  // =========================================================================
  // District signature structures (all destructible, grounded and load-safe)
  // =========================================================================

  /** HARBOR ROW: covered market arcade with timber stalls under a glazed roof. */
  _buildHarborMarket(add) {
    const site = 'HARBOR MARKET';
    const c0 = -28;
    const iz0 = 14;
    for (let dc = 0; dc < 3; dc++) {
      for (let dz = 0; dz < 4; dz++) {
        const t = dc === 1 ? ((dz + dc) % 2 === 0 ? 'wood' : 'brick') : (dz % 2 === 0 ? 'concrete' : 'wood');
        add(c0 + dc, 0, iz0 + dz, t, site);
      }
    }
    for (const dc of [0, 2]) {
      for (let dz = 0; dz < 4; dz++) add(c0 + dc, 1, iz0 + dz, (dc + dz) % 2 === 0 ? 'brick' : 'steel', site);
    }
    for (let dc = 0; dc < 3; dc++) {
      for (let dz = 0; dz < 4; dz++) {
        const t = dc === 1 ? (dz % 2 === 0 ? 'glass' : 'steel') : (dz % 2 === 0 ? 'metal' : 'wood');
        add(c0 + dc, 2, iz0 + dz, t, site);
      }
    }
  }

  /** HARBOR ROW: low dockside warehouse with timber loading doors and skylights. */
  _buildHarborWarehouse(add) {
    const site = 'HARBOR WAREHOUSE';
    const c0 = 25;
    const iz0 = 17;
    for (let iy = 0; iy <= 1; iy++) {
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 3 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          let type;
          if (iz === iz0 + 2 && (c === c0 + 1 || c === c0 + 2)) type = 'wood';
          else if (iy === 0) type = 'concrete';
          else if ((c === c0 || c === c0 + 3) && iz === iz0 + 1) type = 'glass';
          else type = 'steel';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 3; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) {
        const t = iz === iz0 ? ((c - c0) % 2 === 0 ? 'glass' : 'concrete') : (c === c0 + 1 || c === c0 + 2 ? 'steel' : 'concrete');
        add(c, 2, iz, t, site);
      }
    }
    add(c0 + 1, 0, iz0 + 3, 'wood', site);
    add(c0 + 2, 0, iz0 + 3, 'concrete', site);
  }

  /** HARBOR ROW: fire station with timber engine-bay doors, glass bays and drill tower. */
  _buildHarborFireStation(add) {
    const site = 'HARBOR FIRE STATION';
    const c0 = 25;
    const iz0 = 23;
    for (let iy = 0; iy <= 1; iy++) {
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 3 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          let type;
          if (iz === iz0 && (c === c0 + 1 || c === c0 + 2)) type = 'wood';
          else if (iy === 0) type = 'concrete';
          else if ((c === c0 || c === c0 + 3) && iz === iz0 + 1) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 3; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) {
        add(c, 2, iz, iz === iz0 + 1 && (c === c0 + 1 || c === c0 + 2) ? 'metal' : 'concrete', site);
      }
    }
    for (let iy = 3; iy <= 5; iy++) add(c0 + 3, iy, iz0 + 2, iy === 5 ? 'steel' : 'concrete', site);
  }

  /** IRONWORKS: sawtooth skylight factory hall with two tall chimney stacks. */
  _buildIronworksHall(add) {
    const site = 'IRONWORKS HALL';
    const c0 = -12;
    const iz0 = -11;
    for (let iy = 0; iy <= 2; iy++) {
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 3 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          let type;
          if (iz === iz0 + 2 && (c === c0 + 1 || c === c0 + 2) && iy <= 1) type = 'wood';
          else if ((c === c0 || c === c0 + 3) && iz === iz0 + 1 && iy === 1) type = 'glass';
          else if (iy === 2) type = 'brick';
          else type = iy === 0 ? 'concrete' : 'steel';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 3; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) {
        const t = iz === iz0 ? 'glass' : iz === iz0 + 1 ? (c % 2 === 0 ? 'concrete' : 'steel') : 'metal';
        add(c, 3, iz, t, site);
      }
    }
    for (const c of [c0, c0 + 3]) {
      for (let iy = 4; iy <= 10; iy++) add(c, iy, iz0, iy <= 5 ? 'concrete' : 'steel', site);
    }
    add(c0 + 1, 0, iz0 + 3, 'concrete', site);
    add(c0 + 2, 0, iz0 + 3, 'wood', site);
    add(c0 + 2, 1, iz0 + 3, 'wood', site);
  }

  /** IRONWORKS: riveted gasometer drum with vent crown (fragile under base cuts). */
  _buildGasometer(add) {
    const site = 'GASOMETER';
    const opts = { capacity: 9 };
    const c0 = -10;
    const iz0 = -25;
    for (let iy = 0; iy <= 2; iy++) {
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = iz0; iz <= iz0 + 3; iz++) {
          const edge = c === c0 || c === c0 + 3 || iz === iz0 || iz === iz0 + 3;
          if (!edge) continue;
          let type;
          if (iy === 0) type = (c + iz) % 2 === 0 ? 'concrete' : 'steel';
          else if (iy === 1) type = (c + iz) % 2 === 0 ? 'metal' : 'steel';
          else type = 'steel';
          add(c, iy, iz, type, site, opts);
        }
      }
    }
    for (let c = c0; c <= c0 + 3; c++) {
      for (let iz = iz0; iz <= iz0 + 3; iz++) add(c, 3, iz, (c + iz) % 2 === 0 ? 'metal' : 'steel', site, opts);
    }
    for (const c of [c0 + 1, c0 + 2]) {
      for (const iz of [iz0 + 1, iz0 + 2]) add(c, 4, iz, 'metal', site, opts);
    }
    add(c0 + 1, 5, iz0 + 1, 'steel', site, opts);
  }

  /** IRONWORKS: bus depot with steel canopy, glass waiting room and benches. */
  _buildBusDepot(add) {
    const site = 'BUS DEPOT';
    const c0 = 17;
    const iz0 = -15;
    for (const dc of [0, 2, 4]) {
      for (const dz of [0, 2]) {
        add(c0 + dc, 0, iz0 + dz, 'concrete', site);
        add(c0 + dc, 1, iz0 + dz, 'steel', site);
      }
    }
    for (let dc = 1; dc <= 2; dc++) {
      for (let dz = 0; dz <= 1; dz++) {
        add(c0 + dc, 0, iz0 + dz, 'concrete', site);
        add(c0 + dc, 1, iz0 + dz, 'glass', site);
      }
    }
    for (let dc = 0; dc <= 4; dc++) {
      for (let dz = 0; dz <= 2; dz++) {
        const t = dz === 1 && dc >= 1 && dc <= 3 ? 'glass' : dc === 0 || dc === 4 ? 'steel' : 'metal';
        add(c0 + dc, 2, iz0 + dz, t, site);
      }
    }
    add(c0 + 1, 0, iz0 + 2, 'wood', site);
    add(c0 + 3, 0, iz0 + 2, 'wood', site);
  }

  /** OLD TOWN: brick town hall with hipped roof and clock tower. */
  _buildOldTownHall(add) {
    const site = 'OLD TOWN HALL';
    const c0 = 8;
    const iz0 = -12;
    for (let iy = 0; iy <= 4; iy++) {
      for (let c = c0; c <= c0 + 2; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 2 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          const corner = (c === c0 || c === c0 + 2) && (iz === iz0 || iz === iz0 + 2);
          let type;
          if (iy === 0) type = 'concrete';
          else if (iy === 4) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'brick';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 2; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) add(c, 5, iz, 'concrete', site);
    }
    const tc = c0 + 1;
    const tz = iz0 + 1;
    for (let iy = 6; iy <= 12; iy++) add(tc, iy, tz, iy % 2 === 0 ? 'steel' : 'brick', site);
    add(tc, 13, tz, 'concrete', site);
    add(tc, 14, tz, 'steel', site);
    add(tc, 15, tz, 'metal', site);
  }

  /** OLD TOWN: five-storey brick coaching inn with dormer ridge. */
  _buildOldTownInn(add) {
    const site = 'OLD TOWN INN';
    const c0 = 14;
    const iz0 = -20;
    for (let iy = 0; iy <= 4; iy++) {
      for (let c = c0; c <= c0 + 2; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 2 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          const corner = (c === c0 || c === c0 + 2) && (iz === iz0 || iz === iz0 + 2);
          let type;
          if (iy === 0) type = 'concrete';
          else if (corner || iy === 4) type = 'concrete';
          else if (iy === 2) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 2; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) add(c, 5, iz, 'brick', site);
    }
    for (let iz = iz0; iz <= iz0 + 2; iz++) add(c0 + 1, 6, iz, 'brick', site);
    add(c0 + 1, 7, iz0 + 1, 'metal', site);
  }

  /** OLD TOWN: three-bay arcade of brick piers carrying a lintel and cornice. */
  _buildOldTownArcade(add) {
    const site = 'OLD TOWN ARCADE';
    const cols = [-28, -26, -24];
    const rows = [14, 15];
    for (const c of cols) {
      for (const iz of rows) {
        add(c, 0, iz, 'concrete', site);
        add(c, 1, iz, 'brick', site);
      }
    }
    for (let c = -28; c <= -24; c++) {
      for (const iz of rows) {
        add(c, 2, iz, c === -26 ? 'steel' : 'concrete', site);
        add(c, 3, iz, c === -27 || c === -25 ? 'brick' : 'concrete', site);
      }
    }
    add(-27, 0, 14, 'wood', site);
    add(-25, 0, 14, 'wood', site);
  }

  /** OLD TOWN: stone plaza plinth carrying a twin-column memorial. */
  _buildOldTownMonument(add) {
    const site = 'OLD TOWN MONUMENT';
    for (const c of [26, 27]) {
      for (const iz of [15, 16]) {
        add(c, 0, iz, 'concrete', site);
        add(c, 1, iz, 'concrete', site);
      }
    }
    add(26, 2, 15, 'steel', site);
    add(26, 3, 15, 'steel', site);
    add(26, 4, 15, 'metal', site);
    add(27, 2, 16, 'wood', site);
    add(27, 3, 16, 'wood', site);
  }

  /** CIVIC MILE: 5x4 stepped civic tower with a narrower upper crown and spire. */
  _buildCivicTower(add) {
    const site = 'CIVIC TOWER';
    const cMin = -3;
    const cMax = 1;
    const izMin = -25;
    const izMax = -22;
    for (let iy = 0; iy <= 12; iy++) {
      for (let c = cMin; c <= cMax; c++) {
        for (let iz = izMin; iz <= izMax; iz++) {
          const edge = c === cMin || c === cMax || iz === izMin || iz === izMax;
          if (!edge) continue;
          const corner = (c === cMin || c === cMax) && (iz === izMin || iz === izMax);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 12 || iy === 4 || iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = iy % 3 === 0 ? 'steel' : 'glass';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = cMin; c <= cMax; c++) {
      for (let iz = izMin; iz <= izMax; iz++) add(c, 13, iz, 'concrete', site);
    }
    for (let iy = 14; iy <= 15; iy++) {
      for (const c of [-2, -1, 0]) {
        for (const iz of [-24, -23]) {
          add(c, iy, iz, iy === 14 ? (c === -1 ? 'concrete' : 'glass') : 'steel', site);
        }
      }
    }
    for (const c of [-2, -1, 0]) {
      for (const iz of [-24, -23]) add(c, 16, iz, 'concrete', site);
    }
    add(-1, 17, -24, 'steel', site);
    add(0, 17, -23, 'steel', site);
    add(-1, 18, -24, 'metal', site);
    add(-1, 19, -24, 'glass', site);
  }

  /** CIVIC MILE: scaffold tower and block-built crane mast on a works site. */
  _buildConstructionSite(add) {
    const site = 'CONSTRUCTION SITE';
    const c0 = -28;
    const iz0 = 13;
    for (let iy = 0; iy <= 5; iy++) {
      const isDeck = iy === 2 || iy === 4;
      for (let dc = 0; dc < 3; dc++) {
        for (let dz = 0; dz < 3; dz++) {
          const edge = dc === 0 || dc === 2 || dz === 0 || dz === 2;
          if (!edge && !isDeck) continue;
          add(c0 + dc, iy, iz0 + dz, isDeck ? 'wood' : 'steel', site);
        }
      }
    }
    for (let dc = 0; dc < 3; dc++) {
      for (let dz = 0; dz < 3; dz++) add(c0 + dc, 6, iz0 + dz, dc === 1 ? 'steel' : 'wood', site);
    }
    const mc = -25;
    const mz = 13;
    for (let iy = 0; iy <= 11; iy++) add(mc, iy, mz, iy % 4 === 3 ? 'concrete' : 'steel', site);
    for (let dc = 0; dc <= 3; dc++) add(mc + dc, 12, mz, dc === 3 ? 'concrete' : 'metal', site);
    add(-28, 0, 12, 'wood', site);
    add(-27, 0, 12, 'wood', site);
  }

  /** CIVIC MILE: two concrete silos linked by an overhead duct (fragile base). */
  _buildSiloCluster(add) {
    const site = 'SILO CLUSTER';
    const opts = { capacity: 8 };
    const silos = [
      { c0: 25, iz0: 18 },
      { c0: 25, iz0: 22 },
    ];
    for (const s of silos) {
      for (let iy = 0; iy <= 3; iy++) {
        for (let dc = 0; dc < 3; dc++) {
          for (let dz = 0; dz < 3; dz++) {
            const edge = dc === 0 || dc === 2 || dz === 0 || dz === 2;
            if (!edge) continue;
            const type = iy === 0 ? 'concrete' : iy === 1 ? ((dc + dz) % 2 === 0 ? 'concrete' : 'steel') : 'steel';
            add(s.c0 + dc, iy, s.iz0 + dz, type, site, opts);
          }
        }
      }
      for (let dc = 0; dc < 3; dc++) {
        for (let dz = 0; dz < 3; dz++) {
          add(s.c0 + dc, 4, s.iz0 + dz, dc === 1 && dz === 1 ? 'metal' : 'steel', site, opts);
        }
      }
    }
    add(25, 2, 21, 'metal', site, opts);
    add(26, 2, 21, 'steel', site, opts);
  }

  /** CIVIC MILE: brick pumping house with an elevated rooftop tank. */
  _buildWaterworks(add) {
    const site = 'WATERWORKS';
    const c0 = -18;
    const iz0 = 22;
    for (let iy = 0; iy <= 2; iy++) {
      for (let c = c0; c <= c0 + 2; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 2 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          add(c, iy, iz, iy === 0 ? 'concrete' : iy === 1 ? 'brick' : 'steel', site);
        }
      }
    }
    for (let c = c0; c <= c0 + 2; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) add(c, 3, iz, 'concrete', site);
    }
    for (const c of [c0, c0 + 1]) {
      for (const iz of [iz0, iz0 + 1]) {
        add(c, 4, iz, 'steel', site);
        add(c, 5, iz, 'metal', site);
      }
    }
    add(c0, 6, iz0, 'metal', site);
    add(c0 + 1, 6, iz0 + 1, 'metal', site);
  }

  /** THE CORE: slender 4x4 tower crowned by twin spires. */
  _buildCoreTwinTower(add) {
    const site = 'TWIN SPIRE TOWER';
    const c0 = 6;
    const iz0 = -25;
    for (let iy = 0; iy <= 9; iy++) {
      for (let c = c0; c <= c0 + 3; c++) {
        for (let iz = iz0; iz <= iz0 + 3; iz++) {
          const edge = c === c0 || c === c0 + 3 || iz === iz0 || iz === iz0 + 3;
          if (!edge) continue;
          const corner = (c === c0 || c === c0 + 3) && (iz === iz0 || iz === iz0 + 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 5) type = 'concrete';
          else if (corner) type = 'steel';
          else type = iy % 2 === 0 ? 'glass' : 'steel';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 3; c++) {
      for (let iz = iz0; iz <= iz0 + 3; iz++) add(c, 10, iz, 'concrete', site);
    }
    for (let iy = 11; iy <= 16; iy++) {
      add(c0 + 1, iy, iz0 + 1, iy % 2 === 0 ? 'steel' : 'concrete', site);
      add(c0 + 2, iy, iz0 + 2, iy % 2 === 0 ? 'steel' : 'concrete', site);
    }
    add(c0 + 1, 17, iz0 + 1, 'metal', site);
    add(c0 + 2, 17, iz0 + 2, 'metal', site);
  }

  /** THE CORE: 3x3 annex tower on the west flank of the extraction compound. */
  _buildCoreAnnexTower(add) {
    const site = 'CORE ANNEX TOWER';
    const c0 = -18;
    const iz0 = -25;
    for (let iy = 0; iy <= 9; iy++) {
      for (let c = c0; c <= c0 + 2; c++) {
        for (let iz = iz0; iz <= iz0 + 2; iz++) {
          const edge = c === c0 || c === c0 + 2 || iz === iz0 || iz === iz0 + 2;
          if (!edge) continue;
          const corner = (c === c0 || c === c0 + 2) && (iz === iz0 || iz === iz0 + 2);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 5) type = 'concrete';
          else if (corner) type = 'steel';
          else type = iy % 2 === 0 ? 'brick' : 'glass';
          add(c, iy, iz, type, site);
        }
      }
    }
    for (let c = c0; c <= c0 + 2; c++) {
      for (let iz = iz0; iz <= iz0 + 2; iz++) add(c, 10, iz, 'concrete', site);
    }
    for (let iy = 11; iy <= 13; iy++) add(c0 + 1, iy, iz0 + 1, iy === 13 ? 'metal' : 'steel', site);
  }

  /** THE CORE: glazed skybridge linking the Graphite Hotel and Meridian Tower. */
  _buildCoreSkybridge(add) {
    const site = 'CORE SKYBRIDGE';
    for (let c = -8; c <= -3; c++) {
      add(c, 3, -10, c % 2 === 0 ? 'steel' : 'metal', site, { capacity: 30 });
    }
    for (const c of [-7, -6, -5, -4]) add(c, 4, -10, 'glass', site);
  }

  /** THE CORE: crenellated ring wall, watch pylons and capped bastions. */
  _buildOuterRingReinforcement(add) {
    const site = 'OUTER BARRICADE';
    const opts = { capacity: 34 };
    for (const c of [-9, -6, -3, 3, 6, 9]) add(c, 2, -19, 'steel', site, opts);
    for (const c of [-9, 9]) add(c, 3, -19, 'concrete', site, opts);
    for (const sx of [-1, 1]) {
      for (let iy = 0; iy <= 3; iy++) {
        add(sx * 12, iy, -19, iy === 0 ? 'concrete' : iy === 1 ? 'steel' : iy === 2 ? 'concrete' : 'metal', site, opts);
      }
      add(sx * 12, 4, -19, 'steel', site, opts);
      add(sx * 10, 2, -20, 'metal', site, opts);
      add(sx * 11, 2, -20, 'steel', site, opts);
    }
  }

  /**
   * Extra destructible set dressing in the plaza flanks and canal banks:
   * market stalls, scaffold towers, fuel depots, dumpster lots, bus shelters
   * and sign towers. Each chunk gets a deterministic subset on flat street
   * ground, clear of buildings, vehicle slots, pickups and the canal cut.
   */
  _buildDistrictProps(add, chunkIndex) {
    const stall = (c, iz) => {
      // 2x2 low stall: crate/brick counter with a metal/wood roof
      const site = 'MARKET STALL';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'brick', site);
      add(c, 0, iz + 1, 'brick', site);
      add(c + 1, 0, iz + 1, 'wood', site);
      add(c, 1, iz, 'wood', site);
      add(c + 1, 1, iz, 'metal', site);
      add(c, 1, iz + 1, 'metal', site);
      add(c + 1, 1, iz + 1, 'wood', site);
    };
    const scaffold = (c, iz) => {
      // 2x2, 6 levels tall: alternating steel posts and timber decks
      const site = 'SCAFFOLD TOWER';
      const types = ['steel', 'wood', 'steel', 'wood', 'steel'];
      for (let iy = 0; iy < types.length; iy++) {
        for (const dc of [0, 1]) {
          for (const dz of [0, 1]) add(c + dc, iy, iz + dz, types[iy], site);
        }
      }
      for (const dc of [0, 1]) {
        for (const dz of [0, 1]) add(c + dc, 5, iz + dz, 'wood', site);
      }
    };
    const fuelDepot = (c, iz) => {
      // concrete apron, two pump cabinets, two steel columns and a canopy
      const site = 'FUEL DEPOT';
      for (let dc = 0; dc < 3; dc++) add(c + dc, 0, iz, 'concrete', site);
      for (const dc of [0, 2]) {
        add(c + dc, 1, iz, 'metal', site);
        add(c + dc, 2, iz, 'steel', site);
      }
      for (let dc = 0; dc < 3; dc++) add(c + dc, 3, iz, 'steel', site);
    };
    const dumpsterLot = (c, iz) => {
      const site = 'DUMPSTER LOT';
      add(c, 0, iz, 'metal', site);
      add(c + 1, 0, iz, 'metal', site);
      add(c, 1, iz, 'wood', site);
      add(c + 1, 1, iz, 'wood', site);
      add(c, 0, iz + 1, 'wood', site);
      add(c + 1, 0, iz + 1, 'metal', site);
      add(c + 1, 1, iz + 1, 'wood', site);
    };
    const busShelter = (c, iz) => {
      // steel frame, timber bench, glass roof panels
      const site = 'BUS SHELTER';
      add(c, 0, iz, 'steel', site);
      add(c + 1, 0, iz, 'wood', site);
      add(c + 2, 0, iz, 'steel', site);
      add(c, 1, iz, 'steel', site);
      add(c + 2, 1, iz, 'steel', site);
      for (let dc = 0; dc < 3; dc++) add(c + dc, 2, iz, 'glass', site);
    };
    const signTower = (c, iz) => {
      // two 3-high steel masts carrying a 3x2 panel
      const site = 'SIGN TOWER';
      for (const dc of [0, 2]) {
        for (let iy = 0; iy <= 2; iy++) add(c + dc, iy, iz, 'steel', site);
      }
      for (let dc = 0; dc < 3; dc++) add(c + dc, 3, iz, 'metal', site);
      add(c, 4, iz, 'wood', site);
      add(c + 1, 4, iz, 'metal', site);
      add(c + 2, 4, iz, 'wood', site);
    };

    if (chunkIndex === 0) {
      stall(-26, 20);
      stall(25, 15);
      busShelter(-21, -5);
      scaffold(17, -7);
    } else if (chunkIndex === 1) {
      fuelDepot(-26, -6);
      dumpsterLot(24, 15);
      signTower(17, -8);
    } else if (chunkIndex === 2) {
      stall(-18, 13);
      fuelDepot(17, -5);
      scaffold(-27, -8);
      busShelter(15, 5);
    } else if (chunkIndex === 3) {
      fuelDepot(24, 15);
      dumpsterLot(-21, -7);
      signTower(17, -8);
      stall(18, 14);
    } else {
      stall(-18, 13);
      stall(18, 14);
      fuelDepot(17, -5);
      scaffold(-27, -8);
      busShelter(-21, -5);
    }
  }

  /**
   * Destructible micro-props: newsstands, portable toilets, dumpsters, vending
   * machines, sandbag nests, crate/pallet piles, market canopies, side-lane
   * cover and a small rooftop unit. Every column starts on flat street ground
   * and every anchor is validated cell-by-cell so later additions never
   * intersect existing blocks, ramps, pickups or reserved zones.
   */
  _buildMicroProps(add, chunkIndex) {
    const ctx = this._chunkCtx;
    if (!ctx) return;
    const offset = ctx.offset;
    const baseZ = ctx.baseZ;
    const pickupSpots = [
      [-8, 46], [8, 52], [26, 34], [-26, 36], [-36, 58], [36, 58],
      [-12, -12], [12, -12], [-28, -34], [28, -36], [0, -62],
    ];
    const blockFree = (c, iz, w, d, h) => {
      for (let dc = 0; dc < w; dc++) {
        for (let dz = 0; dz < d; dz++) {
          const cc = c + dc;
          const llz = iz + dz;
          if (cc < -27 || cc > 27 || llz < -28 || llz > 28) return false;
          for (let iy = 0; iy < h; iy++) {
            if (this.blocks.has(keyOf(cc, iy, llz + offset))) return false;
          }
          // flat street only: excludes canal, ramps and bridge decks
          if (Math.abs(this.groundHeightAt(cc * CELL, baseZ + llz * CELL)) > 0.05) return false;
          // keep the centre-road weapon-case lane (z 38..50) open
          if (cc >= -6 && cc <= 6 && llz >= 16 && llz <= 20) return false;
          // final chunk: keep the extraction courtyard and its approach clear
          if (chunkIndex === NUM_CHUNKS - 1 && cc >= -6 && cc <= 6 && llz >= -27 && llz <= -17) return false;
          const wx = cc * CELL;
          const wz = llz * CELL;
          for (const [px, pz] of pickupSpots) {
            if (Math.abs(px - wx) < 2.0 && Math.abs(pz - wz) < 2.0) return false;
          }
        }
      }
      return true;
    };

    const placeKiosk = (c, iz) => {
      if (!blockFree(c, iz, 2, 2, 2)) return;
      const site = 'NEWSSTAND';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'wood', site);
      add(c, 0, iz + 1, 'wood', site);
      add(c + 1, 0, iz + 1, 'metal', site);
      add(c, 1, iz, 'metal', site);
      add(c + 1, 1, iz, 'wood', site);
      add(c, 1, iz + 1, 'wood', site);
      add(c + 1, 1, iz + 1, 'metal', site);
    };
    const placeToilets = (c, iz) => {
      if (!blockFree(c, iz, 2, 1, 2)) return;
      const site = 'PORTABLE TOILETS';
      add(c, 0, iz, 'wood', site);
      add(c, 1, iz, 'metal', site);
      add(c + 1, 0, iz, 'wood', site);
      add(c + 1, 1, iz, 'steel', site);
    };
    const placeDumpster = (c, iz) => {
      if (!blockFree(c, iz, 2, 1, 1)) return;
      const site = 'DUMPSTER';
      add(c, 0, iz, 'metal', site);
      add(c + 1, 0, iz, 'steel', site);
    };
    const placeVending = (c, iz) => {
      if (!blockFree(c, iz, 1, 1, 2)) return;
      const site = 'VENDING MACHINE';
      add(c, 0, iz, 'metal', site);
      add(c, 1, iz, 'glass', site);
    };
    const placeSandbags = (c, iz) => {
      if (!blockFree(c, iz, 2, 2, 1)) return;
      const site = 'SANDBAG NEST';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'concrete', site);
      add(c, 0, iz + 1, 'wood', site);
      add(c + 1, 0, iz + 1, 'wood', site);
    };
    const placePile = (c, iz) => {
      if (!blockFree(c, iz, 2, 2, 2)) return;
      const site = 'PALLET PILE';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'wood', site);
      add(c, 0, iz + 1, 'wood', site);
      add(c + 1, 0, iz + 1, 'concrete', site);
      add(c, 1, iz, 'wood', site);
      add(c + 1, 1, iz + 1, 'wood', site);
    };
    const placeCanopy = (c, iz) => {
      if (!blockFree(c, iz, 2, 2, 2)) return;
      const site = 'MARKET CANOPY';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'brick', site);
      add(c, 0, iz + 1, 'brick', site);
      add(c + 1, 0, iz + 1, 'wood', site);
      add(c, 1, iz, 'wood', site);
      add(c + 1, 1, iz + 1, 'steel', site);
    };
    const placeCover = (c, iz) => {
      if (!blockFree(c, iz, 2, 1, 2)) return;
      const site = 'CRATE COVER';
      add(c, 0, iz, 'wood', site);
      add(c + 1, 0, iz, 'wood', site);
      add(c + 1, 1, iz, 'wood', site);
    };
    const placeRoofUnit = (c, roofIy, iz, type) => {
      const gz = iz + offset;
      if (!this.blocks.has(keyOf(c, roofIy, gz))) return;
      if (this.blocks.has(keyOf(c, roofIy + 1, gz))) return;
      add(c, roofIy + 1, iz, type, 'ROOFTOP UNIT');
    };

    const layouts = [
      { kiosk: [-24, -26], toilets: [-26, -23], dumpster: [22, -20], vending: [12, -24], sandbags: [-14, -20], pile: [-22, -16], canopy: [-24, 22], covers: [[20, 18], [9, -25]], roof: [-8, 2, 25, 'metal'] },
      { kiosk: [24, -26], toilets: [-26, -23], dumpster: [-22, -20], vending: [-12, -24], sandbags: [-14, -20], pile: [22, -16], canopy: [20, 13], covers: [[-16, 13], [9, -25]], roof: [8, 2, 25, 'steel'] },
      { kiosk: [-24, -26], toilets: [-26, -23], dumpster: [22, -20], vending: [12, -24], sandbags: [-14, -20], pile: [-22, -16], canopy: [-24, 22], covers: [[-16, 13]], roof: [-5, 2, 20, 'metal'] },
      { kiosk: [24, -26], toilets: [22, -26], dumpster: [-22, -20], vending: [-12, -24], sandbags: [-14, -20], pile: [22, -16], canopy: [20, 13], covers: [[-16, 13]], roof: [-12, 3, 22, 'steel'] },
      { kiosk: [-24, -26], toilets: [-26, -23], dumpster: [22, -20], vending: [12, -24], sandbags: [-14, -20], pile: [-22, -16], canopy: [20, 13], covers: [[-16, 13]], roof: [11, 3, 22, 'metal'] },
    ];
    const L = layouts[chunkIndex];
    if (!L) return;
    placeKiosk(L.kiosk[0], L.kiosk[1]);
    placeToilets(L.toilets[0], L.toilets[1]);
    placeDumpster(L.dumpster[0], L.dumpster[1]);
    placeVending(L.vending[0], L.vending[1]);
    placeSandbags(L.sandbags[0], L.sandbags[1]);
    placePile(L.pile[0], L.pile[1]);
    placeCanopy(L.canopy[0], L.canopy[1]);
    for (const [c, iz] of L.covers) placeCover(c, iz);
    placeRoofUnit(L.roof[0], L.roof[1], L.roof[2], L.roof[3]);
  }

  _buildBarrels() {
    const ctx = this._chunkCtx;
    const k = ctx ? ctx.index : 0;
    // All drums sit on static ground/plaza level so they never float when a
    // bridge or building above them comes down.
    const spots = [
      // south plaza
      [-5.4, 23.8], [5.3, 22.6], [-11.2, 24.2], [11.4, 26.4],
      [-11.4, 35.0], [-21.4, 31.0], [18.4, 36.2], [-34.4, 31.2],
      [-23.2, 45.6], [20.6, 48.0], [-14.8, 51.2], [3.2, 52.0], [-3.1, 56.2],
      // north side
      [-7.6, -19.1], [5.1, -19.1], [16.2, -21.0], [-18.9, -19.2],
      [-41.4, -21.4], [37.6, -20.2], [-41.8, -35.8], [38.8, -38.2],
      [-7.6, -50.0], [6.4, -50.0],
      // chicane / canal approach drums
      [-14.4, 26.8], [14.4, 14.6], [-26.0, 15.2], [26.2, 27.2], [-3.4, 12.4],
      // flank lots hosting the extra props, plus the bridgehead chokepoint
      [-55.8, 49.2], [52.4, 34.6], [-53.4, -25.8], [52.8, -27.0], [-7.8, -5.4],
    ];
    if (k % 2 === 0) {
      spots.push([-36.4, 45.6], [-45.6, 54.8], [-32.4, 45.2], [-41.0, 58.0]);
    } else {
      spots.push([39.8, 51.6], [44.2, 46.2], [35.0, 53.4], [-51.6, 30.0]);
    }
    // drums beside the new street dressing and destructible micro-props
    const microDrums = [
      [[-52.8, -60.0], [-61.8, -52.8], [50.4, -46.8], [32.4, -57.6], [-27.6, -45.6], [-47.4, -38.4], [-52.2, 55.2], [-33.0, 31.4], [26.4, -59.8], [-51.6, 48.4]],
      [[53.4, -59.8], [-61.8, -52.8], [-47.4, -46.8], [-25.8, -57.6], [-27.6, -45.6], [50.4, -38.4], [45.0, 32.6], [-33.0, 31.4], [26.4, -59.8], [42.6, 36.6]],
      [[-52.8, -60.0], [-61.8, -52.8], [50.4, -46.8], [32.4, -57.6], [-27.6, -45.6], [-47.4, -38.4], [-52.2, 55.2], [-33.0, 31.4], [-31.8, 31.8], [32.8, 37.2]],
      [[53.4, -59.8], [51.0, -62.4], [-47.4, -46.8], [-25.8, -57.6], [-27.6, -45.6], [50.4, -38.4], [52.6, 30.8], [-33.0, 31.4], [26.4, -59.8], [47.4, 37.6]],
      [[-52.8, -60.0], [-61.8, -52.8], [50.4, -46.8], [32.4, -57.6], [-26.4, -45.6], [-47.4, -38.4], [52.6, 30.8], [-33.0, 31.4], [-31.8, 31.8], [47.4, 37.6]],
    ];
    for (const [x, z] of microDrums[k]) spots.push([x, z]);
    if (k === NUM_CHUNKS - 1) spots.push([-13.2, -43.2], [13.2, -43.2], [-4.2, -44.0], [4.2, -44.0]);
    // drums flanking the iz = 27 checkpoint (chunks 1..4 only, chunk 0 spawn stays clear)
    if (k > 0) spots.push([7.4, 61.8], [-7.4, 61.8]);
    // fuel depot forecourt drums and drums by the final approach bastions
    if (k === 1) spots.push([-59.4, -17.4]);
    else if (k === 2) spots.push([48.6, -11.4]);
    else if (k === 3) spots.push([63.6, 39.0]);
    else if (k === NUM_CHUNKS - 1) spots.push([41.4, -9.0], [28.8, -31.2], [-28.8, -31.2]);
    // drums thrown around each district's signature landmarks
    if (k === 0) spots.push([-60.0, 38.4], [57.6, 50.4], [57.6, 52.8]);
    else if (k === 1) spots.push([-25.2, -50.4], [38.4, -28.8], [52.8, -31.2], [-31.2, -22.8]);
    else if (k === 2) spots.push([28.8, -22.8], [-52.8, 33.6], [58.8, 43.2], [30.0, -40.8]);
    else if (k === 3) spots.push([-58.8, 43.2], [57.6, 45.6], [64.8, 50.4], [-34.8, 50.4]);
    else if (k === NUM_CHUNKS - 1) spots.push([26.4, -50.4], [-34.8, -51.6], [31.2, -43.2]);
    const baseZ = ctx ? ctx.baseZ : 0;
    const test = new THREE.Vector3();
    for (const [x, z] of spots) {
      // never spawn a drum inside a wall, container, car or another barrel
      const gy = this.groundHeightAt(x, z + baseZ);
      test.set(x, gy + 0.65, z + baseZ);
      if (this.sphereHit(test, 0.52)) continue;
      let tooClose = false;
      for (const b of this.barrels) {
        if (Math.hypot(x - b.x, z + baseZ - b.z) < 1.2) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      const barrel = this._makeBarrel(x, z);
      this.barrels.push(barrel);
      if (ctx) ctx.barrels.push(barrel);
    }
  }

  // =========================================================================
  // Lifecycle
  // =========================================================================

  reset(spawnZ = 63.2) {
    for (const k of [...this.chunks.keys()]) this._unloadChunk(k);
    this.dynamicGroup.clear();
    this.fallingGroup.clear();
    this.blocks.clear();
    this._resetAllAttachments();
    this.barrels.length = 0;
    this.falling.length = 0;
    if (this._recentRemoved) this._recentRemoved.length = 0;
    this.rand = mulberry32(2025);
    this.time = 0;
    this._fxBudget = 3;
    this._chunkCtx = null;
    this.destroyedTotal = 0;
    this.totalBlocks = 0;
    this.target.reached = false;
    this.hazards.clear();
    this._hazardByBlock.clear();
    this.hazardEvents.length = 0;
    for (const f of this._hazardFallers) {
      if (f.mesh && f.mesh.parent) f.mesh.parent.remove(f.mesh);
    }
    this._hazardFallers.length = 0;
    if (this.cars) this.cars.reset();
    if (this._amb) this._ambSnap = true;
    if (this.rainFx) this.rainFx.reset();
    this.updateChunks(spawnZ);
  }

  // =========================================================================
  // Chunk streaming
  // =========================================================================

  _loadChunk(k) {
    if (this.chunks.has(k) || k < 0 || k >= NUM_CHUNKS) return;
    const baseZ = -k * CHUNK_LEN;
    const chunk = {
      index: k,
      baseZ,
      offset: -k * CHUNK_CELLS,
      blockKeys: new Set(),
      blockList: [],
      barrels: [],
      instances: {},
    };
    this.chunks.set(k, chunk);
    this._chunkCtx = chunk;
    this._buildStructures(k);
    this._buildChunkHazards(k, chunk);
    this._finalizeChunkVisuals(chunk);
    this._resolveChunkAttachments(k);
    this._buildBarrels();
    this.totalBlocks += chunk.blockKeys.size;
    if (this.cars) this.cars.spawnChunk(k, baseZ);
    this._chunkCtx = null;
  }

  _unloadChunk(k) {
    const chunk = this.chunks.get(k);
    if (!chunk) return;
    this._resetChunkAttachments(k);
    this._clearChunkHazards(k);
    for (const key of chunk.blockKeys) this.blocks.delete(key);
    if (chunk.instances) {
      for (const set of Object.values(chunk.instances)) {
        this.dynamicGroup.remove(set.base);
        this.dynamicGroup.remove(set.cracked);
        set.base.dispose();
        set.cracked.dispose();
      }
      chunk.instances = {};
    }
    for (const barrel of chunk.barrels) {
      this.dynamicGroup.remove(barrel.group);
      const i = this.barrels.indexOf(barrel);
      if (i >= 0) this.barrels.splice(i, 1);
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      if (this.falling[i].chunk === k) {
        this.dynamicGroup.remove(this.falling[i].mesh);
        this.falling.splice(i, 1);
      }
    }
    if (this.cars) this.cars.removeChunk(k);
    this.chunks.delete(k);
  }

  // ---- support-dependent static details --------------------------------

  /** Match each attachment's probe points to the chunk's loaded blocks. */
  _resolveChunkAttachments(k) {
    const list = this._chunkAttachments.get(k);
    if (!list) return;
    const baseZ = -k * CHUNK_LEN;
    for (const att of list) {
      for (const oldKey of att.supports) {
        const oldSet = this._attachmentIndex.get(oldKey);
        if (oldSet) {
          oldSet.delete(att);
          if (oldSet.size === 0) this._attachmentIndex.delete(oldKey);
        }
      }
      att.supports = new Set();
      att.removed = false;
      att.group.visible = true;
      for (const probe of att.probes) {
        const px = probe[0];
        const py = probe[1];
        const pz = probe[2] + baseZ;
        const minX = px - ATTACHMENT_SUPPORT_TOL;
        const maxX = px + ATTACHMENT_SUPPORT_TOL;
        const minY = py - ATTACHMENT_SUPPORT_TOL;
        const maxY = py + ATTACHMENT_SUPPORT_TOL;
        const minZ = pz - ATTACHMENT_SUPPORT_TOL;
        const maxZ = pz + ATTACHMENT_SUPPORT_TOL;
        const c0 = Math.round(px / CELL);
        const y0 = Math.floor(py / CELL);
        const z0 = Math.round(pz / CELL);
        for (let dc = -1; dc <= 1; dc++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              const b = this.blocks.get(keyOf(c0 + dc, y0 + dy, z0 + dz));
              if (!b) continue;
              if (
                Math.min(maxX, b.pos.x + HALF) - Math.max(minX, b.pos.x - HALF) > 0.004 &&
                Math.min(maxY, b.pos.y + HALF) - Math.max(minY, b.pos.y - HALF) > 0.004 &&
                Math.min(maxZ, b.pos.z + HALF) - Math.max(minZ, b.pos.z - HALF) > 0.004
              ) {
                att.supports.add(b.key);
              }
            }
          }
        }
      }
      if (att.rule === 'all') att.minSupports = Math.max(1, att.supports.size);
      else if (att.rule === 'majority') att.minSupports = Math.max(1, Math.ceil(att.supports.size / 2));
      else att.minSupports = 1;
      for (const key of att.supports) {
        let set = this._attachmentIndex.get(key);
        if (!set) {
          set = new Set();
          this._attachmentIndex.set(key, set);
        }
        set.add(att);
      }
    }
  }

  /** Clear one chunk's attachment links (unload/reload); details become visible again. */
  _resetChunkAttachments(k) {
    const list = this._chunkAttachments.get(k);
    if (!list) return;
    for (const att of list) {
      for (const key of att.supports) {
        const set = this._attachmentIndex.get(key);
        if (!set) continue;
        set.delete(att);
        if (set.size === 0) this._attachmentIndex.delete(key);
      }
      att.supports.clear();
      att.minSupports = 1;
      att.removed = false;
      if (att.group) att.group.visible = true;
    }
  }

  _resetAllAttachments() {
    this._attachmentIndex.clear();
    for (const list of this._chunkAttachments.values()) {
      for (const att of list) {
        att.supports.clear();
        att.minSupports = 1;
        att.removed = false;
        if (att.group) att.group.visible = true;
      }
    }
  }

  /** A destructible block just left the world: drop details that lost their supports. */
  _onBlockRemoved(key, block = null) {
    if (this._recentRemoved && block) {
      this._recentRemoved.push({
        t: +(this.time || 0).toFixed(2),
        key,
        x: +block.pos.x.toFixed(2),
        y: +block.pos.y.toFixed(2),
        z: +block.pos.z.toFixed(2),
        type: block.type,
        site: block.site,
        chunk: block.chunk,
      });
      if (this._recentRemoved.length > 120) this._recentRemoved.shift();
    }
    const hazard = this._hazardByBlock.get(key);
    if (hazard) {
      this._hazardByBlock.delete(key);
      if (hazard.watch.delete(key)) {
        hazard.removed++;
        if (hazard.state === 'idle' && hazard.removed / hazard.total >= hazard.triggerRatio) {
          this._armHazard(hazard);
        }
      }
    }
    const attached = this._attachmentIndex.get(key);
    if (!attached) return;
    for (const att of attached) {
      if (att.removed || !att.supports.has(key)) continue;
      let remaining = 0;
      for (const supportKey of att.supports) {
        if (this.blocks.has(supportKey)) remaining++;
      }
      if (remaining < att.minSupports) this._removeAttachment(att);
    }
  }

  _removeAttachment(att) {
    if (!att || att.removed) return;
    att.removed = true;
    if (att.group) att.group.visible = false;
    this._spawnAttachmentDebris(att);
  }

  /** Small burst of panel/metal chunks where a detached detail was mounted. */
  _spawnAttachmentDebris(att) {
    const fx = this.fx;
    if (!fx || !fx.debris || typeof fx.debris.spawn !== 'function') return;
    const p = att.pos;
    const pal = att.palette;
    const count = att.debrisCount || 5;
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const speed = 1.0 + this.rand() * 2.4;
      const s = 0.055 + this.rand() * 0.13;
      fx.debris.spawn({
        x: p.x + (this.rand() - 0.5) * 0.9,
        y: p.y + (this.rand() - 0.5) * 0.6,
        z: p.z + (this.rand() - 0.5) * 0.9,
        vx: Math.cos(a) * speed,
        vy: 1.0 + this.rand() * 2.8,
        vz: Math.sin(a) * speed,
        sx: s * (0.8 + this.rand() * 1.2),
        sy: s * (0.45 + this.rand() * 0.8),
        sz: s * (0.8 + this.rand() * 1.2),
        color: pal[(this.rand() * pal.length) | 0],
        life: 3.4,
      });
    }
    if (typeof fx.dustPuff === 'function' && this._fxBudget > 0) {
      this._fxBudget--;
      fx.dustPuff(p, 0.55);
    }
  }

  /**
   * Streaming window: keep [cur-1 .. cur+2] resident at all times so the street
   * behind (cur-1) and the two districts ahead (cur+1, cur+2) are always built
   * and looking back never reveals empty geometry. Just after crossing north
   * into a new chunk (localZ > 30) the second chunk behind (cur-2) lingers briefly, which is the
   * only moment five chunks are resident. The loaded range covers the whole
   * window so enemy spawning and pickups stay valid across it.
   */
  updateChunks(playerZ) {
    const cur = Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-playerZ / CHUNK_LEN + 0.5)));
    const localZ = playerZ + cur * CHUNK_LEN; // +69.6 south entry .. -69.6 north exit
    const keep = new Set();
    for (let k = cur - 1; k <= cur + 2; k++) {
      if (k >= 0 && k < NUM_CHUNKS) keep.add(k);
    }
    if (cur - 2 >= 0 && localZ > 30) keep.add(cur - 2);
    for (const k of [...keep].sort((a, b) => a - b)) {
      if (!this.chunks.has(k)) this._loadChunk(k);
    }
    for (const k of [...this.chunks.keys()]) {
      if (!keep.has(k)) this._unloadChunk(k);
    }
    const minK = Math.min(...keep);
    const maxK = Math.max(...keep);
    this.loadedChunkRange = {
      minZ: -maxK * CHUNK_LEN - CHUNK_LEN / 2,
      maxZ: -minK * CHUNK_LEN + CHUNK_LEN / 2,
    };
  }

  get destroyedCount() {
    return this.destroyedTotal;
  }

  get progress() {
    if (this.totalBlocks === 0) return 0;
    return Math.min(1, this.destroyedTotal / this.totalBlocks);
  }

  // =========================================================================
  // Projectile queries
  // =========================================================================

  sphereHit(pos, radius = 0.08) {
    const c0 = Math.round(pos.x / CELL);
    const iy0 = Math.floor(pos.y / CELL);
    const iz0 = Math.round(pos.z / CELL);
    const r2 = radius * radius;
    for (let dc = -1; dc <= 1; dc++) {
      for (let di = -1; di <= 1; di++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = this.blocks.get(keyOf(c0 + dc, iy0 + di, iz0 + dz));
          if (!b) continue;
          const dx = pos.x - b.pos.x;
          const dy = pos.y - b.pos.y;
          const dz2 = pos.z - b.pos.z;
          const cx = Math.max(Math.abs(dx) - HALF, 0);
          const cy = Math.max(Math.abs(dy) - HALF, 0);
          const cz = Math.max(Math.abs(dz2) - HALF, 0);
          if (cx * cx + cy * cy + cz * cz <= r2) return b;
        }
      }
    }
    return null;
  }

  carHit(pos, radius = 0.1) {
    return this.cars.carHit(pos, radius);
  }

  barrelHit(pos, radius = 0.08) {
    const rr = BARREL.radius * 1.14 + radius;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (pos.y > b.y + BARREL.height + 0.12 || pos.y < b.y - 0.05) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (dx * dx + dz * dz <= rr * rr) return b;
    }
    return null;
  }

  pushOutOfBarrels(pos, radius, height = 1.74) {
    let pushed = false;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (pos.y > b.y + BARREL.height - 0.05 || pos.y + height < b.y + 0.05) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const minDist = radius + BARREL.radius * 1.03;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minDist * minDist) continue;
      const d = Math.sqrt(d2) || 0.0001;
      pos.x = b.x + (dx / d) * minDist;
      pos.z = b.z + (dz / d) * minDist;
      pushed = true;
    }
    return pushed;
  }

  /** Direct grid lookup for hitscan rays (assumes pos is inside a grid cell). */
  blockAtPoint(pos) {
    const c = Math.round(pos.x / CELL);
    const iy = Math.floor(pos.y / CELL);
    const iz = Math.round(pos.z / CELL);
    return this.blocks.get(keyOf(c, iy, iz)) || null;
  }

  /** Ground-path lookup for EnemySystem A*: true when a global grid cell is built over. */
  isNavBlockedCell(c, iz) {
    return (
      this.blocks.has(keyOf(c, 0, iz)) ||
      this.blocks.has(keyOf(c, 1, iz)) ||
      this.blocks.has(keyOf(c, 2, iz))
    );
  }

  /** Nailer bullets: chip a block, with a chance to trigger a collapse. */
  applyBulletDamage(block, amount, hitPoint, dir) {
    const existing = this.blocks.get(block.key);
    if (!existing) return null;
    const res = { destroyed: false, removedCount: 0, destroyedCount: 0, collapsed: 0, baseScore: 0, sites: {} };
    const state = this._damageBlock(existing, amount);
    if (state === 'destroyed') {
      this.blocks.delete(existing.key);
      this._onBlockRemoved(existing.key, existing);
      this._removeBlockVisual(existing);
      this.fx.debris.burstBlock(existing, dir.x, dir.z, 5, 0.55);
      const fallen = this._enforceIntegrity(hitPoint);
      res.destroyed = true;
      res.removedCount = 1 + fallen.length;
      res.destroyedCount = res.removedCount;
      res.collapsed = fallen.length;
      res.baseScore += existing.score;
      res.sites[existing.site] = (res.sites[existing.site] || 0) + 1;
      for (const f of fallen) {
        res.baseScore += f.score;
        res.sites[f.site] = (res.sites[f.site] || 0) + 1;
      }
      if (fallen.length >= 2) this.audio.collapse(fallen.length);
      else this.audio.breakBlock(0.25);
      this.destroyedTotal += res.destroyedCount;
    } else {
      this.fx.impactSparks(hitPoint, '#d8d2c6', 0.7);
    }
    return res;
  }

  /** Nailer bullets: damage a fuel drum and arm it if it pops. */
  damageBarrel(barrel, amount) {
    if (!barrel || barrel.dead || barrel.armed) return { hit: false, armed: false };
    barrel.hp -= amount;
    this.fx.impactSparks(new THREE.Vector3(barrel.x, barrel.y + 0.7, barrel.z), '#ffd28a', 0.8);
    if (barrel.hp <= 0) {
      const fuse = BARREL.fuseMin + this.rand() * (BARREL.fuseMax - BARREL.fuseMin);
      const armed = this.armBarrel(barrel, fuse);
      return { hit: true, armed };
    }
    return { hit: true, armed: false };
  }

  // =========================================================================
  // Structural integrity: layer-by-layer load flow
  // =========================================================================

  _capacityOf(b) {
    const ratio = Math.max(0, Math.min(1, b.hp / b.maxHp));
    return b.baseCapacity * (0.55 + 0.45 * ratio);
  }

  _isGrounded(b) {
    const gh = this.groundHeightAt(b.c * CELL, b.iz * CELL);
    return b.iy * CELL <= gh + 0.03;
  }

  /**
   * Evaluate the load-carrying structure one horizontal layer at a time.
   * Every block weighs 1 unit. Within a floor, loads are pooled across
   * horizontally connected blocks ("runs") and split evenly across the
   * supports of that run (blocks resting on a grounded block or the ground).
   * Supports that exceed their effective capacity fail, and any run without
   * supports collapses. Returns the Set of block keys that fail this pass.
   */
  _evaluateFailures() {
    const blocks = this.blocks;
    const failed = new Set();
    if (blocks.size === 0) return failed;

    const levels = new Map();
    let maxIy = -Infinity;
    let minIy = Infinity;
    for (const b of blocks.values()) {
      let arr = levels.get(b.iy);
      if (!arr) {
        arr = [];
        levels.set(b.iy, arr);
      }
      arr.push(b);
      if (b.iy > maxIy) maxIy = b.iy;
      if (b.iy < minIy) minIy = b.iy;
    }

    const incoming = new Map();
    const seen = new Set();

    for (let iy = maxIy; iy >= minIy; iy--) {
      const list = levels.get(iy);
      if (!list) continue;
      for (const start of list) {
        if (seen.has(start.key)) continue;
        // gather a horizontal run (4-connected, same level)
        const run = [];
        const stack = [start];
        seen.add(start.key);
        while (stack.length > 0) {
          const b = stack.pop();
          run.push(b);
          const neighbors = [
            blocks.get(keyOf(b.c + 1, iy, b.iz)),
            blocks.get(keyOf(b.c - 1, iy, b.iz)),
            blocks.get(keyOf(b.c, iy, b.iz + 1)),
            blocks.get(keyOf(b.c, iy, b.iz - 1)),
          ];
          for (let n = 0; n < 4; n++) {
            const nb = neighbors[n];
            if (nb && !seen.has(nb.key)) {
              seen.add(nb.key);
              stack.push(nb);
            }
          }
        }

        let total = 0;
        const supports = [];
        for (const b of run) {
          total += b.weight + (incoming.get(b.key) || 0);
          const below = blocks.get(keyOf(b.c, iy - 1, b.iz));
          if (below || this._isGrounded(b)) supports.push(b);
        }

        if (supports.length === 0) {
          // nothing beneath this run → whole run drops
          for (const b of run) failed.add(b.key);
          continue;
        }

        const share = total / supports.length;
        for (const b of supports) {
          if (share > this._capacityOf(b) + 1e-6) {
            failed.add(b.key);
            continue;
          }
          const below = blocks.get(keyOf(b.c, iy - 1, b.iz));
          if (below) incoming.set(below.key, (incoming.get(below.key) || 0) + share);
        }
      }
    }
    return failed;
  }

  /** Debug helper: keys that would fail if the structure were re-evaluated now. */
  integrityCheck() {
    return [...this._evaluateFailures()];
  }

  /**
   * Remove all failed blocks, turning them into delayed rigid bodies. Runs
   * repeatedly so a base failure cascades floor-by-floor up a tower.
   */
  _enforceIntegrity(origin) {
    const collapsed = [];
    let iteration = 0;
    while (iteration < 90) {
      const failed = this._evaluateFailures();
      if (failed.size === 0) break;
      for (const key of failed) {
        const b = this.blocks.get(key);
        if (!b) continue;
        this.blocks.delete(key);
        this._onBlockRemoved(key, b);
        collapsed.push({ block: b, iteration });
      }
      iteration++;
    }
    if (collapsed.length === 0) return [];

    for (const entry of collapsed) {
      const b = entry.block;
      this._spawnFallingBody(b, origin, entry.iteration);
    }
    return collapsed.map((c) => c.block);
  }

  _spawnFallingBody(b, origin, iteration) {
    this._removeBlockVisual(b);
    const mesh = this._makeFallingMesh(b);
    this.dynamicGroup.add(mesh);
    mesh.updateMatrix();
    let dx = b.pos.x - origin.x;
    let dz = b.pos.z - origin.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const lateral = 0.25 + this.rand() * 0.85;
    const delay = Math.min(0.62, iteration * 0.05 + this.rand() * 0.035);
    this.falling.push({
      mesh,
      block: b,
      chunk: b.chunk,
      type: b.type,
      half: this.fallHalf,
      invI: 1.5 / (this.fallHalf * this.fallHalf),
      pos: mesh.position.clone(),
      quat: mesh.quaternion.clone(),
      vel: new THREE.Vector3(
        dx * lateral * (0.45 + this.rand() * 0.9),
        -0.35 - this.rand() * 0.6,
        dz * lateral * (0.45 + this.rand() * 0.9),
      ),
      angVel: new THREE.Vector3(
        (this.rand() - 0.5) * 2.2,
        (this.rand() - 0.5) * 1.6,
        (this.rand() - 0.5) * 2.2,
      ),
      delay,
      age: 0,
      hits: 0,
      restTime: 0,
      splashed: false,
      dead: false,
      hitPlayer: false,
      hitEnemies: new Set(),
      hitCars: new Set(),
      hitBarrels: new Set(),
    });
  }

  // =========================================================================
  // Destruction
  // =========================================================================

  _damageBlock(block, amount) {
    block.hp -= amount;
    if (block.hp <= 0) return 'destroyed';
    if (block.hp < block.maxHp * 0.74 && !block.damaged) {
      this._crackBlockVisual(block);
    }
    return 'damaged';
  }

  armBarrel(barrel, fuse) {
    if (barrel.dead || barrel.armed) return false;
    barrel.armed = true;
    barrel.fuse = fuse;
    barrel.fuseTotal = fuse;
    return true;
  }

  killBarrel(barrel) {
    if (barrel.dead) return;
    barrel.dead = true;
    barrel.armed = false;
    barrel.group.visible = false;
  }

  applyExplosion(pos, radius, damage, opts = {}) {
    const result = {
      removedCount: 0,
      destroyedCount: 0,
      collapsed: 0,
      baseScore: 0,
      sites: {},
      armed: 0,
      directHit: false,
      directDestroyed: false,
      carsHit: 0,
      carsArmed: 0,
      directCarHit: false,
      directCarDestroyed: false,
    };

    const doomed = [];
    const r2 = radius * radius;

    for (const b of this.blocks.values()) {
      const dx = Math.max(Math.abs(pos.x - b.pos.x) - HALF, 0);
      const dy = Math.max(Math.abs(pos.y - b.pos.y) - HALF, 0);
      const dz = Math.max(Math.abs(pos.z - b.pos.z) - HALF, 0);
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2);
      let dmg = damage * Math.pow(1 - d / radius, 1.12);
      const isDirect = opts.directKey && b.key === opts.directKey;
      if (isDirect) {
        dmg += opts.directBonus ?? 0;
        result.directHit = true;
      }
      if (dmg < 1) continue;
      const state = this._damageBlock(b, dmg);
      if (state === 'destroyed') {
        doomed.push(b);
        if (isDirect) result.directDestroyed = true;
      }
    }

    for (const b of doomed) {
      this.blocks.delete(b.key);
      this._onBlockRemoved(b.key, b);
      this._removeBlockVisual(b);
      let bx = b.pos.x - pos.x;
      let bz = b.pos.z - pos.z;
      const bl = Math.hypot(bx, bz) || 1;
      bx /= bl;
      bz /= bl;
      const chunks = b.type === 'wood' || b.type === 'brick' ? 8 : 6;
      this.fx.debris.burstBlock(b, bx, bz, chunks, 1.15);
      result.removedCount++;
      result.destroyedCount++;
      result.baseScore += b.score;
      result.sites[b.site] = (result.sites[b.site] || 0) + 1;
    }
    if (doomed.length > 0) {
      this.audio.breakBlock(0.2 + Math.min(0.16, doomed.length * 0.02));
    }

    // arm nearby barrels
    let newlyArmed = 0;
    const barrelRadius = radius * 0.97;
    for (const barrel of this.barrels) {
      if (barrel.dead || barrel.armed) continue;
      const dx = pos.x - barrel.x;
      const dy = Math.max(0, Math.abs(pos.y - (barrel.y + 0.64)) - 0.62);
      const dz = pos.z - barrel.z;
      if (dx * dx + dy * dy + dz * dz <= barrelRadius * barrelRadius) {
        const fuse = BARREL.fuseMin + this.rand() * (BARREL.fuseMax - BARREL.fuseMin);
        if (this.armBarrel(barrel, fuse)) newlyArmed++;
      }
    }
    result.armed = newlyArmed;

    // vehicles
    const carRes = this.cars.applyExplosion(pos, radius, damage, opts);
    result.carsHit = carRes.carsHit;
    result.carsArmed = carRes.carsArmed;
    result.directCarHit = carRes.directCarHit;
    result.directCarDestroyed = carRes.directCarDestroyed;

    // load-based collapse
    const fallen = this._enforceIntegrity(pos);
    if (fallen.length > 0) {
      result.collapsed = fallen.length;
      result.removedCount += fallen.length;
      result.destroyedCount += fallen.length;
      for (const b of fallen) {
        result.baseScore += b.score;
        result.sites[b.site] = (result.sites[b.site] || 0) + 1;
      }
      if (fallen.length >= 2) this.audio.collapse(fallen.length);
    }

    this.destroyedTotal += result.destroyedCount;
    return result;
  }

  // =========================================================================
  // Rigid-body falling blocks
  // =========================================================================

  _overlapsStatic(p, half) {
    const c0 = Math.round(p.x / CELL);
    const iy0 = Math.floor(p.y / CELL);
    const iz0 = Math.round(p.z / CELL);
    const lim = HALF + half - 0.06;
    for (let dc = -1; dc <= 1; dc++) {
      for (let di = -1; di <= 1; di++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = this.blocks.get(keyOf(c0 + dc, iy0 + di, iz0 + dz));
          if (!b) continue;
          if (
            Math.abs(p.x - b.pos.x) < lim &&
            Math.abs(p.y - b.pos.y) < lim &&
            Math.abs(p.z - b.pos.z) < lim
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  _shatterFalling(f, point, strength) {
    f.dead = true;
    this.dynamicGroup.remove(f.mesh);
    if (this._fxBudget > 0) {
      this._fxBudget--;
      this.fx.collapseImpact(point, f.type);
      if (strength > 4) this.audio.breakBlock(0.22);
    }
    // Falling debris can crack the blocks that arm a hazard (no-op elsewhere).
    if (point && this._hazardByBlock.size > 0) this._crushHazardBlockAt(point, strength);
  }

  /** Debris impact helper: only hazard-supporting blocks take crush damage. */
  _crushHazardBlockAt(point, strength) {
    if (!point || !Number.isFinite(point.x)) return;
    const b = this.blockAtPoint(point);
    if (!b || !this._hazardByBlock.has(b.key)) return;
    const dmg = Math.max(28, strength * 9);
    const state = this._damageBlock(b, dmg);
    if (state !== 'destroyed') return;
    this.blocks.delete(b.key);
    this._onBlockRemoved(b.key, b);
    this._removeBlockVisual(b);
    let bx = b.pos.x - point.x;
    let bz = b.pos.z - point.z;
    const bl = Math.hypot(bx, bz) || 1;
    this.fx.debris.burstBlock(b, bx / bl, bz / bl, 5, 0.85);
    const fallen = this._enforceIntegrity(point);
    this.destroyedTotal += 1 + fallen.length;
  }

  /** Sphere vs car OBB for falling debris, skipping cars this block already hit. */
  _fallingCarHit(f, radius) {
    for (const car of this.cars.list) {
      if (!car.alive || f.hitCars.has(car)) continue;
      const hx = car.half.x;
      const hy = car.half.y;
      const hz = car.half.z;
      if (!(hx > 0.3 && hx < 2.0 && hy > 0.3 && hy < 2.5 && hz > 1.0 && hz < 5.5)) continue;
      const cdx = f.pos.x - car.pos.x;
      const cdz = f.pos.z - car.pos.z;
      const reach = Math.hypot(hx, hz) + radius + 0.12;
      if (cdx * cdx + cdz * cdz > reach * reach) continue;
      const qn = Math.hypot(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      if (!Number.isFinite(qn) || qn < 1e-6) continue;
      _fcQuat.copy(car.quat);
      if (Math.abs(qn - 1) > 1e-4) _fcQuat.normalize();
      _fcQuat.invert();
      _fcLocal.copy(f.pos).sub(car.pos).applyQuaternion(_fcQuat);
      const dx = Math.max(Math.abs(_fcLocal.x) - hx, 0);
      const dy = Math.max(Math.abs(_fcLocal.y) - hy, 0);
      const dz = Math.max(Math.abs(_fcLocal.z) - hz, 0);
      if (dx * dx + dy * dy + dz * dz <= radius * radius) return car;
    }
    return null;
  }

  /**
   * Airborne debris impacts: player, enemies, vehicles and fuel drums. Each
   * target can be struck once per falling block, and a block that hits the
   * player (or a unit at speed) shatters, so nothing double-hits per frame.
   * Returns true when the block shattered and the caller must stop stepping it.
   */
  _resolveFallingImpacts(f) {
    const speed = f.vel.length();
    if (speed < 3.0) return false;
    _fcDir.copy(f.vel).divideScalar(speed);
    const game = this.game;

    if (game) {
      // --- player: sphere at chest height ---------------------------------
      const player = game.player;
      if (game.state === 'playing' && !f.hitPlayer && player && player.pos) {
        const p = player.pos;
        const dx = f.pos.x - p.x;
        const dy = f.pos.y - (p.y + 0.9);
        const dz = f.pos.z - p.z;
        const reach = f.half * 1.05 + 0.55;
        if (speed > 3.5 && dx * dx + dy * dy + dz * dz < reach * reach) {
          const dmg = Math.max(6, Math.min(30, 5 + speed * 1.25));
          const from = f.pos.clone().addScaledVector(_fcDir, -0.6);
          f.hitPlayer = true;
          if (typeof game.hurtPlayer === 'function') {
            game.hurtPlayer(dmg, from, Math.min(9, 2 + speed * 0.45), 0.45);
          }
          this._shatterFalling(f, _fcPoint.copy(f.pos), 5);
          return true;
        }
      }

      // --- enemies: crush anything the block lands on ---------------------
      const enemies = game.enemies && game.enemies.enemies;
      if (Array.isArray(enemies) && typeof game.enemies.damageEnemy === 'function') {
        for (const e of enemies) {
          if (!e || !e.alive || f.hitEnemies.has(e)) continue;
          const radius = e.radius || 0.5;
          const reach = f.half * 1.15 + radius;
          if (f.pos.distanceToSquared(e.pos) >= reach * reach) continue;
          const dmg = Math.max(10, Math.min(65, 8 + speed * 3.2));
          f.hitEnemies.add(e);
          _fcPoint.copy(e.pos).addScaledVector(_fcDir, -Math.max(0.2, radius * 0.6));
          game.enemies.damageEnemy(e, dmg, _fcDir, _fcPoint);
          if (speed > 5) {
            this._shatterFalling(f, _fcPoint.copy(f.pos), 5);
            return true;
          }
        }
      }
    }

    // --- cars: slab and heavy debris punch through bodywork ---------------
    if (speed > 4.5 && this.cars && this.cars.list) {
      const car = this._fallingCarHit(f, f.half * 0.9);
      if (car) {
        const dmg = Math.max(12, Math.min(45, 10 + speed * 2.5));
        f.hitCars.add(car);
        _fcPoint.copy(f.pos);
        if (typeof this.cars.applyBulletDamage === 'function') {
          this.cars.applyBulletDamage(car, dmg, _fcPoint, _fcDir);
        }
        if (car.dynamic) {
          // shove the wreck sideways along the debris path and kick it upward
          car.vel.x += _fcDir.x * speed * 0.4;
          car.vel.z += _fcDir.z * speed * 0.4;
          car.vel.y += Math.min(4, speed * 0.25);
        }
      }
    }

    // --- fuel drums: a heavy hit arms the fuse ----------------------------
    if (speed > 3.5) {
      const reach = f.half + 0.55;
      for (const barrel of this.barrels) {
        if (barrel.dead || f.hitBarrels.has(barrel)) continue;
        const dx = f.pos.x - barrel.x;
        const dz = f.pos.z - barrel.z;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (f.pos.y + f.half < barrel.y || f.pos.y - f.half > barrel.y + BARREL.height) continue;
        f.hitBarrels.add(barrel);
        const dmg = Math.max(10, Math.min(60, 8 + speed * 3));
        this.damageBarrel(barrel, dmg);
      }
    }
    return false;
  }

  _updateFalling(dt) {
    this._fxBudget = 3;
    let waterBudget = 1;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      if (f.dead) {
        this.falling.splice(i, 1);
        continue;
      }
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.age += dt;
      const steps = 2;
      const h = dt / steps;
      let contactAny = false;
      let maxImpact = 0;
      let splash = false;
      let contactPoint = null;

      for (let s = 0; s < steps && !f.dead; s++) {
        f.vel.y -= FALL_GRAVITY * h;
        f.vel.multiplyScalar(1 - 0.01 * h);
        f.pos.addScaledVector(f.vel, h);
        integrateQuat(f.quat, f.angVel, h);

        // shatter if it slams into a remaining static block
        if (f.vel.lengthSq() > 3 && this._overlapsStatic(f.pos, f.half * 0.78)) {
          this._shatterFalling(f, f.pos.clone(), 6);
          break;
        }

        // airborne debris crushes the player, units, cars and fuel drums
        if (this._resolveFallingImpacts(f)) break;

        let deepest = 0;
        let contacts = 0;
        const hh = f.half;
        // sample terrain once under the centre: avoids wedging on quay/ramp cliffs
        const gh = this.groundHeightAt(f.pos.x, f.pos.z);
        const overCanal = this.inCanal(f.pos.x, f.pos.z);
        for (let cx = -1; cx <= 1; cx += 2) {
          for (let cy = -1; cy <= 1; cy += 2) {
            for (let cz = -1; cz <= 1; cz += 2) {
              _v1.set(cx * hh, cy * hh, cz * hh).applyQuaternion(f.quat).add(f.pos);
              if (_v1.y >= gh) continue;
              contacts++;
              const pen = gh - _v1.y;
              if (pen > deepest) deepest = pen;
              if (!contactPoint) contactPoint = new THREE.Vector3(_v1.x, gh + 0.05, _v1.z);

              if (overCanal && !f.splashed && _v1.y < CANAL.water - 0.04) {
                f.splashed = true;
                splash = true;
              }

              // r = corner - center
              _v2.set(_v1.x - f.pos.x, _v1.y - f.pos.y, _v1.z - f.pos.z);
              // point velocity = v + w x r
              _v3.copy(f.angVel).cross(_v2).add(f.vel);
              if (_v3.y < 0) {
                const impact = -_v3.y;
                if (impact > maxImpact) maxImpact = impact;
                const e = impact > 2.5 ? 0.24 : 0.03;
                const denom = 1 + f.invI * (_v2.x * _v2.x + _v2.z * _v2.z);
                const j = (-(1 + e) * _v3.y) / denom;
                f.vel.y += j;
                f.angVel.x += -_v2.z * j * f.invI;
                f.angVel.z += _v2.x * j * f.invI;
              }
            }
          }
        }

        if (contacts > 0) {
          contactAny = true;
          f.pos.y += deepest * 0.78;
          const fr = 1 - Math.min(1, 2.0 * h);
          f.vel.x *= fr;
          f.vel.z *= fr;
          f.angVel.multiplyScalar(1 - Math.min(1, 1.4 * h));
          if (f.splashed) {
            f.vel.multiplyScalar(1 - Math.min(1, 2.6 * h));
            f.angVel.multiplyScalar(1 - Math.min(1, 2.2 * h));
          }
        }
      }

      if (f.dead) {
        this.falling.splice(i, 1);
        continue;
      }

      f.mesh.position.copy(f.pos);
      f.mesh.quaternion.copy(f.quat);

      if (splash && waterBudget > 0) {
        waterBudget--;
        this.fx.waterSplash(new THREE.Vector3(f.pos.x, CANAL.water, f.pos.z), 1.05);
      }

      if (maxImpact > 9.5) {
        // hard ground hit: break apart
        const pt = contactPoint || f.pos.clone();
        this._shatterFalling(f, pt, maxImpact);
      } else if (contactAny) {
        f.hits++;
        if (maxImpact > 3) {
          // small dust kiss, throttled by the shared fx budget
          if (this._fxBudget > 0 && f.hits === 1) {
            this._fxBudget--;
            this.fx.dustPuff(contactPoint || f.pos, 0.6);
          }
          this.audio.breakBlock(0.12);
        }
        const lin = f.vel.length();
        const ang = f.angVel.length();
        if (lin < 0.75 && ang < 1.3) {
          f.restTime += dt;
          // rest visibly as wreckage for over a second before crumbling
          if (f.restTime > 1.1) {
            this._shatterFalling(f, contactPoint || new THREE.Vector3(f.pos.x, f.pos.y - f.half, f.pos.z), 1.5);
          }
        } else {
          f.restTime = 0;
        }
      }

      if (!f.dead && (f.pos.y < -10 || f.age > 7)) {
        f.dead = true;
        this.dynamicGroup.remove(f.mesh);
      }
      if (f.dead) this.falling.splice(i, 1);
    }
  }

  // =========================================================================
  // Per-frame update
  // =========================================================================

  // =========================================================================
  // District kill hazards
  // =========================================================================

  /** Register hazard watchers for a freshly built chunk (before finalize). */
  _buildChunkHazards(k, chunk) {
    const specs = HAZARD_SPECS[k];
    if (!specs || !chunk || !chunk.blockList) return;
    for (const spec of specs) {
      const tuning = HAZARD_TUNING[spec.kind];
      if (!tuning) continue;
      const geo = hazardGeometry(spec);
      const watchKeys = [];
      for (const b of chunk.blockList) {
        if (b.site !== spec.site) continue;
        if (spec.region) {
          const localIz = b.iz - chunk.offset;
          if (
            b.c < spec.region.cMin || b.c > spec.region.cMax ||
            localIz < spec.region.izMin || localIz > spec.region.izMax
          ) continue;
        }
        watchKeys.push(b.key);
      }
      if (watchKeys.length === 0) continue;
      const id = `${k}:${spec.id}`;
      const def = {
        id,
        specId: spec.id,
        kind: spec.kind,
        name: spec.name,
        site: spec.site,
        chunk: k,
        x: geo.cx,
        y: geo.cy,
        z: geo.cz - k * CHUNK_LEN,
        radius: tuning.radius,
        fuse: tuning.fuse,
        blockDamage: tuning.blockDamage,
        enemyDamage: tuning.enemyDamage,
        score: tuning.score,
        playerDamage: tuning.playerDamage,
        triggerRatio: tuning.triggerRatio,
        stun: tuning.stun || 0,
        shieldBreak: !!tuning.shieldBreak,
        watch: new Set(watchKeys),
        total: watchKeys.length,
        removed: 0,
        state: 'idle',
        timer: 0,
        timerTotal: 0,
        tick: 0,
        firedAt: -1,
      };
      this.hazards.set(id, def);
      for (const key of watchKeys) this._hazardByBlock.set(key, def);
    }
  }

  /** Drop a chunk's hazard watchers + any in-flight fallers (unload/reset). */
  _clearChunkHazards(k) {
    for (const [id, h] of [...this.hazards]) {
      if (h.chunk !== k) continue;
      for (const key of h.watch) {
        if (this._hazardByBlock.get(key) === h) this._hazardByBlock.delete(key);
      }
      this.hazards.delete(id);
    }
    for (let i = this._hazardFallers.length - 1; i >= 0; i--) {
      const f = this._hazardFallers[i];
      if (f.chunk !== k) continue;
      if (f.mesh && f.mesh.parent) f.mesh.parent.remove(f.mesh);
      this._hazardFallers.splice(i, 1);
    }
  }

  _audioDistance(pos) {
    const p = this.game && this.game.player && this.game.player.pos;
    if (!p) return 0;
    return Math.hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z);
  }

  _armHazard(hazard, fuse = null) {
    if (!hazard || hazard.state !== 'idle') return false;
    hazard.state = 'pending';
    hazard.timer = Math.max(0.01, fuse ?? hazard.fuse);
    hazard.timerTotal = hazard.timer;
    hazard.tick = 0;
    this._hazardWarningFx(hazard);
    return true;
  }

  /** Telegraph effects + audio during the fuse window. */
  _hazardWarningFx(h) {
    const audio = this.audio;
    const fx = this.fx;
    const pos = new THREE.Vector3(h.x, h.y, h.z);
    if (h.kind === 'gasometer') {
      audio?.armBarrel?.();
      fx?.enemyLightPulse?.(pos, '#ff8a2a', 1.1, 0.3);
      fx?.dustPuff?.(pos, 1.3);
    } else if (h.kind === 'transformer') {
      audio?.teslaZap?.();
      this._spawnArcBurst(h, 2, 0.2);
      fx?.enemyLightPulse?.(pos, '#59f2ff', 1.1, 0.25);
    } else if (h.kind === 'water_tower') {
      audio?.collapse?.(1);
      fx?.dustPuff?.(pos, 1.4);
    } else if (h.kind === 'crane') {
      audio?.armBarrel?.();
      fx?.dustPuff?.(pos, 0.9);
      // The suspended load starts dropping now and lands at detonation.
      this._spawnHazardFallers(h, 'load');
    } else if (h.kind === 'fuel_depot') {
      audio?.armBarrel?.();
      fx?.enemyLightPulse?.(pos, '#ff6a3a', 1.0, 0.22);
      fx?.dustPuff?.(pos, 0.8);
    }
  }

  _spawnArcBurst(h, count, life = 0.28) {
    const fx = this.fx;
    if (!fx || typeof fx.zapBeam !== 'function') return;
    const from = new THREE.Vector3(h.x, h.y + 1.2, h.z);
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const r = 2.2 + this.rand() * (h.radius * 0.72);
      const tx = h.x + Math.cos(a) * r;
      const tz = h.z + Math.sin(a) * r;
      const ty = this.groundHeightAt(tx, tz) + 0.8 + this.rand() * 2.4;
      fx.zapBeam(from, new THREE.Vector3(tx, ty, tz), i % 2 === 0 ? 0x7fe8ff : 0xd6fbff, life);
    }
    fx.enemyLightPulse?.(from, '#59f2ff', 1.25, 0.22);
  }

  _updateHazards(dt) {
    if (this.hazards.size === 0) return;
    for (const h of [...this.hazards.values()]) {
      if (h.state !== 'pending') continue;
      h.timer -= dt;
      const elapsed = h.timerTotal - h.timer;
      if (h.kind === 'transformer' && h.tick < 1 && elapsed > 0.09) {
        h.tick = 1;
        this._spawnArcBurst(h, 3, 0.18);
        this.audio?.teslaZap?.();
      } else if (h.kind === 'gasometer' && h.tick < 1 && elapsed > 0.16) {
        h.tick = 1;
        const pos = _v1.set(h.x, h.y, h.z);
        this.fx?.enemyLightPulse?.(pos, '#ffb060', 1.5, 0.3);
        this.fx?.dustPuff?.(pos, 1.9);
      }
      if (h.timer <= 0) {
        h.state = 'fired';
        h.firedAt = this.time;
        this._detonateHazard(h);
      }
    }
  }

  /** Fire a hazard: FX/audio, block destruction, chain arming + queued event. */
  _detonateHazard(h) {
    const pos = new THREE.Vector3(h.x, h.y, h.z);
    const dist = this._audioDistance(pos);
    const fx = this.fx;
    const audio = this.audio;
    const kind = h.kind;

    if (kind === 'gasometer') {
      if (typeof fx?.megaExplosion === 'function') fx.megaExplosion(pos, { radius: h.radius * 0.92, power: 1.15 });
      else if (typeof fx?.explosion === 'function') fx.explosion(pos, h.radius, {});
      fx?.stompShockwave?.(pos, h.radius * 0.85);
      fx?.debris?.blastBurst?.(pos, 2.2, 1.5, { countMul: 1.8, sizeMul: 1.5 });
      if (typeof audio?.megaExplosion === 'function') audio.megaExplosion(dist, 1.05);
      else audio?.explosion?.(dist, 1.25, 2.2);
      this._spawnHazardFallers(h, 'blast');
    } else if (kind === 'water_tower') {
      fx?.stompShockwave?.(pos, h.radius);
      fx?.collapseImpact?.(pos, 'concrete');
      fx?.debris?.blastBurst?.(pos, 1.7, 1.25, { countMul: 1.4, sizeMul: 1.3 });
      fx?.explosion?.(pos, Math.min(8, h.radius * 0.6), {});
      audio?.explosion?.(dist, 0.95, 1.5);
      audio?.collapse?.(4);
      this._spawnHazardFallers(h, 'topple');
    } else if (kind === 'crane') {
      fx?.stompShockwave?.(pos, h.radius);
      fx?.collapseImpact?.(pos, 'concrete');
      fx?.debris?.blastBurst?.(pos, 1.5, 1.1, { countMul: 1.3, sizeMul: 1.2 });
      fx?.dustPuff?.(pos, 1.6);
      audio?.explosion?.(dist, 0.85, 1.35);
      audio?.rammerImpact?.(0.8);
      this._spawnHazardFallers(h, 'crush');
    } else if (kind === 'transformer') {
      this._spawnArcBurst(h, 8, 0.34);
      this._spawnArcBurst(h, 5, 0.26);
      fx?.enemyLightPulse?.(new THREE.Vector3(h.x, h.y + 1.4, h.z), '#b8f8ff', 1.8, 0.36);
      fx?.explosion?.(pos, Math.min(6, h.radius * 0.5), {});
      audio?.teslaZap?.();
      audio?.explosion?.(dist, 0.62, 1.1);
      this._spawnHazardFallers(h, 'arc');
    } else if (kind === 'fuel_depot') {
      fx?.explosion?.(pos, h.radius * 0.85, {});
      fx?.stompShockwave?.(pos, h.radius * 0.8);
      fx?.debris?.blastBurst?.(pos, 1.8, 1.3, { countMul: 1.5, sizeMul: 1.35 });
      audio?.explosion?.(dist, 1.1, 1.7);
      this._spawnHazardFallers(h, 'blast');
    }

    // Chain-arm nearby fuel drums so the site goes up in a train.
    if (kind === 'fuel_depot' || kind === 'gasometer') {
      const chainR = h.radius * (kind === 'fuel_depot' ? 1.4 : 1.1);
      for (const barrel of this.barrels) {
        if (barrel.dead || barrel.armed) continue;
        if (Math.hypot(barrel.x - h.x, barrel.z - h.z) <= chainR) {
          this.armBarrel(barrel, 0.16 + this.rand() * 0.24);
        }
      }
    }

    const res = this.applyExplosion(pos, h.radius, h.blockDamage, { hazard: h.id });

    this.hazardEvents.push({
      id: h.id,
      specId: h.specId,
      name: h.name,
      kind: h.kind,
      chunk: h.chunk,
      x: h.x,
      y: h.y,
      z: h.z,
      radius: h.radius,
      enemyDamage: h.enemyDamage,
      playerDamage: h.playerDamage,
      score: h.score,
      stun: h.stun,
      shieldBreak: h.shieldBreak,
      blocksDestroyed: res.destroyedCount,
      blocksCollapsed: res.collapsed,
      barrelsArmed: res.armed,
      carsHit: res.carsHit,
    });
  }

  /** Chunky visual debris launched or dropped by a hazard (cosmetic). */
  _spawnHazardFallers(h, style) {
    const A = this.assets;
    if (!A) return;
    const pieces = [];
    const addPiece = (mat, geo, x, y, z, sx, sy, sz, vx, vy, vz, spin, impactDust) => {
      pieces.push({ mat, geo, x, y, z, sx, sy, sz, vx, vy, vz, spin, impactDust });
    };
    const dirX = h.x >= 0 ? -1 : 1;
    if (style === 'load') {
      addPiece(A.hazard.bandMat, A.unitBox, h.x + dirX * 1.9, 8.4, h.z, 1.5, 1.25, 1.5, dirX * 0.5, -6.2, 0, 0.8, 0.9);
      addPiece(A.cyber.chrome, A.unitBox, h.x + dirX * 1.9, 9.7, h.z, 0.1, 2.6, 0.1, dirX * 0.3, -6.6, 0, 0.4, 0.6);
      addPiece(A.cyber.dark, A.unitBox, h.x + dirX * 1.9, 10.0, h.z, 0.8, 0.5, 0.8, dirX * 0.4, -6.4, 0, 0.6, 0.6);
    } else if (style === 'topple') {
      addPiece(A.cyber.dark, A.landmark.cylGeo, h.x, h.y + 11.0, h.z, 1.9, 2.6, 1.9, dirX * 3.2, 1.4, (this.rand() - 0.5) * 1.6, 1.4, 1.2);
      addPiece(A.hazard.bandMat, A.unitBox, h.x + dirX * 0.6, h.y + 8.8, h.z, 2.6, 0.28, 0.3, dirX * 4.2, 2.0, (this.rand() - 0.5) * 1.8, 2.2, 0.9);
      addPiece(A.landmark.steel, A.unitBox, h.x - dirX * 0.6, h.y + 7.4, h.z + 0.4, 0.34, 2.8, 0.34, dirX * 3.4, 1.6, 0.8, 2.0, 0.9);
      addPiece(A.landmark.stone, A.unitBox, h.x + 0.5, h.y + 5.4, h.z - 0.5, 1.4, 1.1, 1.2, dirX * 2.6, 2.4, -0.7, 2.4, 0.9);
    } else if (style === 'arc') {
      addPiece(A.cyber.dark, A.unitBox, h.x + dirX * 0.9, h.y + 1.4, h.z + 0.6, 0.9, 1.3, 0.7, dirX * 4.5, 5.2, 1.5, 3.0, 0.6);
      addPiece(A.cyber.chrome, A.unitBox, h.x - dirX * 0.7, h.y + 1.1, h.z - 0.5, 0.7, 0.8, 0.6, -dirX * 3.6, 4.6, -1.8, 3.2, 0.6);
    } else if (style === 'crush') {
      addPiece(A.landmark.steel, A.unitBox, h.x + dirX * 1.4, h.y + 0.8, h.z + 0.4, 2.0, 0.24, 0.24, dirX * 4.5, 4.0, (this.rand() - 0.5) * 2, 2.5, 0.8);
      addPiece(A.cyber.dark, A.unitBox, h.x - dirX * 0.8, h.y + 0.8, h.z - 0.5, 1.2, 0.9, 0.9, -dirX * 3.4, 4.4, (this.rand() - 0.5) * 2, 2.4, 0.8);
      addPiece(A.hazard.bandMat, A.unitBox, h.x + dirX * 0.3, h.y + 1.0, h.z + 0.9, 0.9, 0.7, 0.9, dirX * 2.2, 5.0, (this.rand() - 0.5) * 2, 2.8, 0.8);
    } else {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + this.rand() * 0.8;
        const sp = 7 + this.rand() * 7;
        const mat = i % 3 === 0 ? A.hazard.bandMat : i % 3 === 1 ? A.landmark.steel : this.materials.metal.base;
        addPiece(
          mat, A.unitBox,
          h.x + Math.cos(a) * 1.2, h.y + 1.2 + this.rand() * 2.4, h.z + Math.sin(a) * 1.2,
          1.1 + this.rand() * 1.2, 0.32 + this.rand() * 0.5, 0.9 + this.rand() * 0.9,
          Math.cos(a) * sp, 7 + this.rand() * 6, Math.sin(a) * sp,
          2 + this.rand() * 3, 1.0,
        );
      }
    }
    for (const p of pieces) {
      const mesh = new THREE.Mesh(p.geo, p.mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.set(p.sx, p.sy, p.sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.dynamicGroup.add(mesh);
      this._hazardFallers.push({
        mesh,
        chunk: h.chunk,
        vel: new THREE.Vector3(p.vx, p.vy, p.vz),
        angVel: new THREE.Vector3(
          (this.rand() - 0.5) * p.spin * 2,
          (this.rand() - 0.5) * p.spin * 2,
          (this.rand() - 0.5) * p.spin * 2,
        ),
        age: 0,
        life: 3.2,
        landed: false,
        impactDust: p.impactDust,
        half: Math.max(p.sx, p.sy, p.sz) * 0.4,
      });
    }
  }

  _updateHazardFallers(dt) {
    if (this._hazardFallers.length === 0) return;
    for (let i = this._hazardFallers.length - 1; i >= 0; i--) {
      const f = this._hazardFallers[i];
      f.age += dt;
      if (!f.landed) {
        f.vel.y -= 24 * dt;
        f.mesh.position.addScaledVector(f.vel, dt);
        integrateQuat(f.mesh.quaternion, f.angVel, dt);
        const gh = this.groundHeightAt(f.mesh.position.x, f.mesh.position.z);
        const floor = gh + f.half * 0.6;
        if (f.mesh.position.y <= floor) {
          f.mesh.position.y = floor;
          f.landed = true;
          f.age = 0;
          if (this.fx && typeof this.fx.dustPuff === 'function') this.fx.dustPuff(f.mesh.position, f.impactDust);
        }
      } else {
        f.life -= dt;
      }
      if (f.life <= 0 || f.age > 6) {
        if (f.mesh.parent) f.mesh.parent.remove(f.mesh);
        this._hazardFallers.splice(i, 1);
      }
    }
  }

  /** Debug/test helper: arm the loaded hazard matching id/kind/specId (nearest to pos). */
  triggerHazard(idOrKind, pos = null) {
    if (idOrKind == null) return null;
    let target = null;
    for (const h of this.hazards.values()) {
      if (h.id === idOrKind || h.kind === idOrKind || h.specId === idOrKind) {
        if (!target) target = h;
        if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) {
          const dNew = Math.hypot(h.x - pos.x, h.z - pos.z);
          const dOld = Math.hypot(target.x - pos.x, target.z - pos.z);
          if (dNew < dOld) target = h;
        } else if (!pos) {
          break;
        }
      }
    }
    if (!target) return null;
    if (target.state !== 'idle') return target;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) {
      if (Number.isFinite(pos.x)) target.x = pos.x;
      if (Number.isFinite(pos.z)) target.z = pos.z;
      if (Number.isFinite(pos.y)) target.y = pos.y;
    }
    this._armHazard(target);
    return target;
  }

  /** Drain queued hazard events for main.js (enemy/player damage, score, toast). */
  consumeHazardEvents() {
    if (this.hazardEvents.length === 0) return [];
    return this.hazardEvents.splice(0);
  }

  /** Snapshot of loaded hazard states for tests/debug UI. */
  get hazardState() {
    const out = [];
    for (const h of this.hazards.values()) {
      out.push({
        id: h.id,
        specId: h.specId,
        name: h.name,
        kind: h.kind,
        chunk: h.chunk,
        state: h.state,
        timer: Math.max(0, h.timer),
        fuse: h.fuse,
        x: h.x,
        y: h.y,
        z: h.z,
        radius: h.radius,
        blockDamage: h.blockDamage,
        enemyDamage: h.enemyDamage,
        playerDamage: h.playerDamage,
        score: h.score,
        stun: h.stun,
        shieldBreak: h.shieldBreak,
        destroyed: h.removed,
        total: h.total,
        triggerRatio: h.triggerRatio,
      });
    }
    return out;
  }

  /** Cheap animated night accents: crane beacons + flickering neon signs. */
  updateNightAtmosphere(dt = 1 / 60) {
    this._updateAmbience(dt);
    if (this.rainFx) {
      // Harbor storm cycle (if active) intensifies the rain and adds gusts.
      const h = this.game && this.game.districts && this.game.districts.harbor;
      let stormK = 0;
      let gustX = 0;
      if (h) {
        stormK = Math.max(0, Math.min(1, h.rainK || 0));
        if (h.gustState === 'active') gustX = h.gustDirX || 0;
        else if (h.gustState === 'warning') {
          gustX = (h.gustDirX || 0) * Math.max(0, Math.min(1, h.gustT / Math.max(0.01, h.gustDur || 0.01)));
        }
      }
      this.rainFx.update(dt, this._rainWeight || 0, this.time, stormK, gustX);
    }
    const A = this.assets;
    if (!A) return;
    const t = this.time;
    const cb = A.crane && A.crane.beacon;
    if (cb) {
      const blink = Math.sin(t * 3.1) + Math.sin(t * 5.7) * 0.2 > 0.35;
      cb.emissiveIntensity = blink ? 2.6 + Math.sin(t * 23) * 1.4 : 0.45;
    }
    const signs = A.street && A.street.signMats;
    if (signs && signs.length > 1) {
      const f1 = 0.9 + 0.1 * Math.sin(t * 7.3);
      signs[1].color.setRGB(f1, f1, f1);
      const flick = Math.sin(t * 2.1 + 1.7) > -0.86 ? 0.96 : 0.42;
      const f2 = flick * (0.94 + 0.06 * Math.sin(t * 11.0));
      signs[4].color.setRGB(f2, f2, f2);
    }
    // hazard warning lamps: slow amber-style breathing, fast strobe while armed
    const lamps = A.hazard && A.hazard.lampMats;
    if (lamps) {
      let pending = 0;
      for (const h of this.hazards.values()) if (h.state === 'pending') pending++;
      const speed = pending > 0 ? 26 : 4.4;
      const blink = 0.5 + 0.5 * Math.sin(t * speed);
      const gain = (pending > 0 ? 1.0 : 0.8) * (0.45 + 0.55 * blink);
      for (const kind of Object.keys(lamps)) {
        const m = lamps[kind];
        if (!m.userData.baseColor) m.userData.baseColor = m.color.clone();
        m.color.copy(m.userData.baseColor).multiplyScalar(gain);
      }
      if (A.hazard.bandMat) {
        A.hazard.bandMat.emissiveIntensity = pending > 0 ? 1.2 + blink * 1.6 : 0.65 + blink * 0.45;
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.skyMat) this.skyMat.uniforms.uTime.value = this.time;
    this.updateNightAtmosphere(dt);
    this._updateCoreFx(dt);
    if (this.waterTex) {
      this.waterTex.offset.x = (this.waterTex.offset.x + dt * 0.012) % 1;
      this.waterTex.offset.y = Math.sin(this.time * 0.25) * 0.02;
    }

    if (this.targetBeacon) {
      const T = this.assets.target;
      T.beamMat.opacity = 0.26 + Math.sin(this.time * 2.6) * 0.08;
      const pulse = 1 + Math.sin(this.time * 1.9) * 0.035;
      this.targetBeacon.ring.scale.setScalar(pulse);
      const cyc = (this.time * 0.45) % 1;
      this.targetBeacon.ring2.scale.setScalar(0.82 + cyc * 0.3);
      T.ringMat.opacity = 0.95 - cyc * 0.3;
    }

    this.cars.update(dt, this.time);
    this._updateFalling(dt);
    this._updateHazards(dt);
    this._updateHazardFallers(dt);

    // barrels: warning lights + armed rattle
    let anyArmed = false;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (b.armed) {
        anyArmed = true;
        const urgency = 1 + (1 - Math.min(1, b.fuse / Math.max(0.001, b.fuseTotal))) * 1.4;
        const shake = 0.04 * urgency;
        b.group.position.x = b.x + Math.sin(this.time * 96 + b.phase) * shake;
        b.group.position.z = b.z + Math.cos(this.time * 88 + b.phase) * shake;
        b.group.rotation.z = Math.sin(this.time * 74 + b.phase) * 0.06;
        b.group.rotation.x = Math.cos(this.time * 67 + b.phase) * 0.05;
        const s = 1.14 * (1 + Math.sin(this.time * 34 + b.phase) * 0.025);
        b.group.scale.setScalar(s);
      } else {
        b.group.position.x = b.x;
        b.group.position.z = b.z;
        b.group.rotation.z = 0;
        b.group.rotation.x = 0;
        b.group.scale.setScalar(1.14);
      }
    }
    this.barrelMats.beacon.emissiveIntensity = anyArmed
      ? 3.0 + Math.abs(Math.sin(this.time * 28)) * 8
      : 1.6 + Math.sin(this.time * 2.6) * 0.3;
  }
}
