import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENA, CANAL, CAR, CELL, DECK_Y } from './config.js';
import { mulberry32 } from './textures.js';
import { getCarPaintMaterial, getPropTextures } from './prop_materials.js';

const HALF = CELL / 2;
const GRAVITY = 23;

// local car axes: +X right, +Y up, -Z forward
const MODELS = {
  taxi: { w: 1.94, h: 1.54, l: 4.5, wheelR: 0.34, clearance: 0.16, bodyH: 0.62, cabinLen: 2.22, cabinZ: 0.2, cabinW: 0.84, kind: 'taxi' },
  sedan: { w: 1.92, h: 1.46, l: 4.5, wheelR: 0.34, clearance: 0.16, bodyH: 0.58, cabinLen: 2.22, cabinZ: 0.22, cabinW: 0.84, kind: 'sedan' },
  hatch: { w: 1.86, h: 1.5, l: 3.95, wheelR: 0.33, clearance: 0.16, bodyH: 0.6, cabinLen: 2.02, cabinZ: 0.3, cabinW: 0.84, kind: 'hatch' },
  sport: { w: 1.94, h: 1.22, l: 4.3, wheelR: 0.34, clearance: 0.13, bodyH: 0.52, cabinLen: 1.86, cabinZ: 0.28, cabinW: 0.8, kind: 'sport' },
  van: { w: 2.08, h: 2.05, l: 5.0, wheelR: 0.38, clearance: 0.18, bodyH: 0.68, cabinLen: 3.46, cabinZ: 0.42, cabinW: 0.87, kind: 'van' },
  pickup: { w: 2.0, h: 1.72, l: 4.95, wheelR: 0.37, clearance: 0.2, bodyH: 0.68, cabinLen: 1.75, cabinZ: -0.38, cabinW: 0.84, kind: 'pickup' },
  bus: { w: 2.5, h: 3.0, l: 9.4, wheelR: 0.47, clearance: 0.28, bodyH: 1.3, cabinLen: 8.5, cabinZ: 0.04, cabinW: 0.95, kind: 'bus', blastRadius: 8.8, blastDamage: 270, blastSelfDamage: 50 },
  truck: { w: 2.3, h: 3.25, l: 6.8, wheelR: 0.44, clearance: 0.3, bodyH: 0.5, cabinLen: 1.9, cabinZ: -2.32, cabinW: 0.9, kind: 'truck' },
  tanker: { w: 2.34, h: 2.85, l: 7.6, wheelR: 0.44, clearance: 0.3, bodyH: 0.5, cabinLen: 1.9, cabinZ: -2.72, cabinW: 0.9, kind: 'tanker', blastRadius: 11.0, blastDamage: 340, blastSelfDamage: 66 },
  police: { w: 1.94, h: 1.48, l: 4.62, wheelR: 0.34, clearance: 0.15, bodyH: 0.58, cabinLen: 2.2, cabinZ: 0.15, cabinW: 0.84, kind: 'police' },
  muscle: { w: 2.02, h: 1.34, l: 4.75, wheelR: 0.36, clearance: 0.14, bodyH: 0.6, cabinLen: 1.95, cabinZ: 0.35, cabinW: 0.82, kind: 'muscle' },
  kei: { w: 1.56, h: 1.88, l: 3.35, wheelR: 0.3, clearance: 0.15, bodyH: 0.66, cabinLen: 2.35, cabinZ: 0.32, cabinW: 0.9, kind: 'kei' },
};

/**
 * Base parked-car layout and pool (also the familiar chunk 0 layout).
 * Chunks 1..4 get their own deterministic arrangements from CHUNK_THEMES.
 */
export const CAR_SPECS = [
  // bridge traffic
  { id: 'taxi', model: 'taxi', color: '#f0b62c', accent: '#1f2126', x: -1.65, z: 8.35, yaw: 0, deck: true },
  { id: 'sport', model: 'sport', color: '#d63a2c', accent: '#f5efe2', x: 1.65, z: 6.35, yaw: Math.PI, deck: true },
  { id: 'van', model: 'van', color: '#2e77b0', accent: '#efe9dc', x: 21.6, z: 8.15, yaw: Math.PI, deck: true },
  { id: 'compact', model: 'hatch', color: '#ece5d6', accent: '#2e77b0', x: -21.6, z: 7.3, yaw: 0, deck: true },
  { id: 'pickup2', model: 'pickup', color: '#cfd8df', accent: '#e07a2c', x: -45.6, z: 7.8, yaw: 0, deck: true },
  { id: 'hatch4', model: 'hatch', color: '#e8b93a', accent: '#23262b', x: 45.6, z: 6.5, yaw: Math.PI, deck: true },
  // south side
  { id: 'pickup', model: 'pickup', color: '#e9e4d8', accent: '#c8532b', x: 15.2, z: 31.2, yaw: 0, deck: false },
  { id: 'sedan', model: 'sedan', color: '#3f8d67', accent: '#f0eadf', x: -17.6, z: 28.0, yaw: 0.3, deck: false },
  { id: 'hatch2', model: 'hatch', color: '#e17a2f', accent: '#1f2125', x: -7.6, z: 35.6, yaw: -0.2, deck: false },
  { id: 'sedan2', model: 'sedan', color: '#b9c2ca', accent: '#2e77b0', x: -37.8, z: 31.4, yaw: 0.08, deck: false },
  { id: 'van2', model: 'van', color: '#d9d5cb', accent: '#c8532b', x: -28.0, z: 45.6, yaw: Math.PI / 2, deck: false },
  { id: 'hatch3', model: 'hatch', color: '#3f79b8', accent: '#f0eadf', x: 35.5, z: 58.5, yaw: 0.1, deck: false },
  { id: 'sport2', model: 'sport', color: '#2d7fb8', accent: '#f5efe2', x: 39.0, z: 44.6, yaw: 1.2, deck: false },
  // north side
  { id: 'sedan3', model: 'sedan', color: '#e8e2d4', accent: '#c8532b', x: -44.2, z: -18.5, yaw: 0.1, deck: false },
];

/** Per-model colour pools: deterministic chunk RNG picks one pair per car. */
const VEHICLE_PALETTES = {
  taxi: [['#f0b62c', '#1f2126'], ['#f2c13a', '#23262b'], ['#e8a91e', '#1f2126']],
  sedan: [['#3f8d67', '#f0eadf'], ['#b9c2ca', '#2e77b0'], ['#e8e2d4', '#c8532b'], ['#40566b', '#e6e0d4']],
  hatch: [['#e17a2f', '#1f2125'], ['#ece5d6', '#2e77b0'], ['#3f79b8', '#f0eadf'], ['#e8b93a', '#23262b']],
  sport: [['#d63a2c', '#f5efe2'], ['#2d7fb8', '#f5efe2'], ['#e6b32e', '#1f2126']],
  van: [['#2e77b0', '#efe9dc'], ['#d9d5cb', '#c8532b'], ['#5b6670', '#e6e1d4'], ['#3f6b52', '#f0eadf']],
  pickup: [['#e9e4d8', '#c8532b'], ['#cfd8df', '#e07a2c'], ['#8c4a32', '#e6e1d4'], ['#40566b', '#d8b54a']],
  bus: [['#2e77b0', '#efe9dc'], ['#c8532b', '#efe9dc'], ['#3f8d67', '#f0eadf'], ['#d9c24a', '#23262b']],
  truck: [['#e6e1d4', '#c8532b'], ['#d9d5cb', '#2e77b0'], ['#3f79b8', '#f0eadf'], ['#b08a3e', '#23262b']],
  tanker: [['#c5ccd0', '#c8532b'], ['#e6e1d4', '#b3362b'], ['#8f979d', '#e8b93a'], ['#d9d5cb', '#2e77b0']],
  police: [['#eef1f4', '#1d2f52'], ['#e6eaee', '#16233d'], ['#f2f4f6', '#22355c']],
  muscle: [['#b3362b', '#f5efe2'], ['#23262b', '#e8b93a'], ['#2d6a4f', '#f0eadf'], ['#3f5f8a', '#e9e4d8']],
  kei: [['#e8e2d4', '#2e77b0'], ['#d9d5cb', '#e17a2f'], ['#6f8f7a', '#f0eadf'], ['#e8b93a', '#23262b']],
};

/**
 * Deterministic per-chunk vehicle arrangements. Slot coordinates are chunk-local;
 * deck slots sit on a BRIDGES span, street slots sit on dry flat road/plaza and
 * keep clear of blocks, ramps, barrels and each other. Entries without explicit
 * colour/accent pick from VEHICLE_PALETTES using the chunk-seeded RNG.
 */
const CHUNK_THEMES = [
  {
    name: 'HARBOR ROW',
    base: true,
    palette: [['#e6e1d4', '#c8532b'], ['#2e77b0', '#efe9dc'], ['#eef1f4', '#1d2f52']],
    extras: [
      { id: 'lorry', model: 'truck', x: -2.0, z: 35.8, yaw: 0, deck: false },
      { id: 'cruiser', model: 'police', x: 48.0, z: -17.5, yaw: 0, deck: false },
    ],
  },
  {
    name: 'IRONWORKS',
    palette: [['#d9d5cb', '#2e77b0'], ['#5b6670', '#e6e1d4'], ['#c8532b', '#efe9dc']],
    entries: [
      // bridge traffic
      { id: 'deck-van-w', model: 'van', x: -47.15, z: 6.4, yaw: 0, deck: true },
      { id: 'deck-pickup-m', model: 'pickup', x: 1.55, z: 8.2, yaw: Math.PI, deck: true },
      { id: 'deck-kei-e', model: 'kei', x: 21.6, z: 7.0, yaw: 0, deck: true },
      { id: 'deck-sedan-fe', model: 'sedan', x: 47.15, z: 8.2, yaw: Math.PI, deck: true },
      // plaza haulage
      { id: 'hauler-w', model: 'truck', x: -33.0, z: 22.5, yaw: 0, deck: false },
      { id: 'hauler-m', model: 'truck', x: 2.0, z: 29.4, yaw: Math.PI, deck: false },
      { id: 'van-w', model: 'van', x: -53.0, z: 25.0, yaw: 0, deck: false },
      { id: 'hauler-e', model: 'truck', x: 32.0, z: 29.4, yaw: Math.PI, deck: false },
      { id: 'van-m', model: 'van', x: -40.0, z: 21.2, yaw: 0, deck: false },
      { id: 'pickup-m', model: 'pickup', x: -14.4, z: 21.0, yaw: 0, deck: false },
      { id: 'kei-e', model: 'kei', x: 44.0, z: 27.5, yaw: Math.PI, deck: false },
      // north works yard
      { id: 'hauler-nw', model: 'truck', x: -54.0, z: -17.0, yaw: 0, deck: false },
      { id: 'hauler-ne', model: 'truck', x: 28.0, z: -34.0, yaw: 0, deck: false },
      { id: 'van-n', model: 'van', x: -28.0, z: -36.0, yaw: Math.PI, deck: false },
      { id: 'kei-n', model: 'kei', x: -10.0, z: -18.5, yaw: 0, deck: false },
      { id: 'pickup-n', model: 'pickup', x: 16.0, z: -16.0, yaw: Math.PI, deck: false },
      { id: 'muscle-ne', model: 'muscle', x: 56.0, z: -18.0, yaw: 0, deck: false },
    ],
  },
  {
    name: 'OLD TOWN',
    palette: [['#f0b62c', '#1f2126'], ['#eef1f4', '#1d2f52'], ['#3f8d67', '#f0eadf']],
    entries: [
      // bridge traffic
      { id: 'deck-taxi-fw', model: 'taxi', x: -44.05, z: 8.2, yaw: Math.PI, deck: true },
      { id: 'deck-taxi-w', model: 'taxi', x: -21.6, z: 6.4, yaw: 0, deck: true },
      { id: 'deck-police-m', model: 'police', x: -1.55, z: 8.2, yaw: Math.PI, deck: true },
      { id: 'deck-taxi-e', model: 'taxi', x: 19.6, z: 6.4, yaw: 0, deck: true },
      { id: 'deck-sedan-fe', model: 'sedan', x: 45.6, z: 7.2, yaw: 0, deck: true },
      // transit plaza
      { id: 'bus-m', model: 'bus', x: 18.0, z: 23.5, yaw: Math.PI, deck: false },
      { id: 'bus-w', model: 'bus', x: -33.0, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'police-m', model: 'police', x: 8.5, z: 24.0, yaw: 0, deck: false },
      { id: 'taxi-w', model: 'taxi', x: -53.5, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'taxi-e', model: 'taxi', x: 32.5, z: 24.5, yaw: Math.PI, deck: false },
      { id: 'taxi-nw', model: 'taxi', x: -41.5, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'police-sw', model: 'police', x: -14.0, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'taxi-se', model: 'taxi', x: 44.0, z: 21.5, yaw: Math.PI, deck: false },
      // north avenues
      { id: 'taxi-nw2', model: 'taxi', x: -54.0, z: -17.0, yaw: 0, deck: false },
      { id: 'police-ne', model: 'police', x: 48.0, z: -16.5, yaw: Math.PI, deck: false },
      { id: 'kei-n', model: 'kei', x: -10.0, z: -18.0, yaw: 0, deck: false },
      { id: 'hatch-n', model: 'hatch', x: 15.5, z: -16.5, yaw: 0, deck: false },
      { id: 'muscle-ne', model: 'muscle', x: 56.5, z: -18.0, yaw: Math.PI, deck: false },
    ],
  },
  {
    name: 'CIVIC MILE',
    palette: [['#c5ccd0', '#c8532b'], ['#e6e1d4', '#2e77b0'], ['#8c4a32', '#e6e1d4']],
    entries: [
      // bridge traffic
      { id: 'deck-pickup-fw', model: 'pickup', x: -47.15, z: 7.2, yaw: 0, deck: true },
      { id: 'deck-sedan-m', model: 'sedan', x: 1.55, z: 6.4, yaw: Math.PI, deck: true },
      { id: 'deck-pickup-e', model: 'pickup', x: 21.6, z: 7.8, yaw: 0, deck: true },
      { id: 'deck-van-fe', model: 'van', x: 45.6, z: 7.0, yaw: Math.PI, deck: true },
      // depot plaza
      { id: 'tanker-w', model: 'tanker', x: -33.0, z: 23.0, yaw: 0, deck: false },
      { id: 'tanker-e', model: 'tanker', x: 32.5, z: 29.4, yaw: Math.PI, deck: false },
      { id: 'lorry-fw', model: 'truck', x: -54.0, z: 24.5, yaw: 0, deck: false },
      { id: 'lorry-fe', model: 'truck', x: 56.0, z: 29.4, yaw: Math.PI, deck: false },
      { id: 'pickup-m', model: 'pickup', x: 8.0, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'pickup-sw', model: 'pickup', x: -14.4, z: 21.0, yaw: 0, deck: false },
      { id: 'pickup-nw', model: 'pickup', x: -40.0, z: 21.2, yaw: Math.PI, deck: false },
      { id: 'van-se', model: 'van', x: 44.0, z: 28.5, yaw: 0, deck: false },
      // north depot
      { id: 'lorry-nw', model: 'truck', x: -54.0, z: -17.0, yaw: Math.PI, deck: false },
      { id: 'lorry-n', model: 'truck', x: 28.0, z: -34.0, yaw: 0, deck: false },
      { id: 'pickup-n', model: 'pickup', x: -28.0, z: -36.0, yaw: 0, deck: false },
      { id: 'pickup-n2', model: 'pickup', x: -10.0, z: -18.0, yaw: Math.PI, deck: false },
      { id: 'muscle-ne', model: 'muscle', x: 56.0, z: -18.0, yaw: 0, deck: false },
      { id: 'kei-n', model: 'kei', x: 15.5, z: -16.5, yaw: Math.PI, deck: false },
    ],
  },
  {
    name: 'THE CORE',
    palette: [['#d9d5cb', '#c8532b'], ['#2e77b0', '#efe9dc'], ['#eef1f4', '#1d2f52'], ['#e8b93a', '#23262b']],
    entries: [
      // bridge traffic
      { id: 'deck-sedan-fw', model: 'sedan', x: -44.05, z: 8.2, yaw: 0, deck: true },
      { id: 'deck-taxi-w', model: 'taxi', x: -20.05, z: 6.4, yaw: Math.PI, deck: true },
      { id: 'deck-muscle-m', model: 'muscle', x: 1.55, z: 8.2, yaw: 0, deck: true },
      { id: 'deck-police-e', model: 'police', x: 21.6, z: 6.4, yaw: 0, deck: true },
      { id: 'deck-kei-fe', model: 'kei', x: 47.15, z: 8.0, yaw: Math.PI, deck: true },
      // barricade-style blockage on the approach roads
      { id: 'bus-block-m', model: 'bus', x: 0, z: 42.5, yaw: Math.PI / 2, deck: false },
      { id: 'tanker-block-e', model: 'tanker', x: 33.0, z: 42.5, yaw: Math.PI / 2, deck: false },
      { id: 'pickup-block-sw', model: 'pickup', x: -12.5, z: 37.5, yaw: Math.PI / 2, deck: false },
      { id: 'lorry-block-se', model: 'truck', x: 44.0, z: 42.0, yaw: Math.PI / 2, deck: false },
      // plaza traffic
      { id: 'taxi-w', model: 'taxi', x: -53.5, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'taxi-nw', model: 'taxi', x: -41.5, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'van-w', model: 'van', x: -33.0, z: 20.4, yaw: Math.PI / 2, deck: false },
      { id: 'police-m', model: 'police', x: 8.5, z: 23.5, yaw: Math.PI, deck: false },
      { id: 'bus-se', model: 'bus', x: 44.0, z: 55.0, yaw: Math.PI, deck: false },
      // north avenues
      { id: 'muscle-ne', model: 'muscle', x: 48.0, z: -16.5, yaw: Math.PI, deck: false },
      { id: 'kei-n', model: 'kei', x: -10.0, z: -18.0, yaw: 0, deck: false },
      { id: 'hatch-n', model: 'hatch', x: 15.5, z: -16.5, yaw: 0, deck: false },
      { id: 'pickup-ne', model: 'pickup', x: 56.0, z: -18.0, yaw: Math.PI, deck: false },
    ],
  },
];

function chunkSeed(chunkIndex) {
  return (0x5eed1ce ^ Math.imul((chunkIndex | 0) + 1, 0x9e3779b1)) >>> 0;
}

function buildChunkSpecs(chunkIndex) {
  const themeIndex = ((chunkIndex % CHUNK_THEMES.length) + CHUNK_THEMES.length) % CHUNK_THEMES.length;
  const theme = CHUNK_THEMES[themeIndex];
  const rand = mulberry32(chunkSeed(chunkIndex));
  const usedIds = new Set();
  const specs = [];

  const pushSpec = (entry) => {
    let palette;
    if (entry.color) palette = [entry.color, entry.accent ?? theme.palette[0][1]];
    else {
      const options = VEHICLE_PALETTES[entry.model] ?? theme.palette;
      palette = options[(rand() * options.length) | 0];
    }
    let id = entry.id;
    if (usedIds.has(id)) {
      let n = 2;
      while (usedIds.has(`${id}${n}`)) n++;
      id = `${id}${n}`;
    }
    usedIds.add(id);
    specs.push({
      ...entry,
      id,
      color: palette[0],
      accent: palette[1],
      deck: Boolean(entry.deck),
    });
  };

  if (theme.base) {
    CAR_SPECS.forEach(pushSpec);
    theme.extras.forEach(pushSpec);
  } else {
    const entries = [...theme.entries];
    // Deterministic shuffle: chunk order differs without changing placement validity.
    for (let i = entries.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      [entries[i], entries[j]] = [entries[j], entries[i]];
    }
    entries.forEach(pushSpec);
  }
  return specs;
}

const _qInv = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _r = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _corner = new THREE.Vector3();
const _normal = new THREE.Vector3(0, 1, 0);
const _mergeMatrix = new THREE.Matrix4();
const _mergeObjMatrix = new THREE.Matrix4();

function integrateQuat(q, w, dt) {
  const len = w.length();
  if (len < 1e-6) return;
  _axis.copy(w).divideScalar(len);
  _dq.setFromAxisAngle(_axis, len * dt);
  q.premultiply(_dq).normalize();
}

// ---------------------------------------------------------------------------
// CarSystem — visual cars, support checks, rigid-body tumbling after blasts
// ---------------------------------------------------------------------------
export class CarSystem {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;
    this.fx = world.fx;
    this.audio = world.audio;
    this.group = new THREE.Group();
    this.group.name = 'cars';
    this.scene.add(this.group);
    this.list = [];
    this.lastPush = null;
    this._nextIndex = 0;
    this.rand = mulberry32(9917);

    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.unitWheel = new THREE.CylinderGeometry(1, 1, 1, 16);
    this.unitWheel.rotateZ(Math.PI / 2); // cylinder axis along X
    this.unitCyl = new THREE.CylinderGeometry(1, 1, 1, 20); // tanker tank / hatches
    this.poolGeo = new THREE.PlaneGeometry(1, 1);
    this.poolGeo.rotateX(-Math.PI / 2);
    this.windowGeo = new THREE.PlaneGeometry(1, 1);

    // Shared procedural prop textures (cached, GPU-bounded) drive panel detail,
    // clearcoat variation, glass reflections, treads and emissive lamp lenses.
    const T = getPropTextures();
    this.mats = {
      trim: new THREE.MeshStandardMaterial({
        color: 0x4d535b,
        map: T.metal,
        bumpMap: T.metalBump,
        bumpScale: 0.012,
        roughnessMap: T.metalRough,
        metalnessMap: T.metalRough,
        roughness: 0.72,
        metalness: 0.62,
      }),
      tire: new THREE.MeshStandardMaterial({
        color: 0x596067,
        map: T.tire,
        bumpMap: T.tire,
        bumpScale: 0.028,
        roughnessMap: T.metalRough,
        metalnessMap: T.metalRough,
        roughness: 0.94,
        metalness: 0.08,
      }),
      glass: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: T.glass,
        roughnessMap: T.paintRough,
        metalnessMap: T.paintRough,
        roughness: 0.46,
        metalness: 0.5,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xd6dde2,
        map: T.metal,
        bumpMap: T.metalBump,
        bumpScale: 0.012,
        roughnessMap: T.metalRough,
        metalnessMap: T.metalRough,
        roughness: 0.42,
        metalness: 0.92,
      }),
      rim: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: T.rim,
        bumpMap: T.rim,
        bumpScale: 0.016,
        roughnessMap: T.metalRough,
        metalnessMap: T.metalRough,
        roughness: 0.46,
        metalness: 0.72,
      }),
      light: new THREE.MeshStandardMaterial({
        color: 0xfff8e4,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.3,
        emissive: 0xfff1c8,
        emissiveIntensity: 1.5,
      }),
      tail: new THREE.MeshStandardMaterial({
        color: 0xc2221a,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.35,
        emissive: 0x8e0f08,
        emissiveIntensity: 1.2,
      }),
      amber: new THREE.MeshStandardMaterial({
        color: 0xffb03a,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.32,
        emissive: 0xff8a14,
        emissiveIntensity: 1.8,
      }),
      taxiSign: new THREE.MeshStandardMaterial({
        color: 0xffd45a,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.35,
        emissive: 0xffb320,
        emissiveIntensity: 2.0,
      }),
      policeRed: new THREE.MeshStandardMaterial({
        color: 0xd62828,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.3,
        emissive: 0xff1a1a,
        emissiveIntensity: 1.35,
      }),
      policeBlue: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.3,
        emissive: 0x1a4cff,
        emissiveIntensity: 1.35,
      }),
    };

    // Shared night-light resources: every glow sprite / pool reuses a handful
    // of additive materials so the per-car cost is draw calls, not allocations.
    const glowTexture = this.fx && this.fx.glowTexture ? this.fx.glowTexture : null;
    const spriteMat = (color, opacity) => new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const poolMat = (color, opacity) => new THREE.MeshBasicMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    this.glowMats = {
      head: spriteMat(0xfff2cc, 0.9),
      tail: spriteMat(0xff2a18, 0.85),
      amber: spriteMat(0xffa424, 0.95),
      red: spriteMat(0xff1b1b, 0.95),
      blue: spriteMat(0x2458ff, 0.95),
      warm: spriteMat(0xffd08a, 0.72),
      sign: spriteMat(0xffd36a, 0.9),
      ember: spriteMat(0xff7c1f, 0.9),
    };
    this.poolMats = {
      head: poolMat(0xffe6b0, 0.42),
      amber: poolMat(0xff9a20, 0.38),
      red: poolMat(0xff1a1a, 0.55),
      blue: poolMat(0x2255ff, 0.55),
      ember: poolMat(0xff6a1a, 0.6),
    };
    this.windowMat = new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: 0xffc47a,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });

    this.paintCache = new Map();
    this._nextIndex = 0;
  }

  _paint(color) {
    let m = this.paintCache.get(color);
    if (!m) {
      // Shared per-colour clearcoat-like paint material from the prop kit.
      m = getCarPaintMaterial(color);
      this.paintCache.set(color, m);
    }
    return m;
  }

  // ---- construction -------------------------------------------------------

  reset() {
    for (const car of this.list) this._disposeCarVisual(car);
    this.group.clear();
    this.list.length = 0;
    this._nextIndex = 0;
    this.lastPush = null;
  }

  /** Spawn this chunk's deterministic parked traffic at global z = local z + baseZ. */
  spawnChunk(chunkIndex, baseZ) {
    this.removeChunk(chunkIndex);
    buildChunkSpecs(chunkIndex).forEach((baseSpec) => {
      const spec = {
        ...baseSpec,
        id: `${chunkIndex}:${baseSpec.id}`,
        z: baseSpec.z + baseZ,
        chunk: chunkIndex,
      };
      this._createCar(spec, this._nextIndex++);
    });
  }

  removeChunk(chunkIndex) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const car = this.list[i];
      if (car.spec.chunk !== chunkIndex) continue;
      this.group.remove(car.group);
      this._disposeCarVisual(car);
      this.list.splice(i, 1);
    }
  }

  _disposeCarVisual(car) {
    if (!car.mergedGeometries) return;
    for (const geometry of car.mergedGeometries) geometry.dispose();
    car.mergedGeometries.length = 0;
  }

  /**
   * Bake every visual mesh transform into cloned geometry and merge the car's
   * static parts per material/shadow flags into a handful of draw calls.
   */
  _mergeVisual(root) {
    root.updateMatrixWorld(true);
    _mergeMatrix.copy(root.matrixWorld).invert();
    const buckets = new Map();
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const geometry = obj.geometry.clone();
      geometry.applyMatrix4(_mergeObjMatrix.multiplyMatrices(_mergeMatrix, obj.matrixWorld));
      const key = `${obj.material.uuid}:${obj.castShadow ? 1 : 0}:${obj.receiveShadow ? 1 : 0}:${geometry.index ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: obj.material,
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          geometries: [],
        };
        buckets.set(key, bucket);
      }
      bucket.geometries.push(geometry);
    });

    root.clear();
    const mergedGeometries = [];
    for (const bucket of buckets.values()) {
      const merged = mergeGeometries(bucket.geometries, false);
      for (const geometry of bucket.geometries) geometry.dispose();
      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      root.add(mesh);
      mergedGeometries.push(merged);
    }
    return mergedGeometries;
  }

  _createCar(spec, index) {
    const model = MODELS[spec.model];
    const surfaceY = spec.deck ? DECK_Y : this.world.groundHeightAt(spec.x, spec.z);
    const center = new THREE.Vector3(spec.x, surfaceY + model.h / 2, spec.z);
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
    const group = this._buildVisual(model, spec.color, spec.accent);
    const mergedGeometries = this._mergeVisual(group);
    const lights = this._attachCarLights(group, model);
    group.position.copy(center);
    group.quaternion.copy(quat);
    this.group.add(group);

    const palette = [spec.color, spec.accent, '#23262b', '#7ea9bd', '#17181b', '#c5ccd0'];
    const carSpec = {
      ...spec,
      model: { ...model },
      palette,
      blastRadius: model.blastRadius ?? CAR.blastRadius,
      blastDamage: model.blastDamage ?? CAR.blastDamage,
      blastSelfDamage: model.blastSelfDamage ?? CAR.selfDamage,
    };
    const car = {
      id: spec.id,
      index,
      chunk: spec.chunk ?? 0,
      spec: carSpec,
      group,
      mergedGeometries,
      lights,
      model,
      pos: center,
      quat,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      half: new THREE.Vector3(model.w / 2, model.h / 2, model.l / 2),
      invI: 12 / (model.w * model.w + model.h * model.h + model.l * model.l),
      hp: CAR.hp,
      maxHp: CAR.hp,
      alive: true,
      armed: false,
      fuse: 0,
      fuseTotal: 0,
      dynamic: false,
      resting: true,
      settled: false,
      sleepTimer: 0,
      armedAt: 0,
      phase: this.rand() * Math.PI * 2,
      smokeAcc: 0,
      impactCooldown: 0,
      splashed: false,
      exploded: false,
    };
    this.list.push(car);
  }

  _addGlowSprite(parent, material, x, y, z, sx, sy = sx) {
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.set(sx, sy, 1);
    sprite.renderOrder = 6;
    parent.add(sprite);
    return sprite;
  }

  _addGlowPool(parent, material, x, y, z, sx, sz) {
    const mesh = new THREE.Mesh(this.poolGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, 1, sz);
    mesh.renderOrder = 2;
    parent.add(mesh);
    return mesh;
  }

  /**
   * Attach additive night lights after the static body has been merged into a
   * few draw calls. Every sprite/pool reuses shared materials and geometry and
   * rides the car group so it follows tumbling wrecks and vanishes on kill.
   */
  _attachCarLights(group, model) {
    const { w, h, l, kind } = model;
    const bottom = -h / 2;
    const chassisBottom = bottom + model.clearance;
    const lights = {
      head: [],
      tail: null,
      pool: null,
      ember: null,
      emberPool: null,
      beacons: null,
      amber: [],
      amberPool: null,
      windows: [],
      sign: null,
      interior: null,
    };

    // Lamp anchors mirror the emissive lamp meshes baked into each body.
    let lampX = w * 0.31;
    let lampY = chassisBottom + model.bodyH * 0.73;
    let lampZ = -l / 2 - 0.09;
    let tailY = chassisBottom + model.bodyH * 0.7;
    let tailZ = l / 2 + 0.1;
    let poolLen = 5.6;
    let poolW = w * 2.05;
    let headScale = 0.8;

    if (kind === 'truck') {
      const cabBottom = chassisBottom + 0.08;
      lampX = w * 0.33;
      lampY = cabBottom + 0.38;
      lampZ = model.cabinZ - model.cabinLen / 2 - 0.09;
      tailY = chassisBottom + 0.85 + 0.22;
      tailZ = l / 2 + 0.06;
      poolLen = 7.1;
      headScale = 0.95;
    } else if (kind === 'tanker') {
      const cabBottom = chassisBottom + 0.08;
      lampX = w * 0.33;
      lampY = cabBottom + 0.38;
      lampZ = model.cabinZ - model.cabinLen / 2 - 0.09;
      tailY = chassisBottom + 0.22;
      tailZ = l / 2 + 0.08;
      poolLen = 7.6;
      headScale = 0.95;
    } else if (kind === 'bus') {
      poolLen = 7.4;
      poolW = w * 1.9;
      headScale = 0.92;
    }

    // Warm-white headlight eyes + red tail glow bar.
    for (const sx of [-1, 1]) {
      lights.head.push(this._addGlowSprite(group, this.glowMats.head, sx * lampX, lampY, lampZ, headScale));
    }
    lights.tail = this._addGlowSprite(group, this.glowMats.tail, 0, tailY, tailZ, 1.25, 0.55);

    // Soft pooled light cast on the road ahead of the car.
    lights.pool = this._addGlowPool(
      group,
      this.poolMats.head,
      0,
      bottom + 0.045,
      -l / 2 - poolLen * 0.42,
      poolW,
      poolLen,
    );

    if (kind === 'police') {
      const rx = 0.27;
      const rxY = h / 2 + 0.26;
      const rxZ = model.cabinZ;
      const red = this._addGlowSprite(group, this.glowMats.red, -rx, rxY, rxZ, 0.95);
      const blue = this._addGlowSprite(group, this.glowMats.blue, rx, rxY, rxZ, 0.95);
      const redPool = this._addGlowPool(group, this.poolMats.red, -w * 0.95, bottom + 0.05, 0.2, 3.2, 4.4);
      const bluePool = this._addGlowPool(group, this.poolMats.blue, w * 0.95, bottom + 0.05, 0.2, 3.2, 4.4);
      redPool.visible = false;
      bluePool.visible = false;
      lights.beacons = { red, blue, redPool, bluePool };
    } else if (kind === 'taxi') {
      lights.sign = this._addGlowSprite(group, this.glowMats.sign, 0, h / 2 + 0.25, model.cabinZ, 1.45, 0.72);
    } else if (kind === 'truck' || kind === 'tanker') {
      // Amber hazard blinkers + a low warning pool at the tail.
      lights.amber.push(
        this._addGlowSprite(group, this.glowMats.amber, -w * 0.42, tailY + 0.04, tailZ + 0.04, 0.55),
        this._addGlowSprite(group, this.glowMats.amber, w * 0.42, tailY + 0.04, tailZ + 0.04, 0.55),
      );
      lights.amberPool = this._addGlowPool(group, this.poolMats.amber, 0, bottom + 0.04, l / 2 + 0.9, w * 2.0, 3.0);
    } else if (kind === 'bus') {
      const cw = w * model.cabinW;
      const glassH = Math.max(0.25, h / 2 - 0.075 - (chassisBottom + model.bodyH) - 0.015);
      const glassY = chassisBottom + model.bodyH + glassH / 2 + 0.008;
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(this.windowGeo, this.windowMat);
        strip.position.set(side * (cw / 2 + 0.035), glassY, model.cabinZ);
        strip.rotation.y = side * Math.PI / 2;
        strip.scale.set(model.cabinLen * 0.86, glassH * 0.78, 1);
        strip.renderOrder = 4;
        group.add(strip);
        lights.windows.push(strip);
      }
    } else if (kind === 'van' || kind === 'kei') {
      const glassH = Math.max(0.25, h / 2 - 0.075 - (chassisBottom + model.bodyH) - 0.015);
      const glassY = chassisBottom + model.bodyH + glassH / 2 + 0.008;
      lights.interior = this._addGlowSprite(
        group,
        this.glowMats.warm,
        0,
        glassY + 0.08,
        model.cabinZ,
        kind === 'van' ? 1.0 : 0.8,
      );
    }

    // Ember glow for the armed-fuse state; toggled on while burning.
    lights.ember = this._addGlowSprite(group, this.glowMats.ember, 0, 0.08 * h, -l * 0.12, 2.2);
    lights.emberPool = this._addGlowPool(group, this.poolMats.ember, 0, bottom + 0.05, -l * 0.08, w * 2.2, l * 1.05);
    lights.ember.visible = false;
    lights.emberPool.visible = false;

    return lights;
  }

  _visualHelpers(root, paint, accent) {
    const { trim, tire, glass, chrome, rim, light, tail, amber } = this.mats;
    const addBox = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      root.add(m);
      return m;
    };
    const addCyl = (mat, r, len, x, y, z, axis = 'y') => {
      const m = new THREE.Mesh(this.unitCyl, mat);
      if (axis === 'z') m.rotation.x = Math.PI / 2;
      m.scale.set(r, len, r);
      m.position.set(x, y, z);
      m.castShadow = true;
      root.add(m);
      return m;
    };
    const addWheel = (x, y, z, r, width) => {
      const t = new THREE.Mesh(this.unitWheel, tire);
      t.scale.set(width, r, r);
      t.position.set(x, y, z);
      t.castShadow = true;
      root.add(t);
      const hub = new THREE.Mesh(this.unitWheel, rim);
      hub.scale.set(width + 0.02, r * 0.56, r * 0.56);
      hub.position.set(x, y, z);
      root.add(hub);
    };
    return { paint, accent, trim, tire, glass, chrome, light, tail, amber, addBox, addCyl, addWheel };
  }

  _buildTruckVisual(model, paintColor, accentColor) {
    const { w, h, l, wheelR } = model;
    const root = new THREE.Group();
    const { paint, accent, trim, glass, chrome, light, tail, amber, addBox, addWheel } = this._visualHelpers(root, this._paint(paintColor), this._paint(accentColor));
    const bottom = -h / 2;
    const chassisBottom = bottom + model.clearance;
    const frameH = 0.26;
    addBox(trim, w * 0.72, frameH, l * 0.92, 0, chassisBottom + frameH / 2, 0.1);

    // cab-over cab at the front
    const cabW = w * 0.94;
    const cabLen = model.cabinLen;
    const cabZ = model.cabinZ;
    const cabH = 1.52;
    const cabBottom = chassisBottom + 0.08;
    const cabTop = cabBottom + cabH;
    const cabFront = cabZ - cabLen / 2;
    addBox(paint, cabW, cabH, cabLen, 0, cabBottom + cabH / 2, cabZ);
    addBox(paint, cabW * 0.9, 0.22, 1.25, 0, cabTop + 0.11, cabZ + 0.16);
    addBox(glass, cabW * 0.82, 0.62, 0.06, 0, cabTop - 0.36, cabFront - 0.03);
    for (const sx of [-1, 1]) {
      addBox(glass, 0.06, 0.54, cabLen * 0.46, sx * (cabW / 2 + 0.012), cabTop - 0.4, cabZ - 0.12);
      addBox(trim, 0.14, 0.28, 0.12, sx * (cabW / 2 + 0.06), cabTop - 0.32, cabFront + 0.24);
      addBox(light, 0.34, 0.16, 0.06, sx * w * 0.33, cabBottom + 0.38, cabFront - 0.03);
    }
    addBox(trim, w * 0.96, 0.26, 0.18, 0, chassisBottom + 0.2, cabFront - 0.07);
    addBox(trim, cabW * 0.56, 0.24, 0.06, 0, cabBottom + 0.36, cabFront - 0.03);

    // cargo box
    const cargoLen = 4.45;
    const cargoBack = l / 2 - 0.08;
    const cargoFront = cargoBack - cargoLen;
    const cargoZ = (cargoBack + cargoFront) / 2;
    const cargoBottom = chassisBottom + 0.85;
    const cargoH = h / 2 - cargoBottom;
    addBox(paint, w, cargoH, cargoLen, 0, (cargoBottom + h / 2) / 2, cargoZ);
    addBox(accent, w + 0.016, 0.34, cargoLen - 0.12, 0, cargoBottom + cargoH * 0.42, cargoZ);
    addBox(trim, w + 0.02, 0.08, cargoLen + 0.02, 0, h / 2 - 0.04, cargoZ);
    const cargoRear = cargoBack + 0.01;
    // roof clearance lights + rear amber hazard markers
    for (let i = -2; i <= 2; i++) addBox(amber, 0.16, 0.085, 0.1, i * 0.4, h / 2 + 0.03, cargoFront + 0.18);
    for (const sx of [-1, 1]) {
      addBox(amber, 0.16, 0.1, 0.06, sx * w * 0.42, cargoBottom + 0.22, cargoRear + 0.045);
      addBox(amber, 0.1, 0.16, 0.08, sx * w * 0.4, cabTop + 0.17, cabZ - 0.28);
    }
    addBox(trim, 0.05, cargoH - 0.22, 0.04, 0, cargoBottom + cargoH / 2, cargoRear + 0.02);
    for (const sx of [-1, 1]) {
      addBox(chrome, 0.05, cargoH - 0.28, 0.04, sx * w * 0.24, cargoBottom + cargoH / 2, cargoRear + 0.025);
      addBox(tail, 0.28, 0.16, 0.06, sx * w * 0.36, cargoBottom + 0.22, cargoBack + 0.02);
    }
    addBox(trim, w * 0.9, 0.16, 0.14, 0, chassisBottom + 0.1, l / 2 - 0.14);

    // wheels: single front axle, heavier rear axle
    const wheelX = w / 2 - 0.18;
    const frontAxleZ = -l / 2 + 1.45;
    const rearAxleZ = l / 2 - 1.55;
    for (const sx of [-1, 1]) {
      addWheel(sx * wheelX, bottom + wheelR, frontAxleZ, wheelR, 0.28);
      addWheel(sx * wheelX, bottom + wheelR, rearAxleZ, wheelR, 0.36);
    }
    return root;
  }

  _buildTankerVisual(model, paintColor, accentColor) {
    const { w, h, l, wheelR } = model;
    const root = new THREE.Group();
    const { paint, accent, trim, glass, chrome, light, tail, amber, addBox, addCyl, addWheel } = this._visualHelpers(root, this._paint(paintColor), this._paint(accentColor));
    const bottom = -h / 2;
    const chassisBottom = bottom + model.clearance;
    const frameH = 0.26;
    addBox(trim, w * 0.7, frameH, l * 0.92, 0, chassisBottom + frameH / 2, 0.15);

    // cab-over cab at the front
    const cabW = w * 0.94;
    const cabLen = model.cabinLen;
    const cabZ = model.cabinZ;
    const cabH = 1.5;
    const cabBottom = chassisBottom + 0.08;
    const cabTop = cabBottom + cabH;
    const cabFront = cabZ - cabLen / 2;
    addBox(paint, cabW, cabH, cabLen, 0, cabBottom + cabH / 2, cabZ);
    addBox(paint, cabW * 0.9, 0.2, 1.2, 0, cabTop + 0.1, cabZ + 0.18);
    addBox(glass, cabW * 0.82, 0.6, 0.06, 0, cabTop - 0.36, cabFront - 0.03);
    for (const sx of [-1, 1]) {
      addBox(glass, 0.06, 0.52, cabLen * 0.44, sx * (cabW / 2 + 0.012), cabTop - 0.4, cabZ - 0.12);
      addBox(trim, 0.14, 0.28, 0.12, sx * (cabW / 2 + 0.06), cabTop - 0.32, cabFront + 0.24);
      addBox(light, 0.34, 0.16, 0.06, sx * w * 0.33, cabBottom + 0.38, cabFront - 0.03);
    }
    addBox(trim, w * 0.96, 0.26, 0.18, 0, chassisBottom + 0.2, cabFront - 0.07);
    addBox(trim, cabW * 0.56, 0.24, 0.06, 0, cabBottom + 0.36, cabFront - 0.03);

    // cylindrical tank on the frame
    const tankR = 0.98;
    const tankLen = 4.95;
    const tankBack = l / 2 - 0.22;
    const tankZ = tankBack - tankLen / 2;
    const tankY = chassisBottom + frameH + tankR - 0.04;
    addCyl(paint, tankR, tankLen, 0, tankY, tankZ, 'z');
    for (const dz of [-1.65, 0, 1.65]) addCyl(accent, tankR + 0.015, 0.18, 0, tankY, tankZ + dz, 'z');
    // top catwalk, handrails and hatches
    addBox(trim, 0.62, 0.07, 2.6, 0, tankY + tankR + 0.02, tankZ - 0.15);
    for (const sx of [-1, 1]) addBox(chrome, 0.05, 0.26, 2.4, sx * 0.29, tankY + tankR + 0.16, tankZ - 0.15);
    for (const dz of [-1.0, 0.9]) addCyl(chrome, 0.27, 0.12, 0, tankY + tankR + 0.04, tankZ + dz, 'y');
    // hazard placards on the tank flanks
    for (const sx of [-1, 1]) addBox(accent, 0.03, 0.36, 0.5, sx * (tankR + 0.01), tankY, tankZ + 0.75);
    // cab roof clearance lights + amber rear tank markers
    for (let i = -1; i <= 1; i++) addBox(amber, 0.15, 0.075, 0.1, i * 0.38, cabTop + 0.23, cabZ - 0.3);
    for (const sx of [-1, 1]) {
      addBox(amber, 0.14, 0.1, 0.06, sx * w * 0.43, chassisBottom + 0.22, l / 2 - 0.02);
      addBox(amber, 0.16, 0.12, 0.05, sx * 0.6, tankY + 0.5, tankBack + 0.04);
    }
    // rear ladder, bumper and tail lights
    for (const sx of [-1, 1]) addBox(chrome, 0.05, 1.75, 0.05, sx * 0.25, tankY - 0.1, tankBack + 0.08);
    for (let i = 0; i < 3; i++) addBox(chrome, 0.52, 0.04, 0.04, 0, tankY - 0.72 + i * 0.56, tankBack + 0.08);
    addBox(trim, w * 0.9, 0.18, 0.16, 0, chassisBottom + 0.14, l / 2 - 0.1);
    for (const sx of [-1, 1]) addBox(tail, 0.28, 0.16, 0.06, sx * w * 0.35, chassisBottom + 0.22, l / 2 - 0.04);

    const wheelX = w / 2 - 0.18;
    const frontAxleZ = -l / 2 + 1.5;
    const rearAxleZ = l / 2 - 2.0;
    for (const sx of [-1, 1]) {
      addWheel(sx * wheelX, bottom + wheelR, frontAxleZ, wheelR, 0.28);
      addWheel(sx * wheelX, bottom + wheelR, rearAxleZ, wheelR, 0.36);
    }
    return root;
  }

  _buildVisual(model, paintColor, accentColor) {
    const { w, h, l, wheelR, clearance, bodyH, cabinLen, cabinZ, cabinW, kind } = model;
    // Box trucks and tankers use a dedicated cab + payload layout.
    if (kind === 'truck') return this._buildTruckVisual(model, paintColor, accentColor);
    if (kind === 'tanker') return this._buildTankerVisual(model, paintColor, accentColor);
    const root = new THREE.Group();
    const paint = this._paint(paintColor);
    const accent = this._paint(accentColor);
    const { trim, tire, glass, chrome, rim, light, tail, policeRed, policeBlue, taxiSign } = this.mats;

    const addBox = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      root.add(m);
      return m;
    };

    const bottom = -h / 2;
    const chassisBottom = bottom + clearance;
    const lowerTop = chassisBottom + bodyH;
    const roofT = 0.075;
    const glassH = Math.max(0.25, h / 2 - roofT - lowerTop - 0.015);
    const glassY = lowerTop + glassH / 2 + 0.008;
    const roofY = h / 2 - roofT / 2;

    // chassis
    addBox(paint, w, bodyH, l, 0, chassisBottom + bodyH / 2, 0);
    // hood stripe
    const hoodLen = Math.max(0.5, l / 2 + (cabinZ - cabinLen / 2));
    addBox(accent, w * 0.36, 0.024, hoodLen * 0.82, 0, lowerTop + 0.012, -l / 2 + hoodLen * 0.46);

    // greenhouse: dark glass volume with body-coloured roof + pillars
    const cw = w * cabinW;
    addBox(glass, cw, glassH, cabinLen, 0, glassY, cabinZ);
    addBox(paint, cw + 0.055, roofT, cabinLen + 0.08, 0, roofY, cabinZ);

    const pillarZ = [cabinZ - cabinLen / 2 + 0.06, cabinZ + cabinLen / 2 - 0.06];
    for (const px of [-cw * 0.48, cw * 0.48]) {
      for (const pz of pillarZ) addBox(paint, 0.09, glassH, 0.12, px, glassY, pz);
      // B pillar
      addBox(paint, 0.07, glassH, 0.085, px, glassY, cabinZ);
    }

    // bumpers + grille
    addBox(trim, w * 0.94, 0.17, 0.2, 0, chassisBottom + bodyH * 0.24, -l / 2 - 0.04);
    addBox(trim, w * 0.94, 0.17, 0.2, 0, chassisBottom + bodyH * 0.24, l / 2 + 0.04);
    addBox(trim, w * 0.3, 0.15, 0.05, 0, chassisBottom + bodyH * 0.68, -l / 2 - 0.055);
    // lights
    for (const sx of [-1, 1]) {
      addBox(light, 0.32, 0.14, 0.06, sx * w * 0.31, chassisBottom + bodyH * 0.73, -l / 2 - 0.06);
      addBox(tail, 0.3, 0.13, 0.06, sx * w * 0.31, chassisBottom + bodyH * 0.7, l / 2 + 0.06);
    }
    // mirrors
    for (const sx of [-1, 1]) {
      addBox(trim, 0.15, 0.09, 0.18, sx * (cw / 2 + 0.08), glassY + 0.03, cabinZ - cabinLen / 2 + 0.22);
    }
    // door handles
    for (const sx of [-1, 1]) {
      addBox(chrome, 0.035, 0.035, 0.22, sx * (w / 2 + 0.012), lowerTop - 0.07, cabinZ - 0.1);
      addBox(chrome, 0.035, 0.035, 0.22, sx * (w / 2 + 0.012), lowerTop - 0.07, cabinZ + 0.55);
    }

    // wheels: tire + hubcap
    const wheelZ = kind === 'bus' ? l * 0.27 : kind === 'kei' ? l * 0.31 : l * 0.3;
    const wheelX = w / 2 - 0.1;
    const tireW = kind === 'sport' ? 0.3 : kind === 'muscle' ? 0.31 : kind === 'bus' ? 0.32 : kind === 'kei' ? 0.2 : kind === 'police' ? 0.27 : 0.26;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wx = sx * wheelX;
        const wz = sz * wheelZ;
        const wy = bottom + wheelR;
        const t = new THREE.Mesh(this.unitWheel, tire);
        t.scale.set(tireW, wheelR, wheelR);
        t.position.set(wx, wy, wz);
        t.castShadow = true;
        root.add(t);
        const hub = new THREE.Mesh(this.unitWheel, rim);
        hub.scale.set(tireW + 0.02, wheelR * 0.56, wheelR * 0.56);
        hub.position.set(wx, wy, wz);
        root.add(hub);
      }
    }

    // model-specific flair ------------------------------------------------
    if (kind === 'taxi') {
      addBox(trim, w + 0.016, 0.13, l * 0.72, 0, chassisBottom + bodyH * 0.58, 0.05);
      // roof sign
      addBox(taxiSign, 0.66, 0.17, 0.3, 0, h / 2 + 0.085, cabinZ);
      addBox(trim, 0.46, 0.075, 0.01, 0, h / 2 + 0.09, cabinZ - 0.153);
      addBox(trim, 0.46, 0.075, 0.01, 0, h / 2 + 0.09, cabinZ + 0.153);
    } else if (kind === 'sport') {
      // rear wing
      addBox(paint, w * 0.84, 0.055, 0.3, 0, lowerTop + 0.27, l / 2 - 0.24);
      addBox(trim, 0.08, 0.24, 0.1, -w * 0.3, lowerTop + 0.14, l / 2 - 0.24);
      addBox(trim, 0.08, 0.24, 0.1, w * 0.3, lowerTop + 0.14, l / 2 - 0.24);
      // front splitter
      addBox(trim, w * 0.9, 0.05, 0.24, 0, chassisBottom + 0.05, -l / 2 - 0.02);
    } else if (kind === 'pickup') {
      const bedLen = l * 0.4;
      const bedCenter = l / 2 - bedLen / 2 - 0.12;
      addBox(trim, w * 0.8, 0.05, bedLen, 0, lowerTop + 0.03, bedCenter);
      addBox(paint, 0.1, 0.2, bedLen, -(w / 2 - 0.06), lowerTop + 0.12, bedCenter);
      addBox(paint, 0.1, 0.2, bedLen, w / 2 - 0.06, lowerTop + 0.12, bedCenter);
      addBox(paint, w * 0.94, 0.2, 0.1, 0, lowerTop + 0.12, l / 2 - 0.04);
    } else if (kind === 'van') {
      addBox(accent, w + 0.016, 0.2, l * 0.62, 0, chassisBottom + bodyH * 0.62, 0.12);
      addBox(trim, 0.62, 0.09, 0.62, 0, h / 2 + 0.045, -0.45);
    } else if (kind === 'hatch') {
      // little roof spoiler lip
      addBox(paint, cw + 0.06, 0.05, 0.16, 0, h / 2 - 0.03, cabinZ + cabinLen / 2 + 0.03);
    } else if (kind === 'bus') {
      // livery band along the skirt
      addBox(accent, w + 0.016, 0.22, l * 0.88, 0, chassisBottom + bodyH * 0.58, 0);
      // window dividers: seven bays down each side
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const z = cabinZ - cabinLen / 2 + ((i + 1) * cabinLen) / 7;
          addBox(trim, 0.05, glassH * 0.92, 0.1, sx * (cw / 2 + 0.01), glassY, z);
        }
      }
      // passenger doors on the kerb side (+X)
      for (const dz of [-3.65, 1.25]) {
        addBox(trim, 0.04, 2.12, 1.02, w / 2 + 0.01, chassisBottom + 1.06, dz);
        addBox(glass, 0.045, 0.84, 0.82, w / 2 + 0.02, glassY - 0.02, dz);
        addBox(paint, 0.045, 0.92, 0.82, w / 2 + 0.02, chassisBottom + bodyH * 0.44, dz);
      }
      // destination board above the windscreen
      addBox(trim, 1.6, 0.24, 0.07, 0, glassY + glassH / 2 - 0.12, cabinZ - cabinLen / 2 - 0.04);
      addBox(light, 1.42, 0.13, 0.03, 0, glassY + glassH / 2 - 0.12, cabinZ - cabinLen / 2 - 0.08);
      // roof air-con pod + rear engine vent
      addBox(trim, 1.6, 0.14, 2.4, 0, h / 2 + 0.07, -0.8);
      addBox(paint, 1.2, 0.07, 1.95, 0, h / 2 + 0.175, -0.8);
      addBox(trim, w * 0.56, 0.34, 0.06, 0, chassisBottom + bodyH * 0.62, l / 2 + 0.03);
    } else if (kind === 'police') {
      // two-tone door band
      addBox(accent, w + 0.016, 0.2, l * 0.66, 0, chassisBottom + bodyH * 0.52, 0.1);
      // roof light bar
      addBox(trim, 1.08, 0.1, 0.3, 0, h / 2 + 0.055, cabinZ);
      addBox(policeRed, 0.43, 0.14, 0.24, -0.27, h / 2 + 0.155, cabinZ);
      addBox(policeBlue, 0.43, 0.14, 0.24, 0.27, h / 2 + 0.155, cabinZ);
      // front push bar
      addBox(trim, w * 0.66, 0.24, 0.09, 0, chassisBottom + bodyH * 0.5, -l / 2 - 0.13);
      for (const sx of [-1, 1]) addBox(trim, 0.08, 0.42, 0.14, sx * w * 0.25, chassisBottom + bodyH * 0.5, -l / 2 - 0.08);
    } else if (kind === 'muscle') {
      // hood scoop + twin racing stripes
      addBox(trim, 0.58, 0.2, 0.72, 0, lowerTop + 0.1, -l / 2 + 1.0);
      addBox(accent, 0.44, 0.05, 0.46, 0, lowerTop + 0.22, -l / 2 + 1.0);
      for (const sx of [-1, 1]) {
        addBox(accent, 0.16, 0.026, 1.0, sx * 0.44, lowerTop + 0.014, -l / 2 + 0.72);
        addBox(accent, 0.16, 0.026, 0.62, sx * 0.44, lowerTop + 0.014, l / 2 - 0.55);
      }
      // ducktail spoiler
      addBox(trim, w * 0.84, 0.06, 0.3, 0, lowerTop + 0.24, l / 2 - 0.28);
      for (const sx of [-1, 1]) addBox(trim, 0.08, 0.2, 0.12, sx * w * 0.31, lowerTop + 0.13, l / 2 - 0.28);
      // side exhaust pipes
      for (const sx of [-1, 1]) addBox(chrome, 0.09, 0.09, 1.6, sx * (w / 2 + 0.03), bottom + 0.3, 0.95);
    } else if (kind === 'kei') {
      // livery band + sliding door seam
      addBox(accent, w + 0.016, 0.17, l * 0.62, 0, chassisBottom + bodyH * 0.6, 0.08);
      addBox(trim, 0.03, bodyH * 0.72, 0.05, w / 2 + 0.005, chassisBottom + bodyH * 0.48, 0.25);
      addBox(trim, 0.03, bodyH * 0.72, 0.05, w / 2 + 0.005, chassisBottom + bodyH * 0.48, 1.28);
      addBox(chrome, 0.04, 0.05, 0.2, w / 2 + 0.02, chassisBottom + bodyH * 0.55, 0.82);
      // roof rack with a strapped crate
      for (const sx of [-1, 1]) addBox(chrome, 0.05, 0.05, cabinLen * 0.82, sx * cw * 0.4, h / 2 + 0.035, cabinZ + 0.12);
      for (const dz of [-0.66, 0.12, 0.9]) addBox(trim, cw * 0.86, 0.045, 0.05, 0, h / 2 + 0.06, cabinZ + dz);
      addBox(accent, cw * 0.6, 0.22, 0.82, 0, h / 2 + 0.18, cabinZ + 0.5);
    }

    return root;
  }

  // ---- collision helpers --------------------------------------------------

  /** Repair/validate the physics collider state before it is used. */
  _sanitizeCar(car) {
    const m = car.model;
    // half extents are fixed by the model; restore if anything ever mutated them.
    if (
      !car.half ||
      !Number.isFinite(car.half.x) || !Number.isFinite(car.half.y) || !Number.isFinite(car.half.z) ||
      Math.abs(car.half.x - m.w / 2) > 0.25 || Math.abs(car.half.y - m.h / 2) > 0.25 || Math.abs(car.half.z - m.l / 2) > 0.25
    ) {
      if (!car.half) car.half = new THREE.Vector3();
      car.half.set(m.w / 2, m.h / 2, m.l / 2);
    }
    const q = car.quat;
    const qn = Math.hypot(q.x, q.y, q.z, q.w);
    if (!Number.isFinite(qn) || qn < 1e-6) {
      q.set(0, 0, 0, 1);
    } else if (Math.abs(qn - 1) > 1e-4) {
      q.normalize();
    }
    if (!Number.isFinite(car.pos.x) || !Number.isFinite(car.pos.y) || !Number.isFinite(car.pos.z)) {
      car.pos.set(0, 0.75, 0);
      car.vel.set(0, 0, 0);
      car.angVel.set(0, 0, 0);
      car.dynamic = false;
      car.settled = true;
      car.alive = false;
      car.group.visible = false;
    } else {
      if (!Number.isFinite(car.vel.x) || !Number.isFinite(car.vel.y) || !Number.isFinite(car.vel.z)) car.vel.set(0, 0, 0);
      if (!Number.isFinite(car.angVel.x) || !Number.isFinite(car.angVel.y) || !Number.isFinite(car.angVel.z)) car.angVel.set(0, 0, 0);
    }
  }

  /** Height of the highest walkable/resting surface under a point (terrain or block top). */
  _carSurfaceHeightAt(x, z, refY) {
    const w = this.world;
    let best = w.groundHeightAt(x, z);
    const c = Math.round(x / CELL);
    const iz = Math.round(z / CELL);
    let iy = Math.min(40, Math.floor((refY + 0.35) / CELL) - 1);
    for (; iy >= -1; iy--) {
      if (w.blocks.has(`${c},${iy},${iz}`)) {
        const top = (iy + 1) * CELL;
        if (top > best) best = top;
        break;
      }
    }
    return best;
  }

  _isSupported(car) {
    const feetY = car.pos.y - car.half.y;
    const { w, l } = car.model;
    const samples = [
      [-w * 0.3, -l * 0.3],
      [w * 0.3, -l * 0.3],
      [-w * 0.3, l * 0.3],
      [w * 0.3, l * 0.3],
    ];
    let supported = 0;
    for (const [lx, lz] of samples) {
      _v1.set(lx, 0, lz).applyQuaternion(car.quat);
      const sx = car.pos.x + _v1.x;
      const sz = car.pos.z + _v1.z;
      const gh = this.world.groundHeightAt(sx, sz);
      if (Math.abs(feetY - gh) < 0.2) {
        supported++;
        continue;
      }
      const row = Math.round(feetY / CELL) - 1;
      if (row >= -1 && Math.abs((row + 1) * CELL - feetY) < 0.12) {
        const b = this.world.blocks.get(`${Math.round(sx / CELL)},${row},${Math.round(sz / CELL)}`);
        if (b) supported++;
      }
    }
    return supported >= 2;
  }

  _makeDynamic(car) {
    if (car.dynamic) return;
    car.dynamic = true;
    car.resting = false;
    car.sleepTimer = 0;
    if (this.world.inCanal(car.pos.x, car.pos.z) && car.pos.y - car.half.y < CANAL.water + 0.3) {
      car.splashed = true;
    }
  }

  _arm(car) {
    if (car.armed) return false;
    car.armed = true;
    car.fuse = CAR.fuseMin + this.rand() * (CAR.fuseMax - CAR.fuseMin);
    car.fuseTotal = car.fuse;
    if (this.fx && typeof this.fx.impactSparks === 'function') {
      this.fx.impactSparks(new THREE.Vector3(car.pos.x, car.pos.y + car.half.y * 0.35, car.pos.z), '#ff9a3a', 0.85);
    }
    return true;
  }

  /** Sphere vs car OBB. Used by rockets. */
  carHit(pos, radius = 0.1) {
    for (const car of this.list) {
      if (!car.alive) continue;
      const hx = car.half.x;
      const hy = car.half.y;
      const hz = car.half.z;
      if (![car.pos.x, car.pos.y, car.pos.z, hx, hy, hz].every(Number.isFinite)) continue;
      if (!(hx > 0.3 && hx < 2.0 && hy > 0.3 && hy < 2.5 && hz > 1.0 && hz < 5.5)) continue;
      const cdx = pos.x - car.pos.x;
      const cdy = pos.y - car.pos.y;
      const cdz = pos.z - car.pos.z;
      const reach = Math.hypot(hx, hz) + radius + 0.12;
      if (cdx * cdx + cdz * cdz > reach * reach) continue;
      const qn = Math.hypot(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      if (!Number.isFinite(qn) || qn < 1e-6) continue;
      _qInv.copy(car.quat);
      if (Math.abs(qn - 1) > 1e-4) _qInv.normalize();
      _qInv.invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const dx = Math.max(Math.abs(_v1.x) - car.half.x, 0);
      const dy = Math.max(Math.abs(_v1.y) - car.half.y, 0);
      const dz = Math.max(Math.abs(_v1.z) - car.half.z, 0);
      if (dx * dx + dy * dy + dz * dz <= radius * radius) return car;
    }
    return null;
  }

  /** Keep the player out of cars (OBB push-out in the horizontal plane). */
  pushOutOfCars(pos, radius, height) {
    let pushed = false;
    const startX = pos.x;
    const startZ = pos.z;
    for (const car of this.list) {
      if (!car.alive) continue;
      const hx = car.half.x;
      const hy = car.half.y;
      const hz = car.half.z;
      if (![car.pos.x, car.pos.y, car.pos.z, hx, hy, hz].every(Number.isFinite)) continue;
      // Reject absurd extents outright; _sanitizeCar restores them from the model.
      if (!(hx > 0.3 && hx < 2.0 && hy > 0.3 && hy < 2.5 && hz > 1.0 && hz < 5.5)) continue;
      // Broad-phase guard: a car can never push from beyond its own OBB reach.
      const reach = Math.hypot(hx, hz) + radius + 0.15;
      const cdx = pos.x - car.pos.x;
      const cdz = pos.z - car.pos.z;
      if (cdx * cdx + cdz * cdz > reach * reach) continue;
      const carBottom = car.pos.y - hy;
      const carTop = car.pos.y + hy;
      if (pos.y > carTop - 0.05 || pos.y + height < carBottom + 0.05) continue;

      const qn = Math.hypot(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      if (!Number.isFinite(qn) || qn < 1e-6) continue;
      _qInv.copy(car.quat);
      if (Math.abs(qn - 1) > 1e-4) _qInv.normalize();
      _qInv.invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const px = _v1.x;
      const pz = _v1.z;
      let hit = false;
      // inside the footprint?
      if (Math.abs(px) <= hx && Math.abs(pz) <= hz) {
        const outX = hx - Math.abs(px);
        const outZ = hz - Math.abs(pz);
        if (outX < outZ) _v1.x = (px < 0 ? -1 : 1) * (hx + radius + 0.01);
        else _v1.z = (pz < 0 ? -1 : 1) * (hz + radius + 0.01);
        hit = true;
      } else {
        const cx = Math.max(-hx, Math.min(hx, px));
        const cz = Math.max(-hz, Math.min(hz, pz));
        const dx = px - cx;
        const dz = pz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          const d = Math.sqrt(d2) || 0.0001;
          const push = radius - d + 0.005;
          _v1.x = px + (dx / d) * push;
          _v1.z = pz + (dz / d) * push;
          hit = true;
        }
      }
      if (!hit) continue;
      _v2.copy(_v1).applyQuaternion(car.quat).add(car.pos);
      pos.x = _v2.x;
      pos.z = _v2.z;
      pushed = true;
      this.lastPush = {
        at: +(this.world.time || 0).toFixed(2),
        id: car.id,
        chunk: car.chunk,
        dynamic: !!car.dynamic,
        pos: [+car.pos.x.toFixed(2), +car.pos.y.toFixed(2), +car.pos.z.toFixed(2)],
        quat: [+car.quat.x.toFixed(3), +car.quat.y.toFixed(3), +car.quat.z.toFixed(3), +car.quat.w.toFixed(3)],
        qnorm: +qn.toFixed(3),
        half: [+hx.toFixed(2), +hy.toFixed(2), +hz.toFixed(2)],
        local: [+px.toFixed(2), +pz.toFixed(2)],
        delta: [+(pos.x - startX).toFixed(3), +(pos.z - startZ).toFixed(3)],
      };
    }
    return pushed;
  }

  // ---- explosions ---------------------------------------------------------

  /**
   * Apply blast damage + impulse to every car in range. Cars that hit 0 HP
   * start a short fuse (handled by the game loop) before detonating.
   */
  applyExplosion(pos, radius, damage, opts = {}) {
    const result = { carsHit: 0, carsArmed: 0, directCarHit: false, directCarDestroyed: false };
    for (const car of this.list) {
      if (!car.alive) continue;
      const cdx = pos.x - car.pos.x;
      const cdz = pos.z - car.pos.z;
      const reach = Math.hypot(car.half.x, car.half.z) + radius + 0.12;
      if (cdx * cdx + cdz * cdz > reach * reach) continue;
      const qn = Math.hypot(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      if (!Number.isFinite(qn) || qn < 1e-6) continue;
      _qInv.copy(car.quat);
      if (Math.abs(qn - 1) > 1e-4) _qInv.normalize();
      _qInv.invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const dx = Math.max(Math.abs(_v1.x) - car.half.x, 0);
      const dy = Math.max(Math.abs(_v1.y) - car.half.y, 0);
      const dz = Math.max(Math.abs(_v1.z) - car.half.z, 0);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= radius) continue;

      let dmg = damage * Math.pow(1 - d / radius, 1.05);
      const direct = opts.directCarId === car.id;
      if (direct) {
        dmg += opts.directBonus ?? 0;
        result.directCarHit = true;
      }
      if (dmg < 1) continue;
      car.hp -= dmg;
      result.carsHit++;

      const fall = Math.max(0, 1 - d / radius);
      const power = (3.0 + 6.6 * fall) * (direct ? 1.2 : 1);
      _v2.copy(car.pos).sub(pos);
      if (_v2.lengthSq() < 0.02) _v2.set(0, 1, 0);
      // bias the impulse upward a little so cars flip instead of just sliding
      _v2.y = Math.abs(_v2.y) + 0.22;
      _v2.normalize();
      this._makeDynamic(car);
      car.vel.addScaledVector(_v2, power);
      car.vel.y += 0.8 + 2.2 * fall;
      car.angVel.x += (this.rand() - 0.5) * 4.6 + _v2.z * 2.6 * fall;
      car.angVel.z += (this.rand() - 0.5) * 4.6 - _v2.x * 2.6 * fall;
      car.angVel.y += (this.rand() - 0.5) * 3.4;

      if (car.hp <= 0 && !car.armed) {
        this._arm(car);
        result.carsArmed++;
        if (direct) result.directCarDestroyed = true;
      }
    }
    return result;
  }

  /** Nailer bullet hits: chip car HP, arm its fuse when it hits zero. */
  applyBulletDamage(car, amount, hitPoint, dir) {
    if (!car.alive) return { hit: false, killed: false, armed: false };
    car.hp -= amount;
    this.fx.impactSparks(hitPoint, '#ffd28a', 0.9);
    if (car.dynamic) car.vel.addScaledVector(dir, 0.5);
    if (car.hp <= 0 && !car.armed) {
      this._arm(car);
      return { hit: true, killed: true, armed: true };
    }
    return { hit: true, killed: false, armed: false };
  }

  /** Called when a car's fuse runs out. Hides the car and throws big chunks. */
  kill(car) {
    if (!car.alive) return;
    car.alive = false;
    car.armed = false;
    car.dynamic = false;
    car.group.visible = false;
    this.fx.debris.carBurst(car);
  }

  // ---- simulation ---------------------------------------------------------

  /** Drive shared strobes plus per-car sprite visibility (no per-car materials). */
  _updateCarLights(car, time, strobe, hazardOn) {
    const L = car.lights;
    if (!L) return;
    const armed = car.armed;
    const lit = !armed || Math.sin(time * 53 + car.phase * 2.3) > -0.15;
    for (const s of L.head) s.visible = lit;
    if (L.tail) L.tail.visible = lit;
    if (L.pool) L.pool.visible = lit;
    if (L.sign) L.sign.visible = lit;
    if (L.interior) L.interior.visible = lit;
    for (const strip of L.windows) strip.visible = lit;

    if (L.beacons) {
      const redOn = lit && strobe;
      const blueOn = lit && !strobe;
      L.beacons.red.visible = redOn;
      L.beacons.blue.visible = blueOn;
      L.beacons.redPool.visible = redOn;
      L.beacons.bluePool.visible = blueOn;
    }

    const amberOn = lit && hazardOn;
    for (const s of L.amber) s.visible = amberOn;
    if (L.amberPool) L.amberPool.visible = amberOn;

    if (L.ember) {
      const emberOn = armed && Math.sin(time * 31 + car.phase) > -0.35;
      L.ember.visible = emberOn;
      if (emberOn) {
        const urgency = 1 - Math.min(1, car.fuse / Math.max(0.01, car.fuseTotal));
        const es = 1.8 + urgency * 1.8 + Math.sin(time * 27 + car.phase) * 0.3;
        L.ember.scale.set(es, es, 1);
      }
      L.emberPool.visible = armed;
    }
  }

  update(dt, time) {
    // Global strobe clocks: police roof bars alternate red/blue at ~4.8 Hz
    // (each colour ~4.8 flashes/s) and commercial hazards blink amber at ~1.5 Hz.
    // Materials are shared; sprites toggle visibility per car.
    const strobe = Math.floor(time * 9.6) % 2 === 0;
    const hazardOn = Math.floor(time * 1.5) % 2 === 0;
    this.mats.policeRed.emissiveIntensity = strobe ? 2.6 : 0.45;
    this.mats.policeBlue.emissiveIntensity = strobe ? 0.45 : 2.6;
    this.mats.amber.emissiveIntensity = hazardOn ? 2.4 : 0.4;
    this.windowMat.opacity = 0.3 + 0.06 * (0.5 + 0.5 * Math.sin(time * 2.1));

    for (const car of this.list) {
      if (!car.alive) continue;
      this._sanitizeCar(car);
      if (!car.alive) continue;

      // parked cars fall when whatever holds them up disappears; once a wreck
      // has settled on the ground/water it is not re-dropped every frame.
      if (!car.dynamic && !car.settled) {
        if (!this._isSupported(car)) {
          this._makeDynamic(car);
          car.vel.set(0, -1.4, 0);
          car.angVel.set((this.rand() - 0.5) * 0.8, (this.rand() - 0.5) * 0.4, (this.rand() - 0.5) * 0.8);
        }
      }
      if (car.dynamic) this._stepDynamic(car, dt, time);

      // write transform
      const g = car.group;
      g.position.copy(car.pos);
      g.quaternion.copy(car.quat);

      // armed fuse: rattling + smoke
      if (car.armed) {
        const urgency = 1 - Math.min(1, car.fuse / Math.max(0.01, car.fuseTotal));
        const amp = 0.025 + urgency * 0.055;
        g.position.x += Math.sin(time * 93 + car.phase) * amp;
        g.position.z += Math.cos(time * 85 + car.phase) * amp;
        g.position.y += Math.sin(time * 101 + car.phase * 1.7) * amp * 0.5;
        const s = 1 + Math.sin(time * 42 + car.phase) * 0.028;
        g.scale.set(s, 1 / s, s);
        car.smokeAcc += dt;
        if (car.smokeAcc > 0.045) {
          car.smokeAcc = 0;
          this.fx.burning(car.pos, car.half, Math.min(1, urgency * 1.15 + 0.12));
        }
      } else if (g.scale.x !== 1) {
        g.scale.set(1, 1, 1);
      }

      this._updateCarLights(car, time, strobe, hazardOn);
    }
  }

  _stepDynamic(car, dt, time) {
    const steps = 3;
    const h = dt / steps;
    car.impactCooldown = Math.max(0, car.impactCooldown - dt);
    const hx = car.half.x;
    const hy = car.half.y;
    const hz = car.half.z;

    let contactAny = false;
    let maxImpact = 0;
    let splashNow = false;
    let landedAt = null;

    for (let s = 0; s < steps; s++) {
      car.vel.y -= GRAVITY * h;
      car.vel.multiplyScalar(1 - 0.015 * h);
      car.pos.addScaledVector(car.vel, h);
      integrateQuat(car.quat, car.angVel, h);

      // soft corridor bounds so flying cars stay inside the playable map
      const boundX = ARENA.wall - 2.4;
      const boundZMin = (this.world.wallMinZ ?? -600) + 2.4;
      const boundZMax = (this.world.wallMaxZ ?? 67.5) - 2.4;
      if (car.pos.x < -boundX) { car.pos.x = -boundX; car.vel.x = Math.abs(car.vel.x) * 0.3; }
      if (car.pos.x > boundX) { car.pos.x = boundX; car.vel.x = -Math.abs(car.vel.x) * 0.3; }
      if (car.pos.z < boundZMin) { car.pos.z = boundZMin; car.vel.z = Math.abs(car.vel.z) * 0.3; }
      if (car.pos.z > boundZMax) { car.pos.z = boundZMax; car.vel.z = -Math.abs(car.vel.z) * 0.3; }

      // static block collision when moving quickly
      if (car.vel.lengthSq() > 2.2) {
        const block = this.world.sphereHit(car.pos, 1.05);
        if (block) {
          _v1.copy(car.pos).sub(block.pos || block.mesh.position);
          const len = _v1.length() || 1;
          _v1.divideScalar(len);
          car.pos.addScaledVector(_v1, 0.35);
          const vn = car.vel.dot(_v1);
          if (vn < 0) car.vel.addScaledVector(_v1, -1.35 * vn);
          car.vel.multiplyScalar(0.72);
          car.angVel.x += (this.rand() - 0.5) * 2.2;
          car.angVel.z += (this.rand() - 0.5) * 2.2;
          const hitSpeed = Math.abs(vn);
          if (hitSpeed > 4) {
            car.hp -= hitSpeed * 2.1;
            if (car.impactCooldown <= 0) {
              car.impactCooldown = 0.28;
              this.fx.collapseImpact(new THREE.Vector3(car.pos.x, Math.max(0.4, car.pos.y), car.pos.z), 'steel');
              this.audio.breakBlock(0.25);
            }
            if (car.hp <= 0) this._arm(car);
          }
        }
      }

      // 8-corner ground contact against terrain OR intact block tops (bridge
      // decks, roofs, rubble piles), so wrecks don't fall through remaining deck.
      let deepest = 0;
      let contacts = 0;
      const overCanal = this.world.inCanal(car.pos.x, car.pos.z);
      for (let cx = -1; cx <= 1; cx += 2) {
        for (let cy = -1; cy <= 1; cy += 2) {
          for (let cz = -1; cz <= 1; cz += 2) {
            _corner.set(cx * hx, cy * hy, cz * hz).applyQuaternion(car.quat).add(car.pos);
            const surface = this._carSurfaceHeightAt(_corner.x, _corner.z, car.pos.y);
            if (_corner.y >= surface) continue;
            contacts++;
            const pen = surface - _corner.y;
            if (pen > deepest) deepest = pen;
            if (!landedAt) landedAt = { x: _corner.x, y: surface, z: _corner.z };

            // water splash check
            if (!car.splashed && overCanal && _corner.y < CANAL.water - 0.05) {
              car.splashed = true;
              splashNow = true;
            }

            _r.set(_corner.x - car.pos.x, _corner.y - car.pos.y, _corner.z - car.pos.z);
            // point velocity = v + w x r
            _v1.copy(car.angVel).cross(_r).add(car.vel);
            if (_v1.y < 0) {
              const impact = -_v1.y;
              if (impact > maxImpact) maxImpact = impact;
              const e = impact > 2.2 ? 0.12 : 0.0;
              const denom = 1 + car.invI * (_r.x * _r.x + _r.z * _r.z);
              const j = (-(1 + e) * _v1.y) / denom;
              car.vel.y += j;
              // torque = r x (0, j, 0) = (-r.z*j, 0, r.x*j)
              car.angVel.x += -_r.z * j * car.invI;
              car.angVel.z += _r.x * j * car.invI;
            }
          }
        }
      }

      if (contacts > 0) {
        contactAny = true;
        car.pos.y += deepest * 0.92;
        // friction / settle damping
        const fr = 1 - Math.min(1, 3.8 * h);
        car.vel.x *= fr;
        car.vel.z *= fr;
        car.angVel.x *= 1 - Math.min(1, 4.0 * h);
        car.angVel.z *= 1 - Math.min(1, 4.0 * h);
        car.angVel.y *= 1 - Math.min(1, 3.6 * h);
        // Right a low-energy wreck instead of letting it wobble forever on a
        // corner or spin around a tilted axis.
        const flatSpeed = Math.hypot(car.vel.x, car.vel.z);
        const spin = car.angVel.length();
        if (flatSpeed < 4.5 && spin < 9.0) {
          _v1.set(0, 0, 1).applyQuaternion(car.quat);
          const yaw = Math.atan2(_v1.x, _v1.z);
          _dq.setFromAxisAngle(_normal, yaw);
          const low = flatSpeed < 2.2;
          const alignRate = low ? 14.0 : 9.0;
          car.quat.slerp(_dq, 1 - Math.exp(-alignRate * h)).normalize();
          const spinDamp = 1 - Math.min(1, (low ? 14.0 : 5.0) * h);
          car.angVel.x *= spinDamp;
          car.angVel.z *= spinDamp;
          if (low) {
            car.angVel.y *= 1 - Math.min(1, 10.0 * h);
            // Kill residual vertical jitter/rocking while a low-speed wreck
            // is in contact; gravity is balanced by the contact correction.
            car.vel.y *= 1 - Math.min(1, 55.0 * h);
          }
        }
        if (flatSpeed < 1.5 && Math.abs(car.vel.y) < 4.0 && spin < 5.0) {
          const settle = 1 - Math.min(1, 11.0 * h);
          car.vel.x *= settle;
          car.vel.z *= settle;
          car.angVel.multiplyScalar(settle);
        }
        if (this.world.inCanal(car.pos.x, car.pos.z) && car.pos.y - hy < CANAL.water + 0.2) {
          // heavy drag in the water
          car.vel.multiplyScalar(1 - Math.min(1, 3.0 * h));
          car.angVel.multiplyScalar(1 - Math.min(1, 2.5 * h));
        }
      }
    }

    if (splashNow) {
      this.fx.waterSplash(new THREE.Vector3(car.pos.x, CANAL.water, car.pos.z), 1.55);
      this.audio.hurt();
    }

    if (contactAny && maxImpact > 6.6 && car.impactCooldown <= 0) {
      car.impactCooldown = 0.3;
      car.hp -= (maxImpact - 6.0) * 3.4;
      if (landedAt) {
        this.fx.collapseImpact(new THREE.Vector3(landedAt.x, landedAt.y + 0.15, landedAt.z), 'steel');
        this.audio.breakBlock(0.3);
      }
      if (car.hp <= 0) this._arm(car);
    }

    // settle into a resting wreck
    const lin = car.vel.length();
    const ang = car.angVel.length();
    if (contactAny && lin < 0.55 && ang < 0.9) {
      car.sleepTimer += dt;
      if (car.sleepTimer > 0.55) {
        car.dynamic = false;
        car.resting = true;
        car.settled = true;
        car.vel.set(0, 0, 0);
        car.angVel.set(0, 0, 0);
        // Final upright snap at rest preserves yaw only.
        _v1.set(0, 0, 1).applyQuaternion(car.quat);
        const yaw = Math.atan2(_v1.x, _v1.z);
        _dq.setFromAxisAngle(_normal, yaw);
        car.quat.copy(_dq);
      }
    } else {
      car.sleepTimer = 0;
    }

    // safety net if something launches a car out of the world
    if (car.pos.y < -12) {
      car.hp = 0;
      if (!car.armed) this._arm(car);
    }
  }
}
