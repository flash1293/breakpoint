import * as THREE from 'three';
import {
  ARENA,
  BARREL,
  CANAL,
  CAR,
  CELL,
  CHAIN_WINDOW,
  CHUNK_CELLS,
  CHUNK_LEN,
  CORRIDOR,
  DISTRICTS,
  ENEMIES,
  MAX_CHAIN,
  NUM_CHUNKS,
  PLAYER,
  STORAGE_KEY,
  SUPPORT,
  SUPPORT_ORDER,
  TARGET,
  WEAPONS,
  WEAPON,
  WEAPON_ORDER,
} from './config.js';
import { createGlowTexture } from './textures.js';
import { AudioEngine } from './audio.js';
import { FX } from './effects.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Launcher } from './launcher.js';
import { RocketSystem } from './rockets.js';
import { GravitySystem } from './gravity.js';
import { LancetSystem } from './lancet.js';
import { EnemySystem } from './enemies.js';
import { PickupSystem, PICKUP_TYPES, PICKUP_ORDER } from './pickups.js';
import { DeployableSystem } from './deployables.js';
import { getPropKit, getWeaponCaseMaterials } from './prop_materials.js';
import { Visor } from './visor.js';
import { LensFX } from './lens_fx.js';
import { MovementFX } from './movement_fx.js';
import { DistrictMechanics } from './districts.js';
import { HUD } from './hud.js';
import {
  DIFFICULTY_MODES,
  getPreset,
  loadDifficulty,
  saveDifficulty,
} from './difficulty.js';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;

const _vDir = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vOrigin = new THREE.Vector3();
const _vChest = new THREE.Vector3();
const _vMuzzle = new THREE.Vector3();
const _vPoint = new THREE.Vector3();
const _vBeamDir = new THREE.Vector3();
const _vBeamFrom = new THREE.Vector3();
const _vRailEnd = new THREE.Vector3();
const _vRailHit = new THREE.Vector3();
const _vArcPos = new THREE.Vector3();
const _vArcDir = new THREE.Vector3();
const _vSpawnTest = new THREE.Vector3();
const _vExtractFx = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

// Extraction hold finale: the player must defend the beacon courtyard after
// entering it. Progress pauses (never resets) while outside the hold zone.
const HOLD_ZONE_RADIUS = 8.5;
const HOLD_ZONE_MIN_Y = -0.8;
const HOLD_ZONE_MAX_Y = 12.0;
const HOLD_WAVE_PLAN = [
  {
    threshold: 0,
    label: 'UPLINK ASSAULT',
    hint: 'CINDER + SOWER · SCOUT SCREEN · SAPPER WALKERS · CRITTER + GNAT SWARMS',
    types: [['cinder', 1], ['sower', 1], ['scout', 2], ['trooper', 2], ['critter', 1], ['gnat', 1]],
  },
  {
    threshold: 0.25,
    label: 'HEAVY BREACH',
    hint: 'RAMPART + HARPOONER · SIEGE WALKER · BULWARK · MORTAR EMPLACEMENT · LEAPERS',
    types: [['rampart', 1], ['harpooner', 1], ['brute', 1], ['bulwark', 1], ['artillery', 1], ['leaper', 2]],
  },
  {
    threshold: 0.5,
    label: 'AIR & WRAITH',
    hint: 'MIRAGE + NULL · CONDOR CARRIER · SHIELD PROJECTOR · MITOSIS · TETHER WRAITH · ROCKETEER',
    types: [['mirage', 1], ['null', 1], ['carrier', 1], ['projector', 1], ['splitter', 1], ['tether', 1], ['rocketeer', 1]],
  },
  {
    threshold: 0.75,
    label: 'CORE VANGUARD',
    hint: 'UNDERMINER + WATCHER · TESLA · ROCKETEER · MINE LAYER · OVERSEER · TROOPERS · WELDER',
    types: [['underminer', 1], ['watcher', 1], ['tesla', 1], ['rocketeer', 1], ['minelayer', 1], ['overseer', 1], ['trooper', 2], ['welder', 1]],
  },
  {
    threshold: 0.9,
    label: 'LAST PUSH',
    hint: 'MAGCRANE + VULTURE GUNSHIP · GOLIATH TITAN + HEAVY ESCORT',
    types: [['magcrane', 1], ['vulture', 1], ['giant', 1], ['brute', 1], ['bomber', 1], ['welder', 1], ['gnat', 1], ['critter', 1]],
    bossWave: true,
  },
];

// Finale surge: the last seconds of the uplink hold flood the courtyard with
// a dense mixed horde (all expansion types, heavies and critter/gnat packs).
const FINALE_HORDE_SECONDS = { easy: 9.5, medium: 10.5, hard: 11.0 };
const FINALE_HORDE_CAPS = { easy: 24, medium: 28, hard: 32 };
const FINALE_HORDE_TOTAL_CAP = 38;
const FINALE_HORDE_MAX_PENDING = 12;
const FINALE_SURGE_TYPES = [
  // Expansion roster first so every new type shows up early in the surge.
  'cinder', 'magcrane', 'sower', 'underminer', 'harpooner', 'vulture', 'rampart', 'mirage', 'null', 'watcher',
  // Mid/heavy pressure mixed through the surge.
  'brute', 'bomber', 'rocketeer', 'tesla', 'bulwark', 'artillery', 'lancer', 'splitter', 'tether', 'welder',
  'shrieker', 'overseer', 'minelayer', 'projector', 'hatcher',
  // Fast surge bodies.
  'scout', 'trooper', 'leaper', 'rammer', 'hornet',
];
const FINALE_SURGE_FALLBACK_TYPES = ['trooper', 'scout', 'rammer', 'leaper', 'hornet', 'bomber', 'brute'];
const FINALE_SURGE_PACK_TYPES = ['critter', 'gnat'];

// Kill screen / redeploy countdown before checkpoint respawn or defeat debrief.
const DEATH_SCREEN_SECONDS = 5.0;
const DEATH_SCREEN_INTRO = 0.42; // camera-collapse beat before the kill screen fades in
// Extraction finale: the player rides the tractor beam up off the beacon while
// the view slowly rotates and tilts down over the converging horde below.
const EXTRACTION_SEQUENCE_SECONDS = 5.0;
const EXTRACTION_LIFT_HEIGHT = 15.5;
const EXTRACTION_PAN_FOV = 68;
const EXTRACTION_PAN_SETTLE_FOV = 65;
const EXTRACTION_YAW_SWEEP = Math.PI * 1.5; // 270 deg slow sweep of the view around the beam
const EXTRACTION_PITCH_DOWN = 0.74; // radians tilted down over the Core courtyard
const EXTRACTION_BEAM_RADIUS = 2.4; // player stays inside the tractor cone (x/z)
const EXTRACTION_HORDE_TARGET = 28;
const EXTRACTION_HORDE_MAX = 34;
const EXTRACTION_HORDE_TOPUP_MAX = 26;
const EXTRACTION_HORDE_MAX_PENDING = 12;
// Spacing between materialising units so the cleared transition never builds a
// dozen enemy meshes in a single frame (no freeze at hold completion).
const EXTRACTION_MATERIALIZE_GAP = 0.065;
const EXTRACTION_TOPUP_TYPES = [
  // New expansion types first, then heavies/mid, then fast bodies.
  'cinder', 'sower', 'underminer', 'harpooner', 'rampart', 'magcrane', 'mirage', 'null', 'watcher', 'vulture',
  'brute', 'bulwark', 'bomber', 'rocketeer', 'tesla', 'artillery', 'lancer', 'splitter', 'tether', 'welder',
  'shrieker', 'overseer', 'minelayer', 'projector', 'hatcher',
  'trooper', 'scout', 'rammer', 'leaper', 'hornet', 'critter', 'gnat',
];

const BOSS_TYPES = new Set(['giant', 'behemoth', 'carrier']);
const BOSS_RECENT_COOLDOWN = 2.5;

// HARD-only checkpoints: safe centre-road spots just past each district gate.
// The Core checkpoint sits on the open approach between the outer ring and the
// outer barricade of the extraction compound.
const HARD_CHECKPOINTS = [
  { name: 'IRONWORKS GATE', x: 0, z: 58 - 1 * CHUNK_LEN, yaw: 0 },
  { name: 'OLD TOWN GATE', x: 0, z: 58 - 2 * CHUNK_LEN, yaw: 0 },
  { name: 'CIVIC MILE GATE', x: 0, z: 58 - 3 * CHUNK_LEN, yaw: 0 },
  { name: 'CORE GATE', x: 0, z: 58 - 4 * CHUNK_LEN, yaw: 0 },
  { name: 'CORE APPROACH', x: 0, z: -15 - 4 * CHUNK_LEN, yaw: 0 },
];
const HARD_CHECKPOINT_RADIUS = 5.5;
const HARD_CHECKPOINT_PASS_MARGIN = 14;
const HARD_OBJECTIVES = [
  { title: 'SECURE HARBOR ROW', district: 0, checkpointIndex: 0 },
  { title: 'SECURE IRONWORKS', district: 1, checkpointIndex: 1 },
  { title: 'SECURE OLD TOWN', district: 2, checkpointIndex: 2 },
  { title: 'SECURE CIVIC MILE', district: 3, checkpointIndex: 3 },
  { title: 'SECURE THE CORE', district: 4, checkpointIndex: 4 },
  { title: 'HOLD THE EXTRACTION UPLINK', district: null, checkpointIndex: null },
];
const HARD_BEACON_OBJECTIVE_INDEX = HARD_OBJECTIVES.length - 1;
// Each district/gate has ONE clearable section; 1/1 cleared opens its gate.
const HARD_SECTION_SECTORS_REQUIRED = 1;
const CORE_TARGET_Z = TARGET.localZ - TARGET.chunk * CHUNK_LEN;
// World-space Z of the five locked section boundaries: the blast-gate wall
// between districts 0-3, and the Core compound approach before the uplink.
// While the current HARD objective is not cleared, the player is clamped just
// south of this line and an energy barrier blocks the way.
const HARD_SECTION_LOCK_Z = [
  -(0 * CHUNK_LEN + 65.7),
  -(1 * CHUNK_LEN + 65.7),
  -(2 * CHUNK_LEN + 65.7),
  -(3 * CHUNK_LEN + 65.7),
  CORE_TARGET_Z + 14.8,
];

// Baseline enemy spawner tuning captured once so applyDifficulty() can rescale it.
const ENEMY_BASE = {
  maxAlive: ENEMIES.maxAlive,
  initial: ENEMIES.initial,
  spawnMin: ENEMIES.spawnMin,
  spawnMax: ENEMIES.spawnMax,
  initialDelay: ENEMIES.initialDelay,
};

const RANKS = {
  S: 'Ghost of the Core',
  A: 'Clean Extraction',
  B: 'Hard Passage',
  C: 'Scorched Survivor',
};

// Focus order for gamepad menu navigation (difficulty pair + START RUN).
const MENU_FOCUS_IDS = ['btn-diff-easy', 'btn-diff-medium', 'btn-diff-hard', 'btn-start'];

// Weapons are recovered in order as the corridor opens up.
const WEAPON_SUPPLY_ORDER = ['nailer', 'grenade', 'seeker', 'laser', 'railgun', 'gravity'];
const WEAPON_UNLOCK_CHUNK = { nailer: 0, grenade: 1, seeker: 2, laser: 3, railgun: 3, gravity: 4 };
const WEAPON_PICKUP_COLORS = {
  nailer: 0xffb347,
  grenade: 0xff7a2a,
  seeker: 0x9d8bff,
  laser: 0x5ff2ff,
  railgun: 0xffd27a,
  gravity: 0xa67dff,
};

// Authored wave encounters: localZ is in chunk-local space (z = localZ - chunk * CHUNK_LEN).
// Each wave entry is [typeId, count]; count is number of packs for critters when supported.
const ENCOUNTER_PLAN = [
  // Chunk 0 — HARBOR ROW (tutorial ramp: lighter units, first ambush later)
  [0, 36, 'SOUTH PLAZA AMBUSH', 'CRITTERS IN THE CRATES · A SCOUT OVERHEAD', [['critter', 1], ['scout', 1]], false],
  [0, 14, 'CHICANE KILL ZONE', 'A RAMMER IS REVVING BEHIND THE BARRICADE', [['rammer', 1], ['trooper', 1], ['critter', 1]], true],
  [0, -8, 'CANAL CROSSFIRE', 'HORNETS DIVING · LANCER ON THE FAR BANK', [['hornet', 2], ['lancer', 1]], false],
  [0, -54, 'QUARANTINE DEFENDERS', 'CINDER + BRUTE + RAMMER + BOMBER HOLDING THE BLAST GATE', [['cinder', 1], ['brute', 1], ['rammer', 1], ['bomber', 1], ['trooper', 1]], true],
  // Chunk 1 — IRONWORKS
  [1, 45, 'IRONWORKS WELCOME', 'SOWER + MIRAGE WEAVER + CRITTER SWARM + SCOUT SCREEN + HORNETS', [['sower', 1], ['mirage', 1], ['critter', 1], ['scout', 2], ['hornet', 1]], false],
  [1, 34, 'MINE SWEEP', 'UNDERMINER + MINE LAYER + TROOPERS + SCOUT SCREEN', [['underminer', 1], ['minelayer', 1], ['trooper', 2], ['scout', 1]], false],
  [1, 22, 'LOADING BAY CLASH', 'RAMPART ENGINEER + LEAPERS + RAMMER + TROOPERS', [['rampart', 1], ['leaper', 1], ['rammer', 1], ['trooper', 2]], true],
  [1, -6, 'CANAL SNIPER NEST', 'HARPOONER + NULL DRONE + LANCER + MORTAR + WELDER + ROCKETEER', [['harpooner', 1], ['null', 1], ['lancer', 1], ['artillery', 1], ['welder', 1], ['rocketeer', 1]], false],
  [1, -54, 'GATEHOUSE BREAKER', 'WATCHER + BRUTE + RAMMERS + BOMBER + MITOSIS DRONE', [['watcher', 1], ['brute', 1], ['rammer', 2], ['bomber', 1], ['splitter', 1]], true],
  // Chunk 2 — OLD TOWN
  [2, 45, 'OLD TOWN PATROL', 'MAGCRANE + MITOSIS DRONE + LEAPER + GNAT SWARM', [['magcrane', 1], ['splitter', 1], ['leaper', 1], ['gnat', 1]], false],
  [2, 22, 'MARKET MAYHEM', 'RAMPART ENGINEER + HATCHER + RAMMER + CRITTERS + BULWARK + MINE LAYER', [['rampart', 1], ['hatcher', 1], ['rammer', 1], ['critter', 1], ['bulwark', 1], ['minelayer', 1]], true],
  [2, -6, 'CATHEDRAL CROSSFIRE', 'VULTURE GUNSHIP + LANCER + TESLA + ROCKETEER + WELDER', [['vulture', 1], ['lancer', 1], ['tesla', 1], ['rocketeer', 1], ['welder', 1]], false],
  [2, -54, 'CORE GATE GUARD', 'NULL DRONE + BRUTES + HORNET + GNAT SWARM + BOMBER', [['null', 1], ['brute', 2], ['hornet', 1], ['gnat', 1], ['bomber', 1]], true],
  // Chunk 3 — CIVIC MILE
  [3, 45, 'CIVIC SWARM', 'MIRAGE WEAVER + LEAPERS + SHRIEKER + HORNETS + CONDOR CARRIER', [['mirage', 1], ['leaper', 1], ['shrieker', 1], ['hornet', 2], ['carrier', 1]], false],
  [3, 34, 'AEGIS GRID', 'RAMPART ENGINEER + SHIELD PROJECTOR + BRUTE + TROOPERS', [['rampart', 1], ['projector', 1], ['brute', 1], ['trooper', 2]], false],
  [3, 22, 'CHECKPOINT SIEGE', 'HARPOONER + TROOPERS + LANCER + BULWARK + TESLA + SHIELD PROJECTOR', [['harpooner', 1], ['trooper', 2], ['lancer', 1], ['bulwark', 1], ['tesla', 1], ['projector', 1]], true],
  [3, -6, 'BRIDGEHEAD BRAWL', 'UNDERMINER + BRUTE + RAMMER + ROCKETEER + MITOSIS + TETHER WRAITH', [['underminer', 1], ['brute', 1], ['rammer', 1], ['rocketeer', 1], ['splitter', 1], ['tether', 1]], false],
  [3, -54, 'LAST ROADBLOCK', 'SOWER + BOMBERS + MORTAR + HATCHER + GOLIATH TITAN + WELDER', [['sower', 1], ['bomber', 2], ['artillery', 1], ['hatcher', 1], ['giant', 1], ['welder', 1]], true],
  // Chunk 4 — THE CORE
  [4, 45, 'THE CORE GAUNTLET', 'CINDER + MAGCRANE + CRITTERS + RAMMERS + LEAPERS + GNATS', [['cinder', 1], ['magcrane', 1], ['critter', 1], ['rammer', 2], ['leaper', 1], ['gnat', 1]], false],
  [4, 34, 'AEGIS CORE', 'NULL DRONE + RAMPART ENGINEER + SHIELD PROJECTORS + MINE LAYER + BULWARK + BRUTE', [['null', 1], ['rampart', 1], ['projector', 2], ['minelayer', 1], ['bulwark', 1], ['brute', 1]], true],
  [4, 22, 'FOUNDRY AMBUSH', 'MAGCRANE + MIRAGE WEAVER + ROCKETEER + TESLA + BULWARK + OVERSEER + MITOSIS + CONDOR CARRIER + MINE LAYER', [['magcrane', 1], ['mirage', 1], ['rocketeer', 1], ['tesla', 1], ['bulwark', 1], ['overseer', 1], ['splitter', 1], ['carrier', 1], ['minelayer', 1]], true],
  [4, -8, 'OUTER RING DEFENSE', 'WATCHER + BEHEMOTH SIEGE WALKER + BRUTES + BULWARK + RAMMER + GNATS + SHRIEKER + TETHER WRAITH', [['watcher', 1], ['behemoth', 1], ['brute', 2], ['bulwark', 1], ['rammer', 1], ['gnat', 1], ['shrieker', 1], ['tether', 1]], false],
  [4, -38, 'EXTRACTION LAST STAND', 'HARPOONER + GOLIATH TITAN + BRUTE + MORTAR + LANCER + BOMBERS + WELDER + HATCHER + GNATS', [['harpooner', 1], ['giant', 1], ['brute', 1], ['artillery', 1], ['lancer', 1], ['bomber', 2], ['welder', 1], ['hatcher', 1], ['gnat', 1]], true],
];

// Guaranteed district spawn points for the 10 expansion enemies: one explicit
// trigger point per type so every new hostile appears at least once per run,
// even if a section was pre-cleared or a normal authored wave was skipped.
// [chunk, localZ, typeId, label]
const EXPANSION_SPAWN_POINTS = [
  [0, -44, 'cinder', 'CINDER WALKER'],
  [1, 40, 'sower', 'SOWER'],
  [1, 26, 'underminer', 'UNDERMINER'],
  [1, 8, 'mirage', 'MIRAGE WEAVER'],
  [1, -26, 'harpooner', 'HARPOONER'],
  [2, 40, 'rampart', 'RAMPART ENGINEER'],
  [2, 12, 'null', 'NULL DRONE'],
  [2, -26, 'watcher', 'WATCHER'],
  [3, 12, 'magcrane', 'MAGCRANE'],
  [4, 12, 'vulture', 'VULTURE GUNSHIP'],
];
class Game {
  constructor() {
    this.canvas = $('game');
    this.app = $('app');

    // ---- renderer ---------------------------------------------------------
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch (err) {
      this.fatal('WebGL is not available in this browser. Try enabling hardware acceleration or using a recent desktop browser.');
      throw err;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // ---- scene / camera ---------------------------------------------------
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a16);
    this.scene.fog = new THREE.Fog(0x0a1022, 85, 300);
    this.camera = new THREE.PerspectiveCamera(WEAPON.fovHip, window.innerWidth / window.innerHeight, 0.03, 960);
    this.scene.add(this.camera);

    // ---- systems ----------------------------------------------------------
    const glowTexture = createGlowTexture();
    this.audio = new AudioEngine();
    this.hud = new HUD();
    this.difficulty = loadDifficulty();
    this.difficultyPreset = getPreset(this.difficulty);
    this.applyDifficulty(this.difficulty);
    this.fx = new FX(this.scene, glowTexture);
    this.world = new World(this.scene, this.renderer, this.fx, this.audio);
    this.player = new Player(this.camera, this.world, this.audio);
    this.launcher = new Launcher(this.camera, glowTexture);
    this.rockets = new RocketSystem(this.scene, glowTexture);
    this.gravity = new GravitySystem(this.scene, glowTexture);
    this.lancet = new LancetSystem();
    this.input = new Input(this.canvas);
    this.enemies = new EnemySystem(this);
    this.world.game = this;
    this.pickups = new PickupSystem(this.scene, this.world, this.fx, this.audio);
    this._initWeaponPickupAssets();
    this._initEnemyLights();
    this._initExtractionBeam();

    // deployable support powerups + ADS visor overlay
    this.supportInventory = { turret: 0, drone: 0, decoy: 0 };
    this.selectedSupport = null;
    this._supportNoticeAt = -99;
    this.deployables = new DeployableSystem(this);
    this.visor = new Visor(this);
    // Feedback/VFX lane: lens grime overlay (z 7) + sprint/jetpack dash overlay (z 9)
    this.lensFx = new LensFX(this);
    this.movementFx = new MovementFX(this);
    this.hardGatesOpened = new Array(HARD_SECTION_LOCK_Z.length).fill(false);
    this.districts = new DistrictMechanics(this);
    this._gateBumpAt = -99999;
    this._initHardSectionGates();

    this.ownedWeapons = new Set(['rocket']);
    this.weaponPickups = [];
    this.overdriveTimer = 0;
    this.suppressSpawnWarnings = false;
    this.hintFlags = new Set();
    this.encounters = [];

    // extraction hold + HARD objectives/checkpoints + boss guarantees
    this._holdOverride = null;
    this.hold = {
      active: false,
      started: false,
      progress: 0,
      duration: 0,
      timeLeft: 0,
      playerInside: false,
      wavesDone: 0,
      waveCount: HOLD_WAVE_PLAN.length,
      nextWave: 0,
      outsideWarnT: 0,
      hostilesLeft: 0,
      kills: 0,
    };
    this.hardObjectives = [];
    this.hardObjectiveIndex = 0;
    this.hardCheckpointsReached = [];
    this.checkpoint = null;
    this.checkpointRespawns = 0;
    this.bossSpawnCounts = { giant: 0, behemoth: 0, carrier: 0 };
    this.bossLastSpawnAt = { giant: -99, behemoth: -99, carrier: -99 };
    this._bossSpawnZones = [];

    // ---- laser beam visuals ----------------------------------------------
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    beamGeo.translate(0, 0.5, 0);
    this.beamCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe8ffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.beamGlowMat = new THREE.MeshBasicMaterial({
      color: 0x24d7ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.beamCore = new THREE.Mesh(beamGeo, this.beamCoreMat);
    this.beamGlow = new THREE.Mesh(beamGeo, this.beamGlowMat);
    this.beamCore.frustumCulled = false;
    this.beamGlow.frustumCulled = false;
    this.beamCore.visible = false;
    this.beamGlow.visible = false;
    this.beamCore.renderOrder = 25;
    this.beamGlow.renderOrder = 24;
    this.scene.add(this.beamCore, this.beamGlow);
    // M-99 LANCET rail beam (white-hot core + amber glow)
    this.railCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff7e2,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.railGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.railCore = new THREE.Mesh(beamGeo, this.railCoreMat);
    this.railGlow = new THREE.Mesh(beamGeo, this.railGlowMat);
    this.railCore.frustumCulled = false;
    this.railGlow.frustumCulled = false;
    this.railCore.visible = false;
    this.railGlow.visible = false;
    this.railCore.renderOrder = 27;
    this.railGlow.renderOrder = 26;
    this.scene.add(this.railCore, this.railGlow);
    this.railBeamT = 0;

    // ARC-7 OVERLOAD LANCE state
    this.arcCharge = 0;
    this.arcHitGap = 0;
    this.arcBeamHeld = false;
    this.arcOverloadCooldown = 0;
    this.laserOverloadCount = 0;
    this.arcOverdrive = false;
    this.arcOverdriveT = 0;
    this.arcOverdriveChainT = 0;
    this.laserOverdriveCount = 0;
    this.arcOverdriveChains = 0;
    this._arcOverdriveOrigin = new THREE.Vector3();
    this._beamColCoreA = new THREE.Color(0xe8ffff);
    this._beamColCoreB = new THREE.Color(0xffffff);
    this._beamColGlowA = new THREE.Color(0x24d7ff);
    this._beamColGlowB = new THREE.Color(0xffd76a);
    this.beamChargeLevel = 0;

    this.beamT = 0;
    this.laserSoundT = -1;
    this.laserImpactT = -1;
    this._laserCrackleT = -1;
    this.overdriveFxAcc = 0;
    this._jetWasActive = false;
    this._jetThrustT = 0;
    this._jetLensT = 0;
    this._landCountSeen = 0;
    this._hadShield = false;
    this.delayedBlasts = [];
    this.blastQueue = [];

    // ---- movement diagnostics (H captures a report for bug reports) -------
    this._diagOpen = false;
    this._moveTrace = [];
    this._moveWindow = { t: 0, fwd: 0, lat: 0, dist: 0, frames: 0, stall: 0 };
    this._diagHasPrev = false;
    this._diagPrevX = 0;
    this._diagPrevZ = 0;
    this._lastMoveDiag = null;
    this._lastMoveDiagPerf = 0;
    this._lastMoveDiagJson = '';
    this._autoMoveAt = -99999;
    this._diagEvents = [];

    // ---- mutable run state ------------------------------------------------
    this.state = 'menu'; // menu | starting | playing | paused | cleared | dying | victory | defeat
    this.locked = false;
    this.fallback = false;
    this.resuming = false;
    this.expectingUnlock = false;
    this.lockTimeout = null;

    this.menuTime = 0;
    this.elapsed = 0;
    this.finishTime = 0;
    this.score = 0;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.maxChain = 1;
    this.clearTimer = 0;
    this.kills = 0;
    this.bossKills = 0;
    this._extraction = null;
    this._hideExtractionBeam(true);
    this.deathTimer = 0;
    this.deathTotal = 0;
    this.deathElapsed = 0;
    this.deathCanRespawn = false;
    this.deathCause = '';
    this.deathCheckpointName = null;
    this.deathTickedSecond = -1;
    this._deathScreenShown = false;
    this._deathCam = null;
    // Run stats + extraction cinematic state
    this.kills = 0;
    this.bossKills = 0;
    this.clearTimer = 0;
    this._extraction = null;

    this.fov = WEAPON.fovHip;
    this.fovKick = 0;
    this.damageFlash = 0;
    this.screenFlash = 0;
    this.bufferHeight = 900;
    // Smoothed adaptive-music drivers (route progress / combat heat).
    this.musicLevel = 0.26;
    this.musicHeat = 0.16;

    // ---- gamepad menu / overlay state ------------------------------------
    this.menuFocus = 3; // 0 = EASY, 1 = MEDIUM, 2 = HARD, 3 = START RUN
    this._padActionCooldown = 0;
    this._padNavX = 0;
    this._padNavY = 0;
    this._padNavRepeat = 0;
    this._laserRumbleT = -1;

    this.best = this.loadBest();
    this.lastTs = performance.now();

    this._bindUI();
    this._bindMenuMusic();
    this._bindPointerLock();
    this._bindGamepad();
    this._resize();
    window.addEventListener('resize', () => this._resize());

    // initial state: boot/loading screen while the city preloads
    this.bootReady = false;
    this._bootCancelled = false;
    this._loadingPct = 0;
    this._bootStart = performance.now();
    this.state = 'loading';
    this.resetRun();
    this.state = 'loading';
    this.hud.setState('loading');
    this.hud.showOverlay(null);
    this.hud.setBest(this.best);
    this.launcher.setVisible(false);
    this.updateMenu(0);

    this._installDebugApi();
    this._setLoadingUI(0, 'INITIALIZING RENDER PIPELINE', 'Establishing boot sequence…', 0);
    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);
    this._bootPromise = this._runBootSequence();
  }

  // =========================================================================
  // Boot / loading screen + preload
  // =========================================================================

  _setLoadingUI(pct, status, detail, step = 0) {
    const p = Math.round(clamp(Number.isFinite(pct) ? pct : 0, 0, 100));
    this._loadingPct = p;
    const fill = $('loading-fill');
    const pctEl = $('loading-pct');
    const statusEl = $('loading-status');
    const detailEl = $('loading-detail');
    if (fill) fill.style.width = `${p}%`;
    if (pctEl) pctEl.textContent = `${p}%`;
    if (statusEl && status) statusEl.textContent = status;
    if (detailEl && detail) detailEl.textContent = detail;
    const steps = document.querySelectorAll('.load-step');
    for (const el of steps) {
      const idx = Number(el.dataset.step || 0);
      el.classList.toggle('active', idx === step && p < 100);
      el.classList.toggle('done', idx < step || p >= 100);
    }
  }

  _hideLoadingScreen(immediate = false) {
    const el = $('loading-screen');
    if (!el) return;
    el.classList.add('done');
    el.setAttribute('aria-hidden', 'true');
    if (immediate) {
      el.style.display = 'none';
    } else {
      setTimeout(() => {
        el.style.display = 'none';
      }, 520);
    }
  }

  _cancelBootForDebug() {
    this._bootCancelled = true;
    this.bootReady = true;
    this._hideLoadingScreen(true);
  }

  /** Yield to the browser so the loading bar/animations can paint. */
  _bootYield() {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  async _runBootSequence() {
    const cancelled = () => this._bootCancelled;
    const yieldFrame = () => this._bootYield();
    try {
      // Let the loading screen paint before any heavy work.
      await yieldFrame();
      await yieldFrame();
      if (cancelled()) return;

      this._setLoadingUI(6, 'INITIALIZING RENDER PIPELINE', 'Warming WebGL + core materials…', 0);
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch (err) {}
      await yieldFrame();
      if (cancelled()) return;

      // Build every district once so geometry, neon attachments and materials
      // are generated before the menu is shown.
      const districtNames = ['HARBOR ROW', 'IRONWORKS', 'OLD TOWN', 'CIVIC MILE', 'THE CORE'];
      for (let k = 0; k < NUM_CHUNKS; k++) {
        if (cancelled()) return;
        this._setLoadingUI(14 + (k / NUM_CHUNKS) * 42, 'STREAMING FIVE DISTRICTS', `District ${k + 1}/${NUM_CHUNKS} · ${districtNames[k] || 'CITY'}`, 1);
        await yieldFrame();
        if (cancelled()) return;
        this.world.updateChunks(-k * CHUNK_LEN);
        this._bootStepsDone = (this._bootStepsDone || 0) + 1;
        await yieldFrame();
      }
      if (cancelled()) return;

      this._setLoadingUI(62, 'NEON + SHADERS', 'Compiling neon, glass, shadows + city glow…', 2);
      await yieldFrame();
      if (cancelled()) return;
      // Restore the menu/spawn streaming window, then compile and warm both the
      // menu flyover and the first-person street view (so the menu doesn't hitch).
      this.world.updateChunks(PLAYER.spawn.z);
      this.updateMenu(0);
      try {
        this.renderer.compile(this.scene, this.camera);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {}
      await yieldFrame();
      if (cancelled()) return;

      const cam = this.camera;
      try {
        cam.position.set(this.player.pos.x, this.player.pos.y + this.player.eye + 0.05, this.player.pos.z);
        cam.rotation.set(0, 0, 0);
        cam.fov = WEAPON.fovHip;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        this.launcher.setVisible(true);
        this.world.updateShadowFocus(this.player.pos.x, this.player.pos.z);
        this.renderer.compile(this.scene, cam);
        this.renderer.render(this.scene, cam);
      } catch (err) {}
      await yieldFrame();
      if (cancelled()) return;

      this.launcher.setVisible(false);
      this._setLoadingUI(82, 'PRELOADING COMBAT SYSTEMS', 'Warming wreckage FX, pickups, weapons + HUD…', 3);
      await yieldFrame();
      if (cancelled()) return;
      try {
        this.renderer.compile(this.scene, cam);
      } catch (err) {}
      await yieldFrame();
      if (cancelled()) return;

      this._setLoadingUI(93, 'FINALIZING AUDIO + OPTIONS', 'Calibrating adaptive music + district atmosphere…', 3);
      this.updateMenu(0);
      await yieldFrame();
      await yieldFrame();
      if (cancelled()) return;

      const elapsed = performance.now() - this._bootStart;
      if (elapsed < 650) await new Promise((r) => setTimeout(r, 650 - elapsed));
      if (cancelled()) return;
      this._setLoadingUI(100, 'SYSTEMS READY', 'Entering Harbor Row', 4);
      await new Promise((r) => setTimeout(r, 190));
      if (cancelled()) return;

      this.bootReady = true;
      this.state = 'menu';
      this.menuTime = 0;
      this.lastTs = performance.now();
      this.hud.setState('menu');
      this.hud.showOverlay('menu');
      this.hud.setBest(this.best);
      this.launcher.setVisible(false);
      this.updateMenu(0);
      this._hideLoadingScreen();
    } catch (err) {
      // Never trap the player behind the loading screen if preload hits an edge case.
      if (!cancelled()) {
        this.bootReady = true;
        this.state = 'menu';
        this.hud.setState('menu');
        this.hud.showOverlay('menu');
        this.hud.setBest(this.best);
        this.launcher.setVisible(false);
        this.updateMenu(0);
        this._hideLoadingScreen();
      }
    }
  }

  // =========================================================================
  // Setup helpers
  // =========================================================================

  fatal(message) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:32px;background:#07080b;text-align:center;font-family:monospace;line-height:1.6;color:#f3ecdf';
    box.textContent = message;
    document.body.appendChild(box);
  }

  _bindUI() {
    const wire = (id, fn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.resume();
        this.audio.uiClick();
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        fn();
      });
    };
    wire('btn-start', () => this.startNewRun());
    wire('btn-resume', () => this.resumeRun());
    wire('btn-restart-pause', () => this.startNewRun());
    wire('btn-title-pause', () => this.goToMenu());
    wire('btn-restart-win', () => this.startNewRun());
    wire('btn-title-win', () => this.goToMenu());
    wire('btn-restart-lose', () => this.startNewRun());
    wire('btn-title-lose', () => this.goToMenu());
    wire('btn-diff-easy', () => this.setDifficulty('easy'));
    wire('btn-diff-medium', () => this.setDifficulty('medium'));
    wire('btn-diff-hard', () => this.setDifficulty('hard'));
    wire('btn-diag-close', () => this._closeMoveDiag());
    wire('btn-diag-copy', () => this._copyMoveDiag());
    wire('btn-diag-download', () => this._downloadMoveDiag());
    wire('btn-diag-fresh', () => {
      const report = this.buildMoveReport('manual', 'fresh snapshot');
      this._lastMoveDiag = report;
      this._lastMoveDiagPerf = performance.now();
      this._renderMoveDiag(report);
    });
  }

  _bindGamepad() {
    window.addEventListener('gamepadchange', (event) => this._onGamepadChange(event));
  }

  _onGamepadChange(event) {
    const detail = (event && event.detail) || {};
    this._clearPadFocus();
    if (detail.connected) {
      const name = detail.name || 'Controller';
      const layoutLabel = detail.layoutLabel || 'Controller';
      this.hud.toast({
        site: 'CONTROLLER CONNECTED',
        sub: [{ text: `${name} · ${layoutLabel} · BLUETOOTH / USB READY`, hot: true }],
        points: null,
      });
    } else {
      this.hud.toast({
        site: 'CONTROLLER DISCONNECTED',
        sub: [{ text: 'KEYBOARD + MOUSE READY' }],
        points: null,
      });
    }
    this._updateControllerHints();
  }

  _bindMenuMusic() {
    this._onMenuGesture = (e) => {
      if (this.state !== 'menu') return;
      const id = e && e.target && e.target.id;
      // Starting/restarting a run jumps straight into the district theme.
      if (id === 'btn-start' || id === 'btn-restart-pause' || id === 'btn-restart-win' || id === 'btn-restart-lose') return;
      this._startMenuMusic();
    };
    window.addEventListener('pointerdown', this._onMenuGesture, { passive: true });
    window.addEventListener('keydown', this._onMenuGesture);
  }

  _startMenuMusic() {
    if (!this.audio) return;
    this.audio.resume();
    if (this.audio.setMusicTheme) this.audio.setMusicTheme('menu');
    if (this.audio.setMusicIntensity) this.audio.setMusicIntensity(0.62);
    if (this.audio.setCombatHeat) this.audio.setCombatHeat(0.38);
    if (this.audio.startMusic) this.audio.startMusic();
  }

  _bindPointerLock() {
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked) {
        if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
          this.enterPlaying(true);
        } else if (this.state === 'playing' && this.fallback) {
          this.fallback = false;
          this.locked = true;
          this.input.fallbackLook = false;
          this.input.reset();
          this.hud.setFallbackHint(false);
        }
        return;
      }
      if (this.state === 'playing' && !this.expectingUnlock) {
        this.pauseRun();
      }
    });
    document.addEventListener('pointerlockerror', () => {
      if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
        this.enterPlayingFallback();
      }
    });
  }

  _clearLockTimeout() {
    if (this.lockTimeout) {
      clearTimeout(this.lockTimeout);
      this.lockTimeout = null;
    }
  }

  _requestPointerLock() {
    this._clearLockTimeout();
    this.lockTimeout = setTimeout(() => {
      this.lockTimeout = null;
      if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
        this.enterPlayingFallback();
      }
    }, 600);
    try {
      const maybePromise = this.canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
            this.enterPlayingFallback();
          }
        });
      }
    } catch (err) {
      this.enterPlayingFallback();
    }
  }

  _releasePointerLock() {
    this._clearLockTimeout();
    this.expectingUnlock = true;
    this.locked = false;
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch (err) {
        /* ignore */
      }
    }
    setTimeout(() => {
      this.expectingUnlock = false;
    }, 140);
  }

  _resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.bufferHeight = size.y;
  }

  // =========================================================================
  // Persistence
  // =========================================================================

  loadBest() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data.score !== 'number' || typeof data.time !== 'number') return null;
      return data;
    } catch (err) {
      return null;
    }
  }

  saveBest(best) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
    } catch (err) {
      /* ignore */
    }
  }

  // =========================================================================
  // Difficulty
  // =========================================================================

  /**
   * Apply a difficulty preset to the shared tuning objects. Safe to call
   * repeatedly; ENEMIES is always rescaled from ENEMY_BASE so retries and mode
   * switches never compound multipliers.
   */
  applyDifficulty(mode) {
    const preset = getPreset(mode);
    this.difficulty = preset.id;
    this.difficultyPreset = preset;

    ENEMIES.maxAlive = preset.enemyMaxAlive;
    ENEMIES.initial = preset.enemyInitial;
    ENEMIES.spawnMin = ENEMY_BASE.spawnMin * preset.spawnIntervalMult;
    ENEMIES.spawnMax = ENEMY_BASE.spawnMax * preset.spawnIntervalMult;
    ENEMIES.initialDelay = ENEMY_BASE.initialDelay + preset.spawnDelayBonus;

    PLAYER.regenDelay = preset.regenDelay;
    PLAYER.regenRate = preset.regenRate;

    if (this.hud) this.hud.setDifficultyUI(preset.id);
    return preset;
  }

  _difficultyLabel() {
    if (this.difficultyPreset && this.difficultyPreset.label) return this.difficultyPreset.label;
    return String(this.difficulty || '').toUpperCase();
  }

  /** Select + persist a mode and apply it immediately. Returns the mode key or null. */
  setDifficulty(mode) {
    if (typeof mode !== 'string') return null;
    const key = mode.trim().toLowerCase();
    if (!DIFFICULTY_MODES.includes(key)) return null;
    this.applyDifficulty(key);
    saveDifficulty(key);
    return key;
  }

  // =========================================================================
  // Run lifecycle
  // =========================================================================

  resetRun() {
    this.applyDifficulty(this.difficulty);
    this._resetHold();
    this._hideExtractionBeam(true);
    this._extraction = null;
    this._extractFxT = 0;
    this.world.reset();
    this.player.reset();
    this._landCountSeen = 0;
    this.launcher.reset();
    this.rockets.clear();
    if (this.gravity) this.gravity.clear();
    if (this.gravity && this.gravity.resetStats) this.gravity.resetStats();
    if (this.lancet) this.lancet.clear();
    if (this.lancet && this.lancet.resetStats) this.lancet.resetStats();
    this.fx.clear();
    this.input.reset();
    this.input.fallbackLook = false;
    this._clearWeaponPickups();
    this.ownedWeapons = new Set(['rocket']);
    this.supportInventory = { turret: 0, drone: 0, decoy: 0 };
    this.selectedSupport = null;
    this._supportNoticeAt = -99;
    if (this.deployables) this.deployables.reset();
    if (this.visor) this.visor.reset();
    if (this.lensFx) this.lensFx.reset();
    if (this.movementFx) this.movementFx.reset();
    this.overdriveTimer = 0;
    this.suppressSpawnWarnings = false;
    this.hintFlags.clear();
    this._buildEncounters();
    if (this.pickups) this.pickups.reset();
    this.hud.resetRun();
    this.hud.setUnlocked(this.ownedWeapons);
    this.hud.setOverlayFx(0, 0);
    this.enemies.reset();
    this._resetHardRunState();
    if (this.districts) this.districts.reset();

    this.elapsed = 0;
    this.finishTime = 0;
    this.score = 0;
    this.kills = 0;
    this.bossKills = 0;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.maxChain = 1;
    this.clearTimer = 0;
    this.deathTimer = 0;
    this.deathTotal = 0;
    this.deathElapsed = 0;
    this.deathCanRespawn = false;
    this.deathCause = '';
    this.deathCheckpointName = null;
    this.deathTickedSecond = -1;
    this._deathScreenShown = false;
    this._deathCam = null;
    this.damageFlash = 0;
    this.screenFlash = 0;
    this.fovKick = 0;
    this._heartbeatT = 0;
    this.delayedBlasts.length = 0;
    this.blastQueue.length = 0;
    this.beamT = 0;
    this.railBeamT = 0;
    this.laserSoundT = -1;
    this.laserImpactT = -1;
    this._laserRumbleT = -1;
    this._resetArcState(true);
    this.overdriveFxAcc = 0;
    this._jetWasActive = false;
    this._jetThrustT = 0;
    this._jetLensT = 0;
    this._hadShield = false;
    this._padNavX = 0;
    this._padNavY = 0;
    this._padNavRepeat = 0;
    this.hideLaserBeam();
    this.hideRailBeam();
    if (this.audio.stopMusic) this.audio.stopMusic();
    this.musicLevel = 0.26;
    this.musicHeat = 0.16;
    this.fov = WEAPON.fovHip;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.player.aiming = false;

    this._resetEnemyLights();
    this.world.updateShadowFocus(PLAYER.spawn.x, PLAYER.spawn.z);
    if (this._hardGates) for (const gate of this._hardGates) gate.group.visible = false;
    if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(true);
    this._resetMoveTrace();
    this._diagEvents.length = 0;
    this._lastMoveDiag = null;
    this._lastMoveDiagPerf = 0;
    this._lastMoveDiagJson = '';
    this._autoMoveAt = -99999;
    if (this._diagOpen) this._closeMoveDiag();
  }

  startNewRun() {
    if (this.state === 'loading') return;
    this._clearLockTimeout();
    this.audio.resume();
    this.applyDifficulty(this.difficulty);
    this.resetRun();

    this.state = 'starting';
    this.resuming = false;
    this.fallback = false;
    this.locked = false;
    this.hud.setState('starting');
    this.hud.showOverlay(null);
    this.player.syncCamera();
    this.launcher.setVisible(true);
    this.camera.fov = WEAPON.fovHip;
    this.camera.updateProjectionMatrix();
    this._requestPointerLock();
  }

  resumeRun() {
    if (this.state !== 'paused') return;
    this.audio.resume();
    this.resuming = true;
    this._requestPointerLock();
  }

  pauseRun() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this._padActionCooldown = 0.25;
    this.player.aiming = false;
    this.fallback = false;
    this.input.fallbackLook = false;
    this.input.reset();
    this.beamT = 0;
    this.hideLaserBeam();
    this.hideRailBeam();
    this._resetArcState(false);
    if (this.audio.stopMusic) this.audio.stopMusic();
    this._releasePointerLock();
    this.hud.setFallbackHint(false);
    this.hud.openPause(this);
    this.hud.setState('paused');
  }

  goToMenu() {
    if (!['paused', 'victory', 'defeat'].includes(this.state)) return;
    this._clearLockTimeout();
    this.locked = false;
    this.fallback = false;
    this.resuming = false;
    this._releasePointerLock();
    this.resetRun();
    this.state = 'menu';
    this.menuTime = 0;
    this.menuFocus = 3;
    this._padNavX = 0;
    this._padNavY = 0;
    this._padNavRepeat = 0;
    this.hud.setState('menu');
    this.hud.showOverlay('menu');
    this.hud.setBest(this.best);
    this.launcher.setVisible(false);
    this.updateMenu(0);
    // The title button click is a user gesture, so the menu theme can play now.
    this._startMenuMusic();
  }

  enterPlaying(locked) {
    this._clearLockTimeout();
    this.state = 'playing';
    this.locked = !!locked;
    this.fallback = !locked;
    this.resuming = false;
    this._padActionCooldown = 0.25;
    this.input.fallbackLook = !locked;
    this.input.reset();
    this.lastTs = performance.now();
    this.hud.setState('playing');
    this.hud.showOverlay(null);
    this.launcher.setVisible(true);
    this.hud.setFallbackHint(!locked);
    this.audio.resume();
    this.musicLevel = 0.26;
    this.musicHeat = 0.16;
    if (this.audio.setMusicDistrict) this.audio.setMusicDistrict(this.world.chunkIndexAtZ(this.player.pos.z));
    if (this.audio.setMusicIntensity) this.audio.setMusicIntensity(this.musicLevel);
    if (this.audio.setCombatHeat) this.audio.setCombatHeat(this.musicHeat);
    if (this.audio.startMusic) this.audio.startMusic();
    this.player.syncCamera();
    this.hud.update(this);
  }

  enterPlayingFallback() {
    this.enterPlaying(false);
  }

  // =========================================================================
  // Objective / route helpers
  // =========================================================================

  getRouteInfo() {
    const t = this.world.target;
    const startZ = PLAYER.spawn.z;
    const span = Math.max(1, startZ - t.z);
    const progress = clamp((startZ - this.player.pos.z) / span, 0, 1);
    const dist = Math.hypot(this.player.pos.x - t.x, this.player.pos.z - t.z);
    return {
      progress,
      dist,
      district: this.world.districtNameAt(this.player.pos.z),
      chunk: this.world.chunkIndexAtZ(this.player.pos.z) + 1,
      chunks: NUM_CHUNKS,
    };
  }

  // =========================================================================
  // Weapon supply cases (build-up loadout)
  // =========================================================================

  _makeWeaponLabelTexture(text, colorHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 144;
    const ctx = c.getContext('2d');
    const col = '#' + colorHex.toString(16).padStart(6, '0');
    ctx.clearRect(0, 0, 512, 144);
    ctx.fillStyle = 'rgba(9, 11, 15, 0.86)';
    ctx.beginPath();
    const r = 14;
    ctx.moveTo(r, 4);
    ctx.lineTo(512 - r - 24, 4);
    ctx.lineTo(512 - 4, 24);
    ctx.lineTo(512 - 4, 140 - r);
    ctx.quadraticCurveTo(512 - 4, 140, 512 - 4 - r, 140);
    ctx.lineTo(r, 140);
    ctx.quadraticCurveTo(4, 140, 4, 140 - r);
    ctx.lineTo(4, 4 + r);
    ctx.quadraticCurveTo(4, 4, 4 + r, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(16, 20, 8, 104);
    ctx.font = '800 45px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4efe6';
    ctx.fillText(text, 42, 58);
    ctx.font = '700 21px "SF Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = col;
    ctx.fillText('WEAPON CASE // WALK OVER TO RECOVER', 42, 108);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _initWeaponPickupAssets() {
    this.weaponPickupGroup = new THREE.Group();
    this.weaponPickupGroup.name = 'weapon-supplies';
    this.scene.add(this.weaponPickupGroup);
    this.weaponPickupTemplates = {};
    const std = (opts) => new THREE.MeshStandardMaterial({ ...opts });
    const propKit = getPropKit();
    const PT = propKit.textures;
    const caseKit = getWeaponCaseMaterials();
    const metalMaps = {
      map: PT.metal,
      bumpMap: PT.metalBump,
      bumpScale: 0.014,
      roughnessMap: PT.metalRough,
      metalnessMap: PT.metalRough,
    };
    const mats = {
      dark: std({ ...metalMaps, color: 0x495159, roughness: 0.62, metalness: 0.7 }),
      steel: std({ ...metalMaps, color: 0xc2cad1, roughness: 0.44, metalness: 0.9 }),
      body: std({ ...metalMaps, color: 0x59655b, roughness: 0.62, metalness: 0.5 }),
      rubber: std({
        map: PT.tire,
        bumpMap: PT.tire,
        bumpScale: 0.02,
        roughnessMap: PT.metalRough,
        metalnessMap: PT.metalRough,
        color: 0x4c5158,
        roughness: 0.94,
        metalness: 0.08,
      }),
    };
    const geo = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cylZ: (() => {
        const g = new THREE.CylinderGeometry(1, 1, 1, 14);
        g.rotateX(Math.PI / 2);
        return g;
      })(),
      ring: (() => {
        const g = new THREE.RingGeometry(1.25, 1.52, 48);
        g.rotateX(-Math.PI / 2);
        return g;
      })(),
      ring2: (() => {
        const g = new THREE.RingGeometry(1.95, 2.08, 48);
        g.rotateX(-Math.PI / 2);
        return g;
      })(),
      beam: (() => {
        const g = new THREE.CylinderGeometry(0.14, 0.07, 9, 14, 1, true);
        g.translate(0, 4.5, 0);
        return g;
      })(),
    };
    this.weaponPickupGeo = geo;
    const addBox = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo.box, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo.cylZ, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };

    for (const id of WEAPON_SUPPLY_ORDER) {
      const def = WEAPONS[id];
      const color = WEAPON_PICKUP_COLORS[id];
      const root = new THREE.Group();
      root.name = `weapon-supply-${id}`;
      // pedestal rings + beacon
      const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
      const ring = new THREE.Mesh(geo.ring, ringMat);
      ring.position.y = 0.06;
      ring.renderOrder = 3;
      root.add(ring);
      const ringMat2 = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
      const ring2 = new THREE.Mesh(geo.ring2, ringMat2);
      ring2.position.y = 0.07;
      ring2.renderOrder = 3;
      root.add(ring2);
      const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true, toneMapped: false });
      const beam = new THREE.Mesh(geo.beam, beamMat);
      beam.renderOrder = 2;
      root.add(beam);
      const glowMat = new THREE.SpriteMaterial({ map: this.fx.glowTexture, color, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.7, depthWrite: false, fog: false });
      const glow = new THREE.Sprite(glowMat);
      glow.position.y = 1.55;
      glow.scale.setScalar(2.6);
      root.add(glow);
      // Prop-kit materials: armoured sci-fi weapon crate with panel seams,
      // hazard band, corner braces, latches, emissive accents and a name decal.
      const labelTex = this._makeWeaponLabelTexture(def.name, color);
      const accent = caseKit.accentFor(color);
      const crate = new THREE.Group();
      crate.name = 'weapon-crate';
      root.add(crate);
      addBox(crate, caseKit.body, 0.94, 0.36, 0.62, 0, 0.23, 0);
      addBox(crate, caseKit.lid, 1.0, 0.085, 0.67, 0, 0.4525, 0);
      addBox(crate, mats.dark, 0.72, 0.02, 0.44, 0, 0.505, 0);
      addBox(crate, caseKit.hazard, 0.95, 0.075, 0.635, 0, 0.345, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(crate, mats.steel, 0.075, 0.4, 0.075, sx * 0.455, 0.23, sz * 0.295);
        }
      }
      for (const sx of [-1, 1]) {
        addBox(crate, mats.dark, 0.12, 0.1, 0.05, sx * 0.26, 0.45, 0.325);
        addBox(crate, mats.steel, 0.07, 0.045, 0.056, sx * 0.26, 0.45, 0.33);
        addBox(crate, accent, 0.022, 0.07, 0.48, sx * 0.478, 0.23, 0);
      }
      addBox(crate, accent, 0.32, 0.025, 0.016, 0, 0.455, 0.339);
      addBox(crate, accent, 0.34, 0.012, 0.03, 0, 0.519, 0.16);
      const decalMat = new THREE.MeshStandardMaterial({
        map: labelTex,
        emissiveMap: labelTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.38,
        alphaTest: 0.1,
        roughness: 0.48,
        metalness: 0.18,
      });
      addBox(crate, decalMat, 0.6, 0.168, 0.008, 0, 0.215, 0.3145);
      // floating weapon silhouette
      const spin = new THREE.Group();
      spin.name = 'pickup-spin';
      spin.position.y = 1.55;
      root.add(spin);
      if (id === 'nailer') {
        addBox(spin, mats.body, 0.2, 0.24, 1.05, 0, 0, 0);
        addBox(spin, mats.dark, 0.12, 0.08, 1.15, 0, 0.15, -0.05);
        addCyl(spin, mats.steel, 0.05, 0.72, 0, 0.04, -0.82);
        addBox(spin, accent, 0.21, 0.05, 0.22, 0, 0.04, -0.38);
        addBox(spin, mats.dark, 0.13, 0.38, 0.2, 0, -0.26, -0.08, 0.18, 0, 0);
        addBox(spin, mats.rubber, 0.1, 0.22, 0.2, 0, -0.18, 0.32, -0.25, 0, 0);
        addBox(spin, mats.body, 0.16, 0.2, 0.34, 0, 0.02, 0.62);
      } else if (id === 'grenade') {
        addCyl(spin, mats.dark, 0.2, 1.15, 0, 0.04, -0.15);
        addCyl(spin, accent, 0.225, 0.08, 0, 0.04, -0.62);
        addCyl(spin, mats.body, 0.3, 0.44, 0, 0.04, 0.06);
        addCyl(spin, mats.steel, 0.31, 0.06, 0, 0.04, -0.14);
        addCyl(spin, accent, 0.31, 0.06, 0, 0.04, 0.26);
        addBox(spin, mats.dark, 0.12, 0.08, 0.85, 0, 0.3, 0.0);
        addBox(spin, mats.rubber, 0.12, 0.3, 0.16, 0, -0.24, 0.25, -0.25, 0, 0);
        addBox(spin, mats.body, 0.26, 0.3, 0.44, 0, 0.0, 0.5);
      } else if (id === 'seeker') {
        addBox(spin, mats.body, 0.5, 0.34, 0.84, 0, 0.0, 0.08);
        for (const ty of [-0.1, 0.16]) {
          addCyl(spin, mats.dark, 0.16, 0.95, 0, ty, -0.34);
          addCyl(spin, accent, 0.175, 0.07, 0, ty, -0.74);
          addCyl(spin, std({ color: 0x1a2a33, roughness: 0.3, emissive: 0x9d8bff, emissiveIntensity: 1.6 }), 0.1, 0.05, 0, ty, -0.8);
        }
        addBox(spin, mats.dark, 0.18, 0.24, 0.36, 0.32, 0.14, -0.02);
        addBox(spin, accent, 0.08, 0.18, 0.1, 0.32, 0.14, -0.22);
        addBox(spin, mats.rubber, 0.13, 0.32, 0.16, 0, -0.26, 0.28, -0.25, 0, 0);
        addBox(spin, mats.body, 0.24, 0.32, 0.36, 0, 0.02, 0.64);
      } else if (id === 'laser') {
        addBox(spin, mats.body, 0.34, 0.32, 1.12, 0, 0.04, 0.0);
        addBox(spin, mats.dark, 0.26, 0.14, 0.5, 0, 0.24, -0.08);
        addBox(spin, mats.steel, 0.1, 0.12, 1.1, -0.14, 0.06, -0.92);
        addBox(spin, mats.steel, 0.1, 0.12, 1.1, 0.14, 0.06, -0.92);
        for (let i = 0; i < 4; i++) addCyl(spin, accent, 0.12, 0.08, 0, 0.06, -0.48 - i * 0.2);
        addCyl(spin, accent, 0.085, 0.08, 0, 0.06, -1.52);
        addCyl(spin, std({ color: 0x103a44, roughness: 0.3, emissive: 0x5ff2ff, emissiveIntensity: 2.4 }), 0.085, 0.24, 0.27, 0.03, 0.28);
        addBox(spin, mats.rubber, 0.13, 0.32, 0.16, 0, -0.26, 0.34, -0.25, 0, 0);
        addBox(spin, mats.body, 0.26, 0.3, 0.4, 0, 0.04, 0.7);
      } else if (id === 'railgun') {
        addBox(spin, mats.body, 0.28, 0.3, 0.95, 0, 0.04, 0.1);
        addBox(spin, mats.dark, 0.2, 0.16, 0.42, 0, 0.22, 0.06);
        addBox(spin, mats.steel, 0.09, 0.1, 1.3, -0.15, 0.06, -0.72);
        addBox(spin, mats.steel, 0.09, 0.1, 1.3, 0.15, 0.06, -0.72);
        for (let i = 0; i < 4; i++) addCyl(spin, accent, 0.14, 0.07, 0, 0.06, -0.3 - i * 0.2);
        addCyl(spin, accent, 0.1, 0.12, 0, 0.06, -1.38);
        addBox(spin, mats.dark, 0.24, 0.12, 0.34, 0, 0.24, -0.38);
        addBox(spin, mats.rubber, 0.13, 0.32, 0.16, 0, -0.26, 0.36, -0.25, 0, 0);
        addBox(spin, mats.body, 0.26, 0.3, 0.4, 0, 0.04, 0.66);
        addBox(spin, accent, 0.3, 0.06, 0.18, 0, 0.06, -0.1);
      } else if (id === 'gravity') {
        addBox(spin, mats.body, 0.44, 0.38, 0.86, 0, 0.02, 0.12);
        addCyl(spin, mats.dark, 0.23, 0.72, 0, 0.02, -0.48);
        addCyl(spin, accent, 0.26, 0.08, 0, 0.02, -0.84);
        addCyl(spin, std({ color: 0x16062e, roughness: 0.3, emissive: 0xa67dff, emissiveIntensity: 2.2 }), 0.17, 0.16, 0, 0.02, -0.92);
        addCyl(spin, accent, 0.3, 0.06, 0, 0.02, -0.36);
        addBox(spin, mats.dark, 0.3, 0.14, 0.3, 0, 0.25, 0.04);
        addBox(spin, mats.steel, 0.1, 0.1, 0.5, -0.27, 0.02, 0.02);
        addBox(spin, mats.steel, 0.1, 0.1, 0.5, 0.27, 0.02, 0.02);
        addBox(spin, mats.rubber, 0.14, 0.32, 0.17, 0, -0.27, 0.34, -0.25, 0, 0);
        addBox(spin, mats.body, 0.28, 0.3, 0.4, 0, 0.04, 0.64);
        addCyl(spin, accent, 0.11, 0.3, 0, 0.34, 0.2);
      }
      // floating name plate
      const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthWrite: false, depthTest: true, fog: false });
      const label = new THREE.Sprite(labelMat);
      label.position.y = 2.72;
      label.scale.set(4.9, 1.38, 1);
      root.add(label);
      root.userData.template = true;
      this.weaponPickupTemplates[id] = { root, ring, ring2, beam, glow, spin };
    }
  }

  _clearWeaponPickups() {
    if (!this.weaponPickups) return;
    for (const p of this.weaponPickups) this.weaponPickupGroup.remove(p.root);
    this.weaponPickups.length = 0;
  }

  _weaponPickupSpot(chunkIndex, slotIndex) {
    const baseZ = 44;
    const offsets = [
      [0, 0], [4.4, 0], [-4.4, 0], [8.8, 0], [-8.8, 0], [12.5, 0], [-12.5, 0],
      [0, -3.5], [4.4, -3.5], [-4.4, -3.5], [0, 3.5], [8.8, -4], [-8.8, -4],
      [17.2, 0], [-17.2, 0], [17.2, -3.5], [-17.2, -3.5], [0, 6.8], [4.4, 6.8],
      [-4.4, 6.8], [17.2, 4], [-17.2, 4], [21.6, 0], [-21.6, 0], [21.6, -4], [-21.6, -4],
    ];
    const test = new THREE.Vector3();
    const order = offsets.slice(slotIndex % 3 === 0 ? 0 : slotIndex % 3 === 1 ? 1 : 2).concat(offsets);
    const accepts = (x, wz) => {
      const gy = this.world.groundHeightAt(x, wz);
      if (Math.abs(gy) > 0.45) return null;
      test.set(x, gy + 1.15, wz);
      if (this.world.sphereHit(test, 0.62)) return null;
      if (this.world.carHit(test, 1.15)) return null;
      if (this.world.barrelHit(test, 0.9)) return null;
      for (const p of this.weaponPickups) {
        if (Math.abs(p.x - x) < 2.8 && Math.abs(p.z - wz) < 2.8) return null;
      }
      return { x, z: wz, baseY: gy };
    };
    for (const [dx, dz] of order) {
      const got = accepts(dx, baseZ + dz - chunkIndex * CHUNK_LEN);
      if (got) return got;
    }
    // Wider fallback ring so the busiest district (The Core, 6 cases) still
    // gets one distinct, unobstructed case per weapon.
    for (let ring = 1; ring <= 3; ring++) {
      const step = 4.4 * ring;
      const zs = [0, -4, 4, -8, 8];
      const xs = [0, step, -step, step * 2, -step * 2];
      for (const dz of zs) {
        for (const dx of xs) {
          const got = accepts(dx, baseZ + dz - chunkIndex * CHUNK_LEN);
          if (got) return got;
        }
      }
    }
    const wz = baseZ - chunkIndex * CHUNK_LEN;
    const fx = ((slotIndex % 5) - 2) * 4.8;
    return { x: fx, z: wz, baseY: this.world.groundHeightAt(fx, wz) };
  }

  _spawnWeaponPickup(weaponId, chunkIndex, slotIndex = 0) {
    const template = this.weaponPickupTemplates[weaponId];
    if (!template) return null;
    const spot = this._weaponPickupSpot(chunkIndex, slotIndex);
    const root = template.root.clone(true);
    root.position.set(spot.x, spot.baseY, spot.z);
    root.rotation.y = Math.random() * Math.PI * 2;
    this.weaponPickupGroup.add(root);
    const spin = root.getObjectByName('pickup-spin');
    const def = WEAPONS[weaponId];
    const p = {
      weapon: weaponId,
      chunk: chunkIndex,
      x: spot.x,
      z: spot.z,
      baseY: spot.baseY,
      root,
      spin,
      phase: Math.random() * Math.PI * 2,
      label: def.name,
      color: WEAPON_PICKUP_COLORS[weaponId],
    };
    this.weaponPickups.push(p);
    return p;
  }

  _updateWeaponSupplies(dt, active) {
    const player = this.player;
    const curChunk = this.world.chunkIndexAtZ(player.pos.z);
    // drop pickups that belong to unloaded / previous chunks
    for (let i = this.weaponPickups.length - 1; i >= 0; i--) {
      const p = this.weaponPickups[i];
      if (p.chunk !== curChunk || !this.world.chunks.has(p.chunk)) {
        this.weaponPickupGroup.remove(p.root);
        this.weaponPickups.splice(i, 1);
      }
    }
    // animate + collect
    for (let i = this.weaponPickups.length - 1; i >= 0; i--) {
      const p = this.weaponPickups[i];
      const t = this.elapsed + p.phase;
      p.root.position.y = p.baseY + 0.02;
      p.root.rotation.y += dt * 0.55;
      if (p.spin) {
        p.spin.rotation.y += dt * 1.35;
        p.spin.rotation.x = Math.sin(t * 1.2) * 0.08;
        p.spin.position.y = 1.65 + Math.sin(t * 2.1) * 0.12;
      }
      const dx = player.pos.x - p.x;
      const dz = player.pos.z - p.z;
      if (active && dx * dx + dz * dz < 2.7 * 2.7 && Math.abs(player.pos.y - p.baseY) < 3.6) {
        this.weaponPickupGroup.remove(p.root);
        this.weaponPickups.splice(i, 1);
        this.unlockWeapon(p.weapon);
      }
    }
    if (!active) return;
    // make sure any weapon whose district has been reached can be recovered here
    let missingSlot = 0;
    for (const id of WEAPON_SUPPLY_ORDER) {
      if (this.ownedWeapons.has(id)) continue;
      if (curChunk < WEAPON_UNLOCK_CHUNK[id]) continue;
      if (this.weaponPickups.some((p) => p.weapon === id)) continue;
      // don't instantly respawn in the same chunk in the same frame it was collected (owned check handles it)
      this._spawnWeaponPickup(id, curChunk, missingSlot);
      missingSlot++;
    }
  }

  unlockWeapon(id) {
    if (!WEAPONS[id] || this.ownedWeapons.has(id)) return false;
    this.ownedWeapons.add(id);
    const st = this.launcher.states[id];
    if (st) {
      st.ammo = WEAPONS[id].magSize;
      st.reloading = false;
      st.reloadT = 0;
      st.cooldown = 0;
    }
    // equip the newly recovered weapon (bypasses the locked check)
    this.launcher.select(id);
    this._resetArcState(true);
    this.hideLaserBeam();
    this.hideRailBeam();
    if (this.audio.weaponUnlock) this.audio.weaponUnlock();
    else this.audio.uiClick();
    this.hud.setUnlocked(this.ownedWeapons);
    const def = WEAPONS[id];
    this.hud.toast({
      site: `${def.name} ACQUIRED`,
      sub: [{ text: `KEY ${def.slot}` }],
      points: null,
    });
    this.screenFlash = Math.max(this.screenFlash, 0.24);
    this.fx.impactSparks(new THREE.Vector3(this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z), '#9fefff', 1.1);
    return true;
  }

  _refillWeapons() {
    for (const id of this.ownedWeapons) {
      const st = this.launcher.states[id];
      if (!st) continue;
      st.ammo = st.def.magSize;
      st.reloading = false;
      st.reloadT = 0;
      st.cooldown = 0;
    }
  }

  // =========================================================================
  // Ground pickups / active powerups
  // =========================================================================

  applyPickup(type) {
    const def = PICKUP_TYPES[type];
    if (!def) return;
    const player = this.player;
    if (type === 'health') {
      const before = player.health;
      const healBonus = this.difficultyPreset ? this.difficultyPreset.pickupHealBonus : 0;
      const heal = (def.heal ?? 40) * (1 + healBonus);
      player.health = Math.min(PLAYER.maxHealth, player.health + heal);
      player.regenDelay = 0;
      this.hud.toast({
        site: 'MEDKIT',
        sub: [{ text: `+${Math.round(player.health - before)} HP` }],
        points: null,
      });
    } else if (type === 'ammo') {
      this._refillWeapons();
      this.hud.toast({ site: 'AMMO REFILLED', points: null });
    } else if (type === 'overdrive') {
      this.overdriveTimer = def.duration ?? 10;
      this.hud.toast({
        site: 'OVERDRIVE',
        sub: [{ text: `${Math.round(this.overdriveTimer)}s`, hot: true }],
        points: null,
      });
    } else if (type === 'shield') {
      player.shield = def.shield ?? 60;
      player.shieldMax = player.shield;
      player.shieldTimer = def.duration ?? 12;
      this.hud.toast({
        site: 'AEGIS',
        sub: [{ text: `${Math.round(player.shield)} SHIELD` }],
        points: null,
      });
    } else if (SUPPORT[type]) {
      const sdef = SUPPORT[type];
      const inv = this.supportInventory;
      const max = sdef.maxCarry ?? 3;
      if ((inv[type] || 0) >= max) {
        this.score += 150;
        this.hud.toast({
          site: `${sdef.name} FULL`,
          sub: [{ text: `MAX ${max}` }],
          points: 150,
        });
      } else {
        inv[type] = (inv[type] || 0) + 1;
        this.hud.toast({
          site: `${sdef.name} ×${inv[type]}`,
          sub: [{ text: `KEY ${sdef.slot}`, hot: true }],
          points: null,
        });
      }
    } else if (type === 'cache') {
      // Rooftop supply cache: big score bonus + resupply + temporary buffs.
      const cacheScore = def.score ?? 500;
      this.score += cacheScore;
      const healBonus = this.difficultyPreset ? this.difficultyPreset.pickupHealBonus : 0;
      const cacheHeal = (def.heal ?? 60) * (1 + healBonus);
      const before = player.health;
      player.health = Math.min(PLAYER.maxHealth, player.health + cacheHeal);
      player.regenDelay = 0;
      if (def.refill) this._refillWeapons();
      if (def.overdrive) this.overdriveTimer = Math.max(this.overdriveTimer, def.overdrive);
      if (def.shield) {
        const sAmt = def.shield;
        player.shield = Math.max(player.shield || 0, sAmt);
        player.shieldMax = Math.max(player.shieldMax || 0, sAmt);
        player.shieldTimer = Math.max(player.shieldTimer || 0, def.duration || 10);
      }
      this.hud.toast({
        site: 'SUPPLY CACHE',
        sub: [{ text: 'RESUPPLIED', hot: true }],
        points: cacheScore,
      });
      this.chainTimer = Math.max(this.chainTimer || 0, 0.01);
    }
    const pickupPos = new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    this.fx.impactSparks(
      new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z),
      '#' + (def.color || 0xffffff).toString(16).padStart(6, '0'),
      1.25,
    );
    if (this.fx.pickupBurst) this.fx.pickupBurst(pickupPos, def.color, type);
    if (type === 'shield' && this.fx.shieldRipple) {
      this.fx.shieldRipple(new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z), 2.6);
    }
    this.screenFlash = Math.max(
      this.screenFlash,
      type === 'overdrive' ? 0.28 : type === 'cache' ? 0.34 : SUPPORT[type] ? 0.22 : 0.16,
    );
  }

  _maybeDrop(pos, chance) {
    if (!this.pickups) return;
    const dropMult = this.difficultyPreset ? this.difficultyPreset.dropChanceMult : 1;
    const scaled = Math.min(1, Math.max(0, chance * dropMult));
    if (Math.random() > scaled) return;
    const r = Math.random();
    const type = r < 0.34 ? 'health' : r < 0.64 ? 'ammo' : r < 0.84 ? 'shield' : 'overdrive';
    const dropPos = new THREE.Vector3(pos.x, 0, pos.z);
    this.pickups.spawnDrop(type, dropPos);
  }

  _damageScale() {
    const overdrive = this.overdriveTimer > 0 ? 1.6 : 1;
    const mode = this.difficultyPreset ? this.difficultyPreset.playerDamageMult : 1;
    return overdrive * mode;
  }

  // =========================================================================
  // Authored wave encounters / checkpoint hints
  // =========================================================================

  _buildEncounters() {
    this.encounters = ENCOUNTER_PLAN.map(([chunk, localZ, label, hint, types, alarm], idx) => ({
      id: idx,
      chunk,
      z: localZ - chunk * CHUNK_LEN,
      label,
      hint,
      types,
      alarm: !!alarm,
      boss: types.some(([typeId]) => BOSS_TYPES.has(typeId)),
      done: false,
    }));
    this.expansionSpawns = EXPANSION_SPAWN_POINTS.map(([chunk, localZ, typeId, label], idx) => ({
      id: idx,
      chunk,
      z: localZ - chunk * CHUNK_LEN,
      typeId,
      label,
      done: false,
    }));
    this.bossSpawnCounts = { giant: 0, behemoth: 0, carrier: 0 };
    this.bossLastSpawnAt = { giant: -99, behemoth: -99, carrier: -99 };
    this._bossSpawnZones = [];
  }

  /** Guaranteed expansion spawn points: one authored trigger per new enemy type. */
  _updateExpansionSpawns() {
    if (this.state !== 'playing' || !Array.isArray(this.expansionSpawns) || !this.expansionSpawns.length) return;
    const pz = this.player.pos.z;
    for (const sp of this.expansionSpawns) {
      if (sp.done) continue;
      if (pz > sp.z) continue;
      if (!this.world.chunks.has(sp.chunk)) continue;
      const pos = this._pickForcedSpawn(sp.typeId);
      if (!pos) continue;
      const wasSuppressed = this.suppressSpawnWarnings;
      this.suppressSpawnWarnings = true;
      const entry = this.enemies._queueSpawn(sp.typeId, pos, 0.35, { ignoreCleared: true });
      this.suppressSpawnWarnings = wasSuppressed;
      if (!entry) continue;
      sp.done = true;
      this.hud.toast({ site: `⚠ ${sp.label}`, points: null });
      if (this.audio.enemyAlert) this.audio.enemyAlert(sp.typeId === 'magcrane' || sp.typeId === 'vulture');
      return; // one guaranteed spawn point per frame, never a burst
    }
  }

  _scaleWaveCount(base, scale, min = 1) {
    return Math.max(min, Math.round((base ?? 1) * scale));
  }

  _randRange(a, b) {
    return a + Math.random() * (b - a);
  }

  _isBossType(typeId) {
    return BOSS_TYPES.has(typeId);
  }

  _bossOnField(typeId) {
    const enemies = this.enemies;
    if (!enemies) return false;
    for (const e of enemies.enemies) if (e.alive && e.typeId === typeId) return true;
    for (const p of enemies.pending) if (p.typeId === typeId) return true;
    return false;
  }

  _canQueueBoss(typeId, allowRecent = false) {
    if (!this._isBossType(typeId)) return true;
    if (this._bossOnField(typeId)) return false;
    if (!allowRecent && this.elapsed - (this.bossLastSpawnAt[typeId] ?? -99) < BOSS_RECENT_COOLDOWN) return false;
    return true;
  }

  _noteBossQueued(typeId) {
    if (!this._isBossType(typeId)) return;
    this.bossSpawnCounts[typeId] = (this.bossSpawnCounts[typeId] || 0) + 1;
    this.bossLastSpawnAt[typeId] = this.elapsed;
  }

  _liveTotal() {
    return this.enemies ? this.enemies.count + this.enemies.pending.length : 0;
  }

  _waveCap() {
    const presetMax = this.difficultyPreset ? this.difficultyPreset.enemyMaxAlive : null;
    return Math.max(4, presetMax != null ? presetMax : ENEMIES.maxAlive);
  }

  _finaleHordeSeconds() {
    return FINALE_HORDE_SECONDS[this.difficulty] ?? FINALE_HORDE_SECONDS.hard;
  }

  _finaleHordeCap() {
    return FINALE_HORDE_CAPS[this.difficulty] ?? FINALE_HORDE_CAPS.hard;
  }

  /**
   * Field cap during the finale surge: +10 over the per-mode hold cap so a
   * saturated courtyard still gets an immediate chaotic burst, with a shared
   * hard ceiling that keeps alive+pending bounded.
   */
  _finaleSurgeCap() {
    return Math.min(FINALE_HORDE_TOTAL_CAP, this._finaleHordeCap() + 10);
  }

  /** Per-type live+pending cap for horde mixers (expansion caps, bosses, support elites). */
  _hordeTypeCap(typeId) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return 0;
    if (typeId === 'giant' || typeId === 'behemoth' || typeId === 'carrier') return 1;
    if (Number.isFinite(spec.maxAlive) && spec.maxAlive > 0) return spec.maxAlive;
    if (typeId === 'minelayer') return spec.minelayerMaxAlive ?? 2;
    if (typeId === 'projector') return spec.projectorMaxAlive ?? 2;
    return 0;
  }

  _hordeTypeAtCap(typeId) {
    const cap = this._hordeTypeCap(typeId);
    if (!(cap > 0)) return false;
    const enemies = this.enemies;
    if (!enemies) return false;
    if (typeof enemies._typeCapReached === 'function') return enemies._typeCapReached(typeId, cap);
    return this._bossOnField(typeId);
  }

  _holdWaveCap() {
    if (this.hold && this.hold.active && this.hold.timeLeft <= this._finaleHordeSeconds() + 1e-6) {
      return Math.min(this._finaleHordeCap(), FINALE_HORDE_TOTAL_CAP);
    }
    return Math.min(24, Math.max(8, this._waveCap() + 3));
  }

  /** Smooth main-side escalation so early authored waves stay gentle and Core waves peak. */
  _routeWaveScale(z) {
    const startZ = PLAYER.spawn.z;
    const span = Math.max(1, startZ - this.world.target.z);
    const depth = clamp((startZ - z) / span, 0, 1);
    return 0.82 + 0.36 * depth;
  }

  _encounterWaveScale(enc) {
    const presetScale = this.difficultyPreset ? this.difficultyPreset.waveSizeScale : 1;
    return presetScale * this._routeWaveScale(enc ? enc.z : this.player.pos.z);
  }

  /**
   * Safety net spawn picker: same checks as EnemySystem._pickSpawn but ignores
   * section-clear restrictions so guaranteed bosses and hold waves cannot be
   * silenced by cleared sections.
   */
  _pickForcedSpawn(typeId, opts = {}) {
    // Prefer EnemySystem's scored side-lane spawn picker first (it supports
    // hold-mode flank placement and ignored cleared sectors for guaranteed
    // bosses). The loop below is the ultimate geometry-safe safety net.
    if (this.enemies && typeof this.enemies._pickSpawn === 'function') {
      const smart = this.enemies._pickSpawn(typeId, 1, {
        hold: !!opts.hold,
        ignoreCleared: true,
        minTargetDist: opts.minTargetDist != null ? opts.minTargetDist : 12,
      });
      if (smart) return smart;
    }
    const spec = ENEMIES.types[typeId];
    if (!spec) return null;
    const world = this.world;
    const player = this.player;
    const target = world.target;
    const holdMode = !!opts.hold;
    const big = !!(spec.giant || spec.behemoth);
    const range = world.loadedChunkRange || { minZ: world.zMin, maxZ: world.zMax };
    const zLo = Math.max(world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(world.zMax - 5, range.maxZ - 7);
    const minTargetDist = opts.minTargetDist != null ? opts.minTargetDist : 12;
    const px = player.pos.x;
    const pz = player.pos.z;
    const yaw = player.yaw || 0;
    const minPlayerDist = holdMode ? (big ? 28 : 22) : (big ? 30 : 20);

    const validate = (x, z) => {
      x = clamp(x, -56, 56);
      z = clamp(z, zLo, zHi);
      if (!world.isLoadedAt(x, z)) return null;
      if (Math.hypot(x - target.x, z - target.z) < minTargetDist) return null;
      if (Math.hypot(x - px, z - pz) < minPlayerDist) return null;
      const gy = world.groundHeightAt(x, z);
      if (spec.ground) {
        if (gy < -0.15) return null;
        const fy = gy + (spec.centerH || 1);
        _vSpawnTest.set(x, fy, z);
        if (world.sphereHit(_vSpawnTest, spec.giant ? 1.2 : (spec.radius || 0.8) + 0.5)) return null;
        if (world.carHit(_vSpawnTest, (spec.radius || 0.8) + 0.4)) return null;
        if (world.barrelHit(_vSpawnTest, spec.radius || 0.8)) return null;
        return { x, y: fy, z, groundY: gy };
      }
      const fy = Math.max(gy, 0) + spec.hover + this._randRange(0.2, 1.4);
      _vSpawnTest.set(x, fy, z);
      if (world.sphereHit(_vSpawnTest, (spec.radius || 0.8) + 0.6)) return null;
      return { x, y: fy, z, groundY: gy };
    };

    if (holdMode) {
      // Defend spawns: wide south-west / south-east flanks of the courtyard,
      // well clear of the player and outside the immediate zone.
      for (let attempt = 0; attempt < 56; attempt++) {
        const side = attempt % 2 === 0 ? 1 : -1;
        const flank = attempt < 44;
        const off = flank ? side * this._randRange(0.48, 1.18) : this._randRange(-0.32, 0.32);
        const ang = Math.PI * 0.5 + off;
        const rad = big ? this._randRange(26, 40) : this._randRange(22, 35);
        const pos = validate(target.x + Math.cos(ang) * rad, target.z + Math.sin(ang) * rad);
        if (pos) return pos;
      }
    } else {
      // Normal spawns: side arcs relative to where the player is looking,
      // 24-40 m out, biased toward the outer lanes of the street.
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      for (let attempt = 0; attempt < 60; attempt++) {
        const side = attempt % 2 === 0 ? 1 : -1;
        const off = side * this._randRange(0.95, 2.1);
        const c = Math.cos(off);
        const s = Math.sin(off);
        const dx = fx * c + rx * s;
        const dz = fz * c + rz * s;
        const dist = big ? this._randRange(32, 45) : this._randRange(25, 40);
        let x = px + dx * dist;
        let z = pz + dz * dist;
        // Prefer the map sides / avenues for the more lateral candidates.
        if (Math.abs(x) < 22 && attempt % 3 === 0) x = (side > 0 ? 1 : -1) * this._randRange(28, 54);
        const pos = validate(x, z);
        if (pos) return pos;
      }
    }

    // Last resort: loop around the side lanes at a safe separation.
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const x = holdMode
        ? target.x + side * this._randRange(16, 38)
        : px + side * this._randRange(22, 44);
      const z = holdMode
        ? target.z + this._randRange(12, 32)
        : pz + this._randRange(-24, 24);
      const pos = validate(x, z);
      if (pos) return pos;
    }
    const z = clamp(holdMode ? target.z + 22 : pz + (pz > 0 ? -22 : 22), zLo, zHi);
    const x = clamp(holdMode ? target.x + (Math.random() < 0.5 ? 22 : -22) : px + (Math.random() < 0.5 ? 24 : -24), -56, 56);
    const gy = world.groundHeightAt(x, z);
    if (spec.ground) return { x, y: gy + (spec.centerH || 1), z, groundY: gy };
    return { x, y: Math.max(gy, 0) + spec.hover + 1, z, groundY: gy };
  }

  _pickGuaranteedSpawn(typeId) {
    const enemies = this.enemies;
    const pos = enemies && typeof enemies._pickSpawn === 'function' ? enemies._pickSpawn(typeId) : null;
    if (pos) return pos;
    return this._pickForcedSpawn(typeId);
  }

  _pickHoldSpawn(typeId) {
    return this._pickForcedSpawn(typeId, { hold: true });
  }

  _queueCritterWave(typeId, count, delayBase, opts = null) {
    const enemies = this.enemies;
    const options = opts || {};
    const scale = options.scale != null ? options.scale : this.difficultyPreset ? this.difficultyPreset.waveSizeScale : 1;
    const cap = options.cap != null ? options.cap : this._waveCap();
    const boss = this._isBossType(typeId);
    if (boss && !this._canQueueBoss(typeId, !!options.allowRecentBoss)) return delayBase;
    const picker = options.picker || ((t) => (boss || typeId === 'giant' || typeId === 'behemoth' ? this._pickGuaranteedSpawn(t) : enemies._pickSpawn(t)));
    // Hold/finale waves must survive the cleared-area pending sweep so their
    // telegraphs still materialise during the extraction pan.
    const ignoreCleared = !!options.ignoreCleared;
    const markIgnoreCleared = (from) => {
      if (!ignoreCleared) return;
      for (let k = from; k < enemies.pending.length; k++) enemies.pending[k].ignoreCleared = true;
    };
    // Pack types scale both pack count and pack size; single elites keep their
    // flavour (never spawn 0 of them, never multiply artillery/bulwark packs).
    const packs = this._scaleWaveCount(count, scale);
    const critterPack = this._scaleWaveCount(4, scale);
    const gnatPack = this._scaleWaveCount(5, scale);
    const room = () => cap - (enemies.count + enemies.pending.length);
    let delay = delayBase;
    let queuedBoss = false;
    for (let i = 0; i < packs; i++) {
      if (typeId === 'critter') {
        const r = room();
        if (r <= 0) break;
        const want = Math.min(critterPack, r);
        const pos = picker('critter');
        if (pos) {
          const before = enemies.pending.length;
          if (typeof enemies._queueCritterPack === 'function') {
            enemies._queueCritterPack(pos, delay, want);
          } else {
            for (let c = 0; c < want; c++) enemies._queueSpawn('critter', pos, delay + c * 0.08, { ignoreCleared });
          }
          markIgnoreCleared(before);
          delay += 0.45;
        }
      } else if (typeId === 'gnat') {
        const r = room();
        if (r <= 0) break;
        const want = Math.min(gnatPack, r);
        const pos = picker('gnat');
        if (pos) {
          const before = enemies.pending.length;
          if (typeof enemies._queueGnatPack === 'function') {
            enemies._queueGnatPack(pos, delay, want);
          } else {
            for (let c = 0; c < want; c++) enemies._queueSpawn('gnat', pos, delay + c * 0.08, { ignoreCleared });
          }
          markIgnoreCleared(before);
          delay += 0.45;
        }
      } else {
        if (!boss && room() <= 0) break;
        if (boss) this._installHoldSpawnOverride();
        const pos = picker(typeId);
        if (pos) {
          const entry = enemies._queueSpawn(typeId, pos, delay, ignoreCleared ? { ignoreCleared: true } : undefined);
          if (boss) {
            queuedBoss = true;
            if (entry) this._bossSpawnZones.push({ x: pos.x, z: pos.z, typeId });
          }
          delay += 0.18;
        }
      }
    }
    if (boss && queuedBoss) this._noteBossQueued(typeId);
    return delay;
  }

  _queueWave(enc, opts = {}) {
    const enemies = this.enemies;
    if (!enemies) return;
    const bossForced = !!opts.bossForced;
    const scale = this._encounterWaveScale(enc);
    const cap = this._waveCap();
    const wasSuppressed = this.suppressSpawnWarnings;
    this.suppressSpawnWarnings = true;
    const entries = bossForced
      ? [...enc.types].sort((a, b) => (this._isBossType(b[0]) ? 1 : 0) - (this._isBossType(a[0]) ? 1 : 0))
      : enc.types;
    let delay = 0.2;
    for (const [typeId, count] of entries) {
      const isBoss = this._isBossType(typeId);
      if (isBoss && !this._canQueueBoss(typeId, !!opts.allowRecentBoss)) continue;
      delay = this._queueCritterWave(typeId, count, delay, {
        scale,
        cap,
        picker: isBoss ? (t) => this._pickGuaranteedSpawn(t) : null,
        allowRecentBoss: !!opts.allowRecentBoss,
      });
      delay += 0.22;
    }
    this.suppressSpawnWarnings = wasSuppressed;
    this.hud.toast({
      site: `⚠ ${enc.label}`,
      points: null,
    });
    if (enc.alarm && this.audio.checkpointAlarm) this.audio.checkpointAlarm();
    else if (this.audio.enemyAlert) this.audio.enemyAlert(false);
  }

  _updateEncounters() {
    if (this.state !== 'playing') return;
    const pz = this.player.pos.z;
    const px = this.player.pos.x;
    const live = this.enemies.count + this.enemies.pending.length;
    const crowded = live >= Math.max(9, this._waveCap() - 4);
    for (const enc of this.encounters) {
      if (enc.done) continue;
      const encArea = this.enemies.areaAtZ ? this.enemies.areaAtZ(enc.z) : null;
      if (!enc.boss) {
        // a cleared section stays quiet: skip its scripted waves for the rest of the run
        if (encArea && encArea.cleared) {
          enc.done = true;
          continue;
        }
        if (pz > enc.z) continue;
        if (pz < enc.z - 58) {
          enc.done = true; // sped past the trigger zone; don't spawn irrelevant waves behind
          continue;
        }
        if (!this.world.chunks.has(enc.chunk)) continue;
        if (crowded) continue;
        enc.done = true;
        this._queueWave(enc);
        // only trigger one authored wave at a time
        return;
      }
      // Boss encounters (Goliath / Behemoth / Condor Carrier) are unskippable:
      // cleared sectors, crowding and rushing never cancel them. If the player
      // overshot the trigger zone, spawn the boss ahead of them now.
      if (pz > enc.z) continue;
      const overshot = pz < enc.z - 58;
      if (!overshot && !this.world.chunks.has(enc.chunk)) continue;
      enc.done = true;
      this._queueWave(enc, { bossForced: true, overdue: overshot });
      return;
    }
    // checkpoint hint banners
    const hint = (key, site, sub) => {
      if (this.hintFlags.has(key)) return;
      this.hintFlags.add(key);
      this.hud.toast({ site, sub: [{ text: sub }], points: null });
    };
    for (let k = 0; k < NUM_CHUNKS - 1; k++) {
      const zWall = -29 * 2.4 - k * CHUNK_LEN; // near the double quarantine wall
      if (pz < zWall + 26 && pz > zWall + 4 && Math.abs(px) < 26) {
        hint(`wall${k}`, 'QUARANTINE WALL AHEAD', 'DOUBLE-LAYER BLAST GATE · USE GL-4 CLUSTER, ROCKETS OR LASER');
      }
    }
    const t = this.world.target;
    if (pz < t.z + 34 && pz > t.z + 12) {
      hint('target', 'EXTRACTION COMPOUND', 'OUTER BARRICADE + BLAST GATE SEAL THE BEACON COURTYARD');
    }
  }

  // =========================================================================
  // Extraction hold finale + HARD interim objectives / checkpoints
  // =========================================================================

  _resetHold() {
    this._restoreHoldSpawnOverride();
    this._bossSpawnZones = [];
    this.hold = {
      active: false,
      started: false,
      progress: 0,
      duration: 0,
      timeLeft: 0,
      playerInside: false,
      wavesDone: 0,
      waveCount: HOLD_WAVE_PLAN.length,
      nextWave: 0,
      outsideWarnT: 0,
      hostilesLeft: 0,
      kills: 0,
      finaleSurge: false,
      finaleTriggered: false,
      finaleSpawnT: 0,
      finaleCycle: 0,
      finaleBatch: 0,
      finaleSpawned: 0,
      finaleTypesSeen: {},
    };
  }

  /** Living + pending hostiles inside the hold defence area (target ±85 m). */
  _holdHostilesRemaining() {
    const t = this.world && this.world.target;
    const enemies = this.enemies;
    if (!t || !enemies) return 0;
    let n = 0;
    for (const e of enemies.enemies) {
      if (e.alive && Math.hypot(e.pos.x - t.x, e.pos.z - t.z) <= 85) n++;
    }
    for (const p of enemies.pending) {
      if (p && p.pos && Math.hypot(p.pos.x - t.x, p.pos.z - t.z) <= 85) n++;
    }
    return n;
  }

  _holdZoneContains(pos) {
    const t = this.world.target;
    if (Math.hypot(pos.x - t.x, pos.z - t.z) > HOLD_ZONE_RADIUS) return false;
    return pos.y > HOLD_ZONE_MIN_Y && pos.y < HOLD_ZONE_MAX_Y;
  }

  _beaconEntryContains(pos) {
    const t = this.world.target;
    return (
      this.world.chunks.has(t.chunk) &&
      Math.hypot(pos.x - t.x, pos.z - t.z) <= t.radius &&
      pos.y > -0.5 &&
      pos.y < 4.5
    );
  }

  _startHold() {
    if (this.hold.active || this.state !== 'playing') return;
    const preset = this.difficultyPreset || {};
    const duration = Number.isFinite(preset.holdSeconds)
      ? preset.holdSeconds
      : this.difficulty === 'hard'
        ? 68
        : 50;
    this.hold = {
      active: true,
      started: true,
      progress: 0,
      duration,
      timeLeft: duration,
      playerInside: true,
      wavesDone: 0,
      waveCount: HOLD_WAVE_PLAN.length,
      nextWave: 0,
      outsideWarnT: 0,
      hostilesLeft: 0,
      kills: 0,
      finaleSurge: false,
      finaleTriggered: false,
      finaleSpawnT: 0,
      finaleCycle: 0,
      finaleBatch: 0,
      finaleSpawned: 0,
      finaleTypesSeen: {},
    };
    this._installHoldSpawnOverride();
    // The directive switches to DEFEND THE UPLINK and wave 1's alert fires in
    // the same update, so no separate "started" toast is needed.
    if (this.audio.uplinkStarted) this.audio.uplinkStarted();
    else if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
    else if (this.audio.enemyAlert) this.audio.enemyAlert(true);
    this.screenFlash = Math.max(this.screenFlash, 0.26);
    this._rumble(0.4, 0.25, 140);
  }

  _updateExtractionObjective(dt) {
    if (this.state !== 'playing') return;
    const p = this.player.pos;
    if (!this.hold.started && this._beaconEntryContains(p)) {
      this._startHold();
    }
    if (this.hold.active) this._updateHold(dt);
    this._applyHoldBeaconVisual();
  }

  _updateHold(dt) {
    const hold = this.hold;
    if (!hold.active) return;
    const inside = this._holdZoneContains(this.player.pos);
    hold.playerInside = inside;
    hold.hostilesLeft = this._holdHostilesRemaining();
    if (inside) {
      hold.progress = Math.min(1, hold.progress + dt / Math.max(1, hold.duration));
      hold.timeLeft = Math.max(0, (1 - hold.progress) * hold.duration);
      hold.outsideWarnT = 0;
    } else {
      // The uplink pauses (progress never resets) while the player leaves the zone.
      hold.timeLeft = Math.max(0, (1 - hold.progress) * hold.duration);
      hold.outsideWarnT = (hold.outsideWarnT || 0) - dt;
      if (hold.outsideWarnT <= 0) {
        hold.outsideWarnT = 8;
        this.hud.toast({
          site: 'RETURN TO UPLINK',
          sub: [{ text: `PAUSED · ${Math.ceil(hold.timeLeft)}s`, hot: true }],
          points: null,
        });
        if (this.audio.uplinkWarning) this.audio.uplinkWarning();
        else if (this.audio.enemyAlert) this.audio.enemyAlert(false);
      }
    }
    if (hold.progress >= 1) {
      this._finishHold();
      return;
    }
    // Escalating authored defence waves at 0 / 25 / 50 / 75 / 90 %. Waves fire
    // on schedule; _queueCritterWave respects the live cap for regular units,
    // while unique bosses and the final push always materialise.
    while (hold.nextWave < HOLD_WAVE_PLAN.length && hold.progress >= HOLD_WAVE_PLAN[hold.nextWave].threshold) {
      this._triggerHoldWave(hold.nextWave);
      hold.wavesDone++;
      hold.nextWave++;
    }
    this._updateFinaleHorde(dt, inside);
  }

  _announceFinaleSurge() {
    this.hud.toast({
      site: '⚠ FINAL SURGE',
      sub: [{ text: 'ALL HOSTILES INBOUND · HOLD THE UPLINK', hot: true }],
      points: null,
    });
    if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
    else if (this.audio.enemyAlert) this.audio.enemyAlert(true);
    this.screenFlash = Math.max(this.screenFlash, 0.42);
    this._rumble(0.85, 0.62, 280);
    const t = this.world && this.world.target;
    if (this.fx && this.fx.sonicRing && t) {
      const gy = Math.max(0, this.world.groundHeightAt(t.x, t.z));
      _vExtractFx.set(t.x, gy + 0.25, t.z);
      this.fx.sonicRing(_vExtractFx, 7.5, 0xff5a2a);
    }
  }

  /** Continuously queue dense mixed batches from the finale threshold to hold completion. */
  _updateFinaleHorde(dt, inside) {
    const hold = this.hold;
    const enemies = this.enemies;
    if (!hold.active || !enemies) return;
    if (!hold.finaleTriggered && hold.timeLeft <= this._finaleHordeSeconds() + 1e-6) {
      hold.finaleTriggered = true;
      hold.finaleSurge = true;
      hold.finaleSpawnT = 0;
      hold.finaleCycle = 0;
      hold.finaleBatch = 0;
      hold.finaleSpawned = 0;
      hold.finaleTypesSeen = {};
      this._announceFinaleSurge();
    }
    if (!hold.finaleSurge) return;
    // The uplink pauses while the ward is outside the hold zone; pause the surge too.
    if (!inside) return;
    hold.finaleSpawnT -= dt;
    if (hold.finaleSpawnT > 0) return;
    const totalCap = this._finaleSurgeCap();
    if (enemies.count + enemies.pending.length >= totalCap) {
      hold.finaleSpawnT = 0.2;
      return;
    }
    if (enemies.pending.length >= FINALE_HORDE_MAX_PENDING) {
      hold.finaleSpawnT = 0.14;
      return;
    }
    const preset = this.difficultyPreset || {};
    const packScale = Number.isFinite(preset.holdWaveScale) ? preset.holdWaveScale : 1;
    const maxBatch = this.difficulty === 'hard' ? 5 : this.difficulty === 'medium' ? 4 : 3;
    const batchSize = 2 + Math.floor(Math.random() * (maxBatch - 1));
    // The trigger batch telegraphs quickly so the surge reads immediately even
    // when the courtyard was already full at the normal hold cap.
    const kickoff = hold.finaleBatch === 0;
    const wasSuppressed = this.suppressSpawnWarnings;
    this.suppressSpawnWarnings = true;
    let lastDelay = kickoff ? 0.16 : 0.26;
    for (let i = 0; i < batchSize; i++) {
      if (enemies.count + enemies.pending.length >= totalCap) break;
      if (enemies.pending.length >= FINALE_HORDE_MAX_PENDING) break;
      const typeId = this._nextFinaleType(hold);
      if (!typeId) break;
      const delay = kickoff ? Math.min(0.3, 0.16 + i * 0.04) : Math.min(0.44, 0.26 + i * 0.05);
      const before = enemies.pending.length;
      this._queueCritterWave(typeId, 1, delay, {
        scale: 1,
        cap: totalCap,
        picker: (t) => this._pickHoldSpawn(t),
        allowRecentBoss: true,
        ignoreCleared: true,
      });
      const added = Math.max(0, enemies.pending.length - before);
      if (added > 0) {
        hold.finaleSpawned += added;
        hold.finaleTypesSeen[typeId] = (hold.finaleTypesSeen[typeId] || 0) + added;
      }
      lastDelay = delay;
    }
    // Occasional critter/gnat pack every third batch while marker room remains.
    hold.finaleBatch++;
    if (hold.finaleBatch % 3 === 0 && enemies.pending.length <= FINALE_HORDE_MAX_PENDING - 6) {
      const packType = FINALE_SURGE_PACK_TYPES[hold.finaleBatch % FINALE_SURGE_PACK_TYPES.length];
      const before = enemies.pending.length;
      if (packType === 'gnat') {
        // Gnat packs use an ambient maxAlive guard internally, so queue the
        // finale swarm directly to keep it present above the raised finale cap.
        const base = this._pickHoldSpawn('gnat');
        if (base) {
          const want = Math.max(2, Math.round(5 * packScale));
          const totalRoom = totalCap - (enemies.count + enemies.pending.length);
          const count = Math.max(0, Math.min(want, FINALE_HORDE_MAX_PENDING - enemies.pending.length, totalRoom));
          for (let c = 0; c < count; c++) {
            const ang = c * 2.4;
            const pos = {
              x: base.x + Math.cos(ang) * 1.4,
              y: base.y,
              z: base.z + Math.sin(ang) * 1.4,
              groundY: base.groundY,
            };
            enemies._queueSpawn('gnat', pos, Math.min(0.45, lastDelay + 0.08 + c * 0.04), { ignoreCleared: true, suppressWarning: true });
          }
        }
      } else {
        this._queueCritterWave(packType, 1, Math.min(0.45, lastDelay + 0.08), {
          scale: packScale,
          cap: totalCap,
          picker: (t) => this._pickHoldSpawn(t),
          ignoreCleared: true,
        });
      }
      const added = Math.max(0, enemies.pending.length - before);
      if (added > 0) {
        hold.finaleSpawned += added;
        hold.finaleTypesSeen[packType] = (hold.finaleTypesSeen[packType] || 0) + added;
      }
    }
    this.suppressSpawnWarnings = wasSuppressed;
    hold.finaleSpawnT = this._randRange(0.45, 0.72);
  }

  _nextFinaleType(hold) {
    const list = FINALE_SURGE_TYPES;
    for (let i = 0; i < list.length; i++) {
      const typeId = list[hold.finaleCycle % list.length];
      hold.finaleCycle = (hold.finaleCycle + 1) % list.length;
      if (!this._hordeTypeAtCap(typeId)) return typeId;
    }
    const fallback = FINALE_SURGE_FALLBACK_TYPES;
    for (let i = 0; i < fallback.length; i++) {
      const typeId = fallback[(hold.finaleCycle + i) % fallback.length];
      if (!this._hordeTypeAtCap(typeId)) {
        hold.finaleCycle = (hold.finaleCycle + i + 1) % list.length;
        return typeId;
      }
    }
    return null;
  }

  _holdWaveTypes(index) {
    const plan = HOLD_WAVE_PLAN[index];
    if (!plan) return [];
    const types = plan.types.map(([typeId, count]) => [typeId, count]);
    if (index === 2) {
      const carrierIdx = types.findIndex(([typeId]) => typeId === 'carrier');
      if (carrierIdx >= 0 && !this._canQueueBoss('carrier', false)) {
        types.splice(carrierIdx, 1, ['hornet', 2], ['shrieker', 1]);
      }
    }
    if (plan.bossWave) {
      const bossIdx = types.findIndex(([typeId]) => typeId === 'giant' || typeId === 'behemoth');
      const giantOnField = this._bossOnField('giant');
      const behemothOnField = this._bossOnField('behemoth');
      if (!giantOnField && !behemothOnField) {
        let bossType = 'giant';
        if (this.bossSpawnCounts.giant > 0 && this.bossSpawnCounts.behemoth === 0) bossType = 'behemoth';
        if (bossIdx >= 0) types[bossIdx] = [bossType, 1];
        else types.unshift([bossType, 1]);
      } else if (bossIdx >= 0) {
        types.splice(bossIdx, 1);
      }
    }
    if (plan.bossWave) {
      // Never duplicate an expansion elite the finale surge already queued.
      for (let i = types.length - 1; i >= 0; i--) {
        const typeId = types[i][0];
        if (typeId === 'giant' || typeId === 'behemoth' || typeId === 'carrier') continue;
        if (this._hordeTypeAtCap(typeId)) types.splice(i, 1);
      }
    }
    return types;
  }

  _triggerHoldWave(index) {
    const plan = HOLD_WAVE_PLAN[index];
    if (!plan) return;
    const types = this._holdWaveTypes(index);
    if (!types.length) return;
    const preset = this.difficultyPreset || {};
    const scale = Number.isFinite(preset.holdWaveScale) ? preset.holdWaveScale : this.difficulty === 'hard' ? 1 : 0.55;
    // The last push gets a small room boost so its elites still show up when
    // the finale surge has already filled the courtyard (still bounded ~40).
    const baseCap = this._holdWaveCap();
    const cap = plan.bossWave ? Math.min(FINALE_HORDE_TOTAL_CAP - 1, baseCap + 2) : baseCap;
    const wasSuppressed = this.suppressSpawnWarnings;
    this.suppressSpawnWarnings = true;
    let delay = 0.2;
    const allowRecentBoss = !!plan.bossWave;
    for (const [typeId, count] of types) {
      delay = this._queueCritterWave(typeId, count, delay, {
        scale,
        cap,
        picker: (t) => this._pickHoldSpawn(t),
        allowRecentBoss,
        ignoreCleared: true,
      });
      delay += 0.22;
    }
    this.suppressSpawnWarnings = wasSuppressed;
    this.hold.hostilesLeft = this._holdHostilesRemaining();
    this.hud.toast({
      site: `⚠ HOLD WAVE ${index + 1}/${HOLD_WAVE_PLAN.length}`,
      points: null,
    });
    if (plan.bossWave) {
      if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
      else if (this.audio.enemyAlert) this.audio.enemyAlert(true);
    } else if (this.audio.enemyAlert) {
      this.audio.enemyAlert(index >= 1);
    }
    this.screenFlash = Math.max(this.screenFlash, index >= 3 ? 0.22 : 0.12);
  }

  _finishHold() {
    const hold = this.hold;
    hold.active = false;
    hold.finaleSurge = false;
    hold.playerInside = false;
    hold.progress = 1;
    hold.timeLeft = 0;
    this._restoreHoldSpawnOverride();
    this.world.target.reached = true;
    if (this._hardObjectivesEnabled() && this.hardObjectives.length) {
      if (this.hardObjectives[HARD_BEACON_OBJECTIVE_INDEX]) {
        this.hardObjectives[HARD_BEACON_OBJECTIVE_INDEX].done = true;
      }
      this.hardObjectiveIndex = this.hardObjectives.length;
    }
    this.hud.toast({ site: 'UPLINK COMPLETE', points: null });
    if (this.audio.uplinkComplete) this.audio.uplinkComplete();
    else if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
    this.screenFlash = Math.max(this.screenFlash, 0.3);
    this.beginClear();
  }

  _applyHoldBeaconVisual() {
    const hold = this.hold;
    if (!hold.active) return;
    const beacon = this.world.targetBeacon;
    const assets = this.world.assets && this.world.assets.target;
    if (!beacon) return;
    const k = clamp(hold.progress, 0, 1);
    const t = this.world.time || 0;
    const charge = 1 + k * 0.32 + Math.sin(t * (4 + k * 5)) * (0.03 + k * 0.035);
    if (beacon.ring) beacon.ring.scale.setScalar(charge);
    if (beacon.ring2) beacon.ring2.scale.setScalar(0.86 + k * 0.22 + ((t * (0.45 + k * 0.55)) % 1) * 0.3);
    if (assets) {
      if (assets.beamMat) assets.beamMat.opacity = Math.min(0.82, 0.26 + Math.sin(t * 2.6) * 0.08 + k * 0.4);
      if (assets.ringMat) assets.ringMat.opacity = Math.min(1, 0.72 + k * 0.26);
    }
  }

  /**
   * Spawn-access wrapper around EnemySystem.isAreaClearedZ. Cleared sectors stay
   * quiet for normal play, but guaranteed boss markers and active hold waves are
   * exempt so they cannot be deleted before they materialise.
   */
  _installHoldSpawnOverride() {
    const enemies = this.enemies;
    if (!enemies || typeof enemies.isAreaClearedZ !== 'function' || this._holdOverride) return;
    const orig = enemies.isAreaClearedZ;
    const game = this;
    this._holdOverride = { enemies, orig };
    enemies.isAreaClearedZ = function (z) {
      if (game._spawnAllowedInCleared(z)) return false;
      return orig.call(this, z);
    };
  }

  _restoreHoldSpawnOverride() {
    if (!this._holdOverride) return;
    const { enemies, orig } = this._holdOverride;
    if (enemies && enemies.isAreaClearedZ !== orig) enemies.isAreaClearedZ = orig;
    this._holdOverride = null;
  }

  _spawnAllowedInCleared(z) {
    if (this.hold && this.hold.active && Math.abs(z - this.world.target.z) <= 78) return true;
    const zones = this._bossSpawnZones;
    if (!zones || !zones.length) return false;
    const pending = this.enemies && this.enemies.pending ? this.enemies.pending : null;
    for (let i = zones.length - 1; i >= 0; i--) {
      const zone = zones[i];
      const live = !!pending && pending.some(
        (p) => p.typeId === zone.typeId && Math.abs(p.pos.z - zone.z) <= 3 && Math.abs(p.pos.x - zone.x) <= 6,
      );
      if (!live) {
        zones.splice(i, 1);
        continue;
      }
      if (Math.abs(z - zone.z) <= 3.5) return true;
    }
    return false;
  }

  _hardObjectivesEnabled() {
    const gatedMode = this.difficulty === 'hard' || this.difficulty === 'medium';
    const presetOn = !this.difficultyPreset || this.difficultyPreset.hardObjectives !== false;
    return gatedMode && presetOn;
  }

  _hardCheckpointRespawnEnabled() {
    const gatedMode = this.difficulty === 'hard' || this.difficulty === 'medium';
    const presetOn = !this.difficultyPreset || this.difficultyPreset.checkpointRespawn !== false;
    return gatedMode && presetOn;
  }

  _resetHardRunState() {
    this.hardObjectives = HARD_OBJECTIVES.map((objective) => ({ ...objective, done: false }));
    this.hardObjectiveIndex = 0;
    this.hardCheckpointsReached = HARD_OBJECTIVES.map(() => false);
    this.hardGatesOpened = new Array(HARD_SECTION_LOCK_Z.length).fill(false);
    this.checkpoint = null;
    this.checkpointRespawns = 0;
    this._gateBumpAt = -99999;
  }

  // =========================================================================
  // Locked HARD section gates (force a full district section clear before advancing)
  // =========================================================================

  _makeGateEnergyTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    // vertical energy columns
    for (let i = 0; i < 32; i++) {
      const px = i * 16 + 4;
      const hi = i % 4 === 0;
      const g = x.createLinearGradient(px, 0, px + (hi ? 5 : 2), 0);
      g.addColorStop(0, 'rgba(255,70,30,0)');
      g.addColorStop(0.5, hi ? 'rgba(255,190,110,0.92)' : 'rgba(255,92,44,0.52)');
      g.addColorStop(1, 'rgba(255,70,30,0)');
      x.fillStyle = g;
      x.fillRect(px, 0, hi ? 5 : 2, c.height);
    }
    // horizontal scan bands
    for (let y = 10; y < c.height; y += 26) {
      x.fillStyle = y % 52 === 10 ? 'rgba(255,150,80,0.36)' : 'rgba(255,90,50,0.18)';
      x.fillRect(0, y, c.width, 2);
    }
    // hazard chevrons near the base
    x.save();
    x.strokeStyle = 'rgba(255,190,100,0.5)';
    x.lineWidth = 7;
    for (let px = -40; px < c.width + 40; px += 44) {
      x.beginPath();
      x.moveTo(px, c.height);
      x.lineTo(px + 32, c.height - 34);
      x.lineTo(px + 64, c.height);
      x.stroke();
    }
    x.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(6, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeGateSignTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 180;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(18,6,4,0.9)';
    x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#ff7a35';
    x.lineWidth = 10;
    x.strokeRect(8, 8, c.width - 16, c.height - 16);
    x.fillStyle = '#ffb060';
    x.fillRect(18, 18, 20, c.height - 36);
    x.fillRect(c.width - 38, 18, 20, c.height - 36);
    x.font = '900 68px Arial, Helvetica, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = '#ff5a22';
    x.shadowBlur = 16;
    x.fillStyle = '#fff1df';
    x.fillText('SECTION LOCKED', c.width / 2, 66);
    x.shadowBlur = 6;
    x.font = '800 30px Arial, Helvetica, sans-serif';
    x.fillStyle = '#ffb060';
    x.fillText('CLEAR THIS SECTION TO UNLOCK', c.width / 2, 132);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initHardSectionGates() {
    this._hardGates = [];
    if (!this.scene) return;
    const energyTex = this._makeGateEnergyTexture();
    const signTex = this._makeGateSignTexture();
    const width = 2 * (ARENA.wall - 0.2);
    const height = 21.5;
    const planeGeo = new THREE.PlaneGeometry(width, height);
    const signGeo = new THREE.PlaneGeometry(14.0, 2.46);
    const sideSignGeo = new THREE.PlaneGeometry(11.5, 2.02);
    const railGeo = new THREE.BoxGeometry(width, 0.2, 0.24);
    for (let k = 0; k < HARD_SECTION_LOCK_Z.length; k++) {
      const z = HARD_SECTION_LOCK_Z[k];
      const group = new THREE.Group();
      group.name = `hard-section-lock-${k}`;
      group.visible = false;
      const mat = new THREE.MeshBasicMaterial({
        map: energyTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const plane = new THREE.Mesh(planeGeo, mat);
      plane.position.set(0, height * 0.5, 0);
      plane.renderOrder = 20;
      group.add(plane);
      const railMat = new THREE.MeshBasicMaterial({
        color: 0xff7a35,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const topRail = new THREE.Mesh(railGeo, railMat);
      topRail.position.set(0, height - 0.12, 0.04);
      group.add(topRail);
      const bottomRail = new THREE.Mesh(railGeo, railMat);
      bottomRail.position.set(0, 0.14, 0.04);
      group.add(bottomRail);
      const signMat = new THREE.MeshBasicMaterial({
        map: signTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const signMats = [signMat];
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 2.6, 0.16);
      sign.renderOrder = 21;
      group.add(sign);
      // Low warning boards stay readable around central towers and when
      // standing right up against the energy curtain.
      for (const sx of [-27, 27]) {
        const sideMat = signMat.clone();
        signMats.push(sideMat);
        const sideSign = new THREE.Mesh(sideSignGeo, sideMat);
        sideSign.position.set(sx, 3.0, 0.16);
        sideSign.renderOrder = 21;
        group.add(sideSign);
      }
      group.position.set(0, 0, z);
      this.scene.add(group);
      this._hardGates.push({ k, z, group, mat, railMat, signMat, signMats, flash: 0 });
    }
  }

  _openHardSectionGate(k) {
    if (!this.hardGatesOpened) this.hardGatesOpened = new Array(HARD_SECTION_LOCK_Z.length).fill(false);
    if (this.hardGatesOpened[k]) return;
    this.hardGatesOpened[k] = true;
    const gate = this._hardGates && this._hardGates[k];
    if (gate) {
      gate.group.visible = false;
      gate.flash = 0;
    }
    if (k < 4) {
      const chunk = this.world.chunks.get(k);
      if (chunk && this.world.blocks) {
        let removed = 0;
        for (const b of [...this.world.blocks.values()]) {
          if (b.chunk !== k) continue;
          const localIz = b.iz - chunk.offset;
          if ((localIz === -29 || localIz === -28) && Math.abs(b.c) <= 2) {
            this.world.blocks.delete(b.key);
            this.world._onBlockRemoved(b.key, b);
            this.world._removeBlockVisual(b);
            removed++;
          }
        }
        if (removed > 0) {
          const center = new THREE.Vector3(0, 1.4, HARD_SECTION_LOCK_Z[k] - 2.0);
          if (this.fx && this.fx.dustPuff) this.fx.dustPuff(center, 1.55);
          if (this.fx && this.fx.impactSparks) this.fx.impactSparks(center, '#ffb054', 1.3);
          if (typeof this.world._enforceIntegrity === 'function') this.world._enforceIntegrity(center);
          if (this.audio && this.audio.collapse) this.audio.collapse(0.5);
        }
      }
    }
    if (k < 4) {
      const obj = HARD_OBJECTIVES[k];
      const cp = HARD_CHECKPOINTS[k];
      this.hud.toast({
        site: 'GATE UNLOCKED',
        sub: [{ text: cp ? cp.name : 'ADVANCE', hot: true }],
        points: null,
      });
    } else {
      this.hud.toast({
        site: 'CORE UNLOCKED',
        sub: [{ text: 'ENTER UPLINK', hot: true }],
        points: null,
      });
    }
    this.screenFlash = Math.max(this.screenFlash, 0.22);
    if (this.audio && this.audio.checkpointAlarm) this.audio.checkpointAlarm();
  }

  _updateHardSectionGates(dt = 0) {
    const gates = this._hardGates;
    if (!gates || !gates.length) return;
    if (!this._hardObjectivesEnabled() || this.state !== 'playing') {
      for (const g of gates) g.group.visible = false;
      return;
    }
    if (!this.hardGatesOpened || this.hardGatesOpened.length !== gates.length) {
      this.hardGatesOpened = new Array(gates.length).fill(false);
    }
    const tex = gates[0].mat.map;
    if (tex && dt > 0) {
      tex.offset.y = (tex.offset.y - dt * 0.16) % 1;
      tex.offset.x = (tex.offset.x + dt * 0.025) % 1;
    }
    const idx = this.hardObjectiveIndex;
    for (let k = 0; k < gates.length; k++) {
      const g = gates[k];
      const cleared = this._districtClearedCount(k);
      const shouldOpen = idx > k || (idx === k && cleared >= HARD_SECTION_SECTORS_REQUIRED);
      if (shouldOpen) {
        if (!this.hardGatesOpened[k]) this._openHardSectionGate(k);
        g.group.visible = false;
        continue;
      }
      // Only the current section's locked boundary is drawn; future gates stay
      // hidden until their objective becomes active.
      g.group.visible = k === idx;
      g.flash = Math.max(0, (g.flash || 0) - dt * 4);
      const pulse = 0.5 + 0.5 * Math.sin((this.elapsed || 0) * 4.2 + k * 1.7);
      g.mat.opacity = Math.min(1, 0.32 + pulse * 0.13 + g.flash * 0.35);
      g.railMat.opacity = Math.min(1, 0.62 + pulse * 0.26 + g.flash * 0.35);
      const signOpacity = 0.78 + pulse * 0.14;
      g.signMat.opacity = signOpacity;
      if (g.signMats) for (let i = 1; i < g.signMats.length; i++) g.signMats[i].opacity = signOpacity;
    }
  }

  _enforceHardSectionLock(prevZ) {
    if (!this._hardObjectivesEnabled() || this.state !== 'playing') return;
    const idx = this.hardObjectiveIndex;
    if (idx < 0 || idx >= HARD_SECTION_LOCK_Z.length) return;
    if (this.hardGatesOpened && this.hardGatesOpened[idx]) return;
    if (this._districtClearedCount(idx) >= HARD_SECTION_SECTORS_REQUIRED) return;
    const stopZ = HARD_SECTION_LOCK_Z[idx] + 0.85;
    const p = this.player;
    if (p.pos.z < stopZ && prevZ >= stopZ - 2.6) {
      p.pos.z = stopZ;
      if (p.vel.z < 0) p.vel.z = 0;
      this._sectionLockHit = true;
      const gate = this._hardGates && this._hardGates[idx];
      if (gate) gate.flash = 1;
      const now = performance.now();
      if (now - (this._gateBumpAt || -99999) > 2200) {
        this._gateBumpAt = now;
        const cleared = this._districtClearedCount(idx);
        if (this.audio && typeof this.audio.empty === 'function') this.audio.empty();
        this.hud.toast({
          site: 'SECTION LOCKED',
          sub: [{ text: `${DISTRICTS[idx] || 'DISTRICT'} · ${cleared}/${HARD_SECTION_SECTORS_REQUIRED} CLEARED`, hot: true }],
          points: null,
        });
      }
    }
  }

  _districtClearedCount(chunk) {
    if (!this.enemies || !this.enemies.areas) return 0;
    let n = 0;
    for (const a of this.enemies.areas) {
      if (a.chunk === chunk && a.cleared) n++;
    }
    return n;
  }

  _checkpointDefFor(index) {
    return index >= 0 && index < HARD_CHECKPOINTS.length ? HARD_CHECKPOINTS[index] : null;
  }

  _checkpointSavedFrom(def, index, objectiveIndex) {
    if (!def) return null;
    const y = this.world.groundHeightAt(def.x, def.z);
    return { index, name: def.name, x: def.x, y, z: def.z, yaw: def.yaw || 0, objectiveIndex };
  }

  _beaconZoneReached() {
    if (this.hold.started || this.state === 'cleared' || this.world.target.reached) return true;
    return this._beaconEntryContains(this.player.pos);
  }

  _updateHardObjectives() {
    if (!this._hardObjectivesEnabled() || this.state !== 'playing' || !this.hardObjectives.length) return;
    const playerZ = this.player.pos.z;
    const px = this.player.pos.x;
    // Track every gate crossing so objectives and respawns mirror actual progress.
    for (let i = 0; i < HARD_CHECKPOINTS.length; i++) {
      if (this.hardCheckpointsReached[i]) continue;
      const cp = HARD_CHECKPOINTS[i];
      const near = Math.hypot(px - cp.x, playerZ - cp.z) <= HARD_CHECKPOINT_RADIUS;
      const passed = playerZ <= cp.z - HARD_CHECKPOINT_PASS_MARGIN;
      if (near || passed) this.hardCheckpointsReached[i] = true;
    }
    const index = this.hardObjectiveIndex;
    if (index < 0 || index >= this.hardObjectives.length) return;
    const objective = this.hardObjectives[index];
    if (index === HARD_BEACON_OBJECTIVE_INDEX) return; // completed by _finishHold
    const cleared = this._districtClearedCount(objective.district) >= HARD_SECTION_SECTORS_REQUIRED;
    const cpReached = !!this.hardCheckpointsReached[objective.checkpointIndex];
    // No forward-completion shortcuts: the district's gate/checkpoint must be
    // reached AND its single section must be cleared before the objective ends.
    const complete = cpReached && cleared;
    if (!complete) return;
    // Prefer the furthest checkpoint actually reached: fallback completion past
    // a gate must never respawn the player further back than they have been.
    let cpIndex = objective.checkpointIndex;
    for (let i = HARD_CHECKPOINTS.length - 1; i >= 0; i--) {
      if (this.hardCheckpointsReached[i]) {
        cpIndex = Math.max(cpIndex ?? -1, i);
        break;
      }
    }
    this._completeHardObjective(index, cpIndex);
  }

  _completeHardObjective(index, checkpointIndex) {
    const objective = this.hardObjectives[index];
    if (!objective || objective.done) return;
    objective.done = true;
    this.hardObjectiveIndex = Math.min(this.hardObjectives.length, index + 1);
    const def = this._checkpointDefFor(checkpointIndex);
    let saved = false;
    if (def) {
      const prev = this.checkpoint;
      const candidate = this._checkpointSavedFrom(def, checkpointIndex, index);
      if (!prev || candidate.index >= prev.index) {
        this.checkpoint = candidate;
        saved = true;
      }
    }
    this.hud.toast({
      site: saved ? `CHECKPOINT · ${def.name}` : 'OBJECTIVE COMPLETE',
      sub: [{ text: `${index + 1}/${this.hardObjectives.length}`, hot: true }],
      points: null,
    });
    if (saved) {
      if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
      this.screenFlash = Math.max(this.screenFlash, 0.2);
    }
  }

  getHardObjectiveInfo() {
    const count = this.hardObjectives.length || HARD_OBJECTIVES.length;
    const index = this.hardObjectiveIndex;
    const savedText = this.checkpoint
      ? `CHECKPOINT ${this.checkpoint.index + 1}/${HARD_CHECKPOINTS.length} · ${this.checkpoint.name}`
      : 'NO CHECKPOINT SAVED';
    if (index >= count) {
      return {
        index,
        count,
        title: 'EXTRACTION SECURED',
        progressText: 'ALL OBJECTIVES COMPLETE',
        checkpointText: savedText,
        checkpointReached: true,
      };
    }
    const objective = HARD_OBJECTIVES[index];
    if (!objective) {
      return { index, count, title: '', progressText: '', checkpointText: savedText, checkpointReached: false };
    }
    if (index === HARD_BEACON_OBJECTIVE_INDEX) {
      const hold = this.hold;
      const holdPct = Math.floor(clamp(hold.progress || 0, 0, 1) * 100 + 1e-6);
      const hostilesLeft = hold.started
        ? Math.max(0, Math.round(Number.isFinite(hold.hostilesLeft) ? hold.hostilesLeft : this._holdHostilesRemaining()))
        : 0;
      return {
        index,
        count,
        title: objective.title,
        progressText: hold.started
          ? `UPLINK ${holdPct}% · HOLD ${hold.active && hold.playerInside ? 'ACTIVE' : 'PAUSED'} · ${hostilesLeft} HOSTILES LEFT`
          : 'REACH THE BEACON COURTYARD',
        checkpointText: savedText,
        checkpointReached: !!this.hardCheckpointsReached[4] || hold.started,
      };
    }
    const cleared = Math.min(HARD_SECTION_SECTORS_REQUIRED, this._districtClearedCount(objective.district));
    const reached = !!this.hardCheckpointsReached[objective.checkpointIndex];
    const cpDef = HARD_CHECKPOINTS[objective.checkpointIndex];
    const targetArea = this._nearestUnclearedSector(objective.district);
    let sector = null;
    if (targetArea) {
      const current = this.enemies && this.player && typeof this.enemies.areaAtZ === 'function'
        ? this.enemies.areaAtZ(this.player.pos.z)
        : null;
      const cur = current && current.chunk === objective.district ? current : null;
      sector = {
        key: targetArea.key,
        name: targetArea.name,
        label: targetArea.label,
        kills: targetArea.kills,
        quota: targetArea.quota,
        remaining: Math.max(0, targetArea.quota - targetArea.kills),
        inside: !!(cur && cur.id === targetArea.id),
        currentKey: cur ? cur.key : null,
        currentKills: cur ? cur.kills : 0,
        currentQuota: cur ? cur.quota : 0,
        currentCleared: cur ? !!cur.cleared : false,
      };
    }
    return {
      index,
      count,
      title: objective.title,
      progressText: `SECTION ${cleared}/${HARD_SECTION_SECTORS_REQUIRED} · GATE ${cleared >= HARD_SECTION_SECTORS_REQUIRED ? (reached ? 'REACHED' : 'OPEN') : 'LOCKED'}`,
      checkpointText: savedText,
      checkpointReached: reached,
      gateName: cpDef ? cpDef.name : 'GATE',
      sectorsCleared: cleared,
      gateLocked: cleared < HARD_SECTION_SECTORS_REQUIRED,
      district: objective.district,
      sectorsRequired: HARD_SECTION_SECTORS_REQUIRED,
      sector,
    };
  }

  /** The district's uncleared section, or null once it has been cleared. */
  _nearestUnclearedSector(district) {
    if (!this.enemies || !this.enemies.areas) return null;
    for (const area of this.enemies.areas) {
      if (area.chunk === district && !area.cleared) return area;
    }
    return null;
  }

  /**
   * Active objective waypoint for the HUD marker: where the player should go
   * next. District objectives guide toward the district's gate/checkpoint while
   * its single section is uncleared, then to the gate itself; the finale/hold
   * routes to the extraction uplink and warns when the hold zone is left.
   * Returns null when nothing to point at.
   */
  getObjectiveWaypoint() {
    if (this.state !== 'playing' || !this.world || !this.player) return null;
    const target = this.world.target;
    const hold = this.hold;
    const ground = (x, z) => (this.world.groundHeightAt ? this.world.groundHeightAt(x, z) : 0);
    const make = (x, z, yOff, kind, label, extra = {}) => ({
      x,
      z,
      y: Math.max(0, ground(x, z)) + yOff,
      kind,
      label,
      outside: false,
      inside: false,
      ...extra,
    });

    // Extraction hold: return warning when outside the zone (all modes), and
    // the defence marker while inside. Before activation this is handled by
    // the HARD finale objective below.
    if (hold && hold.active) {
      if (!hold.playerInside) {
        return make(target.x, target.z, 2.6, 'hold', 'RETURN TO UPLINK', { outside: true, target: 'beacon' });
      }
      return make(target.x, target.z, 2.6, 'hold', 'DEFEND THE UPLINK', { inside: true, target: 'beacon' });
    }

    if (!this._hardObjectivesEnabled() || !this.hardObjectives || !this.hardObjectives.length) return null;
    const index = this.hardObjectiveIndex;
    if (index < 0 || index >= this.hardObjectives.length) return null;
    const objective = this.hardObjectives[index];

    if (index === HARD_BEACON_OBJECTIVE_INDEX || !objective) {
      return make(target.x, target.z, 2.6, 'hold', 'REACH UPLINK', { target: 'beacon' });
    }

    const districtDone = this._districtClearedCount(objective.district) >= HARD_SECTION_SECTORS_REQUIRED;
    const cp = HARD_CHECKPOINTS[objective.checkpointIndex];
    if (!districtDone) {
      // One section covers the whole district: guide toward its district
      // gate/checkpoint while the section kill quota is still open.
      const best = this._nearestUnclearedSector(objective.district);
      if (best) {
        return make(
          cp ? cp.x : 0,
          cp ? cp.z : -(objective.district * CHUNK_LEN),
          2.3,
          'sector',
          `CLEAR ${best.name}`,
          { sector: best.key, district: objective.district, target: 'sector' },
        );
      }
    }

    if (cp) {
      return make(cp.x, cp.z, 2.3, 'gate', 'REACH GATE', {
        gate: cp.name,
        district: objective.district,
        target: 'gate',
      });
    }
    return make(target.x, target.z, 2.6, 'hold', 'REACH UPLINK', { target: 'beacon' });
  }

  /** Clear threats, pending markers, fuses and projectiles for a checkpoint respawn. */
  _clearFieldForRespawn() {
    const enemies = this.enemies;
    if (enemies) {
      if (typeof enemies._disposeBeams === 'function') enemies._disposeBeams();
      if (typeof enemies._removePending === 'function') {
        for (let i = enemies.pending.length - 1; i >= 0; i--) enemies._removePending(i, false);
      } else {
        for (const p of enemies.pending) if (enemies.group && p.group) enemies.group.remove(p.group);
        enemies.pending.length = 0;
      }
      if (typeof enemies.clearProjectiles === 'function') {
        enemies.clearProjectiles();
      } else if (typeof enemies._disposeProjectile === 'function') {
        for (const p of enemies.projectiles) enemies._disposeProjectile(p);
        enemies.projectiles.length = 0;
      }
      for (const e of enemies.enemies) {
        if (e.alive && typeof enemies._despawnEnemy === 'function') enemies._despawnEnemy(e);
        if (enemies.group && e.root) enemies.group.remove(e.root);
        if (typeof enemies._disposeEnemyVisual === 'function') enemies._disposeEnemyVisual(e);
        e.alive = false;
      }
      enemies.enemies.length = 0;
      enemies._carrierBoltSpec = null;
      if (Number.isFinite(enemies.spawnTimer)) enemies.spawnTimer = Math.max(enemies.spawnTimer, 3.0);
    }
    if (this.rockets && typeof this.rockets.clear === 'function') this.rockets.clear();
    if (this.gravity && typeof this.gravity.clear === 'function') this.gravity.clear();
    if (this.lancet && typeof this.lancet.clear === 'function') this.lancet.clear();
    this.delayedBlasts.length = 0;
    this.blastQueue.length = 0;
    // Defuse armed props/cars so no stale fuse detonates at the checkpoint.
    if (this.world && this.world.barrels) {
      for (const b of this.world.barrels) {
        if (!b.dead && b.armed) {
          b.armed = false;
          b.fuse = 0;
        }
      }
    }
    if (this.world && this.world.cars && this.world.cars.list) {
      for (const c of this.world.cars.list) {
        if (c.alive && c.armed) {
          c.armed = false;
          c.fuse = 0;
        }
      }
    }
  }

  respawnAtCheckpoint() {
    const cp = this.checkpoint;
    if (!cp || !this._hardCheckpointRespawnEnabled()) return false;
    this._resetHold();
    this._clearFieldForRespawn();
    if (this.districts) this.districts.reset();
    if (this.deployables) this.deployables.reset();
    this.selectedSupport = null;
    if (this.visor) this.visor.reset();
    if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(true);
    if (typeof this.hud.closeDeathScreen === 'function') this.hud.closeDeathScreen();
    this._deathCam = null;
    this._deathScreenShown = false;
    this.deathTimer = 0;
    this.deathElapsed = 0;
    this.deathCanRespawn = false;
    this.deathCheckpointName = null;
    this.world.target.reached = false;
    this.world.updateChunks(cp.z);
    this.world.updateShadowFocus(cp.x, cp.z);
    this.player.reset();
    const gy = this.world.groundHeightAt(cp.x, cp.z);
    this.player.pos.set(cp.x, gy, cp.z);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = cp.yaw || 0;
    this.player.pitch = 0;
    this.player.grounded = true;
    this.player.syncCamera();
    this._refillWeapons();
    this.overdriveTimer = 0;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.damageFlash = 0;
    this.screenFlash = Math.max(0.36, 0);
    this.fovKick = 0;
    this.deathTimer = 0;
    this.fov = WEAPON.fovHip;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.beamT = 0;
    this.railBeamT = 0;
    this.hideLaserBeam();
    this.hideRailBeam();
    this._resetArcState(true);
    this._heartbeatT = 0;
    this.suppressSpawnWarnings = false;
    this.input.reset();
    this.input.fallbackLook = !this.locked;
    this.checkpointRespawns++;
    // Re-arm boss encounters ahead of the checkpoint so boss fights can be retried
    // after a checkpoint respawn (the active field was just cleared).
    for (const enc of this.encounters) {
      if (enc.boss && enc.done && enc.z < cp.z - 10) enc.done = false;
    }
    this.bossLastSpawnAt = { giant: -99, behemoth: -99, carrier: -99 };
    this.state = 'playing';
    this._padActionCooldown = 0.25;
    this.hud.setState('playing');
    this.hud.showOverlay(null);
    this.hud.setOverlayFx(0, 0);
    this.hud.setLowHealthFx(0, 0);
    this.hud.setFallbackHint(!this.locked);
    // Restore the soundtrack cleanly after the kill-screen duck/stop.
    if (this.audio.setMusicDistrict) this.audio.setMusicDistrict(this.world.chunkIndexAtZ(this.player.pos.z));
    if (this.audio.respawnSting) this.audio.respawnSting();
    if (this.audio.startMusic) this.audio.startMusic();
    this.hud.toast({
      site: `${cp.name} · RETRY ${this.checkpointRespawns}`,
      points: null,
    });
    if (this.audio.checkpointRestored) this.audio.checkpointRestored();
    else if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
    this._rumble(0.35, 0.2, 130);
    this.hud.update(this);
    return true;
  }

  // =========================================================================
  // Laser beam
  // =========================================================================

  hideLaserBeam() {
    this.beamCore.visible = false;
    this.beamGlow.visible = false;
    this.beamChargeLevel = 0;
  }

  _setLaserBeam(from, to, charge = 0, overdrive = false) {
    _vBeamDir.copy(to).sub(from);
    const len = _vBeamDir.length();
    if (len < 0.15) {
      this.hideLaserBeam();
      return;
    }
    const k = clamp(charge, 0, 1);
    const od = overdrive ? 1 : 0;
    this.beamChargeLevel = k;
    _vBeamDir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(_upVec, _vBeamDir);
    this.beamCore.position.copy(from);
    this.beamCore.quaternion.copy(q);
    const coreT = (0.05 + 0.055 * k) * (od ? 1.18 : 1);
    this.beamCore.scale.set(coreT, len, coreT);
    this.beamGlow.position.copy(from);
    this.beamGlow.quaternion.copy(q);
    const glowT = (0.21 + 0.18 * k) * (od ? 1.22 : 1);
    this.beamGlow.scale.set(glowT, len, glowT);
    this.beamCoreMat.color.lerpColors(this._beamColCoreA, this._beamColCoreB, k);
    this.beamGlowMat.color.lerpColors(this._beamColGlowA, this._beamColGlowB, k);
    if (overdrive) {
      this.beamCoreMat.color.set(0xffffff);
      this.beamGlowMat.color.set(0xffe9a8);
    }
    this.beamCore.visible = true;
    this.beamGlow.visible = true;
    this.beamT = 0.09;
    this.beamCoreMat.opacity = 1;
    this.beamGlowMat.opacity = (0.55 + 0.35 * k) * (od ? 1.05 : 1);
  }

  _updateLaserBeam(dt) {
    if (this.beamT > 0) {
      this.beamT = Math.max(0, this.beamT - dt);
      const k = clamp(this.beamT / 0.09, 0, 1);
      const charge = this.beamChargeLevel || 0;
      this.beamCoreMat.opacity = 1 * k;
      this.beamGlowMat.opacity = (0.55 + 0.35 * charge) * k;
      if (this.beamT <= 0) this.hideLaserBeam();
    }
  }

  hideRailBeam() {
    this.railCore.visible = false;
    this.railGlow.visible = false;
    this.railBeamT = 0;
  }

  _setRailBeam(from, to) {
    _vBeamDir.copy(to).sub(from);
    const len = _vBeamDir.length();
    if (len < 0.15) {
      this.hideRailBeam();
      return;
    }
    _vBeamDir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(_upVec, _vBeamDir);
    // Layered beam: white-hot core + wider amber/gold outer glow, longer afterglow.
    this.railCore.position.copy(from);
    this.railCore.quaternion.copy(q);
    this.railCore.scale.set(0.09, len, 0.09);
    this.railGlow.position.copy(from);
    this.railGlow.quaternion.copy(q);
    this.railGlow.scale.set(0.52, len, 0.52);
    this.railCore.visible = true;
    this.railGlow.visible = true;
    this.railBeamT = 0.24;
    this.railCoreMat.opacity = 1;
    this.railGlowMat.opacity = 0.82;
  }

  _updateRailBeam(dt) {
    if (this.railBeamT > 0) {
      this.railBeamT = Math.max(0, this.railBeamT - dt);
      const k = clamp(this.railBeamT / 0.24, 0, 1);
      const flick = 0.88 + 0.12 * Math.sin(this.elapsed * 92);
      this.railCoreMat.opacity = Math.min(1, k * (0.92 + 0.08 * flick));
      this.railGlowMat.opacity = 0.82 * k * (0.72 + 0.28 * Math.sin(this.elapsed * 71 + 1.3));
      if (this.railBeamT <= 0) this.hideRailBeam();
    }
  }

  // =========================================================================
  // Weapons
  // =========================================================================

  selectWeapon(id) {
    if (this.state !== 'playing') return false;
    if (SUPPORT[id]) return this.selectSupport(id);
    if (!this.ownedWeapons.has(id)) {
      this.audio.empty();
      return false;
    }
    const wasSupport = !!this.selectedSupport;
    if (wasSupport) {
      this.selectedSupport = null;
      if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(true);
    } else if (this.launcher && this.launcher.setVisible) {
      this.launcher.setVisible(true);
    }
    // Returning from a support item to the already-equipped weapon doesn't
    // need a launcher switch animation, but it must still succeed.
    if (this.launcher.current === id && wasSupport) {
      this.audio.weaponSwitch();
      this.hud.update(this);
      return true;
    }
    if (!this.launcher.select(id)) return false;
    this._resetArcState(true);
    this.hideLaserBeam();
    this.hideRailBeam();
    this.audio.weaponSwitch();
    this.hud.update(this);
    return true;
  }

  _supportDenied(text) {
    const now = performance.now();
    if (now - (this._supportNoticeAt || 0) < 650) return;
    this._supportNoticeAt = now;
    if (this.audio && typeof this.audio.empty === 'function') this.audio.empty();
    this.hud.toast({
      site: 'DEPLOY UNAVAILABLE',
      sub: [{ text: String(text || '').toUpperCase(), hot: true }],
      points: null,
    });
  }

  selectSupport(id) {
    if (this.state !== 'playing') return false;
    const def = SUPPORT[id];
    if (!def) return false;
    const inv = this.supportInventory[id] || 0;
    if (inv <= 0) {
      const now = performance.now();
      if (now - (this._supportNoticeAt || 0) >= 700) {
        this._supportNoticeAt = now;
        if (this.audio && typeof this.audio.empty === 'function') this.audio.empty();
        this.hud.toast({
          site: `NO ${def.name}`,
          sub: [{ text: `FIND ${def.short} POWERUPS ON THE MAP · THEN PRESS [${def.slot}] TO DEPLOY` }],
          points: null,
        });
      }
      return false;
    }
    if (this.selectedSupport === id) {
      this.hud.update(this);
      return true;
    }
    this.selectedSupport = id;
    this.player.aiming = false;
    this.beamT = 0;
    this.railBeamT = 0;
    this.hideLaserBeam();
    this.hideRailBeam();
    this._resetArcState(true);
    if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(false);
    this.audio.weaponSwitch();
    this.hud.update(this);
    return true;
  }

  tryDeploySupport() {
    if (this.state !== 'playing') return false;
    const id = this.selectedSupport;
    if (!id) return false;
    const def = SUPPORT[id];
    if (!def) return false;
    if ((this.supportInventory[id] || 0) <= 0) {
      this.selectedSupport = null;
      if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(true);
      this._supportDenied(`NO ${def.name} CHARGES`);
      return false;
    }
    if (!this.deployables || typeof this.deployables.tryPlace !== 'function') return false;
    const res = this.deployables.tryPlace(id);
    if (!res || !res.ok) {
      const reason = res && res.reason ? String(res.reason) : 'BLOCKED';
      const messages = {
        COOLDOWN: `${def.short} DEPLOY COOLDOWN`,
        CAP: `${def.name} ACTIVE LIMIT REACHED`,
        BLOCKED: 'DEPLOY SPOT BLOCKED',
        'OUT OF RANGE': 'DEPLOY SPOT TOO FAR',
        'NO GROUND': 'NO FLAT GROUND AHEAD',
        'NOT PLAYING': 'CANNOT DEPLOY NOW',
      };
      this._supportDenied(messages[reason] || `${def.short} CANNOT DEPLOY · ${reason}`);
      return false;
    }
    this.supportInventory[id] = Math.max(0, (this.supportInventory[id] || 0) - 1);
    if (this.audio && typeof this.audio.supportDeploy === 'function') this.audio.supportDeploy(id);
    else this.audio.weaponSwitch();
    this.screenFlash = Math.max(this.screenFlash, 0.12);
    this.hud.update(this);
    if ((this.supportInventory[id] || 0) <= 0) {
      this.selectedSupport = null;
      if (this.launcher && this.launcher.setVisible) this.launcher.setVisible(true);
      this.hud.update(this);
    }
    return true;
  }

  cycleWeapon(dir) {
    if (this.state !== 'playing') return false;
    const weapons = WEAPON_ORDER.filter((id) => this.ownedWeapons.has(id));
    const supports = SUPPORT_ORDER.filter((id) => (this.supportInventory[id] || 0) > 0);
    const selectable = [...weapons, ...supports];
    if (selectable.length < 2) return false;
    const current = this.selectedSupport || this.launcher.current;
    const idx = selectable.indexOf(current);
    const next = selectable[(idx + dir + selectable.length) % selectable.length];
    if (SUPPORT[next]) return this.selectSupport(next);
    return this.selectWeapon(next);
  }

  tryReload() {
    if (this.state !== 'playing') return false;
    if (this.selectedSupport) return false;
    const def = this.launcher.def;
    if (this.launcher.startReload()) {
      this._resetArcState(true);
      this.beamT = 0;
      this.railBeamT = 0;
      this.hideLaserBeam();
      this.hideRailBeam();
      this.audio.reload(def.reloadTime);
      return true;
    }
    return false;
  }

  tryFire() {
    if (this.state !== 'playing') return false;
    if (this.launcher.reloading) return false;
    if (!this.launcher.canFire()) return false;
    const def = this.launcher.def;
    // GRV-2 allows only one singularity (active or forming) at a time; deny
    // without consuming a charge when one is already open.
    if (def.kind === 'gravity' && this.gravity && typeof this.gravity.canSelect === 'function' && !this.gravity.canSelect()) {
      if (this.audio && typeof this.audio.empty === 'function') this.audio.empty();
      return false;
    }
    if (!this.launcher.fire()) return false;

    if (def.kind === 'hitscan') {
      this._rumble(0.15, 0.08, 30);
    } else if (def.kind === 'laser') {
      if (this.elapsed - this._laserRumbleT >= 0.12) {
        this._laserRumbleT = this.elapsed;
        this._rumble(0.06, 0.03, 24);
      }
    } else if (def.kind === 'rail') {
      this._rumble(0.78, 0.55, 130);
    } else if (def.kind === 'gravity') {
      this._rumble(0.46, 0.3, 85);
    } else {
      this._rumble(0.45, 0.25, 70);
    }

    if (def.kind === 'hitscan') {
      this._fireNailer(def);
    } else if (def.kind === 'laser') {
      this._fireLaser(def);
    } else if (def.kind === 'rail') {
      this._fireRailgun(def);
    } else if (def.kind === 'gravity') {
      this._fireGravity(def);
    } else {
      const grenade = def.kind === 'grenade';
      const seeker = def.kind === 'seeker';
      if (grenade) this.audio.grenadeLaunch();
      else if (seeker) this.audio.seekerLaunch();
      else this.audio.fire();
      const aimK = this.player.aiming ? 0.62 : 1;
      this.player.kick((def.kickPitch + Math.random() * 0.007) * aimK, (Math.random() - 0.5) * 0.007 * aimK);
      this.player.addShake(def.kickShake * aimK);

      this.camera.updateMatrixWorld(true);
      this.camera.getWorldDirection(_vDir);
      _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
      _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
      _vOrigin
        .copy(this.camera.position)
        .addScaledVector(_vDir, grenade ? 0.45 : 0.55)
        .addScaledVector(_vRight, 0.075)
        .addScaledVector(_vUp, -0.06);

      this.rockets.spawn(_vOrigin, _vDir, def);
      this.launcher.getMuzzleWorld(_vMuzzle);
      this.fx.muzzle(_vMuzzle, _vDir);
    }

    if (this.launcher.reloading) {
      this._resetArcState(true);
      this.beamT = 0;
      this.railBeamT = 0;
      this.hideLaserBeam();
      this.hideRailBeam();
      this.audio.reload(def.reloadTime);
    }
    this.hud.update(this);
    return true;
  }

  _fireNailer(def) {
    this.audio.nailShot();
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const aimK = this.player.aiming ? 0.34 : 1;
    const sx = (Math.random() - 0.5) * 2 * def.spread * aimK;
    const sy = (Math.random() - 0.5) * 2 * def.spread * aimK;
    _vDir.addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();
    _vOrigin.copy(this.camera.position);

    const recoilK = this.player.aiming ? 0.55 : 1;
    this.player.kick((def.kickPitch + Math.random() * 0.0028) * recoilK, (Math.random() - 0.5) * 0.0045 * recoilK);
    this.player.addShake((def.kickShake + Math.random() * 0.025) * recoilK);

    const hit = this._castHitscan(_vOrigin, _vDir, def.range);
    this._onHitscanHit(hit, def);
    this.launcher.getMuzzleWorld(_vMuzzle);
    this.fx.impactSparks(_vMuzzle, '#ffe0a0', 0.5);
    this.fx.tracer(_vMuzzle, hit.point);
  }

  _resetArcState(resetCount = false) {
    this.arcCharge = 0;
    this.arcHitGap = 0;
    this.arcBeamHeld = false;
    this.arcOverloadCooldown = 0;
    this.arcOverdrive = false;
    this.arcOverdriveT = 0;
    this.arcOverdriveChainT = 0;
    if (resetCount) {
      this.laserOverloadCount = 0;
      this.laserOverdriveCount = 0;
      this.arcOverdriveChains = 0;
    }
  }

  _startArcOverdrive(def) {
    this.arcOverdrive = true;
    this.arcOverdriveT = def.arcOverdriveDuration ?? 4.0;
    this.arcOverdriveChainT = def.arcOverdriveChainInterval ?? 0.4;
    this.arcCharge = 1;
    this.arcHitGap = 0;
    this.arcBeamHeld = true;
    this.arcOverloadCooldown = 0;
    this.laserOverdriveCount = (this.laserOverdriveCount || 0) + 1;
  }

  _endArcOverdrive(def) {
    const d = def || WEAPONS.laser;
    this.arcOverdrive = false;
    this.arcOverdriveT = 0;
    this.arcOverdriveChainT = 0;
    this.arcCharge = 0;
    this.arcHitGap = 0;
    this.arcBeamHeld = false;
    this.arcOverloadCooldown = d.arcOverloadCooldown ?? 0.7;
  }

  _arcOverdriveChainTick(def) {
    const dmgMult = this._damageScale();
    const origin = this._arcOverdriveOrigin || _vArcPos;
    const maxTargets = def.arcOverdriveChainMaxTargets ?? def.arcChainMaxTargets ?? 4;
    const range = def.arcOverdriveChainRange ?? def.arcChainRange ?? 12;
    const candidates = [];
    for (const e of this.enemies.enemies) {
      if (!e || !e.alive) continue;
      const d = Math.hypot(e.pos.x - origin.x, e.pos.y - origin.y, e.pos.z - origin.z);
      if (d > range) continue;
      candidates.push({ e, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    const count = Math.min(maxTargets, candidates.length);
    if (count > 0) this.arcOverdriveChains = (this.arcOverdriveChains || 0) + 1;
    for (let i = 0; i < count; i++) {
      const e = candidates[i].e;
      const stun = e.boss ? (def.arcOverdriveChainBossStun ?? 0.3) : (def.arcOverdriveChainStun ?? 0.4);
      e.stunT = Math.max(e.stunT || 0, stun);
      const hitPos = e.pos.clone();
      _vArcDir.copy(e.pos).sub(origin);
      if (_vArcDir.lengthSq() > 1e-5) _vArcDir.normalize();
      const r = this.enemies.damageEnemy(e, (def.arcOverdriveChainDamage ?? 50) * dmgMult, _vArcDir, hitPos);
      if (r && r.hit) this.hud.hitmarker(r.killed);
      if (this.fx.zapBeam) this.fx.zapBeam(origin, hitPos, 0xffe9a8, 0.15);
      if (this.fx.impactSparks) this.fx.impactSparks(hitPos, '#fff3c4', 0.75);
    }
    if (count > 0 && this.fx.laserImpact) this.fx.laserImpact(origin, '#fff3c4');
  }

  _updateArcState(dt) {
    if (this.arcOverloadCooldown > 0) this.arcOverloadCooldown = Math.max(0, this.arcOverloadCooldown - dt);
    const def = WEAPONS.laser;
    if (this.launcher.current !== 'laser' || this.selectedSupport) {
      this.arcBeamHeld = false;
      this.arcCharge = 0;
      this.arcHitGap = 0;
      if (this.arcOverdrive) this._endArcOverdrive(def);
      return;
    }
    if (this.arcOverdrive) {
      // OVERDRIVE is a fixed window: it keeps counting even if the beam
      // briefly loses its target, and only expires on timer / reset.
      this.arcOverdriveT = Math.max(0, this.arcOverdriveT - dt);
      this.arcHitGap += dt;
      if (this.arcOverdriveT <= 0) {
        this._endArcOverdrive(def);
        return;
      }
      this.arcOverdriveChainT -= dt;
      if (this.arcOverdriveChainT <= 0) {
        this.arcOverdriveChainT = def.arcOverdriveChainInterval ?? 0.4;
        if (this.arcHitGap <= 0.16) this._arcOverdriveChainTick(def);
      }
      return;
    }
    if (!this.arcBeamHeld) return;
    this.arcHitGap += dt;
    if (this.arcHitGap > (def.arcGapTolerance ?? 0.25)) {
      this.arcBeamHeld = false;
      this.arcCharge = 0;
      this.arcHitGap = 0;
      return;
    }
    if (this.arcOverloadCooldown > 0) return;
    if (this.arcCharge < 1) this.arcCharge = Math.min(1, this.arcCharge + dt / (def.arcChargeTime ?? 0.9));
  }

  _fireLaser(def) {
    if (this.elapsed - this.laserSoundT > 0.085) {
      this.audio.laserShot();
      this.laserSoundT = this.elapsed;
    }
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const aimK = this.player.aiming ? 0.42 : 1;
    const sx = (Math.random() - 0.5) * 2 * def.spread * aimK;
    const sy = (Math.random() - 0.5) * 2 * def.spread * aimK;
    _vDir.addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();
    _vOrigin.copy(this.camera.position);

    const recoilK = this.player.aiming ? 0.55 : 1;
    this.player.kick(def.kickPitch * recoilK, (Math.random() - 0.5) * 0.0012 * recoilK);
    this.player.addShake((def.kickShake + Math.random() * 0.008) * recoilK);
    this.launcher.getMuzzleWorld(_vMuzzle);

    const hit = this._castHitscan(_vOrigin, _vDir, def.range);
    const validTarget = hit.type === 'enemy' || hit.type === 'block';
    const charge = clamp(this.arcCharge, 0, 1);
    const overdriveActive = !!this.arcOverdrive;
    const fullCharge = charge >= 0.999 && this.arcOverloadCooldown <= 0 && !overdriveActive;
    const canOverload =
      validTarget &&
      hit.type === 'enemy' &&
      hit.enemy &&
      hit.enemy.alive &&
      fullCharge;
    const canBlockOverload =
      hit.type === 'block' &&
      hit.block &&
      fullCharge;
    const overloaded = canOverload || canBlockOverload;
    if (canOverload) {
      this._onHitscanHit(hit, def, true, 1);
      this._triggerArcOverload(hit.enemy, def, hit.point);
    } else if (canBlockOverload) {
      this._onHitscanHit(hit, def, true, 1);
      this._triggerArcBlockOverload(hit.block, def, hit.point);
    } else if (overdriveActive) {
      this._onHitscanHit(hit, def, true, 1, def.arcOverdriveDamageMult ?? 2.2);
    } else {
      this._onHitscanHit(hit, def, true, charge);
    }
    if (validTarget && !overloaded) {
      this.arcHitGap = 0;
      this.arcBeamHeld = true;
      if (this.arcOverdrive) this._arcOverdriveOrigin.copy(hit.point);
    }
    const overdriveNow = !!this.arcOverdrive;
    const beamCharge = overdriveNow || overloaded ? 1 : charge;
    this._setLaserBeam(_vMuzzle, hit.point, beamCharge, overdriveNow);
    if (overdriveNow) {
      // OVERDRIVE fires slightly faster, so the battery drains ~15% quicker.
      const st = this.launcher.state;
      if (st && st.cooldown > 0) st.cooldown = def.cooldown / (def.arcOverdriveDrainMult ?? 1.15);
    }
    if (hit.type !== 'none' && hit.type !== 'water') {
      const fxColor = overdriveNow
        ? '#fff6d8'
        : beamCharge > 0.55
          ? '#ffe9a8'
          : beamCharge > 0.25
            ? '#a9f4ff'
            : '#8df7ff';
      this.fx.impactSparks(hit.point, fxColor, (overdriveNow ? 0.65 : 0.35) + beamCharge * 0.55);
      if (this.fx.laserImpact && this.elapsed - this.laserImpactT > 0.09) {
        this.laserImpactT = this.elapsed;
        this.fx.laserImpact(hit.point, fxColor);
      }
      if ((beamCharge >= 0.999 || overdriveNow) && this.fx.impactSparks) {
        this.fx.impactSparks(hit.point, '#fff3c4', overdriveNow ? 0.95 : 0.7);
      }
      if ((beamCharge > 0.55 || overdriveNow) && this.fx.zapBeam && this.elapsed - this._laserCrackleT > (overdriveNow ? 0.075 : 0.12)) {
        this._laserCrackleT = this.elapsed;
        this.fx.zapBeam(_vMuzzle, hit.point, overdriveNow ? 0xfff6d8 : 0xffe9a8, overdriveNow ? 0.1 : 0.085);
      }
    }
  }

  _triggerArcOverload(primary, def, hitPoint = null) {
    if (!primary) return;
    const dmgMult = this._damageScale();
    this.laserOverloadCount = (this.laserOverloadCount || 0) + 1;
    _vArcPos.copy(primary.pos);

    // Chain candidates are chosen before the primary is hit so the overload
    // still arcs even if the burst kills it.
    const maxChain = def.arcChainMaxTargets ?? 4;
    const chainRange = def.arcChainRange ?? 12;
    const candidates = [];
    for (const e of this.enemies.enemies) {
      if (!e || !e.alive || e === primary) continue;
      const d = Math.hypot(e.pos.x - _vArcPos.x, e.pos.y - _vArcPos.y, e.pos.z - _vArcPos.z);
      if (d > chainRange) continue;
      candidates.push({ e, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    const chainCount = Math.min(maxChain, candidates.length);

    const primaryStun = primary.boss ? (def.arcOverloadBossStun ?? 0.7) : (def.arcOverloadStun ?? 1.5);
    primary.stunT = Math.max(primary.stunT || 0, primaryStun);
    const burst = (def.arcOverloadDamage ?? 165) * dmgMult;
    const burstPos = hitPoint ? hitPoint.clone() : _vArcPos.clone();
    const pr = this.enemies.damageEnemy(primary, burst, _vDir, burstPos);
    if (pr && pr.hit) this.hud.hitmarker(pr.killed);

    for (let i = 0; i < chainCount; i++) {
      const e = candidates[i].e;
      const stun = e.boss ? (def.arcChainBossStun ?? 0.6) : (def.arcChainStun ?? 0.8);
      e.stunT = Math.max(e.stunT || 0, stun);
      const hitPos = e.pos.clone();
      _vArcDir.copy(e.pos).sub(_vArcPos);
      if (_vArcDir.lengthSq() > 1e-5) _vArcDir.normalize();
      const r = this.enemies.damageEnemy(e, (def.arcChainDamage ?? 75) * dmgMult, _vArcDir, hitPos);
      if (r && r.hit) this.hud.hitmarker(r.killed);
      if (this.fx.zapBeam) this.fx.zapBeam(_vArcPos, hitPos, 0xffe9a8, 0.24);
      if (this.fx.laserImpact) this.fx.laserImpact(hitPos, '#ffe9a8');
      if (this.fx.impactSparks) this.fx.impactSparks(hitPos, '#fff3c4', 1.15);
    }

    if (this.fx.zapBeam) this.fx.zapBeam(_vMuzzle, _vArcPos, 0x8df7ff, 0.18);
    if (this.fx.sonicRing) this.fx.sonicRing(_vArcPos, 4.6, 0xffe9a8);
    if (this.fx.laserImpact) this.fx.laserImpact(_vArcPos, '#fff3c4');
    if (this.fx.impactSparks) this.fx.impactSparks(_vArcPos, '#fff3c4', 1.8);
    if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vArcPos, '#ffe9a8', 2.0, 0.3);

    const dist = this.camera.position.distanceTo(_vArcPos);
    if (typeof this.audio.arcOverload === 'function') this.audio.arcOverload();
    else {
      if (this.audio.laserShot) this.audio.laserShot();
      if (this.audio.explosion) this.audio.explosion(dist, 0.5, 0.9);
    }
    this._rumble(0.78, 0.58, 175);
    this.player.addShake(0.72);
    this.fovKick = Math.max(this.fovKick, 3.0);
    this.screenFlash = Math.max(this.screenFlash, 0.3);
    this.hud.hitmarker(true);
    this.hud.toast({
      site: 'ARC OVERLOAD',
      sub: [{ text: chainCount > 0 ? `CHAIN ×${chainCount}` : 'SURGE', hot: true }],
      points: null,
    });

    // Keep the charge and open the OVERDRIVE window instead of resetting now.
    this._arcOverdriveOrigin.copy(_vArcPos);
    this._startArcOverdrive(def);
  }

  // Full charge with only a block in the beam discharges as a block surge so
  // the HUD cannot sit on OVERLOAD forever with no enemy to chain.
  _triggerArcBlockOverload(block, def, hitPoint = null) {
    if (!block) return;
    const dmgMult = this._damageScale();
    this.laserOverloadCount = (this.laserOverloadCount || 0) + 1;
    _vArcPos.copy(hitPoint || block.pos);
    const burst = (def.arcOverloadDamage ?? 165) * dmgMult;
    this._applyBlockBulletHit(block, burst, _vArcPos.clone());
    if (this.fx.zapBeam) this.fx.zapBeam(_vMuzzle, _vArcPos, 0xffe9a8, 0.18);
    if (this.fx.sonicRing) this.fx.sonicRing(_vArcPos, 3.6, 0xffe9a8);
    if (this.fx.laserImpact) this.fx.laserImpact(_vArcPos, '#fff3c4');
    if (this.fx.impactSparks) this.fx.impactSparks(_vArcPos, '#fff3c4', 1.35);
    if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vArcPos, '#ffe9a8', 2.0, 0.3);
    if (typeof this.audio.arcOverload === 'function') this.audio.arcOverload();
    else if (this.audio.laserShot) this.audio.laserShot();
    this._rumble(0.55, 0.4, 140);
    this.player.addShake(0.42);
    this.fovKick = Math.max(this.fovKick, 2.2);
    this.screenFlash = Math.max(this.screenFlash, 0.2);
    this.hud.toast({
      site: 'ARC OVERLOAD',
      sub: [{ text: 'BLOCK SURGE', hot: true }],
      points: null,
    });
    // Blocks end the surge cleanly (no overdrive without an enemy to arc to).
    this.arcOverdrive = false;
    this.arcOverdriveT = 0;
    this.arcCharge = 0;
    this.arcHitGap = 0;
    this.arcBeamHeld = false;
    this.arcOverloadCooldown = def.arcOverloadCooldown ?? 0.7;
  }

  _fireRailgun(def) {
    if (typeof this.audio.railShot === 'function') this.audio.railShot();
    else if (this.audio.laserShot) this.audio.laserShot();
    const shotId = (this._lancetShotId = (this._lancetShotId || 0) + 1);

    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const aimK = this.player.aiming ? 0.35 : 1;
    const spread = (def.spread ?? 0.0015) * aimK;
    const sx = (Math.random() - 0.5) * 2 * spread;
    const sy = (Math.random() - 0.5) * 2 * spread;
    _vDir.addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();
    _vOrigin.copy(this.camera.position);

    const recoilK = this.player.aiming ? 0.68 : 1;
    this.player.kick((def.kickPitch + Math.random() * 0.012) * recoilK, (Math.random() - 0.5) * 0.01 * recoilK);
    this.player.addShake((def.kickShake + Math.random() * 0.08) * recoilK);
    this.fovKick = Math.max(this.fovKick, this.player.aiming ? 2.6 : 4.0);
    this.launcher.getMuzzleWorld(_vMuzzle);

    const dmgMult = this._damageScale();
    const maxEnemies = def.pierceEnemies ?? 4;
    const maxBlocks = def.pierceBlocks ?? 2;
    const falloff = def.pierceFalloff ?? 0.85;
    const hitEnemies = new Set();
    const hitBlockKeys = new Set();
    let enemiesHit = 0;
    let blocksHit = 0;
    let pen = 0;
    let t = 0;
    _vRailEnd.copy(_vOrigin).addScaledVector(_vDir, def.range);

    while (t < def.range) {
      t = Math.min(def.range, t + 0.28);
      _vPoint.copy(_vOrigin).addScaledVector(_vDir, t);

      if (this.world.outOfBounds(_vPoint, 8, 85)) {
        _vRailEnd.copy(_vPoint);
        break;
      }
      if (this.world.inCanal(_vPoint.x, _vPoint.z) && _vPoint.y <= CANAL.water + 0.03) {
        _vPoint.y = CANAL.water + 0.03;
        _vRailEnd.copy(_vPoint);
        this.fx.waterSplash(_vPoint, 0.7);
        break;
      }
      const gh = this.world.groundHeightAt(_vPoint.x, _vPoint.z);
      if (_vPoint.y <= gh + 0.02) {
        _vPoint.y = gh + 0.02;
        _vRailEnd.copy(_vPoint);
        this.fx.dustPuff(_vPoint, 0.85);
        break;
      }
      if (this.world.hitsPerimeter(_vPoint, 0.32, 1.45)) {
        _vPoint.x = clamp(_vPoint.x, -(ARENA.wall - 0.34), ARENA.wall - 0.34);
        _vPoint.z = clamp(_vPoint.z, this.world.wallMinZ + 0.34, this.world.wallMaxZ - 0.34);
        _vRailEnd.copy(_vPoint);
        this.fx.impactSparks(_vPoint, '#fff2c8', 0.9);
        break;
      }

      const block = this.world.blockAtPoint(_vPoint);
      if (block && !hitBlockKeys.has(block.key)) {
        hitBlockKeys.add(block.key);
        _vRailHit.copy(_vPoint);
        const dmg = def.damageBlock * dmgMult * Math.pow(falloff, pen);
        this._applyBlockBulletHit(block, dmg, _vRailHit);
        this.fx.impactSparks(_vRailHit, '#fff2c8', 1.1);
        blocksHit++;
        pen++;
        if (blocksHit >= maxBlocks) {
          _vRailEnd.copy(_vPoint);
          break;
        }
      }

      const enemy = this.enemies.hitscanHit(_vPoint, 0.08);
      if (enemy && !hitEnemies.has(enemy)) {
        hitEnemies.add(enemy);
        _vRailHit.copy(_vPoint);
        const dmg = def.damageEnemy * dmgMult * Math.pow(falloff, pen);
        const r = this.enemies.damageEnemy(enemy, dmg, _vDir, _vRailHit);
        if (this.lancet) {
          // RAILBURN + PLASMA PRIMING on every enemy hit.
          this.lancet.ignite(enemy, this, shotId);
          if (r && r.killed) this.lancet.onKill(enemy, this);
        }
        if (r && r.hit) this.hud.hitmarker(r.killed);
        this.fx.impactSparks(_vRailHit, '#fff2c8', 1.4);
        if (this.fx.laserImpact) this.fx.laserImpact(_vRailHit, '#ffe2a8');
        if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vRailHit, '#ffd28a', 2.2, 0.22);
        if (this.fx.zapBeam) {
          _vArcPos.set(
            _vRailHit.x + (Math.random() - 0.5) * 1.8,
            _vRailHit.y + 0.35 + Math.random() * 0.9,
            _vRailHit.z + (Math.random() - 0.5) * 1.8,
          );
          this.fx.zapBeam(_vRailHit, _vArcPos, Math.random() < 0.5 ? 0x9ff4ff : 0xffe6a8, 0.15);
        }
        enemiesHit++;
        pen++;
        if (enemiesHit >= maxEnemies) {
          _vRailEnd.copy(_vPoint);
          break;
        }
      }

      const car = this.world.carHit(_vPoint, 0.07);
      if (car) {
        const r = this.world.cars.applyBulletDamage(car, def.damageCar * dmgMult * Math.pow(falloff, pen), _vPoint, _vDir);
        if (r && r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        this.fx.impactSparks(_vPoint, '#fff2c8', 1.2);
        _vRailEnd.copy(_vPoint);
        break;
      }

      const barrel = this.world.barrelHit(_vPoint, 0.07);
      if (barrel) {
        const r = this.world.damageBarrel(barrel, def.damageBarrel * dmgMult * Math.pow(falloff, pen));
        if (r && r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        _vRailEnd.set(barrel.x, barrel.y + 0.68, barrel.z);
        this.fx.impactSparks(_vRailEnd, '#fff2c8', 1.2);
        break;
      }
    }

    this._setRailBeam(_vMuzzle, _vRailEnd);
    this.fx.tracer(_vMuzzle, _vRailEnd);
    this.fx.impactSparks(_vRailEnd, '#fff2c8', 1.25);
    if (this.fx.laserImpact) this.fx.laserImpact(_vRailEnd, '#fff0c8');
    if (this.fx.sonicRing) this.fx.sonicRing(_vRailEnd, 1.9, 0xffd27a);
    if (this.fx.dustPuff) this.fx.dustPuff(_vRailEnd, 0.55);
    if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vRailEnd, '#ffd28a', 2.6, 0.26);

    // Muzzle shock ring + smoke/steam puffs + coil sparks.
    if (this.fx.sonicRing) this.fx.sonicRing(_vMuzzle, 1.15, 0xffd27a);
    if (this.fx.impactSparks) this.fx.impactSparks(_vMuzzle, '#ffe9b8', 1.0);
    if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vMuzzle, '#ffd27a', 1.8, 0.15);

    // Plasma arcs + embers strung along the rail beam.
    if (this.fx.zapBeam) {
      for (let i = 0; i < 2; i++) {
        const t0 = 0.18 + Math.random() * 0.45;
        const t1 = Math.min(1, t0 + 0.16 + Math.random() * 0.22);
        _vArcDir.copy(_vMuzzle).lerp(_vRailEnd, t0);
        _vArcPos.copy(_vMuzzle).lerp(_vRailEnd, t1);
        _vArcPos.x += (Math.random() - 0.5) * 1.1;
        _vArcPos.y += (Math.random() - 0.5) * 1.1;
        _vArcPos.z += (Math.random() - 0.5) * 1.1;
        this.fx.zapBeam(_vArcDir, _vArcPos, i === 0 ? 0xfff0c4 : 0x9ff4ff, 0.17);
      }
    }
    if (this.fx.fire && typeof this.fx.fire.emit === 'function') {
      for (let i = 0; i < 16; i++) {
        const t = Math.random();
        _vArcDir.copy(_vMuzzle).lerp(_vRailEnd, t);
        _vArcDir.x += (Math.random() - 0.5) * 0.4;
        _vArcDir.y += (Math.random() - 0.5) * 0.4 + 0.1;
        _vArcDir.z += (Math.random() - 0.5) * 0.4;
        _vArcPos.set((Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 1.8, (Math.random() - 0.5) * 0.7);
        this.fx.fire.emit({
          pos: _vArcDir,
          vel: _vArcPos,
          life: 0.32 + Math.random() * 0.55,
          size0: 0.1 + Math.random() * 0.12,
          size1: 0.02,
          color0: i % 3 === 0 ? '#fffdf0' : i % 3 === 1 ? '#ffd27a' : '#9ff4ff',
          color1: '#ff9a3a',
          alpha0: 0.9,
          alpha1: 0,
          gravity: -0.4,
          drag: 1.3,
          sizePow: 0.5,
        });
      }
    }
    if (this.fx.smoke && typeof this.fx.smoke.emit === 'function') {
      // Brief steam plume at the impact point + muzzle coil puffs.
      for (let i = 0; i < 3; i++) {
        _vPoint.copy(_vRailEnd);
        _vBeamDir.set((Math.random() - 0.5) * 1.1, 0.9 + Math.random() * 0.9, (Math.random() - 0.5) * 1.1);
        this.fx.smoke.emit({
          pos: _vPoint,
          vel: _vBeamDir,
          life: 0.42 + Math.random() * 0.18,
          size0: 0.2,
          size1: 0.85,
          color0: '#eef4f8',
          color1: '#aab7be',
          alpha0: 0.22,
          alpha1: 0,
          gravity: -0.6,
          drag: 1.5,
          sizePow: 0.65,
        });
      }
      for (let i = 0; i < 3; i++) {
        _vPoint.copy(_vMuzzle);
        _vBeamDir.set((Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.9);
        this.fx.smoke.emit({
          pos: _vPoint,
          vel: _vBeamDir,
          life: 0.28 + Math.random() * 0.16,
          size0: 0.12,
          size1: 0.62,
          color0: '#ffe9c4',
          color1: '#9aa3ad',
          alpha0: 0.2,
          alpha1: 0,
          gravity: -0.5,
          drag: 1.8,
          sizePow: 0.65,
        });
      }
    }
    this.screenFlash = Math.max(this.screenFlash, 0.22);
  }

  _fireGravity(def) {
    // GRV-2 target-selection shot: no ballistic projectile is launched. The
    // aim point gains a holographic formation marker, then the black hole
    // opens there centerHeight above the ground.
    if (this.audio && typeof this.audio.weaponSwitch === 'function') this.audio.weaponSwitch();
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    const aimK = this.player.aiming ? 0.62 : 1;
    this.player.kick((def.kickPitch + Math.random() * 0.004) * aimK, (Math.random() - 0.5) * 0.004 * aimK);
    this.player.addShake(def.kickShake * aimK * 0.5);
    this.launcher.getMuzzleWorld(_vMuzzle);
    if (this.fx.impactSparks) this.fx.impactSparks(_vMuzzle, '#c9b8ff', 0.7);
    if (this.fx.enemyLightPulse) this.fx.enemyLightPulse(_vMuzzle, '#b08cff', 1.1, 0.14);
    if (this.gravity && typeof this.gravity.selectTarget === 'function') this.gravity.selectTarget(this, def);
  }

  _castHitscan(origin, dir, range) {
    const step = 0.28;
    let t = 0;
    const p = _vPoint;
    while (t < range) {
      t = Math.min(range, t + step);
      p.copy(origin).addScaledVector(dir, t);

      if (this.world.outOfBounds(p, 8, 85)) {
        return { type: 'none', point: p.clone(), distance: t };
      }
      if (this.world.inCanal(p.x, p.z) && p.y <= CANAL.water + 0.03) {
        p.y = CANAL.water + 0.03;
        return { type: 'water', point: p.clone(), distance: t };
      }
      const gh = this.world.groundHeightAt(p.x, p.z);
      if (p.y <= gh + 0.02) {
        p.y = gh + 0.02;
        return { type: 'ground', point: p.clone(), distance: t };
      }
      if (this.world.hitsPerimeter(p, 0.32, 1.45)) {
        p.x = clamp(p.x, -(ARENA.wall - 0.34), ARENA.wall - 0.34);
        p.z = clamp(p.z, this.world.wallMinZ + 0.34, this.world.wallMaxZ - 0.34);
        return { type: 'wall', point: p.clone(), distance: t };
      }
      const block = this.world.blockAtPoint(p);
      if (block) return { type: 'block', point: p.clone(), block, distance: t };

      const enemy = this.enemies.hitscanHit(p, 0.08);
      if (enemy) return { type: 'enemy', point: p.clone(), enemy, distance: t };

      const car = this.world.carHit(p, 0.07);
      if (car) return { type: 'car', point: p.clone(), car, distance: t };

      const barrel = this.world.barrelHit(p, 0.07);
      if (barrel) return { type: 'barrel', point: p.clone(), barrel, distance: t };
    }
    return { type: 'none', point: origin.clone().addScaledVector(dir, range), distance: range };
  }

  _applyBlockBulletHit(block, damage, p) {
    const res = this.world.applyBulletDamage(block, damage, p, _vDir);
    if (res && res.destroyed) {
      if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
      else this.chainCount = 1;
      this.chainTimer = CHAIN_WINDOW;
      if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
      const mult = Math.min(MAX_CHAIN, this.chainCount);
      const points = res.baseScore * mult;
      this.score += points;
      const site = this._topSite(res.sites) || 'BLOCK';
      const sub = [{ text: `${res.destroyedCount} BLOCK${res.destroyedCount === 1 ? '' : 'S'} DOWN${res.collapsed > 0 ? ` · ${res.collapsed} COLLAPSED` : ''}` }];
      if (mult > 1) sub.push({ text: ` · CHAIN ×${mult}`, hot: true });
      this.hud.toast({ site, sub, points });
      this.hud.hitmarker(true);
      this.player.addShake(Math.min(0.75, 0.12 + res.collapsed / 100));
      if (this.audio.barricadeBreak && (res.sites['QUARANTINE WALL'] || res.sites['BLAST GATE'] || res.sites['BARRICADE LINE'] || res.sites['OUTER BARRICADE']) && Math.random() < 0.3) {
        this.audio.barricadeBreak();
      }
    }
    return res;
  }

  _onHitscanHit(hit, def, isLaser = false, charge = 0, rampOverride = null) {
    const p = hit.point;
    const dmgMult = this._damageScale();
    const ramp = isLaser
      ? (rampOverride ?? 1 + ((def.arcDamageRamp ?? 1) - 1) * clamp(charge, 0, 1))
      : 1;
    switch (hit.type) {
      case 'block': {
        this._applyBlockBulletHit(hit.block, def.damageBlock * dmgMult * ramp, p);
        break;
      }
      case 'enemy': {
        const r = this.enemies.damageEnemy(hit.enemy, def.damageEnemy * dmgMult * ramp, _vDir, p);
        if (r.hit) this.hud.hitmarker(r.killed);
        break;
      }
      case 'car': {
        const r = this.world.cars.applyBulletDamage(hit.car, def.damageCar * dmgMult * ramp, p, _vDir);
        if (r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        break;
      }
      case 'barrel': {
        const r = this.world.damageBarrel(hit.barrel, def.damageBarrel * dmgMult * ramp);
        if (r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        break;
      }
      case 'water':
        if (!isLaser || Math.random() < 0.3) this.fx.waterSplash(p, 0.42);
        break;
      case 'ground':
      case 'wall':
        if (!isLaser || Math.random() < 0.45) this.fx.dustPuff(p, 0.42);
        break;
      default:
        break;
    }
  }

  // =========================================================================
  // Projectiles & explosions
  // =========================================================================

  onProjectileImpact(projectile, impact, hitPos) {
    if (!['playing', 'cleared', 'dying'].includes(this.state)) return;
    if (impact.type === 'out') return;
    const def = projectile.def;
    const grenade = def.kind === 'grenade';
    const seeker = def.kind === 'seeker';
    const source = grenade ? 'grenade' : seeker ? 'seeker' : 'rocket';

    let directKey = null;
    let directCarId = null;
    const pos = hitPos.clone();
    if (impact.type === 'block' && impact.block) {
      directKey = impact.block.key;
    } else if (impact.type === 'barrel' && impact.barrel) {
      pos.set(impact.barrel.x, impact.barrel.y + 0.68, impact.barrel.z);
    } else if (impact.type === 'car' && impact.car) {
      directCarId = impact.car.id;
      pos.copy(impact.car.pos);
    } else if (impact.type === 'enemy' && impact.enemy) {
      pos.copy(impact.enemy.pos);
    } else if (impact.type === 'water') {
      this.fx.waterSplash(pos, grenade ? 1.15 : 1.5);
    }

    this.detonate(pos, {
      radius: def.blastRadius,
      damage: def.blastDamage,
      directKey,
      directCarId,
      directBonus: def.directBonus ?? 0,
      selfDamage: def.selfDamage ?? 0,
      source,
    });

    // GL-4 cluster munition: two delayed secondary detonations around the main blast
    if (grenade && def.cluster) {
      const c = def.cluster;
      const baseAng = Math.random() * Math.PI * 2;
      for (let i = 0; i < c.count; i++) {
        const ang = baseAng + (i / c.count) * Math.PI * 2;
        const p = pos.clone();
        p.x += Math.cos(ang) * c.offset;
        p.z += Math.sin(ang) * c.offset;
        p.y = Math.max(0.55, pos.y * 0.75 + 0.5);
        this.delayedBlasts.push({
          delay: c.delay * (i + 1),
          pos: p,
          spec: {
            radius: c.radius,
            damage: c.damage,
            directKey: null,
            directCarId: null,
            directBonus: 0,
            selfDamage: 0,
            source: 'grenade',
            cluster: true,
          },
        });
      }
    }
  }

  onProjectileBounce(pos, def, speed) {
    if (this.fx && Math.random() < 0.8) this.fx.dustPuff(pos, 0.55);
    if (speed > 3) this.audio.land(Math.min(0.45, speed / 20));
  }

  detonateBarrel(barrel) {
    if (!barrel || barrel.dead) return;
    this.world.killBarrel(barrel);
    const pos = new THREE.Vector3(barrel.x, barrel.y + 0.64, barrel.z);
    this._maybeDrop(pos, 0.22);
    this.detonate(pos, {
      radius: BARREL.blastRadius,
      damage: BARREL.blastDamage,
      directKey: null,
      directCarId: null,
      directBonus: 0,
      selfDamage: BARREL.selfDamage,
      source: 'barrel',
    });
  }

  detonateCar(car) {
    if (!car || !car.alive) return;
    const pos = car.pos.clone();
    const spec = car.spec || {};
    const radius = spec.blastRadius ?? CAR.blastRadius;
    const damage = spec.blastDamage ?? CAR.blastDamage;
    const selfDamage = spec.blastSelfDamage ?? CAR.selfDamage;
    this.world.cars.kill(car);
    this._maybeDrop(pos, spec.tanker || spec.bus ? 0.75 : 0.42);
    this.detonate(pos, {
      radius,
      damage,
      directKey: null,
      directCarId: null,
      directBonus: 0,
      selfDamage,
      source: 'car',
    });
  }

  /** Called when the player destroys an air drone or ground walker. */
  onEnemyKilled(enemy) {
    if (this._diagEvents) this._pushDiagEvent({ kind: 'kill', enemy: enemy.typeId, x: +(enemy.pos.x).toFixed(2), y: +(enemy.pos.y).toFixed(2), z: +(enemy.pos.z).toFixed(2) });
    this.score += enemy.score;
    const sp = enemy.spec;
    this.kills = (this.kills || 0) + 1;
    if (sp && (sp.giant || sp.behemoth || sp.carrier)) this.bossKills = (this.bossKills || 0) + 1;
    if (this.hold && this.hold.active) {
      const t = this.world && this.world.target;
      if (t && enemy && enemy.pos && Math.hypot(enemy.pos.x - t.x, enemy.pos.z - t.z) <= 85) {
        this.hold.kills = (this.hold.kills || 0) + 1;
      }
    }
    this.hud.toast({
      site: `${sp.name || 'HOSTILE'} DOWN`,
      points: enemy.score,
    });
    this.hud.hitmarker(true);
    const chance = enemy.spec.critter
      ? 0.09
      : enemy.typeId === 'giant' || enemy.typeId === 'behemoth' || enemy.typeId === 'carrier'
        ? 1.0
        : enemy.typeId === 'brute' || enemy.typeId === 'bomber' || enemy.typeId === 'minelayer' || enemy.typeId === 'projector'
          ? 0.46
          : 0.18;
    this._maybeDrop(enemy.pos, chance);
  }

  /** Called by EnemySystem when the player's kill quota clears a district section. */
  onAreaCleared(info) {
    if (!info) return;
    const bonus = 200;
    this.score += bonus;
    this.screenFlash = Math.max(this.screenFlash, 0.18);
    const districtCleared = this._districtClearedCount(info.chunk);
    const gated = this._hardObjectivesEnabled();
    this.hud.toast({
      site: gated ? 'SECTION CLEARED · GATE UNLOCKED' : 'SECTION CLEARED',
      sub: [{
        text: gated
          ? `${info.name} · ${districtCleared}/${HARD_SECTION_SECTORS_REQUIRED}`
          : `${info.name} · ${this.enemies.clearedCount}/${this.enemies.totalAreas}`,
        hot: true,
      }],
      points: bonus,
    });
    if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
  }

  /** Called once when every district section in the corridor is cleared. */
  onAllAreasCleared() {
    const bonus = 1000;
    this.score += bonus;
    this.screenFlash = Math.max(this.screenFlash, 0.28);
    this.hud.toast({ site: 'ALL SECTIONS CLEARED', points: bonus });
    if (this.audio.checkpointAlarm) this.audio.checkpointAlarm();
  }

  /** Spawn telegraph warning: marker beam goes up + HUD callout. */
  onEnemySpawnWarning(typeId, pos) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return;
    if (this.suppressSpawnWarnings) return;
    const dx = pos.x - this.player.pos.x;
    const dz = pos.z - this.player.pos.z;
    const dist = Math.round(Math.hypot(dx, dz));
    let bearing;
    if (Math.abs(dz) > Math.abs(dx)) bearing = dz < 0 ? 'NORTH' : 'SOUTH';
    else bearing = dx < 0 ? 'WEST' : 'EAST';
    this.hud.toast({
      site: `⚠ ${spec.name} INBOUND`,
      points: null,
    });
  }

  /** Damage to the player from drones / drone charges. */
  hurtPlayer(amount, fromPos, knock = 4, flash = 0.5) {
    if (this._diagEvents) this._pushDiagEvent({ kind: 'hurt', amount: Math.round(amount), x: fromPos ? +(fromPos.x).toFixed(2) : null, y: fromPos ? +(fromPos.y).toFixed(2) : null, z: fromPos ? +(fromPos.z).toFixed(2) : null, knock });
    if (this.state !== 'playing') return;
    if (amount <= 0) return;
    const incoming = this.difficultyPreset ? this.difficultyPreset.incomingDamageMult : 1;
    amount *= incoming;
    const p = this.player.pos;
    let kx = p.x - fromPos.x;
    let kz = p.z - fromPos.z;
    const len = Math.hypot(kx, kz) || 1;
    kx /= len;
    kz /= len;
    const hadShield = this.player.shield > 0;
    const hpBefore = this.player.health;
    const died = this.player.damage(amount, kx * knock, kz * knock, 1.2 + knock * 0.25);
    this.player.addShake(Math.min(0.62, 0.12 + amount * 0.018), {
      dirX: kx,
      dirZ: kz,
      dirY: 0.25,
      dirMag: Math.min(0.65, 0.2 + amount * 0.014),
      roll: (Math.random() < 0.5 ? -1 : 1) * Math.min(0.045, amount * 0.0012),
      punch: Math.min(0.7, amount * 0.02),
    });
    const hurtHealth = this.player.health < hpBefore;
    if (this.lensFx) this.lensFx.addDamage(amount, { dirX: kx, dirZ: kz, shielded: hadShield && !hurtHealth });
    this.damageFlash = Math.min(1, this.damageFlash + (hurtHealth ? flash : flash * 0.25));
    this.screenFlash = Math.max(this.screenFlash, hadShield && !hurtHealth ? 0.4 : flash * 0.35);
    this.hud.healthHit();
    this._rumble(clamp(0.55 + amount * 0.012, 0.55, 0.95), 0.45, 170);
    if (hadShield && !hurtHealth) {
      if (this.audio.shieldHit) this.audio.shieldHit();
      if (this.fx.shieldHit) {
        this.fx.shieldHit(new THREE.Vector3(this.player.pos.x, this.player.pos.y, this.player.pos.z), null);
      }
    } else {
      this.audio.hurt();
    }
    if (died) this.beginDeath();
  }

  /**
   * Central blast feedback shared by every explosion source (R-6 rockets,
   * GL-4 cluster/bomblets, WASP seeker, barrels, cars, enemy blasts, Magcrane
   * prop blast, ground slam, boss deaths, district hazards). Computes blast
   * size + distance falloff once, then drives upgraded trauma shake, a
   * directional push + roll kick, a multiplicative FOV punch and lens grime.
   */
  _blastFeedback(pos, opts = {}) {
    if (!pos || !this.player) return null;
    const power = Number.isFinite(opts.power) ? clamp(opts.power, 0.4, 2.5) : 1;
    const radius = Math.max(1, Number.isFinite(opts.radius) ? opts.radius : 6);
    const cam = this.camera;
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    const dx = cx - pos.x;
    const dy = cy - pos.y;
    const dz = cz - pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const size = clamp(radius / 6.5, 0.42, 2.4) * clamp(power, 0.4, 2.4);
    const far = 26 + radius * 1.9;
    const prox = Math.pow(clamp(1 - dist / far, 0, 1), 1.05);
    let trauma = (0.2 + 0.58 * size + (Number.isFinite(opts.traumaBonus) ? opts.traumaBonus : 0)) * (0.32 + 0.68 * prox);
    if (Number.isFinite(opts.trauma)) trauma = Math.max(trauma, opts.trauma);
    trauma = clamp(trauma, 0, 1.32);
    const inv = dist > 1e-3 ? 1 / dist : 0;
    const dirX = dx * inv;
    const dirZ = dz * inv;
    const dirY = clamp(dy * inv, -0.35, 1);
    const yaw = this.player.yaw;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const side = clamp(((pos.x - cx) * rightX + (pos.z - cz) * rightZ) / Math.max(2.5, dist), -1, 1);
    const rollKick = clamp(-side * 0.085 * clamp(size, 0.5, 2.0) * (0.35 + 0.65 * prox), -0.09, 0.09);
    const punch = clamp((Number.isFinite(opts.punch) ? opts.punch : 0.35) * size * (0.3 + 0.7 * prox), 0, 1.1);
    const fovMul = Number.isFinite(opts.fov) ? opts.fov : 2.2;
    const fov = clamp(fovMul * size * (0.35 + 0.65 * prox), 0.4, 7.5);
    let dirt = 0;
    if (this.state === 'playing' && !this.player.dead) {
      this.player.addShake(trauma, {
        dirX,
        dirZ,
        dirY,
        dirMag: clamp(trauma * (0.65 + 0.35 * prox), 0, 1.25),
        roll: rollKick,
        punch,
      });
      this.fovKick = Math.max(this.fovKick, fov);
      if (this.lensFx && dist < 46) {
        dirt = this.lensFx.addBlast(pos, { radius, power, dist, prox, source: opts.source || 'blast' });
      }
    }
    return { dist, prox, size, trauma, fov, rollKick, dirt };
  }

  /**
   * Goliath Titan bulldozing pass: crushes blocks/vehicles and arms barrels in
   * its path without damaging the player or awarding demolition score.
   */
  bulldozeArea(pos, radius, damage, sourceEnemy = null) {
    if (!pos || !(radius > 0)) return null;
    const worldMult = this.difficultyPreset ? this.difficultyPreset.enemyWorldDamageMult : 1;
    const res = this.world.applyExplosion(pos, radius, damage * worldMult, {});
    if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();
    const dist = this.camera.position.distanceTo(pos);
    const prox = clamp(1 - dist / 30, 0, 1);
    this.fx.explosion(pos, radius * 0.86, { power: 0.78 });
    if (res.destroyedCount > 0 || res.collapsed > 0 || res.carsHit > 0) {
      this._blastFeedback(pos, {
        radius,
        power: 0.78,
        source: 'bulldoze',
        trauma: Math.min(0.95, prox * 0.2 + Math.min(80, res.destroyedCount * 6) / 140 + 0.16),
        fov: 1.2,
        punch: 0.3,
      });
      if (this.audio.rammerImpact) this.audio.rammerImpact(0.72);
      else if (this.audio.explosion) this.audio.explosion(dist, 0.5);
      if (
        this.audio.barricadeBreak &&
        (res.sites['QUARANTINE WALL'] || res.sites['BLAST GATE'] || res.sites['BARRICADE LINE'] || res.sites['OUTER BARRICADE']) &&
        Math.random() < 0.5
      ) {
        this.audio.barricadeBreak();
      }
    }
    return res;
  }

  /**
   * Rogue drone charges (and drone death pops): they damage blocks, cars,
   * barrels and — with falloff — the player, but don't award demolition points.
   * Giant/Behemoth deaths hand off to a multi-stage finale (extra FX only; the
   * gameplay blast is applied once here).
   */
  enemyExplode(pos, opts = {}) {
    const radius = opts.radius ?? 3.0;
    const active = this.state === 'playing';
    const worldMult = this.difficultyPreset ? this.difficultyPreset.enemyWorldDamageMult : 1;
    const blockDamage = (opts.blockDamage ?? 60) * worldMult;
    const res = this.world.applyExplosion(pos, radius, blockDamage, {});
    if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();

    const dist = this.camera.position.distanceTo(pos);
    const stomp = !opts.death && (opts.playerDamage || 0) === 0 && (opts.radius || 0) >= 8;
    const bigKind = opts.enemyType === 'giant' || opts.enemyType === 'behemoth' ? opts.enemyType : null;
    const bigDeath = !!opts.death && bigKind;
    const heavy = bigDeath || stomp || radius >= 7;
    const prox = clamp(1 - dist / 30, 0, 1);
    const impact = clamp(1 - dist / 36, 0, 1);

    if (bigDeath) {
      // Initial rupture — the queued sequence below tears the hull apart.
      if (stomp) this._rumbleNear(pos, 1.0, 0.7, 240);
      if (this.fx.stompShockwave && stomp) this.fx.stompShockwave(pos, radius);
      const bigPower = bigKind === 'behemoth' ? 1.4 : 1.45;
      this.fx.explosion(pos, radius * 1.08, { power: bigPower, death: true, heavy: true });
      this.audio.explosion(dist, 1.05, 1.5);
      this._blastFeedback(pos, {
        radius,
        power: bigPower,
        source: 'boss',
        trauma: Math.max(prox * 1.12, 0.55),
        fov: 3.2,
        punch: 0.85,
      });
      this.screenFlash = Math.max(this.screenFlash, clamp(1 - dist / 32, 0, 1) * 0.82);
      this._rumbleNear(pos, 0.95, 0.65, 260);
      this._queueBigDeath(bigKind, pos);
    } else if (stomp) {
      this._rumbleNear(pos, 1.0, 0.72, 260);
      if (this.fx.stompShockwave) this.fx.stompShockwave(pos, radius);
      this.fx.explosion(pos, radius * 1.02, { power: 1.22, death: false, stomp: true, heavy: true });
      this.audio.explosion(dist, 0.92, 1.35);
      this._blastFeedback(pos, {
        radius,
        power: 1.22,
        source: 'stomp',
        trauma: Math.max(prox * 1.02, Math.min(1.05, res.collapsed / 110)),
        fov: 3.0,
        punch: 0.8,
      });
      this.screenFlash = Math.max(this.screenFlash, clamp(1 - dist / 28, 0, 1) * 0.46);
    } else {
      const power = opts.death ? 1.12 : 0.9 + Math.min(0.32, radius * 0.045);
      this.fx.explosion(pos, radius * 1.05, { power, death: !!opts.death, heavy });
      this.audio.explosion(dist, opts.death ? 0.96 : 0.76, Math.max(1, radius / 5.5));
      this._rumbleNear(pos, heavy ? 0.65 : 0.42, heavy ? 0.38 : 0.24, heavy ? 160 : 110);
      this._blastFeedback(pos, {
        radius,
        power,
        source: 'enemy',
        trauma: Math.max(prox * (heavy ? 0.86 : 0.6), Math.min(0.7, res.collapsed / 120)),
        fov: heavy ? 2.6 : 1.8,
        punch: heavy ? 0.6 : 0.35,
      });
      this.screenFlash = Math.max(
        this.screenFlash,
        clamp(1 - dist / 26, 0, 1) * (opts.death ? 0.36 : heavy ? 0.3 : 0.22),
      );
      if (opts.death && opts.enemyType === 'carrier') this._queueCarrierDeath(pos);
    }

    if (opts.playerDamage > 0 && this.state === 'playing') {
      _vChest.set(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z);
      const d = _vChest.distanceTo(pos);
      const fall = Math.pow(Math.max(0, 1 - d / (radius * 1.1)), 1.3);
      const dmg = opts.playerDamage * fall;
      if (dmg > 0.6) this.hurtPlayer(dmg, pos, 2.2 + fall * 3.2, 0.28 + fall * 0.45);
    }
  }

  /**
   * Scripted multi-stage death for the two gigantic units: rolling internal
   * explosions across the hull, then a huge finale with a wide structural
   * shockwave, screen flash, shake, rumble and layered sound. Gameplay damage
   * was already applied in enemyExplode; the extra pops are pure spectacle
   * (the finale also crushes remaining nearby structures).
   */
  /**
   * Resolve ground-slam impact events emitted by Player._finishSlam. Damages
   * blocks/enemies/barrels/cars, awards score/chain toasts, and adds a final
   * screen/rumble punch on top of the FX already spawned by the Player/FX.
   */
  _updateSlamImpacts() {
    if (!this.player || typeof this.player.consumeSlamImpact !== 'function') return;
    for (let ev = this.player.consumeSlamImpact(); ev; ev = this.player.consumeSlamImpact()) {
      if (!ev || !ev.pos) continue;
      const pos = ev.pos;
      const power = ev.power ?? 1;
      const radius = ev.radius ?? 6.5;
      const dmg = (ev.damage ?? 110) * this._damageScale();
      const res = this.world.applyExplosion(pos, radius, dmg * 0.9, {});
      const scoreBeforeKills = this.score;
      const enemyRes = this.enemies.applyExplosion(pos, radius, dmg, 1.0);
      const killPoints = Math.max(0, this.score - scoreBeforeKills);
      if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();
      const destructive = res.destroyedCount > 0 || enemyRes.kills > 0;
      if (destructive) {
        if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
        else this.chainCount = 1;
        this.chainTimer = CHAIN_WINDOW;
        if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
        const mult = Math.min(MAX_CHAIN, this.chainCount);
        const points = res.baseScore * mult + killPoints;
        this.score += res.baseScore * mult;
        this.hud.toast({ site: 'GROUND SLAM', points });
        this.hud.hitmarker(true);
      } else {
        this.hud.hitmarker(false);
      }
      const dist = this.camera.position.distanceTo(pos);
      this._blastFeedback(pos, {
        radius,
        power,
        source: 'slam',
        trauma: 0.42 * power,
        fov: 2.4 * power,
        punch: 0.55,
      });
      this.screenFlash = Math.max(this.screenFlash, clamp(1 - dist / 26, 0, 1) * 0.34 * power);
      this._rumbleNear(pos, 0.9, 0.6, 230);
    }
  }

  /**
   * Consume environmental hazard events from World (gasometer, water tower,
   * crane, substation, fuel depot). World handles structural destruction + FX;
   * this applies enemy damage/stun/shield-break, distance-scaled player damage,
   * score/toast/chain and camera feedback.
   */
  _updateHazardEvents() {
    if (!this.world || typeof this.world.consumeHazardEvents !== 'function') return;
    const events = this.world.consumeHazardEvents();
    if (!events || !events.length) return;
    for (const ev of events) {
      const pos = new THREE.Vector3(ev.x ?? 0, ev.y ?? 0.6, ev.z ?? 0);
      const radius = ev.radius ?? 10;
      const enemyRes = this.enemies.applyExplosion(pos, radius, ev.enemyDamage ?? 0, 1.0);
      // Stun / shield-break riders (transformer arcs, EMP-style hazards).
      if (ev.stun || ev.shieldBreak) {
        for (const enemy of this.enemies.enemies) {
          if (!enemy.alive) continue;
          const d = Math.hypot(enemy.pos.x - pos.x, enemy.pos.z - pos.z);
          if (d > radius * 1.15) continue;
          if (ev.stun) {
            const dur = enemy.boss ? Math.min(0.7, ev.stun) : ev.stun;
            enemy.stunT = Math.max(enemy.stunT || 0, dur);
            enemy.flash = 1;
          }
          if (ev.shieldBreak && enemy.spec && enemy.spec.bulwark && enemy.shieldHp > 0) {
            if (typeof this.enemies._breakBulwarkShield === 'function') {
              this.enemies._breakBulwarkShield(enemy, pos);
            } else {
              enemy.shieldHp = 0;
            }
          }
        }
      }
      // Player damage with distance falloff (skip when dead or not playing).
      if ((ev.playerDamage || 0) > 0 && this.state === 'playing') {
        _vChest.set(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z);
        const d = _vChest.distanceTo(pos);
        const pr = radius * 0.85;
        const fall = Math.pow(Math.max(0, 1 - d / pr), 1.25);
        if (fall > 0.03) {
          this.hurtPlayer(ev.playerDamage * fall, pos, 5 + 9 * fall, 0.3 + 0.4 * fall);
          if (this.state !== 'playing') return;
        }
      }
      const score = Math.max(0, Math.round(ev.score || 0));
      let points = 0;
      if (score > 0) {
        if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
        else this.chainCount = 1;
        this.chainTimer = CHAIN_WINDOW;
        if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
        this.score += score;
        points = score;
      }
      this.hud.toast({ site: ev.name || 'HAZARD', points });
      this.hud.hitmarker(true);
      const dist = this.camera.position.distanceTo(pos);
      const prox = clamp(1 - dist / 42, 0, 1);
      this._blastFeedback(pos, {
        radius,
        power: 1.45,
        source: 'hazard',
        trauma: 0.34 + prox * 0.72,
        fov: 3.0,
        punch: 0.7,
      });
      this.screenFlash = Math.max(this.screenFlash, 0.22 + prox * 0.32);
      this._rumbleNear(pos, 1.0, 0.7, 320);
    }
  }

  _queueBigDeath(kind, pos) {
    const isBehemoth = kind === 'behemoth';
    const baseY = Math.max(0.6, pos.y);
    const stages = isBehemoth
      ? [
          { t: 0.13, dx: -2.6, dy: 0.6, dz: 1.2, r: 6.2, p: 1.15 },
          { t: 0.29, dx: 3.0, dy: 1.4, dz: -0.8, r: 7.2, p: 1.2 },
          { t: 0.48, dx: -1.0, dy: 3.4, dz: 0.5, r: 7.0, p: 1.28 },
          { t: 0.69, dx: 1.4, dy: 4.6, dz: 1.0, r: 6.4, p: 1.2 },
          { t: 0.91, dx: -2.8, dy: 1.8, dz: -1.3, r: 8.2, p: 1.32 },
          { t: 1.14, dx: 1.2, dy: 2.2, dz: 2.0, r: 8.8, p: 1.36 },
          { t: 1.36, dx: -0.4, dy: 5.2, dz: 0.0, r: 9.4, p: 1.4 },
        ]
      : [
          { t: 0.14, dx: -3.2, dy: 1.2, dz: 1.0, r: 6.0, p: 1.15 },
          { t: 0.31, dx: 2.8, dy: 2.6, dz: -1.2, r: 7.0, p: 1.22 },
          { t: 0.52, dx: -1.4, dy: 4.8, dz: 0.6, r: 7.4, p: 1.3 },
          { t: 0.73, dx: 3.4, dy: 0.8, dz: 1.4, r: 7.8, p: 1.28 },
          { t: 0.95, dx: -3.0, dy: 5.6, dz: -0.8, r: 8.0, p: 1.34 },
          { t: 1.18, dx: 1.6, dy: 3.2, dz: 2.2, r: 9.0, p: 1.38 },
          { t: 1.41, dx: 0.0, dy: 6.4, dz: 0.0, r: 9.8, p: 1.42 },
        ];
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      this.blastQueue.push({
        delay: st.t,
        pos: new THREE.Vector3(pos.x + st.dx, baseY + st.dy, pos.z + st.dz),
        radius: st.r,
        power: st.p,
        mega: false,
        kind,
        final: false,
      });
    }
    const finalDelay = isBehemoth ? 1.68 : 1.74;
    this.blastQueue.push({
      delay: finalDelay,
      pos: new THREE.Vector3(pos.x, baseY + (isBehemoth ? 3.6 : 4.2), pos.z),
      radius: isBehemoth ? 15 : 17,
      power: 2.1,
      mega: true,
      kind,
      final: true,
    });
    // Two heavy aftershocks keep the wreck thundering for another second.
    this.blastQueue.push({
      delay: finalDelay + 0.34,
      pos: new THREE.Vector3(pos.x - (isBehemoth ? 2.4 : 3.4), baseY + 1.2, pos.z + 2.2),
      radius: isBehemoth ? 9.2 : 10.2,
      power: 1.35,
      mega: false,
      kind,
      final: false,
    });
    this.blastQueue.push({
      delay: finalDelay + 0.68,
      pos: new THREE.Vector3(pos.x + (isBehemoth ? 2.8 : 3.6), baseY + 1.8, pos.z - 2.4),
      radius: isBehemoth ? 8.0 : 8.8,
      power: 1.25,
      mega: false,
      kind,
      final: false,
    });
  }

  /** Rolling secondary explosions spanning the carrier's 1.7 s break-up/crash. */
  _queueCarrierDeath(pos) {
    const baseY = Math.max(0.8, pos.y);
    const groundY = Math.max(0.8, this.world.groundHeightAt(pos.x, pos.z));
    const drop = Math.max(0, baseY - groundY);
    const stages = [
      { t: 0.16, dx: -1.9, dy: 0.4, dz: 0.9, r: 5.4, p: 1.12 },
      { t: 0.42, dx: 2.0, dy: 0.9, dz: -0.7, r: 6.4, p: 1.22 },
      { t: 0.74, dx: -2.4, dy: -drop * 0.25, dz: 1.4, r: 7.2, p: 1.28 },
      { t: 1.05, dx: 1.6, dy: -drop * 0.62, dz: -1.8, r: 7.8, p: 1.34 },
      { t: 1.38, dx: 0.0, dy: -drop + 0.5, dz: 0.0, r: 9.8, p: 1.48, final: true, ground: true },
      { t: 1.62, dx: 2.6, dy: -drop + 0.3, dz: 1.8, r: 7.4, p: 1.28, ground: true },
    ];
    for (const st of stages) {
      const y = st.ground ? groundY + st.dy : Math.max(groundY + 0.6, baseY + st.dy);
      this.blastQueue.push({
        delay: st.t,
        pos: new THREE.Vector3(pos.x + st.dx, y, pos.z + st.dz),
        radius: st.r,
        power: st.p,
        mega: false,
        kind: 'carrier',
        final: !!st.final,
      });
    }
  }

  _updateBlastQueue(dt) {
    if (this.blastQueue.length === 0) return;
    const worldMult = this.difficultyPreset ? this.difficultyPreset.enemyWorldDamageMult : 1;
    for (let i = this.blastQueue.length - 1; i >= 0; i--) {
      const b = this.blastQueue[i];
      b.delay -= dt;
      if (b.delay > 0) continue;
      this.blastQueue.splice(i, 1);
      const dist = this.camera.position.distanceTo(b.pos);
      if (b.mega) {
        // Final detonation: massive FX + audio, wide structural shockwave, no player damage.
        if (this.fx.megaExplosion) {
          this.fx.megaExplosion(b.pos, { kind: b.kind, radius: b.radius, power: b.power });
        } else {
          this.fx.explosion(b.pos, b.radius * 1.15, { power: b.power, death: true, heavy: true });
        }
        const res = this.world.applyExplosion(b.pos, b.kind === 'behemoth' ? 15 : 17, 280 * worldMult, {});
        if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();
        if (this.audio.megaExplosion) this.audio.megaExplosion(dist, 1);
        else this.audio.explosion(dist, 1.2, 1.8);
        this._rumbleNear(b.pos, 1.25, 0.95, 720);
        this._blastFeedback(b.pos, {
          radius: b.radius,
          power: b.power,
          source: 'mega',
          trauma: 1.32,
          fov: 6.8,
          punch: 1.1,
          traumaBonus: 0.25,
        });
        this.screenFlash = Math.max(this.screenFlash, 0.78 + 0.16 * clamp(1 - dist / 42, 0, 1));
        if (res.destroyedCount > 0) this.hud.hitmarker(true);
      } else {
        const isFinalePulse = !!b.final || (b.kind !== 'carrier' && b.radius >= 9);
        if (this.fx.explosion) {
          this.fx.explosion(b.pos, b.radius, {
            power: b.power,
            death: true,
            heavy: true,
            aftershock: isFinalePulse,
          });
        }
        this.audio.explosion(dist, isFinalePulse ? 1.1 : 0.88, isFinalePulse ? 1.55 : 1.15);
        this._rumbleNear(b.pos, b.final ? 1.0 : 0.72, b.final ? 0.65 : 0.45, b.final ? 300 : 190);
        const k = clamp(1 - dist / 55, 0, 1);
        this._blastFeedback(b.pos, {
          radius: b.radius,
          power: b.power,
          source: 'boss-pulse',
          trauma: clamp(0.3 + k * 0.52 + (b.final ? 0.2 : 0), 0.3, 1.02),
          fov: b.final ? 3.1 : 2.0,
          punch: b.final ? 0.8 : 0.45,
        });
        this.screenFlash = Math.max(
          this.screenFlash,
          clamp(1 - dist / 38, 0, 1) * (b.final ? 0.52 : 0.34),
        );
      }
    }
  }

  /**
   * Core destruction event: damages the world, scores, chains, plays the
   * fireworks, hurts the player if they stood too close.
   */
  detonate(pos, spec) {
    if (this._diagEvents) this._pushDiagEvent({ kind: 'blast:' + (spec && spec.source ? spec.source : 'unknown'), x: +(pos.x).toFixed(2), y: +(pos.y).toFixed(2), z: +(pos.z).toFixed(2), radius: spec && spec.radius });
    const active = this.state === 'playing';
    const isBarrel = spec.source === 'barrel';
    const isCar = spec.source === 'car';
    const isGrenade = spec.source === 'grenade';
    const isSeeker = spec.source === 'seeker';
    const isCluster = !!spec.cluster;
    const dmgScale = this._damageScale();
    const scaledDamage = spec.damage * dmgScale;
    const res = this.world.applyExplosion(pos, spec.radius, scaledDamage, {
      directKey: spec.directKey || null,
      directCarId: spec.directCarId || null,
      directBonus: (spec.directBonus ?? 0) * dmgScale,
      barrelBoom: isBarrel,
    });

    if (isBarrel) {
      res.baseScore += BARREL.score;
      res.sites['FUEL DRUM'] = (res.sites['FUEL DRUM'] || 0) + 1;
    }
    if (isCar) {
      res.baseScore += CAR.score;
      res.sites['VEHICLE'] = (res.sites['VEHICLE'] || 0) + 1;
    }
    if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();

    // drones + walkers caught in the blast (may trigger death pops + kill toasts)
    const enemyRes = this.enemies.applyExplosion(pos, spec.radius, scaledDamage, isCar ? 0.9 : 1.0);
    if (
      this.audio.barricadeBreak &&
      (res.sites['QUARANTINE WALL'] || res.sites['BLAST GATE'] || res.sites['BARRICADE LINE'] || res.sites['OUTER BARRICADE']) &&
      Math.random() < 0.55
    ) {
      this.audio.barricadeBreak();
    }

    // ---- score + chain
    const destructive = res.destroyedCount > 0 || isBarrel || isCar;
    if (destructive) {
      if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
      else this.chainCount = 1;
      this.chainTimer = CHAIN_WINDOW;
      if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
      const mult = Math.min(MAX_CHAIN, this.chainCount);
      const points = res.baseScore * mult;
      this.score += points;

      let site = this._topSite(res.sites);
      if (isBarrel) {
        if (res.destroyedCount === 0) site = 'FUEL DRUM';
        else if (res.sites['FUEL DRUM'] >= 2) site = 'FUEL DRUM CHAIN';
        else site = `${site || 'FUEL DRUM'} · DRUM CHAIN`;
      } else if (isCar) {
        if (res.destroyedCount === 0) site = 'VEHICLE';
        else site = `${site || 'VEHICLE'} · VEHICLE BLAST`;
      }

      if (!isCluster) this.hud.toast({ site: site || 'BLAST', points });
    }

    // ---- fireworks + sound
    const power = isCluster ? 1.18 : isCar ? 1.45 : isBarrel ? 1.3 : isGrenade ? 1.62 : isSeeker ? 1.28 : 1.22;
    const radiusScale = isCluster ? 1.02 : isCar ? 1.14 : isBarrel ? 1.1 : isGrenade ? 1.24 : isSeeker ? 1.07 : 1.05;
    const blastSize = isCar ? 1.4 : isBarrel ? 1.3 : isGrenade ? 1.5 : isCluster ? 1.12 : isSeeker ? 1.12 : 1.0;
    this.fx.explosion(pos, spec.radius * radiusScale, {
      power,
      heavy: isCar || isBarrel || isGrenade,
      cluster: isCluster,
      source: spec.source || 'weapon',
    });
    const dist = this.camera.position.distanceTo(pos);
    this._rumbleNear(pos, 0.8, 0.5, 190);
    const prox = clamp(1 - dist / 34, 0, 1);
    const collapseShake = Math.min(1.12, res.collapsed / 85);
    const proxShake = isCar ? 1.2 : isBarrel ? 1.12 : isGrenade ? 1.15 : isSeeker ? 0.96 : 0.98;
    this._blastFeedback(pos, {
      radius: spec.radius,
      power,
      source: spec.source || 'weapon',
      trauma: Math.max(prox * proxShake, collapseShake),
      fov: isCar ? 3.4 : isBarrel ? 3.1 : isGrenade ? 3.6 : isSeeker ? 2.8 : 2.9,
      punch: isCar || isBarrel || isGrenade ? 0.8 : 0.55,
      traumaBonus: isCar || isGrenade ? 0.12 : 0.05,
    });
    if (collapseShake > 0.9) this.player.addShake(collapseShake);
    this.screenFlash = Math.max(this.screenFlash, clamp(1 - dist / 22, 0, 1) * (isCluster ? 0.46 : 0.62));
    this.audio.explosion(dist, isCluster ? 1.02 : isCar ? 1.24 : isBarrel ? 1.16 : isGrenade ? 1.3 : isSeeker ? 1.12 : 1.08, blastSize);

    if (!isCluster) {
      if (res.destroyedCount > 0 || enemyRes.kills > 0) {
        this.hud.hitmarker(true);
      } else if (res.directHit || res.directCarHit) {
        this.hud.hitmarker(false);
      }
    }

    // ---- self damage + knockback
    if (this.state === 'playing' && spec.selfDamage > 0) {
      _vChest.set(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z);
      const d = _vChest.distanceTo(pos);
      const rSelf = spec.radius * 0.9;
      const falloff = Math.pow(Math.max(0, 1 - d / rSelf), 1.25);
      if (falloff > 0.02) {
        const selfMult = this.difficultyPreset ? this.difficultyPreset.selfDamageMult : 1;
        // Rocket jumps: only player R-6 rockets get the launch + damage reduction assist.
        let rocketAssist = null;
        if (spec.source === 'rocket' && typeof this.player.rocketJumpAssist === 'function') {
          rocketAssist = this.player.rocketJumpAssist(pos, falloff);
        }
        const dmg = spec.selfDamage * falloff * selfMult * (rocketAssist ? rocketAssist.selfDamageMult : 1);
        let kx = _vChest.x - pos.x;
        let kz = _vChest.z - pos.z;
        const kl = Math.hypot(kx, kz) || 1;
        kx /= kl;
        kz /= kl;
        const kb = WEAPON.maxSelfKnockback * falloff + 2.4;
        const hadShield = this.player.shield > 0;
        const hpBefore = this.player.health;
        const died = this.player.damage(dmg, kx * kb, kz * kb, 3.4 + 4.6 * falloff);
        const hurtHealth = this.player.health < hpBefore;
        this.damageFlash = Math.min(1, this.damageFlash + (hurtHealth ? 0.32 + falloff * 0.78 : 0.12));
        this.screenFlash = Math.max(this.screenFlash, hadShield && !hurtHealth ? 0.42 : falloff * 0.45);
        this.hud.healthHit();
        if (hadShield && !hurtHealth) {
          if (this.audio.shieldHit) this.audio.shieldHit();
          if (this.fx.shieldHit) {
            this.fx.shieldHit(new THREE.Vector3(this.player.pos.x, this.player.pos.y, this.player.pos.z), null);
          }
        } else if (falloff > 0.2) this.audio.hurt();
        if (died) {
          this.beginDeath('SELF-INFLICTED BLAST');
          return;
        }
      }
    }

  }

  _topSite(sites) {
    let best = null;
    let bestCount = 0;
    for (const [name, count] of Object.entries(sites)) {
      if (name === 'FUEL DRUM' || name === 'VEHICLE') continue;
      if (count > bestCount) {
        best = name;
        bestCount = count;
      }
    }
    return best;
  }

  // =========================================================================
  // Extraction tractor beam + victory stats
  // =========================================================================

  _initExtractionBeam() {
    if (this._tractor || !this.scene) return;
    const group = new THREE.Group();
    group.name = 'extraction-tractor-beam';
    group.visible = false;

    // Soft upward tractor cone: narrow at the beacon, widening toward the player.
    // It stops just below the camera so it never floods the first-person view.
    const coneGeo = new THREE.CylinderGeometry(1, 0.72, 1, 28, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x42e2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: true,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    group.add(cone);

    const glowMat = coneMat.clone();
    glowMat.color.setHex(0x1d8cff);
    const glow = new THREE.Mesh(coneGeo, glowMat);
    group.add(glow);

    const strutMat = coneMat.clone();
    strutMat.color.setHex(0x9df8ff);
    const strutGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
    const struts = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const mesh = new THREE.Mesh(strutGeo, strutMat);
      mesh.position.set(Math.cos(a) * 1.62, 0.5, Math.sin(a) * 1.62);
      group.add(mesh);
      struts.push(mesh);
    }

    const ringGeo = new THREE.TorusGeometry(1, 0.024, 8, 48);
    const rings = [];
    for (let i = 0; i < 7; i++) {
      const mat = coneMat.clone();
      mat.color.setHex(i % 3 === 0 ? 0x9df8ff : 0x3fe0ff);
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      group.add(mesh);
      rings.push({ mesh, mat, phase: i / 7 });
    }
    // Collar ring that travels just under the player's feet.
    const collarMat = coneMat.clone();
    collarMat.color.setHex(0x7ff2ff);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1, 0.032, 8, 48), collarMat);
    collar.rotation.x = Math.PI / 2;
    group.add(collar);

    // Rising energy motes.
    const count = 70;
    const positions = new Float32Array(count * 3);
    const motes = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.45 + Math.random() * 1.55;
      motes.push({
        a,
        r,
        y: Math.random() * 26,
        speed: 2.2 + Math.random() * 3.4,
        spin: (Math.random() - 0.5) * 2.0,
      });
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = motes[i].y;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xaefcff,
      size: 0.14,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
      toneMapped: true,
    });
    const points = new THREE.Points(moteGeo, moteMat);
    group.add(points);

    // Keep the beam light permanently in the scene at zero intensity: adding a
    // point light when the pan starts would change the scene light count and
    // force a full shader recompile (multi-second hitch) at the transition.
    const light = new THREE.PointLight(0x66f0ff, 0, 16, 2);
    light.castShadow = false;
    light.position.set(0, 2, 0);
    this.scene.add(light);

    this.scene.add(group);
    this._tractor = {
      group,
      cone,
      coneMat,
      glow,
      glowMat,
      struts,
      strutMat,
      rings,
      collar,
      collarMat,
      points,
      moteGeo,
      moteMat,
      motes,
      motePositions: positions,
      light,
    };
  }

  _startExtractionCinematic() {
    const t = this.world.target;
    const baseY = Math.max(0, this.world.groundHeightAt(t.x, t.z));
    const p = this.player;
    const enemies = this.enemies;
    const startDist = Math.hypot(p.pos.x - t.x, p.pos.z - t.z);
    // Only living enemies count as present; pending markers can still be culled
    // or fail to materialise before the pan begins.
    const existingAlive = enemies ? enemies.count : 0;
    const need = clamp(
      Math.min(EXTRACTION_HORDE_TARGET - existingAlive, EXTRACTION_HORDE_MAX - existingAlive),
      0,
      EXTRACTION_HORDE_TOPUP_MAX,
    );
    // Markers already telegraphed around the Core survive the cleared-area
    // sweep, but materialise on a staggered schedule (~1 every 65ms) instead of
    // all in the transition frame, which used to freeze for seconds.
    let schedule = 0;
    if (enemies && Array.isArray(enemies.pending)) {
      const near = [];
      for (const marker of enemies.pending) {
        if (!marker || !marker.pos) continue;
        if (Math.hypot(marker.pos.x - t.x, marker.pos.z - t.z) > 92) continue;
        near.push(marker);
      }
      near.sort((a, b) => (a.timer || 0) - (b.timer || 0));
      for (const marker of near) {
        schedule += EXTRACTION_MATERIALIZE_GAP;
        marker.ignoreCleared = true;
        marker.timer = schedule;
        marker.total = Math.max(marker.total || 0, schedule, 0.08);
      }
    }
    // If the cleared transition started far from the beacon (debug forceWin),
    // wait for the 0.6s pull so the perimeter markers are not culled as too far.
    const topUpStart = startDist > 12 ? 0.64 : 0;
    this._extraction = {
      startPos: p.pos.clone(),
      startYaw: p.yaw,
      startPitch: p.pitch,
      targetX: t.x,
      targetZ: t.z,
      baseY,
      panAngle: 0,
      lookX: t.x,
      lookY: baseY,
      lookZ: t.z,
      topUpRemaining: need,
      topUpCursor: 0,
      topUpT: topUpStart,
      // Absolute clearTimer time for the next queued marker to materialise.
      topUpAt: Math.max(schedule, topUpStart) + EXTRACTION_MATERIALIZE_GAP,
      topUpRecheckT: 0.32,
      topUpQueued: 0,
      topUpTypes: {},
      fxDustT: 0.05,
      fxPulseT: 0.2,
      hordeAlive: existingAlive,
      beamDist: 0,
      playerInBeam: true,
      camOffsetXZ: 0,
    };
    this._extractFxT = 0;
    p.aiming = false;
    p.dead = false;
    p.vel.set(0, 0, 0);
    p.slamActive = false;
    p.jetActive = false;
    p.grounded = false;
    p.bobAmp = 0;
    p.sprintK = 0;
    p.landOffset = 0;
    p.shake = 0;
    p.shakePunch = 0;
    p.shakeDirMag = 0;
    p.shakeRoll = 0;
    if (this.audio.tractorBeam) this.audio.tractorBeam();
    if (this.world.targetBeacon && this.world.targetBeacon.beam) {
      this.world.targetBeacon.beam.visible = false;
    }
    if (this._tractor) {
      this._tractor.group.visible = true;
      this._tractor.group.position.set(t.x, baseY, t.z);
    }
    this._rumble(0.5, 1.2, 160);
  }

  _hideExtractionBeam(immediate = false) {
    const tr = this._tractor;
    if (this.world && this.world.targetBeacon && this.world.targetBeacon.beam) {
      this.world.targetBeacon.beam.visible = true;
    }
    if (!tr) return;
    tr.group.visible = false;
    tr.coneMat.opacity = 0;
    tr.glowMat.opacity = 0;
    tr.strutMat.opacity = 0;
    tr.moteMat.opacity = 0;
    tr.collarMat.opacity = 0;
    tr.light.intensity = 0;
    for (const ring of tr.rings) ring.mat.opacity = 0;
    if (immediate) void 0;
  }

  _updateExtractionBeam(t, intensity, playerY) {
    const tr = this._tractor;
    if (!tr) return;
    const on = clamp(intensity, 0, 1);
    const baseY = this._extraction ? this._extraction.baseY : 0;
    const localPlayerY = clamp(playerY - baseY, 0.8, 30);
    const pulse = 0.87 + Math.sin(t * 10) * 0.08 + Math.sin(t * 4.1) * 0.05;

    tr.group.visible = on > 0.002;
    // Beam column rises past the player so they visibly ride up inside it.
    // Kept very subtle around the camera, with strong structure from rings,
    // struts, motes, collar and light.
    const height = Math.max(2.2, localPlayerY + 7.5);
    tr.cone.scale.set(1.5, height, 1.5);
    tr.cone.position.y = height * 0.5;
    tr.glow.scale.set(1.95, height * 1.01, 1.95);
    tr.glow.position.y = height * 0.505;
    tr.coneMat.opacity = 0.03 * on * pulse;
    tr.glowMat.opacity = 0.015 * on * pulse;
    tr.strutMat.opacity = 0.24 * on;

    for (let i = 0; i < tr.struts.length; i++) {
      tr.struts[i].scale.set(1, height, 1);
      tr.struts[i].position.y = height * 0.5;
    }

    const eyeY = localPlayerY + 1.62;
    for (const ring of tr.rings) {
      const cyc = ((t * 0.58 + ring.phase) % 1 + 1) % 1;
      const y = 0.2 + cyc * height;
      const rad = 1.18 + 0.7 * cyc + 0.08 * Math.sin((cyc + ring.phase) * Math.PI * 2);
      ring.mesh.position.set(0, y, 0);
      ring.mesh.scale.set(rad, rad, rad);
      // Dim a ring as it crosses eye level so it never becomes a thick band
      // across the view, then brighten as it sweeps above/below.
      const eyeFade = 0.34 + 0.66 * clamp(Math.abs(y - eyeY) / 1.9, 0, 1);
      ring.mat.opacity = on * 0.46 * (1 - cyc * 0.22) * eyeFade;
    }
    // Player collar ring + subtle rotation.
    const collarR = 1.15 + 0.08 * Math.sin(t * 6);
    tr.collar.position.set(0, Math.max(0.3, localPlayerY - 0.35), 0);
    tr.collar.scale.set(collarR, collarR, collarR);
    tr.collar.rotation.z = t * 0.8;
    tr.collarMat.opacity = on * 0.52 * pulse;

    // Rising motes around the beam.
    const pos = tr.motePositions;
    const maxMoteY = Math.max(5, height);
    for (let i = 0; i < tr.motes.length; i++) {
      const m = tr.motes[i];
      m.y += m.speed * 0.016;
      if (m.y > maxMoteY) m.y -= maxMoteY;
      m.a += m.spin * 0.016;
      const r = m.r * (0.9 + 0.1 * Math.sin(t * 2 + i));
      pos[i * 3] = Math.cos(m.a) * r;
      pos[i * 3 + 1] = m.y;
      pos[i * 3 + 2] = Math.sin(m.a) * r;
    }
    tr.moteGeo.attributes.position.needsUpdate = true;
    tr.moteMat.opacity = 0.78 * on;

    // The light lives in the scene root (not the beam group) so the renderer's
    // light count never changes at the transition; move it with the beacon.
    const lightTarget = this.world.target;
    if (lightTarget) {
      tr.light.position.set(lightTarget.x, baseY + Math.max(1.5, localPlayerY - 0.4), lightTarget.z);
    }
    tr.light.intensity = on * (2.0 + Math.sin(t * 8) * 0.55);

    // Ground beacon rings pulse with the lift (its vertical beam is hidden so
    // the camera never sits inside an additive cylinder).
    const beacon = this.world.targetBeacon;
    const T = this.world.assets && this.world.assets.target;
    if (beacon) {
      if (beacon.beam) beacon.beam.visible = false;
      if (beacon.ring) beacon.ring.scale.setScalar(1.15 + 0.22 * Math.sin(t * 5));
      if (beacon.ring2) beacon.ring2.scale.setScalar(0.95 + 0.45 * ((t * 1.2) % 1));
      if (T) {
        if (T.ringMat) T.ringMat.opacity = Math.min(1, 0.85 + on * 0.15);
      }
    }
  }

  _nextExtractionTopUpType(ex) {
    const list = EXTRACTION_TOPUP_TYPES;
    for (let i = 0; i < list.length; i++) {
      const typeId = list[ex.topUpCursor % list.length];
      ex.topUpCursor = (ex.topUpCursor + 1) % list.length;
      if (!this._hordeTypeAtCap(typeId)) return typeId;
    }
    return null;
  }

  /** Drip-feed extra perimeter units over the first part of the cleared cinematic. */
  _updateExtractionTopUp(dt, ex) {
    const enemies = this.enemies;
    if (!enemies) return;
    if (ex.topUpRemaining <= 0) {
      // Re-arm after the initial drip if the live horde is still thin
      // (e.g. pending markers were culled before they could materialise).
      if (ex.topUpQueued >= EXTRACTION_HORDE_TOPUP_MAX) return;
      if (this.clearTimer > 2.6) return;
      ex.topUpRecheckT = (ex.topUpRecheckT ?? 0.32) - dt;
      if (ex.topUpRecheckT > 0) return;
      ex.topUpRecheckT = 0.32;
      const alive = enemies.count;
      if (alive >= EXTRACTION_HORDE_TARGET) return;
      const total = alive + enemies.pending.length;
      const stillNeeded = Math.min(
        EXTRACTION_HORDE_TARGET - alive,
        EXTRACTION_HORDE_MAX - total,
        EXTRACTION_HORDE_TOPUP_MAX - ex.topUpQueued,
      );
      if (stillNeeded <= 0) return;
      ex.topUpRemaining = stillNeeded;
    }
    ex.topUpT -= dt;
    if (ex.topUpT > 0) return;
    ex.topUpT = 0;
    // Queue at most one unit per frame with a scheduled materialisation slot so
    // the top-up never builds a burst of enemy meshes in one frame.
    if (ex.topUpQueued >= EXTRACTION_HORDE_TOPUP_MAX) {
      ex.topUpRemaining = 0;
      return;
    }
    const total = enemies.count + enemies.pending.length;
    if (total >= EXTRACTION_HORDE_MAX) {
      ex.topUpRemaining = 0;
      return;
    }
    if (enemies.pending.length >= EXTRACTION_HORDE_MAX_PENDING) return;
    const typeId = this._nextExtractionTopUpType(ex);
    if (!typeId) {
      ex.topUpRemaining = 0;
      return;
    }
    const pos = this._pickHoldSpawn(typeId);
    ex.topUpRemaining--;
    if (!pos) return;
    const now = this.clearTimer;
    const at = Math.max(ex.topUpAt ?? now + EXTRACTION_MATERIALIZE_GAP, now + EXTRACTION_MATERIALIZE_GAP);
    ex.topUpAt = at + EXTRACTION_MATERIALIZE_GAP;
    const entry = enemies._queueSpawn(typeId, pos, at - now, { ignoreCleared: true, suppressWarning: true });
    if (entry) {
      ex.topUpQueued++;
      ex.topUpTypes[typeId] = (ex.topUpTypes[typeId] || 0) + 1;
    }
  }

  /** Stream every living enemy toward a tightening ring around the beacon. */
  _updateExtractionConvergence(dt, ex) {
    const enemies = this.enemies;
    if (!enemies) return;
    const world = this.world;
    const u = clamp(this.clearTimer / EXTRACTION_SEQUENCE_SECONDS, 0, 1);
    const ease = u * u * (3 - 2 * u);
    // Stop the tightening ring a little off the beacon so the ground horde
    // stays inside the downward-tilted view for the whole pan.
    const ringBase = 11.0 - 4.5 * ease;
    let alive = 0;
    for (const e of enemies.enemies) {
      if (!e.alive) continue;
      alive++;
      const id = e.id || 0;
      const big = !!(e.spec && (e.spec.giant || e.spec.behemoth || e.spec.carrier));
      // Air units hold a slightly tighter ring so they stay inside the
      // downward-tilted view below the lifted player.
      const stopR = ringBase + (id % 5) * 0.28 + (big ? 4.5 : 0) - (e.ground ? 0 : 1.6);
      let dx = ex.targetX - e.pos.x;
      let dz = ex.targetZ - e.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-4 && dist > stopR) {
        const speed = ((e.spec && e.spec.speed) || 4) * 2.1 + 4.5;
        const step = Math.min(dist - stopR, speed * dt);
        const nx = e.pos.x + (dx / dist) * step;
        const nz = e.pos.z + (dz / dist) * step;
        if (world.isLoadedAt(nx, nz)) {
          e.pos.x = nx;
          e.pos.z = nz;
        }
      }
      e.pos.x = clamp(e.pos.x, -62, 62);
      e.pos.z = clamp(e.pos.z, world.zMin + 2, world.zMax - 2);
      if (e.ground) {
        const gy = world.groundHeightAt(e.pos.x, e.pos.z);
        const targetY = gy + (e.spec.centerH || 0.7);
        e.pos.y += (targetY - e.pos.y) * Math.min(1, 10 * dt);
      } else {
        // Air AI keeps steering toward the lifted player's altitude, so pull
        // air units back into the low 4-10 m showcase band every frame.
        const targetY = clamp(4.5 + (id % 5) * 1.1, 4, 10);
        e.pos.y += (targetY - e.pos.y) * Math.min(1, 9 * dt);
        e.pos.y = clamp(e.pos.y, 4.0, 10.4);
        if (e.vel) e.vel.y = 0;
      }
      dx = ex.targetX - e.pos.x;
      dz = ex.targetZ - e.pos.z;
      if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4) {
        e.yaw = Math.atan2(-dx, -dz);
      }
      if (e.root) {
        e.root.position.copy(e.pos);
        if (!e.spawning) e.root.rotation.y = e.yaw;
      }
    }
    ex.hordeAlive = alive;
  }

  /** Bounded-rate dust, spark and light-pulse spectacle along the approach. */
  _updateExtractionPanFx(dt, ex, t, dur, p) {
    const fx = this.fx;
    const world = this.world;
    if (!fx || !world) return;
    this._extractFxT = (this._extractFxT || 0) - dt;
    if (this._extractFxT <= 0 && t < dur - 0.35) {
      this._extractFxT = 0.34;
      const a = Math.random() * Math.PI * 2;
      const rad = 1.2 + Math.random() * 1.2;
      const y = ex.baseY + 0.6 + Math.random() * Math.max(1, p.pos.y - ex.baseY);
      _vExtractFx.set(ex.targetX + Math.cos(a) * rad, y, ex.targetZ + Math.sin(a) * rad);
      if (fx.enemyLightPulse) fx.enemyLightPulse(_vExtractFx, '#66f0ff', 1.0, 0.26);
    }
    ex.fxDustT = (ex.fxDustT || 0) - dt;
    if (ex.fxDustT <= 0) {
      ex.fxDustT = 0.16 + Math.random() * 0.1;
      let px = null;
      let pz = null;
      const list = this.enemies ? this.enemies.enemies : null;
      if (list && list.length) {
        ex.fxIdx = ((ex.fxIdx || 0) + 1) % list.length;
        const e = list[ex.fxIdx];
        if (e && e.alive) {
          px = e.pos.x;
          pz = e.pos.z;
        }
      }
      if (px === null) {
        const a = Math.random() * Math.PI * 2;
        const r = 16 + Math.random() * 14;
        px = ex.targetX + Math.cos(a) * r;
        pz = ex.targetZ + Math.sin(a) * r;
      }
      const gy = Math.max(0, world.groundHeightAt(px, pz));
      _vExtractFx.set(px, gy + 0.12, pz);
      if (fx.dustPuff) fx.dustPuff(_vExtractFx, 0.55);
    }
    ex.fxPulseT = (ex.fxPulseT == null ? 0.25 : ex.fxPulseT) - dt;
    if (ex.fxPulseT <= 0) {
      ex.fxPulseT = 0.55 + Math.random() * 0.35;
      const a = Math.random() * Math.PI * 2;
      const r = 16 + Math.random() * 16;
      const px = ex.targetX + Math.cos(a) * r;
      const pz = ex.targetZ + Math.sin(a) * r;
      const gy = Math.max(0, world.groundHeightAt(px, pz));
      _vExtractFx.set(px, gy + 0.55, pz);
      if (fx.enemyLightPulse) fx.enemyLightPulse(_vExtractFx, Math.random() < 0.5 ? '#ff8a3a' : '#ffd27a', 1.4, 0.28);
      if (fx.impactSparks) fx.impactSparks(_vExtractFx, '#ffb060', 0.9);
    }
  }

  _updateExtractionCinematic(dt) {
    const ex = this._extraction;
    if (!ex) return;
    const t = this.clearTimer;
    const dur = EXTRACTION_SEQUENCE_SECONDS;
    const smooth = (x) => {
      const k = clamp(x, 0, 1);
      return k * k * (3 - 2 * k);
    };
    // Pull onto the beacon x/z, then ride the tractor beam straight up with a
    // gentle sway: the player never leaves the beam or the camera.
    const pull = smooth(t / 0.35);
    // Tractor yank: rise fast in the first ~1.6s, then hover at the top so the
    // slow yaw sweep / look-down spends the pan above the courtyard horde.
    const liftK = clamp(t / 1.6, 0, 1);
    const liftEase = 1 - Math.pow(1 - liftK, 2.2);
    const lift = EXTRACTION_LIFT_HEIGHT * liftEase;
    const start = ex.startPos;
    const bob = Math.sin(t * 5.1) * 0.05 * liftK;
    const sway = Math.cos(t * 4.2) * 0.04 * liftK;
    const px = start.x + (ex.targetX - start.x) * pull + bob;
    const pz = start.z + (ex.targetZ - start.z) * pull + sway;
    const py = Math.max(start.y, ex.baseY) + 1.15 * pull + lift;
    const p = this.player;
    p.pos.set(px, py, pz);
    p.vel.set(0, 0, 0);
    p.grounded = false;
    p.jetActive = false;
    p.slamActive = false;
    p.dead = false;
    p.aiming = false;
    p.bobAmp = 0;
    p.landOffset = 0;
    p.sprintK = 0;
    p.shake = 0;
    p.shakePunch = 0;
    p.shakeDirMag = 0;
    p.shakeRoll = 0;

    // Slow view rotation anchored on the player eye: yaw sweeps a wide arc
    // around the courtyard while pitch tilts down over the converging horde.
    const sweepK = smooth((t - 0.1) / (dur - 0.5));
    const downK = smooth((t - 0.15) / 1.6);
    const settle = smooth((t - (dur - 1.1)) / 1.0);
    const yawSweep = EXTRACTION_YAW_SWEEP * sweepK;
    const pitch = ex.startPitch + (-EXTRACTION_PITCH_DOWN - ex.startPitch) * downK;
    p.yaw = ex.startYaw + yawSweep;
    p.pitch = pitch;
    p.lean = Math.sin(t * 1.9) * 0.022 * (1 - 0.65 * settle);
    p.syncCamera();

    const cam = this.camera;
    ex.panAngle = yawSweep;
    ex.yawSweep = yawSweep;
    ex.pitchDown = -pitch;
    ex.lookX = ex.targetX;
    ex.lookY = ex.baseY;
    ex.lookZ = ex.targetZ;
    ex.beamDist = Math.hypot(px - ex.targetX, pz - ex.targetZ);
    ex.playerInBeam =
      ex.beamDist <= EXTRACTION_BEAM_RADIUS &&
      py >= ex.baseY - 0.5 &&
      py <= ex.baseY + EXTRACTION_LIFT_HEIGHT + 4.5;
    ex.camOffsetXZ = Math.hypot(cam.position.x - p.pos.x, cam.position.z - p.pos.z);

    // Aerial lens: widen gently through the sweep, settle back at 62. Set it
    // directly because stepSimulation's hip-FOV pass runs before this override.
    const fovGoal = EXTRACTION_PAN_FOV - (EXTRACTION_PAN_FOV - EXTRACTION_PAN_SETTLE_FOV) * settle;
    this.fov = fovGoal;
    this.camera.fov = fovGoal;
    this.camera.updateProjectionMatrix();

    const rampOn = smooth(t / 0.28);
    const fadeOut = 1 - 0.55 * smooth((t - (dur - 0.5)) / 0.5);
    this._updateExtractionBeam(t, rampOn * fadeOut, p.pos.y);

    this._updateExtractionTopUp(dt, ex);
    this._updateExtractionConvergence(dt, ex);
    this._updateExtractionPanFx(dt, ex, t, dur, p);

    this.screenFlash = Math.max(this.screenFlash, 0.05 * rampOn + 0.16 * smooth((t - (dur - 0.35)) / 0.35));
    this.hud.setLowHealthFx(0, 0);
  }

  beginClear() {
    if (this.state !== 'playing') return;
    this._restoreHoldSpawnOverride();
    if (this.hold) this.hold.active = false;
    if (this.gravity) this.gravity.clear();
    if (this.lancet) this.lancet.clear();
    this._resetArcState(false);
    this.hideLaserBeam();
    this.hideRailBeam();
    this.state = 'cleared';
    this.clearTimer = 0;
    this.finishTime = this.elapsed;
    this._startExtractionCinematic();
    this.player.aiming = false;
    this.input.reset();
    this.hud.setFallbackHint(false);
    this.hud.showOverlay(null);
    this.hud.setState('cleared');
    this.screenFlash = Math.max(this.screenFlash, 0.22);
    this.fovKick = 0;
  }

  beginDeath(cause = 'HOSTILE FIRE') {
    if (this.state !== 'playing') return;
    this._resetHold();
    if (this.gravity) this.gravity.clear();
    if (this.lancet) this.lancet.clear();
    this._resetArcState(true);
    this.hideLaserBeam();
    this.hideRailBeam();
    this.world.target.reached = false;
    this.state = 'dying';
    this.deathTotal = DEATH_SCREEN_SECONDS;
    this.deathTimer = DEATH_SCREEN_SECONDS;
    this.deathElapsed = 0;
    this.deathTickedSecond = Math.ceil(this.deathTimer);
    this._deathScreenShown = false;
    this.deathCanRespawn = !!(this._hardCheckpointRespawnEnabled() && this.checkpoint);
    this.deathCheckpointName = this.deathCanRespawn && this.checkpoint ? this.checkpoint.name : null;
    this.deathCause = cause || 'HOSTILE FIRE';
    this._deathCam = {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z,
      roll: this.camera.rotation.z,
      pitch: this.camera.rotation.x,
      fov: this.camera.fov,
    };
    this.finishTime = this.elapsed;
    this.player.aiming = false;
    this.player.dead = true;
    this.input.reset();
    this.hud.setFallbackHint(false);
    this.hud.showOverlay(null);
    this.hud.setState('dying');
    // Fatal flash so the first-person collapse animation reads before the
    // kill screen fades in over it.
    this.damageFlash = Math.max(this.damageFlash, 0.82);
    this.screenFlash = Math.max(this.screenFlash, 0.34);
    if (this.audio.deathSting) this.audio.deathSting();
    else if (this.audio.stopMusic) this.audio.stopMusic();
    if (this.audio.deathCountdownTick) this.audio.deathCountdownTick(false);
  }

  rankFor(time, health) {
    const timeMult = this.difficultyPreset ? this.difficultyPreset.rankTimeMult : 1;
    if (time <= 300 * timeMult && health >= 45) return 'S';
    if (time <= 480 * timeMult) return 'A';
    if (time <= 720 * timeMult) return 'B';
    return 'C';
  }

  showVictory() {
    if (this.state !== 'cleared') return;
    this.state = 'victory';
    this._padActionCooldown = 0.25;
    this._releasePointerLock();
    this.input.reset();
    this.hud.setFallbackHint(false);
    if (typeof this.hud.closeDeathScreen === 'function') this.hud.closeDeathScreen();
    this._deathCam = null;
    this._deathScreenShown = false;
    this.deathTimer = 0;
    const ex = this._extraction;
    if (ex) {
      // Put the player back on the beacon pad in their pre-cinematic view so
      // the victory debrief opens on a clean camera/FOV.
      this.player.pos.set(ex.targetX, ex.baseY, ex.targetZ);
      this.player.yaw = ex.startYaw;
      this.player.pitch = ex.startPitch;
      this.player.lean = 0;
      this.player.vel.set(0, 0, 0);
    }
    this._hideExtractionBeam(true);
    this._extraction = null;
    this._extractFxT = 0;
    this.fov = WEAPON.fovHip;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.player.syncCamera();

    const rank = this.rankFor(this.finishTime, this.player.health);
    const isNewBest = !this.best || this.score > this.best.score;
    if (isNewBest) {
      this.best = {
        score: Math.round(this.score),
        time: Math.round(this.finishTime * 10) / 10,
        chain: this.maxChain,
        rank,
        health: Math.round(this.player.health),
      };
      this.saveBest(this.best);
      this.hud.setBest(this.best);
    }

    this.hud.setLowHealthFx(0, 0);
    this.hud.openVictory({
      score: this.score,
      time: this.finishTime,
      chain: this.maxChain,
      destroyed: this.world.destroyedCount,
      blocksDestroyed: this.world.destroyedCount,
      kills: this.kills || 0,
      bossKills: this.bossKills || 0,
      bosses: this.bossKills || 0,
      difficulty: this.difficulty,
      difficultyLabel: this._difficultyLabel(),
      retries: this.checkpointRespawns || 0,
      checkpointRespawns: this.checkpointRespawns || 0,
      best: this.best,
      bestScore: this.best ? this.best.score : null,
      sectorsCleared: this.enemies.clearedCount,
      sectorsTotal: this.enemies.totalAreas,
      maxChain: this.maxChain,
      health: Math.round(this.player.health),
      rank,
      rankLabel: RANKS[rank],
      isNewBest,
    });
    this.hud.setState('victory');
    if (this.audio.stopMusic) this.audio.stopMusic();
    this.audio.win();
  }

  showDefeat() {
    if (this.state !== 'dying') return;
    this.state = 'defeat';
    this._padActionCooldown = 0.25;
    this._releasePointerLock();
    this.input.reset();
    this.hud.setFallbackHint(false);
    this.hud.setLowHealthFx(0, 0);
    if (typeof this.hud.closeDeathScreen === 'function') this.hud.closeDeathScreen();
    this._deathCam = null;
    this._deathScreenShown = false;
    this.deathTimer = 0;
    this.deathCanRespawn = false;
    this.hud.openDefeat({
      score: this.score,
      time: this.finishTime,
      progress: this.getRouteInfo().progress,
      chain: this.maxChain,
      kills: this.kills || 0,
      bossKills: this.bossKills || 0,
      difficulty: this.difficulty,
      difficultyLabel: this._difficultyLabel(),
      retries: this.checkpointRespawns || 0,
    });
    this.hud.setState('defeat');
    if (this.audio.stopMusic) this.audio.stopMusic();
    this.audio.lose();
  }

  // =========================================================================
  // Enemy light show: pooled colored point lights for enemies / projectiles
  // =========================================================================

  _initEnemyLights() {
    this.enemyLightPool = [];
    this._enemyLightCandidates = [];
    const COUNT = 7;
    for (let i = 0; i < COUNT; i++) {
      const light = new THREE.PointLight(0xff8a3a, 0, 15, 2);
      light.castShadow = false;
      light.position.set(0, -60, 0);
      this.scene.add(light);
      this.enemyLightPool.push({
        light,
        owner: null,
        targetIntensity: 0,
        targetColor: new THREE.Color(0xff8a3a),
        targetPos: new THREE.Vector3(),
        phase: i * 1.37,
      });
    }
  }

  _resetEnemyLights() {
    if (!this.enemyLightPool) return;
    for (const slot of this.enemyLightPool) {
      slot.owner = null;
      slot.targetIntensity = 0;
      slot.light.intensity = 0;
      slot.light.position.set(0, -60, 0);
    }
  }

  /**
   * Assign the pooled lights each frame to the most relevant active enemies
   * and projectiles (bosses, firing/charging units, heavy shells, nearest
   * threats), pulsing gently in their own colour and fading unused slots to 0.
   */
  _updateEnemyLights(dt) {
    const pool = this.enemyLightPool;
    if (!pool || !this.enemies) return;
    const cands = this._enemyLightCandidates;
    const p = this.player.pos;
    const cx = p.x;
    const cy = p.y + 1.2;
    const cz = p.z;
    let n = 0;
    const pushCand = (x, y, z, color, base, radius, priority, owner, dist) => {
      const score = priority * 30 - dist * 0.65;
      let c = cands[n];
      if (!c) {
        c = { x: 0, y: 0, z: 0, color: 0, base: 0, radius: 0, priority: 0, score: 0, owner: null };
        cands[n] = c;
      }
      c.x = x;
      c.y = y;
      c.z = z;
      c.color = color;
      c.base = base;
      c.radius = radius;
      c.priority = priority;
      c.score = score;
      c.owner = owner;
      n++;
    };

    const list = this.enemies.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive || e.spawning) continue;
      const dx = e.pos.x - cx;
      const dy = e.pos.y + 1.5 - cy;
      const dz = e.pos.z - cz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 62) continue;
      const spec = e.spec;
      let base = 15;
      let radius = 13;
      let priority = 1.0;
      let yOff = e.ground ? 1.1 : 0.4;
      if (spec.behemoth) {
        base = 38;
        radius = 21;
        priority = 4.4;
        yOff = 3.4;
      } else if (spec.giant) {
        base = 34;
        radius = 19;
        priority = 4.2;
        yOff = 3.4;
      } else if (spec.carrier) {
        base = 32;
        radius = 20;
        priority = 4.0;
        yOff = 1.6;
      } else if (spec.projector) {
        base = 24;
        radius = 16;
        priority = 2.6;
        yOff = 1.4;
      } else if (spec.minelayer) {
        base = 18;
        radius = 12;
        priority = 1.7;
        yOff = 0.8;
      } else if (spec.overseer) {
        base = 26;
        radius = 16;
        priority = 2.6;
        yOff = 1.4;
      } else if (e.typeId === 'brute') {
        base = 26;
        radius = 15;
        priority = 2.4;
        yOff = 1.4;
      } else if (spec.bulwark || spec.artillery || spec.shrieker || spec.tether) {
        base = 20;
        radius = 14;
        priority = 2.0;
      }
      if (e.fireFlash > 0.02) {
        priority += 2.0;
        base += 10;
      }
      if (e.chargeT > 0) {
        priority += 1.8;
        base += 10;
      }
      if (e.flash > 0.05) {
        priority += 0.6;
        base += 5;
      }
      const col = spec.color ?? spec.projectileColor ?? 0xff8a3a;
      pushCand(e.pos.x, e.pos.y + yOff, e.pos.z, col, base, radius, priority, e, dist);
    }

    const projs = this.enemies.projectiles;
    for (let i = 0; i < projs.length; i++) {
      const pr = projs[i];
      if (!pr.alive) continue;
      const dx = pr.pos.x - cx;
      const dy = pr.pos.y - cy;
      const dz = pr.pos.z - cz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 55) continue;
      const heavy = !!pr.heavy || !!(pr.spec && (pr.spec.giant || pr.spec.behemoth));
      const base = heavy ? 22 : 10;
      const radius = heavy ? 14 : 10;
      const priority = heavy ? 2.8 : 1.5;
      const col = pr.color ?? (pr.spec && pr.spec.projectileColor) ?? 0xff8a3a;
      pushCand(pr.pos.x, pr.pos.y, pr.pos.z, col, base, radius, priority, pr, dist);
    }

    cands.length = n;
    if (n > 1) cands.sort((a, b) => b.score - a.score);

    const pulseT = this.elapsed + this.menuTime;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i];
      const light = slot.light;
      const c = i < n ? cands[i] : null;
      if (c) {
        const pulse = c.owner && c.owner.phase !== undefined
          ? 0.86 + 0.14 * Math.sin(pulseT * 6.0 + slot.phase + c.owner.phase)
          : 0.86 + 0.14 * Math.sin(pulseT * 7.5 + slot.phase);
        slot.targetIntensity = c.base * pulse;
        slot.targetColor.setHex(c.color);
        slot.targetPos.set(c.x, c.y, c.z);
        light.distance = c.radius;
        if (slot.owner !== c.owner) {
          slot.owner = c.owner;
          light.position.copy(slot.targetPos);
          light.color.copy(slot.targetColor);
        }
      } else {
        slot.targetIntensity = 0;
        slot.owner = null;
      }
      const ki = 1 - Math.exp(-7.5 * dt);
      light.intensity += (slot.targetIntensity - light.intensity) * ki;
      if (slot.targetIntensity === 0 && light.intensity < 0.05) {
        light.intensity = 0;
        light.position.set(0, -60, 0);
      } else if (c) {
        light.position.lerp(slot.targetPos, 1 - Math.exp(-12 * dt));
        light.color.lerp(slot.targetColor, 1 - Math.exp(-6 * dt));
      }
    }
  }

  // =========================================================================
  // Gamepad hints, menu focus, overlay buttons + haptics
  // =========================================================================

  _rumble(strong, weak, ms) {
    if (!this.input || typeof this.input.rumble !== 'function') return false;
    return this.input.rumble(strong, weak, ms);
  }

  /** Haptic pulse scaled by distance to the player, silent beyond 45m. */
  _rumbleNear(pos, maxStrong, maxWeak, ms) {
    if (!pos) return false;
    const dist = this.camera.position.distanceTo(pos);
    if (dist > 45) return false;
    const k = clamp(1 - dist / 45, 0, 1);
    if (k <= 0) return false;
    return this._rumble(maxStrong * k, maxWeak * k, ms);
  }

  _controllerHintText() {
    const b = (this.input.gamepad && this.input.gamepad.buttonLabels) || {};
    return `LS MOVE · RS LOOK · ${b.rt || 'RT'} FIRE · ${b.lt || 'LT'} AIM · ${b.a || 'A'} JUMP · ${b.b || 'B'} RELOAD · ${b.start || 'START'} PAUSE`;
  }

  _menuPadHintText() {
    const b = (this.input.gamepad && this.input.gamepad.buttonLabels) || {};
    return `D-pad: Navigate · ←/→: Difficulty · ${b.a || 'A'}: Select · ${b.start || 'Start'}: Begin`;
  }

  _applyMenuPadFocus() {
    for (let i = 0; i < MENU_FOCUS_IDS.length; i++) {
      const el = $(MENU_FOCUS_IDS[i]);
      if (el) el.classList.toggle('pad-focus', i === this.menuFocus);
    }
  }

  _clearPadFocus() {
    for (const id of MENU_FOCUS_IDS) {
      const el = $(id);
      if (el) el.classList.remove('pad-focus');
    }
  }

  _updateControllerHints() {
    const usingPad = !!(this.input && this.input.usingGamepad);
    if (this.state === 'menu') {
      this.hud.setControllerHint(null);
      this.hud.setMenuPadHint(usingPad ? this._menuPadHintText() : null);
      if (usingPad) this._applyMenuPadFocus();
      else this._clearPadFocus();
      return;
    }
    this.hud.setMenuPadHint(null);
    this._clearPadFocus();
    const inRun = this.state === 'playing' || this.state === 'cleared' || this.state === 'dying';
    this.hud.setControllerHint(usingPad && inRun ? this._controllerHintText() : null);
  }

  _selectDifficultyFromPad(mode) {
    const idx = DIFFICULTY_MODES.indexOf(mode);
    this.menuFocus = idx >= 0 ? idx : 0;
    this._applyMenuPadFocus();
    if (this.difficulty === mode) return;
    const el = $(`btn-diff-${mode}`);
    if (el) el.click();
  }

  _clickPadButton(id) {
    const el = $(id);
    if (!el) return false;
    this._padActionCooldown = 0.24;
    el.click();
    return true;
  }

  _handleGamepadMenu(dt) {
    const input = this.input;
    const ax = input.navAxis();
    const nx = ax.x > 0.5 ? 1 : ax.x < -0.5 ? -1 : 0;
    const ny = ax.y > 0.5 ? 1 : ax.y < -0.5 ? -1 : 0;
    const changed = nx !== this._padNavX || ny !== this._padNavY;
    this._padNavX = nx;
    this._padNavY = ny;

    let stepX = 0;
    let stepY = 0;
    if (nx !== 0 || ny !== 0) {
      if (changed) {
        stepX = nx;
        stepY = ny;
        this._padNavRepeat = 0.34;
      } else {
        this._padNavRepeat -= dt;
        if (this._padNavRepeat <= 0) {
          stepX = nx;
          stepY = ny;
          this._padNavRepeat = 0.15;
        }
      }
    } else {
      this._padNavRepeat = 0;
    }

    if (stepY !== 0) {
      this.menuFocus = (this.menuFocus + stepY + MENU_FOCUS_IDS.length) % MENU_FOCUS_IDS.length;
      this._applyMenuPadFocus();
    } else if (stepX !== 0) {
      if (this.menuFocus < DIFFICULTY_MODES.length) {
        const cur = Math.max(0, DIFFICULTY_MODES.indexOf(this.difficulty));
        const next = (cur + (stepX > 0 ? 1 : -1) + DIFFICULTY_MODES.length) % DIFFICULTY_MODES.length;
        this._selectDifficultyFromPad(DIFFICULTY_MODES[next]);
      } else {
        this._applyMenuPadFocus();
      }
    }

    const activate = input.gamepadJustPressed('a') || input.gamepadJustPressed('start');
    if (!activate || this._padActionCooldown > 0) return;
    this._padActionCooldown = 0.22;
    this._applyMenuPadFocus();
    const el = $(MENU_FOCUS_IDS[this.menuFocus] || 'btn-start');
    if (el) el.click();
  }

  _handleGamepadPaused() {
    if (this.resuming || this._padActionCooldown > 0) return;
    const input = this.input;
    let target = null;
    if (input.gamepadJustPressed('start') || input.gamepadJustPressed('a')) target = 'btn-resume';
    else if (input.gamepadJustPressed('x')) target = 'btn-restart-pause';
    else if (input.gamepadJustPressed('b') || input.gamepadJustPressed('back')) target = 'btn-title-pause';
    if (target) this._clickPadButton(target);
  }

  _handleGamepadResult(state) {
    if (this._padActionCooldown > 0) return;
    const input = this.input;
    const victory = state === 'victory';
    const restart = input.gamepadJustPressed('a') || (!victory && input.gamepadJustPressed('start'));
    const title =
      input.gamepadJustPressed('b') ||
      input.gamepadJustPressed('back') ||
      (victory && input.gamepadJustPressed('start'));
    if (restart) this._clickPadButton(victory ? 'btn-restart-win' : 'btn-restart-lose');
    else if (title) this._clickPadButton(victory ? 'btn-title-win' : 'btn-title-lose');
  }

  // =========================================================================
  // Main loop
  // =========================================================================

  _frame() {
    requestAnimationFrame(this._frame);
    const now = performance.now();
    let dt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    // Sample the gamepad before any wasPressed()/isDown() read this frame.
    this.input.poll(dt);
    this._padActionCooldown = Math.max(0, this._padActionCooldown - dt);

    // Movement diagnostic overlay freezes the simulation while the report is open.
    if (this._diagOpen) {
      if (this.input.wasPressed('Escape') || this.input.wasPressed('KeyH')) this._closeMoveDiag();
      if (this.visor && typeof this.visor.update === 'function') this.visor.update(dt);
      this._updateControllerHints();
      this.renderer.render(this.scene, this.camera);
      this.input.endFrame();
      return;
    }
    if (this.input.wasPressed('KeyH') && (this.state === 'playing' || this.state === 'paused')) {
      if (this.state === 'paused' && this._lastMoveDiag) this._showMoveDiag(this._lastMoveDiag);
      else this.captureMovementReport('manual');
      this.input.endFrame();
      return;
    }

    const padBackOutsidePlay =
      this.input.gamepadJustPressed('back') && !['playing', 'cleared', 'dying'].includes(this.state);
    if (this.input.wasPressed('KeyM') && !padBackOutsidePlay) {
      const muted = this.audio.toggleMute();
      if (['playing', 'cleared', 'dying'].includes(this.state)) {
        this.hud.toast({ site: muted ? 'MUTED' : 'SOUND ON', points: null });
      }
    }
    if (this.input.wasPressed('Escape') && this.state === 'playing') {
      this.pauseRun();
    }

    if (this.state === 'menu') this._handleGamepadMenu(dt);
    else if (this.state === 'paused') this._handleGamepadPaused();
    else if (this.state === 'victory' || this.state === 'defeat') this._handleGamepadResult(this.state);

    if (this.state === 'playing' || this.state === 'cleared' || this.state === 'dying') {
      this.stepSimulation(dt);
    } else if (this.state === 'menu' || this.state === 'loading') {
      this.updateMenu(dt);
    }

    if (this.visor && typeof this.visor.update === 'function') this.visor.update(dt);
    if (this.movementFx) this.movementFx.update(dt);
    if (this.lensFx) this.lensFx.update(dt);
    this._updateControllerHints();

    // sky dome follows the camera so the corridor never leaves it behind
    if (this.world.sky) this.world.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  stepSimulation(dt) {
    const active = this.state === 'playing';
    const input = this.input;
    const player = this.player;

    if (active) {
      this.elapsed += dt;
      if (this.overdriveTimer > 0) {
        this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        this.overdriveFxAcc += dt;
        if (this.overdriveFxAcc >= 0.055 && this.fx.overdriveTrail) {
          this.overdriveFxAcc = 0;
          this.fx.overdriveTrail(player.pos);
        }
      } else {
        this.overdriveFxAcc = 0;
      }
      if (this.chainTimer > 0) {
        this.chainTimer -= dt;
        if (this.chainTimer <= 0) {
          this.chainTimer = 0;
          this.chainCount = 0;
        }
      }
    }

    // ---- look -------------------------------------------------------------
    let lookDX = 0;
    let lookDY = 0;
    if (active) {
      if (this.locked) {
        lookDX = input.mouseDX;
        lookDY = input.mouseDY;
        const sens = WEAPON.mouseSensitivity * (this.camera.fov / WEAPON.fovHip);
        if (lookDX !== 0 || lookDY !== 0) player.applyLook(lookDX, lookDY, sens);
      } else if (this.fallback) {
        const ax = (input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('ArrowLeft') ? 1 : 0);
        const ay = (input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('ArrowUp') ? 1 : 0);
        if (ax !== 0 || ay !== 0) {
          player.addLook(-ax * 2.15 * dt, -ay * 1.55 * dt);
          lookDX = ax * 12;
          lookDY = ay * 9;
        }
      }
      player.aiming = !!input.right && !this.selectedSupport;
    } else {
      player.aiming = false;
    }

    // ---- weapon input -----------------------------------------------------
    if (active) {
      if (input.wasPressed('Digit1')) this.selectWeapon('rocket');
      else if (input.wasPressed('Digit2')) this.selectWeapon('nailer');
      else if (input.wasPressed('Digit3')) this.selectWeapon('grenade');
      else if (input.wasPressed('Digit4')) this.selectWeapon('seeker');
      else if (input.wasPressed('Digit5')) this.selectWeapon('laser');
      else if (input.wasPressed('Digit9')) this.selectWeapon('railgun');
      else if (input.wasPressed('Digit0')) this.selectWeapon('gravity');
      else if (input.wasPressed('Digit6')) this.selectSupport('turret');
      else if (input.wasPressed('Digit7')) this.selectSupport('drone');
      else if (input.wasPressed('Digit8')) this.selectSupport('decoy');
      else if (input.wasPressed('KeyQ')) this.cycleWeapon(1);
      if (input.wheel !== 0) this.cycleWeapon(input.wheel > 0 ? 1 : -1);

      if (input.wasPressed('KeyR')) this.tryReload();

      if (this.selectedSupport) {
        const wantsDeploy = input.leftPressed || input.wasPressed('KeyF');
        if (wantsDeploy) this.tryDeploySupport();
      } else {
        const kind = this.launcher.def.kind;
        const auto = kind === 'hitscan' || kind === 'laser';
        let wantsFire = false;
        if (this.locked) {
          wantsFire = auto ? input.left : input.leftPressed;
        } else {
          wantsFire = auto
            ? input.left || input.isDown('KeyF') || input.wasPressed('KeyF')
            : input.leftPressed || input.wasPressed('KeyF');
        }
        if (wantsFire) this.tryFire();
      }
    }

    // ---- player physics / camera base ------------------------------------
    const prevMoveZ = player.pos.z;
    this._sectionLockHit = false;
    player.update(dt, input, active);
    // landing hook: dust + lens grime from hard landings (incl. jetpack touch-down)
    if (player.landCount !== this._landCountSeen) {
      const landDelta = Math.max(1, player.landCount - this._landCountSeen);
      this._landCountSeen = player.landCount;
      if (active && this.lensFx) {
        const st = Math.min(1.4, 0.45 + (player.lastLandImpact || 0) * 0.055);
        for (let i = 0; i < Math.min(2, landDelta); i++) this.lensFx.addLandDust(st);
      }
    }
    this._updateHardSectionGates(dt);
    this._enforceHardSectionLock(prevMoveZ);
    if (active) this._recordMoveSample(dt);

    // ---- jetpack feedback: rocket-dash exhaust FX, thrust audio, FOV punch --
    const jetActive = active && player.jetActive;
    const jetIgnited = jetActive && !this._jetWasActive;
    if (jetActive) {
      if (jetIgnited) {
        this.fovKick = Math.max(this.fovKick, 5.4);
        this._rumble(0.58, 0.4, 150);
        this.player.addShake(0.46, { dirY: 0.9, punch: 0.72 });
        if (this.lensFx) this.lensFx.addJetBlast(1.3, true);
        this._jetLensT = 0;
        this._jetThrustT = 0.08;
      } else {
        this._jetLensT += dt;
        if (this._jetLensT >= 0.22) {
          this._jetLensT = 0;
          if (this.lensFx) this.lensFx.addJetBlast(0.6, false);
        }
      }
      if (this.fx.jetpack) {
        this.fx.jetpack(player.pos, player.vel, dt, {
          yaw: player.yaw,
          ignite: jetIgnited,
          strength: jetIgnited ? 1.5 : 1.15,
        });
      }
      this._jetThrustT -= dt;
      if (this._jetThrustT <= 0) {
        this._jetThrustT = 0.11;
        if (this.audio.jetpackThrust) this.audio.jetpackThrust(0.9);
      }
    } else {
      this._jetThrustT = 0;
      this._jetLensT = 0;
    }
    this._jetWasActive = jetActive;

    // Aegis expiry ripple (optional fx hook)
    const hasShield = player.shield > 0 && player.shieldTimer > 0;
    if (this._hadShield && !hasShield && this.fx.shieldRipple) {
      this.fx.shieldRipple(player.pos.clone(), 2.2);
    }
    this._hadShield = hasShield;

    // stream chunks around the player, then keep shadows on the action
    this.world.updateChunks(player.pos.z);
    this.world.updateShadowFocus(player.pos.x, player.pos.z);

    // ground pickups, weapon cases and authored waves
    if (this.pickups) this.pickups.update(dt, this);
    this._updateWeaponSupplies(dt, active);
    this._updateEncounters();
    this._updateExpansionSpawns();

    // ---- FOV --------------------------------------------------------------
    this.fovKick = Math.max(0, this.fovKick - dt * (10 + this.fovKick * 3.2));
    const feedbackFov = active && !player.aiming && this.movementFx ? this.movementFx.fovBoost : 0;
    const fovTarget =
      (!active
        ? WEAPON.fovHip
        : player.aiming
          ? this.launcher.def.fovAim
          : player.sprinting && player.speed2d > 4.2
            ? WEAPON.fovSprint
            : WEAPON.fovHip) +
      this.fovKick +
      (active && player.jetActive ? PLAYER.jetpack.fovDelta : 0) +
      feedbackFov;
    const fovLerp = 1 - Math.exp(-(player.aiming ? 26 : 10) * dt);
    this.fov += (fovTarget - this.fov) * fovLerp;
    if (Math.abs(this.camera.fov - this.fov) > 0.001) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    // ---- viewmodel, projectiles, world, fuses, enemies --------------------
    this.launcher.update(dt, {
      aiming: player.aiming,
      lookDX,
      lookDY,
      bobAmp: player.bobAmp,
      bobPhase: player.bobPhase,
      moving: player.moving,
      grounded: player.grounded,
      sprinting: player.sprinting,
    });

    this.rockets.update(dt, this);

    // delayed GL-4 cluster bomblets
    for (let i = this.delayedBlasts.length - 1; i >= 0; i--) {
      const b = this.delayedBlasts[i];
      b.delay -= dt;
      if (b.delay <= 0) {
        this.delayedBlasts.splice(i, 1);
        this.detonate(b.pos, b.spec);
      }
    }

    this.world.update(dt);
    if (this.districts) this.districts.update(dt);
    if (this.deployables) this.deployables.update(dt);
    if (active) this._updateArcState(dt);
    this._updateLaserBeam(dt);
    this._updateRailBeam(dt);

    // extraction hold finale (after world.update so the beacon charge pulse sticks)
    this._updateExtractionObjective(dt);
    this._updateHardObjectives();

    for (const barrel of this.world.barrels) {
      if (barrel.dead || !barrel.armed) continue;
      barrel.fuse -= dt;
      if (barrel.fuse <= 0) this.detonateBarrel(barrel);
    }
    for (const car of this.world.cars.list) {
      if (!car.alive || !car.armed) continue;
      car.fuse -= dt;
      if (car.fuse <= 0) this.detonateCar(car);
    }

    this.enemies.update(dt);
    if (this.gravity) this.gravity.update(dt, this);
    if (this.lancet) this.lancet.update(dt, this);
    this._updateEnemyLights(dt);
    this._updateBlastQueue(dt);
    this._updateSlamImpacts();
    this._updateHazardEvents();

    // ---- fx + screen feedback --------------------------------------------
    this.fx.update(dt, this.camera, this.bufferHeight);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.0);
    // Huge blasts hold their white-hot flash a touch longer than small ones.
    this.screenFlash = Math.max(0, this.screenFlash - dt * (this.screenFlash > 0.68 ? 2.3 : 4.6));

    // ---- critical health screen effect: double-thump heartbeat + crimson pulse
    let lowSeverity = 0;
    let lowBeat = 0;
    if (this.state !== 'victory' && this.state !== 'defeat' && this.state !== 'cleared' && !player.dead) {
      lowSeverity = clamp((38 - player.health) / 38, 0, 1);
      if (lowSeverity > 0.015) {
        const bpm = 68 + lowSeverity * 70;
        const period = 60 / bpm;
        this._heartbeatT = (this._heartbeatT ?? 0) - dt;
        if (this._heartbeatT <= 0) {
          this._heartbeatT = period;
          if (active && this.audio.heartbeat) this.audio.heartbeat(lowSeverity);
        }
        const phase = clamp(1 - this._heartbeatT / period, 0, 1);
        const lub = Math.exp(-Math.pow((phase - 0.09) / 0.055, 2));
        const dub = 0.68 * Math.exp(-Math.pow((phase - 0.27) / 0.075, 2));
        lowBeat = clamp(lub + dub, 0, 1);
      } else {
        this._heartbeatT = 0;
      }
    } else {
      this._heartbeatT = 0;
    }
    const damageOpacity = clamp(this.damageFlash + (this.damageFlash > 0.05 ? 0.06 : 0), 0, 1);
    this.hud.setOverlayFx(damageOpacity, this.screenFlash);
    this.hud.setLowHealthFx(lowSeverity, lowBeat);

    // ---- adaptive soundtrack ---------------------------------------------
    if (active) this._updateAdaptiveMusic(dt);

    // ---- transitions ------------------------------------------------------
    if (this.state === 'cleared') {
      this.clearTimer += dt;
      this._updateExtractionCinematic(dt);
      if (this.clearTimer >= EXTRACTION_SEQUENCE_SECONDS) this.showVictory();
    } else if (this.state === 'dying') {
      this.deathElapsed += dt;
      this.deathTimer = Math.max(0, this.deathTimer - dt);
      // Collapse animation: legs give out, camera drops/tilts/rolls to the
      // ground with a small bounce, view narrows and the fatal flash plays.
      if (this._deathCam) {
        const k = clamp(this.deathElapsed / 1.05, 0, 1);
        const fall = 1 - Math.pow(1 - k, 2.5);
        const bounce = Math.sin(clamp(this.deathElapsed / 0.85, 0, 1) * Math.PI * 2) * 0.06 * (1 - k) * fall;
        const wobble = Math.sin(this.deathElapsed * 22) * 0.018 * (1 - k);
        this.camera.position.x = this._deathCam.x + Math.sin(this.deathElapsed * 9) * 0.11 * fall;
        this.camera.position.y = this._deathCam.y - 1.02 * fall + bounce;
        this.camera.position.z = this._deathCam.z + Math.sin(this.deathElapsed * 7 + 0.6) * 0.06 * fall;
        this.camera.rotation.z = this._deathCam.roll + 0.54 * fall + wobble;
        this.camera.rotation.x = this._deathCam.pitch - 0.17 * fall;
        const fovGoal = Math.max(52, this._deathCam.fov - 7 * fall);
        this.camera.fov += (fovGoal - this.camera.fov) * (1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }
      // Brief visible collapse beat, then fade in the full kill screen.
      if (!this._deathScreenShown && this.deathElapsed >= DEATH_SCREEN_INTRO) {
        this._deathScreenShown = true;
        if (typeof this.hud.openDeathScreen === 'function') {
          this.hud.openDeathScreen({
            canRespawn: this.deathCanRespawn,
            checkpointName: this.deathCheckpointName,
            countdown: this.deathTimer,
            total: this.deathTotal,
            cause: this.deathCause,
            difficulty: this.difficulty,
          });
        }
      }
      if (this._deathScreenShown && typeof this.hud.updateDeathScreen === 'function') {
        this.hud.updateDeathScreen(this.deathTimer, this.deathTotal);
      }
      const sec = Math.ceil(this.deathTimer);
      if (sec >= 1 && sec !== this.deathTickedSecond) {
        this.deathTickedSecond = sec;
        if (this.audio.deathCountdownTick) this.audio.deathCountdownTick(sec <= 1);
      }
      if (this.deathTimer <= 0) {
        if (typeof this.hud.closeDeathScreen === 'function') this.hud.closeDeathScreen();
        this._deathScreenShown = false;
        if (this.deathCanRespawn) {
          if (!this.respawnAtCheckpoint()) this.showDefeat();
        } else {
          this.showDefeat();
        }
      }
    }

    this.hud.update(this);
  }

  _updateAdaptiveMusic(dt) {
    const audio = this.audio;
    if (!audio) return;
    const player = this.player;
    const route = this.getRouteInfo();
    const chunkIdx = this.world.chunkIndexAtZ(player.pos.z);
    const live = this.enemies.count + this.enemies.pending.length;
    const threat = clamp(live / 16, 0, 1);
    const lastChunk = chunkIdx === NUM_CHUNKS - 1;
    const waveActive = this.encounters.some(
      (e) => !e.done && e.chunk === chunkIdx && player.pos.z <= e.z && player.pos.z > e.z - 58,
    );
    const finale = (lastChunk ? 0.08 : 0) + (waveActive ? 0.08 : 0) + (lastChunk && waveActive ? 0.05 : 0);
    const modeShift = this.difficulty === 'hard' ? 0.06 : this.difficulty === 'medium' ? 0.0 : -0.03;
    const overdrive = this.overdriveTimer > 0 ? 0.1 : 0;
    const shield = player.shield > 0 && player.shieldTimer > 0 ? 0.04 : 0;
    const lowHealth = player.health < 35 ? 0.06 : 0;

    const heatTarget = clamp(
      0.14 + route.progress * 0.34 + chunkIdx * 0.06 + threat * 0.34 + finale + overdrive + shield + modeShift,
      0,
      1,
    );
    const levelTarget = clamp(
      0.24 + route.progress * 0.36 + chunkIdx * 0.05 + threat * 0.16 + finale + lowHealth + modeShift * 0.5,
      0.2,
      1,
    );
    const k = 1 - Math.exp(-1.7 * dt);
    this.musicHeat += (heatTarget - this.musicHeat) * k;
    this.musicLevel += (levelTarget - this.musicLevel) * k;

    if (audio.setMusicDistrict) audio.setMusicDistrict(chunkIdx);
    if (audio.setCombatHeat) audio.setCombatHeat(this.musicHeat);
    if (audio.setMusicIntensity) audio.setMusicIntensity(this.musicLevel);
  }

  updateMenu(dt) {
    this.menuTime += dt;
    // slow aerial arc over the whole district
    const a = 0.5 + Math.sin(this.menuTime * 0.055) * 0.2;
    const r = 93;
    this.camera.position.set(Math.sin(a) * r, 31 + Math.sin(this.menuTime * 0.09) * 1.8, Math.cos(a) * r + 4);
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(-1.5, 21.5, -14);
    this.launcher.setVisible(false);
    if (this.world.updateShadowFocus) this.world.updateShadowFocus(0, -2);
    this.world.time += dt;
    if (this.world.skyMat) this.world.skyMat.uniforms.uTime.value = this.world.time;
    if (this.world.updateNightAtmosphere) this.world.updateNightAtmosphere();
    if (this.world.waterTex) {
      this.world.waterTex.offset.x = (this.world.waterTex.offset.x + dt * 0.008) % 1;
      this.world.waterTex.offset.y = Math.sin(this.world.time * 0.25) * 0.02;
    }
    this.world.barrelMats.beacon.emissiveIntensity = 1.6 + Math.sin(this.world.time * 2.6) * 0.3;
    this.fx.update(dt, this.camera, this.bufferHeight);
  }

  // =========================================================================
  // Movement diagnostics capture (H in game)
  // =========================================================================

  _resetMoveTrace() {
    this._moveTrace = [];
    this._moveWindow = { t: 0, fwd: 0, lat: 0, dist: 0, frames: 0, stall: 0 };
    this._diagHasPrev = false;
    this._diagPrevX = 0;
    this._diagPrevZ = 0;
  }

  _pushDiagEvent(evt) {
    this._diagEvents.push({ t: +(this.elapsed || 0).toFixed(2), ...evt });
    if (this._diagEvents.length > 80) this._diagEvents.shift();
  }

  _movementProbeBlockedAhead(dist = 1.1) {
    const p = this.player;
    const w = this.world;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const pos = _vMuzzle || new THREE.Vector3();
    for (let d = 0.25; d <= dist + 1e-6; d += 0.25) {
      const x = p.pos.x + fx * d;
      const z = p.pos.z + fz * d;
      for (const h of [0.42, 1.0, 1.55]) {
        pos.set(x, p.pos.y + h, z);
        if (w.sphereHit(pos, p.radius)) return true;
      }
      pos.set(x, p.pos.y + 0.45, z);
      if (w.barrelHit(pos, p.radius)) return true;
      pos.set(x, p.pos.y + 0.9, z);
      if (w.carHit(pos, p.radius)) return true;
    }
    return false;
  }

  _recordMoveSample(dt) {
    if (!this._moveTrace) this._resetMoveTrace();
    const p = this.player;
    const input = this.input;
    const dg = p._diag || {};
    let dx = 0;
    let dz = 0;
    if (this._diagHasPrev) {
      dx = p.pos.x - this._diagPrevX;
      dz = p.pos.z - this._diagPrevZ;
    }
    this._diagPrevX = p.pos.x;
    this._diagPrevZ = p.pos.z;
    this._diagHasPrev = true;

    let mask = 0;
    if (input.isDown('KeyW')) mask |= 1;
    if (input.isDown('KeyS')) mask |= 2;
    if (input.isDown('KeyA')) mask |= 4;
    if (input.isDown('KeyD')) mask |= 8;
    if (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) mask |= 16;
    if (input.isDown('Space')) mask |= 32;
    if (input.isDown('ControlLeft') || input.isDown('KeyC')) mask |= 64;
    const forward = (mask & 1 ? 1 : 0) - (mask & 2 ? 1 : 0);
    const strafe = (mask & 8 ? 1 : 0) - (mask & 4 ? 1 : 0);
    let wishX = 0;
    let wishZ = 0;
    if (forward !== 0 || strafe !== 0) {
      const sin = Math.sin(p.yaw);
      const cos = Math.cos(p.yaw);
      wishX = -sin * forward + cos * strafe;
      wishZ = -cos * forward - sin * strafe;
      const len = Math.hypot(wishX, wishZ) || 1;
      wishX /= len;
      wishZ /= len;
    }

    let flags = 0;
    if (dg.blockContacts > 0) flags |= 1;
    if (dg.deepOverlap) flags |= 2;
    if (dg.deepEject) flags |= 4;
    if (dg.sideOverlapY) flags |= 8;
    if (dg.terrainBlockX) flags |= 16;
    if (dg.terrainBlockZ) flags |= 32;
    if (dg.boundsX) flags |= 64;
    if (dg.boundsZ) flags |= 128;
    if (dg.carPush) flags |= 256;
    if (dg.barrelPush) flags |= 512;
    if (p.grounded) flags |= 1024;
    if (p.jetActive) flags |= 2048;
    if (p.slamActive) flags |= 4096;
    if (p.slowTimer > 0) flags |= 8192;
    if (p.lastHitAge < 0.5) flags |= 16384;
    if (!p.grounded) flags |= 32768;

    const blockPushX = (dg.blockPushX || 0) + (dg.ejectX || 0) + (dg.carPushX || 0) + (dg.barrelPushX || 0);
    const blockPushZ = (dg.blockPushZ || 0) + (dg.ejectZ || 0) + (dg.carPushZ || 0) + (dg.barrelPushZ || 0);
    const sample = {
      t: +this.elapsed.toFixed(2),
      x: +p.pos.x.toFixed(3),
      y: +p.pos.y.toFixed(3),
      z: +p.pos.z.toFixed(3),
      yaw: +p.yaw.toFixed(3),
      vx: +p.vel.x.toFixed(2),
      vy: +p.vel.y.toFixed(2),
      vz: +p.vel.z.toFixed(2),
      dx: +dx.toFixed(4),
      dz: +dz.toFixed(4),
      wx: +wishX.toFixed(2),
      wz: +wishZ.toFixed(2),
      k: mask,
      f: flags,
      bc: dg.blockContacts || 0,
      bx: +blockPushX.toFixed(3),
      bz: +blockPushZ.toFixed(3),
      bl: dg.lastBlockSite || null,
    };
    this._moveTrace.push(sample);
    if (this._moveTrace.length > 600) this._moveTrace.splice(0, this._moveTrace.length - 600);

    // Automatic capture: pure forward input (W only) that nevertheless moves
    // backwards/sideways, or stalls with no nearby collider ahead.
    const pureW = (mask & 1) && !(mask & 2) && !(mask & 4) && !(mask & 8);
    if (pureW && this.state === 'playing' && !this._sectionLockHit) {
      const fx = -Math.sin(p.yaw);
      const fz = -Math.cos(p.yaw);
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);
      const w = this._moveWindow;
      w.t += dt;
      w.fwd += dx * fx + dz * fz;
      w.lat += dx * rx + dz * rz;
      w.dist += Math.hypot(dx, dz);
      w.frames++;
      if (w.t >= 0.45) {
        const fRate = w.fwd / w.t;
        const latRate = Math.abs(w.lat) / w.t;
        let note = null;
        if (fRate < -0.25) {
          note = `moving backwards (${fRate.toFixed(2)} m/s) while W held`;
        } else if (latRate > 0.7 && latRate > Math.max(0, fRate) * 1.4 + 0.25) {
          note = `moving sideways (${latRate.toFixed(2)} m/s vs forward ${fRate.toFixed(2)} m/s) while W held`;
        } else if (fRate < 0.35 && w.dist / w.t < 1.0) {
          w.stall = (w.stall || 0) + 1;
          if (w.stall >= 2) {
            const blockedAhead = this._movementProbeBlockedAhead(1.15);
            note = `blocked (${fRate.toFixed(2)} m/s) while W held; ${blockedAhead ? 'collider within 1.15m' : 'NO block/car/barrel within 1.15m'}`;
            w.stall = 0;
          }
        } else {
          w.stall = 0;
        }
        const now = performance.now();
        if (note && now - (this._autoMoveAt || -99999) > 12000) {
          this._autoMoveAt = now;
          const report = this.buildMoveReport('auto', note);
          this._lastMoveDiag = report;
          this._lastMoveDiagPerf = now;
          try {
            localStorage.setItem('bp_move_report', JSON.stringify(report));
          } catch (err) {}
          this.hud.toast({
            site: 'MOVEMENT ISSUE CAPTURED',
            sub: [{ text: `${note.toUpperCase()} · PRESS H TO VIEW REPORT`, hot: true }],
            points: null,
          });
        }
        w.t = 0;
        w.fwd = 0;
        w.lat = 0;
        w.dist = 0;
        w.frames = 0;
        if (note) w.stall = 0;
      }
    } else if (this._moveWindow) {
      this._moveWindow.t = 0;
      this._moveWindow.fwd = 0;
      this._moveWindow.lat = 0;
      this._moveWindow.dist = 0;
      this._moveWindow.frames = 0;
      this._moveWindow.stall = 0;
    }
  }

  _probeWalkAt(x, z, fy, radius = 0.34) {
    const w = this.world;
    if (Math.abs(x) > 68.38) return 'bounds-x';
    if (z > w.wallMaxZ - 0.615) return 'bounds-maxZ';
    if (z < w.wallMinZ + 0.615) return 'bounds-minZ';
    const gh = w.groundHeightAt(x, z);
    if (gh > fy + 0.62) return `terrain:${gh.toFixed(2)}`;
    const pos = new THREE.Vector3();
    for (const h of [0.42, 1.0, 1.55]) {
      pos.set(x, fy + h, z);
      if (w.sphereHit(pos, radius)) {
        const b = w.blockAtPoint(pos);
        return b ? `block:${b.type}/${b.site}@${b.key}` : 'block';
      }
    }
    pos.set(x, fy + 0.45, z);
    if (w.barrelHit(pos, radius)) return 'barrel';
    pos.set(x, fy + 0.9, z);
    if (w.carHit(pos, radius)) return 'car';
    return null;
  }

  buildMoveReport(reason = 'manual', note = '') {
    const p = this.player;
    const w = this.world;
    const px = p.pos.x;
    const py = p.pos.y;
    const pz = p.pos.z;
    const rnd = (v, n = 2) => (Number.isFinite(v) ? +v.toFixed(n) : null);
    const chunk = w.chunkIndexAtZ(pz);
    const localZ = pz + chunk * CHUNK_LEN;

    // Nearby destructible blocks (sorted by distance; collisions flagged).
    const blockList = [];
    for (const b of w.blocks.values()) {
      const dx = b.pos.x - px;
      const dz = b.pos.z - pz;
      const hd = Math.hypot(dx, dz);
      const dy = b.pos.y - (py + p.height * 0.5);
      if (hd > 8 || Math.abs(dy) > 8) continue;
      let overlap = false;
      const bHalf = CELL * 0.5;
      if (!(py + p.height <= b.pos.y - bHalf + 0.002 || py >= b.pos.y + bHalf - 0.002)) {
        const cx = Math.max(b.pos.x - bHalf, Math.min(b.pos.x + bHalf, px));
        const cz = Math.max(b.pos.z - bHalf, Math.min(b.pos.z + bHalf, pz));
        const ddx = px - cx;
        const ddz = pz - cz;
        overlap = ddx * ddx + ddz * ddz < p.radius * p.radius;
      }
      blockList.push({
        d: +hd.toFixed(2),
        key: b.key,
        type: b.type,
        site: b.site,
        hp: Math.round(b.hp),
        chunk: b.chunk,
        pos: [rnd(b.pos.x), rnd(b.pos.y), rnd(b.pos.z)],
        overlap,
      });
    }
    blockList.sort((a, b) => a.d - b.d);

    // Nearby cars / barrels. Keep the nearest few vehicles even when far away
    // (and flag any anomalous collider/rotation state) so phantom car pushes
    // can always be traced to their source.
    const carList = [];
    const allCars = [];
    for (const c of w.cars.list) {
      const d = Math.hypot(c.pos.x - px, c.pos.z - pz);
      const qn = Math.hypot(c.quat.x, c.quat.y, c.quat.z, c.quat.w);
      const entry = {
        id: c.id, alive: c.alive, dynamic: c.dynamic, settled: !!c.settled, chunk: c.chunk, d: +d.toFixed(2),
        pos: [rnd(c.pos.x), rnd(c.pos.y), rnd(c.pos.z)],
        quat: [rnd(c.quat.x, 3), rnd(c.quat.y, 3), rnd(c.quat.z, 3), rnd(c.quat.w, 3)],
        qnorm: rnd(qn, 3),
        half: [rnd(c.half.x), rnd(c.half.y), rnd(c.half.z)],
        specId: c.spec && c.spec.id,
      };
      allCars.push(entry);
      if (d <= 16) carList.push(entry);
    }
    carList.sort((a, b) => a.d - b.d);
    allCars.sort((a, b) => a.d - b.d);
    const carAnomalies = allCars.filter((c) => {
      return (
        !c.pos.every(Number.isFinite) || !c.quat.every(Number.isFinite) || !c.half.every(Number.isFinite) ||
        !Number.isFinite(c.qnorm) || Math.abs(c.qnorm - 1) > 0.01 ||
        !(c.half[0] > 0.3 && c.half[0] < 2.0 && c.half[1] > 0.3 && c.half[1] < 2.5 && c.half[2] > 1.0 && c.half[2] < 5.5)
      );
    }).slice(0, 16);
    const lastCarPush = w.cars.lastPush ? { ...w.cars.lastPush } : null;
    const barrelList = [];
    for (const b of w.barrels) {
      const d = Math.hypot(b.x - px, b.z - pz);
      if (d > 12) continue;
      barrelList.push({ x: rnd(b.x), y: rnd(b.y), z: rnd(b.z), dead: !!b.dead, d: +d.toFixed(2) });
    }
    barrelList.sort((a, b) => a.d - b.d);

    // What pushOutOfCars / pushOutOfBarrels do to the player's current centre.
    const cp = new THREE.Vector3(px, py, pz);
    const carPushNow = w.cars.pushOutOfCars(cp, p.radius, p.height);
    const carPushDelta = [rnd(cp.x - px, 3), rnd(cp.z - pz, 3)];
    const bp = new THREE.Vector3(px, py, pz);
    const barrelPushNow = w.pushOutOfBarrels(bp, p.radius, p.height);
    const barrelPushDelta = [rnd(bp.x - px, 3), rnd(bp.z - pz, 3)];

    // Probe what blocks straight rays out from the current player state.
    const probes = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI) / 8;
      const dx = -Math.sin(ang);
      const dz = -Math.cos(ang);
      let hit = null;
      for (const dist of [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5.5]) {
        const why = this._probeWalkAt(px + dx * dist, pz + dz * dist, py, p.radius);
        if (why) {
          hit = { dist, by: why };
          break;
        }
      }
      probes.push({ deg: i * 22.5, dx: +dx.toFixed(2), dz: +dz.toFixed(2), hit });
    }
    // Terrain heights in the four cardinal directions at 1.5m / 3m / 5m.
    const terrain = {};
    for (const [name, dx, dz] of [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]]) {
      terrain[name] = [1.5, 3, 5].map((d) => rnd(w.groundHeightAt(px + dx * d, pz + dz * d), 2));
    }

    // Recent block removals near the player (or latest few overall).
    const removed = (w._recentRemoved || []).slice(-40).reverse().map((r) => ({
      ...r,
      d: rnd(Math.hypot(r.x - px, r.z - pz), 1),
    }));
    const recentNearRemoved = removed.filter((r) => r.d <= 20).slice(0, 25);
    const events = (this._diagEvents || []).slice(-40).reverse().map((ev) => ({
      ...ev,
      d: Number.isFinite(ev.x) && Number.isFinite(ev.z) ? rnd(Math.hypot(ev.x - px, ev.z - pz), 1) : null,
    }));

    // Compact trace: last 150 frames + every 6th older frame.
    const trace = this._moveTrace || [];
    const frames = [];
    const start = Math.max(0, trace.length - 150);
    for (let i = 0; i < trace.length; i++) {
      if (i >= start || i % 6 === 0) {
        const f = trace[i];
        frames.push([f.t, f.x, f.y, f.z, f.yaw, f.vx, f.vy, f.vz, f.dx, f.dz, f.wx, f.wz, f.k, f.f, f.bc, f.bx, f.bz, f.bl]);
      }
    }
    const dg = p._diag || {};
    const report = {
      app: 'BREAKPOINT',
      reportVersion: 2,
      reason,
      note: note || '',
      capturedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      viewport: [window.innerWidth, window.innerHeight],
      dpr: window.devicePixelRatio || 1,
      state: this.state,
      difficulty: this.difficulty,
      elapsed: rnd(this.elapsed),
      score: this.score,
      player: {
        x: rnd(px, 3), y: rnd(py, 3), z: rnd(pz, 3),
        yaw: rnd(p.yaw, 3), pitch: rnd(p.pitch, 3),
        vel: [rnd(p.vel.x, 2), rnd(p.vel.y, 2), rnd(p.vel.z, 2)],
        grounded: !!p.grounded, health: rnd(p.health, 1), shield: rnd(p.shield, 1),
        slowTimer: rnd(p.slowTimer, 2), slowFactor: p.slowFactor,
        jetActive: !!p.jetActive, slamActive: !!p.slamActive, rocketJumpT: rnd(p.rocketJumpT, 2),
        radius: p.radius, height: p.height,
      },
      environment: {
        district: w.districtNameAt(pz),
        chunk,
        localZ: rnd(localZ, 2),
        groundHeightAt: rnd(w.groundHeightAt(px, pz), 2),
        inCanal: !!w.inCanal(px, pz),
        loadedChunks: [...w.chunks.keys()].sort((a, b) => a - b),
        loadedBlockCount: w.blocks.size,
        fallingCount: w.falling.length,
        enemiesAlive: this.enemies ? this.enemies.count : 0,
        pendingSpawns: this.enemies && this.enemies.pending ? this.enemies.pending.length : 0,
        carsCount: w.cars.list.length,
        barrelsCount: w.barrels.length,
      },
      input: {
        w: this.input.isDown('KeyW'), a: this.input.isDown('KeyA'),
        s: this.input.isDown('KeyS'), d: this.input.isDown('KeyD'),
        shift: this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight'),
        space: this.input.isDown('Space'),
        locked: !!this.locked, fallback: !!this.fallback,
      },
      collisionNow: {
        lastCarPush,
        blockContacts: dg.blockContacts || 0,
        blockPush: [rnd(dg.blockPushX || 0, 3), rnd(dg.blockPushZ || 0, 3)],
        deepOverlap: !!dg.deepOverlap,
        deepEject: !!dg.deepEject,
        eject: [rnd(dg.ejectX || 0, 3), rnd(dg.ejectZ || 0, 3)],
        sideOverlapY: !!dg.sideOverlapY,
        terrainBlockX: !!dg.terrainBlockX,
        terrainBlockZ: !!dg.terrainBlockZ,
        boundsX: !!dg.boundsX,
        boundsZ: !!dg.boundsZ,
        carPush: !!dg.carPush,
        carPushDelta: [rnd(dg.carPushX || 0, 3), rnd(dg.carPushZ || 0, 3)],
        barrelPush: !!dg.barrelPush,
        barrelPushDelta: [rnd(dg.barrelPushX || 0, 3), rnd(dg.barrelPushZ || 0, 3)],
        lastBlock: dg.lastBlock || null,
        lastBlockSite: dg.lastBlockSite || null,
        lastHitAge: rnd(p.lastHitAge || 0, 2),
        lastHitImpulse: [rnd(p.lastHitImpulse[0], 2), rnd(p.lastHitImpulse[1], 2)],
        pushOutNow: {
          car: { moved: !!carPushNow, delta: carPushDelta },
          barrel: { moved: !!barrelPushNow, delta: barrelPushDelta },
        },
      },
      nearby: {
        overlappingBlocks: blockList.filter((b) => b.overlap).map((b) => b.key),
        blocks: blockList.slice(0, 70),
        cars: carList.slice(0, 23),
        carsNearest: allCars.slice(0, 8),
        carsAnomalies: carAnomalies,
        barrels: barrelList.slice(0, 25),
        probes,
        terrain,
      },
      recent: {
        removedNear: recentNearRemoved,
        removedLatest: removed.slice(0, 16),
        events: events.slice(0, 30),
      },
      frameFields: ['t', 'x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'dx', 'dz', 'wishX', 'wishZ', 'keysMask', 'flags', 'blockContacts', 'blockPushX', 'blockPushZ', 'lastBlockSite'],
      keyMaskBits: { 1: 'W', 2: 'S', 4: 'A', 8: 'D', 16: 'Shift', 32: 'Space', 64: 'SlamKey' },
      flagBits: {
        1: 'blockContact', 2: 'deepOverlap', 4: 'deepEject', 8: 'sideOverlapY', 16: 'terrainBlockX', 32: 'terrainBlockZ',
        64: 'boundsX', 128: 'boundsZ', 256: 'carPush', 512: 'barrelPush', 1024: 'grounded', 2048: 'jetActive',
        4096: 'slamActive', 8192: 'slow', 16384: 'recentHit', 32768: 'airborne',
      },
      frames,
    };
    return report;
  }

  _renderMoveDiag(report) {
    const pr = report.player;
    const env = report.environment;
    const cn = report.collisionNow;
    const summaryEl = $('diag-summary');
    if (summaryEl) {
      const overlaps = report.nearby.overlappingBlocks.length;
      const fwdProbe = report.nearby.probes[0] && report.nearby.probes[0].hit;
      summaryEl.textContent =
        `${String(report.reason || '').toUpperCase()}${report.note ? ' — ' + report.note : ''} | ${report.state} · ${report.difficulty} · ${env.district} · chunk ${env.chunk} (localZ ${env.localZ}) | ` +
        `pos (${pr.x}, ${pr.y}, ${pr.z}) yaw ${pr.yaw} | ground ${env.groundHeightAt}${env.inCanal ? ' · IN CANAL' : ''} | ` +
        `overlap blocks ${overlaps} · cars near ${report.nearby.cars.length} · barrels near ${report.nearby.barrels.length} | ` +
        `forward probe: ${fwdProbe ? fwdProbe.by + ' @ ' + fwdProbe.dist + 'm' : 'clear to 5.5m'} | ` +
        `pushOutNow car ${cn.pushOutNow.car.moved ? JSON.stringify(cn.pushOutNow.car.delta) : 'no'} · barrel ${cn.pushOutNow.barrel.moved ? JSON.stringify(cn.pushOutNow.barrel.delta) : 'no'} | ` +
        `lastCarPush ${cn.lastCarPush ? cn.lastCarPush.id + ' d=' + Math.hypot(cn.lastCarPush.pos[0] - pr.x, cn.lastCarPush.pos[2] - pr.z).toFixed(1) + ' q=' + cn.lastCarPush.qnorm : 'none'} | ` +
        `recent removed near ${report.recent.removedNear.length}`;
    }
    const json = JSON.stringify(report);
    this._lastMoveDiagJson = json;
    const ta = $('diag-text');
    if (ta) ta.value = json;
    try {
      localStorage.setItem('bp_move_report', json);
    } catch (err) {}
  }

  _showMoveDiag(report) {
    this._renderMoveDiag(report);
    const el = $('diag-overlay');
    if (el) {
      el.classList.add('show');
      el.setAttribute('aria-hidden', 'false');
    }
    this._diagOpen = true;
    const btn = $('btn-diag-copy');
    if (btn) btn.textContent = 'COPY REPORT';
  }

  captureMovementReport(reason = 'manual') {
    if (this._diagOpen) return this._lastMoveDiag;
    const now = performance.now();
    // If the automatic detector just captured the exact incident, show that
    // trace instead of overwriting it with a post-incident snapshot. The
    // panel's FRESH SNAPSHOT button captures the current state on demand.
    const recentAuto =
      reason === 'manual' &&
      this._lastMoveDiag &&
      this._lastMoveDiag.reason === 'auto' &&
      now - (this._lastMoveDiagPerf || 0) < 15000;
    let report;
    if (recentAuto) {
      report = this._lastMoveDiag;
    } else {
      report = this.buildMoveReport(reason, '');
      this._lastMoveDiag = report;
      this._lastMoveDiagPerf = now;
    }
    if (this.state === 'playing') this.pauseRun();
    this._showMoveDiag(report);
    return report;
  }

  _closeMoveDiag() {
    this._diagOpen = false;
    const el = $('diag-overlay');
    if (el) {
      el.classList.remove('show');
      el.setAttribute('aria-hidden', 'true');
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.input.reset();
    this.lastTs = performance.now();
  }

  _copyMoveDiag() {
    const ta = $('diag-text');
    const text = (ta && ta.value) || this._lastMoveDiagJson || '';
    if (!text) return;
    const done = () => {
      const btn = $('btn-diag-copy');
      if (btn) {
        btn.textContent = 'COPIED ✓';
        setTimeout(() => { if (btn) btn.textContent = 'COPY REPORT'; }, 1600);
      }
    };
    const fallback = () => {
      if (!ta) return;
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch (err) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  _downloadMoveDiag() {
    const text = this._lastMoveDiagJson || (($('diag-text') && $('diag-text').value) || '');
    if (!text) return;
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `breakpoint-move-report-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { URL.revokeObjectURL(a.href); } catch (err) {}
        a.remove();
      }, 1000);
    } catch (err) {}
  }

  // =========================================================================
  // Debug / automation API (window.__BREAKPOINT__)
  // =========================================================================

  debugStart() {
    this._clearLockTimeout();
    if (this.state === 'loading' || !this.bootReady) this._cancelBootForDebug();
    this.applyDifficulty(this.difficulty);
    this.resetRun();
    this.state = 'starting';
    this.enterPlaying(false);
  }

  debugExplode(x, y, z, opts = {}) {
    const pos = new THREE.Vector3(x, y, z);
    const spec = {
      radius: opts.radius ?? WEAPON.blastRadius,
      damage: opts.damage ?? WEAPON.blastDamage,
      directKey: opts.directKey ?? null,
      directCarId: opts.directCarId ?? null,
      directBonus: opts.directBonus ?? 0,
      selfDamage: opts.selfDamage ?? 0,
      source: opts.source ?? 'rocket',
    };
    this.detonate(pos, spec);
    return this.getDebugState();
  }

  debugExplodeAhead(dist = 9) {
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    const p = this.camera.position.clone().addScaledVector(_vDir, dist);
    return this.debugExplode(p.x, Math.max(0.4, p.y), p.z, { selfDamage: 0 });
  }

  debugEnemyExplode(x, y, z, opts = {}) {
    this.enemyExplode(new THREE.Vector3(x, y, z), opts);
    return this.getDebugState();
  }

  getDebugState() {
    const route = this.getRouteInfo();
    const sector = this.enemies.areaAtZ(this.player.pos.z);
    const hardInfo = this.getHardObjectiveInfo();
    const waypoint = this.getObjectiveWaypoint();
    const bossOnField = (typeId) =>
      this.enemies.enemies.filter((e) => e.alive && e.typeId === typeId).length +
      this.enemies.pending.filter((p) => p.typeId === typeId).length;
    return {
      state: this.state,
      aiming: !!this.player.aiming,
      selectedSupport: this.selectedSupport || null,
      supportInventory: { ...this.supportInventory },
      activeDeployables: this.deployables && Array.isArray(this.deployables.list)
        ? this.deployables.list.map((d) => ({
            id: d.id,
            kind: d.kind,
            alive: !!d.alive,
            hp: +Number(d.hp || 0).toFixed(1),
            maxHp: +Number(d.maxHp || 0).toFixed(1),
            pos: [Number((d.pos.x || 0).toFixed(2)), Number((d.pos.y || 0).toFixed(2)), Number((d.pos.z || 0).toFixed(2))],
            ttl: +Number(d.ttl ?? d.life ?? 0).toFixed(1),
          }))
        : [],
      deployableCooldowns: this.deployables && typeof this.deployables.getCooldown === 'function'
        ? {
            turret: +Number(this.deployables.getCooldown('turret') || 0).toFixed(2),
            drone: +Number(this.deployables.getCooldown('drone') || 0).toFixed(2),
            decoy: +Number(this.deployables.getCooldown('decoy') || 0).toFixed(2),
          }
        : { turret: 0, drone: 0, decoy: 0 },
      visorActive: !!(this.visor && this.visor.isActive),
      bootReady: !!this.bootReady,
      loadingPct: this._loadingPct || 0,
      difficulty: this.difficulty,
      difficultyLabel: this._difficultyLabel(),
      difficultyPreset: this.difficultyPreset,
      district: route.district,
      chunk: route.chunk,
      routeProgress: route.progress,
      targetDistance: route.dist,
      targetReached: this.world.target.reached,
      holdActive: this.hold.active,
      holdStarted: this.hold.started,
      holdProgress: this.hold.progress,
      holdTimeLeft: this.hold.timeLeft,
      holdPlayerInside: this.hold.playerInside,
      holdWavesDone: this.hold.wavesDone,
      holdWaveCount: this.hold.waveCount,
      holdDuration: this.hold.duration,
      holdHostilesLeft: this.hold.hostilesLeft || 0,
      holdKills: this.hold.kills || 0,
      holdFinaleSurge: !!this.hold.finaleSurge,
      holdFinaleTriggered: !!this.hold.finaleTriggered,
      holdFinaleSpawned: this.hold.finaleSpawned || 0,
      holdFinaleCap: this._finaleHordeCap(),
      holdFinaleTypesSeen: { ...(this.hold.finaleTypesSeen || {}) },
      hardObjectiveIndex: this.hardObjectiveIndex,
      hardObjectiveTitle: this._hardObjectivesEnabled() && hardInfo ? hardInfo.title : null,
      hardObjectiveProgress: this._hardObjectivesEnabled() && hardInfo ? hardInfo.progressText : '',
      hardObjectiveCount: this.hardObjectives.length,
      hardSectorInfo: this._hardObjectivesEnabled() && hardInfo && hardInfo.sector ? { ...hardInfo.sector } : null,
      hardGatesOpened: [...(this.hardGatesOpened || [])],
      hardSectionLock: this._hardObjectivesEnabled() && this.hardObjectiveIndex < HARD_SECTION_LOCK_Z.length
        ? {
            district: this.hardObjectiveIndex,
            z: +HARD_SECTION_LOCK_Z[this.hardObjectiveIndex].toFixed(2),
            locked: !(this.hardGatesOpened && this.hardGatesOpened[this.hardObjectiveIndex]),
            sectorsCleared: this._districtClearedCount(this.hardObjectiveIndex),
            sectorsRequired: HARD_SECTION_SECTORS_REQUIRED,
          }
        : null,
      objectiveWaypoint: waypoint
        ? {
            x: +waypoint.x.toFixed(2),
            y: +waypoint.y.toFixed(2),
            z: +waypoint.z.toFixed(2),
            kind: waypoint.kind,
            label: waypoint.label,
            target: waypoint.target || null,
            sector: waypoint.sector || null,
            gate: waypoint.gate || null,
            outside: !!waypoint.outside,
            inside: !!waypoint.inside,
          }
        : null,
      checkpointIndex: this.checkpoint ? this.checkpoint.index : -1,
      checkpointName: this.checkpoint ? this.checkpoint.name : null,
      checkpointRespawns: this.checkpointRespawns,
      deathTimer: +this.deathTimer.toFixed(2),
      deathTotal: this.deathTotal,
      deathCanRespawn: !!this.deathCanRespawn,
      deathCheckpointName: this.deathCheckpointName,
      deathCause: this.deathCause || null,
      deathScreenOpen: !!(document.getElementById('death-screen') && document.getElementById('death-screen').classList.contains('show')),
      kills: this.kills || 0,
      bossKills: this.bossKills || 0,
      extractionT: +this.clearTimer.toFixed(2),
      extractionActive: !!this._extraction,
      extractionPan: this._extraction
        ? {
            t: +this.clearTimer.toFixed(2),
            angle: +Number(this._extraction.panAngle ?? 0).toFixed(3),
            yaw: +this.player.yaw.toFixed(3),
            pitch: +this.player.pitch.toFixed(3),
            yawSweep: +Number(this._extraction.yawSweep ?? 0).toFixed(3),
            pitchDown: +Number(this._extraction.pitchDown ?? 0).toFixed(3),
            x: +this.camera.position.x.toFixed(2),
            y: +this.camera.position.y.toFixed(2),
            z: +this.camera.position.z.toFixed(2),
            targetX: +Number(this._extraction.targetX).toFixed(2),
            targetY: +Number(this._extraction.baseY).toFixed(2),
            targetZ: +Number(this._extraction.targetZ).toFixed(2),
            playerInBeam: !!this._extraction.playerInBeam,
            beamDist: +Number(this._extraction.beamDist ?? 0).toFixed(2),
            camOffsetXZ: +Number(this._extraction.camOffsetXZ ?? 0).toFixed(2),
            hordeAlive: this.enemies ? this.enemies.count : 0,
            fov: +this.camera.fov.toFixed(2),
            topUpRemaining: this._extraction.topUpRemaining || 0,
            topUpQueued: this._extraction.topUpQueued || 0,
          }
        : null,
      extractionHorde: this._extraction
        ? {
            alive: this.enemies.count,
            pending: this.enemies.pending.length,
            total: this.enemies.count + this.enemies.pending.length,
            topUpQueued: this._extraction.topUpQueued || 0,
            topUpTypes: { ...(this._extraction.topUpTypes || {}) },
          }
        : null,
      tractorBeamVisible: !!(this._tractor && this._tractor.group.visible),
      playerPos: [+this.player.pos.x.toFixed(2), +this.player.pos.y.toFixed(2), +this.player.pos.z.toFixed(2)],
      giantsSpawned: this.bossSpawnCounts.giant || 0,
      behemothsSpawned: this.bossSpawnCounts.behemoth || 0,
      carriersSpawned: this.bossSpawnCounts.carrier || 0,
      bossOnField: {
        giant: bossOnField('giant'),
        behemoth: bossOnField('behemoth'),
        carrier: bossOnField('carrier'),
      },
      loadedChunks: [...this.world.chunks.keys()].sort(),
      pendingSpawns: this.enemies.pending.length,
      areaCleared: this.enemies.clearedCount,
      areaTotal: this.enemies.totalAreas,
      currentSector: sector
        ? { kills: sector.kills, quota: sector.quota, cleared: sector.cleared, label: sector.label }
        : null,
      allAreasCleared: this.enemies.clearedCount >= this.enemies.totalAreas,
      beamVisible: this.beamCore.visible,
      railBeamVisible: this.railCore.visible,
      laserCharge: +clamp(this.arcCharge || 0, 0, 1).toFixed(3),
      laserOverloadCount: this.laserOverloadCount || 0,
      laserOverloadCooldown: +Math.max(0, this.arcOverloadCooldown || 0).toFixed(2),
      laserOverdrive: !!this.arcOverdrive,
      laserOverdriveT: +Math.max(0, this.arcOverdriveT || 0).toFixed(2),
      laserOverdriveCount: this.laserOverdriveCount || 0,
      laserOverdriveChains: this.arcOverdriveChains || 0,
      laserBattery: +(this.launcher.ammo / Math.max(1, this.launcher.def.magSize)).toFixed(3),
      laserBatteryPct: Math.round((this.launcher.ammo / Math.max(1, this.launcher.def.magSize)) * 100),
      activeVortices: this.gravity ? this.gravity.activeCount : 0,
      activeVortexCount: this.gravity ? this.gravity.activeCount : 0,
      gravityMarkers: this.gravity ? this.gravity.markerCount : 0,
      gravityTarget: this.gravity && this.gravity.target
        ? {
            x: +this.gravity.target.x.toFixed(2),
            y: +this.gravity.target.y.toFixed(2),
            z: +this.gravity.target.z.toFixed(2),
          }
        : null,
      vortexCenterY: this.gravity ? +Number(this.gravity.centerY || 0).toFixed(2) : 0,
      gravityPulls: this.gravity ? this.gravity.pulls : 0,
      gravityPlayerPulls: this.gravity ? this.gravity.playerPulls : 0,
      gravitySelfKills: this.gravity ? this.gravity.selfKills : 0,
      gravityWarnings: this.gravity ? this.gravity.warnings : 0,
      gravityOpened: this.gravity ? this.gravity.opened : 0,
      gravityImplosions: this.gravity ? this.gravity.implosions : 0,
      gravityLastImplosion: this.gravity ? this.gravity.lastImplosion : null,
      gravityShredded: this.gravity ? this.gravity.shredded : 0,
      gravityShreddedBosses: this.gravity ? this.gravity.shreddedBosses : 0,
      gravityExecuted: this.gravity ? this.gravity.executed : 0,
      gravityExecutedBosses: this.gravity ? this.gravity.executedBosses : 0,
      gravityEnemySpins: this.gravity ? this.gravity.enemySpins : 0,
      gravityMaxSpinAngle: this.gravity ? +Number(this.gravity.maxSpinAngle || 0).toFixed(2) : 0,
      gravityCaughtSpins: this.gravity && this.gravity.spinState ? this.gravity.spinState.size : 0,
      gravityLastShred: this.gravity ? this.gravity.lastShred : null,
      gravityObjectPulls: this.gravity ? this.gravity.objectPulls : 0,
      gravitySwallowed: this.gravity ? { ...this.gravity.swallowed } : { barrels: 0, cars: 0, blocks: 0, deployables: 0 },
      gravitySwallowedBarrels: this.gravity ? this.gravity.swallowed.barrels : 0,
      gravitySwallowedCars: this.gravity ? this.gravity.swallowed.cars : 0,
      gravitySwallowedBlocks: this.gravity ? this.gravity.swallowed.blocks : 0,
      gravitySwallowedDeployables: this.gravity ? this.gravity.swallowed.deployables : 0,
      gravitySwallowedTotal: this.gravity ? this.gravity.swallowedTotal : 0,
      gravitySwallowedScore: this.gravity ? this.gravity.swallowedScore : 0,
      gravitySwallowEvents: this.gravity ? this.gravity.swallowEvents : 0,
      gravityLastSwallowed: this.gravity ? this.gravity.lastSwallowed : null,
      gravityOrbiting: this.gravity ? this.gravity.orbitingCounts : { barrels: 0, cars: 0, blocks: 0, deployables: 0 },
      gravityOrbitingBarrels: this.gravity ? this.gravity.orbitingCounts.barrels : 0,
      gravityOrbitingCars: this.gravity ? this.gravity.orbitingCounts.cars : 0,
      gravityOrbitingBlocks: this.gravity ? this.gravity.orbitingCounts.blocks : 0,
      gravityOrbitingDeployables: this.gravity ? this.gravity.orbitingCounts.deployables : 0,
      gravityOrbitingTotal: this.gravity ? this.gravity.orbitingTotal : 0,
      gravityWarpOverlay: (() => {
        const el = typeof document !== 'undefined' ? document.getElementById('gravity-warp-overlay') : null;
        return !!el && el.style.display !== 'none' && Number(el.style.opacity || 0) > 0.01;
      })(),
      lancetBurns: this.lancet ? this.lancet.burnCount : 0,
      lancetBursts: this.lancet ? this.lancet.bursts : 0,
      lancetRefunds: this.lancet ? this.lancet.refunds : 0,
      lancetBurnTicks: this.lancet ? this.lancet.burnTicks : 0,
      lancetChains: this.lancet ? this.lancet.chains : 0,
      lancetLastBurst: this.lancet ? this.lancet.lastBurst : null,
      destroyedTotal: this.world.destroyedCount,
      regenDelay: this.player.regenDelay,
      regenerating: !!this.player.regenerating,
      jetFuel: this.player.jetFuel,
      jetMaxFuel: this.player.jetMaxFuel,
      jetActive: !!this.player.jetActive,
      jetReady: !!this.player.jetReady,
      jetRegenDelay: this.player.jetRegenDelay,
      jetCooldown: this.player.jetCooldown,
      slamActive: !!this.player.slamActive,
      slamCooldown: this.player.slamCooldown,
      slamCount: this.player.slamCount,
      rocketJumpT: this.player.rocketJumpT,
      minesOnField: this.enemies && Array.isArray(this.enemies.mines) ? this.enemies.mines.length : 0,
      bossInfo: this.enemies && typeof this.enemies.getBossInfo === 'function' ? this.enemies.getBossInfo() : null,
      locked: this.locked,
      fallback: this.fallback,
      score: this.score,
      elapsed: this.elapsed,
      finishTime: this.finishTime,
      blocksRemaining: this.world.blocks.size,
      totalBlocks: this.world.totalBlocks,
      destroyed: this.world.destroyedCount,
      progress: this.world.progress,
      chainCount: this.chainCount,
      chainTimer: this.chainTimer,
      maxChain: this.maxChain,
      health: this.player.health,
      weapon: this.launcher.current,
      ammo: this.launcher.ammo,
      magSize: this.launcher.def.magSize,
      reloading: this.launcher.reloading,
      cooldown: this.launcher.cooldown,
      player: {
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
      },
      barrelsAlive: this.world.barrels.filter((b) => !b.dead).length,
      barrelsArmed: this.world.barrels.filter((b) => b.armed && !b.dead).length,
      carsAlive: this.world.cars.list.filter((c) => c.alive).length,
      carsArmed: this.world.cars.list.filter((c) => c.alive && c.armed).length,
      ownedWeapons: [...this.ownedWeapons],
      overdriveTimer: this.overdriveTimer,
      shield: this.player.shield,
      shieldTimer: this.player.shieldTimer,
      pickupsOnGround: this.pickups ? this.pickups.pickups.length : 0,
      weaponCases: this.weaponPickups.length,
      encountersDone: this.encounters.filter((e) => e.done).length,
      districtMechanics: this.districts && typeof this.districts.getDebugState === 'function' ? this.districts.getDebugState() : null,
      expansionSpawnsDone: this.expansionSpawns ? this.expansionSpawns.filter((s) => s.done).length : 0,
      expansionSpawnsTotal: this.expansionSpawns ? this.expansionSpawns.length : 0,
      encountersTotal: this.encounters.length,
      enemiesAlive: this.enemies.count,
      enemyProjectiles: this.enemies.projectiles.length,
      falling: this.world.falling.length,
      rockets: this.rockets.rockets.length,
      feedback: this.getFeedbackDebugState(),
      best: this.best,
    };
  }

  /** Feedback/VFX telemetry: shake, lens grime, movement dash overlay, debris, jet FX. */
  getFeedbackDebugState() {
    return {
      shake: this.player && typeof this.player.getShakeDebug === 'function' ? this.player.getShakeDebug() : null,
      lens: this.lensFx ? this.lensFx.getDebugState() : null,
      movement: this.movementFx ? this.movementFx.getDebugState() : null,
      debris: this.fx && this.fx.debris && typeof this.fx.debris.stats === 'function' ? this.fx.debris.stats() : null,
      jetFx: this.fx
        ? {
            bursts: this.fx.jetIgniteBursts || 0,
            particles: this.fx.jetIgniteParticles || 0,
            streaks: this.fx.jetIgniteStreaks || 0,
            rings: this.fx.jetIgniteRings || 0,
            last: this.fx.lastJetIgnite || null,
          }
        : null,
      fov: +this.camera.fov.toFixed(2),
      fovKick: +this.fovKick.toFixed(3),
    };
  }

  _installDebugApi() {
    const game = this;
    window.__BREAKPOINT__ = {
      game,
      start: () => game.debugStart(),
      fire: () => game.tryFire(),
      reload: () => game.tryReload(),
      selectWeapon: (id) => {
        if (SUPPORT[id]) return game.selectSupport(id);
        if (!WEAPONS[id]) return false;
        game.ownedWeapons.add(id);
        game.hud.setUnlocked(game.ownedWeapons);
        const wasSupport = !!game.selectedSupport;
        game.selectedSupport = null;
        if (game.launcher && game.launcher.setVisible) game.launcher.setVisible(true);
        const prev = game.launcher.current;
        const ok = prev === id && wasSupport ? true : game.launcher.select(id);
        if (ok) {
          if (prev !== id || wasSupport) {
            game._resetArcState(true);
            game.hideLaserBeam();
            game.hideRailBeam();
          }
          game.audio.weaponSwitch();
        }
        game.hud.update(game);
        return ok;
      },
      giveSupport: (type = 'turret', count = 1) => {
        const def = SUPPORT[type];
        if (!def || !game.supportInventory) return false;
        const max = def.maxCarry ?? 3;
        const next = Math.max(0, Math.min(max, (game.supportInventory[type] || 0) + count));
        game.supportInventory[type] = next;
        game.hud.update(game);
        return next;
      },
      selectSupport: (type) => game.selectSupport(type),
      deploySupport: () => game.tryDeploySupport(),
      deployables: () => game.deployables,
      visor: () => game.visor,
      lensFx: game.lensFx,
      movementFx: game.movementFx,
      feedback: () => game.getFeedbackDebugState(),
      shake: () => game.player.getShakeDebug(),
      debris: () => game.fx.debris.stats(),
      unlockAll: () => {
        for (const id of WEAPON_SUPPLY_ORDER) game.ownedWeapons.add(id);
        game.hud.setUnlocked(game.ownedWeapons);
        game.hud.update(game);
      },
      applyPickup: (type) => game.applyPickup(type),
      spawnWeaponCase: (id, chunk = null) => {
        const k = chunk === null ? game.world.chunkIndexAtZ(game.player.pos.z) : chunk;
        return game._spawnWeaponPickup(id, k, 0) ? true : false;
      },
      explodeAt: (x, y, z, opts) => game.debugExplode(x, y, z, opts),
      explodeAhead: (dist, opts) => game.debugExplodeAhead(dist ?? 9, opts),
      enemyExplodeAt: (x, y, z, opts) => game.debugEnemyExplode(x, y, z, opts),
      spawnEnemy: (type = 'scout', x = null, y = null, z = null) => {
        let pos = null;
        if (x !== null && z !== null) {
          const gy = game.world.groundHeightAt(x, z);
          const spec = ENEMIES.types[type] || ENEMIES.types.scout;
          pos = { x, y: y !== null ? y : gy + (spec.ground ? spec.centerH : spec.hover), z, groundY: gy };
        }
        const e = game.enemies._spawnEnemy(type, pos);
        if (!e) return null;
        e.spawning = false;
        e.spawnT = 1;
        e.root.scale.setScalar(e.spec.scale);
        return e.id;
      },
      hurt: (amount) => game.hurtPlayer(amount, new THREE.Vector3(game.player.pos.x, game.player.pos.y, game.player.pos.z - 1), 2, 0.5),
      queueSpawn: (type = 'scout') => {
        const pos = game.enemies._pickSpawn(type);
        if (!pos) return null;
        game.enemies._queueSpawn(type, pos, 1.0);
        return pos;
      },
      setPlayer: (x, z, yaw = 0, pitch = 0, y = null) => {
        game.world.updateChunks(z);
        const py = y === null || y === undefined ? game.world.groundHeightAt(x, z) : y;
        game.player.pos.set(x, py, z);
        game.player.vel.set(0, 0, 0);
        game.player.yaw = yaw;
        game.player.pitch = pitch;
        game.player.grounded = true;
        game.player.wasInWater = false;
        game.player.syncCamera();
      },
      forceWin: () => {
        game.beginClear();
      },
      forceLose: () => {
        game.hurtPlayer(999, new THREE.Vector3(game.player.pos.x, game.player.pos.y, game.player.pos.z - 1), 0, 0.6);
      },
      completeObjective: () => {
        if (!game.hardObjectives.length || game.hardObjectiveIndex >= game.hardObjectives.length) {
          return game.getDebugState();
        }
        const idx = game.hardObjectiveIndex;
        const objective = game.hardObjectives[idx];
        if (idx === HARD_BEACON_OBJECTIVE_INDEX) {
          if (game.hold.active) game._finishHold();
        } else if (objective && objective.checkpointIndex != null) {
          game.hardCheckpointsReached[objective.checkpointIndex] = true;
          game._completeHardObjective(idx, objective.checkpointIndex);
        }
        game.hud.update(game);
        return game.getDebugState();
      },
      setHoldProgress: (frac) => {
        if (!game.hold.active) return game.getDebugState();
        game.hold.progress = clamp(Number.isFinite(frac) ? frac : 0, 0, 1);
        game.hold.timeLeft = Math.max(0, (1 - game.hold.progress) * game.hold.duration);
        return game.getDebugState();
      },
      respawnCheckpoint: () => {
        const ok = game.respawnAtCheckpoint();
        return { ok, state: game.getDebugState() };
      },
      setDifficulty: (mode) => {
        if (!game.setDifficulty(mode)) return false;
        return game.getDebugState();
      },
      state: () => game.getDebugState(),
      moveReport: (reason = 'manual', note = '') => game.buildMoveReport(reason, note),
      openMoveReport: () => game.captureMovementReport('manual'),
      areas: () => game.enemies.getAreaStatus(),
      enemies: () => game.enemies,
      pickups: game.pickups,
      world: game.world,
      fx: game.fx,
      carSystem: game.world.cars,
      integrity: () => game.world.integrityCheck(),
    };
  }
}

// Boot after the loading screen has had a chance to paint (two frames), then
// Game runs its async preload pass before revealing the menu.
function bootBreakpoint() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      new Game();
    });
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootBreakpoint);
} else {
  bootBreakpoint();
}
