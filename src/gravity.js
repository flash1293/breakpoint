import * as THREE from 'three';
import { ARENA, CHAIN_WINDOW, MAX_CHAIN, WEAPONS } from './config.js';

const clamp = THREE.MathUtils.clamp;
const MAX_VORTICES = Math.max(1, WEAPONS.gravity?.maxVortices ?? 1);
const AIR_PULL_MULT = 1.15; // direct air pull before elite resistance
const PULL_RESIST = {
  giant: 0.35,
  behemoth: 0.35,
  carrier: 0.35,
  magcrane: 0.65,
  // Air pulls multiply by AIR_PULL_MULT, so pre-divide to land on ~0.65.
  vulture: 0.65 / AIR_PULL_MULT,
};
const STREAM_COUNT = 120;

const _tmp = new THREE.Vector3();
const _tmp2 = new THREE.Vector3();
const _zero = new THREE.Vector3();
const _wp = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _sel = new THREE.Vector3();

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

const additiveMat = (color, opacity = 0.7) =>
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

// ---------------------------------------------------------------------------
// GRV-2 SINGULARITY: target-selected high-altitude black hole.
// Fire selects the camera aim point (marker telegraph ~0.42s), then a huge
// spinning singularity opens 10 m above the ground there: strong radial pull +
// tangential swirl (enemies, deployables, player), tick damage, self-kill risk
// inside the core, and a massive collapsing implosion at the end.
// One active vortex (+ one pending marker) is pooled in a fixed slot.
// ---------------------------------------------------------------------------
export class GravitySystem {
  constructor(scene, glowTexture) {
    this.scene = scene;
    this.glowTexture = glowTexture;
    this.group = new THREE.Group();
    this.group.name = 'gravity-system';
    scene.add(this.group);

    // Kept for backwards-compatible debug reads; no ballistic spawn path exists.
    this.projectiles = [];
    this.vortices = [];
    this.markers = [];
    this.pool = [];

    this.lastTarget = null;
    this.pulls = 0;          // cumulative enemy/deployable pull applications
    this.playerPulls = 0;
    this.selfKills = 0;
    this.warnings = 0;
    this.opened = 0;
    this.implosions = 0;
    this.lastImplosion = null;

    this.coreGeo = new THREE.SphereGeometry(1, 24, 16);
    this.ringGeo = new THREE.TorusGeometry(1, 0.04, 8, 56);
    this.arcGeo = new THREE.TorusGeometry(1, 0.07, 8, 40, Math.PI * 1.35);

    this.streamMats = [
      new THREE.SpriteMaterial({ map: glowTexture, color: 0xffd89a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      new THREE.SpriteMaterial({ map: glowTexture, color: 0xc39bff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      new THREE.SpriteMaterial({ map: glowTexture, color: 0x8ff4ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
    ];

    for (let i = 0; i < MAX_VORTICES; i++) this.pool.push(this._makeVortexSlot(i));
    this.markerSlot = this._makeMarkerSlot();
  }

  _makeVortexSlot(index) {
    const group = new THREE.Group();
    group.name = 'gravity-vortex';
    group.visible = false;

    const coreMat = new THREE.MeshBasicMaterial({ color: 0x05010c, transparent: true, opacity: 1, fog: false, toneMapped: false });
    const core = new THREE.Mesh(this.coreGeo, coreMat);
    group.add(core);

    const auraMat = additiveMat(0x7c5cff, 0.26);
    const aura = new THREE.Mesh(this.coreGeo, auraMat);
    group.add(aura);

    const glowMat = new THREE.SpriteMaterial({ map: this.glowTexture, color: 0xa67dff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    const glow = new THREE.Sprite(glowMat);
    group.add(glow);

    const innerGlowMat = new THREE.SpriteMaterial({ map: this.glowTexture, color: 0x7fe8ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
    const innerGlow = new THREE.Sprite(innerGlowMat);
    group.add(innerGlow);

    // Accretion disk: 4 swirling rings/arcs (cyan / violet / amber / white-cyan).
    const ringMats = [
      additiveMat(0x7fe8ff, 0.72),
      additiveMat(0xb388ff, 0.62),
      additiveMat(0xffd48a, 0.55),
      additiveMat(0xd8fbff, 0.5),
    ];
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(i < 2 ? this.ringGeo : this.arcGeo, ringMats[i]);
      ring.rotation.x = i === 0 ? Math.PI / 2 : 0.62 + i * 0.42;
      ring.rotation.z = i * 0.48;
      ring.rotation.y = i * 0.7;
      group.add(ring);
      rings.push(ring);
    }

    // Pooled spiral particle streams (120 sprites) orbiting and spiralling in.
    const streams = [];
    const streamState = [];
    for (let i = 0; i < STREAM_COUNT; i++) {
      const sprite = new THREE.Sprite(this.streamMats[i % this.streamMats.length]);
      sprite.visible = false;
      group.add(sprite);
      streams.push(sprite);
      streamState.push({ angle: 0, radius: 1, yOff: 0, orbit: 0, inward: 0, scale: 0.3 });
    }

    this.scene.add(group);
    return {
      index,
      group,
      core,
      coreMat,
      aura,
      auraMat,
      glow,
      glowMat,
      innerGlow,
      innerGlowMat,
      rings,
      ringMats,
      streams,
      streamState,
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
      warnT: 0,
    };
  }

  _makeMarkerSlot() {
    const group = new THREE.Group();
    group.name = 'gravity-marker';
    group.visible = false;

    const ringMat = additiveMat(0x9f7dff, 0.78);
    const ringMat2 = additiveMat(0x7fe8ff, 0.66);
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 56), ringMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0.07;
    group.add(outer);

    const inner = new THREE.Mesh(new THREE.RingGeometry(0.62, 1.0, 44), ringMat2);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.09;
    group.add(inner);

    const torusMat = additiveMat(0xb388ff, 0.72);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 56), torusMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.1;
    group.add(rim);

    const locMat = additiveMat(0x9f7dff, 0.3);
    const beamGeo = new THREE.CylinderGeometry(0.07, 0.16, 1, 8, 1, true);
    beamGeo.translate(0, 0.5, 0);
    const beam = new THREE.Mesh(beamGeo, locMat);
    group.add(beam);

    const centerMat = new THREE.SpriteMaterial({ map: this.glowTexture, color: 0xb388ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    const centerGlow = new THREE.Sprite(centerMat);
    group.add(centerGlow);

    // Vertical locator hoops climbing the formation column.
    const hoopMats = [additiveMat(0x7fe8ff, 0.6), additiveMat(0xc39bff, 0.55)];
    const hoops = [];
    for (let i = 0; i < 4; i++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 5, 30), hoopMats[i % 2]);
      hoop.rotation.x = Math.PI / 2;
      group.add(hoop);
      hoops.push(hoop);
    }

    this.scene.add(group);
    return {
      group,
      outer,
      inner,
      rim,
      beam,
      centerGlow,
      hoops,
      ringMat,
      ringMat2,
      torusMat,
      locMat,
      centerMat,
      hoopMats,
      active: false,
      x: 0,
      y: 0,
      z: 0,
      groundY: 0,
      height: 10,
      age: 0,
      delay: 0.42,
      def: null,
    };
  }

  get activeCount() {
    return this.vortices.length;
  }

  get markerCount() {
    return this.markers.length;
  }

  get target() {
    if (this.vortices.length) {
      const p = this.vortices[0].pos;
      return { x: p.x, y: p.y, z: p.z };
    }
    if (this.markers.length) {
      const m = this.markers[0];
      return { x: m.x, y: m.y, z: m.z };
    }
    return this.lastTarget;
  }

  get centerY() {
    if (this.vortices.length) return this.vortices[0].pos.y;
    if (this.markers.length) return this.markers[0].y;
    if (this.lastTarget) return this.lastTarget.y;
    return 0;
  }

  resetStats() {
    this.pulls = 0;
    this.playerPulls = 0;
    this.selfKills = 0;
    this.warnings = 0;
    this.opened = 0;
    this.implosions = 0;
    this.lastImplosion = null;
    this.lastTarget = null;
  }

  /** Only one black hole may exist or be forming at a time. */
  canSelect() {
    return this.vortices.length === 0 && this.markers.length === 0;
  }

  _clampArena(world, x, z) {
    const wallMinZ = (world ? world.wallMinZ : -624) + 3;
    const wallMaxZ = (world ? world.wallMaxZ : 69) - 3;
    return [clamp(x, -63, 63), clamp(z, wallMinZ, wallMaxZ)];
  }

  /**
   * March the camera aim ray from minRange..maxRange to choose a ground spot.
   * Returns { x, y (ground + 10), z, groundY, def } or null if unavailable.
   */
  selectPoint(game, def) {
    const camera = game && game.camera;
    const world = game && game.world;
    const player = game && game.player;
    if (!camera || !world || !player || !def) return null;
    camera.updateMatrixWorld(true);
    camera.getWorldDirection(_dir);
    if (!Number.isFinite(_dir.x) || !Number.isFinite(_dir.y) || !Number.isFinite(_dir.z)) return null;
    const origin = camera.position;
    const minRange = def.minRange ?? 8;
    const maxRange = def.range ?? 48;
    let hx = 0;
    let hz = 0;
    let found = false;
    let hitX = origin.x;
    let hitZ = origin.z;

    for (let t = 0.4; t <= maxRange + 1e-4; t += 0.4) {
      _sel.copy(origin).addScaledVector(_dir, t);
      // Arena bounds act like a wall.
      const [cx, cz] = this._clampArena(world, _sel.x, _sel.z);
      const outX = cx !== _sel.x || cz !== _sel.z;
      const gy = world.groundHeightAt(cx, cz);
      let hit = false;
      if (outX) hit = true;
      else if (_sel.y <= gy + 0.08) hit = true;
      else if (world.hitsPerimeter && world.hitsPerimeter(_sel, 0.32, 1.45)) hit = true;
      else if (world.blockAtPoint && world.blockAtPoint(_sel)) hit = true;
      else if (game.enemies && typeof game.enemies.hitscanHit === 'function' && game.enemies.hitscanHit(_sel, 0.25)) hit = true;
      if (hit) {
        hitX = cx;
        hitZ = cz;
        found = true;
        break;
      }
    }
    if (!found) {
      _sel.copy(origin).addScaledVector(_dir, maxRange);
      const [cx, cz] = this._clampArena(world, _sel.x, _sel.z);
      hitX = cx;
      hitZ = cz;
    }

    // Clamp the selected ground point to [minRange, maxRange] horizontally.
    let dx = hitX - player.pos.x;
    let dz = hitZ - player.pos.z;
    let horiz = Math.hypot(dx, dz);
    if (horiz < 1e-3) {
      hx = -Math.sin(player.yaw || 0);
      hz = -Math.cos(player.yaw || 0);
      dx = hx;
      dz = hz;
      horiz = 1;
    } else {
      hx = dx / horiz;
      hz = dz / horiz;
    }
    if (horiz > maxRange) horiz = maxRange;
    else if (horiz < minRange) horiz = minRange;
    let x = player.pos.x + hx * horiz;
    let z = player.pos.z + hz * horiz;
    const [cx2, cz2] = this._clampArena(world, x, z);
    x = cx2;
    z = cz2;
    const groundY = world.groundHeightAt(x, z);
    const y = groundY + (def.centerHeight ?? 10);
    return { x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), groundY, def };
  }

  /** Select the aim point and display the holographic formation telegraph. */
  selectTarget(game, def) {
    if (!game || !def || !this.canSelect()) return null;
    const point = this.selectPoint(game, def);
    if (!point) return null;
    this.lastTarget = { x: point.x, y: point.y, z: point.z };
    const slot = this.markerSlot;
    slot.active = true;
    slot.x = point.x;
    slot.y = point.y;
    slot.z = point.z;
    slot.groundY = point.groundY;
    slot.height = Math.max(1.5, point.y - point.groundY);
    slot.age = 0;
    slot.delay = def.selectTime ?? 0.42;
    slot.def = def;
    slot.group.position.set(point.x, point.groundY, point.z);
    slot.group.visible = true;
    slot.beam.scale.set(1, slot.height, 1);
    slot.centerGlow.position.set(0, slot.height, 0);
    slot.centerGlow.scale.setScalar(3.4);
    for (let i = 0; i < slot.hoops.length; i++) {
      slot.hoops[i].position.y = slot.height * ((i + 1) / (slot.hoops.length + 1));
      slot.hoops[i].scale.setScalar(1.1 + i * 0.16);
    }
    this.markers.length = 0;
    this.markers.push(slot);

    if (game.fx) {
      if (game.fx.sonicRing) game.fx.sonicRing(_tmp.set(point.x, point.groundY + 0.5, point.z), 2.6, 0x9f7dff);
      if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(_tmp.set(point.x, point.y, point.z), '#b08cff', 1.7, 0.22);
    }
    return { x: point.x, y: point.y, z: point.z };
  }

  _updateMarker(dt, game) {
    const slot = this.markerSlot;
    if (!slot.active) return;
    slot.age += dt;
    const k = clamp(slot.age / Math.max(0.01, slot.delay), 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(slot.age * 26);
    slot.outer.rotation.z += dt * 1.8;
    slot.inner.rotation.z -= dt * 2.6;
    slot.outer.scale.setScalar(2.9 * (0.55 + 0.45 * k) + pulse * 0.16);
    slot.inner.scale.setScalar(1.9 * (0.5 + 0.5 * k) + pulse * 0.12);
    slot.rim.scale.setScalar(3.15 * (0.6 + 0.4 * k) + pulse * 0.1);
    slot.ringMat.opacity = (0.55 + 0.35 * k) * (0.7 + 0.3 * pulse);
    slot.ringMat2.opacity = (0.45 + 0.3 * k) * (0.65 + 0.35 * pulse);
    slot.torusMat.opacity = 0.5 + 0.35 * pulse;
    slot.locMat.opacity = 0.18 + 0.28 * k * (0.7 + 0.3 * pulse);
    slot.centerMat.opacity = 0.4 + 0.4 * k * (0.6 + 0.4 * pulse);
    slot.centerGlow.scale.setScalar(2.4 + k * 1.8 + pulse * 0.3);
    for (let i = 0; i < slot.hoops.length; i++) {
      const h = slot.hoops[i];
      h.rotation.z += dt * (1.4 + i * 0.4) * (i % 2 === 0 ? 1 : -1);
      const hs = (1.0 + i * 0.18) * (0.7 + 0.3 * pulse) * (0.7 + 0.3 * k);
      h.scale.setScalar(hs);
      slot.hoopMats[i % 2].opacity = 0.35 + 0.35 * pulse;
    }
    if (slot.age >= slot.delay) this._openFromMarker(game);
  }

  _openFromMarker(game) {
    const slot = this.markerSlot;
    if (!slot.active) return;
    const x = slot.x;
    const y = slot.y;
    const z = slot.z;
    const def = slot.def;
    slot.active = false;
    slot.group.visible = false;
    this.markers.length = 0;
    if (!game || !def) return;
    this._spawnVortex(game, _tmp.set(x, y, z), def);
  }

  _spawnVortex(game, pos, def) {
    const world = game.world;
    const [x, z] = this._clampArena(world, pos.x, pos.z);
    const groundY = world && world.groundHeightAt ? world.groundHeightAt(x, z) : 0;
    // The singularity always forms 10 m above the ground at the selected spot.
    const y = groundY + (def.centerHeight ?? 10);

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
    slot.duration = def.vortexDuration ?? 4.4;
    slot.radius = def.vortexRadius ?? 16.5;
    slot.def = def;
    slot.tickAcc = 0;
    slot.fxAcc = 0;
    slot.zapAcc = 0.05;
    slot.lightAcc = 0;
    slot.seed = Math.random() * Math.PI * 2;
    slot.warnT = 0;
    slot.group.position.copy(slot.pos);
    slot.group.visible = true;
    // Initialise the pooled stream particles into a wide spiral disk.
    const coreR = def.coreRadius ?? 3.0;
    for (let i = 0; i < STREAM_COUNT; i++) {
      const st = slot.streamState[i];
      st.angle = Math.random() * Math.PI * 2;
      st.radius = coreR * (1.35 + Math.random() * 2.3);
      st.yOff = (Math.random() - 0.5) * 2.2;
      st.orbit = 1.5 + Math.random() * 1.8;
      st.inward = 0.5 + Math.random() * 1.7;
      st.scale = 0.26 + Math.random() * 0.4;
      slot.streams[i].visible = true;
      slot.streams[i].scale.setScalar(st.scale);
    }
    this.vortices.push(slot);
    this.opened++;
    this._syncVortexVisual(slot, 0);

    if (game.fx) {
      if (game.fx.sonicRing) {
        game.fx.sonicRing(slot.pos, slot.radius * 0.55, 0x9f7dff);
        game.fx.sonicRing(slot.pos, coreR * 1.3, 0x7fe8ff);
      }
      if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(slot.pos, '#b08cff', 3.2, 0.4);
      if (game.fx.impactSparks) game.fx.impactSparks(slot.pos, '#c9b8ff', 2.0);
      if (game.fx.zapBeam) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + slot.seed;
          _tmp2.set(slot.pos.x + Math.cos(a) * coreR * 1.6, slot.pos.y + (Math.random() - 0.5) * 2.4, slot.pos.z + Math.sin(a) * coreR * 1.6);
          game.fx.zapBeam(slot.pos, _tmp2, i % 2 === 0 ? 0x9f7dff : 0x7fe8ff, 0.24);
        }
      }
    }
    this._openFeedback(game, slot);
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

  _openFeedback(game, v) {
    const pos = v.pos;
    if (typeof game._blastFeedback === 'function') {
      game._blastFeedback(pos, {
        radius: Math.max(8, v.radius * 0.7),
        power: 1.45,
        source: 'gravity',
        trauma: 0.42,
        fov: 3.4,
        punch: 0.4,
      });
    } else if (game.player && game.player.addShake) {
      game.player.addShake(0.5);
      if (Number.isFinite(game.fovKick)) game.fovKick = Math.max(game.fovKick, 2.8);
    }
    if (game._rumbleNear) game._rumbleNear(pos, 0.7, 0.45, 150);
    game.screenFlash = Math.max(game.screenFlash || 0, 0.2);
    if (Number.isFinite(game.fovKick)) game.fovKick = Math.max(game.fovKick, 3.0);
  }

  _syncVortexVisual(v, dt) {
    const t = v.age;
    const def = v.def || {};
    const coreR = def.coreRadius ?? 3.0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 9 + v.seed);
    const grow = 1 - Math.pow(1 - Math.min(1, t / 0.28), 3);
    const fade = 1 - Math.pow(clamp(t / Math.max(0.01, v.duration), 0, 1), 4);
    const scale = (0.55 + 0.45 * grow) * (0.93 + pulse * 0.09);
    v.core.scale.setScalar(coreR * scale);
    v.aura.scale.setScalar(coreR * scale * 1.22);
    v.glow.scale.setScalar(coreR * 7.2 * scale * (0.92 + pulse * 0.16));
    v.innerGlow.scale.setScalar(coreR * 3.6 * scale * (0.9 + pulse * 0.24));
    v.glowMat.opacity = (0.58 + pulse * 0.26) * (0.35 + 0.65 * fade);
    v.innerGlowMat.opacity = (0.38 + pulse * 0.3) * (0.35 + 0.65 * fade);
    v.auraMat.opacity = (0.2 + pulse * 0.14) * fade;
    v.coreMat.opacity = 1;

    // 4 accretion rings / arcs at distinct tilts, spinning at different rates.
    const speeds = [1.7, -1.2, 2.3, -1.9];
    const radii = [2.15, 2.85, 3.25, 3.75];
    for (let i = 0; i < v.rings.length; i++) {
      const ring = v.rings[i];
      const rs = coreR * radii[i] * (0.88 + 0.12 * grow) * (1 + 0.05 * Math.sin(t * (3 + i) + i));
      ring.scale.setScalar(rs);
      ring.rotation.z += dt * speeds[i];
      ring.rotation.y += dt * speeds[i] * 0.35;
      v.ringMats[i].opacity = (0.4 + 0.32 * pulse) * fade * (i < 2 ? 1 : 0.9);
    }

    // Spiral particle streams orbit the disk and spiral inward; reset to the rim.
    const minR = coreR * 1.12;
    for (let i = 0; i < STREAM_COUNT; i++) {
      const st = v.streamState[i];
      const sp = v.streams[i];
      st.angle += (st.orbit * (2.2 / Math.max(1, st.radius / coreR)) + 0.4) * dt;
      st.radius -= st.inward * dt * (0.7 + 0.6 * pulse);
      if (st.radius <= minR) {
        st.radius = coreR * (2.6 + Math.random() * 1.2);
        st.yOff = (Math.random() - 0.5) * 2.4;
        st.scale = 0.24 + Math.random() * 0.38;
        st.angle = Math.random() * Math.PI * 2;
      }
      const flat = clamp((st.radius - minR) / (coreR * 2.4), 0, 1);
      const y = st.yOff * flat;
      sp.position.set(Math.cos(st.angle) * st.radius, y, Math.sin(st.angle) * st.radius);
      const ss = st.scale * (0.45 + 0.85 * flat) * (0.8 + 0.35 * fade) * (0.75 + 0.25 * pulse);
      sp.scale.setScalar(ss);
      sp.visible = true;
    }
    for (let i = 0; i < this.streamMats.length; i++) {
      this.streamMats[i].opacity = (0.65 + 0.3 * pulse) * (0.3 + 0.7 * fade);
    }
  }

  _pullEnemy(e, v, dt, world, playing) {
    if (!e || !e.pos) return false;
    if (!Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.pos.z)) return false;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (step <= 0) return false;
    const dx = v.pos.x - e.pos.x;
    const dz = v.pos.z - e.pos.z;
    const horiz = Math.hypot(dx, dz);
    const radius = v.radius || v.def?.vortexRadius || 16.5;
    if (horiz > radius) return false;
    const resist = PULL_RESIST[e.typeId] ?? 1;
    const falloff = 0.35 + 0.65 * Math.max(0, 1 - horiz / radius);
    const airMult = e.ground ? 1 : AIR_PULL_MULT;
    const speed = (v.def?.vortexPullSpeed ?? 14) * resist * falloff * airMult * step;
    const swirl = (v.def?.vortexSwirl ?? 1.9) * resist * falloff * step;

    // Rotate the offset around the well axis (tangential swirl), then pull in.
    let nx = e.pos.x;
    let nz = e.pos.z;
    const directlyBelow = horiz < 1e-4;
    if (!directlyBelow) {
      const ox = -dx;
      const oz = -dz;
      const cs = Math.cos(swirl);
      const sn = Math.sin(swirl);
      let rx = ox * cs - oz * sn;
      let rz = ox * sn + oz * cs;
      const newHoriz = Math.max(0.05, horiz - Math.min(horiz, speed));
      const shrink = newHoriz / horiz;
      rx *= shrink;
      rz *= shrink;
      const wallMinZ = (world ? world.wallMinZ : -624) + 3;
      const wallMaxZ = (world ? world.wallMaxZ : 69) - 3;
      nx = clamp(v.pos.x + rx, -63, 63);
      nz = clamp(v.pos.z + rz, wallMinZ, wallMaxZ);
    }
    const hasWorld = world && typeof world.groundHeightAt === 'function' && typeof world.sphereHit === 'function';
    if (hasWorld) {
      if (e.ground) {
        const gy = world.groundHeightAt(nx, nz);
        const hitR = Math.min(1.0, (e.radius || 0.6) * 0.55);
        if (!directlyBelow && world.sphereHit(_tmp.set(nx, gy + (e.spec?.centerH || 0), nz), hitR)) {
          // Slide on one axis rather than clipping into geometry.
          const moveX = nx - e.pos.x;
          const moveZ = nz - e.pos.z;
          if (!world.sphereHit(_tmp.set(e.pos.x + moveX, gy + (e.spec?.centerH || 0), e.pos.z), hitR)) {
            nx = e.pos.x + moveX;
            nz = e.pos.z;
          } else if (!world.sphereHit(_tmp.set(e.pos.x, gy + (e.spec?.centerH || 0), e.pos.z + moveZ), hitR)) {
            nx = e.pos.x;
            nz = e.pos.z + moveZ;
          } else {
            nx = e.pos.x;
            nz = e.pos.z;
          }
        }
        const gy2 = world.groundHeightAt(nx, nz);
        const baseY = gy2 + (e.spec?.centerH || 0);
        const curY = Math.max(e.pos.y, baseY);
        // Lift ground enemies off the ground toward the singularity's height.
        const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 3.0) * falloff * resist * step);
        let ny = curY + (v.pos.y - curY) * liftK;
        ny = clamp(ny, baseY, v.pos.y + 2.0);
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return false;
        e.pos.set(nx, ny, nz);
      } else {
        const gy = world.groundHeightAt(nx, nz);
        const hitR = Math.min(0.9, (e.radius || 0.6) * 0.4);
        const curY = Math.max(e.pos.y, gy + 0.6);
        const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 3.0) * falloff * resist * step);
        let ny = curY + (v.pos.y - curY) * liftK;
        ny = clamp(ny, gy + 0.4, v.pos.y + 2.0);
        if (!directlyBelow && world.sphereHit(_tmp.set(nx, ny, nz), hitR)) return false;
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return false;
        e.pos.set(nx, ny, nz);
      }
    } else {
      e.pos.x = nx;
      e.pos.z = nz;
      const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 3.0) * falloff * resist * step);
      e.pos.y += (v.pos.y - e.pos.y) * liftK;
    }
    if (e.root) {
      e.root.position.copy(e.pos);
      e.root.rotation.y += swirl * 0.8;
    }
    if (!directlyBelow && playing && e.vel && typeof e.vel.addScaledVector === 'function') {
      // Small inward nudge keeps AI momentum from fighting the pull.
      e.vel.x += (dx / horiz) * speed * 0.25;
      e.vel.z += (dz / horiz) * speed * 0.25;
    }
    return true;
  }

  _pullDeployables(v, dt, game, world) {
    const dep = game.deployables;
    if (!dep || !Array.isArray(dep.list) || !dep.list.length) return;
    const wallMinZ = (world ? world.wallMinZ : -624) + 3;
    const wallMaxZ = (world ? world.wallMaxZ : 69) - 3;
    for (let i = 0; i < dep.list.length; i++) {
      const ent = dep.list[i];
      if (!ent || !ent.alive || !ent.pos) continue;
      if (!Number.isFinite(ent.pos.x) || !Number.isFinite(ent.pos.y) || !Number.isFinite(ent.pos.z)) continue;
      const dx = v.pos.x - ent.pos.x;
      const dz = v.pos.z - ent.pos.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > v.radius || horiz < 1e-3) continue;
      const falloff = 0.35 + 0.65 * Math.max(0, 1 - horiz / v.radius);
      const speed = (v.def?.vortexPullSpeed ?? 14) * 0.55 * falloff * dt;
      const swirl = (v.def?.vortexSwirl ?? 1.9) * 0.7 * falloff * dt;
      const ox = -dx;
      const oz = -dz;
      const cs = Math.cos(swirl);
      const sn = Math.sin(swirl);
      let rx = (ox * cs - oz * sn) * ((horiz - Math.min(horiz, speed)) / horiz);
      let rz = (ox * sn + oz * cs) * ((horiz - Math.min(horiz, speed)) / horiz);
      let nx = clamp(v.pos.x + rx, -63, 63);
      let nz = clamp(v.pos.z + rz, wallMinZ, wallMaxZ);
      const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 3.0) * falloff * 0.7 * dt);
      let ny = ent.pos.y + (v.pos.y - ent.pos.y) * liftK;
      ny = Math.min(ny, v.pos.y + 1.5);
      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) continue;
      ent.pos.set(nx, ny, nz);
      if (ent.kind === 'turret') ent.baseY = Math.max(0, ny - 0.95);
      if (ent.root) {
        if (ent.kind === 'turret') ent.root.position.set(nx, Math.max(0, ny - 0.95), nz);
        else if (ent.kind === 'decoy') ent.root.position.set(nx, Math.max(0, ny - 1.0), nz);
        else ent.root.position.copy(ent.pos);
        ent.root.rotation.y += swirl * 0.7;
      }
      this.pulls++;
    }
  }

  _pullPlayer(v, dt, game, world) {
    const p = game.player;
    if (!p || !p.pos || p.dead) return;
    const dx = v.pos.x - p.pos.x;
    const dz = v.pos.z - p.pos.z;
    const distH = Math.hypot(dx, dz);
    const killR = v.def?.coreKillRadius ?? 3.4;
    if (distH > v.radius) return;
    if (distH <= killR) {
      this.selfKills++;
      if (typeof game.beginDeath === 'function') game.beginDeath('GRAVITY WELL');
      return;
    }
    const falloff = 0.35 + 0.65 * Math.max(0, 1 - distH / v.radius);
    const pullSpeed = (v.def?.vortexPlayerPullSpeed ?? 11) * falloff;
    const swirlRate = (v.def?.vortexPlayerSpin ?? 0.9) * falloff;
    const ang = swirlRate * dt;
    const ox = -dx;
    const oz = -dz;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    let rx = ox * cs - oz * sn;
    let rz = ox * sn + oz * cs;
    const newDist = Math.max(killR * 0.5, distH - Math.min(distH, pullSpeed * dt));
    const k = newDist / distH;
    rx *= k;
    rz *= k;
    const wallMinZ = (world ? world.wallMinZ : -624) + 3;
    const wallMaxZ = (world ? world.wallMaxZ : 69) - 3;
    let nx = clamp(v.pos.x + rx, -63, 63);
    let nz = clamp(v.pos.z + rz, wallMinZ, wallMaxZ);
    // Cover protects: blocks stop the drag (slide on one axis if possible).
    if (world && typeof world.sphereHit === 'function') {
      const bodyY = p.pos.y + 0.95;
      if (world.sphereHit(_tmp.set(nx, bodyY, nz), 0.42)) {
        if (!world.sphereHit(_tmp.set(nx, bodyY, p.pos.z), 0.42)) nz = p.pos.z;
        else if (!world.sphereHit(_tmp.set(p.pos.x, bodyY, nz), 0.42)) nx = p.pos.x;
        else {
          nx = p.pos.x;
          nz = p.pos.z;
        }
      }
    }
    p.pos.x = nx;
    p.pos.z = nz;
    // Tangential velocity kick + inward drag so motion reads as a spin.
    if (p.vel) {
      const inv = 1 / Math.max(0.001, distH);
      const tx = -dz * inv;
      const tz = dx * inv;
      const tangential = swirlRate * distH;
      // Subtle velocity cue only (ground accel dominates); the drag itself is
      // applied to position so sprinting / jetpack can outrun the outer pull.
      p.vel.x += (dx * inv * pullSpeed + tx * tangential) * 0.03;
      p.vel.z += (dz * inv * pullSpeed + tz * tangential) * 0.03;
    }
    this.playerPulls++;
    // Throttled HUD warning while caught in the pull.
    v.warnT = Math.max(0, (v.warnT || 0) - dt);
    if (v.warnT <= 0) {
      v.warnT = 1.15;
      this.warnings++;
      if (game.hud && game.hud.toast) {
        game.hud.toast({
          site: 'GRAVITY WELL — ESCAPE',
          sub: [{ text: 'SPRINT / JETPACK OUT OF THE PULL', hot: true }],
          points: null,
        });
      }
    }
    const finalDist = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
    if (finalDist <= killR && game.state === 'playing') {
      this.selfKills++;
      if (typeof game.beginDeath === 'function') game.beginDeath('GRAVITY WELL');
    }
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
    const radius = def.implodeRadius ?? 12;
    const groundY = game.world.groundHeightAt(pos.x, pos.z);
    const groundPos = _wp.set(pos.x, groundY + 1.0, pos.z);
    const active = game.state === 'playing';
    const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;

    let res = null;
    let enemyRes = { kills: 0 };
    if (active) {
      // Ground-projected block damage so the collapse guts the selected block area.
      res = game.world.applyExplosion(groundPos, radius, (def.implodeBlockDamage ?? 200) * dmgScale, {});
      enemyRes = game.enemies && typeof game.enemies.applyExplosion === 'function'
        ? game.enemies.applyExplosion(pos, radius, (def.implodeEnemyDamage ?? 340) * dmgScale, 1.0)
        : { kills: 0 };
      if (game.deployables && typeof game.deployables.damageArea === 'function') {
        game.deployables.damageArea(groundPos, radius * 0.7, (def.implodeEnemyDamage ?? 340) * 0.35 * dmgScale, { source: 'gravity' });
      }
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

    this.implosions++;
    this.lastImplosion = {
      x: +pos.x.toFixed(2),
      y: +pos.y.toFixed(2),
      z: +pos.z.toFixed(2),
      radius,
      destroyed: res ? res.destroyedCount : 0,
      kills: enemyRes ? enemyRes.kills : 0,
    };

    if (game.fx) {
      if (game.fx.explosion) game.fx.explosion(pos, radius * 1.08, { power: 1.5, heavy: true, source: 'gravity' });
      if (game.fx.sonicRing) {
        game.fx.sonicRing(pos, radius, 0x9f7dff);
        game.fx.sonicRing(pos, radius * 0.62, 0x7fe8ff);
      }
      if (game.fx.impactSparks) game.fx.impactSparks(pos, '#c9b8ff', 2.0);
      if (game.fx.enemyLightPulse) game.fx.enemyLightPulse(pos, '#b08cff', 3.0, 0.36);
      if (game.fx.zapBeam) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.random();
          _tmp2.set(pos.x + Math.cos(a) * radius * (0.5 + Math.random() * 0.4), groundY + 1.4 + Math.random() * 3, pos.z + Math.sin(a) * radius * (0.5 + Math.random() * 0.4));
          game.fx.zapBeam(groundPos, _tmp2, i % 2 === 0 ? 0x9f7dff : 0x7fe8ff, 0.26);
        }
      }
      if (game.fx.smoke && typeof game.fx.smoke.emit === 'function') {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          const rr = radius * (0.25 + Math.random() * 0.45);
          _tmp.set(Math.cos(a) * rr, -Math.random() * 4 + 2, Math.sin(a) * rr);
          game.fx.smoke.emit({
            pos: _tmp2.copy(pos).add(_tmp),
            vel: _tmp.set(Math.cos(a) * 3.2, 1.2 + Math.random() * 2.2, Math.sin(a) * 3.2),
            life: 0.55 + Math.random() * 0.5,
            size0: 0.7,
            size1: 2.8,
            color0: '#d9ccff',
            color1: '#6d6080',
            alpha0: 0.3,
            alpha1: 0,
            gravity: -0.4,
            drag: 1.7,
            sizePow: 0.7,
          });
        }
      }
    }
    const dist = game.camera ? game.camera.position.distanceTo(pos) : 20;
    const audio = game.audio;
    if (audio) {
      if (typeof audio.gravityPulse === 'function') audio.gravityPulse();
      else if (typeof audio.explosion === 'function') audio.explosion(dist, 0.72, 1.1);
    }
    if (typeof game._blastFeedback === 'function') {
      game._blastFeedback(pos, {
        radius,
        power: 1.6,
        source: 'gravity',
        trauma: Math.max(0.55, clamp(1 - dist / 40, 0, 1) * 1.0),
        fov: 4.2,
        punch: 0.7,
      });
    } else {
      if (game.player && game.player.addShake) game.player.addShake(Math.max(0.5, clamp(1 - dist / 34, 0, 1) * 0.85));
      if (Number.isFinite(game.fovKick)) game.fovKick = Math.max(game.fovKick, 2.8);
    }
    if (game._rumbleNear) game._rumbleNear(pos, 0.9, 0.55, 210);
    game.screenFlash = Math.max(game.screenFlash || 0, clamp(1 - dist / 28, 0, 1) * 0.48);
    if (Number.isFinite(game.fovKick)) game.fovKick = Math.max(game.fovKick, 3.2);

    if (active && (def.implodePlayerDamage ?? 18) > 0 && game.player && typeof game.hurtPlayer === 'function') {
      _tmp.set(game.player.pos.x, game.player.pos.y + 1.0, game.player.pos.z);
      // Ground-level collapse: falloff measured horizontally from the well axis.
      const d = Math.hypot(_tmp.x - pos.x, _tmp.z - pos.z);
      const fall = Math.pow(Math.max(0, 1 - d / (radius * 1.05)), 1.25);
      if (fall > 0.02) {
        const selfMult = game.difficultyPreset && Number.isFinite(game.difficultyPreset.selfDamageMult)
          ? game.difficultyPreset.selfDamageMult
          : 1;
        const dmg = (def.implodePlayerDamage ?? 18) * fall * selfMult;
        if (dmg > 0.5) game.hurtPlayer(dmg, groundPos, 2.4 + fall * 3.4, 0.3 + fall * 0.4);
      }
    }
  }

  _updateVortex(v, dt, game) {
    const world = game.world;
    const playing = game.state === 'playing';
    v.age += dt;
    const t = v.age;
    const def = v.def || {};
    const coreR = def.coreRadius ?? 3.0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 9 + v.seed);

    this._syncVortexVisual(v, dt);
    v.group.position.copy(v.pos);

    if (playing) {
      // Radial pull + tangential swirl on enemies, deployables and the player.
      const list = game.enemies ? game.enemies.enemies : null;
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (!e || !e.alive) continue;
          if (this._pullEnemy(e, v, dt, world, playing)) this.pulls++;
        }
      }
      this._pullDeployables(v, dt, game, world);
      this._pullPlayer(v, dt, game, world);
      // Self-kill / death cleared the system and hid the slot.
      if (!v.active || game.state !== 'playing') return;

      // Tick damage with falloff, including resistant elites/bosses.
      v.tickAcc += dt;
      const interval = def.vortexTickInterval ?? 0.35;
      if (v.tickAcc >= interval) {
        const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;
        const steps = Math.min(4, Math.floor(v.tickAcc / interval));
        v.tickAcc %= interval;
        for (let s = 0; s < steps; s++) {
          if (list) {
            for (let i = 0; i < list.length; i++) {
              const e = list[i];
              if (!e || !e.alive) continue;
              const d = Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z);
              if (d > v.radius) continue;
              const fall = 0.5 + 0.5 * Math.max(0, 1 - d / v.radius);
              const dmg = (def.vortexTickDamage ?? 28) * interval * fall * dmgScale;
              const hitPos = e.pos.clone();
              const res = game.enemies.damageEnemy(e, dmg, _zero, hitPos);
              if (res && res.killed && game.hud && game.hud.hitmarker) game.hud.hitmarker(true);
              emitStreak(game.fx, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 1.2, 0, '#d6c8ff', '#5fe6ff', 0.2, 0.3);
            }
          }
          if (game.deployables && Array.isArray(game.deployables.list)) {
            for (let i = 0; i < game.deployables.list.length; i++) {
              const ent = game.deployables.list[i];
              if (!ent || !ent.alive || !ent.pos) continue;
              const d = Math.hypot(ent.pos.x - v.pos.x, ent.pos.z - v.pos.z);
              if (d > v.radius) continue;
              const fall = 0.5 + 0.5 * Math.max(0, 1 - d / v.radius);
              const dmg = (def.vortexDeployableDps ?? 10) * interval * fall * dmgScale;
              if (dmg > 0.1 && typeof ent.takeDamage === 'function') ent.takeDamage(dmg, { source: 'gravity' });
            }
          }
        }
      }
    }

    // Spiral pull streaks + lightning filaments + light pulses (bounded pools).
    v.fxAcc += dt;
    while (v.fxAcc >= 0.055) {
      v.fxAcc -= 0.055;
      const a = Math.random() * Math.PI * 2;
      const rr = coreR * (1.7 + Math.random() * 1.9);
      const sx = v.pos.x + Math.cos(a) * rr;
      const sz = v.pos.z + Math.sin(a) * rr;
      const sy = v.pos.y + (Math.random() - 0.5) * 2.4;
      const tx = -Math.sin(a);
      const tz = Math.cos(a);
      const tang = 6 + Math.random() * 6;
      const inward = (rr - coreR) * 2.2 + 2;
      emitStreak(
        game.fx,
        sx,
        sy,
        sz,
        -Math.cos(a) * inward + tx * tang,
        (v.pos.y - sy) * 1.8,
        -Math.sin(a) * inward + tz * tang,
        Math.random() < 0.5 ? '#d9ccff' : '#8ff4ff',
        '#5fe6ff',
        0.26,
        0.42,
      );
    }
    v.zapAcc += dt;
    if (v.zapAcc >= 0.17) {
      v.zapAcc = 0;
      if (game.fx && game.fx.zapBeam) {
        const a = Math.random() * Math.PI * 2;
        const rr = coreR * (1.3 + Math.random() * 1.5);
        _tmp.set(v.pos.x + Math.cos(a) * rr, v.pos.y + (Math.random() - 0.5) * 2.8, v.pos.z + Math.sin(a) * rr);
        game.fx.zapBeam(v.pos, _tmp, Math.random() < 0.5 ? 0x9f7dff : 0x7fe8ff, 0.18);
      }
    }
    v.lightAcc += dt;
    if (v.lightAcc >= 0.32) {
      v.lightAcc = 0;
      if (game.fx && game.fx.enemyLightPulse) game.fx.enemyLightPulse(v.pos, '#b08cff', 2.0 + pulse * 0.8, 0.26);
    }

    if (v.age >= v.duration) this._implode(v, game);
  }

  update(dt, game) {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    if (this.markerSlot.active && game && game.state === 'playing') this._updateMarker(step, game);
    if (this.markers.length === 0 && this.markerSlot.active === false && this.markerSlot.group.visible) {
      this.markerSlot.group.visible = false;
    }
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      if (!v || !v.active) continue;
      this._updateVortex(v, step, game);
    }
  }

  clear() {
    this.projectiles.length = 0;
    for (const v of this.vortices) {
      v.active = false;
      v.group.visible = false;
      for (let i = 0; i < v.streams.length; i++) v.streams[i].visible = false;
    }
    this.vortices.length = 0;
    this.markers.length = 0;
    const m = this.markerSlot;
    if (m) {
      m.active = false;
      m.group.visible = false;
    }
  }
}
