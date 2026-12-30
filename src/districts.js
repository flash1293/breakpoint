// Per-district gameplay mechanics module.
//
// Owns transient district-specific hazards/events plus their FX pools:
//   0 HARBOR ROW  -> MONSOON SURGE: rain/fog/storm cycle, telegraphed lightning
//                    strikes near player/enemies/barrels, crosswind gusts.
//   1 IRONWORKS   -> FURNACE PRESSURE: pressure surge spawning telegraphed
//                    steam vents that launch the player and stun enemies.
//   2 OLD TOWN    -> GASLIGHT ECLIPSE: drifting gas pockets registered as
//                    EnemySystem expTargets (shoot/explode to ignite + chain)
//                    plus a periodic violet eclipse overlay.
//   3 CIVIC MILE  -> AEGIS SWEEP: telegraphed cyan/red floor strips followed
//                    by two fast energy fence walls sweeping the avenue.
//   4 THE CORE    -> REACTOR PULSES: 2 s telegraph then a large expanding
//                    shockwave ring that can be jumped, jetted or blocked.
//
// Baseline district visuals/lighting live in world.js. Everything here is
// pooled/reused, runs only while `game.state === 'playing'` and the player is
// inside the matching corridor chunk, and cleans up on pause-skip, leave,
// clear/death and reset.
import * as THREE from 'three';
import { CHUNK_LEN, NUM_CHUNKS } from './config.js';

const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI * 2;
const rr = (a, b) => a + Math.random() * (b - a);

const DISTRICT_IDS = ['harbor', 'ironworks', 'oldtown', 'civic', 'core'];
const DISTRICT_NAMES = ['HARBOR ROW', 'IRONWORKS', 'OLD TOWN', 'CIVIC MILE', 'THE CORE'];

const ENTRY_DELAY = { harbor: 4.0, ironworks: 4.5, oldtown: 4.0, civic: 4.5, core: 6.5 };

const HARBOR = {
  calmPre: 14.0,
  warningDur: 3.0,
  stormDur: 11.0,
  strikeMin: 2.2,
  strikeMax: 3.2,
  telegraph: 0.95,
  radius: 5.0,
  blockDamage: 80,
  enemyDamage: 82,
  stun: 0.8,
  playerRadius: 5.0,
  playerDamage: 12,
  gustWarn: 1.2,
  gustDur: 0.55,
  gustPush: 62,
  gustAirPush: 6.5,
  rainCount: 180,
  maxTelegraphs: 4,
  maxFlashes: 4,
};

const IRONWORKS = {
  calmPre: 12.0,
  warningDur: 2.8,
  surgeDur: 7.2,
  ventIntervalMin: 1.45,
  ventIntervalMax: 1.95,
  telegraph: 1.1,
  afterDur: 0.62,
  ventRadius: 3.2,
  playerRadius: 3.2,
  playerDamage: 10,
  launchUp: 9.4,
  launchOut: 3.0,
  enemyRadius: 6.0,
  enemyDamage: 60,
  stun: 0.8,
  blockRadius: 3.2,
  blockDamage: 45,
  igniteRadius: 4.6,
  maxVents: 8,
};

const OLDT = {
  eclipseCycle: 30.0,
  eclipseDur: 8.0,
  eclipseWarmup: 22.0,
  gasMin: 6.5,
  gasMax: 9.5,
  gasEclipseMin: 3.6,
  gasEclipseMax: 5.2,
  pocketLifeMin: 7.0,
  pocketLifeMax: 9.0,
  pocketRadius: 1.5,
  maxPockets: 5,
  blastRadius: 6.0,
  blockDamage: 130,
  enemyDamage: 160,
  playerDamage: 38,
  playerFalloffRadius: 7.0,
  chainRadius: 8.0,
  maxIgnitionRings: 4,
};

const CIVIC = {
  idleInterval: 14.0,
  warningDur: 1.1,
  activeDur: 1.6,
  speed: 18.0,
  halfWidth: 16.8,
  height: 1.25,
  jumpSafeHeight: 1.15,
  beamAOffset: 10.0,
  beamBOffset: 18.0,
  playerDamage: 12,
  playerKnock: 6.0,
  slowDur: 1.2,
  slowFactor: 0.55,
  enemyDamage: 50,
  bossDamage: 35,
  enemyStun: 1.2,
  bossStun: 0.5,
};

const CORE = {
  telegraphDur: 2.0,
  interval: 14.0,
  accelInterval: 9.0,
  speed: 18.0,
  accelSpeed: 20.0,
  maxRadius: 105.0,
  playerDamage: 16,
  airSafeHeight: 1.0,
  enemyDamage: 42,
  bossEnemyDamage: 30,
  enemyStun: 0.8,
  bossEnemyStun: 0.35,
  flashDur: 0.42,
};

const HARBOR_OVERLAY_BG =
  'linear-gradient(180deg, rgba(4,10,24,0.5), rgba(4,12,26,0.14) 45%, rgba(4,10,22,0.4))';
const IRONWORKS_OVERLAY_BG =
  'radial-gradient(ellipse at 50% 118%, rgba(255,112,30,0.55), rgba(120,30,10,0.18) 46%, transparent 72%)';
const OLDT_OVERLAY_BG =
  'radial-gradient(ellipse at center, rgba(28,8,52,0.2) 28%, rgba(10,2,26,0.86) 100%)';
const CORE_OVERLAY_BG =
  'radial-gradient(ellipse at center, transparent 48%, rgba(255,38,80,0.5) 100%)';

// Scratch state reused by every hot path (no per-frame allocations).
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vSrc = new THREE.Vector3();
const _vBlock = new THREE.Vector3();
const _vPulseDir = new THREE.Vector3();
const _cFog = new THREE.Color();
const _cFog2 = new THREE.Color();
const _pick = { x: 0, z: 0 };
const _chest = { x: 0, y: 0, z: 0 };

export class DistrictMechanics {
  constructor(game) {
    this.game = game;
    this.district = 0;
    this.districtId = DISTRICT_IDS[0];
    this.phase = 'idle';
    this.phaseT = 0;
    this.cycleT = 0;
    this.time = 0;
    this.activeDistrict = -1;
    this.engaged = false;
    this.enabled = true;

    this._built = false;
    this._overlay = null;
    this._overlayBg = '';
    this._overlayOp = -1;
    this._fogBase = null;

    this.harbor = null;
    this.ironworks = null;
    this.oldtown = null;
    this.civic = null;
    this.core = null;
    this.rain = null;

    this._initState();
    this._ensureScene();
  }

  // =========================================================================
  // Lifecycle
  // =========================================================================

  reset() {
    this.time = 0;
    this.district = 0;
    this.districtId = DISTRICT_IDS[0];
    this._deactivate();
    this._initState();
  }

  update(dt) {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    this.time += step;
    const game = this.game;
    if (!game || !game.world || !game.player) return;
    if (!this._built) this._ensureScene();

    const cur = game.world.chunkIndexAtZ(game.player.pos.z);
    this.district = cur;
    this.districtId = DISTRICT_IDS[cur] || 'harbor';

    if (!this.enabled) {
      if (this.activeDistrict !== -1) this._deactivate();
      this.phase = 'idle';
      this.phaseT = 0;
      this.engaged = false;
      this._clearOverlay();
      this._restoreFog();
      return;
    }

    const playing = game.state === 'playing' && !game.player.dead;
    if (!playing) {
      if (this.activeDistrict !== -1) this._deactivate();
      this.phase = 'idle';
      this.engaged = false;
      this._clearOverlay();
      this._restoreFog();
      return;
    }

    if (this.activeDistrict !== cur) this._enterDistrict(cur);
    this.engaged = true;
    this.cycleT += step;

    switch (cur) {
      case 0:
        this._updateHarbor(step);
        this.phase = this.harbor.phase;
        this.phaseT = this.harbor.phaseT;
        break;
      case 1:
        this._updateIronworks(step);
        this.phase = this.ironworks.phase;
        this.phaseT = this.ironworks.phaseT;
        break;
      case 2:
        this._updateOldTown(step);
        this.phase = this.oldtown.eclipse ? 'eclipse' : 'calm';
        this.phaseT = this.oldtown.eclipse ? this.oldtown.eclipseT : this.oldtown.eclipseTimer;
        break;
      case 3:
        this._updateCivic(step);
        this.phase = this.civic.phase;
        this.phaseT = this.civic.phaseT;
        break;
      case 4:
        this._updateCore(step);
        this.phase = this.core.phase;
        this.phaseT = this.core.phaseT;
        break;
      default:
        this.phase = 'idle';
        break;
    }
  }

  _enterDistrict(k) {
    this._deactivate();
    this.activeDistrict = k;
    this.district = k;
    this.districtId = DISTRICT_IDS[k] || 'harbor';
    this.phase = 'idle';
    this.phaseT = 0;
    this.cycleT = 0;
    if (k === 0) {
      this.harbor.phase = 'calm';
      this.harbor.phaseT = 0;
      this.harbor.entry = true;
      this.harbor.rainK = 0;
    } else if (k === 1) {
      this.ironworks.phase = 'calm';
      this.ironworks.phaseT = 0;
      this.ironworks.entry = true;
    } else if (k === 2) {
      this.oldtown.eclipse = false;
      this.oldtown.eclipseT = 0;
      this.oldtown.eclipseVis = 0;
      this.oldtown.eclipseTimer = OLDT.eclipseWarmup;
      this.oldtown.gasTimer = ENTRY_DELAY.oldtown;
    } else if (k === 3) {
      this.civic.phase = 'idle';
      this.civic.phaseT = 0;
      this.civic.timer = ENTRY_DELAY.civic;
    } else if (k === 4) {
      this._coreInitSource();
      this.core.phase = 'idle';
      this.core.phaseT = 0;
      this.core.timer = ENTRY_DELAY.core;
      this.core.accelerated = false;
    }
  }

  _deactivate() {
    this._clearHarbor();
    this._clearIronworks();
    this._clearOldTown();
    this._clearCivic();
    this._clearCore();
    this._clearOverlay();
    this._restoreFog();
    this.activeDistrict = -1;
    this.phase = 'idle';
    this.phaseT = 0;
    this.cycleT = 0;
  }

  // =========================================================================
  // Scene pools
  // =========================================================================

  _ensureScene() {
    if (this._built) return;
    const game = this.game;
    if (!game || !game.scene) return;
    this._built = true;

    this.group = new THREE.Group();
    this.group.name = 'district-mechanics-fx';
    game.scene.add(this.group);

    const glowTex = game.fx && game.fx.glowTexture ? game.fx.glowTexture : null;
    const geo = {
      ringBand: new THREE.RingGeometry(0.78, 1.0, 48).rotateX(-Math.PI / 2),
      ringThin: new THREE.RingGeometry(0.93, 1.0, 64).rotateX(-Math.PI / 2),
      plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true),
      gas: new THREE.IcosahedronGeometry(1, 1),
    };
    this._geo = geo;

    const additive = (color, opacity = 0) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      });
    const glowSprite = (color) => {
      const mat = new THREE.SpriteMaterial({
        map: glowTex,
        color,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      return sprite;
    };
    const addMesh = (geometry, mat) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      return mesh;
    };

    // ---- HARBOR ROW: lightning telegraph rings, strike flashes, rain ------
    this.harbor.telegraphs = [];
    for (let i = 0; i < HARBOR.maxTelegraphs; i++) {
      const outer = addMesh(geo.ringBand, additive(0x8fe6ff, 0));
      const inner = addMesh(geo.ringThin, additive(0xeaffff, 0));
      const sprite = glowSprite(0xaee8ff);
      this.harbor.telegraphs.push({
        active: false,
        t: 0,
        dur: HARBOR.telegraph,
        x: 0,
        y: 0,
        z: 0,
        outer,
        inner,
        sprite,
      });
    }
    this.harbor.flashes = [];
    for (let i = 0; i < HARBOR.maxFlashes; i++) {
      const col = addMesh(geo.cyl, additive(0xd8f4ff, 0));
      const sprite = glowSprite(0xbfefff);
      this.harbor.flashes.push({ active: false, t: 0, dur: 0.2, x: 0, y: 0, z: 0, col, sprite });
    }
    this._buildRain();

    // ---- IRONWORKS: steam vent telegraphs + eruption columns ---------------
    this.ironworks.vents = [];
    for (let i = 0; i < IRONWORKS.maxVents; i++) {
      const ring = addMesh(geo.ringBand, additive(0xff8a3a, 0));
      const inner = addMesh(geo.ringThin, additive(0xffe0b0, 0));
      const sprite = glowSprite(0xffb066);
      const column = addMesh(geo.cyl, additive(0xffc07a, 0));
      this.ironworks.vents.push({
        active: false,
        state: 'telegraph',
        t: 0,
        dur: IRONWORKS.telegraph,
        x: 0,
        y: 0,
        z: 0,
        wispT: 0,
        erupted: false,
        ring,
        inner,
        sprite,
        column,
      });
    }

    // ---- OLD TOWN: gas pockets + ignition rings ----------------------------
    this.oldtown.pockets = [];
    for (let i = 0; i < OLDT.maxPockets; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc8ff5a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo.gas, mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      const sprite = glowSprite(0xc8ff5a);
      const ring = addMesh(geo.ringBand, additive(0xc8ff5a, 0));
      const pos = new THREE.Vector3();
      const slot = {
        index: i,
        active: false,
        igniting: false,
        pos,
        baseY: 0,
        age: 0,
        life: 8,
        driftX: 0,
        driftZ: 0,
        phase: 0,
        wispT: 0,
        mesh,
        sprite,
        ring,
        target: null,
      };
      slot.target = {
        id: `district-gas-${i}`,
        kind: 'gasPocket',
        pos,
        radius: OLDT.pocketRadius,
        alive: false,
        takeDamage: () => {
          if (!slot.active || slot.igniting) return { hit: false, killed: false };
          this._ignitePocket(slot, 0);
          return { hit: true, killed: true };
        },
      };
      this.oldtown.pockets.push(slot);
    }
    this.oldtown.igniteRings = [];
    for (let i = 0; i < OLDT.maxIgnitionRings; i++) {
      const mesh = addMesh(geo.ringThin, additive(0xe6ff7a, 0));
      this.oldtown.igniteRings.push({ active: false, t: 0, dur: 0.5, x: 0, y: 0, z: 0, radius: 7.4, mesh });
    }

    // ---- CIVIC MILE: two sweeping energy fence beams ------------------------
    this.civic.beams = [];
    for (let i = 0; i < 2; i++) {
      const fence = addMesh(geo.box, additive(0x6ff2ff, 0));
      const rail = addMesh(geo.box, additive(0xf4ffff, 0));
      const floor = addMesh(geo.plane, additive(0x57e6ff, 0));
      const warn = addMesh(geo.plane, additive(0xff445a, 0));
      const ghost = addMesh(geo.box, additive(0xff445a, 0));
      floor.renderOrder = 4;
      warn.renderOrder = 4;
      this.civic.beams.push({
        index: i,
        dir: 1,
        z: 0,
        prevZ: 0,
        startZ: 0,
        fence,
        rail,
        floor,
        warn,
        ghost,
      });
    }

    // ---- THE CORE: reactor telegraph + expanding shockwave ring -------------
    this.core.srcRing = addMesh(geo.ringBand, additive(0xff4a6e, 0));
    this.core.srcInner = addMesh(geo.ringThin, additive(0xffd0d8, 0));
    this.core.srcCol = addMesh(geo.cyl, additive(0xff6a8a, 0));
    this.core.srcSprite = glowSprite(0xff5a7a);
    this.core.flashCol = addMesh(geo.cyl, additive(0xffe0e6, 0));
    this.core.ringMesh = addMesh(geo.ringThin, additive(0xff3a6e, 0));
    this.core.ringMesh2 = addMesh(geo.ringThin, additive(0x35e6ff, 0));
    this.core.wallMesh = addMesh(geo.cyl, additive(0xff5a7a, 0));
  }

  _buildRain() {
    const count = HARBOR.rainCount;
    const positions = new Float32Array(count * 6);
    const geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attr);
    const mat = new THREE.LineBasicMaterial({
      color: 0xa9d6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const lines = new THREE.LineSegments(geometry, mat);
    lines.frustumCulled = false;
    lines.visible = false;
    lines.renderOrder = 8;
    this.group.add(lines);
    this.rain = {
      lines,
      geo: geometry,
      mat,
      attr,
      count,
      positions,
      drops: new Float32Array(count * 5),
      seeded: false,
    };
  }

  // =========================================================================
  // Shared helpers
  // =========================================================================

  _initState() {
    this._resetHarbor();
    this._resetIronworks();
    this._resetOldTown();
    this._resetCivic();
    this._resetCore();
    this._deactivateVisualsOnly();
  }

  _resetHarbor() {
    const prev = this.harbor;
    this.harbor = {
      phase: 'calm',
      phaseT: 0,
      entry: true,
      strikeTimer: 0,
      gustState: 'none',
      gustT: 0,
      gustDur: 0,
      gustDirX: 1,
      gustDirZ: 0,
      gustIndex: 2,
      gustFxT: 0,
      rainK: 0,
      lastGustToast: -99,
      telegraphs: prev && prev.telegraphs ? prev.telegraphs : [],
      flashes: prev && prev.flashes ? prev.flashes : [],
      stats: { strikes: 0, enemiesHit: 0, playerHits: 0, gusts: 0, blocksDestroyed: 0 },
    };
  }

  _resetIronworks() {
    const prev = this.ironworks;
    this.ironworks = {
      phase: 'calm',
      phaseT: 0,
      entry: true,
      ventTimer: 0,
      fxT: 0,
      vents: prev && prev.vents ? prev.vents : [],
      stats: { vents: 0, eruptions: 0, enemiesHit: 0, playerHits: 0, playerLaunches: 0, barrelsArmed: 0 },
    };
  }

  _resetOldTown() {
    const prev = this.oldtown;
    this.oldtown = {
      eclipse: false,
      eclipseT: 0,
      eclipseVis: 0,
      eclipseTimer: OLDT.eclipseWarmup,
      gasTimer: ENTRY_DELAY.oldtown,
      pockets: prev && prev.pockets ? prev.pockets : [],
      igniteRings: prev && prev.igniteRings ? prev.igniteRings : [],
      pending: [],
      lastToast: -99,
      stats: { spawned: 0, ignited: 0, explosions: 0, chains: 0, playerHits: 0, enemiesKilled: 0, blocksDestroyed: 0 },
    };
  }

  _resetCivic() {
    const prev = this.civic;
    this.civic = {
      phase: 'idle',
      phaseT: 0,
      timer: ENTRY_DELAY.civic,
      anchorZ: 0,
      baseY: 0,
      hitCooldown: 0,
      hitEnemies: new Set(),
      sparkT: 0,
      beams: prev && prev.beams ? prev.beams : [],
      stats: { sweeps: 0, playerHits: 0, enemyHits: 0, beamsFired: 0 },
    };
  }

  _resetCore() {
    const prev = this.core;
    this.core = {
      phase: 'idle',
      phaseT: 0,
      timer: ENTRY_DELAY.core,
      srcX: 0,
      srcY: 0,
      srcZ: 0,
      srcSet: false,
      ringR: 0,
      prevR: 0,
      speed: CORE.speed,
      maxR: CORE.maxRadius,
      accelerated: false,
      playerHit: false,
      enemyHitIds: new Set(),
      srcPulseT: 0,
      ringSparkT: 0,
      flashT: 0,
      flashX: 0,
      flashY: 0,
      flashZ: 0,
      srcRing: prev && prev.srcRing ? prev.srcRing : null,
      srcInner: prev && prev.srcInner ? prev.srcInner : null,
      srcCol: prev && prev.srcCol ? prev.srcCol : null,
      srcSprite: prev && prev.srcSprite ? prev.srcSprite : null,
      flashCol: prev && prev.flashCol ? prev.flashCol : null,
      ringMesh: prev && prev.ringMesh ? prev.ringMesh : null,
      ringMesh2: prev && prev.ringMesh2 ? prev.ringMesh2 : null,
      wallMesh: prev && prev.wallMesh ? prev.wallMesh : null,
      stats: { pulses: 0, playerHits: 0, enemyHits: 0, blockedByCover: 0, dodgedByHeight: 0 },
    };
  }

  _deactivateVisualsOnly() {
    this._clearOverlay();
    this._restoreFog();
  }

  _rand(a, b) {
    return a + Math.random() * (b - a);
  }

  _chunkCenterZ(k) {
    return -(k !== undefined ? k : this.district) * CHUNK_LEN;
  }

  _toast(site, sub) {
    const hud = this.game && this.game.hud;
    if (hud && typeof hud.toast === 'function') hud.toast({ site, sub, points: null });
  }

  _safeAudio(method, a, b, c) {
    const audio = this.game && this.game.audio;
    if (!audio || typeof audio[method] !== 'function') return false;
    try {
      audio[method](a, b, c);
      return true;
    } catch (err) {
      return false;
    }
  }

  _trySfx(name) {
    const audio = this.game && this.game.audio;
    if (!audio || typeof audio[name] !== 'function') return false;
    try {
      audio[name]();
      return true;
    } catch (err) {
      return false;
    }
  }

  _hurtPlayer(amount, pos, knock, flash) {
    const g = this.game;
    if (!g || g.state !== 'playing' || !g.player || g.player.dead) return false;
    const before = g.player.health + g.player.shield;
    g.hurtPlayer(amount, pos, knock, flash);
    const after = g.player.health + g.player.shield;
    return after < before - 0.01;
  }

  _pickEnemyNear(px, pz, chunk, maxDist) {
    const en = this.game.enemies;
    const w = this.game.world;
    let found = null;
    let count = 0;
    for (const e of en.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - px, e.pos.z - pz) > maxDist) continue;
      if (w.chunkIndexAtZ(e.pos.z) !== chunk) continue;
      count++;
      if (Math.random() * count < 1) found = e;
    }
    return found;
  }

  /** Find an open ground spot around (ax, az), writing into `_pick`. */
  _pickOpenGround(ax, az, rMin, rMax, chunk, clearance = 0.55, avoidPockets = false) {
    const w = this.game.world;
    const centerZ = this._chunkCenterZ(chunk);
    for (let attempt = 0; attempt < 8; attempt++) {
      const a = Math.random() * TAU;
      const r = this._rand(rMin, rMax);
      const x = clamp(ax + Math.cos(a) * r, -61, 61);
      const z = clamp(az + Math.sin(a) * r, centerZ - 62, centerZ + 62);
      if (w.inCanal(x, z)) continue;
      const gy = w.groundHeightAt(x, z);
      _v1.set(x, gy + 0.9, z);
      if (w.sphereHit(_v1, clearance)) continue;
      if (avoidPockets && this._anyPocketWithin(x, z, 3.2)) continue;
      _pick.x = x;
      _pick.z = z;
      return true;
    }
    return false;
  }

  // ---- DOM overlay + fog drive (shared, restored on every cleanup) --------

  _ensureOverlay() {
    if (this._overlay && this._overlay.isConnected) return this._overlay;
    if (typeof document === 'undefined') return null;
    const el = document.createElement('div');
    el.id = 'district-fx-overlay';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0;will-change:opacity;';
    const parent = document.getElementById('app') || document.body;
    if (!parent) return null;
    parent.appendChild(el);
    this._overlay = el;
    this._overlayBg = '';
    this._overlayOp = -1;
    return el;
  }

  _setOverlay(bg, opacity) {
    if (!(opacity > 0.005)) {
      this._clearOverlay();
      return;
    }
    const el = this._ensureOverlay();
    if (!el) return;
    if (this._overlayBg !== bg) {
      el.style.background = bg;
      this._overlayBg = bg;
    }
    const rounded = Math.round(opacity * 200) / 200;
    if (this._overlayOp !== rounded) {
      this._overlayOp = rounded;
      el.style.opacity = rounded.toFixed(3);
    }
  }

  _clearOverlay() {
    if (this._overlay && this._overlay.parentNode) {
      this._overlay.parentNode.removeChild(this._overlay);
    }
    this._overlay = null;
    this._overlayBg = '';
    this._overlayOp = -1;
  }

  _setFog(colorHex, near, far, k) {
    const scene = this.game && this.game.scene;
    if (!scene || !scene.fog) return;
    if (!(k > 0.01)) {
      this._restoreFog();
      return;
    }
    if (!this._fogBase) {
      this._fogBase = {
        color: scene.fog.color.getHex(),
        near: scene.fog.near,
        far: scene.fog.far,
      };
    }
    const kk = clamp(k, 0, 1);
    _cFog2.setHex(colorHex);
    _cFog.setHex(this._fogBase.color).lerp(_cFog2, kk);
    scene.fog.color.copy(_cFog);
    scene.fog.near = this._fogBase.near + (near - this._fogBase.near) * kk;
    scene.fog.far = this._fogBase.far + (far - this._fogBase.far) * kk;
  }

  _restoreFog() {
    if (!this._fogBase) return;
    const scene = this.game && this.game.scene;
    if (scene && scene.fog) {
      scene.fog.color.setHex(this._fogBase.color);
      scene.fog.near = this._fogBase.near;
      scene.fog.far = this._fogBase.far;
    }
    this._fogBase = null;
  }

  // =========================================================================
  // 1. HARBOR ROW — MONSOON SURGE
  // =========================================================================

  _clearHarbor() {
    const h = this.harbor;
    if (!h) return;
    if (h.telegraphs) {
      for (const t of h.telegraphs) {
        t.active = false;
        t.outer.visible = false;
        t.inner.visible = false;
        t.sprite.visible = false;
        t.outer.material.opacity = 0;
        t.inner.material.opacity = 0;
        t.sprite.material.opacity = 0;
      }
    }
    if (h.flashes) {
      for (const f of h.flashes) {
        f.active = false;
        f.col.visible = false;
        f.sprite.visible = false;
        f.col.material.opacity = 0;
        f.sprite.material.opacity = 0;
      }
    }
    h.gustState = 'none';
    h.gustT = 0;
    h.rainK = 0;
    this._hideRain();
    this._resetHarbor();
  }

  _harborEnterWarning() {
    const h = this.harbor;
    h.phase = 'warning';
    h.phaseT = 0;
    h.entry = false;
    this._toast('STORM FRONT', 'MONSOON SURGE INBOUND');
    if (!this._trySfx('thunder')) this._safeAudio('enemyAlert', false);
  }

  _harborEnterStorm() {
    const h = this.harbor;
    h.phase = 'storm';
    h.phaseT = 0;
    h.entry = false;
    h.strikeTimer = 0.55;
    h.gustIndex = 0;
    h.gustState = 'none';
    h.gustT = 0;
    h.rainK = Math.max(h.rainK, 0.25);
    this._toast('MONSOON SURGE', 'LIGHTNING + CROSSWINDS — KEEP MOVING');
    this._trySfx('thunder');
  }

  _harborEnterCalm() {
    const h = this.harbor;
    h.phase = 'calm';
    h.phaseT = 0;
    h.entry = false;
    h.strikeTimer = 0;
    h.gustState = 'none';
    h.gustT = 0;
    this._cancelHarborTelegraphs();
  }

  _cancelHarborTelegraphs() {
    const h = this.harbor;
    if (!h || !h.telegraphs) return;
    for (const t of h.telegraphs) {
      if (!t.active) continue;
      t.active = false;
      t.outer.visible = false;
      t.inner.visible = false;
      t.sprite.visible = false;
    }
  }

  _countHarborTelegraphs() {
    let n = 0;
    for (const t of this.harbor.telegraphs) if (t.active) n++;
    return n;
  }

  _pickHarborTarget() {
    const g = this.game;
    const w = g.world;
    const p = g.player.pos;
    const k = this.district;
    const centerZ = this._chunkCenterZ(k);
    let found = false;
    const roll = Math.random();
    if (roll < 0.32) {
      const e = this._pickEnemyNear(p.x, p.z, k, 42);
      if (e) {
        _pick.x = clamp(e.pos.x + this._rand(-1.2, 1.2), -61, 61);
        _pick.z = clamp(e.pos.z + this._rand(-1.2, 1.2), centerZ - 62, centerZ + 62);
        found = true;
      }
    } else if (roll < 0.48) {
      let best = null;
      let count = 0;
      for (const b of w.barrels) {
        if (b.dead) continue;
        if (Math.hypot(b.x - p.x, b.z - p.z) > 30) continue;
        if (w.chunkIndexAtZ(b.z) !== k) continue;
        count++;
        if (Math.random() * count < 1) best = b;
      }
      if (best) {
        _pick.x = clamp(best.x + this._rand(-1.0, 1.0), -61, 61);
        _pick.z = clamp(best.z + this._rand(-1.0, 1.0), centerZ - 62, centerZ + 62);
        found = true;
      }
    }
    if (!found) {
      // Open ground near the player, so the telegraph ring is readable and dodgeable.
      if (!this._pickOpenGround(p.x, p.z, 2.8, 5.6, k, 0.5)) {
        const a = Math.random() * TAU;
        const rad = this._rand(2.8, 5.4);
        _pick.x = clamp(p.x + Math.cos(a) * rad, -61, 61);
        _pick.z = clamp(p.z + Math.sin(a) * rad, centerZ - 62, centerZ + 62);
      }
    }
    return _pick;
  }

  _spawnHarborStrike() {
    const target = this._pickHarborTarget();
    return this._spawnHarborStrikeAt(target.x, target.z);
  }

  _spawnHarborStrikeAt(x, z) {
    const h = this.harbor;
    const g = this.game;
    if (!h || !h.telegraphs) return false;
    let slot = null;
    for (const t of h.telegraphs) {
      if (!t.active) {
        slot = t;
        break;
      }
    }
    if (!slot) return false;
    const cx = clamp(x, -63, 63);
    const centerZ = this._chunkCenterZ();
    const cz = clamp(z, centerZ - 64, centerZ + 64);
    const cy = g.world.groundHeightAt(cx, cz);
    slot.active = true;
    slot.t = 0;
    slot.dur = HARBOR.telegraph;
    slot.x = cx;
    slot.y = cy;
    slot.z = cz;
    slot.outer.position.set(cx, cy + 0.06, cz);
    slot.outer.scale.setScalar(HARBOR.radius);
    slot.outer.material.opacity = 0.34;
    slot.outer.visible = true;
    slot.inner.position.set(cx, cy + 0.08, cz);
    slot.inner.scale.setScalar(HARBOR.radius * 0.6);
    slot.inner.material.opacity = 0.55;
    slot.inner.visible = true;
    slot.sprite.position.set(cx, cy + 0.85, cz);
    slot.sprite.scale.setScalar(3.4);
    slot.sprite.material.opacity = 0.35;
    slot.sprite.visible = true;
    return true;
  }

  _updateHarborTelegraphs(dt) {
    const h = this.harbor;
    if (!h || !h.telegraphs) return;
    for (const t of h.telegraphs) {
      if (!t.active) continue;
      t.t += dt;
      const k = clamp(t.t / t.dur, 0, 1);
      const pulse = 0.55 + 0.45 * Math.sin(t.t * 22);
      t.outer.material.opacity = (0.26 + 0.56 * k) * pulse;
      t.outer.scale.setScalar(HARBOR.radius * (0.94 + 0.06 * k));
      t.inner.material.opacity = (0.45 + 0.5 * k) * pulse;
      t.inner.scale.setScalar(HARBOR.radius * (0.92 - 0.82 * k) + 0.12);
      t.sprite.material.opacity = (0.18 + 0.42 * k) * pulse;
      t.sprite.scale.setScalar(2.6 + 1.4 * k + 0.3 * Math.sin(t.t * 16));
      if (t.t >= t.dur) {
        t.active = false;
        t.outer.visible = false;
        t.inner.visible = false;
        t.sprite.visible = false;
        this._resolveHarborStrike(t.x, t.y, t.z);
        if (this.game.state !== 'playing') return;
      }
    }
    for (const f of h.flashes) {
      if (!f.active) continue;
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1);
      f.col.material.opacity = (1 - k) * 0.72;
      const hgt = 18;
      f.col.scale.set(0.7 + k * 1.1, hgt, 0.7 + k * 1.1);
      f.col.position.set(f.x, f.y + hgt * 0.5, f.z);
      f.sprite.material.opacity = (1 - k) * 0.8;
      f.sprite.scale.setScalar(4.5 + k * 4.0);
      if (f.t >= f.dur) {
        f.active = false;
        f.col.visible = false;
        f.sprite.visible = false;
      }
    }
  }

  _resolveHarborStrike(x, y, z) {
    const g = this.game;
    const w = g.world;
    const en = g.enemies;
    const fx = g.fx;
    const h = this.harbor;
    h.stats.strikes++;

    _vSrc.set(x, y + 0.4, z);
    _v2.set(x, y + 0.25, z);

    // ---- electric bolt + flash FX
    if (fx) {
      if (typeof fx.zapBeam === 'function') {
        _v1.set(x + this._rand(-3.5, 3.5), y + 40, z + this._rand(-3.5, 3.5));
        fx.zapBeam(_v1, _v2, 0xbfefff, 0.18);
        _v1.set(x + this._rand(-5, 5), y + 38, z + this._rand(-5, 5));
        fx.zapBeam(_v1, _v2, 0x62cfff, 0.22);
      }
      if (typeof fx.enemyLightPulse === 'function') {
        _v1.set(x, y + 0.35, z);
        fx.enemyLightPulse(_v1, '#a8e6ff', 2.0, 0.24);
      }
      if (typeof fx.impactSparks === 'function') {
        _v1.set(x, y + 0.15, z);
        fx.impactSparks(_v1, '#c8f0ff', 1.7);
      }
      if (typeof fx.dustPuff === 'function') {
        _v1.set(x, y + 0.05, z);
        fx.dustPuff(_v1, 0.8);
      }
      if (fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * TAU;
          const sp = this._rand(2.5, 7.5);
          fx.fire.emit({
            pos: _v1.set(x + this._rand(-0.3, 0.3), y + this._rand(0.1, 0.5), z + this._rand(-0.3, 0.3)),
            vel: _v2.set(Math.cos(a) * sp, this._rand(1.5, 5.5), Math.sin(a) * sp),
            life: this._rand(0.14, 0.32),
            size0: this._rand(0.08, 0.16),
            size1: 0.02,
            color0: '#f4fdff',
            color1: '#5ac8ff',
            alpha0: 0.95,
            alpha1: 0,
            gravity: -9,
            drag: 0.8,
            sizePow: 0.5,
          });
        }
      }
      // pooled vertical flash column + glow sprite
      let flash = null;
      for (const f of h.flashes) {
        if (!f.active) {
          flash = f;
          break;
        }
      }
      if (flash) {
        flash.active = true;
        flash.t = 0;
        flash.dur = 0.2;
        flash.x = x;
        flash.y = y;
        flash.z = z;
        flash.col.position.set(x, y + 9, z);
        flash.col.scale.set(0.7, 18, 0.7);
        flash.col.material.opacity = 0.72;
        flash.col.visible = true;
        flash.sprite.position.set(x, y + 1.1, z);
        flash.sprite.scale.setScalar(4.5);
        flash.sprite.material.opacity = 0.8;
        flash.sprite.visible = true;
      }
    }

    // ---- world damage (blocks/barrels/cars arming) + enemy damage/stun
    const worldMult = g.difficultyPreset ? g.difficultyPreset.enemyWorldDamageMult : 1;
    if (w && typeof w.applyExplosion === 'function') {
      const res = w.applyExplosion(_vSrc, HARBOR.radius, HARBOR.blockDamage * worldMult, {});
      if (res && res.destroyedCount > 0) {
        h.stats.blocksDestroyed += res.destroyedCount;
        if (g.hud && typeof g.hud.hitmarker === 'function') g.hud.hitmarker(true);
      }
    }
    let kills = 0;
    if (en && typeof en.applyExplosion === 'function') {
      const er = en.applyExplosion(_vSrc, HARBOR.radius, HARBOR.enemyDamage, 1.0);
      kills = er ? er.kills || 0 : 0;
    }
    let stunned = 0;
    if (en && en.enemies) {
      for (const e of en.enemies) {
        if (!e.alive) continue;
        const rad = HARBOR.radius + (e.radius || 0.5) * 0.5;
        if (e.pos.distanceToSquared(_vSrc) > rad * rad) continue;
        e.stunT = Math.max(e.stunT || 0, e.boss ? 0.4 : HARBOR.stun);
        e.flash = 1;
        stunned++;
      }
    }
    h.stats.enemiesHit += stunned + kills;

    // ---- player strike (distance to strike centre, always via game.hurtPlayer)
    const p = g.player.pos;
    const pd = Math.hypot(p.x - x, p.y + 1.0 - (y + 0.5), p.z - z);
    if (pd <= HARBOR.playerRadius) {
      const dmg = pd <= 4.2 ? HARBOR.playerDamage : HARBOR.playerDamage - 2;
      if (this._hurtPlayer(dmg, _vSrc, 5.5, 0.45)) h.stats.playerHits++;
    }

    const camDist = g.camera.position.distanceTo(_vSrc);
    const prox = clamp(1 - camDist / 38, 0, 1);
    if (g.player && typeof g.player.addShake === 'function') g.player.addShake(prox * 0.45);
    if (g.state === 'playing') g.screenFlash = Math.max(g.screenFlash || 0, prox * 0.26);
    if (!this._trySfx('thunder')) this._safeAudio('explosion', camDist, 0.6, 1.25);
  }

  _applyGust(dt) {
    const g = this.game;
    const h = this.harbor;
    const p = g.player;
    if (g.state === 'playing' && p && !p.dead) {
      const airMul = p.grounded ? 1 : 0.72;
      p.vel.x += h.gustDirX * HARBOR.gustPush * airMul * dt;
      p.vel.z += h.gustDirZ * HARBOR.gustPush * airMul * dt;
    }
    // air enemies are blown sideways too (bosses resist)
    const en = g.enemies;
    const k = this.district;
    const centerZ = this._chunkCenterZ(k);
    if (en && en.enemies) {
      for (const e of en.enemies) {
        if (!e.alive || e.ground) continue;
        if (e.boss || (e.spec && (e.spec.giant || e.spec.behemoth || e.spec.carrier))) continue;
        if (g.world.chunkIndexAtZ(e.pos.z) !== k) continue;
        if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 42) continue;
        e.pos.x = clamp(e.pos.x + h.gustDirX * HARBOR.gustAirPush * dt, -64, 64);
        e.pos.z = clamp(e.pos.z + h.gustDirZ * HARBOR.gustAirPush * dt, centerZ - 64, centerZ + 64);
      }
    }
    // wind streaks / dust kicked across the player's view
    h.gustFxT -= dt;
    if (h.gustFxT <= 0) {
      h.gustFxT = 0.065;
      const fx = g.fx;
      if (fx && fx.smoke && typeof fx.smoke.emit === 'function' && p) {
        const ox = this._rand(-7, 7) - h.gustDirX * 4;
        const oz = this._rand(-7, 7);
        const gy = g.world.groundHeightAt(p.pos.x + ox, p.pos.z + oz);
        fx.smoke.emit({
          pos: _v1.set(p.pos.x + ox, Math.max(0.25, gy + this._rand(0.4, 2.4)), p.pos.z + oz),
          vel: _v2.set(h.gustDirX * this._rand(12, 20), this._rand(0.2, 1.2), h.gustDirZ * 12),
          life: this._rand(0.28, 0.5),
          size0: this._rand(0.2, 0.32),
          size1: this._rand(0.9, 1.5),
          color0: '#cfe2ee',
          color1: '#8ea6b8',
          alpha0: 0.2,
          alpha1: 0,
          gravity: 0.05,
          drag: 1.2,
          sizePow: 0.7,
        });
      }
    }
  }

  _updateHarbor(dt) {
    const h = this.harbor;
    const g = this.game;
    h.phaseT += dt;

    if (h.phase === 'calm') {
      const calmDur = h.entry ? ENTRY_DELAY.harbor : HARBOR.calmPre;
      if (h.phaseT >= calmDur) this._harborEnterWarning();
    } else if (h.phase === 'warning') {
      if (h.phaseT >= HARBOR.warningDur) this._harborEnterStorm();
    } else if (h.phase === 'storm') {
      if (h.phaseT >= HARBOR.stormDur) {
        this._harborEnterCalm();
      } else {
        h.strikeTimer -= dt;
        if (h.strikeTimer <= 0) {
          if (this._countHarborTelegraphs() < 3) {
            this._spawnHarborStrike();
            h.strikeTimer = this._rand(HARBOR.strikeMin, HARBOR.strikeMax);
          } else {
            h.strikeTimer = 0.3;
          }
        }
        // two crossed gust events per storm
        if (h.gustState === 'none') {
          if ((h.gustIndex === 0 && h.phaseT >= 2.7) || (h.gustIndex === 1 && h.phaseT >= 7.0)) {
            h.gustIndex++;
            h.gustState = 'warning';
            h.gustT = 0;
            h.gustDur = HARBOR.gustWarn;
            h.gustFxT = 0;
            h.gustDirX = (h.gustIndex === 1 ? -1 : 1) * (Math.random() < 0.5 ? 1 : -1);
            h.gustDirZ = this._rand(-0.2, 0.2);
            if (this.time - h.lastGustToast > 5) {
              h.lastGustToast = this.time;
              this._toast('WIND GUST', 'BRACE — CROSSWIND');
            }
          }
        } else if (h.gustState === 'warning') {
          h.gustT += dt;
          if (h.gustT >= h.gustDur) {
            h.gustState = 'active';
            h.gustT = 0;
            h.gustDur = HARBOR.gustDur;
            h.stats.gusts++;
            if (g.state === 'playing') g.screenFlash = Math.max(g.screenFlash || 0, 0.1);
          }
        } else if (h.gustState === 'active') {
          h.gustT += dt;
          this._applyGust(dt);
          if (h.gustT >= h.gustDur) {
            h.gustState = 'none';
            h.gustT = 0;
          }
        }
      }
    }

    this._updateHarborTelegraphs(dt);

    // ---- rain / fog / dark-storm overlay
    const rainTarget = h.phase === 'storm' ? 1 : h.phase === 'warning' ? 0.35 : 0;
    h.rainK += (rainTarget - h.rainK) * (1 - Math.exp(-6 * dt));
    let gustWind = 0;
    if (h.gustState === 'warning') gustWind = h.gustDirX * 12 * clamp(h.gustT / Math.max(0.01, h.gustDur), 0, 1);
    else if (h.gustState === 'active') gustWind = h.gustDirX * 26;
    this._updateRain(dt, h.rainK, gustWind);
    this._setFog(0x0a1a2b, 24, 135, h.rainK * 0.9);
    const overlayOp =
      h.phase === 'storm' ? 0.5 : h.phase === 'warning' ? 0.22 * clamp(h.phaseT / HARBOR.warningDur, 0, 1) : 0;
    this._setOverlay(HARBOR_OVERLAY_BG, overlayOp);
  }

  // ---- rain pool -----------------------------------------------------------

  _seedRain() {
    const r = this.rain;
    if (!r) return;
    for (let i = 0; i < r.count; i++) {
      const d = i * 5;
      r.drops[d] = rr(-24, 24);
      r.drops[d + 1] = rr(-5, 21);
      r.drops[d + 2] = rr(-24, 24);
      r.drops[d + 3] = rr(26, 36);
      r.drops[d + 4] = rr(0.9, 1.7);
    }
    r.seeded = true;
  }

  _hideRain() {
    const r = this.rain;
    if (!r) return;
    r.lines.visible = false;
    r.mat.opacity = 0;
    r.seeded = false;
  }

  _updateRain(dt, k, gustWind) {
    const r = this.rain;
    if (!r) return;
    if (!(k > 0.02)) {
      if (r.lines.visible) this._hideRain();
      return;
    }
    if (!r.seeded) this._seedRain();
    r.lines.visible = true;
    r.mat.opacity = 0.05 + 0.42 * clamp(k, 0, 1);
    const cam = this.game.camera.position;
    const cx = cam.x;
    const cy = cam.y;
    const cz = cam.z;
    const windX = -4.2 + gustWind;
    const windZ = 1.1 + gustWind * 0.12;
    const drops = r.drops;
    const pos = r.positions;
    for (let i = 0; i < r.count; i++) {
      const d = i * 5;
      const p = i * 6;
      let x = drops[d] + windX * dt;
      let y = drops[d + 1] - drops[d + 3] * dt;
      let z = drops[d + 2] + windZ * dt;
      if (y < -5) {
        y += 26;
        x = rr(-24, 24);
        z = rr(-24, 24);
      }
      if (x > 24) x -= 48;
      else if (x < -24) x += 48;
      if (z > 24) z -= 48;
      else if (z < -24) z += 48;
      drops[d] = x;
      drops[d + 1] = y;
      drops[d + 2] = z;
      const wx = cx + x;
      const wy = cy + y - 2;
      const wz = cz + z;
      pos[p] = wx;
      pos[p + 1] = wy;
      pos[p + 2] = wz;
      pos[p + 3] = wx + windX * 0.035;
      pos[p + 4] = wy - drops[d + 4];
      pos[p + 5] = wz + windZ * 0.035;
    }
    r.attr.needsUpdate = true;
  }

  // =========================================================================
  // 2. IRONWORKS — FURNACE PRESSURE
  // =========================================================================

  _clearIronworks() {
    const iw = this.ironworks;
    if (!iw) return;
    if (iw.vents) {
      for (const v of iw.vents) {
        v.active = false;
        v.state = 'telegraph';
        v.t = 0;
        v.ring.visible = false;
        v.inner.visible = false;
        v.sprite.visible = false;
        v.column.visible = false;
        v.ring.material.opacity = 0;
        v.inner.material.opacity = 0;
        v.sprite.material.opacity = 0;
        v.column.material.opacity = 0;
      }
    }
    this._resetIronworks();
  }

  _ironEnterWarning() {
    const iw = this.ironworks;
    iw.phase = 'warning';
    iw.phaseT = 0;
    iw.entry = false;
    this._toast('FURNACE PRESSURE', 'PRESSURE BUILDING — STEAM VENTS WARMING');
    if (!this._trySfx('geyser')) this._safeAudio('enemyAlert', true);
  }

  _ironEnterSurge() {
    const iw = this.ironworks;
    iw.phase = 'surge';
    iw.phaseT = 0;
    iw.entry = false;
    iw.ventTimer = 0.12;
    this._toast('FURNACE SURGE', 'STEAM VENTS ERUPTING');
  }

  _ironEnterCalm() {
    const iw = this.ironworks;
    iw.phase = 'calm';
    iw.phaseT = 0;
    iw.entry = false;
    iw.ventTimer = 0;
  }

  _allocVent() {
    for (const v of this.ironworks.vents) {
      if (!v.active) return v;
    }
    return null;
  }

  _ventOccupied(x, z, minDist) {
    const d2 = minDist * minDist;
    for (const v of this.ironworks.vents) {
      if (!v.active) continue;
      const dx = v.x - x;
      const dz = v.z - z;
      if (dx * dx + dz * dz < d2) return true;
    }
    return false;
  }

  _spawnVentNear(ax, az, rMin, rMax, chunk) {
    const w = this.game.world;
    const centerZ = this._chunkCenterZ(chunk);
    for (let attempt = 0; attempt < 5; attempt++) {
      const a = Math.random() * TAU;
      const r = this._rand(rMin, rMax);
      const x = clamp(ax + Math.cos(a) * r, -61, 61);
      const z = clamp(az + Math.sin(a) * r, centerZ - 62, centerZ + 62);
      if (w.inCanal(x, z)) continue;
      const gy = w.groundHeightAt(x, z);
      _v1.set(x, gy + 0.85, z);
      if (w.sphereHit(_v1, 0.5)) continue;
      if (this._ventOccupied(x, z, 1.4)) continue;
      const slot = this._allocVent();
      if (!slot) return false;
      this._initVent(slot, x, gy, z);
      return true;
    }
    return false;
  }

  _spawnVentAt(x, z) {
    const g = this.game;
    const w = g.world;
    const centerZ = this._chunkCenterZ();
    const cx = clamp(x, -62, 62);
    const cz = clamp(z, centerZ - 63, centerZ + 63);
    const gy = w.inCanal(cx, cz) ? 0 : w.groundHeightAt(cx, cz);
    const slot = this._allocVent();
    if (!slot) return false;
    this._initVent(slot, cx, gy, cz);
    return true;
  }

  _initVent(slot, x, gy, z) {
    slot.active = true;
    slot.state = 'telegraph';
    slot.t = 0;
    slot.dur = IRONWORKS.telegraph;
    slot.x = x;
    slot.y = gy;
    slot.z = z;
    slot.wispT = 0;
    slot.erupted = false;
    slot.ring.position.set(x, gy + 0.06, z);
    slot.ring.scale.setScalar(IRONWORKS.ventRadius);
    slot.ring.material.opacity = 0.32;
    slot.ring.visible = true;
    slot.inner.position.set(x, gy + 0.08, z);
    slot.inner.scale.setScalar(IRONWORKS.ventRadius);
    slot.inner.material.opacity = 0.55;
    slot.inner.visible = true;
    slot.sprite.position.set(x, gy + 0.65, z);
    slot.sprite.scale.setScalar(2.4);
    slot.sprite.material.opacity = 0.28;
    slot.sprite.visible = true;
    slot.column.visible = false;
    slot.column.material.opacity = 0;
    this.ironworks.stats.vents++;
  }

  _spawnIronBatch() {
    const g = this.game;
    const p = g.player.pos;
    const k = this.district;
    const total = 3 + (Math.random() < 0.45 ? 1 : 0);
    for (let n = 0; n < total; n++) {
      for (let attempt = 0; attempt < 3; attempt++) {
        let ax = p.x;
        let az = p.z;
        let rMin = 5.5;
        let rMax = 13.5;
        if (n === 0) {
          rMin = 2.7;
          rMax = 4.9;
        } else if (Math.random() < 0.45) {
          const e = this._pickEnemyNear(p.x, p.z, k, 32);
          if (e) {
            ax = e.pos.x;
            az = e.pos.z;
            rMin = 0.4;
            rMax = 1.7;
          }
        }
        if (this._spawnVentNear(ax, az, rMin, rMax, k)) break;
      }
    }
  }

  _updateVents(dt) {
    const g = this.game;
    const fx = g.fx;
    for (const v of this.ironworks.vents) {
      if (!v.active) continue;
      v.t += dt;
      if (v.state === 'telegraph') {
        const k = clamp(v.t / v.dur, 0, 1);
        const pulse = 0.55 + 0.45 * Math.sin(v.t * 20);
        v.ring.material.opacity = (0.28 + 0.55 * k) * pulse;
        v.inner.material.opacity = (0.5 + 0.45 * k) * pulse;
        v.inner.scale.setScalar(IRONWORKS.ventRadius * (1 - 0.72 * k) + 0.05);
        v.ring.scale.setScalar(IRONWORKS.ventRadius * (0.92 + 0.08 * k));
        v.sprite.material.opacity = (0.2 + 0.42 * k) * pulse;
        v.sprite.scale.setScalar(2.2 + 1.2 * k + 0.3 * Math.sin(v.t * 16));
        v.wispT -= dt;
        if (v.wispT <= 0) {
          v.wispT = 0.22;
          if (fx && fx.smoke && typeof fx.smoke.emit === 'function') {
            fx.smoke.emit({
              pos: _v1.set(v.x + this._rand(-0.8, 0.8), v.y + 0.15, v.z + this._rand(-0.8, 0.8)),
              vel: _v2.set(this._rand(-0.4, 0.4), this._rand(1.0, 2.2), this._rand(-0.4, 0.4)),
              life: this._rand(0.5, 0.9),
              size0: 0.35,
              size1: this._rand(1.0, 1.6),
              color0: '#f2e6dc',
              color1: '#b9aca2',
              alpha0: 0.22,
              alpha1: 0,
              gravity: 0.4,
              drag: 1.2,
              sizePow: 0.65,
            });
          }
        }
        if (v.t >= v.dur) this._eruptVent(v);
      } else if (v.state === 'after') {
        const k = clamp(v.t / v.dur, 0, 1);
        const hgt = 6.8 * (1 - 0.45 * k);
        const rad = 1.15 + 1.4 * k;
        v.column.material.opacity = (1 - k) * 0.75;
        v.column.scale.set(rad, hgt, rad);
        v.column.position.set(v.x, v.y + hgt * 0.5, v.z);
        v.ring.material.opacity = (1 - k) * 0.75;
        v.ring.scale.setScalar(IRONWORKS.ventRadius + k * 2.4);
        v.inner.material.opacity = 0;
        v.sprite.material.opacity = (1 - k) * 0.7;
        v.sprite.scale.setScalar(3.2 + k * 1.6);
        v.wispT -= dt;
        if (v.wispT <= 0) {
          v.wispT = 0.12;
          if (fx && fx.smoke && typeof fx.smoke.emit === 'function') {
            fx.smoke.emit({
              pos: _v1.set(v.x + this._rand(-0.6, 0.6), v.y + this._rand(0.6, 2.6), v.z + this._rand(-0.6, 0.6)),
              vel: _v2.set(this._rand(-0.5, 0.5), this._rand(1.2, 3.0), this._rand(-0.5, 0.5)),
              life: this._rand(0.6, 1.0),
              size0: 0.55,
              size1: this._rand(1.4, 2.2),
              color0: '#f4eee6',
              color1: '#b3a69a',
              alpha0: 0.26,
              alpha1: 0,
              gravity: 0.5,
              drag: 1.1,
              sizePow: 0.65,
            });
          }
        }
        if (v.t >= v.dur) {
          v.active = false;
          v.state = 'telegraph';
          v.ring.visible = false;
          v.inner.visible = false;
          v.sprite.visible = false;
          v.column.visible = false;
          v.ring.material.opacity = 0;
          v.inner.material.opacity = 0;
          v.sprite.material.opacity = 0;
          v.column.material.opacity = 0;
        }
      }
    }
  }

  _eruptVent(v) {
    const g = this.game;
    const w = g.world;
    const en = g.enemies;
    const fx = g.fx;
    const iw = this.ironworks;
    v.state = 'after';
    v.t = 0;
    v.dur = IRONWORKS.afterDur;
    v.wispT = 0;
    v.erupted = true;
    v.inner.visible = false;
    v.inner.material.opacity = 0;
    v.column.visible = true;
    v.column.position.set(v.x, v.y + 3.4, v.z);
    v.column.scale.set(1.15, 6.8, 1.15);
    v.column.material.opacity = 0.75;
    v.sprite.material.opacity = 0.72;
    iw.stats.eruptions++;

    _vSrc.set(v.x, v.y + 0.4, v.z);

    // ---- FX: steam/ember blast column
    if (fx) {
      if (typeof fx.enemyLightPulse === 'function') {
        _v1.set(v.x, v.y + 0.6, v.z);
        fx.enemyLightPulse(_v1, '#ffb066', 2.0, 0.25);
      }
      if (typeof fx.dustPuff === 'function') {
        _v1.set(v.x, v.y + 0.1, v.z);
        fx.dustPuff(_v1, 1.1);
      }
      if (typeof fx.impactSparks === 'function') {
        _v1.set(v.x, v.y + 0.2, v.z);
        fx.impactSparks(_v1, '#ffd09a', 1.6);
      }
      if (fx.smoke && typeof fx.smoke.emit === 'function') {
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * TAU;
          const r0 = Math.random();
          fx.smoke.emit({
            pos: _v1.set(v.x + Math.cos(a) * r0, v.y + 0.15 + Math.random() * 0.5, v.z + Math.sin(a) * r0),
            vel: _v2.set(Math.cos(a) * this._rand(0.4, 1.6), this._rand(4.0, 9.5), Math.sin(a) * this._rand(0.4, 1.6)),
            life: this._rand(0.55, 1.05),
            size0: this._rand(0.45, 0.8),
            size1: this._rand(1.7, 2.6),
            color0: '#f6efe6',
            color1: '#a89a8e',
            alpha0: 0.42,
            alpha1: 0,
            gravity: 0.6,
            drag: 1.5,
            sizePow: 0.65,
          });
        }
      }
      if (fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * TAU;
          const sp = this._rand(1.5, 5.0);
          fx.fire.emit({
            pos: _v1.set(v.x + this._rand(-0.3, 0.3), v.y + this._rand(0.1, 0.5), v.z + this._rand(-0.3, 0.3)),
            vel: _v2.set(Math.cos(a) * sp, this._rand(5.0, 11.5), Math.sin(a) * sp),
            life: this._rand(0.35, 0.75),
            size0: this._rand(0.14, 0.26),
            size1: 0.04,
            color0: i % 2 === 0 ? '#fff3d0' : '#ffcf8a',
            color1: '#ff5a1e',
            alpha0: 0.9,
            alpha1: 0,
            gravity: -5.5,
            drag: 0.9,
            sizePow: 0.55,
          });
        }
      }
    }

    // ---- world wear + barrel/car ignition
    const worldMult = g.difficultyPreset ? g.difficultyPreset.enemyWorldDamageMult : 1;
    let armed = 0;
    if (w && typeof w.applyExplosion === 'function') {
      w.applyExplosion(_vSrc, IRONWORKS.blockRadius, IRONWORKS.blockDamage * worldMult, {});
    }
    if (w) {
      if (w.barrels && typeof w.armBarrel === 'function') {
        for (const b of w.barrels) {
          if (b.dead || b.armed) continue;
          if (Math.hypot(b.x - v.x, b.z - v.z) > IRONWORKS.igniteRadius) continue;
          if (w.armBarrel(b, 0.26 + Math.random() * 0.3)) armed++;
        }
      }
      if (w.cars && w.cars.list && typeof w.cars._arm === 'function') {
        for (const c of w.cars.list) {
          if (!c.alive || c.armed) continue;
          if (Math.hypot(c.pos.x - v.x, c.pos.z - v.z) > IRONWORKS.igniteRadius) continue;
          if (w.cars._arm(c)) armed++;
        }
      }
    }
    iw.stats.barrelsArmed += armed;

    // ---- enemies: damage, knockback, stun
    let kills = 0;
    if (en && typeof en.applyExplosion === 'function') {
      const er = en.applyExplosion(_vSrc, IRONWORKS.enemyRadius, IRONWORKS.enemyDamage, 1.0);
      kills = er ? er.kills || 0 : 0;
    }
    let stunned = 0;
    if (en && en.enemies) {
      const r2 = IRONWORKS.enemyRadius * IRONWORKS.enemyRadius;
      for (const e of en.enemies) {
        if (!e.alive) continue;
        const dx = e.pos.x - v.x;
        const dz = e.pos.z - v.z;
        if (dx * dx + dz * dz > r2) continue;
        e.stunT = Math.max(e.stunT || 0, e.boss ? 0.4 : IRONWORKS.stun);
        e.flash = 1;
        const l = Math.hypot(dx, dz) || 1;
        if (e.vel) {
          e.vel.x += (dx / l) * 4.5;
          e.vel.z += (dz / l) * 4.5;
          if (!e.ground && !e.boss) e.vel.y = Math.max(e.vel.y || 0, 3.2);
        }
        stunned++;
      }
    }
    iw.stats.enemiesHit += stunned + kills;

    // ---- player: damage + upward/outward launch
    if (g.state === 'playing' && g.player && !g.player.dead) {
      const p = g.player.pos;
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const hd = Math.hypot(dx, dz);
      if (hd <= IRONWORKS.playerRadius && p.y - v.y < 4.5) {
        const before = g.player.health + g.player.shield;
        g.hurtPlayer(IRONWORKS.playerDamage, _vSrc, 4.0, 0.42);
        const after = g.player.health + g.player.shield;
        if (after < before - 0.01) iw.stats.playerHits++;
        if (g.state === 'playing' && !g.player.dead) {
          const pl = g.player;
          const l = hd || 1;
          const ox = hd > 0.05 ? dx / l : 0;
          const oz = hd > 0.05 ? dz / l : 1;
          pl.vel.y = Math.max(pl.vel.y, IRONWORKS.launchUp);
          pl.grounded = false;
          pl.vel.x += ox * IRONWORKS.launchOut;
          pl.vel.z += oz * IRONWORKS.launchOut;
          iw.stats.playerLaunches++;
        }
      }
    }

    const camDist = g.camera.position.distanceTo(_vSrc);
    const prox = clamp(1 - camDist / 26, 0, 1);
    if (g.player && typeof g.player.addShake === 'function') g.player.addShake(prox * 0.35);
    if (g.state === 'playing') g.screenFlash = Math.max(g.screenFlash || 0, prox * 0.16);
    if (!this._trySfx('geyser')) this._safeAudio('explosion', camDist, 0.45, 1.2);
  }

  _emitIronAmbient() {
    const g = this.game;
    const fx = g.fx;
    const p = g.player.pos;
    if (!fx || !fx.fire || typeof fx.fire.emit !== 'function') return;
    const a = Math.random() * TAU;
    const r = this._rand(2, 12);
    const x = clamp(p.x + Math.cos(a) * r, -64, 64);
    const z = clamp(p.z + Math.sin(a) * r, this._chunkCenterZ() - 65, this._chunkCenterZ() + 65);
    if (g.world.inCanal(x, z)) return;
    const gy = g.world.groundHeightAt(x, z);
    fx.fire.emit({
      pos: _v1.set(x, gy + 0.1, z),
      vel: _v2.set(this._rand(-0.5, 0.5), this._rand(1.2, 3.4), this._rand(-0.5, 0.5)),
      life: this._rand(0.6, 1.2),
      size0: this._rand(0.06, 0.12),
      size1: 0.02,
      color0: '#ffd9a0',
      color1: '#ff5a1a',
      alpha0: 0.85,
      alpha1: 0,
      gravity: 0.6,
      drag: 0.8,
      sizePow: 0.6,
    });
  }

  _updateIronworks(dt) {
    const iw = this.ironworks;
    iw.phaseT += dt;
    if (iw.phase === 'calm') {
      const calmDur = iw.entry ? ENTRY_DELAY.ironworks : IRONWORKS.calmPre;
      if (iw.phaseT >= calmDur) this._ironEnterWarning();
    } else if (iw.phase === 'warning') {
      if (iw.phaseT >= IRONWORKS.warningDur) this._ironEnterSurge();
    } else if (iw.phase === 'surge') {
      if (iw.phaseT >= IRONWORKS.surgeDur) {
        this._ironEnterCalm();
      } else {
        iw.ventTimer -= dt;
        if (iw.ventTimer <= 0) {
          iw.ventTimer = this._rand(IRONWORKS.ventIntervalMin, IRONWORKS.ventIntervalMax);
          this._spawnIronBatch();
        }
      }
    }

    this._updateVents(dt);

    if (iw.phase === 'warning' || iw.phase === 'surge') {
      iw.fxT -= dt;
      if (iw.fxT <= 0) {
        iw.fxT = 0.09;
        this._emitIronAmbient();
      }
    }

    const overlayOp =
      iw.phase === 'surge'
        ? 0.5 + 0.1 * Math.sin(this.time * 6)
        : iw.phase === 'warning'
          ? 0.2 + 0.18 * clamp(iw.phaseT / IRONWORKS.warningDur, 0, 1)
          : 0;
    this._setOverlay(IRONWORKS_OVERLAY_BG, overlayOp);
    const fogK =
      iw.phase === 'surge' ? 0.6 : iw.phase === 'warning' ? 0.25 * clamp(iw.phaseT / IRONWORKS.warningDur, 0, 1) : 0;
    this._setFog(0x1a1012, 30, 150, fogK);
  }

  // =========================================================================
  // 3. OLD TOWN — GASLIGHT ECLIPSE
  // =========================================================================

  _clearOldTown() {
    const ot = this.oldtown;
    if (!ot) return;
    const en = this.game && this.game.enemies;
    if (ot.pockets) {
      for (const slot of ot.pockets) {
        if (slot.target && slot.target.alive && en && typeof en.unregisterExpTarget === 'function') {
          en.unregisterExpTarget(slot.target);
        }
        if (slot.target) slot.target.alive = false;
        slot.active = false;
        slot.igniting = false;
        this._hidePocketVisual(slot);
      }
    }
    if (ot.igniteRings) {
      for (const r of ot.igniteRings) {
        r.active = false;
        r.mesh.visible = false;
        r.mesh.material.opacity = 0;
      }
    }
    if (ot.pending) ot.pending.length = 0;
    this._resetOldTown();
  }

  _hidePocketVisual(slot) {
    if (!slot) return;
    slot.mesh.visible = false;
    slot.mesh.material.opacity = 0;
    slot.sprite.visible = false;
    slot.sprite.material.opacity = 0;
    slot.ring.visible = false;
    slot.ring.material.opacity = 0;
  }

  _anyPocketWithin(x, z, minDist) {
    const d2 = minDist * minDist;
    for (const p of this.oldtown.pockets) {
      if (!p.active) continue;
      const dx = p.pos.x - x;
      const dz = p.pos.z - z;
      if (dx * dx + dz * dz < d2) return true;
    }
    return false;
  }

  _activePocketCount() {
    let n = 0;
    for (const p of this.oldtown.pockets) if (p.active) n++;
    return n;
  }

  _spawnGasPocket(forceX, forceZ, forceLife) {
    const g = this.game;
    const w = g.world;
    const p = g.player.pos;
    const k = this.district;
    const centerZ = this._chunkCenterZ(k);
    const ot = this.oldtown;
    let slot = null;
    for (const s of ot.pockets) {
      if (!s.active && !s.igniting) {
        slot = s;
        break;
      }
    }
    if (!slot) return false;

    let x = 0;
    let z = 0;
    let placed = false;
    if (Number.isFinite(forceX) && Number.isFinite(forceZ)) {
      x = clamp(forceX, -61, 61);
      z = clamp(forceZ, centerZ - 62, centerZ + 62);
      placed = true;
    } else {
      for (let attempt = 0; attempt < 8; attempt++) {
        let ax = p.x;
        let az = p.z;
        let rMin = 4.5;
        let rMax = 11.0;
        const roll = Math.random();
        if (roll < 0.35) {
          const e = this._pickEnemyNear(p.x, p.z, k, 36);
          if (e) {
            ax = e.pos.x;
            az = e.pos.z;
            rMin = 1.2;
            rMax = 4.0;
          }
        }
        const a = Math.random() * TAU;
        const r = this._rand(rMin, rMax);
        const cx = clamp(ax + Math.cos(a) * r, -60, 60);
        const cz = clamp(az + Math.sin(a) * r, centerZ - 61, centerZ + 61);
        if (w.inCanal(cx, cz)) continue;
        const gy = w.groundHeightAt(cx, cz);
        _v1.set(cx, gy + 1.2, cz);
        if (w.sphereHit(_v1, 0.95)) continue;
        if (this._anyPocketWithin(cx, cz, 3.4)) continue;
        x = cx;
        z = cz;
        placed = true;
        break;
      }
    }
    if (!placed) return false;

    const gy = w.inCanal(x, z) ? 0 : w.groundHeightAt(x, z);
    slot.active = true;
    slot.igniting = false;
    slot.baseY = gy;
    slot.pos.set(x, gy + 1.15, z);
    slot.age = 0;
    slot.life = Number.isFinite(forceLife) ? Math.max(0.4, forceLife) : this._rand(OLDT.pocketLifeMin, OLDT.pocketLifeMax);
    slot.driftX = this._rand(-0.32, 0.32);
    slot.driftZ = this._rand(-0.32, 0.32);
    slot.phase = Math.random() * TAU;
    slot.wispT = Math.random() * 0.2;
    slot.mesh.position.copy(slot.pos);
    slot.mesh.scale.setScalar(1.3);
    slot.mesh.material.opacity = 0.18;
    slot.mesh.visible = true;
    slot.sprite.position.copy(slot.pos);
    slot.sprite.scale.setScalar(4.4);
    slot.sprite.material.opacity = 0.36;
    slot.sprite.visible = true;
    slot.ring.position.set(x, gy + 0.07, z);
    slot.ring.scale.setScalar(OLDT.pocketRadius);
    slot.ring.material.opacity = 0.36;
    slot.ring.visible = true;
    slot.target.alive = true;
    if (g.enemies && typeof g.enemies.registerExpTarget === 'function') {
      g.enemies.registerExpTarget(slot.target);
    }
    ot.stats.spawned++;
    if (this.time - ot.lastToast > 4.2) {
      ot.lastToast = this.time;
      this._toast('GAS LEAK', 'SHOOT THE POCKET TO IGNITE');
    }
    return true;
  }

  _expirePocket(slot) {
    const g = this.game;
    slot.active = false;
    slot.target.alive = false;
    if (g.enemies && typeof g.enemies.unregisterExpTarget === 'function') {
      g.enemies.unregisterExpTarget(slot.target);
    }
    this._hidePocketVisual(slot);
  }

  _ignitePocket(slot, depth) {
    const g = this.game;
    const ot = this.oldtown;
    if (!slot || !slot.active || slot.igniting) return;
    slot.igniting = true;
    slot.active = false;
    slot.target.alive = false;
    if (g.enemies && typeof g.enemies.unregisterExpTarget === 'function') {
      g.enemies.unregisterExpTarget(slot.target);
    }
    this._hidePocketVisual(slot);
    const delay = depth === 0 ? 0 : 0.14 + ((ot.pending.length % 4) * 0.05);
    if (ot.pending.length < 12) {
      ot.pending.push({ x: slot.pos.x, y: slot.pos.y, z: slot.pos.z, delay, depth: depth || 0, slot });
    } else {
      // Pending queue full: release the slot so it can be reused.
      slot.igniting = false;
    }
    ot.stats.ignited++;
    if (depth < 5) {
      const r2 = OLDT.chainRadius * OLDT.chainRadius;
      for (const o of ot.pockets) {
        if (o === slot || !o.active || o.igniting) continue;
        const dx = o.pos.x - slot.pos.x;
        const dy = o.pos.y - slot.pos.y;
        const dz = o.pos.z - slot.pos.z;
        if (dx * dx + dy * dy + dz * dz <= r2) {
          ot.stats.chains++;
          this._ignitePocket(o, depth + 1);
        }
      }
    }
  }

  _triggerIgniteRing(x, y, z, dur, radius) {
    const rings = this.oldtown.igniteRings;
    if (!rings) return;
    let slot = null;
    for (const r of rings) {
      if (!r.active) {
        slot = r;
        break;
      }
    }
    if (!slot) {
      let oldest = rings[0];
      for (const r of rings) if (r.t / r.dur > oldest.t / oldest.dur) oldest = r;
      slot = oldest;
    }
    slot.active = true;
    slot.t = 0;
    slot.dur = dur;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.radius = radius;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.8);
    slot.mesh.material.opacity = 0.85;
    slot.mesh.visible = true;
  }

  _updateIgniteRings(dt) {
    for (const r of this.oldtown.igniteRings) {
      if (!r.active) continue;
      r.t += dt;
      const k = clamp(r.t / r.dur, 0, 1);
      r.mesh.scale.setScalar(0.8 + (r.radius - 0.8) * (1 - Math.pow(1 - k, 2)));
      r.mesh.material.opacity = (1 - k) * 0.85;
      if (r.t >= r.dur) {
        r.active = false;
        r.mesh.visible = false;
        r.mesh.material.opacity = 0;
      }
    }
  }

  _detonateGas(x, y, z) {
    const g = this.game;
    const w = g.world;
    const en = g.enemies;
    const fx = g.fx;
    const ot = this.oldtown;
    ot.stats.explosions++;
    _vSrc.set(x, y, z);

    const worldMult = g.difficultyPreset ? g.difficultyPreset.enemyWorldDamageMult : 1;
    let destroyed = 0;
    if (w && typeof w.applyExplosion === 'function') {
      const res = w.applyExplosion(_vSrc, OLDT.blastRadius, OLDT.blockDamage * worldMult, {});
      destroyed = res ? res.destroyedCount || 0 : 0;
    }
    let kills = 0;
    if (en && typeof en.applyExplosion === 'function') {
      const er = en.applyExplosion(_vSrc, OLDT.blastRadius, OLDT.enemyDamage, 1.0);
      kills = er ? er.kills || 0 : 0;
    }
    ot.stats.enemiesKilled += kills;
    ot.stats.blocksDestroyed += destroyed;

    // player: falloff damage through game.hurtPlayer
    if (g.state === 'playing' && g.player && !g.player.dead) {
      const p = g.player.pos;
      _chest.x = p.x;
      _chest.y = p.y + 1.0;
      _chest.z = p.z;
      const dx = _chest.x - x;
      const dy = _chest.y - y;
      const dz = _chest.z - z;
      const d = Math.hypot(dx, dy, dz);
      const fall = Math.pow(Math.max(0, 1 - d / OLDT.playerFalloffRadius), 1.2);
      if (fall > 0.03) {
        const dmg = OLDT.playerDamage * fall;
        if (this._hurtPlayer(dmg, _vSrc, 5 + 8 * fall, 0.35 + 0.5 * fall)) ot.stats.playerHits++;
        if (g.state === 'playing' && !g.player.dead) {
          const prox = clamp(1 - d / 24, 0, 1);
          g.screenFlash = Math.max(g.screenFlash || 0, 0.18 + prox * 0.3);
        }
      }
    }

    // Central blast feedback (trauma shake, directional push/roll, FOV punch and
    // lens grime) so gas detonations read like every other explosion, even at
    // distance or when the player is outside the damage falloff.
    if (g.state === 'playing' && g.player && !g.player.dead && typeof g._blastFeedback === 'function') {
      g._blastFeedback(_vSrc, { radius: OLDT.blastRadius, power: 1.15, source: 'gas' });
    }

    // FX: fiery yellow-green fireball, sparks, smoke and expanding ring
    if (fx) {
      if (typeof fx.explosion === 'function') {
        fx.explosion(_vSrc, OLDT.blastRadius * 1.04, { power: 1.2, heavy: true, source: 'gas' });
      }
      if (typeof fx.enemyLightPulse === 'function') {
        _v1.set(x, y + 0.3, z);
        fx.enemyLightPulse(_v1, '#d8ff6a', 2.3, 0.42);
      }
      if (typeof fx.impactSparks === 'function') {
        _v1.set(x, y, z);
        fx.impactSparks(_v1, '#e6ff7a', 2.1);
      }
      if (fx.debris && typeof fx.debris.blastBurst === 'function') {
        fx.debris.blastBurst(_vSrc, 1.5, 1.15, { countMul: 1.2, sizeMul: 1.15 });
      }
      if (fx.smoke && typeof fx.smoke.emit === 'function') {
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * TAU;
          const r0 = Math.random() * 2.2;
          fx.smoke.emit({
            pos: _v1.set(x + Math.cos(a) * r0, Math.max(0.25, y - 0.4 + Math.random() * 1.2), z + Math.sin(a) * r0),
            vel: _v2.set(Math.cos(a) * this._rand(1.0, 4.0), this._rand(1.2, 4.2), Math.sin(a) * this._rand(1.0, 4.0)),
            life: this._rand(0.8, 1.6),
            size0: this._rand(0.7, 1.1),
            size1: this._rand(2.2, 3.4),
            color0: '#d8e87a',
            color1: '#5f6a2a',
            alpha0: 0.3,
            alpha1: 0,
            gravity: 0.2,
            drag: 1.4,
            sizePow: 0.65,
          });
        }
      }
      if (fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * TAU;
          const sp = this._rand(4, 10);
          fx.fire.emit({
            pos: _v1.set(x + this._rand(-0.5, 0.5), y + this._rand(-0.1, 0.7), z + this._rand(-0.5, 0.5)),
            vel: _v2.set(Math.cos(a) * sp, this._rand(1.0, 5.5), Math.sin(a) * sp),
            life: this._rand(0.28, 0.6),
            size0: this._rand(0.12, 0.24),
            size1: 0.04,
            color0: '#fbffb8',
            color1: '#8cff3a',
            alpha0: 0.9,
            alpha1: 0,
            gravity: -3,
            drag: 1.2,
            sizePow: 0.55,
          });
        }
      }
      this._triggerIgniteRing(x, y + 0.08, z, 0.55, 7.4);
    }

    const camDist = g.camera.position.distanceTo(_vSrc);
    this._safeAudio('explosion', camDist, 1.05, 1.65);
    if ((destroyed > 0 || kills > 0) && g.hud && typeof g.hud.hitmarker === 'function') {
      g.hud.hitmarker(true);
    }
  }

  _updateGasPockets(dt) {
    const g = this.game;
    const w = g.world;
    const fx = g.fx;
    const ot = this.oldtown;
    const centerZ = this._chunkCenterZ();
    for (const slot of ot.pockets) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.life) {
        this._expirePocket(slot);
        continue;
      }
      let x = slot.pos.x + slot.driftX * dt;
      let z = slot.pos.z + slot.driftZ * dt;
      if (x < -60) {
        x = -60;
        slot.driftX = Math.abs(slot.driftX);
      } else if (x > 60) {
        x = 60;
        slot.driftX = -Math.abs(slot.driftX);
      }
      if (z < centerZ - 60) {
        z = centerZ - 60;
        slot.driftZ = Math.abs(slot.driftZ);
      } else if (z > centerZ + 60) {
        z = centerZ + 60;
        slot.driftZ = -Math.abs(slot.driftZ);
      }
      const gy = slot.baseY;
      const bob = Math.sin(slot.age * 1.6 + slot.phase) * 0.16;
      slot.pos.set(x, gy + 1.15 + bob, z);

      const lifeK = slot.age / slot.life;
      const fade = lifeK > 0.82 ? Math.max(0.16, (1 - lifeK) / 0.18) : 1;
      const pulse = 1 + 0.1 * Math.sin(slot.age * 3.1 + slot.phase);
      slot.mesh.position.copy(slot.pos);
      slot.mesh.rotation.y += dt * 0.35;
      slot.mesh.scale.setScalar(1.3 * pulse);
      slot.mesh.material.opacity = (0.16 + 0.05 * Math.sin(slot.age * 2.4 + slot.phase)) * fade;
      slot.sprite.position.copy(slot.pos);
      slot.sprite.scale.setScalar(4.2 + 0.5 * Math.sin(slot.age * 2.3 + slot.phase));
      slot.sprite.material.opacity = (0.34 + 0.1 * Math.sin(slot.age * 2.0 + slot.phase)) * fade;
      slot.ring.position.set(x, gy + 0.07, z);
      slot.ring.scale.setScalar(OLDT.pocketRadius * (1 + 0.04 * Math.sin(slot.age * 3.0 + slot.phase)));
      slot.ring.material.opacity = (0.28 + 0.14 * Math.sin(slot.age * 4.0 + slot.phase)) * fade;

      slot.wispT -= dt;
      if (slot.wispT <= 0) {
        slot.wispT = 0.3;
        if (fx && fx.smoke && typeof fx.smoke.emit === 'function') {
          const a = Math.random() * TAU;
          const r0 = Math.random() * 1.05;
          fx.smoke.emit({
            pos: _v1.set(x + Math.cos(a) * r0, gy + 0.55 + Math.random() * 1.2, z + Math.sin(a) * r0),
            vel: _v2.set(
              slot.driftX * 1.5 + this._rand(-0.25, 0.25),
              this._rand(0.25, 0.8),
              slot.driftZ * 1.5 + this._rand(-0.25, 0.25),
            ),
            life: this._rand(1.0, 1.7),
            size0: this._rand(0.6, 0.95),
            size1: this._rand(1.9, 2.7),
            color0: '#d8f07a',
            color1: '#7f9440',
            alpha0: 0.24,
            alpha1: 0,
            gravity: 0.18,
            drag: 0.8,
            sizePow: 0.65,
          });
        }
      }
    }
  }

  _updateOldTown(dt) {
    const g = this.game;
    const ot = this.oldtown;
    if (!ot.pockets) return;

    // ---- eclipse cycle (30 s: 22 s normal + 8 s eclipse)
    if (ot.eclipse) {
      ot.eclipseT += dt;
      if (ot.eclipseT >= OLDT.eclipseDur) {
        ot.eclipse = false;
        ot.eclipseT = 0;
        ot.eclipseTimer = OLDT.eclipseWarmup;
      }
    } else {
      ot.eclipseTimer -= dt;
      if (ot.eclipseTimer <= 0) {
        ot.eclipse = true;
        ot.eclipseT = 0;
        ot.eclipseTimer = 0;
        this._toast('GASLIGHT ECLIPSE', 'GAS DENSITY RISING — SHOOT THE POCKETS');
        if (!this._trySfx('districtPulse')) this._safeAudio('enemyAlert', false);
      }
    }
    ot.eclipseVis += ((ot.eclipse ? 1 : 0) - ot.eclipseVis) * (1 - Math.exp(-5 * dt));
    if (!ot.eclipse && ot.eclipseVis < 0.02) ot.eclipseVis = 0;

    // ---- gas pockets (more frequent during eclipse)
    ot.gasTimer -= dt;
    if (ot.gasTimer <= 0) {
      if (this._activePocketCount() < OLDT.maxPockets) {
        this._spawnGasPocket();
        ot.gasTimer = ot.eclipse ? this._rand(OLDT.gasEclipseMin, OLDT.gasEclipseMax) : this._rand(OLDT.gasMin, OLDT.gasMax);
      } else {
        ot.gasTimer = 1.4;
      }
    }

    this._updateGasPockets(dt);

    // ---- queued ignitions (primary + chained pockets)
    for (let i = ot.pending.length - 1; i >= 0; i--) {
      const ign = ot.pending[i];
      ign.delay -= dt;
      if (ign.delay <= 0) {
        ot.pending.splice(i, 1);
        this._detonateGas(ign.x, ign.y, ign.z);
        if (ign.slot) ign.slot.igniting = false;
        if (g.state !== 'playing') break;
      }
    }
    this._updateIgniteRings(dt);

    // ---- eclipse overlay + fog drive
    const ek = ot.eclipseVis;
    const pulse = 0.9 + 0.05 * Math.sin(this.time * 2.2);
    this._setOverlay(OLDT_OVERLAY_BG, 0.92 * ek * pulse);
    this._setFog(0x150a28, 42, 180, 0.82 * ek);
  }

  // =========================================================================
  // 4. CIVIC MILE — AEGIS SWEEP
  // =========================================================================

  _clearCivic() {
    const c = this.civic;
    if (!c) return;
    if (c.beams) {
      for (const b of c.beams) {
        for (const m of [b.fence, b.rail, b.floor, b.warn, b.ghost]) {
          m.visible = false;
          m.material.opacity = 0;
        }
      }
    }
    this.civic = {
      phase: 'idle',
      phaseT: 0,
      timer: ENTRY_DELAY.civic,
      anchorZ: 0,
      baseY: 0,
      hitCooldown: 0,
      hitEnemies: new Set(),
      sparkT: 0,
      beams: c.beams || [],
      stats: { sweeps: 0, playerHits: 0, enemyHits: 0, beamsFired: 0 },
    };
  }

  _civicPlaceBeam(b, z, baseY) {
    const w = CIVIC.halfWidth * 2;
    b.warn.position.set(0, baseY + 0.05, z);
    b.warn.scale.set(w, 1, 1.3);
    b.floor.position.set(0, baseY + 0.055, z);
    b.floor.scale.set(w, 1, 1.5);
    b.fence.position.set(0, baseY + CIVIC.height * 0.5, z);
    b.fence.scale.set(w, CIVIC.height, 0.18);
    b.rail.position.set(0, baseY + CIVIC.height, z);
    b.rail.scale.set(w, 0.09, 0.26);
    b.ghost.position.set(0, baseY + CIVIC.height * 0.5, z);
    b.ghost.scale.set(w, CIVIC.height, 0.16);
  }

  _civicEnterWarning() {
    const g = this.game;
    const w = g.world;
    const c = this.civic;
    const p = g.player.pos;
    const centerZ = this._chunkCenterZ();
    const anchor = clamp(p.z, centerZ - 38, centerZ + 38);
    c.anchorZ = anchor;
    c.baseY = Math.max(0, w.groundHeightAt(0, anchor));
    c.phase = 'warning';
    c.phaseT = 0;
    c.sparkT = 0;
    c.hitEnemies.clear();

    const b0 = c.beams[0];
    const b1 = c.beams[1];
    b0.dir = 1;
    b0.startZ = clamp(anchor - CIVIC.beamAOffset, centerZ - 64, centerZ + 64);
    b1.dir = -1;
    b1.startZ = clamp(anchor + CIVIC.beamBOffset, centerZ - 64, centerZ + 64);
    for (const b of [b0, b1]) {
      b.z = b.startZ;
      b.prevZ = b.startZ;
      this._civicPlaceBeam(b, b.z, c.baseY);
      b.warn.visible = true;
      b.warn.material.opacity = 0.42;
      b.ghost.visible = true;
      b.ghost.material.opacity = 0.18;
      b.fence.visible = false;
      b.rail.visible = false;
      b.floor.visible = false;
      b.fence.material.opacity = 0;
      b.rail.material.opacity = 0;
      b.floor.material.opacity = 0;
    }
    this._toast('AEGIS SWEEP', 'ENERGY FENCE INBOUND — JUMP OR CLEAR THE AVENUE');
    if (!this._trySfx('aegisSweep')) this._safeAudio('laserShot');
  }

  _civicEnterActive() {
    const c = this.civic;
    c.phase = 'active';
    c.phaseT = 0;
    c.hitCooldown = 0;
    c.sparkT = 0;
    c.hitEnemies.clear();
    c.stats.sweeps++;
    c.stats.beamsFired += 2;
    for (const b of c.beams) {
      b.prevZ = b.z;
      this._civicPlaceBeam(b, b.z, c.baseY);
      b.warn.visible = false;
      b.warn.material.opacity = 0;
      b.ghost.visible = false;
      b.ghost.material.opacity = 0;
      b.fence.visible = true;
      b.fence.material.opacity = 0.42;
      b.rail.visible = true;
      b.rail.material.opacity = 0.85;
      b.floor.visible = true;
      b.floor.material.opacity = 0.34;
    }
  }

  _civicEnterIdle() {
    const c = this.civic;
    c.phase = 'idle';
    c.phaseT = 0;
    c.timer = CIVIC.idleInterval;
    c.hitCooldown = 0;
    c.hitEnemies.clear();
    for (const b of c.beams) {
      for (const m of [b.fence, b.rail, b.floor, b.warn, b.ghost]) {
        m.visible = false;
        m.material.opacity = 0;
      }
    }
  }

  _updateCivicWarning(dt) {
    const c = this.civic;
    const g = this.game;
    const k = clamp(c.phaseT / CIVIC.warningDur, 0, 1);
    const pulse = 0.55 + 0.45 * Math.sin(c.phaseT * 24);
    for (const b of c.beams) {
      b.warn.material.opacity = (0.32 + 0.5 * k) * pulse;
      b.warn.scale.set(CIVIC.halfWidth * 2, 1, 1.1 + 0.5 * pulse);
      b.ghost.material.opacity = (0.08 + 0.24 * k) * pulse;
    }
    c.sparkT -= dt;
    if (c.sparkT <= 0) {
      c.sparkT = 0.15;
      const fx = g.fx;
      if (fx && fx.fire && typeof fx.fire.emit === 'function') {
        for (const b of c.beams) {
          const x = this._rand(-CIVIC.halfWidth, CIVIC.halfWidth);
          fx.fire.emit({
            pos: _v1.set(x, c.baseY + 0.12, b.z + this._rand(-0.3, 0.3)),
            vel: _v2.set(this._rand(-0.6, 0.6), this._rand(0.8, 2.4), this._rand(-0.6, 0.6)),
            life: this._rand(0.16, 0.3),
            size0: this._rand(0.05, 0.1),
            size1: 0.02,
            color0: '#ffd0d6',
            color1: '#ff445a',
            alpha0: 0.85,
            alpha1: 0,
            gravity: -2.5,
            drag: 1.0,
            sizePow: 0.5,
          });
        }
      }
    }
  }

  _civicBeamHitsPlayer(b) {
    const g = this.game;
    const c = this.civic;
    if (c.hitCooldown > 0 || g.state !== 'playing') return;
    const p = g.player;
    if (!p || p.dead) return;
    const pos = p.pos;
    if (Math.abs(pos.x) > CIVIC.halfWidth + 0.4) return;
    if (pos.y - c.baseY >= CIVIC.jumpSafeHeight) return;
    const pz = pos.z;
    const crossed = (b.prevZ - pz) * (b.z - pz) <= 0;
    const near = Math.abs(b.z - pz) <= 0.78;
    if (!crossed && !near) return;
    c.hitCooldown = 0.9;
    c.stats.playerHits++;
    _vSrc.set(pos.x, pos.y + 0.5, pz - b.dir * 2.0);
    g.hurtPlayer(CIVIC.playerDamage, _vSrc, CIVIC.playerKnock, 0.45);
    if (g.state === 'playing' && !p.dead) {
      p.slowTimer = Math.max(p.slowTimer || 0, CIVIC.slowDur);
      p.slowFactor = CIVIC.slowFactor;
      p.vel.z += b.dir * 3.5;
      g.screenFlash = Math.max(g.screenFlash || 0, 0.34);
    }
    const fx = g.fx;
    if (fx) {
      _v1.set(pos.x, pos.y + 1.0, pz);
      if (typeof fx.impactSparks === 'function') fx.impactSparks(_v1, '#9ff4ff', 1.5);
      if (typeof fx.enemyLightPulse === 'function') fx.enemyLightPulse(_v1, '#9ff4ff', 1.2, 0.2);
    }
  }

  _civicBeamHitsEnemies(b) {
    const g = this.game;
    const c = this.civic;
    const en = g.enemies;
    if (!en || !en.enemies || typeof en.damageEnemy !== 'function') return;
    _vPulseDir.set(0, 0, b.dir);
    for (const e of en.enemies) {
      if (!e.alive || e.isExpTarget) continue;
      if (c.hitEnemies.has(e.id)) continue;
      const er = e.radius || 0.6;
      if (Math.abs(e.pos.x) > CIVIC.halfWidth + er) continue;
      const isBoss = !!(e.boss || (e.spec && (e.spec.giant || e.spec.behemoth || e.spec.carrier)));
      if (e.pos.y - c.baseY > CIVIC.height + (e.ground ? 1.6 : 0.6)) continue;
      const ez = e.pos.z;
      const crossed = (b.prevZ - ez) * (b.z - ez) <= 0;
      const near = Math.abs(b.z - ez) <= 0.78 + er * 0.5;
      if (!crossed && !near) continue;
      c.hitEnemies.add(e.id);
      c.stats.enemyHits++;
      en.damageEnemy(e, isBoss ? CIVIC.bossDamage : CIVIC.enemyDamage, _vPulseDir, e.pos);
      if (e.alive) {
        e.stunT = Math.max(e.stunT || 0, isBoss ? CIVIC.bossStun : CIVIC.enemyStun);
        e.flash = 1;
      }
      const fx = g.fx;
      if (fx) {
        if (typeof fx.impactSparks === 'function') fx.impactSparks(e.pos, '#9ff4ff', 1.1);
        if (typeof fx.enemyLightPulse === 'function') fx.enemyLightPulse(e.pos, '#9ff4ff', 0.9, 0.15);
      }
    }
  }

  _updateCivicActive(dt) {
    const c = this.civic;
    const g = this.game;
    for (const b of c.beams) {
      b.prevZ = b.z;
      b.z += b.dir * CIVIC.speed * dt;
      const flicker = 0.72 + 0.16 * Math.sin(this.time * 38 + b.index * 2.1);
      this._civicPlaceBeam(b, b.z, c.baseY);
      b.fence.material.opacity = 0.42 * flicker;
      b.rail.material.opacity = 0.85 * flicker;
      b.floor.material.opacity = 0.34 * flicker;
      this._civicBeamHitsPlayer(b);
      if (g.state !== 'playing') return;
      this._civicBeamHitsEnemies(b);
    }
    c.sparkT -= dt;
    if (c.sparkT <= 0) {
      c.sparkT = 0.05;
      const fx = g.fx;
      if (fx && fx.fire && typeof fx.fire.emit === 'function') {
        const b = c.beams[Math.random() < 0.5 ? 0 : 1];
        const x = this._rand(-CIVIC.halfWidth, CIVIC.halfWidth);
        fx.fire.emit({
          pos: _v1.set(x, c.baseY + this._rand(0.15, 0.9), b.z + this._rand(-0.2, 0.2)),
          vel: _v2.set(this._rand(-1, 1), this._rand(0.4, 1.8), b.dir * this._rand(2, 6)),
          life: this._rand(0.12, 0.26),
          size0: this._rand(0.05, 0.1),
          size1: 0.02,
          color0: '#d8fbff',
          color1: '#57e6ff',
          alpha0: 0.85,
          alpha1: 0,
          gravity: -1.5,
          drag: 1.2,
          sizePow: 0.5,
        });
      }
    }
  }

  _updateCivic(dt) {
    const c = this.civic;
    c.phaseT += dt;
    if (c.hitCooldown > 0) c.hitCooldown = Math.max(0, c.hitCooldown - dt);
    if (c.phase === 'idle') {
      c.timer -= dt;
      if (c.timer <= 0) this._civicEnterWarning();
    } else if (c.phase === 'warning') {
      if (c.phaseT >= CIVIC.warningDur) {
        this._civicEnterActive();
      } else {
        this._updateCivicWarning(dt);
      }
    } else if (c.phase === 'active') {
      if (c.phaseT >= CIVIC.activeDur) {
        this._civicEnterIdle();
      } else {
        this._updateCivicActive(dt);
      }
    }
  }

  // =========================================================================
  // 5. THE CORE — REACTOR PULSES
  // =========================================================================

  _clearCore() {
    const c = this.core;
    if (!c) return;
    const meshes = [c.srcRing, c.srcInner, c.srcCol, c.srcSprite, c.flashCol, c.ringMesh, c.ringMesh2, c.wallMesh];
    for (const m of meshes) {
      if (!m) continue;
      m.visible = false;
      if (m.material) m.material.opacity = 0;
    }
    this._resetCore();
  }

  _coreInitSource() {
    const g = this.game;
    const c = this.core;
    if (!g || !g.world || !g.world.target) return;
    const t = g.world.target;
    c.srcX = t.x;
    c.srcZ = t.z;
    c.srcY = Math.max(0, g.world.groundHeightAt(t.x, t.z));
    c.srcSet = true;
  }

  _coreEnterTelegraph() {
    const g = this.game;
    const c = this.core;
    if (!c.srcSet) this._coreInitSource();
    c.phase = 'telegraph';
    c.phaseT = 0;
    c.accelerated = !!(g.hold && g.hold.active && g.hold.timeLeft <= 15);
    c.speed = c.accelerated ? CORE.accelSpeed : CORE.speed;
    c.srcPulseT = 0;
    c.playerHit = false;
    c.enemyHitIds.clear();
    c.ringR = 0;
    c.prevR = 0;
    c.ringMesh.visible = false;
    c.ringMesh2.visible = false;
    c.wallMesh.visible = false;
    c.srcRing.position.set(c.srcX, c.srcY + 0.08, c.srcZ);
    c.srcRing.scale.setScalar(5);
    c.srcRing.material.opacity = 0.3;
    c.srcRing.visible = true;
    c.srcInner.position.set(c.srcX, c.srcY + 0.1, c.srcZ);
    c.srcInner.scale.setScalar(9);
    c.srcInner.material.opacity = 0.5;
    c.srcInner.visible = true;
    c.srcCol.position.set(c.srcX, c.srcY + 3, c.srcZ);
    c.srcCol.scale.set(1.1, 6, 1.1);
    c.srcCol.material.opacity = 0.2;
    c.srcCol.visible = true;
    c.srcSprite.position.set(c.srcX, c.srcY + 1.4, c.srcZ);
    c.srcSprite.scale.setScalar(6);
    c.srcSprite.material.opacity = 0.35;
    c.srcSprite.visible = true;
    c.stats.pulses++;
    this._toast(
      'REACTOR PULSE',
      c.accelerated ? 'SHOCKWAVE INBOUND — PULSE ACCELERATING' : 'SHOCKWAVE INBOUND — BREAK LINE OF SIGHT OR CLIMB',
    );
    if (!this._trySfx('districtPulse')) this._safeAudio('enemyAlert', true);
  }

  _coreLaunchRing() {
    const g = this.game;
    const c = this.core;
    const fx = g.fx;
    c.phase = 'ring';
    c.phaseT = 0;
    c.ringR = 0;
    c.prevR = 0;
    c.playerHit = false;
    c.enemyHitIds.clear();
    c.ringSparkT = 0;
    c.srcRing.visible = false;
    c.srcInner.visible = false;
    c.srcCol.visible = false;
    c.srcSprite.position.set(c.srcX, c.srcY + 1.4, c.srcZ);
    c.srcSprite.visible = true;
    c.srcSprite.material.opacity = 0.85;
    c.flashX = c.srcX;
    c.flashY = c.srcY;
    c.flashZ = c.srcZ;
    c.flashT = CORE.flashDur;
    c.flashCol.visible = true;
    c.flashCol.position.set(c.srcX, c.srcY + 8, c.srcZ);
    c.flashCol.scale.set(1.4, 16, 1.4);
    c.flashCol.material.opacity = 0.85;
    c.ringMesh.visible = true;
    c.ringMesh2.visible = true;
    c.wallMesh.visible = true;
    this._updateCoreRingVisual();
    if (fx) {
      if (typeof fx.enemyLightPulse === 'function') {
        _v1.set(c.srcX, c.srcY + 1.4, c.srcZ);
        fx.enemyLightPulse(_v1, '#ff5a7a', 2.6, 0.5);
      }
      if (fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * TAU;
          const sp = this._rand(3, 10);
          fx.fire.emit({
            pos: _v1.set(c.srcX + this._rand(-1, 1), c.srcY + this._rand(0.4, 4.5), c.srcZ + this._rand(-1, 1)),
            vel: _v2.set(Math.cos(a) * sp, this._rand(2, 8), Math.sin(a) * sp),
            life: this._rand(0.3, 0.65),
            size0: this._rand(0.14, 0.28),
            size1: 0.04,
            color0: i % 2 === 0 ? '#ffe0e6' : '#ff9ab0',
            color1: '#ff3a6e',
            alpha0: 0.9,
            alpha1: 0,
            gravity: -3,
            drag: 1.0,
            sizePow: 0.55,
          });
        }
      }
      if (fx.smoke && typeof fx.smoke.emit === 'function') {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * TAU;
          fx.smoke.emit({
            pos: _v1.set(c.srcX + Math.cos(a) * this._rand(0.4, 2), c.srcY + this._rand(0.3, 1.6), c.srcZ + Math.sin(a) * this._rand(0.4, 2)),
            vel: _v2.set(Math.cos(a) * this._rand(1, 3), this._rand(0.6, 2.2), Math.sin(a) * this._rand(1, 3)),
            life: this._rand(0.7, 1.3),
            size0: 0.7,
            size1: this._rand(2.0, 3.0),
            color0: '#e8c4c8',
            color1: '#8a6a72',
            alpha0: 0.26,
            alpha1: 0,
            gravity: 0.2,
            drag: 1.4,
            sizePow: 0.65,
          });
        }
      }
    }
    _v1.set(c.srcX, c.srcY, c.srcZ);
    const dist = g.camera.position.distanceTo(_v1);
    this._safeAudio('explosion', dist, 0.8, 1.8);
  }

  _updateCoreTelegraph(dt) {
    const c = this.core;
    const g = this.game;
    const fx = g.fx;
    const k = clamp(c.phaseT / CORE.telegraphDur, 0, 1);
    const pulse = 0.55 + 0.45 * Math.sin(c.phaseT * 16);
    c.srcRing.material.opacity = (0.25 + 0.55 * k) * pulse;
    c.srcRing.scale.setScalar(5 + k * 6);
    c.srcInner.material.opacity = (0.45 + 0.45 * k) * pulse;
    c.srcInner.scale.setScalar((9 - k * 6.5) * (1 + 0.04 * Math.sin(c.phaseT * 12)));
    c.srcCol.material.opacity = (0.12 + 0.34 * k) * pulse;
    const hgt = 6 + k * 18;
    c.srcCol.scale.set(1.1 + k * 1.4, hgt, 1.1 + k * 1.4);
    c.srcCol.position.set(c.srcX, c.srcY + hgt * 0.5, c.srcZ);
    c.srcSprite.material.opacity = (0.3 + 0.5 * k) * pulse;
    c.srcSprite.position.set(c.srcX, c.srcY + 1.4, c.srcZ);
    c.srcSprite.scale.setScalar(6 + k * 8);
    c.srcPulseT -= dt;
    if (c.srcPulseT <= 0) {
      c.srcPulseT = 0.42;
      if (fx && typeof fx.enemyLightPulse === 'function') {
        _v1.set(c.srcX, c.srcY + 1.2, c.srcZ);
        fx.enemyLightPulse(_v1, '#ff4a6e', 1.2 + k * 1.2, 0.32);
      }
      if (fx && fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          const r0 = this._rand(0.4, 2.4);
          fx.fire.emit({
            pos: _v1.set(c.srcX + Math.cos(a) * r0, c.srcY + this._rand(0.15, 0.9), c.srcZ + Math.sin(a) * r0),
            vel: _v2.set(Math.cos(a) * 0.8, this._rand(1.2, 3.6), Math.sin(a) * 0.8),
            life: this._rand(0.3, 0.6),
            size0: this._rand(0.08, 0.16),
            size1: 0.02,
            color0: '#ffd6dc',
            color1: '#ff3a6e',
            alpha0: 0.85,
            alpha1: 0,
            gravity: 0.4,
            drag: 0.9,
            sizePow: 0.55,
          });
        }
      }
    }
  }

  _updateCoreRingVisual() {
    const c = this.core;
    const y = c.srcY;
    const r = Math.max(0.01, c.ringR);
    c.ringMesh.position.set(c.srcX, y + 0.09, c.srcZ);
    c.ringMesh.scale.set(r, 1, r);
    c.ringMesh2.position.set(c.srcX, y + 0.11, c.srcZ);
    c.ringMesh2.scale.set(Math.max(0.01, r - 1.4), 1, Math.max(0.01, r - 1.4));
    c.wallMesh.position.set(c.srcX, y + 1.4, c.srcZ);
    c.wallMesh.scale.set(r, 2.8, r);
    const k = c.ringR / c.maxR;
    const a = 0.9 * (1 - 0.55 * k);
    c.ringMesh.material.opacity = a;
    c.ringMesh2.material.opacity = a * 0.55;
    c.wallMesh.material.opacity = 0.22 * (1 - 0.5 * k) * (0.8 + 0.2 * Math.sin(this.time * 24));
  }

  _updateCoreFlash(dt) {
    const c = this.core;
    if (c.flashT <= 0) return;
    c.flashT = Math.max(0, c.flashT - dt);
    const kk = clamp(1 - c.flashT / CORE.flashDur, 0, 1);
    if (c.flashT <= 0) {
      c.flashCol.visible = false;
      c.flashCol.material.opacity = 0;
      return;
    }
    const hgt = 16 + kk * 8;
    c.flashCol.visible = true;
    c.flashCol.position.set(c.flashX, c.flashY + hgt * 0.5, c.flashZ);
    c.flashCol.scale.set(1.0 + kk * 2.2, hgt, 1.0 + kk * 2.2);
    c.flashCol.material.opacity = (1 - kk) * 0.85;
  }

  _coreLineBlocked(px, pyChest, pz) {
    const c = this.core;
    const w = this.game && this.game.world;
    if (!w || typeof w.sphereHit !== 'function') return false;
    const dx = px - c.srcX;
    const dz = pz - c.srcZ;
    const len = Math.hypot(dx, dz);
    if (len < 1.4) return false;
    const y0 = c.srcY + 0.9;
    const steps = Math.min(72, Math.max(3, Math.floor(len / 1.5)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const along = t * len;
      if (along < 1.3 || len - along < 1.2) continue;
      _vBlock.set(c.srcX + dx * t, y0 + (pyChest - y0) * t, c.srcZ + dz * t);
      if (w.sphereHit(_vBlock, 0.14)) return true;
    }
    return false;
  }

  /** Debug helper: would a solid block shield a player standing at (x, z)? */
  coreLineBlocked(x, z) {
    if (!this.core.srcSet) this._coreInitSource();
    const w = this.game && this.game.world;
    if (!w) return false;
    return this._coreLineBlocked(x, w.groundHeightAt(x, z) + 1.0, z);
  }

  _updateCoreRing(dt) {
    const c = this.core;
    const g = this.game;
    const fx = g.fx;
    const w = g.world;
    c.prevR = c.ringR;
    c.ringR = Math.min(c.maxR, c.speed * c.phaseT);
    this._updateCoreRingVisual();

    // source sprite fade-out + ring sparks
    if (c.srcSprite.visible) {
      c.srcSprite.material.opacity *= Math.exp(-3.5 * dt);
      if (c.srcSprite.material.opacity <= 0.02) c.srcSprite.visible = false;
    }
    c.ringSparkT -= dt;
    if (c.ringSparkT <= 0) {
      c.ringSparkT = 0.1;
      if (fx && fx.fire && typeof fx.fire.emit === 'function') {
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * TAU;
          const x = c.srcX + Math.cos(a) * c.ringR;
          const z = c.srcZ + Math.sin(a) * c.ringR;
          let y = c.srcY + 0.25;
          if (!w.inCanal(x, z)) y = Math.max(0.2, w.groundHeightAt(x, z) + 0.25);
          fx.fire.emit({
            pos: _v1.set(x, y, z),
            vel: _v2.set(Math.cos(a) * 2.0, this._rand(1.0, 3.0), Math.sin(a) * 2.0),
            life: this._rand(0.18, 0.38),
            size0: this._rand(0.1, 0.2),
            size1: 0.03,
            color0: i % 2 === 0 ? '#ffe0e6' : '#a8f4ff',
            color1: '#ff3a6e',
            alpha0: 0.85,
            alpha1: 0,
            gravity: -2,
            drag: 0.8,
            sizePow: 0.55,
          });
        }
      }
    }

    // ---- player: ring crosses the player's distance from the source
    const p = g.player.pos;
    if (!c.playerHit) {
      const dx = p.x - c.srcX;
      const dz = p.z - c.srcZ;
      const d = Math.hypot(dx, dz);
      if (c.prevR <= d && d < c.ringR) {
        const groundY = w.groundHeightAt(p.x, p.z);
        const feetH = p.y - groundY;
        if (feetH >= CORE.airSafeHeight) {
          c.playerHit = true;
          c.stats.dodgedByHeight++;
        } else if (this._coreLineBlocked(p.x, p.y + 1.0, p.z)) {
          c.playerHit = true;
          c.stats.blockedByCover++;
        } else {
          c.playerHit = true;
          c.stats.playerHits++;
          _vSrc.set(c.srcX, c.srcY + 0.4, c.srcZ);
          this._hurtPlayer(CORE.playerDamage, _vSrc, 6.5, 0.5);
          if (g.state === 'playing' && !g.player.dead) {
            g.screenFlash = Math.max(g.screenFlash || 0, 0.36);
            if (typeof g.player.addShake === 'function') g.player.addShake(0.35);
            if (fx) {
              _v1.set(p.x, p.y + 1.0, p.z);
              if (typeof fx.impactSparks === 'function') fx.impactSparks(_v1, '#ff8aa0', 1.7);
              if (typeof fx.enemyLightPulse === 'function') fx.enemyLightPulse(_v1, '#ff6a8a', 1.6, 0.25);
            }
          }
        }
      }
    }

    // ---- enemies caught inside the expanding wave
    const en = g.enemies;
    if (en && en.enemies && typeof en.damageEnemy === 'function') {
      for (const e of en.enemies) {
        if (!e.alive || e.isExpTarget || c.enemyHitIds.has(e.id)) continue;
        const ed = Math.hypot(e.pos.x - c.srcX, e.pos.z - c.srcZ);
        if (ed > c.ringR) continue;
        c.enemyHitIds.add(e.id);
        const isBoss = !!(e.boss || (e.spec && (e.spec.giant || e.spec.behemoth || e.spec.carrier)));
        _vPulseDir.set(e.pos.x - c.srcX, 0, e.pos.z - c.srcZ);
        if (_vPulseDir.lengthSq() < 1e-6) _vPulseDir.set(0, 0, -1);
        else _vPulseDir.normalize();
        c.stats.enemyHits++;
        en.damageEnemy(e, isBoss ? CORE.bossEnemyDamage : CORE.enemyDamage, _vPulseDir, e.pos);
        if (e.alive) {
          e.stunT = Math.max(e.stunT || 0, isBoss ? CORE.bossEnemyStun : CORE.enemyStun);
          e.flash = 1;
        }
        if (fx && typeof fx.impactSparks === 'function') fx.impactSparks(e.pos, '#ff8aa0', 1.2);
      }
    }

    if (c.ringR >= c.maxR) this._coreEnterIdle();
  }

  _coreEnterIdle() {
    const c = this.core;
    c.phase = 'idle';
    c.phaseT = 0;
    c.ringR = 0;
    c.prevR = 0;
    c.srcRing.visible = false;
    c.srcInner.visible = false;
    c.srcCol.visible = false;
    c.srcSprite.visible = false;
    c.ringMesh.visible = false;
    c.ringMesh2.visible = false;
    c.wallMesh.visible = false;
    for (const m of [c.srcRing, c.srcInner, c.srcCol, c.srcSprite, c.ringMesh, c.ringMesh2, c.wallMesh]) {
      if (m && m.material) m.material.opacity = 0;
    }
    const interval = c.accelerated ? CORE.accelInterval : CORE.interval;
    c.timer = Math.max(1.6, interval - CORE.telegraphDur - c.maxR / Math.max(1, c.speed));
  }

  _updateCore(dt) {
    const c = this.core;
    if (!c.srcSet) this._coreInitSource();
    c.phaseT += dt;
    this._updateCoreFlash(dt);
    if (c.phase === 'idle') {
      c.timer -= dt;
      if (c.timer <= 0) this._coreEnterTelegraph();
    } else if (c.phase === 'telegraph') {
      if (c.phaseT >= CORE.telegraphDur) {
        this._coreLaunchRing();
      } else {
        this._updateCoreTelegraph(dt);
      }
    } else if (c.phase === 'ring') {
      this._updateCoreRing(dt);
    }
    const overlayOp =
      c.phase === 'telegraph'
        ? 0.42 * clamp(c.phaseT / CORE.telegraphDur, 0, 1) * (0.72 + 0.28 * Math.sin(this.time * 10))
        : 0;
    this._setOverlay(CORE_OVERLAY_BG, overlayOp);
  }

  // =========================================================================
  // Debug / test helpers
  // =========================================================================

  /**
   * Enable/disable all district mechanics (default enabled). Disabling is
   * idempotent and immediately cleans up active transient hazards, FX, DOM
   * overlay and fog drive. `resetRun()` preserves the current flag so test
   * setups can isolate district mechanics across restarts.
   */
  setEnabled(flag) {
    const on = !!flag;
    if (this.enabled === on) return this.enabled;
    this.enabled = on;
    if (!on) {
      this._deactivate();
      this.engaged = false;
      this._clearOverlay();
      this._restoreFog();
    }
    return this.enabled;
  }

  /** Teleport the player into a district chunk and restart that district's cycle. */
  forceDistrict(index) {
    const g = this.game;
    if (!g || !g.player || !g.world || !this.enabled) return this.getDebugState();
    const k = clamp(Math.round(Number(index) || 0), 0, NUM_CHUNKS - 1);
    const w = g.world;
    const candidates = [24, 18, 30, 12, 36, 6, 42, 0];
    let z = 24 - k * CHUNK_LEN;
    let gy = 0;
    let found = false;
    for (const lz of candidates) {
      const cz = lz - k * CHUNK_LEN;
      if (w.inCanal(0, cz)) continue;
      const cgy = w.groundHeightAt(0, cz);
      _v1.set(0, cgy + 0.9, cz);
      if (w.sphereHit(_v1, 0.6)) continue;
      z = cz;
      gy = cgy;
      found = true;
      break;
    }
    if (!found) {
      z = 24 - k * CHUNK_LEN;
      gy = w.groundHeightAt(0, z);
    }
    w.updateChunks(z);
    w.updateShadowFocus(0, z);
    const p = g.player;
    p.pos.set(0, gy, z);
    p.vel.set(0, 0, 0);
    p.yaw = 0;
    p.pitch = 0;
    p.grounded = true;
    p.wasInWater = false;
    p.slowTimer = 0;
    p.slowFactor = 1;
    if (typeof p.syncCamera === 'function') p.syncCamera();
    this.district = k;
    this.districtId = DISTRICT_IDS[k];
    this._enterDistrict(k);
    return this.getDebugState();
  }

  /**
   * Jump straight to a district phase for tests.
   * Supported phases: harbor [calm|warning|storm|gust|lightning],
   * ironworks [calm|warning|surge|vent], oldtown [normal|eclipse|gas],
   * civic [idle|warning|active], core [idle|telegraph|ring].
   * Optional opts: { x, z, life, speed, maxRadius } where relevant.
   */
  forcePhase(name, opts = {}) {
    const g = this.game;
    if (!g || !g.world || !g.player || !this.enabled) return this.getDebugState();
    const cur = g.world.chunkIndexAtZ(g.player.pos.z);
    if (this.activeDistrict !== cur) this._enterDistrict(cur);
    const phase = String(name || '').toLowerCase();
    const o = opts || {};
    if (this.district === 0) {
      const h = this.harbor;
      if (phase === 'calm') {
        this._harborEnterCalm();
      } else if (phase === 'warning') {
        this._harborEnterCalm();
        this._harborEnterWarning();
      } else if (phase === 'storm') {
        this._harborEnterStorm();
        h.rainK = Math.max(h.rainK, 0.85);
      } else if (phase === 'gust') {
        h.phase = 'storm';
        h.phaseT = 1.5;
        h.entry = false;
        h.strikeTimer = 99;
        h.gustIndex = 2;
        h.gustState = 'warning';
        h.gustT = 0;
        h.gustDur = HARBOR.gustWarn;
        h.gustFxT = 0;
        h.gustDirX = 1;
        h.gustDirZ = 0;
        this._cancelHarborTelegraphs();
        this._toast('WIND GUST', 'BRACE — CROSSWIND');
      } else if (phase === 'lightning' || phase === 'strike') {
        if (Number.isFinite(o.x) && Number.isFinite(o.z)) this._spawnHarborStrikeAt(o.x, o.z);
        else this._spawnHarborStrike();
      }
    } else if (this.district === 1) {
      const iw = this.ironworks;
      if (phase === 'calm') {
        this._ironEnterCalm();
      } else if (phase === 'warning') {
        this._ironEnterWarning();
      } else if (phase === 'surge') {
        this._ironEnterSurge();
      } else if (phase === 'vent') {
        const p = g.player.pos;
        if (Number.isFinite(o.x) && Number.isFinite(o.z)) this._spawnVentAt(o.x, o.z);
        else this._spawnVentAt(p.x + 2.2, p.z);
      } else if (phase === 'clear') {
        for (const v of iw.vents) {
          v.active = false;
          v.state = 'telegraph';
          v.ring.visible = false;
          v.inner.visible = false;
          v.sprite.visible = false;
          v.column.visible = false;
        }
      }
    } else if (this.district === 2) {
      const ot = this.oldtown;
      if (phase === 'normal' || phase === 'calm') {
        ot.eclipse = false;
        ot.eclipseT = 0;
        ot.eclipseTimer = OLDT.eclipseWarmup;
      } else if (phase === 'eclipse') {
        ot.eclipse = true;
        ot.eclipseT = 0;
        ot.eclipseTimer = 0;
        this._toast('GASLIGHT ECLIPSE', 'GAS DENSITY RISING — SHOOT THE POCKETS');
      } else if (phase === 'gas' || phase === 'pocket') {
        this._spawnGasPocket(
          Number.isFinite(o.x) ? o.x : NaN,
          Number.isFinite(o.z) ? o.z : NaN,
          Number.isFinite(o.life) ? o.life : NaN,
        );
      }
    } else if (this.district === 3) {
      if (phase === 'idle') {
        this._civicEnterIdle();
      } else if (phase === 'warning' || phase === 'sweep') {
        this._civicEnterWarning();
      } else if (phase === 'active') {
        this._civicEnterWarning();
        this._civicEnterActive();
      }
    } else if (this.district === 4) {
      const c = this.core;
      if (phase === 'idle') {
        this._coreEnterIdle();
      } else if (phase === 'telegraph') {
        this._coreEnterTelegraph();
      } else if (phase === 'ring' || phase === 'pulse') {
        this._coreEnterTelegraph();
        if (Number.isFinite(o.speed)) c.speed = o.speed;
        if (Number.isFinite(o.maxRadius)) c.maxR = Math.max(2, o.maxRadius);
        this._coreLaunchRing();
      }
    }
    return this.getDebugState();
  }

  _countVisibleFx() {
    if (!this.group) return 0;
    let n = 0;
    const kids = this.group.children;
    for (let i = 0; i < kids.length; i++) if (kids[i].visible) n++;
    return n;
  }

  getDebugState() {
    const h = this.harbor;
    const iw = this.ironworks;
    const ot = this.oldtown;
    const cv = this.civic;
    const cr = this.core;
    const r2 = (v) => +Number(v || 0).toFixed(2);

    let telegraphs = 0;
    if (h && h.telegraphs) for (const t of h.telegraphs) if (t.active) telegraphs++;
    let flashes = 0;
    if (h && h.flashes) for (const f of h.flashes) if (f.active) flashes++;

    let ventsTelegraphing = 0;
    let ventsAfter = 0;
    if (iw && iw.vents) {
      for (const v of iw.vents) {
        if (!v.active) continue;
        if (v.state === 'telegraph') ventsTelegraphing++;
        else ventsAfter++;
      }
    }

    let pocketsActive = 0;
    let pocketReg = 0;
    if (ot && ot.pockets) {
      for (const p of ot.pockets) {
        if (p.active) pocketsActive++;
        if (p.active && p.target && p.target.alive) pocketReg++;
      }
    }
    let igniteRingsActive = 0;
    if (ot && ot.igniteRings) for (const r of ot.igniteRings) if (r.active) igniteRingsActive++;

    let beamsActive = 0;
    let beamsWarn = 0;
    if (cv && cv.beams) {
      for (const b of cv.beams) {
        if (b.fence.visible) beamsActive++;
        if (b.warn.visible) beamsWarn++;
      }
    }

    const expTargets = this.game && this.game.enemies && Array.isArray(this.game.enemies.expTargets)
      ? this.game.enemies.expTargets.filter((t) => t && t.kind === 'gasPocket' && t.alive).length
      : 0;

    return {
      district: this.district,
      districtId: this.districtId,
      districtName: DISTRICT_NAMES[this.district] || '',
      activeDistrict: this.activeDistrict,
      enabled: !!this.enabled,
      engaged: !!this.engaged,
      phase: this.phase,
      phaseT: r2(this.phaseT),
      cycleT: r2(this.cycleT),
      time: r2(this.time),
      activeHazards: {
        telegraphs,
        flashes,
        ventsTelegraphing,
        ventsAfter,
        pockets: pocketsActive,
        igniteRings: igniteRingsActive,
        beamsActive,
        beamsWarning: beamsWarn,
        ring: cr && cr.phase === 'ring' ? 1 : 0,
      },
      hud: {
        fogActive: !!this._fogBase,
        overlay: !!(this._overlay && this._overlay.isConnected),
        overlayOpacity: this._overlay ? +Number(parseFloat(this._overlay.style.opacity) || 0).toFixed(2) : 0,
        rainVisible: !!(this.rain && this.rain.lines.visible),
        rainOpacity: this.rain ? r2(this.rain.mat.opacity) : 0,
        visibleMeshes: this._countVisibleFx(),
      },
      expTargets,
      harbor: {
        phase: h ? h.phase : 'idle',
        phaseT: r2(h && h.phaseT),
        entry: !!(h && h.entry),
        strikeTimer: r2(h && h.strikeTimer),
        telegraphs,
        flashes,
        storming: !!(h && h.phase === 'storm'),
        warning: !!(h && h.phase === 'warning'),
        rainK: r2(h && h.rainK),
        gustState: h ? h.gustState : 'none',
        gustT: r2(h && h.gustT),
        gustDirX: h ? h.gustDirX : 0,
        gustDirZ: r2(h && h.gustDirZ),
        strikes: h ? h.stats.strikes : 0,
        enemiesHit: h ? h.stats.enemiesHit : 0,
        playerHits: h ? h.stats.playerHits : 0,
        gusts: h ? h.stats.gusts : 0,
        blocksDestroyed: h ? h.stats.blocksDestroyed : 0,
      },
      ironworks: {
        phase: iw ? iw.phase : 'idle',
        phaseT: r2(iw && iw.phaseT),
        entry: !!(iw && iw.entry),
        ventTimer: r2(iw && iw.ventTimer),
        ventsTelegraphing,
        ventsAfter,
        surges: iw ? iw.stats.eruptions : 0,
        ventsSpawned: iw ? iw.stats.vents : 0,
        eruptions: iw ? iw.stats.eruptions : 0,
        enemiesHit: iw ? iw.stats.enemiesHit : 0,
        playerHits: iw ? iw.stats.playerHits : 0,
        playerLaunches: iw ? iw.stats.playerLaunches : 0,
        barrelsArmed: iw ? iw.stats.barrelsArmed : 0,
      },
      oldtown: {
        eclipse: !!(ot && ot.eclipse),
        eclipseT: r2(ot && ot.eclipseT),
        eclipseTimer: r2(ot && ot.eclipseTimer),
        eclipseVis: r2(ot && ot.eclipseVis),
        gasTimer: r2(ot && ot.gasTimer),
        pockets: pocketsActive,
        pocketsRegistered: pocketReg,
        pendingIgnitions: ot ? ot.pending.length : 0,
        igniteRings: igniteRingsActive,
        spawned: ot ? ot.stats.spawned : 0,
        ignited: ot ? ot.stats.ignited : 0,
        explosions: ot ? ot.stats.explosions : 0,
        chains: ot ? ot.stats.chains : 0,
        playerHits: ot ? ot.stats.playerHits : 0,
        enemiesKilled: ot ? ot.stats.enemiesKilled : 0,
        blocksDestroyed: ot ? ot.stats.blocksDestroyed : 0,
      },
      civic: {
        phase: cv ? cv.phase : 'idle',
        phaseT: r2(cv && cv.phaseT),
        timer: r2(cv && cv.timer),
        beamsActive,
        beamsWarning: beamsWarn,
        beams: cv && cv.beams ? cv.beams.map((b) => ({ dir: b.dir, z: r2(b.z), prevZ: r2(b.prevZ), visible: !!b.fence.visible })) : [],
        hitCooldown: r2(cv && cv.hitCooldown),
        sweeps: cv ? cv.stats.sweeps : 0,
        playerHits: cv ? cv.stats.playerHits : 0,
        enemyHits: cv ? cv.stats.enemyHits : 0,
        beamsFired: cv ? cv.stats.beamsFired : 0,
      },
      core: {
        phase: cr ? cr.phase : 'idle',
        phaseT: r2(cr && cr.phaseT),
        timer: r2(cr && cr.timer),
        source: cr ? [r2(cr.srcX), r2(cr.srcY), r2(cr.srcZ)] : [0, 0, 0],
        ringRadius: r2(cr && cr.ringR),
        prevRadius: r2(cr && cr.prevR),
        speed: r2(cr && cr.speed),
        maxRadius: r2(cr && cr.maxR),
        accelerated: !!(cr && cr.accelerated),
        playerHit: !!(cr && cr.playerHit),
        pulses: cr ? cr.stats.pulses : 0,
        playerHits: cr ? cr.stats.playerHits : 0,
        enemyHits: cr ? cr.stats.enemyHits : 0,
        blockedByCover: cr ? cr.stats.blockedByCover : 0,
        dodgedByHeight: cr ? cr.stats.dodgedByHeight : 0,
      },
    };
  }
}
