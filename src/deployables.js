import * as THREE from 'three';
import { SUPPORT, SUPPORT_ORDER, CELL, ARENA } from './config.js';
import { getPropTextures } from './prop_materials.js';

// ---------------------------------------------------------------------------
// Deployable support powerups: sentry turret, wasp escort drone, holo decoy.
//
// DeployableSystem owns placement, per-entity AI/firing, health/TTL and the
// self-contained procedural visuals. EnemySystem asks pickAggroTarget() who an
// enemy should shoot at; main/HUD ask tryPlace()/cooldowns/counts.
// ---------------------------------------------------------------------------

const HALF = CELL / 2;
const SUPPORT_AGGRO_RANGE = 28;
const SUPPORT_AGGRO_BIAS = 0.72;
const DECOY_PLAYER_OVERRIDE = 0.45;
const MIN_PLACE_DIST = 1.2;
const DRONE_AIR_OFFSETS = [0, 0.7, 1.4, 2.1, 2.8, -0.6, -1.2, 3.6];

const _vDir = new THREE.Vector3();
const _vFrom = new THREE.Vector3();
const _vTo = new THREE.Vector3();
const _vSample = new THREE.Vector3();
const _vMuzzle = new THREE.Vector3();
const _vOrigin = new THREE.Vector3();
const _vShotDir = new THREE.Vector3();
const _vHit = new THREE.Vector3();
const _vBase = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vTop = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vDesired = new THREE.Vector3();
const _vCandidate = new THREE.Vector3();
const _vFree = new THREE.Vector3();

let sharedGeo = null;
function getSharedGeo() {
  if (sharedGeo) return sharedGeo;
  const ring = new THREE.RingGeometry(0.9, 1, 36);
  ring.rotateX(-Math.PI / 2);
  sharedGeo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1),
    cone: new THREE.ConeGeometry(1, 1, 10, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    octa: new THREE.OctahedronGeometry(1, 0),
    torus: new THREE.TorusGeometry(1, 0.05, 6, 24),
    ring,
  };
  return sharedGeo;
}

function addPart(parent, geo, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0, cast = false) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  if (cast) mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function hexCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, '0')}`;
}

function makeFlashMat(track) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfff1bd,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  track(mat);
  return mat;
}

export class DeployableSystem {
  constructor(game) {
    this.game = game;
    this.scene = game ? game.scene : null;
    this.world = game ? game.world : null;
    this.group = new THREE.Group();
    this.group.name = 'deployables';
    if (this.scene) this.scene.add(this.group);

    this.list = [];
    this.cooldowns = { turret: 0, drone: 0, decoy: 0 };
    this.nextId = 1;
    this.time = 0;
  }

  // ---- public API ---------------------------------------------------------

  reset() {
    while (this.list.length) {
      this._destroyEntity(this.list[this.list.length - 1], { cause: 'reset', silent: true });
    }
    this.list.length = 0;
    if (this.group) {
      while (this.group.children.length) this.group.remove(this.group.children[0]);
      this.group.visible = true;
    }
    for (let i = 0; i < SUPPORT_ORDER.length; i++) this.cooldowns[SUPPORT_ORDER[i]] = 0;
    this.nextId = 1;
    this.time = 0;
  }

  update(dt) {
    const game = this.game;
    const state = game ? game.state : 'playing';
    if (state !== 'playing') {
      const hidden = state === 'paused' || state === 'menu' || state === 'loading' || state === 'starting';
      this.group.visible = !hidden;
      return;
    }
    this.group.visible = true;
    const delta = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (delta === 0) return;

    for (let i = 0; i < SUPPORT_ORDER.length; i++) {
      const k = SUPPORT_ORDER[i];
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - delta);
    }
    this.time += delta;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (!e || !e.alive) continue;
      e.flash = Math.max(0, e.flash - delta * 5.5);
      e.ttl -= delta;
      if (e.ttl <= 0) {
        e.ttl = 0;
        this._destroyEntity(e, { cause: 'expired' });
        continue;
      }
      if (e.jamT > 0) {
        e.jamT = Math.max(0, e.jamT - delta);
        if (e.alive) this._applyFlash(e);
        continue;
      }
      if (e.kind === 'turret') this._updateTurret(e, delta);
      else if (e.kind === 'drone') this._updateDrone(e, delta);
      else if (e.kind === 'decoy') this._updateDecoy(e, delta);
      if (e.alive) this._applyFlash(e);
    }
  }

  tryPlace(typeId) {
    const def = SUPPORT[typeId];
    const game = this.game;
    if (!def) return { ok: false, reason: 'INVALID' };
    if (!game || game.state !== 'playing') return { ok: false, reason: 'NOT PLAYING' };
    if (this.getActiveCount(typeId) >= def.activeCap) return { ok: false, reason: 'CAP' };
    if (this.cooldowns[typeId] > 0) return { ok: false, reason: 'COOLDOWN' };

    const player = game.player;
    const camera = game.camera;
    const world = game.world || this.world;
    if (!player || !player.pos || !Number.isFinite(player.pos.x) || !Number.isFinite(player.pos.z)) {
      return { ok: false, reason: def.groundOnly ? 'NO GROUND' : 'BLOCKED' };
    }
    if (!world) return { ok: false, reason: def.groundOnly ? 'NO GROUND' : 'BLOCKED' };

    // Aim along camera forward; fall back to the player's yaw if looking straight up/down.
    if (camera && typeof camera.getWorldDirection === 'function') camera.getWorldDirection(_vDir);
    else _vDir.set(0, 0, -1);
    if (!Number.isFinite(_vDir.x) || !Number.isFinite(_vDir.y) || !Number.isFinite(_vDir.z)) _vDir.set(0, 0, -1);

    let hx = _vDir.x;
    let hz = _vDir.z;
    let hlen = Math.hypot(hx, hz);
    if (hlen < 0.12) {
      const yaw = Number.isFinite(player.yaw) ? player.yaw : 0;
      hx = -Math.sin(yaw);
      hz = -Math.cos(yaw);
      hlen = Math.hypot(hx, hz) || 1;
    }
    hx /= hlen;
    hz /= hlen;

    const range = def.deployRange;
    const px = player.pos.x;
    const py = player.pos.y;
    const pz = player.pos.z;
    const eye = Number.isFinite(player.eye) ? player.eye : 1.62;
    const camPos = camera && camera.position && Number.isFinite(camera.position.x) ? camera.position : null;
    const ox = camPos ? camPos.x : px;
    const oy = camPos ? camPos.y : py + eye;
    const oz = camPos ? camPos.z : pz;
    const aimX = ox + _vDir.x * range;
    const aimY = oy + _vDir.y * range;
    const aimZ = oz + _vDir.z * range;

    let dx = aimX - px;
    let dz = aimZ - pz;
    let horiz = Math.hypot(dx, dz);
    if (!Number.isFinite(horiz) || horiz < 0.5) {
      const fallback = range * 0.65;
      dx = hx * fallback;
      dz = hz * fallback;
      horiz = fallback;
    }
    if (horiz > range) {
      const s = range / horiz;
      dx *= s;
      dz *= s;
      horiz = range;
    }
    if (horiz < MIN_PLACE_DIST) {
      dx = hx * MIN_PLACE_DIST;
      dz = hz * MIN_PLACE_DIST;
      horiz = MIN_PLACE_DIST;
    }
    const tx = px + dx;
    const tz = pz + dz;
    if (!Number.isFinite(tx) || !Number.isFinite(tz) || horiz > range + 1e-3) {
      return { ok: false, reason: 'OUT OF RANGE' };
    }

    // Don't stack a new deployable on top of an existing one.
    const spacing = typeId === 'turret' ? 1.9 : typeId === 'decoy' ? 1.8 : 1.4;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (!e || !e.alive || !e.pos) continue;
      if (Math.hypot(e.pos.x - tx, e.pos.z - tz) < spacing) return { ok: false, reason: 'BLOCKED' };
    }

    _vFrom.set(px, py + eye, pz);

    if (def.groundOnly) {
      const spot = this._resolveGroundSpot(world, tx, tz, py);
      if (!spot.ok) return { ok: false, reason: spot.reason };
      const surfaceY = spot.y;
      _vBase.set(tx, surfaceY + 0.5, tz);
      _vMid.set(tx, surfaceY + def.hitHeight * 0.5, tz);
      _vTop.set(tx, surfaceY + Math.max(0.8, def.hitHeight - 0.25), tz);
      if (typeof world.sphereHit === 'function') {
        if (world.sphereHit(_vBase, 0.45)) return { ok: false, reason: 'BLOCKED' };
        if (world.sphereHit(_vMid, def.hitRadius * 0.7)) return { ok: false, reason: 'BLOCKED' };
        if (world.sphereHit(_vTop, 0.36)) return { ok: false, reason: 'BLOCKED' };
      }
      if (typeof world.carHit === 'function' && world.carHit(_vMid, def.hitRadius * 0.85)) {
        return { ok: false, reason: 'BLOCKED' };
      }
      if (typeof world.barrelHit === 'function' && (world.barrelHit(_vBase, 0.55) || world.barrelHit(_vMid, 0.55))) {
        return { ok: false, reason: 'BLOCKED' };
      }
      _vTo.set(tx, surfaceY + Math.min(1.0, def.hitHeight * 0.55), tz);
      if (!this._losClear(world, _vFrom, _vTo, 0.22)) return { ok: false, reason: 'BLOCKED' };
      const entity = this._createEntity(typeId, def, tx, surfaceY, tz, { aimDirX: hx, aimDirZ: hz });
      this.cooldowns[typeId] = def.deployCooldown;
      return { ok: true, entity };
    }

    // Drone: clear air near the aim point.
    if (!this._inLevel(world, tx, tz)) return { ok: false, reason: 'OUT OF RANGE' };
    if (typeof world.inCanal === 'function' && world.inCanal(tx, tz)) return { ok: false, reason: 'BLOCKED' };
    if (typeof world.groundHeightAt !== 'function') return { ok: false, reason: 'NO GROUND' };
    const groundY = world.groundHeightAt(tx, tz);
    if (!Number.isFinite(groundY) || groundY < -0.45) return { ok: false, reason: 'NO GROUND' };
    const minY = groundY + 1.15;
    const maxY = Math.min(groundY + 9.0, py + 8.0);
    const baseY = Math.max(minY, Math.min(maxY, Number.isFinite(aimY) ? aimY : py + def.hover));
    let placedY = NaN;
    for (let i = 0; i < DRONE_AIR_OFFSETS.length; i++) {
      const y = baseY + DRONE_AIR_OFFSETS[i];
      if (y < minY) continue;
      _vMid.set(tx, y, tz);
      if (typeof world.sphereHit === 'function' && world.sphereHit(_vMid, def.hitRadius * 0.95)) continue;
      if (typeof world.carHit === 'function' && world.carHit(_vMid, 0.7)) continue;
      if (typeof world.barrelHit === 'function' && world.barrelHit(_vMid, 0.5)) continue;
      placedY = y;
      break;
    }
    if (!Number.isFinite(placedY)) return { ok: false, reason: 'BLOCKED' };
    _vTo.set(tx, placedY, tz);
    if (!this._losClear(world, _vFrom, _vTo, 0.22)) return { ok: false, reason: 'BLOCKED' };
    const entity = this._createEntity(typeId, def, tx, placedY, tz, { aimDirX: hx, aimDirZ: hz });
    this.cooldowns[typeId] = def.deployCooldown;
    return { ok: true, entity };
  }

  getCooldown(typeId) {
    if (!SUPPORT[typeId]) return 0;
    return Math.max(0, this.cooldowns[typeId] || 0);
  }

  getActiveCount(typeId) {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e && e.alive && e.kind === typeId) n++;
    }
    return n;
  }

  getCounts() {
    const counts = { turret: 0, drone: 0, decoy: 0 };
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e && e.alive && counts[e.kind] !== undefined) counts[e.kind]++;
    }
    return counts;
  }

  pickAggroTarget(enemy, player) {
    if (!enemy || enemy.alive === false || enemy.dying) return null;
    const ep = enemy.pos || enemy;
    if (!ep || !Number.isFinite(ep.x) || !Number.isFinite(ep.z)) return null;
    const pp = player ? player.pos || player : null;
    const hasPlayer = !!(pp && Number.isFinite(pp.x) && Number.isFinite(pp.z));
    let playerDist = Infinity;
    if (hasPlayer) {
      const dx = pp.x - ep.x;
      const dy = (Number.isFinite(pp.y) ? pp.y : ep.y) - ep.y;
      const dz = pp.z - ep.z;
      playerDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    const world = this.game ? this.game.world : this.world;
    let decoy = null;
    let decoyDist = Infinity;
    let support = null;
    let supportDist = Infinity;

    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (!e || !e.alive || e.jamT > 0) continue;
      const pos = e.pos;
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) continue;
      if (!this._inLevel(world, pos.x, pos.z)) continue;
      const dx = pos.x - ep.x;
      const dy = pos.y - ep.y;
      const dz = pos.z - ep.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (e.kind === 'decoy' || e.isDecoy) {
        if (d <= SUPPORT.decoy.aggroRadius && d < decoyDist) {
          decoy = e;
          decoyDist = d;
        }
      } else if (d <= SUPPORT_AGGRO_RANGE && d < supportDist) {
        support = e;
        supportDist = d;
      }
    }

    if (decoy) {
      if (!hasPlayer || playerDist >= decoyDist * DECOY_PLAYER_OVERRIDE) return decoy;
    }
    if (support) {
      if (!hasPlayer || supportDist * SUPPORT_AGGRO_BIAS <= playerDist) return support;
    }
    return null;
  }

  damageArea(center, radius, amount, opts = {}) {
    if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(center.z)) return 0;
    const r = Number.isFinite(radius) ? Math.max(0, radius) : 0;
    let count = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (!e || !e.alive) continue;
      const rr = r + (e.hitRadius || 0);
      const dx = e.pos.x - center.x;
      const dy = e.pos.y - center.y;
      const dz = e.pos.z - center.z;
      if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      e.takeDamage(amount, opts);
      count++;
    }
    return count;
  }

  // ---- placement / collision helpers -------------------------------------

  _inLevel(world, x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (Math.abs(x) > ARENA.wall - 0.5) return false;
    if (world) {
      if (Number.isFinite(world.wallMinZ) && z < world.wallMinZ + 0.5) return false;
      if (Number.isFinite(world.wallMaxZ) && z > world.wallMaxZ - 0.5) return false;
      if (typeof world.isLoadedAt === 'function' && !world.isLoadedAt(x, z)) return false;
    }
    return true;
  }

  _resolveGroundSpot(world, x, z, playerY) {
    if (!this._inLevel(world, x, z)) return { ok: false, reason: 'OUT OF RANGE' };
    if (typeof world.inCanal === 'function' && world.inCanal(x, z)) return { ok: false, reason: 'NO GROUND' };
    if (typeof world.groundHeightAt !== 'function') return { ok: false, reason: 'NO GROUND' };
    const groundY = world.groundHeightAt(x, z);
    if (!Number.isFinite(groundY) || groundY < -0.45) return { ok: false, reason: 'NO GROUND' };

    let surfaceY = groundY;
    const blocks = world.blocks;
    if (blocks && typeof blocks.has === 'function') {
      const c = Math.round(x / CELL);
      const iz = Math.round(z / CELL);
      const maxY = (Number.isFinite(playerY) ? playerY : 0) + 2.55;
      const iyMax = Math.min(30, Math.floor(maxY / CELL) - 1);
      for (let iy = iyMax; iy >= 0; iy--) {
        if (blocks.has(`${c},${iy},${iz}`)) {
          const top = (iy + 1) * CELL;
          if (top <= maxY + 1e-4) surfaceY = Math.max(surfaceY, top);
          break;
        }
      }
    }
    return { ok: true, y: surfaceY };
  }

  _losClear(world, from, to, radius) {
    if (!world || typeof world.sphereHit !== 'function') return true;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-4) return !world.sphereHit(from, radius);
    const steps = Math.max(2, Math.min(14, Math.ceil(dist / 1.3)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      _vSample.set(from.x + dx * t, from.y + dy * t, from.z + dz * t);
      if (world.sphereHit(_vSample, radius)) return false;
    }
    return true;
  }

  _pushOutOfBlocks(world, pos, radius) {
    if (!world || typeof world.sphereHit !== 'function') return false;
    let pushed = false;
    for (let iter = 0; iter < 5; iter++) {
      const hit = world.sphereHit(pos, radius);
      if (!hit) break;
      const bp = hit.pos;
      if (!bp || !Number.isFinite(bp.x) || !Number.isFinite(bp.y) || !Number.isFinite(bp.z)) break;
      const dx = pos.x - bp.x;
      const dy = pos.y - bp.y;
      const dz = pos.z - bp.z;
      const cx = Math.max(-HALF, Math.min(HALF, dx));
      const cy = Math.max(-HALF, Math.min(HALF, dy));
      const cz = Math.max(-HALF, Math.min(HALF, dz));
      let nx = dx - cx;
      let ny = dy - cy;
      let nz = dz - cz;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-5) {
        // Sphere centre is inside the block: exit via the nearest face.
        const ax = HALF - Math.abs(dx);
        const ay = HALF - Math.abs(dy);
        const az = HALF - Math.abs(dz);
        if (ax <= ay && ax <= az) {
          nx = dx >= 0 ? 1 : -1;
          ny = 0;
          nz = 0;
          pos.x += nx * (ax + radius + 0.001);
        } else if (ay <= az) {
          nx = 0;
          ny = dy >= 0 ? 1 : -1;
          nz = 0;
          pos.y += ny * (ay + radius + 0.001);
        } else {
          nx = 0;
          ny = 0;
          nz = dz >= 0 ? 1 : -1;
          pos.z += nz * (az + radius + 0.001);
        }
      } else {
        const push = radius - nl + 0.001;
        pos.x += (nx / nl) * push;
        pos.y += (ny / nl) * push;
        pos.z += (nz / nl) * push;
      }
      pushed = true;
    }
    return pushed;
  }

  _findFreeDroneSpot(px, py, pz, def, orbitAngle, out) {
    const world = this.game.world || this.world;
    const angles = [0, 0.8, -0.8, Math.PI, 1.6, -1.6];
    const heights = [def.hover, def.hover + 1.5, def.hover + 3.0, def.hover + 4.8];
    for (let hi = 0; hi < heights.length; hi++) {
      for (let ai = 0; ai < angles.length; ai++) {
        const a = orbitAngle + angles[ai];
        const x = px + Math.cos(a) * def.followDist;
        const z = pz + Math.sin(a) * def.followDist;
        const y = py + heights[hi];
        if (!this._inLevel(world, x, z)) continue;
        if (world && typeof world.groundHeightAt === 'function') {
          const gy = world.groundHeightAt(x, z);
          if (Number.isFinite(gy) && y < gy + 1.05) continue;
        }
        _vCandidate.set(x, y, z);
        if (world && typeof world.sphereHit === 'function' && world.sphereHit(_vCandidate, 0.62)) continue;
        if (world && typeof world.carHit === 'function' && world.carHit(_vCandidate, 0.8)) continue;
        if (world && typeof world.barrelHit === 'function' && world.barrelHit(_vCandidate, 0.6)) continue;
        out.copy(_vCandidate);
        return true;
      }
    }
    return false;
  }

  // ---- entity creation ----------------------------------------------------

  _createEntity(typeId, def, x, baseY, z, opts = {}) {
    const id = this.nextId++;
    const entity = {
      id,
      kind: typeId,
      typeId,
      alive: true,
      isDecoy: typeId === 'decoy',
      pos: new THREE.Vector3(),
      hitRadius: def.hitRadius,
      hitHeight: def.hitHeight,
      hp: def.hp,
      maxHp: def.hp,
      ttl: def.ttl,
      ttlMax: def.ttl,
      flash: 0,
      jamT: 0,
      disposed: false,
      root: null,
      materials: [],
      flashMats: [],
      head: null,
      gun: null,
      visual: null,
      rotors: [],
      rings: [],
      holoMats: [],
      flashMesh: null,
      flashMat: null,
      flashT: 0,
      fireTimer: 0.12,
      target: null,
    };
    entity.takeDamage = (amount, damageOpts = {}) => this._damageEntity(entity, amount, damageOpts);

    if (typeId === 'turret') {
      entity.baseY = baseY;
      entity.pos.set(x, baseY + 0.95, z);
      this._buildTurretVisual(entity, def, opts);
      entity.root.position.set(x, baseY, z);
      entity.fireTimer = 0.15;
    } else if (typeId === 'drone') {
      entity.pos.set(x, baseY, z);
      this._buildDroneVisual(entity, def, opts);
      entity.root.position.copy(entity.pos);
      const player = this.game ? this.game.player : null;
      const px = player && player.pos ? player.pos.x : x;
      const pz = player && player.pos ? player.pos.z : z - 1;
      entity.orbitAngle = Math.atan2(z - pz, x - px);
      entity.orbitDir = id % 2 === 0 ? 1 : -1;
      entity.facingYaw = Math.atan2(px - x, pz - z);
      entity.root.rotation.y = entity.facingYaw;
      entity.vel = new THREE.Vector3();
      entity.blockedT = 0;
      entity.phase = (id * 1.618) % (Math.PI * 2);
      entity.fireTimer = 0.2;
    } else {
      entity.baseY = baseY;
      entity.pos.set(x, baseY + 1.0, z);
      this._buildDecoyVisual(entity, def, opts);
      entity.root.position.set(x, baseY, z);
      entity.phase = (id * 0.713) % (Math.PI * 2);
    }

    this.group.add(entity.root);
    this.list.push(entity);
    this._placementFx(entity);
    this._deployAudio(entity);
    return entity;
  }

  // ---- procedural models (shared geometries, per-entity materials) --------

  _buildTurretVisual(entity, def, opts) {
    const G = getSharedGeo();
    const root = new THREE.Group();
    root.name = `deployable-turret-${entity.id}`;
    entity.root = root;
    const track = (m) => {
      entity.materials.push(m);
      return m;
    };
    const standardMat = (params) => {
      const m = new THREE.MeshStandardMaterial(params);
      track(m);
      m.userData.baseEmissive = params.emissiveIntensity || 0;
      entity.flashMats.push(m);
      return m;
    };
    const basicMat = (params) => track(new THREE.MeshBasicMaterial(params));
    const T = getPropTextures();
    const metalMaps = {
      map: T.metal,
      bumpMap: T.metalBump,
      bumpScale: 0.014,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
    };

    const armor = standardMat({
      ...metalMaps,
      color: 0x5c6773,
      roughness: 0.56,
      metalness: 0.68,
      emissive: 0x0d141a,
      emissiveIntensity: 0.55,
    });
    const dark = standardMat({
      ...metalMaps,
      color: 0x2f363e,
      roughness: 0.6,
      metalness: 0.62,
      emissive: 0x04070a,
      emissiveIntensity: 0.5,
    });
    const accent = standardMat({
      ...metalMaps,
      color: def.color,
      roughness: 0.36,
      metalness: 0.42,
      emissive: def.color,
      emissiveIntensity: 1.7,
    });
    const glow = standardMat({
      color: 0xffffff,
      map: T.light,
      emissiveMap: T.light,
      roughness: 0.2,
      metalness: 0.1,
      emissive: def.accent,
      emissiveIntensity: 2.8,
    });
    const hazardMat = standardMat({
      ...metalMaps,
      color: 0xffffff,
      map: T.hazard,
      roughness: 0.58,
      metalness: 0.34,
    });
    const plateMat = standardMat({
      color: 0xffffff,
      map: T.turret,
      bumpMap: T.metalBump,
      bumpScale: 0.01,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      roughness: 0.54,
      metalness: 0.28,
      emissiveMap: T.turret,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
    });
    const flashMat = makeFlashMat(track);
    const ringMat = basicMat({
      color: def.color,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Group();
      leg.rotation.y = i * ((Math.PI * 2) / 3) + Math.PI / 6;
      root.add(leg);
      addPart(leg, G.box, dark, 0.085, 0.64, 0.085, 0, 0.31, 0.28, -0.55, 0, 0, true);
      addPart(leg, G.box, armor, 0.18, 0.06, 0.24, 0, 0.035, 0.5);
      addPart(leg, G.box, accent, 0.05, 0.024, 0.16, 0, 0.07, 0.5);
    }
    addPart(root, G.cyl, armor, 0.26, 0.22, 0.26, 0, 0.56, 0, 0, 0, 0, true);
    addPart(root, G.cyl, dark, 0.17, 0.44, 0.17, 0, 0.84, 0, 0, 0, 0, true);
    addPart(root, G.cyl, accent, 0.21, 0.06, 0.21, 0, 0.64, 0);
    // hazard collar + riveted identification plate on the base housing
    addPart(root, G.cyl, hazardMat, 0.272, 0.045, 0.272, 0, 0.48, 0);
    addPart(root, G.box, plateMat, 0.34, 0.22, 0.035, 0, 0.575, 0.262);
    const baseRing = addPart(root, G.ring, ringMat, 0.72, 1, 0.72, 0, 0.04, 0);
    entity.baseRing = baseRing;
    entity.baseRingMat = ringMat;

    const head = new THREE.Group();
    head.position.set(0, 1.2, 0);
    root.add(head);
    entity.head = head;
    addPart(head, G.box, armor, 0.44, 0.32, 0.46, 0, 0, 0, 0, 0, 0, true);
    addPart(head, G.box, dark, 0.5, 0.14, 0.36, 0, 0.2, -0.02, 0, 0, 0, true);
    addPart(head, G.box, accent, 0.06, 0.16, 0.3, -0.25, 0, 0.02);
    addPart(head, G.box, accent, 0.06, 0.16, 0.3, 0.25, 0, 0.02);
    addPart(head, G.cyl, dark, 0.15, 0.24, 0.15, 0, 0.02, -0.34, Math.PI / 2, 0, 0);
    addPart(head, G.box, glow, 0.26, 0.06, 0.05, 0, 0.09, 0.245);
    addPart(head, G.cyl, dark, 0.018, 0.34, 0.018, 0.19, 0.34, -0.12);
    addPart(head, G.sphere, glow, 0.045, 0.045, 0.045, 0.19, 0.52, -0.12);

    const gun = new THREE.Group();
    gun.position.set(0, -0.04, 0.16);
    head.add(gun);
    entity.gun = gun;
    for (const sx of [-0.11, 0.11]) {
      addPart(gun, G.cyl, dark, 0.052, 0.8, 0.052, sx, 0, 0.4, Math.PI / 2, 0, 0, true);
      addPart(gun, G.cyl, accent, 0.072, 0.1, 0.072, sx, 0, 0.74, Math.PI / 2, 0, 0);
      addPart(gun, G.cyl, armor, 0.068, 0.12, 0.068, sx, 0, 0.16, Math.PI / 2, 0, 0);
    }
    const flashMesh = addPart(gun, G.octa, flashMat, 0.24, 0.24, 0.44, 0, 0, 0.88);
    flashMesh.visible = false;
    entity.flashMesh = flashMesh;
    entity.flashMat = flashMat;

    const aimX = opts && Number.isFinite(opts.aimDirX) ? opts.aimDirX : 0;
    const aimZ = opts && Number.isFinite(opts.aimDirZ) ? opts.aimDirZ : -1;
    entity.yaw = Math.atan2(aimX, aimZ || -1);
    entity.baseYaw = entity.yaw;
    entity.pitch = 0;
    entity.scanPhase = 0;
    head.rotation.y = entity.yaw;
  }

  _buildDroneVisual(entity, def, opts) {
    const G = getSharedGeo();
    const root = new THREE.Group();
    root.name = `deployable-drone-${entity.id}`;
    entity.root = root;
    const track = (m) => {
      entity.materials.push(m);
      return m;
    };
    const standardMat = (params) => {
      const m = new THREE.MeshStandardMaterial(params);
      track(m);
      m.userData.baseEmissive = params.emissiveIntensity || 0;
      entity.flashMats.push(m);
      return m;
    };
    const basicMat = (params) => track(new THREE.MeshBasicMaterial(params));
    const T = getPropTextures();
    const metalMaps = {
      map: T.metal,
      bumpMap: T.metalBump,
      bumpScale: 0.014,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
    };

    const shell = standardMat({
      ...metalMaps,
      color: 0x445c56,
      roughness: 0.52,
      metalness: 0.66,
      emissive: 0x0a1c1a,
      emissiveIntensity: 0.6,
    });
    const dark = standardMat({
      ...metalMaps,
      color: 0x2a3436,
      roughness: 0.58,
      metalness: 0.62,
      emissive: 0x030708,
      emissiveIntensity: 0.5,
    });
    const accent = standardMat({
      ...metalMaps,
      color: def.color,
      roughness: 0.34,
      metalness: 0.42,
      emissive: def.color,
      emissiveIntensity: 1.6,
    });
    const glow = standardMat({
      color: 0xffffff,
      map: T.light,
      emissiveMap: T.light,
      roughness: 0.2,
      metalness: 0.1,
      emissive: def.accent,
      emissiveIntensity: 2.9,
    });
    const hazardMat = standardMat({
      ...metalMaps,
      color: 0xffffff,
      map: T.hazard,
      roughness: 0.58,
      metalness: 0.34,
    });
    const plateMat = standardMat({
      color: 0xffffff,
      map: T.drone,
      bumpMap: T.metalBump,
      bumpScale: 0.01,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      roughness: 0.54,
      metalness: 0.28,
      emissiveMap: T.drone,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
    });
    const flashMat = makeFlashMat(track);
    const thrusterMat = basicMat({
      color: def.color,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    const visual = new THREE.Group();
    root.add(visual);
    entity.visual = visual;

    addPart(visual, G.octa, shell, 0.3, 0.2, 0.6, 0, 0, 0, 0, 0, 0, true);
    addPart(visual, G.box, accent, 0.14, 0.08, 0.44, 0, 0.02, 0.02);
    addPart(visual, G.cone, accent, 0.16, 0.34, 0.16, 0, 0, 0.46, Math.PI / 2, 0, 0, true);
    addPart(visual, G.cone, dark, 0.085, 0.36, 0.085, 0, 0.02, -0.48, -Math.PI / 2, 0, 0);
    addPart(visual, G.sphere, glow, 0.055, 0.055, 0.055, -0.1, 0.07, 0.35);
    addPart(visual, G.sphere, glow, 0.055, 0.055, 0.055, 0.1, 0.07, 0.35);
    addPart(visual, G.box, dark, 0.96, 0.045, 0.06, 0, 0.06, 0.24);
    addPart(visual, G.box, dark, 0.06, 0.045, 0.8, 0, 0.06, 0);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rx = sx * 0.44;
        const rz = sz * 0.28;
        addPart(visual, G.cyl, dark, 0.075, 0.12, 0.075, rx, 0.06, rz, 0, 0, 0, true);
        const rotor = new THREE.Group();
        rotor.position.set(rx, 0.125, rz);
        visual.add(rotor);
        addPart(rotor, G.box, accent, 0.38, 0.014, 0.045, 0, 0, 0);
        addPart(rotor, G.box, accent, 0.045, 0.014, 0.38, 0, 0, 0);
        addPart(rotor, G.cyl, dark, 0.03, 0.05, 0.03, 0, 0.02, 0);
        entity.rotors.push(rotor);
      }
    }
    addPart(visual, G.cyl, dark, 0.032, 0.46, 0.032, -0.12, -0.1, 0.32, Math.PI / 2, 0, 0);
    addPart(visual, G.cyl, dark, 0.032, 0.46, 0.032, 0.12, -0.1, 0.32, Math.PI / 2, 0, 0);
    // underslung sensor pod with stencilled WASP plate + wing hazard stripe
    addPart(visual, G.box, plateMat, 0.32, 0.19, 0.14, 0, -0.17, 0.02, 0, 0, 0, true);
    addPart(visual, G.box, hazardMat, 0.2, 0.018, 0.055, 0, 0.078, 0.11);
    const thruster = addPart(visual, G.cone, thrusterMat, 0.13, 0.26, 0.13, 0, -0.22, 0, Math.PI, 0, 0);
    entity.thruster = thruster;
    entity.thrusterMat = thrusterMat;

    const flashMesh = addPart(visual, G.octa, flashMat, 0.2, 0.2, 0.34, 0, -0.08, 0.62);
    flashMesh.visible = false;
    entity.flashMesh = flashMesh;
    entity.flashMat = flashMat;
    entity.facingYaw = 0;
    entity.phase = 0;
  }

  _buildDecoyVisual(entity, def, opts) {
    const G = getSharedGeo();
    const root = new THREE.Group();
    root.name = `deployable-decoy-${entity.id}`;
    entity.root = root;
    const track = (m) => {
      entity.materials.push(m);
      return m;
    };
    const standardMat = (params) => {
      const m = new THREE.MeshStandardMaterial(params);
      track(m);
      m.userData.baseEmissive = params.emissiveIntensity || 0;
      entity.flashMats.push(m);
      return m;
    };
    const basicMat = (params) => {
      const m = new THREE.MeshBasicMaterial(params);
      track(m);
      return m;
    };
    const holoMat = (color, opacity) => {
      const m = basicMat({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      m.userData.baseOpacity = opacity;
      entity.holoMats.push(m);
      return m;
    };

    const T = getPropTextures();
    const metalMaps = {
      map: T.metal,
      bumpMap: T.metalBump,
      bumpScale: 0.014,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
    };
    const baseMat = standardMat({
      ...metalMaps,
      color: 0x4b365f,
      roughness: 0.56,
      metalness: 0.62,
      emissive: 0x120818,
      emissiveIntensity: 0.6,
    });
    const emitterMat = standardMat({
      ...metalMaps,
      color: def.accent,
      roughness: 0.34,
      metalness: 0.42,
      emissive: def.accent,
      emissiveIntensity: 2.1,
    });
    const coreMat = standardMat({
      color: 0xffffff,
      map: T.light,
      emissiveMap: T.light,
      roughness: 0.2,
      metalness: 0.1,
      emissive: def.color,
      emissiveIntensity: 2.9,
    });
    const hazardMat = standardMat({
      ...metalMaps,
      color: 0xffffff,
      map: T.hazard,
      roughness: 0.58,
      metalness: 0.34,
    });
    const plateMat = standardMat({
      color: 0xffffff,
      map: T.decoy,
      bumpMap: T.metalBump,
      bumpScale: 0.01,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      roughness: 0.54,
      metalness: 0.28,
      emissiveMap: T.decoy,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
    });
    const holo = holoMat(def.color, 0.62);
    const holoGold = holoMat(def.accent, 0.82);
    const ringMat = holoMat(def.color, 0.55);
    const fieldMat = holoMat(def.color, 0.3);

    for (let i = 0; i < 3; i++) {
      const a = i * ((Math.PI * 2) / 3) + Math.PI / 6;
      addPart(root, G.box, baseMat, 0.2, 0.07, 0.34, Math.cos(a) * 0.36, 0.035, Math.sin(a) * 0.36, 0, -a, 0, true);
    }
    addPart(root, G.cyl, baseMat, 0.42, 0.12, 0.42, 0, 0.06, 0, 0, 0, 0, true);
    addPart(root, G.cyl, hazardMat, 0.432, 0.042, 0.432, 0, 0.095, 0);
    addPart(root, G.box, plateMat, 0.36, 0.22, 0.035, 0, 0.075, 0.405);
    addPart(root, G.cyl, emitterMat, 0.34, 0.07, 0.34, 0, 0.15, 0);
    addPart(root, G.cone, baseMat, 0.38, 0.3, 0.38, 0, 0.32, 0);
    addPart(root, G.octa, coreMat, 0.16, 0.2, 0.16, 0, 0.56, 0);
    const baseRing = addPart(root, G.ring, ringMat, 0.74, 1, 0.74, 0, 0.045, 0);
    entity.baseRing = baseRing;
    entity.baseRingMat = ringMat;

    const holoGroup = new THREE.Group();
    root.add(holoGroup);
    entity.holo = holoGroup;
    // Stylised humanoid hologram silhouette rising out of the emitter.
    addPart(holoGroup, G.box, holo, 0.42, 0.48, 0.22, 0, 1.24, 0);
    addPart(holoGroup, G.box, holo, 0.66, 0.12, 0.22, 0, 1.5, 0);
    addPart(holoGroup, G.box, holo, 0.1, 0.44, 0.12, -0.36, 1.3, 0, 0, 0, 0.12);
    addPart(holoGroup, G.box, holo, 0.1, 0.44, 0.12, 0.36, 1.3, 0, 0, 0, -0.12);
    addPart(holoGroup, G.box, holo, 0.12, 0.42, 0.14, -0.12, 0.86, 0);
    addPart(holoGroup, G.box, holo, 0.12, 0.42, 0.14, 0.12, 0.86, 0);
    addPart(holoGroup, G.sphere, holo, 0.15, 0.17, 0.15, 0, 1.82, 0);
    addPart(holoGroup, G.octa, holoGold, 0.1, 0.13, 0.06, 0, 1.3, 0.13);
    addPart(holoGroup, G.box, holoGold, 0.14, 0.035, 0.03, 0, 1.84, 0.13);

    const ringDefs = [
      { y: 0.92, base: 0.62, tilt: 0.22, speed: 1.15, phase: 0.0, mat: ringMat },
      { y: 1.38, base: 0.7, tilt: -0.28, speed: -0.9, phase: 1.7, mat: holoGold },
      { y: 1.8, base: 0.58, tilt: 0.32, speed: 1.35, phase: 3.1, mat: ringMat },
    ];
    for (let i = 0; i < ringDefs.length; i++) {
      const rd = ringDefs[i];
      const group = new THREE.Group();
      group.position.y = rd.y;
      group.rotation.x = rd.tilt;
      root.add(group);
      addPart(group, G.torus, rd.mat, rd.base, rd.base, rd.base);
      entity.rings.push({ group, base: rd.base, speed: rd.speed, rate: 2.2 + i * 0.7, phase: rd.phase });
    }

    const field = addPart(root, G.ring, fieldMat, 1.4, 1, 1.4, 0, 0.05, 0);
    entity.field = field;
    entity.fieldMat = fieldMat;
    entity.coreMat = coreMat;
    entity.emitterMat = emitterMat;
    entity.phase = 0;
  }

  // ---- simulation ---------------------------------------------------------

  _updateTurret(entity, dt) {
    const def = SUPPORT.turret;
    entity.fireTimer = Math.max(0, entity.fireTimer - dt);
    const target = this._acquireTarget(entity, def);
    entity.target = target;
    const headWorldY = entity.baseY + 1.16;

    if (target) {
      const dx = target.pos.x - entity.pos.x;
      const dy = target.pos.y - headWorldY;
      const dz = target.pos.z - entity.pos.z;
      const horiz = Math.hypot(dx, dz);
      const desiredYaw = Math.atan2(dx, dz);
      const desiredPitch = Math.max(-1.15, Math.min(1.15, Math.atan2(dy, Math.max(horiz, 0.0001))));
      const k = 1 - Math.exp(-Math.max(0.01, def.turnRate) * dt);
      entity.yaw += wrapAngle(desiredYaw - entity.yaw) * k;
      entity.pitch += (desiredPitch - entity.pitch) * k;
      const yawErr = Math.abs(wrapAngle(desiredYaw - entity.yaw));
      const pitchErr = Math.abs(desiredPitch - entity.pitch);
      if (entity.fireTimer <= 0 && yawErr <= 0.22 && pitchErr <= 0.28) {
        this._fireTurret(entity, target, def);
        entity.fireTimer = def.fireInterval;
      }
    } else {
      entity.scanPhase += dt * 0.7;
      const desiredYaw = entity.baseYaw + Math.sin(entity.scanPhase) * 0.4;
      const k = 1 - Math.exp(-2.2 * dt);
      entity.yaw += wrapAngle(desiredYaw - entity.yaw) * k;
      entity.pitch += (0 - entity.pitch) * k;
    }

    if (entity.head) entity.head.rotation.y = entity.yaw;
    if (entity.gun) entity.gun.rotation.x = -entity.pitch;
    if (entity.baseRingMat) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3 + entity.id);
      entity.baseRingMat.opacity = 0.2 + 0.18 * pulse;
    }
    this._updateFlashVisual(entity, dt);
  }

  _updateDrone(entity, dt) {
    const def = SUPPORT.drone;
    const world = this.game.world || this.world;
    const player = this.game.player;
    entity.fireTimer = Math.max(0, entity.fireTimer - dt);
    const target = this._acquireTarget(entity, def);
    entity.target = target;

    const pos = entity.pos;
    const vel = entity.vel;
    let desiredX = pos.x;
    let desiredY = pos.y;
    let desiredZ = pos.z;
    let snapped = false;

    if (player && player.pos && Number.isFinite(player.pos.x) && Number.isFinite(player.pos.z)) {
      const ppos = player.pos;
      entity.orbitAngle += entity.orbitDir * 0.5 * dt;
      desiredX = ppos.x + Math.cos(entity.orbitAngle) * def.followDist;
      desiredZ = ppos.z + Math.sin(entity.orbitAngle) * def.followDist;
      desiredY = ppos.y + def.hover;
      if (world && typeof world.groundHeightAt === 'function') {
        const gy = world.groundHeightAt(desiredX, desiredZ);
        if (Number.isFinite(gy)) desiredY = Math.max(desiredY, gy + 1.2);
      }
      if (world && typeof world.sphereHit === 'function') {
        _vTarget.set(desiredX, desiredY, desiredZ);
        for (let i = 0; i < 4 && world.sphereHit(_vTarget, 0.62); i++) _vTarget.y += 0.85;
        desiredX = _vTarget.x;
        desiredY = _vTarget.y;
        desiredZ = _vTarget.z;
        _vMid.set((pos.x + desiredX) * 0.5, (pos.y + desiredY) * 0.5, (pos.z + desiredZ) * 0.5);
        if (world.sphereHit(_vMid, 0.55)) {
          desiredY += 1.6;
          entity.blockedT += dt;
        } else {
          entity.blockedT = Math.max(0, entity.blockedT - dt * 2);
        }
      }
      const farFromPlayer = Math.hypot(pos.x - ppos.x, pos.y - (ppos.y + def.hover), pos.z - ppos.z) > 15;
      if ((farFromPlayer || entity.blockedT > 0.55) && this._findFreeDroneSpot(ppos.x, ppos.y, ppos.z, def, entity.orbitAngle, _vFree)) {
        pos.copy(_vFree);
        vel.set(0, 0, 0);
        entity.blockedT = 0;
        entity.orbitAngle = Math.atan2(pos.z - ppos.z, pos.x - ppos.x);
        snapped = true;
      }
    }

    if (!snapped) {
      let dx = desiredX - pos.x;
      let dy = desiredY - pos.y;
      let dz = desiredZ - pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.02) {
        const speed = Math.min(14, Math.max(0, dist * 4.8));
        const inv = 1 / dist;
        _vDesired.set(dx * inv * speed, dy * inv * speed, dz * inv * speed);
        const k = 1 - Math.exp(-6 * dt);
        vel.x += (_vDesired.x - vel.x) * k;
        vel.y += (_vDesired.y - vel.y) * k;
        vel.z += (_vDesired.z - vel.z) * k;
        const vlen = Math.hypot(vel.x, vel.y, vel.z);
        if (vlen > 16) {
          const s = 16 / vlen;
          vel.x *= s;
          vel.y *= s;
          vel.z *= s;
        }
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
        pos.z += vel.z * dt;
      } else {
        const damp = Math.exp(-8 * dt);
        vel.x *= damp;
        vel.y *= damp;
        vel.z *= damp;
      }

      if (world && typeof world.sphereHit === 'function') this._pushOutOfBlocks(world, pos, 0.62);

      // Stay inside the level corridor and above the ground.
      const limitX = ARENA.wall - 0.9;
      if (pos.x > limitX) pos.x = limitX;
      else if (pos.x < -limitX) pos.x = -limitX;
      if (world) {
        if (Number.isFinite(world.wallMaxZ) && pos.z > world.wallMaxZ - 0.9) pos.z = world.wallMaxZ - 0.9;
        if (Number.isFinite(world.wallMinZ) && pos.z < world.wallMinZ + 0.9) pos.z = world.wallMinZ + 0.9;
      }
      if (world && typeof world.groundHeightAt === 'function') {
        const gy = world.groundHeightAt(pos.x, pos.z);
        if (Number.isFinite(gy) && pos.y < gy + 1.05) {
          pos.y = gy + 1.05;
          if (vel.y < 0) vel.y = 0;
        }
      }
      if (world && typeof world.sphereHit === 'function') this._pushOutOfBlocks(world, pos, 0.62);

      if (player && player.pos && Number.isFinite(player.pos.x)) {
        const hd = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
        if (hd > 20) {
          if (this._findFreeDroneSpot(player.pos.x, player.pos.y, player.pos.z, def, entity.orbitAngle, _vFree)) {
            pos.copy(_vFree);
            vel.set(0, 0, 0);
          } else {
            const s = 20 / hd;
            pos.x = player.pos.x + (pos.x - player.pos.x) * s;
            pos.z = player.pos.z + (pos.z - player.pos.z) * s;
            if (world && typeof world.sphereHit === 'function') this._pushOutOfBlocks(world, pos, 0.62);
          }
        }
      }
    }

    let desiredYaw = entity.facingYaw;
    if (target) {
      desiredYaw = Math.atan2(target.pos.x - pos.x, target.pos.z - pos.z);
    } else {
      const hv = Math.hypot(vel.x, vel.z);
      if (hv > 0.6) desiredYaw = Math.atan2(vel.x, vel.z);
      else if (player && player.pos) desiredYaw = Math.atan2(player.pos.x - pos.x, player.pos.z - pos.z);
    }
    const yk = 1 - Math.exp(-6.5 * dt);
    entity.facingYaw += wrapAngle(desiredYaw - entity.facingYaw) * yk;
    if (entity.root) {
      entity.root.position.copy(pos);
      entity.root.rotation.y = entity.facingYaw;
    }

    if (entity.visual) {
      const bob = Math.sin(this.time * 3.2 + entity.phase) * 0.06;
      entity.visual.position.y = bob;
      const sy = Math.sin(entity.facingYaw);
      const cy = Math.cos(entity.facingYaw);
      const fwd = vel.x * sy + vel.z * cy;
      const right = vel.x * cy - vel.z * sy;
      const tk = 1 - Math.exp(-8 * dt);
      const tiltX = Math.max(-0.22, Math.min(0.22, fwd * 0.018));
      const tiltZ = Math.max(-0.28, Math.min(0.28, -right * 0.025));
      entity.visual.rotation.x += (tiltX - entity.visual.rotation.x) * tk;
      entity.visual.rotation.z += (tiltZ - entity.visual.rotation.z) * tk;
    }
    for (let i = 0; i < entity.rotors.length; i++) entity.rotors[i].rotation.y += dt * 34;
    if (entity.thrusterMat) {
      entity.thrusterMat.opacity = 0.52 + 0.3 * (0.5 + 0.5 * Math.sin(this.time * 17 + entity.phase));
    }
    if (target && entity.fireTimer <= 0) {
      this._fireDrone(entity, target, def);
      entity.fireTimer = def.fireInterval;
    }
    this._updateFlashVisual(entity, dt);
  }

  _updateDecoy(entity, dt) {
    const t = this.time + entity.phase * 0.37;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.4);
    const flick = 0.78 + 0.14 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.3 + 1.1);
    const boost = 1 + entity.flash * 0.2;
    for (let i = 0; i < entity.holoMats.length; i++) {
      const m = entity.holoMats[i];
      m.opacity = Math.min(1, m.userData.baseOpacity * flick * boost);
    }
    if (entity.holo) entity.holo.position.y = Math.sin(t * 1.9) * 0.05;
    for (let i = 0; i < entity.rings.length; i++) {
      const r = entity.rings[i];
      r.group.rotation.y += r.speed * dt;
      const s = r.base * (0.94 + 0.1 * pulse + 0.04 * Math.sin(t * r.rate + r.phase));
      r.group.scale.setScalar(s);
    }
    if (entity.field && entity.fieldMat) {
      const loop = (t * 0.72 + entity.phase) % 1;
      const s = 1.3 + loop * 2.8;
      entity.field.scale.set(s, 1, s);
      entity.fieldMat.opacity = (1 - loop) * 0.36 * (0.55 + 0.45 * pulse);
    }
    if (entity.baseRingMat) entity.baseRingMat.opacity = 0.34 + 0.22 * pulse;
    this._updateFlashVisual(entity, dt);
  }

  _updateFlashVisual(entity, dt) {
    if (entity.flashT > 0) {
      entity.flashT = Math.max(0, entity.flashT - dt);
      const k = entity.flashT / 0.07;
      if (entity.flashMesh) entity.flashMesh.visible = k > 0;
      if (entity.flashMat) entity.flashMat.opacity = Math.min(1, k * 1.25);
    } else if (entity.flashMesh && entity.flashMesh.visible) {
      entity.flashMesh.visible = false;
      if (entity.flashMat) entity.flashMat.opacity = 0;
    }
  }

  _applyFlash(entity) {
    const k = 1 + entity.flash * 2.2;
    for (let i = 0; i < entity.flashMats.length; i++) {
      const m = entity.flashMats[i];
      m.emissiveIntensity = m.userData.baseEmissive * k;
    }
  }

  // ---- targeting / firing -------------------------------------------------

  _acquireTarget(entity, def) {
    const game = this.game;
    const enemies = game ? game.enemies : null;
    const list = enemies ? enemies.enemies || enemies.list : null;
    if (!list || !list.length) return null;
    const world = game.world || this.world;
    this._originPos(entity, _vOrigin);
    const r2 = def.range * def.range;
    let best = null;
    let bestD2 = r2;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || !e.alive || e.dying || e.spawning) continue;
      const ep = e.pos;
      if (!ep || !Number.isFinite(ep.x) || !Number.isFinite(ep.y) || !Number.isFinite(ep.z)) continue;
      if (world && typeof world.isLoadedAt === 'function' && !world.isLoadedAt(ep.x, ep.z)) continue;
      const dx = ep.x - _vOrigin.x;
      const dy = ep.y - _vOrigin.y;
      const dz = ep.z - _vOrigin.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (best && d2 >= bestD2) continue;
      if (d2 > r2) continue;
      if (!this._losClear(world, _vOrigin, ep, 0.16)) continue;
      best = e;
      bestD2 = d2;
    }
    return best;
  }

  _originPos(entity, out) {
    if (entity.kind === 'turret') return out.set(entity.pos.x, entity.baseY + 1.16, entity.pos.z);
    return out.copy(entity.pos);
  }

  _muzzlePos(entity, out) {
    if (entity.kind === 'turret') {
      const pitch = entity.pitch || 0;
      const yaw = entity.yaw || 0;
      const cp = Math.cos(pitch);
      const len = 0.94;
      return out.set(
        entity.pos.x + Math.sin(yaw) * cp * len,
        entity.baseY + 1.16 + Math.sin(pitch) * len,
        entity.pos.z + Math.cos(yaw) * cp * len,
      );
    }
    return out.copy(entity.pos);
  }

  _fireTurret(entity, target, def) {
    this._muzzlePos(entity, _vMuzzle);
    this._shoot(entity, target, _vMuzzle, def);
  }

  _fireDrone(entity, target, def) {
    const pos = entity.pos;
    const tp = target.pos;
    _vDir.set(tp.x - pos.x, tp.y - pos.y, tp.z - pos.z);
    const len = _vDir.length();
    if (len < 1e-4) return;
    _vDir.multiplyScalar(1 / len);
    _vMuzzle.set(pos.x + _vDir.x * 0.52, pos.y - 0.06 + _vDir.y * 0.3, pos.z + _vDir.z * 0.52);
    this._shoot(entity, target, _vMuzzle, def);
  }

  _shoot(entity, target, muzzle, def) {
    const tp = target.pos;
    _vHit.set(tp.x, tp.y, tp.z);
    _vShotDir.copy(_vHit).sub(muzzle);
    const len = _vShotDir.length();
    if (len < 1e-4) return;
    _vShotDir.multiplyScalar(1 / len);

    const fx = this.game ? this.game.fx : null;
    if (fx) {
      if (typeof fx.tracer === 'function') fx.tracer(muzzle, _vHit);
      if (typeof fx.impactSparks === 'function') {
        fx.impactSparks(_vHit, hexCss(def.color), entity.kind === 'turret' ? 0.72 : 0.58);
      }
      if (typeof fx.muzzle === 'function') fx.muzzle(muzzle, _vShotDir);
    }

    const preset = this.game ? this.game.difficultyPreset : null;
    const mult = preset && Number.isFinite(preset.playerDamageMult) ? preset.playerDamageMult : 1;
    const enemies = this.game ? this.game.enemies : null;
    if (enemies && typeof enemies.damageEnemy === 'function') {
      enemies.damageEnemy(target, def.damage * mult, _vShotDir, _vHit);
    }

    entity.flashT = 0.07;
    if (entity.flashMesh) entity.flashMesh.visible = true;
    if (entity.flashMat) entity.flashMat.opacity = 1;
    this._shotAudio(entity);
  }

  // ---- damage / destruction ----------------------------------------------

  _damageEntity(entity, amount, opts = {}) {
    if (!entity || !entity.alive || entity.disposed) return false;
    const dmg = Number(amount);
    if (!Number.isFinite(dmg) || dmg <= 0) return false;
    entity.hp -= dmg;
    entity.flash = 1;
    const fx = this.game ? this.game.fx : null;
    const hitPos = opts && (opts.hitPos || opts.pos) ? opts.hitPos || opts.pos : entity.pos;
    if (fx && typeof fx.impactSparks === 'function') {
      fx.impactSparks(hitPos, hexCss(SUPPORT[entity.kind].color), 0.75);
    }
    if (entity.hp <= 0) {
      entity.hp = 0;
      this._destroyEntity(entity, { cause: (opts && opts.cause) || 'damage', hitPos });
      return true;
    }
    return false;
  }

  _destroyEntity(entity, opts = {}) {
    if (!entity) return;
    entity.alive = false;
    if (entity.disposed) return;
    entity.disposed = true;
    const idx = this.list.indexOf(entity);
    if (idx >= 0) this.list.splice(idx, 1);
    if (!opts.silent) {
      this._deathFx(entity);
      if (this.game && this.game.audio && typeof this.game.audio.supportDown === 'function') {
        this.game.audio.supportDown(entity.kind);
      }
    }
    if (entity.root) {
      if (entity.root.parent) entity.root.parent.remove(entity.root);
      entity.root.clear();
      entity.root = null;
    }
    for (let i = 0; i < entity.materials.length; i++) entity.materials[i].dispose();
    entity.materials.length = 0;
    entity.flashMats.length = 0;
    entity.flashMesh = null;
    entity.flashMat = null;
    entity.head = null;
    entity.gun = null;
    entity.visual = null;
    entity.target = null;
    entity.holo = null;
    entity.field = null;
    entity.fieldMat = null;
    entity.baseRing = null;
    entity.baseRingMat = null;
    entity.rotors.length = 0;
    entity.rings.length = 0;
    entity.holoMats.length = 0;
  }

  // ---- FX / audio ---------------------------------------------------------

  _placementFx(entity) {
    const fx = this.game ? this.game.fx : null;
    if (!fx) return;
    const def = SUPPORT[entity.kind];
    const baseY = entity.kind === 'drone' ? entity.pos.y - 0.5 : entity.baseY ?? entity.pos.y - entity.hitHeight * 0.5;
    _vBase.set(entity.pos.x, baseY, entity.pos.z);
    if (typeof fx.dustPuff === 'function') fx.dustPuff(_vBase, entity.kind === 'drone' ? 0.5 : 0.85);
    if (typeof fx.impactSparks === 'function') fx.impactSparks(entity.pos, hexCss(def.color), 0.9);
  }

  _deathFx(entity) {
    const fx = this.game ? this.game.fx : null;
    if (!fx) return;
    const def = SUPPORT[entity.kind];
    const css = hexCss(def.color);
    const pos = entity.pos;
    if (typeof fx.impactSparks === 'function') fx.impactSparks(pos, css, 1.45);
    const baseY = entity.kind === 'drone' ? pos.y - 0.4 : entity.baseY ?? pos.y - entity.hitHeight * 0.5;
    _vBase.set(pos.x, baseY, pos.z);
    if (typeof fx.dustPuff === 'function') fx.dustPuff(_vBase, entity.kind === 'drone' ? 0.55 : 0.95);
    if (typeof fx.hullBurn === 'function') fx.hullBurn(pos, css, 0.5, { smoke: 1, fire: 0, sparks: 2 });
  }

  _deployAudio(entity) {
    const audio = this.game ? this.game.audio : null;
    if (!audio) return;
    // main.js plays audio.supportDeploy(id) after a successful placement; only
    // call the optional kind-specific deploy hooks here when the audio engine
    // provides them.
    if (entity.kind === 'decoy') {
      if (typeof audio.decoyDeploy === 'function') audio.decoyDeploy('decoy');
    } else if (typeof audio.turretDeploy === 'function') {
      audio.turretDeploy(entity.kind);
    }
  }

  _shotAudio(entity) {
    const audio = this.game ? this.game.audio : null;
    if (!audio) return;
    if (entity.kind === 'drone') {
      if (typeof audio.droneShot === 'function') audio.droneShot('drone');
      else if (typeof audio.supportShot === 'function') audio.supportShot('drone');
      else if (typeof audio.nailShot === 'function') audio.nailShot();
    } else {
      if (typeof audio.turretShot === 'function') audio.turretShot('turret');
      else if (typeof audio.supportShot === 'function') audio.supportShot('turret');
      else if (typeof audio.nailShot === 'function') audio.nailShot();
    }
  }
}
