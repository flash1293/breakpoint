// Expansion enemy plugin — WATCHER: air T3 off-map strike spotter.
// Wide-wing spotter drone marks a ground target for ~1.5 s, then commits a
// staggered 3-shell mortar cluster around the locked point. Ring meshes are
// pooled at module level so no geometry is allocated per frame or per strike.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

// Lens sits at this local offset on the mesh (forward is -Z, root is scaled).
const LENS_FORWARD = 0.66;
const LENS_HEIGHT = -0.02;
const LENS_HIT_RADIUS = 0.46;
const MAX_RING_POOL = 12;
const TRACK_RING_RADIUS = 1.55;
const RING_RELEASE_MIN = 0.38;

let ringGeo = null;
const ringPool = [];
const activeRings = new Set();
const _markerPos = { x: 0, y: 0, z: 0 };
const _fxPos = new THREE.Vector3();

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function getRingGeo() {
  if (!ringGeo) {
    ringGeo = new THREE.RingGeometry(0.84, 1.0, 40);
    ringGeo.rotateX(-Math.PI / 2);
  }
  return ringGeo;
}

function acquireRing(system, color) {
  let entry = ringPool.pop();
  if (!entry) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(getRingGeo(), mat);
    mesh.name = 'watcher-ring';
    mesh.userData.watcherRing = true;
    mesh.renderOrder = 4;
    entry = { mesh, mat, phaseOffset: 0, inUse: false };
  }
  entry.inUse = true;
  entry.mat.color.setHex(color);
  entry.mat.opacity = 0.7;
  entry.phaseOffset = (entry.phaseOffset + 1.73) % (Math.PI * 2);
  entry.mesh.visible = true;
  entry.mesh.position.set(0, 0, 0);
  entry.mesh.rotation.set(0, 0, 0);
  entry.mesh.scale.set(1, 1, 1);
  system.group.add(entry.mesh);
  activeRings.add(entry);
  return entry;
}

function releaseRing(system, entry) {
  if (!entry || !entry.inUse) return;
  entry.inUse = false;
  activeRings.delete(entry);
  entry.mesh.visible = false;
  if (entry.mesh.parent) entry.mesh.parent.remove(entry.mesh);
  if (ringPool.length < MAX_RING_POOL) {
    ringPool.push(entry);
  } else if (entry.mat) {
    entry.mat.dispose();
  }
}

function releaseStateRings(system, state) {
  if (!state) return 0;
  let released = 0;
  if (state.marker) {
    releaseRing(system, state.marker);
    state.marker = null;
    released++;
  }
  if (state.impacts) {
    for (let i = 0; i < state.impacts.length; i++) {
      const imp = state.impacts[i];
      if (imp && imp.ring) {
        releaseRing(system, imp.ring);
        imp.ring = null;
        released++;
      }
    }
  }
  return released;
}

function resolveGroundPoint(system, x, z) {
  const world = system.world;
  const cx = clamp(x, -62, 62);
  const cz = clamp(z, world.zMin + 3, world.zMax - 3);
  if (!world.isLoadedAt(cx, cz)) return null;
  return { x: cx, z: cz, gy: world.groundHeightAt(cx, cz) };
}

function resolveMarkerPos(system, enemy, tx, tz, state) {
  const world = system.world;
  const player = system.player;
  let x = Number.isFinite(tx) ? tx : player.pos.x;
  let z = Number.isFinite(tz) ? tz : player.pos.z;
  x = clamp(x, -62, 62);
  z = clamp(z, world.zMin + 3, world.zMax - 3);
  if (!world.isLoadedAt(x, z)) {
    const px = clamp(player.pos.x, -62, 62);
    const pz = clamp(player.pos.z, world.zMin + 3, world.zMax - 3);
    if (world.isLoadedAt(px, pz)) {
      x = px;
      z = pz;
    } else if (Number.isFinite(state.markerX) && Number.isFinite(state.markerZ)) {
      x = state.markerX;
      z = state.markerZ;
    } else {
      x = 0;
    }
  }
  _markerPos.x = x;
  _markerPos.y = world.groundHeightAt(x, z) + 0.07;
  _markerPos.z = z;
  return _markerPos;
}

function animateMarker(entry, time, enemy) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 7.5 + (enemy.phase || 0));
  const s = TRACK_RING_RADIUS * (0.86 + 0.16 * pulse);
  entry.mesh.scale.set(s, 1, s);
  entry.mesh.rotation.y = time * 1.1;
  entry.mat.opacity = 0.55 + 0.35 * pulse;
}

function animateWarningRing(entry, radius, k, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 17 + entry.phaseOffset);
  const shrink = 1 - (1 - RING_RELEASE_MIN) * k;
  const s = radius * shrink * (0.96 + 0.06 * pulse);
  entry.mesh.scale.set(s, 1, s);
  entry.mat.opacity = Math.min(0.95, 0.34 + 0.36 * k + 0.28 * pulse * (0.4 + 0.6 * k));
}

function beginLock(system, enemy, tx, tz) {
  const state = enemy.watcher;
  const spec = enemy.spec || {};
  state.phase = 'lock';
  state.lockT = 0;
  state.lockDur = spec.lockTime ?? 1.5;
  state.timer = system._rr(state.intervalMin, state.intervalMax);
  const p = resolveMarkerPos(system, enemy, tx, tz, state);
  state.markerX = p.x;
  state.markerY = p.y;
  state.markerZ = p.z;
  state.marker = acquireRing(system, spec.projectileColor ?? 0xff5a4a);
  state.marker.mesh.position.set(p.x, p.y, p.z);
  animateMarker(state.marker, system.time, enemy);
  if (system.audio && system.audio.enemyAlert) system.audio.enemyAlert(false);
}

function commitStrike(system, enemy) {
  const state = enemy.watcher;
  const spec = enemy.spec || {};
  const world = system.world;
  if (state.marker) {
    releaseRing(system, state.marker);
    state.marker = null;
  }

  const cx = state.markerX;
  const cz = state.markerZ;
  const centerGy = world.groundHeightAt(cx, cz);
  const centerColor = spec.projectileColor ?? 0xff5a4a;
  const offsetColor = 0xff8a3a;
  const baseAngle = (enemy.phase || 0) + (enemy.id || 0) * 0.9;
  const offDefs = [
    { angle: baseAngle, radius: 2.75 },
    { angle: baseAngle + 2.35, radius: 3.05 },
  ];

  const points = [{ x: cx, gy: centerGy, z: cz, color: centerColor }];
  for (let i = 0; i < offDefs.length; i++) {
    const def = offDefs[i];
    let pt = null;
    for (let attempt = 0; attempt < 2 && !pt; attempt++) {
      const ang = def.angle + attempt * Math.PI;
      pt = resolveGroundPoint(system, cx + Math.cos(ang) * def.radius, cz + Math.sin(ang) * def.radius);
    }
    if (!pt) pt = { x: cx, z: cz, gy: centerGy };
    points.push({ x: pt.x, gy: pt.gy, z: pt.z, color: offsetColor });
  }

  state.impacts = [];
  state.strikeT = 0;
  state.phase = 'strike';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const delay = i * state.stagger;
    const ring = acquireRing(system, p.color);
    ring.mesh.position.set(p.x, p.gy + 0.07, p.z);
    ring.mesh.scale.set(state.radius, 1, state.radius);
    state.impacts.push({
      x: p.x,
      gy: p.gy,
      z: p.z,
      delay,
      warnDur: state.warningTime,
      detonateAt: state.warningTime + delay,
      ring,
      done: false,
    });
  }
  enemy.fireFlash = 1;
  if (system.audio) {
    if (system.audio.artilleryFire) system.audio.artilleryFire();
    else if (system.audio.enemyShot) system.audio.enemyShot(true);
  }
}

function fireImpact(system, enemy, imp) {
  const state = enemy.watcher;
  const spec = enemy.spec || {};
  state.explosionCount++;
  const game = system.game;
  if (!game || game.state !== 'playing') return;
  if (typeof game.enemyExplode === 'function') {
    game.enemyExplode(new THREE.Vector3(imp.x, imp.gy, imp.z), {
      radius: state.radius,
      blockDamage: state.blockDamage,
      playerDamage: state.playerDamage,
      color: spec.projectileColor,
    });
  }
  if (typeof system._damageDeployablesArea === 'function') {
    _fxPos.set(imp.x, imp.gy + 0.2, imp.z);
    system._damageDeployablesArea(_fxPos, state.radius, state.playerDamage, enemy);
  }
  const fx = system.fx;
  if (fx) {
    if (fx.impactSparks) {
      _fxPos.set(imp.x, imp.gy + 0.25, imp.z);
      fx.impactSparks(_fxPos, '#ff9a55', 1.5);
    }
    if (fx.enemyLightPulse) {
      _fxPos.set(imp.x, imp.gy + 0.3, imp.z);
      fx.enemyLightPulse(_fxPos, '#ff6a3a', 1.6, 0.22);
    }
  }
  const audio = system.audio;
  if (audio && audio.mineExplode) {
    const d = system.player ? Math.hypot(system.player.pos.x - imp.x, system.player.pos.z - imp.z) : 0;
    audio.mineExplode(d, 0.9);
  }
}

function buildMesh(system, typeId) {
  const spec = (ENEMIES.types && ENEMIES.types[typeId]) || {};
  const root = new THREE.Group();
  root.scale.setScalar(spec.scale || 1.35);

  const accentBase = new THREE.MeshStandardMaterial({
    color: 0x8f2f22,
    roughness: 0.42,
    metalness: 0.48,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x2a0503,
    emissive: 0xff3326,
    emissiveIntensity: 3.8,
    roughness: 0.24,
  });
  const { body, dark, steel, rotor: rotorMat } = system.mats;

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
  const addCyl = (parent, mat, r, len, x, y, z) => {
    const m = new THREE.Mesh(system.cylGeo, mat);
    m.scale.set(r, r, len);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // ---- WATCHER: wide-wing spotter drone (forward is -Z) ----------------
  add(tilt, body, 0.74, 0.28, 1.04, 0, 0.06, 0.06);
  add(tilt, dark, 0.58, 0.18, 0.9, 0, -0.12, 0.08);
  add(tilt, accentBase, 0.3, 0.1, 0.72, 0, 0.23, 0.08);
  add(tilt, accentBase, 0.42, 0.12, 0.2, 0, 0.1, -0.48);
  add(tilt, dark, 0.34, 0.2, 0.08, 0, 0.02, -0.56);
  addCyl(tilt, dark, 0.19, 0.24, 0, LENS_HEIGHT, -0.5);

  const lens = new THREE.Mesh(system.eyeGeo, eyeMat);
  lens.scale.set(1.35, 1.35, 0.9);
  lens.position.set(0, LENS_HEIGHT, -LENS_FORWARD);
  lens.castShadow = true;
  tilt.add(lens);

  const eyeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xff3a2a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      fog: false,
    }),
  );
  eyeGlow.scale.setScalar(0.9);
  eyeGlow.position.set(0, LENS_HEIGHT, -0.74);
  tilt.add(eyeGlow);

  // underside strobe pod
  add(tilt, dark, 0.2, 0.14, 0.2, 0, -0.26, 0.1);
  const strobeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xff7040,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
    }),
  );
  strobeGlow.scale.setScalar(0.55);
  strobeGlow.position.set(0, -0.36, 0.1);
  tilt.add(strobeGlow);

  // wide wings + wingtip lift rotors
  const rotors = [];
  for (const sx of [-1, 1]) {
    const sweep = -sx * 0.16;
    add(tilt, body, 1.02, 0.07, 0.62, sx * 0.86, 0.06, 0.1, 0, sweep, sx * 0.04);
    add(tilt, accentBase, 0.84, 0.045, 0.13, sx * 0.82, 0.09, -0.18, 0, sweep, 0);
    addCyl(tilt, dark, 0.13, 0.66, sx * 1.42, 0.04, 0.12);
    add(tilt, steel, 0.06, 0.24, 0.06, sx * 1.36, 0.22, 0.12);
    add(tilt, accentBase, 0.07, 0.3, 0.36, sx * 1.34, 0.1, 0.46, 0.22, 0, 0);
    const rotor = new THREE.Group();
    rotor.position.set(sx * 1.36, 0.34, 0.12);
    const b1 = new THREE.Mesh(system.unitBox, rotorMat);
    b1.scale.set(0.68, 0.024, 0.09);
    b1.castShadow = true;
    const b2 = new THREE.Mesh(system.unitBox, rotorMat);
    b2.scale.set(0.09, 0.024, 0.68);
    b2.castShadow = true;
    const hub = new THREE.Mesh(system.unitBox, steel);
    hub.scale.set(0.13, 0.07, 0.13);
    rotor.add(b1, b2, hub);
    tilt.add(rotor);
    rotors.push(rotor);
  }

  const engineGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xff6a44,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      fog: false,
    }),
  );
  engineGlow.scale.setScalar(0.8);
  engineGlow.position.set(0, 0.04, 0.66);
  tilt.add(engineGlow);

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
    muzzleGlow: strobeGlow,
  };
}

function init(system, enemy) {
  const spec = enemy.spec || {};
  enemy.watcher = {
    phase: 'idle',
    timer: system._rr(1.1, 1.7),
    lockDur: spec.lockTime ?? 1.5,
    lockT: 0,
    markerX: 0,
    markerY: 0,
    markerZ: 0,
    marker: null,
    impacts: null,
    strikeCount: 0,
    explosionCount: 0,
    strikeT: 0,
    cancelled: false,
    cancelledImpacts: 0,
    intervalMin: spec.strikeIntervalMin ?? 5.5,
    intervalMax: spec.strikeIntervalMax ?? 6.5,
    radius: spec.impactRadius ?? 2.9,
    blockDamage: spec.impactBlockDamage ?? 70,
    playerDamage: spec.impactPlayerDamage ?? 10,
    stagger: spec.impactStagger ?? 0.18,
    warningTime: spec.warningTime ?? 0.65,
  };
}

function update(system, enemy, dt, playing, tx, ty, tz) {
  system._updateAirEnemy(enemy, dt, playing, tx, ty, tz);
  const state = enemy.watcher;
  if (!state) return;

  // underside strobe pulse (cheap, no allocation)
  if (enemy.muzzleGlow) {
    const strobe = 0.5 + 0.5 * Math.sin(system.time * 10 + (enemy.phase || 0));
    enemy.muzzleGlow.material.opacity = 0.28 + strobe * 0.55;
    enemy.muzzleGlow.scale.setScalar(0.42 + strobe * 0.3);
  }

  if (!playing) {
    // Pause/clear/victory: release any active markers/rings so a frozen strike
    // never lingers over the cleared/victory screen.
    if (state.phase === 'lock' || state.phase === 'strike') {
      releaseStateRings(system, state);
      state.marker = null;
      state.impacts = null;
      state.phase = 'idle';
      state.timer = Math.max(state.timer, 1.0);
    }
    return;
  }
  if (!enemy.alive || state.cancelled) return;

  // Strike interval counts from lock start; it keeps ticking while a strike resolves.
  state.timer = Math.max(0, state.timer - dt);
  if (state.phase === 'idle') {
    if (state.timer <= 0 && !enemy.spawning) beginLock(system, enemy, tx, tz);
    return;
  }

  if (state.phase === 'lock') {
    state.lockT += dt;
    const p = resolveMarkerPos(system, enemy, tx, tz, state);
    state.markerX = p.x;
    state.markerY = p.y;
    state.markerZ = p.z;
    if (state.marker) {
      state.marker.mesh.position.set(p.x, p.y, p.z);
      animateMarker(state.marker, system.time, enemy);
    }
    if (state.lockT >= state.lockDur) commitStrike(system, enemy);
    return;
  }

  if (state.phase === 'strike' && state.impacts) {
    state.strikeT += dt;
    let allDone = true;
    for (let i = 0; i < state.impacts.length; i++) {
      const imp = state.impacts[i];
      if (imp.done) continue;
      const shrinkK = clamp((state.strikeT - imp.delay) / imp.warnDur, 0, 1);
      if (imp.ring) animateWarningRing(imp.ring, state.radius, shrinkK, system.time);
      if (state.strikeT >= imp.detonateAt) {
        imp.done = true;
        if (imp.ring) {
          releaseRing(system, imp.ring);
          imp.ring = null;
        }
        fireImpact(system, enemy, imp);
      }
      if (!imp.done) allDone = false;
    }
    if (allDone) {
      state.phase = 'idle';
      state.impacts = null;
      state.strikeCount++;
    }
  }
}

function modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
  if (!enemy || !enemy.pos || !hitPos) return 1;
  const scale = enemy.scale || (enemy.spec && enemy.spec.scale) || 1;
  const yaw = enemy.yaw || 0;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const lx = enemy.pos.x + fx * LENS_FORWARD * scale;
  const ly = enemy.pos.y + LENS_HEIGHT * scale;
  const lz = enemy.pos.z + fz * LENS_FORWARD * scale;
  const dx = hitPos.x - lx;
  const dy = hitPos.y - ly;
  const dz = hitPos.z - lz;
  const r = LENS_HIT_RADIUS * scale;
  if (dx * dx + dy * dy + dz * dz <= r * r) {
    return (enemy.spec && enemy.spec.lensMult) || 1.65;
  }
  return 1;
}

function onDeath(system, enemy, byPlayer, hitPos) {
  const state = enemy && enemy.watcher;
  if (!state) return;
  if (state.phase === 'lock' || state.phase === 'strike') {
    state.cancelled = true;
    let pending = 3;
    if (state.phase === 'strike' && state.impacts) {
      pending = 0;
      for (let i = 0; i < state.impacts.length; i++) if (!state.impacts[i].done) pending++;
    }
    state.cancelledImpacts = pending;
  }
  releaseStateRings(system, state);
  state.marker = null;
  state.impacts = null;
  state.phase = 'dead';
  state.timer = 0;
  state.markerX = 0;
  state.markerY = 0;
  state.markerZ = 0;
}

function onRemove(system, enemy) {
  const state = enemy && enemy.watcher;
  if (!state) return;
  releaseStateRings(system, state);
  state.marker = null;
  state.impacts = null;
  if (state.phase !== 'dead') state.phase = 'removed';
  state.timer = 0;
  state.cancelled = true;
}

function onReset(system) {
  const disposeEntry = (entry) => {
    if (!entry) return;
    entry.inUse = false;
    entry.mesh.visible = false;
    if (entry.mesh.parent) entry.mesh.parent.remove(entry.mesh);
    if (entry.mat) entry.mat.dispose();
  };
  for (const entry of activeRings) disposeEntry(entry);
  activeRings.clear();
  for (let i = 0; i < ringPool.length; i++) disposeEntry(ringPool[i]);
  ringPool.length = 0;
  if (ringGeo) {
    ringGeo.dispose();
    ringGeo = null;
  }
}

export default {
  id: 'watcher',
  buildMesh,
  init,
  update,
  onDeath,
  onRemove,
  onReset,
  modifyDamage,
};
