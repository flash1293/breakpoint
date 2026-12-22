import * as THREE from 'three';
import { ARENA, CANAL, CELL, PLAYER, WEAPON } from './config.js';

const HALF = CELL / 2;
const EPS = 0.002;
const approach = (value, target, maxDelta) => {
  if (value < target) return Math.min(value + maxDelta, target);
  if (value > target) return Math.max(value - maxDelta, target);
  return value;
};
const clamp = THREE.MathUtils.clamp;

// ---------------------------------------------------------------------------
// First-person controller: movement, grid collision, camera bob & shake
// ---------------------------------------------------------------------------
export class Player {
  constructor(camera, world, audio) {
    this.camera = camera;
    this.world = world;
    this.audio = audio;
    camera.rotation.order = 'YXZ';

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.radius = PLAYER.radius;
    this.height = PLAYER.height;
    this.eye = PLAYER.eye;

    this.yaw = 0;
    this.pitch = 0;
    this.health = PLAYER.maxHealth;
    this.dead = false;
    this.aiming = false;
    this.regenDelay = 0;
    this.regenerating = false;

    this.grounded = true;
    this.sprinting = false;
    this.speed2d = 0;
    this.moving = false;
    this.jumpLatch = false;

    this.bobPhase = 0;
    this.bobAmp = 0;
    this.landOffset = 0;
    this.landVel = 0;
    this.lean = 0;
    this.shake = 0;
    this.time = 0;
    this.wasInWater = false;

    this.reset();
  }

  reset() {
    const s = PLAYER.spawn;
    this.pos.set(s.x, 0, s.z);
    this.vel.set(0, 0, 0);
    this.yaw = s.yaw;
    this.pitch = s.pitch;
    this.health = PLAYER.maxHealth;
    this.dead = false;
    this.aiming = false;
    this.regenDelay = 0;
    this.regenerating = false;
    this.grounded = true;
    this.sprinting = false;
    this.speed2d = 0;
    this.moving = false;
    this.jumpLatch = false;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.landOffset = 0;
    this.landVel = 0;
    this.lean = 0;
    this.shake = 0;
    this.time = 0;
    this.wasInWater = false;
    this.syncCamera();
  }

  // ---- looking ------------------------------------------------------------

  applyLook(dx, dy, sensitivity) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    this.pitch = clamp(this.pitch, -1.48, 1.48);
    // keep yaw in a tidy range
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }

  addLook(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, -1.48, 1.48);
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }

  kick(pitchKick, yawKick = 0) {
    this.pitch = clamp(this.pitch + pitchKick, -1.48, 1.48);
    this.yaw += yawKick;
  }

  addShake(amount) {
    this.shake = Math.min(1.25, Math.max(this.shake, amount));
  }

  damage(amount, impulseX = 0, impulseZ = 0, impulseY = 0) {
    if (this.dead) return false;
    this.health = Math.max(0, this.health - amount);
    this.regenDelay = PLAYER.regenDelay;
    this.regenerating = false;
    this.vel.x += impulseX;
    this.vel.z += impulseZ;
    this.vel.y = Math.max(this.vel.y, impulseY);
    if (impulseY > 0.5) this.grounded = false;
    return this.health <= 0;
  }

  // ---- collision helpers --------------------------------------------------

  _forEachNear(cb) {
    const blocks = this.world.blocks;
    const c0 = Math.round(this.pos.x / CELL);
    const z0 = Math.round(this.pos.z / CELL);
    const y0 = Math.floor(this.pos.y / CELL);
    const y1 = Math.floor((this.pos.y + this.height) / CELL);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      for (let iz = z0 - 1; iz <= z0 + 1; iz++) {
        for (let iy = y0 - 1; iy <= y1 + 1; iy++) {
          const b = blocks.get(`${c},${iy},${iz}`);
          if (b) cb(b);
        }
      }
    }
  }

  /** Slide horizontally out of any overlapping block (used after barrel push). */
  _resolveOverlaps() {
    const r = this.radius;
    for (let pass = 0; pass < 2; pass++) {
      let any = false;
      this._forEachNear((b) => {
        const bx = b.mesh.position.x;
        const by = b.mesh.position.y;
        const bz = b.mesh.position.z;
        if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - EPS) return;
        const overlapX = Math.min(this.pos.x + r, bx + HALF) - Math.max(this.pos.x - r, bx - HALF);
        const overlapZ = Math.min(this.pos.z + r, bz + HALF) - Math.max(this.pos.z - r, bz - HALF);
        if (overlapX <= EPS || overlapZ <= EPS) return;
        if (overlapX < overlapZ) {
          this.pos.x += this.pos.x < bx ? -overlapX : overlapX;
          this.vel.x = 0;
        } else {
          this.pos.z += this.pos.z < bz ? -overlapZ : overlapZ;
          this.vel.z = 0;
        }
        any = true;
      });
      if (!any) break;
    }
  }

  _resolveX() {
    const r = this.radius;
    const dir = this.vel.x;
    this._forEachNear((b) => {
      const bx = b.mesh.position.x;
      const by = b.mesh.position.y;
      const bz = b.mesh.position.z;
      const stepAllow = this.grounded ? 0.55 : 0;
      if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - stepAllow - EPS) return;
      if (this.pos.z + r <= bz - HALF + EPS || this.pos.z - r >= bz + HALF - EPS) return;
      const minX = bx - HALF;
      const maxX = bx + HALF;
      if (this.pos.x + r <= minX + EPS || this.pos.x - r >= maxX - EPS) return;
      if (dir > 0) this.pos.x = minX - r;
      else if (dir < 0) this.pos.x = maxX + r;
      else {
        const left = this.pos.x + r - minX;
        const right = maxX - (this.pos.x - r);
        this.pos.x += right < left ? right : -left;
      }
      this.vel.x = 0;
    });
  }

  _resolveZ() {
    const r = this.radius;
    const dir = this.vel.z;
    this._forEachNear((b) => {
      const bx = b.mesh.position.x;
      const by = b.mesh.position.y;
      const bz = b.mesh.position.z;
      const stepAllow = this.grounded ? 0.55 : 0;
      if (this.pos.y + this.height <= by - HALF + EPS || this.pos.y >= by + HALF - stepAllow - EPS) return;
      if (this.pos.x + r <= bx - HALF + EPS || this.pos.x - r >= bx + HALF - EPS) return;
      const minZ = bz - HALF;
      const maxZ = bz + HALF;
      if (this.pos.z + r <= minZ + EPS || this.pos.z - r >= maxZ - EPS) return;
      if (dir > 0) this.pos.z = minZ - r;
      else if (dir < 0) this.pos.z = maxZ + r;
      else {
        const front = this.pos.z + r - minZ;
        const back = maxZ - (this.pos.z - r);
        this.pos.z += back < front ? back : -front;
      }
      this.vel.z = 0;
    });
  }

  /** Vertical movement + landing/ceiling resolution. Returns landing speed (0 if none). */
  _resolveY() {
    const r = this.radius;
    let grounded = false;
    let landSpeed = 0;

    this._forEachNear((b) => {
      const bx = b.mesh.position.x;
      const by = b.mesh.position.y;
      const bz = b.mesh.position.z;
      // horizontal overlap (strict)
      if (this.pos.x + r <= bx - HALF + EPS || this.pos.x - r >= bx + HALF - EPS) return;
      if (this.pos.z + r <= bz - HALF + EPS || this.pos.z - r >= bz + HALF - EPS) return;
      const top = by + HALF;
      const bottom = by - HALF;
      if (this.pos.y < top - EPS && this.pos.y + this.height > bottom + EPS) {
        if (this.vel.y <= 0) {
          this.pos.y = top;
          if (this.vel.y < -1) landSpeed = Math.max(landSpeed, -this.vel.y);
          this.vel.y = 0;
          grounded = true;
        } else {
          // head bump
          this.pos.y = bottom - this.height;
          this.vel.y = 0;
        }
      } else if (Math.abs(this.pos.y - top) <= 0.035 && this.vel.y <= 0) {
        grounded = true;
      }
    });

    // terrain: flat street, bridge ramps, or the sunken canal floor
    const gh = this.world.groundHeightAt(this.pos.x, this.pos.z);
    if (this.pos.y <= gh) {
      if (this.vel.y <= 0) {
        this.pos.y = gh;
        if (this.vel.y < -1) landSpeed = Math.max(landSpeed, -this.vel.y);
        this.vel.y = 0;
        grounded = true;
      }
    } else if (this.pos.y - gh <= 0.035 && this.vel.y <= 0) {
      grounded = true;
    }

    this.grounded = grounded;
    return landSpeed;
  }

  // ---- per-frame update ---------------------------------------------------

  update(dt, input, active) {
    this.time += dt;

    // ---- health regeneration (delayed after the last hit)
    if (!this.dead && this.health < PLAYER.maxHealth) {
      this.regenDelay = Math.max(0, this.regenDelay - dt);
      if (this.regenDelay <= 0) {
        this.health = Math.min(PLAYER.maxHealth, this.health + PLAYER.regenRate * dt);
        this.regenerating = true;
      } else {
        this.regenerating = false;
      }
    } else {
      this.regenerating = false;
      this.regenDelay = Math.max(0, this.regenDelay - dt);
    }

    // ---- desired movement
    let forward = 0;
    let strafe = 0;
    if (active) {
      forward = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
      strafe = (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0);
    }

    const wantsSprint =
      active && !this.aiming && forward > 0.1 && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
    this.sprinting = wantsSprint && this.grounded;
    const maxSpeed = this.aiming ? PLAYER.aimSpeed : wantsSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;

    let wishX = 0;
    let wishZ = 0;
    if (forward !== 0 || strafe !== 0) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = -sin * forward + cos * strafe;
      wishZ = -cos * forward - sin * strafe;
      const len = Math.hypot(wishX, wishZ) || 1;
      wishX /= len;
      wishZ /= len;
    }
    this.moving = wishX !== 0 || wishZ !== 0;

    if (this.moving) {
      const accel = (this.grounded ? PLAYER.groundAccel : PLAYER.airAccel) * dt;
      this.vel.x = approach(this.vel.x, wishX * maxSpeed, accel);
      this.vel.z = approach(this.vel.z, wishZ * maxSpeed, accel);
    } else if (this.grounded) {
      const friction = Math.exp(-13 * dt);
      this.vel.x *= friction;
      this.vel.z *= friction;
      if (Math.abs(this.vel.x) < 0.015) this.vel.x = 0;
      if (Math.abs(this.vel.z) < 0.015) this.vel.z = 0;
    } else {
      const drag = Math.exp(-0.25 * dt);
      this.vel.x *= drag;
      this.vel.z *= drag;
    }

    // ---- jump
    const jumpDown = active && input.isDown('Space');
    if (jumpDown && !this.jumpLatch && this.grounded) {
      this.vel.y = PLAYER.jumpSpeed;
      this.grounded = false;
      this.jumpLatch = true;
      this.audio.jump();
    }
    if (!jumpDown) this.jumpLatch = false;

    // ---- gravity
    if (!this.grounded) this.vel.y -= PLAYER.gravity * dt;
    if (this.vel.y < -32) this.vel.y = -32;

    // ---- integrate + collide (X, Z, then Y)
    const oldX = this.pos.x;
    this.pos.x += this.vel.x * dt;
    this._resolveX();
    // can't walk straight up a ledge / ramp side taller than a step
    if (this.pos.y + 0.62 < this.world.groundHeightAt(this.pos.x, this.pos.z) && this.world.groundHeightAt(this.pos.x, this.pos.z) > this.world.groundHeightAt(oldX, this.pos.z) + 0.02) {
      this.pos.x = oldX;
      this.vel.x = 0;
    }
    if (this.pos.x < ARENA.minX) {
      this.pos.x = ARENA.minX;
      if (this.vel.x < 0) this.vel.x = 0;
    } else if (this.pos.x > ARENA.maxX) {
      this.pos.x = ARENA.maxX;
      if (this.vel.x > 0) this.vel.x = 0;
    }

    const oldZ = this.pos.z;
    this.pos.z += this.vel.z * dt;
    this._resolveZ();
    if (this.pos.y + 0.62 < this.world.groundHeightAt(this.pos.x, this.pos.z) && this.world.groundHeightAt(this.pos.x, this.pos.z) > this.world.groundHeightAt(this.pos.x, oldZ) + 0.02) {
      this.pos.z = oldZ;
      this.vel.z = 0;
    }
    const zMin = this.world.zMin ?? ARENA.minZ;
    const zMax = this.world.zMax ?? ARENA.maxZ;
    if (this.pos.z < zMin) {
      this.pos.z = zMin;
      if (this.vel.z < 0) this.vel.z = 0;
    } else if (this.pos.z > zMax) {
      this.pos.z = zMax;
      if (this.vel.z > 0) this.vel.z = 0;
    }

    // barrels and cars are solid
    const hitBarrel = this.world.pushOutOfBarrels(this.pos, this.radius, this.height);
    const hitCar = this.world.cars.pushOutOfCars(this.pos, this.radius, this.height);
    if (hitBarrel || hitCar) {
      this._resolveOverlaps();
      // keep inside the corridor after the push
      this.pos.x = clamp(this.pos.x, ARENA.minX, ARENA.maxX);
      this.pos.z = clamp(this.pos.z, this.world.zMin ?? ARENA.minZ, this.world.zMax ?? ARENA.maxZ);
    }

    const wasGrounded = this.grounded;
    const prevVy = this.vel.y;
    this.grounded = false;
    this.pos.y += this.vel.y * dt;
    this._resolveY();

    // splash when wading / falling into the canal
    const inWater = this.pos.y < CANAL.water - 0.18 && this.world.inCanal(this.pos.x, this.pos.z);
    if (inWater && !this.wasInWater) {
      this.world.fx.waterSplash(new THREE.Vector3(this.pos.x, CANAL.water, this.pos.z), 1.0);
    }
    this.wasInWater = inWater;

    if (!wasGrounded && this.grounded) {
      const impact = Math.abs(prevVy);
      if (impact > 3.2) {
        const strength = clamp(impact / 16, 0.25, 1);
        this.landVel -= impact * 0.034;
        this.audio.land(strength);
        this.addShake(Math.min(0.35, impact * 0.018));
      }
    }

    // ---- camera feel
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.speed2d = hSpeed;
    const bobTarget = this.grounded ? clamp(hSpeed / PLAYER.walkSpeed, 0, 1.5) : 0;
    this.bobAmp += (bobTarget - this.bobAmp) * (1 - Math.exp(-10 * dt));
    if (this.grounded && hSpeed > 0.4) {
      this.bobPhase += dt * (3.4 + hSpeed * 1.1);
    }

    // landing spring (critically-ish damped)
    this.landVel += (-this.landOffset * 110 - this.landVel * 15) * dt;
    this.landOffset = clamp(this.landOffset + this.landVel * dt, -0.24, 0.12);

    // subtle strafe lean
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    const lateral = this.vel.x * cos - this.vel.z * sin;
    const leanTarget = clamp(lateral / PLAYER.sprintSpeed, -1, 1) * (this.aiming ? 0.004 : 0.011);
    this.lean += (leanTarget - this.lean) * (1 - Math.exp(-9 * dt));

    // shake decay
    this.shake = Math.max(0, this.shake - dt * (1.6 + this.shake * 2.2));

    this.syncCamera();
  }

  syncCamera() {
    const cam = this.camera;
    const aimingScale = this.aiming ? 0.35 : 1;
    const bob = this.bobAmp * aimingScale;
    const bobY = Math.sin(this.bobPhase * 2) * 0.022 * bob;
    const bobX = Math.cos(this.bobPhase) * 0.018 * bob;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // right vector in world space: (cos, 0, -sin)
    cam.position.set(
      this.pos.x + cos * bobX,
      this.pos.y + this.eye + bobY + this.landOffset,
      this.pos.z - sin * bobX,
    );

    const t = this.time;
    const s = this.shake;
    const shakePitch = (Math.sin(t * 73.1) * 0.6 + Math.sin(t * 41.7 + 1.3) * 0.4) * 0.034 * s;
    const shakeYaw = (Math.sin(t * 61.3 + 0.7) * 0.6 + Math.sin(t * 37.1 + 2.1) * 0.4) * 0.028 * s;
    const shakeRoll = Math.sin(t * 55.9 + 0.4) * 0.03 * s;
    const bobRoll = Math.cos(this.bobPhase) * 0.006 * bob;

    cam.rotation.set(
      clamp(this.pitch + shakePitch, -1.52, 1.52),
      this.yaw + shakeYaw,
      this.lean + shakeRoll + bobRoll,
    );
  }

  /** World-space eye position (camera position). */
  eyePosition(out = new THREE.Vector3()) {
    return out.copy(this.camera.position);
  }

  get speedRatio() {
    return clamp(this.speed2d / PLAYER.walkSpeed, 0, 1.6);
  }
}
