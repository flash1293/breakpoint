import * as THREE from 'three';
import { ARENA, CANAL, CELL, PLAYER, WEAPON } from './config.js';

const HALF = CELL / 2;
const EPS = 0.002;
const approach = (value, target, maxDelta) => {
  if (value < target) return Math.min(value + maxDelta, target);
  if (value > target) return Math.max(value - maxDelta, target);
  return value;
};
const clamp = THREE.MathUtils.clamp;

// Camera shake tuning. Trauma is driven by a multi-frequency decaying envelope
// (punchier than linear shake thanks to the ^1.25 response curve) plus a
// short-lived directional push / roll kick from the blast side. All amplitudes
// are capped so heavy chains stay readable and ADS remains usable.
const SHAKE = {
  maxTrauma: 1.4,
  baseDecay: 0.62, // trauma/s decay floor
  traumaDecay: 1.15, // extra decay per unit trauma (big blasts ring out ~1 s)
  pitchAmp: 0.078,
  yawAmp: 0.07,
  rollAmp: 0.058,
  rollCap: 0.115, // total roll clamp (rad, ~6.6 deg)
  posJitterAmp: 0.038,
  dirPosAmp: 0.105, // directional camera push (m)
  dirDecay: 4.2, // directional push decay/s
  rollKickDecay: 3.6,
  punchDecay: 4.4,
  aimRotScale: 0.55, // rotation shake scale while ADS
  aimPosScale: 0.5,
};

// Ground slam tuning: airborne dive triggered by KeyC / ControlLeft (D-pad Down).
// Power scales with the height the dive starts from, then drives radius,
// damage, FX size, audio weight and camera shake.
const SLAM = {
  minHeight: 1.1, // minimum feet-to-ground clearance (m) to start a dive
  diveSpeed: -26, // locked downward velocity during the dive (m/s)
  cooldown: 1.1, // seconds before the next slam is allowed
  powerHeight: 5.5, // height (m) mapping to power 1.0
  powerMin: 0.8,
  powerMax: 1.5,
  radiusMin: 6.0, // shockwave radius at power 0.8
  radiusMax: 7.5, // shockwave radius at power 1.5
  damage: 110, // enemy damage at power 1.0 (final = round(damage * power))
  airDrag: 5.5, // horizontal damping while diving (1/s)
  startHorizontalDamp: 0.55, // fraction of horizontal velocity kept at dive start
};

// Rocket-jump assist tuning. main.detonate calls rocketJumpAssist() for weapon
// source 'rocket'; a close blast grants a controlled launch + reduced self
// damage so rocket jumping is a viable mobility/escape skill.
const ROCKET_JUMP = {
  minFalloff: 0.15, // below this the blast only knocks back (no assist)
  selfDamageMult: 0.4, // self-damage multiplier while assisted
  launchMax: 20.5, // upward launch floor at falloff 1.0 (m/s, ~9.1 m apex)
  falloffScaleMin: 0.55, // launch scales 0.55..1.0 with falloff
  window: 0.42, // seconds of boosted air control after a rocket jump
  airControlBoost: 1.35, // air-accel multiplier during rocketJumpT
  horizontalKick: 2.0, // extra horizontal kick away from blast at falloff 1.0 (m/s)
};

// ---------------------------------------------------------------------------
// First-person controller: movement, grid collision, camera bob & shake
// ---------------------------------------------------------------------------
export class Player {
  constructor(camera, world, audio) {
    this.camera = camera;
    this.world = world;
    this.audio = audio;
    camera.rotation.order = 'YXZ';

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.radius = PLAYER.radius;
    this.height = PLAYER.height;
    this.eye = PLAYER.eye;

    this.yaw = 0;
    this.pitch = 0;
    this.health = PLAYER.maxHealth;
    this.dead = false;
    this.aiming = false;
    this.regenDelay = 0;
    this.regenerating = false;
    this.shield = 0;
    this.shieldMax = 0;
    this.shieldTimer = 0;
    this.slowTimer = 0;
    this.slowFactor = 1;

    this.grounded = true;
    this._deepOverlap = false;
    this._sideOverlapY = false;
    this._diag = {
      blockContacts: 0,
      blockPushX: 0,
      blockPushZ: 0,
      deepOverlap: false,
      deepEject: false,
      ejectX: 0,
      ejectZ: 0,
      sideOverlapY: false,
      terrainBlockX: false,
      terrainBlockZ: false,
      boundsX: false,
      boundsZ: false,
      carPush: false,
      carPushX: 0,
      carPushZ: 0,
      barrelPush: false,
      barrelPushX: 0,
      barrelPushZ: 0,
      lastBlock: null,
      lastBlockSite: null,
    };
    this.lastHitAge = 99;
    this.lastHitImpulse = [0, 0];
    this.sprinting = false;
    this.speed2d = 0;
    this.moving = false;
    this.jumpLatch = false;

    // jetpack super jump state
    this.jetMaxFuel = PLAYER.jetpack.maxFuel;
    this.jetFuel = this.jetMaxFuel;
    this.jetActive = false;
    this.jetReady = true;
    this.jetCooldown = 0;
    this.jetRegenDelay = 0;
    this.jetAirTime = 0;
    this.jetBurn = 0;
    this.jetBurnFuel = 0;
    this.jetArmed = false;

    // ground slam + rocket jump state
    this.slamActive = false;
    this.slamCooldown = 0;
    this.slamPower = 0;
    this.slamCount = 0;
    this.slamImpacts = [];
    this.rocketJumpT = 0;

    this.bobPhase = 0;
    this.bobAmp = 0;
    this.landOffset = 0;
    this.landVel = 0;
    this.lastLandImpact = 0;
    this.landCount = 0;
    this.lean = 0;
    this.shake = 0;
    this.shakeDirX = 0;
    this.shakeDirZ = 0;
    this.shakeDirY = 0.35;
    this.shakeDirMag = 0;
    this.shakeRoll = 0;
    this.shakePunch = 0;
    this.shakePeak = 0;
    this.shakeCount = 0;
    this.shakeDirAge = 99;
    this._shakeApplied = { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0, env: 0 };
    this.sprintK = 0;
    this.time = 0;
    this.wasInWater = false;

    this.reset();
  }

  reset() {
    const s = PLAYER.spawn;
    this.pos.set(s.x, 0, s.z);
    this.vel.set(0, 0, 0);
    this.yaw = s.yaw;
    this.pitch = s.pitch;
    this.health = PLAYER.maxHealth;
    this.dead = false;
    this.aiming = false;
    this.regenDelay = 0;
    this.regenerating = false;
    this.shield = 0;
    this.shieldMax = 0;
    this.shieldTimer = 0;
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.grounded = true;
    this._deepOverlap = false;
    this._sideOverlapY = false;
    if (this._diag) {
      for (const k of Object.keys(this._diag)) {
        if (k === 'lastBlock' || k === 'lastBlockSite') this._diag[k] = null;
        else if (typeof this._diag[k] === 'boolean') this._diag[k] = false;
        else this._diag[k] = 0;
      }
    }
    this.lastHitAge = 99;
    this.lastHitImpulse = [0, 0];
    this.sprinting = false;
    this.speed2d = 0;
    this.moving = false;
    this.jumpLatch = false;
    this.jetMaxFuel = PLAYER.jetpack.maxFuel;
    this.jetFuel = this.jetMaxFuel;
    this.jetActive = false;
    this.jetReady = true;
    this.jetCooldown = 0;
    this.jetRegenDelay = 0;
    this.jetAirTime = 0;
    this.jetBurn = 0;
    this.jetBurnFuel = 0;
    this.jetArmed = false;
    this.slamActive = false;
    this.slamCooldown = 0;
    this.slamPower = 0;
    this.slamCount = 0;
    this.slamImpacts = [];
    this.rocketJumpT = 0;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.landOffset = 0;
    this.landVel = 0;
    this.lastLandImpact = 0;
    this.landCount = 0;
    this.lean = 0;
    this.shake = 0;
    this.shakeDirX = 0;
    this.shakeDirZ = 0;
    this.shakeDirY = 0.35;
    this.shakeDirMag = 0;
    this.shakeRoll = 0;
    this.shakePunch = 0;
    this.shakePeak = 0;
    this.shakeCount = 0;
    this.shakeDirAge = 99;
    this.sprintK = 0;
    if (this._shakeApplied) {
      const a = this._shakeApplied;
      a.pitch = 0;
      a.yaw = 0;
      a.roll = 0;
      a.x = 0;
      a.y = 0;
      a.z = 0;
      a.env = 0;
    }
    this.time = 0;
    this.wasInWater = false;
    this.syncCamera();
  }

  // ---- looking ------------------------------------------------------------

  applyLook(dx, dy, sensitivity) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    this.pitch = clamp(this.pitch, -1.48, 1.48);
    // keep yaw in a tidy range
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }

  addLook(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, -1.48, 1.48);
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }

  kick(pitchKick, yawKick = 0) {
    this.pitch = clamp(this.pitch + pitchKick, -1.48, 1.48);
    this.yaw += yawKick;
  }

  /**
   * Add camera trauma. Optional `opts` lets blast helpers add a directional
   * push, roll kick and quick punch (`dirX/dirZ/dirY`, `dirMag`, `roll`, `punch`).
   * Existing single-argument callers keep working unchanged.
   */
  addShake(amount, opts = null) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (this.dead) return;
    this.shake = Math.min(SHAKE.maxTrauma, Math.max(this.shake, amount));
    if (this.shake > this.shakePeak) this.shakePeak = this.shake;
    this.shakeCount++;
    if (opts && typeof opts === 'object') {
      const dx = Number(opts.dirX);
      const dz = Number(opts.dirZ);
      if (Number.isFinite(dx) || Number.isFinite(dz)) {
        const fx = Number.isFinite(dx) ? dx : 0;
        const fz = Number.isFinite(dz) ? dz : 0;
        const len = Math.hypot(fx, fz);
        if (len > 1e-4) {
          this.shakeDirX = fx / len;
          this.shakeDirZ = fz / len;
          this.shakeDirY = Number.isFinite(opts.dirY) ? clamp(opts.dirY, -1, 1) : 0.35;
          this.shakeDirMag = clamp(Number.isFinite(opts.dirMag) ? opts.dirMag : amount, 0, 1.35);
          this.shakeDirAge = 0;
        }
      }
      const roll = Number(opts.roll);
      if (Number.isFinite(roll)) {
        this.shakeRoll = clamp(this.shakeRoll + roll, -SHAKE.rollCap * 2, SHAKE.rollCap * 2);
      }
      const punch = Number(opts.punch);
      if (Number.isFinite(punch)) {
        this.shakePunch = Math.max(this.shakePunch, clamp(punch, 0, 1.4));
      }
    }
  }

  /** Debug telemetry for the shake model (tests / movement diagnostics). */
  getShakeDebug() {
    const a = this._shakeApplied || { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0, env: 0 };
    const r = (v, d = 4) => +Number(v || 0).toFixed(d);
    return {
      trauma: r(this.shake),
      peak: r(this.shakePeak),
      count: this.shakeCount | 0,
      env: r(a.env),
      pitch: r(a.pitch, 5),
      yaw: r(a.yaw, 5),
      roll: r(a.roll, 5),
      rollKick: r(this.shakeRoll, 5),
      punch: r(this.shakePunch),
      posX: r(a.x),
      posY: r(a.y),
      posZ: r(a.z),
      offsetMag: r(Math.hypot(a.x || 0, a.y || 0, a.z || 0)),
      dirX: r(this.shakeDirX, 3),
      dirZ: r(this.shakeDirZ, 3),
      dirMag: r(this.shakeDirMag),
      decayRate: r(SHAKE.baseDecay + this.shake * SHAKE.traumaDecay, 3),
    };
  }

  // ---- jetpack super jump -------------------------------------------------

  _startJet() {
    const jp = PLAYER.jetpack;
    this.jetActive = true;
    this.jetBurn = 0;
    this.jetBurnFuel = jp.igniteCost;
    this.jetFuel = Math.max(0, this.jetFuel - jp.igniteCost);
    this.jetArmed = false;
    this.jetRegenDelay = 0;
    this.vel.y = Math.max(this.vel.y, jp.burstSpeed);
    this.grounded = false;
    this.addShake(jp.igniteShake);
    this.kick(jp.igniteKick);
    if (this.audio && this.audio.jetpackIgnite) this.audio.jetpackIgnite(1);
  }

  _stopJet() {
    if (!this.jetActive) return;
    const jp = PLAYER.jetpack;
    this.jetActive = false;
    this.jetBurn = 0;
    this.jetBurnFuel = 0;
    this.jetCooldown = jp.cooldown;
    this.jetRegenDelay = jp.regenDelay;
  }

  // ---- rocket jump assist --------------------------------------------------

  /**
   * Called by main.detonate when a **rocket** blast catches the player (never
   * for enemy rockets, grenades, cars or barrels). Grants a controlled launch
   * away from the blast, ignites launch FX/audio and reports the self-damage
   * multiplier main should apply to the blast's self-damage.
   *
   * Safe to call before or after `player.damage(...)`: the launch tops up
   * `vel.y` via `Math.max`, so main's own upward impulse never cancels it, and
   * the extra horizontal kick is additive with main's `kx * kb / kz * kb`.
   *
   * @param {THREE.Vector3} blastPos detonation centre (world space)
   * @param {number} falloff main's 0..1 self-damage falloff (`pow(max(0, 1 - d/rSelf), 1.25)`)
   * @returns {{selfDamageMult: number, upward: number, horizontal: number, assisted: boolean}}
   *   `selfDamageMult` multiply main's self-damage by this (0.4 assisted, 1 not);
   *   `upward` upward launch speed floor applied to `player.vel.y` (m/s, 0 if not assisted);
   *   `horizontal` extra horizontal speed added away from the blast (m/s, 0 if none).
   */
  rocketJumpAssist(blastPos, falloff) {
    const neutral = { selfDamageMult: 1, upward: 0, horizontal: 0, assisted: false };
    if (this.dead || this.health <= 0) return neutral;
    if (!blastPos || !Number.isFinite(blastPos.x) || !Number.isFinite(blastPos.y) || !Number.isFinite(blastPos.z)) {
      return neutral;
    }
    const f = clamp(Number.isFinite(falloff) ? falloff : 0, 0, 1);
    if (f < ROCKET_JUMP.minFalloff) return neutral;

    // A rocket jump cancels an in-progress slam dive (escape/mobility skill).
    if (this.slamActive) {
      this.slamActive = false;
      this.slamPower = 0;
    }

    // Launch speed scales 0.55..1.0 with falloff; top up (never stack) vel.y.
    const launch = ROCKET_JUMP.launchMax * (ROCKET_JUMP.falloffScaleMin + (1 - ROCKET_JUMP.falloffScaleMin) * f);
    this.vel.y = Math.max(this.vel.y, launch);
    this.grounded = false;
    this.rocketJumpT = ROCKET_JUMP.window;

    // Small extra horizontal kick away from the blast (zero if directly below).
    let horizontal = 0;
    const dx = this.pos.x - blastPos.x;
    const dz = this.pos.z - blastPos.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      horizontal = ROCKET_JUMP.horizontalKick * f;
      this.vel.x += (dx / len) * horizontal;
      this.vel.z += (dz / len) * horizontal;
    }

    this.kick(0.03 * (0.6 + 0.4 * f));
    this.addShake(0.28 + 0.22 * f);

    const fx = this.world && this.world.fx;
    if (fx && typeof fx.rocketJump === 'function') fx.rocketJump(this.pos);
    if (this.audio && this.audio.jetpackIgnite) this.audio.jetpackIgnite(0.55);

    return { selfDamageMult: ROCKET_JUMP.selfDamageMult, upward: launch, horizontal, assisted: true };
  }

  // ---- ground slam ---------------------------------------------------------

  /** Begin an airborne ground-slam dive. Called from update() on KeyC / ControlLeft. */
  _startSlam(height) {
    this._stopJet();
    this.slamActive = true;
    this.slamPower = clamp(height / SLAM.powerHeight, SLAM.powerMin, SLAM.powerMax);
    this.vel.y = Math.min(this.vel.y, SLAM.diveSpeed);
    this.vel.x *= SLAM.startHorizontalDamp;
    this.vel.z *= SLAM.startHorizontalDamp;
    this.grounded = false;
    this.jetArmed = false; // no double-tap jetpack from this airtime
    this.jumpLatch = true; // holding Space through the dive must not re-launch
    this.kick(-0.022 * this.slamPower);
    this.addShake(0.12 * this.slamPower);
    const fx = this.world && this.world.fx;
    if (fx && typeof fx.slamStart === 'function') {
      fx.slamStart(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z));
    }
  }

  /** Land an active slam: shockwave FX/audio, camera hit, cooldown, impact event. */
  _finishSlam() {
    const power = this.slamPower || 1;
    const k = clamp((power - SLAM.powerMin) / (SLAM.powerMax - SLAM.powerMin), 0, 1);
    const radius = SLAM.radiusMin + (SLAM.radiusMax - SLAM.radiusMin) * k;
    const damage = Math.round(SLAM.damage * power);

    this.slamActive = false;
    this.slamPower = 0;
    this.slamCooldown = SLAM.cooldown;
    this.slamCount++;

    const impactPos = new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z);
    this.slamImpacts.push({ pos: impactPos, radius, power, damage });
    if (this.slamImpacts.length > 8) this.slamImpacts.shift();

    const fx = this.world && this.world.fx;
    if (fx && typeof fx.slamShockwave === 'function') fx.slamShockwave(impactPos, radius, power);

    const a = this.audio;
    if (a) {
      if (a.giantStomp) a.giantStomp(0.7 * power);
      if (a.rammerImpact) a.rammerImpact(0.85);
      if (a.collapse) a.collapse(0.8);
    }

    this.addShake(0.75 * power);
    this.landVel -= 0.5 * power;
    this.kick(-0.02 * power);
  }

  /**
   * Pop the next queued ground-slam impact for main.js to resolve against
   * enemies, blocks, barrels and cars. Returns null when the queue is empty.
   * @returns {{pos: THREE.Vector3, radius: number, power: number, damage: number}|null}
   */
  consumeSlamImpact() {
    if (!Array.isArray(this.slamImpacts) || this.slamImpacts.length === 0) return null;
    return this.slamImpacts.shift();
  }

  damage(amount, impulseX = 0, impulseZ = 0, impulseY = 0) {
    if (this.dead) return false;
    let remaining = amount;
    if (this.shield > 0 && remaining > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
      if (this.shield <= 0.001) {
        this.shield = 0;
        this.shieldTimer = 0;
      }
    }
    if (remaining > 0) {
      this.health = Math.max(0, this.health - remaining);
      this.regenDelay = PLAYER.regenDelay;
      this.regenerating = false;
    }
    this.vel.x += impulseX;
    this.vel.z += impulseZ;
    this.vel.y = Math.max(this.vel.y, impulseY);
    this.lastHitAge = 0;
    this.lastHitImpulse[0] = impulseX;
    this.lastHitImpulse[1] = impulseZ;
    if (impulseY > 0.5) this.grounded = false;
    if (this.health <= 0 && this.slamActive) {
      // Dying mid-dive cancels the slam without an impact.
      this.slamActive = false;
      this.slamPower = 0;
    }
    return this.health <= 0;
  }

  // ---- collision helpers --------------------------------------------------

  _forEachNear(cb) {
    const blocks = this.world.blocks;
    const c0 = Math.round(this.pos.x / CELL);
    const z0 = Math.round(this.pos.z / CELL);
    const y0 = Math.floor(this.pos.y / CELL);
    const y1 = Math.floor((this.pos.y + this.height) / CELL);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      for (let iz = z0 - 1; iz <= z0 + 1; iz++) {
        for (let iy = y0 - 1; iy <= y1 + 1; iy++) {
          const b = blocks.get(`${c},${iy},${iz}`);
          if (b) cb(b);
        }
      }
    }
  }

  /**
   * Resolve the player's horizontal circle against every nearby block AABB.
   * Circle-vs-rectangle (instead of a square hitbox) prevents snagging on
   * block corners where the visible path is open, and pushes along the contact
   * normal so the player slides smoothly along walls, corners and debris.
   */
  _resolveBlockOverlaps(stepAllow = 0) {
    const r = this.radius;
    this._deepOverlap = false;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      this._forEachNear((b) => {
        const bx = b.pos.x;
        const by = b.pos.y;
        const bz = b.pos.z;
        if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - stepAllow - EPS) return;
        const minX = bx - HALF;
        const maxX = bx + HALF;
        const minZ = bz - HALF;
        const maxZ = bz + HALF;
        if (this.pos.x + r <= minX + EPS || this.pos.x - r >= maxX - EPS) return;
        if (this.pos.z + r <= minZ + EPS || this.pos.z - r >= maxZ - EPS) return;
        const cx = Math.max(minX, Math.min(maxX, this.pos.x));
        const cz = Math.max(minZ, Math.min(maxZ, this.pos.z));
        let nx = this.pos.x - cx;
        let nz = this.pos.z - cz;
        const d2 = nx * nx + nz * nz;
        if (d2 >= r * r) return;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const pen = r - d;
          nx /= d;
          nz /= d;
          this.pos.x += nx * pen;
          this.pos.z += nz * pen;
          const dg = this._diag;
          if (dg) {
            dg.blockContacts++;
            dg.blockPushX += nx * pen;
            dg.blockPushZ += nz * pen;
            dg.lastBlock = b.key;
            dg.lastBlockSite = b.site || b.type || null;
          }
        } else {
          // Centre is on/inside a block footprint (seam/corner glitch, knockback
          // or teleport). Sequential per-block ejects can fight each other at a
          // shared corner, so resolve the whole overlapping cluster below.
          this._deepOverlap = true;
          const dg = this._diag;
          if (dg) {
            dg.deepOverlap = true;
            dg.lastBlock = b.key;
            dg.lastBlockSite = b.site || b.type || null;
          }
          return;
        }
        // Cancel only the velocity going into the block, keeping tangential momentum.
        const vn = this.vel.x * nx + this.vel.z * nz;
        if (vn < 0) {
          this.vel.x -= vn * nx;
          this.vel.z -= vn * nz;
        }
        moved = true;
      });
      if (!moved) break;
    }
    if (this._deepOverlap) {
      this._deepOverlap = false;
      const ex = this.pos.x;
      const ez = this.pos.z;
      if (this._ejectFromDeepOverlap(stepAllow)) {
        const dg = this._diag;
        if (dg) {
          dg.deepEject = true;
          dg.ejectX += this.pos.x - ex;
          dg.ejectZ += this.pos.z - ez;
        }
        this.vel.x = 0;
        this.vel.z = 0;
      }
    }
  }

  /** True when the player's circle overlaps any block footprint at (x,z). */
  _horizontalBlockedAt(x, z, stepAllow = 0) {
    const blocks = this.world.blocks;
    const r = this.radius;
    const c0 = Math.round(x / CELL);
    const z0 = Math.round(z / CELL);
    const y0 = Math.floor(this.pos.y / CELL);
    const y1 = Math.floor((this.pos.y + this.height) / CELL);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      for (let iz = z0 - 1; iz <= z0 + 1; iz++) {
        for (let iy = y0 - 1; iy <= y1 + 1; iy++) {
          const b = blocks.get(`${c},${iy},${iz}`);
          if (!b) continue;
          const by = b.pos.y;
          if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - stepAllow - EPS) continue;
          const minX = b.pos.x - HALF;
          const maxX = b.pos.x + HALF;
          const minZ = b.pos.z - HALF;
          const maxZ = b.pos.z + HALF;
          const cx = Math.max(minX, Math.min(maxX, x));
          const cz = Math.max(minZ, Math.min(maxZ, z));
          const dx = x - cx;
          const dz = z - cz;
          if (dx * dx + dz * dz < r * r - 1e-6) return true;
        }
      }
    }
    return false;
  }

  /**
   * Eject from a cluster of overlapping blocks (e.g. a 2x2 corner/column seam)
   * to the nearest free position outside the whole cluster. Never snaps upward;
   * handles multi-block corners where single-block ejects oscillate.
   */
  _ejectFromDeepOverlap(stepAllow = 0) {
    const r = this.radius;
    const overlaps = [];
    let cMinX = Infinity;
    let cMaxX = -Infinity;
    let cMinZ = Infinity;
    let cMaxZ = -Infinity;
    this._forEachNear((b) => {
      const by = b.pos.y;
      if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - stepAllow - EPS) return;
      const minX = b.pos.x - HALF;
      const maxX = b.pos.x + HALF;
      const minZ = b.pos.z - HALF;
      const maxZ = b.pos.z + HALF;
      if (this.pos.x + r <= minX + EPS || this.pos.x - r >= maxX - EPS) return;
      if (this.pos.z + r <= minZ + EPS || this.pos.z - r >= maxZ - EPS) return;
      const cx = Math.max(minX, Math.min(maxX, this.pos.x));
      const cz = Math.max(minZ, Math.min(maxZ, this.pos.z));
      const dx = this.pos.x - cx;
      const dz = this.pos.z - cz;
      if (dx * dx + dz * dz >= r * r) return;
      overlaps.push({ minX, maxX, minZ, maxZ });
      cMinX = Math.min(cMinX, minX);
      cMaxX = Math.max(cMaxX, maxX);
      cMinZ = Math.min(cMinZ, minZ);
      cMaxZ = Math.max(cMaxZ, maxZ);
    });
    if (!overlaps.length) return false;

    const x0 = this.pos.x;
    const z0 = this.pos.z;
    const candidates = [];
    for (const o of overlaps) {
      candidates.push(
        { x: o.minX - r, z: z0 },
        { x: o.maxX + r, z: z0 },
        { x: x0, z: o.minZ - r },
        { x: x0, z: o.maxZ + r },
      );
    }
    // Whole-cluster perimeter and diagonal corner exits.
    candidates.push(
      { x: cMinX - r, z: z0 },
      { x: cMaxX + r, z: z0 },
      { x: x0, z: cMinZ - r },
      { x: x0, z: cMaxZ + r },
      { x: cMinX - r, z: cMinZ - r },
      { x: cMaxX + r, z: cMinZ - r },
      { x: cMinX - r, z: cMaxZ + r },
      { x: cMaxX + r, z: cMaxZ + r },
    );
    candidates.sort(
      (a, b) => Math.hypot(a.x - x0, a.z - z0) - Math.hypot(b.x - x0, b.z - z0),
    );
    for (const cand of candidates) {
      if (!Number.isFinite(cand.x) || !Number.isFinite(cand.z)) continue;
      if (!this._horizontalBlockedAt(cand.x, cand.z, stepAllow)) {
        this.pos.x = cand.x;
        this.pos.z = cand.z;
        return true;
      }
    }
    // Last resort: nearest outer cluster face (never upward).
    this.pos.x = x0 <= (cMinX + cMaxX) * 0.5 ? cMinX - r : cMaxX + r;
    return true;
  }

  /** Slide horizontally out of any overlapping block (used after barrel/car push). */
  _resolveOverlaps() {
    this._resolveBlockOverlaps(0);
    const xLimit = ARENA.wall - 0.275 - this.radius;
    const zPad = 0.275 + this.radius;
    const zMin = (this.world.wallMinZ ?? this.world.zMin) + zPad;
    const zMax = (this.world.wallMaxZ ?? this.world.zMax) - zPad;
    this.pos.x = clamp(this.pos.x, -xLimit, xLimit);
    this.pos.z = clamp(this.pos.z, zMin, zMax);
  }

  /** Vertical movement + landing/ceiling resolution. Returns landing speed (0 if none). */
  _resolveY(prevY = this.pos.y) {
    const r = this.radius;
    let grounded = false;
    let landSpeed = 0;
    let landTop = -Infinity;
    let bumpBottom = Infinity;
    let sideOverlap = false;

    this._forEachNear((b) => {
      const bx = b.pos.x;
      const by = b.pos.y;
      const bz = b.pos.z;
      // horizontal overlap (strict)
      if (this.pos.x + r <= bx - HALF + EPS || this.pos.x - r >= bx + HALF - EPS) return;
      if (this.pos.z + r <= bz - HALF + EPS || this.pos.z - r >= bz + HALF - EPS) return;
      const top = by + HALF;
      const bottom = by - HALF;
      // Resting exactly on this block top.
      if (Math.abs(this.pos.y - top) <= 0.035 && this.vel.y <= 0) {
        grounded = true;
        return;
      }
      // No vertical overlap: feet above the top or head below the bottom.
      if (this.pos.y >= top - EPS) return;
      if (this.pos.y + this.height <= bottom + EPS) return;

      // Overlapping vertically. Only land on a top when the feet came from
      // above (or within step height) — never teleport up from underneath or
      // from inside a wall column. Head bumps only when rising from below.
      if (this.vel.y <= 0 && prevY >= top - 0.6) {
        if (top > landTop) landTop = top;
      } else if (this.vel.y > 0 && prevY + this.height <= bottom + 0.15) {
        if (bottom < bumpBottom) bumpBottom = bottom;
      } else {
        sideOverlap = true;
      }
    });

    if (landTop > -Infinity) {
      this.pos.y = landTop;
      if (this.vel.y < -1) landSpeed = Math.max(landSpeed, -this.vel.y);
      this.vel.y = 0;
      grounded = true;
    } else if (bumpBottom < Infinity) {
      this.pos.y = bumpBottom - this.height;
      this.vel.y = 0;
    }
    if (sideOverlap) {
      this._sideOverlapY = true;
      if (this._diag) this._diag.sideOverlapY = true;
    }

    // terrain: flat street, bridge ramps, or the sunken canal floor
    const gh = this.world.groundHeightAt(this.pos.x, this.pos.z);
    if (this.pos.y <= gh) {
      if (this.vel.y <= 0) {
        this.pos.y = gh;
        if (this.vel.y < -1) landSpeed = Math.max(landSpeed, -this.vel.y);
        this.vel.y = 0;
        grounded = true;
      }
    } else if (this.pos.y - gh <= 0.035 && this.vel.y <= 0) {
      grounded = true;
    }

    this.grounded = grounded;
    return landSpeed;
  }

  // ---- per-frame update ---------------------------------------------------

  update(dt, input, active) {
    this.time += dt;
    const dg = this._diag;
    if (dg) {
      dg.blockContacts = 0;
      dg.blockPushX = 0;
      dg.blockPushZ = 0;
      dg.deepOverlap = false;
      dg.deepEject = false;
      dg.ejectX = 0;
      dg.ejectZ = 0;
      dg.sideOverlapY = false;
      dg.terrainBlockX = false;
      dg.terrainBlockZ = false;
      dg.boundsX = false;
      dg.boundsZ = false;
      dg.carPush = false;
      dg.carPushX = 0;
      dg.carPushZ = 0;
      dg.barrelPush = false;
      dg.barrelPushX = 0;
      dg.barrelPushZ = 0;
      dg.lastBlock = null;
      dg.lastBlockSite = null;
    }
    this.lastHitAge += dt;
    if (this.world && this.world.cars) this.world.cars.lastPush = null;

    // ---- slam / rocket-jump timers (tick even while dead so state clears)
    if (this.slamCooldown > 0) this.slamCooldown = Math.max(0, this.slamCooldown - dt);
    if (this.rocketJumpT > 0) this.rocketJumpT = Math.max(0, this.rocketJumpT - dt);
    if (this.dead && this.slamActive) {
      // Death mid-dive clears the slam without an impact.
      this.slamActive = false;
      this.slamPower = 0;
    }

    // ---- shield timer (Aegis powerup)
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.shieldTimer <= 0) this.shield = 0;
    }

    // ---- tether slow (refreshed each frame by an attached Tether Wraith)
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.slowTimer <= 0) this.slowFactor = 1;
    }

    // ---- health regeneration (delayed after the last hit)
    if (!this.dead && this.health < PLAYER.maxHealth) {
      this.regenDelay = Math.max(0, this.regenDelay - dt);
      if (this.regenDelay <= 0) {
        this.health = Math.min(PLAYER.maxHealth, this.health + PLAYER.regenRate * dt);
        this.regenerating = true;
      } else {
        this.regenerating = false;
      }
    } else {
      this.regenerating = false;
      this.regenDelay = Math.max(0, this.regenDelay - dt);
    }

    // ---- desired movement
    let forward = 0;
    let strafe = 0;
    if (active) {
      forward = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
      strafe = (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0);
    }

    const wantsSprint =
      active && !this.aiming && forward > 0.1 && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
    this.sprinting = wantsSprint && this.grounded;
    const slowMult = this.slowTimer > 0 ? this.slowFactor : 1;
    const maxSpeed = (this.aiming ? PLAYER.aimSpeed : wantsSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * slowMult;

    let wishX = 0;
    let wishZ = 0;
    if (forward !== 0 || strafe !== 0) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = -sin * forward + cos * strafe;
      wishZ = -cos * forward - sin * strafe;
      const len = Math.hypot(wishX, wishZ) || 1;
      wishX /= len;
      wishZ /= len;
    }
    this.moving = wishX !== 0 || wishZ !== 0;

    // ---- ground slam trigger: KeyC (or ControlLeft / D-pad Down) while airborne
    const slamPressed =
      active &&
      !this.dead &&
      typeof input.wasPressed === 'function' &&
      (input.wasPressed('KeyC') || input.wasPressed('ControlLeft'));
    if (slamPressed && !this.slamActive && !this.grounded && this.slamCooldown <= 0) {
      const height = this.pos.y - this.world.groundHeightAt(this.pos.x, this.pos.z);
      if (height > SLAM.minHeight) this._startSlam(height);
    }

    if (this.moving) {
      const airControl =
        PLAYER.airAccel *
        (this.jetActive ? PLAYER.jetpack.airControlBoost : 1) *
        (this.rocketJumpT > 0 ? ROCKET_JUMP.airControlBoost : 1);
      const accel = (this.grounded ? PLAYER.groundAccel : airControl) * dt;
      this.vel.x = approach(this.vel.x, wishX * maxSpeed, accel);
      this.vel.z = approach(this.vel.z, wishZ * maxSpeed, accel);
    } else if (this.grounded) {
      const friction = Math.exp(-13 * dt);
      this.vel.x *= friction;
      this.vel.z *= friction;
      if (Math.abs(this.vel.x) < 0.015) this.vel.x = 0;
      if (Math.abs(this.vel.z) < 0.015) this.vel.z = 0;
    } else {
      const drag = Math.exp(-0.25 * dt);
      this.vel.x *= drag;
      this.vel.z *= drag;
    }

    // Slam dive: damp horizontal drift so the dive lands near-vertical.
    if (this.slamActive) {
      const slamDrag = Math.exp(-SLAM.airDrag * dt);
      this.vel.x *= slamDrag;
      this.vel.z *= slamDrag;
    }

    // ---- jump + jetpack
    const jp = PLAYER.jetpack;
    const jumpDown = active && input.isDown('Space');
    const jumpPressed = active && (typeof input.wasPressed === 'function' ? input.wasPressed('Space') : false);

    if (this.jetCooldown > 0) this.jetCooldown = Math.max(0, this.jetCooldown - dt);
    if (this.grounded) {
      this.jetAirTime = 0;
      this.jetArmed = false;
    } else {
      this.jetAirTime += dt;
    }

    // touching down ends any remaining thrust before jump handling
    if (this.jetActive && this.grounded) this._stopJet();

    let startedJump = false;
    if (jumpDown && !this.jumpLatch && this.grounded) {
      this.vel.y = PLAYER.jumpSpeed;
      this.grounded = false;
      this.jumpLatch = true;
      this.jetAirTime = 0;
      this.jetArmed = true; // a second press in this airtime can ignite the jet
      startedJump = true;
      this.audio.jump();
    }
    if (!jumpDown) this.jumpLatch = false;

    // thrust ends on release, empty tank or when the burn limit is reached
    if (this.jetActive && (!jumpDown || this.jetFuel <= 0 || this.jetBurn >= jp.maxBurn)) {
      this._stopJet();
    }

    // Ignite ONLY on a fresh press while airborne after jumping (double-tap):
    // holding the initial jump never fires the jet, and one burst is allowed
    // per jump so players must land + jump again before using another charge.
    if (
      !this.jetActive &&
      !this.dead &&
      !this.slamActive &&
      !startedJump &&
      !this.grounded &&
      this.jetCooldown <= 0 &&
      this.jetFuel >= jp.minFuelToStart
    ) {
      if (jumpPressed && !this.jumpLatch && this.jetArmed) this._startJet();
    }

    // sustained thrust: fuel drains while the upward push fights gravity
    if (this.jetActive) {
      const burn = jp.burnRate * dt;
      this.jetBurn += dt;
      this.jetBurnFuel += burn;
      this.jetFuel = Math.max(0, this.jetFuel - burn);
      this.vel.y += jp.thrustAccel * dt;
      if (this.jetFuel <= 0 || this.jetBurn >= jp.maxBurn || this.jetBurnFuel >= jp.burstCost) {
        this._stopJet();
      }
    }

    // fuel only regenerates once the jet has been idle for the regen delay
    if (this.jetActive) {
      this.jetRegenDelay = 0;
    } else {
      if (this.jetRegenDelay > 0) this.jetRegenDelay = Math.max(0, this.jetRegenDelay - dt);
      if (this.jetRegenDelay <= 0 && this.jetFuel < jp.maxFuel) {
        this.jetFuel = Math.min(jp.maxFuel, this.jetFuel + jp.regenRate * dt);
      }
    }

    // ---- gravity
    if (!this.grounded) this.vel.y -= PLAYER.gravity * dt;
    if (this.vel.y < -32) this.vel.y = -32;
    if (this.slamActive) this.vel.y = SLAM.diveSpeed;

    // ---- integrate + collide (X, Z, then Y)
    const stepAllow = this.grounded ? 0.55 : 0;
    const oldX = this.pos.x;
    this.pos.x += this.vel.x * dt;
    this._resolveBlockOverlaps(stepAllow);
    // can't walk straight up a ledge / ramp side taller than a step
    if (this.pos.y + 0.62 < this.world.groundHeightAt(this.pos.x, this.pos.z) && this.world.groundHeightAt(this.pos.x, this.pos.z) > this.world.groundHeightAt(oldX, this.pos.z) + 0.02) {
      this.pos.x = oldX;
      this.vel.x = 0;
      if (dg) dg.terrainBlockX = true;
    }
    // stop against the visible inner face of the side walls, not early in open air
    const xLimit = ARENA.wall - 0.275 - this.radius;
    if (this.pos.x < -xLimit) {
      this.pos.x = -xLimit;
      if (this.vel.x < 0) this.vel.x = 0;
      if (dg) dg.boundsX = true;
    } else if (this.pos.x > xLimit) {
      this.pos.x = xLimit;
      if (this.vel.x > 0) this.vel.x = 0;
      if (dg) dg.boundsX = true;
    }

    const oldZ = this.pos.z;
    this.pos.z += this.vel.z * dt;
    this._resolveBlockOverlaps(stepAllow);
    if (this.pos.y + 0.62 < this.world.groundHeightAt(this.pos.x, this.pos.z) && this.world.groundHeightAt(this.pos.x, this.pos.z) > this.world.groundHeightAt(this.pos.x, oldZ) + 0.02) {
      this.pos.z = oldZ;
      this.vel.z = 0;
      if (dg) dg.terrainBlockZ = true;
    }
    // north/south end-cap inner faces (matches the visible walls)
    const zPad = 0.275 + this.radius;
    const zMin = (this.world.wallMinZ ?? this.world.zMin) + zPad;
    const zMax = (this.world.wallMaxZ ?? this.world.zMax) - zPad;
    if (this.pos.z < zMin) {
      this.pos.z = zMin;
      if (this.vel.z < 0) this.vel.z = 0;
      if (dg) dg.boundsZ = true;
    } else if (this.pos.z > zMax) {
      this.pos.z = zMax;
      if (this.vel.z > 0) this.vel.z = 0;
      if (dg) dg.boundsZ = true;
    }

    // barrels and cars are solid
    const preBarrelX = this.pos.x;
    const preBarrelZ = this.pos.z;
    const hitBarrel = this.world.pushOutOfBarrels(this.pos, this.radius, this.height);
    if (hitBarrel && dg) {
      dg.barrelPush = true;
      dg.barrelPushX = this.pos.x - preBarrelX;
      dg.barrelPushZ = this.pos.z - preBarrelZ;
    }
    const preCarX = this.pos.x;
    const preCarZ = this.pos.z;
    const hitCar = this.world.cars.pushOutOfCars(this.pos, this.radius, this.height);
    if (hitCar && dg) {
      dg.carPush = true;
      dg.carPushX = this.pos.x - preCarX;
      dg.carPushZ = this.pos.z - preCarZ;
    }
    if (hitBarrel || hitCar) {
      this._resolveOverlaps();
    }

    const wasGrounded = this.grounded;
    const prevVy = this.vel.y;
    this.grounded = false;
    const prevYBeforeY = this.pos.y;
    this._sideOverlapY = false;
    this.pos.y += this.vel.y * dt;
    this._resolveY(prevYBeforeY);
    if (this._sideOverlapY) {
      // Glitched inside a block/stack from below or the side: push out
      // horizontally instead of snapping up onto the roof.
      this._sideOverlapY = false;
      this._resolveBlockOverlaps(0);
    }

    // jetpack flight ceiling: clip altitude and cut thrust so nobody clears the skyline
    if (this.pos.y > jp.maxAltitude) {
      this.pos.y = jp.maxAltitude;
      if (this.vel.y > 0) this.vel.y = 0;
      if (this.jetActive) this._stopJet();
    }

    // ground slam impact: fires on terrain, block roofs, ramps and the canal floor
    let slamLanded = false;
    if (this.slamActive && this.grounded) {
      this._finishSlam();
      slamLanded = true;
    }

    // splash when wading / falling into the canal
    const inWater = this.pos.y < CANAL.water - 0.18 && this.world.inCanal(this.pos.x, this.pos.z);
    if (inWater && !this.wasInWater) {
      this.world.fx.waterSplash(new THREE.Vector3(this.pos.x, CANAL.water, this.pos.z), 1.0);
    }
    this.wasInWater = inWater;

    if (!wasGrounded && this.grounded && !slamLanded) {
      const impact = Math.abs(prevVy);
      if (impact > 3.2) {
        const strength = clamp(impact / 16, 0.25, 1);
        this.landVel -= impact * 0.034;
        this.lastLandImpact = impact;
        this.landCount++;
        this.audio.land(strength);
        this.addShake(Math.min(0.42, impact * 0.02 + 0.04), {
          dirY: -0.2,
          punch: Math.min(0.5, strength * 0.45),
        });
        const fx = this.world && this.world.fx;
        if (fx && typeof fx.sprintDust === 'function') {
          fx.sprintDust(this.pos, 0, 0, 0.5 + strength * 0.75);
        }
      }
    }

    // ---- camera feel
    this.jetReady =
      !this.dead &&
      !this.jetActive &&
      !this.slamActive &&
      this.jetCooldown <= 0 &&
      this.jetFuel >= PLAYER.jetpack.minFuelToStart;
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.speed2d = hSpeed;
    // Sprint dash feedback: smoothed sprint intensity drives extra bob/sway.
    const sprintTarget = this.sprinting && !this.aiming ? clamp((hSpeed - 5.1) / (PLAYER.sprintSpeed - 5.1), 0, 1) : 0;
    this.sprintK += (sprintTarget - this.sprintK) * (1 - Math.exp(-(sprintTarget > this.sprintK ? 11 : 8) * dt));
    if (this.sprintK < 0.002) this.sprintK = 0;
    const bobTarget = this.grounded ? clamp(hSpeed / PLAYER.walkSpeed, 0, 1.5 + 0.3 * this.sprintK) : 0;
    this.bobAmp += (bobTarget - this.bobAmp) * (1 - Math.exp(-10 * dt));
    if (this.grounded && hSpeed > 0.4) {
      this.bobPhase += dt * (3.4 + hSpeed * 1.1 + this.sprintK * 1.3);
    }

    // landing spring (critically-ish damped)
    this.landVel += (-this.landOffset * 110 - this.landVel * 15) * dt;
    this.landOffset = clamp(this.landOffset + this.landVel * dt, -0.24, 0.12);

    // subtle strafe lean
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    const lateral = this.vel.x * cos - this.vel.z * sin;
    const leanTarget = clamp(lateral / PLAYER.sprintSpeed, -1, 1) * (this.aiming ? 0.004 : 0.011);
    this.lean += (leanTarget - this.lean) * (1 - Math.exp(-9 * dt));

    // shake decay: trauma rings down, directional push / roll kick / punch
    // fade on their own faster clocks.
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * (SHAKE.baseDecay + this.shake * SHAKE.traumaDecay));
    }
    if (this.shakePunch > 0) {
      this.shakePunch = Math.max(0, this.shakePunch - dt * (SHAKE.punchDecay + this.shakePunch * 7));
    }
    this.shakeDirAge += dt;
    if (this.shakeDirMag > 0) {
      this.shakeDirMag *= Math.exp(-SHAKE.dirDecay * dt);
      if (this.shakeDirMag < 0.0015) this.shakeDirMag = 0;
    }
    if (this.shakeRoll !== 0) {
      this.shakeRoll *= Math.exp(-SHAKE.rollKickDecay * dt);
      if (Math.abs(this.shakeRoll) < 0.0005) this.shakeRoll = 0;
    }

    this.syncCamera();
  }

  syncCamera() {
    const cam = this.camera;
    const aimingScale = this.aiming ? 0.35 : 1;
    const bob = this.bobAmp * aimingScale;
    const bobY = Math.sin(this.bobPhase * 2) * 0.022 * bob;
    const bobX = Math.cos(this.bobPhase) * 0.018 * bob;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    // ---- upgraded trauma shake -------------------------------------------
    const t = this.time;
    const s = this.shake;
    const env = s > 0 ? Math.pow(s, 1.25) : 0;
    const rotScale = this.aiming ? SHAKE.aimRotScale : 1;
    const posScale = this.aiming ? SHAKE.aimPosScale : 1;
    const shakePitch =
      (Math.sin(t * 71.3) * 0.5 + Math.sin(t * 43.9 + 1.3) * 0.3 + Math.sin(t * 113.7 + 2.6) * 0.2) *
      SHAKE.pitchAmp *
      env *
      rotScale;
    const shakeYaw =
      (Math.sin(t * 59.7 + 0.7) * 0.5 + Math.sin(t * 36.1 + 2.1) * 0.3 + Math.sin(t * 97.3 + 1.1) * 0.2) *
      SHAKE.yawAmp *
      env *
      rotScale;
    const oscRoll =
      (Math.sin(t * 53.6 + 0.4) * 0.55 + Math.sin(t * 29.3 + 1.9) * 0.45) * SHAKE.rollAmp * env * rotScale;
    const punchPitch = this.shakePunch * Math.sin(t * 131.0 + 0.5) * 0.022 * rotScale;
    const shakeRoll = clamp(oscRoll + this.shakeRoll * rotScale + punchPitch * 0.55, -SHAKE.rollCap, SHAKE.rollCap);

    // Directional blast push + high-frequency positional jitter (capped).
    const dirMag = this.shakeDirMag;
    const dirEnv = dirMag > 0 ? dirMag * (0.62 + 0.38 * Math.sin(t * 44.0 + 0.7)) * posScale : 0;
    const pushX = this.shakeDirX * dirEnv * SHAKE.dirPosAmp;
    const pushY = this.shakeDirY * dirEnv * SHAKE.dirPosAmp * 0.6;
    const pushZ = this.shakeDirZ * dirEnv * SHAKE.dirPosAmp;
    const jitX = Math.cos(t * 67.1) * SHAKE.posJitterAmp * env * posScale;
    const jitY = Math.sin(t * 79.3 + 0.4) * SHAKE.posJitterAmp * 0.8 * env * posScale;
    const jitZ = Math.sin(t * 71.7 + 0.9) * SHAKE.posJitterAmp * env * posScale;
    const shakeX = clamp(pushX + jitX, -0.22, 0.22);
    const shakeY = clamp(pushY + jitY, -0.18, 0.18);
    const shakeZ = clamp(pushZ + jitZ, -0.22, 0.22);

    cam.position.set(
      this.pos.x + cos * bobX + shakeX,
      this.pos.y + this.eye + bobY + this.landOffset + shakeY,
      this.pos.z - sin * bobX + shakeZ,
    );

    const bobRoll = Math.cos(this.bobPhase) * 0.006 * bob;
    // extra sprint sway reads as a subtle forward-leaning dash lean
    const sprintRoll = this.sprintK > 0 ? (Math.sin(this.bobPhase) * 0.011 + Math.sin(this.bobPhase * 0.5) * 0.005) * this.sprintK : 0;

    cam.rotation.set(
      clamp(this.pitch + shakePitch + punchPitch, -1.52, 1.52),
      this.yaw + shakeYaw,
      clamp(this.lean + shakeRoll + bobRoll + sprintRoll, -SHAKE.rollCap, SHAKE.rollCap),
    );

    const ap = this._shakeApplied || (this._shakeApplied = {});
    ap.pitch = shakePitch + punchPitch;
    ap.yaw = shakeYaw;
    ap.roll = shakeRoll + sprintRoll;
    ap.x = shakeX;
    ap.y = shakeY;
    ap.z = shakeZ;
    ap.env = env;
  }

  /** World-space eye position (camera position). */
  eyePosition(out = new THREE.Vector3()) {
    return out.copy(this.camera.position);
  }

  get speedRatio() {
    return clamp(this.speed2d / PLAYER.walkSpeed, 0, 1.6);
  }
}
