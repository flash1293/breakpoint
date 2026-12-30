// MAGCRANE — ground T4 heavy elite / mini-boss expansion enemy.
// Four-legged yard-crane walker: magnetically locks a scrap prop, lifts it and
// hurls it along a marked ballistic arc. Breaking the CRANE ARM weak point
// permanently disables hurling and forces a slow close-range stomp loop.
import * as THREE from 'three';
import { CANAL, ENEMIES } from '../../config.js';

const MAG_COLOR = 0x7fe8ff;

const FIRST_COOLDOWN_MIN = 2.6;
const FIRST_COOLDOWN_MAX = 3.8;
const COOLDOWN_MIN = 5.5;
const COOLDOWN_MAX = 7.0;
const LOCK_DURATION_MIN = 1.25;
const LOCK_DURATION_MAX = 1.4;
const LIFT_DURATION = 0.52;

const PROP_GRAVITY = 24;
const PROP_RADIUS = 1.3;
const PROP_VISUAL_SCALE = 1.5;
const PROP_GROUND_OFFSET = 0.58;
const PROP_HIT_RADIUS = 1.45;
const PROP_MAX_EXTRA_LIFE = 1.2;
const PROP_BLAST_RADIUS = 5.45;
const PROP_BLOCK_DAMAGE = 200;
const PROP_PLAYER_DAMAGE = 18;
const PROP_ENEMY_DAMAGE = 145;
const PROP_DIRECT_DEPLOY_DAMAGE = 24;
const PROP_DEPLOY_SPLASH_DAMAGE = 12;
const PROP_DIRECT_PLAYER_FALLBACK = 20;
const PROP_POOL_SIZE = 2; // max 1 held + 1 in flight

const STOMP_TRIGGER_RANGE = 5.6;
const STOMP_RADIUS = 5.8;
const STOMP_WINDUP = 0.8;
const STOMP_COOLDOWN = 1.15;
const STOMP_PLAYER_DAMAGE = 19;
const STOMP_KNOCKBACK = 9.5;
const STOMP_DEPLOYABLE_DAMAGE = 24;
const STOMP_SHOCK_RADIUS = 3.8;
const STOMP_SHOCK_BLOCK_DAMAGE = 100;
const STOMP_APPROACH_DIST = 4.4;

const ARC_DOT_COUNT = 8;
const DEFAULT_CLAW_OFFSET = [0.86, 0.6, -0.62];

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

// One shared unit ring geometry (scaled per telegraph ring) matches the helper
// pattern used by the built-in ground warn rings.
const MAG_RING_GEO = new THREE.RingGeometry(0.9, 1.0, 40);
MAG_RING_GEO.rotateX(-Math.PI / 2);

// Reused scratch vectors (no per-frame allocations in update).
const _UP = new THREE.Vector3(0, 1, 0);
const _claw = new THREE.Vector3();
const _propPos = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _probe = new THREE.Vector3();
const _impact = new THREE.Vector3();

// Module-level scrap prop pool: up to PROP_POOL_SIZE pooled prop groups shared
// by whichever Magcrane is active. Built from system helper geometries/materials.
let propPool = null;

function buildPropVisual(system) {
  const { body, dark, steel, armor, tire } = system.mats;
  const root = new THREE.Group();
  root.name = 'magcrane-prop';
  // Inner rig carries the larger held/prop scale; the root stays at unit scale
  // so lift pulse / flight resets animate without losing the size boost.
  const rig = new THREE.Group();
  rig.name = 'magcrane-prop-rig';
  rig.scale.setScalar(PROP_VISUAL_SCALE);
  root.add(rig);
  const add = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(system.unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    rig.add(m);
    return m;
  };
  // Crushed car / block slab: flattened chassis, caved roof, bent tail, four
  // busted wheels, and one ragged slab resting on the dented deck.
  add(armor, 1.75, 0.18, 1.02, 0, 0.02, 0);
  add(body, 1.6, 0.34, 0.9, 0, 0.22, 0);
  add(dark, 0.86, 0.12, 0.8, 0.16, 0.46, 0, 0.05, 0, 0.16);
  add(dark, 0.5, 0.16, 0.84, 0.72, 0.36, 0, 0, 0, 0.34);
  add(steel, 0.3, 0.34, 0.88, -0.78, 0.32, 0, 0, 0, -0.2);
  add(steel, 0.12, 0.14, 1.02, 0.93, 0.14, 0);
  add(armor, 0.5, 0.2, 0.42, -0.24, 0.54, 0.18, 0.3, 0.5, 0.1);
  for (const wx of [-0.52, 0.54]) {
    for (const wz of [-0.5, 0.5]) {
      const w = new THREE.Mesh(system.wheelGeo, tire);
      w.scale.set(0.92, 0.9, 0.92);
      w.rotation.y = Math.PI / 2;
      w.position.set(wx, -0.175, wz);
      w.castShadow = true;
      rig.add(w);
    }
  }
  const glow = new THREE.Sprite(system.glowMats.magcrane);
  glow.scale.setScalar(2.6);
  glow.position.set(0, 0.45, 0);
  glow.visible = false;
  rig.add(glow);
  root.visible = false;
  return { root, glow };
}

function ensurePropPool(system) {
  if (propPool) return propPool;
  const group = new THREE.Group();
  group.name = 'magcrane-props';
  system.group.add(group);
  const items = [];
  for (let i = 0; i < PROP_POOL_SIZE; i++) {
    const visual = buildPropVisual(system);
    group.add(visual.root);
    items.push({
      root: visual.root,
      glow: visual.glow,
      active: false,
      mode: 'idle',
      owner: null,
      age: 0,
      life: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      spinX: 0,
      spinZ: 0,
    });
  }
  propPool = { group, items };
  return propPool;
}

function acquireProp(system) {
  const pool = ensurePropPool(system);
  for (let i = 0; i < pool.items.length; i++) {
    const item = pool.items[i];
    if (!item.active) return item;
  }
  return null;
}

function releasePropItem(item) {
  if (!item) return;
  item.active = false;
  item.mode = 'idle';
  item.owner = null;
  item.age = 0;
  item.life = 0;
  item.vx = 0;
  item.vy = 0;
  item.vz = 0;
  item.root.visible = false;
  item.root.position.set(0, 0, 0);
  item.root.rotation.set(0, 0, 0);
  item.root.scale.setScalar(1);
  if (item.glow) item.glow.visible = false;
}

function releaseOwnedProps(e) {
  if (!propPool) return;
  const items = propPool.items;
  for (let i = 0; i < items.length; i++) {
    if (items[i].active && items[i].owner === e) releasePropItem(items[i]);
  }
}

function createFx(system) {
  const group = new THREE.Group();
  group.name = 'magcrane-fx';
  system.group.add(group);

  const beamMat = new THREE.MeshBasicMaterial({
    color: MAG_COLOR,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: MAG_COLOR,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });

  const beam = new THREE.Mesh(system.lineGeo, beamMat);
  beam.visible = false;
  beam.frustumCulled = false;
  beam.renderOrder = 5;
  group.add(beam);

  const arcA = new THREE.Mesh(system.lineGeo, beamMat);
  arcA.visible = false;
  arcA.frustumCulled = false;
  arcA.renderOrder = 5;
  group.add(arcA);

  const arcB = new THREE.Mesh(system.lineGeo, beamMat);
  arcB.visible = false;
  arcB.frustumCulled = false;
  arcB.renderOrder = 5;
  group.add(arcB);

  const ring = new THREE.Mesh(MAG_RING_GEO, ringMat);
  ring.visible = false;
  ring.frustumCulled = false;
  ring.renderOrder = 4;
  group.add(ring);

  const groundGlow = new THREE.Sprite(system.glowMats.magcrane);
  groundGlow.visible = false;
  groundGlow.scale.setScalar(3.2);
  group.add(groundGlow);

  const dots = [];
  for (let i = 0; i < ARC_DOT_COUNT; i++) {
    const dot = new THREE.Mesh(system.orbGeo, system.orbMats.magcrane);
    dot.visible = false;
    dot.frustumCulled = false;
    dot.scale.setScalar(1.05);
    group.add(dot);
    dots.push(dot);
  }

  return { group, beamMat, ringMat, beam, arcA, arcB, ring, groundGlow, dots };
}

function hideLaunchFx(fx) {
  if (!fx) return;
  fx.beam.visible = false;
  fx.arcA.visible = false;
  fx.arcB.visible = false;
  fx.groundGlow.visible = false;
  fx.ring.visible = false;
}

function hideDots(fx) {
  if (!fx) return;
  for (let i = 0; i < fx.dots.length; i++) fx.dots[i].visible = false;
}

function hideFlightFx(fx) {
  if (!fx) return;
  fx.ring.visible = false;
  hideDots(fx);
}

function clawWorldPos(e, out) {
  const s = e.scale || e.spec.scale || 1;
  const off = (e.mag && e.mag.clawOff) || DEFAULT_CLAW_OFFSET;
  const ox = off[0] * s;
  const oy = off[1] * s;
  const oz = off[2] * s;
  const cosY = Math.cos(e.yaw || 0);
  const sinY = Math.sin(e.yaw || 0);
  out.set(e.pos.x + ox * cosY + oz * sinY, e.pos.y + oy, e.pos.z - ox * sinY + oz * cosY);
  return out;
}

function orientBeam(mesh, a, b, thick) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 0.001;
  mesh.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
  _beamDir.set(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(_UP, _beamDir);
  mesh.scale.set(thick, len, thick);
}

function updateMagnetBeam(system, e, fx, claw, prop) {
  const dx = prop.x - claw.x;
  const dy = prop.y - claw.y;
  const dz = prop.z - claw.z;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  orientBeam(fx.beam, claw, prop, 0.055);
  const amp = Math.min(0.55, len * 0.09);
  _mid.set(
    (claw.x + prop.x) * 0.5 + system._rr(-amp, amp),
    (claw.y + prop.y) * 0.5 + system._rr(-amp * 0.7, amp * 0.7),
    (claw.z + prop.z) * 0.5 + system._rr(-amp, amp),
  );
  orientBeam(fx.arcA, claw, _mid, 0.026);
  orientBeam(fx.arcB, _mid, prop, 0.026);
  fx.beam.visible = true;
  fx.arcA.visible = true;
  fx.arcB.visible = true;
  fx.beamMat.opacity = 0.68 + 0.24 * Math.sin(system.time * 18 + e.phase);
}

function findScrapSpot(system, e, tx, tz, m) {
  const world = system.world;
  const ex = e.pos.x;
  const ez = e.pos.z;
  const baseAng = Math.atan2(tz - ez, tx - ex);
  const angOffs = [0, 0.85, -0.85, 1.6, -1.6, 2.35, -2.35];
  const dists = [5.6, 6.8, 4.9, 7.6];
  for (let di = 0; di < dists.length; di++) {
    for (let ai = 0; ai < angOffs.length; ai++) {
      const a = baseAng + angOffs[ai];
      const d = dists[di];
      const x = ex + Math.cos(a) * d;
      const z = ez + Math.sin(a) * d;
      if (Math.abs(x) > 62 || z < world.zMin + 3 || z > world.zMax - 3) continue;
      if (!world.isLoadedAt(x, z)) continue;
      if (world.inCanal(x, z)) continue;
      const gy = world.groundHeightAt(x, z);
      _probe.set(x, gy + 0.9, z);
      if (world.sphereHit(_probe, 1.05)) continue;
      if (world.carHit(_probe, 1.0)) continue;
      if (world.barrelHit(_probe, 0.9)) continue;
      if (system._deployableOverlap && system._deployableOverlap(x, gy + 0.8, z, 0.9)) continue;
      if (Math.hypot(x - tx, z - tz) < 2.2) continue;
      m.lockX = x;
      m.lockY = gy;
      m.lockZ = z;
      return true;
    }
  }
  return false;
}

function cancelHeldProp(system, e, extraCd = 1.2) {
  const m = e.mag;
  if (!m) return;
  if (m.prop) {
    releasePropItem(m.prop);
    m.prop = null;
  }
  m.lockT = 0;
  m.liftT = 0;
  if (m.state === 'lock' || m.state === 'lift') m.state = 'idle';
  hideLaunchFx(m.fx);
  m.cd = Math.max(m.cd, extraCd);
}

function interruptWindup(system, e) {
  const m = e.mag;
  if (!m) return;
  let interrupted = false;
  if (m.state === 'lock' || m.state === 'lift') {
    if (m.prop) {
      releasePropItem(m.prop);
      m.prop = null;
    }
    m.lockT = 0;
    m.liftT = 0;
    m.state = 'idle';
    hideLaunchFx(m.fx);
    interrupted = true;
  } else if (m.state === 'stomp') {
    m.stompT = 0;
    m.state = 'idle';
    hideLaunchFx(m.fx);
    interrupted = true;
  }
  if (interrupted) m.cd = Math.max(m.cd, 1.8);
}

function startMagnetLock(system, e, tx, tz) {
  const m = e.mag;
  if (!findScrapSpot(system, e, tx, tz, m)) return false;
  const item = acquireProp(system);
  if (!item) return false;
  item.active = true;
  item.mode = 'lock';
  item.owner = e;
  item.age = 0;
  item.life = 0;
  item.vx = 0;
  item.vy = 0;
  item.vz = 0;
  item.yaw = system._rr(0, Math.PI * 2);
  item.x = m.lockX;
  item.y = m.lockY + PROP_GROUND_OFFSET;
  item.z = m.lockZ;
  item.root.position.set(item.x, item.y, item.z);
  item.root.rotation.set(0, item.yaw, 0);
  item.root.scale.setScalar(1);
  item.root.visible = true;
  if (item.glow) item.glow.visible = true;
  m.prop = item;
  m.state = 'lock';
  m.lockT = 0;
  m.lockMax = system._rr(LOCK_DURATION_MIN, LOCK_DURATION_MAX);
  m.cd = system._rr(COOLDOWN_MIN, COOLDOWN_MAX);
  e.fireFlash = 1;
  hideDots(m.fx);
  if (system.audio) {
    if (typeof system.audio.bulwarkCharge === 'function') system.audio.bulwarkCharge(m.lockMax);
    else if (typeof system.audio.rammerCharge === 'function') system.audio.rammerCharge(m.lockMax);
  }
  return true;
}

function startStomp(system, e) {
  const m = e.mag;
  m.state = 'stomp';
  m.stompT = 0;
  m.stompMax = STOMP_WINDUP;
  e.fireFlash = 1;
  if (system.audio) {
    if (typeof system.audio.giantCharge === 'function') system.audio.giantCharge(STOMP_WINDUP);
    else if (typeof system.audio.rammerCharge === 'function') system.audio.rammerCharge(STOMP_WINDUP);
  }
}

function updateLiftProp(system, e) {
  const m = e.mag;
  const item = m.prop;
  if (!item) return;
  clawWorldPos(e, _claw);
  const k = clamp(m.liftT / Math.max(0.01, m.liftMax), 0, 1);
  const ease = k * k * (3 - 2 * k);
  item.x = lerp(m.lockX, _claw.x, ease);
  item.y = lerp(m.lockY + PROP_GROUND_OFFSET, _claw.y, ease);
  item.z = lerp(m.lockZ, _claw.z, ease);
  item.root.position.set(item.x, item.y, item.z);
  item.root.rotation.set(0, item.yaw + ease * 0.6, 0);
  item.root.scale.setScalar(1 + 0.04 * Math.sin(m.liftT * 24));
}

function launchHurl(system, e, tx, ty, tz) {
  const m = e.mag;
  const item = m.prop;
  if (!item) {
    m.state = 'idle';
    return;
  }
  const spec = e.spec;
  const world = system.world;
  const player = system.player;
  clawWorldPos(e, _claw);
  const ox = _claw.x;
  const oy = _claw.y;
  const oz = _claw.z;
  const aggro = typeof system._aggroTarget === 'function' ? system._aggroTarget(e) : null;
  const dist0 = Math.hypot(tx - ox, tz - oz) || 1;
  const estLead = clamp(0.55 * clamp(0.8 + dist0 / 28, 1.0, 1.6), 0.2, 0.8);
  const leadVx = aggro || !player ? 0 : player.vel.x;
  const leadVz = aggro || !player ? 0 : player.vel.z;
  const targetX = clamp(tx + leadVx * estLead, -62.5, 62.5);
  const targetZ = clamp(tz + leadVz * estLead, world.zMin + 3, world.zMax - 3);
  const targetGroundY = world.groundHeightAt(targetX, targetZ);
  const targetY = targetGroundY + PROP_GROUND_OFFSET;
  const dist = Math.hypot(targetX - ox, targetZ - oz) || 1;
  const T = clamp(0.8 + dist / 28, 1.0, 1.6);
  const vx = (targetX - ox) / T;
  const vz = (targetZ - oz) / T;
  const vy = (targetY - oy) / T + 0.5 * PROP_GRAVITY * T;

  m.prop = null;
  item.active = true;
  item.mode = 'flight';
  item.owner = e;
  item.age = 0;
  item.life = T + PROP_MAX_EXTRA_LIFE;
  item.x = ox;
  item.y = oy;
  item.z = oz;
  item.vx = vx;
  item.vy = vy;
  item.vz = vz;
  item.yaw = item.yaw || 0;
  item.spinX = system._rr(3.5, 6.5) * (system.rand() > 0.5 ? 1 : -1);
  item.spinZ = system._rr(3.0, 5.5) * (system.rand() > 0.5 ? 1 : -1);
  if (item.glow) item.glow.visible = false;
  item.root.position.set(ox, oy, oz);
  item.root.scale.setScalar(1);
  item.root.rotation.set(0, item.yaw, 0);

  m.flight = item;
  m.state = 'flight';
  m.targetX = targetX;
  m.targetY = targetY;
  m.targetZ = targetZ;
  m.targetGroundY = targetGroundY;
  m.flightTime = T;
  m.liftT = 0;
  m.lockT = 0;

  // Marked ballistic arc: static dots along the exact launch parabola.
  const fx = m.fx;
  hideLaunchFx(fx);
  for (let i = 0; i < fx.dots.length; i++) {
    const t = (T * (i + 1)) / (fx.dots.length + 1);
    const dot = fx.dots[i];
    dot.position.set(
      ox + vx * t,
      oy + vy * t - 0.5 * PROP_GRAVITY * t * t,
      oz + vz * t,
    );
    dot.scale.setScalar(1.35);
    dot.visible = true;
  }
  // Ground marker at the resolved landing point.
  fx.ring.visible = true;
  fx.ring.position.set(targetX, targetGroundY + 0.09, targetZ);
  fx.ring.scale.set(3.0, 1, 3.0);
  fx.ringMat.opacity = 0.7;
  fx.groundGlow.visible = true;
  fx.groundGlow.position.set(targetX, targetGroundY + 0.55, targetZ);
  fx.groundGlow.scale.setScalar(3.6);
  e.fireFlash = 1;
  if (system.audio) {
    if (typeof system.audio.artilleryFire === 'function') system.audio.artilleryFire();
    else if (typeof system.audio.enemyShot === 'function') system.audio.enemyShot(true);
  }
  if (spec && system.fx && typeof system.fx.impactSparks === 'function') {
    system.fx.impactSparks(_claw, '#7fe8ff', 1.1);
  }
}

function finishFlight(system, e, item, playing, hitPlayer, hitDep, hitWater, vanished) {
  const m = e.mag;
  const spec = e.spec;
  const active = playing && system.game && system.game.state === 'playing';
  _impact.set(item.x, item.y, item.z);
  if (active) {
    if (hitWater && system.fx && typeof system.fx.waterSplash === 'function') {
      system.fx.waterSplash(_impact.clone(), 1.2);
    }
    if (hitPlayer && system.player && !system.player.dead) {
      const direct = spec.directPlayerDamage ?? PROP_DIRECT_PLAYER_FALLBACK;
      if (system.game.hurtPlayer) system.game.hurtPlayer(direct, _impact, 8.0, 0.62);
    }
    if (hitDep && typeof system._damageDeployable === 'function') {
      system._damageDeployable(hitDep, PROP_DIRECT_DEPLOY_DAMAGE, e, _impact.clone());
    }
    if (typeof system._damageDeployablesArea === 'function') {
      system._damageDeployablesArea(_impact, PROP_BLAST_RADIUS, PROP_DEPLOY_SPLASH_DAMAGE, e);
    }
    if (!vanished) {
      if (system.fx && typeof system.fx.impactSparks === 'function') {
        system.fx.impactSparks(_impact, '#7fe8ff', 1.6);
      }
      if (system.game && typeof system.game.enemyExplode === 'function') {
        system.game.enemyExplode(_impact.clone(), {
          radius: PROP_BLAST_RADIUS,
          blockDamage: PROP_BLOCK_DAMAGE,
          playerDamage: PROP_PLAYER_DAMAGE,
          death: false,
          color: spec.color,
        });
      }
      if (typeof system.applyExplosion === 'function') {
        system.applyExplosion(_impact.clone(), PROP_BLAST_RADIUS, PROP_ENEMY_DAMAGE, 1.0);
      }
    }
  }
  releasePropItem(item);
  m.flight = null;
  m.state = 'idle';
  m.lockT = 0;
  m.liftT = 0;
  hideLaunchFx(m.fx);
  hideFlightFx(m.fx);
}

function updateFlight(system, e, dt, playing) {
  const m = e.mag;
  const item = m.flight;
  if (!item || !item.active) {
    m.flight = null;
    m.state = 'idle';
    hideFlightFx(m.fx);
    return;
  }
  const world = system.world;
  const player = system.player;
  item.age += dt;
  const speed = Math.hypot(item.vx, item.vy, item.vz);
  const steps = Math.max(1, Math.min(8, Math.ceil((speed * dt) / 0.5)));
  const h = dt / steps;
  let impact = false;
  let hitPlayer = false;
  let hitDep = null;
  let hitWater = false;
  let vanished = false;
  for (let s = 0; s < steps && !impact; s++) {
    item.vy -= PROP_GRAVITY * h;
    item.x += item.vx * h;
    item.y += item.vy * h;
    item.z += item.vz * h;

    if (playing && player && !player.dead) {
      const pdx = item.x - player.pos.x;
      const pdz = item.z - player.pos.z;
      const pdy = player.pos.y + 1.0 - item.y;
      const pr = PROP_HIT_RADIUS + 0.45;
      if (pdx * pdx + pdz * pdz <= pr * pr && Math.abs(pdy) <= 1.8) {
        hitPlayer = true;
        impact = true;
        break;
      }
    }

    if (world.inCanal(item.x, item.z) && item.y <= CANAL.water + 0.35) {
      item.y = CANAL.water + 0.35;
      hitWater = true;
      impact = true;
      break;
    }
    const gy = world.groundHeightAt(item.x, item.z);
    if (item.y <= gy + PROP_GROUND_OFFSET) {
      item.y = gy + PROP_GROUND_OFFSET;
      impact = true;
      break;
    }
    _probe.set(item.x, item.y, item.z);
    if (world.outOfBounds(_probe, 8, 78)) {
      vanished = true;
      impact = true;
      break;
    }
    if (world.hitsPerimeter(_probe, 0.34, 1.45)) {
      impact = true;
      break;
    }
    if (world.sphereHit(_probe, PROP_HIT_RADIUS * 0.68)) {
      impact = true;
      break;
    }
    if (world.carHit(_probe, PROP_HIT_RADIUS * 0.65)) {
      impact = true;
      break;
    }
    if (world.barrelHit(_probe, PROP_HIT_RADIUS * 0.55)) {
      impact = true;
      break;
    }
    if (system._deployableOverlap) {
      const dep = system._deployableOverlap(item.x, item.y, item.z, PROP_HIT_RADIUS * 0.5);
      if (dep) {
        hitDep = dep;
        impact = true;
        break;
      }
    }
  }

  if (!impact && item.age >= item.life) impact = true;

  if (impact) {
    finishFlight(system, e, item, playing, hitPlayer, hitDep, hitWater, vanished);
    return;
  }

  // In-flight visual: tumbling prop, arc dots and pulsing landing marker.
  item.root.position.set(item.x, item.y, item.z);
  item.root.rotation.x = item.age * item.spinX;
  item.root.rotation.z = item.age * item.spinZ;
  item.root.rotation.y = item.yaw + item.age * 1.1;
  const fx = m.fx;
  fx.beam.visible = false;
  fx.arcA.visible = false;
  fx.arcB.visible = false;
  fx.ring.visible = true;
  fx.ring.position.set(m.targetX, m.targetGroundY + 0.09, m.targetZ);
  const pulse = 0.5 + 0.5 * Math.sin(system.time * 14 + e.phase);
  const rs = 2.9 + pulse * 0.35;
  fx.ring.scale.set(rs, 1, rs);
  fx.ringMat.opacity = 0.5 + pulse * 0.35;
  fx.groundGlow.visible = true;
  fx.groundGlow.position.set(m.targetX, m.targetGroundY + 0.55, m.targetZ);
  fx.groundGlow.scale.setScalar(3.5 + pulse * 0.45);
  for (let i = 0; i < fx.dots.length; i++) {
    const dot = fx.dots[i];
    dot.visible = true;
    dot.scale.setScalar(1.22 + 0.3 * Math.sin(system.time * 10 + i * 0.9));
  }
}

function resolveStomp(system, e, playing) {
  const m = e.mag;
  const spec = e.spec;
  const world = system.world;
  const game = system.game;
  const active = playing && game && game.state === 'playing';
  const gy = world.groundHeightAt(e.pos.x, e.pos.z);
  if (active) {
    const pl = system.player.pos;
    const d = Math.hypot(pl.x - e.pos.x, pl.z - e.pos.z);
    if (d <= STOMP_RADIUS + 0.5 && Math.abs(pl.y - gy) < 3.2) {
      if (game.hurtPlayer) game.hurtPlayer(STOMP_PLAYER_DAMAGE, e.pos, STOMP_KNOCKBACK, 0.6);
    }
    if (typeof system._damageDeployablesArea === 'function') {
      system._damageDeployablesArea(e.pos, STOMP_RADIUS, STOMP_DEPLOYABLE_DAMAGE, e);
    }
    if (system.fx && typeof system.fx.impactSparks === 'function') {
      _impact.set(e.pos.x, gy + 0.35, e.pos.z);
      system.fx.impactSparks(_impact, '#7fe8ff', 1.5);
    }
    if (typeof game.enemyExplode === 'function') {
      _impact.set(e.pos.x, gy + 0.35, e.pos.z);
      game.enemyExplode(_impact.clone(), {
        radius: STOMP_SHOCK_RADIUS,
        blockDamage: STOMP_SHOCK_BLOCK_DAMAGE,
        playerDamage: 0,
        death: false,
        color: spec.color,
      });
    }
    if (system.audio) {
      if (typeof system.audio.giantStomp === 'function') system.audio.giantStomp(0.8);
      else if (typeof system.audio.rammerImpact === 'function') system.audio.rammerImpact(0.72);
    }
  }
  m.state = 'idle';
  m.stompT = 0;
  m.stompCd = STOMP_COOLDOWN;
  hideLaunchFx(m.fx);
}

function darkenArm(rig) {
  if (!rig) return;
  if (rig.armMat) {
    rig.armMat.color.setHex(0x1b1e22);
    rig.armMat.roughness = 0.82;
    rig.armMat.metalness = 0.25;
    rig.armMat.emissive.setHex(0x000000);
    rig.armMat.emissiveIntensity = 0;
  }
  if (rig.clawMat) {
    rig.clawMat.color.setHex(0x181b1e);
    rig.clawMat.emissive.setHex(0x000000);
    rig.clawMat.emissiveIntensity = 0;
  }
  if (rig.clawGlow) rig.clawGlow.visible = false;
}

function disarmCrane(system, e) {
  const m = e.mag;
  if (!m || m.armBroken) return;
  m.armBroken = true;
  e.fireFlash = 1;
  darkenArm(m.rig);
  if (m.state === 'lock' || m.state === 'lift') {
    if (m.prop) {
      releasePropItem(m.prop);
      m.prop = null;
    }
    m.lockT = 0;
    m.liftT = 0;
    m.state = 'idle';
    hideLaunchFx(m.fx);
  } else if (m.state === 'stomp') {
    m.stompT = 0;
    m.state = 'idle';
    hideLaunchFx(m.fx);
  }
  e.prefDist = STOMP_APPROACH_DIST;
  m.stompCd = Math.max(m.stompCd, 0.35);
  m.cd = Math.max(m.cd, 1.0);
}

function disposeCustomMats(e) {
  const m = e && e.mag;
  if (!m || m.disposed) return;
  m.disposed = true;
  const mats = m.customMats;
  if (!mats) return;
  for (let i = 0; i < mats.length; i++) {
    const mat = mats[i];
    if (mat && typeof mat.dispose === 'function') mat.dispose();
  }
  m.customMats = null;
}

function cleanupEnemy(system, e) {
  if (!e || !e.mag) return;
  const m = e.mag;
  if (m.prop) {
    releasePropItem(m.prop);
    m.prop = null;
  }
  if (m.flight) {
    // Death/remove/reset cleans in-flight props without applying damage.
    releasePropItem(m.flight);
    m.flight = null;
  }
  releaseOwnedProps(e);
  m.state = 'idle';
  m.lockT = 0;
  m.liftT = 0;
  m.stompT = 0;
  const fx = m.fx;
  if (fx) {
    hideLaunchFx(fx);
    hideFlightFx(fx);
    if (fx.group && fx.group.parent) fx.group.parent.remove(fx.group);
  }
  disposeCustomMats(e);
}

const plugin = {
  id: 'magcrane',

  buildMesh(system, typeId) {
    const spec = ENEMIES.types[typeId];
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: 0x2f7f9e,
      roughness: 0.46,
      metalness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x06202b,
      emissive: MAG_COLOR,
      emissiveIntensity: 3.2,
      roughness: 0.28,
    });
    const armMat = new THREE.MeshStandardMaterial({
      color: 0x596571,
      roughness: 0.42,
      metalness: 0.62,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x7fe8ff,
      emissive: MAG_COLOR,
      emissiveIntensity: 1.7,
      roughness: 0.3,
      metalness: 0.35,
    });
    const { body, dark, steel, armor, tire } = system.mats;

    const tilt = new THREE.Group();
    root.add(tilt);
    const gy = -spec.centerH / (spec.scale || 1);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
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

    // Four massive splayed corner legs (foot pads bottom out at local ground y = gy).
    const legs = [];
    const hipY = gy + 0.92;
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.4, hipY, sz * 0.5);
        add(leg, armor, 0.3, 0.24, 0.32, 0, 0, 0, 0, 0, -sx * 0.14);
        add(leg, steel, 0.18, 0.44, 0.2, sx * 0.08, -0.25, 0, 0, 0, -sx * 0.24);
        add(leg, dark, 0.17, 0.4, 0.19, sx * 0.15, -0.58, 0, 0, 0, sx * 0.14);
        add(leg, tire, 0.36, 0.14, 0.44, sx * 0.14, -0.85, 0.02);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    // Heavy hull / chassis.
    add(tilt, dark, 0.78, 0.18, 0.86, 0, gy + 0.86, 0.02);
    add(tilt, body, 0.98, 0.46, 1.02, 0, gy + 1.1, 0.02);
    add(tilt, armor, 1.08, 0.14, 0.86, 0, gy + 1.36, 0.02);
    add(tilt, armor, 0.8, 0.32, 0.2, 0, gy + 1.08, -0.58);
    add(tilt, accentBase, 0.7, 0.09, 0.06, 0, gy + 1.14, -0.69);
    add(tilt, dark, 0.44, 0.2, 0.14, 0, gy + 1.26, -0.56);
    const eye = new THREE.Mesh(system.eyeGeo, eyeMat);
    eye.scale.set(1.9, 0.9, 0.6);
    eye.position.set(0, gy + 1.26, -0.64);
    tilt.add(eye);
    add(tilt, dark, 0.72, 0.34, 0.24, 0, gy + 1.12, 0.55);
    add(tilt, eyeMat, 0.16, 0.14, 0.05, -0.2, gy + 1.12, 0.68);
    add(tilt, eyeMat, 0.16, 0.14, 0.05, 0.2, gy + 1.12, 0.68);
    for (const sx of [-1, 1]) add(tilt, armor, 0.12, 0.36, 0.72, sx * 0.54, gy + 1.04, 0.04);
    for (const sx of [-1, 1]) add(tilt, armor, 0.12, 0.14, 0.68, sx * 0.3, gy + 1.45, 0.05);

    // Heavy counterweight tail.
    add(tilt, dark, 0.42, 0.28, 0.26, 0, gy + 1.14, 0.62);
    add(tilt, armor, 0.5, 0.42, 0.44, 0, gy + 1.02, 0.84, -0.18, 0, 0);
    add(tilt, steel, 0.6, 0.2, 0.24, 0, gy + 1.28, 1.06);
    add(tilt, tire, 0.46, 0.26, 0.2, 0, gy + 1.08, 1.14);

    // Heavy yard-crane boom on the right shoulder; the claw center matches the
    // def weak-point offset [0.86, 0.60, -0.62] in local coordinates.
    const clawX = 0.86;
    const clawY = 0.6;
    const clawZ = -0.62;
    add(tilt, armor, 0.48, 0.28, 0.52, 0.44, gy + 1.5, 0.02);
    add(tilt, armMat, 0.22, 0.52, 0.24, 0.56, gy + 1.74, 0.02);
    add(tilt, armMat, 0.16, 0.16, 0.82, 0.72, gy + 1.9, -0.3, -0.3, -0.38, 0);
    add(tilt, steel, 0.09, 0.09, 0.64, 0.7, gy + 2.1, -0.26, -0.2, -0.36, 0);
    add(tilt, steel, 0.08, 0.52, 0.08, 0.64, gy + 1.62, -0.3, -0.48, 0, 0.18);
    add(tilt, steel, 0.07, 0.36, 0.07, 0.48, gy + 1.78, 0.2, 0.36, 0, -0.3);
    add(tilt, steel, 0.08, 0.28, 0.08, 0.82, gy + 1.88, -0.52);
    add(tilt, dark, 0.36, 0.2, 0.36, clawX, clawY + 0.06, clawZ);
    add(tilt, clawMat, 0.5, 0.08, 0.5, clawX, clawY - 0.04, clawZ);
    add(tilt, steel, 0.1, 0.28, 0.1, clawX - 0.2, clawY - 0.16, clawZ, 0, 0, 0.22);
    add(tilt, steel, 0.1, 0.28, 0.1, clawX + 0.2, clawY - 0.16, clawZ, 0, 0, -0.22);
    const clawOrb = addOrb(tilt, clawMat, 1.15, 0.85, 1.15, clawX, clawY, clawZ);
    clawOrb.name = 'magcrane-claw';

    const clawGlow = new THREE.Sprite(system.glowMats.magcrane);
    clawGlow.scale.setScalar(1.5);
    clawGlow.position.set(clawX, clawY, clawZ);
    tilt.add(clawGlow);

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: MAG_COLOR,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(1.1);
    eyeGlow.position.set(0, gy + 1.26, -0.74);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: MAG_COLOR,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.2);
    engineGlow.position.set(0, gy + 1.12, 0.76);
    tilt.add(engineGlow);

    root.userData.magRig = { armMat, clawMat, clawGlow };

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
    };
  },

  init(system, enemy) {
    const rig = enemy.root && enemy.root.userData ? enemy.root.userData.magRig || null : null;
    const m = {
      state: 'idle',
      cd: system._rr(FIRST_COOLDOWN_MIN, FIRST_COOLDOWN_MAX),
      lockT: 0,
      lockMax: LOCK_DURATION_MIN,
      liftT: 0,
      liftMax: LIFT_DURATION,
      stompT: 0,
      stompMax: STOMP_WINDUP,
      stompCd: 0,
      armBroken: false,
      prop: null,
      flight: null,
      lockX: 0,
      lockY: 0,
      lockZ: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      targetGroundY: 0,
      flightTime: 0,
      armWp: null,
      clawOff: DEFAULT_CLAW_OFFSET,
      rig,
      fx: null,
      customMats: null,
      disposed: false,
    };
    if (enemy.boss && enemy.boss.weakPoints) {
      for (let i = 0; i < enemy.boss.weakPoints.length; i++) {
        const wp = enemy.boss.weakPoints[i];
        if (wp && wp.id === 'craneArm') {
          m.armWp = wp;
          break;
        }
      }
    }
    if (m.armWp && m.armWp.offset) m.clawOff = m.armWp.offset;
    const fx = createFx(system);
    m.fx = fx;
    const customMats = [fx.beamMat, fx.ringMat];
    if (rig && rig.armMat) customMats.push(rig.armMat);
    if (rig && rig.clawMat) customMats.push(rig.clawMat);
    m.customMats = customMats;
    enemy.mag = m;
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    if (!enemy || !enemy.mag) return;
    const e = enemy;
    const m = e.mag;
    const fx = m.fx;
    if (!fx) return;
    const world = system.world;

    // Boss timers, stagger, phases and marker pulses every frame.
    system._updateBossState(e, dt, playing);

    // Belt-and-braces weak point check (break via shared damage or direct flag).
    if (!m.armBroken && m.armWp && m.armWp.broken) disarmCrane(system, e);

    const staggered = !!(e.boss && e.boss.staggered);
    const preX = e.pos.x;
    const preZ = e.pos.z;

    // Shared ground locomotion, walk cycle, facing and flash decay. noShoot +
    // fireMin 99 keep the base firing path dormant.
    system._updateGroundEnemy(e, dt, playing, tx, ty, tz);

    // Hold ground during windups/attacks and crawl while staggered.
    const holding = staggered || m.state === 'lock' || m.state === 'lift' || m.state === 'stomp';
    if (holding) {
      const keep = staggered ? 0.12 : m.state === 'stomp' ? 0.18 : 0.3;
      e.pos.x = preX + (e.pos.x - preX) * keep;
      e.pos.z = preZ + (e.pos.z - preZ) * keep;
      e.vel.x *= keep;
      e.vel.z *= keep;
      e.root.position.copy(e.pos);
    }

    if (staggered) interruptWindup(system, e);

    if (playing) {
      if (m.cd > 0) m.cd = Math.max(0, m.cd - dt);
      if (m.stompCd > 0) m.stompCd = Math.max(0, m.stompCd - dt);
    }

    const dx = tx - e.pos.x;
    const dz = tz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;

    // ---- behaviour state machine ----------------------------------------
    if (m.state === 'idle') {
      if (playing && !staggered) {
        if (!m.armBroken) {
          if (m.cd <= 0 && dist <= 48) {
            if (!startMagnetLock(system, e, tx, tz)) m.cd = 0.6;
          }
        } else if (m.stompCd <= 0 && dist <= STOMP_TRIGGER_RANGE) {
          startStomp(system, e);
        }
      }
    } else if (m.state === 'lock') {
      if (!playing) {
        cancelHeldProp(system, e, 1.2);
      } else {
        m.lockT += dt;
        if (m.lockT >= m.lockMax) {
          m.state = 'lift';
          m.liftT = 0;
          e.fireFlash = 1;
          if (system.audio) {
            if (typeof system.audio.giantCharge === 'function') system.audio.giantCharge(LIFT_DURATION + 0.25);
            else if (typeof system.audio.rammerCharge === 'function') system.audio.rammerCharge(LIFT_DURATION + 0.25);
          }
        }
      }
    } else if (m.state === 'lift') {
      if (!playing) {
        cancelHeldProp(system, e, 1.2);
      } else {
        m.liftT += dt;
        updateLiftProp(system, e);
        if (m.liftT >= m.liftMax) launchHurl(system, e, tx, ty, tz);
      }
    } else if (m.state === 'flight') {
      updateFlight(system, e, dt, playing);
    } else if (m.state === 'stomp') {
      if (!playing) {
        m.stompT = 0;
        m.state = 'idle';
        m.stompCd = Math.max(m.stompCd, 0.8);
        hideLaunchFx(fx);
      } else {
        m.stompT += dt;
        if (m.stompT >= m.stompMax) resolveStomp(system, e, playing);
      }
    }

    // ---- combat FX around the current state -----------------------------
    if (m.state === 'lock' || m.state === 'lift') {
      const item = m.prop;
      if (item) {
        clawWorldPos(e, _claw);
        _propPos.set(item.x, item.y, item.z);
        updateMagnetBeam(system, e, fx, _claw, _propPos);
        fx.ring.visible = true;
        fx.ring.position.set(m.lockX, m.lockY + 0.09, m.lockZ);
        let ringR = 1.8;
        let ringOp = 0.6;
        if (m.state === 'lift') {
          const k = clamp(m.liftT / Math.max(0.01, m.liftMax), 0, 1);
          ringR = 1.8 + k * 1.0;
          ringOp = 0.55 * (1 - k * 0.75);
        } else {
          ringR += 0.16 * Math.sin(system.time * 10 + e.phase);
          ringOp += 0.22 * Math.sin(system.time * 12 + e.phase);
        }
        fx.ring.scale.set(ringR, 1, ringR);
        fx.ringMat.opacity = ringOp;
        fx.groundGlow.visible = true;
        fx.groundGlow.position.set(m.lockX, m.lockY + 0.55, m.lockZ);
        fx.groundGlow.scale.setScalar(3.8 + 0.45 * Math.sin(system.time * 9 + e.phase));
      }
    } else if (m.state === 'stomp') {
      const k = clamp(m.stompT / Math.max(0.01, m.stompMax), 0, 1);
      const gy = world.groundHeightAt(e.pos.x, e.pos.z);
      fx.beam.visible = false;
      fx.arcA.visible = false;
      fx.arcB.visible = false;
      fx.groundGlow.visible = false;
      hideDots(fx);
      fx.ring.visible = true;
      fx.ring.position.set(e.pos.x, gy + 0.09, e.pos.z);
      const rr = STOMP_RADIUS * (0.32 + 0.68 * k);
      fx.ring.scale.set(rr, 1, rr);
      fx.ringMat.opacity = 0.35 + 0.5 * k + 0.08 * Math.sin(system.time * 22);
    } else if (m.state === 'idle') {
      if (fx.beam.visible) fx.beam.visible = false;
      if (fx.arcA.visible) fx.arcA.visible = false;
      if (fx.arcB.visible) fx.arcB.visible = false;
      if (fx.groundGlow.visible) fx.groundGlow.visible = false;
      if (fx.ring.visible) fx.ring.visible = false;
      hideDots(fx);
    }

    // ---- body / arm glow and staggered wobble ----------------------------
    const lockK =
      m.state === 'lock'
        ? clamp(m.lockT / Math.max(0.01, m.lockMax), 0, 1)
        : m.state === 'lift'
          ? 1
          : 0;
    const stompK = m.state === 'stomp' ? clamp(m.stompT / Math.max(0.01, m.stompMax), 0, 1) : 0;
    const chargeK = Math.max(lockK, stompK);
    const glow = (e.boss && e.boss.mods && e.boss.mods.glow) || 1;

    e.root.position.copy(e.pos);
    e.accentMat.emissive.setRGB(0.35, 0.8, 1.0);
    e.accentMat.emissiveIntensity = (e.flash * 2.4 + 0.08 + chargeK * 1.15) * glow;
    e.eyeMat.emissiveIntensity =
      (3.2 + chargeK * 10 + e.fireFlash * 5 + Math.sin(system.time * 6 + e.phase) * 0.5) *
      (m.armBroken ? 0.55 : 1) *
      glow;
    if (e.eyeGlow) {
      e.eyeGlow.material.opacity = (m.armBroken ? 0.32 : 0.7) + chargeK * 0.24 + e.flash * 0.2;
      e.eyeGlow.scale.setScalar(1.1 + chargeK * 0.5 + e.fireFlash * 0.35);
    }
    if (e.engineGlow) {
      e.engineGlow.material.opacity = 0.32 + Math.sin(system.time * 8 + e.phase) * 0.07 + chargeK * 0.2 + e.flash * 0.25;
      e.engineGlow.scale.setScalar(1.2 + chargeK * 0.25);
    }
    const rig = m.rig;
    if (rig && rig.clawMat) {
      if (!m.armBroken) {
        rig.clawMat.emissive.setHex(MAG_COLOR);
        rig.clawMat.emissiveIntensity = 1.5 + chargeK * 2.4 + Math.sin(system.time * 8 + e.phase) * 0.35;
        if (rig.clawGlow) {
          rig.clawGlow.visible = true;
          rig.clawGlow.scale.setScalar(1.5 + 0.25 * Math.sin(system.time * 9 + e.phase));
        }
      } else if (rig.clawGlow) {
        rig.clawGlow.visible = false;
      }
    }
    e.tilt.rotation.x =
      (m.state === 'lock' || m.state === 'lift' ? -0.04 - 0.05 * chargeK : 0) +
      (m.state === 'stomp' ? 0.06 * Math.sin(stompK * Math.PI) : 0) +
      (staggered ? 0.05 * Math.sin(system.time * 18 + e.phase) : 0);
    if (staggered) e.tilt.rotation.z += Math.sin(system.time * 20 + e.phase) * 0.06;
  },

  onWeakPointBreak(system, enemy, wp) {
    if (!enemy || !enemy.mag || !wp || wp.id !== 'craneArm') return;
    disarmCrane(system, enemy);
  },

  onDeath(system, enemy) {
    cleanupEnemy(system, enemy);
  },

  onRemove(system, enemy) {
    cleanupEnemy(system, enemy);
  },

  onReset(system) {
    if (propPool) {
      for (let i = 0; i < propPool.items.length; i++) {
        releasePropItem(propPool.items[i]);
        const glow = propPool.items[i].glow;
        if (glow && glow.parent) glow.parent.remove(glow);
        if (propPool.items[i].root.parent) propPool.items[i].root.parent.remove(propPool.items[i].root);
      }
      if (propPool.group.parent) propPool.group.parent.remove(propPool.group);
      propPool = null;
    }
    // Any per-enemy fx groups are already torn down by reset's onRemove pass;
    // sweep stragglers defensively.
    if (system && system.group) {
      const children = system.group.children;
      for (let i = children.length - 1; i >= 0; i--) {
        const c = children[i];
        if (c && (c.name === 'magcrane-fx' || c.name === 'magcrane-props')) system.group.remove(c);
      }
    }
  },
};

export default plugin;
