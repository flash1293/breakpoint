// CINDER WALKER — ground T2 fire/area denial.
// Squat fuel-tanker walker: telegraphed 120 degree flame cone plus lingering
// burning ground patches; twin rear canisters are a weak point.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

const CINDER_TUNING = {
  flameTelegraph: 0.7,
  flameConeTime: 0.5,
  flameConeRange: 8.5,
  flameConeHalfAngle: 60,
  flameTriggerRange: 9.5,
  flameFaceDot: 0.5,
  flameConeDamage: 22,
  flameConeCooldown: 2.2,
  burnPatchTtl: 3.5,
  burnPatchRadius: 1.85,
  burnPatchMax: 6,
  burnPatchTick: 0.5,
  burnPatchPlayerDamage: 3.2,
  burnPatchDeployableDamage: 3.0,
  weakPointMult: 1.65,
};

const PATCH_DISTANCES = [2.6, 5.6];

const tune = (spec, key) => {
  const v = spec ? spec[key] : undefined;
  return Number.isFinite(v) ? v : CINDER_TUNING[key];
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---------------------------------------------------------------------------
// Module-level pooled burn patches (max 6 active globally). The pool is
// independent of any single walker so fire lingers after its owner dies and
// keeps ticking on the wall clock; onReset() clears everything idempotently.
// ---------------------------------------------------------------------------
let _patchOuterGeo = null;
let _patchInnerGeo = null;
let _activePatches = [];
let _patchPool = [];
let _patchRaf = 0;
let _patchLastNow = 0;

const _hurtSource = new THREE.Vector3();
const _areaCenter = new THREE.Vector3();

function _ensurePatchGeometry() {
  if (!_patchOuterGeo) {
    _patchOuterGeo = new THREE.RingGeometry(0.58, 1.0, 32);
    _patchOuterGeo.rotateX(-Math.PI / 2);
  }
  if (!_patchInnerGeo) {
    _patchInnerGeo = new THREE.CircleGeometry(0.58, 24);
    _patchInnerGeo.rotateX(-Math.PI / 2);
  }
}

function _makePatch() {
  _ensurePatchGeometry();
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xff6a1e,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffb43c,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const group = new THREE.Group();
  group.name = 'cinder_burn_patch';
  const outer = new THREE.Mesh(_patchOuterGeo, outerMat);
  outer.name = 'cinder_burn_ring';
  outer.renderOrder = 3;
  const inner = new THREE.Mesh(_patchInnerGeo, innerMat);
  inner.name = 'cinder_burn_core';
  inner.position.y = 0.008;
  inner.renderOrder = 3;
  group.add(outer);
  group.add(inner);
  group.visible = false;
  return {
    group,
    outer,
    inner,
    outerMat,
    innerMat,
    system: null,
    x: 0,
    y: 0,
    z: 0,
    radius: CINDER_TUNING.burnPatchRadius,
    ttl: CINDER_TUNING.burnPatchTtl,
    tick: CINDER_TUNING.burnPatchTick,
    playerDamage: CINDER_TUNING.burnPatchPlayerDamage,
    deployableDamage: CINDER_TUNING.burnPatchDeployableDamage,
    age: 0,
    tickT: 0,
    seed: 0,
    active: false,
  };
}

function _disposePatch(p) {
  if (!p) return;
  if (p.group) {
    if (p.group.parent) p.group.parent.remove(p.group);
    p.group.visible = false;
  }
  if (p.outerMat) {
    p.outerMat.dispose();
    p.outerMat = null;
  }
  if (p.innerMat) {
    p.innerMat.dispose();
    p.innerMat = null;
  }
  p.active = false;
  p.system = null;
}

function _releasePatch(p) {
  p.active = false;
  p.group.visible = false;
  if (p.group.parent) p.group.parent.remove(p.group);
  p.system = null;
  _patchPool.push(p);
}

function _placeBurnPatch(system, x, z, radius, ttl, maxActive) {
  if (!system || !system.group) return null;
  const world = system.world;
  if (!world || typeof world.groundHeightAt !== 'function') return null;
  if (typeof world.isLoadedAt === 'function' && !world.isLoadedAt(x, z)) return null;
  const y = world.groundHeightAt(x, z);
  if (!Number.isFinite(y)) return null;

  let patch;
  if (_activePatches.length >= maxActive) {
    // At the global cap: recycle the oldest patch in place.
    patch = _activePatches.shift();
  } else if (_patchPool.length) {
    patch = _patchPool.pop();
  } else {
    patch = _makePatch();
  }
  if (patch.group.parent !== system.group) {
    if (patch.group.parent) patch.group.parent.remove(patch.group);
    system.group.add(patch.group);
  }
  patch.system = system;
  patch.x = x;
  patch.y = y;
  patch.z = z;
  patch.radius = radius;
  patch.ttl = ttl;
  patch.age = 0;
  patch.tickT = 0;
  patch.seed = system._rr ? system._rr(0, Math.PI * 2) : 0;
  patch.active = true;
  patch.group.position.set(x, y + 0.055, z);
  patch.group.visible = true;
  patch.group.userData.kind = 'cinder_burn_patch';
  patch.group.userData.radius = radius;
  patch.group.userData.ttl = ttl;
  patch.outer.scale.setScalar(radius);
  patch.inner.scale.setScalar(radius);
  patch.outerMat.opacity = 0;
  patch.innerMat.opacity = 0;
  _activePatches.push(patch);
  _ensurePatchLoop();
  return patch;
}

function _applyPatchDamage(p) {
  const system = p.system;
  if (!system) return;
  const game = system.game;
  if (!game || game.state !== 'playing') return;
  _areaCenter.set(p.x, p.y, p.z);
  system._damageDeployablesArea(_areaCenter, p.radius, p.deployableDamage, null);
  const player = system.player;
  if (!player || !player.pos || player.dead || player.health <= 0) return;
  const dx = player.pos.x - p.x;
  const dz = player.pos.z - p.z;
  if (dx * dx + dz * dz > p.radius * p.radius) return;
  const dy = player.pos.y - p.y;
  if (dy < -1.4 || dy > 2.2) return;
  _hurtSource.set(p.x, p.y, p.z);
  game.hurtPlayer(p.playerDamage, _hurtSource, 0.8, 0.16);
}

function _tickPatches(now) {
  _patchRaf = 0;
  if (!_activePatches.length) {
    _patchLastNow = 0;
    return;
  }
  const game = _activePatches[0] && _activePatches[0].system ? _activePatches[0].system.game : null;
  const gameState = game ? game.state : 'playing';
  const frozenState = gameState === 'paused' || gameState === 'starting' || gameState === 'menu' || gameState === 'loading';
  if (frozenState) {
    // Pause freezes burn patches instead of letting their lifetimes tick away.
    _patchLastNow = 0;
    if (typeof requestAnimationFrame === 'function') _patchRaf = requestAnimationFrame(_tickPatches);
    return;
  }
  if (gameState !== 'playing') {
    // Cleared/victory/dying: drop active patches so they don't linger frozen.
    while (_activePatches.length) _releasePatch(_activePatches.pop());
    _patchLastNow = 0;
    return;
  }
  let dt = _patchLastNow ? (now - _patchLastNow) / 1000 : 0.016;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  if (dt > 0.1) dt = 0.1;
  _patchLastNow = now;

  for (let i = _activePatches.length - 1; i >= 0; i--) {
    const p = _activePatches[i];
    p.age += dt;
    if (p.age >= p.ttl) {
      _releasePatch(p);
      _activePatches.splice(i, 1);
      continue;
    }
    p.tickT += dt;
    const tick = p.tick > 0.02 ? p.tick : 0.5;
    while (p.tickT >= tick) {
      p.tickT -= tick;
      _applyPatchDamage(p);
      if (!p.active) break;
    }
    const fadeIn = clamp01(p.age / 0.16);
    const fadeOut = clamp01((p.ttl - p.age) / 0.7);
    const k = Math.min(fadeIn, fadeOut);
    const pulse = 0.86 + 0.14 * Math.sin(p.age * 13 + p.seed);
    p.outerMat.opacity = k * (0.48 + 0.1 * Math.sin(p.age * 9 + p.seed)) * pulse;
    p.innerMat.opacity = k * (0.2 + 0.06 * Math.sin(p.age * 11 + p.seed)) * pulse;
    p.outer.scale.setScalar(p.radius * (0.94 + 0.06 * k));
    p.inner.scale.setScalar(p.radius * (0.94 + 0.06 * k));
  }

  if (_activePatches.length) {
    _patchRaf = requestAnimationFrame(_tickPatches);
  } else {
    _patchLastNow = 0;
  }
}

function _ensurePatchLoop() {
  if (_patchRaf) return;
  if (typeof requestAnimationFrame !== 'function') return;
  _patchLastNow = 0;
  _patchRaf = requestAnimationFrame(_tickPatches);
}

function _spawnOwnedBurnPatch(system, enemy, x, z, radius, ttl, maxActive) {
  const patch = _placeBurnPatch(system, x, z, radius, ttl, maxActive);
  if (patch) {
    const spec = enemy.spec;
    patch.tick = tune(spec, 'burnPatchTick');
    patch.playerDamage = tune(spec, 'burnPatchPlayerDamage');
    patch.deployableDamage = tune(spec, 'burnPatchDeployableDamage');
  }
  return patch;
}

function _igniteBarrelsInCone(system, enemy, st) {
  const world = system.world;
  if (!world || !Array.isArray(world.barrels) || typeof world.armBarrel !== 'function') return 0;
  const fwdX = -Math.sin(enemy.yaw);
  const fwdZ = -Math.cos(enemy.yaw);
  const r2 = st.coneRange * st.coneRange;
  let armed = 0;
  for (let i = 0; i < world.barrels.length; i++) {
    const b = world.barrels[i];
    if (!b || b.dead || b.armed) continue;
    const dx = b.x - enemy.pos.x;
    const dz = b.z - enemy.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > r2 || d2 < 1e-4) continue;
    const dot = (dx * fwdX + dz * fwdZ) / Math.sqrt(d2);
    if (dot < st.halfCos - 0.06) continue;
    const r = system.rand ? system.rand() : 0.5;
    if (world.armBarrel(b, 0.22 + r * 0.2)) armed++;
  }
  return armed;
}

function _igniteBarrelsArea(system, x, z, radius) {
  const world = system.world;
  if (!world || !Array.isArray(world.barrels) || typeof world.armBarrel !== 'function') return 0;
  const r2 = radius * radius;
  let armed = 0;
  for (let i = 0; i < world.barrels.length; i++) {
    const b = world.barrels[i];
    if (!b || b.dead || b.armed) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz > r2) continue;
    const r = system.rand ? system.rand() : 0.5;
    if (world.armBarrel(b, 0.22 + r * 0.2)) armed++;
  }
  return armed;
}

// ---------------------------------------------------------------------------
// Per-enemy attack state + visuals
// ---------------------------------------------------------------------------
function _resetAttackVisuals(enemy, st) {
  if (st.fan) st.fan.visible = false;
  if (st.coneMat) st.coneMat.opacity = 0;
  if (st.pilot) st.pilot.scale.set(st.pilotScaleX, st.pilotScaleY, st.pilotScaleZ);
  if (st.pilotMat) st.pilotMat.opacity = 0.8;
  if (st.eyeGlow) {
    st.eyeGlow.scale.setScalar(0.55);
    st.eyeGlow.material.opacity = 0.62;
  }
}

function _startTelegraph(system, enemy, st) {
  st.mode = 'telegraph';
  st.modeT = 0;
  st.lockYaw = enemy.yaw;
  st.lastConeHit = false;
  st.lastConeDamage = 0;
  if (system.audio && typeof system.audio.rammerCharge === 'function') {
    system.audio.rammerCharge(st.telegraphDur);
  }
}

function _applyConeBurst(system, enemy, st) {
  const game = system.game;
  st.lastConeHit = false;
  st.lastConeDamage = 0;
  if (!game || game.state !== 'playing') return 0;
  const player = system.player;
  if (!player || !player.pos || player.dead || player.health <= 0) return 0;
  const fwdX = -Math.sin(enemy.yaw);
  const fwdZ = -Math.cos(enemy.yaw);
  const dx = player.pos.x - enemy.pos.x;
  const dz = player.pos.z - enemy.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist > st.coneRange) return 0;
  let dot = 1;
  if (dist > 1e-4) dot = (dx * fwdX + dz * fwdZ) / dist;
  if (dot < st.halfCos) return 0;
  const spec = enemy.spec;
  const enemyGroundY = enemy.pos.y - (spec.centerH || 1.0);
  if (player.pos.y - enemyGroundY > 2.6) return 0;
  const falloff = Math.max(0.45, 1 - 0.55 * (dist / st.coneRange));
  const dmg = st.coneDamage * falloff;
  st.lastConeHit = true;
  st.lastConeDamage = dmg;
  _hurtSource.set(enemy.pos.x, enemy.pos.y - 0.3, enemy.pos.z);
  game.hurtPlayer(dmg, _hurtSource, 3.4, 0.4);
  return dmg;
}

function _startCone(system, enemy, st) {
  st.mode = 'cone';
  st.modeT = 0;
  const spec = enemy.spec;
  const fwdX = -Math.sin(enemy.yaw);
  const fwdZ = -Math.cos(enemy.yaw);
  if (system.audio && typeof system.audio.fire === 'function') system.audio.fire();
  _applyConeBurst(system, enemy, st);
  _igniteBarrelsInCone(system, enemy, st);
  const maxActive = Math.max(1, Math.round(tune(spec, 'burnPatchMax')));
  const radius = tune(spec, 'burnPatchRadius');
  const ttl = tune(spec, 'burnPatchTtl');
  for (let i = 0; i < PATCH_DISTANCES.length; i++) {
    const d = PATCH_DISTANCES[i];
    _spawnOwnedBurnPatch(system, enemy, enemy.pos.x + fwdX * d, enemy.pos.z + fwdZ * d, radius, ttl, maxActive);
  }
}

function _updateAttackVisuals(enemy, st, time) {
  const mode = st.mode;
  if (mode === 'telegraph') {
    const k = clamp01(st.modeT / Math.max(0.01, st.telegraphDur));
    if (st.eyeGlow) {
      st.eyeGlow.scale.setScalar(0.55 + k * 1.15);
      st.eyeGlow.material.opacity = 0.58 + k * 0.42;
    }
    if (enemy.eyeMat) enemy.eyeMat.emissiveIntensity += k * 4.2;
    if (st.pilot) {
      const g = 1 + k * 1.4;
      st.pilot.scale.set(st.pilotScaleX * g, st.pilotScaleY * g, st.pilotScaleZ * g);
    }
    if (st.pilotMat) st.pilotMat.opacity = 0.7 + k * 0.3;
    if (st.fan) st.fan.visible = false;
    if (st.coneMat) st.coneMat.opacity = 0;
    return;
  }
  if (mode === 'cone') {
    const k = clamp01(st.modeT / Math.max(0.01, st.coneTime));
    if (st.fan) st.fan.visible = true;
    if (st.coneMat) {
      const flicker = 0.26 + 0.09 * Math.sin(time * 36 + enemy.phase);
      st.coneMat.opacity = flicker * (1 - k * 0.3) * (0.5 + 0.5 * clamp01(st.modeT / 0.06));
    }
    if (st.eyeGlow) {
      st.eyeGlow.scale.setScalar(1.85);
      st.eyeGlow.material.opacity = 1;
    }
    if (enemy.eyeMat) enemy.eyeMat.emissiveIntensity += 6;
    if (st.pilot) {
      const g = 2.0;
      st.pilot.scale.set(st.pilotScaleX * g, st.pilotScaleY * g, st.pilotScaleZ * g);
    }
    if (st.pilotMat) st.pilotMat.opacity = 1;
    return;
  }
  // idle / dead: small pilot flicker, no fan
  if (st.fan) st.fan.visible = false;
  if (st.coneMat) st.coneMat.opacity = 0;
  if (mode === 'dead') return;
  const ph = enemy.phase || 0;
  if (st.eyeGlow) {
    st.eyeGlow.scale.setScalar(0.53 + Math.sin(time * 7 + ph) * 0.05);
    st.eyeGlow.material.opacity = 0.6 + Math.sin(time * 9 + ph) * 0.07;
  }
  if (st.pilot) {
    const g = 1 + Math.sin(time * 11 + ph) * 0.08;
    st.pilot.scale.set(st.pilotScaleX * g, st.pilotScaleY * g, st.pilotScaleZ * (1 + Math.sin(time * 13 + ph) * 0.12));
  }
  if (st.pilotMat) st.pilotMat.opacity = 0.68 + Math.sin(time * 15 + ph) * 0.08;
}

// ---------------------------------------------------------------------------
// Plugin hooks
// ---------------------------------------------------------------------------
export default {
  id: 'cinder',

  buildMesh(system, typeId) {
    const spec = ENEMIES.types[typeId] || ENEMIES.types.cinder || { scale: 1.15, centerH: 1.0 };
    const scale = spec.scale || 1.15;
    const centerH = spec.centerH || 1.0;
    const gy = -centerH / scale; // local y of the street inside the scaled root

    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xc4491c,
      roughness: 0.52,
      metalness: 0.28,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: 0xff7a22,
      emissiveIntensity: 3.0,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = system.mats;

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
    const addCyl = (parent, mat, r, len, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(system.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addOrb = (parent, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(system.orbGeo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- squat tanker hull ------------------------------------------------
    add(tilt, dark, 0.82, 0.18, 0.92, 0, -0.57, 0.02); // chassis skirt
    add(tilt, body, 0.66, 0.26, 0.78, 0, -0.44, 0.02); // lower hull
    addCyl(tilt, armor, 0.32, 0.72, 0, -0.3, 0.02); // main pressure tank
    addOrb(tilt, armor, 1.65, 1.65, 0.85, 0, -0.3, -0.34); // tank front dome
    add(tilt, armor, 0.58, 0.5, 0.12, 0, -0.3, 0.38); // tank rear bulkhead
    addOrb(tilt, armor, 2.0, 0.55, 2.4, 0, -0.02, 0.02); // rounded top casing

    // ---- front cab + pilot nozzle ----------------------------------------
    add(tilt, armor, 0.52, 0.28, 0.24, 0, -0.35, -0.46); // cab
    add(tilt, accentMat, 0.48, 0.06, 0.22, 0, -0.185, -0.47); // hazard stripe
    add(tilt, dark, 0.3, 0.24, 0.2, 0, -0.35, -0.61); // nozzle housing
    addCyl(tilt, dark, 0.1, 0.26, 0, -0.35, -0.72); // nozzle barrel
    addCyl(tilt, steel, 0.135, 0.07, 0, -0.35, -0.86); // nozzle rim
    const pilotLamp = new THREE.Mesh(system.eyeGeo, eyeMat);
    pilotLamp.scale.set(0.8, 0.8, 0.55);
    pilotLamp.position.set(0, -0.35, -0.9);
    tilt.add(pilotLamp);

    // ---- twin pressurized rear canisters (weak point) --------------------
    addCyl(tilt, steel, 0.15, 0.58, -0.285, -0.16, 0.47);
    addCyl(tilt, steel, 0.15, 0.58, 0.285, -0.16, 0.47);
    addCyl(tilt, accentMat, 0.163, 0.1, -0.285, -0.16, 0.3);
    addCyl(tilt, accentMat, 0.163, 0.1, 0.285, -0.16, 0.3);
    addCyl(tilt, dark, 0.06, 0.09, -0.285, -0.16, 0.8);
    addCyl(tilt, dark, 0.06, 0.09, 0.285, -0.16, 0.8);
    add(tilt, armor, 0.8, 0.06, 0.14, 0, -0.04, 0.46); // cross brace
    addCyl(tilt, dark, 0.045, 0.26, -0.22, -0.02, 0.18, Math.PI / 2); // exhaust
    addCyl(tilt, dark, 0.045, 0.26, 0.22, -0.02, 0.18, Math.PI / 2);
    add(tilt, steel, 0.54, 0.08, 0.1, 0, -0.63, -0.5); // front skid

    // ---- four stubby legs (base walker loop animates leg.rotation.x) -----
    const legs = [];
    const hipY = gy + 0.37;
    const hipDefs = [
      [-0.36, hipY, -0.32],
      [0.36, hipY, -0.32],
      [-0.36, hipY, 0.36],
      [0.36, hipY, 0.36],
    ];
    for (let i = 0; i < 4; i++) {
      const [hx, hy, hz] = hipDefs[i];
      const leg = new THREE.Group();
      leg.position.set(hx, hy, hz);
      add(leg, dark, 0.16, 0.3, 0.2, 0, -0.14, 0);
      add(leg, tire, 0.24, 0.11, 0.34, 0, -0.32, 0);
      tilt.add(leg);
      legs.push(leg);
    }

    // ---- glows + attack visuals ------------------------------------------
    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xff8a2e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.55);
    eyeGlow.position.set(0, -0.35, -0.94);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xff5a1e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.25);
    engineGlow.position.set(0, -0.16, 0.62);
    tilt.add(engineGlow);

    // small pilot flame tongue at the nozzle (shared thruster cone)
    const pilotMat = new THREE.MeshBasicMaterial({
      color: 0xff8424,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const pilotFlame = new THREE.Mesh(system.thrusterGeo, pilotMat);
    const pilotLen = 0.36;
    pilotFlame.scale.set(0.26, 0.19, pilotLen / 1.2);
    pilotFlame.position.set(0, -0.35, -0.9 - pilotLen * 0.5);
    pilotFlame.renderOrder = 2;
    tilt.add(pilotFlame);

    // flat 120 degree cone fan on the street, apex at the nozzle
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xff5a18,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const coneRange = tune(spec, 'flameConeRange');
    const coneHalfDeg = tune(spec, 'flameConeHalfAngle');
    const nozzleZ = -0.9;
    const localRange = Math.max(0.5, coneRange / scale + nozzleZ);
    const halfRad = (coneHalfDeg * Math.PI) / 180;
    const flameFan = new THREE.Mesh(system.thrusterGeo, coneMat);
    flameFan.scale.set(2 * Math.tan(halfRad) * localRange, 0.05, localRange / 1.2);
    flameFan.position.set(0, gy + 0.09, nozzleZ - localRange * 0.5);
    flameFan.visible = false;
    flameFan.renderOrder = 2;
    root.add(flameFan);

    return {
      root,
      tilt,
      accentMat,
      eyeMat,
      rotors: [],
      legs,
      wheels: [],
      eyeGlow,
      engineGlow,
      flameFan,
      pilotFlame,
      pilotMat,
      coneMat,
    };
  },

  init(system, enemy) {
    const spec = enemy.spec;
    const visual = enemy.visual || {};
    const range = tune(spec, 'flameConeRange');
    const halfRad = (tune(spec, 'flameConeHalfAngle') * Math.PI) / 180;
    const basePrefDist = Number.isFinite(enemy.prefDist) ? enemy.prefDist : spec.prefDist || 9.5;
    const triggerRange = tune(spec, 'flameTriggerRange');
    const pilot = visual.pilotFlame || null;
    const st = {
      mode: 'idle',
      modeT: 0,
      cooldown: 0.28,
      telegraphDur: tune(spec, 'flameTelegraph'),
      coneTime: tune(spec, 'flameConeTime'),
      coneRange: range,
      halfCos: Math.cos(halfRad),
      triggerRange,
      faceDot: tune(spec, 'flameFaceDot'),
      coneDamage: tune(spec, 'flameConeDamage'),
      cooldownDur: tune(spec, 'flameConeCooldown'),
      basePrefDist,
      closePrefDist: Math.max(5.5, triggerRange * 0.86),
      closeRange: triggerRange + 2.5,
      lungePrefDist: Math.max(4.5, range * 0.9),
      lockYaw: null,
      lastConeHit: false,
      lastConeDamage: 0,
      dead: false,
      removed: false,
      fan: visual.flameFan || null,
      pilot,
      pilotMat: visual.pilotMat || null,
      coneMat: visual.coneMat || null,
      eyeGlow: enemy.eyeGlow || null,
      pilotScaleX: pilot ? pilot.scale.x : 0.26,
      pilotScaleY: pilot ? pilot.scale.y : 0.19,
      pilotScaleZ: pilot ? pilot.scale.z : 0.3,
    };
    if (st.fan) st.fan.visible = false;
    if (st.coneMat) st.coneMat.opacity = 0;
    enemy.expState = st;
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    const st = enemy.expState;
    if (!st || st.removed) return;
    const spec = enemy.spec;

    const tdx = tx - enemy.pos.x;
    const tdz = tz - enemy.pos.z;
    const targetDist = Math.hypot(tdx, tdz);

    // Tune the base ground steering: close into the attack band when ready,
    // then lunge slightly during the telegraph so the 8.5 m cone connects.
    if (st.mode === 'telegraph' || st.mode === 'cone') {
      enemy.prefDist = Math.min(st.basePrefDist, st.lungePrefDist);
    } else if (targetDist <= st.closeRange && targetDist > st.triggerRange) {
      enemy.prefDist = Math.min(st.basePrefDist, st.closePrefDist);
    } else {
      enemy.prefDist = st.basePrefDist;
    }

    const lock = st.mode === 'telegraph' || st.mode === 'cone' ? st.lockYaw : null;
    system._updateGroundEnemy(enemy, dt, playing, tx, ty, tz);
    if (lock !== null && Number.isFinite(lock)) {
      enemy.yaw = lock;
      if (enemy.root) enemy.root.rotation.y = lock;
    }

    if (st.mode === 'telegraph') {
      if (playing) {
        st.modeT += dt;
        if (st.modeT >= st.telegraphDur) _startCone(system, enemy, st);
      }
    } else if (st.mode === 'cone') {
      if (playing) {
        st.modeT += dt;
        if (st.modeT >= st.coneTime) {
          st.mode = 'idle';
          st.modeT = 0;
          st.cooldown = st.cooldownDur;
          st.lockYaw = null;
          enemy.prefDist = st.basePrefDist;
        }
      }
    } else if (st.mode === 'idle') {
      if (playing) {
        st.cooldown = Math.max(0, st.cooldown - dt);
        if (
          st.cooldown <= 0 &&
          enemy.alive &&
          !enemy.spawning &&
          system.game &&
          system.game.state === 'playing' &&
          targetDist <= st.triggerRange
        ) {
          const fwdX = -Math.sin(enemy.yaw);
          const fwdZ = -Math.cos(enemy.yaw);
          const dot = targetDist > 1e-4 ? (tdx * fwdX + tdz * fwdZ) / targetDist : 1;
          if (dot >= st.faceDot) _startTelegraph(system, enemy, st);
        }
      }
    }

    _updateAttackVisuals(enemy, st, system.time || 0);
  },

  onDeath(system, enemy, byPlayer, hitPos) {
    const st = enemy.expState;
    if (st) {
      st.mode = 'dead';
      st.modeT = 0;
      st.lockYaw = null;
      st.dead = true;
      _resetAttackVisuals(enemy, st);
    }
    const spec = enemy.spec || {};
    const maxActive = Math.max(1, Math.round(tune(spec, 'burnPatchMax')));
    _spawnOwnedBurnPatch(
      system,
      enemy,
      enemy.pos.x,
      enemy.pos.z,
      tune(spec, 'burnPatchRadius'),
      tune(spec, 'burnPatchTtl'),
      maxActive,
    );
    if (system.fx) {
      if (typeof system.fx.impactSparks === 'function') system.fx.impactSparks(enemy.pos, '#ff9a3a', 1.35);
      if (typeof system.fx.enemyLightPulse === 'function') system.fx.enemyLightPulse(enemy.pos, '#ff7a2a', 1.2, 0.22);
    }
    _igniteBarrelsArea(system, enemy.pos.x, enemy.pos.z, 3.0);
  },

  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!enemy || !hitPos || !enemy.pos) return 1;
    const spec = enemy.spec || {};
    const scale = spec.scale || 1.15;
    const yaw = enemy.yaw || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const dx = hitPos.x - enemy.pos.x;
    const dy = hitPos.y - enemy.pos.y;
    const dz = hitPos.z - enemy.pos.z;
    // World -> local (inverse root Y rotation, undo uniform root scale).
    const lx = (dx * cos - dz * sin) / scale;
    const ly = dy / scale;
    const lz = (dx * sin + dz * cos) / scale;
    if (lz < 0.05) return 1;
    // Twin rear canisters sit at local (x = +-0.285, y = -0.16, z = 0.47).
    const ax = 0.42;
    const ay = 0.45;
    const az = 0.42;
    const cx = lx < 0 ? -0.285 : 0.285;
    const ex = (lx - cx) / ax;
    const ey = (ly + 0.16) / ay;
    const ez = (lz - 0.47) / az;
    if (ex * ex + ey * ey + ez * ez <= 1) {
      return tune(spec, 'weakPointMult');
    }
    return 1;
  },

  onRemove(system, enemy) {
    const st = enemy && enemy.expState;
    if (!st || st.removed) return;
    st.removed = true;
    if (st.fan) st.fan.visible = false;
    if (st.coneMat) st.coneMat.opacity = 0;
    if (st.pilotMat) {
      st.pilotMat.dispose();
      st.pilotMat = null;
    }
    if (st.coneMat) {
      st.coneMat.dispose();
      st.coneMat = null;
    }
    // Shared system geometries (thrusterGeo) and system-managed materials are
    // left to EnemySystem._disposeEnemyVisual; global burn patches expire on
    // their own or are cleared by onReset.
    st.fan = null;
    st.pilot = null;
    st.eyeGlow = null;
    st.lockYaw = null;
  },

  onReset(system) {
    if (_patchRaf) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(_patchRaf);
      _patchRaf = 0;
    }
    _patchLastNow = 0;
    for (let i = 0; i < _activePatches.length; i++) _disposePatch(_activePatches[i]);
    _activePatches.length = 0;
    for (let i = 0; i < _patchPool.length; i++) _disposePatch(_patchPool[i]);
    _patchPool.length = 0;
    if (_patchOuterGeo) {
      _patchOuterGeo.dispose();
      _patchOuterGeo = null;
    }
    if (_patchInnerGeo) {
      _patchInnerGeo.dispose();
      _patchInnerGeo = null;
    }
  },
};
