import * as THREE from 'three';
import { mulberry32 } from './textures.js';
import { CANAL, CELL, CHUNK_CELLS, CHUNK_LEN, NUM_CHUNKS, SUPPORT } from './config.js';
import { getPropTextures } from './prop_materials.js';

// ---------------------------------------------------------------------------
// Pickup definitions (shared with HUD / reward logic via PICKUP_TYPES)
// ---------------------------------------------------------------------------
export const PICKUP_TYPES = {
  health: {
    id: 'health',
    label: 'MEDKIT',
    color: 0x45ff8f,
    accent: 0xffffff,
    icon: 'medkit',
    heal: 40,
    duration: 0,
  },
  ammo: {
    id: 'ammo',
    label: 'AMMO CRATE',
    color: 0xffa32e,
    accent: 0xffe0a0,
    icon: 'bullets',
    heal: 0,
    duration: 0,
  },
  overdrive: {
    id: 'overdrive',
    label: 'OVERDRIVE',
    color: 0xff3dcf,
    accent: 0xffe35a,
    icon: 'bolt',
    heal: 0,
    duration: 10,
  },
  shield: {
    id: 'shield',
    label: 'AEGIS',
    color: 0x35e6ff,
    accent: 0xd6fbff,
    icon: 'shield',
    heal: 0,
    duration: 12,
    shield: 60,
  },
  // Deployable support powerups (consumed by main.js when placed).
  turret: {
    id: 'turret',
    label: SUPPORT.turret.name,
    color: SUPPORT.turret.color,
    accent: SUPPORT.turret.accent,
    icon: 'turret',
    heal: 0,
    duration: 0,
  },
  drone: {
    id: 'drone',
    label: SUPPORT.drone.name,
    color: SUPPORT.drone.color,
    accent: SUPPORT.drone.accent,
    icon: 'drone',
    heal: 0,
    duration: 0,
  },
  decoy: {
    id: 'decoy',
    label: SUPPORT.decoy.name,
    color: SUPPORT.decoy.color,
    accent: SUPPORT.decoy.accent,
    icon: 'decoy',
    heal: 0,
    duration: 0,
  },
  // Rooftop cache: big reward for reaching an elevated route platform.
  // game.applyPickup('cache') handles the reward in main.js.
  cache: {
    id: 'cache',
    label: 'CACHE',
    color: 0x58f4ff,
    accent: 0xffd45e,
    icon: 'cache',
    heal: 60,
    duration: 0,
    score: 500,
    refill: true,
    overdrive: 6,
    shield: 40,
  },
};

export const PICKUP_ORDER = ['health', 'ammo', 'overdrive', 'shield'];
export const PICKUP_DROP_LIFETIME = 28;

const PICKUP_HOVER = 1.02;
const COLLECT_RADIUS_XZ = 1.4;
const COLLECT_RADIUS_Y = 2.0;
const MAX_DYNAMIC_DROPS = 12;

// Per-type motion / glow character. Overdrive is deliberately the loudest.
const LOOK = {
  health: {
    hover: 1.02,
    bobAmp: 0.1,
    bobRate: 1.7,
    spin: 0.75,
    beamOpacity: 0.3,
    coreOpacity: 0.34,
    glowScale: 2.6,
    glowOpacity: 0.9,
    ringOpacity: 0.88,
    poolOpacity: 0.46,
    poolScale: 3.8,
    moteSize: 0.16,
    pulseRate: 2.6,
    pulseAmt: 0.22,
  },
  ammo: {
    hover: 1.02,
    bobAmp: 0.1,
    bobRate: 1.9,
    spin: 0.65,
    beamOpacity: 0.3,
    coreOpacity: 0.32,
    glowScale: 2.6,
    glowOpacity: 0.92,
    ringOpacity: 0.88,
    poolOpacity: 0.46,
    poolScale: 3.8,
    moteSize: 0.15,
    pulseRate: 2.4,
    pulseAmt: 0.22,
  },
  overdrive: {
    hover: 1.1,
    bobAmp: 0.13,
    bobRate: 2.4,
    spin: 1.05,
    beamOpacity: 0.4,
    coreOpacity: 0.48,
    glowScale: 3.15,
    glowOpacity: 1.0,
    ringOpacity: 0.95,
    poolOpacity: 0.58,
    poolScale: 4.2,
    moteSize: 0.2,
    pulseRate: 5.0,
    pulseAmt: 0.38,
  },
  shield: {
    hover: 1.06,
    bobAmp: 0.11,
    bobRate: 1.8,
    spin: 0.55,
    beamOpacity: 0.34,
    coreOpacity: 0.38,
    glowScale: 2.9,
    glowOpacity: 0.96,
    ringOpacity: 0.92,
    poolOpacity: 0.52,
    poolScale: 4.0,
    moteSize: 0.17,
    pulseRate: 3.0,
    pulseAmt: 0.26,
  },
  turret: {
    hover: 1.02,
    bobAmp: 0.08,
    bobRate: 1.5,
    spin: 0.55,
    beamOpacity: 0.28,
    coreOpacity: 0.34,
    glowScale: 2.7,
    glowOpacity: 0.92,
    ringOpacity: 0.9,
    poolOpacity: 0.48,
    poolScale: 3.8,
    moteSize: 0.16,
    pulseRate: 2.2,
    pulseAmt: 0.2,
  },
  drone: {
    hover: 1.12,
    bobAmp: 0.14,
    bobRate: 2.3,
    spin: 1.0,
    beamOpacity: 0.32,
    coreOpacity: 0.36,
    glowScale: 2.9,
    glowOpacity: 0.96,
    ringOpacity: 0.92,
    poolOpacity: 0.52,
    poolScale: 4.0,
    moteSize: 0.17,
    pulseRate: 3.4,
    pulseAmt: 0.28,
  },
  decoy: {
    hover: 1.08,
    bobAmp: 0.12,
    bobRate: 2.0,
    spin: 0.8,
    beamOpacity: 0.38,
    coreOpacity: 0.46,
    glowScale: 3.2,
    glowOpacity: 1.0,
    ringOpacity: 0.96,
    poolOpacity: 0.58,
    poolScale: 4.2,
    moteSize: 0.2,
    pulseRate: 4.2,
    pulseAmt: 0.34,
  },
  cache: {
    hover: 1.14,
    bobAmp: 0.13,
    bobRate: 1.6,
    spin: 0.85,
    beamOpacity: 0.46,
    coreOpacity: 0.58,
    glowScale: 3.7,
    glowOpacity: 1.0,
    ringOpacity: 0.95,
    poolOpacity: 0.64,
    poolScale: 4.9,
    moteSize: 0.21,
    pulseRate: 3.2,
    pulseAmt: 0.3,
    beamStretch: 1.85,
  },
};

function makeMotesGeometry() {
  const count = 12;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
    const r = 0.72 + (((i * 37) % 10) / 10) * 0.62;
    const y = 0.35 + (((i * 53) % 10) / 10) * 1.75;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

// Shared procedural geometry (module-lifetime, like enemy spawn markers).
const GEO = {
  ring: new THREE.RingGeometry(0.5, 0.64, 44),
  ringOuter: new THREE.RingGeometry(0.72, 0.78, 44),
  beam: new THREE.CylinderGeometry(0.07, 0.32, 2.5, 14, 1, true),
  beamCore: new THREE.CylinderGeometry(0.025, 0.11, 2.5, 10, 1, true),
  pool: new THREE.CircleGeometry(1, 32),
  motes: makeMotesGeometry(),

  medkit: new THREE.BoxGeometry(0.66, 0.46, 0.3),
  crossV: new THREE.BoxGeometry(0.15, 0.36, 0.34),
  crossH: new THREE.BoxGeometry(0.36, 0.15, 0.34),
  medkitHandle: new THREE.BoxGeometry(0.3, 0.055, 0.09),

  ammoCrate: new THREE.BoxGeometry(0.64, 0.4, 0.42),
  ammoBand: new THREE.BoxGeometry(0.68, 0.1, 0.46),
  bulletBody: new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8),
  bulletTip: new THREE.ConeGeometry(0.06, 0.12, 8),

  boltTop: new THREE.BoxGeometry(0.14, 0.46, 0.16),
  boltMid: new THREE.BoxGeometry(0.32, 0.13, 0.16),
  boltLow: new THREE.BoxGeometry(0.14, 0.52, 0.16),

  hex: new THREE.CylinderGeometry(0.42, 0.42, 0.16, 6),
  core: new THREE.OctahedronGeometry(0.22, 0),
  cellBack: new THREE.BoxGeometry(0.5, 0.62, 0.11),
  badgePlate: new THREE.BoxGeometry(0.5, 0.5, 0.035),

  cacheCrate: new THREE.BoxGeometry(0.78, 0.54, 0.58),
  cacheTrim: new THREE.BoxGeometry(0.84, 0.12, 0.64),
  cacheBrace: new THREE.BoxGeometry(0.12, 0.6, 0.62),
  cacheCore: new THREE.OctahedronGeometry(0.23, 0),
  cacheAntenna: new THREE.CylinderGeometry(0.022, 0.036, 0.42, 6),
  cacheBeacon: new THREE.SphereGeometry(0.07, 10, 8),

  // Support powerup icon primitives (turret tripod, wasp drone, holo decoy)
  turretBase: new THREE.CylinderGeometry(0.26, 0.32, 0.12, 10),
  turretLeg: new THREE.BoxGeometry(0.075, 0.3, 0.075),
  turretMast: new THREE.CylinderGeometry(0.08, 0.11, 0.22, 8),
  turretHead: new THREE.BoxGeometry(0.4, 0.24, 0.42),
  turretTrim: new THREE.BoxGeometry(0.44, 0.06, 0.46),
  turretBarrel: new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8),
  turretEye: new THREE.SphereGeometry(0.055, 8, 6),

  droneBody: new THREE.OctahedronGeometry(0.26, 0),
  droneWing: new THREE.BoxGeometry(0.56, 0.05, 0.14),
  droneRotor: new THREE.CylinderGeometry(0.14, 0.14, 0.025, 10),
  droneStinger: new THREE.ConeGeometry(0.07, 0.28, 6),
  droneEye: new THREE.SphereGeometry(0.05, 8, 6),

  decoyBase: new THREE.CylinderGeometry(0.3, 0.38, 0.14, 10),
  decoyEmitter: new THREE.ConeGeometry(0.24, 0.3, 8),
  decoyCore: new THREE.OctahedronGeometry(0.14, 0),
  decoyTorso: new THREE.BoxGeometry(0.26, 0.34, 0.16),
  decoyHead: new THREE.SphereGeometry(0.1, 10, 8),
  decoyRing: new THREE.TorusGeometry(0.36, 0.03, 6, 22),
};
GEO.ring.rotateX(-Math.PI / 2);
GEO.ringOuter.rotateX(-Math.PI / 2);
GEO.hex.rotateX(Math.PI / 2);
GEO.pool.rotateX(-Math.PI / 2);

// ---------------------------------------------------------------------------
// Static placement layout: chunk-local (x, z), kept off the canal cut, the
// quarantine boundary and the barricade rows at local z = 16.8 / 24.
// ---------------------------------------------------------------------------
export const STATIC_SPOTS = [
  { x: -8, z: 46 },
  { x: 8, z: 52 },
  { x: 26, z: 34 },
  { x: -26, z: 36 },
  { x: -36, z: 58 },
  { x: 36, z: 58 },
  { x: -12, z: -12 },
  { x: 12, z: -12 },
  { x: -28, z: -34 },
  { x: 28, z: -36 },
  { x: 0, z: -62 },
];
// Dedicated support-powerup candidate spots (chunk-local x, z). Validated at
// plan time against blocks, cars, barrels, canal, barricades, static pickups
// and caches; several per district ensure every district (Harbor Row included)
// gets a turret, drone and decoy on the open street/plaza.
export const SUPPORT_SPOTS = [
  { x: -22, z: 42 },
  { x: 22, z: 42 },
  { x: -34, z: 40 },
  { x: 34, z: 40 },
  { x: -18, z: 56 },
  { x: 18, z: 56 },
  { x: -4, z: 60 },
  { x: 30, z: 60 },
  { x: -30, z: 60 },
  { x: -18, z: 30 },
  { x: 18, z: 30 },
  { x: -4, z: 31 },
  { x: 4, z: 31 },
  { x: -40, z: 52 },
  { x: 40, z: 52 },
  { x: -18, z: -18 },
  { x: 18, z: -18 },
  { x: 0, z: -18 },
  { x: -36, z: -20 },
  { x: 36, z: -20 },
  { x: -18, z: -48 },
  { x: 18, z: -48 },
  { x: 0, z: -48 },
  { x: -42, z: -46 },
  { x: 42, z: -46 },
  { x: -16, z: -58 },
  { x: 16, z: -58 },
  { x: -32, z: -60 },
  { x: 32, z: -60 },
];
// Three support pickups per district: 15 total, exactly five of each type,
// and Harbor Row (chunk 0) carries one of each.
export const SUPPORT_PATTERN = [
  ['turret', 'drone', 'decoy'],
  ['drone', 'decoy', 'turret'],
  ['decoy', 'turret', 'drone'],
  ['turret', 'drone', 'decoy'],
  ['drone', 'decoy', 'turret'],
];
// Elevated rooftop cache routes. Each route is a solid block platform built
// by world.js (2x2 footprint, `levels` blocks high: 2 → 4.8 m top, 3 → 7.2 m
// top). `lowerCells` adds an adjacent 2-high step at 4.8 m so the 7.2 m tier
// is reachable with a second jetpack burst. Cache sits above the top block at
// the footprint centre and is removed if any of the top blocks is destroyed.
export const CACHE_ROUTES = [
  [
    { id: 'harbor-market-perch', cells: [8, 14], levels: 2 },
    { id: 'harbor-yard-perch', cells: [7, -9], levels: 2 },
    { id: 'harbor-high-deck', cells: [17, 11], levels: 3, lowerCells: [17, 9] },
  ],
  [
    { id: 'ironworks-south-deck', cells: [13, 15], levels: 2 },
    { id: 'ironworks-west-deck', cells: [-12, -7], levels: 2 },
    { id: 'ironworks-high-deck', cells: [11, -18], levels: 3, lowerCells: [11, -20] },
  ],
  [
    { id: 'oldtown-east-deck', cells: [16, 11], levels: 2 },
    { id: 'oldtown-west-deck', cells: [-12, -7], levels: 2 },
    { id: 'oldtown-high-deck', cells: [17, -9], levels: 3, lowerCells: [17, -7] },
  ],
  [
    { id: 'civic-south-deck', cells: [13, 15], levels: 2 },
    { id: 'civic-west-deck', cells: [-12, -7], levels: 2 },
    { id: 'civic-high-deck', cells: [11, -10], levels: 3, lowerCells: [11, -8] },
  ],
  [
    { id: 'core-east-deck', cells: [16, 10], levels: 2 },
    { id: 'core-west-deck', cells: [-8, 18], levels: 2 },
    { id: 'core-high-deck', cells: [8, -17], levels: 3, lowerCells: [8, -15] },
  ],
];

/** World-space centre + top-surface height for a cache route. */
export function cacheRouteSpot(route, chunkIndex) {
  const cx = (route.cells[0] + 0.5) * CELL;
  const zLocal = (route.cells[1] + 0.5) * CELL;
  return {
    x: cx,
    z: zLocal - chunkIndex * CHUNK_LEN,
    localZ: zLocal,
    groundY: route.levels * CELL,
    supportKeys: routeSupportKeys(route, chunkIndex),
  };
}

/** Block keys of the route's top layer: destroying any drops the cache. */
export function routeSupportKeys(route, chunkIndex) {
  const offset = -chunkIndex * CHUNK_CELLS;
  const iy = route.levels - 1;
  const [c0, iz0] = route.cells;
  const keys = [];
  for (let dc = 0; dc <= 1; dc++) {
    for (let dz = 0; dz <= 1; dz++) {
      keys.push(`${c0 + dc},${iy},${iz0 + dz + offset}`);
    }
  }
  return keys;
}

const SOUTH_INDICES = [0, 1, 2, 3, 4, 5];
const NORTH_INDICES = [6, 7, 8, 9, 10];
const SPOT_MIN_SPACING = 8;
const BLOCKADE_LOCAL_Z = [16.8, 24];

function shuffleInPlace(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function staticCountFor(chunkIndex) {
  return 4 + ((chunkIndex * 2 + 1) % 3);
}

/**
 * Deterministic type mix for a chunk: every district gets health + ammo and
 * both specials when four or more spots survive validation, with the slot
 * order and extras rotating per district.
 */
function staticTypePattern(chunkIndex, count) {
  if (count <= 0) return [];
  if (count === 1) return ['health'];
  if (count === 2) return ['health', 'ammo'];
  const types = new Array(count).fill(null);
  const start = (chunkIndex * 3 + 1) % count;
  types[start] = 'health';
  types[(start + 1 + Math.floor(count / 2)) % count] = 'ammo';
  const fill = chunkIndex % 2 === 0
    ? ['overdrive', 'shield', 'health', 'ammo']
    : ['shield', 'overdrive', 'health', 'ammo'];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    if (types[i]) continue;
    types[i] = fill[cursor % fill.length];
    cursor++;
  }
  return types;
}

// ---------------------------------------------------------------------------
// PickupSystem — static district pickups + temporary drops from wrecks.
// Collection delegates the gameplay effect to game.applyPickup(type).
// ---------------------------------------------------------------------------
export class PickupSystem {
  constructor(scene, world, fx, audioGame = null) {
    this.scene = scene;
    this.world = world;
    this.fx = fx;
    this.audio = audioGame || null;
    this.glowTexture = fx ? fx.glowTexture : null;

    this.group = new THREE.Group();
    this.group.name = 'pickups';
    scene.add(this.group);

    this.pickups = [];
    this.time = 0;
    this._populated = new Set();
    this._collected = new Set();
    this._dropSerial = 0;
  }

  /** Clear all pickups/collected state and repopulate currently loaded chunks. */
  reset() {
    for (const p of this.pickups) this._disposePickup(p);
    this.pickups.length = 0;
    this.group.clear();
    this._populated.clear();
    this._collected.clear();
    this.time = 0;
    this._dropSerial = 0;

    if (!this.world || !this.world.chunks) return;
    const loaded = [...this.world.chunks.keys()].sort((a, b) => a - b);
    for (const k of loaded) this._populateChunk(k);
  }

  /** Alias for reset (the parent calls reset after world.reset()). */
  clear() {
    this.reset();
  }

  /**
   * Animate pickups, stream in static spots for newly loaded chunks, hide
   * pickups in unloaded chunks, collect on player contact and expire drops.
   */
  update(dt, game) {
    const delta = Math.max(0, dt || 0);
    this.time += delta;

    const chunks = this.world ? this.world.chunks : null;
    if (chunks) {
      for (const k of chunks.keys()) {
        if (!this._populated.has(k)) this._populateChunk(k);
      }
    }

    const playerPos = game && game.player ? game.player.pos : null;
    const canCollect = !!playerPos && (game.state === undefined || game.state === 'playing');

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.collected) continue;

      if (p.kind === 'drop') {
        p.life -= delta;
        if (p.life <= 0) {
          this._removePickup(p);
          continue;
        }
      }

      const loaded = chunks ? chunks.has(p.chunk) : true;
      if (!loaded) {
        if (p.root.visible) p.root.visible = false;
        continue;
      }
      if (!p.root.visible) p.root.visible = true;

      // Elevated caches vanish (consumed) when their platform blocks fall.
      if (p.supportKeys && chunks) {
        let intact = true;
        if (this.world && this.world.blocks) {
          for (const key of p.supportKeys) {
            if (!this.world.blocks.has(key)) {
              intact = false;
              break;
            }
          }
        }
        if (!intact) {
          if (p.kind === 'static' && p.key) this._collected.add(p.key);
          if (this.fx && typeof this.fx.dustPuff === 'function') {
            this.fx.dustPuff(new THREE.Vector3(p.x, p.groundY, p.z), 0.7);
          }
          this._removePickup(p);
          continue;
        }
      }

      this._animatePickup(p, delta);

      if (canCollect && this._touchesPlayer(p, playerPos)) {
        this._collectPickup(p, game);
      }
    }
  }

  /** Spawn a temporary ground drop (enemy/car/barrel wrecks). */
  spawnDrop(type, pos) {
    if (!pos || !PICKUP_TYPES[type]) return null;

    let dropCount = 0;
    let oldest = null;
    for (const p of this.pickups) {
      if (p.kind !== 'drop') continue;
      dropCount++;
      if (!oldest || p.life < oldest.life) oldest = p;
    }
    if (dropCount >= MAX_DYNAMIC_DROPS && oldest) this._removePickup(oldest);

    const x = pos.x;
    const z = pos.z;
    const groundY = this.world.groundHeightAt(x, z);
    const chunk = this._chunkAtZ(z);
    const phase = (this._dropSerial++ * 2.399963) % (Math.PI * 2);
    const p = this._createPickup(type, x, groundY, z, 'drop', chunk, null, phase);
    p.life = PICKUP_DROP_LIFETIME;
    p.maxLife = PICKUP_DROP_LIFETIME;
    p.root.scale.setScalar(0.55);
    this.pickups.push(p);
    this.group.add(p.root);
    return p;
  }

  // ---- static population ---------------------------------------------------

  _chunkAtZ(z) {
    if (this.world && typeof this.world.chunkIndexAtZ === 'function') {
      return this.world.chunkIndexAtZ(z);
    }
    return Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-z / CHUNK_LEN + 0.5)));
  }

  _populateChunk(chunkIndex) {
    if (this._populated.has(chunkIndex)) return;
    this._populated.add(chunkIndex);

    const spots = this._planStaticSpots(chunkIndex);
    for (const spot of spots) {
      const key = `${chunkIndex}:${spot.idx}`;
      if (this._collected.has(key)) continue;
      const phase = (chunkIndex * 1.7 + spot.idx * 2.1) % (Math.PI * 2);
      const p = this._createPickup(spot.type, spot.x, spot.groundY, spot.z, 'static', chunkIndex, key, phase);
      this.pickups.push(p);
      this.group.add(p.root);
    }

    const caches = this._planCacheSpots(chunkIndex);
    for (let i = 0; i < caches.length; i++) {
      const spot = caches[i];
      if (this._collected.has(spot.key)) continue;
      const phase = (chunkIndex * 1.7 + 3.1 + i * 2.3) % (Math.PI * 2);
      const p = this._createPickup('cache', spot.x, spot.groundY, spot.z, 'static', chunkIndex, spot.key, phase, spot.supportKeys);
      this.pickups.push(p);
      this.group.add(p.root);
    }

    const supports = this._planSupportSpots(chunkIndex, spots, caches);
    for (let i = 0; i < supports.length; i++) {
      const spot = supports[i];
      if (this._collected.has(spot.key)) continue;
      const phase = (chunkIndex * 2.3 + i * 2.5 + 0.9) % (Math.PI * 2);
      const p = this._createPickup(spot.type, spot.x, spot.groundY, spot.z, 'static', chunkIndex, spot.key, phase);
      this.pickups.push(p);
      this.group.add(p.root);
    }
  }

  /**
   * Rooftop cache spots for a chunk. Each cache is tied to the route's top
   * platform blocks; routes only spawn when the supporting blocks exist.
   */
  _planCacheSpots(chunkIndex) {
    const routes = CACHE_ROUTES[chunkIndex];
    if (!routes) return [];
    const blocks = this.world && this.world.blocks ? this.world.blocks : null;
    if (blocks && this.world.chunks && !this.world.chunks.has(chunkIndex)) return [];
    const out = [];
    for (const route of routes) {
      const spot = cacheRouteSpot(route, chunkIndex);
      if (blocks && !spot.supportKeys.every((k) => blocks.has(k))) continue;
      out.push({
        type: 'cache',
        x: spot.x,
        z: spot.z,
        groundY: spot.groundY,
        key: `cache:${chunkIndex}:${route.id}`,
        supportKeys: spot.supportKeys,
        routeId: route.id,
      });
    }
    return out;
  }

  _planStaticSpots(chunkIndex) {
    const rng = mulberry32((0x51ed270b ^ Math.imul(chunkIndex + 1, 0x9e3779b1)) >>> 0);
    const south = shuffleInPlace([...SOUTH_INDICES], rng);
    const north = shuffleInPlace([...NORTH_INDICES], rng);
    const order = [];
    let si = 0;
    let ni = 0;
    while (si < south.length || ni < north.length) {
      if (ni >= north.length || (si <= ni && si < south.length)) order.push(south[si++]);
      else order.push(north[ni++]);
    }

    const target = staticCountFor(chunkIndex);
    const chosen = [];
    const test = new THREE.Vector3();

    for (const idx of order) {
      if (chosen.length >= target) break;
      const spot = STATIC_SPOTS[idx];
      const localZ = spot.z;
      const worldZ = localZ - chunkIndex * CHUNK_LEN;

      // Keep clear of the canal cut, outer boundary and barricade rows.
      if (localZ > CANAL.zMin - 0.8 && localZ < CANAL.zMax + 0.8) continue;
      if (localZ < -67.2 || localZ > 67.2) continue;
      if (BLOCKADE_LOCAL_Z.some((z) => Math.abs(localZ - z) < 2.2)) continue;
      if (chosen.some((s) => Math.hypot(s.x - spot.x, s.localZ - localZ) < SPOT_MIN_SPACING)) continue;

      const groundY = this.world.groundHeightAt(spot.x, worldZ);
      if (Math.abs(groundY) > 0.35) continue; // flat street / plaza only

      test.set(spot.x, groundY + PICKUP_HOVER, worldZ);
      if (this.world.sphereHit(test, 0.45)) continue;
      if (typeof this.world.carHit === 'function' && this.world.carHit(test, 1.15)) continue;
      if (typeof this.world.barrelHit === 'function' && this.world.barrelHit(test, 0.9)) continue;

      chosen.push({ idx, x: spot.x, localZ, z: worldZ, groundY });
    }

    const types = staticTypePattern(chunkIndex, chosen.length);
    for (let i = 0; i < chosen.length; i++) chosen[i].type = types[i];
    return chosen;
  }

  /**
   * Dedicated support powerup static spots for a chunk: turret/drone/decoy
   * pattern, validated to open flat street/plaza clear of blocks, props, canal,
   * barricades, static pickups, caches and each other.
   */
  _planSupportSpots(chunkIndex, staticSpots = null, cacheSpots = null) {
    const out = [];
    const types = SUPPORT_PATTERN[chunkIndex % SUPPORT_PATTERN.length];
    if (!types || !this.world) return out;
    const statics = staticSpots || this._planStaticSpots(chunkIndex);
    const caches = cacheSpots || this._planCacheSpots(chunkIndex);
    const rng = mulberry32((0x9e3779b1 ^ Math.imul(chunkIndex + 11, 0x85ebca6b)) >>> 0);
    // Prefer south/entry-side street and plaza candidates so each district's
    // support powerups are found before its canal crossing; shuffle within
    // each half so districts vary and fall back north when the south is packed.
    const south = [];
    const north = [];
    for (let i = 0; i < SUPPORT_SPOTS.length; i++) {
      if (SUPPORT_SPOTS[i].z > CANAL.zMax) south.push(i);
      else north.push(i);
    }
    shuffleInPlace(south, rng);
    shuffleInPlace(north, rng);
    const order = south.concat(north);
    const chosen = [];
    const test = new THREE.Vector3();

    for (const idx of order) {
      if (chosen.length >= types.length) break;
      const spot = SUPPORT_SPOTS[idx];
      const localZ = spot.z;
      const worldZ = localZ - chunkIndex * CHUNK_LEN;

      if (localZ > CANAL.zMin - 1.0 && localZ < CANAL.zMax + 1.0) continue;
      if (localZ < -67.2 || localZ > 67.2) continue;
      if (BLOCKADE_LOCAL_Z.some((z) => Math.abs(localZ - z) < 2.4)) continue;
      if (statics.some((s) => Math.hypot(s.x - spot.x, s.localZ - localZ) < 5.0)) continue;
      if (caches.some((c) => Math.hypot(c.x - spot.x, c.z - worldZ) < 4.5)) continue;
      if (chosen.some((s) => Math.hypot(s.x - spot.x, s.localZ - localZ) < 6.0)) continue;

      if (typeof this.world.inCanal === 'function' && this.world.inCanal(spot.x, worldZ)) continue;
      const groundY = this.world.groundHeightAt(spot.x, worldZ);
      if (!Number.isFinite(groundY) || Math.abs(groundY) > 0.35) continue;

      test.set(spot.x, groundY + PICKUP_HOVER, worldZ);
      if (this.world.sphereHit(test, 0.55)) continue;
      test.set(spot.x, groundY + 0.35, worldZ);
      if (this.world.sphereHit(test, 0.5)) continue;
      test.set(spot.x, groundY + PICKUP_HOVER, worldZ);
      if (typeof this.world.carHit === 'function' && this.world.carHit(test, 1.15)) continue;
      if (typeof this.world.barrelHit === 'function' && this.world.barrelHit(test, 0.9)) continue;
      if (typeof this.world.isLoadedAt === 'function' && !this.world.isLoadedAt(spot.x, worldZ)) continue;

      chosen.push({ idx, x: spot.x, localZ, z: worldZ, groundY });
    }

    for (let i = 0; i < chosen.length; i++) {
      const c = chosen[i];
      out.push({
        type: types[i],
        x: c.x,
        z: c.z,
        groundY: c.groundY,
        key: `support:${chunkIndex}:${types[i]}:${c.idx}`,
      });
    }
    return out;
  }

  // ---- pickup construction / disposal -------------------------------------

  _createPickup(type, x, groundY, z, kind, chunk, key, phase, supportKeys = null) {
    const def = PICKUP_TYPES[type];
    const look = LOOK[type];
    const root = new THREE.Group();
    root.name = `pickup-${type}-${kind}`;
    root.position.set(x, groundY, z);

    const materials = [];
    const track = (mat) => {
      materials.push(mat);
      return mat;
    };

    // Soft additive light pool cast on the ground beneath the rings
    const poolMat = track(
      new THREE.MeshBasicMaterial({
        map: this.glowTexture,
        color: def.color,
        transparent: true,
        opacity: look.poolOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    const pool = new THREE.Mesh(GEO.pool, poolMat);
    pool.position.y = 0.026;
    pool.scale.setScalar(look.poolScale);
    pool.renderOrder = 2;
    root.add(pool);

    // Ground rings
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: look.ringOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    const ring = new THREE.Mesh(GEO.ring, ringMat);
    ring.position.y = 0.05;
    ring.renderOrder = 3;
    root.add(ring);

    const ring2Mat = track(
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    const ring2 = new THREE.Mesh(GEO.ringOuter, ring2Mat);
    ring2.position.y = 0.06;
    ring2.renderOrder = 3;
    root.add(ring2);

    // Vertical light beam
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: look.beamOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    const beamStretch = look.beamStretch || 1;
    const beam = new THREE.Mesh(GEO.beam, beamMat);
    beam.position.y = 1.3 * beamStretch;
    beam.scale.y = beamStretch;
    beam.renderOrder = 3;
    root.add(beam);

    // Bright accent core inside the beam
    const beamCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: def.accent,
        transparent: true,
        opacity: look.coreOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    const beamCore = new THREE.Mesh(GEO.beamCore, beamCoreMat);
    beamCore.position.y = 1.3 * beamStretch;
    beamCore.scale.y = beamStretch;
    beamCore.renderOrder = 4;
    root.add(beamCore);

    // Additive halo sprite
    const glowMat = track(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: def.color,
        transparent: true,
        opacity: look.glowOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
    const glow = new THREE.Sprite(glowMat);
    glow.position.y = look.hover;
    glow.scale.setScalar(look.glowScale);
    glow.renderOrder = 6;
    root.add(glow);

    // Orbiting sparkle motes (one Points draw call per pickup)
    const motesMat = track(
      new THREE.PointsMaterial({
        map: this.glowTexture,
        color: def.color,
        size: look.moteSize,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
    const motes = new THREE.Points(GEO.motes, motesMat);
    motes.position.y = 0.1;
    motes.renderOrder = 5;
    root.add(motes);

    // Floating icon
    const iconGroup = new THREE.Group();
    iconGroup.position.y = look.hover;
    iconGroup.rotation.y = phase;
    root.add(iconGroup);
    const iconMats = this._buildIcon(def, iconGroup, track);

    return {
      type,
      def,
      kind,
      chunk,
      key,
      localX: x,
      localZ: z + chunk * CHUNK_LEN,
      x,
      z,
      baseY: groundY,
      groundY,
      pos: new THREE.Vector3(x, groundY + look.hover, z),
      root,
      iconGroup,
      ring,
      ring2,
      beam,
      beamCore,
      pool,
      motes,
      glow,
      ringMat,
      ring2Mat,
      beamMat,
      beamCoreMat,
      poolMat,
      motesMat,
      glowMat,
      iconMats,
      materials,
      hover: look.hover,
      beamStretch,
      supportKeys,
      phase,
      ringPhase: (phase * 0.37) % 1,
      life: Infinity,
      maxLife: Infinity,
      age: 0,
      collected: false,
      disposed: false,
    };
  }

  _buildIcon(def, iconGroup, track) {
    const addMesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      iconGroup.add(mesh);
      return mesh;
    };
    const standard = (params) => track(new THREE.MeshStandardMaterial(params));
    const T = getPropTextures();
    // Shared metal detail maps for plastic/metal pickup bodies.
    const metalDetail = {
      map: T.metal,
      bumpMap: T.metalBump,
      bumpScale: 0.012,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
    };
    const badgeMat = (tex, glow = 0xffffff, intensity = 0.62) => standard({
      color: 0xffffff,
      map: tex,
      bumpMap: T.metalBump,
      bumpScale: 0.008,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      roughness: 0.55,
      metalness: 0.22,
      emissiveMap: tex,
      emissive: glow,
      emissiveIntensity: intensity,
    });

    if (def.icon === 'medkit') {
      // White trauma case with printed medical cross/label, metal detail maps
      // and a glowing 3D cross + carry handle.
      const caseMat = standard({
        ...metalDetail,
        color: 0xffffff,
        map: T.medkit,
        bumpScale: 0.01,
        roughness: 0.62,
        metalness: 0.22,
        emissive: 0x1e4630,
        emissiveIntensity: 0.45,
      });
      const crossMat = standard({
        color: 0x3dff92,
        roughness: 0.28,
        metalness: 0.1,
        emissive: 0x12ff72,
        emissiveIntensity: 2.8,
      });
      const handleMat = standard({
        ...metalDetail,
        color: 0x5b6b62,
        roughness: 0.58,
        metalness: 0.35,
      });
      addMesh(GEO.medkit, caseMat);
      addMesh(GEO.crossV, crossMat);
      addMesh(GEO.crossH, crossMat);
      addMesh(GEO.medkitHandle, handleMat, 0, 0.258, 0);
      return [
        { mat: caseMat, base: 0.45 },
        { mat: crossMat, base: 2.8 },
      ];
    }

    if (def.icon === 'bullets') {
      // Stencilled ammo crate with hazard band and polished brass rounds.
      const crateMat = standard({
        ...metalDetail,
        color: 0xffffff,
        map: T.ammo,
        roughness: 0.74,
        metalness: 0.32,
        emissive: 0x3a1a06,
        emissiveIntensity: 0.35,
      });
      const bandMat = standard({
        ...metalDetail,
        color: 0xffffff,
        map: T.hazard,
        roughness: 0.55,
        metalness: 0.3,
        emissive: 0x5a2a04,
        emissiveIntensity: 0.7,
      });
      const bulletMat = standard({
        ...metalDetail,
        color: 0xffe6aa,
        roughness: 0.36,
        metalness: 0.85,
        emissive: 0xff8a18,
        emissiveIntensity: 2.0,
      });
      addMesh(GEO.ammoCrate, crateMat, 0, -0.06, 0);
      addMesh(GEO.ammoBand, bandMat, 0, -0.02, 0);
      for (let i = -1; i <= 1; i++) {
        addMesh(GEO.bulletBody, bulletMat, i * 0.19, 0.16, 0);
        addMesh(GEO.bulletTip, bulletMat, i * 0.19, 0.33, 0);
      }
      return [
        { mat: crateMat, base: 0.35 },
        { mat: bandMat, base: 0.7 },
        { mat: bulletMat, base: 2.0 },
      ];
    }

    if (def.icon === 'bolt') {
      // Overdrive energy cell: labelled backing cell with a glowing bolt.
      const cellMat = standard({
        ...metalDetail,
        color: 0xffffff,
        map: T.overdrive,
        roughness: 0.56,
        metalness: 0.42,
        emissiveMap: T.overdrive,
        emissive: 0x7a2a64,
        emissiveIntensity: 0.8,
      });
      const boltMat = standard({
        ...metalDetail,
        color: 0xfff4a8,
        roughness: 0.28,
        metalness: 0.4,
        emissive: 0xff2a6a,
        emissiveIntensity: 3.2,
      });
      addMesh(GEO.cellBack, cellMat, 0, 0.04, -0.14);
      addMesh(GEO.boltTop, boltMat, -0.01, 0.27, 0.01, 0, 0, -0.485);
      addMesh(GEO.boltMid, boltMat, 0, 0.05, 0.01, 0, 0, -0.2);
      addMesh(GEO.boltLow, boltMat, 0, -0.22, 0.01, 0, 0, -0.395);
      return [
        { mat: cellMat, base: 0.8 },
        { mat: boltMat, base: 3.2 },
      ];
    }

    if (def.icon === 'cache') {
      // Rooftop cache: armoured supply crate, gold trim, glowing cyan core
      // and a little beacon mast so it reads from street level.
      const crateMat = standard({
        ...metalDetail,
        color: 0xffffff,
        map: T.cache,
        roughness: 0.58,
        metalness: 0.5,
        emissive: 0x0a3040,
        emissiveIntensity: 0.65,
      });
      const trimMat = standard({
        ...metalDetail,
        color: 0xffe07a,
        roughness: 0.38,
        metalness: 0.55,
        emissive: 0xffa41c,
        emissiveIntensity: 1.9,
      });
      const coreMat = standard({
        color: 0xe8fdff,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.22,
        metalness: 0.2,
        emissive: 0x3fe4ff,
        emissiveIntensity: 3.0,
      });
      addMesh(GEO.cacheCrate, crateMat);
      addMesh(GEO.cacheTrim, trimMat, 0, 0.27, 0);
      addMesh(GEO.cacheTrim, trimMat, 0, -0.27, 0);
      addMesh(GEO.cacheBrace, trimMat, 0, 0, 0);
      const gem = addMesh(GEO.cacheCore, coreMat, 0, 0.02, 0.34);
      gem.scale.set(0.9, 1.15, 0.65);
      addMesh(GEO.cacheAntenna, crateMat, 0.28, 0.46, -0.16);
      addMesh(GEO.cacheBeacon, coreMat, 0.28, 0.7, -0.16);
      return [
        { mat: crateMat, base: 0.65 },
        { mat: trimMat, base: 1.9 },
        { mat: coreMat, base: 3.0 },
      ];
    }

    if (def.icon === 'turret') {
      // SENTRY TURRET: mini tripod with amber-headed twin-barrel gun, badge plate.
      const bodyMat = standard({
        ...metalDetail,
        color: 0x606c79,
        roughness: 0.55,
        metalness: 0.68,
        emissive: 0x1b2733,
        emissiveIntensity: 0.9,
      });
      const amberMat = standard({
        ...metalDetail,
        color: 0xffc24a,
        roughness: 0.36,
        metalness: 0.45,
        emissive: 0xffb02e,
        emissiveIntensity: 2.3,
      });
      const eyeMat = standard({
        color: 0xffffff,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.2,
        metalness: 0.1,
        emissive: 0x8fe7e0,
        emissiveIntensity: 3.1,
      });
      const plateMat = badgeMat(T.turret, 0xffffff, 0.62);
      addMesh(GEO.turretBase, bodyMat, 0, -0.34, 0);
      for (let i = 0; i < 3; i++) {
        const a = i * ((Math.PI * 2) / 3) + Math.PI / 6;
        addMesh(GEO.turretLeg, bodyMat, Math.sin(a) * 0.22, -0.26, Math.cos(a) * 0.22, 0.55, a, 0);
      }
      addMesh(GEO.turretMast, bodyMat, 0, -0.11, 0);
      addMesh(GEO.turretHead, bodyMat, 0, 0.09, 0);
      addMesh(GEO.turretTrim, amberMat, 0, 0.22, 0);
      addMesh(GEO.turretBarrel, bodyMat, -0.11, 0.07, 0.33, Math.PI / 2, 0, 0);
      addMesh(GEO.turretBarrel, bodyMat, 0.11, 0.07, 0.33, Math.PI / 2, 0, 0);
      addMesh(GEO.turretEye, eyeMat, -0.08, 0.13, 0.22);
      addMesh(GEO.turretEye, eyeMat, 0.08, 0.13, 0.22);
      addMesh(GEO.badgePlate, plateMat, 0, -0.66, 0);
      return [
        { mat: bodyMat, base: 0.9 },
        { mat: amberMat, base: 2.3 },
        { mat: eyeMat, base: 3.1 },
        { mat: plateMat, base: 0.62 },
      ];
    }

    if (def.icon === 'drone') {
      // WASP ESCORT: sleek quad-rotor diamond body with mint rotors + badge.
      const shellMat = standard({
        ...metalDetail,
        color: 0x3f5a54,
        roughness: 0.5,
        metalness: 0.66,
        emissive: 0x0b2723,
        emissiveIntensity: 0.9,
      });
      const mintMat = standard({
        ...metalDetail,
        color: 0x78ffd0,
        roughness: 0.32,
        metalness: 0.4,
        emissive: 0x4cffc0,
        emissiveIntensity: 2.2,
      });
      const eyeMat = standard({
        color: 0xffffff,
        map: T.light,
        emissiveMap: T.light,
        roughness: 0.2,
        metalness: 0.1,
        emissive: 0x8fe7e0,
        emissiveIntensity: 3.1,
      });
      const plateMat = badgeMat(T.drone, 0xffffff, 0.62);
      const body = addMesh(GEO.droneBody, shellMat, 0, 0.02, 0);
      body.scale.set(0.95, 0.72, 1.35);
      addMesh(GEO.droneWing, shellMat, 0, 0.05, 0.11, 0, 0, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addMesh(GEO.droneRotor, mintMat, sx * 0.28, 0.12, sz * 0.18, 0, 0, 0);
        }
      }
      addMesh(GEO.droneStinger, mintMat, 0, 0.02, -0.34, -Math.PI / 2, 0, 0);
      addMesh(GEO.droneEye, eyeMat, -0.09, 0.08, 0.27);
      addMesh(GEO.droneEye, eyeMat, 0.09, 0.08, 0.27);
      addMesh(GEO.badgePlate, plateMat, 0, -0.56, 0);
      return [
        { mat: shellMat, base: 0.9 },
        { mat: mintMat, base: 2.2 },
        { mat: eyeMat, base: 3.1 },
        { mat: plateMat, base: 0.62 },
      ];
    }

    if (def.icon === 'decoy') {
      // HOLO DECOY: projector base, magenta hologram bust and holo rings.
      // Additive hologram parts stay untextured; only the hard projector body
      // gets metal detail maps + a glowing badge.
      const baseMat = standard({
        ...metalDetail,
        color: 0x4b3560,
        roughness: 0.54,
        metalness: 0.6,
        emissive: 0x160b20,
        emissiveIntensity: 0.9,
      });
      const goldMat = standard({
        ...metalDetail,
        color: 0xffe35a,
        roughness: 0.32,
        metalness: 0.42,
        emissive: 0xffd23a,
        emissiveIntensity: 2.4,
      });
      const holoMat = standard({
        color: 0xff5fd2,
        roughness: 0.25,
        metalness: 0.1,
        emissive: 0xff5fd2,
        emissiveIntensity: 2.3,
        transparent: true,
        opacity: 0.88,
      });
      const plateMat = badgeMat(T.decoy, 0xffffff, 0.62);
      addMesh(GEO.decoyBase, baseMat, 0, -0.34, 0);
      addMesh(GEO.decoyEmitter, goldMat, 0, -0.21, 0);
      addMesh(GEO.decoyCore, holoMat, 0, -0.04, 0);
      addMesh(GEO.decoyTorso, holoMat, 0, 0.14, 0);
      addMesh(GEO.decoyHead, holoMat, 0, 0.35, 0);
      addMesh(GEO.decoyRing, holoMat, 0, 0.04, 0, Math.PI / 2, 0, 0);
      addMesh(GEO.decoyRing, goldMat, 0, -0.13, 0, Math.PI / 2, 0, 0);
      addMesh(GEO.badgePlate, plateMat, 0, -0.66, 0);
      return [
        { mat: baseMat, base: 0.9 },
        { mat: goldMat, base: 2.4 },
        { mat: holoMat, base: 2.3 },
        { mat: plateMat, base: 0.62 },
      ];
    }

    // AEGIS: shield badge plate + glowing hex badge + bright crystal core
    const badgeMatShield = badgeMat(T.shield, 0xffffff, 0.72);
    const hexMat = standard({
      ...metalDetail,
      color: 0x4be8ff,
      roughness: 0.34,
      metalness: 0.5,
      emissive: 0x12b8ff,
      emissiveIntensity: 2.2,
    });
    const coreMat = standard({
      color: 0xe8fdff,
      map: T.light,
      emissiveMap: T.light,
      roughness: 0.22,
      metalness: 0.15,
      emissive: 0x8ff4ff,
      emissiveIntensity: 3.1,
    });
    // Double-sided AEGIS badge plates sit just outside both hex faces so the
    // label stays readable through the whole spin instead of hiding behind the
    // pre-existing hex mesh from one hemisphere.
    const plateFront = addMesh(GEO.badgePlate, badgeMatShield, 0, 0, 0.12);
    plateFront.scale.set(1.3, 1.3, 1);
    const plateBack = addMesh(GEO.badgePlate, badgeMatShield, 0, 0, -0.12, 0, Math.PI, 0);
    plateBack.scale.set(1.3, 1.3, 1);
    addMesh(GEO.hex, hexMat);
    const core = addMesh(GEO.core, coreMat);
    core.scale.set(1, 1.25, 0.9);
    return [
      { mat: badgeMatShield, base: 0.72 },
      { mat: hexMat, base: 2.2 },
      { mat: coreMat, base: 3.1 },
    ];
  }

  _disposePickup(p) {
    if (p.disposed) return;
    p.disposed = true;
    p.root.visible = false;
    if (p.root.parent) p.root.parent.remove(p.root);
    for (const mat of p.materials) mat.dispose();
    p.materials.length = 0;
  }

  _removePickup(p) {
    this._disposePickup(p);
    const i = this.pickups.indexOf(p);
    if (i >= 0) this.pickups.splice(i, 1);
  }

  // ---- simulation ----------------------------------------------------------

  _touchesPlayer(p, playerPos) {
    const dx = playerPos.x - p.x;
    const dz = playerPos.z - p.z;
    if (dx * dx + dz * dz > COLLECT_RADIUS_XZ * COLLECT_RADIUS_XZ) return false;
    return Math.abs(playerPos.y - p.groundY) <= COLLECT_RADIUS_Y;
  }

  _collectPickup(p, game) {
    if (p.collected) return;
    p.collected = true;
    if (p.kind === 'static' && p.key) this._collected.add(p.key);
    // Apply once, then remove/hide. Static spots stay consumed until reset.
    game.applyPickup(p.type);
    if (this.audio && typeof this.audio.pickup === 'function') this.audio.pickup(p.type);
    this._removePickup(p);
  }

  _animatePickup(p, dt) {
    const look = LOOK[p.type];
    const t = this.time;
    p.age += dt;

    const pulse = 0.5 + 0.5 * Math.sin(t * look.pulseRate + p.phase);
    const breath = 1 + look.pulseAmt * (pulse * 2 - 1);

    // Blink out in the last few seconds of a temporary drop.
    let twinkle = 1;
    if (p.kind === 'drop') {
      const appear = Math.min(1, p.age / 0.26);
      p.root.scale.setScalar(0.55 + 0.45 * (1 - Math.pow(1 - appear, 3)));
      if (p.life < 3.2) {
        twinkle = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(p.life * 16));
      }
    }

    // Spin + hover bob
    p.iconGroup.rotation.y += look.spin * dt;
    p.iconGroup.position.y = p.hover + Math.sin(t * look.bobRate + p.phase) * look.bobAmp;

    // Ground rings: steady inner ring + outward pulsing ring + soft pool
    const ringPulse = 0.94 + 0.1 * pulse;
    p.ring.scale.setScalar(ringPulse);
    p.ringMat.opacity = Math.min(1, look.ringOpacity * (0.78 + 0.22 * pulse) * twinkle);

    const ringT = (t * 0.6 + p.ringPhase) % 1;
    p.ring2.scale.setScalar(0.8 + ringT * 0.45);
    p.ring2Mat.opacity = Math.min(1, (1 - ringT) * 0.72 * twinkle);

    // Additive ground pool + motes give each pickup a coloured night beacon.
    p.poolMat.opacity = Math.min(1, look.poolOpacity * (0.76 + 0.32 * pulse) * twinkle);
    p.pool.scale.setScalar(look.poolScale * (0.94 + 0.12 * pulse));

    // Beam + core + halo + icon emissive breathe together
    p.beamMat.opacity = Math.min(1, look.beamOpacity * (0.78 + 0.4 * pulse) * twinkle);
    p.beamCoreMat.opacity = Math.min(1, look.coreOpacity * (0.78 + 0.42 * pulse) * twinkle);
    const coreScale = 0.9 + 0.14 * pulse;
    p.beamCore.scale.set(coreScale, p.beamStretch, coreScale);
    p.glowMat.opacity = Math.min(1, look.glowOpacity * breath * twinkle);
    p.glow.scale.setScalar(look.glowScale * (0.9 + 0.14 * pulse));

    // Swirling sparkle motes orbit above the ground rings
    p.motes.rotation.y += (look.spin * 0.6 + 0.25) * dt;
    p.motes.position.y = 0.1 + Math.sin(t * 1.35 + p.phase) * 0.08;
    p.motesMat.opacity = Math.min(1, (0.68 + 0.3 * pulse) * twinkle);
    p.motesMat.size = look.moteSize * (0.85 + 0.35 * pulse);

    for (const entry of p.iconMats) {
      entry.mat.emissiveIntensity = entry.base * breath * twinkle;
    }
  }
}
