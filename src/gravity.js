import * as THREE from 'three';
import { ARENA, BLOCK_TYPES, CELL, CHAIN_WINDOW, MAX_CHAIN, WEAPONS } from './config.js';

const clamp = THREE.MathUtils.clamp;
const MAX_VORTICES = Math.max(1, WEAPONS.gravity?.maxVortices ?? 1);
const AIR_PULL_MULT = 1.15; // direct air pull before elite resistance
// Heavy elites/bosses still resist slightly so they read as massive, but the
// singularity drags them in (and shreds them) like everything else.
const PULL_RESIST = {
  giant: 0.78,
  behemoth: 0.78,
  carrier: 0.78,
  magcrane: 0.88,
  // Air pulls multiply by AIR_PULL_MULT, so pre-divide to land on ~0.88.
  vulture: 0.88 / AIR_PULL_MULT,
};
// Root spin/tumble rates (rad/s) applied on top of enemy yaw while caught.
const SPIN_RATE = { heavy: 4.4, light: 6.4 };
const TUMBLE_RATE = { heavy: 2.3, light: 3.1 };
const TUMBLE_AMP = { heavy: 0.78, light: 0.55 };
const STREAM_COUNT = 150;
const MAX_ORBIT_CHUNKS = 40;
const MAX_BLOCKS_PER_VORTEX = 32;
const MAX_BARRELS_PER_VORTEX = 12;
const MAX_CARS_PER_VORTEX = 6;
const SWALLOW_POINTS = { barrel: 25, car: 75, block: 15, deployable: 40 };
const WARP_STYLE_ID = 'gravity-warp-style';
const WARP_OVERLAY_ID = 'gravity-warp-overlay';

const _tmp = new THREE.Vector3();
const _tmp2 = new THREE.Vector3();
const _zero = new THREE.Vector3();
const _wp = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _sel = new THREE.Vector3();
const _orbitQ = new THREE.Quaternion();
const _orbitAxis = new THREE.Vector3();

const BLOCK_CHUNK_COLORS = {
  concrete: 0xb4b9bc,
  brick: 0xb86348,
  wood: 0xb9854d,
  metal: 0xd9612f,
  steel: 0x5fa6d6,
  glass: 0x6aaed0,
};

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
    this.objectPulls = 0;    // cumulative world-object (barrel/car/block) pull ticks
    this.playerPulls = 0;
    this.selfKills = 0;
    this.warnings = 0;
    this.opened = 0;
    this.implosions = 0;
    this.lastImplosion = null;
    this.swallowed = { barrels: 0, cars: 0, blocks: 0, deployables: 0 };
    this.swallowedScore = 0;
    this.lastSwallowed = null;
    this.swallowEvents = 0;
    this.shredded = 0;          // enemies shredded at the event horizon
    this.shreddedBosses = 0;
    this.executed = 0;          // survivors executed by the implosion
    this.executedBosses = 0;
    this.enemySpins = 0;        // enemies that have been caught and spun
    this.maxSpinAngle = 0;      // largest accumulated root spin (rad)
    this.lastShred = null;
    this.spinState = new Map();
    this._spinFrame = 0;

    this.coreGeo = new THREE.SphereGeometry(1, 24, 16);
    this.ringGeo = new THREE.TorusGeometry(1, 0.04, 8, 56);
    this.arcGeo = new THREE.TorusGeometry(1, 0.07, 8, 40, Math.PI * 1.35);
    this.knotGeo = new THREE.TorusKnotGeometry(1, 0.055, 96, 6, 2, 3);
    this.chunkGeo = new THREE.BoxGeometry(1, 1, 1);
    this.chunkMats = {};
    for (const type of Object.keys(BLOCK_CHUNK_COLORS)) {
      const color = BLOCK_CHUNK_COLORS[type];
      this.chunkMats[type] = new THREE.MeshStandardMaterial({
        color,
        roughness: type === 'glass' ? 0.35 : 0.82,
        metalness: type === 'metal' || type === 'steel' ? 0.35 : 0.06,
        emissive: color,
        emissiveIntensity: 0.08,
      });
    }
    this.chunkPool = [];
    for (let i = 0; i < MAX_ORBIT_CHUNKS; i++) {
      const mesh = new THREE.Mesh(this.chunkGeo, this.chunkMats.concrete);
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.chunkBusy = false;
      this.group.add(mesh);
      this.chunkPool.push(mesh);
    }
    this._game = null;
    this._warpOverlay = null;
    this._warpStyle = null;
    if (typeof document !== 'undefined' && document.body) this._createWarpOverlay();

    this.streamMats = [
      new THREE.SpriteMaterial({ map: glowTexture, color: 0xffd89a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      new THREE.SpriteMaterial({ map: glowTexture, color: 0xc39bff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      new THREE.SpriteMaterial({ map: glowTexture, color: 0x8ff4ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
    ];

    for (let i = 0; i < MAX_VORTICES; i++) this.pool.push(this._makeVortexSlot(i));
    this.markerSlot = this._makeMarkerSlot();
  }

  get swallowedBarrels() {
    return this.swallowed.barrels;
  }

  get swallowedCars() {
    return this.swallowed.cars;
  }

  get swallowedBlocks() {
    return this.swallowed.blocks;
  }

  get swallowedDeployables() {
    return this.swallowed.deployables;
  }

  get swallowedTotal() {
    return this.swallowed.barrels + this.swallowed.cars + this.swallowed.blocks + this.swallowed.deployables;
  }

  get orbitingCounts() {
    const out = { barrels: 0, cars: 0, blocks: 0, deployables: 0 };
    for (const v of this.vortices) {
      if (!v || !v.active || !v.orbit) continue;
      out.barrels += v.orbit.barrels.length;
      out.cars += v.orbit.cars.length;
      out.blocks += v.orbit.blocks.length;
      out.deployables += v.orbit.deployables.length;
    }
    return out;
  }

  get orbitingTotal() {
    const c = this.orbitingCounts;
    return c.barrels + c.cars + c.blocks + c.deployables;
  }

  get orbitingBarrels() {
    return this.orbitingCounts.barrels;
  }

  get orbitingCars() {
    return this.orbitingCounts.cars;
  }

  get orbitingBlocks() {
    return this.orbitingCounts.blocks;
  }

  get orbitingDeployables() {
    return this.orbitingCounts.deployables;
  }

  _createWarpOverlay() {
    if (this._warpOverlay) return;
    let style = document.getElementById(WARP_STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = WARP_STYLE_ID;
      style.textContent = `
#${WARP_OVERLAY_ID}{position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;display:none;overflow:hidden;transform:translateZ(0)}
#${WARP_OVERLAY_ID} .gw-swirl{position:absolute;inset:-35%;background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(159,125,255,0) 0deg,rgba(159,125,255,.20) 7deg,rgba(127,232,255,0) 16deg,rgba(255,212,138,.14) 25deg,rgba(60,20,140,0) 38deg,rgba(127,232,255,.12) 50deg,rgba(0,0,0,0) 64deg);animation:gw-spin 2.9s linear infinite;filter:blur(1.5px);mix-blend-mode:screen;transform-origin:50% 50%}
#${WARP_OVERLAY_ID} .gw-halo{position:absolute;inset:-10%;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 22%,rgba(70,35,160,.12) 38%,rgba(127,232,255,.10) 46%,rgba(20,8,60,.26) 63%,rgba(0,0,0,.50) 100%);animation:gw-breathe 1.9s ease-in-out infinite;box-shadow:inset 0 0 170px 46px rgba(90,45,200,.32),inset 0 0 70px 10px rgba(0,0,0,.52)}
#${WARP_OVERLAY_ID} .gw-chroma{position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,60,120,.10),rgba(0,0,0,0) 12%,rgba(0,0,0,0) 88%,rgba(60,180,255,.10)),linear-gradient(0deg,rgba(150,80,255,.08),rgba(0,0,0,0) 16%,rgba(0,0,0,0) 84%,rgba(120,240,255,.08));mix-blend-mode:screen}
@keyframes gw-spin{0%{transform:rotate(0deg) scale(1)}50%{transform:rotate(180deg) scale(1.06)}100%{transform:rotate(360deg) scale(1)}}
@keyframes gw-breathe{0%,100%{opacity:.78}50%{opacity:1}}
`;
      document.head.appendChild(style);
      this._warpStyle = style;
    }
    const el = document.createElement('div');
    el.id = WARP_OVERLAY_ID;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="gw-swirl"></div><div class="gw-halo"></div><div class="gw-chroma"></div>';
    document.body.appendChild(el);
    this._warpOverlay = el;
  }

  _setWarpOverlay(intensity) {
    if (!this._warpOverlay && typeof document !== 'undefined' && document.body) this._createWarpOverlay();
    const el = this._warpOverlay;
    if (!el) return;
    const k = clamp(intensity, 0, 1);
    if (k <= 0.01) {
      el.style.opacity = '0';
      el.style.display = 'none';
      el.dataset.active = '0';
      return;
    }
    el.style.display = 'block';
    el.style.opacity = k.toFixed(3);
    el.dataset.active = '1';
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

    // Accretion disk: 6 warped swirling rings/arcs (cyan / violet / amber / white-cyan).
    const ringMats = [
      additiveMat(0x7fe8ff, 0.72),
      additiveMat(0xb388ff, 0.62),
      additiveMat(0xffd48a, 0.55),
      additiveMat(0xd8fbff, 0.5),
      additiveMat(0x9f7dff, 0.42),
      additiveMat(0x8ff4ff, 0.36),
    ];
    const rings = [];
    for (let i = 0; i < ringMats.length; i++) {
      const ring = new THREE.Mesh(i < 2 || i === 4 ? this.ringGeo : this.arcGeo, ringMats[i]);
      ring.rotation.x = i === 0 ? Math.PI / 2 : 0.62 + i * 0.42;
      ring.rotation.z = i * 0.48;
      ring.rotation.y = i * 0.7;
      group.add(ring);
      rings.push(ring);
    }

    // Bright photon rings hugging the event horizon + wide gravitational-lens halo.
    const photonMats = [additiveMat(0xffffff, 0.9), additiveMat(0xaef8ff, 0.78)];
    const photonRings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(this.ringGeo, photonMats[i]);
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.08 : -0.14);
      ring.rotation.z = i * 0.6;
      group.add(ring);
      photonRings.push(ring);
    }
    const lensMats = [additiveMat(0x8f7dff, 0.2), additiveMat(0x6fe4ff, 0.16)];
    const lensRings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(this.ringGeo, lensMats[i]);
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.22 : -0.26);
      ring.rotation.z = i * 0.9 + 0.3;
      group.add(ring);
      lensRings.push(ring);
    }

    // Helical funnel arms wrapping around the horizon.
    const knotMats = [additiveMat(0xb388ff, 0.44), additiveMat(0x7fe8ff, 0.38)];
    const knots = [];
    for (let i = 0; i < 2; i++) {
      const knot = new THREE.Mesh(this.knotGeo, knotMats[i]);
      knot.rotation.x = 0.5 + i * 0.8;
      knot.rotation.y = i * 1.1;
      group.add(knot);
      knots.push(knot);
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
      photonRings,
      photonMats,
      lensRings,
      lensMats,
      knots,
      knotMats,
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
      acquireAcc: 0,
      seed: 0,
      warnT: 0,
      gulp: 0,
      gulpLightT: 0,
      orbit: null,
      swallowed: { barrels: 0, cars: 0, blocks: 0, deployables: 0 },
      shredded: 0,
      shreddedBosses: 0,
      executed: 0,
      executedBosses: 0,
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

    const locMat = additiveMat(0x9f7dff, 0.34);
    const beamGeo = new THREE.CylinderGeometry(0.09, 0.22, 1, 8, 1, true);
    beamGeo.translate(0, 0.5, 0);
    const beam = new THREE.Mesh(beamGeo, locMat);
    group.add(beam);

    const centerMat = new THREE.SpriteMaterial({ map: this.glowTexture, color: 0xb388ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    const centerGlow = new THREE.Sprite(centerMat);
    group.add(centerGlow);

    // Vertical locator hoops climbing the formation column.
    const hoopMats = [additiveMat(0x7fe8ff, 0.6), additiveMat(0xc39bff, 0.55)];
    const hoops = [];
    for (let i = 0; i < 5; i++) {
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
      height: 18,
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
    this.objectPulls = 0;
    this.playerPulls = 0;
    this.selfKills = 0;
    this.warnings = 0;
    this.opened = 0;
    this.implosions = 0;
    this.lastImplosion = null;
    this.lastTarget = null;
    this.swallowed = { barrels: 0, cars: 0, blocks: 0, deployables: 0 };
    this.swallowedScore = 0;
    this.lastSwallowed = null;
    this.swallowEvents = 0;
    this.shredded = 0;
    this.shreddedBosses = 0;
    this.executed = 0;
    this.executedBosses = 0;
    this.enemySpins = 0;
    this.maxSpinAngle = 0;
    this.lastShred = null;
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
   * Returns { x, y (ground + centerHeight), z, groundY, def } or null if unavailable.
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
    const y = groundY + (def.centerHeight ?? 18);
    return { x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), groundY, def };
  }

  /** Select the aim point and display the holographic formation telegraph. */
  selectTarget(game, def) {
    if (!game || !def || !this.canSelect()) return null;
    this._game = game;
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
    this._game = game;
    const world = game.world;
    const [x, z] = this._clampArena(world, pos.x, pos.z);
    const groundY = world && world.groundHeightAt ? world.groundHeightAt(x, z) : 0;
    // The singularity always forms centerHeight above the ground at the selected spot.
    const y = groundY + (def.centerHeight ?? 18);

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
    slot.duration = def.vortexDuration ?? 5.4;
    slot.radius = def.vortexRadius ?? 22;
    slot.def = def;
    slot.tickAcc = 0;
    slot.fxAcc = 0;
    slot.zapAcc = 0.05;
    slot.lightAcc = 0;
    slot.acquireAcc = 0;
    slot.seed = Math.random() * Math.PI * 2;
    slot.warnT = 0;
    slot.gulp = 0;
    slot.gulpLightT = 0;
    slot.swallowed = { barrels: 0, cars: 0, blocks: 0, deployables: 0 };
    slot.shredded = 0;
    slot.shreddedBosses = 0;
    slot.executed = 0;
    slot.executedBosses = 0;
    slot.orbit = { barrels: [], cars: [], blocks: [], deployables: [], blocksTaken: 0 };
    slot.group.position.copy(slot.pos);
    slot.group.visible = true;
    // Initialise the pooled stream particles into a wide spiral disk.
    const coreR = def.coreRadius ?? 4.0;
    for (let i = 0; i < STREAM_COUNT; i++) {
      const st = slot.streamState[i];
      st.angle = Math.random() * Math.PI * 2;
      st.radius = coreR * (1.25 + Math.random() * 2.6);
      st.yOff = (Math.random() - 0.5) * 2.8;
      st.orbit = 1.5 + Math.random() * 1.8;
      st.inward = 0.55 + Math.random() * 1.8;
      st.scale = 0.26 + Math.random() * 0.42;
      slot.streams[i].visible = true;
      slot.streams[i].scale.setScalar(st.scale);
    }
    this.vortices.push(slot);
    this.opened++;
    this._syncVortexVisual(slot, 0);
    // Pull actual world props (barrels, cars, destructible blocks) into the
    // vortex straight away so the opening reads as a hungry singularity.
    this._acquireWorldObjects(slot, game, true);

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
    const coreR = def.coreRadius ?? 4.0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 9 + v.seed);
    const gulp = clamp(v.gulp || 0, 0, 1.5);
    const grow = 1 - Math.pow(1 - Math.min(1, t / 0.28), 3);
    const fade = 1 - Math.pow(clamp(t / Math.max(0.01, v.duration), 0, 1), 4);
    const scale = (0.55 + 0.45 * grow) * (0.93 + pulse * 0.09 + gulp * 0.07);
    v.core.scale.setScalar(coreR * scale);
    v.aura.scale.setScalar(coreR * scale * 1.22);
    v.glow.scale.setScalar(coreR * 6.8 * scale * (0.92 + pulse * 0.16 + gulp * 0.2));
    v.innerGlow.scale.setScalar(coreR * 3.4 * scale * (0.9 + pulse * 0.24 + gulp * 0.18));
    v.glowMat.opacity = clamp((0.46 + pulse * 0.22 + gulp * 0.12) * (0.35 + 0.65 * fade), 0, 1);
    v.innerGlowMat.opacity = clamp((0.3 + pulse * 0.24) * (0.35 + 0.65 * fade), 0, 1);
    v.auraMat.opacity = clamp((0.16 + pulse * 0.12) * fade, 0, 1);
    v.coreMat.opacity = 1;
    v.core.rotation.y += dt * 1.4;
    v.core.rotation.x += dt * 0.35;

    // 6 warped accretion rings / arcs at distinct tilts, spinning at different rates.
    const speeds = [1.7, -1.2, 2.3, -1.9, 1.35, -2.6];
    const radii = [2.15, 2.85, 3.25, 3.75, 4.35, 5.05];
    for (let i = 0; i < v.rings.length; i++) {
      const ring = v.rings[i];
      const rs = coreR * radii[i] * (0.88 + 0.12 * grow) * (1 + 0.055 * Math.sin(t * (3 + i) + i));
      ring.scale.setScalar(rs);
      ring.rotation.z += dt * speeds[i];
      ring.rotation.y += dt * speeds[i] * 0.35;
      ring.rotation.x += dt * speeds[i] * 0.08;
      v.ringMats[i].opacity = clamp((0.3 + 0.26 * pulse) * fade * (i < 2 ? 1 : 0.8), 0, 1);
    }

    // Bright photon rings hugging the event horizon.
    for (let i = 0; i < v.photonRings.length; i++) {
      const ring = v.photonRings[i];
      const pr = coreR * (i === 0 ? 1.18 : 1.34) * (0.94 + 0.06 * grow) * (1 + 0.035 * Math.sin(t * 11 + i * 2));
      ring.scale.setScalar(pr);
      ring.rotation.z += dt * (i === 0 ? 2.6 : -3.4);
      v.photonMats[i].opacity = clamp((i === 0 ? 0.82 : 0.62) * (0.72 + 0.28 * pulse) * fade, 0, 1);
    }

    // Wide gravitational-lens halo rings (lensed starlight).
    for (let i = 0; i < v.lensRings.length; i++) {
      const ring = v.lensRings[i];
      const lr = coreR * (i === 0 ? 5.8 : 6.8) * (0.9 + 0.1 * grow) * (1 + 0.04 * Math.sin(t * 1.8 + i));
      ring.scale.setScalar(lr);
      ring.rotation.z += dt * (i === 0 ? 0.55 : -0.42);
      ring.rotation.y += dt * 0.22;
      v.lensMats[i].opacity = clamp((0.18 + 0.08 * pulse) * fade, 0, 1);
    }

    // Helical funnel arms spiralling into the core.
    for (let i = 0; i < v.knots.length; i++) {
      const knot = v.knots[i];
      const ks = coreR * (i === 0 ? 2.35 : 1.85) * (0.82 + 0.18 * grow) * (1 + 0.06 * Math.sin(t * 3.2 + i * 1.7));
      knot.scale.setScalar(ks);
      knot.rotation.y += dt * (i === 0 ? 1.6 : -2.1);
      knot.rotation.z += dt * (i === 0 ? 0.7 : -0.55);
      v.knotMats[i].opacity = clamp((i === 0 ? 0.34 : 0.28) * (0.72 + 0.28 * pulse) * fade, 0, 1);
    }

    // Spiral particle streams orbit the disk and spiral inward; reset to the rim.
    const minR = coreR * 1.12;
    for (let i = 0; i < STREAM_COUNT; i++) {
      const st = v.streamState[i];
      const sp = v.streams[i];
      st.angle += (st.orbit * (2.2 / Math.max(1, st.radius / coreR)) + 0.45) * dt;
      st.radius -= st.inward * dt * (0.7 + 0.6 * pulse + gulp * 0.25);
      if (st.radius <= minR) {
        st.radius = coreR * (2.6 + Math.random() * 1.6);
        st.yOff = (Math.random() - 0.5) * 3.0;
        st.scale = 0.24 + Math.random() * 0.4;
        st.angle = Math.random() * Math.PI * 2;
      }
      const flat = clamp((st.radius - minR) / (coreR * 2.4), 0, 1);
      // Helical funnel: streams lift off the equatorial disk as they fall in.
      const helix = Math.sin(st.angle * 2 + t * 2.6 + i * 0.37) * coreR * 0.34 * flat;
      const y = st.yOff * flat + helix;
      sp.position.set(Math.cos(st.angle) * st.radius, y, Math.sin(st.angle) * st.radius);
      const ss = st.scale * (0.45 + 0.85 * flat) * (0.8 + 0.35 * fade) * (0.75 + 0.25 * pulse + gulp * 0.15);
      sp.scale.setScalar(ss);
      sp.visible = true;
    }
    for (let i = 0; i < this.streamMats.length; i++) {
      this.streamMats[i].opacity = (0.5 + 0.25 * pulse) * (0.3 + 0.7 * fade);
    }

    // Screen-space warp overlay: breathing bend/vignette/chromatic edges.
    const warp = clamp(0.28 + 0.5 * grow * fade + 0.16 * pulse * fade + gulp * 0.12, 0, 0.92);
    this._setWarpOverlay(fade > 0.02 ? warp : 0);
  }


  _acquireChunkMesh() {
    for (const m of this.chunkPool) {
      if (!m.userData.chunkBusy) {
        m.userData.chunkBusy = true;
        m.visible = true;
        return m;
      }
    }
    return null;
  }

  _releaseChunkMesh(mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.userData.chunkBusy = false;
  }

  /** Grab nearby world barrels, cars and destructible blocks for the vortex. */
  _acquireWorldObjects(v, game, initial) {
    if (!game || !game.world || !v || !v.active || !v.orbit) return;
    const world = game.world;
    this._acquireBarrels(v, world, initial);
    this._acquireCars(v, world, initial);
    this._acquireBlocks(v, game, initial ? MAX_BLOCKS_PER_VORTEX : 4);
  }

  _acquireBarrels(v, world, initial) {
    const list = world && world.barrels;
    if (!Array.isArray(list) || v.orbit.barrels.length >= MAX_BARRELS_PER_VORTEX) return;
    const cap = initial ? MAX_BARRELS_PER_VORTEX : 2;
    const cands = [];
    for (const b of list) {
      if (!b || b.dead || !b.group) continue;
      if (v.orbit.barrels.some((e) => e.b === b)) continue;
      const dx = b.x - v.pos.x;
      const dz = b.z - v.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > v.radius) continue;
      cands.push([d, b]);
    }
    if (!cands.length) return;
    cands.sort((a, b) => a[0] - b[0]);
    const coreR = v.def?.coreRadius ?? 4.0;
    const n = Math.min(cap, MAX_BARRELS_PER_VORTEX - v.orbit.barrels.length, cands.length);
    for (let i = 0; i < n; i++) {
      const [d, b] = cands[i];
      const orig = {
        x: b.x,
        y: b.y,
        z: b.z,
        rotX: b.group.rotation.x,
        rotY: b.group.rotation.y,
        rotZ: b.group.rotation.z,
        scale: b.group.scale.clone(),
        visible: b.group.visible,
        armed: b.armed,
        fuse: b.fuse,
        fuseTotal: b.fuseTotal,
      };
      // Mark dead while it is held in the vortex so world physics, fuses and
      // barrelHit ignore the original collider; clear() revives it if needed.
      b.dead = true;
      b.armed = false;
      const r0 = Math.max(d, coreR * 0.9);
      v.orbit.barrels.push({
        b,
        orig,
        angle: Math.atan2(b.z - v.pos.z, b.x - v.pos.x),
        radius: r0,
        r0,
        y0: b.y + 0.66 - v.pos.y,
        spin: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.6),
        tumble: (Math.random() - 0.5) * 3.4,
        roll: Math.random() * Math.PI * 2,
        baseScale: orig.scale.x || 1.14,
      });
      this.objectPulls++;
    }
  }

  _acquireCars(v, world, initial) {
    const cars = world && world.cars && world.cars.list;
    if (!Array.isArray(cars) || v.orbit.cars.length >= MAX_CARS_PER_VORTEX) return;
    const cap = initial ? MAX_CARS_PER_VORTEX : 1;
    const cands = [];
    for (const car of cars) {
      if (!car || !car.alive || !car.group || !car.pos || !car.quat) continue;
      if (car.armed) continue;
      if (v.orbit.cars.some((e) => e.car === car)) continue;
      const dx = car.pos.x - v.pos.x;
      const dz = car.pos.z - v.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > v.radius) continue;
      cands.push([d, car]);
    }
    if (!cands.length) return;
    cands.sort((a, b) => a[0] - b[0]);
    const coreR = v.def?.coreRadius ?? 4.0;
    const n = Math.min(cap, MAX_CARS_PER_VORTEX - v.orbit.cars.length, cands.length);
    for (let i = 0; i < n; i++) {
      const [d, car] = cands[i];
      const orig = {
        pos: car.pos.clone(),
        quat: car.quat.clone(),
        scale: car.group.scale.clone(),
        visible: car.group.visible,
        dynamic: car.dynamic,
        settled: car.settled,
        armed: car.armed,
      };
      // Pause car physics while the vortex owns the transform; carHit ignores
      // the car once alive=false at swallow time.
      car.dynamic = false;
      car.settled = true;
      car.armed = false;
      const r0 = Math.max(d, coreR * 1.35);
      v.orbit.cars.push({
        car,
        orig,
        angle: Math.atan2(car.pos.z - v.pos.z, car.pos.x - v.pos.x),
        radius: r0,
        r0,
        y0: car.pos.y - v.pos.y,
        spin: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 1.4),
        tumble: (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.3),
        roll: Math.random() * Math.PI * 2,
        baseScale: 1,
      });
      this.objectPulls++;
    }
  }

  _acquireBlocks(v, game, limit) {
    const world = game && game.world;
    if (!world || !world.blocks || typeof world.blocks.values !== 'function') return;
    const taken = v.orbit.blocksTaken || 0;
    if (taken >= MAX_BLOCKS_PER_VORTEX) return;
    const groundY = world.groundHeightAt ? world.groundHeightAt(v.pos.x, v.pos.z) : 0;
    const minY = groundY - 1.5;
    const maxY = v.pos.y + 8;
    const coreR = v.def?.coreRadius ?? 4.0;
    const cands = [];
    for (const b of world.blocks.values()) {
      if (!b || !b.pos) continue;
      if (b.pos.y < minY || b.pos.y > maxY) continue;
      const dx = b.pos.x - v.pos.x;
      const dz = b.pos.z - v.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > v.radius) continue;
      cands.push([d, b]);
    }
    if (!cands.length) return;
    cands.sort((a, b) => a[0] - b[0]);
    const maxTake = Math.min(limit, MAX_BLOCKS_PER_VORTEX - taken, cands.length);
    let removed = 0;
    for (let i = 0; i < cands.length && removed < maxTake; i++) {
      const [d, b] = cands[i];
      if (world.blocks.get(b.key) !== b) continue; // never double-remove
      const mesh = this._acquireChunkMesh();
      if (!mesh) break;
      world.blocks.delete(b.key);
      if (typeof world._onBlockRemoved === 'function') world._onBlockRemoved(b.key, b);
      if (typeof world._removeBlockVisual === 'function') world._removeBlockVisual(b);
      mesh.material = this.chunkMats[b.type] || this.chunkMats.concrete;
      mesh.visible = true;
      mesh.position.copy(b.pos);
      const baseScale = CELL * 0.86 * (0.78 + Math.random() * 0.24);
      mesh.scale.setScalar(baseScale);
      const r0 = Math.max(d, coreR * 1.25);
      v.orbit.blocks.push({
        mesh,
        key: b.key,
        type: b.type,
        score: Number.isFinite(b.score) ? b.score : SWALLOW_POINTS.block,
        angle: Math.atan2(b.pos.z - v.pos.z, b.pos.x - v.pos.x),
        radius: r0,
        r0,
        y0: b.pos.y - v.pos.y,
        baseScale,
        spinA: (Math.random() - 0.5) * 4.2,
        spinB: (Math.random() - 0.5) * 4.6,
        spinC: (Math.random() - 0.5) * 4.2,
        roll: Math.random() * Math.PI * 2,
      });
      removed++;
    }
    if (removed > 0) {
      let fallen = 0;
      if (typeof world._enforceIntegrity === 'function') {
        const fell = world._enforceIntegrity(_wp.set(v.pos.x, groundY + 1.0, v.pos.z));
        fallen = Array.isArray(fell) ? fell.length : 0;
      }
      if (Number.isFinite(world.destroyedTotal)) world.destroyedTotal += removed + fallen;
      v.orbit.blocksTaken = taken + removed;
      this.objectPulls += removed;
    }
  }

  _awardSwallow(game, points) {
    const pts = Math.max(0, Math.round(Number.isFinite(points) ? points : 0));
    if (pts <= 0) return;
    if (game && typeof game.score === 'number' && Number.isFinite(game.score)) game.score += pts;
    this.swallowedScore += pts;
  }

  _recordSwallow(v, kind, pos) {
    v.swallowed[kind]++;
    this.swallowed[kind]++;
    this.swallowEvents++;
    this.lastSwallowed = {
      kind,
      x: +(pos ? pos.x : v.pos.x).toFixed(2),
      y: +(pos ? pos.y : v.pos.y).toFixed(2),
      z: +(pos ? pos.z : v.pos.z).toFixed(2),
      at: +v.age.toFixed(2),
    };
  }

  _gulpFx(game, v, px, py, pz, colorCss, power = 1) {
    v.gulp = Math.min(1.5, (v.gulp || 0) + 0.4 * power);
    const fx = game && game.fx;
    if (!fx) return;
    if (fx.impactSparks) fx.impactSparks(_tmp.set(px, py, pz), colorCss, 0.8 * power);
    if (fx.smoke && typeof fx.smoke.emit === 'function') {
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        fx.smoke.emit({
          pos: _tmp2.set(px + Math.cos(a) * 0.4, py, pz + Math.sin(a) * 0.4),
          vel: _tmp.set(-Math.cos(a) * 2.2, 0.8 + Math.random() * 1.2, -Math.sin(a) * 2.2),
          life: 0.35 + Math.random() * 0.25,
          size0: 0.4 * power,
          size1: 1.6 * power,
          color0: colorCss,
          color1: '#5d4a8a',
          alpha0: 0.32,
          alpha1: 0,
          gravity: -0.5,
          drag: 1.8,
          sizePow: 0.7,
        });
      }
    }
    // Inward streaks stretch toward the core to sell the swallow.
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 1.0 + Math.random() * 2.2;
      const sx = px + Math.cos(a) * rr;
      const sy = py + (Math.random() - 0.5) * 1.6;
      const sz = pz + Math.sin(a) * rr;
      const dx = v.pos.x - sx;
      const dy = v.pos.y - sy;
      const dz = v.pos.z - sz;
      emitStreak(fx, sx, sy, sz, dx * 2.4, dy * 2.4, dz * 2.4, colorCss, '#5fe6ff', 0.3 * power, 0.34);
    }
    v.gulpLightT = Math.max(0, v.gulpLightT || 0);
    if (fx.enemyLightPulse && v.gulpLightT <= 0) {
      v.gulpLightT = 0.14;
      fx.enemyLightPulse(_tmp.set(v.pos.x, v.pos.y, v.pos.z), '#b08cff', 1.4 + power * 0.6, 0.15);
    }
  }

  _swallowBarrel(v, e, game) {
    const b = e.b;
    const world = game && game.world;
    if (b) {
      if (world && Array.isArray(world.barrels)) {
        const idx = world.barrels.indexOf(b);
        if (idx >= 0) world.barrels.splice(idx, 1);
      }
      if (world && typeof world.killBarrel === 'function') world.killBarrel(b);
      // killBarrel() early-returns for already-dead barrels (captured barrels
      // are marked dead while orbiting), so force the hidden state here too.
      b.dead = true;
      b.armed = false;
      if (b.group) b.group.visible = false;
    }
    this._recordSwallow(v, 'barrels', b ? b.group?.position : null);
    this._awardSwallow(game, SWALLOW_POINTS.barrel);
    this._gulpFx(game, v, b ? b.group.position.x : v.pos.x, b ? b.group.position.y : v.pos.y, b ? b.group.position.z : v.pos.z, '#ffb066', 0.95);
  }

  _swallowCar(v, e, game) {
    const car = e.car;
    const world = game && game.world;
    if (car) {
      if (world && world.cars && typeof world.cars.kill === 'function') world.cars.kill(car);
      car.alive = false;
      car.armed = false;
      car.dynamic = false;
      if (car.group) {
        car.group.visible = false;
        car.group.scale.set(1, 1, 1);
      }
    }
    this._recordSwallow(v, 'cars', car ? car.pos : null);
    this._awardSwallow(game, SWALLOW_POINTS.car);
    if (car) this._gulpFx(game, v, car.pos.x, car.pos.y, car.pos.z, '#ffd28a', 1.35);
    else this._gulpFx(game, v, v.pos.x, v.pos.y, v.pos.z, '#ffd28a', 1.35);
  }

  _swallowBlock(v, e, game) {
    const mesh = e.mesh;
    const px = mesh ? mesh.position.x : v.pos.x;
    const py = mesh ? mesh.position.y : v.pos.y;
    const pz = mesh ? mesh.position.z : v.pos.z;
    this._releaseChunkMesh(mesh);
    this._recordSwallow(v, 'blocks', _tmp.set(px, py, pz));
    this._awardSwallow(game, Math.max(SWALLOW_POINTS.block, e.score || 0));
    this._gulpFx(game, v, px, py, pz, '#c9b8ff', 0.72);
  }

  _swallowDeployable(v, e, game) {
    const ent = e.ent;
    if (!ent || !ent.alive) return;
    const pos = ent.pos ? ent.pos.clone() : null;
    if (typeof ent.takeDamage === 'function') {
      ent.takeDamage(Math.max(1, ent.hp || 0) + 1000, { source: 'gravity', cause: 'gravity', pos });
    }
    if (ent.alive) {
      ent.alive = false;
      if (ent.root) ent.root.visible = false;
    }
    this._recordSwallow(v, 'deployables', pos);
    this._awardSwallow(game, SWALLOW_POINTS.deployable);
    if (pos) this._gulpFx(game, v, pos.x, pos.y, pos.z, '#8ff4ff', 1.1);
    else this._gulpFx(game, v, v.pos.x, v.pos.y, v.pos.z, '#8ff4ff', 1.1);
  }

  _swallowRemainingOrbits(v, game) {
    if (!v || !v.orbit) return;
    const o = v.orbit;
    while (o.barrels.length) this._swallowBarrel(v, o.barrels.pop(), game);
    while (o.cars.length) this._swallowCar(v, o.cars.pop(), game);
    while (o.blocks.length) this._swallowBlock(v, o.blocks.pop(), game);
    while (o.deployables.length) this._swallowDeployable(v, o.deployables.pop(), game);
  }

  /** Return surviving deployables to solid ground (never leave them floating). */
  _groundDeployable(ent, world, orig) {
    if (!ent || !ent.alive || !ent.pos) return;
    const x = ent.pos.x;
    const z = ent.pos.z;
    let gy = world && typeof world.groundHeightAt === 'function' ? world.groundHeightAt(x, z) : NaN;
    if (!Number.isFinite(gy) || gy < -0.45) {
      gy = orig && Number.isFinite(orig.groundY) ? orig.groundY : (orig && Number.isFinite(orig.pos.y) ? orig.pos.y - 1.0 : 0);
    }
    const isDrone = ent.kind === 'drone';
    const off = isDrone ? 1.2 : ent.kind === 'turret' ? 0.95 : 1.0;
    const y = gy + (isDrone ? 1.2 : off);
    ent.pos.set(x, y, z);
    if (ent.kind === 'turret' || ent.kind === 'decoy') ent.baseY = gy;
    else if (ent.kind === 'drone') ent.baseY = gy;
    if (ent.root) {
      ent.root.position.set(x, isDrone ? y : gy, z);
      if (orig && Number.isFinite(orig.rotY)) ent.root.rotation.y = orig.rotY;
      ent.root.scale.set(1, 1, 1);
      ent.root.visible = true;
    }
    if (isDrone && ent.vel && typeof ent.vel.set === 'function') ent.vel.set(0, 0, 0);
  }

  /** Restore un-swallowed props on clear/interrupt (blocks are already gone). */
  _restoreOrbits(v, game) {
    if (!v || !v.orbit) return;
    const world = game && game.world;
    const o = v.orbit;
    for (const e of o.barrels) {
      const b = e.b;
      if (!b || !b.group) continue;
      const loaded = !world || !world.chunks || !world.chunks.has || world.chunks.has(b.chunk);
      if (!loaded) {
        b.dead = true;
        b.group.visible = false;
        continue;
      }
      b.x = e.orig.x;
      b.y = e.orig.y;
      b.z = e.orig.z;
      b.dead = false;
      b.armed = e.orig.armed;
      b.fuse = e.orig.fuse;
      b.fuseTotal = e.orig.fuseTotal;
      b.group.position.set(e.orig.x, e.orig.y, e.orig.z);
      b.group.rotation.set(e.orig.rotX, e.orig.rotY, e.orig.rotZ);
      b.group.scale.copy(e.orig.scale);
      b.group.visible = e.orig.visible;
      if (world && world.dynamicGroup && b.group.parent !== world.dynamicGroup) world.dynamicGroup.add(b.group);
    }
    for (const e of o.cars) {
      const car = e.car;
      if (!car || !car.alive) continue;
      const stillLoaded = !world || !world.cars || !Array.isArray(world.cars.list) || world.cars.list.includes(car);
      if (!stillLoaded) {
        // Chunk unloaded / run reset removed the car from the simulation.
        car.alive = false;
        car.dynamic = false;
        if (car.group) car.group.visible = false;
        continue;
      }
      car.pos.copy(e.orig.pos);
      car.quat.copy(e.orig.quat);
      car.dynamic = e.orig.dynamic;
      car.settled = e.orig.settled;
      car.armed = e.orig.armed;
      if (car.group) {
        car.group.position.copy(e.orig.pos);
        car.group.quaternion.copy(e.orig.quat);
        car.group.scale.copy(e.orig.scale);
        car.group.visible = e.orig.visible;
      }
    }
    for (const e of o.deployables) {
      const ent = e.ent;
      if (!ent || !ent.alive) continue;
      if (e.orig && world) {
        // First try to give back the original footing if it is still valid.
        e.orig.groundY = world.groundHeightAt(e.orig.pos.x, e.orig.pos.z);
      }
      this._groundDeployable(ent, world, e.orig);
    }
    while (o.blocks.length) {
      const e = o.blocks.pop();
      this._releaseChunkMesh(e.mesh);
    }
    o.barrels.length = 0;
    o.cars.length = 0;
    o.deployables.length = 0;
  }

  _updateOrbits(v, dt, game) {
    if (!v || !v.orbit) return;
    const def = v.def || {};
    const coreR = def.coreRadius ?? 4.0;
    const radius = v.radius || def.vortexRadius || 22;
    const pull = (def.vortexPullSpeed ?? 18) * 0.72;
    const swirl = def.vortexSwirl ?? 2.4;
    const swallowR = coreR * 0.55;
    const t = v.age;
    const o = v.orbit;

    for (let i = o.barrels.length - 1; i >= 0; i--) {
      const e = o.barrels[i];
      const falloff = 0.35 + 0.65 * Math.max(0, 1 - e.radius / radius);
      e.radius = Math.max(0, e.radius - pull * falloff * dt);
      e.angle += swirl * (0.55 + 0.95 * (1 - clamp(e.radius / radius, 0, 1))) * dt;
      if (e.radius <= swallowR) {
        o.barrels.splice(i, 1);
        this._swallowBarrel(v, e, game);
        continue;
      }
      const k = clamp(e.radius / Math.max(0.001, e.r0), 0, 1);
      const yOff = e.y0 * Math.pow(k, 0.62) + Math.sin(e.angle * 2.3 + t * 3.1 + e.roll) * 0.55 * k;
      const px = v.pos.x + Math.cos(e.angle) * e.radius;
      const pz = v.pos.z + Math.sin(e.angle) * e.radius;
      const py = v.pos.y + yOff;
      const stretch = (1 - k) * 0.45;
      const sc = e.baseScale * (1 + stretch * 0.3);
      const g = e.b.group;
      g.position.set(px, py - 0.66 * sc, pz);
      g.rotation.y += e.spin * dt;
      g.rotation.x += e.tumble * dt;
      g.rotation.z += e.spin * 0.35 * dt;
      g.scale.set(sc * (1 + stretch * 0.28), sc * (1 - stretch * 0.28), sc * (1 + stretch * 0.28));
      if ((i & 3) === 0) this.objectPulls++;
    }

    for (let i = o.cars.length - 1; i >= 0; i--) {
      const e = o.cars[i];
      const car = e.car;
      if (!car || !car.alive) {
        o.cars.splice(i, 1);
        continue;
      }
      const falloff = 0.35 + 0.65 * Math.max(0, 1 - e.radius / radius);
      e.radius = Math.max(0, e.radius - pull * 0.9 * falloff * dt);
      e.angle += swirl * (0.45 + 0.8 * (1 - clamp(e.radius / radius, 0, 1))) * dt;
      if (e.radius <= swallowR) {
        o.cars.splice(i, 1);
        this._swallowCar(v, e, game);
        continue;
      }
      const k = clamp(e.radius / Math.max(0.001, e.r0), 0, 1);
      const yOff = e.y0 * Math.pow(k, 0.58) + Math.sin(e.angle * 1.7 + t * 2.4 + e.roll) * 0.9 * k;
      const px = v.pos.x + Math.cos(e.angle) * e.radius;
      const pz = v.pos.z + Math.sin(e.angle) * e.radius;
      const py = v.pos.y + yOff;
      const stretch = (1 - k) * 0.5;
      const sc = e.baseScale * (1 + stretch * 0.22);
      _orbitQ.setFromAxisAngle(_orbitAxis.set(0, 1, 0), e.spin * dt);
      car.quat.premultiply(_orbitQ);
      _orbitQ.setFromAxisAngle(_orbitAxis.set(1, 0, 0.4).normalize(), e.tumble * dt);
      car.quat.premultiply(_orbitQ);
      car.pos.set(px, py, pz);
      car.group.position.set(px, py, pz);
      car.group.quaternion.copy(car.quat);
      car.group.scale.set(sc * (1 + stretch * 0.24), sc * (1 - stretch * 0.3), sc * (1 + stretch * 0.24));
      if ((i & 1) === 0) this.objectPulls++;
    }

    for (let i = o.blocks.length - 1; i >= 0; i--) {
      const e = o.blocks[i];
      const falloff = 0.35 + 0.65 * Math.max(0, 1 - e.radius / radius);
      e.radius = Math.max(0, e.radius - pull * falloff * dt);
      e.angle += swirl * (0.6 + 1.0 * (1 - clamp(e.radius / radius, 0, 1))) * dt;
      if (e.radius <= swallowR) {
        o.blocks.splice(i, 1);
        this._swallowBlock(v, e, game);
        continue;
      }
      const k = clamp(e.radius / Math.max(0.001, e.r0), 0, 1);
      const yOff = e.y0 * Math.pow(k, 0.58) + Math.sin(e.angle * 2.1 + t * 3.6 + e.roll) * 0.8 * k;
      const px = v.pos.x + Math.cos(e.angle) * e.radius;
      const pz = v.pos.z + Math.sin(e.angle) * e.radius;
      const py = v.pos.y + yOff;
      const stretch = (1 - k) * 0.62;
      const s = e.baseScale * (1 + stretch * 0.24);
      const m = e.mesh;
      m.position.set(px, py, pz);
      m.rotation.x += e.spinA * dt;
      m.rotation.y += e.spinB * dt;
      m.rotation.z += e.spinC * dt;
      m.scale.set(s * (1 + stretch * 0.42), s * (1 - stretch * 0.3), s * (1 + stretch * 0.24));
      if ((i & 3) === 0) this.objectPulls++;
    }
  }

  _releaseEnemySpin(e) {
    if (!e) return;
    const st = this.spinState.get(e);
    if (!st) return;
    this.spinState.delete(e);
    if (!e.root) return;
    e.root.rotation.x = st.origX;
    e.root.rotation.z = st.origZ;
    e.root.rotation.y = Number.isFinite(e.yaw) ? e.yaw : 0;
  }

  _releaseAllSpins() {
    for (const [e, st] of this.spinState) {
      if (!e || !e.root) continue;
      e.root.rotation.x = st.origX;
      e.root.rotation.z = st.origZ;
      e.root.rotation.y = Number.isFinite(e.yaw) ? e.yaw : 0;
    }
    this.spinState.clear();
  }

  /** Restore away-from-vortex enemies once they are no longer being caught. */
  _cleanupSpins() {
    for (const [e, st] of this.spinState) {
      if (e && e.alive && st.frame === this._spinFrame) continue;
      this.spinState.delete(e);
      if (e && e.root) {
        e.root.rotation.x = st.origX;
        e.root.rotation.z = st.origZ;
        e.root.rotation.y = Number.isFinite(e.yaw) ? e.yaw : 0;
      }
    }
  }

  /** Accumulate visible spin/tumble on the enemy root (AI yaw is preserved). */
  _applyCaughtSpin(e, dt, falloff, heavy) {
    if (!e || !e.root) return null;
    let st = this.spinState.get(e);
    if (!st) {
      const seed = Number.isFinite(e.id) ? e.id : this.enemySpins + 1;
      const key = heavy ? 'heavy' : 'light';
      st = {
        spin: 0,
        tumble: Math.random() * Math.PI * 2,
        dir: seed % 2 === 0 ? 1 : -1,
        rate: SPIN_RATE[key] * (heavy ? 0.72 + 0.28 * falloff : 0.55 + 0.45 * falloff),
        tumbleRate: TUMBLE_RATE[key],
        amp: TUMBLE_AMP[key],
        origX: e.root.rotation.x || 0,
        origZ: e.root.rotation.z || 0,
        frame: this._spinFrame,
      };
      this.spinState.set(e, st);
      this.enemySpins++;
    }
    st.frame = this._spinFrame;
    st.spin += st.dir * st.rate * dt;
    st.tumble += st.tumbleRate * dt;
    const absSpin = Math.abs(st.spin);
    if (absSpin > this.maxSpinAngle) this.maxSpinAngle = absSpin;
    e.root.position.copy(e.pos);
    e.root.rotation.y = (Number.isFinite(e.yaw) ? e.yaw : 0) + st.spin;
    e.root.rotation.x = st.origX + Math.sin(st.tumble) * st.amp;
    e.root.rotation.z = st.origZ + Math.cos(st.tumble * 0.83 + 1.1) * st.amp * 0.85;
    return st;
  }

  /**
   * Event-horizon / implosion kill: a single lethal damageEnemy call so normal
   * kill score, drops, bossKills and death cascades run exactly once.
   */
  _shredEnemy(v, e, game, cause = 'core') {
    if (!v || !e || !e.alive || !e.pos) return false;
    const enemies = game && game.enemies;
    if (!enemies || typeof enemies.damageEnemy !== 'function') return false;
    const isBoss = !!(e.boss || (e.spec && (e.spec.boss || e.spec.giant || e.spec.behemoth || e.spec.carrier)));
    const pos = e.pos.clone();
    this._releaseEnemySpin(e);
    const maxHp = Number.isFinite(e.maxHp) ? Math.max(0, e.maxHp) : Math.max(0, e.spec?.hp || 0);
    const lethal = Math.max(0, e.hp || 0) + maxHp * 2 + 9999;
    const res = enemies.damageEnemy(e, lethal, _zero, pos);
    if (!res || !res.killed || e.alive) return false;
    if (cause === 'implosion') {
      this.executed++;
      if (isBoss) {
        this.executedBosses++;
        v.executedBosses = (v.executedBosses || 0) + 1;
      }
      v.executed = (v.executed || 0) + 1;
    } else {
      this.shredded++;
      if (isBoss) {
        this.shreddedBosses++;
        v.shreddedBosses = (v.shreddedBosses || 0) + 1;
      }
      v.shredded = (v.shredded || 0) + 1;
    }
    this.lastShred = {
      type: e.typeId,
      boss: isBoss,
      cause,
      x: +pos.x.toFixed(2),
      y: +pos.y.toFixed(2),
      z: +pos.z.toFixed(2),
      at: +v.age.toFixed(2),
    };
    this._shredFx(game, v, e, pos, isBoss);
    if (game.hud && game.hud.hitmarker) game.hud.hitmarker(true);
    return true;
  }

  /** Bounded shred FX: lightning arcs, spiral streaks, sparks and smoke. */
  _shredFx(game, v, e, pos, boss) {
    const fx = game && game.fx;
    if (!fx) return;
    const heavy = !!boss || (e && (e.radius || 0) >= 1.5);
    if (fx.zapBeam) {
      const arcs = heavy ? 4 : 2;
      for (let i = 0; i < arcs; i++) {
        _tmp2.set(pos.x + (Math.random() - 0.5) * 1.8, pos.y + (Math.random() - 0.5) * 1.8, pos.z + (Math.random() - 0.5) * 1.8);
        fx.zapBeam(v.pos, _tmp2, i % 2 === 0 ? 0x9f7dff : 0x7fe8ff, heavy ? 0.26 : 0.18);
      }
    }
    if (fx.impactSparks) fx.impactSparks(pos, heavy ? '#ffb066' : '#d6c8ff', heavy ? 2.0 : 1.1);
    const streaks = heavy ? 12 : 6;
    for (let i = 0; i < streaks; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = heavy ? 1.4 + Math.random() * 2.2 : 0.7 + Math.random() * 1.3;
      const sx = pos.x + Math.cos(a) * r;
      const sy = pos.y + (Math.random() - 0.5) * (heavy ? 2.4 : 1.2);
      const sz = pos.z + Math.sin(a) * r;
      emitStreak(
        fx,
        sx,
        sy,
        sz,
        (v.pos.x - sx) * 2.6 - Math.sin(a) * 7,
        (v.pos.y - sy) * 2.2,
        (v.pos.z - sz) * 2.6 + Math.cos(a) * 7,
        i % 2 === 0 ? '#e6d6ff' : '#8ff4ff',
        '#5fe6ff',
        heavy ? 0.34 : 0.24,
        heavy ? 0.42 : 0.32,
      );
    }
    if (fx.smoke && typeof fx.smoke.emit === 'function') {
      const puffs = heavy ? 4 : 2;
      for (let i = 0; i < puffs; i++) {
        const a = Math.random() * Math.PI * 2;
        fx.smoke.emit({
          pos: _tmp2.set(pos.x + Math.cos(a) * 0.5, pos.y, pos.z + Math.sin(a) * 0.5),
          vel: _tmp.set(Math.cos(a) * 2.4, 1.0 + Math.random() * 1.4, Math.sin(a) * 2.4),
          life: 0.36 + Math.random() * 0.3,
          size0: heavy ? 0.9 : 0.55,
          size1: heavy ? 2.8 : 1.7,
          color0: heavy ? '#ffcf9a' : '#d9ccff',
          color1: '#4a3d66',
          alpha0: 0.34,
          alpha1: 0,
          gravity: -0.5,
          drag: 1.7,
          sizePow: 0.7,
        });
      }
    }
    v.gulp = Math.min(1.5, (v.gulp || 0) + (heavy ? 0.7 : 0.4));
    if (fx.enemyLightPulse) fx.enemyLightPulse(v.pos, '#b08cff', heavy ? 2.8 : 1.8, heavy ? 0.26 : 0.18);
  }

  _pullEnemy(e, v, dt, world, playing) {
    if (!e || !e.pos) return false;
    if (!Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.pos.z)) return false;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (step <= 0) return false;
    const dx = v.pos.x - e.pos.x;
    const dz = v.pos.z - e.pos.z;
    const horiz = Math.hypot(dx, dz);
    const radius = v.radius || v.def?.vortexRadius || 22;
    if (horiz > radius) return false;
    const resist = PULL_RESIST[e.typeId] ?? 1;
    const heavy = resist < 1;
    const falloff = 0.35 + 0.65 * Math.max(0, 1 - horiz / radius);
    const airMult = e.ground ? 1 : AIR_PULL_MULT;
    const speed = (v.def?.vortexPullSpeed ?? 18) * resist * falloff * airMult * step;
    const swirl = (v.def?.vortexSwirl ?? 2.4) * resist * falloff * step;
    // Bosses ignore building collision while pulled (never stall outside the
    // horizon); other enemies stop colliding once inside the inner half.
    const skipBlock = heavy || horiz <= radius * 0.45;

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
        if (!skipBlock && !directlyBelow && world.sphereHit(_tmp.set(nx, gy + (e.spec?.centerH || 0), nz), hitR)) {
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
        const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 4.0) * falloff * resist * step);
        let ny = curY + (v.pos.y - curY) * liftK;
        ny = clamp(ny, baseY, v.pos.y + 2.0);
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return false;
        e.pos.set(nx, ny, nz);
      } else {
        const gy = world.groundHeightAt(nx, nz);
        const hitR = Math.min(0.9, (e.radius || 0.6) * 0.4);
        const curY = Math.max(e.pos.y, gy + 0.6);
        const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 4.0) * falloff * resist * step);
        let ny = curY + (v.pos.y - curY) * liftK;
        ny = clamp(ny, gy + 0.4, v.pos.y + 2.0);
        if (!skipBlock && !directlyBelow && world.sphereHit(_tmp.set(nx, ny, nz), hitR)) return false;
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return false;
        e.pos.set(nx, ny, nz);
      }
    } else {
      e.pos.x = nx;
      e.pos.z = nz;
      const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 4.0) * falloff * resist * step);
      e.pos.y += (v.pos.y - e.pos.y) * liftK;
    }
    if (e.root) {
      e.root.position.copy(e.pos);
      this._applyCaughtSpin(e, step, falloff, heavy);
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
    const coreR = v.def?.coreRadius ?? 4.0;
    const swallowR = coreR * 0.55;
    for (let i = dep.list.length - 1; i >= 0; i--) {
      const ent = dep.list[i];
      if (!ent || !ent.alive || !ent.pos) continue;
      if (!Number.isFinite(ent.pos.x) || !Number.isFinite(ent.pos.y) || !Number.isFinite(ent.pos.z)) continue;
      const dx = v.pos.x - ent.pos.x;
      const dz = v.pos.z - ent.pos.z;
      let horiz = Math.hypot(dx, dz);
      if (horiz > v.radius) continue;
      if (!v.orbit) v.orbit = { barrels: [], cars: [], blocks: [], deployables: [], blocksTaken: 0 };
      let entry = v.orbit.deployables.find((e) => e.ent === ent);
      if (!entry) {
        entry = {
          ent,
          orig: {
            pos: ent.pos.clone(),
            baseY: ent.baseY,
            rootPos: ent.root ? ent.root.position.clone() : null,
            rotY: ent.root ? ent.root.rotation.y : 0,
            scale: ent.root ? ent.root.scale.clone() : null,
            groundY: world && typeof world.groundHeightAt === 'function' ? world.groundHeightAt(ent.pos.x, ent.pos.z) : 0,
          },
        };
        v.orbit.deployables.push(entry);
      }
      // Reaching the event horizon swallows the deployable outright.
      if (horiz <= swallowR) {
        const idx = v.orbit.deployables.indexOf(entry);
        if (idx >= 0) v.orbit.deployables.splice(idx, 1);
        this._swallowDeployable(v, entry, game);
        continue;
      }
      const falloff = 0.35 + 0.65 * Math.max(0, 1 - horiz / v.radius);
      const speed = (v.def?.vortexPullSpeed ?? 18) * 0.55 * falloff * dt;
      const swirl = (v.def?.vortexSwirl ?? 2.4) * 0.7 * falloff * dt;
      const ox = -dx;
      const oz = -dz;
      const cs = Math.cos(swirl);
      const sn = Math.sin(swirl);
      let rx = (ox * cs - oz * sn) * ((horiz - Math.min(horiz, speed)) / Math.max(1e-4, horiz));
      let rz = (ox * sn + oz * cs) * ((horiz - Math.min(horiz, speed)) / Math.max(1e-4, horiz));
      let nx = clamp(v.pos.x + rx, -63, 63);
      let nz = clamp(v.pos.z + rz, wallMinZ, wallMaxZ);
      const liftK = 1 - Math.exp(-(v.def?.vortexLiftRate ?? 4.0) * falloff * 0.7 * dt);
      let ny = ent.pos.y + (v.pos.y - ent.pos.y) * liftK;
      ny = Math.min(ny, v.pos.y + 1.5);
      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) continue;
      ent.pos.set(nx, ny, nz);
      horiz = Math.hypot(v.pos.x - nx, v.pos.z - nz);
      const closeness = clamp(1 - horiz / Math.max(1, v.radius * 0.55), 0, 1);
      if (ent.kind === 'turret' || ent.kind === 'decoy') {
        const off = ent.kind === 'turret' ? 0.95 : 1.0;
        const baseY = ny - off;
        ent.baseY = baseY;
        if (ent.root) {
          ent.root.position.set(nx, baseY, nz);
          ent.root.rotation.y += swirl * 0.7;
          ent.root.scale.set(1 + closeness * 0.22, 1 - closeness * 0.14, 1 + closeness * 0.22);
        }
      } else if (ent.root) {
        ent.root.position.copy(ent.pos);
        ent.root.rotation.y += swirl * 0.7;
        ent.root.scale.setScalar(1 + closeness * 0.2);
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
    const killR = v.def?.coreKillRadius ?? 4.4;
    if (distH > v.radius) return;
    if (distH <= killR) {
      this.selfKills++;
      if (typeof game.beginDeath === 'function') game.beginDeath('GRAVITY WELL');
      return;
    }
    // Strong near the horizon, gentler at the rim so sprint/jetpack can break
    // free from the outer pull while the core stays lethal.
    const falloff = 0.14 + 0.86 * Math.pow(Math.max(0, 1 - distH / v.radius), 1.25);
    const pullSpeed = (v.def?.vortexPlayerPullSpeed ?? 11.5) * falloff;
    const swirlRate = (v.def?.vortexPlayerSpin ?? 1.35) * falloff;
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
      p.vel.x += (dx * inv * pullSpeed + tx * tangential) * 0.008;
      p.vel.z += (dz * inv * pullSpeed + tz * tangential) * 0.008;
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
    // The collapse drags every remaining orbiting prop over the horizon and
    // grounds any pulled deployable so nothing is left hovering.
    if (game) {
      this._swallowRemainingOrbits(v, game);
      this._restoreOrbits(v, game);
    }
    // Nothing stays tumbled after the collapse (dead big bosses keep their
    // own death animation; only living enemies are restored here).
    this._releaseAllSpins();
    if (this.vortices.length === 0) this._setWarpOverlay(0);
    if (!game || !game.world) return;

    const def = v.def || {};
    const pos = v.pos;
    const radius = def.implodeRadius ?? 13.5;
    const swallowedSnapshot = { ...v.swallowed };
    const groundY = game.world.groundHeightAt(pos.x, pos.z);
    const groundPos = _wp.set(pos.x, groundY + 1.0, pos.z);
    const active = game.state === 'playing';
    const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;

    let res = null;
    let enemyRes = { kills: 0 };
    let executed = 0;
    let executedBosses = 0;
    if (active) {
      // Ground-projected block damage so the collapse guts the selected block area.
      res = game.world.applyExplosion(groundPos, radius, (def.implodeBlockDamage ?? 220) * dmgScale, {});
      enemyRes = game.enemies && typeof game.enemies.applyExplosion === 'function'
        ? game.enemies.applyExplosion(pos, radius, (def.implodeEnemyDamage ?? 360) * dmgScale, 1.0)
        : { kills: 0 };
      if (game.deployables && typeof game.deployables.damageArea === 'function') {
        game.deployables.damageArea(groundPos, radius * 0.7, (def.implodeEnemyDamage ?? 360) * 0.35 * dmgScale, { source: 'gravity' });
      }
      // Implosion execute: anything still alive inside the collapse radius is
      // shredded outright (bosses included) so no survivor escapes the well.
      if (game.enemies && Array.isArray(game.enemies.enemies)) {
        const snapshot = game.enemies.enemies.slice();
        for (const e of snapshot) {
          if (!e || !e.alive || !e.pos) continue;
          const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
          if (d > radius) continue;
          const bossesBefore = this.executedBosses;
          if (this._shredEnemy(v, e, game, 'implosion')) {
            executed++;
            if (this.executedBosses > bossesBefore) executedBosses++;
          }
        }
        enemyRes.kills = (enemyRes.kills || 0) + executed;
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
      executed,
      executedBosses,
      shredded: v.shredded || 0,
      shreddedBosses: v.shreddedBosses || 0,
      swallowed: swallowedSnapshot,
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

    if (active && (def.implodePlayerDamage ?? 19) > 0 && game.player && typeof game.hurtPlayer === 'function') {
      _tmp.set(game.player.pos.x, game.player.pos.y + 1.0, game.player.pos.z);
      // Ground-level collapse: falloff measured horizontally from the well axis.
      const d = Math.hypot(_tmp.x - pos.x, _tmp.z - pos.z);
      const fall = Math.pow(Math.max(0, 1 - d / (radius * 1.05)), 1.25);
      if (fall > 0.02) {
        const selfMult = game.difficultyPreset && Number.isFinite(game.difficultyPreset.selfDamageMult)
          ? game.difficultyPreset.selfDamageMult
          : 1;
        const dmg = (def.implodePlayerDamage ?? 19) * fall * selfMult;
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
    const coreR = def.coreRadius ?? 4.0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 9 + v.seed);
    v.gulp = Math.max(0, (v.gulp || 0) - dt * 1.7);
    v.gulpLightT = Math.max(0, (v.gulpLightT || 0) - dt);

    this._syncVortexVisual(v, dt);
    v.group.position.copy(v.pos);
    this._updateOrbits(v, dt, game);

    if (playing) {
      // Radial pull + tangential swirl on enemies, deployables and the player.
      const list = game.enemies ? game.enemies.enemies : null;
      const killR = def.coreKillRadius ?? 4.4;
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (!e || !e.alive) continue;
          // Event horizon: anything reaching the core is shredded outright.
          if (Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z) <= killR) {
            this._shredEnemy(v, e, game, 'core');
            continue;
          }
          if (this._pullEnemy(e, v, dt, world, playing)) this.pulls++;
        }
      }
      this._pullDeployables(v, dt, game, world);
      // Periodically take in fresh props that wander / spawn inside the pull.
      v.acquireAcc += dt;
      if (v.acquireAcc >= 0.35) {
        v.acquireAcc = 0;
        this._acquireWorldObjects(v, game, false);
      }
      this._pullPlayer(v, dt, game, world);
      // Self-kill / death cleared the system and hid the slot.
      if (!v.active || game.state !== 'playing') return;

      // Escalating tick damage: base DoT ramps sharply toward the core, plus
      // %max-HP shred that melts anything in the inner half and always applies
      // to heavy bosses/elites caught in the pull.
      v.tickAcc += dt;
      const interval = def.vortexTickInterval ?? 0.35;
      if (v.tickAcc >= interval) {
        const dmgScale = typeof game._damageScale === 'function' ? game._damageScale() : 1;
        const steps = Math.min(4, Math.floor(v.tickAcc / interval));
        v.tickAcc %= interval;
        const shredFrac = def.vortexShredMaxHpFrac ?? 0.12;
        const innerR = v.radius * 0.75;
        for (let s = 0; s < steps; s++) {
          if (list) {
            for (let i = 0; i < list.length; i++) {
              const e = list[i];
              if (!e || !e.alive) continue;
              const d = Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z);
              if (d > v.radius) continue;
              const prox = Math.max(0, 1 - d / v.radius);
              const fall = 0.15 + 0.85 * Math.pow(prox, 1.6);
              let dmg = (def.vortexTickDamage ?? 32) * interval * fall * dmgScale;
              const heavy = (PULL_RESIST[e.typeId] ?? 1) < 1;
              const maxHp = Number.isFinite(e.maxHp) ? Math.max(1, e.maxHp) : Math.max(1, e.spec?.hp || 1);
              const inner = Math.max(0, 1 - d / innerR);
              const shredInner = heavy ? 0.35 + 0.65 * inner : inner;
              if (shredInner > 0) dmg += maxHp * shredFrac * shredInner * interval * dmgScale;
              const hitPos = e.pos.clone();
              const res = game.enemies.damageEnemy(e, dmg, _zero, hitPos);
              if (res && res.killed && game.hud && game.hud.hitmarker) game.hud.hitmarker(true);
              emitStreak(game.fx, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 1.2, 0, heavy ? '#ffd0a0' : '#d6c8ff', '#5fe6ff', heavy ? 0.26 : 0.2, 0.3);
            }
          }
          if (game.deployables && Array.isArray(game.deployables.list)) {
            for (let i = 0; i < game.deployables.list.length; i++) {
              const ent = game.deployables.list[i];
              if (!ent || !ent.alive || !ent.pos) continue;
              const d = Math.hypot(ent.pos.x - v.pos.x, ent.pos.z - v.pos.z);
              if (d > v.radius) continue;
              const fall = 0.5 + 0.5 * Math.max(0, 1 - d / v.radius);
              const dmg = (def.vortexDeployableDps ?? 14) * interval * fall * dmgScale;
              if (dmg > 0.1 && typeof ent.takeDamage === 'function') ent.takeDamage(dmg, { source: 'gravity' });
            }
          }
        }
      }
    }

    // Spiral pull streaks + lightning filaments + light pulses (bounded pools).
    v.fxAcc += dt;
    while (v.fxAcc >= 0.045) {
      v.fxAcc -= 0.045;
      const a = Math.random() * Math.PI * 2;
      const rr = coreR * (1.45 + Math.random() * 2.6);
      const sx = v.pos.x + Math.cos(a) * rr;
      const sz = v.pos.z + Math.sin(a) * rr;
      const sy = v.pos.y + (Math.random() - 0.5) * 3.4;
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
    if (v.zapAcc >= 0.16) {
      v.zapAcc = 0;
      if (game.fx && game.fx.zapBeam) {
        const a = Math.random() * Math.PI * 2;
        const rr = coreR * (1.3 + Math.random() * 1.7);
        _tmp.set(v.pos.x + Math.cos(a) * rr, v.pos.y + (Math.random() - 0.5) * 3.0, v.pos.z + Math.sin(a) * rr);
        game.fx.zapBeam(v.pos, _tmp, Math.random() < 0.5 ? 0x9f7dff : 0x7fe8ff, 0.18);
      }
    }
    v.lightAcc += dt;
    if (v.lightAcc >= 0.3) {
      v.lightAcc = 0;
      if (game.fx && game.fx.enemyLightPulse) game.fx.enemyLightPulse(v.pos, '#b08cff', 2.0 + pulse * 0.8, 0.26);
    }

    if (v.age >= v.duration) this._implode(v, game);
  }

  update(dt, game) {
    if (game) this._game = game;
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    this._spinFrame++;
    if (this.markerSlot.active && game && game.state === 'playing') this._updateMarker(step, game);
    if (this.markers.length === 0 && this.markerSlot.active === false && this.markerSlot.group.visible) {
      this.markerSlot.group.visible = false;
    }
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      if (!v || !v.active) continue;
      this._updateVortex(v, step, game);
    }
    // Enemies that left the pull (or died) get their original root rotations
    // back so AI / death animations are not corrupted after release.
    this._cleanupSpins();
  }

  clear() {
    this.projectiles.length = 0;
    this._releaseAllSpins();
    const game = this._game;
    for (const v of this.vortices) {
      if (v.orbit) {
        // Interrupted mid-pull: put survivors back where they belong so
        // nothing (especially deployables) is left hovering in mid-air.
        this._restoreOrbits(v, game);
        v.orbit = null;
      }
      v.active = false;
      v.group.visible = false;
      v.gulp = 0;
      for (let i = 0; i < v.streams.length; i++) v.streams[i].visible = false;
    }
    for (const mesh of this.chunkPool) {
      mesh.visible = false;
      mesh.userData.chunkBusy = false;
    }
    this.vortices.length = 0;
    this.markers.length = 0;
    const m = this.markerSlot;
    if (m) {
      m.active = false;
      m.group.visible = false;
    }
    this._setWarpOverlay(0);
  }
}
