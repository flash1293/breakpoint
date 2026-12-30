import * as THREE from 'three';
import { ARENA, CANAL, CELL, CHUNK_LEN, DISTRICTS, ENEMIES, NUM_CHUNKS } from './config.js';
import { mulberry32 } from './textures.js';
import { EXPANSION_PLUGINS, EXPANSION_PLUGIN_LIST } from './expansions/index.js';
import { getEnemyMaterialKit } from './enemy_materials.js';
import { BoosterFX } from './booster_fx.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _to = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

// Ground navigation tuning
const NAV_DIRECT_STEP = 0.9; // direct-line sampling interval (m)
const NAV_MAX_EXPANSIONS = 700; // A* node expansion cap
const NAV_MAX_PATH = 40; // waypoint cap per cached path
const NAV_GOAL_MOVE = 3.0; // repath when goal drifts past this distance (m)
const NAV_WAYPOINT_REACH = 1.1; // advance waypoint inside this radius (m)
const NAV_SUBSTEP = 0.35; // max movement substep for collision (m)

// 3D air navigation tuning
const AIR_SUBSTEP = 0.35; // max movement substep for air collision (m)
const AIR_PROBE_STEP = 0.55; // minimum look-ahead sampling interval (m)
const AIR_DETOUR_MIN = 0.55; // minimum held local detour (s)
const AIR_DETOUR_JITTER = 0.35; // per-unit detour hold spread (s)
// Preferred detour side first (0.6 .. 2.4 rad), then the opposite side as fallback
const AIR_DETOUR_YAW = [0.6, 1.15, 1.7, 2.4, -0.6, -1.15, -1.7, -2.4];

// Lancer sniper charge telegraph duration (s)
const LANCER_CHARGE_TIME = 0.52;

// Artillery (Thumper Mortar) lobbed-shell tuning
const ARTILLERY_WINDUP_TIME = 0.4;
const ARTILLERY_MORTAR_SPEED = 28;
const ARTILLERY_MAX_RANGE = 60;
const ARTILLERY_MIN_RANGE = 18;
const ARTILLERY_SHELL_LIFE = 8;

// Gnat swarm pack size (markers per pack)
const GNAT_PACK_MIN = 5;
const GNAT_PACK_MAX = 7;

// Leaper (ballistic spring quadruped) tuning
const LEAPER_WINDUP_TIME = 0.35;
const LEAPER_GRAVITY = 24;
const LEAPER_FLIGHT_MIN = 0.55;
const LEAPER_FLIGHT_MAX = 0.8;
const LEAPER_CLEAR_FLIGHT = 0.79; // floor so the apex always clears a 2.4 m barricade cell
const LEAPER_LAUNCH_LIFT = 0.3; // spring extension at launch raises the whole arc

// Tesla drone (instant zap) tuning
const TESLA_CHARGE_TIME = 0.4;
const TESLA_ZAP_STEP = 0.8;
const TESLA_BEAM_LIFE = 0.18;
const TESLA_BEAM_POOL = 4;
const TESLA_BEAM_SEGMENTS = 3;
const TESLA_BEAM_THICK = 0.055;

// Hatcher brood release soft cap above ENEMIES.maxAlive, and brood body scale
const HATCHER_BROOD_CAP = 2;
const HATCHER_BROOD_SCALE = 0.72;

// Rocketeer (shoulder-tube rocket walker) tuning
const ROCKETEER_MIN_RANGE = 10;
const ROCKETEER_MAX_RANGE = 72;
const ROCKETEER_WINDUP_TIME = 0.45;
const ROCKETEER_ROCKET_GRAVITY = 0.6;

// Overseer (command/support drone) tuning
const OVERSEER_MAX_RANGE = 82;
const OVERSEER_WINDUP_TIME = 0.4;
const OVERSEER_BURST_GAP = 0.12;
const OVERSEER_TETHER_MAX = 5;

// Early-run pack floors (ramp up to config pack sizes with route depth)
const EARLY_CRITTER_PACK = 3;
const EARLY_GNAT_PACK = 4;

// Giant (Goliath Titan + Behemoth) windup + splitter child soft cap
const GIANT_STOMP_WINDUP = 0.9;
const BEHEMOTH_SALVO_WINDUP = 1.1;
const BEHEMOTH_SALVO_GAP = 0.18;
const BEHEMOTH_SHELL_SPEED = 26;
const BEHEMOTH_SHELL_GRAVITY = 15;
// Behemoth holds its ground and opens fire once the player is near its stand-off range.
const BEHEMOTH_FIRE_RANGE_MULT = 1.25;
// Condor Carrier (airborne dropship): extra squad room above maxAlive + manifest floor/ceiling.
const CARRIER_DROP_CAP_BONUS = 2;
const CARRIER_MIN_DROP_COUNT = 2;
const CARRIER_MAX_DROP_COUNT = 3;
const CARRIER_DEFAULT_DROP_SETS = [
  ['trooper', 'critter'],
  ['critter', 'critter', 'trooper'],
  ['critter', 'trooper'],
];
const SPLITTER_CHILD_CAP_BONUS = 4;
const TETHER_BEAM_SEGMENTS = 5;

// Boss / weak-point helpers
const BOSS_MODS_DEFAULT = {
  speed: 1,
  stompCooldown: 1,
  stompWindup: 1,
  bulldozeTick: 1,
  fireRate: 1,
  windup: 1,
  glow: 1,
};
// Projector shield-link tuning
const PROJECTOR_LINK_DEFAULT = 4;
const SHIELD_RING_POOL = 10;
const PROJECTOR_LINK_PRIORITY = {
  brute: 12,
  artillery: 10,
  bulwark: 10,
  hatcher: 9,
  rocketeer: 8,
  shrieker: 8,
  tether: 7,
  tesla: 6,
  splitter: 6,
  minelayer: 6,
  overseer: 6,
  bomber: 6,
  rammer: 5,
  leaper: 5,
  lancer: 5,
  welder: 4,
  trooper: 3,
  scout: 3,
};

// One clearable section covers a district's whole chunk (HARBOR ROW .. THE CORE).
const AREA_SECTION_KEY = 'D';
// Single-body standard hostiles used by the guaranteed live-district pressure fallback.
const LIVE_PRESSURE_SIMPLE = ['trooper', 'scout', 'leaper', 'rammer'];
const LIVE_PRESSURE_ALLOWED = new Set([
  ...LIVE_PRESSURE_SIMPLE,
  'brute',
  'bomber',
  'hornet',
  'tesla',
  'lancer',
  'rocketeer',
  'artillery',
  'bulwark',
]);

// Reused scratch buffer for the jagged tether beam polyline
const _tetherPts = new Float32Array(3 * (TETHER_BEAM_SEGMENTS + 1));

// Reused steering result from _navSteer to avoid per-frame allocations
const _navOut = { x: 0, z: 0, clear: false, hasPath: false };
// Reused scratch state for 3D air avoidance (single-threaded, per-enemy synchronous)
const _airCfg = { r: 1, clear: 1, look: 3, xLim: 64, yMin: 2.8, yMax: 27, zLo: 0, zHi: 0 };
const _airProbe = new THREE.Vector3();
const _airDesired = new THREE.Vector3();
// Dedicated scratch vectors for weak-point / boss FX math
const _wpTmp = new THREE.Vector3();
const _bossTmp = new THREE.Vector3();

// Spawn placement tuning: keep normal spawns on the flanks at stand-off range
// so units never pop in on top of the player or dead ahead in the camera cone.
const SPAWN_MIN_DIST_REGULAR = 24;
const SPAWN_MIN_DIST_BIG = 32;
const SPAWN_RELAXED_MIN_DIST = 16; // tight-space boundary fallback
const SPAWN_IDEAL_DIST_REGULAR = 31;
const SPAWN_IDEAL_DIST_BIG = 40;
const SPAWN_CROWD_RADIUS = 7;
const SPAWN_CROWD_RADIUS_BIG = 11;

// Big-enemy death progression (seconds the wreck stays visible and breaks apart).
const BIG_DEATH_DURATION = {
  giant: 2.45,
  behemoth: 2.55,
  carrier: 1.7,
};
const BIG_DEATH_STAGE_CUTS = [0.18, 0.42, 0.66, 0.86];

const SPAWN_MARKER_GEO = {
  beam: new THREE.CylinderGeometry(0.95, 0.42, 18, 18, 1, true),
  ring: new THREE.RingGeometry(0.9, 1.25, 40),
};
SPAWN_MARKER_GEO.ring.rotateX(-Math.PI / 2);
const SPAWN_MARKER_RING2 = new THREE.RingGeometry(1.8, 2.05, 40);
SPAWN_MARKER_RING2.rotateX(-Math.PI / 2);
// Ground landing telegraph ring for artillery shells.
const SHELL_WARN_GEO = new THREE.RingGeometry(0.92, 1.16, 32);
SHELL_WARN_GEO.rotateX(-Math.PI / 2);
// Expanding ground shock telegraph ring for bulwark pulses.
const BULWARK_PULSE_GEO = new THREE.RingGeometry(0.88, 1.06, 40);
BULWARK_PULSE_GEO.rotateX(-Math.PI / 2);
// Reusable ring geometry for shrieker sonic pulses and the overseer aura.
const PULSE_RING_GEO = new THREE.RingGeometry(0.86, 1.0, 44);
PULSE_RING_GEO.rotateX(-Math.PI / 2);

// ---------------------------------------------------------------------------
// EnemySystem — rogue air drones + ground assault walkers.
// Spawns are slow, finite and telegraphed with a bright marker beam, audio
// alarm and HUD warning. All units are weak alone; their charges wreck the
// city and hurt the player.
// ---------------------------------------------------------------------------
export class EnemySystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;
    this.fx = game.fx;
    this.boosterFx = new BoosterFX(this.scene, this.fx);
    this.audio = game.audio;
    this.player = game.player;
    this.time = 0;
    this.elapsedRun = 0;
    this.rand = mulberry32(31337);
    this.group = new THREE.Group();
    this.group.name = 'enemies';
    this.scene.add(this.group);

    this.enemies = [];
    this.projectiles = [];
    this.pending = [];
    this.mines = [];
    this.nextMineId = 1;
    this.expTargets = [];
    this.spawnTimer = ENEMIES.initialDelay;
    this.spawnCounter = 0;
    this._livePressureCooldown = 0;
    this.nextId = 1;
    this.areas = [];
    this._allCleared = false;
    this._carrierBoltSpec = null;
    this._buildAreas();

    this._buildShared();

    // Shared procedural detail maps for every enemy material (bounded kit).
    this.enemyMaterials = getEnemyMaterialKit();
    this.enemyMaterials.prepareShared(this.mats, this.orbMats);
  }

  _rr(a, b) {
    return a + this.rand() * (b - a);
  }

  _buildShared() {
    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.eyeGeo = new THREE.SphereGeometry(0.115, 12, 10);
    this.podGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12);
    this.podGeo.rotateZ(Math.PI / 2);
    this.cannonGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.56, 10);
    this.cannonGeo.rotateX(Math.PI / 2);
    this.orbGeo = new THREE.SphereGeometry(0.19, 12, 10);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    this.cylGeo.rotateX(Math.PI / 2);
    this.wheelGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.22, 12);
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.lineGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    // proximity mine base disc (axis along Y, sits flat on the street)
    this.mineBaseGeo = new THREE.CylinderGeometry(0.34, 0.44, 0.16, 12);
    // horizontal torus ring shared by tesla coil stacks and leaper spring coils
    this.coilGeo = new THREE.TorusGeometry(0.3, 0.055, 8, 22);
    this.coilGeo.rotateX(Math.PI / 2);
    // additive exhaust cone shared by the carrier's thrusters (axis along +Z, base at -0.6)
    this.thrusterGeo = new THREE.ConeGeometry(0.5, 1.2, 12, 1, true);
    this.thrusterGeo.rotateX(Math.PI / 2);

    // shared additive utility beams (lancer aim line, welder repair beam)
    this.aimMat = new THREE.MeshBasicMaterial({
      color: 0xc070ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.healMat = new THREE.MeshBasicMaterial({
      color: 0x7dffc0,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    // Base colors are lifted slightly so the multiplied detail maps stay
    // readable under night lighting while keeping each material's role/hue.
    this.mats = {
      body: new THREE.MeshStandardMaterial({ color: 0x5a6775, roughness: 0.5, metalness: 0.5 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x47515c, roughness: 0.45, metalness: 0.55 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xc6d0d8, roughness: 0.34, metalness: 0.7 }),
      rotor: new THREE.MeshStandardMaterial({ color: 0x46505a, roughness: 0.5, metalness: 0.35 }),
      armor: new THREE.MeshStandardMaterial({ color: 0x8a98a6, roughness: 0.55, metalness: 0.42 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.85, metalness: 0.05 }),
      glowWhite: new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe2a6, emissiveIntensity: 2.4, roughness: 0.3 }),
    };

    // shared projectile materials per enemy type
    this.orbMats = {};
    this.glowMats = {};
    for (const type of Object.keys(ENEMIES.types)) {
      const spec = ENEMIES.types[type];
      const color = spec.projectileColor;
      this.orbMats[type] = new THREE.MeshStandardMaterial({
        color: 0x240900,
        emissive: color,
        emissiveIntensity: 3.6,
        roughness: 0.3,
        metalness: 0.1,
      });
      this.glowMats[type] = new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      });
    }
  }

  // =========================================================================
  // Construction
  // =========================================================================

  _buildDroneMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const heavy = typeId === 'bomber';
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: heavy ? 0xf05a2c : 0xf2b132,
      roughness: 0.45,
      metalness: 0.28,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: heavy ? 0xff3a1a : 0xff5a22,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, rotor: rotorMat } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // fuselage
    add(tilt, body, heavy ? 0.98 : 0.76, heavy ? 0.46 : 0.34, heavy ? 1.08 : 0.88, 0, 0, 0);
    add(tilt, dark, heavy ? 0.8 : 0.56, 0.1, heavy ? 0.84 : 0.6, 0, heavy ? 0.28 : 0.2, 0.04);
    add(tilt, accentBase, heavy ? 0.86 : 0.58, 0.09, 0.24, 0, heavy ? 0.33 : 0.25, -0.12);
    add(tilt, accentBase, heavy ? 1.02 : 0.8, 0.11, 0.2, 0, 0.02, 0.26);
    add(tilt, accentBase, 0.18, 0.3, 0.72, heavy ? -0.54 : -0.42, 0.0, 0.08);
    add(tilt, accentBase, 0.18, 0.3, 0.72, heavy ? 0.54 : 0.42, 0.0, 0.08);
    add(tilt, accentBase, 0.1, 0.36, 0.32, 0, 0.28, 0.5, 0.35, 0, 0);
    add(tilt, dark, 0.38, 0.2, 0.16, 0, 0.0, -0.47);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.position.set(0, 0.0, -0.56);
    tilt.add(eye);
    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: heavy ? 0xff4a22 : 0xff7a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.62);
    eyeGlow.position.set(0, 0, -0.62);
    tilt.add(eyeGlow);

    for (const cx of heavy ? [-0.22, 0.22] : [0]) {
      const cannon = new THREE.Mesh(this.cannonGeo, dark);
      cannon.position.set(cx, heavy ? -0.34 : -0.27, -0.2);
      cannon.castShadow = true;
      tilt.add(cannon);
      add(tilt, steel, 0.11, 0.11, 0.12, cx, heavy ? -0.34 : -0.27, -0.5);
    }

    const rotors = [];
    const pods = heavy
      ? [
          [-0.62, -0.02, 0.42],
          [0.62, -0.02, 0.42],
          [-0.62, -0.02, -0.28],
          [0.62, -0.02, -0.28],
        ]
      : [
          [-0.56, -0.02, 0.2],
          [0.56, -0.02, 0.2],
        ];
    for (let i = 0; i < pods.length; i++) {
      const [px, py, pz] = pods[i];
      const pod = new THREE.Mesh(this.podGeo, dark);
      pod.position.set(px, py, pz);
      pod.castShadow = true;
      tilt.add(pod);
      const sign = Math.sign(px);
      add(tilt, dark, 0.28, 0.07, 0.12, sign * (heavy ? 0.42 : 0.38), py + 0.02, pz);
      add(tilt, steel, 0.06, 0.2, 0.06, px, py + 0.14, pz);
      const rotor = new THREE.Group();
      rotor.position.set(px, py + 0.27, pz);
      const b1 = new THREE.Mesh(this.unitBox, rotorMat);
      b1.scale.set(0.66, 0.024, 0.085);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(this.unitBox, rotorMat);
      b2.scale.set(0.085, 0.024, 0.66);
      b2.castShadow = true;
      const hub = new THREE.Mesh(this.unitBox, steel);
      hub.scale.set(0.13, 0.07, 0.13);
      rotor.add(b1, b2, hub);
      tilt.add(rotor);
      rotors.push(rotor);
    }

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a3a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.0);
    engineGlow.position.set(0, -0.45, 0.18);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors, legs: [], eyeGlow, engineGlow };
  }

  _buildWalkerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const brute = typeId === 'brute';
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: brute ? 0xe4561f : 0xe6b32f,
      roughness: 0.5,
      metalness: 0.25,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: brute ? 0xff3a1a : 0xffc04a,
      emissiveIntensity: 3.0,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    const legs = [];
    let eyeGlowPos;

    if (!brute) {
      // ---- SAPPER WALKER: bipedal light assault robot (~1.9 m) ----------
      // torso
      add(tilt, body, 0.56, 0.5, 0.42, 0, 0.1, 0);
      add(tilt, armor, 0.66, 0.2, 0.5, 0, 0.28, 0.02);
      add(tilt, accentBase, 0.6, 0.09, 0.44, 0, 0.41, 0.0);
      add(tilt, dark, 0.38, 0.34, 0.2, 0, 0.08, 0.29);
      // head / sensor cluster
      add(tilt, dark, 0.34, 0.24, 0.3, 0, 0.58, -0.05);
      add(tilt, armor, 0.4, 0.08, 0.34, 0, 0.72, -0.02);
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(1.05, 0.72, 0.7);
      eye.position.set(0, 0.6, -0.22);
      tilt.add(eye);
      add(tilt, accentBase, 0.05, 0.3, 0.05, 0.16, 0.86, 0.04, 0, 0, -0.12);
      eyeGlowPos = new THREE.Vector3(0, 0.6, -0.28);
      // shoulder barrel + arms
      add(tilt, armor, 0.24, 0.26, 0.34, -0.42, 0.22, -0.02);
      add(tilt, armor, 0.24, 0.26, 0.34, 0.42, 0.22, -0.02);
      addCyl(tilt, dark, 0.085, 0.75, -0.42, 0.16, -0.38);
      addCyl(tilt, steel, 0.1, 0.14, -0.42, 0.16, -0.7);
      add(tilt, accentBase, 0.14, 0.08, 0.32, -0.42, 0.24, -0.42);
      // forearms with clamps
      add(tilt, dark, 0.16, 0.44, 0.18, 0.45, -0.04, -0.16, 0.35, 0, 0);
      add(tilt, steel, 0.18, 0.16, 0.22, 0.47, -0.24, -0.32);
      add(tilt, dark, 0.16, 0.44, 0.18, -0.45, -0.06, 0.12, -0.3, 0, 0);
      // waist + legs
      add(tilt, dark, 0.36, 0.18, 0.3, 0, -0.2, 0);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.22, -0.24, 0);
        add(leg, armor, 0.2, 0.36, 0.24, 0, -0.17, -0.03);
        add(leg, dark, 0.17, 0.4, 0.2, 0, -0.54, 0.02);
        add(leg, steel, 0.24, 0.12, 0.38, 0, -0.8, -0.08);
        add(leg, accentBase, 0.21, 0.07, 0.24, 0, -0.37, 0.07);
        add(leg, tire, 0.26, 0.14, 0.42, 0, -0.87, -0.08);
        tilt.add(leg);
        legs.push(leg);
      }
      // back power pack vent
      add(tilt, accentBase, 0.3, 0.22, 0.12, 0, 0.3, 0.28);
    } else {
      // ---- SIEGE WALKER: four-legged heavy gun platform (~2.9 m) -------
      // main armoured hull
      add(tilt, body, 1.1, 0.52, 0.98, 0, 0.22, 0);
      add(tilt, armor, 1.25, 0.24, 0.86, 0, 0.5, 0.04);
      add(tilt, accentBase, 0.9, 0.1, 0.7, 0, 0.65, 0.02);
      add(tilt, dark, 1.15, 0.22, 0.5, 0, 0.08, 0.52);
      add(tilt, accentBase, 0.28, 0.4, 0.9, -0.62, 0.28, 0.02);
      add(tilt, accentBase, 0.28, 0.4, 0.9, 0.62, 0.28, 0.02);
      // front sensor slit with twin eyes
      add(tilt, dark, 0.72, 0.28, 0.26, 0, 0.38, -0.5);
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
        eye.scale.set(1.7, 0.85, 0.8);
        eye.position.set(sx * 0.22, 0.4, -0.61);
        tilt.add(eye);
      }
      eyeGlowPos = new THREE.Vector3(0, 0.4, -0.66);
      // turret + huge cannon
      add(tilt, armor, 0.66, 0.34, 0.62, 0, 0.76, 0.14);
      addCyl(tilt, dark, 0.18, 1.25, 0, 0.79, -0.56);
      addCyl(tilt, steel, 0.23, 0.16, 0, 0.79, -1.12);
      addCyl(tilt, accentBase, 0.2, 0.22, 0, 0.79, -0.46);
      add(tilt, accentBase, 0.5, 0.08, 0.34, 0, 0.96, 0.16);
      // rear exhaust stacks
      for (const sx of [-1, 1]) add(tilt, dark, 0.16, 0.5, 0.16, sx * 0.34, 0.86, 0.56);
      // four legs
      const hipDefs = [
        [-0.58, -0.1, -0.34],
        [0.58, -0.1, -0.34],
        [-0.58, -0.1, 0.38],
        [0.58, -0.1, 0.38],
      ];
      for (let i = 0; i < 4; i++) {
        const [hx, hy, hz] = hipDefs[i];
        const leg = new THREE.Group();
        leg.position.set(hx, hy, hz);
        const s = Math.sign(hx);
        add(leg, armor, 0.34, 0.3, 0.44, s * 0.16, -0.06, 0, 0, 0, -s * 0.35);
        add(leg, dark, 0.26, 0.72, 0.3, s * 0.36, -0.42, 0, 0, 0, -s * 0.22);
        add(leg, steel, 0.4, 0.16, 0.62, s * 0.46, -0.86, -0.06);
        add(leg, tire, 0.46, 0.22, 0.7, s * 0.47, -1.0, -0.06);
        add(leg, accentBase, 0.2, 0.16, 0.34, s * 0.3, -0.3, -0.16);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: brute ? 0xff4a22 : 0xffd25a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(brute ? 1.1 : 0.6);
    eyeGlow.position.copy(eyeGlowPos);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: brute ? 0xff6a2a : 0xffc04a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(brute ? 1.3 : 0.7);
    engineGlow.position.set(0, brute ? 0.95 : 0.35, brute ? 0.7 : 0.36);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, eyeGlow, engineGlow };
  }

  _buildRammerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xb8461e,
      roughness: 0.5,
      metalness: 0.38,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: 0xff5a22,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- RAMMER: low armoured wedge buggy on four wheels (~1.3 m) -----
    // Root sits at centerH (0.72 m): local ground is y = -0.72.
    add(tilt, body, 0.86, 0.3, 1.22, 0, -0.06, 0.02);
    add(tilt, dark, 0.7, 0.12, 1.08, 0, -0.24, 0.02);
    add(tilt, armor, 0.72, 0.24, 0.78, 0, 0.17, 0.16);
    add(tilt, accentBase, 0.6, 0.06, 0.5, 0, 0.32, 0.16);
    add(tilt, armor, 0.8, 0.2, 0.52, 0, 0.06, -0.44, -0.3, 0, 0);
    add(tilt, steel, 1.02, 0.24, 0.14, 0, -0.22, -0.78);
    add(tilt, accentBase, 0.1, 0.34, 0.86, -0.48, -0.04, 0.02);
    add(tilt, accentBase, 0.1, 0.34, 0.86, 0.48, -0.04, 0.02);
    add(tilt, dark, 0.64, 0.24, 0.28, 0, 0.02, 0.62);
    add(tilt, dark, 0.1, 0.36, 0.1, -0.22, 0.3, 0.58);
    add(tilt, dark, 0.1, 0.36, 0.1, 0.22, 0.3, 0.58);
    add(tilt, accentBase, 0.08, 0.22, 0.08, 0, 0.43, 0.46);
    // front plow spikes
    for (const sx of [-0.36, -0.18, 0, 0.18, 0.36]) {
      add(tilt, steel, 0.07, 0.07, 0.22, sx, -0.22, -0.84, -0.2, 0, 0);
    }
    // visor housing + glowing eyes
    add(tilt, dark, 0.6, 0.18, 0.18, 0, 0.2, -0.55);
    add(tilt, eyeMat, 0.34, 0.045, 0.04, 0, 0.2, -0.66);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(0.8, 0.55, 0.5);
      eye.position.set(sx * 0.17, 0.2, -0.65);
      tilt.add(eye);
    }

    const wheels = [];
    for (const wz of [-0.42, 0.44]) {
      for (const sx of [-0.56, 0.56]) {
        const wheel = new THREE.Mesh(this.wheelGeo, tire);
        wheel.position.set(sx, -0.44, wz);
        wheel.castShadow = true;
        tilt.add(wheel);
        wheels.push(wheel);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff5a22,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.85);
    eyeGlow.position.set(0, 0.2, -0.7);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff6a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.8);
    engineGlow.position.set(0, 0.04, 0.78);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels,
      eyeGlow,
      engineGlow,
    };
  }

  _buildCritterMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x9ed94a,
      roughness: 0.55,
      metalness: 0.22,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0a2a12,
      emissive: 0x9dffcf,
      emissiveIntensity: 2.9,
      roughness: 0.3,
    });
    const { body, dark, steel, armor } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- CRITTER: fast six-legged beetle/spider bot (~0.6 m tall) -------
    // Root sits at centerH (0.31 m): local ground is y = -0.31.
    add(tilt, armor, 0.4, 0.17, 0.5, 0, 0.07, 0.03);
    add(tilt, body, 0.32, 0.1, 0.38, 0, 0.15, 0.05);
    add(tilt, accentBase, 0.16, 0.055, 0.3, 0, 0.21, 0.06);
    add(tilt, dark, 0.26, 0.08, 0.36, 0, -0.02, 0.02);
    add(tilt, dark, 0.28, 0.14, 0.2, 0, 0.03, -0.26);
    add(tilt, accentBase, 0.05, 0.05, 0.15, -0.09, -0.04, -0.36, 0.2, 0, 0);
    add(tilt, accentBase, 0.05, 0.05, 0.15, 0.09, -0.04, -0.36, 0.2, 0, 0);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(0.55, 0.5, 0.5);
      eye.position.set(sx * 0.095, 0.06, -0.36);
      tilt.add(eye);
    }

    const legs = [];
    for (const hz of [-0.18, 0, 0.18]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.16, 0.02, hz);
        add(leg, dark, 0.26, 0.06, 0.07, sx * 0.13, 0.03, 0, 0, 0, sx * -0.42);
        add(leg, sx > 0 ? steel : armor, 0.065, 0.32, 0.065, sx * 0.26, -0.15, 0, 0, 0, sx * 0.2);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9dffcf,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.44);
    eyeGlow.position.set(0, 0.08, -0.4);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xa8ff5a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.32);
    engineGlow.position.set(0, 0.05, 0.34);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs,
      wheels: [],
      eyeGlow,
      engineGlow,
    };
  }

  _buildLancerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x6f5bd8,
      roughness: 0.42,
      metalness: 0.48,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x140a2e,
      emissive: 0xc0a8ff,
      emissiveIntensity: 3.4,
      roughness: 0.26,
    });
    const { body, dark, steel } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- LANCER: sleek rail-sniper drone with a 1.6 m accelerator barrel ---
    // fuselage (forward is -Z)
    add(tilt, body, 0.66, 0.28, 1.18, 0, 0.04, 0.12);
    add(tilt, dark, 0.48, 0.1, 0.98, 0, -0.11, 0.14);
    add(tilt, accentBase, 0.34, 0.12, 0.86, 0, 0.2, 0.16);
    add(tilt, accentBase, 0.52, 0.07, 0.24, 0, 0.07, -0.5);
    add(tilt, dark, 0.34, 0.16, 0.36, 0, 0.04, -0.66);

    // long rail barrel: twin accelerator rails + housing
    addCyl(tilt, dark, 0.085, 0.62, 0, -0.1, -0.34);
    add(tilt, steel, 0.055, 0.075, 1.55, -0.09, -0.12, -0.92);
    add(tilt, steel, 0.055, 0.075, 1.55, 0.09, -0.12, -0.92);
    add(tilt, dark, 0.28, 0.11, 0.14, 0, -0.12, -1.7);
    add(tilt, accentBase, 0.2, 0.06, 0.1, 0, -0.04, -1.7);
    for (const rz of [-0.45, -1.15]) {
      add(tilt, steel, 0.26, 0.05, 0.08, 0, -0.12, rz);
    }

    // swept fins and wings
    for (const sx of [-1, 1]) {
      add(tilt, accentBase, 0.78, 0.06, 0.36, sx * 0.57, 0.05, 0.26, 0, -sx * 0.38, 0);
      add(tilt, dark, 0.56, 0.05, 0.18, sx * 0.62, 0.13, 0.36, 0, -sx * 0.38, 0);
      add(tilt, dark, 0.11, 0.08, 0.46, sx * 0.94, 0.05, 0.44, 0, -sx * 0.38, 0);
      add(tilt, accentBase, 0.06, 0.42, 0.44, sx * 0.26, 0.3, 0.52, 0.25, 0, -sx * 0.16);
      addCyl(tilt, dark, 0.09, 0.34, sx * 0.2, 0.05, 0.78);
      addCyl(tilt, steel, 0.065, 0.12, sx * 0.2, 0.05, 0.98);
    }

    // single violet sensor eye
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(1.1, 0.8, 0.7);
    eye.position.set(0, 0.08, -0.72);
    tilt.add(eye);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xc0a8ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.72);
    eyeGlow.position.set(0, 0.08, -0.78);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9c7bff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.95);
    engineGlow.position.set(0, 0.05, 0.92);
    tilt.add(engineGlow);

    const aimLine = new THREE.Mesh(this.lineGeo, this.aimMat);
    aimLine.visible = false;
    aimLine.frustumCulled = false;
    root.add(aimLine);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
      aimLine,
    };
  }

  _buildHornetMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd93f8f,
      roughness: 0.44,
      metalness: 0.32,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x260614,
      emissive: 0xff4a9a,
      emissiveIntensity: 3.3,
      roughness: 0.28,
    });
    const { body, dark, steel } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- HORNET: small wasp-like kamikaze diver (~0.8 m) --------------
    add(tilt, dark, 0.32, 0.24, 0.52, 0, 0.02, 0.04);
    add(tilt, accentBase, 0.22, 0.1, 0.36, 0, 0.17, 0.08);
    add(tilt, body, 0.38, 0.28, 0.28, 0, 0.04, -0.18);
    add(tilt, accentBase, 0.3, 0.07, 0.1, 0, 0.02, 0.16);
    add(tilt, accentBase, 0.24, 0.06, 0.08, 0, 0.02, 0.3);
    add(tilt, dark, 0.24, 0.18, 0.18, 0, 0.02, -0.36);
    // forward stinger / lance
    add(tilt, steel, 0.07, 0.07, 0.36, 0, 0.0, -0.57);
    add(tilt, eyeMat, 0.09, 0.09, 0.16, 0, 0.0, -0.77);
    // sensor eyes
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(0.5, 0.45, 0.45);
      eye.position.set(sx * 0.08, 0.08, -0.44);
      tilt.add(eye);
    }

    // four angular flapping wings
    const wings = [];
    const wingDefs = [
      [-1, -0.04, 0],
      [1, -0.04, 1],
      [-1, 0.22, 2],
      [1, 0.22, 3],
    ];
    for (let i = 0; i < wingDefs.length; i++) {
      const [sx, wz, idx] = wingDefs[i];
      const wing = new THREE.Group();
      wing.position.set(sx * 0.15, 0.14, wz);
      wing.userData.side = sx;
      wing.userData.index = idx;
      add(wing, accentBase, 0.5, 0.035, 0.22, sx * 0.25, 0, 0, 0, -sx * 0.28, 0);
      add(wing, dark, 0.2, 0.04, 0.15, sx * 0.44, 0, 0.02, 0, -sx * 0.28, 0);
      tilt.add(wing);
      wings.push(wing);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff4a9a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.52);
    eyeGlow.position.set(0, 0.01, -0.56);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff5aa8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.62);
    engineGlow.position.set(0, 0.03, 0.4);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      wings,
      eyeGlow,
      engineGlow,
    };
  }

  _buildWelderMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xe6fff2,
      roughness: 0.4,
      metalness: 0.26,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x052a17,
      emissive: 0x6dffb0,
      emissiveIntensity: 3.1,
      roughness: 0.28,
    });
    const { dark, steel, rotor: rotorMat } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRound = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- WELDER: rounded green/white repair drone --------------------
    addRound(tilt, accentBase, 3.1, 2.0, 3.3, 0, 0.02, 0.02);
    add(tilt, dark, 0.46, 0.14, 0.54, 0, -0.22, 0.02);
    add(tilt, dark, 0.36, 0.16, 0.14, 0, 0.02, -0.5);
    add(tilt, eyeMat, 0.46, 0.035, 0.12, 0, 0.19, -0.12);
    add(tilt, accentBase, 0.5, 0.08, 0.62, 0, -0.03, 0.04);

    // front sensor eye
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(0.9, 0.7, 0.6);
    eye.position.set(0, 0.1, -0.5);
    tilt.add(eye);

    // twin hover rotor pods
    const rotors = [];
    for (const sx of [-1, 1]) {
      const px = sx * 0.58;
      const pod = new THREE.Mesh(this.podGeo, dark);
      pod.position.set(px, 0.02, 0.04);
      pod.castShadow = true;
      tilt.add(pod);
      add(tilt, dark, 0.32, 0.08, 0.13, sx * 0.42, 0.04, 0.04);
      add(tilt, eyeMat, 0.13, 0.03, 0.13, px, -0.1, 0.04);
      add(tilt, steel, 0.06, 0.2, 0.06, px, 0.16, 0.04);
      const rotor = new THREE.Group();
      rotor.position.set(px, 0.28, 0.04);
      const b1 = new THREE.Mesh(this.unitBox, rotorMat);
      b1.scale.set(0.62, 0.024, 0.08);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(this.unitBox, rotorMat);
      b2.scale.set(0.08, 0.024, 0.62);
      b2.castShadow = true;
      const hub = new THREE.Mesh(this.unitBox, steel);
      hub.scale.set(0.12, 0.07, 0.12);
      rotor.add(b1, b2, hub);
      tilt.add(rotor);
      rotors.push(rotor);
    }

    // repair arm + emitter head
    add(tilt, dark, 0.12, 0.12, 0.44, 0, -0.2, -0.44);
    add(tilt, steel, 0.22, 0.22, 0.08, 0, -0.26, -0.58);
    add(tilt, eyeMat, 0.18, 0.18, 0.18, 0, -0.26, -0.68);
    for (const sx of [-1, 1]) {
      add(tilt, steel, 0.05, 0.2, 0.2, sx * 0.14, -0.26, -0.64);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x8dffc4,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.66);
    eyeGlow.position.set(0, -0.24, -0.72);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9cffd0,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.78);
    engineGlow.position.set(0, 0.02, 0.62);
    tilt.add(engineGlow);

    const healBeam = new THREE.Mesh(this.lineGeo, this.healMat);
    healBeam.visible = false;
    healBeam.frustumCulled = false;
    root.add(healBeam);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors,
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
      healBeam,
    };
  }

  _buildArtilleryMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd9962e,
      roughness: 0.52,
      metalness: 0.38,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1500,
      emissive: 0xffa62e,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    // geometry is authored relative to centerH; lift compensates root scale so
    // the tracks sit exactly on the ground at gy + centerH.
    const lift = new THREE.Group();
    lift.position.y = spec.centerH * (1 - 1 / (spec.scale || 1));
    root.add(lift);
    const tilt = new THREE.Group();
    lift.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- THUMPER MORTAR: tracked mortar carrier (~1.6 m) ----------------
    // Root sits at centerH (1.12 m): local ground is y = -1.12.
    // armoured hull + glacis
    add(tilt, armor, 1.08, 0.34, 1.34, 0, -0.68, 0.02);
    add(tilt, body, 0.92, 0.22, 1.14, 0, -0.44, 0.04);
    add(tilt, accentBase, 0.98, 0.09, 0.7, 0, -0.32, 0.12);
    add(tilt, dark, 0.86, 0.24, 0.36, 0, -0.66, -0.72, 0.32, 0, 0);
    add(tilt, steel, 0.98, 0.1, 0.16, 0, -0.84, -0.84);
    // front sensor housing + amber eye slit
    add(tilt, dark, 0.34, 0.18, 0.2, 0, -0.42, -0.68);
    add(tilt, eyeMat, 0.22, 0.05, 0.04, 0, -0.42, -0.79);
    // side track pods
    for (const sx of [-1, 1]) {
      add(tilt, dark, 0.24, 0.4, 1.44, sx * 0.58, -0.86, 0.02);
      add(tilt, accentBase, 0.26, 0.09, 1.22, sx * 0.58, -0.62, 0.02);
      add(tilt, steel, 0.26, 0.12, 1.5, sx * 0.58, -1.06, 0.02);
    }
    const wheels = [];
    for (const wz of [-0.42, 0.42]) {
      for (const sx of [-0.6, 0.6]) {
        const wheel = new THREE.Mesh(this.wheelGeo, tire);
        wheel.position.set(sx, -0.86, wz);
        wheel.castShadow = true;
        tilt.add(wheel);
        wheels.push(wheel);
      }
    }
    // turret ring + angled mortar tube pointing up/forward
    addCyl(tilt, armor, 0.38, 0.22, 0, -0.26, -0.02, -Math.PI / 2, 0, 0);
    add(tilt, dark, 0.5, 0.16, 0.56, 0, -0.16, -0.08);
    addCyl(tilt, dark, 0.17, 0.72, 0, -0.08, -0.16, -2.15, 0, 0);
    addCyl(tilt, steel, 0.2, 0.14, 0, 0.25, -0.38, -2.15, 0, 0);
    addCyl(tilt, accentBase, 0.19, 0.3, 0, 0.02, -0.24, -2.15, 0, 0);
    // rear exhaust + ammo rack
    add(tilt, dark, 0.5, 0.28, 0.2, 0, -0.5, 0.66);
    add(tilt, accentBase, 0.1, 0.32, 0.1, -0.3, -0.42, 0.62);
    add(tilt, accentBase, 0.1, 0.32, 0.1, 0.3, -0.42, 0.62);

    // hydraulic stabilizer legs (plant while winding up the mortar)
    const legs = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-0.38, 0.38]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.52, -0.62, sz);
        leg.userData.side = sx;
        leg.userData.baseY = -0.62;
        add(leg, steel, 0.28, 0.08, 0.12, sx * 0.12, -0.02, 0, 0, 0, sx * 0.45);
        add(leg, dark, 0.09, 0.34, 0.09, sx * 0.28, -0.2, 0, 0, 0, sx * -0.22);
        add(leg, tire, 0.22, 0.09, 0.26, sx * 0.38, -0.46, 0);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffb03a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.7);
    eyeGlow.position.set(0, -0.42, -0.84);
    tilt.add(eyeGlow);

    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffa62e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(0.5);
    muzzleGlow.position.set(0, 0.25, -0.4);
    tilt.add(muzzleGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.85);
    engineGlow.position.set(0, -0.34, 0.76);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs,
      wheels,
      eyeGlow,
      engineGlow,
      muzzleGlow,
    };
  }

  _buildBulwarkMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x2f6f86,
      roughness: 0.46,
      metalness: 0.5,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x04222c,
      emissive: 0x54e6ff,
      emissiveIntensity: 3.2,
      roughness: 0.26,
    });
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x54e6ff,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x54e6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    // geometry is authored relative to centerH; lift compensates root scale so
    // the tracks sit exactly on the ground at gy + centerH.
    const lift = new THREE.Group();
    lift.position.y = spec.centerH * (1 - 1 / (spec.scale || 1));
    root.add(lift);
    const tilt = new THREE.Group();
    lift.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- BULWARK CARRIER: heavy shield walker (~2.2 m tall) -------------
    // Root sits at centerH (1.05 m): local ground is y = -1.05.
    add(tilt, body, 1.1, 0.42, 1.42, 0, -0.62, 0.02);
    add(tilt, armor, 1.24, 0.24, 1.18, 0, -0.32, 0.06);
    add(tilt, accentBase, 1.32, 0.14, 0.94, 0, -0.16, 0.08);
    add(tilt, dark, 0.86, 0.34, 0.9, 0, -0.02, 0.12);
    // armored prow + head housing with cyan eye slit
    add(tilt, armor, 0.66, 0.3, 0.44, 0, 0.26, -0.42);
    add(tilt, dark, 0.52, 0.2, 0.22, 0, 0.34, -0.6);
    add(tilt, eyeMat, 0.4, 0.07, 0.05, 0, 0.36, -0.715);
    // rear twin power pylons with glowing bands
    for (const sx of [-1, 1]) {
      addCyl(tilt, dark, 0.16, 0.78, sx * 0.46, 0.24, 0.62, -Math.PI / 2, 0, 0);
      add(tilt, accentBase, 0.3, 0.1, 0.3, sx * 0.46, 0.58, 0.62);
      add(tilt, eyeMat, 0.24, 0.08, 0.24, sx * 0.46, 0.46, 0.62);
      add(tilt, eyeMat, 0.2, 0.07, 0.2, sx * 0.46, 0.14, 0.62);
    }
    // side track pods + road wheels
    for (const sx of [-1, 1]) {
      add(tilt, dark, 0.28, 0.56, 1.46, sx * 0.6, -0.78, 0.02);
      add(tilt, accentBase, 0.3, 0.12, 1.3, sx * 0.6, -0.52, 0.02);
      add(tilt, steel, 0.3, 0.14, 1.5, sx * 0.6, -0.98, 0.02);
    }
    const wheels = [];
    for (const wz of [-0.46, 0.46]) {
      for (const sx of [-0.62, 0.62]) {
        const wheel = new THREE.Mesh(this.wheelGeo, tire);
        wheel.position.set(sx, -0.82, wz);
        wheel.scale.set(1.05, 1.05, 1.05);
        wheel.castShadow = true;
        tilt.add(wheel);
        wheels.push(wheel);
      }
    }
    // front-facing translucent energy shield panel (forward is -Z)
    const shield = new THREE.Group();
    const panel = new THREE.Mesh(this.unitBox, shieldMat);
    panel.scale.set(1.58, 1.56, 0.07);
    panel.position.set(0, -0.04, -0.82);
    shield.add(panel);
    const ribA = new THREE.Mesh(this.unitBox, shieldMat);
    ribA.scale.set(1.62, 0.06, 0.09);
    ribA.position.set(0, 0.42, -0.83);
    shield.add(ribA);
    const ribB = new THREE.Mesh(this.unitBox, shieldMat);
    ribB.scale.set(1.62, 0.06, 0.09);
    ribB.position.set(0, -0.42, -0.83);
    shield.add(ribB);
    tilt.add(shield);

    // ground pulse telegraph ring, pinned to ground level (hidden until windup)
    const pulseRing = new THREE.Mesh(BULWARK_PULSE_GEO, pulseRingMat);
    pulseRing.position.y = (0.07 - spec.centerH) / (spec.scale || 1);
    pulseRing.visible = false;
    pulseRing.renderOrder = 4;
    pulseRing.frustumCulled = false;
    root.add(pulseRing);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x54e6ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.78);
    eyeGlow.position.set(0, 0.36, -0.74);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x54e6ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.05);
    engineGlow.position.set(0, 0.1, 0.84);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels,
      eyeGlow,
      engineGlow,
      shield,
      shieldMat,
      pulseRing,
      pulseRingMat,
    };
  }

  _buildGnatMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xffd83a,
      roughness: 0.5,
      metalness: 0.2,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0303,
      emissive: 0xff3a2a,
      emissiveIntensity: 3.4,
      roughness: 0.3,
    });
    const { dark } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- GNAT: tiny yellow/black striped wasp-drone (~0.4 m) ----------
    add(tilt, dark, 0.26, 0.2, 0.3, 0, 0, 0.02);
    add(tilt, accentBase, 0.22, 0.18, 0.3, 0, -0.01, 0.28);
    add(tilt, dark, 0.235, 0.19, 0.08, 0, -0.01, 0.22);
    add(tilt, dark, 0.21, 0.17, 0.07, 0, -0.01, 0.36);
    add(tilt, accentBase, 0.2, 0.15, 0.16, 0, 0.02, -0.18);
    add(tilt, dark, 0.1, 0.1, 0.12, 0, -0.03, -0.28);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(0.42, 0.42, 0.5);
    eye.position.set(0, 0.04, -0.27);
    tilt.add(eye);

    // two fast-flapping translucent-yellow wings
    const wings = [];
    for (const sx of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(sx * 0.12, 0.13, 0.0);
      wing.userData.side = sx;
      wing.userData.index = sx > 0 ? 1 : 0;
      add(wing, accentBase, 0.4, 0.03, 0.17, sx * 0.2, 0, 0, 0, -sx * 0.22, 0);
      tilt.add(wing);
      wings.push(wing);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff4a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.34);
    eyeGlow.position.set(0, 0.04, -0.32);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffe24a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.46);
    engineGlow.position.set(0, -0.02, 0.48);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      wings,
      eyeGlow,
      engineGlow,
    };
  }

  _buildHatcherMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x6fa83a,
      roughness: 0.52,
      metalness: 0.32,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    // shared by eye and brood sacs so both pulse with the hatcher's glow state
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0b2a08,
      emissive: 0x9bff5a,
      emissiveIntensity: 3.1,
      roughness: 0.28,
    });
    const { body, dark, steel, armor } = this.mats;

    // geometry is authored relative to centerH; lift compensates root scale so
    // the feet sit exactly on the ground at gy + centerH.
    const lift = new THREE.Group();
    lift.position.y = spec.centerH * (1 - 1 / (spec.scale || 1));
    root.add(lift);
    const tilt = new THREE.Group();
    lift.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRound = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- HATCHER: bloated brood carrier (~1.7 m tall) ------------------
    // Root sits at centerH (1.0 m): local ground is y = -1.0.
    addRound(tilt, body, 3.3, 2.25, 3.7, 0, -0.14, 0.04);
    add(tilt, armor, 1.12, 0.3, 1.32, 0, 0.16, 0.02);
    add(tilt, armor, 0.94, 0.34, 0.9, 0, -0.08, 0.1);
    add(tilt, accentBase, 1.18, 0.11, 0.5, 0, 0.22, -0.06);
    add(tilt, dark, 0.94, 0.42, 0.42, 0, -0.34, 0.24);
    // side skirts / armor plating
    for (const sx of [-1, 1]) {
      add(tilt, accentBase, 0.14, 0.36, 0.98, sx * 0.68, -0.22, 0.04, 0, 0, sx * -0.12);
      add(tilt, dark, 0.2, 0.28, 0.6, sx * 0.7, -0.56, 0.12);
      add(tilt, steel, 0.22, 0.1, 0.72, sx * 0.7, -0.72, 0.12);
    }
    // glowing green brood sacs / egg pods clustered on the back
    const sacDefs = [
      [0, 0.36, 0.22, 2.2, 1.9, 2.2],
      [-0.4, 0.3, 0.44, 1.75, 1.6, 1.8],
      [0.4, 0.3, 0.44, 1.75, 1.6, 1.8],
      [-0.26, 0.28, 0.68, 1.5, 1.35, 1.5],
      [0.26, 0.28, 0.68, 1.5, 1.35, 1.5],
    ];
    for (let i = 0; i < sacDefs.length; i++) {
      const s = sacDefs[i];
      addRound(tilt, eyeMat, s[3], s[4], s[5], s[0], s[1], s[2]);
    }
    // rear vent housing with green glow
    add(tilt, dark, 0.72, 0.3, 0.16, 0, -0.2, 0.86);
    add(tilt, eyeMat, 0.54, 0.09, 0.05, 0, -0.2, 0.95);
    // small head with single eye (forward is -Z)
    add(tilt, dark, 0.4, 0.3, 0.34, 0, 0.04, -0.8);
    add(tilt, armor, 0.52, 0.1, 0.42, 0, 0.22, -0.76);
    add(tilt, accentBase, 0.46, 0.08, 0.2, 0, -0.1, -0.78);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(1.05, 0.8, 0.7);
    eye.position.set(0, 0.04, -0.97);
    tilt.add(eye);

    // squat multi-jointed carrier legs
    const legs = [];
    const hipDefs = [
      [-0.62, -0.36, -0.42],
      [0.62, -0.36, -0.42],
      [-0.62, -0.36, 0.48],
      [0.62, -0.36, 0.48],
    ];
    for (let i = 0; i < hipDefs.length; i++) {
      const [hx, hy, hz] = hipDefs[i];
      const leg = new THREE.Group();
      leg.position.set(hx, hy, hz);
      const s = Math.sign(hx);
      add(leg, armor, 0.34, 0.32, 0.42, s * 0.08, -0.1, 0, 0, 0, s * -0.18);
      add(leg, dark, 0.24, 0.34, 0.28, s * 0.17, -0.36, 0);
      add(leg, steel, 0.38, 0.12, 0.5, s * 0.19, -0.56, -0.03);
      add(leg, accentBase, 0.28, 0.07, 0.34, s * 0.12, -0.2, -0.05);
      tilt.add(leg);
      legs.push(leg);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9bff5a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.72);
    eyeGlow.position.set(0, 0.04, -1.03);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9bff5a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.95);
    engineGlow.position.set(0, -0.18, 0.98);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, wheels: [], eyeGlow, engineGlow };
  }

  _buildLeaperMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd9652a,
      roughness: 0.46,
      metalness: 0.4,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1004,
      emissive: 0xff8a4a,
      emissiveIntensity: 3.2,
      roughness: 0.28,
    });
    const { body, dark, steel, armor } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- LEAPER: fast kangaroo/quadruped spring robot (~1.0 m tall) ----
    // Root sits at centerH (0.6 m): local ground is y = -0.6.
    add(tilt, body, 0.46, 0.3, 0.84, 0, -0.02, 0.02);
    add(tilt, armor, 0.5, 0.13, 0.62, 0, 0.13, 0.08);
    add(tilt, accentBase, 0.36, 0.07, 0.5, 0, 0.21, 0.06);
    add(tilt, armor, 0.5, 0.22, 0.38, 0, -0.05, -0.4, -0.14, 0, 0);
    add(tilt, accentBase, 0.16, 0.12, 0.32, 0, 0.12, 0.5, 0.18, 0, 0);
    add(tilt, dark, 0.34, 0.16, 0.22, 0, 0.02, -0.58);
    add(tilt, steel, 0.55, 0.06, 0.12, 0, -0.14, -0.62);
    // orange sensor eye
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(0.95, 0.72, 0.62);
    eye.position.set(0, 0.04, -0.68);
    tilt.add(eye);

    // folded spring legs: compact front pair, taller coiled hind pair
    const legs = [];
    const legDefs = [
      [-0.27, -0.17, -0.3, false],
      [0.27, -0.17, -0.3, false],
      [-0.34, -0.04, 0.34, true],
      [0.34, -0.04, 0.34, true],
    ];
    for (let i = 0; i < legDefs.length; i++) {
      const [lx, ly, lz, hind] = legDefs[i];
      const leg = new THREE.Group();
      leg.position.set(lx, ly, lz);
      leg.userData.hind = hind;
      const s = Math.sign(lx);
      if (hind) {
        // bent thigh + stacked spring coils + long foot
        add(leg, armor, 0.16, 0.34, 0.2, s * 0.08, -0.14, 0.02, -0.42, 0, s * -0.22);
        add(leg, accentBase, 0.13, 0.12, 0.16, s * 0.13, -0.28, 0.14);
        addRing(leg, steel, 0.24, 0.24, 0.24, s * 0.11, -0.3, 0.12);
        addRing(leg, steel, 0.21, 0.21, 0.21, s * 0.11, -0.37, 0.1);
        addRing(leg, steel, 0.24, 0.24, 0.24, s * 0.1, -0.44, 0.08);
        add(leg, dark, 0.11, 0.22, 0.12, s * 0.09, -0.44, 0.06, 0.2, 0, 0);
        add(leg, steel, 0.18, 0.09, 0.42, s * 0.08, -0.52, -0.02);
      } else {
        // compact front leg with short spring
        add(leg, armor, 0.14, 0.28, 0.17, s * 0.06, -0.1, -0.02, 0.24, 0, s * -0.18);
        addRing(leg, steel, 0.19, 0.19, 0.19, s * 0.08, -0.23, -0.05);
        addRing(leg, steel, 0.17, 0.17, 0.17, s * 0.07, -0.29, -0.05);
        add(leg, dark, 0.1, 0.16, 0.11, s * 0.06, -0.32, -0.05);
        add(leg, steel, 0.16, 0.08, 0.34, s * 0.05, -0.39, -0.09);
      }
      tilt.add(leg);
      legs.push(leg);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a4a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.6);
    eyeGlow.position.set(0, 0.04, -0.74);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a4a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.68);
    engineGlow.position.set(0, 0.06, 0.66);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, wheels: [], eyeGlow, engineGlow };
  }

  _buildTeslaMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x3f97ab,
      roughness: 0.42,
      metalness: 0.52,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    // shared by coil rings, capacitor core and antenna tips so charge ramps all glow
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x04262e,
      emissive: 0x7fe8ff,
      emissiveIntensity: 3.4,
      roughness: 0.26,
    });
    const { body, dark, steel } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, scale, y) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.set(scale, scale, scale);
      m.position.y = y;
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- TESLA: coil-stack zap drone (~1.5 m) --------------------------
    // central spine + capacitor core sphere
    add(tilt, dark, 0.3, 0.9, 0.3, 0, 0, 0);
    add(tilt, body, 0.42, 0.2, 0.42, 0, -0.36, 0);
    const core = new THREE.Mesh(this.orbGeo, eyeMat);
    core.scale.set(2.05, 2.05, 2.05);
    core.position.set(0, 0.02, 0);
    core.castShadow = true;
    tilt.add(core);
    // stacked glowing cyan coil rings
    addRing(tilt, accentBase, 1.38, -0.34);
    addRing(tilt, eyeMat, 1.5, -0.16);
    addRing(tilt, eyeMat, 1.5, 0.2);
    addRing(tilt, accentBase, 1.3, 0.38);
    add(tilt, dark, 0.56, 0.06, 0.56, 0, -0.24, 0);
    add(tilt, dark, 0.56, 0.06, 0.56, 0, 0.29, 0);

    // four diagonal hover thruster arms with glowing nozzles
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = Math.PI * 0.25 + i * Math.PI * 0.5;
      add(arm, accentBase, 0.56, 0.09, 0.16, 0.54, -0.02, 0);
      add(arm, dark, 0.2, 0.2, 0.2, 0.8, -0.02, 0);
      add(arm, steel, 0.1, 0.12, 0.1, 0.62, -0.1, 0);
      add(arm, eyeMat, 0.14, 0.05, 0.14, 0.8, -0.13, 0);
      tilt.add(arm);
    }

    // antenna prongs on top with glowing tips
    add(tilt, steel, 0.055, 0.46, 0.055, -0.15, 0.64, 0, 0, 0, 0.24);
    add(tilt, steel, 0.055, 0.46, 0.055, 0.15, 0.64, 0, 0, 0, -0.24);
    add(tilt, steel, 0.05, 0.56, 0.05, 0, 0.7, 0);
    const tipL = new THREE.Mesh(this.orbGeo, eyeMat);
    tipL.scale.setScalar(0.46);
    tipL.position.set(-0.21, 0.86, 0);
    tilt.add(tipL);
    const tipR = new THREE.Mesh(this.orbGeo, eyeMat);
    tipR.scale.setScalar(0.46);
    tipR.position.set(0.21, 0.86, 0);
    tilt.add(tipR);
    const tipC = new THREE.Mesh(this.orbGeo, eyeMat);
    tipC.scale.setScalar(0.5);
    tipC.position.set(0, 0.98, 0);
    tilt.add(tipC);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x7fe8ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.95);
    eyeGlow.position.set(0, 0.04, 0);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x7fe8ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.1);
    engineGlow.position.set(0, -0.52, 0);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs: [], wheels: [], eyeGlow, engineGlow };
  }

  _buildRocketeerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd95a2a,
      roughness: 0.46,
      metalness: 0.42,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0a03,
      emissive: 0xff7a3a,
      emissiveIntensity: 3.2,
      roughness: 0.28,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    // geometry is authored relative to centerH; lift compensates root scale so
    // the feet sit exactly on the ground at gy + centerH.
    const lift = new THREE.Group();
    lift.position.y = spec.centerH * (1 - 1 / (spec.scale || 1));
    root.add(lift);
    const tilt = new THREE.Group();
    lift.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRound = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- ROCKETEER: armoured shoulder-tube walker (~1.7 m) --------------
    // Root sits at centerH (1.02 m): local ground is y = -1.02.
    // heavy torso + layered chest armour
    add(tilt, body, 0.78, 0.6, 0.52, 0, 0.08, 0);
    add(tilt, armor, 0.92, 0.26, 0.6, 0, 0.3, 0);
    add(tilt, accentBase, 0.62, 0.09, 0.32, 0, 0.44, -0.12);
    add(tilt, dark, 0.5, 0.36, 0.24, 0, 0.02, 0.3);
    // head / sensor cluster with orange-red visor eye
    add(tilt, dark, 0.4, 0.28, 0.34, 0, 0.6, -0.06);
    add(tilt, armor, 0.48, 0.09, 0.38, 0, 0.74, -0.02);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(1.05, 0.68, 0.68);
    eye.position.set(0, 0.61, -0.25);
    tilt.add(eye);
    add(tilt, accentBase, 0.05, 0.3, 0.05, -0.18, 0.86, 0.05, 0, 0, 0.14);

    // big right-shoulder rocket tube angled slightly up, warhead tip + glow
    const tube = new THREE.Group();
    tube.position.set(0.48, 0.42, -0.02);
    tube.rotation.x = 0.08;
    add(tilt, armor, 0.34, 0.34, 0.44, 0.34, 0.32, 0.04);
    add(tilt, accentBase, 0.26, 0.1, 0.52, 0.5, 0.62, -0.02);
    addCyl(tube, dark, 0.2, 1.06, 0, 0, -0.26);
    addCyl(tube, armor, 0.24, 0.14, 0, 0, 0.16);
    addCyl(tube, accentBase, 0.225, 0.12, 0, 0, -0.56);
    addCyl(tube, steel, 0.21, 0.1, 0, 0, -0.78);
    addRound(tube, eyeMat, 0.85, 0.85, 1.55, 0, 0, -0.88);
    add(tube, dark, 0.3, 0.16, 0.16, 0, 0, 0.34);
    add(tube, steel, 0.12, 0.06, 0.12, 0, 0.21, -0.3);
    tilt.add(tube);

    // left heavy arm with clamp gauntlet
    add(tilt, armor, 0.26, 0.28, 0.36, -0.46, 0.28, -0.02);
    add(tilt, dark, 0.2, 0.46, 0.22, -0.5, -0.02, -0.16, 0.32, 0, 0);
    add(tilt, steel, 0.24, 0.2, 0.26, -0.52, -0.26, -0.32);

    // waist + chunky legs
    add(tilt, dark, 0.46, 0.18, 0.36, 0, -0.24, 0);
    const legs = [];
    for (const sx of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.28, -0.28, 0);
      add(leg, armor, 0.28, 0.34, 0.32, 0, -0.08, -0.02);
      add(leg, dark, 0.24, 0.38, 0.28, 0, -0.4, 0.02);
      add(leg, accentBase, 0.26, 0.08, 0.3, 0, -0.26, 0.1);
      add(leg, steel, 0.34, 0.14, 0.5, 0, -0.62, -0.08);
      add(leg, tire, 0.36, 0.14, 0.56, 0, -0.7, -0.08);
      tilt.add(leg);
      legs.push(leg);
    }

    // back ammo rack + spare rocket
    add(tilt, dark, 0.36, 0.42, 0.2, -0.28, 0.2, 0.32);
    addCyl(tilt, steel, 0.1, 0.5, 0.34, 0.14, 0.38);
    addRound(tilt, eyeMat, 0.5, 0.5, 0.5, 0.34, 0.14, 0.64);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff7a3a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.64);
    eyeGlow.position.set(0, 0.61, -0.3);
    tilt.add(eyeGlow);

    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff7040,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(0.55);
    muzzleGlow.position.set(0, 0, -1.0);
    tube.add(muzzleGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff5a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.72);
    engineGlow.position.set(-0.28, 0.22, 0.48);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, wheels: [], eyeGlow, engineGlow, muzzleGlow };
  }

  _buildShriekerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xa8328e,
      roughness: 0.42,
      metalness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0622,
      emissive: 0xff4fd8,
      emissiveIntensity: 3.3,
      roughness: 0.26,
    });
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xff4fd8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const { body, dark, steel, armor } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRound = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, scale, x, y, z, rx = 0) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.set(scale, scale, scale);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      parent.add(m);
      return m;
    };

    // ---- SHRIEKER: airborne sonic emitter drone (~1.6 m) ----------------
    // dark armoured body core
    addRound(tilt, body, 2.5, 2.0, 2.5, 0, 0, 0.06);
    add(tilt, dark, 0.78, 0.34, 0.46, 0, 0.26, 0.14);
    add(tilt, accentBase, 0.9, 0.12, 0.5, 0, 0.44, 0.1);
    add(tilt, armor, 0.6, 0.4, 0.56, 0, -0.08, 0.22);
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.2, 0.5, 0.74, sx * 0.54, -0.02, 0.04);
      add(tilt, accentBase, 0.1, 0.34, 0.4, sx * 0.66, 0.04, 0.04);
    }

    // wide acoustic dish / rings around the body
    addRing(tilt, accentBase, 2.5, 0, 0.02, 0.02);
    addRing(tilt, armor, 2.0, 0, -0.26, 0.02);
    addRing(tilt, accentBase, 2.2, 0, 0.02, -0.34, -Math.PI / 2);

    // central forward speaker horn with pulsing magenta core
    const horn = new THREE.Mesh(this.cannonGeo, dark);
    horn.scale.set(8.5, 8.5, 1.15);
    horn.position.set(0, -0.02, -0.36);
    horn.castShadow = true;
    tilt.add(horn);
    addRound(tilt, eyeMat, 1.2, 1.2, 1.2, 0, -0.02, -0.52);
    addRing(tilt, accentBase, 1.8, 0, -0.02, -0.62, -Math.PI / 2);
    // rear speaker cone
    const rearHorn = new THREE.Mesh(this.cannonGeo, dark);
    rearHorn.scale.set(6.5, 6.5, 0.95);
    rearHorn.position.set(0, -0.02, 0.6);
    rearHorn.castShadow = true;
    tilt.add(rearHorn);
    addRound(tilt, eyeMat, 0.95, 0.95, 0.95, 0, -0.02, 0.88);

    // magenta sensor eye above the horn + crown prongs
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(0.95, 0.72, 0.62);
    eye.position.set(0, 0.42, -0.3);
    tilt.add(eye);
    for (const sx of [-1, 1]) {
      add(tilt, steel, 0.05, 0.36, 0.05, sx * 0.26, 0.56, 0.12, 0, 0, -sx * 0.26);
      addRound(tilt, eyeMat, 0.42, 0.42, 0.42, sx * 0.34, 0.74, 0.12);
    }

    // four hover thrusters with glowing magenta nozzles
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = Math.PI * 0.25 + i * Math.PI * 0.5;
      add(arm, accentBase, 0.54, 0.1, 0.18, 0.74, -0.08, 0);
      add(arm, dark, 0.24, 0.24, 0.24, 1.02, -0.08, 0);
      add(arm, steel, 0.1, 0.14, 0.1, 0.82, -0.16, 0);
      add(arm, eyeMat, 0.16, 0.05, 0.16, 1.02, -0.22, 0);
      tilt.add(arm);
    }

    // expanding sonic pulse rings (hidden until the charge/pulse plays)
    const sonicRings = new THREE.Group();
    sonicRings.visible = false;
    const ringA = new THREE.Mesh(PULSE_RING_GEO, pulseRingMat);
    ringA.position.y = -0.06;
    ringA.renderOrder = 4;
    ringA.frustumCulled = false;
    sonicRings.add(ringA);
    const ringB = new THREE.Mesh(PULSE_RING_GEO, pulseRingMat);
    ringB.rotation.x = Math.PI / 2;
    ringB.renderOrder = 4;
    ringB.frustumCulled = false;
    sonicRings.add(ringB);
    root.add(sonicRings);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff4fd8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.68);
    eyeGlow.position.set(0, 0.42, -0.36);
    tilt.add(eyeGlow);

    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff4fd8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(0.6);
    muzzleGlow.position.set(0, -0.02, -0.66);
    tilt.add(muzzleGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff6ae0,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.0);
    engineGlow.position.set(0, -0.5, 0.06);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
      muzzleGlow,
      pulseRing: sonicRings,
      pulseRingMat,
    };
  }

  _buildOverseerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x7a5cd0,
      roughness: 0.4,
      metalness: 0.5,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x150a2e,
      emissive: 0xb28cff,
      emissiveIntensity: 3.3,
      roughness: 0.26,
    });
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xb28cff,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const { body, dark, steel, armor } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRound = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, scale, x, y, z) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.set(scale, scale, scale);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // ---- OVERSEER: command/support drone (~1.9 m, buff aura) ------------
    // dark armoured spine + shell
    add(tilt, dark, 0.46, 1.12, 0.46, 0, 0, 0.02);
    add(tilt, body, 0.86, 0.42, 0.82, 0, -0.18, 0.06);
    add(tilt, armor, 0.72, 0.24, 0.66, 0, 0.34, 0.08);
    add(tilt, accentBase, 0.94, 0.1, 0.5, 0, -0.42, 0.06);

    // purple energy core + stacked rings
    addRound(tilt, eyeMat, 2.4, 2.4, 2.4, 0, 0.02, 0);
    addRing(tilt, accentBase, 2.1, 0, -0.3, 0);
    addRing(tilt, accentBase, 1.9, 0, 0.28, 0);
    addRing(tilt, eyeMat, 1.55, 0, -0.06, 0);

    // twin forward sensor eyes
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(1.05, 0.82, 0.72);
      eye.position.set(sx * 0.22, 0.12, -0.54);
      tilt.add(eye);
    }
    // visor brow
    add(tilt, dark, 0.64, 0.16, 0.2, 0, 0.26, -0.44);

    // crown / antenna array with glowing tips
    add(tilt, steel, 0.07, 0.62, 0.07, 0, 0.86, 0.02);
    addRound(tilt, eyeMat, 0.52, 0.52, 0.52, 0, 1.2, 0.02);
    for (const sx of [-1, 1]) {
      add(tilt, steel, 0.06, 0.52, 0.06, sx * 0.24, 0.82, 0.06, 0, 0, -sx * 0.3);
      addRound(tilt, eyeMat, 0.46, 0.46, 0.46, sx * 0.36, 1.08, 0.06);
      add(tilt, steel, 0.05, 0.4, 0.05, sx * 0.44, 0.72, 0.16, 0, 0, -sx * 0.48);
      addRound(tilt, eyeMat, 0.38, 0.38, 0.38, sx * 0.58, 0.88, 0.16);
    }
    addRing(tilt, accentBase, 1.7, 0, 0.66, 0.02);

    // broadcast dishes on the flanks
    for (const sx of [-1, 1]) {
      const dish = new THREE.Mesh(this.cannonGeo, steel);
      dish.scale.set(4.2, 4.2, 0.85);
      dish.position.set(sx * 0.82, 0.3, 0.14);
      dish.rotation.y = sx * 0.7;
      dish.castShadow = true;
      tilt.add(dish);
      addRound(tilt, eyeMat, 0.6, 0.6, 0.6, sx * 0.62, 0.3, -0.06);
    }

    // four diagonal thruster pods
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = Math.PI * 0.25 + i * Math.PI * 0.5;
      add(arm, accentBase, 0.6, 0.12, 0.2, 0.9, -0.16, 0);
      add(arm, dark, 0.34, 0.3, 0.3, 1.22, -0.16, 0);
      add(arm, steel, 0.12, 0.16, 0.12, 1.02, -0.26, 0);
      add(arm, eyeMat, 0.18, 0.06, 0.18, 1.22, -0.32, 0);
      tilt.add(arm);
    }

    // ground aura ring sized to buffRadius (scale/position updated each frame)
    const aura = new THREE.Mesh(PULSE_RING_GEO, auraMat);
    aura.visible = true;
    aura.renderOrder = 4;
    aura.frustumCulled = false;
    root.add(aura);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xb28cff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.88);
    eyeGlow.position.set(0, 0.12, -0.62);
    tilt.add(eyeGlow);

    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xb28cff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(0.9);
    muzzleGlow.position.set(0, 0.02, -0.5);
    tilt.add(muzzleGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x9a7bff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.15);
    engineGlow.position.set(0, -0.62, 0.08);
    tilt.add(engineGlow);

    // pooled purple tether beams to up to 5 buffed allies (world-space group)
    const tetherGroup = new THREE.Group();
    tetherGroup.name = 'overseer-tethers';
    tetherGroup.visible = false;
    this.group.add(tetherGroup);
    const tetherMat = new THREE.MeshBasicMaterial({
      color: 0xb28cff,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const tetherBeams = [];
    for (let i = 0; i < OVERSEER_TETHER_MAX; i++) {
      const beam = new THREE.Mesh(this.lineGeo, tetherMat);
      beam.visible = false;
      beam.frustumCulled = false;
      beam.renderOrder = 5;
      tetherGroup.add(beam);
      tetherBeams.push(beam);
    }

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
      muzzleGlow,
      pulseRing: aura,
      pulseRingMat: auraMat,
      tetherGroup,
      tetherMat,
      tetherBeams,
    };
  }

  // ---- New units: Goliath Titan, Behemoth Siege Walker, Mitosis splitter, Tether Wraith ----

  _buildGiantMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd95a1e,
      roughness: 0.52,
      metalness: 0.34,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: 0xff7a2a,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addStack = (parent, mat, r, h, x, y, z) => {
      const m = new THREE.Mesh(this.lineGeo, mat);
      m.scale.set(r, h, r);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- GOLIATH TITAN: ~9 m tracked/piston-legged bulldozer juggernaut ----
    // Root sits at centerH (3.7 m) with scale 3.4: local ground is -1.088.
    const gy = -spec.centerH / spec.scale;
    const wheels = [];
    const legs = [];

    // side track / wheel housings
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.36, 0.48, 1.88, sx * 1.08, gy + 0.42, 0.06);
      add(tilt, dark, 0.4, 0.16, 1.92, sx * 1.08, gy + 0.16, 0.06);
      add(tilt, accentBase, 0.3, 0.08, 1.6, sx * 1.08, gy + 0.67, 0.04);
      for (const wz of [-0.62, 0.02, 0.66]) {
        const wheel = new THREE.Mesh(this.wheelGeo, tire);
        wheel.scale.set(1.32, 1.32, 1.32);
        wheel.position.set(sx * 1.1, gy + 0.3, wz);
        wheel.castShadow = true;
        tilt.add(wheel);
        wheels.push(wheel);
        add(tilt, steel, 0.08, 0.36, 0.36, sx * 1.25, gy + 0.3, wz);
      }
    }

    // layered armoured hull
    add(tilt, dark, 1.78, 0.42, 2.02, 0, gy + 0.72, 0.02);
    add(tilt, body, 1.64, 0.66, 1.88, 0, gy + 1.18, 0.02);
    add(tilt, armor, 1.4, 0.36, 1.54, 0, gy + 1.64, 0.08);
    add(tilt, accentBase, 1.44, 0.09, 0.46, 0, gy + 1.84, -0.22);
    add(tilt, dark, 1.2, 0.28, 0.62, 0, gy + 1.04, 0.66);
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.28, 0.82, 1.5, sx * 0.98, gy + 1.24, 0.06);
      add(tilt, accentBase, 0.1, 0.7, 0.5, sx * 1.1, gy + 1.26, -0.2);
      add(tilt, dark, 0.14, 0.3, 0.34, sx * 1.12, gy + 0.98, 0.52);
    }

    // massive front plow / dozer shield with hazard stripes
    add(tilt, armor, 2.14, 0.94, 0.28, 0, gy + 0.82, -1.16, 0.16, 0, 0);
    add(tilt, steel, 2.0, 0.28, 0.7, 0, gy + 0.34, -1.26, 0.42, 0, 0);
    add(tilt, dark, 2.18, 0.14, 0.34, 0, gy + 1.3, -1.06, 0.16, 0, 0);
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.36, 0.92, 0.72, sx * 0.94, gy + 0.82, -1.02, 0, sx * 0.34, 0);
      add(tilt, steel, 0.3, 0.24, 0.26, sx * 1.02, gy + 1.32, -0.86, 0, sx * 0.34, 0);
    }
    for (let i = -2; i <= 2; i++) {
      add(tilt, accentBase, 0.17, 0.64, 0.06, i * 0.36, gy + 0.86, -1.33, 0.16, 0, 0.55);
    }

    // furnace glow behind a dark grate + twin glowing eyes on the head block
    add(tilt, dark, 0.92, 0.46, 0.16, 0, gy + 1.18, -0.98);
    add(tilt, eyeMat, 0.68, 0.28, 0.08, 0, gy + 1.18, -1.06);
    for (const sx of [-0.22, 0, 0.22]) add(tilt, dark, 0.06, 0.34, 0.1, sx, gy + 1.18, -1.09);
    add(tilt, dark, 0.86, 0.36, 0.56, 0, gy + 1.98, -0.4);
    add(tilt, armor, 0.98, 0.12, 0.6, 0, gy + 2.18, -0.38);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(this.orbGeo, eyeMat);
      eye.scale.set(1.18, 0.72, 0.7);
      eye.position.set(sx * 0.26, gy + 1.98, -0.7);
      tilt.add(eye);
    }
    add(tilt, dark, 0.7, 0.2, 0.12, 0, gy + 1.86, -0.7);

    // twin smokestacks with hot glow tips
    for (const sx of [-1, 1]) {
      addStack(tilt, dark, 0.14, 1.06, sx * 0.58, gy + 2.32, 0.64);
      addStack(tilt, accentBase, 0.185, 0.14, sx * 0.58, gy + 2.86, 0.64);
      addStack(tilt, steel, 0.1, 0.08, sx * 0.58, gy + 2.92, 0.64);
      const tip = new THREE.Mesh(this.orbGeo, eyeMat);
      tip.scale.set(0.55, 0.55, 0.55);
      tip.position.set(sx * 0.58, gy + 2.94, 0.64);
      tilt.add(tip);
    }
    // rear vents / engine block
    add(tilt, dark, 1.14, 0.62, 0.26, 0, gy + 1.2, 0.98);
    for (const sx of [-0.34, 0, 0.34]) add(tilt, accentBase, 0.2, 0.4, 0.08, sx, gy + 1.2, 1.12);

    // four massive piston legs
    for (const sz of [-0.68, 0.68]) {
      for (const sx of [-0.84, 0.84]) {
        const leg = new THREE.Group();
        leg.position.set(sx, gy + 0.98, sz);
        add(leg, armor, 0.4, 0.48, 0.48, 0, -0.2, 0);
        add(leg, steel, 0.32, 0.12, 0.4, 0, -0.44, 0);
        add(leg, dark, 0.28, 0.56, 0.34, 0, -0.56, 0);
        add(leg, accentBase, 0.32, 0.08, 0.38, 0, -0.34, 0.02);
        add(leg, steel, 0.58, 0.2, 0.88, 0, -0.88, -0.06);
        add(leg, tire, 0.62, 0.08, 0.92, 0, -0.95, -0.06);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff7a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.2);
    eyeGlow.position.set(0, gy + 1.98, -0.78);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff5a1f,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.6);
    engineGlow.position.set(0, gy + 1.18, -1.18);
    tilt.add(engineGlow);

    // ground shock telegraph ring, pinned to the street under the Titan (hidden until windup)
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: spec.color ?? 0xff7a2a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const pulseRing = new THREE.Mesh(SHELL_WARN_GEO, pulseRingMat);
    pulseRing.position.y = gy + 0.08 / (spec.scale || 1);
    pulseRing.scale.setScalar((spec.stompRadius || 7.5) / (1.16 * (spec.scale || 1)));
    pulseRing.visible = false;
    pulseRing.renderOrder = 4;
    pulseRing.frustumCulled = false;
    root.add(pulseRing);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs,
      wheels,
      eyeGlow,
      engineGlow,
      pulseRing,
      pulseRingMat,
    };
  }

  // ---- BEHEMOTH SIEGE WALKER: six piston legs, armored fortress hull,
  // layered plates, glowing furnace vents and a top-mounted howitzer.
  _buildBehemothMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd9822a,
      roughness: 0.46,
      metalness: 0.42,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1000,
      emissive: 0xff8a2a,
      emissiveIntensity: 3.6,
      roughness: 0.28,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const gy = -spec.centerH / spec.scale;

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // six massive piston legs (front row = indices 0 and 3, mid = 1/4, rear = 2/5)
    const legs = [];
    const hipY = gy + 1.05;
    for (const sx of [-1, 1]) {
      for (const lz of [-0.95, 0, 0.95]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 1.02, hipY, lz);
        leg.userData.baseY = hipY;
        // hip armor
        add(leg, armor, 0.46, 0.32, 0.5, sx * 0.08, 0.04, 0);
        add(leg, accentBase, 0.3, 0.12, 0.4, sx * 0.16, 0.22, 0);
        // upper piston sleeve
        add(leg, steel, 0.24, 0.44, 0.28, sx * 0.1, -0.22, 0);
        // knee joint
        add(leg, dark, 0.32, 0.2, 0.36, sx * 0.12, -0.46, 0);
        // lower strut
        add(leg, dark, 0.2, 0.42, 0.24, sx * 0.08, -0.68, 0);
        // steel foot plate + massive tire pad (bottom sits on local ground gy)
        add(leg, steel, 0.44, 0.06, 0.5, sx * 0.04, -0.86, 0);
        add(leg, tire, 0.52, 0.16, 0.6, sx * 0.04, -0.97, 0);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    // layered armored hull core
    add(tilt, dark, 2.24, 0.42, 2.3, 0, gy + 1.22, 0);
    add(tilt, body, 2.04, 0.5, 2.08, 0, gy + 1.62, 0);
    add(tilt, armor, 1.82, 0.26, 1.86, 0, gy + 1.98, 0);
    add(tilt, dark, 1.42, 0.22, 1.46, 0, gy + 2.16, 0);
    add(tilt, accentBase, 2.08, 0.1, 1.02, 0, gy + 1.8, -0.52);

    // stacked side armor skirts + glowing furnace vents
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.3, 0.82, 1.86, sx * 1.05, gy + 1.55, 0.02);
      add(tilt, accentBase, 0.12, 0.62, 1.28, sx * 1.22, gy + 1.52, 0);
      add(tilt, steel, 0.26, 0.12, 1.94, sx * 1.06, gy + 1.98, 0.02);
      add(tilt, dark, 0.22, 0.36, 0.66, sx * 1.1, gy + 1.12, -0.62);
      // furnace grille on each flank
      add(tilt, eyeMat, 0.08, 0.26, 0.52, sx * 1.19, gy + 1.42, 0.5);
      add(tilt, dark, 0.1, 0.32, 0.08, sx * 1.2, gy + 1.42, 0.24);
      add(tilt, dark, 0.1, 0.32, 0.08, sx * 1.2, gy + 1.42, 0.5);
      add(tilt, dark, 0.1, 0.32, 0.08, sx * 1.2, gy + 1.42, 0.76);
    }

    // front ram prow with hazard striping
    add(tilt, armor, 2.0, 0.7, 0.34, 0, gy + 1.42, -1.16);
    add(tilt, steel, 1.9, 0.2, 0.58, 0, gy + 1.06, -1.28, 0.32, 0, 0);
    for (let i = -2; i <= 2; i++) {
      add(tilt, accentBase, 0.18, 0.54, 0.07, i * 0.36, gy + 1.44, -1.34, 0.1, 0, 0.55);
    }

    // rear engine block + glowing exhaust vents
    add(tilt, dark, 1.7, 0.58, 0.34, 0, gy + 1.48, 1.16);
    for (const sx of [-0.5, 0, 0.5]) {
      add(tilt, eyeMat, 0.3, 0.32, 0.08, sx, gy + 1.48, 1.35);
      add(tilt, dark, 0.06, 0.38, 0.1, sx + 0.18, gy + 1.48, 1.37);
    }

    // reinforced ammo pod on the right rear deck (destructible weak point)
    const ammoPod = new THREE.Group();
    ammoPod.position.set(0.62, gy + 1.88, 0.5);
    tilt.add(ammoPod);
    add(ammoPod, armor, 0.5, 0.36, 0.7, 0, 0, 0);
    add(ammoPod, dark, 0.42, 0.14, 0.56, 0, 0.23, 0);
    add(ammoPod, accentBase, 0.14, 0.2, 0.52, 0.24, 0.02, 0);
    add(ammoPod, eyeMat, 0.1, 0.08, 0.12, 0, 0.3, 0.22);

    // top howitzer turret
    const turret = new THREE.Group();
    turret.position.set(0, gy + 2.18, 0.02);
    tilt.add(turret);

    add(turret, armor, 1.38, 0.26, 1.34, 0, 0.08, 0);
    add(turret, dark, 1.08, 0.32, 1.06, 0, 0.34, 0.04);
    add(turret, accentBase, 1.14, 0.08, 1.12, 0, 0.52, 0.02);
    add(turret, steel, 0.76, 0.1, 0.82, 0, 0.58, 0.04);
    add(turret, dark, 0.56, 0.38, 0.78, 0, 0.42, -0.6);

    // howitzer barrel (pivot group tilted up/forward along -Z); dedicated
    // material clones so a broken cannon can visibly darken / char
    const barrelDark = dark.clone();
    const barrelSteel = steel.clone();
    const barrel = new THREE.Group();
    barrel.position.set(0, 0.45, -0.5);
    barrel.rotation.x = -(Math.PI - 0.24);
    turret.add(barrel);
    addCyl(barrel, barrelDark, 0.19, 2.0, 0, 0, 1.0);
    addCyl(barrel, barrelSteel, 0.25, 0.44, 0, 0, 0.3);
    addCyl(barrel, accentBase, 0.23, 0.28, 0, 0, 2.02);
    addCyl(barrel, barrelDark, 0.15, 0.2, 0, 0, 2.18);

    // radar mast + rotating dish on the rear deck
    add(tilt, steel, 0.08, 0.78, 0.08, 0.56, gy + 2.34, 0.78);
    const radar = new THREE.Group();
    radar.position.set(0.56, gy + 2.72, 0.78);
    tilt.add(radar);
    add(radar, armor, 0.46, 0.12, 0.28, 0.14, 0, 0);
    add(radar, accentBase, 0.08, 0.06, 0.32, 0.36, 0, 0);
    add(radar, steel, 0.1, 0.1, 0.1, -0.06, 0, 0);

    // glowing eye/furnace slit on the prow
    add(tilt, dark, 0.66, 0.3, 0.14, 0, gy + 1.86, -1.08);
    add(tilt, eyeMat, 0.44, 0.12, 0.06, 0, gy + 1.86, -1.16);

    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff9a3a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(1.6);
    muzzleGlow.position.set(0, 0, 2.22);
    barrel.add(muzzleGlow);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.5);
    eyeGlow.position.set(0, gy + 2.5, 0.02);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff7a22,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(2.0);
    engineGlow.position.set(0, gy + 1.48, 1.42);
    tilt.add(engineGlow);

    // ground shock telegraph ring, pinned to the street under the walker
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: spec.color ?? 0xff8a2a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const pulseRing = new THREE.Mesh(SHELL_WARN_GEO, pulseRingMat);
    pulseRing.position.y = gy + 0.08 / (spec.scale || 1);
    pulseRing.scale.setScalar((spec.stompRadius || 8.5) / (1.16 * (spec.scale || 1)));
    pulseRing.visible = false;
    pulseRing.renderOrder = 4;
    pulseRing.frustumCulled = false;
    root.add(pulseRing);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs,
      wheels: [],
      turret,
      barrel,
      barrelMats: [barrelDark, barrelSteel],
      radar,
      ammoPod,
      eyeGlow,
      engineGlow,
      muzzleGlow,
      pulseRing,
      pulseRingMat,
    };
  }

  // ---- MINE LAYER: four-legged mine-dispenser walker with a rear mine rack
  // and a hazard beacon. Root sits at centerH with local ground at gy.
  _buildMinelayerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd9a326,
      roughness: 0.5,
      metalness: 0.34,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1800,
      emissive: 0xffc23a,
      emissiveIntensity: 3.1,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);
    const gy = -spec.centerH / spec.scale;

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addOrb = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // armoured hull + hazard plating
    add(tilt, dark, 0.68, 0.18, 0.8, 0, gy + 0.43, 0.02);
    add(tilt, body, 0.74, 0.34, 0.86, 0, gy + 0.64, 0.02);
    add(tilt, armor, 0.62, 0.14, 0.62, 0, gy + 0.84, 0);
    add(tilt, accentBase, 0.78, 0.07, 0.3, 0, gy + 0.64, -0.32);
    for (const sx of [-1, 1]) {
      add(tilt, accentBase, 0.06, 0.24, 0.56, sx * 0.38, gy + 0.64, 0.04);
      add(tilt, steel, 0.1, 0.38, 0.26, sx * 0.34, gy + 0.48, 0.3);
    }
    // sensor head + glowing eye
    add(tilt, dark, 0.36, 0.2, 0.3, 0, gy + 0.82, -0.34);
    add(tilt, armor, 0.42, 0.07, 0.34, 0, gy + 0.94, -0.34);
    const eye = new THREE.Mesh(this.orbGeo, eyeMat);
    eye.scale.set(0.95, 0.62, 0.7);
    eye.position.set(0, gy + 0.82, -0.5);
    tilt.add(eye);

    // front mine dispenser chute under the nose
    add(tilt, dark, 0.3, 0.16, 0.34, 0, gy + 0.38, -0.5);
    add(tilt, accentBase, 0.22, 0.06, 0.12, 0, gy + 0.34, -0.68);

    // rear mine rack with three spare mines
    add(tilt, dark, 0.64, 0.12, 0.28, 0, gy + 0.86, 0.44);
    for (const sx of [-0.2, 0, 0.2]) {
      addOrb(tilt, armor, 0.72, 0.36, 0.72, sx, gy + 0.98, 0.44);
      addOrb(tilt, eyeMat, 0.28, 0.2, 0.28, sx, gy + 1.05, 0.44);
    }
    // hazard beacon mast on the roof
    add(tilt, dark, 0.05, 0.34, 0.05, 0, gy + 1.06, 0.08);
    addOrb(tilt, eyeMat, 0.46, 0.46, 0.46, 0, gy + 1.27, 0.08);

    // four piston legs
    const legs = [];
    for (const lz of [-0.3, 0.3]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.42, gy + 0.62, lz);
        add(leg, armor, 0.2, 0.32, 0.24, sx * 0.04, -0.1, 0, 0, 0, -sx * 0.22);
        add(leg, accentBase, 0.18, 0.08, 0.2, sx * 0.08, -0.2, 0.05);
        add(leg, dark, 0.15, 0.34, 0.18, sx * 0.12, -0.34, 0.02);
        add(leg, steel, 0.24, 0.1, 0.34, sx * 0.14, -0.52, -0.04);
        add(leg, tire, 0.26, 0.08, 0.38, sx * 0.14, -0.58, -0.04);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffc23a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.75);
    eyeGlow.position.set(0, gy + 0.82, -0.56);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffb02a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.95);
    engineGlow.position.set(0, gy + 1.27, 0.08);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, wheels: [], eyeGlow, engineGlow };
  }

  // ---- SHIELD PROJECTOR: hovering support drone with an emitter dish,
  // spinning containment rings and a teal emitter orb. No weapons.
  _buildProjectorMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x2b9e9a,
      roughness: 0.36,
      metalness: 0.45,
      emissive: 0x1fffd8,
      emissiveIntensity: 0.3,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x062a28,
      emissive: 0x5ff0e0,
      emissiveIntensity: 3.4,
      roughness: 0.28,
    });
    const { body, dark, steel, armor } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // compact armoured core
    add(tilt, dark, 0.58, 0.24, 0.58, 0, 0, 0);
    add(tilt, body, 0.68, 0.22, 0.68, 0, 0.1, 0);
    add(tilt, armor, 0.56, 0.12, 0.56, 0, 0.25, 0);
    add(tilt, accentBase, 0.7, 0.06, 0.22, 0, 0.12, -0.22);
    add(tilt, accentBase, 0.7, 0.06, 0.22, 0, 0.12, 0.22);
    // side fairings
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.2, 0.08, 0.5, sx * 0.46, 0.02, 0, 0, 0, sx * 0.25);
      add(tilt, dark, 0.16, 0.14, 0.36, sx * 0.4, 0.1, 0);
      add(tilt, steel, 0.08, 0.1, 0.08, sx * 0.36, 0.36, 0);
    }
    // emitter pylon + orb underneath
    add(tilt, dark, 0.24, 0.32, 0.24, 0, -0.12, 0);
    const emitter = new THREE.Mesh(this.orbGeo, eyeMat);
    emitter.scale.set(1.35, 1.35, 1.35);
    emitter.position.set(0, -0.32, 0);
    tilt.add(emitter);
    const emitterRing = new THREE.Mesh(this.coilGeo, accentBase);
    emitterRing.scale.setScalar(2.0);
    emitterRing.position.set(0, -0.32, 0);
    tilt.add(emitterRing);
    // top sensor orb + dish
    const topOrb = new THREE.Mesh(this.orbGeo, eyeMat);
    topOrb.scale.set(0.78, 0.62, 0.78);
    topOrb.position.set(0, 0.34, 0);
    tilt.add(topOrb);
    add(tilt, accentBase, 0.05, 0.3, 0.05, 0.26, 0.36, 0.1);

    // spinning containment rings (animated in _updateProjector)
    const rings = [];
    const ringA = new THREE.Group();
    const ringAMesh = new THREE.Mesh(this.coilGeo, accentBase);
    ringAMesh.scale.setScalar(2.5);
    ringAMesh.rotation.x = 0.35;
    ringA.add(ringAMesh);
    tilt.add(ringA);
    rings.push(ringA);
    const ringB = new THREE.Group();
    const ringBMesh = new THREE.Mesh(this.coilGeo, steel);
    ringBMesh.scale.setScalar(2.0);
    ringBMesh.rotation.z = 0.5;
    ringB.add(ringBMesh);
    tilt.add(ringB);
    rings.push(ringB);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x5ff0e0,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.25);
    eyeGlow.position.set(0, 0.34, 0);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x7dfff2,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.9);
    engineGlow.position.set(0, -0.32, 0);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs: [], wheels: [], rings, eyeGlow, engineGlow };
  }

  _buildCarrierMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xf59a1e,
      roughness: 0.46,
      metalness: 0.4,
      emissive: 0xff6a10,
      emissiveIntensity: 0.28,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1400,
      emissive: 0xffb02e,
      emissiveIntensity: 3.4,
      roughness: 0.28,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: 0xffc45a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const bayMat = new THREE.MeshBasicMaterial({
      color: 0xffb84a,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const { body, dark, steel, armor, rotor: rotorMat } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- CONDOR CARRIER: armoured VTOL gunship / dropship (~8 m span) ----
    // layered fuselage
    add(tilt, body, 1.12, 0.6, 2.55, 0, 0, 0.02);
    add(tilt, dark, 0.92, 0.2, 2.2, 0, -0.36, 0.06);
    add(tilt, armor, 0.78, 0.2, 1.75, 0, 0.38, 0.12);
    add(tilt, armor, 0.7, 0.34, 0.85, 0, 0.02, -1.15);
    // orange/black hazard bands on the nose
    add(tilt, accentBase, 1.16, 0.15, 0.3, 0, 0.14, -0.92);
    add(tilt, accentBase, 1.16, 0.12, 0.22, 0, -0.14, -1.02);
    // flank armour + hazard stripes
    for (const sx of [-1, 1]) {
      add(tilt, dark, 0.16, 0.42, 1.6, sx * 0.58, 0.04, 0.12);
      add(tilt, accentBase, 0.1, 0.14, 0.9, sx * 0.64, 0.16, -0.35);
    }
    // cockpit canopy + glowing sensor eye
    add(tilt, dark, 0.52, 0.22, 0.62, 0, 0.43, -0.86);
    add(tilt, eyeMat, 0.36, 0.09, 0.07, 0, 0.44, -1.18);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.scale.set(1.7, 1.4, 1.2);
    eye.position.set(0, 0.43, -1.2);
    tilt.add(eye);
    // glowing nav lights on the wing tips + belly strip so the dark hull reads at night
    for (const sx of [-1, 1]) add(tilt, eyeMat, 0.1, 0.08, 0.12, sx * 1.73, 0.05, 0.12);
    add(tilt, eyeMat, 0.06, 0.035, 1.25, 0, -0.47, 0.25);

    // twin nose cannons
    for (const sx of [-1, 1]) {
      addCyl(tilt, dark, 0.095, 1.1, sx * 0.42, -0.22, -1.25);
      addCyl(tilt, steel, 0.12, 0.24, sx * 0.42, -0.22, -1.72);
      add(tilt, accentBase, 0.2, 0.12, 0.42, sx * 0.42, -0.22, -1.05);
    }
    const muzzleGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffc45a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        fog: false,
      }),
    );
    muzzleGlow.scale.setScalar(1.3);
    muzzleGlow.position.set(0, -0.22, -1.86);
    tilt.add(muzzleGlow);

    // broad stub wings with hazard tips
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.95, 0.14, 0.86, sx * 0.98, 0.02, 0.08, 0, sx * -0.1, 0);
      add(tilt, body, 0.62, 0.2, 0.52, sx * 0.86, 0.04, 0.05);
      add(tilt, accentBase, 0.26, 0.17, 0.74, sx * 1.5, 0.02, 0.12, 0, sx * -0.1, 0);
      add(tilt, dark, 0.22, 0.22, 0.86, sx * 1.62, 0.0, 0.1);
      add(tilt, steel, 0.06, 0.28, 0.06, sx * 1.62, 0.18, 0.1);
    }

    // VTOL lift fans ringed into the wings (animated in _updateCarrier)
    const rotors = [];
    for (const sx of [-1, 1]) {
      const fanRing = new THREE.Mesh(this.coilGeo, steel);
      fanRing.scale.setScalar(1.5);
      fanRing.position.set(sx * 0.98, 0.2, 0.08);
      tilt.add(fanRing);
      const rotor = new THREE.Group();
      rotor.position.set(sx * 0.98, 0.24, 0.08);
      const b1 = new THREE.Mesh(this.unitBox, rotorMat);
      b1.scale.set(0.88, 0.03, 0.1);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(this.unitBox, rotorMat);
      b2.scale.set(0.1, 0.03, 0.88);
      b2.castShadow = true;
      const hub = new THREE.Mesh(this.unitBox, steel);
      hub.scale.set(0.16, 0.09, 0.16);
      rotor.add(b1, b2, hub);
      tilt.add(rotor);
      rotors.push(rotor);
    }

    // rear stub nacelles + additive glowing thruster cones
    const thrusters = [];
    for (const sx of [-1, 1]) {
      addCyl(tilt, dark, 0.32, 1.05, sx * 0.82, 0.1, 0.92);
      addCyl(tilt, steel, 0.36, 0.22, sx * 0.82, 0.1, 0.4);
      add(tilt, accentBase, 0.72, 0.12, 0.18, sx * 0.82, 0.1, 1.0);
      const thruster = new THREE.Mesh(this.thrusterGeo, thrusterMat);
      thruster.userData.baseZ = 1.45;
      thruster.position.set(sx * 0.82, 0.1, 2.05);
      thruster.scale.set(0.46, 0.46, 1.0);
      tilt.add(thruster);
      thrusters.push(thruster);
    }

    // tail fin + stabilisers
    add(tilt, armor, 0.14, 0.72, 0.62, 0, 0.68, 1.08, -0.25, 0, 0);
    add(tilt, accentBase, 0.16, 0.18, 0.5, 0, 0.98, 1.16, -0.25, 0, 0);
    add(tilt, dark, 0.9, 0.1, 0.42, 0, 0.36, 1.16);
    add(tilt, accentBase, 0.2, 0.12, 0.46, -0.52, 0.36, 1.16);
    add(tilt, accentBase, 0.2, 0.12, 0.46, 0.52, 0.36, 1.16);

    // underside drop bay: dark recess, glowing warm interior + clamshell doors
    add(tilt, dark, 0.78, 0.16, 1.12, 0, -0.44, 0.02);
    add(tilt, bayMat, 0.62, 0.05, 0.92, 0, -0.52, 0.02);
    const bayDoorL = new THREE.Group();
    bayDoorL.position.set(-0.34, -0.5, 0.02);
    add(bayDoorL, armor, 0.34, 0.07, 0.96, 0.17, 0, 0);
    add(bayDoorL, accentBase, 0.12, 0.075, 0.96, 0.3, 0, 0);
    tilt.add(bayDoorL);
    const bayDoorR = new THREE.Group();
    bayDoorR.position.set(0.34, -0.5, 0.02);
    add(bayDoorR, armor, 0.34, 0.07, 0.96, -0.17, 0, 0);
    add(bayDoorR, accentBase, 0.12, 0.075, 0.96, -0.3, 0, 0);
    tilt.add(bayDoorR);
    const bayGlowMat = new THREE.SpriteMaterial({
      map: this.fx.glowTexture,
      color: 0xffb84a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const bayGlow = new THREE.Sprite(bayGlowMat);
    bayGlow.scale.setScalar(1.0);
    bayGlow.position.set(0, -0.6, 0.02);
    tilt.add(bayGlow);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffb02e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.2);
    eyeGlow.position.set(0, 0.43, -1.28);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xffc45a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(2.0);
    engineGlow.position.set(0, 0.1, 1.95);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors,
      legs: [],
      wheels: [],
      rings: [],
      eyeGlow,
      engineGlow,
      muzzleGlow,
      thrusters,
      thrusterMat,
      bayDoors: { left: bayDoorL, right: bayDoorR },
      bayMat,
      bayGlow,
      bayGlowMat,
    };
  }

  _buildSplitterMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    // translucent membrane body; emissive pulses cyan/magenta in _updateSplitter
    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x2f93ad,
      roughness: 0.28,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0626,
      emissive: 0xff5ad8,
      emissiveIntensity: 3.4,
      roughness: 0.26,
    });
    const { dark, steel } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addOrb = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, scale, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.setScalar(scale);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.rotation.z = rz;
      parent.add(m);
      return m;
    };

    // ---- MITOSIS DRONE: floating cell/orb with orbiting shard wings -----
    // outer membrane
    addOrb(tilt, accentBase, 3.6, 3.25, 3.6, 0, 0, 0);
    // inner nucleus (magenta eye)
    addOrb(tilt, eyeMat, 1.4, 1.4, 1.4, 0, 0, 0);
    addOrb(tilt, dark, 0.62, 0.62, 0.62, 0, 0, -0.16);
    // membrane rings / cilia bands
    addRing(tilt, accentBase, 2.05, 0, 0.04, 0);
    addRing(tilt, eyeMat, 1.55, 0, 0.04, 0);
    addRing(tilt, accentBase, 1.65, 0, 0.02, 0, Math.PI / 2, 0);
    // dark core supports
    add(tilt, steel, 0.08, 0.96, 0.08, 0, 0, 0);
    add(tilt, steel, 0.96, 0.08, 0.08, 0, 0, 0);

    // orbiting shard wings / fragments
    const shards = [];
    for (let i = 0; i < 3; i++) {
      const shard = new THREE.Group();
      const base = i * (Math.PI * 2) / 3;
      shard.rotation.y = base;
      add(shard, accentBase, 0.3, 0.045, 0.62, 0, 0.1, -0.92, 0.2, 0, 0.25);
      add(shard, accentBase, 0.2, 0.045, 0.46, 0.12, 0.16, -1.02, -0.15, 0.4, -0.3);
      add(shard, eyeMat, 0.09, 0.09, 0.34, 0, 0.08, -1.28);
      addOrb(shard, eyeMat, 0.86, 0.86, 0.86, 0, 0.06, -1.46);
      add(shard, steel, 0.05, 0.16, 0.22, 0, 0.02, -0.72);
      tilt.add(shard);
      shards.push(shard);
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x74e8ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.25);
    eyeGlow.position.set(0, 0.04, -0.12);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff5ad8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.35);
    engineGlow.position.set(0, -0.46, 0.06);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs: [], shards, eyeGlow, engineGlow };
  }

  _buildTetherMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x6a3bc0,
      roughness: 0.42,
      metalness: 0.38,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x1c0a36,
      emissive: 0xb06bff,
      emissiveIntensity: 3.4,
      roughness: 0.26,
    });
    const { dark, steel } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addOrb = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(this.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addRing = (parent, mat, scale, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(this.coilGeo, mat);
      m.scale.setScalar(scale);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.rotation.z = rz;
      parent.add(m);
      return m;
    };

    // ---- TETHER WRAITH: hooded spectral drone with violet core -----------
    // cloak body + layered shoulder shell
    add(tilt, dark, 0.72, 0.84, 0.56, 0, 0.04, 0.04);
    add(tilt, accentBase, 1.06, 0.24, 0.78, 0, 0.34, 0.02);
    add(tilt, accentBase, 0.82, 0.2, 0.64, 0, -0.12, 0.06);
    // hooded cowl
    addOrb(tilt, dark, 2.05, 2.35, 1.95, 0, 0.58, 0.08);
    addRing(tilt, accentBase, 1.32, 0, 0.55, 0.02, Math.PI / 2, 0);
    // glowing violet core + twin eyes under the hood
    addOrb(tilt, eyeMat, 1.42, 1.62, 1.36, 0, 0.48, -0.1);
    for (const sx of [-1, 1]) {
      addOrb(tilt, eyeMat, 0.56, 0.4, 0.4, sx * 0.15, 0.58, -0.31);
    }
    add(tilt, dark, 0.42, 0.1, 0.12, 0, 0.72, -0.26);
    // draped side arms with steel claws
    for (const sx of [-1, 1]) {
      add(tilt, accentBase, 0.16, 0.56, 0.2, sx * 0.46, 0.04, -0.12, 0.25, 0, sx * 0.4);
      add(tilt, dark, 0.12, 0.42, 0.16, sx * 0.58, -0.32, -0.22, 0.35, 0, sx * 0.2);
      add(tilt, steel, 0.08, 0.2, 0.1, sx * 0.62, -0.56, -0.28, 0.4, 0, sx * 0.1);
    }
    // front tether emitter orb
    addOrb(tilt, eyeMat, 0.82, 0.82, 0.82, 0, 0.06, -0.56);
    addRing(tilt, accentBase, 0.66, 0, 0.06, -0.54, Math.PI / 2, 0);

    // trailing tendrils (animated sway) + ghost rings below
    const tendrils = [];
    for (let i = 0; i < 3; i++) {
      const tendril = new THREE.Group();
      const sx = (i - 1) * 0.28;
      tendril.position.set(sx, -0.34, 0.16);
      add(tendril, accentBase, 0.16, 0.36, 0.14, 0, -0.18, 0.02, 0.16, 0, 0);
      add(tendril, dark, 0.12, 0.34, 0.12, 0, -0.5, 0.06, 0.28, 0, 0);
      add(tendril, accentBase, 0.08, 0.24, 0.08, 0, -0.78, 0.12, 0.34, 0, 0);
      addOrb(tendril, eyeMat, 0.42, 0.42, 0.42, 0, -0.92, 0.16);
      tilt.add(tendril);
      tendrils.push(tendril);
    }
    addRing(tilt, accentBase, 1.05, 0, -0.56, 0.12);
    addRing(tilt, eyeMat, 0.72, 0, -0.74, 0.16);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xb06bff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.05);
    eyeGlow.position.set(0, 0.4, -0.42);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xa46bff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.15);
    engineGlow.position.set(0, -0.5, 0.26);
    tilt.add(engineGlow);

    // world-space jagged purple tether beam (pooled cylinder segments)
    const tetherGroup = new THREE.Group();
    tetherGroup.name = 'wraith-tether';
    tetherGroup.visible = false;
    this.group.add(tetherGroup);
    const tetherMat = new THREE.MeshBasicMaterial({
      color: 0xb06bff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const tetherBeams = [];
    for (let i = 0; i < TETHER_BEAM_SEGMENTS; i++) {
      const beam = new THREE.Mesh(this.lineGeo, tetherMat);
      beam.visible = false;
      beam.frustumCulled = false;
      beam.renderOrder = 6;
      tetherGroup.add(beam);
      tetherBeams.push(beam);
    }

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      tendrils,
      eyeGlow,
      engineGlow,
      tetherGroup,
      tetherMat,
      tetherBeams,
    };
  }

  // =========================================================================
  // Section clearing (one section per district/chunk, higher quotas)
  // =========================================================================

  get totalAreas() {
    return NUM_CHUNKS;
  }

  get clearedCount() {
    let n = 0;
    for (const a of this.areas) if (a.cleared) n++;
    return n;
  }

  _areaQuota() {
    // Merged 3-sector totals: EASY 3x5, MEDIUM 3x7, HARD 3x11 kills per district.
    const mode = this.game && this.game.difficulty;
    if (mode === 'easy') return 15;
    if (mode === 'medium') return 21;
    if (mode === 'hard') return 33;
    return (ENEMIES.areaKillsToClear ?? 8) * 3;
  }

  /** True while a district's single section is still uncleared. */
  _districtHasUncleared(chunk) {
    for (const a of this.areas) {
      if (a.chunk === chunk && !a.cleared) return true;
    }
    return false;
  }

  /**
   * HARD/MEDIUM ambient spawn district restriction:
   * - number: ambient reinforcements and guaranteed live pressure stay in the
   *   current objective district's uncleared section;
   * - null: no ambient reinforcements (hold/finale/after all objectives);
   * - undefined: unrestricted (EASY / non-objective modes).
   */
  _ambientHardDistrict() {
    const game = this.game;
    if (!game || (game.difficulty !== 'hard' && game.difficulty !== 'medium')) return undefined;
    if (typeof game._hardObjectivesEnabled === 'function' && !game._hardObjectivesEnabled()) return undefined;
    const objectives = game.hardObjectives;
    const idx = game.hardObjectiveIndex;
    if (!Array.isArray(objectives) || !objectives.length || idx >= objectives.length) return null;
    if (game.hold && game.hold.active) return null;
    if (idx >= 5) return null;
    const objective = objectives[idx];
    return objective && Number.isFinite(objective.district) ? objective.district : undefined;
  }

  _buildAreas() {
    const quota = this._areaQuota();
    const areas = [];
    for (let chunk = 0; chunk < NUM_CHUNKS; chunk++) {
      const district = DISTRICTS[chunk] || `DISTRICT ${chunk + 1}`;
      areas.push({
        id: chunk,
        chunk,
        sector: 0,
        key: AREA_SECTION_KEY,
        name: district,
        label: `${district} · SECTION`,
        kills: 0,
        quota,
        cleared: false,
      });
    }
    this.areas = areas;
    this._allCleared = false;
  }

  /** Resolve the single district section containing a world z coordinate. */
  areaAtZ(z) {
    if (!this.areas.length) return null;
    const chunk = clamp(Math.floor(-z / CHUNK_LEN + 0.5), 0, NUM_CHUNKS - 1);
    return this.areas[chunk] || null;
  }

  isAreaClearedZ(z) {
    const area = this.areaAtZ(z);
    return !!(area && area.cleared);
  }

  getAreaStatus() {
    return this.areas.map((a) => ({
      id: a.id,
      chunk: a.chunk,
      sector: a.sector,
      name: a.name,
      label: a.label,
      kills: a.kills,
      quota: a.quota,
      cleared: a.cleared,
    }));
  }

  /** Remove any queued spawn markers whose position lies inside a cleared section. */
  _clearAreaPending(areaId) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      if (p.ignoreCleared) continue;
      const area = this.areaAtZ(p.pos.z);
      if (area && area.id === areaId) this._removePending(i, false);
    }
  }

  /** Count a player kill toward its district section and clear it at quota. */
  _registerAreaKill(z) {
    const area = this.areaAtZ(z);
    if (!area || area.cleared) return;
    area.kills++;
    if (area.kills < area.quota) return;
    area.cleared = true;
    this._clearAreaPending(area.id);
    if (this.game.onAreaCleared) this.game.onAreaCleared({ ...area });
    if (this.clearedCount >= this.totalAreas && !this._allCleared) {
      this._allCleared = true;
      // every section is quiet now: drop normal waiting markers, but keep
      // guaranteed expansion spawn points (ignoreCleared) alive.
      for (let i = this.pending.length - 1; i >= 0; i--) {
        if (!this.pending[i].ignoreCleared) this._removePending(i, false);
      }
      if (this.game.onAllAreasCleared) this.game.onAllAreasCleared();
    }
  }

  // =========================================================================
  // Spawn selection + telegraph markers
  // =========================================================================

  /** Route progress: 0 at the start line (zMax), 1 at the extraction target. */
  _routeDepth() {
    const targetZ = this.world.target.z;
    const span = this.game.world.zMax - targetZ;
    return clamp((this.game.world.zMax - this.player.pos.z) / Math.max(1, span), 0, 1);
  }

  /** Smoothstepped progressive difficulty ramp over the route depth. */
  _routeRamp() {
    const start = ENEMIES.rampStartDepth ?? 0;
    const end = ENEMIES.rampEndDepth ?? 1;
    const span = end - start;
    const t = span > 1e-6 ? clamp((this._routeDepth() - start) / span, 0, 1) : 1;
    return t * t * (3 - 2 * t);
  }

  /** Effective alive cap: scales from earlyMaxAliveFrac up to maxAlive. */
  _effectiveMaxAlive(ramp = null) {
    const r = ramp === null ? this._routeRamp() : ramp;
    const earlyFrac = ENEMIES.earlyMaxAliveFrac ?? 1;
    return Math.max(1, Math.round(lerp(ENEMIES.maxAlive * earlyFrac, ENEMIES.maxAlive, r)));
  }

  _pickType() {
    const depth = this._routeDepth();
    // Depth rises from 0 in the first chunk to 1 in the Core. Each weight pair
    // interpolates linearly between the early and late spawn tables over the
    // full 25-type roster; the pick is normalized by the total, so the tables
    // need not sum to exactly 1. Critters arrive in packs (3-5 bodies) and
    // gnats in packs (5-7), so they dominate head-count. The basic roster
    // (critters, gnats, scouts, troopers, leapers, rammers, hornets, bombers)
    // carries the early route; heavier specialists are gated behind a smooth
    // depth threshold so the first chunk stays fair, while the Core mixes in
    // the full roster. Goliath Titans, Behemoths, Condor Carriers, Mine Layers
    // and Shield Projectors are capped while alive-or-pending so ambient
    // spawns never stack duplicates on the field.
    const gate = (minDepth) => (depth <= minDepth ? 0 : clamp((depth - minDepth) / Math.max(0.01, 1 - minDepth), 0, 1));
    const giantCapped = this._giantCapReached('giant');
    const behemothCapped = this._giantCapReached('behemoth');
    const carrierCapped = this._carrierCapReached();
    const minelayerCapped = this._minelayerCapReached();
    const projectorCapped = this._projectorCapReached();
    const carrierMinDepth = ENEMIES.types.carrier?.carrierPickMinDepth ?? 0.45;
    const carrierWeight = ENEMIES.types.carrier?.carrierPickWeight ?? 0.012;
    const minelayerMinDepth = ENEMIES.types.minelayer?.minelayerPickMinDepth ?? 0.35;
    const minelayerWeight = ENEMIES.types.minelayer?.minelayerPickWeight ?? 0.035;
    const projectorMinDepth = ENEMIES.types.projector?.projectorPickMinDepth ?? 0.45;
    const projectorWeight = ENEMIES.types.projector?.projectorPickWeight ?? 0.024;
    const weights = [
      ['critter', lerp(0.13, 0.08, depth)],
      ['gnat', lerp(0.11, 0.02, depth)],
      ['scout', lerp(0.1, 0.02, depth)],
      ['trooper', lerp(0.1, 0.04, depth)],
      ['leaper', lerp(0.1, 0.07, depth)],
      ['rammer', lerp(0.08, 0.1, depth)],
      ['hornet', lerp(0.06, 0.07, depth)],
      ['bomber', lerp(0.07, 0.04, depth)],
      ['tesla', lerp(0.04, 0.08, depth) * gate(0.08)],
      ['lancer', lerp(0.04, 0.08, depth) * gate(0.1)],
      ['brute', lerp(0.03, 0.06, depth) * gate(0.12)],
      ['rocketeer', lerp(0.04, 0.08, depth) * gate(0.12)],
      ['artillery', lerp(0.02, 0.07, depth) * gate(0.16)],
      ['splitter', lerp(0.05, 0.06, depth) * gate(0.18)],
      ['hatcher', lerp(0.02, 0.05, depth) * gate(0.2)],
      ['tether', lerp(0.035, 0.06, depth) * gate(0.22)],
      ['welder', lerp(0.0, 0.04, depth) * gate(0.25)],
      ['bulwark', lerp(0.0, 0.07, depth) * gate(0.3)],
      ['shrieker', lerp(0.0, 0.05, depth) * gate(0.42)],
      ['overseer', lerp(0.0, 0.04, depth) * gate(0.4)],
      ['giant', giantCapped ? 0 : lerp(0.0, 0.018, depth) * gate(0.25)],
      // Behemoth only shows up in the deepest Core ambient table (tiny weight).
      ['behemoth', behemothCapped ? 0 : lerp(0.0, 0.01, Math.pow(depth, 3)) * gate(0.55)],
      // Condor Carrier joins past mid-route only; capped at one alive-or-pending.
      ['carrier', carrierCapped || depth <= carrierMinDepth ? 0 : carrierWeight * Math.pow(depth, 2)],
      // 24th type: ground mine dispenser joins from the second district on.
      ['minelayer', minelayerCapped || depth <= minelayerMinDepth ? 0 : minelayerWeight * gate(minelayerMinDepth)],
      // 25th type: shield projector joins from mid-route on, capped at two.
      ['projector', projectorCapped || depth <= projectorMinDepth ? 0 : projectorWeight * gate(projectorMinDepth) * 0.8],
    ];
    // Modular expansion roster: each def carries its own depth gating, weights
    // and cap. The base 25-type table has far more total weight than the 10
    // expansion defs, so boost the expansion contribution and ramp it to full
    // weight over a short post-gate span: hard-gated at depth <= pickMinDepth
    // (no early Magcrane/Vulture), then ~30% combined share through mid/late.
    const EXPANSION_WEIGHT_MULT = 1.4;
    const EXPANSION_GATE_SPAN = 0.1;
    const expGate = (minDepth) =>
      depth <= minDepth ? 0 : clamp((depth - minDepth) / EXPANSION_GATE_SPAN, 0, 1);
    for (const plugin of EXPANSION_PLUGIN_LIST) {
      const id = plugin && plugin.id;
      const expSpec = id ? ENEMIES.types[id] : null;
      if (!expSpec) continue;
      const early = Number(expSpec.pickWeightEarly) || 0;
      const late = Number(expSpec.pickWeightLate) || 0;
      if (early <= 0 && late <= 0) continue;
      const cap = Number(expSpec.maxAlive) || 0;
      if (cap > 0 && this._typeCapReached(id, cap)) continue;
      const minD = Math.max(0, Number(expSpec.pickMinDepth) || 0);
      if (depth <= minD) continue;
      const w = lerp(early, late, depth) * expGate(minD) * EXPANSION_WEIGHT_MULT;
      if (w > 0) weights.push([id, w]);
    }
    let total = 0;
    for (const w of weights) if (w[1] > 0) total += w[1];
    let r = this.rand() * total;
    for (const [type, w] of weights) {
      if (w <= 0) continue;
      r -= w;
      if (r <= 0) return type;
    }
    return 'critter';
  }

  /** Cap check for gigantic units: one alive-or-pending of each gigantics type. */
  _giantCapReached(typeId) {
    if (typeId !== 'giant' && typeId !== 'behemoth') return false;
    return this._typeCapReached(typeId, 1);
  }

  /** Cap check for the Condor Carrier: one alive-or-pending dropship at a time. */
  _carrierCapReached() {
    return this._typeCapReached('carrier', ENEMIES.types.carrier?.carrierMaxAlive ?? 1);
  }

  /** Cap check for Mine Layers: two alive-or-pending at most. */
  _minelayerCapReached() {
    return this._typeCapReached('minelayer', ENEMIES.types.minelayer?.minelayerMaxAlive ?? 2);
  }

  /** Cap check for Shield Projectors: two alive-or-pending at most. */
  _projectorCapReached() {
    return this._typeCapReached('projector', ENEMIES.types.projector?.projectorMaxAlive ?? 2);
  }

  /** Shared alive-or-pending cap count for a single enemy type. */
  _typeCapReached(typeId, max) {
    if (!(max > 0)) return false;
    let count = 0;
    for (const e of this.enemies) if (e.alive && e.typeId === typeId) count++;
    for (const p of this.pending) if (p.typeId === typeId) count++;
    return count >= max;
  }

  /** Placement profile for a type: big units spawn further out and more spaced. */
  _spawnProfile(typeId) {
    const spec = ENEMIES.types[typeId] || {};
    const big = !!(spec.giant || spec.behemoth || spec.carrier || spec.spawnBig);
    return {
      big,
      minDist: big ? SPAWN_MIN_DIST_BIG : SPAWN_MIN_DIST_REGULAR,
      idealDist: big ? SPAWN_IDEAL_DIST_BIG : SPAWN_IDEAL_DIST_REGULAR,
      crowd: big ? SPAWN_CROWD_RADIUS_BIG : SPAWN_CROWD_RADIUS,
      maxDist: big ? 58 : 52,
    };
  }

  /**
   * Score-based spawn picker: keeps normal spawns 24-36 m from the player
   * (big units 30-48 m), strongly prefers map flanks / side lanes and 60-140
   * degree side arcs relative to the player's view, penalises dead-ahead and
   * directly-behind pop-ins, and only falls back to >=16 m boundary candidates
   * in tight spaces. `opts.hold` preserves hold-wave southern approach/flank
   * guarantees; `opts.ignoreCleared` is available for forced boss fallbacks.
   */
  _pickSpawn(typeId, farBias = 1, opts = null) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return null;
    if (farBias && typeof farBias === 'object') {
      opts = farBias;
      farBias = 1;
    }
    const options = opts || {};
    const world = this.world;
    const player = this.player;
    const target = world.target || { x: 0, z: 0 };
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const px = player.pos.x;
    const pz = player.pos.z;
    const yaw = Number.isFinite(player.yaw) ? player.yaw : 0;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const profile = this._spawnProfile(typeId);
    const hold = !!options.hold;
    const ignoreCleared = !!options.ignoreCleared;
    const far = clamp(Number.isFinite(farBias) ? farBias : 1, 0.65, 2.2);
    const holdMinTarget = options.minTargetDist != null ? options.minTargetDist : 12;
    const targetMinDist = options.minTargetDist != null ? options.minTargetDist : spec.ground ? 14 : 12;
    const strictMin = options.minDist != null ? options.minDist : hold ? 18 : profile.minDist;
    const relaxedMin = options.relaxedMin != null
      ? options.relaxedMin
      : hold
        ? 14
        : Math.min(SPAWN_RELAXED_MIN_DIST, Math.max(12, strictMin - 6));
    const ideal = hold ? 19 : profile.idealDist * far;
    const maxSampleDist = hold ? 32 : Math.min(60, Math.max(ideal + 16, profile.big ? 56 : 46));
    const attempts = profile.big ? 170 : 110;
    const holdAnchorX = target.x;
    const holdAnchorZ = target.z + 18;

    let bestStrict = null;
    let bestStrictScore = -Infinity;
    let bestRelaxed = null;
    let bestRelaxedScore = -Infinity;

    const tryCandidate = (x, z) => {
      x = clamp(x, -56, 56);
      z = clamp(z, zLo, zHi);
      if (!world.isLoadedAt(x, z)) return;
      if (!ignoreCleared && this.isAreaClearedZ(z)) return;
      if (Number.isFinite(options.hardDistrict)) {
        const area = this.areaAtZ(z);
        if (!area || area.chunk !== options.hardDistrict) return;
        if (Number.isFinite(options.hardAreaId) && area.id !== options.hardAreaId) return;
      }
      if (Math.hypot(x - target.x, z - target.z) < (hold ? holdMinTarget : targetMinDist)) return;
      const gy = world.groundHeightAt(x, z);
      let fy;
      if (spec.ground) {
        // ground walkers only spawn on solid dry street, never inside geometry
        if (gy < -0.15) return;
        fy = gy + spec.centerH;
        _v1.set(x, fy, z);
        if (world.sphereHit(_v1, spec.giant ? 1.2 : spec.radius + 0.5)) return;
        if (world.carHit(_v1, spec.radius + 0.4)) return;
        if (world.barrelHit(_v1, spec.radius)) return;
      } else {
        fy = Math.max(gy, 0) + spec.hover + this._rr(-0.5, 1.6);
        // don't materialise inside a tower
        _v1.set(x, fy, z);
        if (world.sphereHit(_v1, spec.radius + 0.6)) return;
      }
      // not on top of another unit / pending marker / dying wreck
      const crowdR = profile.crowd;
      for (const e of this.enemies) {
        if (!e.alive && !e.dying) continue;
        const er = e.spec && (e.spec.giant || e.spec.behemoth || e.spec.carrier) ? crowdR + 2 : crowdR;
        if (Math.hypot(x - e.pos.x, z - e.pos.z) < er) return;
      }
      for (const p of this.pending) {
        if (Math.hypot(x - p.pos.x, z - p.pos.z) < crowdR) return;
      }
      const dx = x - px;
      const dz = z - pz;
      const d = Math.hypot(dx, dz);
      // Player-relative angle from view forward: 0 = dead ahead, PI = behind.
      const theta = d > 1e-4 ? Math.acos(clamp((dx * fwdX + dz * fwdZ) / d, -1, 1)) : 0;
      const thetaDeg = (theta * 180) / Math.PI;
      const anchorX = hold ? holdAnchorX : px;
      const laneOffset = Math.abs(x - anchorX);
      const sideLane = Math.abs(x) / 56;
      let score = 0;
      // Distance band: open-street stand-off (24-36 regular, 30-48 big).
      score -= Math.abs(d - ideal) * (hold ? 0.28 : 0.55);
      // Side arcs relative to the player's view: reward 60-140 deg flanks,
      // penalise the camera cone and tiny-range directly-behind escape path.
      const sideArc = Math.sin(theta);
      score += 8.5 * Math.pow(Math.max(0, sideArc), 1.25);
      if (thetaDeg >= 60 && thetaDeg <= 140) score += 2.8;
      if (thetaDeg < 42) score -= (42 - thetaDeg) * 0.24;
      if (thetaDeg > 148) score -= ((thetaDeg - 148) / 32) * (d < 28 ? 4.2 : 2.0);
      // Flank / side-lane and wall-side alley bonuses.
      score += 4.6 * clamp(laneOffset / 26, 0, 1);
      score += 3.8 * sideLane;
      if (Math.abs(x) > 34) score += 1.8;
      if (Math.abs(x) > 46) score += 1.2;
      if (hold) {
        // Hold waves: southern approach + flanks outside the courtyard.
        score += 2.4 * clamp((z - target.z) / 26, -1, 1);
        if (Math.abs(x - target.x) > 18) score += 1.6;
      }
      score += this.rand() * 0.35;
      const pos = { x, y: fy, z, groundY: gy };

      if (d >= strictMin) {
        if (d < 34 && thetaDeg < 28) return; // never dead ahead in the camera cone
        if (d < 24 && thetaDeg < 50) return;
        if (d < 22 && thetaDeg > 160) return;
        if (score > bestStrictScore) {
          bestStrictScore = score;
          bestStrict = pos;
        }
      } else if (d >= relaxedMin) {
        // Tight-space fallback: keep clear of the close camera cone and the
        // player's immediate escape path instead of spawning on top of them.
        if (thetaDeg < 45) return;
        if (d < 22 && thetaDeg < 62) return;
        if (d < 22 && thetaDeg > 162) return;
        if (score > bestRelaxedScore) {
          bestRelaxedScore = score;
          bestRelaxed = pos;
        }
      }
    };

    for (let pass = 0; pass < 2; pass++) {
      const n = pass === 0 ? attempts : attempts + 40;
      for (let i = 0; i < n; i++) {
        let x;
        let z;
        if (hold) {
          const ang = this._rr(0, Math.PI * 2);
          const rad = this._rr(13, 30);
          x = holdAnchorX + Math.cos(ang) * rad;
          z = holdAnchorZ + Math.sin(ang) * rad;
          if (i % 3 === 0) {
            const side = this.rand() < 0.5 ? -1 : 1;
            x = target.x + side * this._rr(16, 34);
            z = target.z + this._rr(4, 30);
          }
        } else {
          const roll = this.rand();
          if (roll < 0.5) {
            // side lanes / flank alleys relative to the player's lane
            const side = this.rand() < 0.5 ? -1 : 1;
            x = px + side * this._rr(16, 46);
            if (i % 4 === 0) x = side * this._rr(26, 56);
            z = pz + this._rr(-30, 26);
          } else if (roll < 0.82) {
            // arc sampling around the player, biased toward the flanks
            const ang = this._rr(0, Math.PI * 2);
            const rad = this._rr(Math.max(relaxedMin, strictMin - 6), maxSampleDist);
            x = px + Math.cos(ang) * rad;
            z = pz + Math.sin(ang) * rad;
          } else if (roll < 0.92) {
            // ahead flank lanes
            const side = this.rand() < 0.5 ? -1 : 1;
            x = px + side * this._rr(18, 44);
            z = pz - this._rr(strictMin, 46) * far;
          } else {
            // rear-side flank lanes
            const side = this.rand() < 0.5 ? -1 : 1;
            x = px + side * this._rr(18, 44);
            z = pz + this._rr(10, 34);
          }
        }
        tryCandidate(x, z);
      }
      if (bestStrict) break;
    }
    if (bestStrict) return bestStrict;
    if (bestRelaxed) return bestRelaxed;
    return null;
  }

  _queueSpawn(typeId, pos, delay, opts = null) {
    const spec = ENEMIES.types[typeId];
    const groundY = pos.groundY ?? this.world.groundHeightAt(pos.x, pos.z);
    const marker = new THREE.Group();
    marker.position.set(pos.x, 0, pos.z);

    const isGnat = !!spec.gnat;
    const isCarrier = !!spec.carrier;
    const isExp = !!EXPANSION_PLUGINS[typeId];
    const expBig = !!spec.spawnBig;
    const tinted = spec.ram || spec.critter || isGnat || isCarrier || !!spec.minelayer || !!spec.projector || isExp;
    const beamColor = tinted ? spec.color : spec.ground ? 0xffc24a : 0xff5a22;
    const ringColor = tinted ? spec.color : spec.ground ? 0xffd76a : 0xff7a2a;
    const beamMat = new THREE.MeshBasicMaterial({
      color: beamColor,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beamH = isGnat ? 8 : spec.giant ? 65 : isCarrier ? 42 : expBig ? 38 : spec.ground ? (spec.critter ? 8 : 10) : 20;
    const beamScale = isGnat ? 0.5 : spec.giant ? 5.25 : isCarrier ? 2.2 : expBig ? 1.9 : spec.ground ? (spec.critter ? 0.58 : spec.ram ? 0.95 : 0.75) : 1;
    const beam = new THREE.Mesh(SPAWN_MARKER_GEO.beam, beamMat);
    beam.position.y = groundY + beamH * 0.45;
    beam.scale.set(beamScale, beamH / 18, beamScale);
    beam.renderOrder = 4;
    marker.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const ring = new THREE.Mesh(SPAWN_MARKER_GEO.ring, ringMat);
    ring.position.y = groundY + 0.09;
    marker.add(ring);
    const ring2Mat = ringMat.clone();
    const ring2 = new THREE.Mesh(SPAWN_MARKER_RING2, ring2Mat);
    ring2.position.y = groundY + 0.1;
    marker.add(ring2);

    const glowMat = new THREE.SpriteMaterial({
      map: this.fx.glowTexture,
      color: ringColor,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, pos.y, 0);
    glow.scale.setScalar(isGnat ? 1.7 : spec.giant ? 13 : isCarrier ? 7.5 : expBig ? 5.2 : spec.ground ? 2.6 : 3.2);
    marker.add(glow);

    this.group.add(marker);
    const entry = {
      typeId,
      pos: pos.clone ? pos.clone() : { ...pos },
      timer: delay,
      total: delay,
      group: marker,
      beamMat,
      ring,
      ring2,
      ringMat,
      ring2Mat,
      glow,
      glowMat,
      groundY,
      ground: spec.ground,
      glowScale: isGnat ? 1.7 : spec.giant ? 13 : isCarrier ? 7.0 : expBig ? 4.8 : spec.ground ? 2.4 : 3.0,
      ringScale: isGnat ? 0.5 : spec.giant ? 6.5 : isCarrier ? 3.0 : expBig ? 1.7 : 1,
      pack: !!(opts && opts.pack),
      packIndex: (opts && opts.packIndex) || 0,
      ignoreCleared: !!(opts && opts.ignoreCleared),
    };
    this.pending.push(entry);
    const silent = !!(opts && opts.suppressWarning);
    if (!silent && this.game.onEnemySpawnWarning) this.game.onEnemySpawnWarning(typeId, entry.pos);
    if (!silent && this.audio.enemyAlert) {
      const heavyAlert =
        typeId === 'brute' ||
        typeId === 'bomber' ||
        typeId === 'rammer' ||
        typeId === 'giant' ||
        typeId === 'behemoth' ||
        typeId === 'carrier' ||
        typeId === 'projector' ||
        expBig;
      this.audio.enemyAlert(heavyAlert);
    }
    return entry;
  }

  _rollCritterPackSize(ramp = null) {
    const pack = ENEMIES.critterPack || [3, 5];
    const min = Math.max(1, Math.round(pack[0] ?? 3));
    const max = Math.max(min, Math.round(pack[1] ?? min));
    const r = ramp === null ? this._routeRamp() : ramp;
    // early packs stay at the floor and only widen toward the config range
    const earlyMax = Math.min(max, EARLY_CRITTER_PACK);
    const capMax = Math.max(min, Math.round(lerp(earlyMax, max, r)));
    return min + Math.floor(this.rand() * (capMax - min + 1));
  }

  _pickCritterPackPositions(base, count, hardDistrict = undefined, hardAreaId = undefined) {
    const spec = ENEMIES.types.critter;
    const player = this.player;
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const positions = [
      {
        x: base.x,
        y: base.y ?? base.groundY + spec.centerH,
        z: base.z,
        groundY: base.groundY ?? world.groundHeightAt(base.x, base.z),
      },
    ];
    for (let i = 1; i < count; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 16 && !placed; attempt++) {
        const ang = this._rr(0, Math.PI * 2);
        const rad = this._rr(1.3, 3.6);
        const x = clamp(base.x + Math.cos(ang) * rad, -56, 56);
        const z = clamp(base.z + Math.sin(ang) * rad, zLo, zHi);
        if (this.isAreaClearedZ(z)) continue;
        if (Number.isFinite(hardDistrict)) {
          const area = this.areaAtZ(z);
          if (!area || area.chunk !== hardDistrict) continue;
          if (Number.isFinite(hardAreaId) && area.id !== hardAreaId) continue;
        }
        if (Math.hypot(x - player.pos.x, z - player.pos.z) < SPAWN_RELAXED_MIN_DIST) continue;
        if (Math.hypot(x - world.target.x, z - world.target.z) < 12) continue;
        if (!world.isLoadedAt(x, z)) continue;
        const gy = world.groundHeightAt(x, z);
        if (gy < -0.15) continue;
        const y = gy + spec.centerH;
        _v1.set(x, y, z);
        if (world.sphereHit(_v1, spec.radius + 0.5)) continue;
        if (world.carHit(_v1, spec.radius + 0.35)) continue;
        if (world.barrelHit(_v1, spec.radius)) continue;
        let crowded = false;
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(x - e.pos.x, z - e.pos.z) < 2.6) {
            crowded = true;
            break;
          }
        }
        if (!crowded) {
          for (const p of this.pending) {
            if (Math.hypot(x - p.pos.x, z - p.pos.z) < 2.4) {
              crowded = true;
              break;
            }
          }
        }
        if (!crowded) {
          for (const q of positions) {
            if (Math.hypot(x - q.x, z - q.z) < 1.35) {
              crowded = true;
              break;
            }
          }
        }
        if (crowded) continue;
        positions.push({ x, y, z, groundY: gy });
        placed = true;
      }
    }
    return positions;
  }

  _queueCritterPack(basePos, delay, count = null, hardDistrict = undefined, hardAreaId = undefined) {
    const want = count ?? this._rollCritterPackSize();
    if (want <= 0) return 0;
    const positions = this._pickCritterPackPositions(basePos, want, hardDistrict, hardAreaId);
    if (!positions.length) return 0;
    if (this.audio.critterChitter) this.audio.critterChitter(0.9 + this.rand() * 0.25);
    for (let i = 0; i < positions.length; i++) {
      this._queueSpawn('critter', positions[i], delay + i * 0.1, {
        pack: true,
        packIndex: i,
        suppressWarning: i > 0,
      });
    }
    return positions.length;
  }

  _rollGnatPackSize(ramp = null) {
    const r = ramp === null ? this._routeRamp() : ramp;
    const min = Math.max(1, Math.round(lerp(Math.min(GNAT_PACK_MIN, EARLY_GNAT_PACK), GNAT_PACK_MIN, r)));
    const max = Math.max(min, Math.round(lerp(Math.min(GNAT_PACK_MAX, EARLY_GNAT_PACK), GNAT_PACK_MAX, r)));
    return min + Math.floor(this.rand() * (max - min + 1));
  }

  _pickGnatPackPositions(base, count, hardDistrict = undefined, hardAreaId = undefined) {
    const spec = ENEMIES.types.gnat;
    const player = this.player;
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const baseGy = base.groundY ?? world.groundHeightAt(base.x, base.z);
    const positions = [
      {
        x: base.x,
        y: base.y ?? baseGy + spec.hover,
        z: base.z,
        groundY: baseGy,
      },
    ];
    for (let i = 1; i < count; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 16 && !placed; attempt++) {
        const ang = this._rr(0, Math.PI * 2);
        const rad = this._rr(1.5, 3.0);
        const x = clamp(base.x + Math.cos(ang) * rad, -56, 56);
        const z = clamp(base.z + Math.sin(ang) * rad, zLo, zHi);
        if (this.isAreaClearedZ(z)) continue;
        if (Number.isFinite(hardDistrict)) {
          const area = this.areaAtZ(z);
          if (!area || area.chunk !== hardDistrict) continue;
          if (Number.isFinite(hardAreaId) && area.id !== hardAreaId) continue;
        }
        if (Math.hypot(x - player.pos.x, z - player.pos.z) < SPAWN_RELAXED_MIN_DIST) continue;
        if (Math.hypot(x - world.target.x, z - world.target.z) < 12) continue;
        if (!world.isLoadedAt(x, z)) continue;
        const gy = world.groundHeightAt(x, z);
        const y = clamp(gy + spec.hover + this._rr(-0.5, 1.2), gy + 1.5, 24);
        _v1.set(x, y, z);
        if (world.sphereHit(_v1, spec.radius + 0.6)) continue;
        if (world.carHit(_v1, spec.radius + 0.2)) continue;
        let crowded = false;
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(x - e.pos.x, z - e.pos.z) < 1.3) {
            crowded = true;
            break;
          }
        }
        if (!crowded) {
          for (const p of this.pending) {
            if (Math.hypot(x - p.pos.x, z - p.pos.z) < 1.2) {
              crowded = true;
              break;
            }
          }
        }
        if (!crowded) {
          for (const q of positions) {
            if (Math.hypot(x - q.x, z - q.z) < 1.0) {
              crowded = true;
              break;
            }
          }
        }
        if (crowded) continue;
        positions.push({ x, y, z, groundY: gy });
        placed = true;
      }
    }
    return positions;
  }

  /**
   * Queue a gnat swarm as one telegraphed pack (5-7 markers clustered 1.5-3 m
   * around basePos). Only the first marker raises the spawn warning/alert; pack
   * markers still count toward ENEMIES.maxAlive. Scripted waves can call this
   * directly to deploy a pack, while _queueSpawn('gnat', pos, delay) remains a
   * single-gnat spawn.
   */
  _queueGnatPack(basePos, delay, count = null, hardDistrict = undefined, hardAreaId = undefined) {
    const room = ENEMIES.maxAlive - (this.count + this.pending.length);
    if (room <= 0) return 0;
    const want = Math.min(count ?? this._rollGnatPackSize(), room);
    if (want <= 0) return 0;
    const positions = this._pickGnatPackPositions(basePos, want, hardDistrict, hardAreaId);
    if (!positions.length) return 0;
    if (this.audio.critterChitter) this.audio.critterChitter(1.25 + this.rand() * 0.25);
    for (let i = 0; i < positions.length; i++) {
      this._queueSpawn('gnat', positions[i], delay + i * 0.07, {
        pack: true,
        packIndex: i,
        suppressWarning: i > 0,
      });
    }
    return positions.length;
  }

  _removePending(i, spawn) {
    const p = this.pending[i];
    this.group.remove(p.group);
    p.beamMat.dispose();
    p.ringMat.dispose();
    p.ring2Mat.dispose();
    p.glowMat.dispose();
    this.pending.splice(i, 1);
    if (spawn) {
      const e = this._spawnEnemy(p.typeId, p.pos);
      if (e && this.audio.enemySpawn && (!p.pack || p.packIndex === 0)) {
        this.audio.enemySpawn(
          p.typeId === 'brute' || p.typeId === 'bomber' || p.typeId === 'rammer' || p.typeId === 'giant' || p.typeId === 'behemoth' || p.typeId === 'carrier',
        );
      }
    }
  }

  // =========================================================================
  // Guaranteed live section pressure
  // =========================================================================

  /** Count actual spawned hostiles physically inside a district's chunk. */
  _countDistrictHostiles(district) {
    let n = 0;
    for (const e of this.enemies) {
      if (!e.alive || e.brood) continue;
      const area = e.pos ? this.areaAtZ(e.pos.z) : null;
      if (area && area.chunk === district) n++;
    }
    return n;
  }

  /** Candidate single-body hostile types: the rolled roster type, then simple ones. */
  _livePressureTypes() {
    const rolled = this._pickType();
    if (LIVE_PRESSURE_ALLOWED.has(rolled)) {
      return [rolled, ...LIVE_PRESSURE_SIMPLE.filter((t) => t !== rolled)];
    }
    return LIVE_PRESSURE_SIMPLE;
  }

  /** Spawn one valid hostile immediately inside the target district section. */
  _forceLiveSectionHostile(district, areaId) {
    const attempts = [
      { hardDistrict: district, hardAreaId: areaId },
      { hardDistrict: district, hardAreaId: areaId, minTargetDist: 8, minDist: 12, relaxedMin: 10 },
    ];
    for (const typeId of this._livePressureTypes()) {
      const spec = ENEMIES.types[typeId];
      if (!spec) continue;
      for (const opts of attempts) {
        const pos = this._pickSpawn(typeId, 1, opts);
        if (!pos) continue;
        const enemy = this._spawnEnemy(typeId, pos);
        if (!enemy) continue;
        if (this.game.onEnemySpawnWarning) this.game.onEnemySpawnWarning(typeId, enemy.pos);
        const heavy =
          typeId === 'brute' ||
          typeId === 'bomber' ||
          typeId === 'rammer' ||
          typeId === 'giant' ||
          typeId === 'behemoth' ||
          typeId === 'carrier' ||
          typeId === 'minelayer' ||
          typeId === 'projector';
        if (this.audio.enemySpawn) this.audio.enemySpawn(heavy);
        return enemy;
      }
    }
    return null;
  }

  /**
   * While a gated objective's district section is uncleared, keep at least one
   * actual spawned hostile alive in that district: accelerate the soonest
   * pending marker in the district, or spawn a valid hostile immediately when
   * no marker is waiting. Runs after the normal ambient spawn pass and stops
   * as soon as the section clears, hold starts or the game leaves play.
   */
  _ensureLiveSectionPressure(dt, district, areaId) {
    if (this._livePressureCooldown > 0) {
      this._livePressureCooldown = Math.max(0, this._livePressureCooldown - dt);
    }
    if (!this._districtHasUncleared(district)) return;
    if (this._countDistrictHostiles(district) > 0) return;
    let soonest = null;
    for (const p of this.pending) {
      const area = this.areaAtZ(p.pos.z);
      if (!area || area.chunk !== district) continue;
      if (!soonest || p.timer < soonest.timer) soonest = p;
    }
    if (soonest) {
      if (soonest.timer > 0.05) soonest.timer = 0.05;
      return;
    }
    if (this._livePressureCooldown > 0) return;
    const enemy = this._forceLiveSectionHostile(district, areaId);
    if (enemy) {
      this.spawnCounter++;
      this.spawnTimer = Math.min(Number.isFinite(this.spawnTimer) ? this.spawnTimer : 0.6, 0.6);
    } else {
      this._livePressureCooldown = 0.15;
    }
  }

  // =========================================================================
  // Enemy creation
  // =========================================================================

  _spawnEnemy(typeId, presetPos = null) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return null;
    let pos = presetPos;
    if (!pos) {
      pos = this._pickSpawn(typeId);
      if (!pos) return null;
    }
    const ground = !!spec.ground;
    const expPlugin = EXPANSION_PLUGINS[typeId] || null;
    let visual;
    if (expPlugin && typeof expPlugin.buildMesh === 'function') visual = expPlugin.buildMesh(this, typeId);
    else if (spec.minelayer) visual = this._buildMinelayerMesh(typeId);
    else if (spec.projector) visual = this._buildProjectorMesh(typeId);
    else if (spec.carrier) visual = this._buildCarrierMesh(typeId);
    else if (spec.behemoth) visual = this._buildBehemothMesh(typeId);
    else if (spec.giant) visual = this._buildGiantMesh(typeId);
    else if (spec.splitter) visual = this._buildSplitterMesh(typeId);
    else if (spec.tether) visual = this._buildTetherMesh(typeId);
    else if (spec.rocketeer) visual = this._buildRocketeerMesh(typeId);
    else if (spec.shrieker) visual = this._buildShriekerMesh(typeId);
    else if (spec.overseer) visual = this._buildOverseerMesh(typeId);
    else if (spec.artillery) visual = this._buildArtilleryMesh(typeId);
    else if (spec.bulwark) visual = this._buildBulwarkMesh(typeId);
    else if (spec.gnat) visual = this._buildGnatMesh(typeId);
    else if (spec.hatcher) visual = this._buildHatcherMesh(typeId);
    else if (spec.leaper) visual = this._buildLeaperMesh(typeId);
    else if (spec.tesla) visual = this._buildTeslaMesh(typeId);
    else if (spec.lancer) visual = this._buildLancerMesh(typeId);
    else if (spec.airRam) visual = this._buildHornetMesh(typeId);
    else if (spec.support) visual = this._buildWelderMesh(typeId);
    else if (spec.ram && ground) visual = this._buildRammerMesh(typeId);
    else if (spec.critter) visual = this._buildCritterMesh(typeId);
    else if (ground) visual = this._buildWalkerMesh(typeId);
    else visual = this._buildDroneMesh(typeId);
    // Central material detail pass: applies shared procedural maps to every
    // opaque MeshStandardMaterial while keeping transparent FX materials intact.
    this.enemyMaterials.upgradeVisual(visual.root, typeId);
    const startPos = new THREE.Vector3(pos.x, pos.y, pos.z);
    visual.root.position.copy(startPos);
    visual.root.scale.setScalar(0.01);
    this.group.add(visual.root);

    const id = this.nextId++;
    // Difficulty durability: the preset's enemyHpMult scales every hull and
    // enemyShieldMult scales bulwark shields. Gigantic units also use the
    // preset's giantHpMult (EASY 0.65x, MEDIUM 0.8x, HARD 1.0x) so first runs
    // and medium runs can bring one down without the HARD-sized hull.
    const preset = this.game && this.game.difficultyPreset;
    const hpMult = (preset && preset.enemyHpMult) || 1;
    const shieldMult = (preset && preset.enemyShieldMult) || hpMult;
    const presetGiantMult = preset && Number.isFinite(preset.giantHpMult)
      ? preset.giantHpMult
      : this.game && this.game.difficulty === 'easy'
        ? 0.65
        : 1;
    const giantHpMult = spec.giant ? presetGiantMult : 1;
    const hullHp = spec.hp * hpMult * giantHpMult;
    const shieldHp = (spec.shieldHp ?? 0) * shieldMult;
    const enemy = {
      id,
      typeId,
      spec,
      ground,
      root: visual.root,
      tilt: visual.tilt,
      accentMat: visual.accentMat,
      eyeMat: visual.eyeMat,
      rotors: visual.rotors,
      legs: visual.legs,
      wheels: visual.wheels || [],
      rings: visual.rings || [],
      wings: visual.wings || [],
      shards: visual.shards || [],
      tendrils: visual.tendrils || [],
      turret: visual.turret || null,
      barrel: visual.barrel || null,
      barrelMats: visual.barrelMats || null,
      radar: visual.radar || null,
      ammoPod: visual.ammoPod || null,
      eyeGlow: visual.eyeGlow,
      engineGlow: visual.engineGlow,
      muzzleGlow: visual.muzzleGlow || null,
      thrusters: visual.thrusters || [],
      thrusterMat: visual.thrusterMat || null,
      bayDoors: visual.bayDoors || null,
      bayMat: visual.bayMat || null,
      bayGlow: visual.bayGlow || null,
      bayGlowMat: visual.bayGlowMat || null,
      shield: visual.shield || null,
      shieldMat: visual.shieldMat || null,
      pulseRing: visual.pulseRing || null,
      pulseRingMat: visual.pulseRingMat || null,
      aimLine: visual.aimLine || null,
      healBeam: visual.healBeam || null,
      tetherGroup: visual.tetherGroup || null,
      tetherMat: visual.tetherMat || null,
      tetherBeams: visual.tetherBeams || null,
      pos: startPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      orbitAngle: this._rr(0, Math.PI * 2),
      orbitDir: this.rand() > 0.5 ? 1 : -1,
      orbitSpeed: spec.gnat ? this._rr(0.7, 1.15) : this._rr(0.13, 0.22),
      prefDist: spec.prefDist * this._rr(0.88, 1.14),
      phase: this._rr(0, Math.PI * 2),
      hp: hullHp,
      maxHp: hullHp,
      shieldHp,
      shieldMax: shieldHp,
      shieldBroken: false,
      pulseCooldown: 0,
      radius: spec.radius,
      alive: true,
      spawning: true,
      spawnT: 0,
      spawnDur: spec.carrier ? 0.65 : ground ? 0.42 : 0.48,
      flash: 0,
      fireFlash: 0,
      fireTimer:
        spec.artillery || spec.gnat || spec.tesla || spec.rocketeer || spec.shrieker || spec.overseer || spec.splitter
          ? this._rr(spec.fireMin, spec.fireMax)
          : this._rr(2.2, 4.4),
      score: spec.score,
      scale: spec.scale,
      brood: false,
      leapState: 'stalk',
      leapT: 0,
      leapCooldown: this._rr(0.5, 1.4),
      walkPhase: this._rr(0, Math.PI * 2),
      strafeDir: this.rand() > 0.5 ? 1 : -1,
      strafeTimer: this._rr(1.4, 3.0),
      stuckT: 0,
      ramState: 'stalk',
      ramT: 0,
      ramCooldown: this._rr(0, 0.35),
      chargeDirX: 0,
      chargeDirY: 0,
      chargeDirZ: -1,
      chargeT: 0,
      chargeTMax: 0,
      healTarget: null,
      healScanT: 0,
      healFxT: 0,
      healing: false,
      path: null,
      pathIndex: 0,
      navTimer: 0.45 + ((id * 0.137) % 0.35),
      navGoalX: 0,
      navGoalZ: 0,
      navBlocked: false,
      aggroTarget: null,
      airDetourT: 0,
      airDetourSide: (id & 1) ? 1 : -1,
      airDetourX: 0,
      airDetourY: 0,
      airDetourZ: 0,
      airStuckT: 0,
      chitterT: this._rr(2.5, 6.5),
      buffedBy: null,
      buffMove: 1,
      buffFire: 1,
      buffing: false,
      buffTargets: spec.overseer ? new Array(OVERSEER_TETHER_MAX).fill(null) : null,
      buffTargetCount: 0,
      burstLeft: 0,
      burstT: 0,
      // new-unit state
      generation: 0,
      tethered: false,
      tetherT: 0,
      giantStompT: 0,
      giantStompCd: spec.giant ? this._rr(1.4, 2.4) : 0,
      giantWindup: false,
      giantWindupMax: spec.stompWindup ?? GIANT_STOMP_WINDUP,
      bulldozeTimer: 0,
      // Behemoth siege salvo state + ground aim marker
      salvoPhase: 'idle',
      salvoT: 0,
      salvoLeft: 0,
      salvoGapT: 0,
      salvoWarn: null,
      salvoWarnMat: null,
    };
    enemy.visual = visual;
    enemy.expPlugin = expPlugin;
    enemy.isExpansion = !!expPlugin;
    if (spec.carrier) {
      // Condor Carrier state machine + test-visible counters. Starts in approach;
      // _setCarrierState cycles approach -> attack -> drop -> retreat -> approach.
      enemy.orbitSpeed = this._rr(spec.carrierOrbitSpeedMin ?? 0.2, spec.carrierOrbitSpeedMax ?? 0.3);
      enemy.carrierState = 'approach';
      enemy.carrierStateT = 0;
      enemy.carrierHornPlayed = false;
      enemy.carrierPhase = 'idle';
      enemy.carrierPhaseT = 0;
      enemy.carrierShotKind = 'burst';
      enemy.carrierNextShotT = spec.carrierFirstShotDelay ?? 0.7;
      enemy.carrierBurstLeft = 0;
      enemy.carrierBurstGapT = 0;
      enemy.carrierMuzzleSide = 1;
      enemy.carrierFireCycle = 0;
      enemy.carrierAttackT = 0;
      enemy.carrierDropStage = 'descend';
      enemy.carrierDropX = null;
      enemy.carrierDropZ = null;
      enemy.carrierDropDeployed = false;
      enemy.carrierDropSpawned = 0;
      enemy.carrierDropFxT = 0;
      enemy.carrierBay = 0;
      enemy.carrierBayT = 0;
      enemy.carrierDropSetsDone = 0;
      enemy.droppedCount = 0;
      enemy.carrierRetreatX = null;
      enemy.carrierRetreatZ = null;
      enemy.carrierThrust = 1;
      enemy.carrierWarn = null;
      enemy.carrierWarnMat = null;
    }
    if (spec.minelayer) {
      enemy.mineCooldownT = this._rr(spec.fireMin ?? 1.4, spec.fireMax ?? 2.0);
      enemy.mineWindupT = 0;
      enemy.mineWindupMax = spec.mineWindup ?? 0.45;
      enemy.mineTargetX = 0;
      enemy.mineTargetZ = 0;
      enemy.mineBeepT = 0;
      enemy.minesLaid = 0;
    }
    if (spec.projector) {
      const linkMax = Math.max(1, Math.round(spec.linkMax ?? PROJECTOR_LINK_DEFAULT));
      enemy.links = new Array(linkMax).fill(null);
      enemy.linkedTargets = enemy.links;
      enemy.linkCount = 0;
      enemy.linkScanT = 0.35 + this._rr(0, 0.3);
      enemy.linkPulseT = 0;
      enemy.linkGroup = null;
      enemy.linkBeams = null;
      enemy.linkMat = null;
      this._initProjectorLinks(enemy);
    }
    this._initBoss(enemy);
    if (expPlugin && typeof expPlugin.init === 'function') expPlugin.init(this, enemy);
    if (!ground) {
      const w = this.world;
      this._airEject(enemy, 64, 1.2, 27, w.zMin + 3, w.zMax - 3);
    }
    this.enemies.push(enemy);
    return enemy;
  }

  // =========================================================================
  // Boss / weak-point model, stagger, phases and projector shield link setup
  // =========================================================================

  /** Build the per-enemy boss state (weak points, stagger meter, phase defs). */
  _initBoss(e) {
    const spec = e.spec;
    const cfg = spec.boss;
    if (!cfg || !Array.isArray(cfg.weakPoints) || !cfg.weakPoints.length) return;
    const scale = e.scale || spec.scale || 1;
    const phaseDefs = Array.isArray(cfg.phases) ? cfg.phases : [];
    const weakPoints = cfg.weakPoints.map((w) => {
      const maxHp = Math.max(1, e.maxHp * (w.hpFrac ?? 0.1));
      return {
        id: w.id,
        name: w.name || w.id,
        offset: w.offset || [0, 0, 0],
        radius: w.radius ?? 1.1,
        damageMult: w.damageMult ?? 1,
        hpFrac: w.hpFrac ?? 0.1,
        hp: maxHp,
        maxHp,
        broken: false,
        crit: !!w.crit,
        effect: w.effect || null,
        staggerAdd: w.staggerAdd ?? cfg.breakStagger ?? 26,
        breakDamageFrac: w.breakDamageFrac ?? 0,
        color: w.color || '#ffd28a',
        marker: null,
      };
    });
    e.boss = {
      type: e.typeId,
      name: spec.name || e.typeId,
      phase: 1,
      phaseCount: 1 + phaseDefs.length,
      phaseDefs,
      phaseT: 0,
      stagger: 0,
      staggerMax: cfg.staggerMax ?? 100,
      staggered: false,
      staggeredT: 0,
      staggeredMax: 0,
      staggerDecayT: 0,
      staggerCount: 0,
      staggerDamageMult: cfg.staggerDamageMult ?? 1.25,
      mods: { ...BOSS_MODS_DEFAULT },
      fxT: 0,
      weakPoints,
      config: cfg,
    };
    // faint additive locator glow on every destructible part
    const markers = [];
    if (e.tilt) {
      for (const wp of weakPoints) {
        const mat = new THREE.SpriteMaterial({
          map: this.fx.glowTexture,
          color: wp.color,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          fog: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(wp.offset[0], wp.offset[1], wp.offset[2]);
        sprite.scale.setScalar((wp.radius * 2.1) / Math.max(0.001, scale));
        sprite.renderOrder = 3;
        e.tilt.add(sprite);
        wp.marker = sprite;
        markers.push(sprite);
        wp._markerBaseOpacity = wp.crit ? 0.3 : 0.24;
      }
    }
    e.bossMarkers = markers;
    e.staggered = false;
    e.stagger = 0;
    e.staggerMax = e.boss.staggerMax;
    e.staggeredT = 0;
    e.bossPhase = 1;
    if (spec.carrier) {
      e.thrusterBroken = { L: false, R: false };
      e.thrusterBrokenCount = 0;
      e.carrierGrounded = false;
      e.carrierGroundX = null;
      e.carrierGroundZ = null;
      e.carrierGroundY = 0;
      e.carrierSmokeT = 0;
      e.carrierCrashPlayed = false;
    }
    if (spec.giant) {
      e.kneeBroken = 0;
      e.reactorBroken = false;
    }
    if (spec.behemoth) {
      e.cannonBroken = false;
      e.ammoPodBroken = false;
    }
    this._recomputeBossMods(e);
  }

  /** Recompute cumulative phase multipliers from the boss phase definitions. */
  _recomputeBossMods(e) {
    const b = e.boss;
    if (!b) return;
    const mods = { ...BOSS_MODS_DEFAULT };
    for (let i = 0; i < b.phase - 1 && i < b.phaseDefs.length; i++) {
      const p = b.phaseDefs[i];
      if (!p) continue;
      mods.speed *= p.speedMult ?? 1;
      mods.stompCooldown *= p.stompCooldownMult ?? 1;
      mods.stompWindup *= p.stompWindupMult ?? 1;
      mods.bulldozeTick *= p.bulldozeTickMult ?? 1;
      mods.fireRate *= p.fireRateMult ?? 1;
      mods.windup *= p.windupMult ?? 1;
      mods.glow *= p.glowMult ?? 1;
    }
    b.mods = mods;
  }

  /** Advance boss phase as hull HP crosses configured thresholds. */
  _syncBossPhase(e) {
    const b = e.boss;
    if (!b) return;
    if (!(e.hp > 0)) return;
    const frac = clamp(e.hp / Math.max(1e-6, e.maxHp), 0, 1);
    let phase = 1;
    for (const p of b.phaseDefs) if (frac <= (p.hp ?? 0)) phase++;
    if (phase > b.phase) {
      const from = b.phase;
      b.phase = Math.min(b.phaseCount, phase);
      this._recomputeBossMods(e);
      this._enterBossPhase(e, b.phase, from);
    }
  }

  /** Phase transition cue: roar audio, shockwave/light FX, screen shake. */
  _enterBossPhase(e, phase, from) {
    const b = e.boss;
    if (!b) return;
    const cfg = e.spec.boss || {};
    b.phaseT = 0;
    b.phaseFxT = 0.6;
    e.fireFlash = 1;
    e.bossPhase = phase;
    const col = cfg.phaseColor || '#ff8a2a';
    if (this.fx) {
      if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(e.pos, col, 1.8 + phase * 0.5, 0.35);
      if (this.fx.impactSparks) this.fx.impactSparks(e.pos, col, 1.4);
      if (this.fx.stompShockwave && e.ground) this.fx.stompShockwave(e.pos, 5.5);
      if (this.fx.debris && this.fx.debris.enemyBurst) this.fx.debris.enemyBurst(e.pos, 0.45);
    }
    if (this.audio.bossPhase) this.audio.bossPhase(phase);
    const player = this.player;
    if (player && player.addShake && this.game && this.game.state === 'playing') {
      const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
      const prox = clamp(1 - d / 45, 0, 1);
      player.addShake(Math.min(0.42, 0.12 + prox * 0.3));
    }
  }

  /** Per-frame boss housekeeping: stagger timer/decay, phase sync, FX, markers. */
  _updateBossState(e, dt, playing) {
    const b = e.boss;
    if (!b) return;
    const cfg = e.spec.boss || {};
    b.phaseT += dt;
    if (b.staggered) {
      b.staggeredT = Math.max(0, b.staggeredT - dt);
      if (b.staggeredT <= 0) {
        b.staggered = false;
        b.stagger = 0;
        b.staggerMax = Math.min(
          (cfg.staggerMax ?? 100) * (cfg.staggerResistCap ?? 2.4),
          b.staggerMax * (cfg.staggerResistMult ?? 1.2),
        );
        b.staggerDecayT = cfg.staggerDelay ?? 1.6;
      }
    } else {
      b.staggerDecayT = Math.max(0, (b.staggerDecayT ?? 0) - dt);
      if (b.staggerDecayT <= 0 && b.stagger > 0) {
        b.stagger = Math.max(0, b.stagger - (cfg.staggerDecay ?? 6) * dt);
      }
    }
    this._syncBossPhase(e);
    e.staggered = b.staggered;
    e.staggeredT = b.staggeredT;
    e.stagger = b.stagger;
    e.staggerMax = b.staggerMax;
    e.bossPhase = b.phase;

    if (playing) {
      b.fxT = (b.fxT ?? 0) - dt;
      if (b.fxT <= 0) {
        b.fxT = this._rr(0.42, 0.86);
        const col = cfg.fxColor || '#ff9a3a';
        if (b.staggered) {
          _bossTmp.set(e.pos.x, e.pos.y + (e.ground ? (e.spec.centerH || 2) * 0.45 : 0.3), e.pos.z);
          if (this.fx.impactSparks) this.fx.impactSparks(_bossTmp, '#ffe2a0', 1.0);
        } else if (b.phase > 1) {
          _bossTmp.set(
            e.pos.x + this._rr(-0.6, 0.6),
            e.pos.y + (e.ground ? (e.spec.centerH || 2) * 0.3 : 0.4),
            e.pos.z + this._rr(-0.6, 0.6),
          );
          if (this.fx.enemyTrail) this.fx.enemyTrail(_bossTmp, col);
        }
        if (e.spec.behemoth && e.cannonBroken) {
          const wp = b.weakPoints.find((w) => w.id === 'cannon');
          if (wp) {
            this._weakPointWorldPos(e, wp, _wpTmp);
            if (this.fx.dustPuff) this.fx.dustPuff(_wpTmp, 0.6);
            if (this.fx.impactSparks) this.fx.impactSparks(_wpTmp, '#ffd28a', 0.9);
          }
        }
      }
      // damaged / grounded Condor Carrier smoke plume from broken nacelles
      if (e.spec.carrier && (e.carrierGrounded || this._carrierThrusterBrokenCount(e) > 0)) {
        e.carrierSmokeT = (e.carrierSmokeT ?? 0) - dt;
        if (e.carrierSmokeT <= 0) {
          e.carrierSmokeT = e.carrierGrounded ? 0.1 : 0.16;
          const s = e.scale || e.spec.scale || 1;
          const lx = (e.thrusterBroken && e.thrusterBroken.L ? -0.82 : 0.82) * s;
          const lz = 0.92 * s;
          const cosY = Math.cos(e.yaw);
          const sinY = Math.sin(e.yaw);
          _bossTmp.set(e.pos.x + lx * cosY + lz * sinY, e.pos.y + 0.1 * s, e.pos.z - lx * sinY + lz * cosY);
          if (this.fx.dustPuff) this.fx.dustPuff(_bossTmp, e.carrierGrounded ? 0.9 : 0.55);
          if (e.carrierGrounded && this.fx.impactSparks && this.rand() < 0.4) {
            this.fx.impactSparks(_bossTmp, '#ffc45a', 0.8);
          }
        }
      }
    }

    // pulsing locator glow on intact weak points
    if (e.bossMarkers) {
      for (let i = 0; i < e.bossMarkers.length; i++) {
        const m = e.bossMarkers[i];
        const wp = b.weakPoints[i];
        if (!m || !wp || wp.broken) continue;
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 4 + i * 1.6 + e.phase);
        const base = wp._markerBaseOpacity ?? 0.24;
        m.material.opacity = base * (0.6 + pulse * 0.55) + (wp.crit ? 0.05 : 0);
        const baseScale = (wp.radius * (2.05 + pulse * 0.35)) / Math.max(0.001, e.scale || e.spec.scale || 1);
        m.scale.setScalar(baseScale);
      }
    }
  }

  _carrierThrusterBrokenCount(e) {
    if (!e.thrusterBroken) return 0;
    return (e.thrusterBroken.L ? 1 : 0) + (e.thrusterBroken.R ? 1 : 0);
  }

  /** Local weak-point offset -> world position (root scale + yaw around e.pos). */
  _weakPointWorldPos(e, wp, out = _wpTmp) {
    const s = e.scale || e.spec.scale || 1;
    const ox = (wp.offset[0] || 0) * s;
    const oy = (wp.offset[1] || 0) * s;
    const oz = (wp.offset[2] || 0) * s;
    const cosY = Math.cos(e.yaw || 0);
    const sinY = Math.sin(e.yaw || 0);
    out.set(e.pos.x + ox * cosY + oz * sinY, e.pos.y + oy, e.pos.z - ox * sinY + oz * cosY);
    return out;
  }

  /** Public helper for tests/debug/HUD: world position of a boss weak point. */
  weakPointWorldPos(e, id) {
    if (!e || !e.boss) return null;
    const wp = e.boss.weakPoints.find((w) => w.id === id);
    if (!wp) return null;
    return this._weakPointWorldPos(e, wp, new THREE.Vector3());
  }

  /** Public helper: serialisable boss state for tests/debug/HUD. */
  getBossInfo(e) {
    let enemy = e;
    if (!enemy) enemy = this.getActiveBoss();
    if (!enemy || !enemy.boss) return null;
    const b = enemy.boss;
    return {
      id: enemy.id,
      type: b.type,
      name: b.name,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      hpFrac: clamp(enemy.hp / Math.max(1e-6, enemy.maxHp), 0, 1),
      phase: b.phase,
      phaseCount: b.phaseCount,
      staggered: b.staggered,
      staggeredT: b.staggeredT,
      stagger: b.stagger,
      staggerMax: b.staggerMax,
      staggerCount: b.staggerCount,
      weakPoints: b.weakPoints.map((w) => ({
        id: w.id,
        name: w.name,
        broken: w.broken,
        hp: w.hp,
        maxHp: w.maxHp,
        offset: w.offset,
        radius: w.radius,
        damageMult: w.damageMult,
        crit: w.crit,
        effect: w.effect,
      })),
      cannonBroken: !!enemy.cannonBroken,
      thrusterBroken: enemy.thrusterBroken ? { ...enemy.thrusterBroken } : null,
      carrierGrounded: !!enemy.carrierGrounded,
      kneeBroken: enemy.kneeBroken || 0,
      reactorBroken: !!enemy.reactorBroken,
      ammoPodBroken: !!enemy.ammoPodBroken,
    };
  }

  /** Return the highest-HP alive boss enemy (for HUD boss bar), or null. */
  getActiveBoss() {
    let best = null;
    for (const e of this.enemies) {
      if (!e.alive || !e.boss) continue;
      if (!best || e.maxHp > best.maxHp) best = e;
    }
    return best;
  }

  // ---- Projector shield link visuals -------------------------------------

  _initProjectorLinks(e) {
    const linkMax = e.links ? e.links.length : PROJECTOR_LINK_DEFAULT;
    const group = new THREE.Group();
    group.name = 'projector-links';
    this.group.add(group);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x5ff0e0,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const beams = [];
    for (let i = 0; i < linkMax; i++) {
      const m = new THREE.Mesh(this.lineGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 5;
      group.add(m);
      beams.push(m);
    }
    e.linkGroup = group;
    e.linkBeams = beams;
    e.linkMat = mat;
  }

  /** Break a projector's links immediately (death, despawn, reset). */
  _clearProjectorLinks(e) {
    if (!e) return;
    if (e.links) {
      for (let i = 0; i < e.links.length; i++) {
        const t = e.links[i];
        if (t && t.shieldLink === e) {
          t.shieldLink = null;
          t.shieldReduction = 0;
        }
        e.links[i] = null;
      }
    }
    e.linkCount = 0;
    if (e.linkBeams) for (let i = 0; i < e.linkBeams.length; i++) e.linkBeams[i].visible = false;
    if (e.linkGroup) e.linkGroup.visible = false;
  }

  _ensureShieldRingPool() {
    if (this._shieldRings) return this._shieldRings;
    const group = new THREE.Group();
    group.name = 'shield-rings';
    this.group.add(group);
    const pool = [];
    for (let i = 0; i < SHIELD_RING_POOL; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0x5ff0e0,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      group.add(sprite);
      pool.push({ sprite, mat });
    }
    this._shieldRingGroup = group;
    this._shieldRings = pool;
    return pool;
  }

  _hideShieldRings() {
    if (!this._shieldRings) return;
    for (let i = 0; i < this._shieldRings.length; i++) this._shieldRings[i].sprite.visible = false;
  }

  _refreshShieldRings() {
    const pool = this._ensureShieldRingPool();
    let n = 0;
    for (const e of this.enemies) {
      if (!e.alive || !e.shieldLink || !e.shieldLink.alive) continue;
      if (n >= pool.length) break;
      const ring = pool[n++];
      ring.sprite.visible = true;
      const radius = e.radius || 0.8;
      ring.sprite.position.set(e.pos.x, e.pos.y, e.pos.z);
      ring.sprite.scale.setScalar(radius * 3.1 + 0.7 + Math.sin(this.time * 6 + e.phase) * 0.22);
      ring.mat.opacity = 0.2 + 0.1 * Math.abs(Math.sin(this.time * 5 + e.phase));
    }
    for (let i = n; i < pool.length; i++) pool[i].sprite.visible = false;
  }

  /** Per-frame link maintenance for all Shield Projectors (links, beams, rings). */
  _applyProjectorLinks(dt, playing) {
    const list = this.enemies;
    let anyProjector = false;
    for (const e of list) {
      if (e.alive && e.spec.projector) {
        anyProjector = true;
        break;
      }
    }
    if (!anyProjector) {
      for (const e of list) {
        if (e.shieldLink) {
          e.shieldLink = null;
          e.shieldReduction = 0;
        }
      }
      this._hideShieldRings();
      return;
    }
    let ringCount = 0;
    for (const e of list) {
      if (!e.alive || !e.spec.projector) continue;
      const spec = e.spec;
      const linkMax = e.links ? e.links.length : 0;
      const linkRange = spec.linkRange ?? 22;
      const breakRange = spec.linkBreakRange ?? 26;
      // drop broken / dead / out-of-range links
      for (let i = 0; i < linkMax; i++) {
        const t = e.links[i];
        if (!t) continue;
        const invalid =
          !t.alive ||
          t === e ||
          !!t.boss ||
          !!t.spec.projector ||
          t.pos.distanceTo(e.pos) > breakRange ||
          (t.shieldLink && t.shieldLink !== e && t.shieldLink.alive);
        if (invalid) {
          if (t.shieldLink === e) {
            t.shieldLink = null;
            t.shieldReduction = 0;
          }
          e.links[i] = null;
        }
      }
      // periodic re-link scan (only while the combat sim is live)
      e.linkScanT = (e.linkScanT ?? 0) - dt;
      if (playing && e.linkScanT <= 0) {
        e.linkScanT = spec.linkScanInterval ?? 0.45;
        let free = 0;
        for (let i = 0; i < linkMax; i++) if (!e.links[i]) free++;
        if (free > 0) {
          const cands = [];
          for (const t of list) {
            if (!t.alive || t === e || t.spawning || t.boss || t.spec.projector) continue;
            if (t.typeId === 'critter' || t.typeId === 'gnat') continue;
            if (t.shieldLink && t.shieldLink !== e && t.shieldLink.alive) continue;
            if (e.links.includes(t)) continue;
            const d = t.pos.distanceTo(e.pos);
            if (d > linkRange) continue;
            const priority = PROJECTOR_LINK_PRIORITY[t.typeId] ?? 0;
            cands.push({ t, score: d - priority });
          }
          cands.sort((a, b) => a.score - b.score);
          let linked = 0;
          for (const c of cands) {
            if (linked >= free) break;
            const slot = e.links.indexOf(null);
            if (slot < 0) break;
            e.links[slot] = c.t;
            c.t.shieldLink = e;
            c.t.shieldReduction = spec.linkReduction ?? 0.32;
            linked++;
          }
          if (linked > 0) {
            e.linkPulseT = 1;
            if (this.audio.projectorLink) this.audio.projectorLink();
            if (this.fx && this.fx.enemyLightPulse) this.fx.enemyLightPulse(e.pos, '#5ff0e0', 1.4, 0.22);
          }
        }
      }
      // beams + pulse
      const s = e.scale || spec.scale || 1;
      const ax = e.pos.x;
      const ay = e.pos.y - 0.3 * s;
      const az = e.pos.z;
      let count = 0;
      for (let i = 0; i < linkMax; i++) {
        const beam = e.linkBeams ? e.linkBeams[i] : null;
        const t = e.links[i];
        if (beam) {
          if (!t || !t.alive) {
            beam.visible = false;
          } else {
            count++;
            const bx = t.pos.x;
            const by = t.pos.y;
            const bz = t.pos.z;
            const dx = bx - ax;
            const dy = by - ay;
            const dz = bz - az;
            const len = Math.hypot(dx, dy, dz) || 0.001;
            const pulse = 0.5 + 0.5 * Math.sin(this.time * 12 + i * 1.7 + e.phase);
            const thick = 0.045 + pulse * 0.05;
            beam.visible = true;
            beam.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
            _v1.set(dx / len, dy / len, dz / len);
            beam.quaternion.setFromUnitVectors(_UP, _v1);
            beam.scale.set(thick, len, thick);
          }
        } else if (t && t.alive) {
          count++;
        }
      }
      e.linkCount = count;
      if (e.linkGroup) e.linkGroup.visible = count > 0;
      if (e.linkMat) e.linkMat.opacity = 0.42 + 0.2 * Math.abs(Math.sin(this.time * 8 + e.phase));
      if (playing && count > 0 && this.audio.projectorHum) this.audio.projectorHum(0.7 + count * 0.08);
      e.linkPulseT = Math.max(0, (e.linkPulseT ?? 0) - dt);
      ringCount += count;
    }
    if (ringCount > 0) this._refreshShieldRings();
    else this._hideShieldRings();
  }

  _despawnEnemy(enemy) {
    if (!enemy || (!enemy.alive && !enemy.dying)) return;
    enemy.alive = false;
    enemy.dying = false;
    enemy.deathDone = true;
    enemy.root.visible = false;
    if (enemy.tetherGroup) enemy.tetherGroup.visible = false;
    if (enemy.salvoWarn) enemy.salvoWarn.visible = false;
    if (enemy.carrierWarn) enemy.carrierWarn.visible = false;
    if (enemy.shieldLink) {
      enemy.shieldLink = null;
      enemy.shieldReduction = 0;
    }
    if (enemy.spec.projector) this._clearProjectorLinks(enemy);
  }

  _disposeEnemyVisual(enemy) {
    if (!enemy) return;
    if (this.boosterFx) this.boosterFx.releaseEnemy(enemy);
    if (enemy.expPlugin && typeof enemy.expPlugin.onRemove === 'function') {
      try {
        enemy.expPlugin.onRemove(this, enemy);
      } catch (err) {
        console.error('expansion onRemove failed', enemy.typeId, err);
      }
    }
    enemy.expPlugin = null;
    enemy.visual = null;
    if (enemy.root) enemy.root.visible = false;
    if (enemy.spec && enemy.spec.projector) this._clearProjectorLinks(enemy);
    if (enemy.bossMarkers) {
      for (let i = 0; i < enemy.bossMarkers.length; i++) {
        const m = enemy.bossMarkers[i];
        if (m && m.material) m.material.dispose();
      }
      enemy.bossMarkers = null;
    }
    if (enemy.linkGroup) {
      this.group.remove(enemy.linkGroup);
      enemy.linkGroup = null;
    }
    if (enemy.linkMat) {
      enemy.linkMat.dispose();
      enemy.linkMat = null;
    }
    enemy.linkBeams = null;
    if (enemy.salvoWarn) {
      this.group.remove(enemy.salvoWarn);
      enemy.salvoWarn = null;
    }
    if (enemy.salvoWarnMat) {
      enemy.salvoWarnMat.dispose();
      enemy.salvoWarnMat = null;
    }
    if (enemy.carrierWarn) {
      this.group.remove(enemy.carrierWarn);
      enemy.carrierWarn = null;
    }
    if (enemy.carrierWarnMat) {
      enemy.carrierWarnMat.dispose();
      enemy.carrierWarnMat = null;
    }
    if (enemy.thrusterMat) enemy.thrusterMat.dispose();
    if (enemy.bayMat) enemy.bayMat.dispose();
    if (enemy.bayGlowMat) enemy.bayGlowMat.dispose();
    if (enemy.accentMat) enemy.accentMat.dispose();
    if (enemy.eyeMat) enemy.eyeMat.dispose();
    if (enemy.eyeGlow && enemy.eyeGlow.material) enemy.eyeGlow.material.dispose();
    if (enemy.engineGlow && enemy.engineGlow.material) enemy.engineGlow.material.dispose();
    if (enemy.muzzleGlow && enemy.muzzleGlow.material) enemy.muzzleGlow.material.dispose();
    if (enemy.shieldMat) enemy.shieldMat.dispose();
    if (enemy.pulseRingMat) enemy.pulseRingMat.dispose();
    if (enemy.tetherGroup) {
      this.group.remove(enemy.tetherGroup);
      enemy.tetherGroup = null;
    }
    if (enemy.tetherMat) {
      enemy.tetherMat.dispose();
      enemy.tetherMat = null;
    }
    enemy.tetherBeams = null;
    enemy.buffTargets = null;
    enemy.buffTargetCount = 0;
    enemy.accentMat = null;
    enemy.eyeMat = null;
    enemy.eyeGlow = null;
    enemy.engineGlow = null;
    enemy.muzzleGlow = null;
    enemy.thrusters = null;
    enemy.thrusterMat = null;
    enemy.bayDoors = null;
    enemy.bayMat = null;
    enemy.bayGlow = null;
    enemy.bayGlowMat = null;
    enemy.shield = null;
    enemy.shieldMat = null;
    enemy.pulseRing = null;
    enemy.pulseRingMat = null;
    enemy.aimLine = null;
    enemy.healBeam = null;
    enemy.wings = null;
    enemy.shards = null;
    enemy.tendrils = null;
    enemy.turret = null;
    enemy.radar = null;
    enemy.barrel = null;
    if (enemy.barrelMats) {
      for (let i = 0; i < enemy.barrelMats.length; i++) if (enemy.barrelMats[i]) enemy.barrelMats[i].dispose();
      enemy.barrelMats = null;
    }
    enemy.ammoPod = null;
    enemy.rings = null;
    enemy.dying = false;
    enemy.deathDone = true;
    enemy._deathParts = null;
    enemy._deathLegs = null;
    enemy._deathWheels = null;
    enemy._deathRotors = null;
    enemy._deathThrusters = null;
    enemy._deathTurret = null;
    enemy._deathBarrel = null;
    enemy._deathRadar = null;
    enemy._deathAmmoPod = null;
    enemy._deathBay = null;
  }

  _disposeProjectile(p) {
    if (!p) return;
    this.group.remove(p.group);
    if (p.warn) {
      this.group.remove(p.warn);
      if (p.warnMat) p.warnMat.dispose();
      p.warn = null;
      p.warnMat = null;
    }
  }

  reset() {
    if (this.boosterFx) this.boosterFx.clear();
    this.clearMines();
    this._hideShieldRings();
    for (const e of this.enemies) {
      if (e.shieldLink) {
        e.shieldLink = null;
        e.shieldReduction = 0;
      }
      this.group.remove(e.root);
      this._disposeEnemyVisual(e);
    }
    for (const p of this.projectiles) this._disposeProjectile(p);
    for (const p of this.pending) {
      this.group.remove(p.group);
      p.beamMat.dispose();
      p.ringMat.dispose();
      p.ring2Mat.dispose();
      p.glowMat.dispose();
    }
    this._disposeBeams();
    for (const plugin of EXPANSION_PLUGIN_LIST) {
      if (plugin && typeof plugin.onReset === 'function') {
        try {
          plugin.onReset(this);
        } catch (err) {
          console.error('expansion onReset failed', plugin.id, err);
        }
      }
    }
    this.expTargets.length = 0;
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.pending.length = 0;
    this.mines.length = 0;
    this.nextMineId = 1;
    this._carrierBoltSpec = null;
    this.spawnCounter = 0;
    this.nextId = 1;
    this.time = 0;
    this.elapsedRun = 0;
    this.spawnTimer = ENEMIES.initialDelay;
    this._livePressureCooldown = 0;
    this._buildAreas();
    // opening wave: mixed units + a critter pack, telegraphed one wave at a time
    const cap = this._effectiveMaxAlive(0);
    const plan = ['scout', 'trooper', 'critter', 'rammer', 'scout'];
    for (let i = 0; i < ENEMIES.initial; i++) {
      const typeId = plan[i];
      if (!typeId) break;
      const pos = this._pickSpawn(typeId);
      if (!pos) continue;
      const delay = 0.6 + i * 1.0;
      if (typeId === 'critter') {
        const room = cap - (this.count + this.pending.length);
        if (room > 0) this._queueCritterPack(pos, delay, Math.min(this._rollCritterPackSize(0), room));
      } else {
        this._queueSpawn(typeId, pos, delay);
      }
    }
  }

  get count() {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }

  // =========================================================================
  // Queries
  // =========================================================================

  /** Register a plugin-owned destructible target (barricades, clones, etc.). */
  registerExpTarget(target) {
    if (!target) return target;
    target.isExpTarget = true;
    if (!target.alive) target.alive = true;
    if (!this.expTargets.includes(target)) this.expTargets.push(target);
    return target;
  }

  unregisterExpTarget(target) {
    const i = this.expTargets.indexOf(target);
    if (i >= 0) this.expTargets.splice(i, 1);
    if (target) target.alive = false;
  }

  projectileHit(pos, radius = 0.2) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const rr = e.radius * 0.95 + radius;
      const d2 = e.pos.distanceToSquared(pos);
      if (d2 <= rr * rr && d2 < bestD) {
        bestD = d2;
        best = e;
      }
    }
    for (const t of this.expTargets) {
      if (!t || !t.alive || !t.pos) continue;
      const rr = (t.radius || 0.5) * 0.95 + radius;
      const d2 = t.pos.distanceToSquared(pos);
      if (d2 <= rr * rr && d2 < bestD) {
        bestD = d2;
        best = t;
      }
    }
    return best;
  }

  hitscanHit(pos, radius = 0.06) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const rr = e.radius * 0.98 + radius;
      const d2 = e.pos.distanceToSquared(pos);
      let hitD = d2 <= rr * rr ? d2 : Infinity;
      // bosses expose weak-point spheres outside the base body sphere so a
      // precise shot on a knee / cannon / thruster registers
      if (e.boss) {
        for (const wp of e.boss.weakPoints) {
          this._weakPointWorldPos(e, wp, _wpTmp);
          const wpR = wp.radius + radius;
          const wd2 = pos.distanceToSquared(_wpTmp);
          if (wd2 <= wpR * wpR && wd2 < hitD) hitD = wd2;
        }
      }
      if (hitD < bestD) {
        bestD = hitD;
        best = e;
      }
    }
    for (const t of this.expTargets) {
      if (!t || !t.alive || !t.pos) continue;
      const rr = (t.radius || 0.5) * 0.98 + radius;
      const d2 = pos.distanceToSquared(t.pos);
      if (d2 <= rr * rr && d2 < bestD) {
        bestD = d2;
        best = t;
      }
    }
    if (best) return best;
    // player hitscan / laser shots also trigger proximity mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      if (m.triggered) continue;
      const rr = 0.42 + radius;
      if (m.pos.distanceToSquared(pos) <= rr * rr) {
        this._triggerMine(m, 0.07);
        break;
      }
    }
    return null;
  }

  /** Homing-missile target acquisition (nearest enemy within range & cone). */
  nearestTarget(pos, maxRange = 125, dir = null, coneDeg = 110) {
    let best = null;
    let bestScore = Infinity;
    const cosCone = Math.cos((coneDeg * Math.PI) / 360);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      _v1.copy(e.pos).sub(pos);
      const d = _v1.length();
      if (d > maxRange || d < 0.1) continue;
      if (dir) {
        _v1.multiplyScalar(1 / d);
        if (dir.dot(_v1) < cosCone) continue;
      }
      const score = d - (e.typeId === 'brute' ? 6 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  // =========================================================================
  // Deployable (support powerup) targeting + damage
  // =========================================================================

  /** Ask DeployableSystem for the preferred live target; null means the player. */
  _resolveAggroTarget(e) {
    const dp = this.game && this.game.deployables;
    if (!dp || typeof dp.pickAggroTarget !== 'function') {
      e.aggroTarget = null;
      return null;
    }
    const t = dp.pickAggroTarget(e, this.player);
    if (!t || t === this.player || !t.alive || !t.pos) {
      e.aggroTarget = null;
      return null;
    }
    e.aggroTarget = t;
    return t;
  }

  /** Current live aggro target (null when it died or there is no deployable). */
  _aggroTarget(e) {
    const t = e && e.aggroTarget;
    if (t && t.alive && t.pos) return t;
    return null;
  }

  _deployableList() {
    const dp = this.game && this.game.deployables;
    return dp && Array.isArray(dp.list) ? dp.list : null;
  }

  /** First active deployable overlapping a vertical cylinder probe. */
  _deployableOverlap(x, y, z, radius) {
    const list = this._deployableList();
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (!d || !d.alive || !d.pos) continue;
      const hr = (d.hitRadius || 0.8) + radius;
      const dx = x - d.pos.x;
      const dz = z - d.pos.z;
      if (dx * dx + dz * dz > hr * hr) continue;
      const h = d.hitHeight || 1.6;
      if (Math.abs(y - d.pos.y) > h * 0.5 + radius) continue;
      return d;
    }
    return null;
  }

  /** First active deployable struck by an enemy projectile. */
  _projectileDeployableHit(p, list = null) {
    const arr = list || this._deployableList();
    if (!arr) return null;
    const pr = p.hitRadius || 0.35;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      if (!d || !d.alive || !d.pos) continue;
      const hr = (d.hitRadius || 0.8) + pr;
      const dx = p.pos.x - d.pos.x;
      const dz = p.pos.z - d.pos.z;
      if (dx * dx + dz * dz > hr * hr) continue;
      const h = d.hitHeight || 1.6;
      if (Math.abs(p.pos.y - d.pos.y) > h * 0.5 + pr) continue;
      return d;
    }
    return null;
  }

  _damageDeployable(entity, amount, source, pos) {
    if (!entity || !entity.alive || !(amount > 0)) return false;
    if (typeof entity.takeDamage !== 'function') return false;
    entity.takeDamage(amount, { source: source || null, pos: pos || null });
    return true;
  }

  _damageDeployablesArea(pos, radius, amount, source) {
    const dp = this.game && this.game.deployables;
    if (!dp || typeof dp.damageArea !== 'function') return 0;
    if (!pos || !(radius > 0) || !(amount > 0)) return 0;
    return dp.damageArea(pos, radius, amount, { source: source || null });
  }

  // =========================================================================
  // Damage
  // =========================================================================

  _isBigDeathEnemy(enemy) {
    const spec = enemy && enemy.spec;
    return !!(spec && (spec.giant || spec.behemoth || spec.carrier));
  }

  _isFlyingEnemy(enemy) {
    return !!(enemy && enemy.spec && !enemy.spec.ground);
  }

  /** Snapshot the big model's parts and start its staged death animation. */
  _beginBigDeath(enemy) {
    const spec = enemy.spec;
    const scale = enemy.scale || spec.scale || 1;
    enemy.dying = true;
    enemy.deathT = 0;
    enemy.deathDuration = spec.carrier
      ? BIG_DEATH_DURATION.carrier
      : spec.behemoth
        ? BIG_DEATH_DURATION.behemoth
        : BIG_DEATH_DURATION.giant;
    enemy.deathStage = 0;
    enemy.deathDone = false;
    enemy.deathStageFx = -1;
    enemy.deathSmokeT = 0;
    enemy._deathFxCount = 0;
    enemy._deathImpacted = false;
    enemy.spawning = false;
    enemy.vel.set(0, 0, 0);
    if (enemy.boss) enemy.boss.staggered = false;
    enemy.staggered = false;
    enemy.root.visible = true;
    enemy.root.scale.setScalar(scale);
    if (enemy.pulseRing) enemy.pulseRing.visible = false;
    if (enemy.salvoWarn) enemy.salvoWarn.visible = false;
    if (enemy.carrierWarn) enemy.carrierWarn.visible = false;
    if (enemy.aimLine) enemy.aimLine.visible = false;
    if (enemy.bossMarkers) {
      for (let i = 0; i < enemy.bossMarkers.length; i++) {
        if (enemy.bossMarkers[i]) enemy.bossMarkers[i].visible = false;
      }
    }
    if (spec.giant) {
      enemy.giantWindup = false;
      enemy.giantStompT = 0;
    }
    if (spec.behemoth) {
      enemy.salvoPhase = 'idle';
      enemy.salvoT = 0;
      enemy.salvoLeft = 0;
    }
    if (spec.carrier) {
      enemy.carrierState = 'dying';
      enemy.carrierPhase = 'idle';
      enemy.carrierPhaseT = 0;
      enemy.carrierBurstLeft = 0;
    }
    enemy._deathX0 = enemy.pos.x;
    enemy._deathY0 = enemy.pos.y;
    enemy._deathZ0 = enemy.pos.z;
    enemy._deathYaw0 = enemy.yaw || 0;
    enemy._deathGroundY = Math.max(0, this.world.groundHeightAt(enemy.pos.x, enemy.pos.z));
    enemy._deathLean = this.rand() < 0.5 ? -1 : 1;
    enemy._deathSpinDir = this.rand() < 0.5 ? -1 : 1;
    enemy._deathTiltBaseY = enemy.tilt ? enemy.tilt.position.y : 0;
    enemy._deathTiltBaseX = enemy.tilt ? enemy.tilt.rotation.x : 0;
    enemy._deathTiltBaseZ = enemy.tilt ? enemy.tilt.rotation.z : 0;

    enemy._deathLegs = (enemy.legs || []).map((leg, i) => ({
      leg,
      x: leg.position.x,
      y: leg.position.y,
      z: leg.position.z,
      rx: leg.rotation.x,
      ry: leg.rotation.y,
      rz: leg.rotation.z,
      phase: i * 1.7,
      side: leg.position.x < 0 ? -1 : 1,
    }));
    enemy._deathWheels = (enemy.wheels || []).map((w) => ({
      mesh: w,
      x: w.position.x,
      y: w.position.y,
      z: w.position.z,
      rx: w.rotation.x,
      ry: w.rotation.y,
      rz: w.rotation.z,
    }));
    enemy._deathRotors = (enemy.rotors || []).map((r, i) => ({
      group: r,
      x: r.position.x,
      y: r.position.y,
      z: r.position.z,
      rx: r.rotation.x,
      ry: r.rotation.y,
      rz: r.rotation.z,
      phase: i * 2.1,
      side: i % 2 === 0 ? -1 : 1,
      released: false,
    }));
    enemy._deathThrusters = (enemy.thrusters || []).map((t, i) => ({
      mesh: t,
      x: t.position.x,
      y: t.position.y,
      z: t.position.z,
      sx: t.scale.x,
      sy: t.scale.y,
      sz: t.scale.z,
      baseZ: t.userData.baseZ ?? 1.45,
      side: i === 0 ? -1 : 1,
    }));
    enemy._deathTurret = enemy.turret
      ? {
          mesh: enemy.turret,
          x: enemy.turret.position.x,
          y: enemy.turret.position.y,
          z: enemy.turret.position.z,
          rx: enemy.turret.rotation.x,
          ry: enemy.turret.rotation.y,
          rz: enemy.turret.rotation.z,
        }
      : null;
    enemy._deathBarrel = enemy.barrel
      ? {
          mesh: enemy.barrel,
          x: enemy.barrel.position.x,
          y: enemy.barrel.position.y,
          z: enemy.barrel.position.z,
          rx: enemy.barrel.rotation.x,
          ry: enemy.barrel.rotation.y,
          rz: enemy.barrel.rotation.z,
        }
      : null;
    enemy._deathRadar = enemy.radar
      ? {
          mesh: enemy.radar,
          x: enemy.radar.position.x,
          y: enemy.radar.position.y,
          z: enemy.radar.position.z,
          rx: enemy.radar.rotation.x,
          ry: enemy.radar.rotation.y,
          rz: enemy.radar.rotation.z,
        }
      : null;
    enemy._deathAmmoPod = enemy.ammoPod
      ? {
          mesh: enemy.ammoPod,
          x: enemy.ammoPod.position.x,
          y: enemy.ammoPod.position.y,
          z: enemy.ammoPod.position.z,
          rx: enemy.ammoPod.rotation.x,
          ry: enemy.ammoPod.rotation.y,
          rz: enemy.ammoPod.rotation.z,
        }
      : null;
    enemy._deathBay = enemy.bayDoors
      ? {
          left: { mesh: enemy.bayDoors.left, rx: enemy.bayDoors.left.rotation.x, rz: enemy.bayDoors.left.rotation.z },
          right: { mesh: enemy.bayDoors.right, rx: enemy.bayDoors.right.rotation.x, rz: enemy.bayDoors.right.rotation.z },
        }
      : null;

    // Pick breakaway hull/wing plates from direct tilt children (dedicated
    // reference parts and sprites are animated separately).
    enemy._deathParts = [];
    if (enemy.tilt) {
      const exclude = new Set();
      for (const w of enemy.wheels || []) exclude.add(w);
      for (const t of enemy.thrusters || []) exclude.add(t);
      if (enemy.pulseRing) exclude.add(enemy.pulseRing);
      const pool = [];
      for (const child of enemy.tilt.children) {
        if (!child.isMesh) continue;
        if (exclude.has(child)) continue;
        if (child.material && child.material.isSpriteMaterial) continue;
        pool.push(child);
      }
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      const want = Math.min(16, Math.max(4, Math.round(pool.length * 0.26)));
      for (let i = 0; i < Math.min(want, pool.length); i++) {
        const mesh = pool[i];
        enemy._deathParts.push({
          mesh,
          x: mesh.position.x,
          y: mesh.position.y,
          z: mesh.position.z,
          rx: mesh.rotation.x,
          ry: mesh.rotation.y,
          rz: mesh.rotation.z,
          delay: this._rr(0.14, 0.62),
          side: this.rand() < 0.5 ? -1 : 1,
          spinX: this._rr(-4.5, 4.5),
          spinZ: this._rr(-4.5, 4.5),
          drift: this._rr(0.45, 1.25),
          released: false,
          hidden: false,
        });
      }
    }
  }

  /** World point from a root-local offset using the dying root's current yaw. */
  _dyingWorldPoint(enemy, ox, oy, oz, out = _v1) {
    const s = enemy.scale || enemy.spec.scale || 1;
    const yaw = enemy.root ? enemy.root.rotation.y : enemy.yaw || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const rx = enemy.root ? enemy.root.position.x : enemy.pos.x;
    const ry = enemy.root ? enemy.root.position.y : enemy.pos.y;
    const rz = enemy.root ? enemy.root.position.z : enemy.pos.z;
    out.set(rx + ox * s * cos + oz * s * sin, ry + oy * s, rz - ox * s * sin + oz * s * cos);
    return out;
  }

  /** Emit the appropriate wreckage burst for a dying enemy (air vs ground). */
  _emitWreckBurst(enemy, pos, scale = 1, opts = null) {
    const debris = this.fx && this.fx.debris;
    if (!debris) return;
    const flying = this._isFlyingEnemy(enemy);
    const carrier = !!(enemy && enemy.spec && enemy.spec.carrier);
    if (flying && typeof debris.airBurst === 'function') {
      const options = opts || {};
      debris.airBurst(pos, scale, {
        carrier,
        count: options.count ?? (carrier ? 16 : 10),
        power: options.power ?? 1.05,
        sizeMul: options.sizeMul ?? (carrier ? 1.2 : 1.0),
      });
    } else if (typeof debris.enemyBurst === 'function') {
      debris.enemyBurst(pos, scale, { profile: 'ground' });
    }
  }

  /** Cosmetic internal explosion during a big-enemy death (no gameplay damage). */
  _dyingExplosion(enemy, pos, radius, power = 1) {
    const fx = this.fx;
    if (!fx || !fx.explosion) return;
    const run = () => fx.explosion(pos, radius, { power, death: true, heavy: radius >= 4.0 });
    if (this._isFlyingEnemy(enemy) && typeof fx.withDebrisProfile === 'function') {
      fx.withDebrisProfile('air', run, { carrier: !!enemy.spec.carrier });
    } else {
      run();
    }
  }

  /** Staged one-shot FX beat for each big-death stage. */
  _dyingStageBeat(enemy, stage, k) {
    const fx = this.fx;
    if (!fx) return;
    const spec = enemy.spec;
    const isCarrier = !!spec.carrier;
    const wps = enemy.boss && enemy.boss.weakPoints && enemy.boss.weakPoints.length ? enemy.boss.weakPoints : null;
    const pickPoint = (idx, out) => {
      if (wps) {
        const wp = wps[idx % wps.length];
        return this._dyingWorldPoint(enemy, wp.offset[0], wp.offset[1], wp.offset[2], out);
      }
      return this._dyingWorldPoint(enemy, this._rr(-0.6, 0.6), this._rr(-0.2, 0.5), this._rr(-0.6, 0.6), out);
    };
    if (stage === 0) {
      for (let i = 0; i < 3; i++) {
        pickPoint(i, _v1);
        if (fx.impactSparks) fx.impactSparks(_v1, spec.projectileColor || '#ffd28a', isCarrier ? 1.3 : 1.7);
        if (fx.hullBurn) fx.hullBurn(_v1, spec.projectileColor || '#ff8a2a', isCarrier ? 1.1 : 1.6, { smoke: 1, fire: 1, sparks: 3 });
      }
      return;
    }
    if (stage === 1) {
      pickPoint(0, _v1);
      this._emitWreckBurst(enemy, _v1, isCarrier ? 0.85 : 0.7, { count: isCarrier ? 12 : 8 });
      if (fx.impactSparks) fx.impactSparks(_v1, '#ffd28a', isCarrier ? 1.7 : 2.0);
      if (fx.enemyLightPulse) fx.enemyLightPulse(_v1, spec.projectileColor || '#ff8a2a', isCarrier ? 1.8 : 2.2, 0.26);
      if (fx.hullBurn) fx.hullBurn(_v1, spec.projectileColor || '#ff8a2a', isCarrier ? 1.5 : 2.0, { smoke: 2, fire: 2, sparks: 5 });
      if (isCarrier) this._dyingExplosion(enemy, _v1, 2.2, 0.85);
      return;
    }
    if (stage === 2) {
      pickPoint(1, _v1);
      this._dyingExplosion(enemy, _v1, isCarrier ? 2.8 : 2.6, isCarrier ? 1.0 : 0.95);
      pickPoint(2, _v2);
      if (fx.impactSparks) fx.impactSparks(_v2, '#ffd28a', 2.1);
      if (fx.hullBurn) fx.hullBurn(_v2, spec.projectileColor || '#ff8a2a', isCarrier ? 1.6 : 2.1, { smoke: 2, fire: 2, sparks: 6 });
      this._emitWreckBurst(enemy, _v1, isCarrier ? 1.0 : 0.75, { count: isCarrier ? 14 : 9 });
      return;
    }
    if (stage === 3) {
      pickPoint(2, _v1);
      if (fx.hullBurn) fx.hullBurn(_v1, spec.projectileColor || '#ff8a2a', isCarrier ? 1.7 : 2.2, { smoke: 2, fire: 1, sparks: 5 });
      if (fx.enemyLightPulse) fx.enemyLightPulse(_v1, '#ffd28a', 1.8, 0.3);
      if (!isCarrier && fx.dustPuff) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + this._rr(-0.4, 0.4);
          const rad = (spec.radius || 2) * this._rr(0.7, 1.2);
          _v2.set(
            enemy.pos.x + Math.cos(a) * rad,
            Math.max(0.25, enemy.pos.y - (spec.centerH || 3) * 0.85),
            enemy.pos.z + Math.sin(a) * rad,
          );
          fx.dustPuff(_v2, 1.25);
        }
      }
      return;
    }
    if (stage >= 4) {
      pickPoint(0, _v1);
      if (fx.hullBurn) fx.hullBurn(_v1, '#ff7a2a', isCarrier ? 1.5 : 1.9, { smoke: 2, fire: 1, sparks: 2 });
    }
  }

  /** Condor impact beat near the end of its falling death spiral. */
  _carrierCrashImpact(enemy) {
    const fx = this.fx;
    if (!fx) return;
    const groundY = enemy._deathGroundY ?? 0;
    const pos = _v3.set(enemy.pos.x, Math.max(0.7, groundY + 1.2), enemy.pos.z);
    const carrier = true;
    this._emitWreckBurst(enemy, pos, 1.5, { count: 26, power: 1.3 });
    if (fx.stompShockwave) {
      if (typeof fx.withDebrisProfile === 'function') {
        fx.withDebrisProfile('air', () => fx.stompShockwave(pos, 6.5), { carrier });
      } else fx.stompShockwave(pos, 6.5);
    }
    if (fx.dustPuff) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + this._rr(-0.3, 0.3);
        _v1.set(
          pos.x + Math.cos(a) * this._rr(2.0, 5.5),
          Math.max(0.2, groundY + 0.3),
          pos.z + Math.sin(a) * this._rr(2.0, 5.5),
        );
        fx.dustPuff(_v1, 1.5);
      }
    }
    if (fx.explosion) {
      if (typeof fx.withDebrisProfile === 'function') {
        fx.withDebrisProfile('air', () => fx.explosion(pos, 4.6, { power: 1.2, death: true, heavy: true }), { carrier });
      } else fx.explosion(pos, 4.6, { power: 1.2, death: true, heavy: true });
    }
    if (fx.enemyLightPulse) fx.enemyLightPulse(pos, '#ffb02e', 2.4, 0.35);
    if (fx.impactSparks) fx.impactSparks(pos, '#ffd28a', 2.2);
    const player = this.player;
    if (player && player.addShake && this.game && this.game.state === 'playing') {
      const d = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
      const prox = clamp(1 - d / 36, 0, 1);
      if (prox > 0.05) player.addShake(Math.min(0.75, 0.18 + prox * 0.6));
    }
  }

  /** Emissive flicker / engine sputter / blackout during a boss death. */
  _updateDyingGlow(enemy, k, tt, isCarrier) {
    const spec = enemy.spec;
    const phase = enemy.phase || 0;
    const flick = Math.max(0, 0.5 + 0.5 * Math.sin(tt * 33 + phase) * Math.sin(tt * 17.3 + 1.4));
    const blackout = clamp((k - 0.52) / 0.42, 0, 1);
    const fade = Math.max(0, 1 - blackout);
    const surge = clamp(1.15 - k * 0.3, 0.5, 1.15);
    if (enemy.eyeMat) {
      const base = isCarrier ? 3.2 : 3.4;
      enemy.eyeMat.emissiveIntensity = base * (0.25 + 0.75 * flick) * surge * fade + (k < 0.9 ? flick * 0.6 : 0);
    }
    if (enemy.accentMat) {
      enemy.accentMat.emissiveIntensity = (0.1 + 0.45 * fade) * (0.55 + 0.45 * Math.abs(Math.sin(tt * 13 + phase)));
    }
    if (enemy.eyeGlow) {
      enemy.eyeGlow.material.opacity = clamp(0.7 * flick * surge * fade, 0, 1);
      enemy.eyeGlow.scale.setScalar((isCarrier ? 1.2 : 1.4) * (0.7 + flick * 0.5));
    }
    if (enemy.engineGlow) {
      if (isCarrier) enemy.engineGlow.material.color.setHex(k > 0.5 ? 0xff4a22 : 0xffc45a);
      enemy.engineGlow.material.opacity = clamp(0.52 * flick * surge * fade + (k < 0.3 ? 0.15 : 0), 0, 1);
      enemy.engineGlow.scale.setScalar((isCarrier ? 2.0 : spec.behemoth ? 2.0 : 1.55) * (0.75 + flick * 0.5));
    }
    if (enemy.muzzleGlow) {
      enemy.muzzleGlow.material.opacity = spec.behemoth && enemy.cannonBroken ? 0 : clamp(0.12 * flick * fade, 0, 1);
    }
  }

  /** Advance a dying big enemy's staged breakdown animation (alive=false). */
  _updateDyingEnemy(enemy, dt) {
    if (!enemy || !enemy.dying) return;
    const spec = enemy.spec;
    const isCarrier = !!spec.carrier;
    const isGround = !!enemy.ground;
    const duration = enemy.deathDuration || BIG_DEATH_DURATION[enemy.typeId] || 2.45;
    enemy.deathT += dt;
    const k = clamp(enemy.deathT / duration, 0, 1);
    const tt = enemy.deathT;
    let stage = 0;
    for (let i = 0; i < BIG_DEATH_STAGE_CUTS.length; i++) {
      if (k >= BIG_DEATH_STAGE_CUTS[i]) stage = i + 1;
    }
    enemy.deathStage = stage;
    const newStage = stage > (enemy.deathStageFx ?? -1);
    if (newStage) enemy.deathStageFx = stage;
    const collapse = clamp((k - 0.14) / 0.86, 0, 1);
    const collapseEase = collapse * collapse * (3 - 2 * collapse);
    const lean = enemy._deathLean || 1;
    const world = this.world;

    if (isGround) {
      const shudder =
        Math.sin(tt * 32 + enemy.phase) * 0.035 * (1 - k * 0.45) + Math.sin(tt * 17.3 + 0.7) * 0.03 * collapse;
      const sinkDepth = spec.behemoth ? 0.46 : 0.44;
      const sinkWorld = Math.pow(collapseEase, 1.35) * sinkDepth * (enemy.scale || spec.scale || 1);
      if (enemy.tilt) {
        enemy.tilt.position.y = (enemy._deathTiltBaseY || 0) + Math.abs(shudder) * 0.2;
        enemy.tilt.position.x = lean * collapseEase * 0.14;
        enemy.tilt.rotation.z =
          (enemy._deathTiltBaseZ || 0) + lean * (0.1 * collapseEase + 0.36 * collapseEase * collapseEase) + shudder;
        enemy.tilt.rotation.x =
          (enemy._deathTiltBaseX || 0) + (0.06 + 0.18 * collapseEase) * collapseEase + Math.sin(tt * 24 + 1.1) * 0.025 * collapse;
      }
      const legs = enemy._deathLegs;
      if (legs) {
        for (let i = 0; i < legs.length; i++) {
          const info = legs[i];
          const leg = info.leg;
          const buckle = clamp((k - (0.2 + i * 0.025)) / 0.34, 0, 1);
          const be = buckle * buckle * (3 - 2 * buckle);
          const wobble = Math.sin(tt * 11 + info.phase) * 0.05 * (1 - k) + Math.sin(tt * 23 + info.phase) * 0.04 * be;
          leg.rotation.x = info.rx + be * (0.24 + 0.14 * Math.sin(i * 2.1 + 0.5)) + wobble * buckle;
          leg.rotation.z = info.rz + info.side * be * 0.46;
          leg.position.y = info.y - be * (spec.behemoth ? 0.14 : 0.1);
          leg.position.x = info.x + info.side * be * 0.12;
        }
      }
      const wheels = enemy._deathWheels;
      if (wheels) {
        for (let i = 0; i < wheels.length; i++) {
          const info = wheels[i];
          const wob = clamp((k - 0.25) / 0.4, 0, 1);
          info.mesh.rotation.z = info.rz + lean * wob * 0.35;
        }
      }
      const turretDetach = clamp((k - 0.4) / 0.36, 0, 1);
      const td = turretDetach * turretDetach;
      if (enemy._deathTurret) {
        const t = enemy._deathTurret;
        const mesh = t.mesh;
        mesh.position.set(t.x + lean * td * 0.12, t.y - td * 0.62, t.z + td * 0.22);
        mesh.rotation.x = t.rx - td * 0.34;
        mesh.rotation.z = t.rz + lean * td * 0.55;
        if (turretDetach >= 0.96) mesh.visible = false;
      }
      if (enemy._deathBarrel) {
        const b = enemy._deathBarrel;
        const mesh = b.mesh;
        const droop = clamp((k - 0.18) / 0.6, 0, 1);
        mesh.rotation.x = b.rx - droop * 0.55 - td * 0.42;
        mesh.rotation.z = b.rz + droop * 0.34 + lean * td * 0.35;
        if (turretDetach >= 0.96) mesh.visible = false;
      }
      if (enemy._deathRadar) {
        const rd = enemy._deathRadar;
        const mesh = rd.mesh;
        const rdK = clamp((k - 0.44) / 0.3, 0, 1);
        mesh.rotation.y = rd.ry + (1 - rdK) * tt * 4.5 + rdK * 2.4;
        mesh.rotation.z = rd.rz + rdK * 1.1 * lean;
        mesh.position.y = rd.y - rdK * rdK * 0.7;
        if (rdK >= 0.98) mesh.visible = false;
      }
      if (enemy._deathAmmoPod && enemy.ammoPod && enemy.ammoPod.visible) {
        const ap = enemy._deathAmmoPod;
        const mesh = ap.mesh;
        const apK = clamp((k - 0.3) / 0.32, 0, 1);
        mesh.position.set(ap.x + lean * apK * 0.4, ap.y - apK * apK * 0.8, ap.z - apK * 0.3);
        mesh.rotation.z = ap.rz + lean * apK * 0.9;
        mesh.rotation.x = ap.rx + apK * 0.5;
        if (apK >= 0.98) mesh.visible = false;
      }
      if (enemy.root) {
        enemy.root.position.set(enemy.pos.x, enemy.pos.y - sinkWorld, enemy.pos.z);
        enemy.root.rotation.y = enemy.yaw || 0;
      }
    } else {
      const groundY = enemy._deathGroundY ?? Math.max(0, world.groundHeightAt(enemy._deathX0 ?? enemy.pos.x, enemy._deathZ0 ?? enemy.pos.z));
      const restY = groundY + 2.15;
      const fallK = clamp((k - 0.08) / 0.74, 0, 1);
      const fallEase = fallK * fallK;
      const spinDir = enemy._deathSpinDir || 1;
      const spinA = spinDir * (0.35 * k + 5.4 * k * k);
      const drift = Math.min(1, k * 1.5) * 3.6;
      const x0 = enemy._deathX0 ?? enemy.pos.x;
      const z0 = enemy._deathZ0 ?? enemy.pos.z;
      const y0 = enemy._deathY0 ?? enemy.pos.y;
      enemy.pos.x = clamp(x0 + Math.sin(spinA * 0.55) * drift, -56, 56);
      enemy.pos.z = clamp(z0 + Math.cos(spinA * 0.45) * drift, world.zMin + 4, world.zMax - 4);
      enemy.pos.y = Math.max(restY, y0 + (restY - y0) * fallEase);
      if (enemy.root) {
        enemy.root.position.copy(enemy.pos);
        enemy.root.rotation.y = (enemy._deathYaw0 || 0) + spinA;
      }
      if (enemy.tilt) {
        const sputter = Math.sin(tt * 27 + enemy.phase) * (1 - fallK * 0.5);
        enemy.tilt.rotation.z = spinDir * (0.18 + 0.95 * k) + sputter * 0.1;
        enemy.tilt.rotation.x = 0.1 + 0.42 * k + Math.sin(tt * 17 + 0.4) * 0.05;
        enemy.tilt.position.y = Math.sin(tt * 18 + enemy.phase) * 0.06 * (1 - fallK) - (fallK > 0.95 ? 0.05 : 0);
      }
      const rotors = enemy._deathRotors;
      if (rotors) {
        for (let i = 0; i < rotors.length; i++) {
          const info = rotors[i];
          const grp = info.group;
          const detach = clamp((k - (0.16 + i * 0.05)) / 0.34, 0, 1);
          if (detach < 0.01) {
            const spinRate = (i % 2 === 0 ? 26 : -24) * Math.max(0, 1 - k * 1.6);
            info.ry += dt * spinRate;
            grp.rotation.y = info.ry;
          } else {
            const de = detach * detach;
            grp.rotation.z = info.rz + info.side * de * 2.2;
            grp.rotation.x = info.rx + de * 1.6;
            grp.position.set(info.x + info.side * de * 0.75, info.y + de * 0.4 - de * 1.8, info.z + de * 0.5);
            if (!info.released) {
              info.released = true;
              this._emitWreckBurst(enemy, enemy.pos, 0.9, { count: 8 });
              if (this.fx && this.fx.impactSparks) this.fx.impactSparks(enemy.pos, '#ffd28a', 1.6);
            }
            if (detach >= 0.96) grp.visible = false;
          }
        }
      }
      const thrusters = enemy._deathThrusters;
      if (thrusters) {
        for (let i = 0; i < thrusters.length; i++) {
          const info = thrusters[i];
          const mesh = info.mesh;
          const fail = clamp((k - (0.2 + i * 0.14)) / 0.14, 0, 1);
          if (fail >= 1) {
            if (mesh.visible) {
              mesh.visible = false;
              this._emitWreckBurst(enemy, enemy.pos, 0.95, { count: 9 });
              if (this.fx && this.fx.hullBurn) {
                this._dyingWorldPoint(enemy, -0.82 * info.side, 0.1, 0.92, _v1);
                this.fx.hullBurn(_v1, '#ffc45a', 1.4, { smoke: 2, fire: 2, sparks: 5 });
              }
            }
            continue;
          }
          const sputter = 0.55 + 0.45 * Math.abs(Math.sin(tt * 37 + i * 2.3));
          const thr = Math.max(0, 1 - fail * 1.15) * sputter;
          mesh.scale.set(info.sx * (0.6 + thr * 0.5), info.sy * (0.6 + thr * 0.5), info.sz * (0.35 + thr * 0.65));
          mesh.position.z = info.baseZ + 0.6 * (0.35 + thr * 0.65);
        }
      }
      if (enemy.thrusterMat) {
        const th = Math.max(0, 1 - k * 1.5);
        enemy.thrusterMat.opacity = clamp(th * (0.55 + 0.35 * Math.abs(Math.sin(tt * 41 + enemy.phase))), 0, 1);
      }
      if (enemy._deathBay) {
        const open = clamp((k - 0.12) / 0.35, 0, 1);
        const b = enemy._deathBay;
        b.left.mesh.rotation.z = b.left.rz - open * 1.35 + Math.sin(tt * 21) * 0.12 * open;
        b.right.mesh.rotation.z = b.right.rz + open * 1.35 + Math.sin(tt * 19 + 1) * 0.12 * open;
      }
      if (enemy.bayMat) enemy.bayMat.opacity = clamp(0.25 + 0.4 * Math.abs(Math.sin(tt * 24 + enemy.phase)) * (1 - k * 0.6), 0, 1);
      if (enemy.bayGlow) {
        enemy.bayGlow.material.opacity = clamp(0.25 + 0.55 * Math.abs(Math.sin(tt * 19 + 1.1)) * Math.max(0, 1 - k * 1.2), 0, 1);
        enemy.bayGlow.scale.setScalar(1.0 + Math.sin(tt * 15) * 0.25);
      }
    }

    // Breakaway hull / wing / armor pieces tearing off in stages.
    const parts = enemy._deathParts;
    if (parts && parts.length) {
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part.hidden || k < part.delay) continue;
        const pk = clamp((k - part.delay) / 0.3, 0, 1);
        const pe = pk * pk;
        const mesh = part.mesh;
        mesh.position.set(
          part.x + part.side * part.drift * 0.65 * pe,
          part.y - part.drift * 1.25 * pe,
          part.z + Math.sin(tt * 5 + i) * 0.25 * pe,
        );
        mesh.rotation.set(part.rx + part.spinX * pe, part.ry + part.side * 2.4 * pe, part.rz + part.spinZ * pe);
        if (!part.released) {
          part.released = true;
          this._emitWreckBurst(enemy, enemy.root.position, isCarrier ? 0.75 : 0.55, { count: isCarrier ? 8 : 6 });
          if (this.fx && this.fx.hullBurn) {
            this._dyingWorldPoint(enemy, part.x, part.y, part.z, _v1);
            this.fx.hullBurn(_v1, spec.projectileColor || '#ff8a2a', isCarrier ? 1.1 : 1.5, { smoke: 1, fire: 0, sparks: 2 });
          }
        }
        if (pk >= 0.98) {
          part.hidden = true;
          mesh.visible = false;
        }
      }
    }

    // Growing smoke / fire / sparks from weak points and engine bays.
    const smokeInterval = isCarrier ? lerp(0.09, 0.055, k) : lerp(0.15, 0.06, k);
    enemy.deathSmokeT -= dt;
    if (enemy.deathSmokeT <= 0 && this.fx && this.fx.hullBurn) {
      enemy.deathSmokeT = smokeInterval;
      const wps = enemy.boss && enemy.boss.weakPoints && enemy.boss.weakPoints.length ? enemy.boss.weakPoints : null;
      let lx;
      let ly;
      let lz;
      if (wps) {
        const wp = wps[enemy._deathFxCount++ % wps.length];
        lx = wp.offset[0];
        ly = wp.offset[1];
        lz = wp.offset[2];
      } else {
        lx = this._rr(-0.7, 0.7);
        ly = this._rr(-0.3, 0.7);
        lz = this._rr(-0.8, 0.8);
      }
      if (k > 0.35) {
        lx += this._rr(-0.5, 0.5);
        ly += this._rr(-0.3, 0.5);
        lz += this._rr(-0.6, 0.6);
      }
      this._dyingWorldPoint(enemy, lx, ly, lz, _v1);
      const fxScale = (isCarrier ? 1.2 : spec.behemoth ? 1.85 : 1.75) * (0.78 + 0.5 * k);
      const fireP = k > 0.28 && this.rand() < 0.7 ? 1 : 0;
      this.fx.hullBurn(_v1, spec.projectileColor || '#ff8a2a', fxScale, {
        smoke: k > 0.55 && enemy._deathFxCount % 5 === 0 ? 2 : 1,
        fire: fireP,
        sparks: this.rand() < 0.3 ? 2 : 0,
      });
    }

    if (newStage) this._dyingStageBeat(enemy, stage, k);
    if (isCarrier && !enemy._deathImpacted && k >= 0.82) {
      enemy._deathImpacted = true;
      this._carrierCrashImpact(enemy);
    }
    this._updateDyingGlow(enemy, k, tt, isCarrier);

    if (k >= 1) {
      enemy.deathDone = true;
      enemy.dying = false;
      if (enemy.root) enemy.root.visible = false;
    }
  }

  _killEnemy(enemy, byPlayer, hitPos = null) {
    if (!enemy.alive) return;
    const spec = enemy.spec;
    const bigDeath = this._isBigDeathEnemy(enemy);
    const flying = this._isFlyingEnemy(enemy);
    enemy.alive = false;
    if (bigDeath) {
      // Keep the boss model in the scene and break it down over time; gameplay
      // callbacks/counts still resolve immediately because alive is false.
      this._beginBigDeath(enemy);
    } else {
      enemy.root.visible = false;
    }
    const pos = enemy.pos.clone();
    if (enemy.expPlugin && typeof enemy.expPlugin.onDeath === 'function') {
      enemy.expPlugin.onDeath(this, enemy, byPlayer, hitPos);
    }
    if (enemy.salvoWarn) enemy.salvoWarn.visible = false;
    if (enemy.carrierWarn) enemy.carrierWarn.visible = false;
    // projector shield links & incoming shield-link state end immediately on death
    if (enemy.shieldLink) {
      enemy.shieldLink = null;
      enemy.shieldReduction = 0;
    }
    if (spec.projector) {
      this._clearProjectorLinks(enemy);
      if (this.audio.projectorBreak) this.audio.projectorBreak();
      if (this.fx && this.fx.enemyLightPulse) this.fx.enemyLightPulse(pos, '#5ff0e0', 1.8, 0.25);
    }
    // an overseer's support link ends the instant it dies
    if (spec.overseer) {
      if (enemy.tetherGroup) enemy.tetherGroup.visible = false;
      enemy.buffing = false;
      enemy.buffTargetCount = 0;
      for (const other of this.enemies) {
        if (other === enemy || other.buffedBy !== enemy) continue;
        other.buffedBy = null;
        other.buffMove = 1;
        other.buffFire = 1;
      }
    }
    const big = enemy.typeId === 'bomber' || enemy.typeId === 'brute';
    const heavy =
      enemy.typeId === 'behemoth'
        ? 2.4
        : enemy.typeId === 'giant'
        ? 2.1
        : enemy.typeId === 'carrier'
        ? 1.9
        : enemy.typeId === 'brute'
        ? 1.7
        : enemy.typeId === 'bulwark'
          ? 1.45
          : enemy.typeId === 'bomber' || enemy.typeId === 'overseer'
            ? 1.35
            : enemy.typeId === 'artillery' || enemy.typeId === 'rammer' || enemy.typeId === 'hatcher'
              ? 1.2
              : enemy.typeId === 'rocketeer' || enemy.typeId === 'shrieker' || enemy.typeId === 'splitter' || enemy.typeId === 'tether'
                ? 1.0
                : enemy.typeId === 'critter' || enemy.typeId === 'gnat'
                  ? 0.55
                  : enemy.ground
                    ? 1.05
                    : 1.0;

    // a wraith's tether snaps the instant it dies
    if (spec.tether && enemy.tetherGroup) enemy.tetherGroup.visible = false;
    // Remember the wreck site so delayed parent blasts there emit air wreckage.
    if (flying && this.fx && this.fx.debris && typeof this.fx.debris.markAirWreck === 'function') {
      this.fx.debris.markAirWreck(pos, spec.carrier ? 8 : 4, spec.carrier ? 2.6 : 1.2, { carrier: !!spec.carrier });
    }
    if (this.fx && this.fx.debris && typeof this.fx.debris.enemyBurst === 'function') {
      this.fx.debris.enemyBurst(hitPos || pos, heavy, flying ? { profile: 'air', carrier: !!spec.carrier } : { profile: 'ground' });
    }
    if (this.audio.enemyDown) {
      this.audio.enemyDown(
        enemy.typeId === 'brute' || enemy.typeId === 'giant' || enemy.typeId === 'behemoth' || enemy.typeId === 'carrier',
      );
    }
    // brood critters released by a hatcher award no score, toast or drop
    if (byPlayer && !enemy.brood) {
      this._registerAreaKill(enemy.pos.z);
      if (this.game.onEnemyKilled) this.game.onEnemyKilled(enemy);
    }

    const deathRadius = spec.deathRadius ?? (big ? 3.2 : 2.3);
    const deathBlockDamage = spec.deathBlockDamage ?? (big ? 78 : 50);
    const deathPlayerDamage = spec.deathPlayerDamage ?? (big ? 8 : 4);
    this._damageDeployablesArea(pos, deathRadius, deathPlayerDamage, enemy);
    if (this.game.enemyExplode) {
      const explode = () => {
        this.game.enemyExplode(pos, {
          radius: deathRadius,
          blockDamage: deathBlockDamage,
          playerDamage: deathPlayerDamage,
          death: true,
          enemyType: enemy.typeId,
          color: spec.color,
        });
      };
      if (this.fx && typeof this.fx.withDebrisProfile === 'function') {
        this.fx.withDebrisProfile(flying ? 'air' : 'ground', explode, { carrier: !!spec.carrier });
      } else {
        explode();
      }
    }
    // hatcher death bursts open its brood around the wreck
    if (spec.hatcher) this._releaseBrood(enemy, pos);
    // mitosis drone splits into smaller children until the generation cap
    if (spec.splitter && byPlayer) {
      const gen = enemy.generation || 0;
      if (gen < (spec.splitMaxGen ?? 2)) this._spawnSplitterChildren(enemy, pos, gen);
    }
  }

  /** Spawn a splitter's smaller child generation around its death point. */
  _spawnSplitterChildren(parent, pos, gen) {
    const spec = parent.spec;
    const count = Math.max(0, Math.round(spec.splitCount ?? 2));
    if (count <= 0) return 0;
    const cap = ENEMIES.maxAlive + SPLITTER_CHILD_CAP_BONUS;
    const world = this.world;
    const scale = (parent.scale ?? spec.scale) * (spec.splitScale ?? 0.65);
    const childHp = Math.max(1, parent.maxHp * (spec.splitHpFrac ?? 0.45));
    const childScore = (parent.score ?? spec.score) * 0.5;
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      if (this.count + this.pending.length >= cap) break;
      const ang = (i / count) * Math.PI * 2 + this._rr(0, 0.6);
      let sx = pos.x + Math.cos(ang) * 2.2;
      let sz = pos.z + Math.sin(ang) * 2.2;
      let sy = pos.y + this._rr(-0.5, 1.0);
      for (let attempt = 0; attempt < 6; attempt++) {
        sx = clamp(sx, -62, 62);
        sz = clamp(sz, world.zMin + 4, world.zMax - 4);
        _v1.set(sx, sy, sz);
        if (world.isLoadedAt(sx, sz) && !world.sphereHit(_v1, spec.radius * scale + 0.25)) break;
        sx = pos.x + this._rr(-2.6, 2.6);
        sz = pos.z + this._rr(-2.6, 2.6);
        sy = pos.y + this._rr(-0.8, 1.2);
      }
      sx = clamp(sx, -62, 62);
      sz = clamp(sz, world.zMin + 4, world.zMax - 4);
      sy = clamp(sy, 3.0, 26);
      const gy = world.groundHeightAt(sx, sz);
      const child = this._spawnEnemy('splitter', { x: sx, y: sy, z: sz, groundY: gy });
      if (!child) continue;
      child.generation = gen + 1;
      // childHp derives from the parent's already difficulty-scaled maxHp, so
      // replace the preset-scaled hull instead of multiplying it again
      child.hp = childHp;
      child.maxHp = childHp;
      child.score = childScore;
      child.scale = scale;
      child.root.scale.setScalar(0.01);
      child.spawnDur = 0.3;
      child.spawnT = 0;
      child.spawning = true;
      spawned++;
    }
    return spawned;
  }

  /** Release a hatcher's brood critters on valid ground near its death point. */
  _releaseBrood(enemy, pos) {
    const spec = enemy.spec;
    const broodType = spec.broodType || 'critter';
    const broodSpec = ENEMIES.types[broodType];
    if (!broodSpec) return 0;
    const count = Math.max(0, Math.round(spec.broodCount ?? 3));
    if (count <= 0) return 0;
    const cap = ENEMIES.maxAlive + HATCHER_BROOD_CAP;
    if (this.count + this.pending.length >= cap) return 0;

    const world = this.world;
    const player = this.player;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const positions = [];

    const tryAdd = (xIn, zIn) => {
      const x = clamp(xIn, -56, 56);
      const z = clamp(zIn, zLo, zHi);
      if (this.isAreaClearedZ(z)) return false;
      if (!world.isLoadedAt(x, z)) return false;
      const gy = world.groundHeightAt(x, z);
      if (gy < -0.15) return false;
      if (Math.hypot(x - player.pos.x, z - player.pos.z) < 1.2) return false;
      const y = gy + broodSpec.centerH;
      _v1.set(x, y, z);
      if (world.sphereHit(_v1, broodSpec.radius + 0.5)) return false;
      if (world.carHit(_v1, broodSpec.radius + 0.35)) return false;
      if (world.barrelHit(_v1, broodSpec.radius)) return false;
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(x - e.pos.x, z - e.pos.z) < 2.2) return false;
      }
      for (const p of this.pending) {
        if (Math.hypot(x - p.pos.x, z - p.pos.z) < 2.0) return false;
      }
      for (let i = 0; i < positions.length; i++) {
        const q = positions[i];
        if (Math.hypot(x - q.x, z - q.z) < 1.2) return false;
      }
      positions.push({ x, y, z, groundY: gy });
      return true;
    };

    // burst out of the wreck first, then ring the carcass
    tryAdd(pos.x, pos.z);
    for (let attempt = 0; attempt < 40 && positions.length < count; attempt++) {
      const ang = this._rr(0, Math.PI * 2);
      const rad = this._rr(1.1, 3.0);
      tryAdd(pos.x + Math.cos(ang) * rad, pos.z + Math.sin(ang) * rad);
    }

    let spawned = 0;
    const scale = (broodSpec.scale ?? 1) * HATCHER_BROOD_SCALE;
    for (let i = 0; i < positions.length; i++) {
      if (this.count + this.pending.length >= cap) break;
      const c = this._spawnEnemy(broodType, positions[i]);
      if (!c) continue;
      c.brood = true;
      c.score = 0;
      c.scale = scale;
      c.spawnDur = 0.28;
      c.root.scale.setScalar(0.01);
      spawned++;
    }
    if (spawned > 0 && this.audio.critterChitter) this.audio.critterChitter(0.9 + this.rand() * 0.25);
    return spawned;
  }

  /** Find the weak point sphere containing a hit position (optionally with blast reach). */
  _findWeakPointHit(e, hitPos, blastRadius = 0) {
    if (!e || !e.boss || !hitPos) return null;
    let best = null;
    let bestD = Infinity;
    for (const wp of e.boss.weakPoints) {
      if (wp.broken) continue;
      this._weakPointWorldPos(e, wp, _wpTmp);
      const reach = wp.radius + (blastRadius > 0 ? blastRadius * 0.12 : 0);
      const d2 = hitPos.distanceToSquared(_wpTmp);
      if (d2 <= reach * reach && d2 < bestD) {
        bestD = d2;
        best = wp;
      }
    }
    return best;
  }

  _damageWeakPoint(e, wp, dealt, hitPos) {
    if (!wp || wp.broken) return false;
    wp.hp = Math.max(0, wp.hp - dealt);
    if (wp.hp > 0) return false;
    this._breakWeakPoint(e, wp, hitPos);
    return true;
  }

  _breakWeakPoint(e, wp, hitPos) {
    if (wp.broken) return;
    wp.broken = true;
    wp.hp = 0;
    e.fireFlash = 1;
    const pos = this._weakPointWorldPos(e, wp, _wpTmp).clone();
    if (wp.marker) wp.marker.visible = false;
    // bonus hull damage on fracture
    const extra = e.maxHp * (wp.breakDamageFrac ?? 0);
    if (extra > 0) e.hp -= extra;

    if (e.spec.behemoth) {
      if (wp.effect === 'cannon') {
        e.cannonBroken = true;
        if (e.barrelMats) {
          e.barrelMats[0].color.setHex(0x121418);
          e.barrelMats[0].metalness = 0.2;
          e.barrelMats[1].color.setHex(0x24272b);
          e.barrelMats[1].metalness = 0.3;
        }
        if (e.salvoPhase && e.salvoPhase !== 'idle') {
          e.salvoPhase = 'idle';
          e.salvoT = 0;
          e.salvoLeft = 0;
        }
        if (e.salvoWarn) e.salvoWarn.visible = false;
        e.fireTimer = Math.max(e.fireTimer || 0, 1.2);
        e.giantStompCd = Math.min(e.giantStompCd ?? 0, 1.4);
      } else if (wp.effect === 'ammoPod') {
        e.ammoPodBroken = true;
        if (e.ammoPod) e.ammoPod.visible = false;
        this._damageDeployablesArea(pos, 3.3, 4, e);
        if (this.game && this.game.enemyExplode) {
          this.game.enemyExplode(pos.clone(), {
            radius: 3.3,
            blockDamage: 90,
            playerDamage: 4,
            death: false,
            color: e.spec.projectileColor,
          });
        }
      }
    } else if (e.spec.giant) {
      if (wp.effect === 'knee') {
        e.kneeBroken = (e.kneeBroken || 0) + 1;
        if (e.kneeBroken >= 2 && e.hp > 0) this._triggerBossStagger(e, 1.25);
      } else if (wp.effect === 'reactor') {
        e.reactorBroken = true;
      }
    } else if (e.spec.carrier) {
      const side = wp.effect === 'thrusterL' ? 'L' : 'R';
      if (!e.thrusterBroken) e.thrusterBroken = { L: false, R: false };
      e.thrusterBroken[side] = true;
      e.thrusterBrokenCount = this._carrierThrusterBrokenCount(e);
      const idx = side === 'L' ? 0 : 1;
      if (e.thrusters && e.thrusters[idx]) e.thrusters[idx].visible = false;
      if (e.thrusterBrokenCount >= 2) this._groundCarrier(e);
    }

    if (this.fx) {
      if (this.fx.impactSparks) this.fx.impactSparks(pos, wp.color || '#ffd28a', 1.9);
      if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(pos, wp.color || '#ffc45a', 2.0, 0.26);
      const flying = this._isFlyingEnemy(e);
      if (this.fx.debris && this.fx.debris.enemyBurst) {
        this.fx.debris.enemyBurst(pos, 0.5, { profile: flying ? 'air' : 'ground', carrier: !!e.spec.carrier });
      }
      if (this.fx.explosion && wp.effect !== 'ammoPod') {
        const pop = () => this.fx.explosion(pos, 1.6, { power: 0.5 });
        if (flying && typeof this.fx.withDebrisProfile === 'function') {
          this.fx.withDebrisProfile('air', pop, { carrier: !!e.spec.carrier });
        } else pop();
      }
      if (this.fx.stompShockwave && wp.effect === 'cannon') this.fx.stompShockwave(pos, 3.6);
    }
    if (this.audio.weakPointBreak) this.audio.weakPointBreak(!!wp.crit);
    this._addBossStagger(e, 0, 'break', wp);
    if (e.expPlugin && typeof e.expPlugin.onWeakPointBreak === 'function') {
      e.expPlugin.onWeakPointBreak(this, e, wp, pos);
    }
  }

  /** Force the Condor Carrier into its grounded kill window after both thrusters break. */
  _groundCarrier(e) {
    if (e.carrierGrounded) return;
    e.carrierGrounded = true;
    e.carrierState = 'grounded';
    e.carrierStateT = 0;
    e.carrierPhase = 'idle';
    e.carrierPhaseT = 0;
    e.carrierBurstLeft = 0;
    if (e.carrierWarn) e.carrierWarn.visible = false;
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const spots = this._pickCarrierDropPositions(e, 1, zLo, zHi);
    const spot = spots && spots[0];
    if (spot) {
      e.carrierGroundX = spot.x;
      e.carrierGroundZ = spot.z;
      e.carrierGroundY = spot.groundY;
    } else {
      e.carrierGroundX = e.pos.x;
      e.carrierGroundZ = e.pos.z;
      e.carrierGroundY = Math.max(0, world.groundHeightAt(e.pos.x, e.pos.z));
    }
    if (this.fx) {
      if (this.fx.impactSparks) this.fx.impactSparks(e.pos, '#ffc45a', 2.0);
      if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(e.pos, '#ffc45a', 2.2, 0.3);
    }
  }

  /** Accumulate stagger meter from weak-point / body / break damage. */
  _addBossStagger(e, dmg, kind, wp = null) {
    const b = e.boss;
    if (!b || b.staggered || !(e.hp > 0)) return;
    const cfg = e.spec.boss || {};
    let gain = 0;
    if (kind === 'break') gain = wp ? wp.staggerAdd : cfg.breakStagger ?? 26;
    else {
      const frac = dmg / Math.max(1, e.maxHp);
      gain = frac * (kind === 'weak' ? cfg.weakPointStaggerFrac ?? 300 : cfg.bodyStaggerFrac ?? 90);
    }
    if (!(gain > 0)) return;
    b.stagger = Math.min(b.staggerMax, b.stagger + gain);
    b.staggerDecayT = cfg.staggerDelay ?? 1.6;
    e.stagger = b.stagger;
    e.staggerMax = b.staggerMax;
    if (b.stagger >= b.staggerMax) this._triggerBossStagger(e);
  }

  /** Enter the staggered state: interrupt attacks, slow movement, bonus damage taken. */
  _triggerBossStagger(e, durationMult = 1) {
    const b = e.boss;
    if (!b) return;
    const cfg = e.spec.boss || {};
    const dur = (cfg.staggerDuration ?? 2.0) * durationMult;
    if (b.staggered) {
      b.staggeredT = Math.max(b.staggeredT, dur);
      e.staggeredT = b.staggeredT;
      return;
    }
    b.staggered = true;
    b.staggeredT = dur;
    b.staggeredMax = dur;
    b.stagger = b.staggerMax;
    b.staggerCount = (b.staggerCount || 0) + 1;
    b.staggerDecayT = 0;
    e.staggered = true;
    e.staggeredT = dur;
    e.stagger = b.stagger;
    e.staggerMax = b.staggerMax;
    e.fireFlash = 1;
    if (e.ground) {
      e.giantWindup = false;
      e.giantStompT = 0;
      e.giantStompCd = Math.max(e.giantStompCd || 0, 1.2);
      if (e.salvoPhase && e.salvoPhase !== 'idle') {
        e.salvoPhase = 'idle';
        e.salvoT = 0;
        e.salvoLeft = 0;
      }
      if (e.salvoWarn) e.salvoWarn.visible = false;
    }
    if (e.spec.carrier) {
      e.carrierPhase = 'idle';
      e.carrierPhaseT = 0;
      e.carrierBurstLeft = 0;
      if (e.carrierWarn) e.carrierWarn.visible = false;
    }
    if (this.fx) {
      if (this.fx.impactSparks) this.fx.impactSparks(e.pos, '#ffe2a0', 1.7);
      if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(e.pos, '#ffd76a', 1.9, 0.28);
      if (this.fx.stompShockwave && e.ground) this.fx.stompShockwave(e.pos, 4.0);
    }
    if (this.audio.bossStagger) this.audio.bossStagger();
    const player = this.player;
    if (player && player.addShake && this.game && this.game.state === 'playing') {
      const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
      const prox = clamp(1 - d / 42, 0, 1);
      player.addShake(Math.min(0.38, 0.1 + prox * 0.28));
    }
  }

  applyExplosion(pos, radius, damage, scale = 1) {
    let kills = 0;
    const doomed = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.max(0, e.pos.distanceTo(pos) - e.radius * 0.5);
      if (d >= radius) continue;
      let dmg = damage * Math.pow(1 - d / radius, 1.05) * scale;
      if (dmg < 1) continue;
      let wp = null;
      if (e.boss) {
        wp = this._findWeakPointHit(e, pos, radius);
        if (wp) dmg *= 1 + (wp.damageMult - 1) * 0.5;
        if (e.boss.staggered) dmg *= e.boss.staggerDamageMult;
      } else if (e.shieldLink && e.shieldLink.alive) {
        dmg *= 1 - (e.shieldReduction || 0);
      }
      if (e.spec.bulwark && e.shieldHp > 0) {
        // energy shield soaks 65% of the blast; overflow spills fully into the hull
        const shieldPart = dmg * 0.65;
        const hpPart = dmg - shieldPart;
        if (shieldPart >= e.shieldHp) {
          const spill = shieldPart - e.shieldHp;
          e.shieldHp = 0;
          e.hp -= hpPart + spill;
          this._breakBulwarkShield(e, e.pos);
        } else {
          e.shieldHp -= shieldPart;
          e.hp -= hpPart;
        }
      } else {
        if (e.expPlugin && typeof e.expPlugin.modifyDamage === 'function') {
          const mult = e.expPlugin.modifyDamage(this, e, dmg, pos, null, true);
          if (Number.isFinite(mult) && mult > 0) dmg *= mult;
        }
        e.hp -= dmg;
      }
      e.flash = 1;
      if (e.boss) {
        if (wp && e.hp > 0) this._damageWeakPoint(e, wp, dmg, pos);
        if (e.hp > 0) {
          this._addBossStagger(e, dmg, wp ? 'weak' : 'body');
          this._syncBossPhase(e);
        }
      }
      if (e.hp <= 0) doomed.push(e);
    }
    for (const e of doomed) {
      if (e.alive) {
        this._killEnemy(e, true);
        kills++;
      }
    }
    if (this.expTargets.length) {
      const snapshot = this.expTargets.slice();
      for (const t of snapshot) {
        if (!t || !t.alive || !t.pos) continue;
        const d = Math.max(0, t.pos.distanceTo(pos) - (t.radius || 0.5) * 0.5);
        if (d >= radius) continue;
        const dmg = damage * Math.pow(1 - d / radius, 1.05) * scale;
        if (dmg < 1) continue;
        if (typeof t.takeDamage === 'function') t.takeDamage(dmg, pos, null, true);
      }
    }
    // nearby proximity mines are set off by the blast (player detonations only)
    this.damageMinesAt(pos, radius * 0.92);
    return { kills };
  }

  _breakBulwarkShield(enemy, hitPos = null) {
    if (enemy.shieldBroken) return;
    enemy.shieldBroken = true;
    enemy.shieldHp = 0;
    if (enemy.shield) enemy.shield.visible = false;
    if (enemy.shieldMat) enemy.shieldMat.opacity = 0;
    this.fx.impactSparks(hitPos || enemy.pos, '#54e6ff', 1.5);
    this.fx.debris.enemyBurst(enemy.pos, 0.45);
    if (this.audio.bulwarkShieldBreak) this.audio.bulwarkShieldBreak();
  }

  damageEnemy(enemy, amount, dir, hitPos) {
    if (!enemy) return { hit: false, killed: false };
    if (enemy.isExpTarget) {
      if (typeof enemy.takeDamage === 'function') {
        return enemy.takeDamage(amount, hitPos, dir) || { hit: true, killed: false };
      }
      return { hit: false, killed: false };
    }
    if (!enemy.alive) return { hit: false, killed: false };
    let dmg = amount;
    let wp = null;
    if (enemy.boss) {
      wp = this._findWeakPointHit(enemy, hitPos);
      if (wp) dmg *= wp.damageMult;
      if (enemy.boss.staggered) dmg *= enemy.boss.staggerDamageMult;
    } else if (enemy.shieldLink && enemy.shieldLink.alive) {
      dmg *= 1 - (enemy.shieldReduction || 0);
    }
    if (enemy.spec.bulwark && enemy.shieldHp > 0) {
      // shield covers the front arc only: source direction is opposite the shot dir
      const fwdX = -Math.sin(enemy.yaw);
      const fwdZ = -Math.cos(enemy.yaw);
      let srcX = dir ? -(dir.x || 0) : 0;
      let srcZ = dir ? -(dir.z || 0) : 0;
      const srcLen = Math.hypot(srcX, srcZ);
      if (srcLen > 1e-5) {
        srcX /= srcLen;
        srcZ /= srcLen;
      }
      if (fwdX * srcX + fwdZ * srcZ > 0.15) {
        const absorbed = Math.min(enemy.shieldHp, dmg);
        enemy.shieldHp -= absorbed;
        const spill = Math.max(0, dmg - absorbed) * 0.35;
        enemy.flash = 1;
        if (dir) enemy.vel.addScaledVector(dir, enemy.ground ? 0.15 : 1.0);
        this.fx.impactSparks(hitPos || enemy.pos, '#54e6ff', 1.2);
        if (enemy.shieldHp <= 0.001) this._breakBulwarkShield(enemy, hitPos);
        if (spill > 0) enemy.hp -= spill;
        if (enemy.hp <= 0) {
          this._killEnemy(enemy, true, hitPos);
          return { hit: true, killed: true, shieldHit: true };
        }
        return { hit: true, killed: false, shieldHit: true };
      }
    }
    if (enemy.expPlugin && typeof enemy.expPlugin.modifyDamage === 'function') {
      const mult = enemy.expPlugin.modifyDamage(this, enemy, dmg, hitPos, dir);
      if (Number.isFinite(mult) && mult > 0) dmg *= mult;
    }
    enemy.hp -= dmg;
    enemy.flash = 1;
    const knock = enemy.ground
      ? enemy.typeId === 'giant' || enemy.typeId === 'behemoth'
        ? 0.04
        : enemy.typeId === 'critter'
          ? 2.4
          : enemy.typeId === 'rammer' || enemy.typeId === 'brute' || enemy.typeId === 'bulwark'
            ? 0.3
            : enemy.typeId === 'artillery'
              ? 0.5
              : enemy.typeId === 'minelayer'
                ? 0.65
                : 0.8
      : enemy.typeId === 'carrier'
        ? 0.25
        : enemy.typeId === 'bomber'
        ? 0.9
        : enemy.typeId === 'gnat'
          ? 2.0
          : enemy.typeId === 'projector'
            ? 1.1
            : 1.8;
    if (dir) enemy.vel.addScaledVector(dir, knock);
    const partBroke = enemy.boss && wp && enemy.hp > 0 ? this._damageWeakPoint(enemy, wp, dmg, hitPos) : false;
    if (enemy.boss && wp && this.audio.bossPartHit) this.audio.bossPartHit(wp.crit ? 1 : 0.7);
    this.fx.impactSparks(
      hitPos || enemy.pos,
      wp
        ? wp.crit
          ? '#ff7a4a'
          : wp.color || '#ffe0a0'
        : enemy.typeId === 'critter'
          ? '#c8ff8a'
          : enemy.typeId === 'gnat'
            ? '#ffe24a'
            : enemy.typeId === 'bulwark'
              ? '#8ceaff'
              : enemy.typeId === 'minelayer'
                ? '#ffe08a'
                : enemy.typeId === 'projector'
                  ? '#8cfff2'
                  : enemy.ground
                    ? '#ffd88a'
                    : '#ffd28a',
      wp ? 1.25 : 1.0,
    );
    if (enemy.boss && enemy.hp > 0) {
      this._addBossStagger(enemy, dmg, wp ? 'weak' : 'body');
      this._syncBossPhase(enemy);
    }
    if (enemy.hp <= 0) {
      this._killEnemy(enemy, true, hitPos);
      return { hit: true, killed: true, weakPoint: wp ? wp.id : null, crit: !!(wp && wp.crit), partBroken: partBroke };
    }
    return {
      hit: true,
      killed: false,
      weakPoint: wp ? wp.id : null,
      crit: !!(wp && wp.crit),
      partBroken: partBroke,
      staggered: !!(enemy.boss && enemy.boss.staggered),
    };
  }

  // =========================================================================
  // Firing
  // =========================================================================

  _fire(enemy) {
    const spec = enemy.spec;
    const player = this.player;
    const target = this._aggroTarget(enemy);
    const big = enemy.typeId === 'bomber' || enemy.typeId === 'brute';
    const isLancer = enemy.typeId === 'lancer';
    const isGnat = enemy.typeId === 'gnat';
    const eyeY = target ? target.pos.y : player.pos.y + 1.05;
    const px = target ? target.pos.x : player.pos.x;
    const pz = target ? target.pos.z : player.pos.z;
    const leadVx = target ? 0 : player.vel.x;
    const leadVy = target ? 0 : player.vel.y;
    const leadVz = target ? 0 : player.vel.z;
    const dx = px - enemy.pos.x;
    const dy = eyeY - enemy.pos.y;
    const dz = pz - enemy.pos.z;
    const dist = Math.hypot(dx, dy, dz) || 1;

    const fwd = isLancer ? 1.55 : 0.55;
    const ox = enemy.pos.x + (dx / dist) * fwd;
    const oy = enemy.ground ? enemy.pos.y + (enemy.typeId === 'brute' ? 0.25 : 0.18) : enemy.pos.y - (big ? 0.3 : isLancer ? 0.1 : 0.22);
    const oz = enemy.pos.z + (dz / dist) * fwd;

    const leadTime = (dist / spec.shotSpeed) * (enemy.ground ? (enemy.typeId === 'brute' ? 0.16 : 0.32) : big ? 0.25 : isLancer ? 0.32 : 0.45);
    let tx = px + leadVx * leadTime;
    let ty = eyeY + leadVy * leadTime * 0.4 - 0.1;
    let tz = pz + leadVz * leadTime;
    const spread = dist * (big ? 0.05 : enemy.ground ? 0.05 : isLancer ? 0.02 : isGnat ? 0.09 : 0.07);
    tx += this._rr(-1, 1) * spread;
    ty += this._rr(-0.6, 0.6) * spread;
    tz += this._rr(-1, 1) * spread;

    let vx = tx - ox;
    let vy = ty - oy;
    let vz = tz - oz;
    const len = Math.hypot(vx, vy, vz) || 1;
    vx = (vx / len) * spec.shotSpeed;
    vy = (vy / len) * spec.shotSpeed;
    vz = (vz / len) * spec.shotSpeed;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats[enemy.typeId]);
    if (isLancer) orb.scale.set(0.62, 0.62, 1.9);
    else orb.scale.setScalar(isGnat ? 0.6 : big ? 1.35 : enemy.typeId === 'trooper' ? 0.82 : 1.0);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats[enemy.typeId]);
    glow.scale.setScalar(isGnat ? 0.9 : big ? 2.0 : enemy.typeId === 'trooper' ? 1.1 : isLancer ? 1.15 : 1.45);
    group.add(glow);
    group.position.set(ox, oy, oz);
    group.scale.setScalar(isGnat ? 0.6 : big ? 1.3 : enemy.typeId === 'trooper' ? 0.85 : 1.0);
    if (isLancer) group.lookAt(ox + vx, oy + vy, oz + vz);
    this.group.add(group);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: enemy.typeId,
      spec,
      heavy: big,
      ground: enemy.ground,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      alive: true,
      hitRadius: isGnat ? 0.26 : enemy.typeId === 'brute' ? 0.56 : enemy.typeId === 'trooper' ? 0.32 : enemy.typeId === 'lancer' ? 0.26 : big ? 0.58 : 0.44,
      directDamage: spec.directPlayerDamage,
      source: enemy,
    });
    enemy.fireFlash = 1;
    if (this.audio.enemyShot) this.audio.enemyShot(big);
  }

  /** Lobbed mortar shell for THUMPER MORTAR: arcing projectile + ground warning ring. */
  _fireArtillery(enemy, px, py, pz) {
    const spec = enemy.spec;
    const target = this._aggroTarget(enemy);
    const player = this.player;
    const world = this.world;
    const g = spec.shotGravity || 14;
    const leadT = clamp(Math.hypot(px - enemy.pos.x, pz - enemy.pos.z) / ARTILLERY_MORTAR_SPEED, 0.8, 2.2);
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    let tx = clamp(px + leadVx * leadT * 0.55, -63, 63);
    let tz = clamp(pz + leadVz * leadT * 0.55, world.zMin + 3, world.zMax - 3);
    const groundY = world.groundHeightAt(tx, tz);
    const ty = Math.max(groundY, py) + 0.05;
    const dist = Math.hypot(tx - enemy.pos.x, tz - enemy.pos.z) || 1;
    const T = clamp(dist / ARTILLERY_MORTAR_SPEED, 0.8, 2.2);

    const fwdX = -Math.sin(enemy.yaw);
    const fwdZ = -Math.cos(enemy.yaw);
    const ox = enemy.pos.x + fwdX * 0.6;
    const oy = enemy.pos.y + 0.42;
    const oz = enemy.pos.z + fwdZ * 0.6;
    const vx = (tx - ox) / T;
    const vz = (tz - oz) / T;
    const vy = (ty - oy) / T + 0.5 * g * T;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats.artillery);
    orb.scale.setScalar(1.75);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats.artillery);
    glow.scale.setScalar(3.4);
    group.add(glow);
    group.position.set(ox, oy, oz);
    this.group.add(group);

    // pulsing ground marker at the predicted landing point so the player can dodge
    const warnMat = new THREE.MeshBasicMaterial({
      color: spec.projectileColor,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const warn = new THREE.Mesh(SHELL_WARN_GEO, warnMat);
    const warnY = (py > groundY + 0.5 ? py : Math.max(groundY, -0.4)) + 0.07;
    warn.position.set(tx, warnY, tz);
    warn.scale.setScalar(1.9);
    warn.renderOrder = 4;
    this.group.add(warn);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: enemy.typeId,
      spec,
      artillery: true,
      gravity: g,
      heavy: true,
      ground: false,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      smokeAcc: 0,
      flightTime: T,
      targetX: tx,
      targetY: ty,
      targetZ: tz,
      warn,
      warnMat,
      alive: true,
      hitRadius: 0.5,
      directDamage: spec.directPlayerDamage,
      source: enemy,
    });
    enemy.fireFlash = 1;
    if (this.audio.artilleryFire) this.audio.artilleryFire();
    else if (this.audio.enemyShot) this.audio.enemyShot(true);
  }

  /** Shoulder-tube rocket: fast straight-ish projectile with heavy smoke + big blast. */
  _fireRocket(enemy, px, py, pz) {
    const spec = enemy.spec;
    const target = this._aggroTarget(enemy);
    const player = this.player;
    const dx = px - enemy.pos.x;
    const dz = pz - enemy.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const leadTime = (dist / spec.shotSpeed) * 0.45;
    const leadVx = target ? 0 : player.vel.x;
    const leadVy = target ? 0 : player.vel.y;
    const leadVz = target ? 0 : player.vel.z;
    let tx = px + leadVx * leadTime;
    let ty = py + 1.0 + leadVy * leadTime * 0.35;
    let tz = pz + leadVz * leadTime;
    const spread = dist * 0.03;
    tx += this._rr(-1, 1) * spread;
    ty += this._rr(-0.5, 0.5) * spread;
    tz += this._rr(-1, 1) * spread;

    const s = spec.scale || 1;
    const fwdX = -Math.sin(enemy.yaw);
    const fwdZ = -Math.cos(enemy.yaw);
    const sideX = Math.cos(enemy.yaw);
    const sideZ = -Math.sin(enemy.yaw);
    const ox = enemy.pos.x + fwdX * 0.72 * s + sideX * 0.44 * s;
    const oy = enemy.pos.y + 0.42 * s;
    const oz = enemy.pos.z + fwdZ * 0.72 * s + sideZ * 0.44 * s;

    const g = ROCKETEER_ROCKET_GRAVITY;
    const dist3 = Math.hypot(tx - ox, ty - oy, tz - oz) || 1;
    const T = dist3 / spec.shotSpeed;
    ty += 0.5 * g * T * T;
    let vx = tx - ox;
    let vy = ty - oy;
    let vz = tz - oz;
    const len = Math.hypot(vx, vy, vz) || 1;
    vx = (vx / len) * spec.shotSpeed;
    vy = (vy / len) * spec.shotSpeed;
    vz = (vz / len) * spec.shotSpeed;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats.rocketeer);
    orb.scale.set(1.7, 1.7, 2.5);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats.rocketeer);
    glow.scale.setScalar(3.8);
    group.add(glow);
    group.position.set(ox, oy, oz);
    group.scale.setScalar(1.15);
    group.lookAt(ox + vx, oy + vy, oz + vz);
    this.group.add(group);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: enemy.typeId,
      spec,
      rocket: true,
      gravity: g,
      heavy: true,
      ground: false,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      smokeAcc: 0,
      alive: true,
      hitRadius: 0.52,
      directDamage: spec.directPlayerDamage,
      source: enemy,
    });
    enemy.fireFlash = 1;
    if (this.fx && this.fx.rocketLaunch) {
      _v1.set(ox, oy, oz);
      _v2.set(vx, vy, vz);
      this.fx.rocketLaunch(_v1, _v2, 'rocketeer');
    }
    if (this.audio.rocketeerLaunch) this.audio.rocketeerLaunch();
    else if (this.audio.enemyShot) this.audio.enemyShot(true);
  }

  // =========================================================================
  // Per-frame update
  // =========================================================================

  update(dt) {
    this.time += dt;
    const game = this.game;
    const player = this.player;
    const world = this.world;
    const playing = game.state === 'playing';
    if (playing) this.elapsedRun += dt;

    // ---- spawn telegraphed units slowly over time ----------------------
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.timer -= dt;
      const k = clamp(1 - p.timer / p.total, 0, 1);
      const pulse = 0.55 + Math.abs(Math.sin(this.time * 10 + i)) * 0.45;
      p.beamMat.opacity = (0.12 + k * 0.24) * pulse;
      p.ringMat.opacity = 0.55 + pulse * 0.4;
      p.ring2Mat.opacity = 0.35 + (1 - k) * 0.4;
      p.ring.scale.setScalar((0.7 + k * 1.25) * (p.ringScale || 1));
      p.ring2.scale.setScalar((1.5 - k * 0.75 + Math.sin(this.time * 6) * 0.06) * (p.ringScale || 1));
      p.glowMat.opacity = 0.65 + pulse * 0.3;
      p.glow.scale.setScalar((p.glowScale || (p.ground ? 2.4 : 3.0)) * (1 + Math.sin(this.time * 8) * 0.12));

      const tooFar = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) > 150;
      const clearedBlocked = !p.ignoreCleared && this.isAreaClearedZ(p.pos.z);
      if (tooFar || !world.isLoadedAt(p.pos.x, p.pos.z) || clearedBlocked) {
        this._removePending(i, false);
        continue;
      }
      if (p.timer <= 0) this._removePending(i, true);
    }

    // Gated objectives restrict ambient reinforcements to the current district's
    // uncleared section so section clearing is finite and readable.
    const hardDistrict = this._ambientHardDistrict();
    let hardAreaId = undefined;
    if (Number.isFinite(hardDistrict)) {
      const targetArea = typeof game._nearestUnclearedSector === 'function' ? game._nearestUnclearedSector(hardDistrict) : null;
      if (targetArea) hardAreaId = targetArea.id;
    }
    const hardAmbientBlocked = hardDistrict === null
      || (Number.isFinite(hardDistrict) && (!this._districtHasUncleared(hardDistrict) || !Number.isFinite(hardAreaId)));
    if (playing && game.state === 'playing' && this.clearedCount < this.totalAreas && !hardAmbientBlocked) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawnOpts = Number.isFinite(hardDistrict) ? { hardDistrict, hardAreaId } : null;
        const paceRamp = this._routeRamp();
        const cap = this._effectiveMaxAlive(paceRamp);
        const pendingCap = 4 + Math.floor(paceRamp * 4);
        const room = Math.min(cap - (this.count + this.pending.length), pendingCap - this.pending.length);
        if (room > 0) {
          const typeId = this._pickType();
          const pos = this._pickSpawn(typeId, 1, spawnOpts);
          if (pos) {
            if (typeId === 'critter') {
              const queued = this._queueCritterPack(pos, ENEMIES.telegraphTime, Math.min(this._rollCritterPackSize(paceRamp), room), hardDistrict, hardAreaId);
              if (queued > 0) this.spawnCounter++;
            } else if (typeId === 'gnat') {
              const queued = this._queueGnatPack(pos, ENEMIES.telegraphTime, Math.min(this._rollGnatPackSize(paceRamp), room), hardDistrict, hardAreaId);
              if (queued > 0) this.spawnCounter++;
            } else if (typeId === 'hornet' && room >= 2 && this.rand() < 0.35) {
              // hornets sometimes launch as a staggered pair
              this._queueSpawn('hornet', pos, ENEMIES.telegraphTime);
              const pos2 = this._pickSpawn('hornet', 1, spawnOpts);
              if (pos2) {
                this._queueSpawn('hornet', pos2, ENEMIES.telegraphTime + this._rr(0.18, 0.34), { suppressWarning: true });
              }
              this.spawnCounter++;
            } else {
              this._queueSpawn(typeId, pos, ENEMIES.telegraphTime);
              this.spawnCounter++;
            }
          }
        }
        const runRamp = clamp(this.elapsedRun / ENEMIES.spawnRampTime, 0, 1);
        const base = lerp(ENEMIES.spawnMin, ENEMIES.spawnMax, runRamp);
        const paceMult = lerp(ENEMIES.earlySpawnMult ?? 1, 1, paceRamp);
        this.spawnTimer = base * this._rr(0.85, 1.18) * paceMult;
      }
    }

    // Guaranteed live pressure: while the active gated section is uncleared,
    // never leave the player without an actual spawned hostile in that district.
    if (playing && game.state === 'playing' && Number.isFinite(hardDistrict) && !hardAmbientBlocked) {
      this._ensureLiveSectionPressure(dt, hardDistrict, hardAreaId);
    }

    const px = player.pos.x;
    const py = player.pos.y;
    const pz = player.pos.z;

    // apply / clear overseer support buffs from alive overseers
    this._applyOverseerBuffs(playing);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const spec = e.spec;

      // silently drop units stranded in an unloaded chunk or far behind
      if (!world.isLoadedAt(e.pos.x, e.pos.z) || Math.hypot(e.pos.x - px, e.pos.z - pz) > 165) {
        this._despawnEnemy(e);
        continue;
      }

      // spawn-in scale
      if (e.spawning) {
        e.spawnT += dt;
        const k = clamp(e.spawnT / (e.spawnDur || 0.45), 0, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        const baseScale = e.scale ?? spec.scale;
        e.root.scale.setScalar(baseScale * Math.max(0.02, ease));
        e.root.rotation.y = e.yaw + (1 - k) * 2.4;
        if (k >= 1) {
          e.spawning = false;
          e.root.scale.setScalar(baseScale);
        }
        // hover/stand in place while materialising
        e.root.position.copy(e.pos);
        e.eyeMat.emissiveIntensity = 3.2 + (1 - k) * 9;
        continue;
      }

      // EMP / transformer stun: freeze AI, movement, windups and firing briefly.
      if (e.stunT > 0) {
        e.stunT = Math.max(0, e.stunT - dt);
        e.vel.multiplyScalar(Math.exp(-8 * dt));
        e.flash = Math.max(e.flash || 0, 0.55);
        if (e.root) {
          e.root.position.copy(e.pos);
          e.root.rotation.y = e.yaw;
        }
        continue;
      }

      // Resolve the aggro target once per enemy per frame. Deployable targets
      // are converted to the same player-feet convention (aim centre = y + 1)
      // so every existing steering/firing routine works unchanged.
      let tx = px;
      let ty = py;
      let tz = pz;
      const aggro = this._resolveAggroTarget(e);
      if (aggro) {
        // Deployable pos is the body centre; convert to the feet convention
        // (aim centre = y + 1) used by every existing update/fire routine.
        tx = aggro.pos.x;
        ty = aggro.pos.y - 1.0;
        tz = aggro.pos.z;
      }

      const expPlugin = e.expPlugin || EXPANSION_PLUGINS[e.typeId] || null;
      if (expPlugin && typeof expPlugin.update === 'function') {
        expPlugin.update(this, e, dt, playing, tx, ty, tz);
      } else if (e.ground) {
        if (spec.behemoth) this._updateBehemoth(e, dt, playing, tx, ty, tz);
        else if (spec.giant) this._updateGiant(e, dt, playing, tx, ty, tz);
        else if (spec.minelayer) this._updateMinelayer(e, dt, playing, tx, ty, tz);
        else if (spec.rocketeer) this._updateRocketeer(e, dt, playing, tx, ty, tz);
        else if (spec.ram) this._updateRammer(e, dt, playing, tx, ty, tz);
        else if (spec.critter) this._updateCritter(e, dt, playing, tx, ty, tz);
        else if (spec.artillery) this._updateArtillery(e, dt, playing, tx, ty, tz);
        else if (spec.bulwark) this._updateBulwark(e, dt, playing, tx, ty, tz);
        else if (spec.hatcher) this._updateHatcher(e, dt, playing, tx, ty, tz);
        else if (spec.leaper) this._updateLeaper(e, dt, playing, tx, ty, tz);
        else this._updateGroundEnemy(e, dt, playing, tx, ty, tz);
      } else if (spec.carrier) {
        this._updateCarrier(e, dt, playing, tx, ty, tz);
      } else if (spec.projector) {
        this._updateProjector(e, dt, playing, tx, ty, tz);
      } else if (spec.shrieker) {
        this._updateShrieker(e, dt, playing, tx, ty, tz);
      } else if (spec.overseer) {
        this._updateOverseer(e, dt, playing, tx, ty, tz);
      } else if (spec.lancer) {
        this._updateLancer(e, dt, playing, tx, ty, tz);
      } else if (spec.airRam) {
        this._updateHornet(e, dt, playing, tx, ty, tz);
      } else if (spec.support) {
        this._updateWelder(e, dt, playing, tx, ty, tz);
      } else if (spec.gnat) {
        this._updateGnat(e, dt, playing, tx, ty, tz);
      } else if (spec.tesla) {
        this._updateTesla(e, dt, playing, tx, ty, tz);
      } else if (spec.splitter) {
        this._updateSplitter(e, dt, playing, tx, ty, tz);
      } else if (spec.tether) {
        this._updateTether(e, dt, playing, tx, ty, tz);
      } else {
        this._updateAirEnemy(e, dt, playing, tx, ty, tz);
      }
    }

    // pooled rocket-booster plumes / exhaust for airborne enemies
    if (this.boosterFx) this.boosterFx.update(dt, this.enemies, playing);

    if (playing && this.expTargets.length) {
      let hasUpdaters = false;
      for (const t of this.expTargets) {
        if (t && t.alive && typeof t.onUpdate === 'function') {
          hasUpdaters = true;
          break;
        }
      }
      if (hasUpdaters) {
        const snap = this.expTargets.slice();
        for (const t of snap) {
          if (t && t.alive && typeof t.onUpdate === 'function') t.onUpdate(dt, playing);
        }
      }
    }
    this._applyProjectorLinks(dt, playing);
    if (this.expTargets.length) {
      for (let i = this.expTargets.length - 1; i >= 0; i--) {
        const t = this.expTargets[i];
        if (!t || !t.alive) this.expTargets.splice(i, 1);
      }
    }
    this._updateMines(dt, playing);
    this._updateProjectiles(dt, playing);
    this._updateBeams(dt);

    // Big bosses stay in the scene (alive=false) and visibly break down while
    // the staged explosion queue runs; only compact them once the animation ends.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) this._updateDyingEnemy(e, dt);
    }

    // compact dead units
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive && !e.dying) {
        this.group.remove(e.root);
        this._disposeEnemyVisual(e);
        this.enemies.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // New units: giant (Goliath Titan + Behemoth Siege Walker), splitter, tether wraith
  // =========================================================================

  /** Goliath Titan: direct march, bulldozer pass and telegraphed ground stomp. */
  _updateGiant(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const game = this.game;
    this._updateBossState(e, dt, playing);
    const boss = e.boss;
    const mods = boss ? boss.mods : BOSS_MODS_DEFAULT;
    const staggered = !!(boss && boss.staggered);
    const staggerK = staggered ? clamp(boss.staggeredT / Math.max(0.01, boss.staggeredMax || 1), 0, 1) : 0;
    const kneeSlow = 1 - 0.16 * (e.kneeBroken || 0);
    const enraged = boss ? boss.phase - 1 : 0;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const windupK = e.giantWindup ? clamp(e.giantStompT / Math.max(0.01, e.giantWindupMax || GIANT_STOMP_WINDUP), 0, 1) : 0;

    // direct march toward the player; it never paths around geometry and cannot get stuck
    const wantSpeed = staggered ? 0 : e.giantWindup ? 0 : dist > e.prefDist ? 1 : 0.28;
    const speed = spec.speed * (e.buffMove || 1) * wantSpeed * (mods.speed || 1) * kneeSlow;
    const k = 1 - Math.exp(-(spec.accel || 2.5) * dt);
    e.vel.x += (dirX * speed - e.vel.x) * k;
    e.vel.z += (dirZ * speed - e.vel.z) * k;
    e.pos.x = clamp(e.pos.x + e.vel.x * dt, -64, 64);
    e.pos.z = clamp(e.pos.z + e.vel.z * dt, world.zMin + 3, world.zMax - 3);
    this._settleGround(e, dt);
    this._turnToward(e, Math.atan2(-dirX, -dirZ), staggered ? 0.8 : 2.6, dt);

    // bulldoze everything in front of / around it every bulldozeTick
    if (!staggered) {
      e.bulldozeTimer -= dt;
      if (e.bulldozeTimer <= 0) {
        e.bulldozeTimer = (spec.bulldozeTick || 0.42) * (mods.bulldozeTick || 1);
        if (playing && game.bulldozeArea) {
          const bx = clamp(e.pos.x + dirX * 2.0, -66, 66);
          const bz = clamp(e.pos.z + dirZ * 2.0, world.zMin + 2, world.zMax - 2);
          const gyB = world.groundHeightAt(bx, bz);
          const bpos = new THREE.Vector3(bx, gyB + (spec.centerH || 3.7) * 0.72, bz);
          game.bulldozeArea(bpos, spec.bulldozeRadius || 3.2, spec.bulldozeDamage || 160, e);
          this._damageDeployablesArea(bpos, spec.bulldozeRadius || 3.2, spec.bulldozeDamage || 160, e);
          e.fireFlash = Math.max(e.fireFlash, 0.65);
        }
      }
    }

    // telegraphed ground stomp (interrupted while staggered)
    if (!staggered) {
      if (e.giantWindup) {
        e.giantStompT += dt;
        if (e.giantStompT >= e.giantWindupMax) {
          e.giantWindup = false;
          e.giantStompT = 0;
          e.giantStompCd = (spec.stompCooldown || 4.6) * (mods.stompCooldown || 1) * (1 + 0.2 * (e.kneeBroken || 0));
          if (playing) {
            const stompR = spec.stompRadius || 10.0;
            this._damageDeployablesArea(e.pos, stompR, spec.stompDamage || 32, e);
            if (game.enemyExplode) {
              game.enemyExplode(e.pos.clone(), {
                radius: stompR,
                blockDamage: spec.stompBlockDamage || 320,
                playerDamage: 0,
                death: false,
                color: spec.color,
              });
            }
            const pl = this.player.pos;
            const floorY = world.groundHeightAt(e.pos.x, e.pos.z);
            if (
              game.hurtPlayer &&
              Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= stompR + 1 &&
              Math.abs(pl.y - floorY) < 4.5
            ) {
              game.hurtPlayer(spec.stompDamage || 32, e.pos, spec.stompKnockback || 13, 0.7);
            }
          }
          if (this.audio.giantStomp) this.audio.giantStomp(1);
          else if (this.audio.explosion) {
            const camDist = this.game.camera ? this.game.camera.position.distanceTo(e.pos) : 20;
            this.audio.explosion(camDist, 0.9);
          }
        }
      } else {
        e.giantStompCd = Math.max(0, e.giantStompCd - dt);
        if (playing && e.giantStompCd <= 0 && dist <= (spec.stompRadius || 10.0) + 1.5) {
          const floorY = world.groundHeightAt(e.pos.x, e.pos.z);
          if (Math.abs(py - floorY) < 5) {
            e.giantWindup = true;
            e.giantStompT = 0;
            e.giantWindupMax =
              (spec.stompWindup ?? GIANT_STOMP_WINDUP) * (mods.stompWindup || 1) * (1 + 0.1 * (e.kneeBroken || 0));
            e.fireFlash = 1;
            if (this.audio.giantCharge) this.audio.giantCharge(e.giantWindupMax);
            else if (this.audio.rammerCharge) this.audio.rammerCharge(e.giantWindupMax);
          }
        }
      }
    }

    // ground telegraph ring expands under the raised Titan legs during the windup
    const windupNow = e.giantWindup && !staggered;
    const windupK2 = windupNow ? windupK : 0;
    if (e.pulseRing) {
      e.pulseRing.visible = windupNow;
      if (windupNow) {
        const ringBase = (spec.stompRadius || 10.0) / (1.16 * (e.scale || spec.scale));
        e.pulseRing.scale.setScalar(ringBase * (0.3 + 0.7 * windupK2));
        if (e.pulseRingMat) e.pulseRingMat.opacity = 0.32 + 0.5 * windupK2 + Math.sin(this.time * 18 + e.phase) * 0.1;
      }
    }

    // heavy stomping animation
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (staggered ? 0.4 : 2.4 + hsp * 1.6);
    const hipY = -spec.centerH / spec.scale + 0.98;
    const legCount = e.legs.length;
    for (let i = 0; i < legCount; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2) * Math.PI + (i >= 2 ? Math.PI : 0);
      let swing = Math.sin(ph) * 0.34 * moveK;
      if (windupNow && i < 2) swing -= 0.62 * windupK2;
      if (staggered) swing += Math.sin(this.time * 18 + i * 1.4 + e.phase) * 0.05;
      leg.rotation.x = swing;
      leg.position.y = hipY + (windupNow && i < 2 ? 0.2 * windupK2 : 0) + Math.max(0, Math.sin(ph)) * 0.05 * moveK;
    }
    const wheels = e.wheels;
    if (wheels) {
      const roll = (hsp * dt) / 0.36;
      for (let i = 0; i < wheels.length; i++) wheels[i].rotation.x -= roll;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.04 * moveK + windupK2 * 0.1;
    e.tilt.rotation.z =
      Math.sin(e.walkPhase) * 0.03 * moveK + (staggered ? Math.sin(this.time * 22 + e.phase) * 0.075 * staggerK : 0);
    e.tilt.rotation.x = -windupK2 * 0.09 + (staggered ? 0.055 * staggerK : 0);

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    const glow = mods.glow || 1;
    e.accentMat.emissive.setRGB(1.0, Math.max(0.22, 0.4 - enraged * 0.08), Math.max(0.05, 0.1 - enraged * 0.03));
    e.accentMat.emissiveIntensity = (e.flash * 2.4 + 0.08 + windupK2 * 1.4 + enraged * 0.4 + staggerK * 0.35) * glow;
    e.eyeMat.emissiveIntensity =
      (3.4 + windupK2 * 10 + e.fireFlash * 7 + Math.sin(this.time * 6 + e.phase) * 0.6) * (1 + enraged * 0.28) * (1 - staggerK * 0.45);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.7 + windupK2 * 0.25 + e.flash * 0.2 + enraged * 0.08 - staggerK * 0.25;
      e.eyeGlow.scale.setScalar((1.15 + windupK2 * 0.5 + e.fireFlash * 0.35) * (1 + enraged * 0.2));
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = clamp(
        0.48 + Math.sin(this.time * 8 + e.phase) * 0.08 + windupK2 * 0.24 + e.flash * 0.25 + enraged * 0.14 + staggerK * 0.1,
        0,
        1,
      );
      e.engineGlow.scale.setScalar(1.5 + windupK2 * 0.35 + e.fireFlash * 0.25 + enraged * 0.3);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  // ---- BEHEMOTH SIEGE WALKER: slow march, crushing bulldoze, close stomp,
  // and a telegraphed 3-shell howitzer salvo at stand-off range -------------
  _updateBehemoth(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const game = this.game;
    this._updateBossState(e, dt, playing);
    const boss = e.boss;
    const mods = boss ? boss.mods : BOSS_MODS_DEFAULT;
    const staggered = !!(boss && boss.staggered);
    const staggerK = staggered ? clamp(boss.staggeredT / Math.max(0.01, boss.staggeredMax || 1), 0, 1) : 0;
    const enraged = boss ? boss.phase - 1 : 0;
    const hot = Math.min(1, enraged);
    const cannonBroken = !!e.cannonBroken;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const stompWindupMax = (spec.stompWindup ?? GIANT_STOMP_WINDUP) * (mods.stompWindup || 1);
    const salvoWindupMax = (spec.salvoWindup ?? BEHEMOTH_SALVO_WINDUP) * (mods.windup || 1);
    const windupK = e.giantWindup ? clamp(e.giantStompT / Math.max(0.01, e.giantWindupMax || stompWindupMax), 0, 1) : 0;
    const salvoK = e.salvoPhase === 'windup' ? clamp(e.salvoT / Math.max(0.01, salvoWindupMax), 0, 1) : 0;

    // slow relentless march straight at the player; halt to plant for stomps/salvos
    // (a broken cannon drives it into close-range stomp range instead)
    const halted = e.giantWindup || e.salvoPhase !== 'idle' || staggered;
    const desiredDist = cannonBroken ? (spec.stompRadius || 8.5) * 0.7 : e.prefDist;
    const wantSpeed = !halted && dist > desiredDist ? 1 : 0;
    const speed = spec.speed * (e.buffMove || 1) * wantSpeed * (mods.speed || 1) * (cannonBroken ? 1.22 : 1);
    const k = 1 - Math.exp(-(spec.accel || 1.6) * dt);
    e.vel.x += (dirX * speed - e.vel.x) * k;
    e.vel.z += (dirZ * speed - e.vel.z) * k;
    e.pos.x = clamp(e.pos.x + e.vel.x * dt, -64, 64);
    e.pos.z = clamp(e.pos.z + e.vel.z * dt, world.zMin + 3, world.zMax - 3);
    this._settleGround(e, dt);
    this._turnToward(e, Math.atan2(-dirX, -dirZ), staggered ? 0.6 : 1.3, dt);

    // slow crushing bulldozer pass (sturdier and slower than the Goliath)
    if (!staggered) {
      e.bulldozeTimer -= dt;
      if (e.bulldozeTimer <= 0) {
        e.bulldozeTimer = (spec.bulldozeTick || 0.6) * (mods.bulldozeTick || 1);
        if (playing && game.bulldozeArea) {
          const bx = clamp(e.pos.x + dirX * 2.4, -66, 66);
          const bz = clamp(e.pos.z + dirZ * 2.4, world.zMin + 2, world.zMax - 2);
          const gyB = world.groundHeightAt(bx, bz);
          const bpos = new THREE.Vector3(bx, gyB + (spec.centerH || 4.3) * 0.6, bz);
          game.bulldozeArea(bpos, spec.bulldozeRadius || 4.4, spec.bulldozeDamage || 200, e);
          this._damageDeployablesArea(bpos, spec.bulldozeRadius || 4.4, spec.bulldozeDamage || 200, e);
          e.fireFlash = Math.max(e.fireFlash, 0.5);
        }
      }
    }

    // stomp shockwave windup -> blast (close-range panic button, interrupted by stagger)
    if (!staggered) {
      if (e.giantWindup) {
        e.giantStompT += dt;
        if (e.giantStompT >= e.giantWindupMax) {
          e.giantWindup = false;
          e.giantStompT = 0;
          e.giantStompCd = (spec.stompCooldown || 4.0) * (mods.stompCooldown || 1) * (cannonBroken ? 0.72 : 1);
          if (playing) {
            const stompR = spec.stompRadius || 8.5;
            this._damageDeployablesArea(e.pos, stompR, spec.stompDamage || 26, e);
            if (game.enemyExplode) {
              game.enemyExplode(e.pos.clone(), {
                radius: stompR,
                blockDamage: spec.stompBlockDamage || 260,
                playerDamage: 0,
                death: false,
                color: spec.color,
              });
            }
            const pl = this.player.pos;
            const floorY = world.groundHeightAt(e.pos.x, e.pos.z);
            if (
              game.hurtPlayer &&
              Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= stompR + 1 &&
              Math.abs(pl.y - floorY) < 5.5
            ) {
              game.hurtPlayer(spec.stompDamage || 26, e.pos, spec.stompKnockback || 12, 0.7);
            }
          }
          if (playing) {
            if (this.audio.giantStomp) this.audio.giantStomp(1);
            else if (this.audio.explosion) {
              const camDist = game.camera ? game.camera.position.distanceTo(e.pos) : 20;
              this.audio.explosion(camDist, 0.9);
            }
          }
        }
      } else {
        e.giantStompCd = Math.max(0, e.giantStompCd - dt);
        const floorY = world.groundHeightAt(e.pos.x, e.pos.z);
        if (
          playing &&
          e.salvoPhase === 'idle' &&
          e.giantStompCd <= 0 &&
          dist <= (spec.stompRadius || 8.5) + 0.6 &&
          Math.abs(py - floorY) < 5.5
        ) {
          e.giantWindup = true;
          e.giantStompT = 0;
          e.giantWindupMax = stompWindupMax;
          e.fireFlash = 1;
          if (this.audio.giantCharge) this.audio.giantCharge(stompWindupMax);
          else if (this.audio.rammerCharge) this.audio.rammerCharge(stompWindupMax);
        }
      }
    }

    // howitzer salvo state machine: windup -> 3 shells spaced ~0.18 s -> cooldown
    // (disabled when the siege cannon is broken; the walker rages in close instead)
    if (!playing || staggered || cannonBroken) {
      if (e.salvoPhase !== 'idle') {
        e.salvoPhase = 'idle';
        e.salvoT = 0;
        e.salvoLeft = 0;
      }
      if (e.salvoWarn) e.salvoWarn.visible = false;
    } else if (e.salvoPhase === 'idle') {
      if (!e.giantWindup) {
        e.fireTimer -= (dt * (mods.fireRate || 1)) / (e.buffFire || 1);
        const fireRange = e.prefDist * BEHEMOTH_FIRE_RANGE_MULT;
        if (e.fireTimer <= 0 && dist <= fireRange && dist > (spec.stompRadius || 8.5) + 0.6) {
          e.salvoPhase = 'windup';
          e.salvoT = 0;
          e.salvoLeft = Math.max(1, Math.round(spec.salvoCount ?? 3));
          e.salvoGapT = 0;
          e.fireFlash = 1;
          this._showBehemothAim(e, px, py, pz, 0);
          if (this.audio.giantCharge) this.audio.giantCharge(salvoWindupMax);
          else if (this.audio.artilleryCharge) this.audio.artilleryCharge(salvoWindupMax);
        }
      }
    } else if (e.salvoPhase === 'windup') {
      if (e.giantWindup) {
        // stomp interrupts the salvo and re-telegraphs afterwards
        e.salvoPhase = 'idle';
        e.salvoT = 0;
        e.fireTimer = 0.9;
        if (e.salvoWarn) e.salvoWarn.visible = false;
      } else {
        e.salvoT += dt;
        const wk = clamp(e.salvoT / Math.max(0.01, salvoWindupMax), 0, 1);
        this._showBehemothAim(e, px, py, pz, wk);
        if (e.salvoT >= salvoWindupMax) {
          e.salvoPhase = 'firing';
          e.salvoGapT = 0;
          if (e.salvoWarn) e.salvoWarn.visible = false;
        }
      }
    } else if (e.salvoPhase === 'firing') {
      e.salvoGapT -= dt;
      while (e.salvoGapT <= 0 && e.salvoLeft > 0) {
        this._fireBehemothShell(e, px, py, pz);
        e.salvoLeft--;
        e.salvoGapT += spec.salvoGap ?? BEHEMOTH_SALVO_GAP;
      }
      if (e.salvoLeft <= 0) {
        e.salvoPhase = 'idle';
        e.salvoT = 0;
        e.fireTimer = this._rr(spec.fireMin ?? 6.5, spec.fireMax ?? 8.0);
      }
    }

    // ground telegraph rings (stomp shockwave ring; salvo aim marker is world-space)
    const windupNow = e.giantWindup && !staggered;
    const windupK2 = windupNow ? windupK : 0;
    if (e.pulseRing) {
      e.pulseRing.visible = windupNow;
      if (windupNow) {
        const ringBase = (spec.stompRadius || 8.5) / (1.16 * (e.scale || spec.scale));
        e.pulseRing.scale.setScalar(ringBase * (0.3 + 0.7 * windupK2));
        if (e.pulseRingMat) e.pulseRingMat.opacity = 0.32 + 0.5 * windupK2 + Math.sin(this.time * 18 + e.phase) * 0.1;
      }
    }

    // heavy six-leg piston gait + animation
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (staggered ? 0.35 : 1.35 + hsp * 1.5);
    const gy = -spec.centerH / spec.scale;
    const hipY = gy + 1.05;
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const row = i % 3;
      const side = i < 3 ? 0 : Math.PI;
      const ph = e.walkPhase + row * ((Math.PI * 2) / 3) + side;
      let swing = Math.sin(ph) * 0.22 * moveK;
      const isFront = row === 0;
      if (windupNow && isFront) swing -= 0.5 * windupK2;
      if (staggered) swing += Math.sin(this.time * 17 + i * 1.1 + e.phase) * 0.05;
      leg.rotation.x = swing;
      leg.position.y =
        (leg.userData.baseY ?? hipY) +
        Math.max(0, Math.sin(ph)) * 0.08 * moveK +
        (windupNow && isFront ? 0.26 * windupK2 : 0);
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.04 * moveK + windupK2 * 0.07;
    e.tilt.rotation.z =
      Math.sin(e.walkPhase) * 0.025 * moveK + (staggered ? Math.sin(this.time * 21 + e.phase) * 0.07 * staggerK : 0);
    e.tilt.rotation.x = -windupK2 * 0.05 - e.fireFlash * 0.018 + (staggered ? 0.05 * staggerK : 0);
    if (e.turret) {
      e.turret.position.z = 0.02 + salvoK * 0.08 + e.fireFlash * 0.14;
      e.turret.rotation.x = -salvoK * 0.05 + (cannonBroken ? 0.08 : 0);
    }
    // cannon barrel droops sideways when destroyed
    if (e.barrel) {
      const targetX = cannonBroken ? -2.3 : -(Math.PI - 0.24) - salvoK * 0.05;
      const targetZ = cannonBroken ? 0.34 : 0;
      const bk = 1 - Math.exp(-5 * dt);
      e.barrel.rotation.x += (targetX - e.barrel.rotation.x) * bk;
      e.barrel.rotation.z += (targetZ - e.barrel.rotation.z) * bk;
    }
    if (e.radar) e.radar.rotation.y = this.time * 1.8 + e.phase;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    const glow = mods.glow || 1;
    e.accentMat.emissive.setRGB(1.0, 0.5 - hot * 0.18, 0.12 - hot * 0.06);
    e.accentMat.emissiveIntensity = (e.flash * 2.4 + 0.08 + salvoK * 1.5 + windupK2 * 1.2 + hot * 0.5 + staggerK * 0.35) * glow;
    e.eyeMat.emissiveIntensity =
      (3.4 + salvoK * 9 + windupK2 * 8 + e.fireFlash * 9 + Math.sin(this.time * 5 + e.phase) * 0.6) *
      (1 + hot * 0.3) *
      (1 - staggerK * 0.45);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.62 + salvoK * 0.3 + windupK2 * 0.15 + e.flash * 0.2 + hot * 0.08 - staggerK * 0.22;
      e.eyeGlow.scale.setScalar((1.5 + salvoK * 0.8 + windupK2 * 0.5 + e.fireFlash * 0.4) * (1 + hot * 0.22));
    }
    if (e.engineGlow) {
      e.engineGlow.material.color.setHex(hot > 0.5 ? 0xff4a22 : 0xff7a22);
      e.engineGlow.material.opacity = clamp(
        0.46 + Math.sin(this.time * 7 + e.phase) * 0.08 + salvoK * 0.24 + e.flash * 0.25 + hot * 0.16 + staggerK * 0.1,
        0,
        1,
      );
      e.engineGlow.scale.setScalar(2.0 + salvoK * 0.4 + e.fireFlash * 0.3 + hot * 0.3);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = cannonBroken ? 0 : 0.18 + salvoK * 0.72 + e.fireFlash * 0.9;
      e.muzzleGlow.scale.setScalar(1.6 + salvoK * 2.8 + e.fireFlash * 3.2);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Position/update the Behemoth's world-space salvo aim ring at the predicted target. */
  _showBehemothAim(e, px, py, pz, k) {
    const spec = e.spec;
    const world = this.world;
    const target = this._aggroTarget(e);
    const player = this.player;
    if (!e.salvoWarn) {
      const mat = new THREE.MeshBasicMaterial({
        color: spec.projectileColor,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(SHELL_WARN_GEO, mat);
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      e.salvoWarn = mesh;
      e.salvoWarnMat = mat;
    }
    const lead = 0.9;
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    const tx = clamp(px + leadVx * lead, -63, 63);
    const tz = clamp(pz + leadVz * lead, world.zMin + 3, world.zMax - 3);
    const gy = world.groundHeightAt(tx, tz);
    const base = (spec.shotRadius || 7.5) / 1.16;
    e.salvoWarn.visible = true;
    e.salvoWarn.position.set(tx, Math.max(gy, -0.4) + 0.09, tz);
    e.salvoWarn.scale.setScalar(base * (0.7 + 0.3 * k) * (0.97 + Math.sin(this.time * 16) * 0.03));
    e.salvoWarnMat.opacity = 0.35 + k * 0.45 + Math.sin(this.time * 18) * 0.08;
  }

  /** Lob one heavy arcing howitzer shell at the player's predicted position. */
  _fireBehemothShell(e, px, py, pz) {
    const spec = e.spec;
    const target = this._aggroTarget(e);
    const player = this.player;
    const world = this.world;
    const g = spec.shotGravity || BEHEMOTH_SHELL_GRAVITY;
    const shellSpeed = spec.shellSpeed || BEHEMOTH_SHELL_SPEED;
    const dist = Math.hypot(px - e.pos.x, pz - e.pos.z) || 1;
    const leadT = clamp(dist / shellSpeed, 0.9, 2.5);
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    // each shell drifts slightly so a salvo blankets a kill zone instead of one point
    const spread = 1.6;
    const tx = clamp(px + leadVx * leadT * 0.6 + this._rr(-spread, spread), -63, 63);
    const tz = clamp(pz + leadVz * leadT * 0.6 + this._rr(-spread, spread), world.zMin + 3, world.zMax - 3);
    const groundY = world.groundHeightAt(tx, tz);
    const ty = Math.max(groundY, py) + 0.05;
    const horiz = Math.hypot(tx - e.pos.x, tz - e.pos.z) || 1;
    const T = clamp(horiz / shellSpeed, 0.9, 2.6);
    const s = spec.scale || 1;
    const fwdX = -Math.sin(e.yaw);
    const fwdZ = -Math.cos(e.yaw);
    const ox = e.pos.x + fwdX * 1.35 * s;
    const oy = e.pos.y + 1.9 * s;
    const oz = e.pos.z + fwdZ * 1.35 * s;
    const vx = (tx - ox) / T;
    const vz = (tz - oz) / T;
    const vy = (ty - oy) / T + 0.5 * g * T;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats[e.typeId]);
    orb.scale.setScalar(2.2);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats[e.typeId]);
    glow.scale.setScalar(5.0);
    group.add(glow);
    group.position.set(ox, oy, oz);
    this.group.add(group);

    // ground warning ring at the predicted impact point (pulses + tightens in flight)
    const warnScale = (spec.shotRadius || 7.5) / 1.16;
    const warnMat = new THREE.MeshBasicMaterial({
      color: spec.projectileColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const warn = new THREE.Mesh(SHELL_WARN_GEO, warnMat);
    const warnY = (py > groundY + 0.5 ? py : Math.max(groundY, -0.4)) + 0.07;
    warn.position.set(tx, warnY, tz);
    warn.scale.setScalar(warnScale);
    warn.renderOrder = 4;
    warn.frustumCulled = false;
    this.group.add(warn);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: e.typeId,
      spec,
      heavyShell: true,
      gravity: g,
      heavy: true,
      ground: false,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      smokeAcc: 0,
      flightTime: T,
      targetX: tx,
      targetY: ty,
      targetZ: tz,
      warn,
      warnMat,
      warnScale,
      alive: true,
      hitRadius: 0.72,
      directDamage: spec.directPlayerDamage ?? 10,
      source: e,
    });
    e.fireFlash = 1;
    if (this.fx && this.fx.rocketLaunch) {
      _v1.set(ox, oy, oz);
      _v2.set(vx, vy, vz);
      this.fx.rocketLaunch(_v1, _v2, 'behemoth');
    }
    if (this.fx && this.fx.dustPuff) this.fx.dustPuff(group.position, 1.15);
    if (this.audio.enemyShot) this.audio.enemyShot(true);
    else if (this.audio.artilleryFire) this.audio.artilleryFire();
  }

  // =========================================================================
  // Condor Carrier (airborne dropship): approach -> attack -> drop -> retreat
  // =========================================================================

  _setCarrierState(e, state, playing = true) {
    const spec = e.spec;
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    e.carrierState = state;
    e.carrierStateT = 0;
    e.carrierPhase = 'idle';
    e.carrierPhaseT = 0;
    e.carrierBurstLeft = 0;
    e.carrierBurstGapT = 0;
    if (e.carrierWarn) e.carrierWarn.visible = false;
    if (state === 'approach') {
      e.carrierHornPlayed = false; // horn fires on the first approach update
      e.carrierFireCycle = 0;
      e.carrierAttackT = 0;
      e.carrierShotKind = 'burst';
      e.carrierNextShotT = spec.carrierFirstShotDelay ?? 0.7;
    } else if (state === 'attack') {
      e.carrierFireCycle = 0;
      e.carrierAttackT = 0;
      e.carrierShotKind = 'burst';
      e.carrierNextShotT = spec.carrierFirstShotDelay ?? 0.7;
    } else if (state === 'drop') {
      e.carrierDropStage = 'descend';
      e.carrierDropDeployed = false;
      e.carrierDropSpawned = 0;
      e.carrierDropFxT = 0;
      e.carrierBayT = 0;
      this._pickCarrierDropZone(e, this.player.pos.x, this.player.pos.z, zLo, zHi);
    } else if (state === 'retreat') {
      this._pickCarrierRetreatTarget(e, this.player.pos.x, this.player.pos.z, zLo, zHi);
      if (playing && this.audio.carrierRetreat) this.audio.carrierRetreat(1);
    }
  }

  /** Drop zone near the player, biased ahead of the player's motion (or toward the carrier). */
  _pickCarrierDropZone(e, px, pz, zLo, zHi) {
    const spec = e.spec;
    const player = this.player;
    const dist = spec.carrierDropZoneDist ?? 9;
    let dx = player.vel.x;
    let dz = player.vel.z;
    const sp = Math.hypot(dx, dz);
    if (sp > 1.2) {
      dx /= sp;
      dz /= sp;
    } else {
      dx = e.pos.x - px;
      dz = e.pos.z - pz;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
    }
    e.carrierDropX = clamp(px + dx * dist, -52, 52);
    e.carrierDropZ = clamp(pz + dz * dist, zLo, zHi);
  }

  /** Retreat destination: far side of the player, clamped inside the loaded corridor. */
  _pickCarrierRetreatTarget(e, px, pz, zLo, zHi) {
    const spec = e.spec;
    let dx = e.pos.x - px;
    let dz = e.pos.z - pz;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) {
      const a = this._rr(0, Math.PI * 2);
      dx = Math.cos(a);
      dz = Math.sin(a);
    } else {
      dx /= len;
      dz /= len;
    }
    const range = spec.carrierRetreatRange ?? 66;
    e.carrierRetreatX = clamp(px + dx * range, -58, 58);
    e.carrierRetreatZ = clamp(pz + dz * range, zLo, zHi);
  }

  /** World-space ground warning ring for the heavy plasma shell windup. */
  _showCarrierAim(e, px, py, pz, k) {
    const spec = e.spec;
    const world = this.world;
    const target = this._aggroTarget(e);
    const player = this.player;
    if (!e.carrierWarn) {
      const mat = new THREE.MeshBasicMaterial({
        color: spec.projectileColor,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(SHELL_WARN_GEO, mat);
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      e.carrierWarn = mesh;
      e.carrierWarnMat = mat;
    }
    const lead = spec.carrierHeavyLead ?? 1.0;
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    const tx = clamp(px + leadVx * lead, -63, 63);
    const tz = clamp(pz + leadVz * lead, world.zMin + 3, world.zMax - 3);
    const gy = world.groundHeightAt(tx, tz);
    const base = (spec.shotRadius || 5.6) / 1.16;
    e.carrierWarn.visible = true;
    e.carrierWarn.position.set(tx, Math.max(gy, -0.4) + 0.09, tz);
    e.carrierWarn.scale.setScalar(base * (0.7 + 0.3 * k) * (0.97 + Math.sin(this.time * 16) * 0.03));
    e.carrierWarnMat.opacity = 0.35 + k * 0.45 + Math.sin(this.time * 18) * 0.08;
  }

  /** Twin-cannon plasma bolt (alternating left/right muzzle). */
  _fireCarrierBolt(e, px, py, pz, side = 1) {
    const spec = e.spec;
    const target = this._aggroTarget(e);
    const player = this.player;
    const boltSpeed = spec.carrierBoltSpeed ?? 34;
    const s = spec.scale || 1;
    const fwdX = -Math.sin(e.yaw);
    const fwdZ = -Math.cos(e.yaw);
    const sideX = Math.cos(e.yaw);
    const sideZ = -Math.sin(e.yaw);
    const lateral = (side || 0) * 0.42 * s;
    const ox = e.pos.x + fwdX * 1.8 * s + sideX * lateral;
    const oy = e.pos.y - 0.22 * s;
    const oz = e.pos.z + fwdZ * 1.8 * s + sideZ * lateral;
    const eyeY = py + 1.05;
    const dx = px - ox;
    const dy = eyeY - oy;
    const dz = pz - oz;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const leadTime = dist / boltSpeed;
    const spread = dist * (spec.carrierBurstSpread ?? 0.05);
    const leadVx = target ? 0 : player.vel.x;
    const leadVy = target ? 0 : player.vel.y;
    const leadVz = target ? 0 : player.vel.z;
    const tx = px + leadVx * leadTime * 0.55 + this._rr(-1, 1) * spread;
    const ty = eyeY + leadVy * leadTime * 0.3 + this._rr(-0.5, 0.5) * spread;
    const tz = pz + leadVz * leadTime * 0.55 + this._rr(-1, 1) * spread;
    let vx = tx - ox;
    let vy = ty - oy;
    let vz = tz - oz;
    const len = Math.hypot(vx, vy, vz) || 1;
    vx = (vx / len) * boltSpeed;
    vy = (vy / len) * boltSpeed;
    vz = (vz / len) * boltSpeed;

    // bolt uses the carrier orb material but a smaller blast than the heavy shell
    let boltSpec = this._carrierBoltSpec;
    if (!boltSpec) {
      boltSpec = this._carrierBoltSpec = {
        ...spec,
        shotRadius: spec.carrierBoltRadius ?? 1.9,
        shotBlockDamage: spec.carrierBoltBlockDamage ?? 46,
        shotPlayerDamage: spec.carrierBoltPlayerDamage ?? 4.5,
        directPlayerDamage: spec.carrierBoltDirectDamage ?? 3.5,
      };
    }

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats[e.typeId]);
    orb.scale.set(0.72, 0.72, 2.2);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats[e.typeId]);
    glow.scale.setScalar(2.6);
    group.add(glow);
    group.position.set(ox, oy, oz);
    group.lookAt(ox + vx, oy + vy, oz + vz);
    this.group.add(group);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: e.typeId,
      spec: boltSpec,
      heavy: false,
      ground: false,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      alive: true,
      hitRadius: 0.5,
      directDamage: spec.carrierBoltDirectDamage ?? 3.5,
      source: e,
    });
    e.fireFlash = 1;
    if (this.audio.carrierGun) this.audio.carrierGun(0.8);
    if (this.fx && this.fx.enemyLightPulse) this.fx.enemyLightPulse(group.position, '#ffc45a', 1.0, 0.14);
  }

  /** Slow heavy plasma shell with an arcing flight path + ground warning ring. */
  _fireCarrierHeavy(e, px, py, pz) {
    const spec = e.spec;
    const target = this._aggroTarget(e);
    const player = this.player;
    const world = this.world;
    const g = spec.carrierHeavyGravity ?? 12;
    const shellSpeed = spec.shotSpeed || 26;
    const dist = Math.hypot(px - e.pos.x, pz - e.pos.z) || 1;
    const leadT = clamp(dist / shellSpeed, 0.9, 2.5);
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    const spread = spec.carrierHeavySpread ?? 1.2;
    const tx = clamp(px + leadVx * leadT * 0.6 + this._rr(-spread, spread), -63, 63);
    const tz = clamp(pz + leadVz * leadT * 0.6 + this._rr(-spread, spread), world.zMin + 3, world.zMax - 3);
    const groundY = world.groundHeightAt(tx, tz);
    const ty = Math.max(groundY, py) + 0.05;
    const horiz = Math.hypot(tx - e.pos.x, tz - e.pos.z) || 1;
    const T = clamp(horiz / shellSpeed, 0.9, 2.6);
    const s = spec.scale || 1;
    const fwdX = -Math.sin(e.yaw);
    const fwdZ = -Math.cos(e.yaw);
    const ox = e.pos.x + fwdX * 1.5 * s;
    const oy = e.pos.y - 0.25 * s;
    const oz = e.pos.z + fwdZ * 1.5 * s;
    const vx = (tx - ox) / T;
    const vz = (tz - oz) / T;
    const vy = (ty - oy) / T + 0.5 * g * T;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats[e.typeId]);
    orb.scale.setScalar(2.0);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats[e.typeId]);
    glow.scale.setScalar(4.4);
    group.add(glow);
    group.position.set(ox, oy, oz);
    this.group.add(group);

    const warnScale = (spec.shotRadius || 5.6) / 1.16;
    const warnMat = new THREE.MeshBasicMaterial({
      color: spec.projectileColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const warn = new THREE.Mesh(SHELL_WARN_GEO, warnMat);
    const warnY = (py > groundY + 0.5 ? py : Math.max(groundY, -0.4)) + 0.07;
    warn.position.set(tx, warnY, tz);
    warn.scale.setScalar(warnScale);
    warn.renderOrder = 4;
    warn.frustumCulled = false;
    this.group.add(warn);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: e.typeId,
      spec,
      heavyShell: true,
      gravity: g,
      heavy: true,
      ground: false,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      smokeAcc: 0,
      flightTime: T,
      targetX: tx,
      targetY: ty,
      targetZ: tz,
      warn,
      warnMat,
      warnScale,
      alive: true,
      hitRadius: 0.68,
      directDamage: spec.directPlayerDamage ?? 8,
      source: e,
    });
    e.fireFlash = 1;
    if (this.fx && this.fx.dustPuff) this.fx.dustPuff(group.position, 1.1);
    if (this.audio.carrierGun) this.audio.carrierGun(1.3);
    else if (this.audio.artilleryFire) this.audio.artilleryFire();
  }

  /** Valid dry-street ground slots under/near the carrier for the drop squad. */
  _pickCarrierDropPositions(e, count, zLo, zHi) {
    const world = this.world;
    const player = this.player;
    const positions = [];
    const baseX = e.pos.x;
    const baseZ = e.pos.z;
    const tryAdd = (x, z) => {
      x = clamp(x, -56, 56);
      z = clamp(z, zLo, zHi);
      if (!world.isLoadedAt(x, z)) return false;
      const gy = world.groundHeightAt(x, z);
      if (gy < -0.15) return false; // dry street only (canal floor is negative)
      if (Math.hypot(x - player.pos.x, z - player.pos.z) < 2.4) return false;
      if (world.target && Math.hypot(x - world.target.x, z - world.target.z) < 12) return false;
      _v1.set(x, gy + 0.7, z);
      if (world.sphereHit(_v1, 1.1)) return false;
      if (world.carHit(_v1, 1.1)) return false;
      if (world.barrelHit(_v1, 0.9)) return false;
      for (const other of this.enemies) {
        if (other.alive && Math.hypot(x - other.pos.x, z - other.pos.z) < 2.2) return false;
      }
      for (const p of this.pending) {
        if (Math.hypot(x - p.pos.x, z - p.pos.z) < 2.0) return false;
      }
      for (const q of positions) {
        if (Math.hypot(x - q.x, z - q.z) < 1.4) return false;
      }
      positions.push({ x, z, groundY: gy });
      return true;
    };
    tryAdd(baseX, baseZ);
    const ring = [
      [1.8, 0],
      [-1.8, 0],
      [0, 1.8],
      [0, -1.8],
      [1.6, 1.6],
      [-1.6, 1.6],
      [1.6, -1.6],
      [-1.6, -1.6],
      [3.0, 0],
      [-3.0, 0],
      [0, 3.0],
      [0, -3.0],
      [4.2, 0],
      [-4.2, 0],
      [0, 4.2],
      [0, -4.2],
      [3.2, 3.2],
      [-3.2, 3.2],
      [3.2, -3.2],
      [-3.2, -3.2],
      [5.5, 0],
      [-5.5, 0],
      [0, 5.5],
      [0, -5.5],
    ];
    for (let i = 0; i < ring.length && positions.length < count; i++) {
      tryAdd(baseX + ring[i][0], baseZ + ring[i][1]);
    }
    for (let attempt = 0; attempt < 24 && positions.length < count; attempt++) {
      const ang = this._rr(0, Math.PI * 2);
      const rad = this._rr(1.2, 6.0);
      tryAdd(baseX + Math.cos(ang) * rad, baseZ + Math.sin(ang) * rad);
    }
    return positions;
  }

  /** Open the bay and deploy the next rotating manifest (2 on EASY/NORMAL, 3 on HARD). */
  _deployCarrierDrop(e) {
    const spec = e.spec;
    const sets = Array.isArray(spec.carrierDropSets) && spec.carrierDropSets.length ? spec.carrierDropSets : CARRIER_DEFAULT_DROP_SETS;
    const manifest = sets[(e.carrierDropSetsDone || 0) % sets.length];
    const preset = this.game && this.game.difficultyPreset;
    const waveScale =
      preset && Number.isFinite(preset.waveSizeScale)
        ? preset.waveSizeScale
        : this.game && this.game.difficulty === 'hard'
          ? 1.25
          : 1;
    const baseCount = Math.max(CARRIER_MIN_DROP_COUNT, Math.round(spec.carrierDropBaseCount ?? CARRIER_MIN_DROP_COUNT));
    const maxCount = Math.max(baseCount, Math.round(spec.carrierDropMaxCount ?? CARRIER_MAX_DROP_COUNT));
    // HARD keeps the full three-trooper drop manifest even after difficulty
    // wave-size tuning; EASY / lower modes scale down from the base count.
    const hardMode = !!(this.game && this.game.difficulty === 'hard');
    const want = hardMode && maxCount >= CARRIER_MAX_DROP_COUNT
      ? maxCount
      : clamp(Math.round(baseCount * waveScale), CARRIER_MIN_DROP_COUNT, maxCount);
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const cap = ENEMIES.maxAlive + CARRIER_DROP_CAP_BONUS;
    const positions = this._pickCarrierDropPositions(e, want, zLo, zHi);
    let spawned = 0;
    for (let i = 0; i < want; i++) {
      if (this.count + this.pending.length >= cap) break;
      const pos = positions[i];
      if (!pos) break;
      const typeId = manifest[i % manifest.length];
      const childSpec = ENEMIES.types[typeId];
      if (!childSpec || !childSpec.ground) continue;
      const child = this._spawnEnemy(typeId, { x: pos.x, y: pos.groundY + childSpec.centerH, z: pos.z, groundY: pos.groundY });
      if (!child) continue;
      // Real, immediately-active squad member (never marked brood: full score + kills).
      child.spawning = false;
      child.spawnT = 1;
      child.root.scale.setScalar(childSpec.scale);
      child.root.position.copy(child.pos);
      if (child.fireTimer > 1.2) child.fireTimer = this._rr(0.6, 1.2);
      spawned++;
      if (this.fx) {
        if (this.fx.dustPuff) this.fx.dustPuff(child.pos, 0.85);
        if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(child.pos, '#ffc45a', 1.2, 0.22);
      }
    }
    e.droppedCount = (e.droppedCount || 0) + spawned;
    e.carrierDropSpawned = spawned;
    e.carrierDropSetsDone = (e.carrierDropSetsDone || 0) + 1;
    return spawned;
  }

  _updateCarrier(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const standoffMin = spec.carrierStandoffMin ?? 24;
    const standoffMax = spec.carrierStandoffMax ?? 32;
    const hoverY = spec.hover ?? 11;
    const scale = spec.scale || 1;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);

    // Defensive defaults for directly-injected test enemies.
    if (e.carrierState == null) {
      e.carrierState = 'approach';
      e.carrierStateT = 0;
    }
    if (e.carrierStateT == null) e.carrierStateT = 0;
    if (e.carrierFireCycle == null) e.carrierFireCycle = 0;
    if (e.carrierAttackT == null) e.carrierAttackT = 0;
    if (e.carrierPhase == null) e.carrierPhase = 'idle';
    if (e.carrierPhaseT == null) e.carrierPhaseT = 0;
    if (e.carrierBurstLeft == null) e.carrierBurstLeft = 0;
    if (e.carrierBurstGapT == null) e.carrierBurstGapT = 0;
    if (e.carrierShotKind == null) e.carrierShotKind = 'burst';
    if (e.carrierNextShotT == null) e.carrierNextShotT = spec.carrierFirstShotDelay ?? 0.7;
    if (e.carrierBay == null) e.carrierBay = 0;
    if (e.carrierBayT == null) e.carrierBayT = 0;
    if (e.carrierDropDeployed == null) e.carrierDropDeployed = false;
    if (e.carrierDropSetsDone == null) e.carrierDropSetsDone = 0;
    if (e.droppedCount == null) e.droppedCount = 0;
    if (e.carrierDropStage == null) e.carrierDropStage = 'descend';
    if (e.carrierRetreatX === undefined) e.carrierRetreatX = null;
    if (e.carrierRetreatZ === undefined) e.carrierRetreatZ = null;
    if (e.carrierThrust == null) e.carrierThrust = 1;

    this._updateBossState(e, dt, playing);
    const boss = e.boss;
    const mods = boss ? boss.mods : BOSS_MODS_DEFAULT;
    const staggered = !!(boss && boss.staggered);
    const staggerK = staggered ? clamp(boss.staggeredT / Math.max(0.01, boss.staggeredMax || 1), 0, 1) : 0;
    const enraged = boss ? boss.phase - 1 : 0;
    const hot = Math.min(1, enraged);
    const grounded = !!e.carrierGrounded;
    const thrusterSlow = 1 - 0.22 * clamp(e.thrusterBrokenCount || 0, 0, 2);

    if (!staggered) e.carrierStateT += dt;

    const facePlayerYaw = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let moveTargetX = e.pos.x;
    let moveTargetZ = e.pos.z;
    let moveTargetY = e.pos.y;
    let moveSpeedMult = 1.0;
    let turnRate = 3.0;
    let yawTarget = facePlayerYaw;
    let thrustTarget = 1.0;

    if (grounded) {
      // both thrusters destroyed: forced low-hover grounding, no fire / drop / retreat
      e.carrierState = 'grounded';
      e.carrierPhase = 'idle';
      e.carrierPhaseT = 0;
      e.carrierBurstLeft = 0;
      if (e.carrierWarn) e.carrierWarn.visible = false;
      const gx = e.carrierGroundX ?? e.pos.x;
      const gz = e.carrierGroundZ ?? e.pos.z;
      const gy = e.carrierGroundY ?? Math.max(0, world.groundHeightAt(gx, gz));
      moveTargetX = gx;
      moveTargetZ = gz;
      moveTargetY = gy + 2.6;
      moveSpeedMult = 0.7;
      turnRate = 1.1;
      thrustTarget = 0;
      const dg = Math.hypot(gx - e.pos.x, gz - e.pos.z);
      yawTarget = dg > 2.5 ? Math.atan2(-(gx - e.pos.x), -(gz - e.pos.z)) : facePlayerYaw;
      if (playing && !e.carrierCrashPlayed && dg < 1.2 && e.pos.y <= gy + 3.4) {
        e.carrierCrashPlayed = true;
        if (this.audio.giantStomp) this.audio.giantStomp(0.9);
        if (this.fx && this.fx.dustPuff) {
          _v1.set(e.pos.x, e.pos.y - 0.8, e.pos.z);
          this.fx.dustPuff(_v1, 1.3);
        }
      }
    } else if (e.carrierState === 'approach') {
      if (!e.carrierHornPlayed) {
        e.carrierHornPlayed = true;
        if (playing && this.audio.carrierHorn) this.audio.carrierHorn(1);
      }
      const standoff = clamp(e.prefDist || spec.prefDist || 28, standoffMin, standoffMax);
      const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
      moveTargetX = clamp(px + Math.cos(ang) * standoff, -56, 56);
      moveTargetZ = clamp(pz + Math.sin(ang) * standoff, zLo, zHi);
      moveTargetY = clamp(py + hoverY + Math.sin(this.time * 1.4 + e.phase) * 0.7, 5.0, 24);
      moveSpeedMult = 1.0;
      thrustTarget = 1.05;
      yawTarget = facePlayerYaw;
      const atAlt = Math.abs(e.pos.y - (py + hoverY)) < 6;
      if (playing && !staggered && ((distP <= standoff + 4 && atAlt) || e.carrierStateT > 12)) {
        this._setCarrierState(e, 'attack', playing);
      }
    } else if (e.carrierState === 'attack') {
      const rad = clamp(
        (e.prefDist || spec.prefDist || 28) + Math.sin(this.time * 0.35 + e.phase) * 2.5,
        standoffMin,
        standoffMax,
      );
      const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
      moveTargetX = clamp(px + Math.cos(ang) * rad, -56, 56);
      moveTargetZ = clamp(pz + Math.sin(ang) * rad, zLo, zHi);
      moveTargetY = clamp(py + hoverY + Math.sin(this.time * 1.6 + e.phase) * 0.6, 5.0, 24);
      moveSpeedMult = 1.05;
      thrustTarget = 1.0;
      yawTarget = facePlayerYaw;

      if ((!playing || staggered) && e.carrierPhase !== 'idle') {
        e.carrierPhase = 'idle';
        e.carrierPhaseT = 0;
        e.carrierBurstLeft = 0;
        if (e.carrierWarn) e.carrierWarn.visible = false;
      }
      if (playing && !staggered) {
        e.carrierAttackT += dt;
        if (e.carrierPhase === 'idle') {
          e.carrierNextShotT -= (dt * (mods.fireRate || 1)) / (e.buffFire || 1);
          if (e.carrierNextShotT <= 0) {
            const d3 = Math.hypot(px - e.pos.x, py + 1.0 - e.pos.y, pz - e.pos.z);
            if (d3 <= 66 && d3 >= 6) {
              if (e.carrierShotKind === 'burst') {
                e.carrierPhase = 'burstWindup';
                e.carrierPhaseT = 0;
                e.fireFlash = 1;
              } else {
                e.carrierPhase = 'heavyWindup';
                e.carrierPhaseT = 0;
                e.fireFlash = 1;
                this._showCarrierAim(e, px, py, pz, 0);
                if (this.audio.giantCharge) this.audio.giantCharge(spec.carrierHeavyWindup ?? 1.15);
              }
            } else {
              e.carrierNextShotT = 0.35;
            }
          }
        } else if (e.carrierPhase === 'burstWindup') {
          e.carrierPhaseT += dt;
          if (e.carrierPhaseT >= (spec.carrierBurstWindup ?? 0.55) * (mods.windup || 1)) {
            e.carrierPhase = 'burstFiring';
            e.carrierPhaseT = 0;
            e.carrierBurstLeft = Math.max(1, Math.round(spec.carrierBurstCount ?? 4));
            e.carrierBurstGapT = 0;
          }
        } else if (e.carrierPhase === 'burstFiring') {
          e.carrierBurstGapT -= dt;
          while (e.carrierBurstGapT <= 0 && e.carrierBurstLeft > 0) {
            const side = e.carrierBurstLeft % 2 === 0 ? 1 : -1;
            e.carrierMuzzleSide = side;
            this._fireCarrierBolt(e, px, py, pz, side);
            e.carrierBurstLeft--;
            e.carrierBurstGapT += spec.carrierBurstGap ?? 0.14;
          }
          if (e.carrierBurstLeft <= 0) {
            e.carrierPhase = 'idle';
            e.carrierPhaseT = 0;
            e.carrierShotKind = 'heavy';
            e.carrierNextShotT = spec.carrierCycleGap ?? 0.9;
          }
        } else if (e.carrierPhase === 'heavyWindup') {
          e.carrierPhaseT += dt;
          const heavyWindup = (spec.carrierHeavyWindup ?? 1.15) * (mods.windup || 1);
          const wk = clamp(e.carrierPhaseT / Math.max(0.01, heavyWindup), 0, 1);
          this._showCarrierAim(e, px, py, pz, wk);
          if (e.carrierPhaseT >= heavyWindup) {
            if (e.carrierWarn) e.carrierWarn.visible = false;
            this._fireCarrierHeavy(e, px, py, pz);
            e.carrierPhase = 'idle';
            e.carrierPhaseT = 0;
            e.carrierShotKind = 'burst';
            e.carrierFireCycle++;
            e.carrierNextShotT = spec.carrierCycleGap ?? 0.9;
          }
        }
        // After the configured cycles / pass time, break off and set up the drop.
        if (
          e.carrierPhase === 'idle' &&
          !staggered &&
          (e.carrierFireCycle >= (spec.carrierAttackCycles ?? 2) ||
            e.carrierAttackT >= (spec.carrierAttackDuration ?? 7.0))
        ) {
          this._setCarrierState(e, 'drop', playing);
        }
      }
    } else if (e.carrierState === 'drop') {
      if (e.carrierDropX == null || e.carrierDropZ == null) {
        this._pickCarrierDropZone(e, px, pz, zLo, zHi);
      }
      const dropX = e.carrierDropX;
      const dropZ = e.carrierDropZ;
      const gy = world.groundHeightAt(dropX, dropZ);
      const targetY = Math.max(gy, 0) + (spec.carrierDropAltitude ?? 7.5);
      moveTargetX = dropX;
      moveTargetZ = dropZ;
      moveTargetY = targetY;
      yawTarget = facePlayerYaw;
      thrustTarget = 0.8;
      if (e.carrierDropStage === 'descend') {
        moveSpeedMult = 0.95;
        const hd = Math.hypot(dropX - e.pos.x, dropZ - e.pos.z);
        const vd = Math.abs(e.pos.y - targetY);
        if (playing && !staggered && ((hd < 3.0 && vd < 2.2) || e.carrierStateT > (spec.carrierDropMaxDescendTime ?? 5.0))) {
          e.carrierDropStage = 'bay';
          e.carrierBayT = 0;
          e.carrierDropFxT = 0;
          if (this.audio.carrierDrop) this.audio.carrierDrop(1);
          if (this.fx && this.fx.enemyLightPulse) {
            _v1.set(e.pos.x, e.pos.y - 0.6 * scale, e.pos.z);
            this.fx.enemyLightPulse(_v1, '#ffc45a', 1.5, 0.3);
          }
        }
      } else {
        // hold over the drop zone while the bay opens and the squad deploys
        moveSpeedMult = 0.3;
        thrustTarget = 0.7;
        if (playing && !staggered) {
          e.carrierBayT += dt;
          e.carrierDropFxT = (e.carrierDropFxT || 0) - dt;
          if (e.carrierDropFxT <= 0 && this.fx && this.fx.enemyTrail) {
            e.carrierDropFxT = 0.05;
            _v1.set(e.pos.x, e.pos.y - 0.58 * scale, e.pos.z);
            this.fx.enemyTrail(_v1, '#ffc45a');
          }
          if (!e.carrierDropDeployed && e.carrierBayT >= (spec.carrierDropOpenTime ?? 0.55)) {
            e.carrierDropDeployed = true;
            this._deployCarrierDrop(e);
          }
          if (
            e.carrierDropDeployed &&
            e.carrierBayT >= (spec.carrierDropOpenTime ?? 0.55) + (spec.carrierDropHold ?? 0.8)
          ) {
            this._setCarrierState(e, 'retreat', playing);
          }
        }
      }
    } else if (e.carrierState === 'retreat') {
      if (e.carrierRetreatX == null || e.carrierRetreatZ == null) {
        this._pickCarrierRetreatTarget(e, px, pz, zLo, zHi);
      }
      const rx = e.carrierRetreatX;
      const rz = e.carrierRetreatZ;
      moveTargetX = rx;
      moveTargetZ = rz;
      moveTargetY = clamp(py + (spec.carrierRetreatClimb ?? 18), 8.0, 24);
      moveSpeedMult = spec.carrierRetreatSpeedMult ?? 1.75;
      thrustTarget = 1.9;
      turnRate = 2.6;
      const hdTarget = Math.hypot(rx - e.pos.x, rz - e.pos.z);
      if (hdTarget > 2.0) yawTarget = Math.atan2(-(rx - e.pos.x), -(rz - e.pos.z));
      else yawTarget = Math.atan2(-(e.pos.x - px), -(e.pos.z - pz));
      if (playing && !staggered && (e.carrierStateT >= (spec.carrierRetreatTime ?? 5.0) || hdTarget < 6.0)) {
        this._setCarrierState(e, 'approach', playing);
      }
    } else {
      // unknown state (e.g. hand-edited test enemy): fall back to approach
      e.carrierState = 'approach';
      e.carrierStateT = 0;
      e.carrierHornPlayed = false;
    }

    // ---- steer + clamp inside the loaded corridor / world bounds ----
    const td = Math.hypot(moveTargetX - e.pos.x, moveTargetY - e.pos.y, moveTargetZ - e.pos.z);
    const speed =
      spec.speed *
      moveSpeedMult *
      (e.buffMove || 1) *
      (mods.speed || 1) *
      (grounded ? 0.6 : thrusterSlow) *
      (staggered ? 0.25 : 1);
    const slow = Math.min(1, td / 4 + 0.2);
    const minY = grounded ? Math.max(1.6, (e.carrierGroundY ?? 0) + 1.9) : 4.5;
    this._airMove(e, moveTargetX, moveTargetY, moveTargetZ, speed * slow, spec.accel || 4.5, dt, 58, minY, 24, zLo, zHi);
    this._turnToward(e, yawTarget, staggered ? turnRate * 0.4 : turnRate, dt);

    // ---- animation: bank/roll, hover bob, fans, thrusters, bay doors ----
    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    const bankTarget =
      clamp(fxSide * 0.05, -0.42, 0.42) +
      (staggered ? Math.sin(this.time * 20 + e.phase) * 0.12 * staggerK : 0) +
      (grounded ? 0.14 : 0) +
      (e.thrusterBroken && e.thrusterBroken.L ? 0.1 : 0) -
      (e.thrusterBroken && e.thrusterBroken.R ? 0.1 : 0);
    const pitchTarget = clamp(-fxLocal * 0.035, -0.28, 0.28) + (grounded ? 0.16 : 0);
    e.tilt.rotation.z += (bankTarget - e.tilt.rotation.z) * (1 - Math.exp(-4.5 * dt));
    e.tilt.rotation.x += (pitchTarget - e.tilt.rotation.x) * (1 - Math.exp(-4.5 * dt));
    e.tilt.position.y = grounded ? 0.02 : Math.sin(this.time * 1.7 + e.phase) * 0.16;

    e.carrierThrust += (thrustTarget - e.carrierThrust) * (1 - Math.exp(-3.2 * dt));
    const thrust = e.carrierThrust;
    for (let r = 0; r < e.rotors.length; r++) {
      e.rotors[r].rotation.y += dt * (r % 2 === 0 ? 26 : -24) * (0.7 + thrust * 0.4);
    }
    if (e.thrusters) {
      for (let i = 0; i < e.thrusters.length; i++) {
        const t = e.thrusters[i];
        const flicker = Math.sin(this.time * 19 + i * 2.1 + e.phase) * 0.06;
        const len = 0.5 + thrust * 0.55 + flicker;
        t.scale.set(0.42 + thrust * 0.06, 0.42 + thrust * 0.06, len);
        const baseZ = t.userData.baseZ ?? 1.45;
        t.position.z = baseZ + 0.6 * len;
      }
    }
    if (e.thrusterMat) {
      e.thrusterMat.opacity = clamp(0.4 + thrust * 0.22 + Math.sin(this.time * 17 + e.phase) * 0.05, 0, 1);
    }

    const bayTarget = e.carrierState === 'drop' && e.carrierDropStage === 'bay' && !grounded ? 1 : 0;
    e.carrierBay += (bayTarget - e.carrierBay) * (1 - Math.exp(-9 * dt));
    if (e.carrierBay < 0.002) e.carrierBay = 0;
    if (e.bayDoors) {
      e.bayDoors.left.rotation.z = -e.carrierBay * 1.25;
      e.bayDoors.right.rotation.z = e.carrierBay * 1.25;
    }
    if (e.bayMat) {
      e.bayMat.opacity = 0.28 + e.carrierBay * 0.68 + Math.sin(this.time * 10 + e.phase) * 0.06 * e.carrierBay;
    }
    if (e.bayGlow) {
      e.bayGlow.material.opacity = e.carrierBay * (0.55 + Math.sin(this.time * 12 + e.phase) * 0.12);
      e.bayGlow.scale.setScalar(0.7 + e.carrierBay * 1.9);
    }

    let windupK = 0;
    if (e.carrierPhase === 'burstWindup') {
      windupK = clamp(e.carrierPhaseT / Math.max(0.01, (spec.carrierBurstWindup ?? 0.55) * (mods.windup || 1)), 0, 1);
    } else if (e.carrierPhase === 'heavyWindup') {
      windupK = clamp(e.carrierPhaseT / Math.max(0.01, (spec.carrierHeavyWindup ?? 1.15) * (mods.windup || 1)), 0, 1);
    }
    const burstK = e.carrierPhase === 'burstFiring' ? 1 : 0;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    const glow = mods.glow || 1;
    e.accentMat.emissive.setRGB(1.0, 0.55 - hot * 0.15, 0.12 - hot * 0.05);
    e.accentMat.emissiveIntensity = (e.flash * 2.4 + 0.5 + windupK * 1.2 + e.carrierBay * 0.7 + hot * 0.45 + staggerK * 0.35) * glow;
    e.eyeMat.emissiveIntensity =
      (3.2 + windupK * 9 + e.fireFlash * 9 + e.carrierBay * 2 + Math.sin(this.time * 5 + e.phase) * 0.5) *
      (1 + hot * 0.28) *
      (1 - staggerK * 0.5) *
      (grounded ? 0.6 : 1);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.65 + windupK * 0.25 + e.flash * 0.2 + hot * 0.08 - staggerK * 0.25;
      e.eyeGlow.scale.setScalar((1.2 + windupK * 0.8 + e.fireFlash * 0.45) * (1 + hot * 0.2));
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = clamp(
        (grounded ? 0.08 : 0.5 + thrust * 0.16) + Math.sin(this.time * 8 + e.phase) * 0.06 + e.flash * 0.2 + staggerK * 0.08,
        0,
        1,
      );
      e.engineGlow.scale.setScalar(grounded ? 1.1 : 1.7 + thrust * 0.7 + e.fireFlash * 0.3 + hot * 0.25);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = clamp(0.1 + windupK * 0.65 + e.fireFlash * 0.9 + burstK * 0.4, 0, 1);
      e.muzzleGlow.scale.setScalar(1.1 + windupK * 1.4 + e.fireFlash * 1.6);
      e.muzzleGlow.position.x = 0.42 * (e.carrierMuzzleSide || 1);
    }
    if (e.carrierWarn && e.carrierPhase !== 'heavyWindup') e.carrierWarn.visible = false;

    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  // =========================================================================
  // Mine Layer, proximity mines and Shield Projector
  // =========================================================================

  /** Pick a valid dry-street mine drop spot near the player's predicted path. */
  _pickMinePos(e, px, pz) {
    const spec = e.spec;
    const world = this.world;
    const player = this.player;
    const target = this._aggroTarget(e);
    const lead = spec.mineLead ?? 0.55;
    const leadVx = target ? 0 : player.vel ? player.vel.x : 0;
    const leadVz = target ? 0 : player.vel ? player.vel.z : 0;
    const pxLead = px + leadVx * lead;
    const pzLead = pz + leadVz * lead;
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const sep = spec.mineMinSeparation ?? 2.6;
    const leave = spec.mineLeaveDist ?? 2.2;
    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = this._rr(0, Math.PI * 2);
      const rad = this._rr(spec.mineSpreadMin ?? 1.4, spec.mineSpreadMax ?? 3.8);
      const x = clamp(pxLead + Math.cos(ang) * rad, -60, 60);
      const z = clamp(pzLead + Math.sin(ang) * rad, zLo, zHi);
      if (!world.isLoadedAt(x, z)) continue;
      if (this.isAreaClearedZ(z)) continue;
      if (Math.hypot(x - e.pos.x, z - e.pos.z) < leave) continue;
      if (Math.hypot(x - px, z - pz) < leave) continue;
      if (Math.hypot(x - world.target.x, z - world.target.z) < 13) continue;
      const gy = world.groundHeightAt(x, z);
      if (gy < -0.15) continue;
      _v1.set(x, gy + 0.5, z);
      if (world.sphereHit(_v1, 0.55)) continue;
      if (world.carHit(_v1, 0.45)) continue;
      if (world.barrelHit(_v1, 0.45)) continue;
      let crowded = false;
      for (const m of this.mines) {
        const ddx = x - m.pos.x;
        const ddz = z - m.pos.z;
        if (ddx * ddx + ddz * ddz < sep * sep) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;
      return { x, z };
    }
    return null;
  }

  /** Create a persistent proximity mine entity + visual at (x, z) on dry street. */
  _spawnMine(x, z, spec = ENEMIES.types.minelayer) {
    if (!spec) return null;
    const maxActive = spec.mineMaxActive ?? 12;
    if (this.mines.length >= maxActive) return null;
    const world = this.world;
    if (!world.isLoadedAt(x, z)) return null;
    if (this.isAreaClearedZ(z)) return null;
    const gy = world.groundHeightAt(x, z);
    if (gy < -0.15) return null;
    const pos = new THREE.Vector3(x, gy + 0.14, z);
    _v1.set(x, gy + 0.5, z);
    if (world.sphereHit(_v1, 0.45)) return null;

    const group = new THREE.Group();
    group.position.copy(pos);
    const base = new THREE.Mesh(this.mineBaseGeo, this.mats.dark);
    base.castShadow = true;
    group.add(base);
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + Math.PI / 4;
      const spike = new THREE.Mesh(this.unitBox, this.mats.steel);
      spike.scale.set(0.08, 0.12, 0.08);
      spike.position.set(Math.cos(a) * 0.34, 0.08, Math.sin(a) * 0.34);
      spike.rotation.y = -a;
      group.add(spike);
    }
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb02e });
    const beacon = new THREE.Mesh(this.orbGeo, beaconMat);
    beacon.scale.set(0.72, 0.46, 0.72);
    beacon.position.y = 0.13;
    group.add(beacon);
    const trigR = spec.mineTriggerRadius ?? 2.4;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffb02e,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const ring = new THREE.Mesh(PULSE_RING_GEO, ringMat);
    ring.scale.setScalar(trigR);
    ring.position.y = -0.06;
    ring.renderOrder = 4;
    group.add(ring);
    const glowMat = new THREE.SpriteMaterial({
      map: this.fx.glowTexture,
      color: 0xffb02e,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(1.6);
    glow.position.y = 0.2;
    group.add(glow);
    this.group.add(group);

    const mine = {
      id: this.nextMineId++,
      spec,
      pos,
      age: 0,
      armT: (spec.mineArmTime ?? 0.95) * this._rr(0.9, 1.1),
      armed: false,
      fuse: spec.mineLifetime ?? 16,
      triggered: false,
      triggerT: 0,
      triggerRadius: trigR,
      blastRadius: spec.mineBlastRadius ?? 3.5,
      blockDamage: spec.mineBlockDamage ?? 130,
      playerDamage: spec.minePlayerDamage ?? 18,
      mesh: group,
      beaconMat,
      ringMat,
      glowMat,
      glow,
      ring,
      beacon,
    };
    this.mines.push(mine);
    if (this.fx) {
      if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(pos, '#ffc23a', 1.0, 0.18);
      if (this.fx.dustPuff) this.fx.dustPuff(pos, 0.4);
    }
    return mine;
  }

  _disposeMineMesh(m) {
    if (!m) return;
    if (m.mesh) this.group.remove(m.mesh);
    if (m.beaconMat) m.beaconMat.dispose();
    if (m.ringMat) m.ringMat.dispose();
    if (m.glowMat) m.glowMat.dispose();
    m.mesh = null;
    m.beaconMat = null;
    m.ringMat = null;
    m.glowMat = null;
    m.glow = null;
    m.ring = null;
    m.beacon = null;
  }

  _removeMine(index) {
    const m = this.mines[index];
    if (!m) return;
    this.mines.splice(index, 1);
    this._disposeMineMesh(m);
  }

  /** Remove every active proximity mine (reset / clear). */
  clearMines() {
    for (let i = 0; i < this.mines.length; i++) this._disposeMineMesh(this.mines[i]);
    this.mines.length = 0;
  }

  /** Mark a mine for detonation after a short fuse. */
  _triggerMine(m, fuse = 0.08) {
    if (!m || m.triggered || !m.mesh) return false;
    m.triggered = true;
    m.triggerT = fuse;
    if (m.beaconMat) m.beaconMat.color.setHex(0xffffff);
    if (m.ringMat) {
      m.ringMat.color.setHex(0xffffff);
      m.ringMat.opacity = 0.55;
    }
    if (m.glowMat) {
      m.glowMat.color.setHex(0xffffff);
      m.glowMat.opacity = 0.95;
    }
    return true;
  }

  /** Trigger any mines whose position lies within a blast radius (player explosions). */
  damageMinesAt(pos, radius) {
    if (!pos || !(radius > 0) || !this.mines.length) return 0;
    let n = 0;
    const rr = radius + 0.45;
    for (const m of this.mines) {
      if (m.triggered) continue;
      const dx = m.pos.x - pos.x;
      const dy = m.pos.y - pos.y;
      const dz = m.pos.z - pos.z;
      if (dx * dx + dy * dy + dz * dz <= rr * rr) {
        if (this._triggerMine(m, 0.07)) n++;
      }
    }
    return n;
  }

  _detonateMine(m) {
    const idx = this.mines.indexOf(m);
    if (idx < 0) return;
    const spec = m.spec || ENEMIES.types.minelayer;
    const pos = m.pos.clone();
    this._removeMine(idx);
    if (this.audio.mineExplode) {
      const dist = this.game.camera ? this.game.camera.position.distanceTo(pos) : 0;
      this.audio.mineExplode(dist, 1);
    }
    const blastRadius = m.blastRadius ?? spec.mineBlastRadius ?? 3.5;
    const blastPlayerDamage = m.playerDamage ?? spec.minePlayerDamage ?? 18;
    this._damageDeployablesArea(pos, blastRadius, blastPlayerDamage, null);
    if (this.game && this.game.enemyExplode) {
      this.game.enemyExplode(pos, {
        radius: blastRadius,
        blockDamage: m.blockDamage ?? spec.mineBlockDamage ?? 130,
        playerDamage: blastPlayerDamage,
        death: false,
        color: spec.color,
      });
    }
    if (this.fx && this.fx.impactSparks) this.fx.impactSparks(pos, '#ffd28a', 1.4);
    // sympathetic chain reaction to nearby mines (short stagger fuse)
    const chainR = (m.blastRadius ?? spec.mineBlastRadius ?? 3.5) * 0.85;
    for (const o of this.mines) {
      if (o.triggered) continue;
      if (o.pos.distanceTo(pos) <= chainR) this._triggerMine(o, this._rr(0.14, 0.26));
    }
  }

  _updateMines(dt, playing) {
    if (!this.mines.length) return;
    const player = this.player;
    const world = this.world;
    const px = player.pos.x;
    const py = player.pos.y;
    const pz = player.pos.z;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.age += dt;
      m.fuse -= dt;
      if (m.triggered) {
        m.triggerT -= dt;
        if (m.glow) m.glow.scale.setScalar(2.4 + Math.sin(this.time * 45) * 0.5);
        if (m.glowMat) m.glowMat.opacity = 0.85 + Math.sin(this.time * 48) * 0.15;
        if (m.triggerT <= 0) {
          this._detonateMine(m);
          continue;
        }
      } else {
        if (!m.armed && m.age >= m.armT) {
          m.armed = true;
          if (this.audio.mineArm) this.audio.mineArm();
          if (this.fx && this.fx.enemyLightPulse) this.fx.enemyLightPulse(m.pos, '#ffb02e', 1.0, 0.16);
        }
        const blink = m.armed ? Math.abs(Math.sin(m.age * 9.5)) : 0.35 + 0.35 * Math.abs(Math.sin(m.age * 4.5));
        const armK = m.armed ? 1 : clamp(m.age / Math.max(0.05, m.armT), 0, 1);
        const col = m.armed ? 0xff4a22 : 0xffb02e;
        if (m.beaconMat) m.beaconMat.color.setHex(col);
        if (m.ringMat) {
          m.ringMat.color.setHex(col);
          m.ringMat.opacity = 0.08 + blink * 0.16;
        }
        if (m.glowMat) {
          m.glowMat.color.setHex(col);
          m.glowMat.opacity = 0.25 + blink * 0.42;
        }
        if (m.glow) m.glow.scale.setScalar((1.2 + armK * 0.5) * (0.85 + blink * 0.3));
        if (m.ring) m.ring.scale.setScalar(m.triggerRadius * (0.96 + blink * 0.04));
        if (m.armed && playing) {
          const dx = px - m.pos.x;
          const dz = pz - m.pos.z;
          const dy = py + 0.9 - m.pos.y;
          const vRange = m.spec.mineVerticalRange ?? 2.0;
          if (dx * dx + dz * dz <= m.triggerRadius * m.triggerRadius && Math.abs(dy) < vRange) {
            this._triggerMine(m, 0.06);
          }
          if (!m.triggered) {
            const depEnt = this._deployableOverlap(m.pos.x, m.pos.y + 0.5, m.pos.z, m.triggerRadius);
            if (depEnt) this._triggerMine(m, 0.06);
          }
        }
        if (!m.triggered && (m.fuse <= 0 || !world.isLoadedAt(m.pos.x, m.pos.z) || Math.hypot(m.pos.x - px, m.pos.z - pz) > 165)) {
          this._removeMine(i);
          continue;
        }
        if (!m.triggered && this.isAreaClearedZ(m.pos.z)) {
          this._removeMine(i);
          continue;
        }
      }
    }
  }

  /** Mine Layer ground walker: hold medium range, telegraph and drop proximity mines. */
  _updateMinelayer(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const winding = e.mineWindupT > 0;
    const MIN_RANGE = 9.5;

    // keep medium distance: close on A* when far, back off when crowded, strafe between
    let mx = 0;
    let mz = 0;
    if (!winding) {
      let goalX = 0;
      let goalZ = 0;
      let wantMove = false;
      if (dist > e.prefDist * 1.08) {
        goalX = px;
        goalZ = pz;
        wantMove = true;
      } else if (dist < MIN_RANGE) {
        goalX = clamp(e.pos.x - dirX * 10, -60, 60);
        goalZ = clamp(e.pos.z - dirZ * 10, world.zMin + 5, world.zMax - 5);
        wantMove = true;
      }
      if (wantMove) {
        this._navSteer(e, goalX, goalZ, dt);
        if (!_navOut.clear) {
          const gx = _navOut.x - e.pos.x;
          const gz = _navOut.z - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
          if (!_navOut.hasPath && e.stuckT > 0.35) {
            const side = e.strafeDir;
            const bx = mx;
            mx = mx * 0.5 - mz * side * 0.86;
            mz = mz * 0.5 + bx * side * 0.86;
            const l = Math.hypot(mx, mz) || 1;
            mx /= l;
            mz /= l;
          }
        } else {
          const gx = goalX - e.pos.x;
          const gz = goalZ - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
        }
      } else {
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = this._rr(1.6, 3.2);
          if (this.rand() > 0.6) e.strafeDir *= -1;
        }
        mx = -dirZ * e.strafeDir;
        mz = dirX * e.strafeDir;
      }
    }
    const moveScale = winding ? 0.22 : 1;
    this._moveGround(
      e,
      dt,
      mx * spec.speed * moveScale * (e.buffMove || 1),
      mz * spec.speed * moveScale * (e.buffMove || 1),
      spec.accel || 7.5,
    );
    this._turnToward(e, Math.atan2(-dx, -dz), 5.2, dt);

    // mine laying state machine: cooldown -> telegraphed windup -> drop mine
    if (e.mineCooldownT == null) e.mineCooldownT = this._rr(spec.fireMin ?? 1.4, spec.fireMax ?? 2.0);
    const maxActive = spec.mineMaxActive ?? 12;
    const atCap = this.mines.length >= maxActive;
    if (playing && !winding) {
      e.mineCooldownT -= dt / (e.buffFire || 1);
      if (e.mineCooldownT <= 0 && !atCap && dist < 42) {
        const spot = this._pickMinePos(e, px, pz);
        if (spot) {
          e.mineTargetX = spot.x;
          e.mineTargetZ = spot.z;
          e.mineWindupMax = spec.mineWindup ?? 0.45;
          e.mineWindupT = e.mineWindupMax;
          e.mineBeepT = 0;
          e.fireFlash = 1;
          if (this.audio.mineBeep) this.audio.mineBeep(1.0);
        } else {
          e.mineCooldownT = 0.45;
        }
      }
    }
    if (winding) {
      if (!playing) {
        e.mineWindupT = 0;
        e.mineCooldownT = 0.6;
      } else {
        e.mineWindupT -= dt;
        e.mineBeepT = (e.mineBeepT || 0) - dt;
        if (e.mineBeepT <= 0 && e.mineWindupT > 0.08) {
          e.mineBeepT = 0.15;
          const k = 1 - clamp(e.mineWindupT / Math.max(0.01, e.mineWindupMax || 0.45), 0, 1);
          if (this.audio.mineBeep) this.audio.mineBeep(1.0 + k * 0.6);
        }
        if (e.mineWindupT <= 0) {
          e.mineWindupT = 0;
          const placed = this._spawnMine(e.mineTargetX, e.mineTargetZ, spec);
          if (placed) {
            e.minesLaid = (e.minesLaid || 0) + 1;
            e.fireFlash = 1;
            e.mineCooldownT = this._rr(spec.fireMin ?? 1.4, spec.fireMax ?? 2.0);
          } else {
            e.mineCooldownT = 0.5;
          }
        }
      }
    }

    // four-leg walk + beacon telegraph animation
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    const windK = winding ? clamp(1 - e.mineWindupT / Math.max(0.01, e.mineWindupMax || 0.45), 0, 1) : 0;
    e.walkPhase += dt * (3.6 + hsp * 2.0);
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI * 0.5 : 0);
      leg.rotation.x = Math.sin(ph) * 0.5 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.03 * moveK - windK * 0.04;
    e.tilt.rotation.x = windK * 0.09;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.025 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.58, 0.12);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.07 + windK * 1.2;
    e.eyeMat.emissiveIntensity = 3.0 + windK * 10 + e.fireFlash * 9 + Math.sin(this.time * 7 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.66 + windK * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.72 + windK * 0.45 + e.fireFlash * 0.5);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = clamp(0.42 + Math.sin(this.time * 8 + e.phase) * 0.1 + windK * 0.45 + e.flash * 0.25, 0, 1);
      e.engineGlow.scale.setScalar(0.95 + windK * 0.55 + e.fireFlash * 0.4);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Shield Projector: slow mid-long orbit, no weapons; links are handled centrally. */
  _updateProjector(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    let rad = e.prefDist;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (distP < e.prefDist * 0.65) rad *= 1.2;
    if (!playing) rad *= 1.4;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.2 + e.phase) * 0.8, 5.0, 25);

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.3 : 1;
    const spd = spec.speed * ease * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 5.0, 26);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    this._turnToward(e, yawTarget, 4.2, dt);

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.04, -0.25, 0.25) - e.tilt.rotation.x) * (1 - Math.exp(-5 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.25, 0.25) - e.tilt.rotation.z) * (1 - Math.exp(-5 * dt));
    e.tilt.position.y = Math.sin(this.time * 1.8 + e.phase) * 0.14;
    for (let i = 0; i < e.rings.length; i++) {
      e.rings[i].rotation.y += dt * (i % 2 === 0 ? 2.6 : -2.0);
    }

    const linkK = clamp((e.linkCount || 0) / 4, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6 + e.phase);
    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(0.22, 0.9, 0.82);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.28 + pulse * 0.25 + linkK * 0.9;
    e.eyeMat.emissiveIntensity = 3.4 + linkK * 3 + e.flash * 5 + Math.sin(this.time * 7 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.62 + linkK * 0.22 + pulse * 0.1 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(1.15 + linkK * 0.35 + pulse * 0.18);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = clamp(0.42 + linkK * 0.24 + pulse * 0.12 + e.flash * 0.25, 0, 1);
      e.engineGlow.scale.setScalar(1.75 + linkK * 0.45 + pulse * 0.25);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
    if (playing && (e.linkCount || 0) === 0 && this.audio.projectorHum) this.audio.projectorHum(0.4);
  }

  _updateSplitter(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    // air orbit + standard cyan bolt firing through the shared projectile pipeline
    this._updateAirEnemy(e, dt, playing, px, py, pz);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5.2 + e.phase);
    const shards = e.shards;
    if (shards) {
      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        s.rotation.y = this.time * (1.35 + i * 0.22) + i * (Math.PI * 2) / 3;
        s.rotation.x = Math.sin(this.time * 1.7 + i * 1.4 + e.phase) * 0.32;
        s.position.y = Math.sin(this.time * 2.3 + i * 1.1) * 0.12;
      }
    }
    e.accentMat.emissive.setRGB(0.35 + pulse * 0.2, 0.78, 1.0);
    e.accentMat.emissiveIntensity = 0.45 + pulse * 0.35 + e.flash * 2.2;
    e.accentMat.opacity = 0.68 + pulse * 0.12;
    e.eyeMat.emissiveIntensity = 3.4 + pulse * 1.4 + e.fireFlash * 8 + e.flash * 4 + Math.sin(this.time * 7 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.62 + pulse * 0.22 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(1.15 + pulse * 0.2 + e.fireFlash * 0.35);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.36 + pulse * 0.16 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.25 + pulse * 0.15 + e.fireFlash * 0.2);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Sample the segment from a wraith to the player's chest for blocking geometry. */
  _tetherLos(e, px, py, pz) {
    const world = this.world;
    const ox = e.pos.x;
    const oy = e.pos.y;
    const oz = e.pos.z;
    const tx = px;
    const ty = py + 1.0;
    const tz = pz;
    const dx = tx - ox;
    const dy = ty - oy;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const steps = Math.max(1, Math.ceil(dist / 1.1));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      const gy = world.groundHeightAt(x, z);
      if (y <= gy + 0.15) return false;
      _v1.set(x, y, z);
      if (world.sphereHit(_v1, 0.12)) return false;
      if (y < CELL * 1.1 && world.isNavBlockedCell && world.isNavBlockedCell(Math.round(x / CELL), Math.round(z / CELL))) return false;
      if (world.hitsPerimeter && world.hitsPerimeter(_v1, 0.3, 1.4)) return false;
    }
    return true;
  }

  _updateTether(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const game = this.game;
    const player = this.player;
    const target = this._aggroTarget(e);
    const plPos = player.pos;
    const tpx = target ? target.pos.x : plPos.x;
    const tpy = target ? target.pos.y - 1.0 : plPos.y;
    const tpz = target ? target.pos.z : plPos.z;
    // air orbit/hover; noShoot keeps the shared drone update from firing
    this._updateAirEnemy(e, dt, playing, tpx, tpy, tpz);
    const chestY = tpy + 1.0;
    const dx = tpx - e.pos.x;
    const dy = chestY - e.pos.y;
    const dz = tpz - e.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const los = this._tetherLos(e, tpx, tpy, tpz);
    const range = spec.tetherRange ?? 22;
    const breakDist = spec.tetherBreakDist ?? 26;

    if (e.tethered) {
      if (!playing || dist > breakDist || !los) {
        e.tethered = false;
        e.tetherT = 0;
      }
    } else if (playing && !e.spawning && dist <= range && los) {
      e.tethered = true;
      e.tetherT = 0;
      e.fireFlash = 1;
      if (this.audio.tetherCharge) this.audio.tetherCharge();
    }

    if (e.tethered && playing) {
      const tick = spec.tetherTick ?? 0.5;
      e.tetherT += dt;
      if (!target && player) {
        player.slowTimer = Math.max(player.slowTimer || 0, 0.25);
        player.slowFactor = spec.tetherSlow ?? 0.72;
      }
      while (e.tetherT >= tick) {
        e.tetherT -= tick;
        const dmg = (spec.tetherDps ?? 4.5) * tick * (e.buffFire || 1);
        if (target) {
          if (target.alive) this._damageDeployable(target, dmg, e, target.pos);
          if (!target.alive) {
            e.tethered = false;
            e.tetherT = 0;
            break;
          }
        } else if (game.hurtPlayer) {
          game.hurtPlayer(dmg, e.pos, 0.6, 0.12);
        }
        if (this.audio.tetherDrain) this.audio.tetherDrain();
        if (game.state !== 'playing') break;
      }
    }

    // pulsing jagged purple tether beam from wraith to the current target
    const beams = e.tetherBeams;
    if (e.tetherGroup && beams) {
      const active = e.tethered && playing && beams.length > 0;
      e.tetherGroup.visible = active;
      if (active) {
        const N = beams.length;
        const ax = e.pos.x;
        const ay = e.pos.y + 0.02;
        const az = e.pos.z - 0.2 * (spec.scale || 1);
        const bx = tpx;
        const by = chestY;
        const bz = tpz;
        const ddx = bx - ax;
        const ddy = by - ay;
        const ddz = bz - az;
        const total = Math.hypot(ddx, ddy, ddz) || 0.01;
        const pl = Math.hypot(ddx, ddz) || 1;
        const perpX = -ddz / pl;
        const perpZ = ddx / pl;
        const amp = clamp(total * 0.045, 0.16, 0.85);
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const env = Math.sin(Math.PI * t);
          const jx = Math.sin(this.time * 19 + i * 2.3 + e.phase) * amp * env;
          const jy = Math.cos(this.time * 23 + i * 1.7 + e.phase) * amp * 0.55 * env;
          const jz = Math.cos(this.time * 17 + i * 2.9 + e.phase) * amp * env;
          _tetherPts[i * 3] = ax + ddx * t + perpX * jx;
          _tetherPts[i * 3 + 1] = ay + ddy * t + jy;
          _tetherPts[i * 3 + 2] = az + ddz * t + perpZ * jx + jz * 0.35;
        }
        for (let i = 0; i < N; i++) {
          const m = beams[i];
          const x0 = _tetherPts[i * 3];
          const y0 = _tetherPts[i * 3 + 1];
          const z0 = _tetherPts[i * 3 + 2];
          const x1 = _tetherPts[(i + 1) * 3];
          const y1 = _tetherPts[(i + 1) * 3 + 1];
          const z1 = _tetherPts[(i + 1) * 3 + 2];
          const sx = x1 - x0;
          const sy = y1 - y0;
          const sz = z1 - z0;
          const sl = Math.hypot(sx, sy, sz) || 0.001;
          m.visible = true;
          m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
          _v1.set(sx / sl, sy / sl, sz / sl);
          m.quaternion.setFromUnitVectors(_UP, _v1);
          const thick = 0.045 + 0.022 * (0.5 + 0.5 * Math.sin(this.time * 15 + i * 1.4 + e.phase));
          m.scale.set(thick, sl, thick);
        }
        if (e.tetherMat) e.tetherMat.opacity = 0.62 + 0.26 * Math.abs(Math.sin(this.time * 11 + e.phase));
      } else {
        for (let i = 0; i < beams.length; i++) beams[i].visible = false;
      }
    }

    // violet wraith glow + swaying tendrils
    const pulse = e.tethered ? 0.62 + 0.38 * Math.abs(Math.sin(this.time * 8 + e.phase)) : 0;
    e.accentMat.emissive.setRGB(0.62, 0.34, 1.0);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + pulse * 1.1;
    e.eyeMat.emissiveIntensity = 3.4 + pulse * 7 + e.flash * 4 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.66 + pulse * 0.26 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.98 + pulse * 0.34 + e.fireFlash * 0.3);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.34 + Math.sin(this.time * 9 + e.phase) * 0.08 + pulse * 0.16 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.1 + pulse * 0.18);
    }
    const tendrils = e.tendrils;
    if (tendrils) {
      for (let i = 0; i < tendrils.length; i++) {
        tendrils[i].rotation.x = Math.sin(this.time * 2.6 + e.phase + i * 1.2) * 0.22;
        tendrils[i].rotation.z = Math.cos(this.time * 2.1 + e.phase + i * 0.9) * 0.18;
      }
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  // =========================================================================
  // 3D air navigation and avoidance
  // =========================================================================

  /** Air collision hull (m): scaled clearance for large hulls, never smaller than spec radius. */
  _airCollisionRadius(e) {
    const spec = e.spec || {};
    const base = e.radius || spec.radius || 0.5;
    const scale = e.scale ?? spec.scale ?? 1;
    return Math.max(base, base * scale * 0.6) + 0.08;
  }

  _airSetCfg(e, xLim, yMin, yMax, zLo, zHi) {
    const world = this.world;
    const cfg = _airCfg;
    cfg.r = this._airCollisionRadius(e);
    // Suicide divers (Hornets) must be allowed to dive down to the player's
    // chest height instead of orbiting above the generic hover floor.
    cfg.clear = e.spec && e.spec.airRam ? 0.55 : 1.0 + Math.min(cfg.r, 2.5) * 0.4;
    cfg.xLim = xLim ?? 64;
    cfg.yMin = yMin ?? 2.8;
    cfg.yMax = yMax ?? 27;
    cfg.zLo = zLo ?? world.zMin + 3;
    cfg.zHi = zHi ?? world.zMax - 3;
    return cfg;
  }

  _airPointFree(x, y, z) {
    const cfg = _airCfg;
    if (
      !(x >= -cfg.xLim && x <= cfg.xLim) ||
      !(z >= cfg.zLo && z <= cfg.zHi) ||
      !(y >= cfg.yMin && y <= cfg.yMax)
    ) {
      return false;
    }
    const gy = this.world.groundHeightAt(x, z);
    if (y < gy + cfg.clear) return false;
    _airProbe.set(x, y, z);
    return !this.world.sphereHit(_airProbe, cfg.r);
  }

  _airClearDist(x, y, z, dx, dy, dz, maxDist, step) {
    let d = 0;
    let px = x;
    let py = y;
    let pz = z;
    while (d < maxDist) {
      const s = Math.min(step, maxDist - d);
      d += s;
      px += dx * s;
      py += dy * s;
      pz += dz * s;
      if (!this._airPointFree(px, py, pz)) return d - s;
    }
    return maxDist;
  }

  /** Sample side / up / around headings and store a held local detour direction. */
  _airChooseDetour(e, dirX, dirY, dirZ) {
    const cfg = _airCfg;
    const x = e.pos.x;
    const y = e.pos.y;
    const z = e.pos.z;
    const look = cfg.look;
    const step = Math.max(AIR_PROBE_STEP, cfg.r * 0.5);
    const side = e.airDetourSide || ((e.id & 1) ? 1 : -1);
    const hl = Math.hypot(dirX, dirZ);
    let bx;
    let bz;
    if (hl > 0.05) {
      bx = dirX / hl;
      bz = dirZ / hl;
    } else {
      bx = 0;
      bz = -1;
    }
    let bestScore = -Infinity;
    let bestX = dirX;
    let bestY = dirY;
    let bestZ = dirZ;
    for (let pass = 0; pass < 2; pass++) {
      const lift = pass === 0 ? 0 : 0.65;
      for (let i = 0; i < AIR_DETOUR_YAW.length; i++) {
        const a = AIR_DETOUR_YAW[i] * side * (pass === 0 ? 1 : 0.85);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const hx = bx * ca - bz * sa;
        const hz = bx * sa + bz * ca;
        let cx = hx * hl;
        let cy = dirY + lift;
        let cz = hz * hl;
        const l = Math.hypot(cx, cy, cz) || 1;
        cx /= l;
        cy /= l;
        cz /= l;
        const clear = this._airClearDist(x, y, z, cx, cy, cz, look, step);
        if (clear >= look - 1e-4) {
          e.airDetourX = cx;
          e.airDetourY = cy;
          e.airDetourZ = cz;
          return;
        }
        const score = clear - Math.abs(AIR_DETOUR_YAW[i]) * cfg.r * 0.25 - (pass === 1 ? 0.15 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestX = cx;
          bestY = cy;
          bestZ = cz;
        }
      }
    }
    e.airDetourX = bestX;
    e.airDetourY = bestY;
    e.airDetourZ = bestZ;
  }

  /** Push an air unit out of geometry / terrain / bounds to the nearest free air. */
  _airEject(e, xLim, yMin, yMax, zLo, zHi) {
    this._airSetCfg(e, xLim, yMin, yMax, zLo, zHi);
    return this._airEjectRaw(e);
  }

  _airEjectRaw(e) {
    const cfg = _airCfg;
    const world = this.world;
    const x = clamp(e.pos.x, -cfg.xLim, cfg.xLim);
    const z = clamp(e.pos.z, cfg.zLo, cfg.zHi);
    const gy = world.groundHeightAt(x, z);
    const minY = Math.max(cfg.yMin, gy + cfg.clear);
    let y = clamp(e.pos.y, minY, cfg.yMax);
    const moved = x !== e.pos.x || y !== e.pos.y || z !== e.pos.z;
    if (this._airPointFree(x, y, z)) {
      e.pos.set(x, y, z);
      if (moved) e.vel.set(0, 0, 0);
      return moved;
    }
    // lift straight up first (roofs), then sweep horizontal rings at rising heights
    for (let ny = y + 0.4; ny <= cfg.yMax; ny += 0.4) {
      if (this._airPointFree(x, ny, z)) {
        e.pos.set(x, ny, z);
        e.vel.set(0, 0, 0);
        return true;
      }
    }
    const rings = [0.9, 1.8, 2.8, 4.0, 5.4, 7.0, 9.0, 11.5, 14.5, 18.0];
    const heights = [0, 1.2, 2.6, 4.2, 6.0];
    for (let hi = 0; hi < heights.length; hi++) {
      const hy = clamp(y + heights[hi], minY, cfg.yMax);
      for (let ri = 0; ri < rings.length; ri++) {
        const rr = rings[ri];
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const cx = x + Math.cos(a) * rr;
          const cz = z + Math.sin(a) * rr;
          if (cx < -cfg.xLim || cx > cfg.xLim || cz < cfg.zLo || cz > cfg.zHi) continue;
          const cgy = world.groundHeightAt(cx, cz);
          const cy = Math.max(hy, cgy + cfg.clear);
          if (cy > cfg.yMax) continue;
          if (this._airPointFree(cx, cy, cz)) {
            e.pos.set(cx, cy, cz);
            e.vel.set(0, 0, 0);
            return true;
          }
        }
      }
    }
    e.pos.set(x, cfg.yMax, z);
    e.vel.set(0, 0, 0);
    return true;
  }

  _airStepTo(e, nx, ny, nz) {
    const cfg = _airCfg;
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return false;
    nx = nx < -cfg.xLim ? -cfg.xLim : nx > cfg.xLim ? cfg.xLim : nx;
    nz = nz < cfg.zLo ? cfg.zLo : nz > cfg.zHi ? cfg.zHi : nz;
    const gy = this.world.groundHeightAt(nx, nz) + cfg.clear;
    const lo = gy > cfg.yMin ? gy : cfg.yMin;
    ny = ny < lo ? lo : ny > cfg.yMax ? cfg.yMax : ny;
    _airProbe.set(nx, ny, nz);
    if (this.world.sphereHit(_airProbe, cfg.r)) return false;
    e.pos.set(nx, ny, nz);
    return true;
  }

  _airIntegrate(e, dt) {
    const cfg = _airCfg;
    const total = e.vel.length() * dt;
    const steps = Math.max(1, Math.min(16, Math.ceil(total / AIR_SUBSTEP)));
    const sdt = dt / steps;
    let blocked = false;
    for (let s = 0; s < steps; s++) {
      const ox = e.pos.x;
      const oy = e.pos.y;
      const oz = e.pos.z;
      const nx = ox + e.vel.x * sdt;
      const ny = oy + e.vel.y * sdt;
      const nz = oz + e.vel.z * sdt;
      if (this._airStepTo(e, nx, ny, nz)) continue;
      if (this._airStepTo(e, nx, oy, nz)) {
        e.vel.y = 0;
      } else if (this._airStepTo(e, nx, ny, oz)) {
        e.vel.z = 0;
      } else if (this._airStepTo(e, ox, ny, nz)) {
        e.vel.x = 0;
      } else if (this._airStepTo(e, nx, oy, oz)) {
        e.vel.z = 0;
        e.vel.y = 0;
      } else if (this._airStepTo(e, ox, oy, nz)) {
        e.vel.x = 0;
        e.vel.y = 0;
      } else if (this._airStepTo(e, ox, ny, oz)) {
        e.vel.x = 0;
        e.vel.z = 0;
      } else {
        e.vel.multiplyScalar(0.2);
        blocked = true;
        break;
      }
    }
    if (!this._airPointFree(e.pos.x, e.pos.y, e.pos.z)) this._airEjectRaw(e);
    if (blocked) {
      e.airStuckT = (e.airStuckT || 0) + dt;
      if (e.airStuckT > 0.55) {
        e.airStuckT = 0;
        e.airDetourSide = -(e.airDetourSide || 1);
        e.airDetourT = 0;
      }
    } else {
      e.airStuckT = Math.max(0, (e.airStuckT || 0) - dt * 1.5);
    }
  }

  /** Shared 3D air steering + swept collision. Call in place of inline air integration. */
  _airMove(e, tx, ty, tz, speed, accel, dt, xLim, yMin, yMax, zLo, zHi, maxSpeed = 0) {
    const cfg = this._airSetCfg(e, xLim, yMin, yMax, zLo, zHi);
    if (!Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.pos.z)) {
      e.pos.set(
        clamp(Number.isFinite(e.pos.x) ? e.pos.x : 0, -cfg.xLim, cfg.xLim),
        Math.max(cfg.yMin, 6),
        clamp(Number.isFinite(e.pos.z) ? e.pos.z : 0, cfg.zLo, cfg.zHi),
      );
      e.vel.set(0, 0, 0);
    }
    if (!this._airPointFree(e.pos.x, e.pos.y, e.pos.z)) this._airEjectRaw(e);
    cfg.look = Math.max(2.4, cfg.r * 1.35 + Math.min(Math.max(speed, cfg.r * 2), 14) * 0.28);
    const dx0 = tx - e.pos.x;
    const dy0 = ty - e.pos.y;
    const dz0 = tz - e.pos.z;
    const dist = Math.hypot(dx0, dy0, dz0);
    let dx = 0;
    let dy = 0;
    let dz = 0;
    if (dist > 0.0001 && speed > 0.001 && Number.isFinite(dist)) {
      dx = dx0 / dist;
      dy = dy0 / dist;
      dz = dz0 / dist;
      const probeStep = Math.max(AIR_PROBE_STEP, cfg.r * 0.5);
      // Never look past the actual target: a close target near the ground/wall
      // shouldn't trigger a detour because the ray continues into terrain.
      const probeDist = Math.min(cfg.look, Math.max(0.12, dist));
      const directClear = this._airClearDist(e.pos.x, e.pos.y, e.pos.z, dx, dy, dz, probeDist, probeStep) >= probeDist - 1e-4;
      if (directClear) {
        e.airDetourT = 0;
      } else {
        let hold = false;
        if ((e.airDetourT || 0) > 0) {
          e.airDetourT -= dt;
          const holdLook = cfg.look * 0.8;
          const detClear =
            this._airClearDist(e.pos.x, e.pos.y, e.pos.z, e.airDetourX, e.airDetourY, e.airDetourZ, holdLook, probeStep) >=
            holdLook - 1e-4;
          if (detClear) hold = true;
          else e.airDetourT = 0;
        }
        if (!hold) {
          this._airChooseDetour(e, dx, dy, dz);
          e.airDetourT = AIR_DETOUR_MIN + (((e.id || 0) * 0.137) % AIR_DETOUR_JITTER);
        }
        dx = e.airDetourX;
        dy = e.airDetourY;
        dz = e.airDetourZ;
      }
    } else {
      e.airDetourT = Math.max(0, (e.airDetourT || 0) - dt);
    }
    _airDesired.set(dx * speed, dy * speed, dz * speed);
    const k = 1 - Math.exp(-(accel || e.spec.accel || 5) * dt);
    e.vel.lerp(_airDesired, k);
    if (maxSpeed > 0) {
      const sp = e.vel.length();
      if (sp > maxSpeed) e.vel.multiplyScalar(maxSpeed / sp);
    }
    this._airIntegrate(e, dt);
  }

  _updateAirEnemy(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    let rad = e.prefDist;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (!playing) rad *= 1.6;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.9, 3.0, 26);

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.35 : 1;
    const spd = spec.speed * ease * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 2.8, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-5 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.15;

    for (let r = 0; r < e.rotors.length; r++) {
      e.rotors[r].rotation.y += dt * (r % 2 === 0 ? 31 : -29);
    }
    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.42, 0.12);
    e.accentMat.emissiveIntensity = e.flash * 2.4;
    e.eyeMat.emissiveIntensity = 3.2 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    e.engineGlow.material.opacity = 0.36 + Math.sin(this.time * 9 + e.phase) * 0.08 + e.flash * 0.3;
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;

    if (playing) this._maybeFire(e, dt, px, py, pz, 82, 3.5);
  }

  // =========================================================================
  // Lancer (air sniper), hornet (air rammer), welder (support drone)
  // =========================================================================

  _updateLancer(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    let rad = e.prefDist;
    let tx;
    let tz;
    if (distP < 14 && distP > 0.01) {
      // keep the sniper's stand-off range when the player closes in
      const awayX = (e.pos.x - px) / distP;
      const awayZ = (e.pos.z - pz) / distP;
      const stand = Math.max(e.prefDist, 20);
      tx = px + awayX * stand;
      tz = pz + awayZ * stand;
    } else {
      if (distP > e.prefDist * 2.1) rad *= 0.72;
      if (!playing) rad *= 1.5;
      tx = px + Math.cos(ang) * rad;
      tz = pz + Math.sin(ang) * rad;
    }
    tx = clamp(tx, -63, 63);
    tz = clamp(tz, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.8, 4.0, 26);

    // charge-up telegraph state
    if (e.chargeT > 0) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 0.6;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._fire(e);
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        }
      }
    } else if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const d3 = Math.hypot(px - e.pos.x, py + 1.0 - e.pos.y, pz - e.pos.z);
        if (d3 < 96 && d3 > 4) {
          e.chargeT = spec.chargeTime ?? LANCER_CHARGE_TIME;
          e.chargeTMax = e.chargeT;
          if (this.audio.lancerCharge) this.audio.lancerCharge(e.chargeT);
        } else {
          e.fireTimer = 0.5;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || LANCER_CHARGE_TIME), 0, 1) : 0;

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.35 : 1;
    const moveScale = e.chargeT > 0 ? 0.22 : 1;
    const spd = spec.speed * ease * (e.buffMove || 1) * moveScale * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 4.0, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-6 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.14;

    // thin violet aim line while charging
    if (e.aimLine) {
      if (e.chargeT > 0 && playing) {
        e.aimLine.visible = true;
        const s = spec.scale || 1;
        const cosY = Math.cos(e.yaw);
        const sinY = Math.sin(e.yaw);
        const dxw = px - e.pos.x;
        const dyw = py + 1.0 - e.pos.y;
        const dzw = pz - e.pos.z;
        const tlx = (dxw * cosY - dzw * sinY) / s;
        const tly = dyw / s;
        const tlz = (dxw * sinY + dzw * cosY) / s;
        const mx = 0;
        const my = -0.1;
        const mz = -1.55;
        const vx = tlx - mx;
        const vy = tly - my;
        const vz = tlz - mz;
        const len = Math.hypot(vx, vy, vz) || 0.001;
        e.aimLine.position.set(mx + vx * 0.5, my + vy * 0.5, mz + vz * 0.5);
        _v1.set(vx / len, vy / len, vz / len);
        e.aimLine.quaternion.setFromUnitVectors(_UP, _v1);
        const thick = 0.012 + chargeK * 0.016;
        e.aimLine.scale.set(thick, len, thick);
      } else {
        e.aimLine.visible = false;
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(0.52, 0.36, 1.0);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + chargeK * 1.1;
    e.eyeMat.emissiveIntensity = 3.2 + chargeK * 12 + e.fireFlash * 10 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.68 + chargeK * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.72 + chargeK * 0.7 + e.fireFlash * 0.45);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.38 + Math.sin(this.time * 9 + e.phase) * 0.08 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.95 + chargeK * 0.22);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Contact check shared by every hornet state: player body or any deployable. */
  _hornetContact(e, playing) {
    if (playing) {
      const pl = this.player.pos;
      const cdx = e.pos.x - pl.x;
      const cdy = e.pos.y - (pl.y + 1.0);
      const cdz = e.pos.z - pl.z;
      const reach = e.spec.radius + 0.55;
      if (cdx * cdx + cdy * cdy + cdz * cdz <= reach * reach) {
        this._hornetDetonate(e, true);
        return true;
      }
    }
    const ent = this._deployableOverlap(e.pos.x, e.pos.y, e.pos.z, e.spec.radius + 0.75);
    if (ent) {
      this._hornetDetonate(e, false, ent);
      return true;
    }
    return false;
  }

  _updateHornet(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const chestY = py + 1.0;

    // any contact with the target (player or deployable) sets off the dive blast
    if (this._hornetContact(e, playing)) return;

    if (e.ramState === 'windup') {
      e.ramT += dt;
      this._airMove(e, e.pos.x, e.pos.y, e.pos.z, 0, 9, dt, 64, 0.85, 34);
      const tdx = px - e.pos.x;
      const tdy = chestY - e.pos.y;
      const tdz = pz - e.pos.z;
      const tl = Math.hypot(tdx, tdy, tdz) || 1;
      this._turnToward(e, Math.atan2(-tdx, -tdz), 11, dt);
      e.chargeDirX = tdx / tl;
      e.chargeDirY = tdy / tl;
      e.chargeDirZ = tdz / tl;
      if (e.ramT >= (spec.ramWindup || 0.34)) {
        e.ramT = 0;
        if (playing) {
          e.ramState = 'charge';
        } else {
          e.ramState = 'stalk';
          e.ramCooldown = 0.8;
        }
      }
    } else if (e.ramState === 'charge') {
      if (!playing) {
        e.ramState = 'stalk';
        e.ramT = 0;
        e.ramCooldown = 0.8;
      } else {
        e.ramT += dt;
        // fast homing dive; shared air avoidance steers around building corners
        const ramSpeed = spec.ramSpeed * (e.buffMove || 1);
        this._airMove(e, px, chestY, pz, ramSpeed, spec.ramAccel || 24, dt, 64, 0.85, 34, null, null, ramSpeed);
        if (this._hornetContact(e, playing)) return;
        if ((e.airStuckT || 0) > 1.2) {
          e.ramState = 'stalk';
          e.ramT = 0;
          e.ramCooldown = 0.7;
        } else if (e.ramT >= 3.2) {
          e.ramState = 'stalk';
          e.ramT = 0;
          e.ramCooldown = 1.1;
        }
      }
    } else {
      e.ramState = 'stalk';
      e.ramCooldown = Math.max(0, e.ramCooldown - dt);
      const tdx = px - e.pos.x;
      const tdy = chestY - e.pos.y;
      const tdz = pz - e.pos.z;
      const tl = Math.hypot(tdx, tdy, tdz) || 1;
      this._airMove(e, px, chestY, pz, spec.speed * (e.buffMove || 1), spec.accel || 10, dt, 64, 0.85, 34);
      if (this._hornetContact(e, playing)) return;
      if (playing && e.ramCooldown <= 0 && tl <= (spec.ramTriggerDist || 44)) {
        e.ramState = 'windup';
        e.ramT = 0;
        e.fireFlash = 1;
        e.chargeDirX = tdx / tl;
        e.chargeDirY = tdy / tl;
        e.chargeDirZ = tdz / tl;
        if (this.audio.rammerCharge) this.audio.rammerCharge(spec.ramWindup || 0.34);
      }
    }

    // animation: nose follows velocity, wings flap, glow flares in windup/charge
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const yawTarget = hsp > 0.35 ? Math.atan2(-e.vel.x, -e.vel.z) : Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-10 * dt));

    const side = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    const pitchT = clamp(Math.atan2(e.vel.y, Math.max(1.0, hsp)), -0.9, 0.9);
    const tiltK = 1 - Math.exp(-7 * dt);
    e.tilt.rotation.x += (pitchT - e.tilt.rotation.x) * tiltK;
    e.tilt.rotation.z += (clamp(side * 0.06, -0.5, 0.5) - e.tilt.rotation.z) * tiltK;
    e.tilt.position.y = Math.sin(this.time * 3.0 + e.phase) * 0.06;

    const windup = e.ramState === 'windup' ? clamp(e.ramT / Math.max(0.01, spec.ramWindup || 0.34), 0, 1) : 0;
    const charging = e.ramState === 'charge' ? 1 : 0;
    const flapSpeed = 40 + windup * 35 + charging * 20;
    const flapAmp = 0.34 + windup * 0.18 + charging * 0.12;
    for (let i = 0; i < e.wings.length; i++) {
      const w = e.wings[i];
      const sgn = w.userData.side || 1;
      const idx = w.userData.index || 0;
      w.rotation.z = sgn * (0.12 + Math.sin(this.time * flapSpeed + e.phase + idx * 0.8) * flapAmp);
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 6.5);
    e.accentMat.emissive.setRGB(1.0, 0.32, 0.62);
    e.accentMat.emissiveIntensity = e.flash * 2.2 + 0.06 + windup * 1.5 + charging * 0.5;
    e.eyeMat.emissiveIntensity = 3.2 + windup * 12 + charging * 5 + Math.sin(this.time * 11 + e.phase) * (0.6 + windup * 1.5);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.65 + windup * 0.3 + charging * 0.15 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.55 + windup * 0.7 + charging * 0.25);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.36 + Math.sin(this.time * 12 + e.phase) * 0.08 + charging * 0.35 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.6 + charging * 0.35);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _hornetDetonate(e, direct, hitEntity = null) {
    if (!e.alive) return;
    e.alive = false;
    e.root.visible = false;
    const spec = e.spec;
    const pos = e.pos.clone();
    if (hitEntity && hitEntity.alive) this._damageDeployable(hitEntity, spec.ramDamage, e, pos);
    this._damageDeployablesArea(pos, spec.ramRadius, spec.ramDamage, e);
    if (this.fx && this.fx.debris && typeof this.fx.debris.markAirWreck === 'function') {
      this.fx.debris.markAirWreck(pos, 3, 0.9, { carrier: false });
    }
    if (this.fx && this.fx.debris && typeof this.fx.debris.enemyBurst === 'function') {
      this.fx.debris.enemyBurst(pos, 0.85, { profile: 'air', carrier: false });
    }
    if (this.audio.rammerImpact) this.audio.rammerImpact(direct ? 0.88 : 0.78);
    if (this.game.enemyExplode) {
      const explode = () => {
        this.game.enemyExplode(pos, {
          radius: spec.ramRadius,
          blockDamage: spec.ramBlockDamage,
          playerDamage: spec.ramDamage * 0.25,
          death: false,
          color: spec.color,
        });
      };
      if (this.fx && typeof this.fx.withDebrisProfile === 'function') {
        this.fx.withDebrisProfile('air', explode, { carrier: false });
      } else explode();
    }
    if (direct && this.game.state === 'playing' && this.game.hurtPlayer) {
      this.game.hurtPlayer(spec.ramDamage, pos, spec.ramKnockback, 0.7);
    }
  }

  _updateWelder(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const healR = spec.healRadius || 9.5;
    const healR2 = healR * healR;

    // acquire / keep the nearest damaged ally within heal range
    let ally = e.healTarget;
    if (ally) {
      if (!ally.alive || ally === e || ally.hp >= ally.maxHp - 0.01) ally = null;
    }
    if (ally) {
      const adx = ally.pos.x - e.pos.x;
      const ady = ally.pos.y - e.pos.y;
      const adz = ally.pos.z - e.pos.z;
      if (adx * adx + ady * ady + adz * adz > healR2) ally = null;
    }
    e.healScanT -= dt;
    if (!ally && e.healScanT <= 0) {
      e.healScanT = 0.16;
      let best = null;
      let bestD = healR2;
      for (const other of this.enemies) {
        if (!other.alive || other === e) continue;
        if (other.hp >= other.maxHp - 0.01) continue;
        const ddx = other.pos.x - e.pos.x;
        const ddy = other.pos.y - e.pos.y;
        const ddz = other.pos.z - e.pos.z;
        const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
        if (d2 <= bestD) {
          bestD = d2;
          best = other;
        }
      }
      ally = best;
    }
    e.healTarget = ally;

    let healing = false;
    if (playing && ally && ally.alive && ally.hp < ally.maxHp && ally !== e) {
      const adx = ally.pos.x - e.pos.x;
      const ady = ally.pos.y - e.pos.y;
      const adz = ally.pos.z - e.pos.z;
      if (adx * adx + ady * ady + adz * adz <= healR2) {
        healing = true;
        ally.hp = Math.min(ally.maxHp, ally.hp + (spec.healRate || 13) * dt);
      }
    }
    if (healing && !e.healing) {
      if (this.audio.welderBeam) this.audio.welderBeam();
    }
    e.healing = healing;

    let tx;
    let tz;
    let ty;
    if (healing && ally) {
      // move in toward the patient, keeping a small hover stand-off
      const dxA = ally.pos.x - e.pos.x;
      const dzA = ally.pos.z - e.pos.z;
      const hDist = Math.hypot(dxA, dzA);
      const stand = 2.8;
      if (hDist > stand) {
        tx = ally.pos.x - (dxA / hDist) * stand;
        tz = ally.pos.z - (dzA / hDist) * stand;
      } else {
        tx = e.pos.x;
        tz = e.pos.z;
      }
      ty = clamp(ally.pos.y + 3.2, 3.0, 24);
    } else {
      const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
      const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
      let rad = e.prefDist;
      if (distP > e.prefDist * 2.1) rad *= 0.72;
      if (!playing) rad *= 1.6;
      tx = clamp(px + Math.cos(ang) * rad, -63, 63);
      tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
      ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.9, 3.0, 26);
    }

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const spd = spec.speed * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 2.8, 27);

    const faceX = healing && ally ? ally.pos.x : px;
    const faceZ = healing && ally ? ally.pos.z : pz;
    const yawTarget = Math.atan2(-(faceX - e.pos.x), -(faceZ - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-5 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.12;

    for (let r = 0; r < e.rotors.length; r++) {
      e.rotors[r].rotation.y += dt * (r % 2 === 0 ? 29 : -27);
    }

    // repair beam from the emitter arm to the ally
    if (e.healBeam) {
      if (healing && ally) {
        e.healBeam.visible = true;
        const s = spec.scale || 1;
        const cosY = Math.cos(e.yaw);
        const sinY = Math.sin(e.yaw);
        const dxw = ally.pos.x - e.pos.x;
        const dyw = ally.pos.y - e.pos.y;
        const dzw = ally.pos.z - e.pos.z;
        const tlx = (dxw * cosY - dzw * sinY) / s;
        const tly = dyw / s;
        const tlz = (dxw * sinY + dzw * cosY) / s;
        const mx = 0;
        const my = -0.24;
        const mz = -0.68;
        const vx = tlx - mx;
        const vy = tly - my;
        const vz = tlz - mz;
        const len = Math.hypot(vx, vy, vz) || 0.001;
        e.healBeam.position.set(mx + vx * 0.5, my + vy * 0.5, mz + vz * 0.5);
        _v1.set(vx / len, vy / len, vz / len);
        e.healBeam.quaternion.setFromUnitVectors(_UP, _v1);
        const pulse = 0.5 + Math.abs(Math.sin(this.time * 9 + e.phase)) * 0.5;
        const thick = 0.032 + pulse * 0.028;
        e.healBeam.scale.set(thick, len, thick);
        e.healFxT -= dt;
        if (e.healFxT <= 0) {
          e.healFxT = 0.24;
          if (this.fx.impactSparks) this.fx.impactSparks(ally.pos, '#6dffb0', 0.38);
        }
      } else {
        e.healBeam.visible = false;
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    const healPulse = healing ? 0.6 + Math.abs(Math.sin(this.time * 9 + e.phase)) * 0.4 : 0;
    e.accentMat.emissive.setRGB(0.36, 1.0, 0.62);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.05 + healPulse * 0.75;
    e.eyeMat.emissiveIntensity = 2.9 + healPulse * 5 + Math.sin(this.time * 6 + e.phase) * 0.5 + e.flash * 4;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.62 + healPulse * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.66 + healPulse * 0.5 + e.flash * 0.25);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.38 + Math.sin(this.time * 9 + e.phase) * 0.08 + healPulse * 0.15 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.78 + healPulse * 0.16);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  // =========================================================================
  // Artillery (Thumper Mortar), bulwark (shield carrier), gnat (air swarm)
  // =========================================================================

  _updateArtillery(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const charging = e.chargeT > 0;

    // ground navigation: close to stand-off range, back away if crowded
    let mx = 0;
    let mz = 0;
    if (!charging) {
      let goalX = 0;
      let goalZ = 0;
      let wantMove = false;
      if (dist > e.prefDist * 1.08) {
        goalX = px;
        goalZ = pz;
        wantMove = true;
      } else if (dist < ARTILLERY_MIN_RANGE) {
        goalX = clamp(e.pos.x - dirX * 9, -60, 60);
        goalZ = clamp(e.pos.z - dirZ * 9, world.zMin + 5, world.zMax - 5);
        wantMove = true;
      }
      if (wantMove) {
        this._navSteer(e, goalX, goalZ, dt);
        if (!_navOut.clear) {
          const gx = _navOut.x - e.pos.x;
          const gz = _navOut.z - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
          if (!_navOut.hasPath && e.stuckT > 0.35) {
            const side = e.strafeDir;
            const bx = mx;
            mx = mx * 0.5 - mz * side * 0.86;
            mz = mz * 0.5 + bx * side * 0.86;
            const l = Math.hypot(mx, mz) || 1;
            mx /= l;
            mz /= l;
          }
        } else {
          const gx = goalX - e.pos.x;
          const gz = goalZ - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
        }
      }
    }
    const moveScale = charging ? 0.2 : 1;
    this._moveGround(e, dt, mx * spec.speed * moveScale * (e.buffMove || 1), mz * spec.speed * moveScale * (e.buffMove || 1), spec.accel || 4);

    // face the player so the mortar bears on target
    const yawTarget = Math.atan2(-dx, -dz);
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-3.4 * dt));

    // mortar charge -> lobbed shell launch (never calls direct-fire _fire)
    if (e.chargeT > 0) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 1.0;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._fireArtillery(e, px, py, pz);
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        }
      }
    } else if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        if (dist < ARTILLERY_MAX_RANGE && dist > 6) {
          e.chargeT = ARTILLERY_WINDUP_TIME;
          e.chargeTMax = e.chargeT;
          e.fireFlash = 1;
          if (this.audio.artilleryCharge) this.audio.artilleryCharge(e.chargeT);
        } else {
          e.fireTimer = 0.5;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || ARTILLERY_WINDUP_TIME), 0, 1) : 0;

    // wheels roll, stabilizer legs plant while charging
    const fwd = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const roll = (fwd / 0.27) * dt;
    for (let i = 0; i < e.wheels.length; i++) e.wheels[i].rotation.x += roll;
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const side = leg.userData.side || 1;
      leg.rotation.z = -side * chargeK * 0.35;
      leg.position.y = (leg.userData.baseY || -0.62) - chargeK * 0.05;
    }
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.tilt.rotation.x = -(chargeK * 0.06 + e.fireFlash * 0.09);
    e.tilt.position.y = Math.sin(this.time * 9 + e.phase) * 0.015 * moveK;
    e.tilt.rotation.z = Math.sin(this.time * 7 + e.phase) * 0.02 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 4.5);
    e.accentMat.emissive.setRGB(1.0, 0.55, 0.12);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06 + chargeK * 1.1;
    e.eyeMat.emissiveIntensity = 3.0 + chargeK * 11 + e.fireFlash * 8 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.68 + chargeK * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.7 + chargeK * 0.5 + e.fireFlash * 0.5);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = 0.16 + chargeK * 0.62 + e.fireFlash * 0.85;
      e.muzzleGlow.scale.setScalar(0.5 + chargeK * 0.95 + e.fireFlash * 1.4);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.3 + Math.sin(this.time * 8 + e.phase) * 0.06 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.85 + chargeK * 0.2);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _updateBulwark(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    e.pulseCooldown = Math.max(0, e.pulseCooldown - dt);
    const pulseRange = (spec.pulseRadius || 3.8) + 0.6;
    // close in past the nominal stand-off so the ground pulse can actually reach
    const stopRange = Math.min(e.prefDist, pulseRange - 0.25);

    // advance on A* routes toward the player until inside pulse range
    let mx = 0;
    let mz = 0;
    if (e.chargeT <= 0 && dist > stopRange) {
      this._navSteer(e, px, pz, dt);
      if (!_navOut.clear) {
        const gx = _navOut.x - e.pos.x;
        const gz = _navOut.z - e.pos.z;
        const gl = Math.hypot(gx, gz) || 1;
        mx = gx / gl;
        mz = gz / gl;
        if (!_navOut.hasPath && e.stuckT > 0.35) {
          const side = e.strafeDir;
          const bx = mx;
          mx = mx * 0.5 - mz * side * 0.86;
          mz = mz * 0.5 + bx * side * 0.86;
          const l = Math.hypot(mx, mz) || 1;
          mx /= l;
          mz /= l;
        }
      } else {
        mx = dirX;
        mz = dirZ;
      }
    }
    const windup = e.chargeT > 0;
    const moveScale = windup ? 0.25 : 1;
    this._moveGround(e, dt, mx * spec.speed * moveScale * (e.buffMove || 1), mz * spec.speed * moveScale * (e.buffMove || 1), spec.accel || 5);

    // heavy carrier turns to keep the shield facing the player
    const yawTarget = Math.atan2(-dx, -dz);
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-3.2 * dt));

    // pulse windup -> ground shock blast
    if (e.chargeT > 0) {
      if (!playing) {
        e.chargeT = 0;
        e.pulseCooldown = 1.0;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._bulwarkPulse(e, playing, px, py, pz);
          e.pulseCooldown = spec.pulseCooldown || 2.8;
        }
      }
    } else if (playing && e.pulseCooldown <= 0 && dist <= pulseRange) {
      e.chargeT = spec.pulseWindup || 0.7;
      e.chargeTMax = e.chargeT;
      e.fireFlash = 1;
      if (this.audio.bulwarkCharge) this.audio.bulwarkCharge(e.chargeT);
      else if (this.audio.rammerCharge) this.audio.rammerCharge(e.chargeT);
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || (spec.pulseWindup || 0.7)), 0, 1) : 0;

    // road wheels + chassis settle
    const fwd = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const roll = (fwd / 0.27) * dt;
    for (let i = 0; i < e.wheels.length; i++) e.wheels[i].rotation.x += roll;
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.tilt.position.y = Math.sin(this.time * 9 + e.phase) * 0.015 * moveK - chargeK * 0.04;
    e.tilt.rotation.z = Math.sin(this.time * 8 + e.phase) * 0.012 * moveK;
    e.tilt.rotation.x = -chargeK * 0.05;

    // shield panel: visible while charged, flickers on hits, hidden once broken
    if (e.shield) {
      e.shield.visible = !e.shieldBroken && e.shieldHp > 0;
      if (e.shield.visible && e.shieldMat) {
        const flicker = 0.26 + 0.06 * Math.sin(this.time * 13 + e.phase) + e.flash * 0.3 + chargeK * 0.16;
        e.shieldMat.opacity = clamp(flicker, 0.08, 0.72);
        e.shield.scale.set(1 + chargeK * 0.03, 1, 1);
      }
    }
    // ground shock telegraph ring expands out to the pulse radius
    if (e.pulseRing) {
      if (chargeK > 0) {
        e.pulseRing.visible = true;
        const ringR = (spec.pulseRadius || 3.8) / (spec.scale || 1);
        e.pulseRing.scale.setScalar(ringR * (0.35 + 0.65 * chargeK));
        e.pulseRingMat.opacity = 0.25 + chargeK * 0.6 + Math.sin(this.time * 24) * 0.08;
      } else {
        e.pulseRing.visible = false;
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 6.5);
    if (e.shieldBroken) {
      e.accentMat.emissive.setRGB(0.5, 0.72, 0.82);
      e.accentMat.emissiveIntensity = e.flash * 2.0 + 0.04;
      e.eyeMat.emissive.setRGB(1.0, 0.42, 0.18);
      e.eyeMat.emissiveIntensity = 1.3 + chargeK * 4 + e.flash * 2.5 + Math.sin(this.time * 5 + e.phase) * 0.3;
    } else {
      e.accentMat.emissive.setRGB(0.33, 0.9, 1.0);
      e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + chargeK * 0.9;
      e.eyeMat.emissive.setRGB(0.33, 0.9, 1.0);
      e.eyeMat.emissiveIntensity = 3.1 + chargeK * 10 + e.fireFlash * 6 + Math.sin(this.time * 6 + e.phase) * 0.5;
    }
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = (e.shieldBroken ? 0.4 : 0.7) + chargeK * 0.25 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar((e.shieldBroken ? 0.55 : 0.78) + chargeK * 0.55 + e.fireFlash * 0.35);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.32 + Math.sin(this.time * 9 + e.phase) * 0.07 + chargeK * 0.2 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.05 + chargeK * 0.25);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _bulwarkPulse(e, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const groundY = world.groundHeightAt(e.pos.x, e.pos.z);
    const radius = spec.pulseRadius || 3.8;
    if (playing) {
      const pl = this.player.pos;
      if (Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= radius + 0.6 && Math.abs(pl.y - groundY) <= 2.4) {
        if (this.game.hurtPlayer) this.game.hurtPlayer(spec.pulseDamage || 16, e.pos, spec.pulseKnockback || 7.5, 0.6);
      }
    }
    this._damageDeployablesArea(e.pos, radius, spec.pulseDamage || 16, e);
    const fxPos = e.pos.clone();
    fxPos.y = groundY + 0.35;
    this.fx.impactSparks(fxPos, '#54e6ff', 1.8);
    if (this.audio.bulwarkPulse) this.audio.bulwarkPulse();
    else if (this.audio.rammerImpact) this.audio.rammerImpact(0.72);
    if (this.game.enemyExplode) {
      this.game.enemyExplode(e.pos.clone(), {
        radius,
        blockDamage: spec.pulseBlockDamage ?? 95,
        playerDamage: 0,
        death: false,
        color: spec.color,
      });
    }
  }

  _updateGnat(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    // weave in/out and up/down around the player so the swarm is hard to pin down
    let rad = e.prefDist + Math.sin(this.time * 1.9 + e.phase * 1.6) * 1.6;
    if (distP > e.prefDist * 2.2) rad = Math.max(2.5, rad * 0.7);
    if (!playing) rad *= 1.7;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const gyT = world.groundHeightAt(tx, tz);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 2.7 + e.phase * 2.1) * 0.75, gyT + 1.4, 26);

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const buffSpeed = e.buffMove || 1;
    const spd = spec.speed * buffSpeed * Math.min(1, d / 2.4 + 0.25);
    this._airMove(e, tx, ty, tz, spd, spec.accel || 16, dt, 63, 1.2, 26, null, null, spec.speed * 1.25 * buffSpeed);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-9 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    const tiltK = 1 - Math.exp(-8 * dt);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.06, -0.45, 0.45) - e.tilt.rotation.x) * tiltK;
    e.tilt.rotation.z += (clamp(fxSide * 0.07, -0.5, 0.5) - e.tilt.rotation.z) * tiltK;
    e.tilt.position.y = Math.sin(this.time * 5.5 + e.phase) * 0.05;

    // fast wasp wing flutter
    for (let i = 0; i < e.wings.length; i++) {
      const w = e.wings[i];
      const side = w.userData.side || 1;
      const idx = w.userData.index || 0;
      w.rotation.z = side * (0.18 + Math.sin(this.time * 72 + e.phase + idx * Math.PI) * 0.72);
    }

    if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const dist3 = Math.hypot(px - e.pos.x, py + 1 - e.pos.y, pz - e.pos.z);
        if (dist3 < 82 && dist3 > 2.5) {
          this._fire(e);
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        } else {
          e.fireTimer = 0.5;
        }
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.82, 0.18);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.05;
    e.eyeMat.emissiveIntensity = 3.4 + e.fireFlash * 8 + Math.sin(this.time * 12 + e.phase) * 0.7;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.55 + Math.sin(this.time * 10 + e.phase) * 0.12 + e.flash * 0.25;
      e.eyeGlow.scale.setScalar(0.34 + e.flash * 0.12);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.3 + Math.sin(this.time * 14 + e.phase) * 0.09 + e.flash * 0.2;
      e.engineGlow.scale.setScalar(0.46 + Math.sin(this.time * 11 + e.phase) * 0.05);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  // =========================================================================
  // Hatcher (brood carrier), leaper (ballistic melee), tesla (instant zap)
  // =========================================================================

  _updateHatcher(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    // slow brood carrier: always shuffles toward the player on A* routes
    this._navSteer(e, px, pz, dt);
    let mx = 0;
    let mz = 0;
    if (!_navOut.clear) {
      const gx = _navOut.x - e.pos.x;
      const gz = _navOut.z - e.pos.z;
      const gl = Math.hypot(gx, gz) || 1;
      mx = gx / gl;
      mz = gz / gl;
      if (!_navOut.hasPath && e.stuckT > 0.35) {
        const side = e.strafeDir;
        const bx = mx;
        mx = mx * 0.5 - mz * side * 0.86;
        mz = mz * 0.5 + bx * side * 0.86;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      }
    } else if (dist > 2.4) {
      mx = dirX;
      mz = dirZ;
      if (e.stuckT > 0.35) {
        mx = mx * 0.4 + dirX * 0.8;
        mz = mz * 0.4 + dirZ * 0.8;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      }
    }
    this._moveGround(e, dt, mx * spec.speed * (e.buffMove || 1), mz * spec.speed * (e.buffMove || 1), spec.accel || 3);
    this._turnToward(e, Math.atan2(-dx, -dz), 3.6, dt);

    // squat leg shuffle + bloated breathing sway
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (2.8 + hsp * 2.0);
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI * 0.5 : 0);
      leg.rotation.x = Math.sin(ph) * 0.42 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.035 * moveK;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.03 * moveK;
    e.tilt.rotation.x = Math.sin(this.time * 1.7 + e.phase) * 0.02;

    const broodPulse = 0.5 + 0.5 * Math.sin(this.time * 3.4 + e.phase);
    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(0.55, 1.0, 0.3);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.05 + broodPulse * 0.18;
    e.eyeMat.emissiveIntensity = 3.0 + broodPulse * 1.6 + e.flash * 4 + Math.sin(this.time * 6 + e.phase) * 0.4;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.62 + broodPulse * 0.2 + e.flash * 0.22;
      e.eyeGlow.scale.setScalar(0.7 + broodPulse * 0.12 + e.flash * 0.25);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.3 + broodPulse * 0.22 + Math.sin(this.time * 8 + e.phase) * 0.06 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.85 + broodPulse * 0.25);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw + (e.stuckT > 0.5 ? Math.sin(this.time * 7) * 0.06 : 0);
  }

  _updateLeaper(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;

    if (e.leapState === 'windup') {
      e.leapT += dt;
      e.leapCooldown = Math.max(0, e.leapCooldown - dt);
      this._turnToward(e, Math.atan2(-(px - e.pos.x), -(pz - e.pos.z)), 12, dt);
      this._moveGround(e, dt, 0, 0, (spec.accel || 12) * 2.2);
      if (e.leapT >= LEAPER_WINDUP_TIME) {
        e.leapT = 0;
        if (playing) this._leaperLaunch(e, px, pz);
        else {
          e.leapState = 'stalk';
          e.leapCooldown = 0.8;
        }
      }
      this._animateLeaper(e, dt);
      return;
    }
    if (e.leapState === 'air') {
      this._updateLeaperAir(e, dt, playing, px, py, pz);
      return;
    }

    // stalk: fast A* chase, sidestepping when a chokepoint blocks the route
    e.leapState = 'stalk';
    e.leapCooldown = Math.max(0, e.leapCooldown - dt);
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    this._navSteer(e, px, pz, dt);
    let mx;
    let mz;
    if (!_navOut.clear) {
      const gx = _navOut.x - e.pos.x;
      const gz = _navOut.z - e.pos.z;
      const gl = Math.hypot(gx, gz) || 1;
      mx = gx / gl;
      mz = gz / gl;
    } else {
      mx = dirX;
      mz = dirZ;
    }
    if (e.stuckT > 0.25 && !_navOut.hasPath) {
      const side = e.strafeDir;
      const bx = mx;
      mx = mx * 0.5 - mz * side * 0.86;
      mz = mz * 0.5 + bx * side * 0.86;
      const l = Math.hypot(mx, mz) || 1;
      mx /= l;
      mz /= l;
    }
    this._moveGround(e, dt, mx * spec.speed * (e.buffMove || 1), mz * spec.speed * (e.buffMove || 1), spec.accel || 12);
    this._turnToward(e, Math.atan2(-dirX, -dirZ), 8, dt);

    const gyHere = world.groundHeightAt(e.pos.x, e.pos.z);
    const floorGap = Math.abs(py - gyHere);
    if (
      playing &&
      e.leapCooldown <= 0 &&
      dist <= (spec.leapRange || 18) &&
      dist > 1.4 &&
      floorGap < 5.0
    ) {
      e.leapState = 'windup';
      e.leapT = 0;
      e.fireFlash = 1;
      if (this.audio.rammerCharge) this.audio.rammerCharge(LEAPER_WINDUP_TIME);
    }
    this._animateLeaper(e, dt);
  }

  _leaperLaunch(e, px, pz) {
    const spec = e.spec;
    const world = this.world;
    const target = this._aggroTarget(e);
    const player = this.player;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    // flight time scales with leap distance, then horizontal velocity carries
    // the leaper to the player's predicted position in T seconds; the clearance
    // floor keeps the apex above a 2.4 m barricade cell on short hops too.
    const T = Math.max(
      clamp(dist / (spec.leapSpeed || 10.5), LEAPER_FLIGHT_MIN, LEAPER_FLIGHT_MAX),
      LEAPER_CLEAR_FLIGHT,
    );
    const leadVx = target ? 0 : player.vel.x;
    const leadVz = target ? 0 : player.vel.z;
    const tx = clamp(px + leadVx * T, -62, 62);
    const tz = clamp(pz + leadVz * T, world.zMin + 4, world.zMax - 4);
    // ballistic arc: vy returns to launch height at T and clears low barricades
    e.vel.set((tx - e.pos.x) / T, 0.5 * LEAPER_GRAVITY * T, (tz - e.pos.z) / T);
    e.pos.y += LEAPER_LAUNCH_LIFT;
    e.leapState = 'air';
    e.leapT = 0;
    e.fireFlash = 1;
  }

  _updateLeaperAir(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const hitR = spec.radius * 0.45;
    e.leapT += dt;
    const speed = e.vel.length();
    const steps = Math.max(1, Math.min(14, Math.ceil((speed * dt) / NAV_SUBSTEP)));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      e.vel.y -= LEAPER_GRAVITY * sdt;
      const nx = e.pos.x + e.vel.x * sdt;
      const ny = e.pos.y + e.vel.y * sdt;
      const nz = e.pos.z + e.vel.z * sdt;
      // arena bounds: burst at the edge instead of leaving the map
      if (Math.abs(nx) > 63 || nz < world.zMin + 3 || nz > world.zMax - 3 || ny > 34) {
        this._leaperDetonate(e, px, py, pz);
        return;
      }
      const gyN = world.groundHeightAt(nx, nz);
      if (ny <= gyN + spec.centerH) {
        e.pos.set(nx, gyN + spec.centerH, nz);
        const pl = this.player.pos;
        const distChest = Math.hypot(pl.x - nx, pl.y + 1.0 - e.pos.y, pl.z - nz);
        const nearEnt = this._deployableOverlap(nx, e.pos.y, nz, spec.meleeRadius);
        if (distChest <= spec.meleeRadius + 0.6 || nearEnt) {
          this._leaperDetonate(e, px, py, pz, nearEnt);
          return;
        }
        // clean landing away from the player: settle and ready the next leap
        e.vel.set(0, 0, 0);
        e.leapState = 'stalk';
        e.leapT = 0;
        e.leapCooldown = spec.leapCooldown || 2.4;
        e.fireFlash = 0.4;
        this._settleGround(e, dt);
        this._animateLeaper(e, dt);
        return;
      }
      // midair obstacle contact crashes the leap
      _v1.set(nx, ny, nz);
      if (
        world.sphereHit(_v1, hitR) ||
        world.carHit(_v1, hitR) ||
        world.barrelHit(_v1, hitR * 0.8)
      ) {
        e.pos.set(nx, ny, nz);
        this._leaperDetonate(e, px, py, pz);
        return;
      }
      // direct midair strike on the player or a deployable
      if (playing) {
        const pl = this.player.pos;
        if (Math.hypot(pl.x - nx, pl.y + 1.0 - ny, pl.z - nz) <= spec.meleeRadius + 0.6) {
          e.pos.set(nx, ny, nz);
          this._leaperDetonate(e, px, py, pz);
          return;
        }
      }
      const midEnt = this._deployableOverlap(nx, ny, nz, spec.radius + 0.5);
      if (midEnt) {
        e.pos.set(nx, ny, nz);
        this._leaperDetonate(e, px, py, pz, midEnt);
        return;
      }
      e.pos.set(nx, ny, nz);
      if (e.leapT > 2.4) {
        this._leaperDetonate(e, px, py, pz);
        return;
      }
    }
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    if (hsp > 0.4) this._turnToward(e, Math.atan2(-e.vel.x, -e.vel.z), 12, dt);
    this._animateLeaper(e, dt);
  }

  /** Leaper impact: detonates for melee/blocks, hurts the player only when near. */
  _leaperDetonate(e, px, py, pz, hitEntity = null) {
    if (!e.alive) return;
    const spec = e.spec;
    const pos = e.pos.clone();
    const pl = this.player.pos;
    const distChest = Math.hypot(pl.x - pos.x, pl.y + 1.0 - pos.y, pl.z - pos.z);
    const direct = distChest <= spec.meleeRadius + 0.6;
    e.alive = false;
    e.root.visible = false;
    if (hitEntity && hitEntity.alive) this._damageDeployable(hitEntity, spec.meleeDamage, e, pos);
    this._damageDeployablesArea(pos, spec.meleeRadius, spec.meleeDamage, e);
    this.fx.debris.enemyBurst(pos, 0.8);
    if (this.audio.rammerImpact) this.audio.rammerImpact(direct ? 0.82 : 0.68);
    if (direct && this.game.state === 'playing' && this.game.hurtPlayer) {
      this.game.hurtPlayer(spec.meleeDamage, e.pos, spec.meleeKnockback, 0.6);
    }
    if (this.game.enemyExplode) {
      this.game.enemyExplode(pos, {
        radius: spec.meleeRadius,
        blockDamage: spec.meleeBlockDamage,
        playerDamage: 0,
        death: false,
        color: spec.color,
      });
    }
  }

  _animateLeaper(e, dt) {
    const spec = e.spec;
    const air = e.leapState === 'air';
    const windup = e.leapState === 'windup' ? clamp(e.leapT / LEAPER_WINDUP_TIME, 0, 1) : 0;
    const crouch = windup > 0 ? Math.sin(windup * Math.PI * 0.5) : 0;
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = air ? 0 : clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    if (!air) e.walkPhase += dt * (8.5 + hsp * 2.2);
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const hind = !!leg.userData.hind;
      let target = Math.sin(e.walkPhase + (i % 2 === 0 ? 0 : Math.PI)) * 0.55 * moveK;
      if (air) target = hind ? 0.85 : -0.65;
      else if (windup > 0) target = lerp(target, hind ? 0.7 : -0.55, crouch);
      leg.rotation.x += (target - leg.rotation.x) * (1 - Math.exp(-14 * dt));
    }

    const k = 1 - Math.exp(-9 * dt);
    if (air) {
      const pitchT = clamp(Math.atan2(e.vel.y, Math.max(1.0, hsp)) * 0.5, -0.5, 0.5);
      e.tilt.rotation.x += (pitchT - e.tilt.rotation.x) * k;
      e.tilt.rotation.z += (0 - e.tilt.rotation.z) * k;
      e.tilt.position.y += (0 - e.tilt.position.y) * k;
    } else {
      const bobT = windup > 0 ? -0.14 * crouch : Math.sin(e.walkPhase * 2) * 0.02 * moveK;
      const pitchT = windup > 0 ? -0.18 * crouch : -0.03 * moveK;
      e.tilt.position.y += (bobT - e.tilt.position.y) * k;
      e.tilt.rotation.x += (pitchT - e.tilt.rotation.x) * k;
      e.tilt.rotation.z += (Math.sin(e.walkPhase) * 0.04 * moveK - e.tilt.rotation.z) * k;
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 7);
    e.accentMat.emissive.setRGB(1.0, 0.46, 0.18);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06 + windup * 1.5 + (air ? 0.25 : 0);
    e.eyeMat.emissiveIntensity = 3.2 + windup * 10 + e.fireFlash * 6 + Math.sin(this.time * 9 + e.phase) * (0.5 + windup);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.68 + windup * 0.3 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.62 + windup * 0.6 + e.fireFlash * 0.25);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.3 + Math.sin(this.time * 10 + e.phase) * 0.07 + windup * 0.3 + (air ? 0.2 : 0) + e.flash * 0.2;
      e.engineGlow.scale.setScalar(0.7 + windup * 0.3 + (air ? 0.25 : 0));
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _updateTesla(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    let rad = e.prefDist;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (!playing) rad *= 1.6;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.9, 3.0, 26);

    // charge -> instant zap (never spawns projectile orbs)
    const charging = e.chargeT > 0;
    if (charging) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 0.8;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._teslaZap(e, playing, px, py, pz);
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        }
      }
    } else if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const d3 = Math.hypot(px - e.pos.x, py + 1.0 - e.pos.y, pz - e.pos.z);
        if (d3 <= (spec.zapRange || 20) + 0.5 && d3 > 1.0) {
          e.chargeT = TESLA_CHARGE_TIME;
          e.chargeTMax = e.chargeT;
          e.fireFlash = 1;
          if (this.audio.lancerCharge) this.audio.lancerCharge(TESLA_CHARGE_TIME);
        } else {
          e.fireTimer = 0.45;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || TESLA_CHARGE_TIME), 0, 1) : 0;

    // air movement mirrors the other orbit drones with banking
    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.35 : 1;
    const moveScale = charging ? 0.25 : 1;
    const spd = spec.speed * ease * moveScale * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 2.8, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-6 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.14;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(0.28, 0.78, 1.0);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + chargeK * 1.4;
    e.eyeMat.emissiveIntensity = 3.4 + chargeK * 12 + e.fireFlash * 10 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.68 + chargeK * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.9 + chargeK * 0.55 + e.fireFlash * 0.35);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.34 + Math.sin(this.time * 9 + e.phase) * 0.08 + chargeK * 0.2 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.1 + chargeK * 0.25);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Instant tesla zap: line-check toward the target, hurt/explode at the first hit. */
  _teslaZap(e, playing, px, py, pz) {
    if (!playing) return;
    const spec = e.spec;
    const world = this.world;
    const target = this._aggroTarget(e);
    const ox = e.pos.x;
    const oy = e.pos.y;
    const oz = e.pos.z;
    let tcx;
    let tcy;
    let tcz;
    if (target) {
      tcx = target.pos.x;
      tcy = target.pos.y;
      tcz = target.pos.z;
    } else {
      const pl = this.player.pos;
      tcx = pl.x;
      tcy = pl.y + 1.0;
      tcz = pl.z;
    }
    const dx = tcx - ox;
    const dy = tcy - oy;
    const dz = tcz - oz;
    const dist = Math.hypot(dx, dy, dz);
    const maxR = spec.zapRange || 20;
    if (dist > maxR + 0.5 || dist < 0.001) return;

    let hitX = tcx;
    let hitY = tcy;
    let hitZ = tcz;
    let blocked = false;
    const steps = Math.max(1, Math.ceil(dist / TESLA_ZAP_STEP));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      const gy = world.groundHeightAt(x, z);
      _v1.set(x, y, z);
      const hitBlock = world.sphereHit(_v1, 0.16);
      const lowBlocked =
        y < CELL * 1.1 &&
        !!world.isNavBlockedCell &&
        world.isNavBlockedCell(Math.round(x / CELL), Math.round(z / CELL));
      if (hitBlock || lowBlocked || y <= gy + 0.12) {
        hitX = x;
        hitY = y <= gy + 0.12 ? gy + 0.08 : y;
        hitZ = z;
        blocked = true;
        break;
      }
    }

    const targetHit = !blocked;
    const targetPoint = new THREE.Vector3(hitX, hitY, hitZ);
    e.fireFlash = 1;
    this._spawnTeslaBeam(ox, oy, oz, hitX, hitY, hitZ);
    if (this.fx.impactSparks) this.fx.impactSparks(targetPoint, '#7fe8ff', 1.1);
    if (targetHit) {
      if (target) {
        this._damageDeployable(target, spec.zapDamage, e, targetPoint);
      } else if (this.game.hurtPlayer) {
        this.game.hurtPlayer(spec.zapDamage, e.pos, 4, 0.55);
      }
    }
    this._damageDeployablesArea(targetPoint, spec.shotRadius ?? 2.2, spec.zapDamage ?? 10, e);
    if (this.game.enemyExplode) {
      this.game.enemyExplode(targetPoint.clone(), {
        radius: spec.shotRadius,
        blockDamage: spec.shotBlockDamage,
        playerDamage: targetHit && !target ? spec.directPlayerDamage : 0,
        death: false,
        color: spec.color,
      });
    }
  }

  // =========================================================================
  // Overseer buffs, rocketeer, shrieker (new late-run units)
  // =========================================================================

  /** Per-frame support aura: mark enemies near the nearest alive overseer buffed. */
  _applyOverseerBuffs(playing) {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      e.buffMove = 1;
      e.buffFire = 1;
      e.buffedBy = null;
      e.buffTargetCount = 0;
    }
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      let best = null;
      let bestD = Infinity;
      for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (!o.alive || o === e || !o.spec.overseer) continue;
        const r = o.spec.buffRadius || 14;
        const dx = e.pos.x - o.pos.x;
        const dy = e.pos.y - o.pos.y;
        const dz = e.pos.z - o.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 <= r * r && d2 < bestD) {
          bestD = d2;
          best = o;
        }
      }
      if (best) {
        e.buffedBy = best;
        e.buffMove = best.spec.buffSpeed || 1.28;
        e.buffFire = best.spec.buffFireRate || 0.78;
        if (best.buffTargets && best.buffTargetCount < OVERSEER_TETHER_MAX) {
          best.buffTargets[best.buffTargetCount] = e;
          best.buffTargetCount++;
        }
      }
    }
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (!o.alive || !o.spec.overseer) continue;
      const hasTargets = o.buffTargetCount > 0;
      if (playing && hasTargets && !o.buffing && this.audio.overseerBuff) this.audio.overseerBuff();
      o.buffing = playing && hasTargets;
    }
  }

  _updateRocketeer(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const charging = e.chargeT > 0;

    // prefer stand-off range 18: advance on A*, back away inside 10, strafe between
    let mx = 0;
    let mz = 0;
    if (!charging) {
      let goalX = 0;
      let goalZ = 0;
      let wantMove = false;
      if (dist < ROCKETEER_MIN_RANGE) {
        goalX = clamp(e.pos.x - dirX * 12, -60, 60);
        goalZ = clamp(e.pos.z - dirZ * 12, world.zMin + 5, world.zMax - 5);
        wantMove = true;
      } else if (dist > e.prefDist * 1.08) {
        goalX = px;
        goalZ = pz;
        wantMove = true;
      }
      if (wantMove) {
        this._navSteer(e, goalX, goalZ, dt);
        if (!_navOut.clear) {
          const gx = _navOut.x - e.pos.x;
          const gz = _navOut.z - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
          if (!_navOut.hasPath && e.stuckT > 0.35) {
            const side = e.strafeDir;
            const bx = mx;
            mx = mx * 0.5 - mz * side * 0.86;
            mz = mz * 0.5 + bx * side * 0.86;
            const l = Math.hypot(mx, mz) || 1;
            mx /= l;
            mz /= l;
          }
        } else {
          const gx = goalX - e.pos.x;
          const gz = goalZ - e.pos.z;
          const gl = Math.hypot(gx, gz) || 1;
          mx = gx / gl;
          mz = gz / gl;
        }
      } else {
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = this._rr(1.6, 3.2);
          if (this.rand() > 0.6) e.strafeDir *= -1;
        }
        mx = -dirZ * e.strafeDir;
        mz = dirX * e.strafeDir;
      }
    }
    const moveScale = charging ? 0.2 : 1;
    const buff = e.buffMove || 1;
    this._moveGround(e, dt, mx * spec.speed * moveScale * buff, mz * spec.speed * moveScale * buff, spec.accel || 6);
    this._turnToward(e, Math.atan2(-dx, -dz), 3.8, dt);

    // tube glow windup -> shoulder rocket launch
    if (e.chargeT > 0) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 1.0;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._fireRocket(e, px, py, pz);
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        }
      }
    } else if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const d3 = Math.hypot(px - e.pos.x, py + 1.0 - e.pos.y, pz - e.pos.z);
        if (this.game.state === 'playing' && d3 < ROCKETEER_MAX_RANGE && d3 > 4) {
          e.chargeT = ROCKETEER_WINDUP_TIME;
          e.chargeTMax = e.chargeT;
          e.fireFlash = 1;
          if (this.audio.rocketeerCharge) this.audio.rocketeerCharge(e.chargeT);
          else if (this.audio.lancerCharge) this.audio.lancerCharge(e.chargeT);
        } else {
          e.fireTimer = 0.5;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || ROCKETEER_WINDUP_TIME), 0, 1) : 0;

    // heavy walk cycle
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (3.4 + hsp * 2.1);
    for (let i = 0; i < e.legs.length; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI);
      leg.rotation.x = Math.sin(ph) * 0.46 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.03 * moveK - chargeK * 0.03;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.025 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.42, 0.14);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06 + chargeK * 1.3;
    e.eyeMat.emissiveIntensity = 3.2 + chargeK * 11 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.7 + chargeK * 0.26 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.64 + chargeK * 0.45 + e.fireFlash * 0.35);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = 0.14 + chargeK * 0.72 + e.fireFlash * 0.85;
      e.muzzleGlow.scale.setScalar(0.55 + chargeK * 0.95 + e.fireFlash * 1.35);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.3 + Math.sin(this.time * 8 + e.phase) * 0.07 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.72 + chargeK * 0.2);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw + (e.stuckT > 0.5 ? Math.sin(this.time * 7) * 0.06 : 0);
  }

  _updateShrieker(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    const charging = e.chargeT > 0;
    const pulseR = spec.pulseRadius || 6.2;
    // orbit at stand-off range, then close in to sonic-pulse range as the cooldown matures
    const approaching = playing && (charging || e.fireTimer <= 1.4);
    const orbitR = approaching ? Math.min(e.prefDist, Math.max(2.8, pulseR - 1.6)) : e.prefDist;
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    let rad = orbitR;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (!playing) rad *= 1.6;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.15, 3.0, 26);

    if (charging) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 0.9;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._shriekerPulse(e, playing, px, py, pz);
          e.fireTimer = spec.pulseCooldown || 3.2;
        }
      }
    } else if (playing) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const dyp = py + 1.0 - e.pos.y;
        if (this.game.state === 'playing' && distP <= pulseR + 2 && Math.abs(dyp) < 8) {
          e.chargeT = spec.pulseCharge || 0.8;
          e.chargeTMax = e.chargeT;
          e.fireFlash = 1;
          if (this.audio.shriekerCharge) this.audio.shriekerCharge(e.chargeT);
          else if (this.audio.bulwarkCharge) this.audio.bulwarkCharge(e.chargeT);
        } else {
          e.fireTimer = 0.4;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || (spec.pulseCharge || 0.8)), 0, 1) : 0;

    // air movement mirrors the other orbit drones with banking
    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.35 : 1;
    const moveScale = charging ? 0.7 : 1;
    const spd = spec.speed * ease * moveScale * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 2.8, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-6 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.14;

    // expanding magenta sonic rings while charging / just after the pulse
    if (e.pulseRing) {
      const showPulse = e.fireFlash > 0.02;
      const visible = chargeK > 0 || showPulse;
      e.pulseRing.visible = visible;
      if (visible) {
        const base = pulseR / (spec.scale || 1);
        e.pulseRingMat.opacity = chargeK > 0 ? 0.24 + chargeK * 0.62 + Math.sin(this.time * 24) * 0.07 : e.fireFlash * 0.65;
        const rings = e.pulseRing.children;
        for (let i = 0; i < rings.length; i++) {
          const phase = (this.time * 1.3 + i * 0.33) % 1;
          const k = chargeK > 0 ? clamp(chargeK * 0.62 + phase * 0.34, 0, 1) : clamp(1 - e.fireFlash, 0, 1);
          rings[i].scale.setScalar(base * (0.2 + k * 0.95));
        }
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 5.0);
    e.accentMat.emissive.setRGB(1.0, 0.31, 0.85);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + chargeK * 1.4;
    e.eyeMat.emissiveIntensity = 3.3 + chargeK * 12 + e.fireFlash * 8 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.68 + chargeK * 0.28 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.68 + chargeK * 0.6 + e.fireFlash * 0.35);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = 0.18 + chargeK * 0.75 + e.fireFlash * 0.9;
      e.muzzleGlow.scale.setScalar(0.6 + chargeK * 0.9 + e.fireFlash * 1.3);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.32 + Math.sin(this.time * 9 + e.phase) * 0.08 + chargeK * 0.2 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.0 + chargeK * 0.25);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  /** Shrieker sonic pulse: short-range hurt + block blast, no projectiles. */
  _shriekerPulse(e, playing, px, py, pz) {
    const spec = e.spec;
    const radius = spec.pulseRadius || 6.2;
    e.fireFlash = 1;
    if (playing && this.game.state === 'playing') {
      const pl = this.player.pos;
      if (Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= radius + 0.8 && Math.abs(pl.y + 1.0 - e.pos.y) < 6) {
        if (this.game.hurtPlayer) this.game.hurtPlayer(spec.pulseDamage || 16, e.pos, spec.pulseKnockback || 8, 0.6);
      }
    }
    this._damageDeployablesArea(e.pos, radius, spec.pulseDamage || 16, e);
    if (this.fx.impactSparks) {
      _v2.copy(e.pos);
      this.fx.impactSparks(_v2, '#ff4fd8', 1.6);
    }
    if (this.audio.shriekerPulse) this.audio.shriekerPulse();
    else if (this.audio.bulwarkPulse) this.audio.bulwarkPulse();
    else if (this.audio.rammerImpact) this.audio.rammerImpact(0.7);
    if (this.game.enemyExplode) {
      this.game.enemyExplode(e.pos.clone(), {
        radius,
        blockDamage: spec.pulseBlockDamage ?? 125,
        playerDamage: 0,
        death: false,
        color: spec.projectileColor,
      });
    }
  }

  _updateOverseer(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    let rad = e.prefDist;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (!playing) rad *= 1.6;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.9, 4.0, 27);

    // windup -> double-shot burst of purple projectiles
    if (e.burstLeft > 0) {
      if (!playing) {
        e.burstLeft = 0;
      } else {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          this._fire(e);
          e.burstLeft--;
          e.burstT = OVERSEER_BURST_GAP;
        }
      }
    }
    if (e.chargeT > 0) {
      if (!playing) {
        e.chargeT = 0;
        e.fireTimer = 1.0;
      } else {
        e.chargeT -= dt;
        if (e.chargeT <= 0) {
          e.chargeT = 0;
          this._fire(e);
          e.burstLeft = 1;
          e.burstT = OVERSEER_BURST_GAP;
          e.fireTimer = this._rr(spec.fireMin, spec.fireMax);
        }
      }
    } else if (playing && e.burstLeft <= 0) {
      e.fireTimer -= dt / (e.buffFire || 1);
      if (e.fireTimer <= 0) {
        const d3 = Math.hypot(px - e.pos.x, py + 1.0 - e.pos.y, pz - e.pos.z);
        if (d3 < OVERSEER_MAX_RANGE && d3 > 4) {
          e.chargeT = OVERSEER_WINDUP_TIME;
          e.chargeTMax = e.chargeT;
          e.fireFlash = 1;
        } else {
          e.fireTimer = 0.5;
        }
      }
    }
    const chargeK = e.chargeT > 0 ? clamp(1 - e.chargeT / Math.max(0.01, e.chargeTMax || OVERSEER_WINDUP_TIME), 0, 1) : 0;

    const ddx = tx - e.pos.x;
    const ddy = ty - e.pos.y;
    const ddz = tz - e.pos.z;
    const d = Math.hypot(ddx, ddy, ddz);
    const ease = distP > 58 ? 1.35 : 1;
    const moveScale = e.chargeT > 0 ? 0.35 : 1;
    const spd = spec.speed * ease * moveScale * (e.buffMove || 1) * Math.min(1, d / 3.5 + 0.18);
    this._airMove(e, tx, ty, tz, spd, 1.9, dt, 64, 2.8, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-5 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.15;

    // translucent purple aura ring on the ground sized to buffRadius
    if (e.pulseRing && e.pulseRingMat) {
      const s = spec.scale || 1;
      const gy = world.groundHeightAt(e.pos.x, e.pos.z);
      const active = e.buffTargetCount > 0;
      e.pulseRing.position.y = (gy + 0.14 - e.pos.y) / s;
      e.pulseRing.scale.setScalar((spec.buffRadius || 14) / s);
      e.pulseRing.visible = true;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.4 + e.phase);
      e.pulseRingMat.opacity = 0.1 + pulse * 0.09 + (active ? 0.08 : 0);
    }

    // thin additive purple tethers to up to 5 buffed allies (pooled meshes)
    const targets = e.buffTargets;
    const tGroup = e.tetherGroup;
    const beams = e.tetherBeams;
    if (tGroup && beams) {
      const count = targets ? Math.min(e.buffTargetCount, beams.length) : 0;
      tGroup.visible = count > 0;
      if (e.tetherMat) e.tetherMat.opacity = 0.34 + 0.12 * Math.sin(this.time * 8 + e.phase);
      for (let i = 0; i < beams.length; i++) {
        const beam = beams[i];
        if (i >= count) {
          beam.visible = false;
          continue;
        }
        const target = targets[i];
        if (!target || !target.alive) {
          beam.visible = false;
          continue;
        }
        const ax = e.pos.x;
        const ay = e.pos.y;
        const az = e.pos.z;
        const bx = target.pos.x;
        const by = target.pos.y;
        const bz = target.pos.z;
        const bdx = bx - ax;
        const bdy = by - ay;
        const bdz = bz - az;
        const len = Math.hypot(bdx, bdy, bdz) || 0.01;
        beam.visible = true;
        beam.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
        _v1.set(bdx / len, bdy / len, bdz / len);
        beam.quaternion.setFromUnitVectors(_UP, _v1);
        const thick = 0.03 + 0.012 * Math.sin(this.time * 10 + i * 1.7 + e.phase);
        beam.scale.set(thick, len, thick);
      }
    }

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    const buffActive = e.buffTargetCount > 0;
    e.accentMat.emissive.setRGB(0.62, 0.46, 1.0);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.08 + chargeK * 1.3 + (buffActive ? 0.28 : 0);
    e.eyeMat.emissiveIntensity = 3.3 + chargeK * 11 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.7 + chargeK * 0.24 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.88 + chargeK * 0.5 + e.fireFlash * 0.35);
    }
    if (e.muzzleGlow) {
      e.muzzleGlow.material.opacity = 0.18 + chargeK * 0.62 + e.fireFlash * 0.8;
      e.muzzleGlow.scale.setScalar(0.9 + chargeK * 0.8 + e.fireFlash * 1.2);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.32 + Math.sin(this.time * 9 + e.phase) * 0.08 + chargeK * 0.2 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.15 + chargeK * 0.2);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _ensureBeamPool() {
    if (this._beamPool) return this._beamPool;
    const group = new THREE.Group();
    group.name = 'tesla-beams';
    this.group.add(group);
    const pool = [];
    for (let i = 0; i < TESLA_BEAM_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9df4ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const meshes = [];
      for (let s = 0; s < TESLA_BEAM_SEGMENTS; s++) {
        const m = new THREE.Mesh(this.lineGeo, mat);
        m.visible = false;
        m.frustumCulled = false;
        m.renderOrder = 6;
        group.add(m);
        meshes.push(m);
      }
      pool.push({ mat, meshes, life: 0, active: false });
    }
    this._beamGroup = group;
    this._beamPool = pool;
    return pool;
  }

  _disposeBeams() {
    // Field-teardown hook also used by checkpoint respawn: clear lingering
    // mines and shield rings along with the tesla beam pool.
    this.clearMines();
    this._hideShieldRings();
    if (this._beamGroup) this.group.remove(this._beamGroup);
    if (this._beamPool) {
      for (let i = 0; i < this._beamPool.length; i++) this._beamPool[i].mat.dispose();
    }
    this._beamGroup = null;
    this._beamPool = null;
  }

  /** Fire a jagged 3-segment cyan lightning beam from a reused pool slot. */
  _spawnTeslaBeam(ax, ay, az, bx, by, bz) {
    const pool = this._ensureBeamPool();
    let beam = null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        beam = pool[i];
        break;
      }
    }
    if (!beam) {
      let oldest = Infinity;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].life < oldest) {
          oldest = pool[i].life;
          beam = pool[i];
        }
      }
    }
    if (!beam) return;
    beam.life = TESLA_BEAM_LIFE;
    beam.active = true;
    beam.mat.opacity = 0.95;

    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const amp = clamp(len * 0.07, 0.25, 0.85);
    const j1x = ax + dx * 0.33 + this._rr(-amp, amp);
    const j1y = ay + dy * 0.33 + this._rr(-amp * 0.7, amp * 0.7);
    const j1z = az + dz * 0.33 + this._rr(-amp, amp);
    const j2x = ax + dx * 0.67 + this._rr(-amp, amp);
    const j2y = ay + dy * 0.67 + this._rr(-amp * 0.7, amp * 0.7);
    const j2z = az + dz * 0.67 + this._rr(-amp, amp);

    // three chained segments: start -> j1 -> j2 -> end
    for (let s = 0; s < TESLA_BEAM_SEGMENTS; s++) {
      const m = beam.meshes[s];
      let x0;
      let y0;
      let z0;
      let x1;
      let y1;
      let z1;
      if (s === 0) {
        x0 = ax;
        y0 = ay;
        z0 = az;
        x1 = j1x;
        y1 = j1y;
        z1 = j1z;
      } else if (s === 1) {
        x0 = j1x;
        y0 = j1y;
        z0 = j1z;
        x1 = j2x;
        y1 = j2y;
        z1 = j2z;
      } else {
        x0 = j2x;
        y0 = j2y;
        z0 = j2z;
        x1 = bx;
        y1 = by;
        z1 = bz;
      }
      const sx = x1 - x0;
      const sy = y1 - y0;
      const sz = z1 - z0;
      const sl = Math.hypot(sx, sy, sz) || 0.001;
      m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      _v1.set(sx / sl, sy / sl, sz / sl);
      m.quaternion.setFromUnitVectors(_UP, _v1);
      m.scale.set(TESLA_BEAM_THICK, sl, TESLA_BEAM_THICK);
      m.visible = true;
    }
  }

  _updateBeams(dt) {
    const pool = this._beamPool;
    if (!pool) return;
    for (let i = 0; i < pool.length; i++) {
      const b = pool[i];
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.life = 0;
        for (let s = 0; s < b.meshes.length; s++) b.meshes[s].visible = false;
        continue;
      }
      const k = clamp(b.life / TESLA_BEAM_LIFE, 0, 1);
      const flicker = 0.72 + 0.28 * Math.abs(Math.sin(this.time * 67 + i * 1.9));
      b.mat.opacity = k * flicker;
      const w = 0.9 + 0.35 * Math.sin(this.time * 53 + i);
      for (let s = 0; s < b.meshes.length; s++) {
        const m = b.meshes[s];
        m.scale.x = TESLA_BEAM_THICK * w;
        m.scale.z = TESLA_BEAM_THICK * w;
      }
    }
  }

  // =========================================================================
  // Ground navigation (grid A* + direct-line steering)
  // =========================================================================

  _navInit() {
    if (this._nav) return this._nav;
    const cMin = Math.ceil(-63 / CELL);
    const cMax = Math.floor(63 / CELL);
    const zMinCell = Math.ceil((this.world.zMin + 3) / CELL);
    const zMaxCell = Math.floor((this.world.zMax - 3) / CELL);
    const cols = cMax - cMin + 1;
    const rows = zMaxCell - zMinCell + 1;
    const n = cols * rows;
    this._nav = {
      cMin,
      cMax,
      zMinCell,
      zMaxCell,
      cols,
      rows,
      seq: 0,
      stamp: new Int32Array(n),
      closedStamp: new Int32Array(n),
      parent: new Int32Array(n),
      g: new Float32Array(n),
      blockStamp: new Int32Array(n),
      blockVal: new Uint8Array(n),
      openNodes: new Int32Array(1024),
      openF: new Float32Array(1024),
      heapSize: 0,
    };
    return this._nav;
  }

  _navIdx(nav, c, iz) {
    return (iz - nav.zMinCell) * nav.cols + (c - nav.cMin);
  }

  _navBlockedCell(c, iz) {
    const world = this.world;
    if (world.isNavBlockedCell) return !!world.isNavBlockedCell(c, iz);
    const blocks = world.blocks;
    if (!blocks) return false;
    return (
      blocks.has(`${c},0,${iz}`) ||
      blocks.has(`${c},1,${iz}`) ||
      blocks.has(`${c},2,${iz}`)
    );
  }

  _navBlockedAt(nav, c, iz, idx) {
    if (nav.blockStamp[idx] === nav.seq) return nav.blockVal[idx] === 1;
    const b = this._navBlockedCell(c, iz);
    nav.blockStamp[idx] = nav.seq;
    nav.blockVal[idx] = b ? 1 : 0;
    return b;
  }

  _navNearestFree(nav, c, iz, maxR) {
    for (let r = 1; r <= maxR; r++) {
      let best = null;
      let bestD = Infinity;
      for (let dc = -r; dc <= r; dc++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dc), Math.abs(dz)) !== r) continue;
          const nc = c + dc;
          const niz = iz + dz;
          if (nc < nav.cMin || nc > nav.cMax || niz < nav.zMinCell || niz > nav.zMaxCell) continue;
          const idx = this._navIdx(nav, nc, niz);
          if (this._navBlockedAt(nav, nc, niz, idx)) continue;
          const d = dc * dc + dz * dz;
          if (d < bestD) {
            bestD = d;
            best = { c: nc, iz: niz };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  _navHeuristic(c, iz, gc, giz) {
    const dx = Math.abs(c - gc);
    const dz = Math.abs(iz - giz);
    const mn = dx < dz ? dx : dz;
    return dx + dz + (Math.SQRT2 - 2) * mn;
  }

  _navHeapPush(nav, node, f) {
    if (nav.heapSize >= nav.openNodes.length) {
      const cap = nav.openNodes.length * 2;
      const nn = new Int32Array(cap);
      nn.set(nav.openNodes);
      const nf = new Float32Array(cap);
      nf.set(nav.openF);
      nav.openNodes = nn;
      nav.openF = nf;
    }
    let i = nav.heapSize++;
    nav.openNodes[i] = node;
    nav.openF[i] = f;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (nav.openF[p] <= nav.openF[i]) break;
      const tn = nav.openNodes[p];
      const tf = nav.openF[p];
      nav.openNodes[p] = nav.openNodes[i];
      nav.openF[p] = nav.openF[i];
      nav.openNodes[i] = tn;
      nav.openF[i] = tf;
      i = p;
    }
  }

  _navHeapPop(nav) {
    const top = nav.openNodes[0];
    const last = --nav.heapSize;
    if (last > 0) {
      nav.openNodes[0] = nav.openNodes[last];
      nav.openF[0] = nav.openF[last];
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < last && nav.openF[l] < nav.openF[m]) m = l;
        if (r < last && nav.openF[r] < nav.openF[m]) m = r;
        if (m === i) break;
        const tn = nav.openNodes[m];
        const tf = nav.openF[m];
        nav.openNodes[m] = nav.openNodes[i];
        nav.openF[m] = nav.openF[i];
        nav.openNodes[i] = tn;
        nav.openF[i] = tf;
        i = m;
      }
    }
    return top;
  }

  _findNavPath(fromX, fromZ, toX, toZ) {
    const nav = this._navInit();
    nav.seq++;
    if (nav.seq >= 0x7fffffff) {
      nav.stamp.fill(0);
      nav.closedStamp.fill(0);
      nav.blockStamp.fill(0);
      nav.seq = 1;
    }

    let sc = clamp(Math.round(fromX / CELL), nav.cMin, nav.cMax);
    let siz = clamp(Math.round(fromZ / CELL), nav.zMinCell, nav.zMaxCell);
    let gc = clamp(Math.round(toX / CELL), nav.cMin, nav.cMax);
    let giz = clamp(Math.round(toZ / CELL), nav.zMinCell, nav.zMaxCell);
    let goalX = toX;
    let goalZ = toZ;
    const goalBlocked = this._navBlockedAt(nav, gc, giz, this._navIdx(nav, gc, giz));
    if (goalBlocked) {
      const alt = this._navNearestFree(nav, gc, giz, 3);
      if (!alt) return null;
      gc = alt.c;
      giz = alt.iz;
      goalX = gc * CELL;
      goalZ = giz * CELL;
    }
    if (this._navBlockedAt(nav, sc, siz, this._navIdx(nav, sc, siz))) {
      const alt = this._navNearestFree(nav, sc, siz, 2);
      if (!alt) return null;
      sc = alt.c;
      siz = alt.iz;
    }
    if (sc === gc && siz === giz) return [{ x: goalX, z: goalZ }];

    const sIdx = this._navIdx(nav, sc, siz);
    const gIdx = this._navIdx(nav, gc, giz);
    nav.stamp[sIdx] = nav.seq;
    nav.g[sIdx] = 0;
    nav.parent[sIdx] = -1;
    nav.heapSize = 0;
    this._navHeapPush(nav, sIdx, this._navHeuristic(sc, siz, gc, giz));

    let expansions = 0;
    let found = false;
    while (nav.heapSize > 0 && expansions < NAV_MAX_EXPANSIONS) {
      const node = this._navHeapPop(nav);
      if (nav.closedStamp[node] === nav.seq) continue;
      nav.closedStamp[node] = nav.seq;
      expansions++;
      if (node === gIdx) {
        found = true;
        break;
      }
      const ci = node % nav.cols;
      const izi = (node - ci) / nav.cols;
      const c = nav.cMin + ci;
      const iz = nav.zMinCell + izi;
      const gCur = nav.g[node];
      for (let dc = -1; dc <= 1; dc++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dc === 0 && dz === 0) continue;
          const nc = c + dc;
          const niz = iz + dz;
          if (nc < nav.cMin || nc > nav.cMax || niz < nav.zMinCell || niz > nav.zMaxCell) continue;
          const nIdx = this._navIdx(nav, nc, niz);
          if (this._navBlockedAt(nav, nc, niz, nIdx)) continue;
          const diagonal = dc !== 0 && dz !== 0;
          if (diagonal) {
            // no diagonal corner cutting past blocked orthogonal cells
            const idxA = this._navIdx(nav, nc, iz);
            const idxB = this._navIdx(nav, c, niz);
            if (this._navBlockedAt(nav, nc, iz, idxA) || this._navBlockedAt(nav, c, niz, idxB)) continue;
          }
          if (nav.closedStamp[nIdx] === nav.seq) continue;
          const stepG = gCur + (diagonal ? Math.SQRT2 : 1);
          if (nav.stamp[nIdx] !== nav.seq || stepG < nav.g[nIdx]) {
            nav.stamp[nIdx] = nav.seq;
            nav.g[nIdx] = stepG;
            nav.parent[nIdx] = node;
            this._navHeapPush(nav, nIdx, stepG + this._navHeuristic(nc, niz, gc, giz));
          }
        }
      }
    }
    if (!found) return null;

    const chain = [];
    let cur = gIdx;
    let guard = 0;
    while (cur !== -1 && cur !== sIdx && guard++ < 2000) {
      chain.push(cur);
      cur = nav.parent[cur];
    }
    if (cur === -1) return null;
    chain.reverse();
    const truncated = chain.length > NAV_MAX_PATH;
    if (truncated) chain.length = NAV_MAX_PATH;
    const path = new Array(chain.length);
    for (let i = 0; i < chain.length; i++) {
      const node = chain[i];
      const ci = node % nav.cols;
      const izi = (node - ci) / nav.cols;
      let wx = (nav.cMin + ci) * CELL;
      let wz = (nav.zMinCell + izi) * CELL;
      if (i === chain.length - 1 && !truncated) {
        wx = goalX;
        wz = goalZ;
      }
      path[i] = { x: wx, z: wz };
    }
    return path;
  }

  _navDirectClear(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    const steps = Math.max(1, Math.ceil(dist / NAV_DIRECT_STEP));
    const zMin = this.world.zMin + 3;
    const zMax = this.world.zMax - 3;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + dx * t;
      const z = z0 + dz * t;
      if (Math.abs(x) > 63 || z < zMin || z > zMax) return false;
      if (this._navBlockedCell(Math.round(x / CELL), Math.round(z / CELL))) return false;
    }
    return true;
  }

  _navSteer(e, tx, tz, dt) {
    const ex = e.pos.x;
    const ez = e.pos.z;
    if (this._navDirectClear(ex, ez, tx, tz)) {
      e.path = null;
      e.pathIndex = 0;
      e.navBlocked = false;
      e.navGoalX = tx;
      e.navGoalZ = tz;
      _navOut.x = tx;
      _navOut.z = tz;
      _navOut.clear = true;
      _navOut.hasPath = false;
      return true;
    }

    e.navTimer -= dt;
    const goalMoved = Math.hypot(tx - e.navGoalX, tz - e.navGoalZ) > NAV_GOAL_MOVE;
    let path = e.path;
    if (path && path.length === 0) {
      e.path = null;
      path = null;
    }
    if (goalMoved || e.navTimer <= 0) {
      const res = this._findNavPath(ex, ez, tx, tz);
      e.path = res;
      path = res;
      e.pathIndex = 0;
      e.navBlocked = !res;
      e.navGoalX = tx;
      e.navGoalZ = tz;
      e.navTimer = 0.45 + ((e.id * 0.137) % 0.35);
    }

    if (path && path.length) {
      while (e.pathIndex < path.length) {
        const wp = path[e.pathIndex];
        if (Math.hypot(wp.x - ex, wp.z - ez) <= NAV_WAYPOINT_REACH) e.pathIndex++;
        else break;
      }
      if (e.pathIndex < path.length) {
        const wp = path[e.pathIndex];
        _navOut.x = wp.x;
        _navOut.z = wp.z;
        _navOut.clear = false;
        _navOut.hasPath = true;
        return true;
      }
      // exhausted: clear and retry shortly if the direct line is still blocked
      e.path = null;
      e.pathIndex = 0;
      e.navTimer = 0.15;
    }

    _navOut.x = tx;
    _navOut.z = tz;
    _navOut.clear = false;
    _navOut.hasPath = false;
    return false;
  }

  _updateGroundEnemy(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    this._navSteer(e, px, pz, dt);
    let mx = 0;
    let mz = 0;
    if (!_navOut.clear) {
      // route around blockades/buildings toward the next waypoint
      const gx = _navOut.x - e.pos.x;
      const gz = _navOut.z - e.pos.z;
      const gl = Math.hypot(gx, gz) || 1;
      mx = gx / gl;
      mz = gz / gl;
      if (!_navOut.hasPath && e.stuckT > 0.35) {
        // fully walled chokepoint: probe sideways instead of grinding the wall
        const side = e.strafeDir;
        const bx = mx;
        mx = mx * 0.5 - mz * side * 0.86;
        mz = mz * 0.5 + bx * side * 0.86;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      }
    } else {
      if (dist > e.prefDist * 1.12) {
        mx = dirX;
        mz = dirZ;
      } else if (dist < e.prefDist * 0.62) {
        mx = -dirX;
        mz = -dirZ;
      } else {
        // strafe sideways around the player
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = this._rr(1.6, 3.2);
          if (this.rand() > 0.6) e.strafeDir *= -1;
        }
        mx = -dirZ * e.strafeDir;
        mz = dirX * e.strafeDir;
      }
      // close in slightly if we've been stuck
      if (e.stuckT > 0.35) {
        mx = mx * 0.4 + dirX * 0.8;
        mz = mz * 0.4 + dirZ * 0.8;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      }
    }

    this._moveGround(e, dt, mx * spec.speed * (e.buffMove || 1), mz * spec.speed * (e.buffMove || 1), spec.accel || 8);

    // face the player
    const yawTarget = Math.atan2(-dx, -dz);
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-6 * dt));

    // walk cycle
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (3.6 + hsp * 2.1);
    const legCount = e.legs.length;
    for (let i = 0; i < legCount; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI * 0.5 : 0);
      const swing = Math.sin(ph) * (e.typeId === 'brute' ? 0.32 : 0.55) * moveK;
      leg.rotation.x = swing;
      if (e.typeId === 'brute') leg.position.y = -0.1 + Math.max(0, Math.cos(ph)) * 0.07 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.03 * moveK;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.025 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.4, 0.1);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06;
    e.eyeMat.emissiveIntensity = 3.0 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    e.engineGlow.material.opacity = 0.34 + Math.sin(this.time * 8 + e.phase) * 0.08 + e.flash * 0.3;
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw + (e.stuckT > 0.5 ? Math.sin(this.time * 7) * 0.08 : 0);

    if (playing) this._maybeFire(e, dt, px, py, pz, 72, 3.2);
  }

  // =========================================================================
  // Rammer + critter ground movement / behavior
  // =========================================================================

  _settleGround(e, dt) {
    const spec = e.spec;
    const gy = this.world.groundHeightAt(e.pos.x, e.pos.z);
    const targetY = gy + spec.centerH;
    const maxStep = 5.2 * dt;
    e.pos.y += clamp(targetY - e.pos.y, -maxStep, maxStep);
  }

  _turnToward(e, targetYaw, rate, dt) {
    let dyaw = targetYaw - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-rate * dt));
  }

  /** Ground steering with axis sliding + substepped collision (rammers, critters, walkers). */
  _moveGround(e, dt, wantVx, wantVz, accel) {
    const spec = e.spec;
    const world = this.world;
    const k = 1 - Math.exp(-(accel || spec.accel || 8) * dt);
    e.vel.x += (wantVx - e.vel.x) * k;
    e.vel.z += (wantVz - e.vel.z) * k;
    const hitR = spec.radius * 0.78;
    const carR = spec.radius * 0.6;
    const totalX = e.vel.x * dt;
    const totalZ = e.vel.z * dt;
    const totalLen = Math.hypot(totalX, totalZ);
    const steps = Math.max(1, Math.ceil(totalLen / NAV_SUBSTEP));
    let stepX = totalX / steps;
    let stepZ = totalZ / steps;
    let hardBlocked = false;
    let touched = false;
    for (let s = 0; s < steps; s++) {
      const nx = e.pos.x + stepX;
      const nz = e.pos.z + stepZ;
      const gyN = world.groundHeightAt(nx, nz);
      _v1.set(nx, gyN + spec.centerH * 0.75, nz);
      const blocked = world.sphereHit(_v1, hitR) || world.carHit(_v1, carR);
      let ax = nx;
      let az = nz;
      if (blocked) {
        touched = true;
        // try each axis for simple sliding around obstacles
        const gx = world.groundHeightAt(nx, e.pos.z);
        _v1.set(nx, gx + spec.centerH * 0.75, e.pos.z);
        if (!world.sphereHit(_v1, hitR) && !world.carHit(_v1, carR)) {
          az = e.pos.z;
          stepZ = 0;
          e.vel.z = 0;
          e.stuckT = Math.max(e.stuckT, 0.15);
        } else {
          const gz = world.groundHeightAt(e.pos.x, nz);
          _v1.set(e.pos.x, gz + spec.centerH * 0.75, nz);
          if (!world.sphereHit(_v1, hitR) && !world.carHit(_v1, carR)) {
            ax = e.pos.x;
            stepX = 0;
            e.vel.x = 0;
            e.stuckT = Math.max(e.stuckT, 0.15);
          } else {
            ax = e.pos.x;
            az = e.pos.z;
            e.vel.x = 0;
            e.vel.z = 0;
            e.stuckT += dt * 2;
            e.strafeDir *= -1;
            hardBlocked = true;
            break;
          }
        }
      }
      e.pos.x = clamp(ax, -63, 63);
      e.pos.z = clamp(az, world.zMin + 3, world.zMax - 3);
    }
    if (!touched) {
      if (!e.navBlocked) e.stuckT = Math.max(0, e.stuckT - dt);
    } else if (e.navBlocked) {
      // fully walled chokepoint: sustained wall pressure builds toward detonation
      e.stuckT = Math.max(e.stuckT, 0.15) + dt;
    }
    this._settleGround(e, dt);
    return hardBlocked;
  }

  _updateRammer(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const gyHere = world.groundHeightAt(e.pos.x, e.pos.z);
    const pl = this.player.pos;

    // contact with the player or a deployable at any state sets off the ram blast
    if (playing && Math.abs(pl.y - gyHere) < 1.7 && Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= spec.radius + 0.48) {
      this._rammerDetonate(e, true);
      return;
    }
    const ramEntHere = this._deployableOverlap(e.pos.x, e.pos.y, e.pos.z, spec.radius + 0.48);
    if (ramEntHere) {
      this._rammerDetonate(e, false, ramEntHere);
      return;
    }

    if (e.ramState === 'windup') {
      e.ramT += dt;
      e.chargeDirX = dirX;
      e.chargeDirZ = dirZ;
      this._moveGround(e, dt, 0, 0, (spec.accel || 8) * 2.2);
      this._turnToward(e, Math.atan2(-dirX, -dirZ), 10, dt);
      if (e.ramT >= (spec.ramWindup || 0.55)) {
        e.ramT = 0;
        if (playing) {
          e.ramState = 'charge';
          e.chargeDirX = dirX;
          e.chargeDirZ = dirZ;
        } else {
          e.ramState = 'stalk';
          e.ramCooldown = 0.8;
        }
      }
    } else if (e.ramState === 'charge') {
      if (!playing) {
        e.ramState = 'stalk';
        e.ramT = 0;
        e.ramCooldown = 0.8;
      } else {
        e.ramT += dt;
        // steer toward the player with a finite turn rate so a sprinting dodge works
        const targetA = Math.atan2(dirZ, dirX);
        let curA = Math.atan2(e.chargeDirZ, e.chargeDirX);
        let da = targetA - curA;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        curA += clamp(da, -1.35 * dt, 1.35 * dt);
        e.chargeDirX = Math.cos(curA);
        e.chargeDirZ = Math.sin(curA);

        const k = 1 - Math.exp(-(spec.ramAccel || 15) * dt);
        const ramSpeed = spec.ramSpeed * (e.buffMove || 1);
        const wantVx = e.chargeDirX * ramSpeed;
        const wantVz = e.chargeDirZ * ramSpeed;
        e.vel.x += (wantVx - e.vel.x) * k;
        e.vel.z += (wantVz - e.vel.z) * k;
        const sp = Math.hypot(e.vel.x, e.vel.z);
        if (sp > ramSpeed) {
          const s = ramSpeed / sp;
          e.vel.x *= s;
          e.vel.z *= s;
        }

        const total = Math.hypot(e.vel.x, e.vel.z) * dt;
        const steps = Math.max(1, Math.ceil(total / NAV_SUBSTEP));
        const sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          const nxRaw = e.pos.x + e.vel.x * sdt;
          const nzRaw = e.pos.z + e.vel.z * sdt;
          const nx = clamp(nxRaw, -63, 63);
          const nz = clamp(nzRaw, world.zMin + 3, world.zMax - 3);
          const hitEdge = Math.abs(nx - nxRaw) > 0.001 || Math.abs(nz - nzRaw) > 0.001;
          const gyN = world.groundHeightAt(nx, nz);
          _v1.set(nx, gyN + spec.centerH * 0.75, nz);
          const hitWorld =
            hitEdge ||
            world.sphereHit(_v1, spec.radius * 0.78) ||
            world.carHit(_v1, spec.radius * 0.65) ||
            world.barrelHit(_v1, spec.radius * 0.35);
          if (hitWorld) {
            this._rammerDetonate(e, false);
            return;
          }
          e.pos.x = nx;
          e.pos.z = nz;
          const chargeEnt = this._deployableOverlap(nx, gyN + spec.centerH, nz, spec.radius + 0.48);
          if (chargeEnt) {
            this._rammerDetonate(e, false, chargeEnt);
            return;
          }
        }
        this._settleGround(e, dt);
        this._turnToward(e, Math.atan2(-e.chargeDirX, -e.chargeDirZ), 9, dt);

        const gyAfter = world.groundHeightAt(e.pos.x, e.pos.z);
        if (Math.abs(pl.y - gyAfter) < 1.7 && Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= spec.radius + 0.48) {
          this._rammerDetonate(e, true);
          return;
        }
        if (e.ramT >= 3.6) {
          e.ramState = 'stalk';
          e.ramT = 0;
          e.ramCooldown = 0.9;
        }
      }
    } else {
      e.ramState = 'stalk';
      e.ramCooldown = Math.max(0, e.ramCooldown - dt);
      this._navSteer(e, px, pz, dt);
      let mx;
      let mz;
      if (!_navOut.clear) {
        const gx = _navOut.x - e.pos.x;
        const gz = _navOut.z - e.pos.z;
        const gl = Math.hypot(gx, gz) || 1;
        mx = gx / gl;
        mz = gz / gl;
      } else {
        mx = dirX;
        mz = dirZ;
      }
      if (e.stuckT > 0.25 && !_navOut.hasPath) {
        const side = e.strafeDir;
        const bx = mx;
        mx = mx * 0.5 - mz * side * 0.86;
        mz = mz * 0.5 + bx * side * 0.86;
        const l = Math.hypot(mx, mz) || 1;
        mx /= l;
        mz /= l;
      }
      const hardBlocked = this._moveGround(e, dt, mx * spec.speed * (e.buffMove || 1), mz * spec.speed * (e.buffMove || 1), spec.accel || 8);
      this._turnToward(e, Math.atan2(-dirX, -dirZ), 5.5, dt);
      const floorGap = Math.abs(py - (e.pos.y - spec.centerH));
      if (playing && e.ramCooldown <= 0 && dist <= (spec.ramTriggerDist || 32) && floorGap < 6) {
        e.ramState = 'windup';
        e.ramT = 0;
        e.fireFlash = 1;
        e.chargeDirX = dirX;
        e.chargeDirZ = dirZ;
        if (this.audio.rammerCharge) this.audio.rammerCharge(spec.ramWindup || 0.55);
      } else if (playing && e.stuckT > 2.0 && (hardBlocked || e.navBlocked)) {
        this._rammerDetonate(e, false);
        return;
      }
    }

    this._animateRammer(e, dt);
  }

  _animateRammer(e, dt) {
    const spec = e.spec;
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.ramSpeed || spec.speed), 0, 1);
    const charging = e.ramState === 'charge' ? 1 : 0;
    const windup = e.ramState === 'windup' ? clamp(e.ramT / Math.max(0.01, spec.ramWindup || 0.55), 0, 1) : 0;

    const fwd = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const roll = (fwd / 0.27) * dt;
    for (let i = 0; i < e.wheels.length; i++) e.wheels[i].rotation.x += roll;

    const k = 1 - Math.exp(-8 * dt);
    e.tilt.rotation.x += ((charging ? -0.055 : 0) - e.tilt.rotation.x) * k;
    e.tilt.rotation.z = Math.sin(this.time * 11 + e.phase) * 0.012 * moveK;
    e.tilt.position.x = windup > 0 ? Math.sin(this.time * 46) * 0.018 * windup : 0;
    e.tilt.position.y = Math.sin(this.time * 12 + e.phase) * 0.015 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 6.5);
    e.accentMat.emissive.setRGB(1.0, 0.32, 0.12);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06;
    e.eyeMat.emissiveIntensity = 3.4 + windup * 8 + charging * 4 + Math.sin(this.time * 9 + e.phase) * (0.5 + windup);
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.72 + windup * 0.25 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(0.78 + windup * 0.45 + charging * 0.15);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.32 + Math.sin(this.time * 10 + e.phase) * 0.07 + charging * 0.28 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(0.8 + charging * 0.35);
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw + (e.stuckT > 0.5 && !charging ? Math.sin(this.time * 7) * 0.06 : 0);
  }

  _rammerDetonate(e, direct, hitEntity = null) {
    if (!e.alive) return;
    e.alive = false;
    e.root.visible = false;
    const spec = e.spec;
    const pos = e.pos.clone();
    if (hitEntity && hitEntity.alive) this._damageDeployable(hitEntity, spec.ramDamage, e, pos);
    this._damageDeployablesArea(pos, spec.ramRadius, spec.ramDamage, e);
    this.fx.debris.enemyBurst(pos, 1.15);
    if (this.audio.rammerImpact) this.audio.rammerImpact(direct ? 1 : 0.92);
    this.game.enemyExplode(pos, {
      radius: spec.ramRadius,
      blockDamage: spec.ramBlockDamage,
      playerDamage: spec.ramDamage * (direct ? 0.25 : 0.6),
      color: spec.color,
    });
    if (direct && this.game.state === 'playing') {
      this.game.hurtPlayer(spec.ramDamage, pos, spec.ramKnockback, 0.7);
    }
  }

  _updateCritter(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const gyHere = world.groundHeightAt(e.pos.x, e.pos.z);
    const pl = this.player.pos;

    if (playing && Math.abs(pl.y - gyHere) < 1.5 && Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= spec.radius + 0.55) {
      this._critterPop(e, true);
      return;
    }
    const critEntHere = this._deployableOverlap(e.pos.x, e.pos.y, e.pos.z, spec.radius + 0.55);
    if (critEntHere) {
      this._critterPop(e, false, critEntHere);
      return;
    }

    // swarm toward the player, routing around blockades when the direct line is blocked
    this._navSteer(e, px, pz, dt);
    let vx = _navOut.x - e.pos.x;
    let vz = _navOut.z - e.pos.z;
    const vl = Math.hypot(vx, vz) || 1;
    vx /= vl;
    vz /= vl;
    const wig = dist > 2.6 && _navOut.clear ? Math.sin(this.time * 4.6 + e.phase) * 0.26 : 0;
    let mx = vx - vz * wig;
    let mz = vz + vx * wig;
    let l = Math.hypot(mx, mz) || 1;
    mx /= l;
    mz /= l;
    if (e.stuckT > 0.22 && !_navOut.hasPath) {
      const side = e.strafeDir;
      mx = vx * 0.5 - vz * side * 0.86;
      mz = vz * 0.5 + vx * side * 0.86;
      const ll = Math.hypot(mx, mz) || 1;
      mx /= ll;
      mz /= ll;
    }
    const hardBlocked = this._moveGround(e, dt, mx * spec.speed * (e.buffMove || 1), mz * spec.speed * (e.buffMove || 1), spec.accel || 14);
    this._turnToward(e, Math.atan2(-dirX, -dirZ), 9, dt);

    if (playing && e.stuckT > 1.6 && (hardBlocked || e.navBlocked)) {
      this._critterPop(e, false);
      return;
    }
    const gyAfter = world.groundHeightAt(e.pos.x, e.pos.z);
    if (playing && Math.abs(pl.y - gyAfter) < 1.5 && Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= spec.radius + 0.55) {
      this._critterPop(e, true);
      return;
    }
    const critEntAfter = this._deployableOverlap(e.pos.x, e.pos.y, e.pos.z, spec.radius + 0.55);
    if (critEntAfter) {
      this._critterPop(e, false, critEntAfter);
      return;
    }

    e.chitterT -= dt;
    if (e.chitterT <= 0) {
      e.chitterT = this._rr(3.2, 6.5);
      if (dist < 55 && this.audio.critterChitter) this.audio.critterChitter(0.85 + this.rand() * 0.3);
    }

    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (9.5 + hsp * 2.4);
    for (let i = 0; i < e.legs.length; i++) {
      e.legs[i].rotation.x = Math.sin(e.walkPhase + i * 1.05) * 0.55 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.012 * moveK;
    e.tilt.rotation.x = -0.06 * moveK;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.05 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(0.5, 1.0, 0.22);
    e.accentMat.emissiveIntensity = e.flash * 2.2 + 0.05;
    e.eyeMat.emissiveIntensity = 2.8 + Math.sin(this.time * 8 + e.phase) * 0.8 + e.flash * 4;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = 0.55 + Math.sin(this.time * 7 + e.phase) * 0.12 + e.flash * 0.25;
      e.eyeGlow.scale.setScalar(0.44 + Math.sin(this.time * 7 + e.phase) * 0.04);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.18 + Math.sin(this.time * 9 + e.phase) * 0.06 + e.flash * 0.2;
    }
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }

  _critterPop(e, direct, hitEntity = null) {
    if (!e.alive) return;
    e.alive = false;
    e.root.visible = false;
    const spec = e.spec;
    const pos = e.pos.clone();
    if (hitEntity && hitEntity.alive) this._damageDeployable(hitEntity, spec.meleeDamage, e, pos);
    this._damageDeployablesArea(pos, spec.meleeRadius, spec.meleeDamage, e);
    this.fx.debris.enemyBurst(pos, 0.55);
    if (this.audio.critterPop) this.audio.critterPop(0.8 + this.rand() * 0.45);
    this.game.enemyExplode(pos, {
      radius: spec.meleeRadius,
      blockDamage: spec.meleeBlockDamage,
      playerDamage: spec.meleeDamage * (direct ? 0.25 : 0.5),
      color: spec.color,
    });
    if (direct && this.game.state === 'playing') {
      this.game.hurtPlayer(spec.meleeDamage, pos, spec.meleeKnockback, 0.35);
    }
  }

  _maybeFire(e, dt, px, py, pz, maxRange, minRange) {
    if (e.spec.noShoot) return;
    const spec = e.spec;
    e.fireTimer -= dt / (e.buffFire || 1);
    if (e.fireTimer > 0 || e.spawning) return;
    const dist3 = Math.hypot(px - e.pos.x, py + 1 - e.pos.y, pz - e.pos.z);
    if (dist3 < maxRange && dist3 > minRange) {
      this._fire(e);
      e.fireTimer = this._rr(spec.fireMin, spec.fireMax) + 0.5;
    } else {
      e.fireTimer = 0.45;
    }
  }

  _updateProjectiles(dt, playing) {
    const game = this.game;
    const player = this.player;
    const world = this.world;
    const depList = this._deployableList();

    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.age += dt;
      const hasGravity = !!p.artillery || !!p.rocket || !!p.heavyShell;
      const gravity = p.gravity || 0;
      const speed = hasGravity ? p.vel.length() + gravity * dt : p.vel.length();
      const steps = Math.max(1, Math.min(9, Math.ceil((speed * dt) / 0.4)));
      const h = dt / steps;
      let exploded = false;

      // artillery ground marker pulses and tightens onto the predicted landing spot
      if (p.warn) {
        const k = clamp(p.age / Math.max(0.1, p.flightTime || 1), 0, 1);
        const pulse = 0.75 + Math.abs(Math.sin(this.time * 12 + p.age * 9)) * 0.25;
        const ws = p.warnScale || 1.9;
        p.warn.scale.setScalar((ws - k * (ws * 0.474)) * (0.92 + pulse * 0.1));
        p.warnMat.opacity = 0.4 + k * 0.45;
      }

      for (let s = 0; s < steps && !exploded; s++) {
        if (hasGravity) p.vel.y -= gravity * h;
        p.pos.addScaledVector(p.vel, h);
        p.trailAcc += h;
        if (p.artillery || p.rocket || p.heavyShell) p.smokeAcc += h;
        while (p.trailAcc >= 0.03) {
          p.trailAcc -= 0.03;
          if (p.rocket || p.heavyShell) {
            this.fx.enemyRocketTrail(p.pos, p.vel, p.heavyShell ? 'behemoth' : 'rocketeer');
          } else {
            this.fx.enemyTrail(
              p.pos,
              p.typeId === 'lancer'
                ? '#c0a8ff'
                : p.typeId === 'overseer'
                  ? '#b28cff'
                  : p.typeId === 'splitter'
                    ? '#74e8ff'
                    : p.typeId === 'behemoth'
                      ? '#ff9a3a'
                      : p.typeId === 'carrier'
                        ? '#ffc45a'
                        : p.typeId === 'artillery'
                        ? '#ffb03a'
                        : p.typeId === 'rocketeer'
                          ? '#ff7040'
                          : p.typeId === 'gnat'
                            ? '#ffe24a'
                            : p.heavy
                              ? '#ff5a2a'
                              : p.ground
                                ? '#ffd45a'
                                : '#ff9a3a',
            );
          }
        }
        if ((p.artillery || p.rocket || p.heavyShell) && p.smokeAcc >= (p.rocket || p.heavyShell ? 0.05 : 0.16)) {
          p.smokeAcc = 0;
          this.fx.dustPuff(p.pos, p.heavyShell ? 1.15 : p.rocket ? 0.72 : 0.55);
        }

        if (playing) {
          if (depList) {
            const dHit = this._projectileDeployableHit(p, depList);
            if (dHit) {
              p.alive = false;
              p.group.visible = false;
              const blastRadius = p.spec.shotRadius ?? 2.5;
              const blastDamage = p.spec.shotPlayerDamage ?? 0;
              this._damageDeployable(dHit, p.directDamage ?? p.spec.directPlayerDamage ?? 0, p.source || null, p.pos.clone());
              this._damageDeployablesArea(p.pos, blastRadius, blastDamage, p.source || null);
              if (this.fx && this.fx.impactSparks) this.fx.impactSparks(p.pos, p.color || '#ffd28a', 1.1);
              if (game.enemyExplode && game.state === 'playing') {
                game.enemyExplode(p.pos.clone(), {
                  radius: blastRadius,
                  blockDamage: p.spec.shotBlockDamage ?? 0,
                  playerDamage: blastDamage,
                  color: p.color,
                });
              }
              exploded = true;
              break;
            }
          }
          const cx = player.pos.x;
          const cy = player.pos.y + 1.0;
          const cz = player.pos.z;
          const dx = p.pos.x - cx;
          const dy = p.pos.y - cy;
          const dz = p.pos.z - cz;
          const rr = p.hitRadius + 0.4;
          if (dx * dx + dy * dy + dz * dz <= rr * rr) {
            p.alive = false;
            p.group.visible = false;
            if (p.heavyShell) {
              // heavy siege shell direct hit: sting + the full blast on top
              game.hurtPlayer(p.directDamage, p.pos, 6.0, 0.62);
              if (game.state === 'playing') {
                game.enemyExplode(p.pos.clone(), {
                  radius: p.spec.shotRadius,
                  blockDamage: p.spec.shotBlockDamage,
                  playerDamage: p.spec.shotPlayerDamage,
                  color: p.color,
                });
              }
            } else if (p.artillery) {
              game.hurtPlayer(p.directDamage, p.pos, 5.0, 0.6);
              if (game.state === 'playing') {
                game.enemyExplode(p.pos.clone(), {
                  radius: p.spec.shotRadius,
                  blockDamage: p.spec.shotBlockDamage,
                  playerDamage: p.spec.shotPlayerDamage,
                  color: p.color,
                });
              }
            } else if (p.rocket) {
              // direct hit: small direct sting + the full rocket blast on top
              game.hurtPlayer(p.directDamage, p.pos, 5.5, 0.62);
              if (game.state === 'playing') {
                game.enemyExplode(p.pos.clone(), {
                  radius: p.spec.shotRadius,
                  blockDamage: p.spec.shotBlockDamage,
                  playerDamage: p.spec.shotPlayerDamage,
                  color: p.color,
                });
              }
            } else {
              game.hurtPlayer(p.directDamage, p.pos, 4.2, 0.55);
              if (game.state === 'playing') {
                game.enemyExplode(p.pos.clone(), {
                  radius: p.spec.shotRadius * 0.8,
                  blockDamage: p.spec.shotBlockDamage,
                  playerDamage: p.spec.shotPlayerDamage * 0.65,
                  color: p.color,
                });
              }
            }
            this._damageDeployablesArea(p.pos, p.spec.shotRadius ?? 2.5, p.spec.shotPlayerDamage ?? 0, p.source || null);
            exploded = true;
            break;
          }
        }

        let hit = false;
        let waterHit = false;
        if (world.inCanal(p.pos.x, p.pos.z) && p.pos.y <= CANAL.water + 0.08) {
          p.pos.y = CANAL.water + 0.04;
          hit = true;
          waterHit = true;
        } else if (p.pos.y <= world.groundHeightAt(p.pos.x, p.pos.z) + 0.06) {
          p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z) + 0.06;
          hit = true;
        } else if (world.outOfBounds(p.pos, 8, 78)) {
          p.alive = false;
          p.group.visible = false;
          exploded = true;
          break;
        } else if (world.hitsPerimeter(p.pos, 0.34, 1.45)) {
          p.pos.x = clamp(p.pos.x, -(ARENA.wall - 0.35), ARENA.wall - 0.35);
          p.pos.z = clamp(p.pos.z, world.wallMinZ + 0.35, world.wallMaxZ - 0.35);
          hit = true;
        } else if (world.sphereHit(p.pos, p.heavy ? 0.28 : 0.2)) {
          hit = true;
        } else if (world.carHit(p.pos, p.heavy ? 0.35 : 0.25)) {
          hit = true;
        } else if (world.barrelHit(p.pos, p.heavy ? 0.32 : 0.22)) {
          hit = true;
        }

        if (hit) {
          p.alive = false;
          p.group.visible = false;
          if (waterHit) this.fx.waterSplash(p.pos.clone(), 1.1);
          this._damageDeployablesArea(p.pos, p.spec.shotRadius ?? 2.5, p.spec.shotPlayerDamage ?? 0, p.source || null);
          game.enemyExplode(p.pos.clone(), {
            radius: p.spec.shotRadius,
            blockDamage: p.spec.shotBlockDamage,
            playerDamage: p.spec.shotPlayerDamage,
            color: p.color,
          });
          exploded = true;
          break;
        }
      }

      if (!exploded && p.alive && p.age > (p.artillery || p.heavyShell ? ARTILLERY_SHELL_LIFE : 9)) {
        p.alive = false;
        p.group.visible = false;
      }
      if (p.alive) p.group.position.copy(p.pos);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (!this.projectiles[i].alive) {
        this._disposeProjectile(this.projectiles[i]);
        this.projectiles.splice(i, 1);
      }
    }
  }

  clearProjectiles() {
    for (const p of this.projectiles) this._disposeProjectile(p);
    this.projectiles.length = 0;
  }
}
