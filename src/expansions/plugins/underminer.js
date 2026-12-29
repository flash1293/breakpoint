// Expansion enemy plugin — UNDERMINER: ground T3 burrowing ambusher.
// Burrows toward the resolved aggro target, telegraphs with a pulsing orange
// ground ring, erupts with a small blast, then surfaces briefly to drill-swipe
// nearby targets before burrowing again. Drill core is the exposed weak point.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

const clamp = THREE.MathUtils.clamp;

// Shared flat ground-ring geometry (outer radius 1.0, thin band).
const UNDERMINE_RING_GEO = new THREE.RingGeometry(0.88, 1.0, 40);
UNDERMINE_RING_GEO.rotateX(-Math.PI / 2);

// Reused scratch vector (no per-frame allocations in modifyDamage).
const _weakTmp = new THREE.Vector3();

// Mesh layout constants shared by buildMesh and the weak-point / hit math.
const DRILL_GROUP_H = 0.44; // height above local ground (unscaled tilt units)
const DRILL_GROUP_Z = -0.44;
const DRILL_CORE_H = 0.44;
const DRILL_CORE_Z = -0.74;
const BURROW_STEP = 0.3; // max movement substep for terrain guards
const POP_TIME = 0.26; // emergence rise duration (s)

// ---------------------------------------------------------------------------
// Terrain validity: dry street only, inside the corridor and loaded chunks.
// ---------------------------------------------------------------------------
function isValidGround(system, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (x < -63 || x > 63) return false;
  const world = system.world;
  const range = world.loadedChunkRange;
  const zLo = Math.max(world.zMin + 3, range ? range.minZ + 2 : world.zMin + 3);
  const zHi = Math.min(world.zMax - 3, range ? range.maxZ - 2 : world.zMax - 3);
  if (z < zLo || z > zHi) return false;
  if (!world.isLoadedAt(x, z)) return false;
  if (world.groundHeightAt(x, z) < -0.15) return false;
  return true;
}

/** Write the exposed drill-core weak point world position into `out`. */
function computeWeakWorld(e, out) {
  const spec = e.spec;
  const s = e.scale ?? spec.scale ?? 1;
  const centerH = spec.centerH ?? 0.58;
  const gy = -centerH / s;
  const yaw = e.yaw || 0;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const ly = gy + DRILL_CORE_H;
  const lz = DRILL_CORE_Z;
  out.set(e.pos.x + lz * sin * s, e.pos.y + ly * s, e.pos.z + lz * cos * s);
  return out;
}

function setVisualState(e, state) {
  const vis = e.visual;
  if (!vis) return;
  if (vis.tilt) vis.tilt.visible = state === 'surfaced';
  if (vis.wake) vis.wake.visible = state === 'burrow';
  if (vis.warningRing) vis.warningRing.visible = state === 'warning';
}

function cleanupVisual(e) {
  const vis = e && e.visual;
  if (!vis) return;
  if (vis.tilt) vis.tilt.visible = false;
  if (vis.wake) vis.wake.visible = false;
  if (vis.warningRing) vis.warningRing.visible = false;
  if (vis.wakeMat) {
    vis.wakeMat.dispose();
    vis.wakeMat = null;
  }
  if (vis.warningRingMat) {
    vis.warningRingMat.dispose();
    vis.warningRingMat = null;
  }
}

function enterWarning(system, e, attacking) {
  const spec = e.spec;
  const centerH = spec.centerH ?? 0.58;
  const ex = e.pos.x;
  const ez = e.pos.z;
  e.underState = 'warning';
  e.underStateT = 0;
  e.underWarnDur = spec.warnTime ?? 1.05;
  e.underEruptX = ex;
  e.underEruptZ = ez;
  e.underBlastDone = false;
  e.underTravel = 0;
  e.underPopT = POP_TIME;
  e.underMeleeT = 0;
  e.vel.set(0, 0, 0);
  const egy = system.world.groundHeightAt(ex, ez);
  e.pos.y = egy + centerH;
  setVisualState(e, 'warning');
  const vis = e.visual;
  if (vis && vis.warningRing) {
    const s = e.scale ?? spec.scale ?? 1;
    vis.warningRing.scale.setScalar(((spec.eruptRadius ?? 2.8) * 0.57) / s);
    if (vis.warningRingMat) {
      vis.warningRingMat.opacity = 0.4;
      vis.warningRingMat.color.setRGB(1.0, 0.42, 0.1);
    }
  }
  const audio = system.audio;
  if (attacking && audio) {
    if (audio.enemyAlert) audio.enemyAlert(true);
    if (audio.giantCharge) audio.giantCharge(0);
  }
  if (attacking && system.fx && system.fx.enemyLightPulse) {
    e.underFxPos.set(ex, egy + 0.25, ez);
    system.fx.enemyLightPulse(e.underFxPos, '#ff9a3a', 1.3, 0.22);
  }
}

function erupt(system, e, attacking) {
  const spec = e.spec;
  const centerH = spec.centerH ?? 0.58;
  const ex = e.underEruptX;
  const ez = e.underEruptZ;
  const egy = system.world.groundHeightAt(ex, ez);
  e.underState = 'surfaced';
  e.underStateT = 0;
  e.underEruptions = (e.underEruptions || 0) + 1;
  e.underPopT = 0;
  e.underMeleeT = 0;
  e.underMeleeCd = 0;
  e.underSurfDur = spec.surfaceTime ?? 2.6;
  e.pos.set(ex, egy + centerH, ez);
  e.vel.set(0, 0, 0);
  setVisualState(e, 'surfaced');
  if (e.visual && e.visual.tilt) {
    const s = e.scale ?? spec.scale ?? 1;
    e.visual.tilt.position.y = -(2 * centerH) / s;
    e.visual.tilt.rotation.x = 0;
    e.visual.tilt.rotation.z = 0;
  }
  computeWeakWorld(e, e.underWeakPos);

  if (attacking && !e.underBlastDone) {
    e.underBlastDone = true;
    const radius = spec.eruptRadius ?? 2.8;
    const groundPos = e.underFxPos.set(ex, egy + 0.18, ez);
    const playerDamage = spec.eruptPlayerDamage ?? 8;
    if (system._damageDeployablesArea) {
      system._damageDeployablesArea(groundPos, radius, playerDamage, e);
    }
    const game = system.game;
    if (game && game.enemyExplode) {
      game.enemyExplode(groundPos, {
        radius,
        blockDamage: spec.eruptBlockDamage ?? 65,
        playerDamage,
        death: false,
        color: spec.color,
      });
    }
    if (system.fx && system.fx.stompShockwave) {
      system.fx.stompShockwave(groundPos, radius);
    } else if (system.fx) {
      if (system.fx.dustPuff) system.fx.dustPuff(groundPos, 1.4);
      if (system.fx.impactSparks) system.fx.impactSparks(groundPos, '#ffb45a', 1.3);
    }
  }
}

function enterBurrow(system, e) {
  const spec = e.spec;
  e.underState = 'burrow';
  e.underStateT = 0;
  e.underTravel = 0;
  e.underLockT = spec.relocateLock ?? 0.55;
  e.underBlastDone = false;
  e.underMeleeT = 0;
  e.underMeleeCd = 0;
  e.underDustT = 0.05;
  e.vel.set(0, 0, 0);
  setVisualState(e, 'burrow');
  const vis = e.visual;
  if (vis) {
    if (vis.tilt) {
      vis.tilt.visible = false;
      vis.tilt.position.y = 0;
      vis.tilt.rotation.x = 0;
      vis.tilt.rotation.z = 0;
    }
    if (vis.drill) vis.drill.position.z = DRILL_GROUP_Z;
  }
}

/** Guarded underground steering: axis-sliding substeps that never enter water/range. */
function moveBurrow(system, e, dt, tx, tz) {
  const spec = e.spec;
  const dx = tx - e.pos.x;
  const dz = tz - e.pos.z;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 0;
  const speed = (spec.burrowSpeed ?? spec.speed ?? 4.8) * (e.buffMove || 1);
  // Ease to a stop when overlapping the target so it does not jitter on top.
  const want = dist > 0.9 ? speed * clamp((dist - 0.85) / 0.6, 0, 1) : 0;
  const accel = spec.accel || 7;
  const k = 1 - Math.exp(-accel * dt);
  e.vel.x += (dirX * want - e.vel.x) * k;
  e.vel.z += (dirZ * want - e.vel.z) * k;

  let mx = e.vel.x * dt;
  let mz = e.vel.z * dt;
  const total = Math.hypot(mx, mz);
  if (total > 1e-5) {
    const steps = Math.max(1, Math.ceil(total / BURROW_STEP));
    let sx = mx / steps;
    let sz = mz / steps;
    for (let i = 0; i < steps; i++) {
      const nx = e.pos.x + sx;
      const nz = e.pos.z + sz;
      if (isValidGround(system, nx, nz)) {
        e.pos.x = nx;
        e.pos.z = nz;
        e.underTravel += Math.hypot(sx, sz);
      } else if (isValidGround(system, nx, e.pos.z)) {
        e.pos.x = nx;
        e.underTravel += Math.abs(sx);
        e.vel.z = 0;
        sz = 0;
      } else if (isValidGround(system, e.pos.x, nz)) {
        e.pos.z = nz;
        e.underTravel += Math.abs(sz);
        e.vel.x = 0;
        sx = 0;
      } else {
        e.vel.x = 0;
        e.vel.z = 0;
        break;
      }
    }
  }
  if (isValidGround(system, e.pos.x, e.pos.z)) system._settleGround(e, dt);
  if (Math.abs(e.vel.x) + Math.abs(e.vel.z) > 0.05) {
    system._turnToward(e, Math.atan2(-e.vel.x, -e.vel.z), 5.0, dt);
  }
}

export default {
  id: 'underminer',

  buildMesh(system, typeId) {
    const spec = ENEMIES.types[typeId] || ENEMIES.types.underminer;
    const s = spec.scale || 1;
    const centerH = spec.centerH ?? 0.58;
    const root = new THREE.Group();
    root.name = 'underminer';
    root.scale.setScalar(s);
    const gy = -centerH / s;
    const hy = (h) => gy + h;

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xd97826,
      roughness: 0.5,
      metalness: 0.4,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1000,
      emissive: 0xffb03a,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, armor } = system.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(system.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // Armoured mole-crab hull: low underbelly, wide carapace, layered top plate.
    add(tilt, dark, 0.86, 0.20, 1.12, 0, hy(0.26), 0.06);
    add(tilt, body, 0.82, 0.32, 1.04, 0, hy(0.54), 0.04);
    add(tilt, armor, 0.70, 0.12, 0.80, 0, hy(0.75), 0.08);
    // Segmented back plates stepping down toward the rear vents.
    for (let i = 0; i < 3; i++) {
      add(tilt, armor, 0.66 - i * 0.06, 0.10, 0.20, 0, hy(0.82 - i * 0.015), 0.02 + i * 0.23, -0.10, 0, 0);
    }
    // Side skirting with hazard stripes.
    for (const sx of [-1, 1]) {
      add(tilt, armor, 0.12, 0.28, 0.84, sx * 0.45, hy(0.50), 0.02, 0, 0, -sx * 0.08);
      add(tilt, accentBase, 0.06, 0.10, 0.30, sx * 0.51, hy(0.46), -0.10);
    }
    // Rear vent bank (glowing bars guarded by a dark housing).
    add(tilt, dark, 0.48, 0.26, 0.16, 0, hy(0.56), 0.58);
    for (const vx of [-0.14, 0, 0.14]) {
      add(tilt, accentBase, 0.07, 0.16, 0.06, vx, hy(0.56), 0.67);
    }
    // Neck mount and steel collar carrying the drill head.
    add(tilt, dark, 0.46, 0.36, 0.26, 0, hy(0.48), -0.50);
    add(tilt, steel, 0.38, 0.12, 0.30, 0, hy(0.66), -0.52);
    // Small steel mandibles flanking the drill mouth.
    for (const sx of [-1, 1]) {
      add(tilt, steel, 0.10, 0.20, 0.28, sx * 0.27, hy(0.35), -0.56, 0.15, 0, sx * 0.18);
    }
    // Twin sensor eyes.
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(system.eyeGeo, eyeMat);
      eye.scale.set(0.9, 0.62, 0.7);
      eye.position.set(sx * 0.20, hy(0.68), -0.55);
      tilt.add(eye);
    }
    // Rotating stepped drill head with two off-axis cutter teeth.
    const drill = new THREE.Group();
    drill.position.set(0, hy(DRILL_GROUP_H), DRILL_GROUP_Z);
    tilt.add(drill);
    const dpart = (mat, r, len, z) => {
      const m = new THREE.Mesh(system.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(0, 0, z);
      m.castShadow = true;
      drill.add(m);
      return m;
    };
    dpart(accentBase, 0.24, 0.12, -0.02);
    dpart(steel, 0.20, 0.18, -0.16);
    dpart(dark, 0.155, 0.18, -0.32);
    dpart(steel, 0.09, 0.20, -0.48);
    add(drill, steel, 0.11, 0.06, 0.18, 0.16, 0, -0.27);
    add(drill, steel, 0.11, 0.06, 0.18, -0.16, 0, -0.27);

    // Six crab legs (three per side) splayed out with steel foot plates.
    const legs = [];
    for (const sx of [-1, 1]) {
      for (const lz of [-0.30, 0.04, 0.38]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.36, hy(0.48), lz);
        add(leg, armor, 0.26, 0.13, 0.18, sx * 0.10, 0, 0, 0, 0, -sx * 0.55);
        add(leg, dark, 0.11, 0.36, 0.14, sx * 0.26, -0.22, 0, 0, 0, -sx * 0.32);
        add(leg, steel, 0.20, 0.08, 0.30, sx * 0.36, -0.42, 0, 0, 0, 0);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xffc04a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.62);
    eyeGlow.position.set(0, hy(0.68), -0.60);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xff8a3a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(0.9);
    engineGlow.position.set(0, hy(0.56), 0.70);
    tilt.add(engineGlow);

    // Ground-level burrow wake (visible while underground) and air-raid style
    // eruption warning ring (visible during the warning telegraph).
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xc08a52,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wake = new THREE.Mesh(UNDERMINE_RING_GEO, wakeMat);
    wake.name = 'underminer-wake';
    wake.position.y = gy + 0.055 / s;
    wake.scale.setScalar(1.0 / s);
    wake.renderOrder = 3;
    wake.frustumCulled = false;
    root.add(wake);

    const warningRingMat = new THREE.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const warningRing = new THREE.Mesh(UNDERMINE_RING_GEO, warningRingMat);
    warningRing.name = 'underminer-warning-ring';
    warningRing.position.y = wake.position.y + 0.008 / s;
    warningRing.scale.setScalar((spec.eruptRadius ?? 2.8) / s);
    warningRing.renderOrder = 4;
    warningRing.frustumCulled = false;
    warningRing.visible = false;
    root.add(warningRing);

    tilt.visible = false;
    wake.visible = true;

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
      drill,
      wake,
      wakeMat,
      warningRing,
      warningRingMat,
    };
  },

  init(system, enemy) {
    const spec = enemy.spec;
    enemy.underState = 'burrow';
    enemy.underStateT = 0;
    enemy.underWarnDur = spec.warnTime ?? 1.05;
    enemy.underSurfDur = spec.surfaceTime ?? 2.6;
    enemy.underTravel = 0;
    enemy.underLockT = 0;
    enemy.underEruptions = 0;
    enemy.underBlastDone = false;
    enemy.underPopT = POP_TIME;
    enemy.underMeleeCd = 0;
    enemy.underMeleeT = 0;
    enemy.underMeleeCount = 0;
    enemy.underDustT = 0.08;
    enemy.underEruptX = enemy.pos.x;
    enemy.underEruptZ = enemy.pos.z;
    enemy.underWeakPos = new THREE.Vector3();
    enemy.underFxPos = new THREE.Vector3(enemy.pos.x, enemy.pos.y, enemy.pos.z);
    computeWeakWorld(enemy, enemy.underWeakPos);
    setVisualState(enemy, 'burrow');
  },

  update(system, e, dt, playing, tx, ty, tz) {
    const vis = e.visual;
    if (!vis) return;
    const spec = e.spec;
    const world = system.world;
    const s = e.scale ?? spec.scale ?? 1;
    const centerH = spec.centerH ?? 0.58;
    const state = e.underState || 'burrow';
    e.flash = Math.max(0, (e.flash || 0) - dt * 5.5);
    e.fireFlash = Math.max(0, (e.fireFlash || 0) - dt * 8);
    const attacking = !!(playing && system.game && system.game.state === 'playing');

    // ---- BURROW: tunnel toward the target, then telegraph an eruption ----
    if (state === 'burrow') {
      if (vis.tilt) vis.tilt.visible = false;
      if (vis.wake) vis.wake.visible = true;
      if (vis.warningRing) vis.warningRing.visible = false;

      if (e.underLockT > 0) e.underLockT = Math.max(0, e.underLockT - dt);

      const dx = tx - e.pos.x;
      const dz = tz - e.pos.z;
      const dist = Math.hypot(dx, dz);
      const validHere = isValidGround(system, e.pos.x, e.pos.z);
      const ready =
        validHere &&
        e.underLockT <= 0 &&
        (dist <= (spec.warnRange ?? 5.0) || e.underTravel >= (spec.maxTravel ?? 18));

      if (ready) {
        enterWarning(system, e, attacking);
        e.root.position.copy(e.pos);
        e.root.rotation.y = e.yaw;
        return;
      }

      moveBurrow(system, e, dt, tx, tz);

      const pulse = 0.5 + 0.5 * Math.sin(system.time * 9 + e.phase * 3);
      if (vis.wake) {
        vis.wake.scale.setScalar((0.88 + pulse * 0.22) / s);
        if (vis.wakeMat) vis.wakeMat.opacity = 0.20 + pulse * 0.18;
      }
      e.underDustT -= dt;
      if (playing && e.underDustT <= 0 && validHere) {
        e.underDustT = 0.19 + (e.id % 5) * 0.015;
        const gy = world.groundHeightAt(e.pos.x, e.pos.z);
        e.underFxPos.set(e.pos.x, gy + 0.12, e.pos.z);
        if (system.fx && system.fx.dustPuff) system.fx.dustPuff(e.underFxPos, 0.55);
      }

      e.root.position.copy(e.pos);
      e.root.rotation.y = e.yaw;
      if (e.accentMat) {
        e.accentMat.emissive.setRGB(1.0, 0.42, 0.12);
        e.accentMat.emissiveIntensity = 0.12;
      }
      computeWeakWorld(e, e.underWeakPos);
      return;
    }

    // ---- WARNING: stationary pulsing orange ring at the eruption point ----
    if (state === 'warning') {
      if (vis.tilt) vis.tilt.visible = false;
      if (vis.wake) vis.wake.visible = false;
      if (vis.warningRing) vis.warningRing.visible = true;

      const ex = e.underEruptX;
      const ez = e.underEruptZ;
      const egy = world.groundHeightAt(ex, ez);
      e.pos.x = ex;
      e.pos.z = ez;
      e.pos.y = egy + centerH;
      e.vel.set(0, 0, 0);
      e.root.position.copy(e.pos);
      e.root.rotation.y = e.yaw;
      if (playing) e.underStateT += dt;

      const warnDur = Math.max(0.1, e.underWarnDur);
      const k = clamp(e.underStateT / warnDur, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(system.time * (13 + k * 10) + e.phase);
      const R = spec.eruptRadius ?? 2.8;
      if (vis.warningRing) {
        vis.warningRing.scale.setScalar((R * (0.55 + 0.42 * k + 0.04 * pulse)) / s);
        if (vis.warningRingMat) {
          vis.warningRingMat.opacity = 0.36 + 0.34 * k + 0.18 * pulse;
          vis.warningRingMat.color.setRGB(1.0, 0.42 + 0.35 * k, 0.10 + 0.12 * k);
        }
      }
      e.underDustT -= dt;
      if (attacking && e.underDustT <= 0) {
        e.underDustT = 0.13;
        const ang = system.time * 6.5 + e.phase;
        e.underFxPos.set(ex + Math.cos(ang) * 0.45, egy + 0.14, ez + Math.sin(ang) * 0.45);
        if (system.fx && system.fx.dustPuff) system.fx.dustPuff(e.underFxPos, 0.75 + k * 0.5);
      }
      computeWeakWorld(e, e.underWeakPos);

      if (playing && e.underStateT >= warnDur) {
        erupt(system, e, attacking);
      }
      return;
    }

    // ---- SURFACED: vulnerable, targetable, drill spin + swipe melee ----
    if (state === 'surfaced') {
      if (vis.tilt) vis.tilt.visible = true;
      if (vis.wake) vis.wake.visible = false;
      if (vis.warningRing) vis.warningRing.visible = false;

      if (playing) e.underStateT += dt;
      if (isValidGround(system, e.pos.x, e.pos.z)) system._settleGround(e, dt);
      e.root.position.copy(e.pos);

      const dx = tx - e.pos.x;
      const dz = tz - e.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) system._turnToward(e, Math.atan2(-dx, -dz), 5.0, dt);
      e.root.rotation.y = e.yaw;

      e.underPopT = Math.min(POP_TIME, e.underPopT + dt);
      const riseK = clamp(e.underPopT / POP_TIME, 0, 1);
      const riseEase = 1 - Math.pow(1 - riseK, 3);
      const bob = Math.sin(system.time * 9 + e.phase) * 0.025;
      if (vis.tilt) {
        vis.tilt.position.y = -(1 - riseEase) * ((2 * centerH) / s) + bob * riseEase;
        vis.tilt.rotation.x = Math.sin(system.time * 6 + e.phase) * 0.025;
        vis.tilt.rotation.z = Math.sin(system.time * 7.5 + e.phase) * 0.04;
      }
      if (vis.drill) vis.drill.rotation.z -= dt * (14 + e.fireFlash * 16);
      if (e.legs && e.legs.length) {
        e.walkPhase += dt * 9.5;
        for (let i = 0; i < e.legs.length; i++) {
          const leg = e.legs[i];
          const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI * 0.5 : 0);
          leg.rotation.x = Math.sin(ph) * 0.22 * riseEase;
        }
      }

      if (e.underMeleeCd > 0) e.underMeleeCd = Math.max(0, e.underMeleeCd - dt);
      if (e.underMeleeT > 0) e.underMeleeT = Math.max(0, e.underMeleeT - dt);
      if (attacking && e.underMeleeCd <= 0 && riseK >= 0.5) {
        const range = spec.meleeRange ?? 2.3;
        const groundY = world.groundHeightAt(e.pos.x, e.pos.z);
        let hit = false;
        const aggro = system._aggroTarget ? system._aggroTarget(e) : null;
        if (aggro && aggro.alive && aggro.pos && Math.hypot(aggro.pos.x - e.pos.x, aggro.pos.z - e.pos.z) <= range) {
          if (system._damageDeployable) system._damageDeployable(aggro, spec.meleeDamage ?? 10, e, aggro.pos);
          hit = true;
        }
        const pl = system.player.pos;
        if (Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z) <= range && Math.abs(pl.y - groundY) <= 1.8) {
          if (system.game && system.game.hurtPlayer) {
            system.game.hurtPlayer(spec.meleeDamage ?? 10, e.pos, 5.0, 0.45);
          }
          hit = true;
        }
        if (hit) {
          e.underMeleeCd = spec.meleeCooldown ?? 1.1;
          e.underMeleeT = 0.32;
          e.underMeleeCount = (e.underMeleeCount || 0) + 1;
          e.fireFlash = 1;
          if (system.audio && system.audio.rammerImpact) system.audio.rammerImpact(0.42);
        }
      }

      if (vis.drill) {
        const lunge = e.underMeleeT > 0 ? Math.sin((e.underMeleeT / 0.32) * Math.PI) * 0.16 : 0;
        vis.drill.position.z = DRILL_GROUP_Z - lunge;
        if (vis.tilt) vis.tilt.rotation.x += lunge * 0.35;
      }

      const pulse = 0.5 + 0.5 * Math.sin(system.time * 8 + e.phase);
      if (e.accentMat) {
        e.accentMat.emissive.setRGB(1.0, 0.42, 0.12);
        e.accentMat.emissiveIntensity = 0.18 + pulse * 0.18 + e.flash * 2.4;
      }
      if (e.eyeMat) e.eyeMat.emissiveIntensity = 3.2 + e.fireFlash * 8 + pulse * 0.6;
      if (e.eyeGlow) {
        e.eyeGlow.material.opacity = 0.62 + pulse * 0.2 + e.flash * 0.2;
        e.eyeGlow.scale.setScalar(0.62 + e.fireFlash * 0.25);
      }
      if (e.engineGlow) {
        e.engineGlow.material.opacity = clamp(0.34 + pulse * 0.16 + e.flash * 0.2, 0, 1);
        e.engineGlow.scale.setScalar(0.9 + pulse * 0.1);
      }
      computeWeakWorld(e, e.underWeakPos);

      if (playing && e.underStateT >= (e.underSurfDur ?? 2.6)) {
        enterBurrow(system, e);
      }
      return;
    }
  },

  onDeath(system, enemy, byPlayer, hitPos) {
    if (!enemy) return;
    enemy.underState = 'dead';
    enemy.underStateT = 0;
    enemy.underTravel = 0;
    enemy.underBlastDone = true;
    enemy.underMeleeCd = 0;
    enemy.underMeleeT = 0;
    cleanupVisual(enemy);
  },

  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!enemy || enemy.underState !== 'surfaced' || !hitPos) return 1;
    computeWeakWorld(enemy, _weakTmp);
    if (enemy.underWeakPos) enemy.underWeakPos.copy(_weakTmp);
    const dx = hitPos.x - _weakTmp.x;
    const dy = hitPos.y - _weakTmp.y;
    const dz = hitPos.z - _weakTmp.z;
    const radius = enemy.spec.weakRadius ?? 0.78;
    if (dx * dx + dy * dy + dz * dz <= radius * radius) {
      return enemy.spec.weakMult ?? 1.55;
    }
    return 1;
  },

  onRemove(system, enemy) {
    if (!enemy) return;
    enemy.underState = enemy.underState === 'dead' ? 'dead' : 'removed';
    enemy.underStateT = 0;
    enemy.underTravel = 0;
    enemy.underDustT = 0;
    enemy.underMeleeCd = 0;
    enemy.underMeleeT = 0;
    cleanupVisual(enemy);
  },

  onReset(system) {
    // No module-level pooled visuals/state: all rings/materials live on the
    // enemy visual and are released by onRemove during EnemySystem.reset().
  },
};
