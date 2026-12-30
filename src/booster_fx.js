import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// BoosterFX — pooled rocket-booster / thruster plumes, shock diamonds, glows
// and exhaust trails for airborne enemies (Condor Carrier, Vulture Gunship,
// drones and expansion air units). Slot meshes are pre-allocated and attached
// to each enemy's `tilt` group while alive, then returned to the pool on
// death / despawn / reset. All cone/glow materials and geometries are shared
// per style, so many air enemies stay cheap to draw.

const TAU = Math.PI * 2;
const MAX_SLOTS = 48;
const MAX_EMITS_PER_FRAME = 8;

const rand = mulberry32(90210);
const rr = (a, b) => a + rand() * (b - a);
const clamp = THREE.MathUtils.clamp;

const _pos = new THREE.Vector3();
const _vel = new THREE.Vector3();

// Palette keys: numeric colours for materials, CSS colour strings for particles.
const PALETTES = {
  carrier: {
    outer: 0x4fc3ff,
    core: 0xe8fbff,
    diamond: 0xc4f4ff,
    glow: 0x8fe6ff,
    flash: '#f2fdff',
    smoke0: '#b9cbd8',
    smoke1: '#5e6c78',
    ember0: '#e6fcff',
    ember1: '#ffb45a',
  },
  vulture: {
    outer: 0xff7a2a,
    core: 0xfff3d0,
    diamond: 0xffd080,
    glow: 0xffb45a,
    flash: '#fff8e0',
    smoke0: '#c4b6a6',
    smoke1: '#6a5f56',
    ember0: '#fff2c8',
    ember1: '#ff6a1e',
  },
  heavy: {
    outer: 0xff8a3a,
    core: 0xfff0c8,
    diamond: 0xffc070,
    glow: 0xffb060,
    flash: '#fff8e0',
    smoke0: '#bfb3a5',
    smoke1: '#645a52',
    ember0: '#fff0c8',
    ember1: '#ff7a22',
  },
  ionOrange: {
    outer: 0xff9a3a,
    core: 0xfff0c8,
    diamond: 0xffc070,
    glow: 0xffb060,
    flash: '#fff8e0',
    smoke0: '#c6bcae',
    smoke1: '#6c625a',
    ember0: '#fff0c0',
    ember1: '#ff8a2a',
  },
  ionViolet: {
    outer: 0xb28cff,
    core: 0xf2ecff,
    diamond: 0xd8c4ff,
    glow: 0xc0a8ff,
    flash: '#f6f2ff',
    smoke0: '#bab4cf',
    smoke1: '#5d5873',
    ember0: '#f2ecff',
    ember1: '#8a6cff',
  },
  ionPink: {
    outer: 0xff5aa8,
    core: 0xffe8f4,
    diamond: 0xffb0d2,
    glow: 0xff86bd,
    flash: '#fff2fa',
    smoke0: '#cdb7c2',
    smoke1: '#6c5862',
    ember0: '#ffe8f4',
    ember1: '#ff4a9a',
  },
  ionYellow: {
    outer: 0xffe24a,
    core: 0xfffbe0,
    diamond: 0xfff0a0,
    glow: 0xffe97a,
    flash: '#fffdf0',
    smoke0: '#c9c2a8',
    smoke1: '#6b6552',
    ember0: '#fffbe0',
    ember1: '#ffd22a',
  },
  ionCyan: {
    outer: 0x66eaff,
    core: 0xe8fdff,
    diamond: 0xb8f6ff,
    glow: 0x8ff0ff,
    flash: '#f0feff',
    smoke0: '#b4c8cd',
    smoke1: '#586a70',
    ember0: '#e8fdff',
    ember1: '#3fd4ff',
  },
  ionGreen: {
    outer: 0x6dffb0,
    core: 0xe8fff4,
    diamond: 0xb4ffd6,
    glow: 0x8fffc4,
    flash: '#f0fff8',
    smoke0: '#b4cbbd',
    smoke1: '#586c60',
    ember0: '#e8fff4',
    ember1: '#3fe08a',
  },
  ionAmber: {
    outer: 0xffc34a,
    core: 0xfff8dc,
    diamond: 0xffe29a,
    glow: 0xffd470,
    flash: '#fffbe8',
    smoke0: '#c9bfa5',
    smoke1: '#6a6250',
    ember0: '#fff8dc',
    ember1: '#ffa62a',
  },
  ionLime: {
    outer: 0xd8f15a,
    core: 0xfbffe0,
    diamond: 0xecffa0,
    glow: 0xe8ff7a,
    flash: '#fcffec',
    smoke0: '#c7c9a8',
    smoke1: '#676a52',
    ember0: '#fbffe0',
    ember1: '#b8e22a',
  },
  ionRed: {
    outer: 0xff5a4a,
    core: 0xffe8e0,
    diamond: 0xffb0a0,
    glow: 0xff8a70,
    flash: '#fff0ec',
    smoke0: '#cbb4ae',
    smoke1: '#6c5852',
    ember0: '#ffe8e0',
    ember1: '#ff3a2a',
  },
};

const TYPE_STYLE = {
  carrier: 'carrier',
  vulture: 'vulture',
  bomber: 'heavy',
  scout: 'ionOrange',
  lancer: 'ionViolet',
  hornet: 'ionPink',
  gnat: 'ionYellow',
  welder: 'ionGreen',
  mirage: 'ionCyan',
  null: 'ionAmber',
  sower: 'ionLime',
  watcher: 'ionRed',
};

function styleForType(typeId) {
  return TYPE_STYLE[typeId] || 'ionOrange';
}

export class BoosterFX {
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.time = 0;

    // Shared geometries: open cone along +Z (wide nozzle end at -Z, tip at +Z)
    // and a small octahedron for shock-diamond beads inside the plume.
    this.plumeGeo = new THREE.ConeGeometry(0.5, 1.2, 12, 1, true);
    this.plumeGeo.rotateX(Math.PI / 2);
    this.diamondGeo = new THREE.OctahedronGeometry(0.5, 0);

    // Shared per-style additive materials (outer plume, hot core, diamond, glow).
    this.mats = {};
    for (const key of Object.keys(PALETTES)) {
      const pal = PALETTES[key];
      this.mats[key] = {
        outer: new THREE.MeshBasicMaterial({
          color: pal.outer,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
        core: new THREE.MeshBasicMaterial({
          color: pal.core,
          transparent: true,
          opacity: 0.86,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
        diamond: new THREE.MeshBasicMaterial({
          color: pal.diamond,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
        glow: new THREE.SpriteMaterial({
          map: fx.glowTexture,
          color: pal.glow,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          fog: false,
        }),
      };
    }

    // Pooled booster slots (detached from the scene until claimed by an enemy).
    this.slots = [];
    for (let i = 0; i < MAX_SLOTS; i++) this.slots.push(this._makeSlot());

    // Active assignments: enemy -> { enemy, slots, big }
    this.assignments = new Map();
    this.counters = {
      emitted: 0,
      smokePuffs: 0,
      embers: 0,
      ions: 0,
      acquired: 0,
      released: 0,
      cutoffs: 0,
      poolExhausted: 0,
    };
  }

  _makeSlot() {
    const group = new THREE.Group();
    group.visible = false;
    const base = this.mats.carrier;
    const outer = new THREE.Mesh(this.plumeGeo, base.outer);
    const core = new THREE.Mesh(this.plumeGeo, base.core);
    const d1 = new THREE.Mesh(this.diamondGeo, base.diamond);
    const d2 = new THREE.Mesh(this.diamondGeo, base.diamond);
    const glow = new THREE.Sprite(base.glow);
    outer.renderOrder = 7;
    core.renderOrder = 8;
    d1.renderOrder = 8;
    d2.renderOrder = 8;
    glow.renderOrder = 8;
    outer.frustumCulled = false;
    core.frustumCulled = false;
    d1.frustumCulled = false;
    d2.frustumCulled = false;
    // Tag pooled booster meshes so per-enemy geometry-budget tests can exclude
    // external FX attached to the enemy tilt group.
    outer.userData.boosterFx = true;
    core.userData.boosterFx = true;
    d1.userData.boosterFx = true;
    d2.userData.boosterFx = true;
    glow.userData.boosterFx = true;
    group.add(outer, core, d1, d2, glow);
    return {
      group,
      outer,
      core,
      d1,
      d2,
      glow,
      active: false,
      hidden: false,
      enemy: null,
      typeId: null,
      styleKey: 'carrier',
      side: 'C',
      anchorX: 0,
      anchorY: 0,
      anchorZ: 0.5,
      baseZ: -0.1,
      width: 0.3,
      len: 1.2,
      emitScale: 1,
      interval: 0.09,
      embersPer: 1,
      emitAcc: 0,
      emitCount: 0,
      phase: 0,
      flicker: 1,
      lenNow: 1.2,
    };
  }

  /** Slot anchor templates per air enemy type (local to the enemy tilt group). */
  _templatesFor(e) {
    const spec = e.spec || {};
    const typeId = e.typeId;
    if (spec.carrier) {
      return [
        { side: 'L', style: 'carrier', x: -0.82, y: 0.1, z: 2.05, baseZ: -0.12, width: 0.36, len: 1.5, emitScale: 1.6, interval: 0.075, embersPer: 2 },
        { side: 'R', style: 'carrier', x: 0.82, y: 0.1, z: 2.05, baseZ: -0.12, width: 0.36, len: 1.5, emitScale: 1.6, interval: 0.075, embersPer: 2 },
      ];
    }
    if (typeId === 'vulture') {
      return [
        { side: 'L', style: 'vulture', x: -0.68, y: 0.12, z: 2.02, baseZ: -0.08, width: 0.31, len: 1.38, emitScale: 1.4, interval: 0.07, embersPer: 2 },
        { side: 'R', style: 'vulture', x: 0.68, y: 0.12, z: 2.02, baseZ: -0.08, width: 0.31, len: 1.38, emitScale: 1.4, interval: 0.07, embersPer: 2 },
      ];
    }
    if (typeId === 'bomber') {
      return [
        { side: 'L', style: 'heavy', x: -0.34, y: -0.05, z: 0.5, baseZ: -0.1, width: 0.24, len: 0.95, emitScale: 1.15, interval: 0.085, embersPer: 2 },
        { side: 'R', style: 'heavy', x: 0.34, y: -0.05, z: 0.5, baseZ: -0.1, width: 0.24, len: 0.95, emitScale: 1.15, interval: 0.085, embersPer: 2 },
      ];
    }
    const gp = e.engineGlow && e.engineGlow.position ? e.engineGlow.position : { x: 0, y: 0, z: 0.5 };
    return [
      { side: 'C', style: styleForType(typeId), x: gp.x, y: gp.y, z: gp.z + 0.16, baseZ: -0.06, width: 0.21, len: 0.9, emitScale: 0.85, interval: 0.105, embersPer: 1 },
    ];
  }

  _assign(enemy) {
    const tpl = this._templatesFor(enemy);
    const free = [];
    for (let i = 0; i < this.slots.length && free.length < tpl.length; i++) {
      if (!this.slots[i].active) free.push(this.slots[i]);
    }
    if (!free.length) {
      this.counters.poolExhausted++;
      return;
    }
    const big = enemy.typeId === 'carrier' || enemy.typeId === 'vulture' || enemy.typeId === 'bomber';
    const asg = { enemy, slots: [], big };
    for (let i = 0; i < free.length; i++) {
      const slot = free[i];
      const t = tpl[i];
      slot.active = true;
      slot.hidden = false;
      slot.enemy = enemy;
      slot.typeId = enemy.typeId;
      slot.styleKey = t.style;
      slot.side = t.side;
      slot.anchorX = t.x;
      slot.anchorY = t.y;
      slot.anchorZ = t.z;
      slot.baseZ = t.baseZ;
      slot.width = t.width;
      slot.len = t.len;
      slot.emitScale = t.emitScale;
      slot.interval = t.interval;
      slot.embersPer = t.embersPer;
      slot.emitAcc = rr(0, t.interval);
      slot.emitCount = 0;
      slot.phase = rr(0, TAU);
      const mats = this.mats[t.style] || this.mats.ionOrange;
      slot.outer.material = mats.outer;
      slot.core.material = mats.core;
      slot.d1.material = mats.diamond;
      slot.d2.material = mats.diamond;
      slot.glow.material = mats.glow;
      slot.group.position.set(t.x, t.y, t.z);
      slot.group.visible = true;
      enemy.tilt.add(slot.group);
      asg.slots.push(slot);
      this.counters.acquired++;
    }
    this.assignments.set(enemy, asg);
  }

  _releaseAssignment(enemy, asg) {
    for (let i = 0; i < asg.slots.length; i++) {
      const slot = asg.slots[i];
      slot.active = false;
      slot.hidden = false;
      slot.enemy = null;
      slot.group.visible = false;
      slot.group.removeFromParent();
      this.counters.released++;
    }
    asg.slots.length = 0;
    this.assignments.delete(enemy);
  }

  /** Detach any booster slots owned by `enemy` (death / despawn / dispose). */
  releaseEnemy(enemy) {
    if (!enemy) return;
    const asg = this.assignments.get(enemy);
    if (asg) this._releaseAssignment(enemy, asg);
  }

  clear() {
    for (const [enemy, asg] of this.assignments) this._releaseAssignment(enemy, asg);
    this.assignments.clear();
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.group.parent) slot.group.removeFromParent();
      slot.active = false;
      slot.hidden = false;
      slot.enemy = null;
      slot.group.visible = false;
      slot.emitAcc = 0;
    }
    this.time = 0;
    this.counters = {
      emitted: 0,
      smokePuffs: 0,
      embers: 0,
      ions: 0,
      acquired: 0,
      released: 0,
      cutoffs: 0,
      poolExhausted: 0,
    };
  }

  _emitExhaust(slot, wx, wy, wz, backX, backZ, evx, evy, evz, scale, big) {
    const pal = PALETTES[slot.styleKey] || PALETTES.ionOrange;
    const s = slot.emitScale * (big ? Math.max(1, Math.min(2.4, scale * 0.8)) : Math.max(0.6, Math.min(1.4, scale * 0.85)));
    slot.emitCount++;

    // 1. bright ion / exhaust core bead
    _pos.set(wx + rr(-0.12, 0.12) * s, wy + rr(-0.12, 0.12) * s, wz + rr(-0.12, 0.12) * s);
    _vel.set(
      evx * 0.3 + backX * rr(1.6, 4.2) * s + rr(-0.5, 0.5),
      evy * 0.2 + rr(-0.4, 0.8),
      evz * 0.3 + backZ * rr(1.6, 4.2) * s + rr(-0.5, 0.5),
    );
    this.fx.fire.emit({
      pos: _pos,
      vel: _vel,
      life: rr(0.12, 0.24),
      size0: rr(0.28, 0.44) * s,
      size1: 0.04,
      color0: pal.flash,
      color1: pal.outer,
      alpha0: 0.9,
      alpha1: 0,
      drag: 2.1,
      sizePow: 0.5,
    });
    this.counters.ions++;

    // 2. smoke / contrail wisp (big boosters always, small drones every other beat)
    if (big || slot.emitCount % 2 === 0) {
      _pos.set(wx + rr(-0.16, 0.16) * s, wy + rr(-0.14, 0.14) * s, wz + rr(-0.16, 0.16) * s);
      _vel.set(
        evx * 0.25 + backX * rr(1.0, 3.0) * s + rr(-0.4, 0.4),
        evy * 0.15 + rr(0.05, 0.55),
        evz * 0.25 + backZ * rr(1.0, 3.0) * s + rr(-0.4, 0.4),
      );
      this.fx.smoke.emit({
        pos: _pos,
        vel: _vel,
        life: rr(0.6, 1.2) * (big ? 1.15 : 0.85),
        size0: rr(0.18, 0.3) * s,
        size1: rr(0.8, 1.4) * s,
        color0: pal.smoke0,
        color1: pal.smoke1,
        alpha0: big ? 0.26 : 0.2,
        alpha1: 0,
        gravity: 0.16,
        drag: 1.6,
        floorClamp: 0.2,
        sizePow: 0.68,
      });
      this.counters.smokePuffs++;
    }

    // 3. heat sparks / embers trailing the plume
    const embers = big ? slot.embersPer : slot.emitCount % 3 === 0 ? 1 : 0;
    for (let i = 0; i < embers; i++) {
      if (i > 0 && rand() < 0.4) break;
      const a = rand() * TAU;
      _pos.set(wx + rr(-0.14, 0.14) * s, wy + rr(-0.12, 0.12) * s, wz + rr(-0.14, 0.14) * s);
      _vel.set(
        evx * 0.2 + backX * rr(1.5, 4.5) * s + Math.cos(a) * rr(0.8, 2.6) * s,
        evy * 0.15 + rr(0.2, 1.8) * s,
        evz * 0.2 + backZ * rr(1.5, 4.5) * s + Math.sin(a) * rr(0.8, 2.6) * s,
      );
      this.fx.fire.emit({
        pos: _pos,
        vel: _vel,
        life: rr(0.22, 0.52),
        size0: rr(0.06, 0.12) * Math.max(0.7, s),
        size1: 0.02,
        color0: pal.ember0,
        color1: pal.ember1,
        alpha0: 0.92,
        alpha1: 0,
        gravity: -5.5,
        drag: 0.9,
        sizePow: 0.5,
      });
      this.counters.embers++;
    }
    this.counters.emitted++;
  }

  /**
   * Per-frame update: recycle dead owners, claim slots for living air enemies,
   * animate plumes (flicker, shock diamonds, glow) and emit bounded exhaust.
   */
  update(dt, enemies, playing) {
    this.time += dt;

    // 1. release slots whose owner died / despawned / turned invisible
    if (this.assignments.size) {
      for (const [enemy, asg] of this.assignments) {
        if (!enemy.alive || !enemy.root || !enemy.root.visible || !enemy.tilt) {
          this._releaseAssignment(enemy, asg);
        }
      }
    }

    // 2. claim slots for living airborne enemies
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || !e.alive || e.spawning || !e.spec || e.spec.ground) continue;
      if (!e.tilt || !e.root || !e.root.visible) continue;
      if (this.assignments.has(e)) continue;
      this._assign(e);
    }

    // 3. animate plumes + emit exhaust
    let emits = 0;
    for (const [enemy, asg] of this.assignments) {
      const isCarrier = !!enemy.spec.carrier;
      const grounded = isCarrier && !!enemy.carrierGrounded;
      const stunned = enemy.stunT > 0;
      const evx = enemy.vel ? enemy.vel.x : 0;
      const evy = enemy.vel ? enemy.vel.y : 0;
      const evz = enemy.vel ? enemy.vel.z : 0;
      const speed = Math.hypot(evx, evy, evz);
      const thrust = isCarrier && Number.isFinite(enemy.carrierThrust)
        ? clamp(enemy.carrierThrust, 0, 2)
        : clamp(0.75 + speed * 0.09, 0.75, 1.5);
      const scale = enemy.scale || enemy.spec.scale || 1;
      const yaw = enemy.yaw || 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const tiltY = enemy.tilt.position ? enemy.tilt.position.y : 0;

      for (let s = 0; s < asg.slots.length; s++) {
        const slot = asg.slots[s];
        let visible = true;
        if (isCarrier) {
          if (grounded) visible = false;
          else if (enemy.thrusterBroken && enemy.thrusterBroken[slot.side]) visible = false;
        }
        if (!visible) {
          if (!slot.hidden) {
            slot.hidden = true;
            slot.group.visible = false;
            this.counters.cutoffs++;
          }
          continue;
        }
        if (slot.hidden) {
          slot.hidden = false;
          slot.group.visible = true;
        }

        // scale-driven flame flicker + heat shimmer (shared materials stay cheap)
        const ph = slot.phase;
        const wave =
          Math.sin(this.time * 33 + ph) * 0.12 +
          Math.sin(this.time * 71 + ph * 2.3) * 0.06 +
          Math.sin(this.time * 19.5 + ph * 0.7) * 0.06;
        const stunK = stunned ? 0.25 : 1;
        const flick = Math.max(0.55, Math.min(1.3, (0.92 + wave) * (0.7 + Math.min(1.05, thrust) * 0.3) * stunK));
        slot.flicker = flick;
        const w = slot.width * (0.9 + 0.12 * flick);
        const lenNow = slot.len * flick;
        slot.lenNow = lenNow;
        const wScale = w / 0.5;
        slot.outer.scale.set(wScale, wScale, lenNow / 1.2);
        slot.outer.position.set(0, 0, slot.baseZ + lenNow * 0.5);
        const coreLen = lenNow * 0.62;
        slot.core.scale.set(wScale * 0.48, wScale * 0.48, coreLen / 1.2);
        slot.core.position.set(0, 0, slot.baseZ + coreLen * 0.5 + 0.01);
        const dScale = Math.max(0.07, w * (0.36 + 0.14 * Math.sin(this.time * 44 + ph * 1.7)));
        slot.d1.scale.set(dScale, dScale, dScale * 1.5);
        slot.d1.position.set(0, 0, slot.baseZ + lenNow * 0.3);
        slot.d2.scale.set(dScale * 0.68, dScale * 0.68, dScale * 1.1);
        slot.d2.position.set(0, 0, slot.baseZ + lenNow * 0.58);
        const gs = w * (2.7 + 0.5 * Math.sin(this.time * 29 + ph));
        slot.glow.scale.setScalar(gs);
        slot.glow.position.set(0, 0, slot.baseZ + lenNow * 0.1);

        if (playing && emits < MAX_EMITS_PER_FRAME) {
          slot.emitAcc += dt * (0.8 + 0.4 * Math.min(1.3, thrust));
          if (slot.emitAcc >= slot.interval) {
            slot.emitAcc = Math.min(slot.emitAcc - slot.interval, slot.interval);
            emits++;
            const lx = slot.anchorX;
            const ly = slot.anchorY;
            const lz = slot.anchorZ + slot.baseZ + lenNow * 0.55;
            const wx = enemy.pos.x + (lx * cosY + lz * sinY) * scale;
            const wy = enemy.pos.y + (ly + tiltY) * scale;
            const wz = enemy.pos.z + (-lx * sinY + lz * cosY) * scale;
            this._emitExhaust(slot, wx, wy, wz, sinY, cosY, evx, evy, evz, scale, asg.big);
          }
        }
      }
    }
  }

  /** Test / perf telemetry snapshot (allocates only on demand). */
  stats() {
    let visible = 0;
    let hiddenCut = 0;
    const plumes = [];
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      const e = slot.enemy;
      const isVisible = slot.group.visible && !slot.hidden;
      if (isVisible) visible++;
      else hiddenCut++;
      plumes.push({
        enemyId: e ? e.id : null,
        typeId: slot.typeId,
        style: slot.styleKey,
        side: slot.side,
        visible: isVisible,
        len: +slot.lenNow.toFixed(3),
        width: +slot.outer.scale.x.toFixed(3),
        flicker: +slot.flicker.toFixed(3),
        attached: !!slot.group.parent,
      });
    }
    return {
      slotsCap: MAX_SLOTS,
      slotsActive: plumes.length,
      slotsVisible: visible,
      slotsCut: hiddenCut,
      enemiesWithBoosters: this.assignments.size,
      counters: { ...this.counters },
      plumes,
    };
  }
}
