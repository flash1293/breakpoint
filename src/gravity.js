import * as THREE from 'three';
import { ARENA, CANAL, CHAIN_WINDOW, MAX_CHAIN, WEAPONS } from './config.js';

const clamp = THREE.MathUtils.clamp;
const MAX_VORTICES = Math.max(1, WEAPONS.gravity?.maxVortices ?? 2);
const AIR_PULL_MULT = 1.15; // direct air pull before elite resistance
const PULL_RESIST = {
  giant: 0.35,
  behemoth: 0.35,
  carrier: 0.35,
  magcrane: 0.65,
  // Air pulls multiply by AIR_PULL_MULT, so pre-divide to land on ~0.65.
  vulture: 0.65 / AIR_PULL_MULT,
};

const _tmp = new THREE.Vector3();
const _tmp2 = new THREE.Vector3();
const _zero = new THREE.Vector3();
const _wp = new THREE.Vector3();

function emitStreak(fx, x, y, z, vx, vy, vz, colorA, colorB, size = 0.16, life = 0.32) {
  if (!fx || !fx.fire || typeof fx.fire.emit !== 'function') return;
  fx.fire.emit({
    pos: _tmp.set(x, y, z),
    vel: _tmp2.set(vx, vy, vz),
    life,
    size0: size,
    size1: 0.02,
    color0: colorA,
    color1: colorB,
    alpha0: 0.85,
    alpha1: 0,
    gravity: 0,
    drag: 0.35,
    sizePow: 0.5,
  });
}

// ---------------------------------------------------------------------------
// GRV-2 SINGULARITY: arcing gravity-well projectile -> pulling vortex ->
// collapsing implosion. Vortex visuals live in a fixed 2-slot pool.
// ---------------------------------------------------------------------------
export class GravitySystem {
  constructor(scene, glowTexture) {
    this.scene = scene;
    this.glowTexture = glowTexture;
    this.group = new THREE.Group();
    this.group.name = 'gravity-system';
    scene.add(this.group);

    this.projectiles = [];
    this.vortices = [];
    this.pool = [];

    this.projGeo = new THREE.SphereGeometry(0.2, 12, 10);
    this.projMat = new THREE.MeshBasicMaterial({
      color: 0x1a0a33,
      transparent: true,
      opacity: 0.95,
      fog: false,
      toneMapped: false,
    });
    this.projAuraMat = new THREE.MeshBasicMaterial({
      color: 0xa67dff,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.projGlowMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xb388ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    });

    const coreGeo = new THREE.SphereGeometry(1, 18, 12);
    const ringGeo = new THREE.TorusGeometry(1, 0.035, 6, 36);
    for (let i = 0; i < MAX_VORTICES; i++) this.pool.push(this._makeVortexSlot(coreGeo, ringGeo));
  }

  _makeVortexSlot(coreGeo, ringGeo) {
    const group = new THREE.Group();
    group.name = 'gravity-vortex';
    group.visible = false;

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x16062e,
      transparent: true,
      opacity: 0.96,
      fog: false,
      toneMapped: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0x7c5cff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const aura = new THREE.Mesh(coreGeo, auraMat);
    aura.scale.setScalar(1.18);
    group.add(aura);

    const glowMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xa67dff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(6.2);
    group.add(glow);

    const ringMats = [
      new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
    ];
    const rings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMats[i]);
      ring.rotation.x = i === 0 ? Math.PI / 2 : 1.05;
      ring.rotation.z = i === 0 ? 0 : 0.55;
      group.add(ring);
      rings.push(ring);
    }

    const orbMats = [
      new THREE.SpriteMaterial({ map: this.glowTexture, color: 0x8ff4ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      new THREE.SpriteMaterial({ map: this.glowTexture, color: 0xc39bff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
    ];
    const orbs = [];
    for (let i = 0; i < 5; i++) {
      const orb = new THREE.Sprite(orbMats[i % 2]);
      orb.scale.setScalar(0.55);
      group.add(orb);
      orbs.push(orb);
    }

    this.scene.add(group);
    return {
      index: this.pool.length,
      group,
      core,
      coreMat,
      aura,
      auraMat,
      glow,
      glowMat,
      rings,
      ringMats,
      orbs,
      // active vortex state sharing this slot
      active: false,
      pos: new THREE.Vector3(),
      age: 0,
      duration: 0,
      radius: 0,
      def: null,
      tickAcc: 0,
      fxAcc: 0,
      zapAcc: 0,
      lightAcc: 0,
      seed: 0,
    };
  }

  get activeCount() {
    return this.vortices.length;
  }

  spawn(origin, dir, def) {
    const group = new THREE.Group();
    group.name = 'gravity-projectile';
    const core = new THREE.Mesh(this.projGeo, this.projMat);
    const aura = new THREE.Mesh(this.projGeo, this.projAuraMat);
    aura.scale.setScalar(1.35);
    const glow = new THREE.Sprite(this.projGlowMat);
    glow.scale.setScalar(1.5);
    group.add(core, aura, glow);
    group.position.copy(origin);
    this.group.add(group);
    const direction = dir.clone().normalize();
    this.projectiles.push({
      group,
      pos: origin.clone(),
      vel: direction.multiplyScalar(def.projectileSpeed),
      age: 0,
      def,
      trailerAcc: 0,
      alive: true,
    });
  }

  _killProjectile(p) {
    p.alive = false;
    p.group.visible = false;
  }

  _spawnVortex(game, pos, def) {
    const world = game.world;
    const groundY = world && world.groundHeightAt ? world.groundHeightAt(pos.x, pos.z) : 0;
    const x = clamp(pos.x, -64, 64);
    const z = clamp(pos.z, (world ? world.wallMinZ : -624) + 3, (world ? world.wallMaxZ : 69) - 3);
    const y = Math.max(pos.y, groundY + 1.3);

    let slot = this.pool.find((s) => !s.active);
    if (!slot) {
      const oldest = this.vortices[0];
      if (oldest) this._implode(oldest, game);
      slot = this.pool.find((s) => !s.active);
    }
    if (!slot) return null;

    slot.active = true;
    slot.pos.set(x, y, z);
    slot.age = 0;
    slot.duration = def.vortexDuration ?? 2.8;
    slot.radius = def.vortexRadius ?? 9.0;
    slot.def = def;
    slot.tickAcc = 0;
    slot.fxAcc = 0;
    slot.zapAcc = 0.08;
    slot.lightAcc = 0;
    slot.seed = Math.random() * Math.PI * 2;
    slot.group.position.copy(slot.pos);
    slot.group.visible = true;
    this.vortices.push(slot);

    if (game.fx) {
      if (game.fx.sonicRing) game.fx.sonicRing(slot.pos, slot.radius * 0.34, 0x9f7dff);
      if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(slot.pos, '#b08cff', 1.8, 0.35);
      if (game.fx.impactSparks) game.fx.impactSparks(slot.pos, '#c9b8ff', 1.2);
    }
    const audio = game.audio;
    if (audio) {
      if (typeof audio.gravityPulse === 'function') audio.gravityPulse();
      else if (typeof audio.explosion === 'function') {
        const d = game.camera ? game.camera.position.distanceTo(slot.pos) : 20;
        audio.explosion(d, 0.5, 0.85);
      }
    }
    return slot;
  }

  _implode(v, game) {
    if (!v || !v.active) return;
    v.active = false;
    v.group.visible = false;
    const idx = this.vortices.indexOf(v);
    if (idx >= 0) this.vortices.splice(idx, 1);
    if (!game || !game.world) return;

    const def = v.def || {};
    const pos = v.pos;
    const radius = def.implodeRadius ?? 8.2;
    const active = game.state === 'playing';
    const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;

    let res = null;
    let enemyRes = { kills: 0 };
    if (active) {
      res = game.world.applyExplosion(pos, radius, (def.implodeBlockDamage ?? 140) * dmgScale, {});
      enemyRes = game.enemies && typeof game.enemies.applyExplosion === 'function'
        ? game.enemies.applyExplosion(pos, radius, (def.implodeEnemyDamage ?? 260) * dmgScale, 1.0)
        : { kills: 0 };
    }

    if (active && res && res.destroyedCount > 0) {
      if (game.chainTimer > 0) game.chainCount = Math.min(MAX_CHAIN, Math.max(1, game.chainCount) + 1);
      else game.chainCount = 1;
      game.chainTimer = CHAIN_WINDOW;
      if (game.chainCount > game.maxChain) game.maxChain = game.chainCount;
      const mult = Math.min(MAX_CHAIN, game.chainCount);
      const points = (res.baseScore || 0) * mult;
      game.score += points;
      const site = typeof game._topSite === 'function' ? game._topSite(res.sites) : 'BLOCK';
      if (game.hud && game.hud.toast) {
        game.hud.toast({
          site: site || 'SINGULARITY',
          sub: [{ text: 'IMPLOSION', hot: true }],
          points,
        });
      }
    }
    if (active && game.hud && game.hud.hitmarker && ((res && res.destroyedCount > 0) || (enemyRes && enemyRes.kills > 0))) {
      game.hud.hitmarker(true);
    }

    if (game.fx) {
      if (game.fx.explosion) game.fx.explosion(pos, radius * 1.05, { power: 1.24, heavy: true, source: 'gravity' });
      if (game.fx.sonicRing) game.fx.sonicRing(pos, radius, 0x9f7dff);
      if (game.fx.impactSparks) game.fx.impactSparks(pos, '#c9b8ff', 1.6);
      if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(pos, '#b08cff', 2.2, 0.3);
    }
    const dist = game.camera ? game.camera.position.distanceTo(pos) : 20;
    const audio = game.audio;
    if (audio) {
      if (typeof audio.gravityPulse === 'function') audio.gravityPulse();
      else if (typeof audio.explosion === 'function') audio.explosion(dist, 0.72, 1.1);
    }
    const prox = clamp(1 - dist / 34, 0, 1);
    if (game.player && game.player.addShake) game.player.addShake(Math.max(prox * 0.85, 0.42));
    if (game._rumbleNear) game._rumbleNear(pos, 0.8, 0.5, 190);
    game.screenFlash = Math.max(game.screenFlash || 0, clamp(1 - dist / 28, 0, 1) * 0.4);
    if (Number.isFinite(game.fovKick)) game.fovKick = Math.max(game.fovKick, 2.4);

    if (active && (def.implodePlayerDamage ?? 10) > 0 && game.player && typeof game.hurtPlayer === 'function') {
      _wp.set(game.player.pos.x, game.player.pos.y + 1.0, game.player.pos.z);
      const d = _wp.distanceTo(pos);
      const fall = Math.pow(Math.max(0, 1 - d / (radius * 1.05)), 1.25);
      if (fall > 0.02) {
        const selfMult = game.difficultyPreset && Number.isFinite(game.difficultyPreset.selfDamageMult)
          ? game.difficultyPreset.selfDamageMult
          : 1;
        const dmg = (def.implodePlayerDamage ?? 10) * fall * selfMult;
        if (dmg > 0.5) game.hurtPlayer(dmg, pos, 2.4 + fall * 3.4, 0.3 + fall * 0.4);
      }
    }
  }

  _updateProjectile(p, dt, game) {
    const def = p.def;
    p.age += dt;
    p.vel.y -= (def.projectileGravity ?? 5.2) * dt;
    const dist = p.vel.length() * dt;
    const steps = Math.max(1, Math.min(8, Math.ceil(dist / 0.35)));
    const stepDt = dt / steps;
    for (let s = 0; s < steps && p.alive; s++) {
      p.pos.addScaledVector(p.vel, stepDt);
      p.trailerAcc += stepDt;
      while (p.trailerAcc >= 0.035) {
        p.trailerAcc -= 0.035;
        emitStreak(game.fx, p.pos.x, p.pos.y, p.pos.z, -p.vel.x * 0.06, 0.35, -p.vel.z * 0.06, '#c9b8ff', '#5fe6ff', 0.22, 0.38);
      }
      const pos = p.pos;
      const world = game.world;
      let impactPos = null;
      if (world.inCanal(pos.x, pos.z) && pos.y <= CANAL.water + 0.12) {
        impactPos = _wp.set(pos.x, CANAL.water + 0.2, pos.z);
      } else if (pos.y <= world.groundHeightAt(pos.x, pos.z) + 0.18) {
        const gy = world.groundHeightAt(pos.x, pos.z);
        pos.y = gy + 0.24;
        impactPos = _wp.copy(pos);
      } else if (world.hitsPerimeter(pos, 0.28, 1.45)) {
        impactPos = _wp.copy(pos);
      } else if (world.outOfBounds(pos, 8, 78)) {
        this._killProjectile(p);
        break;
      } else {
        const block = world.sphereHit(pos, (def.radius ?? 0.2) + 0.12);
        if (block) {
          impactPos = _wp.copy(pos);
        } else {
          const enemy = game.enemies ? game.enemies.projectileHit(pos, 0.48) : null;
          if (enemy) {
            impactPos = _wp.copy(enemy.pos);
          } else {
            const car = world.carHit(pos, 0.26);
            if (car) impactPos = _wp.copy(car.pos);
            else {
              const barrel = world.barrelHit(pos, 0.22);
              if (barrel) impactPos = _wp.set(barrel.x, barrel.y + 0.68, barrel.z);
            }
          }
        }
      }
      if (impactPos) {
        this._killProjectile(p);
        this._spawnVortex(game, impactPos, def);
        break;
      }
    }
    if (p.alive && p.age >= (def.projectileLife ?? 3.2)) {
      this._killProjectile(p);
      this._spawnVortex(game, p.pos, def);
    }
    if (p.group.visible) p.group.position.copy(p.pos);
  }

  _pullEnemy(e, v, dt, world, playing) {
    const dx = v.pos.x - e.pos.x;
    const dz = v.pos.z - e.pos.z;
    const dy = v.pos.y - e.pos.y;
    const horiz = Math.hypot(dx, dz);
    const dist3 = Math.hypot(horiz, dy);
    if (dist3 > v.radius || dist3 < 0.05) return;
    const resist = PULL_RESIST[e.typeId] ?? 1;
    const falloff = 0.35 + 0.65 * Math.max(0, 1 - dist3 / v.radius);
    const speed = (v.def.vortexPullSpeed ?? 11) * resist * falloff * dt;
    const wallMinZ = (world ? world.wallMinZ : -624) + 3;
    const wallMaxZ = (world ? world.wallMaxZ : 69) - 3;
    if (e.ground) {
      if (horiz < 0.05) return;
      const move = Math.min(horiz, speed);
      const nx = clamp(e.pos.x + (dx / horiz) * move, -64, 64);
      const nz = clamp(e.pos.z + (dz / horiz) * move, wallMinZ, wallMaxZ);
      const gy = world.groundHeightAt(nx, nz);
      const centerY = gy + (e.spec.centerH || 0);
      const hitR = Math.min(1.0, (e.radius || 0.6) * 0.55);
      let fx = nx;
      let fz = nz;
      let fy = centerY;
      if (world.sphereHit(_tmp.set(fx, centerY, fz), hitR)) {
        // Slide on one axis rather than clipping into geometry.
        const xOnly = clamp(e.pos.x + (dx / horiz) * move, -64, 64);
        const zOnly = clamp(e.pos.z + (dz / horiz) * move, wallMinZ, wallMaxZ);
        if (!world.sphereHit(_tmp.set(xOnly, centerY, e.pos.z), hitR)) {
          fx = xOnly;
          fz = e.pos.z;
          fy = world.groundHeightAt(fx, fz) + (e.spec.centerH || 0);
        } else if (!world.sphereHit(_tmp.set(e.pos.x, centerY, zOnly), hitR)) {
          fx = e.pos.x;
          fz = zOnly;
          fy = world.groundHeightAt(fx, fz) + (e.spec.centerH || 0);
        } else {
          return;
        }
      }
      e.pos.x = fx;
      e.pos.z = fz;
      e.pos.y = fy;
    } else {
      const d3 = Math.max(0.05, dist3);
      const move = Math.min(d3, speed * AIR_PULL_MULT);
      const nx = clamp(e.pos.x + (dx / d3) * move, -64, 64);
      const nz = clamp(e.pos.z + (dz / d3) * move, wallMinZ, wallMaxZ);
      const nyRaw = e.pos.y + (dy / d3) * move;
      const gy = world.groundHeightAt(nx, nz);
      const ny = Math.max(gy + 0.6, nyRaw);
      const hitR = Math.min(0.9, (e.radius || 0.6) * 0.4);
      if (world.sphereHit(_tmp.set(nx, ny, nz), hitR)) return;
      e.pos.set(nx, ny, nz);
    }
    if (e.root) e.root.position.copy(e.pos);
    if (playing && e.vel && dist3 > 0.2) {
      // Small inward velocity nudge keeps AI momentum from fighting the pull.
      e.vel.x += (dx / dist3) * speed * 0.35;
      e.vel.z += (dz / dist3) * speed * 0.35;
    }
  }

  _updateVortex(v, dt, game) {
    v.age += dt;
    const world = game.world;
    const playing = game.state === 'playing';
    const t = v.age;
    const slot = v;
    const k = clamp(v.age / Math.max(0.01, v.duration), 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(t * 12 + v.seed);
    const grow = 1 - Math.pow(1 - Math.min(1, t / 0.28), 3);
    const fade = 1 - Math.pow(k, 4);
    slot.core.scale.setScalar((0.42 + pulse * 0.1) * (0.65 + grow * 0.35));
    slot.aura.scale.setScalar((0.62 + pulse * 0.16) * (0.65 + grow * 0.35));
    slot.glow.scale.setScalar((5.2 + pulse * 0.9) * (0.7 + grow * 0.3) * fade);
    slot.glowMat.opacity = (0.72 + pulse * 0.18) * (0.4 + 0.6 * fade);
    slot.auraMat.opacity = (0.28 + pulse * 0.12) * fade;
    slot.coreMat.opacity = 0.9;
    slot.rings[0].rotation.z += dt * 2.4;
    slot.rings[0].rotation.y += dt * 0.9;
    slot.rings[1].rotation.z -= dt * 1.8;
    slot.rings[1].rotation.x += dt * 0.7;
    slot.rings[0].scale.setScalar(2.05 + pulse * 0.18);
    slot.rings[1].scale.setScalar(2.85 + (1 - pulse) * 0.22);
    for (let i = 0; i < slot.orbs.length; i++) {
      const a = t * (2.2 + i * 0.33) + v.seed + i * 1.26;
      const r = 1.25 + 1.15 * ((i % 2) + 0.5);
      slot.orbs[i].position.set(Math.cos(a) * r, Math.sin(a * 1.7 + i) * 0.72, Math.sin(a) * r);
    }
    slot.group.position.copy(v.pos);

    if (playing && game.enemies) {
      const list = game.enemies.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || !e.alive) continue;
        this._pullEnemy(e, v, dt, world, playing);
      }

      v.tickAcc += dt;
      const interval = v.def.vortexTickInterval ?? 0.35;
      if (v.tickAcc >= interval) {
        v.tickAcc %= interval;
        const tickDmg = (v.def.vortexTickDamage ?? 24) * interval * (typeof game._damageScale === 'function' ? game._damageScale() : 1);
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (!e || !e.alive) continue;
          const d = e.pos.distanceTo(v.pos);
          if (d > v.radius) continue;
          const hitPos = e.pos.clone();
          const res = game.enemies.damageEnemy(e, tickDmg, _zero, hitPos);
          if (res && res.killed && game.hud && game.hud.hitmarker) game.hud.hitmarker(true);
          emitStreak(game.fx, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 1.2, 0, '#d6c8ff', '#5fe6ff', 0.2, 0.3);
        }
      }
    }

    // Swirling pull streaks + energy filaments + light pulses (bounded pools).
    v.fxAcc += dt;
    while (v.fxAcc >= 0.075) {
      v.fxAcc -= 0.075;
      const a = Math.random() * Math.PI * 2;
      const r = v.radius * (0.42 + Math.random() * 0.28);
      const sx = v.pos.x + Math.cos(a) * r;
      const sz = v.pos.z + Math.sin(a) * r;
      const sy = v.pos.y + (Math.random() - 0.5) * 2.2;
      const kx = (v.pos.x - sx) * 2.4;
      const ky = (v.pos.y - sy) * 2.4;
      const kz = (v.pos.z - sz) * 2.4;
      emitStreak(game.fx, sx, sy, sz, kx, ky, kz, '#d9ccff', '#5fe6ff', 0.24, 0.38);
    }
    v.zapAcc += dt;
    if (v.zapAcc >= 0.22) {
      v.zapAcc = 0;
      if (game.fx && game.fx.zapBeam) {
        const a = Math.random() * Math.PI * 2;
        const r = 2.4 + Math.random() * 2.2;
        _tmp.set(v.pos.x + Math.cos(a) * r, v.pos.y + (Math.random() - 0.5) * 2.4, v.pos.z + Math.sin(a) * r);
        game.fx.zapBeam(_tmp, v.pos, 0x9f7dff, 0.16);
      }
    }
    v.lightAcc += dt;
    if (v.lightAcc >= 0.34) {
      v.lightAcc = 0;
      if (game.fx && game.fx.enemyLightPulse) game.fx.enemyLightPulse(v.pos, '#b08cff', 1.35, 0.22);
    }

    if (v.age >= v.duration) this._implode(v, game);
  }

  update(dt, game) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.alive) this._updateProjectile(p, dt, game);
      if (!p.alive) {
        this.group.remove(p.group);
        this.projectiles.splice(i, 1);
      }
    }
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      if (!v || !v.active) continue;
      this._updateVortex(v, dt, game);
    }
  }

  clear() {
    for (const p of this.projectiles) this.group.remove(p.group);
    this.projectiles.length = 0;
    for (const v of this.vortices) {
      v.active = false;
      v.group.visible = false;
    }
    this.vortices.length = 0;
  }
}
