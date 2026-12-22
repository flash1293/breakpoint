// ---------------------------------------------------------------------------
// BREAKPOINT — tuning & shared constants
// ---------------------------------------------------------------------------

export const CELL = 2.4; // world metres per grid cell (grid spans c, iz in [-27, 27])

export const ARENA = {
  minX: -67.5,
  maxX: 67.5,
  minZ: -67.5,
  maxZ: 67.5,
  wall: 69.0,
};

/**
 * Corridor of streamed city chunks. Every chunk is as wide as the original
 * yard (x ±69) and 58 grid cells long; chunks stack north along -Z.
 */
export const CHUNK_CELLS = 58;
export const CHUNK_LEN = CHUNK_CELLS * CELL; // 139.2 m
export const NUM_CHUNKS = 5;
export const DISTRICTS = ['HARBOR ROW', 'IRONWORKS', 'OLD TOWN', 'CIVIC MILE', 'THE CORE'];
/** Extraction zone sits inside the final chunk's barricaded compound. */
export const TARGET = {
  localX: 0,
  localZ: -57.6, // iz = -24 in the last chunk
  radius: 4.2,
  chunk: NUM_CHUNKS - 1,
};
export const CORRIDOR = {
  minX: -67.5,
  maxX: 67.5,
  minZ: -(NUM_CHUNKS - 1) * CHUNK_LEN - 67.5, // -624.3
  maxZ: 67.5,
  wallMinZ: -(NUM_CHUNKS - 1) * CHUNK_LEN - 69.0,
  wallMaxZ: 69.0,
};

/** East-west canal cutting the city in two. */
export const CANAL = {
  zMin: 3.6, // north quay edge
  zMax: 10.8, // south quay edge
  floor: -1.2,
  water: -0.56,
};

/** Ramp run from bank level to deck level (deck top sits at y = CELL). */
export const RAMP_LEN = 7.2;
export const DECK_Y = CELL; // 2.4 m

/** Destructible bridges crossing the canal. Deck spans cells iz = 2..4. */
export const BRIDGES = [
  { id: 'farwest', name: 'RIVERGATE BRIDGE', cols: [-20, -19, -18], centerX: -45.6, deck: 'concrete', pier: 'metal', road: true },
  { id: 'west', name: 'WEST BRIDGE', cols: [-10, -9, -8], centerX: -21.6, deck: 'steel', pier: 'metal', road: false },
  { id: 'main', name: 'CENTRAL BRIDGE', cols: [-1, 0, 1], centerX: 0, deck: 'concrete', pier: 'steel', road: true },
  { id: 'east', name: 'EAST BRIDGE', cols: [8, 9, 10], centerX: 21.6, deck: 'concrete', pier: 'brick', road: true },
  { id: 'fareast', name: 'IRONWORKS BRIDGE', cols: [18, 19, 20], centerX: 45.6, deck: 'steel', pier: 'brick', road: false },
];

export const PLAYER = {
  height: 1.74,
  eye: 1.62,
  radius: 0.34,
  walkSpeed: 6.0,
  sprintSpeed: 8.8,
  aimSpeed: 4.2,
  groundAccel: 64,
  airAccel: 16,
  gravity: 23,
  jumpSpeed: 8.0, // clears the 1.2 m canal wall
  maxHealth: 100,
  regenDelay: 4.2,
  regenRate: 9.0,
  spawn: { x: 0, z: 63.2, yaw: 0, pitch: 0.045 },
};

/** Primary rocket launcher stats (also the reference for shared tuning). */
export const WEAPON = {
  magSize: 6,
  reloadTime: 1.55,
  fireCooldown: 0.52,
  rocketSpeed: 44,
  rocketLife: 5.0,
  rocketRadius: 0.085,
  blastRadius: 7.0,
  blastDamage: 215,
  directBonus: 88,
  selfDamage: 48,
  maxSelfKnockback: 10.5,
  fovHip: 78,
  fovAim: 52,
  fovSprint: 82,
  mouseSensitivity: 0.0021,
};

/** Three selectable weapons (keys 1 / 2 / 3 or mouse wheel). */
export const WEAPONS = {
  rocket: {
    id: 'rocket',
    slot: 1,
    name: 'R-6 LAUNCHER',
    short: 'R-6',
    kind: 'rocket',
    display: 'pips',
    magSize: WEAPON.magSize,
    reloadTime: WEAPON.reloadTime,
    cooldown: WEAPON.fireCooldown,
    projectileSpeed: WEAPON.rocketSpeed,
    projectileLife: WEAPON.rocketLife,
    rocketRadius: WEAPON.rocketRadius,
    blastRadius: WEAPON.blastRadius,
    blastDamage: WEAPON.blastDamage,
    directBonus: WEAPON.directBonus,
    selfDamage: WEAPON.selfDamage,
    fovAim: 52,
    kickPitch: 0.016,
    kickShake: 0.26,
  },
  nailer: {
    id: 'nailer',
    slot: 2,
    name: 'NAILER SMG',
    short: 'NAILER',
    kind: 'hitscan',
    display: 'ticks',
    magSize: 36,
    reloadTime: 1.15,
    cooldown: 0.095,
    damageEnemy: 34,
    damageCar: 16,
    damageBarrel: 24,
    damageBlock: 9,
    spread: 0.012,
    range: 125,
    fovAim: 64,
    kickPitch: 0.0045,
    kickShake: 0.06,
  },
  grenade: {
    id: 'grenade',
    slot: 3,
    name: 'GL-4 CLUSTER',
    short: 'GL-4',
    kind: 'grenade',
    display: 'shells',
    magSize: 4,
    reloadTime: 1.75,
    cooldown: 0.7,
    projectileSpeed: 34,
    projectileGravity: 12.5,
    fuse: 1.5,
    bounce: 0.34,
    radius: 0.16,
    // Massive primary blast plus two delayed cluster bomblets
    blastRadius: 9.6,
    blastDamage: 400,
    directBonus: 160,
    selfDamage: 52,
    cluster: { count: 2, radius: 5.8, damage: 240, offset: 3.7, delay: 0.085 },
    fovAim: 58,
    kickPitch: 0.013,
    kickShake: 0.36,
  },
  seeker: {
    id: 'seeker',
    slot: 4,
    name: 'WASP SEEKER',
    short: 'WASP',
    kind: 'seeker',
    display: 'pips',
    magSize: 4,
    reloadTime: 2.0,
    cooldown: 0.58,
    projectileSpeed: 34,
    projectileLife: 7.5,
    rocketRadius: 0.095,
    homing: { acquireRange: 125, reacquire: 0.28, turnRate: 2.8, speedMax: 54, coneDeg: 110 },
    blastRadius: 6.6,
    blastDamage: 210,
    directBonus: 70,
    selfDamage: 36,
    fovAim: 56,
    kickPitch: 0.013,
    kickShake: 0.2,
  },
  laser: {
    id: 'laser',
    slot: 5,
    name: 'ARC-7 LASER',
    short: 'ARC-7',
    kind: 'laser',
    display: 'ticks',
    magSize: 28,
    reloadTime: 1.7,
    cooldown: 0.055,
    damageEnemy: 12,
    damageCar: 9,
    damageBarrel: 12,
    damageBlock: 6.5,
    spread: 0.0025,
    range: 115,
    fovAim: 62,
    kickPitch: 0.0009,
    kickShake: 0.014,
    reloadLabel: 'COOLING',
  },
};

export const WEAPON_ORDER = ['rocket', 'nailer', 'grenade', 'seeker', 'laser'];

export const BARREL = {
  radius: 0.46,
  height: 1.25,
  hp: 30,
  blastRadius: 7.6,
  blastDamage: 225,
  selfDamage: 42,
  score: 50,
  fuseMin: 0.1,
  fuseMax: 0.28,
};

export const CAR = {
  hp: 95,
  blastRadius: 7.8,
  blastDamage: 230,
  selfDamage: 44,
  score: 85,
  fuseMin: 0.07,
  fuseMax: 0.14,
  pushRadius: 1.45,
};

/** Rogue demolition drones + ground assault walkers. Spawn slowly, visibly. */
export const ENEMIES = {
  maxAlive: 8,
  initial: 2,
  initialDelay: 4.5,
  spawnMin: 5.0,
  spawnMax: 9.5,
  spawnRampTime: 210,
  telegraphTime: 1.15,
  types: {
    scout: {
      id: 'scout',
      name: 'SCOUT DRONE',
      ground: false,
      hp: 44,
      score: 65,
      speed: 5.0,
      accel: 9,
      prefDist: 16,
      hover: 6.5,
      radius: 0.78,
      scale: 1.0,
      fireMin: 2.3,
      fireMax: 3.7,
      shotSpeed: 22,
      shotRadius: 2.9,
      shotBlockDamage: 64,
      shotPlayerDamage: 6,
      directPlayerDamage: 5,
      deathRadius: 2.3,
      deathBlockDamage: 50,
      deathPlayerDamage: 4,
      color: 0xff9a36,
      projectileColor: 0xff7a1e,
    },
    bomber: {
      id: 'bomber',
      name: 'BOMBER DRONE',
      ground: false,
      hp: 88,
      score: 105,
      speed: 3.7,
      accel: 6.5,
      prefDist: 21,
      hover: 8.5,
      radius: 1.0,
      scale: 1.38,
      fireMin: 3.4,
      fireMax: 5.0,
      shotSpeed: 16,
      shotRadius: 4.3,
      shotBlockDamage: 112,
      shotPlayerDamage: 12,
      directPlayerDamage: 10,
      deathRadius: 3.2,
      deathBlockDamage: 78,
      deathPlayerDamage: 8,
      color: 0xff5a2a,
      projectileColor: 0xff4a2a,
    },
    trooper: {
      id: 'trooper',
      name: 'SAPPER WALKER',
      ground: true,
      hp: 72,
      score: 130,
      speed: 3.4,
      accel: 8,
      prefDist: 12,
      hover: 0,
      centerH: 0.98,
      radius: 0.62,
      scale: 1.0,
      fireMin: 2.1,
      fireMax: 3.3,
      shotSpeed: 27,
      shotRadius: 2.0,
      shotBlockDamage: 46,
      shotPlayerDamage: 5,
      directPlayerDamage: 4,
      deathRadius: 2.4,
      deathBlockDamage: 55,
      deathPlayerDamage: 5,
      color: 0xffd24a,
      projectileColor: 0xffd24a,
    },
    brute: {
      id: 'brute',
      name: 'SIEGE WALKER',
      ground: true,
      hp: 230,
      score: 280,
      speed: 2.0,
      accel: 4.5,
      prefDist: 17,
      hover: 0,
      centerH: 1.42,
      radius: 0.95,
      scale: 1.0,
      fireMin: 3.1,
      fireMax: 4.6,
      shotSpeed: 20,
      shotRadius: 4.8,
      shotBlockDamage: 150,
      shotPlayerDamage: 13,
      directPlayerDamage: 11,
      deathRadius: 4.0,
      deathBlockDamage: 120,
      deathPlayerDamage: 11,
      color: 0xff6a2e,
      projectileColor: 0xff6a2a,
    },
  },
};

export const CHAIN_WINDOW = 4.0;
export const MAX_CHAIN = 5;

/**
 * Block archetypes.
 *  - capacity: how much structural load (in block-weight units) a block can carry
 *    before it fails. Intact buildings sit well below capacity; lose a chunk of
 *    the load-bearing base and the remaining columns get overloaded and fail.
 */
export const BLOCK_TYPES = {
  concrete: {
    label: 'CONCRETE',
    hp: 135,
    score: 24,
    capacity: 28,
    tint: 0xb4b9bc,
    chunkColors: ['#b0b5b8', '#949a9e', '#c9ccce', '#7c8286'],
  },
  brick: {
    label: 'BRICK',
    hp: 88,
    score: 18,
    capacity: 19,
    tint: 0xb86348,
    chunkColors: ['#a85239', '#c06a4e', '#8f4332', '#d08465'],
  },
  wood: {
    label: 'CRATE',
    hp: 58,
    score: 12,
    capacity: 11,
    tint: 0xb9854d,
    chunkColors: ['#b17b45', '#956237', '#cc9a60', '#7a4f2c'],
  },
  metal: {
    label: 'CONTAINER',
    hp: 195,
    score: 34,
    capacity: 30,
    tint: 0xf07a3a,
    chunkColors: ['#d9612f', '#b84a23', '#ee8246', '#8e381c'],
  },
  steel: {
    label: 'STEEL',
    hp: 165,
    score: 28,
    capacity: 27,
    tint: 0x5fa6d6,
    chunkColors: ['#4c7f9e', '#3a637c', '#69a0bd', '#2b4b60'],
  },
  glass: {
    label: 'GLASS',
    hp: 68,
    score: 24,
    capacity: 16,
    tint: 0x6aaed0,
    chunkColors: ['#6bb6db', '#3f87ae', '#b6e0f0', '#2a5c7a'],
  },
};

export const SITES = {
  tower: 'MERIDIAN TOWER',
  bank: 'ATLAS BANK',
  hotel: 'GRAPHITE HOTEL',
  citadel: 'THE CITADEL',
  northstar: 'NORTHSTAR TOWER',
  exchange: 'HARBOR EXCHANGE',
  lofts: 'FOUNDRY LOFTS',
  dockhouse: 'DOCK HOUSE',
  harborHouse: 'HARBOR HOUSE',
  eastgate: 'EASTGATE TOWER',
  brickyard: 'BRICKYARD LOFTS',
  garage: 'PARKING GARAGE',
  westDepot: 'WEST DEPOT',
  westMarket: 'WEST MARKET',
  eastGarage: 'EAST GARAGE',
  steelworks: 'STEELWORKS',
  office: 'SITE OFFICE',
  crates: 'CRATE STACKS',
  barricade: 'BARRICADES',
  kiosk: 'PLAZA KIOSK',
  fuel: 'FUEL DRUM',
  car: 'VEHICLE',
};

export const STORAGE_KEY = 'breakpoint.best.v4';
