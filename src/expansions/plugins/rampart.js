// RAMPART ENGINEER plugin — tracked construction chassis that anchors up to
// two destructible energy barricades between itself and its resolved target.
// Barricades are plugin-owned expTargets; the rear backpack fabricator is a
// damage weak point. Everything is cleaned up idempotently on break, death,
// removal and run reset.
import * as THREE from 'three';
import { ENEMIES } from '../../config.js';

const MAX_BARRICADES = 2;
const BAR_WIDTH = 3.0;
const BAR_HEIGHT = 2.2;
const BAR_HALF_W = BAR_WIDTH * 0.5;
const BAR_HALF_D = 0.34;
const BAR_RADIUS = 1.4;
const BAR_HP = 140;
const BUILD_TIME = 1.2;
const INITIAL_BUILD_MIN = 1.2;
const INITIAL_BUILD_MAX = 1.8;
const REBUILD_MIN = 8.0;
const REBUILD_MAX = 10.0;
const RETRY_TIME = 1.2;
const WEAK_POINT_MULT = 1.65;
const WEAK_POINT_RADIUS = 0.78;
const BACKPACK_LOCAL = { x: 0, y: -0.28, z: 0.68 };
const PLAYER_CLEAR = 2.5;
const GATE_CLEAR_Z = 7.0;
const BEACON_CLEAR = 8.0;

// Module-level active barricade list (building + solid). Reset clears it.
const activeBarricades = [];
let nextBarricadeId = 1;

const _v1 = new THREE.Vector3();
const _bp = new THREE.Vector3();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function backpackWorldPos(enemy, out) {
  const s = enemy.scale || 1;
  const yaw = enemy.yaw || 0;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const lx = BACKPACK_LOCAL.x * s;
  const ly = BACKPACK_LOCAL.y * s;
  const lz = BACKPACK_LOCAL.z * s;
  out.set(
    enemy.pos.x + lx * cos + lz * sin,
    enemy.pos.y + ly,
    enemy.pos.z - lx * sin + lz * cos,
  );
  return out;
}

function updateBackpackWorld(enemy) {
  if (!enemy.backpackWorld) enemy.backpackWorld = new THREE.Vector3();
  backpackWorldPos(enemy, enemy.backpackWorld);
}

// ---------------------------------------------------------------------------
// Mesh
// ---------------------------------------------------------------------------

function buildMesh(system, typeId) {
  const spec = ENEMIES.types[typeId];
  const root = new THREE.Group();
  root.scale.setScalar(spec.scale);

  const accentBase = new THREE.MeshStandardMaterial({
    color: 0x31536b,
    roughness: 0.5,
    metalness: 0.35,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x06222e,
    emissive: 0x6ad9ff,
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

  // Root sits at centerH (1.2 m); local ground is y = -1.2 / 1.3 = -0.923.
  // Chassis is low and wide (~1.35 m tall overall).
  // ---- tracked running gear ------------------------------------------------
  for (const sx of [-1, 1]) {
    add(tilt, tire, 0.36, 0.44, 1.36, sx * 0.58, -0.68, 0);
    add(tilt, armor, 0.44, 0.11, 1.28, sx * 0.58, -0.44, 0.02);
  }
  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const wz of [-0.44, 0, 0.44]) {
      const wheel = new THREE.Mesh(system.wheelGeo, steel);
      wheel.scale.set(0.52, 0.72, 0.72);
      wheel.position.set(sx * 0.77, -0.68, wz);
      wheel.castShadow = true;
      tilt.add(wheel);
      wheels.push(wheel);
    }
  }

  // ---- armoured hull + cab ------------------------------------------------
  add(tilt, body, 0.92, 0.42, 1.02, 0, -0.5, -0.02);
  add(tilt, dark, 0.74, 0.18, 0.92, 0, -0.76, 0);
  add(tilt, body, 0.7, 0.38, 0.68, 0, -0.16, -0.02);
  add(tilt, armor, 0.82, 0.08, 0.74, 0, 0.06, -0.02);
  // sloped front glacis shutter
  add(tilt, steel, 0.96, 0.28, 0.1, 0, -0.36, -0.56, -0.42, 0, 0);
  // folded side/roof armor shutters
  for (const sx of [-1, 1]) {
    add(tilt, steel, 0.08, 0.46, 0.56, sx * 0.46, -0.1, 0.08, 0, 0, -sx * 0.42);
    add(tilt, armor, 0.56, 0.06, 0.3, sx * 0.17, 0.13, 0.18, 0.22, 0, 0);
  }

  // ---- sensor slit + eye glow ---------------------------------------------
  add(tilt, dark, 0.52, 0.17, 0.16, 0, -0.05, -0.43);
  add(tilt, eyeMat, 0.36, 0.05, 0.04, 0, -0.05, -0.52);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(system.eyeGeo, eyeMat);
    eye.scale.set(0.8, 0.55, 0.55);
    eye.position.set(sx * 0.15, -0.05, -0.51);
    tilt.add(eye);
  }

  // ---- rear backpack fabricator (weak point) ------------------------------
  // Backpack core sits at local (0, -0.28, 0.68): exposed at the rear (+Z).
  add(tilt, dark, 0.58, 0.64, 0.34, 0, -0.2, 0.52);
  add(tilt, armor, 0.46, 0.5, 0.28, 0, -0.18, 0.62);
  add(tilt, eyeMat, 0.26, 0.05, 0.12, 0, -0.1, 0.74);
  add(tilt, eyeMat, 0.3, 0.035, 0.04, 0, -0.24, 0.77);
  add(tilt, eyeMat, 0.3, 0.035, 0.04, 0, -0.34, 0.77);
  // fabricator arms / injector nozzles rising over the shoulder
  add(tilt, steel, 0.11, 0.44, 0.11, 0.29, 0.14, 0.5, 0.22, 0, 0);
  add(tilt, accentBase, 0.15, 0.08, 0.15, 0.29, 0.37, 0.55);
  add(tilt, dark, 0.1, 0.3, 0.1, -0.29, 0.06, 0.5, 0.18, 0, 0);
  add(tilt, accentBase, 0.13, 0.07, 0.13, -0.29, 0.22, 0.53);

  const eyeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0x6ad9ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      fog: false,
    }),
  );
  eyeGlow.scale.setScalar(0.65);
  eyeGlow.position.set(0, -0.04, -0.58);
  tilt.add(eyeGlow);

  const engineGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: system.fx.glowTexture,
      color: 0x6ad9ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      fog: false,
    }),
  );
  engineGlow.scale.setScalar(0.9);
  engineGlow.position.set(0, -0.12, 0.86);
  tilt.add(engineGlow);

  return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs: [], wheels, eyeGlow, engineGlow };
}

// ---------------------------------------------------------------------------
// Barricades (plugin-owned expTargets + meshes)
// ---------------------------------------------------------------------------

function laneLos(system, x0, z0, x1, z1) {
  const world = system.world;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (!(len > 0.5)) return false;
  const gy0 = world.groundHeightAt(x0, z0);
  const gy1 = world.groundHeightAt(x1, z1);
  const steps = Math.max(2, Math.ceil(len / 0.8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x0 + dx * t;
    const z = z0 + dz * t;
    if (!world.isLoadedAt(x, z) || world.inCanal(x, z)) return false;
    const gy = gy0 + (gy1 - gy0) * t;
    _v1.set(x, gy + 1.0, z);
    if (world.sphereHit(_v1, 0.22)) return false;
  }
  return true;
}

function gateBlockedZ(system, z) {
  const gates = system.game && system.game._hardGates;
  if (!Array.isArray(gates)) return false;
  for (let i = 0; i < gates.length; i++) {
    const gz = gates[i] && gates[i].z;
    if (Number.isFinite(gz) && Math.abs(z - gz) < GATE_CLEAR_Z) return true;
  }
  return false;
}

/** Validate a barricade footprint; returns the ground height or null. */
function footprintGround(system, owner, cx, cz, dirX, dirZ, rightX, rightZ, playerX, playerZ) {
  const world = system.world;
  if (!world.isLoadedAt(cx, cz)) return null;
  if (world.inCanal(cx, cz)) return null;
  if (Math.abs(cx) > 61) return null;
  if (cz < world.zMin + 6 || cz > world.zMax - 5) return null;
  const gy0 = world.groundHeightAt(cx, cz);
  if (gy0 < -0.15) return null;
  if (gateBlockedZ(system, cz)) return null;
  const beacon = world.target;
  if (beacon && Math.hypot(cx - beacon.x, cz - beacon.z) < (beacon.radius || 4.2) + BEACON_CLEAR) return null;

  // Stand-off from the Rampart itself and from the player.
  if (Math.hypot(cx - owner.pos.x, cz - owner.pos.z) < 2.2) return null;
  if (Math.hypot(cx - playerX, cz - playerZ) < PLAYER_CLEAR + 0.1) return null;
  // Closest point on the 3 m panel segment to the player.
  const pu = clamp((playerX - cx) * rightX + (playerZ - cz) * rightZ, -BAR_HALF_W, BAR_HALF_W);
  const nx = cx + rightX * pu;
  const nz = cz + rightZ * pu;
  if (Math.hypot(playerX - nx, playerZ - nz) < PLAYER_CLEAR + 0.1) return null;

  // Do not stack on other barricades or plugin expTargets.
  for (let i = 0; i < activeBarricades.length; i++) {
    const b = activeBarricades[i];
    if (Math.hypot(cx - b.x, cz - b.z) < 3.6) return null;
  }
  const exps = system.expTargets;
  if (Array.isArray(exps)) {
    for (let i = 0; i < exps.length; i++) {
      const t = exps[i];
      if (!t || !t.alive || !t.pos) continue;
      if (Math.hypot(cx - t.pos.x, cz - t.pos.z) < 2.4) return null;
    }
  }
  for (let i = 0; i < system.enemies.length; i++) {
    const other = system.enemies[i];
    if (!other || other === owner || !other.alive) continue;
    if (Math.hypot(cx - other.pos.x, cz - other.pos.z) < 1.7) return null;
  }

  // Sample the 3 m x ~0.7 m footprint at three depth bands so the panel never
  // clips blocks, cars, barrels, canal water or uneven ramps.
  for (let d = -1; d <= 1; d++) {
    const ox = dirX * d * 0.32;
    const oz = dirZ * d * 0.32;
    for (let u = -BAR_HALF_W; u <= BAR_HALF_W + 0.001; u += 0.5) {
      const sx = cx + rightX * u + ox;
      const sz = cz + rightZ * u + oz;
      if (!world.isLoadedAt(sx, sz) || world.inCanal(sx, sz)) return null;
      const gy = world.groundHeightAt(sx, sz);
      if (gy < -0.15 || Math.abs(gy - gy0) > 0.25) return null;
      _v1.set(sx, gy + 1.0, sz);
      if (world.sphereHit(_v1, 0.34)) return null;
      _v1.set(sx, gy + 0.75, sz);
      if (world.carHit(_v1, 0.3)) return null;
      if (world.barrelHit(_v1, 0.28)) return null;
    }
  }
  return gy0;
}

function createBarricade(system, owner, cx, cz, gy, yaw) {
  const id = nextBarricadeId++;
  const group = new THREE.Group();
  group.name = 'rampart_barricade';
  group.position.set(cx, gy, cz);
  group.rotation.y = yaw;

  const rise = new THREE.Group();
  group.add(rise);

  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x9feeff,
    wireframe: true,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const panelMat = new THREE.MeshBasicMaterial({
    color: 0x6ad9ff,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xb8f4ff,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const addBox = (mat, sx, sy, sz, x, y, z, visible = true) => {
    const m = new THREE.Mesh(system.unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.visible = visible;
    rise.add(m);
    return m;
  };

  // Posts: steel columns on dark feet + additive glow strips on both faces.
  for (const sx of [-1, 1]) {
    addBox(system.mats.dark, 0.34, 0.2, 0.34, sx * 1.42, 0.1, 0);
    addBox(system.mats.steel, 0.18, 2.2, 0.18, sx * 1.42, 1.15, 0);
    addBox(glowMat, 0.055, 1.95, 0.055, sx * 1.42, 1.15, 0.11);
    addBox(glowMat, 0.055, 1.95, 0.055, sx * 1.42, 1.15, -0.11);
  }
  const wirePanel = addBox(wireMat, BAR_WIDTH - 0.28, BAR_HEIGHT - 0.2, 0.07, 0, BAR_HEIGHT * 0.5, 0, true);
  const panel = addBox(panelMat, BAR_WIDTH - 0.28, BAR_HEIGHT - 0.2, 0.05, 0, BAR_HEIGHT * 0.5, 0.01, false);
  panel.renderOrder = 2;
  // Lattice energy ribs across the solid panel.
  for (const yy of [0.5, 1.15, 1.8]) {
    addBox(glowMat, BAR_WIDTH - 0.42, 0.05, 0.11, 0, yy, 0.04);
  }
  // Ground anchor glow strip.
  addBox(glowMat, BAR_WIDTH, 0.05, 0.46, 0, 0.035, 0);

  rise.scale.y = 0.14;
  system.group.add(group);

  const bar = {
    id,
    owner,
    x: cx,
    z: cz,
    gy,
    yaw,
    state: 'building',
    alive: true,
    disposed: false,
    buildT: 0,
    buildDur: BUILD_TIME,
    hp: BAR_HP,
    maxHp: BAR_HP,
    flash: 0,
    group,
    rise,
    wirePanel,
    panel,
    wireMat,
    panelMat,
    glowMat,
    target: null,
  };
  activeBarricades.push(bar);
  return bar;
}

function finalizeBarricade(system, enemy, bar) {
  if (!bar || bar.state !== 'building' || !bar.alive || bar.disposed) return;
  bar.state = 'solid';
  bar.buildT = bar.buildDur;
  bar.rise.scale.y = 1;
  bar.wirePanel.visible = false;
  bar.panel.visible = true;
  bar.panelMat.opacity = 0.46;
  bar.glowMat.opacity = 0.8;

  const target = {
    kind: 'rampart_barricade',
    id: `rampart_barricade_${bar.id}`,
    pos: new THREE.Vector3(bar.x, bar.gy + BAR_HEIGHT * 0.5, bar.z),
    radius: BAR_RADIUS,
    alive: true,
    hp: bar.hp,
    maxHp: bar.maxHp,
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    yaw: bar.yaw,
    halfWidth: BAR_HALF_W,
    halfDepth: BAR_HALF_D,
    ownerId: enemy.id,
    mesh: bar.group,
    takeDamage(amount, hitPos, dir, isBlast) {
      return damageBarricade(system, bar, amount, hitPos, dir, isBlast);
    },
    onUpdate(dt, playingNow) {
      if (bar.disposed || !bar.alive || bar.state !== 'solid') return;
      updateBarricade(system, bar, dt);
      if (playingNow) pushPlayerOut(system, bar);
    },
  };
  bar.target = target;
  if (typeof system.registerExpTarget === 'function') system.registerExpTarget(target);
  if (!Array.isArray(enemy.rampartOwned)) enemy.rampartOwned = [];
  if (!enemy.rampartOwned.includes(bar)) enemy.rampartOwned.push(bar);
  if (enemy.rampartBuilding === bar) enemy.rampartBuilding = null;
  enemy.rampartBuilds = (enemy.rampartBuilds || 0) + 1;
  enemy.rampartCooldown = REBUILD_MIN + system.rand() * (REBUILD_MAX - REBUILD_MIN);
  if (system.fx && system.fx.impactSparks) system.fx.impactSparks(target.pos, '#8fe9ff', 0.9);
  if (system.audio && system.audio.mineArm) system.audio.mineArm();
}

function disposeBarricade(system, bar, silent) {
  if (!bar || bar.disposed) return;
  bar.disposed = true;
  bar.alive = false;
  bar.state = 'broken';
  const target = bar.target;
  if (target) {
    target.alive = false;
    if (system && typeof system.unregisterExpTarget === 'function') system.unregisterExpTarget(target);
  }
  const ai = activeBarricades.indexOf(bar);
  if (ai >= 0) activeBarricades.splice(ai, 1);
  const owner = bar.owner;
  if (owner) {
    if (Array.isArray(owner.rampartOwned)) {
      const oi = owner.rampartOwned.indexOf(bar);
      if (oi >= 0) owner.rampartOwned.splice(oi, 1);
    }
    if (owner.rampartBuilding === bar) owner.rampartBuilding = null;
  }
  if (bar.group && bar.group.parent) bar.group.parent.remove(bar.group);
  if (bar.wireMat) bar.wireMat.dispose();
  if (bar.panelMat) bar.panelMat.dispose();
  if (bar.glowMat) bar.glowMat.dispose();
  bar.wireMat = null;
  bar.panelMat = null;
  bar.glowMat = null;
  bar.wirePanel = null;
  bar.panel = null;
  bar.group = null;
  bar.rise = null;
  if (!silent && system) {
    const fp = target && target.pos ? target.pos : { x: bar.x, y: bar.gy + 1.0, z: bar.z };
    if (system.fx && system.fx.impactSparks) system.fx.impactSparks(fp, '#8fe9ff', 1.4);
    if (system.fx && system.fx.dustPuff) system.fx.dustPuff(fp, 1.2);
    if (system.audio && system.audio.barricadeBreak) system.audio.barricadeBreak();
  }
}

function collapseOwnedBarricades(system, enemy) {
  if (!enemy) return;
  const owned = Array.isArray(enemy.rampartOwned) ? enemy.rampartOwned.slice() : [];
  for (let i = 0; i < owned.length; i++) disposeBarricade(system, owned[i], false);
  enemy.rampartOwned = [];
  if (enemy.rampartBuilding) {
    disposeBarricade(system, enemy.rampartBuilding, false);
    enemy.rampartBuilding = null;
  }
}

function damageBarricade(system, bar, amount, hitPos, dir, isBlast) {
  if (!bar || bar.disposed || !bar.alive || bar.state !== 'solid' || !(amount > 0)) {
    return { hit: false, killed: false };
  }
  bar.hp -= amount;
  if (bar.target) bar.target.hp = bar.hp;
  bar.flash = 1;
  if (bar.panelMat) bar.panelMat.opacity = 0.95;
  if (bar.glowMat) bar.glowMat.opacity = 0.95;
  const fp = hitPos && Number.isFinite(hitPos.x) ? hitPos : bar.target ? bar.target.pos : { x: bar.x, y: bar.gy + 1.0, z: bar.z };
  if (system.fx && system.fx.impactSparks) system.fx.impactSparks(fp, '#8fe9ff', isBlast ? 1.3 : 1.0);
  if (bar.hp <= 0) {
    disposeBarricade(system, bar, false);
    return { hit: true, killed: true };
  }
  return { hit: true, killed: false };
}

function updateBarricade(system, bar, dt) {
  if (!bar || bar.disposed || !bar.alive) return;
  const t = system.time || 0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.0 + bar.id * 1.9);
  bar.flash = Math.max(0, bar.flash - dt * 4.5);
  if (bar.state === 'building') {
    const k = clamp(bar.buildT / Math.max(0.01, bar.buildDur), 0, 1);
    bar.rise.scale.y = 0.14 + 0.86 * k;
    bar.wirePanel.visible = true;
    bar.wireMat.opacity = 0.5 + 0.35 * pulse;
    bar.panel.visible = k > 0.5;
    bar.panelMat.opacity = 0.08 + 0.18 * k + 0.05 * pulse;
    bar.glowMat.opacity = 0.35 + 0.4 * pulse + 0.25 * k;
  } else if (bar.state === 'solid') {
    bar.rise.scale.y = 1;
    bar.wirePanel.visible = false;
    bar.panel.visible = true;
    bar.panelMat.opacity = 0.4 + 0.1 * pulse + bar.flash * 0.45;
    bar.glowMat.opacity = 0.55 + 0.25 * pulse + bar.flash * 0.35;
  }
}

/** Circle-vs-oriented-rectangle pushout for the player while solid. */
function pushPlayerOut(system, bar) {
  const player = system.player;
  if (!player || !player.pos) return false;
  const p = player.pos;
  const gy = bar.gy;
  const height = BAR_HEIGHT;
  if (p.y >= gy + height - 0.05) return false;
  if (p.y + (player.height || 1.74) <= gy + 0.05) return false;
  const r = player.radius || 0.34;
  const sin = Math.sin(bar.yaw);
  const cos = Math.cos(bar.yaw);
  const dx = p.x - bar.x;
  const dz = p.z - bar.z;
  // World offset -> barricade local (x = along the panel, z = normal).
  let lx = dx * cos - dz * sin;
  let lz = dx * sin + dz * cos;
  const hx = BAR_HALF_W;
  const hz = BAR_HALF_D;
  if (Math.abs(lx) >= hx + r || Math.abs(lz) >= hz + r) return false;
  const penX = hx + r - Math.abs(lx);
  const penZ = hz + r - Math.abs(lz);
  let nx;
  let nz;
  if (penZ <= penX) {
    // Push out along the panel normal (local +Z faces the target/player side).
    const sign = lz < 0 ? -1 : 1;
    lz = sign * (hz + r);
    nx = sin * sign;
    nz = cos * sign;
  } else {
    const sign = lx < 0 ? -1 : 1;
    lx = sign * (hx + r);
    nx = cos * sign;
    nz = -sin * sign;
  }
  p.x = bar.x + lx * cos + lz * sin;
  p.z = bar.z - lx * sin + lz * cos;
  // Kill inward velocity so repeated input does not build up into the panel.
  if (player.vel) {
    const vn = player.vel.x * nx + player.vel.z * nz;
    if (vn < 0) {
      player.vel.x -= vn * nx;
      player.vel.z -= vn * nz;
    }
  }
  return true;
}

function tryStartBuild(system, enemy, tx, tz) {
  if (activeBarricades.length >= MAX_BARRICADES) return null;
  const px = enemy.pos.x;
  const pz = enemy.pos.z;
  const dx = tx - px;
  const dz = tz - pz;
  const D = Math.hypot(dx, dz);
  if (!(D > 4.8)) return null;
  const dirX = dx / D;
  const dirZ = dz / D;
  // Lane line-of-sight between the Rampart and its target.
  if (!laneLos(system, px, pz, tx, tz)) return null;
  const rightX = dirZ;
  const rightZ = -dirX;
  const player = system.player.pos;
  const sList = [D * 0.42, D * 0.42 + 1.0, D * 0.42 - 1.0, D * 0.55, D * 0.32, 3.4, 4.6, 5.8, 6.8];
  const latList = [0, 0.85, -0.85];
  for (let li = 0; li < latList.length; li++) {
    const lat = latList[li];
    for (let si = 0; si < sList.length; si++) {
      const s = sList[si];
      if (!(s >= 2.2 && s <= D - 2.6)) continue;
      const cx = px + dirX * s + rightX * lat;
      const cz = pz + dirZ * s + rightZ * lat;
      const gy = footprintGround(system, enemy, cx, cz, dirX, dirZ, rightX, rightZ, player.x, player.z);
      if (gy === null) continue;
      return createBarricade(system, enemy, cx, cz, gy, Math.atan2(dirX, dirZ));
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Plugin hooks
// ---------------------------------------------------------------------------

export default {
  id: 'rampart',

  buildMesh,

  init(system, enemy) {
    enemy.rampartCooldown = system._rr(INITIAL_BUILD_MIN, INITIAL_BUILD_MAX);
    enemy.rampartBuilding = null;
    enemy.rampartOwned = [];
    enemy.rampartBuilds = 0;
    updateBackpackWorld(enemy);
    system._rampartBarricades = activeBarricades;
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    // Base handles A* nav, facing, flash/tilt; noShoot in the def keeps the
    // shared firing helper silent.
    system._updateGroundEnemy(enemy, dt, playing, tx, ty, tz);

    // Track + wheel animation.
    const hsp = Math.hypot(enemy.vel.x, enemy.vel.z);
    const spin = hsp * dt * 3.0;
    for (let i = 0; i < enemy.wheels.length; i++) enemy.wheels[i].rotation.x -= spin;

    updateBackpackWorld(enemy);

    // Solid barricade visuals + player collision are driven from the
    // expTarget.onUpdate hook so they stay active even while the Rampart owner
    // is stunned (the generic stun branch skips plugin.update).
    if (!playing) return;

    // Build telegraph: rises over BUILD_TIME then becomes solid + expTarget.
    const building = enemy.rampartBuilding;
    if (building && building.alive && building.state === 'building') {
      building.buildT += dt;
      updateBarricade(system, building, dt);
      if (building.buildT >= building.buildDur) finalizeBarricade(system, enemy, building);
      return;
    }
    if (building && building.state !== 'building') enemy.rampartBuilding = null;

    enemy.rampartCooldown -= dt;
    if (enemy.rampartCooldown > 0) return;
    if (activeBarricades.length >= MAX_BARRICADES) {
      enemy.rampartCooldown = RETRY_TIME;
      return;
    }
    const bar = tryStartBuild(system, enemy, tx, tz);
    if (bar) {
      enemy.rampartBuilding = bar;
      enemy.rampartCooldown = RETRY_TIME;
    } else {
      enemy.rampartCooldown = RETRY_TIME;
    }
  },

  onDeath(system, enemy, byPlayer, hitPos) {
    collapseOwnedBarricades(system, enemy);
  },

  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!hitPos) return 1;
    backpackWorldPos(enemy, _bp);
    const dx = hitPos.x - _bp.x;
    const dy = hitPos.y - _bp.y;
    const dz = hitPos.z - _bp.z;
    if (dx * dx + dy * dy + dz * dz <= WEAK_POINT_RADIUS * WEAK_POINT_RADIUS) return WEAK_POINT_MULT;
    return 1;
  },

  onRemove(system, enemy) {
    collapseOwnedBarricades(system, enemy);
  },

  onReset(system) {
    for (let i = activeBarricades.length - 1; i >= 0; i--) {
      disposeBarricade(system, activeBarricades[i], true);
    }
    activeBarricades.length = 0;
    nextBarricadeId = 1;
    if (system) system._rampartBarricades = activeBarricades;
  },
};
