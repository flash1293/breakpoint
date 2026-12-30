import * as THREE from 'three';
import { WEAPONS } from './config.js';

const _zero = new THREE.Vector3();
const _tmp = new THREE.Vector3();

/**
 * M-99 LANCET signature mechanic: RAILBURN + PLASMA PRIMING.
 * Every enemy hit by the rail slug is ignited (bounded DoT + brief stun) and
 * primed to detonate in a plasma arc burst shortly after (or on kill). Bursts
 * damage nearby enemies/blocks and chain into other primed targets; Lancet
 * kills on a primed target refund one rail slug up to a full magazine.
 * All state is plain bounded arrays (cap 6 burns) and is cleared on
 * death/reset/restart via clear().
 */
export class LancetSystem {
  constructor() {
    this.burns = [];
    this.bursts = 0;
    this.refunds = 0;
    this.kills = 0;
    this.burnTicks = 0;
    this.totalIgnited = 0;
    this.chains = 0;
    this.lastBurst = null;
  }

  get burnCount() {
    return this.burns.length;
  }

  resetStats() {
    this.bursts = 0;
    this.refunds = 0;
    this.kills = 0;
    this.burnTicks = 0;
    this.totalIgnited = 0;
    this.chains = 0;
    this.lastBurst = null;
  }

  clear() {
    this.burns.length = 0;
  }

  _cfg(game) {
    const def = game && game.launcher && game.launcher.states && game.launcher.states.railgun && game.launcher.states.railgun.def;
    return def || WEAPONS.railgun;
  }

  _find(enemy) {
    for (let i = 0; i < this.burns.length; i++) {
      if (this.burns[i].enemy === enemy) return this.burns[i];
    }
    return null;
  }

  /** Ignite (or re-prime on a later shot) one enemy hit by the rail slug. */
  ignite(enemy, game, shotId = 0) {
    if (!enemy || !enemy.pos || !Number.isFinite(enemy.pos.x)) return null;
    const def = this._cfg(game);
    const maxTargets = def.railburnMaxTargets ?? 6;
    let entry = this._find(enemy);
    if (entry) {
      // Each target is primed at most once per shot; a later shot refreshes it.
      if (entry.shotId !== shotId) {
        entry.shotId = shotId;
        entry.age = 0;
        entry.dotAcc = 0;
        entry.dotCount = 0;
        entry.primeT = def.plasmaPrimeDelay ?? 0.45;
        entry.detonated = false;
        entry.refunded = false;
        entry.pos.copy(enemy.pos);
      }
    } else {
      if (this.burns.length >= maxTargets) {
        // Reclaim a finished / dead slot first; live primed burns are kept.
        let dropIdx = -1;
        for (let i = 0; i < this.burns.length; i++) {
          const b = this.burns[i];
          if (!b.enemy || !b.enemy.alive || b.detonated) {
            dropIdx = i;
            break;
          }
        }
        if (dropIdx < 0) return null;
        this.burns.splice(dropIdx, 1);
      }
      entry = {
        enemy,
        shotId,
        age: 0,
        dotAcc: 0,
        dotCount: 0,
        primeT: def.plasmaPrimeDelay ?? 0.45,
        detonated: false,
        refunded: false,
        pos: enemy.pos.clone(),
      };
      this.burns.push(entry);
      this.totalIgnited++;
    }
    entry.pos.copy(enemy.pos);
    if (enemy.alive) {
      const stun = def.railburnStun ?? 0.35;
      enemy.stunT = Math.max(enemy.stunT || 0, stun);
      if (game && game.fx) {
        if (game.fx.impactSparks) game.fx.impactSparks(enemy.pos, '#ffd27a', 1.2);
        if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(enemy.pos, '#ffcf7a', 1.6, 0.18);
      }
    }
    return entry;
  }

  /** Called when a Lancet source (slug, burn tick or burst) kills an enemy. */
  onKill(enemy, game) {
    if (!enemy) return;
    const entry = this._find(enemy);
    if (!entry) return;
    if (!entry.detonated) this._detonate(entry, game, { cause: 'kill' });
    this._refund(game, entry);
    const idx = this.burns.indexOf(entry);
    if (idx >= 0) this.burns.splice(idx, 1);
  }

  _refund(game, entry) {
    if (!entry || entry.refunded) return false;
    entry.refunded = true;
    const st = game && game.launcher && game.launcher.states ? game.launcher.states.railgun : null;
    if (!st) return false;
    const max = st.def.magSize ?? this._cfg(game).magSize ?? 5;
    if (!(st.ammo < max)) return false;
    st.ammo = Math.min(max, st.ammo + 1);
    if (st.reloading) {
      st.reloading = false;
      st.reloadT = 0;
    }
    this.refunds++;
    if (game.hud) {
      if (game.hud.update) game.hud.update(game);
      if (game.hud.toast) game.hud.toast({ site: 'LANCET +1', sub: [{ text: 'RAILBURN REFUND', hot: true }], points: null });
    }
    if (game.fx && game.fx.enemyLightPulse) game.fx.enemyLightPulse(entry.pos, '#ffe2a8', 2.0, 0.24);
    return true;
  }

  _detonate(entry, game, opts = {}) {
    if (!entry || entry.detonated) return;
    entry.detonated = true;
    const def = this._cfg(game);
    const enemy = entry.enemy;
    const pos = (enemy && enemy.pos && Number.isFinite(enemy.pos.x) ? enemy.pos : entry.pos).clone();
    const radius = def.plasmaBurstRadius ?? 3.8;
    const dmgScale = game && typeof game._damageScale === 'function' ? game._damageScale() : 1;
    const enemyDmg = (def.plasmaBurstEnemyDamage ?? 85) * dmgScale;
    const blockDmg = (def.plasmaBurstBlockDamage ?? 60) * dmgScale;
    const stun = def.plasmaBurstStun ?? 0.5;
    const playing = !!game && game.state === 'playing';

    this.bursts++;
    if (opts.cause === 'chain') this.chains++;
    this.lastBurst = {
      x: +pos.x.toFixed(2),
      y: +pos.y.toFixed(2),
      z: +pos.z.toFixed(2),
      radius,
      cause: opts.cause || 'prime',
    };

    // Collect burst targets before applying damage so chains are deterministic.
    const list = game && game.enemies ? game.enemies.enemies : null;
    const hits = [];
    if (playing && list) {
      for (let i = 0; i < list.length; i++) {
        const other = list[i];
        if (!other || !other.alive || other === enemy) continue;
        const d = other.pos.distanceTo(pos) - (other.radius || 0.5) * 0.5;
        if (d >= radius) continue;
        const fall = 0.55 + 0.45 * Math.max(0, 1 - Math.max(0, d) / radius);
        hits.push({ other, dmg: enemyDmg * fall });
      }
    }

    if (playing && game.world && typeof game.world.applyExplosion === 'function') {
      game.world.applyExplosion(pos, radius, blockDmg, {});
    }

    if (playing && game.enemies && typeof game.enemies.damageEnemy === 'function') {
      for (let i = 0; i < hits.length; i++) {
        const h = hits[i];
        const other = h.other;
        if (!other || !other.alive) continue;
        if (other.stunT !== undefined) other.stunT = Math.max(other.stunT || 0, stun);
        const hitPos = other.pos.clone();
        const r = game.enemies.damageEnemy(other, h.dmg, _zero, hitPos);
        const otherEntry = this._find(other);
        if (r && r.killed) {
          this.kills++;
          if (otherEntry) this.onKill(other, game);
        } else if (otherEntry && !otherEntry.detonated) {
          // Chain: any other primed target caught in the arc detonates too.
          this._detonate(otherEntry, game, { cause: 'chain' });
        }
      }
    }

    if (game && game.fx) {
      const fx = game.fx;
      if (fx.sonicRing) fx.sonicRing(pos, radius, 0xffe2a8);
      if (fx.laserImpact) fx.laserImpact(pos, '#fff6dc');
      if (fx.impactSparks) fx.impactSparks(pos, '#fff0c4', 1.7);
      if (fx.enemyLightPulse) fx.enemyLightPulse(pos, '#ffd9a0', 2.4, 0.28);
      if (fx.zapBeam) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2;
          const rr = 1.2 + Math.random() * 1.8;
          _tmp.set(pos.x + Math.cos(a) * rr, pos.y + 0.3 + Math.random() * 1.2, pos.z + Math.sin(a) * rr);
          fx.zapBeam(pos, _tmp, i % 2 === 0 ? 0x9ff4ff : 0xffe6a8, 0.18);
        }
      }
      if (fx.smoke && typeof fx.smoke.emit === 'function') {
        for (let i = 0; i < 3; i++) {
          _tmp.set((Math.random() - 0.5) * 1.2, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2);
          fx.smoke.emit({
            pos: pos.clone().add(_tmp),
            vel: _tmp.clone().multiplyScalar(0.4),
            life: 0.4 + Math.random() * 0.2,
            size0: 0.2,
            size1: 0.95,
            color0: '#fff0d0',
            color1: '#a9a2b8',
            alpha0: 0.25,
            alpha1: 0,
            gravity: -0.5,
            drag: 1.8,
            sizePow: 0.65,
          });
        }
      }
    }
    if (game && game.player && game.player.addShake) {
      const dist = game.camera ? game.camera.position.distanceTo(pos) : 20;
      game.player.addShake(Math.max(0.05, 0.24 * Math.max(0, 1 - dist / 26)));
    }
  }

  update(dt, game) {
    if (!game || !this.burns.length) return;
    if (game.state !== 'playing') return;
    const def = this._cfg(game);
    const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;
    const tickInterval = def.railburnTickInterval ?? 0.36;
    const tickDmg = def.railburnTickDamage ?? 18;
    const duration = def.railburnDuration ?? 2.2;
    const tickStun = def.railburnTickStun ?? 0.16;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (step <= 0) return;

    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i];
      if (!b) continue;
      const e = b.enemy;
      if (!e || !e.alive) {
        if (!b.detonated) this._detonate(b, game, { cause: 'death' });
        const idx = this.burns.indexOf(b);
        if (idx >= 0) this.burns.splice(idx, 1);
        continue;
      }
      b.age += step;
      b.pos.copy(e.pos);

      if (!b.detonated) {
        b.primeT -= step;
        if (b.primeT <= 0) {
          this._detonate(b, game, { cause: 'prime' });
          if (!e.alive) {
            const idx = this.burns.indexOf(b);
            if (idx >= 0) this.burns.splice(idx, 1);
            continue;
          }
        }
      }

      b.dotAcc += step;
      let guard = 0;
      let removed = false;
      while (b.dotAcc >= tickInterval && b.age <= duration + 1e-4 && guard++ < 4) {
        b.dotAcc -= tickInterval;
        b.dotCount++;
        this.burnTicks++;
        if (e.stunT !== undefined) e.stunT = Math.max(e.stunT || 0, tickStun);
        const hitPos = e.pos.clone();
        const r = game.enemies.damageEnemy(e, tickDmg * dmgScale, _zero, hitPos);
        if (game.fx && game.fx.impactSparks) game.fx.impactSparks(hitPos, '#ffb347', 0.7);
        if (r && r.killed) {
          if (game.hud && game.hud.hitmarker) game.hud.hitmarker(true);
          this.onKill(e, game);
          removed = this.burns.indexOf(b) < 0;
          break;
        }
      }
      if (removed) continue;
      if (!e.alive) {
        if (!b.detonated) this._detonate(b, game, { cause: 'death' });
        const idx = this.burns.indexOf(b);
        if (idx >= 0) this.burns.splice(idx, 1);
        continue;
      }
      if (b.age >= duration || (!b.detonated && b.age > duration + 1.5)) {
        const idx = this.burns.indexOf(b);
        if (idx >= 0) this.burns.splice(idx, 1);
      }
    }
  }
}
