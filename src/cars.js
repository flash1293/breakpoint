import * as THREE from 'three';
import { CANAL, CAR, CELL, DECK_Y } from './config.js';
import { mulberry32 } from './textures.js';

const HALF = CELL / 2;
const GRAVITY = 23;

// local car axes: +X right, +Y up, -Z forward
const MODELS = {
  taxi: { w: 1.94, h: 1.54, l: 4.5, wheelR: 0.34, clearance: 0.16, bodyH: 0.62, cabinLen: 2.22, cabinZ: 0.2, cabinW: 0.84, kind: 'taxi' },
  sedan: { w: 1.92, h: 1.46, l: 4.5, wheelR: 0.34, clearance: 0.16, bodyH: 0.58, cabinLen: 2.22, cabinZ: 0.22, cabinW: 0.84, kind: 'sedan' },
  hatch: { w: 1.86, h: 1.5, l: 3.95, wheelR: 0.33, clearance: 0.16, bodyH: 0.6, cabinLen: 2.02, cabinZ: 0.3, cabinW: 0.84, kind: 'hatch' },
  sport: { w: 1.94, h: 1.22, l: 4.3, wheelR: 0.34, clearance: 0.13, bodyH: 0.52, cabinLen: 1.86, cabinZ: 0.28, cabinW: 0.8, kind: 'sport' },
  van: { w: 2.08, h: 2.05, l: 5.0, wheelR: 0.38, clearance: 0.18, bodyH: 0.68, cabinLen: 3.46, cabinZ: 0.42, cabinW: 0.87, kind: 'van' },
  pickup: { w: 2.0, h: 1.72, l: 4.95, wheelR: 0.37, clearance: 0.2, bodyH: 0.68, cabinLen: 1.75, cabinZ: -0.38, cabinW: 0.84, kind: 'pickup' },
};

/** Parked cars: some on the bridges, some around the south plaza. */
export const CAR_SPECS = [
  // bridge traffic
  { id: 'taxi', model: 'taxi', color: '#f0b62c', accent: '#1f2126', x: -1.65, z: 8.35, yaw: 0, deck: true },
  { id: 'sport', model: 'sport', color: '#d63a2c', accent: '#f5efe2', x: 1.65, z: 6.35, yaw: Math.PI, deck: true },
  { id: 'van', model: 'van', color: '#2e77b0', accent: '#efe9dc', x: 21.6, z: 8.15, yaw: Math.PI, deck: true },
  { id: 'compact', model: 'hatch', color: '#ece5d6', accent: '#2e77b0', x: -21.6, z: 7.3, yaw: 0, deck: true },
  { id: 'pickup2', model: 'pickup', color: '#cfd8df', accent: '#e07a2c', x: -45.6, z: 7.8, yaw: 0, deck: true },
  { id: 'hatch4', model: 'hatch', color: '#e8b93a', accent: '#23262b', x: 45.6, z: 6.5, yaw: Math.PI, deck: true },
  // south side
  { id: 'pickup', model: 'pickup', color: '#e9e4d8', accent: '#c8532b', x: 15.2, z: 31.2, yaw: 0, deck: false },
  { id: 'sedan', model: 'sedan', color: '#3f8d67', accent: '#f0eadf', x: -17.6, z: 28.0, yaw: 0.3, deck: false },
  { id: 'hatch2', model: 'hatch', color: '#e17a2f', accent: '#1f2125', x: -7.6, z: 35.6, yaw: -0.2, deck: false },
  { id: 'sedan2', model: 'sedan', color: '#b9c2ca', accent: '#2e77b0', x: -37.8, z: 31.4, yaw: 0.08, deck: false },
  { id: 'van2', model: 'van', color: '#d9d5cb', accent: '#c8532b', x: -28.0, z: 45.6, yaw: Math.PI / 2, deck: false },
  { id: 'hatch3', model: 'hatch', color: '#3f79b8', accent: '#f0eadf', x: 35.5, z: 58.5, yaw: 0.1, deck: false },
  { id: 'sport2', model: 'sport', color: '#2d7fb8', accent: '#f5efe2', x: 39.0, z: 44.6, yaw: 1.2, deck: false },
  // north side
  { id: 'sedan3', model: 'sedan', color: '#e8e2d4', accent: '#c8532b', x: -44.2, z: -18.5, yaw: 0.1, deck: false },
];

const _qInv = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _r = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _corner = new THREE.Vector3();
const _normal = new THREE.Vector3(0, 1, 0);

function integrateQuat(q, w, dt) {
  const len = w.length();
  if (len < 1e-6) return;
  _axis.copy(w).divideScalar(len);
  _dq.setFromAxisAngle(_axis, len * dt);
  q.premultiply(_dq).normalize();
}

// ---------------------------------------------------------------------------
// CarSystem — visual cars, support checks, rigid-body tumbling after blasts
// ---------------------------------------------------------------------------
export class CarSystem {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;
    this.fx = world.fx;
    this.audio = world.audio;
    this.group = new THREE.Group();
    this.group.name = 'cars';
    this.scene.add(this.group);
    this.list = [];
    this.rand = mulberry32(9917);

    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.unitWheel = new THREE.CylinderGeometry(1, 1, 1, 16);
    this.unitWheel.rotateZ(Math.PI / 2); // cylinder axis along X

    this.mats = {
      trim: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.78, metalness: 0.25 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.93, metalness: 0.02 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x284a60, roughness: 0.14, metalness: 0.5 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xc7ced2, roughness: 0.28, metalness: 0.72 }),
      light: new THREE.MeshStandardMaterial({ color: 0xfff8e4, roughness: 0.3, emissive: 0xfff1c8, emissiveIntensity: 0.6 }),
      tail: new THREE.MeshStandardMaterial({ color: 0xb81d15, roughness: 0.35, emissive: 0x8e0f08, emissiveIntensity: 0.55 }),
    };
    this.paintCache = new Map();
  }

  _paint(color) {
    let m = this.paintCache.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.22 });
      this.paintCache.set(color, m);
    }
    return m;
  }

  // ---- construction -------------------------------------------------------

  reset() {
    this.group.clear();
    this.list.length = 0;
    this._nextIndex = 0;
  }

  /** Spawn this chunk's parked traffic at global z = local z + baseZ. */
  spawnChunk(chunkIndex, baseZ) {
    CAR_SPECS.forEach((baseSpec) => {
      const spec = {
        ...baseSpec,
        id: `${chunkIndex}:${baseSpec.id}`,
        z: baseSpec.z + baseZ,
        chunk: chunkIndex,
      };
      this._createCar(spec, this._nextIndex++);
    });
  }

  removeChunk(chunkIndex) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const car = this.list[i];
      if (car.spec.chunk !== chunkIndex) continue;
      this.group.remove(car.group);
      this.list.splice(i, 1);
    }
  }

  _createCar(spec, index) {
    const model = MODELS[spec.model];
    const surfaceY = spec.deck ? DECK_Y : this.world.groundHeightAt(spec.x, spec.z);
    const center = new THREE.Vector3(spec.x, surfaceY + model.h / 2, spec.z);
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
    const group = this._buildVisual(model, spec.color, spec.accent);
    group.position.copy(center);
    group.quaternion.copy(quat);
    this.group.add(group);

    const palette = [spec.color, spec.accent, '#23262b', '#7ea9bd', '#17181b', '#c5ccd0'];
    const car = {
      id: spec.id,
      index,
      chunk: spec.chunk ?? 0,
      spec: { ...spec, model: { ...model }, palette },
      group,
      model,
      pos: center,
      quat,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      half: new THREE.Vector3(model.w / 2, model.h / 2, model.l / 2),
      invI: 12 / (model.w * model.w + model.h * model.h + model.l * model.l),
      hp: CAR.hp,
      maxHp: CAR.hp,
      alive: true,
      armed: false,
      fuse: 0,
      fuseTotal: 0,
      dynamic: false,
      resting: true,
      sleepTimer: 0,
      armedAt: 0,
      phase: this.rand() * Math.PI * 2,
      smokeAcc: 0,
      impactCooldown: 0,
      splashed: false,
      exploded: false,
    };
    this.list.push(car);
  }

  _buildVisual(model, paintColor, accentColor) {
    const { w, h, l, wheelR, clearance, bodyH, cabinLen, cabinZ, cabinW, kind } = model;
    const root = new THREE.Group();
    const paint = this._paint(paintColor);
    const accent = this._paint(accentColor);
    const { trim, tire, glass, chrome, light, tail } = this.mats;

    const addBox = (mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      root.add(m);
      return m;
    };

    const bottom = -h / 2;
    const chassisBottom = bottom + clearance;
    const lowerTop = chassisBottom + bodyH;
    const roofT = 0.075;
    const glassH = Math.max(0.25, h / 2 - roofT - lowerTop - 0.015);
    const glassY = lowerTop + glassH / 2 + 0.008;
    const roofY = h / 2 - roofT / 2;

    // chassis
    addBox(paint, w, bodyH, l, 0, chassisBottom + bodyH / 2, 0);
    // hood stripe
    const hoodLen = Math.max(0.5, l / 2 + (cabinZ - cabinLen / 2));
    addBox(accent, w * 0.36, 0.024, hoodLen * 0.82, 0, lowerTop + 0.012, -l / 2 + hoodLen * 0.46);

    // greenhouse: dark glass volume with body-coloured roof + pillars
    const cw = w * cabinW;
    addBox(glass, cw, glassH, cabinLen, 0, glassY, cabinZ);
    addBox(paint, cw + 0.055, roofT, cabinLen + 0.08, 0, roofY, cabinZ);

    const pillarZ = [cabinZ - cabinLen / 2 + 0.06, cabinZ + cabinLen / 2 - 0.06];
    for (const px of [-cw * 0.48, cw * 0.48]) {
      for (const pz of pillarZ) addBox(paint, 0.09, glassH, 0.12, px, glassY, pz);
      // B pillar
      addBox(paint, 0.07, glassH, 0.085, px, glassY, cabinZ);
    }

    // bumpers + grille
    addBox(trim, w * 0.94, 0.17, 0.2, 0, chassisBottom + bodyH * 0.24, -l / 2 - 0.04);
    addBox(trim, w * 0.94, 0.17, 0.2, 0, chassisBottom + bodyH * 0.24, l / 2 + 0.04);
    addBox(trim, w * 0.3, 0.15, 0.05, 0, chassisBottom + bodyH * 0.68, -l / 2 - 0.055);
    // lights
    for (const sx of [-1, 1]) {
      addBox(light, 0.32, 0.14, 0.06, sx * w * 0.31, chassisBottom + bodyH * 0.73, -l / 2 - 0.06);
      addBox(tail, 0.3, 0.13, 0.06, sx * w * 0.31, chassisBottom + bodyH * 0.7, l / 2 + 0.06);
    }
    // mirrors
    for (const sx of [-1, 1]) {
      addBox(trim, 0.15, 0.09, 0.18, sx * (cw / 2 + 0.08), glassY + 0.03, cabinZ - cabinLen / 2 + 0.22);
    }
    // door handles
    for (const sx of [-1, 1]) {
      addBox(chrome, 0.035, 0.035, 0.22, sx * (w / 2 + 0.012), lowerTop - 0.07, cabinZ - 0.1);
      addBox(chrome, 0.035, 0.035, 0.22, sx * (w / 2 + 0.012), lowerTop - 0.07, cabinZ + 0.55);
    }

    // wheels: tire + hubcap
    const wheelZ = l * 0.3;
    const wheelX = w / 2 - 0.1;
    const tireW = kind === 'sport' ? 0.3 : 0.26;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wx = sx * wheelX;
        const wz = sz * wheelZ;
        const wy = bottom + wheelR;
        const t = new THREE.Mesh(this.unitWheel, tire);
        t.scale.set(tireW, wheelR, wheelR);
        t.position.set(wx, wy, wz);
        t.castShadow = true;
        root.add(t);
        const hub = new THREE.Mesh(this.unitWheel, chrome);
        hub.scale.set(tireW + 0.02, wheelR * 0.56, wheelR * 0.56);
        hub.position.set(wx, wy, wz);
        root.add(hub);
      }
    }

    // model-specific flair ------------------------------------------------
    if (kind === 'taxi') {
      addBox(trim, w + 0.016, 0.13, l * 0.72, 0, chassisBottom + bodyH * 0.58, 0.05);
      // roof sign
      addBox(paint, 0.66, 0.17, 0.3, 0, h / 2 + 0.085, cabinZ);
      addBox(trim, 0.46, 0.075, 0.01, 0, h / 2 + 0.09, cabinZ - 0.153);
      addBox(trim, 0.46, 0.075, 0.01, 0, h / 2 + 0.09, cabinZ + 0.153);
    } else if (kind === 'sport') {
      // rear wing
      addBox(paint, w * 0.84, 0.055, 0.3, 0, lowerTop + 0.27, l / 2 - 0.24);
      addBox(trim, 0.08, 0.24, 0.1, -w * 0.3, lowerTop + 0.14, l / 2 - 0.24);
      addBox(trim, 0.08, 0.24, 0.1, w * 0.3, lowerTop + 0.14, l / 2 - 0.24);
      // front splitter
      addBox(trim, w * 0.9, 0.05, 0.24, 0, chassisBottom + 0.05, -l / 2 - 0.02);
    } else if (kind === 'pickup') {
      const bedLen = l * 0.4;
      const bedCenter = l / 2 - bedLen / 2 - 0.12;
      addBox(trim, w * 0.8, 0.05, bedLen, 0, lowerTop + 0.03, bedCenter);
      addBox(paint, 0.1, 0.2, bedLen, -(w / 2 - 0.06), lowerTop + 0.12, bedCenter);
      addBox(paint, 0.1, 0.2, bedLen, w / 2 - 0.06, lowerTop + 0.12, bedCenter);
      addBox(paint, w * 0.94, 0.2, 0.1, 0, lowerTop + 0.12, l / 2 - 0.04);
    } else if (kind === 'van') {
      addBox(accent, w + 0.016, 0.2, l * 0.62, 0, chassisBottom + bodyH * 0.62, 0.12);
      addBox(trim, 0.62, 0.09, 0.62, 0, h / 2 + 0.045, -0.45);
    } else if (kind === 'hatch') {
      // little roof spoiler lip
      addBox(paint, cw + 0.06, 0.05, 0.16, 0, h / 2 - 0.03, cabinZ + cabinLen / 2 + 0.03);
    }

    return root;
  }

  // ---- collision helpers --------------------------------------------------

  _isSupported(car) {
    const feetY = car.pos.y - car.half.y;
    const { w, l } = car.model;
    const samples = [
      [-w * 0.3, -l * 0.3],
      [w * 0.3, -l * 0.3],
      [-w * 0.3, l * 0.3],
      [w * 0.3, l * 0.3],
    ];
    let supported = 0;
    for (const [lx, lz] of samples) {
      _v1.set(lx, 0, lz).applyQuaternion(car.quat);
      const sx = car.pos.x + _v1.x;
      const sz = car.pos.z + _v1.z;
      const gh = this.world.groundHeightAt(sx, sz);
      if (Math.abs(feetY - gh) < 0.2) {
        supported++;
        continue;
      }
      const row = Math.round(feetY / CELL) - 1;
      if (row >= -1 && Math.abs((row + 1) * CELL - feetY) < 0.12) {
        const b = this.world.blocks.get(`${Math.round(sx / CELL)},${row},${Math.round(sz / CELL)}`);
        if (b) supported++;
      }
    }
    return supported >= 2;
  }

  _makeDynamic(car) {
    if (car.dynamic) return;
    car.dynamic = true;
    car.resting = false;
    car.sleepTimer = 0;
    if (this.world.inCanal(car.pos.x, car.pos.z) && car.pos.y - car.half.y < CANAL.water + 0.3) {
      car.splashed = true;
    }
  }

  _arm(car) {
    if (car.armed) return false;
    car.armed = true;
    car.fuse = CAR.fuseMin + this.rand() * (CAR.fuseMax - CAR.fuseMin);
    car.fuseTotal = car.fuse;
    return true;
  }

  /** Sphere vs car OBB. Used by rockets. */
  carHit(pos, radius = 0.1) {
    for (const car of this.list) {
      if (!car.alive) continue;
      _qInv.copy(car.quat).invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const dx = Math.max(Math.abs(_v1.x) - car.half.x, 0);
      const dy = Math.max(Math.abs(_v1.y) - car.half.y, 0);
      const dz = Math.max(Math.abs(_v1.z) - car.half.z, 0);
      if (dx * dx + dy * dy + dz * dz <= radius * radius) return car;
    }
    return null;
  }

  /** Keep the player out of cars (OBB push-out in the horizontal plane). */
  pushOutOfCars(pos, radius, height) {
    let pushed = false;
    for (const car of this.list) {
      if (!car.alive) continue;
      const carBottom = car.pos.y - car.half.y;
      const carTop = car.pos.y + car.half.y;
      if (pos.y > carTop - 0.05 || pos.y + height < carBottom + 0.05) continue;

      _qInv.copy(car.quat).invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const hx = car.half.x;
      const hz = car.half.z;
      const px = _v1.x;
      const pz = _v1.z;
      // inside the footprint?
      if (Math.abs(px) <= hx && Math.abs(pz) <= hz) {
        const outX = hx - Math.abs(px);
        const outZ = hz - Math.abs(pz);
        if (outX < outZ) _v1.x = (px < 0 ? -1 : 1) * (hx + radius + 0.01);
        else _v1.z = (pz < 0 ? -1 : 1) * (hz + radius + 0.01);
      } else {
        const cx = Math.max(-hx, Math.min(hx, px));
        const cz = Math.max(-hz, Math.min(hz, pz));
        const dx = px - cx;
        const dz = pz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        const d = Math.sqrt(d2) || 0.0001;
        const push = radius - d + 0.005;
        _v1.x = px + (dx / d) * push;
        _v1.z = pz + (dz / d) * push;
      }
      _v2.copy(_v1).applyQuaternion(car.quat).add(car.pos);
      pos.x = _v2.x;
      pos.z = _v2.z;
      pushed = true;
    }
    return pushed;
  }

  // ---- explosions ---------------------------------------------------------

  /**
   * Apply blast damage + impulse to every car in range. Cars that hit 0 HP
   * start a short fuse (handled by the game loop) before detonating.
   */
  applyExplosion(pos, radius, damage, opts = {}) {
    const result = { carsHit: 0, carsArmed: 0, directCarHit: false, directCarDestroyed: false };
    for (const car of this.list) {
      if (!car.alive) continue;
      _qInv.copy(car.quat).invert();
      _v1.copy(pos).sub(car.pos).applyQuaternion(_qInv);
      const dx = Math.max(Math.abs(_v1.x) - car.half.x, 0);
      const dy = Math.max(Math.abs(_v1.y) - car.half.y, 0);
      const dz = Math.max(Math.abs(_v1.z) - car.half.z, 0);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= radius) continue;

      let dmg = damage * Math.pow(1 - d / radius, 1.05);
      const direct = opts.directCarId === car.id;
      if (direct) {
        dmg += opts.directBonus ?? 0;
        result.directCarHit = true;
      }
      if (dmg < 1) continue;
      car.hp -= dmg;
      result.carsHit++;

      const fall = Math.max(0, 1 - d / radius);
      const power = (3.0 + 6.6 * fall) * (direct ? 1.2 : 1);
      _v2.copy(car.pos).sub(pos);
      if (_v2.lengthSq() < 0.02) _v2.set(0, 1, 0);
      // bias the impulse upward a little so cars flip instead of just sliding
      _v2.y = Math.abs(_v2.y) + 0.22;
      _v2.normalize();
      this._makeDynamic(car);
      car.vel.addScaledVector(_v2, power);
      car.vel.y += 0.8 + 2.2 * fall;
      car.angVel.x += (this.rand() - 0.5) * 4.6 + _v2.z * 2.6 * fall;
      car.angVel.z += (this.rand() - 0.5) * 4.6 - _v2.x * 2.6 * fall;
      car.angVel.y += (this.rand() - 0.5) * 3.4;

      if (car.hp <= 0 && !car.armed) {
        this._arm(car);
        result.carsArmed++;
        if (direct) result.directCarDestroyed = true;
      }
    }
    return result;
  }

  /** Nailer bullet hits: chip car HP, arm its fuse when it hits zero. */
  applyBulletDamage(car, amount, hitPoint, dir) {
    if (!car.alive) return { hit: false, killed: false, armed: false };
    car.hp -= amount;
    this.fx.impactSparks(hitPoint, '#ffd28a', 0.9);
    if (car.dynamic) car.vel.addScaledVector(dir, 0.5);
    if (car.hp <= 0 && !car.armed) {
      this._arm(car);
      return { hit: true, killed: true, armed: true };
    }
    return { hit: true, killed: false, armed: false };
  }

  /** Called when a car's fuse runs out. Hides the car and throws big chunks. */
  kill(car) {
    if (!car.alive) return;
    car.alive = false;
    car.armed = false;
    car.dynamic = false;
    car.group.visible = false;
    this.fx.debris.carBurst(car);
  }

  // ---- simulation ---------------------------------------------------------

  update(dt, time) {
    for (const car of this.list) {
      if (!car.alive) continue;

      // parked cars fall when whatever holds them up disappears
      if (!car.dynamic) {
        if (!this._isSupported(car)) {
          this._makeDynamic(car);
          car.vel.set(0, -1.4, 0);
          car.angVel.set((this.rand() - 0.5) * 0.8, (this.rand() - 0.5) * 0.4, (this.rand() - 0.5) * 0.8);
        }
      }
      if (car.dynamic) this._stepDynamic(car, dt, time);

      // write transform
      const g = car.group;
      g.position.copy(car.pos);
      g.quaternion.copy(car.quat);

      // armed fuse: rattling + smoke
      if (car.armed) {
        const urgency = 1 - Math.min(1, car.fuse / Math.max(0.01, car.fuseTotal));
        const amp = 0.025 + urgency * 0.055;
        g.position.x += Math.sin(time * 93 + car.phase) * amp;
        g.position.z += Math.cos(time * 85 + car.phase) * amp;
        g.position.y += Math.sin(time * 101 + car.phase * 1.7) * amp * 0.5;
        const s = 1 + Math.sin(time * 42 + car.phase) * 0.028;
        g.scale.set(s, 1 / s, s);
        car.smokeAcc += dt;
        if (car.smokeAcc > 0.055) {
          car.smokeAcc = 0;
          this.fx.burning(car.pos, car.half, urgency);
        }
      } else if (g.scale.x !== 1) {
        g.scale.set(1, 1, 1);
      }
    }
  }

  _stepDynamic(car, dt, time) {
    const steps = 2;
    const h = dt / steps;
    car.impactCooldown = Math.max(0, car.impactCooldown - dt);
    const hx = car.half.x;
    const hy = car.half.y;
    const hz = car.half.z;

    let contactAny = false;
    let maxImpact = 0;
    let splashNow = false;
    let landedAt = null;

    for (let s = 0; s < steps; s++) {
      car.vel.y -= GRAVITY * h;
      car.vel.multiplyScalar(1 - 0.015 * h);
      car.pos.addScaledVector(car.vel, h);
      integrateQuat(car.quat, car.angVel, h);

      // soft arena bounds so flying cars stay in the scene
      const bound = 35.5;
      if (car.pos.x < -bound) { car.pos.x = -bound; car.vel.x = Math.abs(car.vel.x) * 0.3; }
      if (car.pos.x > bound) { car.pos.x = bound; car.vel.x = -Math.abs(car.vel.x) * 0.3; }
      if (car.pos.z < -bound) { car.pos.z = -bound; car.vel.z = Math.abs(car.vel.z) * 0.3; }
      if (car.pos.z > bound) { car.pos.z = bound; car.vel.z = -Math.abs(car.vel.z) * 0.3; }

      // static block collision when moving quickly
      if (car.vel.lengthSq() > 2.2) {
        const block = this.world.sphereHit(car.pos, 1.05);
        if (block) {
          _v1.copy(car.pos).sub(block.mesh.position);
          const len = _v1.length() || 1;
          _v1.divideScalar(len);
          car.pos.addScaledVector(_v1, 0.35);
          const vn = car.vel.dot(_v1);
          if (vn < 0) car.vel.addScaledVector(_v1, -1.35 * vn);
          car.vel.multiplyScalar(0.72);
          car.angVel.x += (this.rand() - 0.5) * 2.2;
          car.angVel.z += (this.rand() - 0.5) * 2.2;
          const hitSpeed = Math.abs(vn);
          if (hitSpeed > 4) {
            car.hp -= hitSpeed * 2.1;
            if (car.impactCooldown <= 0) {
              car.impactCooldown = 0.28;
              this.fx.collapseImpact(new THREE.Vector3(car.pos.x, Math.max(0.4, car.pos.y), car.pos.z), 'steel');
              this.audio.breakBlock(0.25);
            }
            if (car.hp <= 0) this._arm(car);
          }
        }
      }

      // 8-corner ground contact against the terrain height under the car centre
      let deepest = 0;
      let contacts = 0;
      const gh = this.world.groundHeightAt(car.pos.x, car.pos.z);
      const overCanal = this.world.inCanal(car.pos.x, car.pos.z);
      for (let cx = -1; cx <= 1; cx += 2) {
        for (let cy = -1; cy <= 1; cy += 2) {
          for (let cz = -1; cz <= 1; cz += 2) {
            _corner.set(cx * hx, cy * hy, cz * hz).applyQuaternion(car.quat).add(car.pos);
            if (_corner.y >= gh) continue;
            contacts++;
            const pen = gh - _corner.y;
            if (pen > deepest) deepest = pen;
            if (!landedAt) landedAt = { x: _corner.x, y: gh, z: _corner.z };

            // water splash check
            if (!car.splashed && overCanal && _corner.y < CANAL.water - 0.05) {
              car.splashed = true;
              splashNow = true;
            }

            _r.set(_corner.x - car.pos.x, _corner.y - car.pos.y, _corner.z - car.pos.z);
            // point velocity = v + w x r
            _v1.copy(car.angVel).cross(_r).add(car.vel);
            if (_v1.y < 0) {
              const impact = -_v1.y;
              if (impact > maxImpact) maxImpact = impact;
              const e = impact > 2.2 ? 0.24 : 0.02;
              const denom = 1 + car.invI * (_r.x * _r.x + _r.z * _r.z);
              const j = (-(1 + e) * _v1.y) / denom;
              car.vel.y += j;
              // torque = r x (0, j, 0) = (-r.z*j, 0, r.x*j)
              car.angVel.x += -_r.z * j * car.invI;
              car.angVel.z += _r.x * j * car.invI;
            }
          }
        }
      }

      if (contacts > 0) {
        contactAny = true;
        car.pos.y += deepest * 0.72;
        // friction / settle damping
        const fr = 1 - Math.min(1, 2.6 * h);
        car.vel.x *= fr;
        car.vel.z *= fr;
        car.angVel.x *= 1 - Math.min(1, 2.4 * h);
        car.angVel.z *= 1 - Math.min(1, 2.4 * h);
        car.angVel.y *= 1 - Math.min(1, 3.0 * h);
        if (this.world.inCanal(car.pos.x, car.pos.z) && car.pos.y - hy < CANAL.water + 0.2) {
          // heavy drag in the water
          car.vel.multiplyScalar(1 - Math.min(1, 3.0 * h));
          car.angVel.multiplyScalar(1 - Math.min(1, 2.5 * h));
        }
      }
    }

    if (splashNow) {
      this.fx.waterSplash(new THREE.Vector3(car.pos.x, CANAL.water, car.pos.z), 1.55);
      this.audio.hurt();
    }

    if (contactAny && maxImpact > 6.6 && car.impactCooldown <= 0) {
      car.impactCooldown = 0.3;
      car.hp -= (maxImpact - 6.0) * 3.4;
      if (landedAt) {
        this.fx.collapseImpact(new THREE.Vector3(landedAt.x, landedAt.y + 0.15, landedAt.z), 'steel');
        this.audio.breakBlock(0.3);
      }
      if (car.hp <= 0) this._arm(car);
    }

    // settle into a resting wreck
    const lin = car.vel.length();
    const ang = car.angVel.length();
    if (contactAny && lin < 0.5 && ang < 0.75) {
      car.sleepTimer += dt;
      if (car.sleepTimer > 0.6) {
        car.dynamic = false;
        car.resting = true;
        car.vel.set(0, 0, 0);
        car.angVel.set(0, 0, 0);
      }
    } else {
      car.sleepTimer = 0;
    }

    // safety net if something launches a car out of the world
    if (car.pos.y < -12) {
      car.hp = 0;
      if (!car.armed) this._arm(car);
    }
  }
}
