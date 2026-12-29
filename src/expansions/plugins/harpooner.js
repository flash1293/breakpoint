// HARPOONER — anchored tripod/winch walker that telegraphs and fires a barbed
// harpoon cable, reeling the player (or a deployable) toward itself.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

const clamp = THREE.MathUtils.clamp;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);
const ACTIVE = new Set();
const FALLBACK_SPEC = { scale: 1.25, centerH: 1.35 };

// Local root-space offsets (before the root's enemy scale is applied).
const MUZZLE_LOCAL_X = 0.32;
const MUZZLE_LOCAL_Y = -0.2;
const MUZZLE_LOCAL_Z = -1.05;

function specFor(typeId) {
  return (ENEMIES && ENEMIES.types && ENEMIES.types[typeId]) || FALLBACK_SPEC;
}

function muzzlePos(e, out) {
  const s = e.scale ?? (e.spec && e.spec.scale) ?? 1;
  const yaw = e.yaw || 0;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  out.set(
    e.pos.x + (MUZZLE_LOCAL_X * cs + MUZZLE_LOCAL_Z * sn) * s,
    e.pos.y + MUZZLE_LOCAL_Y * s,
    e.pos.z + (-MUZZLE_LOCAL_X * sn + MUZZLE_LOCAL_Z * cs) * s,
  );
  return out;
}

function winchPos(e, out) {
  const s = e.scale ?? (e.spec && e.spec.scale) ?? 1;
  const local = (e.spec && e.spec.harpoonWinchLocal) || [0, -0.3, 0.52];
  const yaw = e.yaw || 0;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  out.set(
    e.pos.x + (local[0] * cs + local[2] * sn) * s,
    e.pos.y + local[1] * s,
    e.pos.z + (-local[0] * sn + local[2] * cs) * s,
  );
  return out;
}

/** Sample the harpoon line for world geometry / terrain blockers. */
function hasLos(system, ox, oy, oz, tx, ty, tz) {
  const world = system.world;
  if (!world) return true;
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.6) return true;
  const steps = Math.max(1, Math.ceil(dist / 1.0));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ox + dx * t;
    const y = oy + dy * t;
    const z = oz + dz * t;
    if (typeof world.groundHeightAt === 'function' && y <= world.groundHeightAt(x, z) + 0.15) return false;
    _v2.set(x, y, z);
    if (typeof world.sphereHit === 'function' && world.sphereHit(_v2, 0.12)) return false;
    if (typeof world.hitsPerimeter === 'function' && world.hitsPerimeter(_v2, 0.3, 1.4)) return false;
  }
  return true;
}

/** Orient a unit line mesh (shared lineGeo, Y axis) between two world points. */
function setBeam(mesh, ax, ay, az, bx, by, bz, thick) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 0.001;
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  _v1.set(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(_UP, _v1);
  mesh.scale.set(thick, len, thick);
  mesh.visible = true;
}

/** Drop the active cable: unregister its hit target, hide visuals, clear latch state. */
function releaseTether(system, e, sparkPos = null) {
  const cable = e.harpoonCableTarget;
  if (cable) {
    if (cable.alive && system && typeof system.unregisterExpTarget === 'function') {
      system.unregisterExpTarget(cable);
    }
    cable.alive = false;
    cable.hp = 0;
  }
  e.harpoonTetherTarget = null;
  e.harpoonTetherIsDep = false;
  e.harpoonTetherT = 0;
  e.harpoonPullT = 0;
  const vis = e.harpoonVis;
  if (vis) {
    if (vis.cableMesh) vis.cableMesh.visible = false;
    if (vis.marker) vis.marker.visible = false;
  }
  if (sparkPos && system && system.fx && typeof system.fx.impactSparks === 'function') {
    system.fx.impactSparks(sparkPos, '#ffb04a', 1.25);
  }
}

function enterRecovery(system, e) {
  const spec = e.spec || {};
  e.harpoonState = 'recovery';
  e.harpoonRecoveryT = spec.harpoonRecovery ?? 2.0;
  e.harpoonTelegraphT = 0;
  e.harpoonLockedDep = null;
  const vis = e.harpoonVis;
  if (vis) {
    if (vis.sightLine) vis.sightLine.visible = false;
    if (vis.cableMesh) vis.cableMesh.visible = false;
    if (vis.marker) vis.marker.visible = false;
  }
}

function missShot(system, e) {
  if (system.audio && typeof system.audio.enemyShot === 'function') system.audio.enemyShot(false);
  enterRecovery(system, e);
}

function resolveShot(system, e) {
  const spec = e.spec || {};
  const vis = e.harpoonVis;
  if (vis && vis.sightLine) vis.sightLine.visible = false;
  const isDep = !!e.harpoonTargetIsDep;
  const lockedDep = e.harpoonLockedDep;
  const player = system.player;

  let tx2;
  let ty2;
  let tz2;
  let valid = false;
  if (isDep) {
    if (lockedDep && lockedDep.alive && lockedDep.pos) {
      tx2 = lockedDep.pos.x;
      ty2 = lockedDep.pos.y;
      tz2 = lockedDep.pos.z;
      valid = true;
    }
  } else if (player && !player.dead && player.pos) {
    tx2 = player.pos.x;
    ty2 = player.pos.y + 1.0;
    tz2 = player.pos.z;
    valid = true;
  }
  if (!valid) {
    missShot(system, e);
    return;
  }

  muzzlePos(e, e.harpoonMuzzle);
  const ox = e.harpoonMuzzle.x;
  const oy = e.harpoonMuzzle.y;
  const oz = e.harpoonMuzzle.z;
  const dist = Math.hypot(tx2 - ox, ty2 - oy, tz2 - oz);
  const maxR = spec.harpoonRange ?? 22;
  const dodgeR = spec.harpoonDodgeRadius ?? 2.0;

  // Target must still sit near the locked telegraph ray (strafe dodge check).
  const vx = tx2 - e.harpoonAimOX;
  const vy = ty2 - e.harpoonAimOY;
  const vz = tz2 - e.harpoonAimOZ;
  const proj = vx * e.harpoonAimDX + vy * e.harpoonAimDY + vz * e.harpoonAimDZ;
  let perp = Infinity;
  if (proj > 0) {
    const px = vx - e.harpoonAimDX * proj;
    const py = vy - e.harpoonAimDY * proj;
    const pz = vz - e.harpoonAimDZ * proj;
    perp = Math.hypot(px, py, pz);
  }
  const inRange = dist >= 0.5 && dist <= maxR * 1.05;
  const aligned = proj > 0 && perp <= dodgeR;
  const los = inRange && hasLos(system, ox, oy, oz, tx2, ty2, tz2);
  if (!inRange || !aligned || !los) {
    missShot(system, e);
    return;
  }

  // Latch.
  e.harpoonState = 'tether';
  e.harpoonTetherT = 0;
  e.harpoonPullT = 0;
  e.harpoonTetherIsDep = isDep;
  e.harpoonTetherTarget = isDep ? lockedDep : player;
  e.harpoonLockedDep = null;
  e.harpoonTelegraphT = 0;
  e.fireFlash = 1;

  const cable = e.harpoonCableTarget;
  if (cable) {
    cable.hp = spec.harpoonCableHp ?? 45;
    cable.maxHp = cable.hp;
    cable.pos.set((ox + tx2) * 0.5, (oy + ty2) * 0.5, (oz + tz2) * 0.5);
    cable.alive = true;
    if (system && typeof system.registerExpTarget === 'function') system.registerExpTarget(cable);
  }

  // Show the cable immediately on the latch frame.
  if (vis) {
    vis.cableMat.opacity = 0.78;
    setBeam(vis.cableMesh, ox, oy, oz, tx2, ty2, tz2, 0.06);
    const mx = (ox + tx2) * 0.5;
    const my = (oy + ty2) * 0.5;
    const mz = (oz + tz2) * 0.5;
    vis.marker.visible = true;
    vis.marker.position.set(mx, my, mz);
    vis.marker.scale.setScalar(1.1);
  }

  if (!isDep && system.game && system.game.state === 'playing' && typeof system.game.hurtPlayer === 'function') {
    // Modest initial sting; knock = 0 so the pull impulses own the motion.
    system.game.hurtPlayer(spec.harpoonDamage ?? 12, e.pos, 0, 0.35);
  }
  if (system.audio && typeof system.audio.enemyShot === 'function') system.audio.enemyShot(false);
}

function cleanupEnemy(system, e) {
  if (!e) return;
  releaseTether(system, e);
  if (e.harpoonCableTarget) {
    if (e.harpoonCableTarget.alive && system && typeof system.unregisterExpTarget === 'function') {
      system.unregisterExpTarget(e.harpoonCableTarget);
    }
    e.harpoonCableTarget.alive = false;
    e.harpoonCableTarget = null;
  }
  e.harpoonLockedDep = null;
  e.harpoonTetherTarget = null;
  e.harpoonState = 'idle';
  e.harpoonTelegraphT = 0;
  e.harpoonTetherT = 0;
  e.harpoonRecoveryT = 0;

  const vis = e.harpoonVis;
  if (vis) {
    if (vis.group) {
      if (vis.group.parent) vis.group.parent.remove(vis.group);
      else if (system && system.group) system.group.remove(vis.group);
    }
    if (vis.sightMat && typeof vis.sightMat.dispose === 'function') vis.sightMat.dispose();
    if (vis.cableMat && typeof vis.cableMat.dispose === 'function') vis.cableMat.dispose();
    if (vis.markerMat && typeof vis.markerMat.dispose === 'function') vis.markerMat.dispose();
    e.harpoonVis = null;
  }
  const visual = e.visual;
  if (visual && Array.isArray(visual.ownedMats) && !visual._matsDisposed) {
    visual._matsDisposed = true;
    for (let i = 0; i < visual.ownedMats.length; i++) {
      const m = visual.ownedMats[i];
      if (m && typeof m.dispose === 'function') m.dispose();
    }
  }
  ACTIVE.delete(e);
}

export default {
  id: 'harpooner',

  buildMesh(system, typeId) {
    const spec = specFor(typeId);
    const scale = spec.scale || 1.25;
    const centerH = spec.centerH || 1.35;
    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xd9791a,
      roughness: 0.46,
      metalness: 0.42,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1200,
      emissive: 0xffa02a,
      emissiveIntensity: 3.1,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = system.mats;

    const tilt = new THREE.Group();
    root.add(tilt);
    const gy = -centerH / scale;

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

    // ---- chassis + tripod hull (~1.35 m tall, root at centerH) -----------
    add(tilt, dark, 0.72, 0.2, 0.84, 0, gy + 0.42, 0.02);
    add(tilt, body, 0.62, 0.34, 0.72, 0, gy + 0.66, 0);
    add(tilt, armor, 0.5, 0.12, 0.52, 0, gy + 0.88, 0.02);
    // hazard bands
    add(tilt, accentMat, 0.58, 0.06, 0.14, 0, gy + 0.73, -0.3);
    add(tilt, accentMat, 0.08, 0.2, 0.62, -0.34, gy + 0.66, 0.02);
    add(tilt, accentMat, 0.08, 0.2, 0.62, 0.34, gy + 0.66, 0.02);
    // sensor head + eye
    add(tilt, dark, 0.32, 0.2, 0.3, 0, gy + 0.98, -0.12);
    add(tilt, armor, 0.38, 0.07, 0.34, 0, gy + 1.08, -0.12);
    const eye = new THREE.Mesh(system.orbGeo, eyeMat);
    eye.scale.set(0.9, 0.62, 0.7);
    eye.position.set(0, gy + 0.98, -0.29);
    tilt.add(eye);

    // winch drum on the rear deck (+Z), matching harpoonWinchLocal
    add(tilt, dark, 0.46, 0.12, 0.22, 0, gy + 0.58, 0.44);
    const drum = new THREE.Mesh(system.cylGeo, steel);
    drum.scale.set(0.2, 0.2, 0.52);
    drum.rotation.y = Math.PI / 2;
    drum.position.set(0, gy + 0.78, 0.52);
    drum.castShadow = true;
    tilt.add(drum);
    for (const dx of [-0.29, 0.29]) {
      const flange = new THREE.Mesh(system.cylGeo, armor);
      flange.scale.set(0.24, 0.24, 0.06);
      flange.rotation.y = Math.PI / 2;
      flange.position.set(dx, gy + 0.78, 0.52);
      flange.castShadow = true;
      tilt.add(flange);
    }
    for (const dx of [-0.13, 0, 0.13]) {
      const wrap = new THREE.Mesh(system.coilGeo, accentMat);
      wrap.scale.set(0.55, 0.55, 0.55);
      wrap.rotation.z = Math.PI / 2;
      wrap.position.set(dx, gy + 0.78, 0.52);
      tilt.add(wrap);
    }

    // front launcher arm + barbed harpoon
    add(tilt, dark, 0.2, 0.22, 0.3, 0.32, gy + 0.68, -0.4);
    addCyl(tilt, steel, 0.085, 0.86, 0.32, gy + 0.88, -0.64);
    addCyl(tilt, dark, 0.11, 0.18, 0.32, gy + 0.88, -1.02);
    addCyl(tilt, accentMat, 0.045, 0.34, 0.32, gy + 0.88, -1.2);
    add(tilt, steel, 0.24, 0.06, 0.16, 0.32, gy + 0.88, -1.14);
    add(tilt, accentMat, 0.06, 0.22, 0.06, 0.32, gy + 0.88, -1.3);

    // three anchored tripod legs (animated by _updateGroundEnemy walk cycle)
    const legDefs = [
      { x: -0.44, z: -0.16, side: -1 },
      { x: 0.44, z: -0.16, side: 1 },
      { x: 0, z: 0.4, side: 0 },
    ];
    const legs = [];
    for (let i = 0; i < legDefs.length; i++) {
      const ld = legDefs[i];
      const leg = new THREE.Group();
      leg.position.set(ld.x, gy + 0.74, ld.z);
      add(leg, armor, 0.17, 0.4, 0.2, ld.side * 0.05, -0.18, 0, 0, 0, -ld.side * 0.18);
      add(leg, accentMat, 0.18, 0.09, 0.2, ld.side * 0.09, -0.37, 0);
      add(leg, dark, 0.13, 0.42, 0.15, ld.side * 0.12, -0.48, 0.02);
      add(leg, steel, 0.28, 0.09, 0.36, ld.side * 0.13, -0.69, -0.04);
      add(leg, tire, 0.3, 0.06, 0.38, ld.side * 0.13, -0.715, -0.04);
      tilt.add(leg);
      legs.push(leg);
    }

    const eyeGlowMat = new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xffb04a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      fog: false,
    });
    const eyeGlow = new THREE.Sprite(eyeGlowMat);
    eyeGlow.scale.setScalar(0.8);
    eyeGlow.position.set(0, gy + 0.98, -0.34);
    tilt.add(eyeGlow);

    const engineGlowMat = new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xff7a2a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      fog: false,
    });
    const engineGlow = new THREE.Sprite(engineGlowMat);
    engineGlow.scale.setScalar(1.05);
    engineGlow.position.set(0, gy + 0.78, 0.56);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat,
      eyeMat,
      rotors: [],
      legs,
      wheels: [],
      rings: [],
      eyeGlow,
      engineGlow,
      ownedMats: [accentMat, eyeMat, eyeGlowMat, engineGlowMat],
    };
  },

  init(system, e) {
    const spec = e.spec || specFor(e.typeId);
    e.harpoonState = 'idle';
    e.harpoonCooldownT = system._rr(1.1, 1.8);
    e.harpoonTelegraphT = 0;
    e.harpoonTelegraphMax = spec.harpoonTelegraph ?? 0.8;
    e.harpoonRecoveryT = 0;
    e.harpoonTetherT = 0;
    e.harpoonPullT = 0;
    e.harpoonTetherIsDep = false;
    e.harpoonTetherTarget = null;
    e.harpoonTargetIsDep = false;
    e.harpoonLockedDep = null;
    e.harpoonAimX = e.pos.x;
    e.harpoonAimY = e.pos.y;
    e.harpoonAimZ = e.pos.z;
    e.harpoonAimOX = e.pos.x;
    e.harpoonAimOY = e.pos.y;
    e.harpoonAimOZ = e.pos.z;
    e.harpoonAimDX = 0;
    e.harpoonAimDY = 0;
    e.harpoonAimDZ = -1;
    e.harpoonMuzzle = new THREE.Vector3();
    e.harpoonWinchPos = new THREE.Vector3();
    winchPos(e, e.harpoonWinchPos);

    // World-space cable visuals (telegraph sight line, tether cable, hit marker).
    const group = new THREE.Group();
    group.name = `harpooner-cable-${e.id}`;
    const sightMat = new THREE.MeshBasicMaterial({
      color: 0xffb04a,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const cableMat = new THREE.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const markerMat = new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0xffb04a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const sightLine = new THREE.Mesh(system.lineGeo, sightMat);
    sightLine.frustumCulled = false;
    sightLine.visible = false;
    const cableMesh = new THREE.Mesh(system.lineGeo, cableMat);
    cableMesh.frustumCulled = false;
    cableMesh.visible = false;
    const marker = new THREE.Sprite(markerMat);
    marker.visible = false;
    marker.scale.setScalar(1.1);
    group.add(sightLine);
    group.add(cableMesh);
    group.add(marker);
    system.group.add(group);
    e.harpoonVis = { group, sightMat, cableMat, markerMat, sightLine, cableMesh, marker };

    // Reusable, hit-testable cable target (registered only while latched).
    const cableHp = spec.harpoonCableHp ?? 45;
    const cableTarget = {
      id: `harpooner-cable-${e.id}`,
      kind: 'harpoonerCable',
      ownerId: e.id,
      owner: e,
      pos: new THREE.Vector3(),
      radius: spec.harpoonCableRadius ?? 0.55,
      alive: false,
      hp: cableHp,
      maxHp: cableHp,
      takeDamage(amount) {
        if (!cableTarget.alive) return { hit: false, killed: false };
        const dmg = Number.isFinite(amount) ? amount : 0;
        cableTarget.hp -= dmg;
        if (cableTarget.hp <= 0) {
          cableTarget.hp = 0;
          releaseTether(system, e, cableTarget.pos.clone());
          enterRecovery(system, e);
        }
        return { hit: true, killed: false };
      },
    };
    e.harpoonCableTarget = cableTarget;
    ACTIVE.add(e);
  },

  update(system, e, dt, playing, tx, ty, tz) {
    const spec = e.spec || {};
    // Base handles ground pathing, facing, walk cycle and pose/FX animation.
    // noShoot in the def suppresses the generic projectile fire. While bracing
    // (telegraph or reeling) the tripod plants in place: scale its locomotion
    // speed down without touching shared spec data.
    const braced = e.harpoonState === 'telegraph' || e.harpoonState === 'tether';
    const savedBuffMove = e.buffMove;
    if (braced) {
      e.buffMove = Math.max(0.0001, (savedBuffMove || 1) * 0.01);
      e.vel.x = 0;
      e.vel.z = 0;
    }
    system._updateGroundEnemy(e, dt, playing, tx, ty, tz);
    if (braced) e.buffMove = savedBuffMove;
    winchPos(e, e.harpoonWinchPos);

    const vis = e.harpoonVis;
    if (!vis) return;

    if (!playing) {
      if (e.harpoonState === 'tether') releaseTether(system, e);
      if (e.harpoonState !== 'idle') {
        e.harpoonState = 'idle';
        e.harpoonTelegraphT = 0;
        e.harpoonCooldownT = Math.min(e.harpoonCooldownT ?? 0.6, 0.6);
      }
      vis.sightLine.visible = false;
      vis.cableMesh.visible = false;
      vis.marker.visible = false;
      return;
    }

    const player = system.player;
    const dep = typeof system._aggroTarget === 'function' ? system._aggroTarget(e) : null;
    const depTarget = dep && dep.alive && dep.pos ? dep : null;
    let tpx;
    let tpy;
    let tpz;
    if (depTarget) {
      tpx = depTarget.pos.x;
      tpy = depTarget.pos.y;
      tpz = depTarget.pos.z;
    } else if (player && player.pos) {
      tpx = player.pos.x;
      tpy = player.pos.y + 1.0;
      tpz = player.pos.z;
    } else {
      tpx = tx;
      tpy = ty + 1.0;
      tpz = tz;
    }

    const state = e.harpoonState || 'idle';

    if (state === 'telegraph') {
      const maxT = e.harpoonTelegraphMax || spec.harpoonTelegraph || 0.8;
      e.harpoonTelegraphT += dt;
      const k = clamp(e.harpoonTelegraphT / maxT, 0, 1);
      muzzlePos(e, e.harpoonMuzzle);
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(system.time * 16 + e.phase));
      vis.sightMat.opacity = 0.3 + 0.36 * pulse + 0.2 * k;
      setBeam(
        vis.sightLine,
        e.harpoonMuzzle.x,
        e.harpoonMuzzle.y,
        e.harpoonMuzzle.z,
        e.harpoonAimX,
        e.harpoonAimY,
        e.harpoonAimZ,
        0.032 + 0.026 * pulse,
      );
      e.accentMat.emissiveIntensity += k * 1.1;
      e.eyeMat.emissiveIntensity += k * 5;
      if (e.harpoonTelegraphT >= maxT) resolveShot(system, e);
      return;
    }

    if (state === 'tether') {
      e.harpoonTetherT += dt;
      const isDep = !!e.harpoonTetherIsDep;
      const tgt = e.harpoonTetherTarget;
      let valid = false;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      if (isDep) {
        if (tgt && tgt.alive && tgt.pos) {
          cx = tgt.pos.x;
          cy = tgt.pos.y;
          cz = tgt.pos.z;
          valid = true;
        }
      } else if (player && !player.dead && player.pos) {
        cx = player.pos.x;
        cy = player.pos.y + 1.0;
        cz = player.pos.z;
        valid = true;
      }
      if (!valid) {
        releaseTether(system, e);
        enterRecovery(system, e);
        return;
      }

      muzzlePos(e, e.harpoonMuzzle);
      const ox = e.harpoonMuzzle.x;
      const oy = e.harpoonMuzzle.y;
      const oz = e.harpoonMuzzle.z;
      const dist = Math.hypot(cx - ox, cy - oy, cz - oz);
      const breakR = spec.harpoonBreakRange ?? 26;
      const minR = spec.harpoonMinRange ?? 3.5;
      const maxTether = spec.harpoonTetherMax ?? 2.2;

      let contactDep = false;
      let release = e.harpoonTetherT > maxTether || dist > breakR;
      if (!release && !isDep && dist < minR) release = true;
      if (!release && isDep) {
        const contactDist = (spec.radius || 0.8) + (tgt.hitRadius || 0.8) + 0.35;
        if (dist <= contactDist) contactDep = true;
      }
      if (!release && !contactDep && !hasLos(system, ox, oy, oz, cx, cy, cz)) release = true;
      if (release) {
        releaseTether(system, e);
        enterRecovery(system, e);
        return;
      }

      // Pull direction: from the target toward the harpooner (horizontal).
      const hx = e.pos.x - cx;
      const hz = e.pos.z - cz;
      const hl = Math.hypot(hx, hz) || 1;
      const nx = hx / hl;
      const nz = hz / hl;

      if (contactDep) {
        if (tgt && tgt.alive) {
          const dmg = spec.harpoonContactDamage ?? 30;
          if (typeof system._damageDeployable === 'function') {
            system._damageDeployable(tgt, dmg, e, tgt.pos);
          } else if (typeof tgt.takeDamage === 'function') {
            tgt.takeDamage(dmg, { source: e, pos: tgt.pos });
          }
        }
        releaseTether(system, e, tgt && tgt.pos ? tgt.pos.clone() : null);
        enterRecovery(system, e);
        return;
      }

      if (isDep) {
        const step = (spec.harpoonDragSpeed ?? 5.0) * dt;
        if (tgt && tgt.alive && tgt.pos) {
          tgt.pos.x += nx * step;
          tgt.pos.z += nz * step;
          if (tgt.root) {
            if (tgt.kind === 'drone') tgt.root.position.copy(tgt.pos);
            else {
              tgt.root.position.x = tgt.pos.x;
              tgt.root.position.z = tgt.pos.z;
            }
          }
        }
      } else {
        e.harpoonPullT -= dt;
        if (e.harpoonPullT <= 0) {
          const interval = Math.max(0.04, spec.harpoonPullInterval ?? 0.11);
          e.harpoonPullT += interval;
          if (e.harpoonPullT <= 0) e.harpoonPullT = interval;
          const imp = spec.harpoonPullImpulse ?? 5.0;
          if (player && typeof player.damage === 'function') {
            // Impulse-only pull; never hurtPlayer knockback (that pushes away).
            player.damage(0, nx * imp, nz * imp, 0);
          }
        }
      }

      const pulse = 0.6 + 0.4 * Math.abs(Math.sin(system.time * 13 + e.phase));
      vis.cableMat.opacity = 0.55 + 0.3 * pulse;
      setBeam(vis.cableMesh, ox, oy, oz, cx, cy, cz, 0.055 + 0.022 * pulse);
      const mx = (ox + cx) * 0.5;
      const my = (oy + cy) * 0.5;
      const mz = (oz + cz) * 0.5;
      const ms = 1.0 + 0.18 * Math.sin(system.time * 11 + e.phase);
      vis.marker.visible = true;
      vis.marker.position.set(mx, my, mz);
      vis.marker.scale.set(ms, ms, ms);

      const cable = e.harpoonCableTarget;
      if (cable && cable.alive) cable.pos.set(mx, my, mz);
      return;
    }

    if (state === 'recovery') {
      vis.sightLine.visible = false;
      e.harpoonRecoveryT -= dt;
      if (e.harpoonRecoveryT <= 0) {
        e.harpoonRecoveryT = 0;
        e.harpoonState = 'idle';
        e.harpoonCooldownT = system._rr(spec.harpoonCooldownMin ?? 1.6, spec.harpoonCooldownMax ?? 2.4);
      }
      return;
    }

    // idle: wait out the cooldown, then telegraph a shot when the target is in
    // range and has clear line of sight.
    vis.sightLine.visible = false;
    e.harpoonCooldownT = (e.harpoonCooldownT ?? 0) - dt / (e.buffFire || 1);
    if (e.harpoonCooldownT > 0) return;

    const targetAlive = depTarget ? true : !!(player && !player.dead);
    if (!targetAlive) {
      e.harpoonCooldownT = 0.35;
      return;
    }
    muzzlePos(e, e.harpoonMuzzle);
    const ox = e.harpoonMuzzle.x;
    const oy = e.harpoonMuzzle.y;
    const oz = e.harpoonMuzzle.z;
    const dx = tpx - ox;
    const dy = tpy - oy;
    const dz = tpz - oz;
    const dist = Math.hypot(dx, dy, dz);
    const minR = spec.harpoonMinRange ?? 3.5;
    const maxR = spec.harpoonRange ?? 22;
    if (dist < minR || dist > maxR || !hasLos(system, ox, oy, oz, tpx, tpy, tpz)) {
      e.harpoonCooldownT = 0.35;
      return;
    }

    e.harpoonState = 'telegraph';
    e.harpoonTelegraphT = 0;
    e.harpoonTelegraphMax = spec.harpoonTelegraph ?? 0.8;
    e.harpoonAimX = tpx;
    e.harpoonAimY = tpy;
    e.harpoonAimZ = tpz;
    e.harpoonAimOX = ox;
    e.harpoonAimOY = oy;
    e.harpoonAimOZ = oz;
    const inv = 1 / Math.max(0.0001, dist);
    e.harpoonAimDX = dx * inv;
    e.harpoonAimDY = dy * inv;
    e.harpoonAimDZ = dz * inv;
    e.harpoonTargetIsDep = !!depTarget;
    e.harpoonLockedDep = depTarget || null;
    e.fireFlash = 1;
    // Show the sight line immediately on the transition frame.
    vis.sightMat.opacity = 0.48;
    setBeam(vis.sightLine, ox, oy, oz, tpx, tpy, tpz, 0.04);
    if (system.audio && typeof system.audio.tetherCharge === 'function') system.audio.tetherCharge();
    else if (system.audio && typeof system.audio.enemyAlert === 'function') system.audio.enemyAlert(false);
  },

  modifyDamage(system, e, amount, hitPos) {
    if (!hitPos) return 1;
    winchPos(e, _v1);
    const r = (e.spec && e.spec.harpoonWeakpointRadius) ?? 0.55;
    const dx = hitPos.x - _v1.x;
    const dy = hitPos.y - _v1.y;
    const dz = hitPos.z - _v1.z;
    if (dx * dx + dy * dy + dz * dz <= r * r) {
      return (e.spec && e.spec.harpoonWeakpointMult) ?? 1.6;
    }
    return 1;
  },

  onDeath(system, e) {
    releaseTether(system, e);
    const vis = e.harpoonVis;
    if (vis) {
      if (vis.sightLine) vis.sightLine.visible = false;
      if (vis.cableMesh) vis.cableMesh.visible = false;
      if (vis.marker) vis.marker.visible = false;
    }
    e.harpoonState = 'idle';
    e.harpoonTelegraphT = 0;
    e.harpoonTetherT = 0;
    e.harpoonRecoveryT = 0;
    e.harpoonLockedDep = null;
    e.harpoonTetherTarget = null;
  },

  onRemove(system, e) {
    cleanupEnemy(system, e);
  },

  onReset(system) {
    if (!ACTIVE.size) return;
    const list = Array.from(ACTIVE);
    for (let i = 0; i < list.length; i++) cleanupEnemy(system, list[i]);
    ACTIVE.clear();
  },
};
