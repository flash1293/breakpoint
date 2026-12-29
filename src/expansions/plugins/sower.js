// SOWER — Air T2 floating-mine seeder.
// Bulbous seed-pod drone that drifts at stand-off range and sows hovering
// proximity mines along the player/objective path. All live mines are owned by
// this plugin (registered as EnemySystem expTargets) and capped globally.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

const clamp = THREE.MathUtils.clamp;

const COLOR_HEX = 0xd8e85a; // matches def color (14215258)
const COLOR_CSS = '#d8e85a';
const FUSE_HEX = 0xf4ffb0;

const DEFAULT_CAP = 10;
const DEFAULT_ARM_T = 1.0;
const DEFAULT_EXPIRE_T = 20.0;
const DEFAULT_TRIGGER_RADIUS = 2.15;
const DEFAULT_VERTICAL_RANGE = 2.2;
const DEFAULT_FUSE_T = 0.12;
const DEFAULT_BLAST_RADIUS = 2.8;
const DEFAULT_BLOCK_DAMAGE = 70;
const DEFAULT_PLAYER_DAMAGE = 9;
const MINE_RADIUS = 0.55;

// Underside hatch weak point (local root-space offset; root sits at enemy.pos).
const HATCH_LOCAL = { x: 0, y: -0.57, z: 0.05 };
const HATCH_HIT_RADIUS = 0.5;
const HATCH_DAMAGE_MULT = 1.55;

// Module-level mine field shared by every Sower (cap is global across Sowers).
const mines = [];
let mineSeq = 0;
let shared = null;
let lastMineTickTime = -1;

// Scratch state reused to avoid allocations in the update hot path.
const _probe = new THREE.Vector3();
const _hatchWorld = new THREE.Vector3();
const _spot = { x: 0, y: 0, z: 0 };

function disposeShared() {
  if (!shared) return;
  for (const group of [shared.shell, shared.glow, shared.ring]) {
    for (const state of ['unarmed', 'armed', 'fuse']) {
      if (group[state]) group[state].dispose();
    }
  }
  shared = null;
}

function ensureShared(system) {
  if (shared && shared.system === system) return shared;
  disposeShared();
  const shellMat = (emissive, intensity) =>
    new THREE.MeshStandardMaterial({
      color: 0x2a3008,
      roughness: 0.38,
      metalness: 0.32,
      emissive,
      emissiveIntensity: intensity,
    });
  const glowMat = (color, opacity) =>
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
    });
  const ringMat = (color, opacity) =>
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
  shared = {
    system,
    shell: {
      unarmed: shellMat(COLOR_HEX, 0.45),
      armed: shellMat(COLOR_HEX, 1.5),
      fuse: shellMat(FUSE_HEX, 3.6),
    },
    glow: {
      unarmed: glowMat(COLOR_HEX, 0.24),
      armed: glowMat(COLOR_HEX, 0.5),
      fuse: glowMat(FUSE_HEX, 0.95),
    },
    ring: {
      unarmed: ringMat(COLOR_HEX, 0.08),
      armed: ringMat(COLOR_HEX, 0.17),
      fuse: ringMat(FUSE_HEX, 0.42),
    },
  };
  return shared;
}

function fizzleFx(system, pos, scale = 0.6) {
  if (!system || !system.fx) return;
  if (typeof system.fx.impactSparks === 'function') system.fx.impactSparks(pos, COLOR_CSS, scale);
  if (typeof system.fx.enemyLightPulse === 'function') system.fx.enemyLightPulse(pos, COLOR_CSS, 0.6, 0.14);
}

function applyMineState(mine, state) {
  mine.visualState = state;
  if (!mine.mesh || !mine.mats) return;
  mine.shell.material = mine.mats.shell[state];
  mine.glow.material = mine.mats.glow[state];
  mine.ring.material = mine.mats.ring[state];
}

function removeMine(system, mine, opts = null) {
  if (!mine || mine.removed) return;
  mine.removed = true;
  mine.alive = false;
  const idx = mines.indexOf(mine);
  if (idx >= 0) mines.splice(idx, 1);
  if (system && typeof system.unregisterExpTarget === 'function') {
    system.unregisterExpTarget(mine);
  }
  if (mine.mesh) {
    if (mine.mesh.parent) mine.mesh.parent.remove(mine.mesh);
    mine.mesh.visible = false;
    mine.mesh = null;
  }
  mine.shell = null;
  mine.glow = null;
  mine.ring = null;
  if (opts && opts.fizzle) fizzleFx(system, mine.pos, opts.scale || 0.6);
}

function popMine(system, mine) {
  if (!mine || !mine.alive) return { hit: false, killed: false };
  removeMine(system, mine, { fizzle: true, scale: 0.85 });
  return { hit: true, killed: true };
}

function detonateMine(system, mine) {
  if (!mine || !mine.alive) return;
  const pos = mine.pos.clone();
  const spec = (mine.owner && mine.owner.spec) || {};
  const blastRadius = spec.mineBlastRadius ?? DEFAULT_BLAST_RADIUS;
  const blockDamage = spec.mineBlockDamage ?? DEFAULT_BLOCK_DAMAGE;
  const playerDamage = spec.minePlayerDamage ?? DEFAULT_PLAYER_DAMAGE;
  const color = spec.color ?? COLOR_HEX;
  removeMine(system, mine, null);
  const game = system.game;
  if (!game || game.state !== 'playing') return;
  if (typeof system._damageDeployablesArea === 'function') {
    system._damageDeployablesArea(pos, blastRadius, playerDamage, null);
  }
  if (typeof game.enemyExplode === 'function') {
    game.enemyExplode(pos, {
      radius: blastRadius,
      blockDamage,
      playerDamage,
      death: false,
      color,
    });
  }
  if (system.audio && typeof system.audio.mineExplode === 'function') {
    const cam = game.camera && game.camera.position;
    system.audio.mineExplode(cam ? cam.distanceTo(pos) : 0, 1);
  }
  if (system.fx && typeof system.fx.impactSparks === 'function') {
    system.fx.impactSparks(pos, COLOR_CSS, 1.1);
  }
}

function createMineMesh(system, sh, triggerRadius) {
  const group = new THREE.Group();
  group.name = 'sower-mine';
  const shell = new THREE.Mesh(system.orbGeo, sh.shell.unarmed);
  shell.scale.setScalar(1.45);
  group.add(shell);
  // Six steel barbs poking out of the seed shell.
  const barbs = [
    [0.32, 0, 0, 0, Math.PI / 2, 0],
    [-0.32, 0, 0, 0, Math.PI / 2, 0],
    [0, 0.32, 0, Math.PI / 2, 0, 0],
    [0, -0.32, 0, Math.PI / 2, 0, 0],
    [0, 0, 0.32, 0, 0, 0],
    [0, 0, -0.32, 0, 0, 0],
  ];
  for (let i = 0; i < barbs.length; i++) {
    const b = barbs[i];
    const mesh = new THREE.Mesh(system.unitBox, system.mats.steel);
    mesh.scale.set(0.06, 0.06, 0.28);
    mesh.position.set(b[0], b[1], b[2]);
    mesh.rotation.set(b[3], b[4], b[5]);
    group.add(mesh);
  }
  // Faint halo ring at trigger radius (coilGeo major radius 0.3).
  const ring = new THREE.Mesh(system.coilGeo, sh.ring.unarmed);
  const ringScale = triggerRadius / 0.3;
  ring.scale.set(ringScale, 1, ringScale);
  group.add(ring);
  const glow = new THREE.Sprite(sh.glow.unarmed);
  glow.scale.setScalar(1.45);
  group.add(glow);
  return { group, shell, ring, glow };
}

function createSowerMine(system, owner, x, y, z) {
  const spec = owner.spec || {};
  const cap = spec.mineCap ?? DEFAULT_CAP;
  if (mines.length >= cap) return null;
  const sh = ensureShared(system);
  const triggerRadius = spec.mineTriggerRadius ?? DEFAULT_TRIGGER_RADIUS;
  const parts = createMineMesh(system, sh, triggerRadius);
  parts.group.position.set(x, y, z);
  system.group.add(parts.group);
  const mine = {
    id: `sower-mine-${++mineSeq}`,
    kind: 'sowerMine',
    isExpTarget: true,
    owner,
    ownerId: owner.id,
    pos: new THREE.Vector3(x, y, z),
    homeX: x,
    homeY: y,
    homeZ: z,
    radius: MINE_RADIUS,
    alive: true,
    removed: false,
    mesh: parts.group,
    shell: parts.shell,
    ring: parts.ring,
    glow: parts.glow,
    mats: sh,
    phase: system._rr(0, Math.PI * 2),
    driftPhase: system._rr(0, Math.PI * 2),
    age: 0,
    armT: spec.mineArmTime ?? DEFAULT_ARM_T,
    expireT: spec.mineExpireTime ?? DEFAULT_EXPIRE_T,
    triggerRadius,
    verticalRange: spec.mineVerticalRange ?? DEFAULT_VERTICAL_RANGE,
    fuse: DEFAULT_FUSE_T,
    fuseT: 0,
    armed: false,
    triggered: false,
    visualState: 'unarmed',
    takeDamage: () => popMine(system, mine),
  };
  mines.push(mine);
  system.registerExpTarget(mine);
  applyMineState(mine, 'unarmed');
  return mine;
}

function destroyMinesForOwner(system, enemy, fizzleScale = 0.6) {
  if (!enemy) return;
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i];
    if (!m) continue;
    if (m.owner === enemy || m.ownerId === enemy.id) {
      removeMine(system, m, { fizzle: fizzleScale > 0, scale: fizzleScale });
    }
  }
}

function pickMineSpot(system, owner, tx, tz) {
  const world = system.world;
  const player = system.player;
  const px = player.pos.x;
  const pz = player.pos.z;
  const ox = owner.pos.x;
  const oz = owner.pos.z;
  const adx = tx - ox;
  const adz = tz - oz;
  const al = Math.hypot(adx, adz);
  const nx = al > 0.001 ? -adz / al : 1;
  const nz = al > 0.001 ? adx / al : 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const f = system._rr(0.45, 0.7);
    const lat = system._rr(-2.0, 2.0);
    let x = ox + adx * f + nx * lat;
    let z = oz + adz * f + nz * lat;
    x = clamp(x, -61, 61);
    z = clamp(z, world.zMin + 3, world.zMax - 3);
    if (!world.isLoadedAt(x, z)) continue;
    const dpx = x - px;
    const dpz = z - pz;
    if (dpx * dpx + dpz * dpz < 3.3 * 3.3) continue;
    const gy = world.groundHeightAt(x, z);
    const y = gy + system._rr(2.35, 2.85);
    _probe.set(x, y, z);
    if (typeof world.sphereHit === 'function' && world.sphereHit(_probe, 0.55)) continue;
    _spot.x = x;
    _spot.y = y;
    _spot.z = z;
    return true;
  }
  // Fallback: drop behind the Sower's own wake (away from target).
  const back = al > 0.001 ? 2.2 / al : 0;
  let x = clamp(ox - adx * back, -61, 61);
  let z = clamp(oz - adz * back, world.zMin + 3, world.zMax - 3);
  if (!world.isLoadedAt(x, z)) {
    x = clamp(ox, -61, 61);
    z = clamp(oz, world.zMin + 3, world.zMax - 3);
  }
  const gy = world.groundHeightAt(x, z);
  _spot.x = x;
  _spot.y = gy + 2.6;
  _spot.z = z;
  return true;
}

function updateAllMines(system, dt, playing) {
  if (!mines.length) return;
  const game = system.game;
  const player = system.player;
  const time = system.time;
  const statePlaying = playing && !!game && game.state === 'playing';
  const px = player.pos.x;
  const chestY = player.pos.y + 0.9;
  const pz = player.pos.z;
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i];
    if (!m || m.removed) continue;
    if (!m.owner || !m.owner.alive) {
      removeMine(system, m, { fizzle: true, scale: 0.6 });
      continue;
    }
    m.age += dt;
    if (m.triggered) {
      if (statePlaying) {
        m.fuseT -= dt;
        if (m.fuseT <= 0) {
          detonateMine(system, m);
          continue;
        }
      }
    } else {
      if (!m.armed && m.age >= m.armT) {
        m.armed = true;
        if (system.audio && typeof system.audio.mineArm === 'function') system.audio.mineArm();
        if (system.fx && typeof system.fx.enemyLightPulse === 'function') {
          system.fx.enemyLightPulse(m.pos, COLOR_CSS, 0.9, 0.14);
        }
      }
      if (m.age >= m.expireT) {
        removeMine(system, m, { fizzle: true, scale: 0.6 });
        continue;
      }
      if (m.armed && statePlaying) {
        const dx = px - m.pos.x;
        const dz = pz - m.pos.z;
        let triggered =
          dx * dx + dz * dz <= m.triggerRadius * m.triggerRadius &&
          Math.abs(chestY - m.pos.y) <= m.verticalRange;
        if (!triggered && typeof system._deployableOverlap === 'function') {
          const dep = system._deployableOverlap(m.pos.x, m.pos.y, m.pos.z, m.triggerRadius);
          if (dep) {
            const ddx = dep.pos.x - m.pos.x;
            const ddz = dep.pos.z - m.pos.z;
            if (ddx * ddx + ddz * ddz <= m.triggerRadius * m.triggerRadius) triggered = true;
          }
        }
        if (triggered) {
          m.triggered = true;
          m.fuseT = m.fuse;
          applyMineState(m, 'fuse');
        }
      }
    }
    // Slow hover drift + bob around the seeded anchor point.
    m.pos.x = m.homeX + Math.cos(m.driftPhase + time * 0.26) * 0.42;
    m.pos.z = m.homeZ + Math.sin(m.driftPhase * 1.7 + time * 0.22) * 0.42;
    m.pos.y = m.homeY + Math.sin(time * 1.25 + m.phase) * 0.1;
    if (m.mesh) {
      m.mesh.position.copy(m.pos);
      const state = m.triggered ? 'fuse' : m.armed ? 'armed' : 'unarmed';
      if (m.visualState !== state) applyMineState(m, state);
      m.mesh.rotation.y = m.phase + time * (m.triggered ? 4.2 : 0.55);
      let blink;
      if (m.triggered) blink = 0.65 + 0.35 * Math.abs(Math.sin(time * 38 + m.phase));
      else if (m.armed) blink = Math.abs(Math.sin(time * 9.5 + m.phase));
      else blink = 0.35 + 0.35 * Math.abs(Math.sin(time * 3.6 + m.phase));
      const glowBase = m.triggered ? 2.4 : m.armed ? 1.75 : 1.35;
      m.glow.scale.setScalar(glowBase * (0.86 + 0.3 * blink));
      const rs = m.triggerRadius / 0.3;
      const rp = 0.99 + 0.03 * blink;
      m.ring.scale.set(rs * rp, 1, rs * rp);
    }
  }
}

function hatchWorldPos(enemy, out) {
  const s = enemy.scale || enemy.spec.scale || 1;
  const yaw = enemy.yaw || 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const lx = HATCH_LOCAL.x * s;
  const ly = HATCH_LOCAL.y * s;
  const lz = HATCH_LOCAL.z * s;
  out.set(
    enemy.pos.x + lx * cos + lz * sin,
    enemy.pos.y + ly,
    enemy.pos.z - lx * sin + lz * cos,
  );
  return out;
}

function buildMesh(system, typeId) {
  const spec = ENEMIES.types[typeId] || ENEMIES.types.sower;
  const root = new THREE.Group();
  root.name = 'sower';
  root.scale.setScalar(spec.scale || 1.2);
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x8f9a3a,
    roughness: 0.5,
    metalness: 0.35,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1c2206,
    emissive: COLOR_HEX,
    emissiveIntensity: 3.1,
    roughness: 0.28,
  });
  const { dark, steel, armor } = system.mats;
  const tilt = new THREE.Group();
  root.add(tilt);

  const addBox = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(system.unitBox, mat);
    m.scale.set(sx, sy, sz);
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

  // Bulbous seed-pod hull (forward = -Z).
  addOrb(tilt, armor, 4.4, 3.6, 4.6, 0, 0.08, 0.02);
  addOrb(tilt, dark, 3.5, 2.1, 3.7, 0, -0.2, 0.04);
  // Husk ribs + crown plate.
  addBox(tilt, accentMat, 0.1, 0.52, 1.05, -0.52, 0.22, 0.12, 0, 0, 0.16);
  addBox(tilt, accentMat, 0.1, 0.52, 1.05, 0.52, 0.22, 0.12, 0, 0, -0.16);
  addBox(tilt, accentMat, 0.86, 0.08, 0.44, 0, 0.66, 0.12);
  const collar = new THREE.Mesh(system.coilGeo, accentMat);
  collar.scale.set(1.32, 1, 1.32);
  collar.position.set(0, 0.42, 0.06);
  collar.castShadow = true;
  tilt.add(collar);
  // Front sensor cluster.
  const eye = new THREE.Mesh(system.eyeGeo, eyeMat);
  eye.scale.set(1.35, 1.0, 0.85);
  eye.position.set(0, 0.06, -0.79);
  tilt.add(eye);
  for (const sx of [-1, 1]) {
    const sideEye = new THREE.Mesh(system.eyeGeo, eyeMat);
    sideEye.scale.set(0.55, 0.5, 0.45);
    sideEye.position.set(sx * 0.33, 0.14, -0.64);
    tilt.add(sideEye);
  }
  // Twin top ducted rotors (spinning blades).
  const rotors = [];
  for (const sx of [-1, 1]) {
    const housing = new THREE.Mesh(system.cylGeo, dark);
    housing.scale.set(0.19, 0.19, 0.17);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(sx * 0.5, 0.56, 0.08);
    housing.castShadow = true;
    tilt.add(housing);
    const rotor = new THREE.Group();
    rotor.position.set(sx * 0.5, 0.66, 0.08);
    addBox(rotor, system.mats.rotor, 0.44, 0.035, 0.07, 0, 0, 0);
    addBox(rotor, system.mats.rotor, 0.07, 0.035, 0.44, 0, 0, 0);
    tilt.add(rotor);
    rotors.push(rotor);
  }
  // Rear husk fin.
  addBox(tilt, accentMat, 0.12, 0.32, 0.46, 0, 0.22, 0.68, -0.32, 0, 0);
  // Dangling mine racks with decorative seed pods under the flanks.
  for (const sx of [-1, 1]) {
    addBox(tilt, steel, 0.5, 0.06, 0.12, sx * 0.64, -0.34, 0.04);
    addOrb(tilt, dark, 1.0, 1.0, 1.0, sx * 0.72, -0.46, 0.04);
  }
  // Underside hatch (weak point): plate + ring + glowing seed core.
  const hatch = new THREE.Group();
  hatch.name = 'sower-hatch';
  hatch.position.set(HATCH_LOCAL.x, HATCH_LOCAL.y, HATCH_LOCAL.z);
  const hatchPlate = new THREE.Mesh(system.cylGeo, steel);
  hatchPlate.scale.set(0.34, 0.34, 0.06);
  hatchPlate.rotation.x = Math.PI / 2;
  hatchPlate.position.set(0, -0.03, 0);
  hatch.add(hatchPlate);
  const hatchRim = new THREE.Mesh(system.coilGeo, accentMat);
  hatchRim.scale.set(1.05, 1, 1.05);
  hatchRim.position.set(0, -0.03, 0);
  hatch.add(hatchRim);
  const hatchCore = new THREE.Mesh(system.eyeGeo, eyeMat);
  hatchCore.scale.set(1.05, 0.55, 1.05);
  hatchCore.position.set(0, -0.07, 0);
  hatch.add(hatchCore);
  tilt.add(hatch);

  const eyeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: COLOR_HEX,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      fog: false,
    }),
  );
  eyeGlow.scale.setScalar(0.7);
  eyeGlow.position.set(0, 0.06, -0.9);
  tilt.add(eyeGlow);

  const engineGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: COLOR_HEX,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      fog: false,
    }),
  );
  engineGlow.scale.setScalar(1.05);
  engineGlow.position.set(0, 0.08, 0.94);
  tilt.add(engineGlow);

  return {
    root,
    tilt,
    accentMat,
    eyeMat,
    rotors,
    legs: [],
    wheels: [],
    eyeGlow,
    engineGlow,
    hatch,
  };
}

export default {
  id: 'sower',

  buildMesh,

  init(system, enemy) {
    enemy.sower = { seedT: system._rr(0.75, 1.05) };
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    system._updateAirEnemy(enemy, dt, playing, tx, ty, tz);
    const vis = enemy.visual;
    if (vis && vis.hatch) {
      const t = system.time;
      vis.hatch.rotation.x = Math.sin(t * 2.4 + enemy.phase) * 0.08;
      vis.hatch.rotation.z = Math.cos(t * 1.9 + enemy.phase) * 0.06;
    }
    let state = enemy.sower;
    if (!state) {
      state = { seedT: system._rr(0.75, 1.05) };
      enemy.sower = state;
    }
    const spec = enemy.spec;
    const statePlaying = playing && system.game && system.game.state === 'playing';
    if (statePlaying && !enemy.spawning) {
      state.seedT -= dt;
      if (state.seedT <= 0) {
        const cap = spec.mineCap ?? DEFAULT_CAP;
        if (mines.length >= cap) {
          state.seedT = 0.45;
        } else if (pickMineSpot(system, enemy, tx, tz)) {
          createSowerMine(system, enemy, _spot.x, _spot.y, _spot.z);
          state.seedT = system._rr(spec.seedMin ?? 1.6, spec.seedMax ?? 2.2);
        } else {
          state.seedT = 0.4;
        }
      }
    }
    if (lastMineTickTime !== system.time) {
      lastMineTickTime = system.time;
      updateAllMines(system, dt, playing);
    }
  },

  onDeath(system, enemy) {
    destroyMinesForOwner(system, enemy, 0.6);
  },

  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!hitPos || !enemy || !enemy.alive) return 1;
    hatchWorldPos(enemy, _hatchWorld);
    const s = enemy.scale || enemy.spec.scale || 1;
    const r = HATCH_HIT_RADIUS * s;
    const dx = hitPos.x - _hatchWorld.x;
    const dy = hitPos.y - _hatchWorld.y;
    const dz = hitPos.z - _hatchWorld.z;
    if (dx * dx + dy * dy + dz * dz <= r * r) {
      return enemy.spec.hatchDamageMult ?? HATCH_DAMAGE_MULT;
    }
    return 1;
  },

  onRemove(system, enemy) {
    destroyMinesForOwner(system, enemy, 0.6);
  },

  onReset(system) {
    for (let i = mines.length - 1; i >= 0; i--) {
      removeMine(system, mines[i], null);
    }
    mines.length = 0;
    mineSeq = 0;
    lastMineTickTime = -1;
    disposeShared();
  },
};
