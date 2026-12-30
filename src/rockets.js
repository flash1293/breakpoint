import * as THREE from 'three';
import { ARENA, CANAL } from './config.js';

const _up = new THREE.Vector3(0, 1, 0);
const _dq = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _delta = new THREE.Vector3();

function spinQuat(q, w, dt) {
  const len = w.length();
  if (len < 1e-5) return;
  _axis.copy(w).divideScalar(len);
  _dq.setFromAxisAngle(_axis, len * dt);
  q.premultiply(_dq).normalize();
}

// ---------------------------------------------------------------------------
// Player projectiles: rockets (straight, big blast) + grenades (arcing, bouncy)
// ---------------------------------------------------------------------------
export class RocketSystem {
  constructor(scene, glowTexture) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'projectiles';
    scene.add(this.group);
    this.rockets = [];
    this.glowTexture = glowTexture;

    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x384134, roughness: 0.5, metalness: 0.35 });
    this.noseMat = new THREE.MeshStandardMaterial({
      color: 0xff6b22,
      roughness: 0.38,
      metalness: 0.25,
      emissive: 0xff4a0a,
      emissiveIntensity: 0.55,
    });
    this.bandMat = new THREE.MeshStandardMaterial({ color: 0xd9cfba, roughness: 0.65, metalness: 0.1 });
    this.finMat = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.5, metalness: 0.4 });
    this.grenadeMat = new THREE.MeshStandardMaterial({ color: 0x3d4639, roughness: 0.45, metalness: 0.4 });
    this.grenadeBandMat = new THREE.MeshStandardMaterial({ color: 0xff7a2c, roughness: 0.4, metalness: 0.2, emissive: 0xff4a0a, emissiveIntensity: 0.4 });

    this.bodyGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.56, 12);
    this.noseGeo = new THREE.ConeGeometry(0.062, 0.2, 12);
    this.bandGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.035, 12);
    this.finGeo = new THREE.BoxGeometry(0.11, 0.2, 0.018);
    this.nozzleGeo = new THREE.CylinderGeometry(0.05, 0.068, 0.06, 10);
    this.nadeGeo = new THREE.SphereGeometry(0.145, 14, 10);
    this.nadeBandGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16);
    // seeker missile look
    this.missileMat = new THREE.MeshStandardMaterial({ color: 0xdad6ca, roughness: 0.42, metalness: 0.35 });
    this.missileNoseMat = new THREE.MeshStandardMaterial({ color: 0xff5d24, roughness: 0.35, metalness: 0.25, emissive: 0xff410a, emissiveIntensity: 0.8 });
    this.missileDarkMat = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.5, metalness: 0.45 });
    this.missileGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.62, 12);
    this.missileNoseGeo = new THREE.ConeGeometry(0.052, 0.19, 12);
    this.missileFinGeo = new THREE.BoxGeometry(0.12, 0.16, 0.016);
  }

  _makeMissileGroup() {
    const g = new THREE.Group();
    const add = (mesh, x = 0, y = 0, z = 0) => {
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    add(new THREE.Mesh(this.missileGeo, this.missileMat), 0, 0, 0);
    add(new THREE.Mesh(this.missileNoseGeo, this.missileNoseMat), 0, 0.4, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 12), this.missileDarkMat), 0, 0.12, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.035, 12), this.missileNoseMat), 0, -0.08, 0);
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(this.missileFinGeo, this.missileDarkMat);
      fin.position.set(0.09, -0.26, 0);
      pivot.add(fin);
      g.add(pivot);
    }
    const glow = this._makeGlow(0x8ff1ff, 0.75, 0.9);
    glow.position.y = -0.4;
    g.add(glow);
    return g;
  }

  _makeGlow(color, scale, opacity) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(scale);
    return sprite;
  }

  _makeRocketGroup() {
    const g = new THREE.Group();
    const add = (mesh, x = 0, y = 0, z = 0) => {
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    add(new THREE.Mesh(this.bodyGeo, this.bodyMat), 0, 0, 0);
    add(new THREE.Mesh(this.noseGeo, this.noseMat), 0, 0.38, 0);
    add(new THREE.Mesh(this.bandGeo, this.bandMat), 0, 0.14, 0);
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(this.finGeo, this.finMat);
      fin.position.set(0.085, -0.2, 0);
      pivot.add(fin);
      g.add(pivot);
    }
    const nozzle = new THREE.Mesh(this.nozzleGeo, this.finMat);
    nozzle.position.y = -0.3;
    g.add(nozzle);
    const glow = this._makeGlow(0xffd28a, 0.85, 0.95);
    glow.position.y = -0.42;
    g.add(glow);
    return g;
  }

  _makeGrenadeGroup() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.nadeGeo, this.grenadeMat);
    g.add(body);
    const band = new THREE.Mesh(this.nadeBandGeo, this.grenadeBandMat);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 10), this.finMat);
    cap.position.y = 0.14;
    g.add(cap);
    // a little blinking-style glow so grenades are easy to track
    const glow = this._makeGlow(0xff9a3a, 0.62, 0.7);
    g.add(glow);
    return g;
  }

  /** Spawn a rocket or grenade according to the weapon definition. */
  spawn(origin, dir, def) {
    const direction = dir.clone().normalize();
    if (def.kind === 'grenade') {
      const group = this._makeGrenadeGroup();
      group.position.copy(origin);
      group.quaternion.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      this.group.add(group);
      this.rockets.push({
        kind: 'grenade',
        def,
        group,
        pos: origin.clone(),
        vel: direction.clone().multiplyScalar(def.projectileSpeed),
        dir: direction,
        age: 0,
        fuse: def.fuse,
        trailAcc: 0,
        bounceCooldown: 0,
        alive: true,
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9),
      });
      return;
    }
    if (def.kind === 'seeker') {
      const group = this._makeMissileGroup();
      group.position.copy(origin);
      group.quaternion.setFromUnitVectors(_up, direction);
      this.group.add(group);
      this.rockets.push({
        kind: 'seeker',
        def,
        group,
        pos: origin.clone(),
        vel: direction.clone().multiplyScalar(def.projectileSpeed),
        dir: direction.clone(),
        age: 0,
        trailAcc: 0,
        alive: true,
        target: null,
        reacquire: 0,
        roll: 0,
        trailStyle: 'wasp',
        trailOpts: { style: 'wasp' },
        launched: false,
      });
      return;
    }
    // rocket
    const group = this._makeRocketGroup();
    group.position.copy(origin);
    group.quaternion.setFromUnitVectors(_up, direction);
    this.group.add(group);
    this.rockets.push({
      kind: 'rocket',
      def,
      group,
      pos: origin.clone(),
      vel: direction.clone().multiplyScalar(def.projectileSpeed),
      dir: direction,
      age: 0,
      trailAcc: 0,
      alive: true,
      trailStyle: 'r6',
      trailOpts: { style: 'r6' },
      launched: false,
    });
  }

  _kill(projectile) {
    projectile.alive = false;
    projectile.group.visible = false;
  }

  // ---- update -------------------------------------------------------------

  update(dt, game) {
    for (const rocket of this.rockets) {
      if (!rocket.alive) continue;
      rocket.age += dt;
      if (rocket.kind === 'grenade') this._updateGrenade(rocket, dt, game);
      else this._updateRocket(rocket, dt, game);
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      if (!this.rockets[i].alive) {
        this.group.remove(this.rockets[i].group);
        this.rockets.splice(i, 1);
      }
    }
  }

  _steerSeeker(rocket, dt, game) {
    const home = rocket.def.homing || {};
    const enemies = game.enemies;
    rocket.reacquire -= dt;
    if (rocket.target && !rocket.target.alive) rocket.target = null;
    if (enemies && (!rocket.target || rocket.reacquire <= 0)) {
      rocket.reacquire = home.reacquire ?? 0.28;
      if (!rocket.target) {
        rocket.target = enemies.nearestTarget(rocket.pos, home.acquireRange ?? 120, rocket.dir, home.coneDeg ?? 110);
      }
    }
    if (rocket.target) {
      _delta.copy(rocket.target.pos).sub(rocket.pos);
      const dl = _delta.length();
      if (dl > 0.05) {
        _delta.divideScalar(dl);
        const dot = Math.max(-1, Math.min(1, rocket.dir.dot(_delta)));
        const angle = Math.acos(dot);
        if (angle > 1e-4) {
          const t = Math.min(1, ((home.turnRate ?? 2.8) * dt) / angle);
          rocket.dir.lerp(_delta, t).normalize();
        }
      }
      const speed = Math.min(home.speedMax ?? 54, rocket.vel.length() + 28 * dt);
      rocket.vel.copy(rocket.dir).multiplyScalar(Math.max(rocket.def.projectileSpeed, speed));
    }
    rocket.group.quaternion.setFromUnitVectors(_up, rocket.dir);
  }

  _updateRocket(rocket, dt, game) {
    const def = rocket.def;
    const radius = def.rocketRadius ?? 0.085;
    if (rocket.kind === 'seeker') this._steerSeeker(rocket, dt, game);
    if (!rocket.launched) {
      rocket.launched = true;
      if (game.fx && game.fx.rocketLaunch) {
        game.fx.rocketLaunch(rocket.pos, rocket.dir || rocket.vel, rocket.trailStyle || 'r6');
      }
    }

    const dist = rocket.vel.length() * dt;
    const steps = Math.max(1, Math.min(10, Math.ceil(dist / 0.4)));
    const stepDt = dt / steps;

    for (let s = 0; s < steps && rocket.alive; s++) {
      rocket.pos.addScaledVector(rocket.vel, stepDt);
      rocket.trailAcc += stepDt;
      while (rocket.trailAcc >= 0.02) {
        rocket.trailAcc -= 0.02;
        game.fx.rocketTrail(rocket.pos, rocket.vel, null, rocket.trailOpts || null);
      }

      const p = rocket.pos;
      let impact = null;
      let hitPos = p;

      if (game.world.inCanal(p.x, p.z) && p.y <= CANAL.water + 0.07) {
        hitPos = new THREE.Vector3(p.x, CANAL.water + 0.04, p.z);
        impact = { type: 'water' };
      } else if (p.y <= game.world.groundHeightAt(p.x, p.z) + 0.08) {
        p.y = game.world.groundHeightAt(p.x, p.z) + 0.075;
        hitPos = p;
        impact = { type: 'ground' };
      } else if (game.world.hitsPerimeter(p, 0.34, 1.45)) {
        impact = { type: 'wall' };
      } else if (game.world.outOfBounds(p, 8, 78)) {
        impact = { type: 'out' };
      } else {
        const block = game.world.sphereHit(p, radius + 0.03);
        if (block) {
          impact = { type: 'block', block };
          hitPos = p;
        } else {
          const car = game.world.carHit(p, radius + 0.06);
          if (car) {
            impact = { type: 'car', car };
            hitPos = car.pos.clone();
          } else {
            const barrel = game.world.barrelHit(p, radius + 0.02);
            if (barrel) {
              impact = { type: 'barrel', barrel };
              hitPos = new THREE.Vector3(barrel.x, barrel.y + 0.68, barrel.z);
            } else {
              const enemy = game.enemies ? game.enemies.projectileHit(p, radius + 0.22) : null;
              if (enemy) {
                impact = { type: 'enemy', enemy };
                hitPos = enemy.pos.clone();
              }
            }
          }
        }
      }

      if (impact) {
        this._kill(rocket);
        game.onProjectileImpact(rocket, impact, hitPos.clone());
        break;
      }
    }

    if (rocket.alive && rocket.age >= (def.projectileLife ?? 5)) {
      this._kill(rocket);
      game.onProjectileImpact(rocket, { type: 'timeout' }, rocket.pos.clone());
    }
    if (rocket.group.visible) rocket.group.position.copy(rocket.pos);
  }

  _updateGrenade(rocket, dt, game) {
    const def = rocket.def;
    const radius = def.radius ?? 0.15;
    rocket.fuse -= dt;
    rocket.bounceCooldown = Math.max(0, rocket.bounceCooldown - dt);
    rocket.vel.y -= def.projectileGravity * dt;

    // spin the visible grenade shell
    spinQuat(rocket.group.quaternion, rocket.spin, dt);

    const dist = rocket.vel.length() * dt;
    const steps = Math.max(1, Math.min(9, Math.ceil(dist / 0.3)));
    const stepDt = dt / steps;
    let exploded = false;

    for (let s = 0; s < steps && !exploded; s++) {
      rocket.pos.addScaledVector(rocket.vel, stepDt);
      rocket.trailAcc += stepDt;
      while (rocket.trailAcc >= 0.045) {
        rocket.trailAcc -= 0.045;
        game.fx.grenadeTrail(rocket.pos);
      }

      const p = rocket.pos;

      // water / terrain
      if (game.world.inCanal(p.x, p.z) && p.y - radius <= CANAL.water + 0.02) {
        p.y = CANAL.water + radius;
        this._kill(rocket);
        game.onProjectileImpact(rocket, { type: 'water' }, new THREE.Vector3(p.x, CANAL.water + 0.04, p.z));
        exploded = true;
        break;
      }
      const gh = game.world.groundHeightAt(p.x, p.z);
      if (p.y - radius <= gh) {
        p.y = gh + radius;
        if (rocket.vel.y < 0) {
          const speed = -rocket.vel.y;
          rocket.vel.y = speed * def.bounce;
          rocket.vel.x *= 0.7;
          rocket.vel.z *= 0.7;
          if (rocket.vel.y < 1.2) rocket.vel.y = 0;
          if (speed > 2 && rocket.bounceCooldown <= 0) {
            rocket.bounceCooldown = 0.09;
            rocket.spin.multiplyScalar(0.7);
            game.onProjectileBounce(p, def, speed);
          }
        }
      }

      // perimeter walls (corridor sides + far end caps)
      const lim = ARENA.wall - 0.34;
      const wMin = game.world.wallMinZ + 0.34;
      const wMax = game.world.wallMaxZ - 0.34;
      let bouncedWall = false;
      if (p.y <= 1.45) {
        if (Math.abs(p.x) > lim) {
          p.x = Math.sign(p.x) * lim;
          rocket.vel.x = -Math.abs(rocket.vel.x) * def.bounce;
          bouncedWall = true;
        }
        if (p.z > wMax) {
          p.z = wMax;
          rocket.vel.z = -Math.abs(rocket.vel.z) * def.bounce;
          bouncedWall = true;
        } else if (p.z < wMin) {
          p.z = wMin;
          rocket.vel.z = Math.abs(rocket.vel.z) * def.bounce;
          bouncedWall = true;
        }
      }
      if (bouncedWall) {
        if (rocket.bounceCooldown <= 0) {
          rocket.bounceCooldown = 0.09;
          game.onProjectileBounce(p, def, 4);
        }
      } else if (game.world.outOfBounds(p, 8, 78)) {
        this._kill(rocket);
        exploded = true;
        break;
      }

      // GL-4 cluster rounds detonate on the first building/structure they strike
      const block = game.world.sphereHit(p, radius + 0.02);
      if (block) {
        this._kill(rocket);
        game.onProjectileImpact(rocket, { type: 'block', block }, p.clone());
        exploded = true;
        break;
      }

      // direct hits explode immediately: enemies, cars, barrels
      const enemy = game.enemies ? game.enemies.projectileHit(p, radius + 0.18) : null;
      if (enemy) {
        this._kill(rocket);
        game.onProjectileImpact(rocket, { type: 'enemy', enemy }, enemy.pos.clone());
        exploded = true;
        break;
      }
      const car = game.world.carHit(p, radius + 0.05);
      if (car) {
        this._kill(rocket);
        game.onProjectileImpact(rocket, { type: 'car', car }, car.pos.clone());
        exploded = true;
        break;
      }
      const barrel = game.world.barrelHit(p, radius + 0.02);
      if (barrel) {
        this._kill(rocket);
        game.onProjectileImpact(
          rocket,
          { type: 'barrel', barrel },
          new THREE.Vector3(barrel.x, barrel.y + 0.68, barrel.z),
        );
        exploded = true;
        break;
      }
    }

    if (!exploded && rocket.alive && rocket.fuse <= 0) {
      this._kill(rocket);
      game.onProjectileImpact(rocket, { type: 'fuse' }, rocket.pos.clone());
      exploded = true;
    }

    if (rocket.alive) rocket.group.position.copy(rocket.pos);
  }

  clear() {
    for (const r of this.rockets) this.group.remove(r.group);
    this.rockets.length = 0;
  }
}
