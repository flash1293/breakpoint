import * as THREE from 'three';
import { mulberry32 } from './textures.js';
import { BLOCK_TYPES, CANAL } from './config.js';

const _colorCache = new Map();
function col(value) {
  if (value instanceof THREE.Color) return value;
  let c = _colorCache.get(value);
  if (!c) {
    c = new THREE.Color(value);
    _colorCache.set(value, c);
  }
  return c;
}

const rand = mulberry32(424242);
const rr = (a, b) => a + rand() * (b - a);

// Shared temp vectors (single-threaded, no re-entrancy)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Soft, camera-facing point particles with per-particle colour / size / alpha
// ---------------------------------------------------------------------------
class ParticleSystem {
  constructor(scene, { max = 600, additive = false, softness = 0.12, renderOrder = 5 } = {}) {
    this.max = max;
    this.cursor = 0;
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.alphas = new Float32Array(max);

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    const colAttr = new THREE.BufferAttribute(this.colors, 3);
    const sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    const alphaAttr = new THREE.BufferAttribute(this.alphas, 1);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);
    this.geometry.setAttribute('aColor', colAttr);
    this.geometry.setAttribute('aSize', sizeAttr);
    this.geometry.setAttribute('aAlpha', alphaAttr);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 600 },
        uSoftness: { value: softness },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 1.0, 760.0);
          vColor = aColor;
          vAlpha = aAlpha;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uSoftness;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = (1.0 - smoothstep(uSoftness, 0.5, d)) * vAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);

    this.pool = [];
    for (let i = 0; i < max; i++) {
      this.pool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        c0: new THREE.Color(),
        c1: new THREE.Color(),
        age: 0,
        life: 1,
        size0: 1,
        size1: 1,
        alpha0: 1,
        alpha1: 0,
        gravity: 0,
        drag: 0,
        floorClamp: -Infinity,
        bounce: 0,
        sizePow: 0.65,
      });
    }
  }

  emit(o) {
    // Grab the next free particle (or recycle the oldest slot).
    let p = null;
    for (let i = 0; i < this.max; i++) {
      const idx = (this.cursor + i) % this.max;
      if (!this.pool[idx].active) {
        p = this.pool[idx];
        this.cursor = (idx + 1) % this.max;
        break;
      }
    }
    if (!p) {
      p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.max;
    }
    p.active = true;
    p.age = 0;
    p.life = o.life ?? 1;
    p.pos.copy(o.pos);
    if (o.vel) p.vel.copy(o.vel);
    else p.vel.set(0, 0, 0);
    p.size0 = o.size0 ?? 1;
    p.size1 = o.size1 ?? p.size0;
    p.alpha0 = o.alpha0 ?? 1;
    p.alpha1 = o.alpha1 ?? 0;
    p.gravity = o.gravity ?? 0;
    p.drag = o.drag ?? 0;
    p.floorClamp = o.floorClamp ?? -Infinity;
    p.bounce = o.bounce ?? 0;
    p.sizePow = o.sizePow ?? 0.65;
    p.c0.copy(col(o.color0 ?? 0xffffff));
    p.c1.copy(col(o.color1 ?? o.color0 ?? 0xffffff));
    return p;
  }

  update(dt) {
    const pos = this.positions;
    const cols = this.colors;
    const sizes = this.sizes;
    const alphas = this.alphas;

    for (let i = 0; i < this.max; i++) {
      const p = this.pool[i];
      const i3 = i * 3;
      if (!p.active) {
        alphas[i] = 0;
        sizes[i] = 0;
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        alphas[i] = 0;
        sizes[i] = 0;
        continue;
      }
      const t = p.age / p.life;

      // physics
      p.vel.y += p.gravity * dt;
      if (p.drag > 0) p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);

      if (p.pos.y < p.floorClamp) {
        p.pos.y = p.floorClamp;
        if (p.vel.y < 0) p.vel.y = 0;
      }
      if (p.bounce > 0 && p.pos.y < 0.035) {
        p.pos.y = 0.035;
        if (p.vel.y < 0) {
          p.vel.y = -p.vel.y * p.bounce;
          p.vel.x *= 0.62;
          p.vel.z *= 0.62;
          if (p.vel.y < 0.25) p.vel.y = 0;
        }
      }

      const ts = Math.pow(t, p.sizePow);
      sizes[i] = p.size0 + (p.size1 - p.size0) * ts;
      alphas[i] = p.alpha0 + (p.alpha1 - p.alpha0) * t;

      pos[i3] = p.pos.x;
      pos[i3 + 1] = p.pos.y;
      pos[i3 + 2] = p.pos.z;

      cols[i3] = p.c0.r + (p.c1.r - p.c0.r) * t;
      cols[i3 + 1] = p.c0.g + (p.c1.g - p.c0.g) * t;
      cols[i3 + 2] = p.c0.b + (p.c1.b - p.c0.b) * t;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }

  clear() {
    for (const p of this.pool) p.active = false;
    this.alphas.fill(0);
    this.sizes.fill(0);
    this.geometry.attributes.aAlpha.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Bouncy cosmetic chunks
// ---------------------------------------------------------------------------
class DebrisSystem {
  constructor(scene, max = 280) {
    this.max = max;
    this.cursor = 0;
    this.group = new THREE.Group();
    this.group.name = 'debris';
    scene.add(this.group);

    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.groundFn = () => 0;
    this.items = [];
    for (let i = 0; i < max; i++) {
      const mesh = new THREE.Mesh(this.geometry, this._material('#888888'));
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.items.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        ang: new THREE.Vector3(),
        age: 0,
        life: 1,
        baseScale: new THREE.Vector3(1, 1, 1),
        restY: 0.1,
        resting: false,
      });
    }
  }

  _material(color) {
    let m = this.materials.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.04 });
      this.materials.set(color, m);
    }
    return m;
  }

  spawn({ x, y, z, vx, vy, vz, sx, sy, sz, color, life = 3.4, rx = rand() * 6, ry = rand() * 6, rz = rand() * 6 }) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    const m = item.mesh;
    m.visible = true;
    m.material = this._material(color);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    item.baseScale.set(sx, sy, sz);
    item.restY = Math.max(sx, sy, sz) * 0.36;
    item.vel.set(vx, vy, vz);
    item.ang.set(rr(-9, 9), rr(-9, 9), rr(-9, 9));
    item.age = 0;
    item.life = life * rr(0.8, 1.2);
    item.active = true;
    item.resting = false;
  }

  /** Blow chunks off a freshly destroyed grid block. */
  burstBlock(block, dirX = 0, dirZ = 0, count = 4, power = 1, paletteOverride = null) {
    const palette = paletteOverride || BLOCK_TYPES[block.type].chunkColors;
    const cx = block.mesh.position.x;
    const cy = block.mesh.position.y;
    const cz = block.mesh.position.z;
    for (let i = 0; i < count; i++) {
      const dx = rr(-1, 1);
      const dy = rr(-0.3, 1);
      const dz = rr(-1, 1);
      const len = Math.hypot(dx, dz) || 1;
      const speed = rr(2.2, 7.2) * power;
      const s = rr(0.14, 0.32);
      this.spawn({
        x: cx + rr(-0.55, 0.55),
        y: cy + rr(-0.55, 0.55),
        z: cz + rr(-0.55, 0.55),
        vx: (dx / len) * speed + dirX * rr(1.5, 5) * power,
        vy: dy * speed * 0.75 + rr(1.2, 4.4) * power,
        vz: (dz / len) * speed + dirZ * rr(1.5, 5) * power,
        sx: s * rr(0.7, 1.5),
        sy: s * rr(0.45, 1.15),
        sz: s * rr(0.7, 1.4),
        color: palette[(rand() * palette.length) | 0],
        life: 3.6,
      });
    }
  }

  /** Dust + chunks when a collapsing block hits the ground. */
  collapseImpact(pos, blockType) {
    const palette = BLOCK_TYPES[blockType].chunkColors;
    const n = 4 + ((rand() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(1.6, 4.6);
      const s = rr(0.12, 0.28);
      this.spawn({
        x: pos.x + rr(-0.4, 0.4),
        y: Math.max(0.2, pos.y),
        z: pos.z + rr(-0.4, 0.4),
        vx: Math.cos(a) * speed,
        vy: rr(1.2, 3.6),
        vz: Math.sin(a) * speed,
        sx: s * rr(0.7, 1.4),
        sy: s * rr(0.5, 1),
        sz: s * rr(0.7, 1.3),
        color: palette[(rand() * palette.length) | 0],
        life: 3.0,
      });
    }
  }

  /** Big colorful chunks when a vehicle detonates. */
  carBurst(car) {
    const palette = car.spec.palette;
    const c = car.pos;
    const hx = car.half.x;
    const hy = car.half.y;
    const hz = car.half.z;
    const count = 18;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(3.5, 11.5);
      const up = rr(2.4, 9.5);
      const big = i < 6;
      const s = big ? rr(0.42, 0.78) : rr(0.2, 0.46);
      const color = i < 2 ? '#17181b' : palette[(rand() * palette.length) | 0];
      this.spawn({
        x: c.x + rr(-hx, hx) * 0.8,
        y: c.y + rr(-hy, hy) * 0.8,
        z: c.z + rr(-hz, hz) * 0.8,
        vx: Math.cos(a) * speed + car.vel.x * 0.35,
        vy: up + car.vel.y * 0.3,
        vz: Math.sin(a) * speed + car.vel.z * 0.35,
        sx: s * rr(0.65, 1.5),
        sy: s * rr(0.35, 0.9),
        sz: s * rr(0.65, 1.6),
        color,
        life: 4.6,
      });
    }
  }

  /** Chunks when a rogue drone is destroyed. */
  enemyBurst(pos, scale = 1) {
    const palette = ['#2b3037', '#ff9a36', '#ff5a2a', '#8d949a', '#1c1f22', '#ffd28a'];
    const count = 10;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(2.5, 8.5) * scale;
      const s = rr(0.14, 0.34) * scale;
      this.spawn({
        x: pos.x + rr(-0.35, 0.35),
        y: pos.y + rr(-0.25, 0.3),
        z: pos.z + rr(-0.35, 0.35),
        vx: Math.cos(a) * speed,
        vy: rr(1.8, 6.5) * scale,
        vz: Math.sin(a) * speed,
        sx: s * rr(0.7, 1.5),
        sy: s * rr(0.4, 1.0),
        sz: s * rr(0.7, 1.5),
        color: palette[(rand() * palette.length) | 0],
        life: 2.8,
      });
    }
  }

  update(dt) {
    for (const item of this.items) {
      if (!item.active) continue;
      const m = item.mesh;
      item.age += dt;
      if (item.age >= item.life) {
        item.active = false;
        m.visible = false;
        continue;
      }
      if (!item.resting) {
        item.vel.y -= 23 * dt;
        m.position.addScaledVector(item.vel, dt);
        m.rotation.x += item.ang.x * dt;
        m.rotation.y += item.ang.y * dt;
        m.rotation.z += item.ang.z * dt;
        const floorY = this.groundFn(m.position.x, m.position.z) + item.restY;
        if (m.position.y < floorY) {
          m.position.y = floorY;
          if (item.vel.y < 0) {
            item.vel.y = -item.vel.y * 0.32;
            item.vel.x *= 0.62;
            item.vel.z *= 0.62;
            item.ang.multiplyScalar(0.6);
            if (Math.abs(item.vel.y) < 0.9) {
              item.vel.y = 0;
              item.resting = true;
              // settle onto a stable face
              m.rotation.x = Math.round(m.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
              m.rotation.z = Math.round(m.rotation.z / (Math.PI / 2)) * (Math.PI / 2);
            }
          }
        }
      }
      // shrink away at end of life
      const remaining = item.life - item.age;
      const fade = remaining < 0.65 ? Math.max(0, remaining / 0.65) : 1;
      m.scale.copy(item.baseScale).multiplyScalar(fade);
    }
  }

  clear() {
    for (const item of this.items) {
      item.active = false;
      item.mesh.visible = false;
    }
  }
}

// ---------------------------------------------------------------------------
// FX facade: particles, rings, flashes, transient lights
// ---------------------------------------------------------------------------
export class FX {
  constructor(scene, glowTexture) {
    this.scene = scene;
    this.glowTexture = glowTexture;

    this.smoke = new ParticleSystem(scene, { max: 560, additive: false, softness: 0.06, renderOrder: 4 });
    this.fire = new ParticleSystem(scene, { max: 760, additive: true, softness: 0.14, renderOrder: 6 });
    this.debris = new DebrisSystem(scene, 280);

    // shockwave rings on the ground
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.8, 1.0, 72);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb45a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.rings.push({ mesh, mat, active: false, age: 0, life: 0, delay: 0, s0: 1, s1: 1, alpha: 1 });
    }

    // radial flash sprites
    this.flashes = [];
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffb060,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 7;
      scene.add(sprite);
      this.flashes.push({ sprite, mat, active: false, age: 0, life: 0.25, s0: 2, s1: 8, alpha: 1 });
    }

    // transient point lights (kept in scene at zero intensity so shaders don't recompile)
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xff9b45, 0, 34, 2);
      light.position.set(0, -50, 0);
      scene.add(light);
      this.lights.push({ light, active: false, age: 0, life: 0.4, peak: 0 });
    }
    this.lightCursor = 0;
    this.ringCursor = 0;
    this.flashCursor = 0;
    this.pixelScale = 600;

    // hitscan tracer streaks
    this.tracers = [];
    this.tracerCursor = 0;
    const tracerGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe1a6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      scene.add(mesh);
      this.tracers.push({ mesh, mat, active: false, age: 0, life: 0.07 });
    }
  }

  setViewport(camera, drawingBufferHeight) {
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    this.pixelScale = drawingBufferHeight / (2 * Math.tan(fovRad / 2));
    this.smoke.material.uniforms.uScale.value = this.pixelScale;
    this.fire.material.uniforms.uScale.value = this.pixelScale;
  }

  // ---- emitters -----------------------------------------------------------

  explosion(pos, radius = 5.6, opts = {}) {
    const scale = radius / 5.6;
    const power = opts.power ?? 1;
    const countScale = opts.light !== false && scale > 1.15 ? 1.15 : 1;
    const p = _v1;

    // 1. Great big bloom of fire
    const fireCount = Math.round(20 * countScale);
    for (let i = 0; i < fireCount; i++) {
      // random point in sphere, biased upward
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      let dy = u;
      dy = dy * 0.75 + 0.25;
      const dz = sr * Math.sin(th);
      const speed = rr(2.4, 8.8) * Math.sqrt(scale) * power;
      const startR = rr(0.1, 0.6) * scale;
      this.fire.emit({
        pos: p.set(pos.x + dx * startR, Math.max(0.15, pos.y + Math.abs(dy) * startR * 0.7), pos.z + dz * startR),
        vel: _v2.set(dx * speed, Math.max(0.25, dy) * speed * 0.82 + 1.2, dz * speed),
        life: rr(0.36, 0.78),
        size0: rr(0.8, 1.55) * scale,
        size1: rr(1.9, 3.3) * scale,
        color0: i % 5 === 0 ? '#ffd489' : i % 2 === 0 ? '#ff9a36' : '#f27a1e',
        color1: i % 4 === 0 ? '#e84a08' : '#b72600',
        alpha0: 0.48,
        alpha1: 0,
        gravity: 1.8,
        drag: 3.1,
        floorClamp: 0.1,
        sizePow: 0.55,
      });
    }
    // hot fast core
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.1, 0.9);
      const speed = rr(5, 11);
      this.fire.emit({
        pos: p.set(pos.x, Math.max(0.2, pos.y + 0.1), pos.z),
        vel: _v2.set(Math.cos(a) * speed, up * speed, Math.sin(a) * speed),
        life: rr(0.22, 0.42),
        size0: rr(0.9, 1.4) * scale,
        size1: rr(1.8, 2.5) * scale,
        color0: '#ffc66e',
        color1: '#ff4a0c',
        alpha0: 0.62,
        alpha1: 0,
        drag: 4.2,
        sizePow: 0.5,
      });
    }

    // 2. Sparks
    const sparks = Math.round(30 * countScale);
    for (let i = 0; i < sparks; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      const dy = Math.abs(u) * 0.88 + 0.08;
      const dz = sr * Math.sin(th);
      const speed = rr(7, 19) * Math.sqrt(scale) * power;
      this.fire.emit({
        pos: p.set(pos.x + dx * 0.3, Math.max(0.2, pos.y + dy * 0.3), pos.z + dz * 0.3),
        vel: _v2.set(dx * speed, dy * speed, dz * speed),
        life: rr(0.38, 1.0),
        size0: rr(0.1, 0.2),
        size1: 0.03,
        color0: '#fff0b8',
        color1: '#ff6414',
        alpha0: 1,
        alpha1: 0,
        gravity: -21,
        drag: 0.35,
        bounce: 0.32,
        sizePow: 0.5,
      });
    }

    // 3. Rolling smoke / dust cloud
    const smokeCount = Math.round(22 * countScale);
    for (let i = 0; i < smokeCount; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.15, 1.0);
      const speed = rr(1.4, 4.8) * scale * power;
      const startR = rr(0.2, 1.2) * scale;
      const startY = Math.max(0.25, pos.y + rr(-0.2, 0.8) * scale);
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * startR, startY, pos.z + Math.sin(a) * startR),
        vel: _v2.set(Math.cos(a) * speed, up * speed * 0.9 + 0.7, Math.sin(a) * speed),
        life: rr(1.35, 2.7),
        size0: rr(0.9, 1.6) * scale,
        size1: rr(3.6, 5.4) * scale,
        color0: i % 4 === 0 ? '#6e625b' : '#4a413d',
        color1: i % 3 === 0 ? '#9b8c80' : '#6f645e',
        alpha0: 0.55,
        alpha1: 0,
        gravity: 0.65,
        drag: 1.65,
        floorClamp: 0.15,
        sizePow: 0.7,
      });
    }
    // low rolling ground dust
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(4.5, 9) * Math.sqrt(scale);
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * 0.5, Math.max(0.18, 0.2 + rr(0, 0.3)), pos.z + Math.sin(a) * 0.5),
        vel: _v2.set(Math.cos(a) * speed, rr(0.2, 0.8), Math.sin(a) * speed),
        life: rr(0.9, 1.6),
        size0: rr(0.8, 1.3),
        size1: rr(3.0, 4.2) * scale,
        color0: '#b7a18d',
        color1: '#847770',
        alpha0: 0.36,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.4,
        floorClamp: 0.14,
        sizePow: 0.62,
      });
    }

    // 4. Ground shockwave rings
    this._triggerRing(pos.x, 0.055, pos.z, 0, 0.42, 0.5, radius * 1.42, 0.5, 0xff9c3f);
    this._triggerRing(pos.x, 0.065, pos.z, 0.06, 0.7, 0.3, radius * 0.92, 0.25, 0xffc47a);

    // 5. Warm flash bloom
    this._triggerFlash(pos.x, Math.max(0.7, pos.y + 0.55), pos.z, 0.2, 1.5 * scale, radius * 0.85, 0.22, 0xff7a2a);

    // 6. Light
    const l = this.lights[this.lightCursor];
    this.lightCursor = (this.lightCursor + 1) % this.lights.length;
    l.active = true;
    l.age = 0;
    l.life = 0.42;
    l.peak = 620 * scale * (opts.power ?? 1);
    l.light.position.set(pos.x, Math.max(0.8, pos.y + 0.9), pos.z);
    l.light.color.set(0xff9b45);
    l.light.intensity = l.peak;
  }

  _triggerRing(x, y, z, delay, life, s0, s1, alpha, color) {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    r.active = true;
    r.age = 0;
    r.life = life;
    r.delay = delay;
    r.s0 = s0;
    r.s1 = s1;
    r.alpha = alpha;
    r.mesh.position.set(x, y, z);
    r.mesh.scale.setScalar(s0);
    r.mat.color.set(color);
    r.mat.opacity = 0;
    r.mesh.visible = false;
  }

  _triggerFlash(x, y, z, life, s0, s1, alpha, color = 0xffb060) {
    const f = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
    f.active = true;
    f.age = 0;
    f.life = life;
    f.s0 = s0;
    f.s1 = s1;
    f.alpha = alpha;
    f.mat.color.set(color);
    f.sprite.position.set(x, y, z);
    f.sprite.scale.setScalar(s0);
    f.mat.opacity = alpha;
    f.sprite.visible = true;
  }

  setGroundProvider(fn) {
    this.debris.groundFn = fn;
  }

  /** Small flames + greasy smoke from a car that's about to detonate. */
  burning(pos, half, urgency = 0.5) {
    const oy = pos.y + half.y * (0.55 + rand() * 0.25);
    const ox = pos.x + rr(-half.x * 0.45, half.x * 0.45);
    const oz = pos.z + rr(-half.z * 0.5, half.z * 0.5);
    this.smoke.emit({
      pos: _v1.set(ox, oy, oz),
      vel: _v2.set(rr(-0.3, 0.3), rr(1.2, 2.4), rr(-0.3, 0.3)),
      life: rr(0.55, 1.0),
      size0: rr(0.3, 0.5),
      size1: rr(1.2, 2.0),
      color0: '#3a3532',
      color1: '#7a7068',
      alpha0: 0.42,
      alpha1: 0,
      gravity: 1.1,
      drag: 1.1,
      floorClamp: 0.12,
      sizePow: 0.7,
    });
    if (rand() < 0.55 + urgency * 0.35) {
      this.fire.emit({
        pos: _v1.set(ox, oy, oz),
        vel: _v2.set(rr(-0.5, 0.5), rr(1.2, 2.8), rr(-0.5, 0.5)),
        life: rr(0.25, 0.45),
        size0: rr(0.45, 0.7) * (0.8 + urgency * 0.5),
        size1: rr(0.9, 1.4) * (0.8 + urgency * 0.5),
        color0: '#ffb55a',
        color1: '#e8430a',
        alpha0: 0.55,
        alpha1: 0,
        drag: 1.5,
        sizePow: 0.55,
      });
    }
  }

  /** Small breath of dust for light impacts. */
  dustPuff(pos, scale = 1) {
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2;
      const sp = rr(0.4, 1.6) * scale;
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.35, 0.35) * scale, Math.max(0.12, pos.y), pos.z + rr(-0.35, 0.35) * scale),
        vel: _v2.set(Math.cos(a) * sp, rr(0.5, 1.6), Math.sin(a) * sp),
        life: rr(0.5, 0.95),
        size0: rr(0.35, 0.55) * scale,
        size1: rr(1.4, 2.1) * scale,
        color0: '#c6bbae',
        color1: '#8b8179',
        alpha0: 0.3,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.2,
        floorClamp: 0.1,
        sizePow: 0.68,
      });
    }
  }

  /** Foamy splash when debris or a car drops into the canal. */
  waterSplash(pos, scale = 1) {
    // droplets
    const n = Math.round(16 * Math.min(1.6, scale));
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = rr(0.15, 0.95) * scale;
      const out = rr(1.2, 4.6) * scale;
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r, pos.y + 0.08, pos.z + Math.sin(a) * r),
        vel: _v2.set(Math.cos(a) * out, rr(3.2, 8.2) * Math.sqrt(scale), Math.sin(a) * out),
        life: rr(0.5, 0.95),
        size0: rr(0.18, 0.34) * scale,
        size1: rr(0.08, 0.16) * scale,
        color0: '#eefaff',
        color1: '#78bcdd',
        alpha0: 0.82,
        alpha1: 0,
        gravity: -18,
        drag: 0.5,
        bounce: 0.12,
        sizePow: 0.5,
      });
    }
    // surface foam
    for (let i = 0; i < 7; i++) {
      const a = rand() * Math.PI * 2;
      const r = rr(0.1, 0.7) * scale;
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r, pos.y + 0.1, pos.z + Math.sin(a) * r),
        vel: _v2.set(Math.cos(a) * rr(0.5, 1.8), rr(0.2, 0.9), Math.sin(a) * rr(0.5, 1.8)),
        life: rr(0.7, 1.3),
        size0: rr(0.5, 0.8) * scale,
        size1: rr(1.8, 2.8) * scale,
        color0: '#e2f5fd',
        color1: '#8dc3da',
        alpha0: 0.34,
        alpha1: 0,
        gravity: 0.15,
        drag: 1.8,
        floorClamp: pos.y + 0.02,
        sizePow: 0.65,
      });
    }
    this._triggerRing(pos.x, CANAL.water + 0.03, pos.z, 0, 0.55, 0.35, 2.6 * scale, 0.46, 0xcdeeff);
    this._triggerRing(pos.x, CANAL.water + 0.035, pos.z, 0.08, 0.85, 0.2, 1.5 * scale, 0.26, 0x9fd6f0);
  }

  /** Short-lived bullet tracer streak from the muzzle to the hit point. */
  tracer(from, to) {
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    const len = from.distanceTo(to);
    if (len < 0.2) return;
    t.active = true;
    t.age = 0;
    t.life = 0.062;
    t.mesh.position.copy(from).add(to).multiplyScalar(0.5);
    t.mesh.lookAt(to);
    t.mesh.scale.set(0.028, 0.028, len);
    t.mat.opacity = 0.85;
    t.mesh.visible = true;
  }

  /** Tiny sparks + dust where a nail / small impact lands. */
  impactSparks(pos, color = '#ffd28a', scale = 1) {
    for (let i = 0; i < 5; i++) {
      const a = rand() * Math.PI * 2;
      const sp = rr(2.2, 6.5) * scale;
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y + 0.03, pos.z),
        vel: _v2.set(Math.cos(a) * sp, rr(0.8, 4.2) * scale, Math.sin(a) * sp),
        life: rr(0.14, 0.3),
        size0: rr(0.06, 0.12) * scale,
        size1: 0.02,
        color0: color,
        color1: '#ff7a2a',
        alpha0: 1,
        alpha1: 0,
        gravity: -14,
        drag: 0.8,
        bounce: 0.25,
        sizePow: 0.5,
      });
    }
    if (rand() < 0.75) {
      this.smoke.emit({
        pos: _v1.set(pos.x, Math.max(0.12, pos.y), pos.z),
        vel: _v2.set(rr(-0.4, 0.4), rr(0.4, 1.2), rr(-0.4, 0.4)),
        life: rr(0.35, 0.6),
        size0: 0.16,
        size1: rr(0.55, 0.9),
        color0: '#c9bfb2',
        color1: '#8a8078',
        alpha0: 0.3,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.0,
        sizePow: 0.65,
      });
    }
  }

  grenadeTrail(pos) {
    this.smoke.emit({
      pos: _v1.set(pos.x + rr(-0.04, 0.04), pos.y + rr(-0.04, 0.04), pos.z + rr(-0.04, 0.04)),
      vel: _v2.set(rr(-0.3, 0.3), rr(-0.05, 0.45), rr(-0.3, 0.3)),
      life: rr(0.35, 0.6),
      size0: rr(0.16, 0.24),
      size1: rr(0.55, 0.85),
      color0: '#ddd2c2',
      color1: '#6f655e',
      alpha0: 0.26,
      alpha1: 0,
      gravity: 0.3,
      drag: 1.6,
      floorClamp: 0.1,
      sizePow: 0.65,
    });
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y, pos.z),
      vel: _v2.set(rr(-0.2, 0.2), rr(0, 0.3), rr(-0.2, 0.2)),
      life: rr(0.1, 0.2),
      size0: 0.24,
      size1: 0.04,
      color0: '#ffc66e',
      color1: '#ff5a12',
      alpha0: 0.65,
      alpha1: 0,
      drag: 2.0,
      sizePow: 0.5,
    });
  }

  /** Glowing ember trail behind enemy demolition charges. */
  enemyTrail(pos, color = '#ff9a3a') {
    this.fire.emit({
      pos: _v1.set(pos.x + rr(-0.05, 0.05), pos.y + rr(-0.05, 0.05), pos.z + rr(-0.05, 0.05)),
      vel: _v2.set(rr(-0.25, 0.25), rr(-0.1, 0.35), rr(-0.25, 0.25)),
      life: rr(0.2, 0.36),
      size0: rr(0.34, 0.5),
      size1: 0.06,
      color0: '#ffe0a6',
      color1: color,
      alpha0: 0.72,
      alpha1: 0,
      drag: 1.8,
      sizePow: 0.55,
    });
    if (rand() < 0.45) {
      this.smoke.emit({
        pos: _v1.set(pos.x, pos.y, pos.z),
        vel: _v2.set(rr(-0.2, 0.2), rr(0.1, 0.5), rr(-0.2, 0.2)),
        life: rr(0.4, 0.7),
        size0: 0.2,
        size1: 0.8,
        color0: '#6f655f',
        color1: '#9a9088',
        alpha0: 0.22,
        alpha1: 0,
        gravity: 0.3,
        drag: 1.7,
        sizePow: 0.65,
      });
    }
  }

  rocketTrail(pos, vel) {
    // grey exhaust puff
    this.smoke.emit({
      pos: _v1.set(pos.x + rr(-0.07, 0.07), pos.y + rr(-0.07, 0.07), pos.z + rr(-0.07, 0.07)),
      vel: _v2.set(-vel.x * 0.035 + rr(-0.45, 0.45), -vel.y * 0.02 + rr(-0.15, 0.55), -vel.z * 0.035 + rr(-0.45, 0.45)),
      life: rr(0.55, 0.95),
      size0: rr(0.26, 0.38),
      size1: rr(1.0, 1.45),
      color0: '#e3d7c6',
      color1: '#73675f',
      alpha0: 0.32,
      alpha1: 0,
      gravity: 0.35,
      drag: 1.3,
      floorClamp: 0.12,
      sizePow: 0.68,
    });
    // hot little flame
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y, pos.z),
      vel: _v2.set(-vel.x * 0.06 + rr(-0.3, 0.3), -vel.y * 0.06 + rr(-0.1, 0.3), -vel.z * 0.06 + rr(-0.3, 0.3)),
      life: rr(0.14, 0.28),
      size0: rr(0.34, 0.48),
      size1: 0.05,
      color0: '#fff3c4',
      color1: '#ff5a12',
      alpha0: 0.9,
      alpha1: 0,
      drag: 2.4,
      sizePow: 0.5,
    });
  }

  muzzle(pos, dir) {
    for (let i = 0; i < 7; i++) {
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y, pos.z),
        vel: _v2.set(
          dir.x * rr(4, 11) + rr(-1.2, 1.2),
          dir.y * rr(4, 11) + rr(-0.9, 1.4),
          dir.z * rr(4, 11) + rr(-1.2, 1.2),
        ),
        life: rr(0.12, 0.26),
        size0: rr(0.16, 0.3),
        size1: 0.04,
        color0: '#fff5cf',
        color1: '#ff6b1f',
        alpha0: 1,
        alpha1: 0,
        drag: 2.2,
        sizePow: 0.5,
      });
    }
    for (let i = 0; i < 5; i++) {
      this.smoke.emit({
        pos: _v1.set(pos.x + dir.x * 0.2, pos.y + dir.y * 0.2, pos.z + dir.z * 0.2),
        vel: _v2.set(dir.x * rr(1.2, 3.2) + rr(-0.4, 0.4), dir.y * rr(1, 2.4) + rr(0, 0.7), dir.z * rr(1.2, 3.2) + rr(-0.4, 0.4)),
        life: rr(0.45, 0.85),
        size0: rr(0.25, 0.4),
        size1: rr(1.0, 1.65),
        color0: '#cdbfae',
        color1: '#70655e',
        alpha0: 0.26,
        alpha1: 0,
        drag: 2.2,
        gravity: 0.4,
        floorClamp: 0.1,
      });
    }
  }

  collapseImpact(pos, blockType) {
    this.debris.collapseImpact(pos, blockType);
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(0.7, 2.4);
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.3, 0.3), Math.max(0.15, pos.y * 0.5), pos.z + rr(-0.3, 0.3)),
        vel: _v2.set(Math.cos(a) * speed, rr(0.3, 1.2), Math.sin(a) * speed),
        life: rr(0.65, 1.25),
        size0: rr(0.45, 0.8),
        size1: rr(2.1, 3.2),
        color0: '#9a897b',
        color1: '#6a5e57',
        alpha0: 0.34,
        alpha1: 0,
        gravity: 0.2,
        drag: 2.0,
        floorClamp: 0.12,
      });
    }
  }

  update(dt, camera, drawingBufferHeight) {
    this.setViewport(camera, drawingBufferHeight);
    this.smoke.update(dt);
    this.fire.update(dt);
    this.debris.update(dt);

    // rings
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      const t = (r.age - r.delay) / r.life;
      if (t < 0) {
        r.mesh.visible = false;
        continue;
      }
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - t, 3);
      r.mesh.visible = true;
      r.mesh.scale.setScalar(r.s0 + (r.s1 - r.s0) * e);
      r.mat.opacity = r.alpha * Math.pow(1 - t, 1.7);
    }

    // flashes
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) {
        f.active = false;
        f.sprite.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - t, 2.4);
      f.sprite.scale.setScalar(f.s0 + (f.s1 - f.s0) * e);
      f.mat.opacity = f.alpha * Math.pow(1 - t, 1.8);
    }

    // tracers
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.age += dt;
      const k = t.age / t.life;
      if (k >= 1) {
        t.active = false;
        t.mesh.visible = false;
        t.mat.opacity = 0;
        continue;
      }
      t.mat.opacity = 0.85 * (1 - k);
    }

    // lights
    for (const l of this.lights) {
      if (!l.active) continue;
      l.age += dt;
      const t = l.age / l.life;
      if (t >= 1) {
        l.active = false;
        l.light.intensity = 0;
        continue;
      }
      const flicker = t < 0.25 ? rr(0.86, 1.12) : 1;
      l.light.intensity = l.peak * Math.pow(1 - t, 2.3) * flicker;
    }
  }

  clear() {
    this.smoke.clear();
    this.fire.clear();
    this.debris.clear();
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const f of this.flashes) {
      f.active = false;
      f.sprite.visible = false;
    }
    for (const l of this.lights) {
      l.active = false;
      l.light.intensity = 0;
    }
    for (const t of this.tracers) {
      t.active = false;
      t.mesh.visible = false;
      t.mat.opacity = 0;
    }
  }
}
