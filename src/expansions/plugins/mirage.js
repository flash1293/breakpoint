import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

// Local-space weak core (forward is -Z, matching every drone mesh) and the
// world-space radius that counts as a core hit for modifyDamage.
const CORE_LOCAL = new THREE.Vector3(0, 0.05, -0.68);
const CORE_HIT_RADIUS = 0.75;
const BOLT_RADIUS = 0.18;
const BOLT_LIFE = 4.5;
const BOLT_POOL_MAX = 8;
const CLONE_LATERAL = 2.4;
const CLONE_VERTICAL = 1.9;

const FALLBACK = {
  projectFirstT: 1.2,
  projectMin: 6.2,
  projectMax: 8.0,
  projectRechargeT: 0.4,
  cloneLife: 8.0,
  cloneRadius: 0.9,
  cloneBoltDamage: 3,
  cloneBoltSpeed: 16,
  cloneBoltMax: 8,
  cloneFireMin: 1.5,
  cloneFireMax: 2.2,
  coreMult: 1.5,
};

// Scratch vectors keep update() allocation-free.
const _vCore = new THREE.Vector3();
const _vHit = new THREE.Vector3();

// Module-level shared hologram materials + bolt pool (cleared in onReset).
let shared = null;

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function disposeShared(system) {
  if (!shared) return;
  const s = shared;
  for (let i = 0; i < s.bolts.length; i++) {
    const b = s.bolts[i];
    b.active = false;
    b.owner = null;
    if (b.group) {
      b.group.visible = false;
      if (b.group.parent) b.group.parent.remove(b.group);
    }
  }
  s.bolts.length = 0;
  s.cloneFill.dispose();
  s.cloneWire.dispose();
  s.boltMat.dispose();
  s.boltGlow.dispose();
  if (shared === s) shared = null;
}

function getShared(system) {
  if (shared && shared.system === system) return shared;
  if (shared) disposeShared(shared.system);
  const cloneFill = new THREE.MeshBasicMaterial({
    color: 0x66eaff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const cloneWire = new THREE.MeshBasicMaterial({
    color: 0xb4f8ff,
    transparent: true,
    opacity: 0.62,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xa8f8ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const boltGlow = new THREE.SpriteMaterial({
    map: system.fx.glowTexture,
    color: 0x66eaff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    fog: false,
  });

  const bolts = [];
  for (let i = 0; i < BOLT_POOL_MAX; i++) {
    const group = new THREE.Group();
    group.name = 'mirage-bolt';
    const orb = new THREE.Mesh(system.orbGeo, boltMat);
    orb.scale.set(0.72, 0.72, 1.5);
    group.add(orb);
    const glow = new THREE.Sprite(boltGlow);
    glow.scale.setScalar(0.85);
    group.add(glow);
    group.visible = false;
    bolts.push({
      active: false,
      owner: null,
      life: 0,
      damage: FALLBACK.cloneBoltDamage,
      speed: FALLBACK.cloneBoltSpeed,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      hitRadius: BOLT_RADIUS,
      group,
    });
  }

  shared = { system, cloneFill, cloneWire, boltMat, boltGlow, bolts };
  return shared;
}

// ---------------------------------------------------------------------------
// Clone mesh (shares system geometries + module hologram materials)
// ---------------------------------------------------------------------------

function buildCloneMesh(system, mats, scale) {
  const group = new THREE.Group();
  group.name = 'mirage-clone';
  group.scale.setScalar(scale);

  const add = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(system.unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  // translucent hull volume + wireframe cage
  add(mats.cloneFill, 0.74, 0.32, 0.94, 0, 0, 0.05);
  add(mats.cloneWire, 0.8, 0.38, 1.0, 0, 0, 0.05);
  add(mats.cloneFill, 0.44, 0.44, 0.68, 0, 0.04, 0.06, 0, 0, Math.PI / 4);
  add(mats.cloneFill, 0.4, 0.18, 0.3, 0, 0.02, -0.52);

  // core orb + emitter fan
  const core = new THREE.Mesh(system.orbGeo, mats.cloneWire);
  core.scale.set(1.45, 1.45, 1.45);
  core.position.set(0, 0.05, -0.68);
  group.add(core);

  add(mats.cloneFill, 0.22, 0.22, 0.14, 0, 0.05, -0.46);
  for (let k = -2; k <= 2; k++) {
    const a = k * 0.3;
    add(mats.cloneFill, 0.05, 0.5, 0.06, Math.sin(a) * 0.28, 0.05 + Math.cos(a) * 0.28, -0.62, 0, 0, -a);
  }

  // side projector pods + fins
  for (const sx of [-1, 1]) {
    add(mats.cloneFill, 0.28, 0.12, 0.44, sx * 0.58, 0.02, 0.12);
    add(mats.cloneWire, 0.46, 0.04, 0.26, sx * 0.42, 0.08, 0.38, 0, -sx * 0.32, 0);
  }

  // scan shimmer band
  const shimmer = add(mats.cloneFill, 1.0, 0.03, 1.05, 0, -0.06, 0.05);
  return { group, shimmer };
}

// ---------------------------------------------------------------------------
// Enemy lifecycle helpers
// ---------------------------------------------------------------------------

function coreWorld(enemy, out) {
  const s = enemy.scale || (enemy.spec && enemy.spec.scale) || 1.3;
  const lx = CORE_LOCAL.x * s;
  const ly = CORE_LOCAL.y * s;
  const lz = CORE_LOCAL.z * s;
  const cos = Math.cos(enemy.yaw);
  const sin = Math.sin(enemy.yaw);
  out.set(enemy.pos.x + lx * cos + lz * sin, enemy.pos.y + ly, enemy.pos.z - lx * sin + lz * cos);
  return out;
}

function deactivateClone(system, clone, fxScale = 0) {
  if (!clone) return;
  const wasAlive = !!clone.alive;
  clone.alive = false;
  clone.life = 0;
  clone.owner = null;
  if (clone.group) {
    clone.group.visible = false;
    if (clone.group.parent) clone.group.parent.remove(clone.group);
  }
  system.unregisterExpTarget(clone);
  if (wasAlive && fxScale > 0 && system.fx && system.fx.impactSparks) {
    system.fx.impactSparks(clone.pos, '#66eaff', fxScale);
  }
}

function popClone(system, clone, hitPos) {
  if (!clone || !clone.alive) return;
  if (system.fx && system.fx.impactSparks) {
    system.fx.impactSparks(hitPos || clone.pos, '#66eaff', 1.35);
  }
  if (system.fx && system.fx.enemyLightPulse) {
    system.fx.enemyLightPulse(clone.pos, '#66eaff', 0.9, 0.14);
  }
  deactivateClone(system, clone, 0);
}

function updateClonePose(enemy, clone, i, t) {
  const sgn = i === 0 ? -1 : 1;
  const lateral = sgn * (CLONE_LATERAL + Math.sin(t * 0.8 + i * 2.1) * 0.28);
  const vertical = (i === 0 ? CLONE_VERTICAL : -CLONE_VERTICAL) + Math.sin(t * 1.3 + i * 1.7) * 0.32;
  const fwd = Math.sin(t * 0.62 + i * 2.4) * 0.8;
  const cos = Math.cos(enemy.yaw);
  const sin = Math.sin(enemy.yaw);
  const wx = enemy.pos.x + lateral * cos + fwd * sin;
  const wz = enemy.pos.z - lateral * sin + fwd * cos;
  const wy = Math.min(27.5, Math.max(3.0, enemy.pos.y + vertical));
  clone.pos.set(wx, wy, wz);
  clone.group.position.copy(clone.pos);
  clone.group.rotation.y = enemy.yaw;
  clone.group.rotation.z = Math.sin(t * 2.1 + i * 1.6) * 0.06;
  if (clone.shimmer) {
    const pulse = 1 + Math.sin(t * 5.5 + i * 2.0) * 0.05;
    clone.shimmer.scale.set(pulse, 0.03, 1.05 * pulse);
  }
}

function projectClones(system, enemy) {
  const m = enemy.mirage;
  const spec = enemy.spec || {};
  const life = num(spec.cloneLife, FALLBACK.cloneLife);
  const fireMin = num(spec.cloneFireMin, FALLBACK.cloneFireMin);
  const fireMax = num(spec.cloneFireMax, FALLBACK.cloneFireMax);
  m.lastProjectT = system.time;
  for (let i = 0; i < m.clones.length; i++) {
    const c = m.clones[i];
    c.life = life;
    c.shootT = system._rr(fireMin, fireMax) + i * 0.5;
    if (!c.alive) {
      c.alive = true;
      c.owner = enemy;
      updateClonePose(enemy, c, i, system.time);
      if (c.group.parent !== system.group) system.group.add(c.group);
      c.group.visible = true;
      system.registerExpTarget(c);
    }
  }
  if (system.fx && system.fx.enemyLightPulse) {
    system.fx.enemyLightPulse(enemy.pos, '#66eaff', 1.2, 0.18);
  }
}

function deactivateBolt(bolt) {
  if (!bolt) return;
  bolt.active = false;
  bolt.owner = null;
  bolt.life = 0;
  if (bolt.group) {
    bolt.group.visible = false;
    if (bolt.group.parent) bolt.group.parent.remove(bolt.group);
  }
}

function clearBoltsForOwner(enemy) {
  if (!shared) return;
  for (let i = 0; i < shared.bolts.length; i++) {
    const b = shared.bolts[i];
    if (b.owner === enemy) deactivateBolt(b);
  }
}

function spawnBolt(system, enemy, from, tx, ty, tz) {
  const fx = getShared(system);
  const spec = enemy.spec || {};
  const max = Math.min(fx.bolts.length, Math.max(1, Math.round(num(spec.cloneBoltMax, FALLBACK.cloneBoltMax))));
  let bolt = null;
  for (let i = 0; i < max; i++) {
    if (!fx.bolts[i].active) {
      bolt = fx.bolts[i];
      break;
    }
  }
  if (!bolt) return null;
  const dx = tx - from.x;
  const dy = ty - from.y;
  const dz = tz - from.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const speed = num(spec.cloneBoltSpeed, FALLBACK.cloneBoltSpeed);
  bolt.active = true;
  bolt.owner = enemy;
  bolt.life = BOLT_LIFE;
  bolt.damage = num(spec.cloneBoltDamage, FALLBACK.cloneBoltDamage);
  bolt.speed = speed;
  bolt.pos.copy(from);
  bolt.vel.set((dx / len) * speed, (dy / len) * speed, (dz / len) * speed);
  bolt.group.position.copy(bolt.pos);
  bolt.group.visible = true;
  if (bolt.group.parent !== system.group) system.group.add(bolt.group);
  if (enemy.mirage) enemy.mirage.boltsFired = (enemy.mirage.boltsFired || 0) + 1;
  if (system.audio && system.audio.enemyShot) system.audio.enemyShot(false);
  return bolt;
}

function updateBolts(system, enemy, dt, playing) {
  const fx = shared;
  const m = enemy.mirage;
  if (!fx || !fx.bolts.length) {
    if (m) m.boltCount = 0;
    return;
  }
  const game = system.game;
  const player = system.player;
  const world = system.world;
  const list = fx.bolts;
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (!b.active || b.owner !== enemy) continue;
    if (!playing) {
      count++;
      continue;
    }
    b.life -= dt;
    if (b.life <= 0) {
      deactivateBolt(b);
      continue;
    }
    const steps = Math.max(1, Math.min(4, Math.ceil((b.speed * dt) / 0.35)));
    const h = dt / steps;
    let hit = false;
    for (let s = 0; s < steps && !hit; s++) {
      b.pos.addScaledVector(b.vel, h);
      const dep = system._projectileDeployableHit(b, null);
      if (dep) {
        _vHit.copy(b.pos);
        system._damageDeployable(dep, b.damage, enemy, _vHit);
        if (system.fx && system.fx.impactSparks) system.fx.impactSparks(b.pos, '#66eaff', 0.7);
        hit = true;
        break;
      }
      const dx = b.pos.x - player.pos.x;
      const dy = b.pos.y - (player.pos.y + 1.0);
      const dz = b.pos.z - player.pos.z;
      const rr = (player.radius || 0.34) + BOLT_RADIUS;
      if (dx * dx + dy * dy + dz * dz <= rr * rr) {
        if (game && game.state === 'playing') {
          if (system.fx && system.fx.impactSparks) system.fx.impactSparks(b.pos, '#66eaff', 0.8);
          game.hurtPlayer(b.damage, b.pos, 2.4, 0.32);
        }
        hit = true;
        break;
      }
      const gy = world.groundHeightAt(b.pos.x, b.pos.z);
      if (b.pos.y <= gy + 0.12 || world.outOfBounds(b.pos, 8, 78)) {
        if (b.pos.y <= gy + 0.14 && system.fx && system.fx.impactSparks) {
          system.fx.impactSparks(b.pos, '#66eaff', 0.55);
        }
        hit = true;
        break;
      }
    }
    if (hit) {
      deactivateBolt(b);
      continue;
    }
    b.group.position.copy(b.pos);
    count++;
  }
  if (m) m.boltCount = count;
}

function cleanupClonesAndBolts(system, enemy, fxScale) {
  const m = enemy && enemy.mirage;
  if (!m) return;
  for (let i = 0; i < m.clones.length; i++) {
    deactivateClone(system, m.clones[i], fxScale);
  }
  clearBoltsForOwner(enemy);
  m.boltCount = 0;
  m.projectTimer = 0;
}

// ---------------------------------------------------------------------------
// Plugin hooks
// ---------------------------------------------------------------------------

export default {
  id: 'mirage',

  buildMesh(system, typeId) {
    const spec = ENEMIES.types[typeId] || {};
    const scale = spec.scale || 1.3;
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    const tilt = new THREE.Group();
    root.add(tilt);
    const { body, dark, steel, armor, rotor: rotorMat } = system.mats;

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x58d8ee,
      roughness: 0.38,
      metalness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x062430,
      emissive: 0x8cf6ff,
      emissiveIntensity: 3.4,
      roughness: 0.25,
    });
    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x66eaff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });

    const add = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(system.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      tilt.add(m);
      return m;
    };

    // ---- MIRAGE WEAVER: faceted projector drone with holo-emitter fan ----
    // faceted hull (forward is -Z)
    add(body, 0.66, 0.3, 0.9, 0, 0, 0.06);
    add(armor, 0.46, 0.46, 0.7, 0, 0.05, 0.06, 0, 0, Math.PI / 4);
    add(accentMat, 0.38, 0.08, 0.62, 0, 0.26, 0.08);
    add(dark, 0.5, 0.12, 0.78, 0, -0.18, 0.06);
    add(armor, 0.12, 0.24, 0.62, 0.38, 0.02, 0.1);
    add(armor, 0.12, 0.24, 0.62, -0.38, 0.02, 0.1);

    // exposed weak core orb + housing ring
    const core = new THREE.Mesh(system.orbGeo, eyeMat);
    core.scale.set(1.55, 1.55, 1.55);
    core.position.set(0, 0.05, -0.68);
    core.castShadow = true;
    tilt.add(core);
    const coreRing = new THREE.Mesh(system.coilGeo, accentMat);
    coreRing.position.set(0, 0.05, -0.62);
    coreRing.rotation.x = Math.PI / 2;
    coreRing.scale.setScalar(0.82);
    tilt.add(coreRing);

    // holo-emitter fan at the nose
    add(dark, 0.26, 0.26, 0.16, 0, 0.05, -0.44);
    for (let k = -2; k <= 2; k++) {
      const a = k * 0.3;
      add(accentMat, 0.055, 0.56, 0.07, Math.sin(a) * 0.3, 0.05 + Math.cos(a) * 0.3, -0.62, 0, 0, -a);
    }
    const emitterLens = new THREE.Mesh(system.orbGeo, holoMat);
    emitterLens.scale.set(0.95, 0.95, 0.95);
    emitterLens.position.set(0, 0.05, -0.82);
    tilt.add(emitterLens);

    // twin hover projector pods + rotors
    const rotors = [];
    for (const sx of [-1, 1]) {
      const pod = new THREE.Mesh(system.podGeo, dark);
      pod.position.set(sx * 0.62, 0.02, 0.14);
      pod.castShadow = true;
      tilt.add(pod);
      add(dark, 0.3, 0.08, 0.14, sx * 0.42, 0.02, 0.12);
      const rotor = new THREE.Group();
      rotor.position.set(sx * 0.62, 0.24, 0.14);
      const b1 = new THREE.Mesh(system.unitBox, rotorMat);
      b1.scale.set(0.62, 0.024, 0.08);
      const b2 = new THREE.Mesh(system.unitBox, rotorMat);
      b2.scale.set(0.08, 0.024, 0.62);
      const hub = new THREE.Mesh(system.unitBox, steel);
      hub.scale.set(0.12, 0.06, 0.12);
      rotor.add(b1, b2, hub);
      tilt.add(rotor);
      rotors.push(rotor);
    }

    // swept fins + tail antenna
    add(accentMat, 0.46, 0.05, 0.28, 0.42, 0.1, 0.38, 0, -0.32, 0);
    add(accentMat, 0.46, 0.05, 0.28, -0.42, 0.1, 0.38, 0, 0.32, 0);
    add(dark, 0.08, 0.28, 0.28, 0.21, 0.2, 0.52, 0.22, 0, -0.12);
    add(dark, 0.08, 0.28, 0.28, -0.21, 0.2, 0.52, 0.22, 0, 0.12);
    add(steel, 0.05, 0.05, 0.34, 0, 0.16, 0.62);

    // subtle translucent scan shimmer bands
    const scanBandLow = add(holoMat, 1.05, 0.025, 1.02, 0, -0.05, 0.04);
    scanBandLow.castShadow = false;
    const scanBandHigh = add(holoMat, 0.92, 0.025, 0.9, 0, 0.18, 0.04);
    scanBandHigh.castShadow = false;

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0x9ff6ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.9);
    eyeGlow.position.set(0, 0.05, -0.74);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0x66eaff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.0);
    engineGlow.position.set(0, 0.08, 0.72);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat,
      eyeMat,
      holoMat,
      rotors,
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
    };
  },

  init(system, enemy) {
    const spec = enemy.spec || {};
    const mats = getShared(system);
    const scale = enemy.scale || spec.scale || 1.3;
    const radius = num(spec.cloneRadius, FALLBACK.cloneRadius);
    const clones = [];
    for (let i = 0; i < 2; i++) {
      const { group, shimmer } = buildCloneMesh(system, mats, scale);
      group.visible = false;
      const clone = {
        kind: 'mirage-clone',
        id: `mirage-${enemy.id}-clone-${i}`,
        pos: new THREE.Vector3(),
        radius,
        alive: false,
        isExpTarget: false,
        owner: enemy,
        life: 0,
        shootT: 0,
        group,
        shimmer,
      };
      clone.takeDamage = function (amount, hitPos, dir) {
        if (!clone.alive || !clone.owner) return { hit: false, killed: false };
        popClone(system, clone, hitPos);
        return { hit: true, killed: true };
      };
      clones.push(clone);
    }
    enemy.mirage = {
      clones,
      projectTimer: num(spec.projectFirstT, FALLBACK.projectFirstT),
      projectMin: num(spec.projectMin, FALLBACK.projectMin),
      projectMax: num(spec.projectMax, FALLBACK.projectMax),
      rechargeT: num(spec.projectRechargeT, FALLBACK.projectRechargeT),
      holoMat: enemy.visual ? enemy.visual.holoMat : null,
      boltsFired: 0,
      boltCount: 0,
      lastProjectT: 0,
      lastLife: 0,
      lastExpireT: 0,
    };
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    // Base air behavior: orbit, hover, avoidance, facing, tilt, rotors, flash.
    system._updateAirEnemy(enemy, dt, playing, tx, ty, tz);
    // Keep the Mirage palette cyan after the base air routine's orange accent.
    enemy.accentMat.emissive.setRGB(0.35, 0.86, 1.0);
    enemy.accentMat.emissiveIntensity = enemy.flash * 2.4;
    const vis = enemy.visual;
    if (vis && vis.holoMat) vis.holoMat.opacity = 0.2 + Math.sin(system.time * 4.2 + enemy.phase) * 0.06;

    const m = enemy.mirage;
    if (!m) return;
    const spec = enemy.spec || {};

    if (playing) {
      m.projectTimer -= dt;
      let anyAlive = false;
      for (let i = 0; i < m.clones.length; i++) if (m.clones[i].alive) anyAlive = true;
      if (m.projectTimer <= 0 && !anyAlive) {
        projectClones(system, enemy);
        m.projectTimer = system._rr(m.projectMin, m.projectMax);
      }
    }

    const t = system.time;
    const playingNow = playing && system.game && system.game.state === 'playing';
    let aliveCount = 0;
    for (let i = 0; i < m.clones.length; i++) {
      const c = m.clones[i];
      if (!c.alive) continue;
      if (!enemy.alive) {
        deactivateClone(system, c, 0.8);
        continue;
      }
      if (playing) {
        c.life -= dt;
        if (c.life <= 0) {
          deactivateClone(system, c, 0.5);
          m.lastExpireT = system.time;
          m.lastLife = system.time - (m.lastProjectT || 0);
          continue;
        }
      }
      updateClonePose(enemy, c, i, t);
      aliveCount++;
      if (playingNow) {
        c.shootT -= dt;
        if (c.shootT <= 0) {
          const targetY = ty + 1.0;
          const dist = Math.hypot(tx - c.pos.x, targetY - c.pos.y, tz - c.pos.z);
          if (dist > 2.5 && dist < 72) {
            spawnBolt(system, enemy, c.pos, tx, targetY, tz);
            c.shootT = system._rr(num(spec.cloneFireMin, FALLBACK.cloneFireMin), num(spec.cloneFireMax, FALLBACK.cloneFireMax));
          } else {
            c.shootT = 0.4;
          }
        }
      }
    }
    // If the wave expired (or was popped) while the projection timer had already
    // elapsed, leave a short recharge window before the next pair materialises.
    if (playing && aliveCount === 0 && m.projectTimer <= 0) {
      m.projectTimer = m.rechargeT;
    }

    updateBolts(system, enemy, dt, playing);
  },

  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!enemy || !hitPos) return 1;
    coreWorld(enemy, _vCore);
    const dx = hitPos.x - _vCore.x;
    const dy = hitPos.y - _vCore.y;
    const dz = hitPos.z - _vCore.z;
    if (dx * dx + dy * dy + dz * dz <= CORE_HIT_RADIUS * CORE_HIT_RADIUS) {
      return num(enemy.spec && enemy.spec.coreMult, FALLBACK.coreMult);
    }
    return 1;
  },

  onDeath(system, enemy, byPlayer, hitPos) {
    cleanupClonesAndBolts(system, enemy, 1.0);
  },

  onRemove(system, enemy) {
    cleanupClonesAndBolts(system, enemy, 0);
    const m = enemy && enemy.mirage;
    if (!m) return;
    for (let i = 0; i < m.clones.length; i++) {
      const g = m.clones[i].group;
      if (g) {
        g.visible = false;
        if (g.parent) g.parent.remove(g);
      }
    }
    m.clones.length = 0;
    if (m.holoMat) {
      m.holoMat.dispose();
      m.holoMat = null;
    }
    enemy.mirage = null;
  },

  onReset(system) {
    if (shared && shared.system === system) disposeShared(system);
  },
};
