// Vulture gunship plugin — armoured ducted-fan air T4 elite / mini-boss.
//
// Behaviour: orbit at stand-off range -> red lane telegraph (~1.2 s) -> fast
// strafing pass with chin-cannon burst -> peel off back to orbit/cooldown.
// Breaking the chin cannon weak point permanently disables strafing and sends
// the gunship into a slow, high stand-off withdrawal while still killable.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;

// Reused scratch vectors / state (no per-frame allocations in update).
const _UP = new THREE.Vector3(0, 1, 0);
const _Z_AXIS = new THREE.Vector3(0, 0, 1);
const _chinPos = new THREE.Vector3();
const _beamEnd = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _searchDir = new THREE.Vector3();
const _bounds = { xMin: -54, xMax: 54, zMin: 0, zMax: 0 };
const _orbitOut = { x: 0, z: 0 };

// Module-level state cleared by onReset.
const _module = {
  rigs: new Set(),
  cycles: 0,
  passes: 0,
  arc: { full: true, L: 0, U: Math.PI * 2 },
};
const _ARC_CANDIDATES = [-Math.PI / 2, 0, Math.PI, Math.PI / 2];
let _arcL = 0;
let _arcU = 0;

function createRig(system, enemy) {
  const group = new THREE.Group();
  group.name = 'vulture-rig';
  group.visible = false;

  const hotMat = new THREE.MeshBasicMaterial({
    color: 0xff2f26,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const softMat = new THREE.MeshBasicMaterial({
    color: 0xff3a28,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const beam = new THREE.Mesh(system.lineGeo, hotMat);
  beam.frustumCulled = false;
  const lane = new THREE.Mesh(system.unitBox, softMat);
  lane.frustumCulled = false;
  const ring = new THREE.Mesh(system.coilGeo, hotMat);
  ring.frustumCulled = false;
  const searchlight = new THREE.Mesh(system.thrusterGeo, softMat);
  searchlight.frustumCulled = false;

  group.add(beam, lane, ring, searchlight);
  system.group.add(group);

  const rig = {
    enemyId: enemy.id,
    group,
    beam,
    lane,
    ring,
    searchlight,
    hotMat,
    softMat,
    disposed: false,
  };
  _module.rigs.add(rig);
  return rig;
}

function disposeRig(rig) {
  if (!rig || rig.disposed) return;
  rig.disposed = true;
  if (rig.group && rig.group.parent) rig.group.parent.remove(rig.group);
  if (rig.hotMat) rig.hotMat.dispose();
  if (rig.softMat) rig.softMat.dispose();
  rig.hotMat = null;
  rig.softMat = null;
  rig.beam = null;
  rig.lane = null;
  rig.ring = null;
  rig.searchlight = null;
  _module.rigs.delete(rig);
}

function clearOwnedProjectiles(system, enemy) {
  const list = system && system.projectiles;
  if (!Array.isArray(list)) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if (p && p.source === enemy) {
      p.alive = false;
      if (p.group) p.group.visible = false;
      if (typeof system._disposeProjectile === 'function') system._disposeProjectile(p);
      list.splice(i, 1);
    }
  }
}

function cleanupOwned(system, enemy) {
  if (!enemy) return;
  if (enemy.vultureRig) {
    disposeRig(enemy.vultureRig);
    enemy.vultureRig = null;
  }
  enemy.vultureBurstLeft = 0;
  enemy.vultureShotT = 0;
  clearOwnedProjectiles(system, enemy);
}

function endRunVisuals(enemy) {
  if (enemy.vultureRig) enemy.vultureRig.group.visible = false;
  enemy.vultureBurstLeft = 0;
  enemy.vultureShotT = 0;
}

function arcFeasible(px, pz, R, a) {
  const ca = Math.cos(a) * R + px;
  const sa = Math.sin(a) * R + pz;
  const eps = 1e-6;
  return ca <= _bounds.xMax + eps && ca >= _bounds.xMin - eps && sa <= _bounds.zMax + eps && sa >= _bounds.zMin - eps;
}

function addArcConstraint(center, lo, hi, a0) {
  const TWO_PI = Math.PI * 2;
  const k = Math.round((a0 - center) / TWO_PI);
  let l = lo + TWO_PI * k;
  let h = hi + TWO_PI * k;
  while (a0 < l - 1e-9) {
    l -= TWO_PI;
    h -= TWO_PI;
  }
  while (a0 > h + 1e-9) {
    l += TWO_PI;
    h += TWO_PI;
  }
  if (l > _arcL) _arcL = l;
  if (h < _arcU) _arcU = h;
}

/** Feasible angular window [L, U] for a point at radius R around (px,pz) inside the air bounds. */
function computeOrbitArc(px, pz, R) {
  const A = (_bounds.xMax - px) / R; // cos(a) <= A
  const B = (_bounds.xMin - px) / R; // cos(a) >= B
  const C = (_bounds.zMax - pz) / R; // sin(a) <= C
  const D = (_bounds.zMin - pz) / R; // sin(a) >= D
  const arc = _module.arc;
  let a0 = null;
  for (let i = 0; i < _ARC_CANDIDATES.length; i++) {
    if (arcFeasible(px, pz, R, _ARC_CANDIDATES[i])) {
      a0 = _ARC_CANDIDATES[i];
      break;
    }
  }
  if (a0 === null) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (arcFeasible(px, pz, R, a)) {
        a0 = a;
        break;
      }
    }
  }
  if (a0 === null) {
    arc.full = false;
    arc.L = 0;
    arc.U = 0;
    return arc;
  }
  if (!(A < 1 || B > -1 || C < 1 || D > -1)) {
    arc.full = true;
    arc.L = 0;
    arc.U = Math.PI * 2;
    return arc;
  }
  _arcL = -Infinity;
  _arcU = Infinity;
  if (A < 1) {
    const ac = Math.acos(clamp(A, -1, 1));
    addArcConstraint(Math.PI, ac, Math.PI * 2 - ac, a0);
  }
  if (B > -1) {
    const ac = Math.acos(clamp(B, -1, 1));
    addArcConstraint(0, -ac, ac, a0);
  }
  if (C < 1) {
    const as = Math.asin(clamp(C, -1, 1));
    addArcConstraint(1.5 * Math.PI, Math.PI - as, Math.PI * 2 + as, a0);
  }
  if (D > -1) {
    const as = Math.asin(clamp(D, -1, 1));
    addArcConstraint(0.5 * Math.PI, as, Math.PI - as, a0);
  }
  let L = _arcL;
  let U = _arcU;
  if (U < L) {
    const m = (L + U) * 0.5;
    L = m;
    U = m;
  }
  if (U - L >= Math.PI * 2 - 1e-3) {
    arc.full = true;
    arc.L = 0;
    arc.U = Math.PI * 2;
  } else {
    arc.full = false;
    arc.L = L;
    arc.U = U;
  }
  return arc;
}

/**
 * Point on (or folded into) the radius-R ring around (px,pz) clipped to the air
 * bounds. When the player is near an arena edge the orbit phase reflects along
 * the feasible arc so the gunship keeps its stand-off distance and never
 * collapses onto the target or leaves the corridor.
 */
function orbitPoint(px, pz, R, phase, out) {
  const arc = computeOrbitArc(px, pz, R);
  let ang = phase;
  if (!arc.full) {
    const len = Math.max(1e-4, arc.U - arc.L);
    const period = len * 2;
    let t = (phase - arc.L) % period;
    if (t < 0) t += period;
    ang = t <= len ? arc.L + t : arc.U - (t - len);
  }
  out.x = clamp(px + Math.cos(ang) * R, _bounds.xMin, _bounds.xMax);
  out.z = clamp(pz + Math.sin(ang) * R, _bounds.zMin, _bounds.zMax);
  return out;
}

function faceYaw(e, targetYaw, dt, rate) {
  let dy = targetYaw - e.yaw;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  e.yaw += dy * (1 - Math.exp(-rate * dt));
}

function faceTarget(e, tx, tz, dt, rate) {
  faceYaw(e, Math.atan2(-(tx - e.pos.x), -(tz - e.pos.z)), dt, rate);
}

function markChinBroken(system, e) {
  if (e.chinBroken) return;
  e.chinBroken = true;
  e.cannonBroken = true;
  const mat = e.vultureCannonMat;
  if (mat) {
    mat.color.setHex(0x1c1e21);
    mat.metalness = 0.15;
    mat.roughness = 0.9;
    mat.emissiveIntensity = 0;
  }
  if (e.vultureRig) e.vultureRig.group.visible = false;
  e.vultureBurstLeft = 0;
  e.vultureShotT = 0;
  e.vultureState = 'withdraw';
  e.vultureStateT = 0;
  e.vultureSmokeT = 0.1;
}

function abortToOrbit(e, cooldown) {
  endRunVisuals(e);
  e.vultureState = 'orbit';
  e.vultureStateT = 0;
  if (cooldown > 0) e.vultureCooldown = Math.max(e.vultureCooldown || 0, cooldown);
}

function startTelegraph(system, e) {
  const spec = e.spec;
  e.vultureState = 'telegraph';
  e.vultureStateT = 0;
  e.vultureTelegraphDur = spec.telegraphTime ?? 1.2;
  e.vultureBurstLeft = 0;
  e.vultureShotT = 0;
  e.vultureCycles = (e.vultureCycles || 0) + 1;
  _module.cycles++;
  if (e.vultureRig) e.vultureRig.group.visible = true;
  if (system.audio && system.audio.enemyAlert) system.audio.enemyAlert(true);
}

function startStrafe(system, e, tx, ty, tz) {
  const spec = e.spec;
  let dx = tx - e.pos.x;
  let dz = tz - e.pos.z;
  let lenH = Math.hypot(dx, dz);
  if (lenH < 0.01) {
    dx = -Math.sin(e.yaw);
    dz = -Math.cos(e.yaw);
    lenH = 1;
  }
  dx /= lenH;
  dz /= lenH;
  e.vultureLaneDirX = dx;
  e.vultureLaneDirZ = dz;

  const world = system.world;
  const beyond = spec.strafePassBeyond ?? 18;
  const passX = clamp(tx + dx * beyond, -56, 56);
  const passZ = clamp(tz + dz * beyond, world.zMin + 6, world.zMax - 6);
  const passY = clamp(e.pos.y, 10, 15);
  const passDist = Math.hypot(passX - e.pos.x, passY - e.pos.y, passZ - e.pos.z) || 1;
  const strafeSpeed = spec.strafeSpeed ?? 23;
  const dur = clamp(passDist / strafeSpeed, spec.strafeDurationMin ?? 1.6, spec.strafeDurationMax ?? 2.0);
  e.vulturePassEndX = passX;
  e.vulturePassEndY = passY;
  e.vulturePassEndZ = passZ;
  e.vultureStrafeDur = dur;
  e.vultureStrafeSpeed = passDist / dur;
  const burstMin = spec.strafeBurstMin ?? 7;
  const burstMax = spec.strafeBurstMax ?? 9;
  e.vultureBurstLeft = clamp(Math.round(system._rr(burstMin, burstMax)), burstMin, burstMax);
  e.vultureShotGap = Math.max(0.13, (dur - 0.3) / Math.max(1, e.vultureBurstLeft - 1));
  e.vultureShotT = 0.14;
  e.vultureState = 'strafe';
  e.vultureStateT = 0;
  e.vulturePasses = (e.vulturePasses || 0) + 1;
  _module.passes++;
  if (e.vultureRig) e.vultureRig.group.visible = true;
}

function updateRig(system, e, mode, tx, ty, tz) {
  const rig = e.vultureRig;
  if (!rig || rig.disposed) return;
  rig.group.visible = true;
  const world = system.world;
  const time = system.time;
  const gy = world.groundHeightAt(tx, tz);
  const pulse = 0.5 + 0.5 * Math.sin(time * 10 + e.phase);

  _beamEnd.set(tx, gy + 0.12, tz);
  const wp = e.vultureChinWp;
  if (wp) system._weakPointWorldPos(e, wp, _chinPos);
  else _chinPos.copy(e.pos);

  // Painted beam from the chin cannon/searchlight to the target marker.
  _beamDir.copy(_beamEnd).sub(_chinPos);
  const beamLen = _beamDir.length() || 0.001;
  _beamDir.multiplyScalar(1 / beamLen);
  const thick = 0.07 + pulse * 0.06;
  rig.beam.position.copy(_chinPos).add(_beamEnd).multiplyScalar(0.5);
  rig.beam.quaternion.setFromUnitVectors(_UP, _beamDir);
  rig.beam.scale.set(thick, beamLen, thick);

  // Red searchlight cone washing the target area.
  _searchDir.copy(_chinPos).sub(_beamEnd);
  const searchLen = _searchDir.length() || 0.001;
  _searchDir.multiplyScalar(1 / searchLen);
  rig.searchlight.position.copy(_beamMid.copy(_chinPos).add(_beamEnd).multiplyScalar(0.5));
  rig.searchlight.quaternion.setFromUnitVectors(_Z_AXIS, _searchDir);
  rig.searchlight.scale.set(3.4, 3.4, searchLen / 1.2);

  // Ground target ring.
  rig.ring.position.set(tx, gy + 0.14, tz);
  const ringScale = 6.0 + pulse * 1.2;
  rig.ring.scale.setScalar(ringScale);

  // Painted attack lane strip through/across the target area.
  let ldx;
  let ldz;
  if (mode === 'strafe') {
    ldx = e.vultureLaneDirX;
    ldz = e.vultureLaneDirZ;
  } else {
    ldx = tx - e.pos.x;
    ldz = tz - e.pos.z;
    const l = Math.hypot(ldx, ldz) || 1;
    ldx /= l;
    ldz /= l;
  }
  rig.lane.position.set(tx + ldx * 2.0, gy + 0.1, tz + ldz * 2.0);
  rig.lane.rotation.set(0, Math.atan2(ldx, ldz), 0);
  rig.lane.scale.set(3.0, 0.05, 32.0);

  rig.hotMat.opacity = 0.55 + pulse * 0.3;
  rig.softMat.opacity = 0.24 + pulse * 0.12;
}

function updateVisuals(system, e, dt) {
  const time = system.time;
  e.flash = Math.max(0, e.flash - dt * 5.5);
  e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
  const pulse = 0.5 + 0.5 * Math.sin(time * 6 + e.phase);

  if (e.accentMat) e.accentMat.emissiveIntensity = 0.24 + e.flash * 2.2;
  if (e.eyeMat) e.eyeMat.emissiveIntensity = e.chinBroken ? 1.1 + pulse * 0.6 : 3.2 + e.fireFlash * 9 + pulse * 0.5;
  if (e.eyeGlow) {
    e.eyeGlow.material.opacity = e.chinBroken ? 0.28 : 0.66 + pulse * 0.26 + e.flash * 0.2;
    e.eyeGlow.scale.setScalar(e.chinBroken ? 0.78 : 1.0 + pulse * 0.3 + e.fireFlash * 0.2);
  }
  if (e.engineGlow) {
    e.engineGlow.material.opacity = 0.32 + Math.sin(time * 9 + e.phase) * 0.08 + pulse * 0.14 + e.flash * 0.25;
    e.engineGlow.scale.setScalar(1.1 + pulse * 0.16);
  }
  if (e.muzzleGlow) {
    e.muzzleGlow.material.opacity = 0.12 + e.fireFlash * 0.82;
    e.muzzleGlow.scale.setScalar(0.92 + e.fireFlash * 0.9);
  }
  if (e.thrusterMat) e.thrusterMat.opacity = 0.62 + Math.sin(time * 11 + e.phase) * 0.1;
  if (e.vultureLens) {
    const painting = e.vultureState === 'telegraph' || e.vultureState === 'strafe';
    e.vultureLens.scale.setScalar(painting ? 1.18 + pulse * 0.22 : 1.0);
  }
  if (e.rotors) {
    for (let r = 0; r < e.rotors.length; r++) {
      e.rotors[r].rotation.y += dt * (r % 2 === 0 ? 40 : -37);
    }
  }
  if (e.tilt) {
    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    const k = 1 - Math.exp(-6 * dt);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.04, -0.32, 0.32) - e.tilt.rotation.x) * k;
    e.tilt.rotation.z += (clamp(fxSide * 0.045, -0.32, 0.32) - e.tilt.rotation.z) * k;
    e.tilt.position.y = Math.sin(time * 2.2 + e.phase) * 0.14;
  }
  if (e.root) {
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;
  }
}

/* ------------------------------------------------------------------------- */
/* Mesh: armoured ducted-fan gunship with chin cannon, searchlight, pods.     */
/* 44 procedural primitives (boxes/cyls/small spheres/sprites).              */
/* ------------------------------------------------------------------------- */
function buildMesh(system, typeId) {
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd94b2a,
    roughness: 0.5,
    metalness: 0.35,
    emissive: 0xff5a2a,
    emissiveIntensity: 0.24,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x2a0800,
    emissive: 0xff5a3a,
    emissiveIntensity: 3.3,
    roughness: 0.28,
  });
  const cannonMat = new THREE.MeshStandardMaterial({
    color: 0x3a4047,
    roughness: 0.42,
    metalness: 0.68,
    emissive: 0xff5a2a,
    emissiveIntensity: 0.16,
  });
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0xff9a4a,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const { body, dark, steel, armor, rotor: rotorMat } = system.mats;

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

  // ---- armoured fuselage ------------------------------------------------
  add(tilt, body, 0.98, 0.5, 2.35, 0, 0, 0.05);
  add(tilt, dark, 0.82, 0.18, 1.95, 0, -0.3, 0.08);
  add(tilt, armor, 0.66, 0.2, 1.55, 0, 0.32, 0.15);
  add(tilt, armor, 0.68, 0.36, 0.8, 0, -0.04, -1.12);
  add(tilt, accentMat, 1.02, 0.12, 0.24, 0, 0.1, -0.85);
  for (const sx of [-1, 1]) {
    add(tilt, armor, 0.12, 0.36, 1.3, sx * 0.52, 0.02, 0.12);
    add(tilt, accentMat, 0.08, 0.12, 0.75, sx * 0.6, 0.12, 0.0);
  }
  add(tilt, body, 0.55, 0.3, 0.9, 0, 0.08, 1.35);
  add(tilt, accentMat, 0.1, 0.66, 0.62, 0, 0.52, 1.5, -0.22, 0, 0);
  add(tilt, armor, 0.62, 0.08, 0.35, -0.42, 0.16, 1.55);
  add(tilt, armor, 0.62, 0.08, 0.35, 0.42, 0.16, 1.55);

  // ---- cockpit sensor eye + glow ---------------------------------------
  add(tilt, dark, 0.42, 0.18, 0.56, 0, 0.4, -0.68);
  const eye = new THREE.Mesh(system.eyeGeo, eyeMat);
  eye.scale.set(1.15, 1.05, 1.0);
  eye.position.set(0, 0.38, -0.98);
  tilt.add(eye);
  const eyeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xff9a4a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      fog: false,
    }),
  );
  eyeGlow.scale.setScalar(0.9);
  eyeGlow.position.set(0, 0.38, -1.06);
  tilt.add(eyeGlow);
  add(tilt, eyeMat, 0.05, 0.03, 1.1, 0, -0.41, 0.2);

  // ---- twin ducted lift fans -------------------------------------------
  const rotors = [];
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(system.coilGeo, steel);
    ring.scale.setScalar(2.0);
    ring.position.set(sx * 0.98, 0.06, 0.18);
    tilt.add(ring);
    add(tilt, armor, 0.52, 0.12, 0.24, sx * 0.56, 0.02, 0.18);
    const rotor = new THREE.Group();
    rotor.position.set(sx * 0.98, 0.06, 0.18);
    const b1 = new THREE.Mesh(system.unitBox, rotorMat);
    b1.scale.set(0.86, 0.035, 0.13);
    const b2 = new THREE.Mesh(system.unitBox, rotorMat);
    b2.scale.set(0.13, 0.035, 0.86);
    const hub = new THREE.Mesh(system.unitBox, steel);
    hub.scale.set(0.16, 0.08, 0.16);
    rotor.add(b1, b2, hub);
    tilt.add(rotor);
    rotors.push(rotor);
  }

  // ---- twin rear engine pods + exhaust cones ----------------------------
  const thrusters = [];
  for (const sx of [-1, 1]) {
    addCyl(tilt, dark, 0.25, 1.05, sx * 0.68, 0.12, 1.05);
    addCyl(tilt, steel, 0.28, 0.16, sx * 0.68, 0.12, 0.54);
    add(tilt, accentMat, 0.5, 0.1, 0.2, sx * 0.68, 0.27, 1.05);
    const thruster = new THREE.Mesh(system.thrusterGeo, thrusterMat);
    thruster.position.set(sx * 0.68, 0.12, 2.02);
    thruster.scale.set(0.42, 0.42, 0.9);
    tilt.add(thruster);
    thrusters.push(thruster);
  }
  const engineGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xffa24a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    }),
  );
  engineGlow.scale.setScalar(1.8);
  engineGlow.position.set(0, 0.14, 1.75);
  tilt.add(engineGlow);

  // ---- chin cannon (boss weak point) -----------------------------------
  add(tilt, cannonMat, 0.34, 0.26, 0.46, 0, -0.52, -1.18);
  const barrel = new THREE.Mesh(system.cannonGeo, cannonMat);
  barrel.scale.set(1.4, 1.4, 1.5);
  barrel.position.set(0, -0.6, -1.68);
  barrel.castShadow = true;
  tilt.add(barrel);
  add(tilt, cannonMat, 0.34, 0.08, 0.34, 0, -0.66, -1.28);
  const muzzleGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xffc46a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      fog: false,
    }),
  );
  muzzleGlow.scale.setScalar(0.95);
  muzzleGlow.position.set(0, -0.6, -2.16);
  tilt.add(muzzleGlow);

  // ---- searchlight housing + lens --------------------------------------
  add(tilt, dark, 0.2, 0.2, 0.26, 0.32, -0.42, -1.0);
  const searchlightLens = new THREE.Mesh(system.eyeGeo, eyeMat);
  searchlightLens.scale.set(1.0, 1.0, 0.85);
  searchlightLens.position.set(0.32, -0.42, -1.16);
  tilt.add(searchlightLens);

  // ---- landing skids ----------------------------------------------------
  add(tilt, steel, 0.06, 0.08, 1.1, -0.36, -0.62, 0.15);
  add(tilt, steel, 0.06, 0.08, 1.1, 0.36, -0.62, 0.15);

  return {
    root,
    tilt,
    accentMat,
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
    cannonMat,
    searchlightLens,
  };
}

export default {
  id: 'vulture',

  buildMesh,

  init(system, enemy) {
    const e = enemy;
    const spec = e.spec;
    e.vultureState = 'orbit';
    e.vultureStateT = 0;
    // Start the orbit at the ship's current bearing so it never cuts across the target.
    const player = system.player;
    if (player && player.pos && e.orbitSpeed) {
      const bearing = Math.atan2(e.pos.z - player.pos.z, e.pos.x - player.pos.x);
      e.orbitAngle = bearing - system.time * e.orbitDir * e.orbitSpeed;
    }
    e.vultureCooldown = system._rr(spec.strafeCooldownMin ?? 2.4, spec.strafeCooldownMax ?? 3.2);
    e.vultureTelegraphDur = spec.telegraphTime ?? 1.2;
    e.vultureStrafeDur = 1.8;
    e.vultureStrafeSpeed = spec.strafeSpeed ?? 23;
    e.vulturePassEndX = e.pos.x;
    e.vulturePassEndY = e.pos.y;
    e.vulturePassEndZ = e.pos.z;
    e.vultureLaneDirX = 0;
    e.vultureLaneDirZ = -1;
    e.vultureBurstLeft = 0;
    e.vultureShotT = 0;
    e.vultureShotGap = 0.2;
    e.vultureFired = 0;
    e.vulturePasses = 0;
    e.vultureCycles = 0;
    e.vultureSmokeT = 0.4;
    e.chinBroken = false;
    e.cannonBroken = false;
    e.vultureChinWp = e.boss ? e.boss.weakPoints.find((w) => w.id === 'chinCannon') || null : null;
    e.vultureCannonMat = e.visual ? e.visual.cannonMat || null : null;
    e.vultureLens = e.visual ? e.visual.searchlightLens || null : null;
    e.vultureRig = createRig(system, e);
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    const e = enemy;
    const spec = e.spec;
    system._updateBossState(e, dt, playing);

    if (!e.chinBroken && e.vultureChinWp && e.vultureChinWp.broken) markChinBroken(system, e);
    const staggered = !!(e.boss && e.boss.staggered);

    // Abort any active lane/pass when staggered, broken, or leaving play.
    if (e.vultureState === 'telegraph' || e.vultureState === 'strafe') {
      if (e.chinBroken) {
        e.vultureState = 'withdraw';
        e.vultureStateT = 0;
        endRunVisuals(e);
      } else if (staggered) {
        abortToOrbit(e, 1.2);
      } else if (!playing) {
        abortToOrbit(e, 0.8);
      }
    }

    const world = system.world;
    const zLo = world.zMin + 4;
    const zHi = world.zMax - 4;
    _bounds.zMin = zLo + 2;
    _bounds.zMax = zHi - 0.5;

    e.vultureStateT = (e.vultureStateT || 0) + dt;

    if (e.vultureState === 'orbit') {
      const orbitR = clamp(e.prefDist, spec.orbitRadiusMin ?? 24, spec.orbitRadiusMax ?? 30);
      const phase = e.orbitAngle + system.time * e.orbitDir * e.orbitSpeed;
      orbitPoint(tx, tz, orbitR, phase, _orbitOut);
      const alt = clamp((spec.hover ?? 12.5) + Math.sin(system.time * 1.3 + e.phase) * 1.4, 10, 16);
      const ddx = _orbitOut.x - e.pos.x;
      const ddy = alt - e.pos.y;
      const ddz = _orbitOut.z - e.pos.z;
      const distT = Math.hypot(ddx, ddy, ddz);
      const distP = Math.hypot(e.pos.x - tx, e.pos.z - tz);
      const slow = staggered ? 0.18 : 1;
      // Recover to stand-off range briskly after a close boundary pass.
      const recover = !staggered && distP < orbitR * 0.8 ? 1.5 : 1;
      const spd = (spec.speed || 6.4) * slow * recover * Math.min(1, distT / 3.5 + 0.18) * (playing ? 1 : 1.25);
      system._airMove(e, _orbitOut.x, alt, _orbitOut.z, spd, spec.accel || 5, dt, 60, 8, 20, zLo, zHi);
      faceTarget(e, tx, tz, dt, 5.0);

      if (playing && !staggered && !e.chinBroken) {
        e.vultureCooldown -= dt;
        if (e.vultureCooldown <= 0) {
          if (distP >= 4 && distP <= 72) startTelegraph(system, e);
          else e.vultureCooldown = 0.25;
        }
      }
    } else if (e.vultureState === 'telegraph') {
      system._airMove(e, e.pos.x, e.pos.y, e.pos.z, 0, (spec.accel || 5) * 1.4, dt, 60, 8, 20, zLo, zHi);
      faceTarget(e, tx, tz, dt, 5.5);
      updateRig(system, e, 'telegraph', tx, ty, tz);
      if (e.vultureStateT >= (e.vultureTelegraphDur || 1.2)) startStrafe(system, e, tx, ty, tz);
    } else if (e.vultureState === 'strafe') {
      system._airMove(
        e,
        e.vulturePassEndX,
        e.vulturePassEndY,
        e.vulturePassEndZ,
        e.vultureStrafeSpeed,
        11,
        dt,
        60,
        8,
        20,
        zLo,
        zHi,
        e.vultureStrafeSpeed * 1.2,
      );
      faceYaw(e, Math.atan2(-e.vultureLaneDirX, -e.vultureLaneDirZ), dt, 9);
      if (e.vultureBurstLeft > 0) {
        e.vultureShotT -= dt;
        let guard = 0;
        while (e.vultureShotT <= 0 && e.vultureBurstLeft > 0 && guard++ < 3) {
          system._fire(e);
          e.vultureBurstLeft--;
          e.vultureFired = (e.vultureFired || 0) + 1;
          e.vultureShotT += e.vultureShotGap;
        }
      }
      updateRig(system, e, 'strafe', tx, ty, tz);
      if (e.vultureStateT >= e.vultureStrafeDur) {
        endRunVisuals(e);
        e.vultureState = 'orbit';
        e.vultureStateT = 0;
        e.vultureCooldown = system._rr(spec.strafeCooldownMin ?? 2.4, spec.strafeCooldownMax ?? 3.2);
      }
    } else {
      // Withdrawal: chin cannon broken — slow, high stand-off, no attacks.
      e.vultureState = 'withdraw';
      const R = spec.withdrawRadius ?? 36;
      const bearing = Math.atan2(e.pos.z - tz, e.pos.x - tx);
      orbitPoint(tx, tz, R, bearing, _orbitOut);
      const alt = spec.withdrawAltitude ?? 19.2;
      const ddx = _orbitOut.x - e.pos.x;
      const ddy = alt - e.pos.y;
      const ddz = _orbitOut.z - e.pos.z;
      const distT = Math.hypot(ddx, ddy, ddz);
      const slow = staggered ? 0.25 : 1;
      const spd = (spec.speed || 6.4) * (spec.withdrawSpeedMult ?? 0.5) * slow * Math.min(1, distT / 4 + 0.12);
      system._airMove(e, _orbitOut.x, alt, _orbitOut.z, spd, spec.accel || 5, dt, 60, 8, 20, zLo, zHi);
      faceTarget(e, tx, tz, dt, staggered ? 1.1 : 2.2);
      if (playing) {
        e.vultureSmokeT -= dt;
        if (e.vultureSmokeT <= 0) {
          e.vultureSmokeT = 0.55;
          const wp = e.vultureChinWp;
          if (wp) system._weakPointWorldPos(e, wp, _chinPos);
          else _chinPos.copy(e.pos);
          if (system.fx) {
            if (system.fx.impactSparks) system.fx.impactSparks(_chinPos, '#ffb04a', 0.9);
            if (system.fx.dustPuff) system.fx.dustPuff(_chinPos, 0.6);
          }
        }
      }
    }

    updateVisuals(system, e, dt);
  },

  onWeakPointBreak(system, enemy, wp) {
    if (wp && wp.id === 'chinCannon') markChinBroken(system, enemy);
  },

  onDeath(system, enemy) {
    cleanupOwned(system, enemy);
    enemy.vultureState = 'dead';
  },

  onRemove(system, enemy) {
    if (!enemy) return;
    cleanupOwned(system, enemy);
    const mat = enemy.vultureCannonMat;
    if (mat) {
      mat.dispose();
      enemy.vultureCannonMat = null;
    }
    if (enemy.visual && enemy.visual.cannonMat) enemy.visual.cannonMat = null;
    enemy.vultureChinWp = null;
    enemy.vultureLens = null;
    enemy.vultureRig = null;
    enemy.vultureState = 'removed';
  },

  onReset() {
    for (const rig of Array.from(_module.rigs)) disposeRig(rig);
    _module.rigs.clear();
    _module.cycles = 0;
    _module.passes = 0;
    _module.arc.full = true;
    _module.arc.L = 0;
    _module.arc.U = Math.PI * 2;
    _arcL = 0;
    _arcU = 0;
  },
};
