import * as THREE from 'three';
import { mulberry32 } from './textures.js';
import { BLOCK_TYPES, CANAL, ENEMIES } from './config.js';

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
const clamp = THREE.MathUtils.clamp;

// Shared temp vectors (single-threaded, no re-entrancy)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _zapA = new THREE.Vector3();
const _zapB = new THREE.Vector3();
const _zapC = new THREE.Vector3();

const TAU = Math.PI * 2;
const ZAP_MAX_BEAMS = 8;
const ZAP_STRANDS = 2;
const ZAP_SEG_PER_STRAND = 6;
const ZAP_SEGMENTS = ZAP_STRANDS * ZAP_SEG_PER_STRAND;
const CONFETTI_COLORS = ['#ff7a5a', '#ffd166', '#5ad1e6', '#f06fae', '#9be36b', '#f4f0e4'];
const SHELL_POOL = 10;
const STREAK_POOL = 24;
const ROCKET_RIBBON_POOL = 64;
const SMOKE_RIBBON_POOL = 48;

// Per-style palette for rocket exhaust trails + launch backblasts.
// Numeric hex values feed ParticleSystem.emit() (THREE.Color) and _triggerFlash.
const ROCKET_TRAIL_STYLES = {
  // R-6: orange/white hot core + billowing pale smoke
  r6: {
    hot: 0xff5a12,
    core: 0xffd070,
    flash: 0xfff6d8,
    shock: 0xffe6b8,
    ember0: 0xfff6dc,
    ember1: 0xff7a1e,
    ribbon: 0xffa24a,
    smokeRibbon: 0xd8cec0,
    smokeLight: 0xe3d7c6,
    smokeMid: 0x73675f,
    smokeDark: 0x5c524c,
    smokeEdge: 0x352f2c,
    smokeAlpha: 0.34,
    edgeAlpha: 0.24,
  },
  // WASP seeker: violet/blue core + lavender-grey smoke
  wasp: {
    hot: 0x7a5cff,
    core: 0xb9a4ff,
    flash: 0xf1ecff,
    shock: 0xe6deff,
    ember0: 0xe9e2ff,
    ember1: 0x6c8cff,
    ribbon: 0x9a86ff,
    smokeRibbon: 0xb4aed6,
    smokeLight: 0xd8d4ea,
    smokeMid: 0x5c5674,
    smokeDark: 0x4e4864,
    smokeEdge: 0x2a263a,
    smokeAlpha: 0.32,
    edgeAlpha: 0.22,
  },
  // Rocketeer: orange/red core + dark smoke
  rocketeer: {
    hot: 0xff3a10,
    core: 0xff8a4a,
    flash: 0xffe8c8,
    shock: 0xffe2b8,
    ember0: 0xffd9a0,
    ember1: 0xff4a12,
    ribbon: 0xff6a2a,
    smokeRibbon: 0x6d625b,
    smokeLight: 0x6a5c54,
    smokeMid: 0x3a312d,
    smokeDark: 0x312a27,
    smokeEdge: 0x1a1614,
    smokeAlpha: 0.36,
    edgeAlpha: 0.28,
  },
  // Behemoth heavy siege shell: heavy dark smoke + deep orange core
  behemoth: {
    hot: 0xff5a1a,
    core: 0xffb060,
    flash: 0xfff0d0,
    shock: 0xffd9a8,
    ember0: 0xffdcae,
    ember1: 0xff6a20,
    ribbon: 0xff7a2a,
    smokeRibbon: 0x554c46,
    smokeLight: 0x4e453f,
    smokeMid: 0x2b2522,
    smokeDark: 0x241f1d,
    smokeEdge: 0x120f0e,
    smokeAlpha: 0.44,
    edgeAlpha: 0.32,
  },
};
const _ribbonTarget = new THREE.Vector3();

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
// Pooled additive fireball shells (low-poly spheres with fresnel + noise)
// ---------------------------------------------------------------------------
class FireballShells {
  constructor(scene, max = SHELL_POOL) {
    this.max = max;
    this.cursor = 0;
    this.geometry = new THREE.IcosahedronGeometry(1, 2);
    this.items = [];
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uSeed: { value: 0 },
          uHeat: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vPos;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPosition.xyz);
            vPos = position;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uSeed;
          uniform float uHeat;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vPos;

          float hash31(vec3 p) {
            p = fract(p * 0.1031);
            p += dot(p, p.yzx + 33.33);
            return fract((p.x + p.y) * p.z);
          }
          float valueNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float n000 = hash31(i);
            float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
            float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
            float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
            float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
            float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
            float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
            float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
            return mix(
              mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
              mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
              f.z
            );
          }
          void main() {
            vec3 q = normalize(vPos);
            float n1 = valueNoise(q * 2.6 + vec3(uSeed, uTime * 0.85, uSeed * 1.7));
            float n2 = valueNoise(q * 6.2 + vec3(uTime * 1.5, uSeed * 0.6, -uTime * 0.7));
            float turb = n1 * 0.62 + n2 * 0.38;
            // Flip the normal on back faces so DoubleSide does not turn the
            // whole sphere into a white-hot fresnel disc.
            vec3 n = normalize(vNormal);
            if (!gl_FrontFacing) n = -n;
            float facing = clamp(dot(n, normalize(vViewDir)), 0.0, 1.0);
            float fres = pow(1.0 - facing, 2.6);
            float body = smoothstep(0.24, 0.92, turb);
            float a = (body * 0.36 + fres * 0.34 + 0.025) * uOpacity;
            if (a < 0.004) discard;
            vec3 cool = mix(vec3(0.82, 0.11, 0.012), vec3(0.95, 0.36, 0.065), turb);
            float heat = clamp(uHeat * (0.34 + 0.5 * fres) + turb * 0.18, 0.0, 1.0);
            vec3 hot = mix(cool, vec3(1.0, 0.64, 0.22), heat);
            gl_FragColor = vec4(hot, clamp(a, 0.0, 1.0));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(this.geometry, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.items.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.5,
        delay: 0,
        s0: 1,
        s1: 2,
        alpha: 1,
        heat0: 1,
        heat1: 0.1,
        seed: 0,
      });
    }
  }

  trigger(x, y, z, { delay = 0, life = 0.55, s0 = 0.8, s1 = 3.5, alpha = 0.4, heat0 = 1, heat1 = 0.1 } = {}) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    item.active = true;
    item.age = 0;
    item.life = Math.max(0.08, life);
    item.delay = Math.max(0, delay);
    item.s0 = s0;
    item.s1 = s1;
    item.alpha = alpha;
    item.heat0 = heat0;
    item.heat1 = heat1;
    item.seed = rand() * 10;
    item.mesh.position.set(x, y, z);
    item.mesh.scale.setScalar(s0);
    item.mesh.visible = false;
    item.mat.uniforms.uOpacity.value = 0;
    return item;
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      it.age += dt;
      const t = (it.age - it.delay) / it.life;
      if (t < 0) continue;
      if (t >= 1) {
        it.active = false;
        it.mesh.visible = false;
        it.mat.uniforms.uOpacity.value = 0;
        continue;
      }
      const e = 1 - Math.pow(1 - t, 2.7);
      const s = it.s0 + (it.s1 - it.s0) * e;
      it.mesh.visible = true;
      it.mesh.scale.setScalar(s);
      const rise = Math.min(1, t / 0.1);
      const fall = Math.pow(1 - t, 1.55);
      it.mat.uniforms.uOpacity.value = it.alpha * rise * fall;
      it.mat.uniforms.uTime.value = (it.age + it.delay * 0.5) * 1.35;
      it.mat.uniforms.uSeed.value = it.seed;
      it.mat.uniforms.uHeat.value = it.heat0 + (it.heat1 - it.heat0) * Math.min(1, t * 1.5);
    }
  }

  clear() {
    for (const it of this.items) {
      it.active = false;
      it.mesh.visible = false;
      it.mat.uniforms.uOpacity.value = 0;
    }
    this.cursor = 0;
  }
}

// ---------------------------------------------------------------------------
// Bouncy cosmetic chunks
// ---------------------------------------------------------------------------
class DebrisSystem {
  constructor(scene, max = 480) {
    this.max = max;
    this.cursor = 0;
    this.group = new THREE.Group();
    this.group.name = 'debris';
    scene.add(this.group);

    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.airMaterials = new Map();
    // Distinct aircraft wreckage shapes: shards, rotor/fan blades, wing/fin
    // plates, duct rings, antennas/cables and canopy glass shards. Shared
    // geometries are swapped onto the pooled meshes (no per-spawn allocation).
    this.airGeos = {
      shard: new THREE.TetrahedronGeometry(0.62, 0),
      blade: new THREE.CylinderGeometry(0.11, 0.3, 1.3, 4),
      panel: new THREE.BoxGeometry(1.3, 0.1, 0.9),
      ring: new THREE.TorusGeometry(0.48, 0.1, 5, 12),
      rod: new THREE.CylinderGeometry(0.07, 0.09, 1.2, 5),
      glass: new THREE.TetrahedronGeometry(0.45, 0),
      chunk: new THREE.IcosahedronGeometry(0.34, 0),
      flake: new THREE.BoxGeometry(0.55, 0.03, 0.4),
      ash: new THREE.BoxGeometry(0.34, 0.02, 0.22),
    };
    this.groundFn = () => 0;
    this.smoke = null;
    this.fire = null;
    // Debug/telemetry counters for tests and perf reviews.
    this.clock = 0;
    this.totalSpawned = 0;
    this.airSpawned = 0;
    this.flakeSpawned = 0;
    this.emberSpawned = 0;
    this.activeCount = 0;
    this.airborneCount = 0;
    this.peakActive = 0;
    this.peakAirborne = 0;
    this.lastProfile = 'ground';
    this.lastBurstCount = 0;
    // Short-lived world-space zones where delayed queued explosions should
    // also emit aircraft wreckage (e.g. the parent's staged carrier blasts).
    this.airZones = [];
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
        gravityScale: 1,
        drag: 0,
        flutter: 0,
        flutterPhase: 0,
        isAir: false,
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

  /** Metallic / glass / glowing-hot material variants for aircraft wreckage. */
  _airMaterial(color, kind = 'metal') {
    const key = `${kind}|${color}`;
    let m = this.airMaterials.get(key);
    if (!m) {
      if (kind === 'hot') {
        m = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.9,
          roughness: 0.44,
          metalness: 0.55,
        });
      } else if (kind === 'glass') {
        m = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.22,
          roughness: 0.12,
          metalness: 0.2,
        });
      } else if (kind === 'paper') {
        m = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.04,
          roughness: 0.96,
          metalness: 0,
          side: THREE.DoubleSide,
        });
      } else {
        m = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.78 });
      }
      this.airMaterials.set(key, m);
    }
    return m;
  }

  _shapeGeo(shape) {
    if (!shape || shape === 'box') return this.geometry;
    return this.airGeos[shape] || this.geometry;
  }

  /** Remember an aircraft wreck site so delayed blasts there use air debris. */
  markAirWreck(pos, radius = 4, duration = 1.4, opts = {}) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return;
    this.airZones.push({
      x: pos.x,
      z: pos.z,
      radius: Math.max(1, radius),
      until: this.clock + Math.max(0.1, duration),
      carrier: !!opts.carrier,
    });
    if (this.airZones.length > 8) this.airZones.shift();
  }

  /** Return the active aircraft wreck zone covering a point, or null. */
  airWreckAt(pos) {
    if (!pos || !this.airZones.length) return null;
    for (let i = this.airZones.length - 1; i >= 0; i--) {
      const z = this.airZones[i];
      if (this.clock > z.until) continue;
      if (Math.hypot(pos.x - z.x, pos.z - z.z) <= z.radius) return z;
    }
    return null;
  }

  isAirWreckAt(pos) {
    return !!this.airWreckAt(pos);
  }

  spawn({
    x,
    y,
    z,
    vx,
    vy,
    vz,
    sx,
    sy,
    sz,
    color,
    life = 3.4,
    rx = rand() * 6,
    ry = rand() * 6,
    rz = rand() * 6,
    shape = null,
    kind = null,
    spin = 1,
    gravityScale = 1,
    drag = 0,
    flutter = 0,
  }) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    const m = item.mesh;
    m.visible = true;
    m.material = kind ? this._airMaterial(color, kind) : this._material(color);
    const geo = this._shapeGeo(shape);
    if (m.geometry !== geo) m.geometry = geo;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    item.baseScale.set(sx, sy, sz);
    item.restY = Math.max(sx, sy, sz) * (shape && shape !== 'box' ? 0.28 : 0.36);
    item.vel.set(vx, vy, vz);
    item.ang.set(rr(-9, 9) * spin, rr(-9, 9) * spin, rr(-9, 9) * spin);
    item.age = 0;
    item.life = life * rr(0.8, 1.2);
    item.active = true;
    item.resting = false;
    item.gravityScale = gravityScale;
    item.drag = drag;
    item.flutter = flutter;
    item.flutterPhase = rand() * 6.28;
    item.isAir = true;
    this.totalSpawned++;
    if (shape === 'flake' || shape === 'ash') this.flakeSpawned++;
  }

  /** Slow-burning glowing embers / sparks drifting out of a blast. */
  _emberBurst(pos, count = 16, power = 1, spread = 1.5) {
    if (!this.fire || !pos) return 0;
    const n = Math.max(0, Math.min(44, Math.round(count)));
    const s = Math.max(0.5, Math.min(2.2, power));
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.25, 1.1) * spread * s;
      const sp = rr(1.2, 5.4) * Math.sqrt(s);
      const bright = i % 4 === 0;
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r0 * 0.5, Math.max(0.3, pos.y + rr(0.3, 2.2) * s), pos.z + Math.sin(a) * r0 * 0.5),
        vel: _v2.set(Math.cos(a) * sp, rr(1.8, 6.4) * s, Math.sin(a) * sp),
        life: rr(1.6, 3.8),
        size0: rr(0.06, 0.15) * Math.sqrt(s),
        size1: rr(0.02, 0.05),
        color0: bright ? '#fff0b8' : i % 3 === 0 ? '#ffb347' : '#ff8a2a',
        color1: bright ? '#ff9a36' : '#d83c00',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -1.1,
        drag: 0.85,
        sizePow: 0.6,
      });
      this.emberSpawned++;
    }
    return n;
  }

  /** Slow lingering smoke/dust wisps and ash motes that hang after a blast. */
  _airWisps(pos, count = 4, power = 1, ground = 0.65) {
    if (!this.smoke || !pos) return;
    const n = Math.max(0, Math.min(10, Math.round(count)));
    const s = Math.max(0.6, Math.min(1.8, power));
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.3, 1.6) * s;
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r0, Math.max(0.35, pos.y + rr(0.4, 2.2) * s), pos.z + Math.sin(a) * r0),
        vel: _v2.set(rr(-0.35, 0.35), rr(0.45, 1.35), rr(-0.35, 0.35)),
        life: rr(2.6, 4.6),
        size0: rr(0.9, 1.5) * s,
        size1: rr(3.4, 5.2) * s,
        color0: i % 2 === 0 ? '#6b615a' : '#857a70',
        color1: '#a99c90',
        alpha0: 0.16 + 0.06 * Math.min(1, s - 0.6),
        alpha1: 0,
        gravity: ground * 0.4,
        drag: 0.8,
        floorClamp: 0.18,
        sizePow: 0.75,
      });
    }
  }

  /** Optional soft dust puff through the shared smoke pool (wired by FX). */
  _dustPuff(x, y, z, scale = 1, color0 = '#b7aa9c', color1 = '#7a7068', alpha = 0.26) {
    if (!this.smoke) return;
    this.smoke.emit({
      pos: _v1.set(x + rr(-0.18, 0.18) * scale, Math.max(0.12, y), z + rr(-0.18, 0.18) * scale),
      vel: _v2.set(rr(-0.35, 0.35) * scale, rr(0.3, 0.9) * scale, rr(-0.35, 0.35) * scale),
      life: rr(0.5, 0.95),
      size0: rr(0.32, 0.5) * scale,
      size1: rr(1.3, 2.0) * scale,
      color0,
      color1,
      alpha0: alpha,
      alpha1: 0,
      gravity: 0.18,
      drag: 2.0,
      floorClamp: 0.1,
      sizePow: 0.68,
    });
  }

  /** Blow chunks off a freshly destroyed grid block. */
  burstBlock(block, dirX = 0, dirZ = 0, count = 4, power = 1, paletteOverride = null) {
    const palette = paletteOverride || BLOCK_TYPES[block.type].chunkColors;
    const src = block.pos || block.mesh.position;
    const cx = src.x;
    const cy = src.y;
    const cz = src.z;
    for (let i = 0; i < count; i++) {
      const dx = rr(-1, 1);
      const dy = rr(-0.3, 1);
      const dz = rr(-1, 1);
      const len = Math.hypot(dx, dz) || 1;
      const speed = rr(2.2, 7.2) * power;
      const s = i === 0 && count > 3 ? rr(0.3, 0.42) : i % 4 === 3 ? rr(0.08, 0.16) : rr(0.13, 0.3);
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
        life: 5.4,
      });
    }
    if (rand() < 0.35) {
      this._dustPuff(cx, cy, cz, 0.8 + Math.min(1, count * 0.08), '#b9ada0', '#7d736b', 0.24);
    }
    // occasional paper/ash flake shaken loose from the collapsing masonry
    if (rand() < 0.55) {
      const a = rand() * Math.PI * 2;
      this.spawn({
        x: cx + rr(-0.5, 0.5),
        y: Math.max(0.3, cy + rr(-0.2, 0.5)),
        z: cz + rr(-0.5, 0.5),
        vx: Math.cos(a) * rr(0.4, 1.8),
        vy: rr(0.8, 2.6),
        vz: Math.sin(a) * rr(0.4, 1.8),
        sx: rr(0.1, 0.2),
        sy: rr(0.02, 0.04),
        sz: rr(0.08, 0.16),
        color: rand() < 0.5 ? '#d9cfbd' : '#9a948c',
        kind: 'paper',
        shape: rand() < 0.5 ? 'flake' : 'ash',
        spin: 1.5,
        life: rr(2.6, 4.6),
        gravityScale: rr(0.14, 0.28),
        drag: rr(0.9, 1.7),
        flutter: rr(0.3, 0.7),
      });
    }
  }

  /**
   * Heavy radial chunk + flake + ember shower flung out by a blast. The
   * upward/outward burst envelope throws masonry, shards, paper/metal flakes
   * and slow glowing embers into the air before gravity and drag bring them
   * down. Pooled counts stay bounded; spark/ember/wisp emissions use the
   * shared fire/smoke particle pools.
   */
  blastBurst(pos, scale = 1, power = 1, opts = {}) {
    const countMul = opts.countMul ?? 1;
    const sizeMul = opts.sizeMul ?? 1;
    const baseCount = Math.min(62, 28 + scale * 11 + Math.max(0, power - 1) * 9);
    const count = Math.max(8, Math.min(88, Math.round(baseCount * countMul)));
    if (opts.profile === 'air') {
      // Flying-enemy blasts throw aircraft wreckage instead of masonry chunks.
      this.airBurst(pos, scale, {
        count: Math.max(8, Math.min(84, Math.round(count * 1.15))),
        carrier: !!opts.carrier,
        power,
        sizeMul: opts.carrier ? 1.32 : Math.max(0.72, sizeMul * 0.9),
      });
      return count;
    }
    this.lastProfile = 'ground';
    this.lastBurstCount = count;
    const palette = ['#8b8177', '#6c6259', '#54504c', '#3a3835', '#a8794f', '#2b2c30', '#c49a6a'];
    const flakePalette = ['#e4dbc9', '#cfc6b4', '#b8aa92', '#9ea6ad', '#d8b790', '#8d8a86'];
    const sizeBase = Math.sqrt(scale) * sizeMul;
    const flakeCount = Math.max(4, Math.round(count * 0.25));
    const hotCount = Math.max(2, Math.round(count * 0.1));
    const chunkCount = Math.max(4, count - flakeCount - hotCount);
    // 1. Tumbling masonry / metal chunks on a lofted arc.
    for (let i = 0; i < chunkCount; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(4.5, 15.8) * Math.sqrt(scale) * power;
      const s = (i < 2 ? rr(0.46, 0.86) : rr(0.2, 0.6)) * sizeBase;
      const shape = i % 6 === 0 ? 'chunk' : i % 5 === 0 ? 'shard' : 'box';
      const kind = shape === 'box' ? null : 'metal';
      this.spawn({
        x: pos.x + rr(-0.7, 0.7) * scale,
        y: Math.max(0.35, pos.y + rr(-0.3, 1.1) * scale),
        z: pos.z + rr(-0.7, 0.7) * scale,
        vx: Math.cos(a) * speed,
        vy: rr(4.6, 14.6) * Math.sqrt(scale) * power,
        vz: Math.sin(a) * speed,
        sx: s * rr(0.7, 1.7),
        sy: s * rr(0.35, 1.0),
        sz: s * rr(0.7, 1.6),
        color: palette[(rand() * palette.length) | 0],
        shape,
        kind,
        life: rr(5.4, 7.6),
        gravityScale: rr(0.72, 0.94),
        drag: rr(0.08, 0.26),
        spin: 1.15,
      });
    }
    // 2. Fluttering ash / paper / thin metal flakes that hang and tumble.
    for (let i = 0; i < flakeCount; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(2.2, 9.0) * Math.sqrt(scale) * power;
      const s = rr(0.12, 0.3) * sizeBase;
      const metal = i % 3 === 0;
      this.spawn({
        x: pos.x + rr(-0.9, 0.9) * scale,
        y: Math.max(0.4, pos.y + rr(0.0, 1.4) * scale),
        z: pos.z + rr(-0.9, 0.9) * scale,
        vx: Math.cos(a) * speed,
        vy: rr(3.6, 12.2) * Math.sqrt(scale) * power,
        vz: Math.sin(a) * speed,
        sx: s * rr(0.8, 1.7),
        sy: rr(0.02, 0.05),
        sz: s * rr(0.6, 1.4),
        color: metal ? '#9aa3ab' : flakePalette[(rand() * flakePalette.length) | 0],
        kind: metal ? 'metal' : 'paper',
        shape: i % 5 === 0 ? 'ash' : 'flake',
        spin: 1.9,
        life: rr(4.4, 7.8),
        gravityScale: rr(0.13, 0.3),
        drag: rr(1.0, 2.1),
        flutter: rr(0.35, 0.95),
      });
    }
    // 3. Glowing hot fragments that spin and cool as they fall.
    for (let i = 0; i < hotCount; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(5.0, 14.0) * Math.sqrt(scale) * power;
      const s = rr(0.07, 0.18) * sizeBase;
      this.spawn({
        x: pos.x + rr(-0.5, 0.5) * scale,
        y: Math.max(0.35, pos.y + rr(0.2, 1.2) * scale),
        z: pos.z + rr(-0.5, 0.5) * scale,
        vx: Math.cos(a) * speed,
        vy: rr(5.4, 15.5) * Math.sqrt(scale) * power,
        vz: Math.sin(a) * speed,
        sx: s * rr(0.5, 1.1),
        sy: s * rr(0.6, 1.5),
        sz: s * rr(0.5, 1.0),
        color: i % 2 === 0 ? '#ffb347' : '#ff7a1a',
        kind: 'hot',
        shape: 'shard',
        spin: 2.1,
        life: rr(2.2, 4.4),
        gravityScale: rr(0.32, 0.55),
        drag: rr(0.35, 0.7),
        flutter: rr(0.1, 0.3),
      });
    }
    // 4. Embers, sparks and lingering smoke/dust wisps in the shared pools.
    const emberCount = Math.round(14 + Math.min(22, scale * 4 + Math.max(0, power - 1) * 10));
    this._emberBurst(pos, emberCount, Math.pow(scale, 0.6) * power, Math.max(1, scale));
    this._airWisps(pos, Math.round(2 + Math.min(5, scale + power)), Math.min(1.7, Math.pow(scale, 0.55) * Math.sqrt(power)));
    return count;
  }

  /** Small light leaf/ash/pebble kick when sprinting through the street. */
  sprintKick(pos, dirX = 0, dirZ = 0, strength = 1) {
    if (!pos) return;
    if (rand() > 0.72 * Math.min(1.2, Math.max(0.3, strength))) return;
    const a = rand() * Math.PI * 2;
    const light = rand() < 0.65;
    const s = light ? rr(0.07, 0.15) : rr(0.06, 0.12);
    this.spawn({
      x: pos.x + rr(-0.22, 0.22),
      y: Math.max(0.14, pos.y + rr(0.05, 0.3)),
      z: pos.z + rr(-0.22, 0.22),
      vx: dirX * rr(1.4, 3.4) + Math.cos(a) * rr(0.5, 1.8),
      vy: rr(1.3, 3.4) * Math.max(0.5, strength),
      vz: dirZ * rr(1.4, 3.4) + Math.sin(a) * rr(0.5, 1.8),
      sx: s * rr(0.8, 1.4),
      sy: rr(0.02, 0.045),
      sz: s * rr(0.6, 1.2),
      color: light ? (rand() < 0.5 ? '#d8cdb6' : '#b1a78f') : '#8a8178',
      kind: light ? 'paper' : null,
      shape: light ? (rand() < 0.5 ? 'ash' : 'flake') : 'box',
      spin: 1.6,
      life: rr(1.1, 2.2),
      gravityScale: light ? rr(0.16, 0.32) : rr(0.8, 1.0),
      drag: light ? rr(1.0, 1.8) : rr(0.2, 0.5),
      flutter: light ? rr(0.25, 0.6) : 0,
    });
  }

  /** Dust + chunks when a collapsing block hits the ground. */
  collapseImpact(pos, blockType) {
    const palette = BLOCK_TYPES[blockType].chunkColors;
    const n = 5 + ((rand() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(1.6, 4.6);
      const s = i === 0 ? rr(0.22, 0.34) : i % 3 === 2 ? rr(0.06, 0.12) : rr(0.11, 0.26);
      this.spawn({
        x: pos.x + rr(-0.4, 0.4),
        y: Math.max(0.2, pos.y),
        z: pos.z + rr(-0.4, 0.4),
        vx: Math.cos(a) * speed,
        vy: rr(1.8, 4.4),
        vz: Math.sin(a) * speed,
        sx: s * rr(0.7, 1.4),
        sy: s * rr(0.5, 1),
        sz: s * rr(0.7, 1.3),
        color: palette[(rand() * palette.length) | 0],
        life: 5.2,
        gravityScale: rr(0.8, 0.98),
        drag: rr(0.1, 0.28),
      });
    }
    // a couple of dust/ash flakes shaken loose from the wall
    for (let i = 0; i < 2; i++) {
      const a = rand() * Math.PI * 2;
      const s = rr(0.1, 0.2);
      this.spawn({
        x: pos.x + rr(-0.45, 0.45),
        y: Math.max(0.3, pos.y + rr(0.1, 0.6)),
        z: pos.z + rr(-0.45, 0.45),
        vx: Math.cos(a) * rr(0.6, 2.2),
        vy: rr(1.6, 3.8),
        vz: Math.sin(a) * rr(0.6, 2.2),
        sx: s * rr(0.8, 1.6),
        sy: rr(0.02, 0.04),
        sz: s * rr(0.6, 1.2),
        color: i === 0 ? '#d2c7b4' : '#a29a8e',
        kind: 'paper',
        shape: 'flake',
        spin: 1.7,
        life: rr(2.1, 3.8),
        gravityScale: rr(0.14, 0.28),
        drag: rr(0.95, 1.75),
        flutter: rr(0.3, 0.65),
      });
    }
    if (rand() < 0.4) {
      this._dustPuff(pos.x, pos.y, pos.z, 0.9, '#b5a89a', '#786e67', 0.24);
    }
  }

  /** Big colorful chunks when a vehicle detonates. */
  carBurst(car) {
    const palette = car.spec.palette;
    const c = car.pos;
    const hx = car.half.x;
    const hy = car.half.y;
    const hz = car.half.z;
    const count = 34;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(3.5, 13.5);
      const up = rr(3.4, 12.0);
      const big = i < 6;
      const flake = i >= 26 && i < 32;
      const s = flake ? rr(0.12, 0.26) : big ? rr(0.42, 0.78) : rr(0.2, 0.46);
      const color = flake ? (i % 2 === 0 ? '#9aa3ab' : palette[(rand() * palette.length) | 0]) : i < 2 ? '#17181b' : palette[(rand() * palette.length) | 0];
      this.spawn({
        x: c.x + rr(-hx, hx) * 0.8,
        y: c.y + rr(-hy, hy) * 0.8,
        z: c.z + rr(-hz, hz) * 0.8,
        vx: Math.cos(a) * speed + car.vel.x * 0.35,
        vy: up + car.vel.y * 0.3,
        vz: Math.sin(a) * speed + car.vel.z * 0.35,
        sx: flake ? s * rr(0.9, 1.6) : s * rr(0.65, 1.5),
        sy: flake ? rr(0.02, 0.05) : s * rr(0.35, 0.9),
        sz: flake ? s * rr(0.7, 1.3) : s * rr(0.65, 1.6),
        color,
        kind: flake ? 'metal' : null,
        shape: flake ? 'flake' : i % 7 === 0 ? 'chunk' : null,
        life: flake ? rr(3.6, 5.8) : 6.6,
        gravityScale: flake ? rr(0.16, 0.3) : rr(0.72, 0.92),
        drag: flake ? rr(1.0, 1.8) : rr(0.1, 0.28),
        flutter: flake ? rr(0.3, 0.7) : 0,
      });
    }
    this._emberBurst(c, 20, 1.3, 1.6);
    this._airWisps(c, 3, 1.15);
  }

  /** Chunks + hot flakes + embers when a rogue drone/walker is destroyed. */
  enemyBurst(pos, scale = 1, opts = {}) {
    if (opts.profile === 'air') {
      const carrier = !!opts.carrier;
      const count = Math.max(12, Math.min(76, Math.round((opts.count ?? 18) * (carrier ? 2.7 : 1.0))));
      this.airBurst(pos, Math.max(0.7, scale * 1.15), {
        count,
        carrier,
        power: 1,
        sizeMul: carrier ? 1.22 : 0.95,
      });
      return;
    }
    this.lastProfile = 'ground';
    const count = Math.max(14, Math.min(32, Math.round(20 * Math.min(1.5, scale))));
    this.lastBurstCount = count;
    const palette = ['#2b3037', '#ff9a36', '#ff5a2a', '#8d949a', '#1c1f22', '#ffd28a'];
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(2.5, 9.4) * scale;
      const flake = i >= count - 4;
      const hot = i >= count - 7 && !flake;
      const s = flake ? rr(0.1, 0.22) : hot ? rr(0.08, 0.16) : rr(0.14, 0.34) * scale;
      this.spawn({
        x: pos.x + rr(-0.35, 0.35),
        y: pos.y + rr(-0.25, 0.45),
        z: pos.z + rr(-0.35, 0.35),
        vx: Math.cos(a) * speed,
        vy: rr(2.4, 8.2) * scale,
        vz: Math.sin(a) * speed,
        sx: flake ? s * rr(0.9, 1.5) : s * rr(0.7, 1.5),
        sy: flake ? rr(0.02, 0.045) : s * rr(0.4, 1.0),
        sz: flake ? s * rr(0.7, 1.2) : s * rr(0.7, 1.5),
        color: flake ? '#20242a' : hot ? '#ff8a2a' : palette[(rand() * palette.length) | 0],
        kind: flake ? 'metal' : hot ? 'hot' : 'metal',
        shape: flake ? 'flake' : hot ? 'shard' : i % 4 === 0 ? 'chunk' : null,
        life: flake ? rr(2.6, 4.2) : hot ? rr(1.6, 2.8) : 3.2,
        gravityScale: flake ? rr(0.16, 0.3) : rr(0.55, 0.82),
        drag: flake ? rr(1.0, 1.7) : rr(0.15, 0.4),
        flutter: flake ? rr(0.3, 0.65) : 0,
      });
    }
    this._emberBurst(pos, 10, scale, 1.1);
    this._airWisps(pos, 2, Math.min(1.2, scale + 0.25));
  }

  /**
   * Aircraft / drone wreckage burst: small gunmetal/titanium shards, bent
   * rotor/fan blades, wing/fin plates, duct rings, antenna rods, canopy glass
   * and glowing hot-core fragments. Reuses the same pooled meshes and physical
   * gravity/bounce as ground rubble, with metallic + emissive materials.
   */
  airBurst(pos, scale = 1, opts = {}) {
    if (!pos) return 0;
    const s = Math.max(0.35, Number.isFinite(scale) ? scale : 1);
    const sizeMul = Math.max(0.4, opts.sizeMul ?? 1);
    const power = Math.max(0.5, opts.power ?? 1);
    const carrier = !!opts.carrier;
    const count = Math.max(4, Math.min(90, Math.round(opts.count ?? (carrier ? 42 : 20))));
    const radius = (carrier ? 1.35 : 0.55) * s;
    const metals = ['#1c2025', '#2b3037', '#3d444d', '#59626c', '#8a949e', '#aab4bd', '#6b5a48'];
    const darks = ['#101317', '#171b20', '#242a31', '#3a3029'];
    const accents = ['#f59a1e', '#e05a1a', '#c7cdd4', '#d9822a'];
    const glass = ['#9fe8ff', '#74d4f2', '#c9f4ff', '#5fb6d8'];
    const hots = ['#ffb347', '#ff7a1a', '#ffd98a', '#ff4a12', '#ffe7c0'];
    const biasX = opts.biasX || 0;
    const biasZ = opts.biasZ || 0;
    const biasY = opts.biasY || 0;
    // Guarantee a few glowing hot-core fragments / a glass shard even for small bursts.
    const hotFloor = Math.max(1, Math.min(6, Math.round(count * 0.08)));
    for (let i = 0; i < count; i++) {
      let roll = rand() * 100;
      if (i >= count - hotFloor) roll = 97;
      else if (i === 0 && count >= 8) roll = 88;
      let shape;
      let kind = 'metal';
      let color;
      let sx;
      let sy;
      let sz;
      let life = rr(2.8, 5.2);
      let spin = 1.15;
      if (roll < (carrier ? 20 : 26)) {
        shape = 'shard';
        color = rand() < 0.3 ? darks[(rand() * darks.length) | 0] : metals[(rand() * metals.length) | 0];
        const b = rr(0.16, 0.38) * s * sizeMul;
        sx = b * rr(0.75, 1.5);
        sy = b * rr(0.35, 0.85);
        sz = b * rr(0.65, 1.45);
      } else if (roll < (carrier ? 42 : 48)) {
        shape = 'blade';
        color = rand() < 0.25 ? accents[(rand() * accents.length) | 0] : rand() < 0.5 ? darks[(rand() * darks.length) | 0] : metals[(rand() * metals.length) | 0];
        const b = rr(0.16, 0.34) * s * sizeMul * (carrier ? 1.35 : 1);
        sx = b * rr(0.35, 0.62);
        sy = b * rr(1.25, 2.1);
        sz = b * rr(0.4, 0.85);
        spin = 1.8;
      } else if (roll < (carrier ? 66 : 63)) {
        shape = 'panel';
        color = rand() < 0.22 ? accents[(rand() * accents.length) | 0] : rand() < 0.45 ? metals[(rand() * metals.length) | 0] : darks[(rand() * darks.length) | 0];
        const b = rr(0.26, 0.56) * s * sizeMul * (carrier ? 1.45 : 1);
        sx = b * rr(0.9, 1.45);
        sy = b * rr(0.16, 0.35);
        sz = b * rr(0.7, 1.15);
        life = rr(3.4, 5.8);
        spin = 0.9;
      } else if (roll < (carrier ? 76 : 70)) {
        shape = 'ring';
        color = rand() < 0.5 ? metals[(rand() * metals.length) | 0] : darks[(rand() * darks.length) | 0];
        const b = rr(0.22, 0.44) * s * sizeMul * (carrier ? 1.4 : 1);
        sx = b * rr(0.85, 1.2);
        sy = b * rr(0.85, 1.2);
        sz = b * rr(0.75, 1.15);
        spin = 1.5;
      } else if (roll < (carrier ? 86 : 84)) {
        shape = 'rod';
        color = rand() < 0.3 ? '#a98a68' : rand() < 0.4 ? darks[(rand() * darks.length) | 0] : metals[(rand() * metals.length) | 0];
        const b = rr(0.1, 0.2) * s * sizeMul * (carrier ? 1.35 : 1);
        sx = b * rr(0.55, 0.9);
        sy = b * rr(1.0, 1.9);
        sz = b * rr(0.55, 0.9);
        spin = 1.7;
      } else if (roll < (carrier ? 92 : 92)) {
        shape = 'glass';
        kind = 'glass';
        color = glass[(rand() * glass.length) | 0];
        const b = rr(0.1, 0.24) * s * sizeMul;
        sx = b * rr(0.8, 1.5);
        sy = b * rr(0.35, 0.8);
        sz = b * rr(0.7, 1.35);
        spin = 2.0;
        life = rr(2.2, 3.8);
      } else {
        shape = 'shard';
        kind = 'hot';
        color = hots[(rand() * hots.length) | 0];
        const b = rr(0.09, 0.22) * s * sizeMul;
        sx = b * rr(0.5, 1.05);
        sy = b * rr(0.6, 1.5);
        sz = b * rr(0.5, 0.95);
        spin = 1.8;
        life = rr(1.8, 3.4);
      }
      const a = rand() * Math.PI * 2;
      const speed = rr(2.4, carrier ? 9.2 : 8.0) * Math.sqrt(s) * power;
      const spLift = rr(1.4, carrier ? 6.4 : 6.8) * Math.sqrt(s) * power;
      const px = pos.x + rr(-radius, radius) + Math.cos(a) * radius * 0.5;
      const py = Math.max(0.2, pos.y + rr(-0.35, 0.55) * s);
      const pz = pos.z + rr(-radius, radius) + Math.sin(a) * radius * 0.5;
      this.spawn({
        x: px,
        y: py,
        z: pz,
        vx: Math.cos(a) * speed + biasX,
        vy: spLift + biasY,
        vz: Math.sin(a) * speed + biasZ,
        sx,
        sy,
        sz,
        color,
        life,
        shape,
        kind,
        spin,
        gravityScale: shape === 'panel' ? 0.78 : 0.86,
        drag: 0.14,
      });
      this.airSpawned++;
    }
    this._emberBurst(pos, Math.round(8 + Math.min(18, count * 0.28)), power, carrier ? 2.0 : 1.15);
    this._airWisps(pos, carrier ? 4 : 2, Math.min(1.7, 0.85 + s * 0.45));
    this.lastProfile = 'air';
    this.lastBurstCount = count;
    return count;
  }

  /** Condor Carrier wreckage: larger panels, nacelle pieces and rotor discs. */
  carrierBurst(pos, scale = 1, opts = {}) {
    return this.airBurst(pos, Math.max(1.2, scale), {
      count: 54,
      carrier: true,
      power: 1.15,
      sizeMul: 1.25,
      ...opts,
    });
  }

  update(dt) {
    this.clock += dt;
    if (this.airZones.length) {
      for (let i = this.airZones.length - 1; i >= 0; i--) {
        if (this.clock > this.airZones[i].until) this.airZones.splice(i, 1);
      }
    }
    let active = 0;
    let airborne = 0;
    for (const item of this.items) {
      if (!item.active) continue;
      const m = item.mesh;
      item.age += dt;
      if (item.age >= item.life) {
        item.active = false;
        item.isAir = false;
        m.visible = false;
        continue;
      }
      active++;
      if (!item.resting) {
        // Light flakes / ash drift and flutter; chunks get drag so the burst
        // hangs in the air instead of dropping like a stone.
        if (item.drag > 0) {
          const d = Math.exp(-item.drag * dt);
          item.vel.x *= d;
          item.vel.z *= d;
          if (item.gravityScale < 0.65) item.vel.y *= d;
        }
        if (item.flutter > 0) {
          item.flutterPhase += dt * (5.5 + item.flutter * 4.5);
          const sway = Math.cos(item.flutterPhase) * item.flutter * 7.2 * dt;
          const vx = item.vel.x;
          const vz = item.vel.z;
          const vlen = Math.hypot(vx, vz) || 1;
          item.vel.x += (-vz / vlen) * sway;
          item.vel.z += (vx / vlen) * sway;
        }
        item.vel.y -= 23 * item.gravityScale * dt;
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
            if (Math.abs(item.vel.y) < 0.9 || item.gravityScale < 0.4) {
              item.vel.y = 0;
              item.vel.x *= 0.35;
              item.vel.z *= 0.35;
              item.resting = true;
              // settle onto a stable face
              m.rotation.x = Math.round(m.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
              m.rotation.z = Math.round(m.rotation.z / (Math.PI / 2)) * (Math.PI / 2);
            }
          }
        }
        item.isAir = m.position.y > floorY + 0.5;
      } else {
        item.isAir = false;
      }
      if (item.isAir) airborne++;
      // shrink away at end of life
      const remaining = item.life - item.age;
      const fade = remaining < 0.65 ? Math.max(0, remaining / 0.65) : 1;
      m.scale.copy(item.baseScale).multiplyScalar(fade);
    }
    this.activeCount = active;
    this.airborneCount = airborne;
    if (active > this.peakActive) this.peakActive = active;
    if (airborne > this.peakAirborne) this.peakAirborne = airborne;
  }

  /** Snapshot for tests / perf review. */
  stats() {
    return {
      active: this.activeCount,
      airborne: this.airborneCount,
      peakActive: this.peakActive,
      peakAirborne: this.peakAirborne,
      max: this.max,
      spawned: this.totalSpawned,
      airSpawned: this.airSpawned,
      flakesSpawned: this.flakeSpawned,
      embersSpawned: this.emberSpawned,
      lastProfile: this.lastProfile,
      lastBurstCount: this.lastBurstCount,
    };
  }

  clear() {
    for (const item of this.items) {
      item.active = false;
      item.isAir = false;
      item.mesh.visible = false;
    }
    this.airZones.length = 0;
    this.clock = 0;
    this.totalSpawned = 0;
    this.airSpawned = 0;
    this.flakeSpawned = 0;
    this.emberSpawned = 0;
    this.activeCount = 0;
    this.airborneCount = 0;
    this.peakActive = 0;
    this.peakAirborne = 0;
    this.lastProfile = 'ground';
    this.lastBurstCount = 0;
  }
}

// ---------------------------------------------------------------------------
// Ambient life: night embers/fireflies, windblown scraps, night birds, steam
// ---------------------------------------------------------------------------
// Four vent rows per 139.2 m chunk so vents repeat deterministically along the
// corridor. Everything here shares the existing smoke/fire pools and only adds
// four draw calls (motes, fireflies, scraps, birds).
const VENT_SPACING = 34.8;
const VENT_CANDIDATES = [0, 1, -1, 2, -2];
const MOTES_HALF = 13;
const SCRAP_HALF = 17;
const SCRAP_COLORS = [0xf1e6cf, 0xe9dfc7, 0xf6f2e6, 0xdccba6, 0xc9b58a, 0xb8a98c, 0x9fae86];
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

function hash01(v) {
  const s = Math.sin(v * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const ventHash = (n, salt) => hash01(n * 1.37 + salt * 19.19);

/**
 * Cheap drifting embers / glowing dust motes around the camera at night.
 * Positions wrap relative to the camera so the field streams past without
 * allocations.
 */
class AmbientMotes {
  constructor(scene, { count = 176, renderOrder = 5 } = {}) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.windX = 0;
    this.windZ = 0;
    this.reseed = false;

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);

    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const ember = col('#ffb84e');
    const gold = col('#ffd98a');
    const cyan = col('#8fe9ff');
    const firefly = col('#a8ff7a');
    const palette = [ember, gold, cyan, firefly];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      this.positions[i3] = rr(-MOTES_HALF, MOTES_HALF);
      this.positions[i3 + 1] = rr(0.3, 8.2);
      this.positions[i3 + 2] = rr(-MOTES_HALF, MOTES_HALF);
      const c = palette[i % palette.length];
      const bright = rr(0.8, 1.0);
      colors[i3] = c.r * bright;
      colors[i3 + 1] = c.g * bright;
      colors[i3 + 2] = c.b * bright;
      sizes[i] = rr(0.05, 0.115);
      alphas[i] = rr(0.28, 0.68);
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = rr(1.6, 3.8);
    }
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    this.phases = phases;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 600 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aPhase;
        attribute float aSpeed;
        uniform float uScale;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = length(mvPosition.xyz);
          float nearFade = smoothstep(1.0, 2.2, dist);
          float twinkle = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
          float maxPx = max(3.2, uScale * 0.009);
          gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 1.0, maxPx);
          vColor = aColor;
          vAlpha = aAlpha * (0.3 + 0.7 * twinkle) * nearFade;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = (1.0 - smoothstep(0.05, 0.5, d)) * vAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);
  }

  update(dt, camera, time, groundFn) {
    const cam = camera.position;
    const pos = this.positions;
    const phases = this.phases;
    const windX = this.windX;
    const windZ = this.windZ;
    const camY = cam.y + 0.8;
    const groundY = (groundFn ? Math.max(groundFn(cam.x, cam.z), 0) : 0) + 0.22;

    if (this.reseed) {
      this.reseed = false;
      for (let i = 0; i < this.count; i++) {
        const i3 = i * 3;
        pos[i3] = cam.x + rr(-MOTES_HALF, MOTES_HALF);
        pos[i3 + 1] = groundY + rr(0.1, 7.2);
        pos[i3 + 2] = cam.z + rr(-MOTES_HALF, MOTES_HALF);
      }
    }

    const span = MOTES_HALF * 2;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const ph = phases[i];
      let x = pos[i3] + (windX + Math.sin(time * 0.7 + ph) * 0.22) * dt;
      let y = pos[i3 + 1] + (Math.sin(time * 0.55 + ph * 1.7) * 0.12 + 0.045) * dt;
      let z = pos[i3 + 2] + (windZ + Math.cos(time * 0.63 + ph * 0.8) * 0.22) * dt;

      let w = x - cam.x + MOTES_HALF;
      w -= Math.floor(w / span) * span;
      x = cam.x + w - MOTES_HALF;

      w = z - cam.z + MOTES_HALF;
      w -= Math.floor(w / span) * span;
      z = cam.z + w - MOTES_HALF;

      w = y - camY + 4.2;
      w -= Math.floor(w / 8.4) * 8.4;
      y = camY + w - 4.2;
      if (y < groundY) y += 8.4;

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

/**
 * Small flock of glowing fireflies drifting low over the street/park edges.
 * One 24-point additive draw call wrapped around the camera.
 */
class NightFireflies {
  constructor(scene, { count = 24, renderOrder = 5 } = {}) {
    this.count = count;
    this.half = 16;
    this.positions = new Float32Array(count * 3);
    this.reseed = true;

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);

    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const palette = [col('#d9ff7a'), col('#ffe08a'), col('#8ff0ff'), col('#ffb45a')];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const c = palette[i % palette.length];
      const bright = rr(0.8, 1.0);
      colors[i3] = c.r * bright;
      colors[i3 + 1] = c.g * bright;
      colors[i3 + 2] = c.b * bright;
      sizes[i] = rr(0.075, 0.15);
      alphas[i] = rr(0.45, 0.85);
      phases[i] = rand() * Math.PI * 2;
    }
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 600 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aPhase;
        uniform float uScale;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = length(mvPosition.xyz);
          float pulse = pow(0.5 + 0.5 * sin(uTime * 2.1 + aPhase * 4.7), 1.6);
          float maxPx = max(5.0, uScale * 0.012);
          gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 1.5, maxPx);
          vColor = aColor;
          vAlpha = aAlpha * (0.28 + 0.72 * pulse) * smoothstep(0.8, 2.2, dist) * (1.0 - smoothstep(34.0, 48.0, dist));
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = (1.0 - smoothstep(0.02, 0.5, d)) * vAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);

    this.items = [];
    for (let i = 0; i < count; i++) {
      this.items.push({ x: 0, y: 1.2, z: 0, phase: rand() * Math.PI * 2, drift: rr(0.5, 1.3) });
    }
  }

  update(dt, camera, time, groundFn) {
    const cam = camera.position;
    const half = this.half;
    const span = half * 2;
    const items = this.items;
    const pos = this.positions;

    if (this.reseed) {
      this.reseed = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        it.x = cam.x + rr(-half, half);
        it.z = cam.z + rr(-half, half);
        const gy = Math.max(groundFn ? groundFn(it.x, it.z) : 0, 0);
        it.y = gy + rr(0.5, 3.0);
      }
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const ph = it.phase;
      it.x += (Math.sin(time * 0.63 * it.drift + ph) * 0.75 + Math.cos(time * 1.37 + ph * 1.7) * 0.4) * dt;
      it.z += (Math.cos(time * 0.51 * it.drift + ph * 0.8) * 0.75 + Math.sin(time * 1.21 + ph) * 0.4) * dt;
      let y = it.y + (Math.sin(time * 0.92 * it.drift + ph * 2.3) * 0.38 + 0.1) * dt;

      let w = it.x - cam.x + half;
      w -= Math.floor(w / span) * span;
      it.x = cam.x + w - half;
      w = it.z - cam.z + half;
      w -= Math.floor(w / span) * span;
      it.z = cam.z + w - half;

      const gy = Math.max(groundFn ? groundFn(it.x, it.z) : 0, 0);
      if (y < gy + 0.35) y += 2.8;
      else if (y > gy + 3.6) y = gy + 0.4;
      it.y = y;

      const i3 = i * 3;
      pos[i3] = it.x;
      pos[i3 + 1] = it.y;
      pos[i3 + 2] = it.z;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

/**
 * Pooled paper/leaf scraps tumbling low along the street. One InstancedMesh
 * (single draw call) with cheap per-scrap wrap around the camera.
 */
class PaperScraps {
  constructor(scene, { count = 14 } = {}) {
    this.count = count;
    this.geometry = new THREE.PlaneGeometry(0.24, 0.15);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0,
      emissive: 0x1b2233,
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    scene.add(this.mesh);

    this.items = [];
    for (let i = 0; i < count; i++) {
      _tmpColor.copy(col(SCRAP_COLORS[i % SCRAP_COLORS.length]));
      this.mesh.setColorAt(i, _tmpColor);
      this.items.push({
        x: 0,
        y: 0,
        z: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        age: 0,
        life: 1,
        phase: rand() * Math.PI * 2,
        spinX: rr(-3.4, 3.4),
        spinY: rr(-2.2, 2.2),
        spinZ: rr(-4.2, 4.2),
        scaleX: rr(0.7, 1.3),
        scaleZ: rr(0.75, 1.25),
        hover: rr(0.16, 0.78),
        bob: rr(0.05, 0.2),
        windK: rr(0.7, 1.35),
      });
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.windX = 0;
    this.windZ = 0;
    this.gust = 0;
    this.reseed = true;
  }

  _respawn(it, camX, camZ, groundFn, initial) {
    const a = rand() * Math.PI * 2;
    const r = initial ? rr(2, 15) : rr(5, 16);
    it.x = camX + Math.cos(a) * r;
    it.z = camZ + Math.sin(a) * r;
    const gy = Math.max(groundFn ? groundFn(it.x, it.z) : 0, 0);
    it.y = gy + it.hover + rr(0.05, 0.35);
    it.age = initial ? rr(0, 1.5) : 0;
    it.life = rr(10, 22);
    it.rx = rand() * 6.283;
    it.ry = rand() * 6.283;
    it.rz = rand() * 6.283;
  }

  update(dt, camera, time, groundFn) {
    const cam = camera.position;
    const items = this.items;
    if (this.reseed) {
      this.reseed = false;
      for (let i = 0; i < items.length; i++) this._respawn(items[i], cam.x, cam.z, groundFn, true);
    }
    const windX = this.windX;
    const windZ = this.windZ;
    const gustK = 1 + this.gust * 0.85;
    const span = SCRAP_HALF * 2;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.age += dt;
      if (it.age >= it.life) {
        this._respawn(it, cam.x, cam.z, groundFn, false);
      }
      const w = it.windK * gustK;
      it.x += (windX * w + Math.sin(time * 1.7 + it.phase) * 0.55) * dt;
      it.z += (windZ * w + Math.cos(time * 1.3 + it.phase * 1.4) * 0.55) * dt;

      let dx = it.x - cam.x + SCRAP_HALF;
      dx -= Math.floor(dx / span) * span;
      dx -= SCRAP_HALF;
      it.x = cam.x + dx;

      let dz = it.z - cam.z + SCRAP_HALF;
      dz -= Math.floor(dz / span) * span;
      dz -= SCRAP_HALF;
      it.z = cam.z + dz;

      const gy = Math.max(groundFn ? groundFn(it.x, it.z) : 0, 0);
      const targetY = Math.max(gy + 0.07, gy + it.hover + Math.sin(time * 1.9 + it.phase * 2.1) * it.bob);
      it.y += (targetY - it.y) * Math.min(1, dt * 2.4);

      it.rx += it.spinX * dt * gustK;
      it.ry += it.spinY * dt * gustK;
      it.rz += it.spinZ * dt * gustK;

      const fadeIn = Math.min(1, it.age / 0.5);
      const fadeOut = Math.min(1, (it.life - it.age) / 0.9);
      const edge = Math.min(SCRAP_HALF - Math.abs(dx), SCRAP_HALF - Math.abs(dz)) / 4;
      const k = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut, edge)));
      _dummy.position.set(it.x, it.y, it.z);
      _dummy.rotation.set(it.rx, it.ry, it.rz);
      _dummy.scale.set(it.scaleX * k, 0.85 * k, it.scaleZ * k);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Small flock of distant night birds drawn as point-sprite silhouette glyphs.
 * Cheap: 7 points, one draw call, orbiting a lazy anchor that trails the camera.
 */
class BirdFlock {
  constructor(scene, { count = 7, renderOrder = 1 } = {}) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.rings = [];
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 13 + (i % 3) * 3.4 + rr(-1.5, 1.5);
      const phase = rand() * Math.PI * 2;
      phases[i] = rand();
      sizes[i] = rr(0.85, 1.2);
      this.rings.push({
        angle,
        radius,
        alt: (i % 3 - 1) * 1.4 + rr(-0.6, 0.6),
        phase,
      });
    }

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScale: { value: 600 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uScale;
        uniform float uTime;
        varying float vAlpha;
        varying float vFlap;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = length(mvPosition.xyz);
          float maxPx = max(8.0, uScale * 0.016);
          gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 4.0, maxPx);
          vFlap = sin(uTime * 3.1 + aPhase * 6.283);
          vAlpha = 0.56 * smoothstep(4.0, 10.0, dist) * (1.0 - smoothstep(90.0, 150.0, dist));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vFlap;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          p.y = -p.y;
          vec2 q = vec2(abs(p.x), p.y);
          vec2 a = vec2(0.0, -0.08);
          vec2 b = vec2(0.92, 0.10 + vFlap * 0.45);
          vec2 pa = q - a;
          vec2 ba = b - a;
          float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
          float d = length(pa - ba * h);
          float wing = 1.0 - smoothstep(0.05, 0.11, d);
          float body = 1.0 - smoothstep(0.06, 0.13, length(q - vec2(0.02, -0.06)));
          float alpha = max(wing, body) * vAlpha;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(0.16, 0.19, 0.3, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    scene.add(this.points);

    this.anchorX = 0;
    this.anchorZ = 0;
    this.anchorY = 18;
    this.anchored = false;
    this.reanchor = false;
  }

  update(dt, camera, time) {
    const cam = camera.position;
    if (this.reanchor) {
      this.reanchor = false;
      this.anchored = false;
    }
    if (!this.anchored) {
      this.anchorX = cam.x;
      this.anchorZ = cam.z;
      this.anchorY = Math.max(17, cam.y + 9);
      this.anchored = true;
    }
    const follow = 1 - Math.exp(-0.55 * dt);
    this.anchorX += (cam.x - this.anchorX) * follow;
    this.anchorZ += (cam.z - this.anchorZ) * follow;
    const targetAlt = Math.max(17, cam.y + 9);
    this.anchorY += (targetAlt - this.anchorY) * (1 - Math.exp(-0.35 * dt));

    const pos = this.positions;
    const orbit = time * 0.13;
    for (let i = 0; i < this.count; i++) {
      const b = this.rings[i];
      const ang = orbit + b.angle;
      const r = b.radius + Math.sin(time * 0.21 + b.phase) * 1.8;
      const i3 = i * 3;
      pos[i3] = this.anchorX + Math.cos(ang) * r;
      pos[i3 + 1] = this.anchorY + b.alt + Math.sin(time * 0.47 + b.phase * 1.3) * 1.1;
      pos[i3 + 2] = this.anchorZ + Math.sin(ang) * r;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

/**
 * Owns the ambient layer and its timers: wind drift, gusts, deterministic
 * street vents (steam through the existing smoke pool) and the three ambient
 * draw calls above. Keeps running in the menu because main.js calls FX.update
 * from both stepSimulation and updateMenu.
 */
class AmbientLife {
  constructor(scene, smoke) {
    this.smoke = smoke;
    this.motes = new AmbientMotes(scene, 176);
    this.fireflies = new NightFireflies(scene, 24);
    this.paper = new PaperScraps(scene, 14);
    this.birds = new BirdFlock(scene, 7);
    this.time = 0;
    this.windX = 0.5;
    this.windZ = -0.95;
    this.gust = 0;
    this.gustTime = 0;
    this.gustIn = rr(2.4, 5.0);
    this.ventIn = rr(1.0, 2.2);
    this.confettiIn = rr(2.5, 5.0);
  }

  setViewport(scale) {
    this.motes.material.uniforms.uScale.value = scale;
    this.fireflies.material.uniforms.uScale.value = scale;
    this.birds.material.uniforms.uScale.value = scale;
  }

  update(dt, camera, groundFn) {
    this.time += dt;
    const t = this.time;

    let wx = 0.5 + Math.sin(t * 0.19) * 0.34 + Math.sin(t * 0.071 + 1.8) * 0.22;
    let wz = -0.95 + Math.sin(t * 0.13 + 0.7) * 0.45;

    this.gustIn -= dt;
    if (this.gustIn <= 0) {
      this.gustIn = rr(4.5, 8.5);
      this.gustTime = rr(1.25, 1.9);
      this._emitGustDust(camera, groundFn, wx, wz);
    }
    let gust = 0;
    if (this.gustTime > 0) {
      this.gustTime = Math.max(0, this.gustTime - dt);
      gust = Math.sin(Math.min(1, this.gustTime / 1.6) * Math.PI);
      if (gust < 0) gust = 0;
    }
    this.gust = gust;
    const breeze = 1 + gust * 1.35;
    this.windX = wx * breeze;
    this.windZ = wz * breeze;

    this.motes.windX = this.windX * 0.5;
    this.motes.windZ = this.windZ * 0.5;
    this.motes.material.uniforms.uTime.value = t;
    this.motes.update(dt, camera, t, groundFn);

    this.fireflies.material.uniforms.uTime.value = t;
    this.fireflies.update(dt, camera, t, groundFn);

    this.paper.windX = this.windX;
    this.paper.windZ = this.windZ;
    this.paper.gust = gust;
    this.paper.update(dt, camera, t, groundFn);

    this.birds.material.uniforms.uTime.value = t;
    this.birds.update(dt, camera, t);

    this._updateVents(dt, camera, groundFn);

    this.confettiIn -= dt;
    if (this.confettiIn <= 0) {
      this.confettiIn = rr(3.0, 5.5);
      this._emitConfetti(camera, groundFn);
    }
  }

  /** Deterministic street vent spots every ~35 m with low-alpha steam puffs. */
  _updateVents(dt, camera, groundFn) {
    this.ventIn -= dt;
    if (this.ventIn > 0) return;
    this.ventIn = rr(1.2, 2.5);
    const base = Math.round(camera.position.z / VENT_SPACING);
    for (let c = 0; c < VENT_CANDIDATES.length; c++) {
      const n = base + VENT_CANDIDATES[c];
      if (ventHash(n, 3) > 0.78) continue;
      const sign = ventHash(n, 1) < 0.5 ? -1 : 1;
      const x = sign * (6.2 + ventHash(n, 2) * 7.2);
      const z = n * VENT_SPACING + (ventHash(n, 4) - 0.5) * 10;
      const dx = x - camera.position.x;
      const dz = z - camera.position.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 < 9 || dist2 > 40 * 40) continue;
      let gy = 0;
      if (groundFn) {
        gy = groundFn(x, z);
        if (gy < -0.4 || gy > 1.0) continue;
      }
      const count = 2 + ((rand() * 2) | 0);
      for (let i = 0; i < count; i++) {
        this.smoke.emit({
          pos: _v1.set(x + rr(-0.16, 0.16), gy + rr(0.06, 0.16), z + rr(-0.16, 0.16)),
          vel: _v2.set(this.windX * 0.45 + rr(-0.18, 0.18), rr(0.6, 1.35), this.windZ * 0.45 + rr(-0.18, 0.18)),
          life: rr(1.3, 2.3),
          size0: rr(0.34, 0.52),
          size1: rr(1.5, 2.4),
          color0: i === 0 ? '#eef3f7' : '#dfe7ec',
          color1: '#c3ced6',
          alpha0: rr(0.13, 0.19),
          alpha1: 0,
          gravity: 0.32,
          drag: 1.25,
          floorClamp: gy + 0.04,
          sizePow: 0.72,
        });
      }
      // Every so often a broken manhole cover blows a taller steam column.
      if (ventHash(n, 5) < 0.24) {
        const burstCount = 5 + ((rand() * 3) | 0);
        for (let i = 0; i < burstCount; i++) {
          this.smoke.emit({
            pos: _v1.set(x + rr(-0.22, 0.22), gy + rr(0.08, 0.3), z + rr(-0.22, 0.22)),
            vel: _v2.set(this.windX * 0.5 + rr(-0.35, 0.35), rr(1.8, 3.4), this.windZ * 0.5 + rr(-0.35, 0.35)),
            life: rr(1.6, 2.9),
            size0: rr(0.45, 0.7),
            size1: rr(2.4, 3.8),
            color0: i % 2 === 0 ? '#f2f6f9' : '#e2e9ee',
            color1: '#c8d2d9',
            alpha0: rr(0.15, 0.22),
            alpha1: 0,
            gravity: 0.42,
            drag: 0.95,
            floorClamp: gy + 0.05,
            sizePow: 0.7,
          });
        }
      }
      return;
    }
  }

  /** A few coloured paper flecks tumbling on the breeze near the street. */
  _emitConfetti(camera, groundFn) {
    const count = 3 + ((rand() * 3) | 0);
    for (let i = 0; i < count; i++) {
      const a = rand() * TAU;
      const r = rr(3, 12);
      const x = camera.position.x + Math.cos(a) * r;
      const z = camera.position.z + Math.sin(a) * r;
      let gy = 0;
      if (groundFn) {
        gy = groundFn(x, z);
        if (gy < -0.4 || gy > 1.2) continue;
      }
      const color = CONFETTI_COLORS[(rand() * CONFETTI_COLORS.length) | 0];
      this.smoke.emit({
        pos: _v1.set(x, gy + rr(2.2, 5.6), z),
        vel: _v2.set(this.windX * rr(0.5, 1.1) + rr(-0.6, 0.6), rr(-0.4, 0.2), this.windZ * rr(0.5, 1.1) + rr(-0.6, 0.6)),
        life: rr(3.2, 5.6),
        size0: rr(0.08, 0.16),
        size1: rr(0.07, 0.14),
        color0: color,
        color1: color,
        alpha0: rr(0.5, 0.75),
        alpha1: 0,
        gravity: -1.4,
        drag: 1.6,
        floorClamp: gy + 0.04,
        sizePow: 0.9,
      });
    }
  }

  /** Short wind gust: a low dust streak skating across the central asphalt. */
  _emitGustDust(camera, groundFn, wx, wz) {
    const len = Math.hypot(wx, wz) || 1;
    const dirX = wx / len;
    const dirZ = wz / len;
    const side = rand() < 0.5 ? -1 : 1;
    const lat = side * rr(2.5, 9);
    const startX = Math.max(-13.5, Math.min(13.5, camera.position.x - dirX * rr(4, 9) - dirZ * lat));
    const startZ = camera.position.z - dirZ * rr(4, 9) + dirX * lat;
    let gy = 0;
    if (groundFn) {
      gy = groundFn(startX, startZ);
      if (gy < -0.4 || gy > 1.5) return;
    }
    const speed = rr(5.5, 8.5);
    for (let i = 0; i < 4; i++) {
      this.smoke.emit({
        pos: _v1.set(
          startX + dirX * i * 1.1 + rr(-0.4, 0.4),
          gy + rr(0.12, 0.34),
          startZ + dirZ * i * 1.1 + rr(-0.4, 0.4),
        ),
        vel: _v2.set(dirX * speed + rr(-0.5, 0.5), rr(0.1, 0.45), dirZ * speed + rr(-0.5, 0.5)),
        life: rr(0.75, 1.15),
        size0: rr(0.45, 0.7),
        size1: rr(1.8, 2.9),
        color0: '#cdc3b4',
        color1: '#b4ab9e',
        alpha0: rr(0.08, 0.13),
        alpha1: 0,
        gravity: 0.05,
        drag: 1.1,
        floorClamp: gy + 0.08,
        sizePow: 0.7,
      });
    }
  }

  clear() {
    this.gust = 0;
    this.gustTime = 0;
    this.gustIn = rr(2.0, 4.5);
    this.ventIn = rr(0.8, 1.8);
    this.confettiIn = rr(2.5, 5.0);
    this.motes.reseed = true;
    this.fireflies.reseed = true;
    this.paper.reseed = true;
    this.birds.reanchor = true;
  }
}

// ---------------------------------------------------------------------------
// FX facade: particles, rings, flashes, transient lights
// ---------------------------------------------------------------------------
export class FX {
  constructor(scene, glowTexture) {
    this.scene = scene;
    this.glowTexture = glowTexture;

    this.smoke = new ParticleSystem(scene, { max: 720, additive: false, softness: 0.06, renderOrder: 4 });
    this.fire = new ParticleSystem(scene, { max: 940, additive: true, softness: 0.14, renderOrder: 6 });
    this.debris = new DebrisSystem(scene, 440);
    this.debris.smoke = this.smoke;
    this.debris.fire = this.fire;
    this.ambient = new AmbientLife(scene, this.smoke);
    this.shells = new FireballShells(scene, SHELL_POOL);

    // shockwave rings on the ground
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.8, 1.0, 72);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) {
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

    // pooled additive torus halos: expanding air rings for player ground slams
    this.slamHalos = [];
    this.slamHaloCursor = 0;
    const haloGeo = new THREE.TorusGeometry(1, 0.035, 6, 48);
    haloGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x8fe9ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(haloGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 7;
      scene.add(mesh);
      this.slamHalos.push({ mesh, mat, active: false, age: 0, life: 0.5, delay: 0, s0: 1, s1: 1, alpha: 1 });
    }

    // radial flash sprites
    this.flashes = [];
    for (let i = 0; i < 16; i++) {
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
    for (let i = 0; i < 6; i++) {
      const light = new THREE.PointLight(0xff9b45, 0, 34, 2);
      light.position.set(0, -50, 0);
      scene.add(light);
      this.lights.push({ light, active: false, age: 0, life: 0.4, delay: 0, peak: 0, priority: 0 });
    }
    this.lightCursor = 0;
    this.ringCursor = 0;
    this.flashCursor = 0;
    this.pixelScale = 600;

    // persistent scorch marks left on the ground by blasts
    this.decals = [];
    this.decalCursor = 0;
    const scorchCanvas = document.createElement('canvas');
    scorchCanvas.width = 128;
    scorchCanvas.height = 128;
    const sctx = scorchCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    sg.addColorStop(0, 'rgba(10,8,7,0.95)');
    sg.addColorStop(0.45, 'rgba(16,12,10,0.72)');
    sg.addColorStop(0.78, 'rgba(22,16,12,0.28)');
    sg.addColorStop(1, 'rgba(22,16,12,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const scorchTex = new THREE.CanvasTexture(scorchCanvas);
    this.scorchTex = scorchTex;
    const decalGeo = new THREE.PlaneGeometry(1, 1);
    decalGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: scorchTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.decals.push({ mesh, mat, active: false, age: 0, life: 26, alpha: 0.62 });
    }

    // pooled glowing blast streaks (stretched additive needles)
    this.streaks = [];
    this.streakCursor = 0;
    const streakGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < STREAK_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe0a0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(streakGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      scene.add(mesh);
      this.streaks.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.3,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        len: 1,
        thick: 0.06,
        alpha: 1,
      });
    }

    // pooled rocket exhaust ribbons: additive core line + soft normal-blend smoke line
    this.rocketRibbons = [];
    this.rocketRibbonCursor = 0;
    this.smokeRibbons = [];
    this.smokeRibbonCursor = 0;
    const ribbonGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < ROCKET_RIBBON_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: glowTexture,
        color: 0xffa24a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(ribbonGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      scene.add(mesh);
      this.rocketRibbons.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.17,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        len: 1,
        thick: 0.2,
        alpha: 0.82,
      });
    }
    for (let i = 0; i < SMOKE_RIBBON_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: glowTexture,
        color: 0xd8cec0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(ribbonGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      scene.add(mesh);
      this.smokeRibbons.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 0.42,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        len: 1,
        thick: 0.55,
        alpha: 0.18,
      });
    }
    // rocket trail / launch telemetry (tests + perf review)
    this.rocketFxStats = {
      trailTicks: 0,
      styles: { r6: 0, wasp: 0, rocketeer: 0, behemoth: 0 },
      launches: 0,
      launchBursts: 0,
      ribbons: 0,
      smokeRibbons: 0,
      shockDiamonds: 0,
      embers: 0,
      smokePuffs: 0,
    };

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

    // pooled jagged lightning beams: one LineSegments draw call while active
    this.zapPositions = new Float32Array(ZAP_MAX_BEAMS * ZAP_SEGMENTS * 2 * 3);
    this.zapColors = new Float32Array(ZAP_MAX_BEAMS * ZAP_SEGMENTS * 2 * 3);
    this.zapGeometry = new THREE.BufferGeometry();
    const zapPosAttr = new THREE.BufferAttribute(this.zapPositions, 3);
    const zapColAttr = new THREE.BufferAttribute(this.zapColors, 3);
    zapPosAttr.setUsage(THREE.DynamicDrawUsage);
    zapColAttr.setUsage(THREE.DynamicDrawUsage);
    this.zapGeometry.setAttribute('position', zapPosAttr);
    this.zapGeometry.setAttribute('color', zapColAttr);
    this.zapMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.zapLines = new THREE.LineSegments(this.zapGeometry, this.zapMaterial);
    this.zapLines.frustumCulled = false;
    this.zapLines.renderOrder = 8;
    this.zapLines.visible = false;
    scene.add(this.zapLines);
    this.zapBeams = [];
    for (let i = 0; i < ZAP_MAX_BEAMS; i++) {
      this.zapBeams.push({
        active: false,
        age: 0,
        life: 0.16,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        color: new THREE.Color(1, 1, 1),
        seed: 0,
      });
    }
    this.zapCursor = 0;
    this._zapWasActive = false;

    // grenade trail spin state
    this._grenadeSpin = 0;
    this._grenadeSpark = false;

    // jetpack exhaust emitters (accumulator + pooled light / streak / smoke cadence)
    this._jetAcc = 0;
    this._jetLightT = 0;
    this._jetStreakAcc = 0;
    this._jetSmokeAcc = 0;
    this._jetSparkAcc = 0;
    // telemetry for jetpack ignition bursts (tests / perf review)
    this.jetIgniteBursts = 0;
    this.jetIgniteParticles = 0;
    this.jetIgniteStreaks = 0;
    this.jetIgniteRings = 0;
    this.lastJetIgnite = null;
    this._jetFrameParticles = 0;

    // Optional debris profile override while an enemy death is being resolved
    // (e.g. 'air' for flying enemies); null -> ground rubble.
    this._debrisProfile = null;
    this._debrisCarrier = false;
  }

  setViewport(camera, drawingBufferHeight) {
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    this.pixelScale = drawingBufferHeight / (2 * Math.tan(fovRad / 2));
    this.smoke.material.uniforms.uScale.value = this.pixelScale;
    this.fire.material.uniforms.uScale.value = this.pixelScale;
    this.ambient.setViewport(this.pixelScale);
  }

  // ---- emitters -----------------------------------------------------------

  explosion(pos, radius = 5.6, opts = {}) {
    if (!pos) return;
    const r = Number.isFinite(radius) && radius > 0 ? radius : 5.6;
    const scale = r / 5.6;
    const visual = Math.max(0.62, scale);
    const power = Math.max(0.4, Number.isFinite(opts.power) ? opts.power : 1);
    const stomp = !!opts.stomp;
    const fireMul = stomp ? 0.32 : 1;
    const countK = Math.max(0.72, Math.pow(visual, 1.1) * Math.pow(power, 0.82));
    const big = r >= 8.5 && !stomp;
    const huge = r >= 10.5 && !stomp;
    const baseY = Math.max(0.16, pos.y);
    const groundY = Math.max(this._groundRingY(pos, 0.07), CANAL.water + 0.04);
    const p = _v1;
    const v = _v2;

    // 1. Fireball shells: hot core, expanding body, delayed rolling lobes
    if (!stomp) {
      this._triggerShell(pos.x, baseY + 0.12 * visual, pos.z, {
        life: 0.46 + 0.08 * visual,
        s0: 0.7 * visual,
        s1: r * 0.5,
        alpha: 0.5,
        heat0: 1,
        heat1: 0.3,
      });
      this._triggerShell(pos.x, baseY + 0.4 * visual, pos.z, {
        delay: 0.035,
        life: 0.68 + 0.12 * visual,
        s0: 0.5 * visual,
        s1: r * (big ? 0.86 : 0.72),
        alpha: 0.34,
        heat0: 0.82,
        heat1: 0.06,
      });
      if (scale >= 1.12 || power >= 1.15) {
        this._triggerShell(pos.x, baseY + 0.06, pos.z, {
          life: 0.3,
          s0: 0.45 * visual,
          s1: r * 0.38,
          alpha: 0.54,
          heat0: 1,
          heat1: 0.45,
        });
      }
      if (big) {
        const a = rand() * TAU;
        for (let i = 0; i < 2; i++) {
          const off = (i === 0 ? 1 : -1) * r * 0.14;
          this._triggerShell(pos.x + Math.cos(a) * off, baseY + rr(0.55, 1.5) * visual, pos.z + Math.sin(a) * off, {
            delay: 0.14 + i * 0.1,
            life: 0.62 + i * 0.1,
            s0: 0.5 * visual,
            s1: r * rr(0.58, 0.72),
            alpha: 0.3,
            heat0: 0.75,
            heat1: 0.05,
          });
        }
        if (huge) {
          this._triggerShell(pos.x, baseY + r * 0.32, pos.z, {
            delay: 0.24,
            life: 0.8,
            s0: r * 0.2,
            s1: r * 0.62,
            alpha: 0.26,
            heat0: 0.65,
            heat1: 0.03,
          });
        }
      }
    }

    // 2. Great bloom of fire
    const fireCount = Math.round(36 * countK * fireMul);
    for (let i = 0; i < fireCount; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      let dy = u;
      dy = dy * 0.75 + 0.25;
      const dz = sr * Math.sin(th);
      const speed = rr(2.8, 10.4) * Math.sqrt(visual) * power;
      const startR = rr(0.1, 0.62) * visual;
      this.fire.emit({
        pos: p.set(pos.x + dx * startR, Math.max(0.15, pos.y + Math.abs(dy) * startR * 0.7), pos.z + dz * startR),
        vel: v.set(dx * speed, Math.max(0.3, dy) * speed * 0.82 + 1.4, dz * speed),
        life: rr(0.42, 0.98),
        size0: rr(0.95, 1.9) * visual,
        size1: rr(2.4, 4.2) * visual,
        color0: i % 5 === 0 ? '#ffd489' : i % 2 === 0 ? '#ff9a36' : '#f27a1e',
        color1: i % 4 === 0 ? '#e84a08' : '#b72600',
        alpha0: 0.56,
        alpha1: 0,
        gravity: 1.8,
        drag: 3.0,
        floorClamp: 0.1,
        sizePow: 0.55,
      });
    }
    // hot fast core
    const coreCount = Math.round(9 * Math.max(0.7, Math.sqrt(countK)) * fireMul);
    for (let i = 0; i < coreCount; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.1, 0.95);
      const speed = rr(6, 14) * Math.sqrt(visual) * power;
      this.fire.emit({
        pos: p.set(pos.x, Math.max(0.2, pos.y + 0.1), pos.z),
        vel: v.set(Math.cos(a) * speed, up * speed, Math.sin(a) * speed),
        life: rr(0.24, 0.48),
        size0: rr(1.0, 1.55) * visual,
        size1: rr(2.0, 2.9) * visual,
        color0: '#ffe0a0',
        color1: '#ff4a0c',
        alpha0: 0.68,
        alpha1: 0,
        drag: 4.0,
        sizePow: 0.5,
      });
    }

    // 3. Hot sparks
    const sparks = Math.round(58 * countK);
    for (let i = 0; i < sparks; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      const dy = Math.abs(u) * 0.88 + 0.08;
      const dz = sr * Math.sin(th);
      const speed = rr(8, 22) * Math.sqrt(visual) * power;
      this.fire.emit({
        pos: p.set(pos.x + dx * 0.3, Math.max(0.2, pos.y + dy * 0.3), pos.z + dz * 0.3),
        vel: v.set(dx * speed, dy * speed, dz * speed),
        life: rr(0.4, 1.1),
        size0: rr(0.1, 0.22) * Math.min(1.5, visual),
        size1: 0.03,
        color0: '#fff0b8',
        color1: '#ff6414',
        alpha0: 1,
        alpha1: 0,
        gravity: -22,
        drag: 0.35,
        bounce: 0.32,
        sizePow: 0.5,
      });
    }

    // 3b. Fast glowing streaks tracing the blast wave
    const streakCount = stomp ? 5 : Math.round(Math.min(10, 3 + countK * 4));
    for (let i = 0; i < streakCount; i++) {
      const a = (i / streakCount) * TAU + rr(-0.32, 0.32);
      const up = rr(0.05, 0.6);
      const speed = rr(16, 34) * Math.sqrt(visual) * power;
      const len = rr(1.0, 2.4) * Math.sqrt(visual) * (0.8 + power * 0.3);
      const thick = rr(0.05, 0.1) * Math.sqrt(visual);
      this._triggerStreak(
        pos.x,
        Math.max(0.25, pos.y + rr(0.05, 0.8) * visual),
        pos.z,
        Math.cos(a) * speed,
        up * speed * 0.55 + rr(1, 6),
        Math.sin(a) * speed,
        rr(0.18, 0.42),
        len,
        thick,
        0.92,
        stomp ? 0xffd8a8 : i % 3 === 0 ? 0xfff3c8 : 0xffa63a,
      );
    }

    // 4. Rolling smoke / dust cloud
    const smokeCount = Math.round(34 * countK * (stomp ? 1.35 : 1));
    for (let i = 0; i < smokeCount; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.15, 1.0);
      const speed = rr(1.8, 5.8) * visual * power;
      const startR = rr(0.2, 1.25) * visual;
      const startY = Math.max(0.25, pos.y + rr(-0.2, 0.85) * visual);
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * startR, startY, pos.z + Math.sin(a) * startR),
        vel: v.set(Math.cos(a) * speed, up * speed * 0.9 + 0.8, Math.sin(a) * speed),
        life: rr(1.45, 3.2),
        size0: rr(1.0, 1.8) * visual,
        size1: rr(4.0, 6.0) * visual,
        color0: i % 4 === 0 ? '#6e625b' : '#4a413d',
        color1: i % 3 === 0 ? '#9b8c80' : '#6f645e',
        alpha0: 0.58,
        alpha1: 0,
        gravity: 0.65,
        drag: 1.65,
        floorClamp: 0.15,
        sizePow: 0.7,
      });
    }
    // low rolling ground dust
    const groundDust = Math.round(26 * countK * (stomp ? 1.6 : 1));
    for (let i = 0; i < groundDust; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(7, 16) * Math.sqrt(visual) * power;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * 0.5, Math.max(0.18, 0.2 + rr(0, 0.35)), pos.z + Math.sin(a) * 0.5),
        vel: v.set(Math.cos(a) * speed, rr(0.2, 0.9), Math.sin(a) * speed),
        life: rr(0.95, 1.75),
        size0: rr(0.8, 1.35) * visual,
        size1: rr(3.2, 4.6) * visual,
        color0: '#b7a18d',
        color1: '#847770',
        alpha0: 0.36,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.2,
        floorClamp: 0.14,
        sizePow: 0.62,
      });
    }
    // shockwave dust ring skating out along the ground
    const ringDust = Math.round(12 * countK * (stomp ? 1.7 : 1));
    for (let i = 0; i < ringDust; i++) {
      const a = (i / ringDust) * TAU + rr(-0.16, 0.16);
      const speed = rr(8, 14) * Math.sqrt(visual) * power;
      const r0 = rr(0.55, 1.1) * visual;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.16, 0.2), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(0.3, 1.0), Math.sin(a) * speed),
        life: rr(0.75, 1.35),
        size0: rr(0.65, 1.0) * visual,
        size1: rr(2.6, 4.0) * visual,
        color0: i % 2 === 0 ? '#c2ad98' : '#a89684',
        color1: '#7d7068',
        alpha0: 0.34,
        alpha1: 0,
        gravity: 0.1,
        drag: 2.3,
        floorClamp: 0.14,
        sizePow: 0.6,
      });
    }

    // 5. Lingering embers drifting and falling through the smoke
    const embers = Math.round(22 * countK * (stomp ? 0.5 : 1));
    for (let i = 0; i < embers; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.5, 2.4) * visual;
      const sp = rr(0.8, 5.2) * Math.sqrt(visual);
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0 * 0.5, Math.max(0.3, pos.y + rr(0, 1.6) * visual), pos.z + Math.sin(a) * r0 * 0.5),
        vel: v.set(Math.cos(a) * sp, rr(1.5, 5.8), Math.sin(a) * sp),
        life: rr(1.1, 2.5),
        size0: rr(0.07, 0.17) * Math.sqrt(visual),
        size1: rr(0.04, 0.08),
        color0: i % 3 === 0 ? '#ffe9a6' : '#ff8a2a',
        color1: '#ff3d00',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -2.4,
        drag: 1.2,
        sizePow: 0.6,
      });
    }
    // slow lingering smoke wisps + stray embers hanging after the blast
    const wispCount = stomp ? 5 : 4;
    for (let i = 0; i < wispCount; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.3, 1.5) * visual;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.4, pos.y + rr(0.4, 1.6) * visual), pos.z + Math.sin(a) * r0),
        vel: v.set(rr(-0.25, 0.25), rr(0.5, 1.25), rr(-0.25, 0.25)),
        life: rr(2.8, 4.4),
        size0: rr(1.0, 1.6) * visual,
        size1: rr(3.8, 5.4) * visual,
        color0: i === 0 ? '#5b524c' : '#6c625b',
        color1: '#9a8d83',
        alpha0: 0.22,
        alpha1: 0,
        gravity: 0.42,
        drag: 0.85,
        floorClamp: 0.18,
        sizePow: 0.75,
      });
    }
    const lateEmbers = Math.round(6 * Math.min(1.6, countK));
    for (let i = 0; i < lateEmbers; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.4, 1.9) * visual;
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.35, pos.y + rr(0.3, 1.5) * visual), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * rr(0.4, 1.8), rr(0.9, 2.8), Math.sin(a) * rr(0.4, 1.8)),
        life: rr(2.2, 3.9),
        size0: rr(0.05, 0.1),
        size1: rr(0.03, 0.06),
        color0: i % 2 === 0 ? '#ffd98a' : '#ff9a3a',
        color1: '#d83c00',
        alpha0: 0.85,
        alpha1: 0,
        gravity: -1.25,
        drag: 0.85,
        sizePow: 0.6,
      });
    }

    // 6. Secondary fireball roll: low flame lobes tumbling outward
    const rollCount = Math.round((5 + visual * 1.7) * fireMul);
    for (let i = 0; i < rollCount; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(3.4, 7.6) * Math.sqrt(visual) * power;
      const r0 = rr(0.35, 1.15) * visual;
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.25, pos.y + rr(0.1, 0.7) * visual), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(0.3, 1.5), Math.sin(a) * speed),
        life: rr(0.46, 0.9),
        size0: rr(0.6, 1.0) * visual,
        size1: rr(1.7, 2.5) * visual,
        color0: i % 2 === 0 ? '#ffb24a' : '#ff8a2a',
        color1: '#a82400',
        alpha0: 0.48,
        alpha1: 0,
        gravity: 1.2,
        drag: 2.3,
        floorClamp: 0.12,
        sizePow: 0.58,
      });
    }

    // 7. Ground shockwave rings
    this._triggerRing(pos.x, groundY, pos.z, 0, 0.45, 0.5 * visual, r * 1.48, 0.58, 0xff9c3f);
    this._triggerRing(pos.x, groundY + 0.01, pos.z, 0.05, 0.72, 0.3 * visual, r * 0.95, 0.32, 0xffc47a);
    this._triggerRing(pos.x, groundY + 0.02, pos.z, 0.1, 0.6, 0.25 * visual, r * 1.88, 0.26, 0xfff0c8);
    if (stomp) {
      this._triggerRing(pos.x, groundY + 0.015, pos.z, 0, 0.62, 0.36 * visual, r * 1.72, 0.42, 0xffe2b8);
      this._triggerRing(pos.x, groundY + 0.025, pos.z, 0.12, 0.86, 0.26 * visual, r * 2.35, 0.24, 0xfff4de);
    }
    if (big) {
      // delayed wide ground ring + rising column / mushroom cap
      this._triggerRing(pos.x, groundY, pos.z, 0.16, 0.95, 0.5 * visual, r * 2.3, 0.3, 0xffd9a8);
      if (huge) {
        this._triggerRing(pos.x, groundY + 0.02, pos.z, 0.28, 1.15, 0.4 * visual, r * 2.8, 0.2, 0xfff0d0);
      }
      this._mushroomSmoke(pos, visual * Math.sqrt(power), false);
    }

    // 8. Flash blooms
    if (stomp) {
      this._triggerFlash(pos.x, Math.max(0.7, baseY + 0.7), pos.z, 0.2, 0.9 * visual, r * 0.9, 0.32, 0xffe2c2);
      this._triggerFlash(pos.x, Math.max(0.6, baseY + 0.5), pos.z, 0.62, 0.7 * visual, r * 1.24, 0.16, 0xffa858);
    } else {
      this._triggerFlash(pos.x, Math.max(0.8, pos.y + 0.75), pos.z, 0.09, 0.85 * visual, r * 0.7, 0.6, 0xfff8e0);
      this._triggerFlash(pos.x, Math.max(0.7, pos.y + 0.6), pos.z, 0.24, 1.7 * visual, r * 1.08, 0.34, 0xff7a2a);
      this._triggerFlash(pos.x, Math.max(0.8, pos.y + 0.85), pos.z, 0.14, 0.7 * visual, r * 0.62, 0.46, 0xffe7c2);
      this._triggerFlash(pos.x, Math.max(0.75, pos.y + 0.7), pos.z, 1.2, 1.5 * visual, r * 1.16, 0.16, 0xff6a1e);
      if (big) {
        this._triggerFlash(pos.x, baseY + r * 0.45, pos.z, 0.5, 1.2 * visual, r * 0.9, 0.26, 0xffa040);
      } else if (scale >= 1.2) {
        this._triggerFlash(pos.x, Math.max(0.7, pos.y + 0.6), pos.z, 0.34, 1.0 * visual, r * 0.8, 0.22, 0xffa858);
      }
    }

    // 9. Transient point lights
    const lightK = Math.pow(visual, 1.15) * Math.pow(power, 0.95);
    if (stomp) {
      this._pulseLight(pos.x, Math.max(0.8, baseY + 0.85), pos.z, 0xffc27a, 600 * lightK, 0.45, 2);
      this._pulseLight(pos.x, Math.max(0.8, baseY + 0.85), pos.z, 0xffdca8, 360 * lightK, 0.65, 2, 0.07);
    } else {
      this._pulseLight(pos.x, Math.max(0.8, pos.y + 0.95), pos.z, 0xff9b45, 920 * lightK, 0.62, 3);
      this._pulseLight(pos.x, Math.max(0.9, pos.y + 1.15), pos.z, 0xffd28a, 500 * lightK, 0.42, 3);
      if (big) {
        this._pulseLight(pos.x, Math.max(1.0, baseY + r * 0.25), pos.z, 0xff7a2a, 700 * lightK, 0.95, 3, 0.12);
      }
    }

    // 10. Heavy debris shower + permanent ground scorch
    const prof = this._currentDebrisProfile(pos, opts);
    const debrisOpts = stomp ? { countMul: 0.55, sizeMul: 0.9 } : {};
    if (prof) {
      debrisOpts.profile = prof.profile;
      debrisOpts.carrier = prof.carrier;
    }
    this.debris.blastBurst(pos, visual, power, debrisOpts);
    if (stomp) {
      this._dustWall(pos, r, 1.15, 16);
    }
    this._addScorch(pos, r * rr(0.95, 1.35));
    if (big) {
      const sa = rand() * TAU;
      this._addScorch(
        { x: pos.x + Math.cos(sa) * r * 0.42, y: pos.y, z: pos.z + Math.sin(sa) * r * 0.42 },
        r * rr(0.55, 0.8),
        0.85,
      );
    }
  }

  /**
   * Goliath / Behemoth death finale: massive multi-layered fireballs, giant
   * mushroom column, staggered shockwave rings, dozens of streaks and embers,
   * huge flash sprites and long-lived glow. Pure cosmetics — the parent owns
   * world damage, shake and score.
   */
  megaExplosion(pos, opts = {}) {
    if (!pos) return;
    const radius = Number.isFinite(opts.radius) && opts.radius > 0 ? opts.radius : 12.5;
    const power = Math.max(0.6, Number.isFinite(opts.power) ? opts.power : 1);
    const s = Math.max(1.7, (radius / 7.0) * power);
    const baseY = Math.max(0.2, pos.y);
    const groundY = Math.max(this._groundRingY(pos, 0.075), CANAL.water + 0.04);
    const p = _v1;
    const v = _v2;

    // 1. Layered fireball shells: white core -> body -> outer halo -> delayed lobes -> mushroom cap
    this._triggerShell(pos.x, baseY + 0.14 * s, pos.z, {
      life: 0.52,
      s0: 0.55 * s,
      s1: radius * 0.46,
      alpha: 0.58,
      heat0: 1,
      heat1: 0.5,
    });
    this._triggerShell(pos.x, baseY + 0.32 * s, pos.z, {
      life: 0.84,
      s0: 0.72 * s,
      s1: radius * 0.78,
      alpha: 0.42,
      heat0: 0.88,
      heat1: 0.24,
    });
    this._triggerShell(pos.x, baseY + 0.5 * s, pos.z, {
      delay: 0.06,
      life: 1.12,
      s0: 0.9 * s,
      s1: radius * 1.08,
      alpha: 0.26,
      heat0: 0.68,
      heat1: 0.06,
    });
    {
      const a = rand() * TAU;
      for (let i = 0; i < 2; i++) {
        const off = (i === 0 ? 1 : -1) * radius * 0.2;
        const ang = a + i * 2.4;
        this._triggerShell(pos.x + Math.cos(ang) * off, baseY + rr(0.6, 1.8) * s, pos.z + Math.sin(ang) * off, {
          delay: 0.2 + i * 0.12,
          life: 0.78 + i * 0.12,
          s0: 0.62 * s,
          s1: radius * rr(0.6, 0.76),
          alpha: 0.32,
          heat0: 0.82,
          heat1: 0.06,
        });
      }
    }
    this._triggerShell(pos.x, baseY + radius * 0.44, pos.z, {
      delay: 0.36,
      life: 0.95,
      s0: radius * 0.22,
      s1: radius * 0.64,
      alpha: 0.22,
      heat0: 0.68,
      heat1: 0.03,
    });
    this._triggerShell(pos.x, baseY + radius * 0.28, pos.z, {
      delay: 0.58,
      life: 1.45,
      s0: radius * 0.42,
      s1: radius * 1.3,
      alpha: 0.11,
      heat0: 0.3,
      heat1: 0.015,
    });

    // 2. Giant fireball bloom
    const bloomCount = Math.round(72 + s * 14);
    for (let i = 0; i < bloomCount; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      const dy = u * 0.75 + 0.25;
      const dz = sr * Math.sin(th);
      const speed = rr(3.6, 13.5) * Math.sqrt(s) * power;
      const startR = rr(0.2, 1.5) * s;
      this.fire.emit({
        pos: p.set(pos.x + dx * startR, Math.max(0.2, pos.y + Math.abs(dy) * startR * 0.7), pos.z + dz * startR),
        vel: v.set(dx * speed, Math.max(0.4, dy) * speed * 0.82 + rr(1.5, 4.5), dz * speed),
        life: rr(0.55, 1.35),
        size0: rr(1.1, 2.3) * s,
        size1: rr(2.8, 5.0) * s,
        color0: i % 5 === 0 ? '#ffe0a8' : i % 2 === 0 ? '#ff9a36' : '#f27a1e',
        color1: i % 4 === 0 ? '#e84a08' : '#b72600',
        alpha0: 0.58,
        alpha1: 0,
        gravity: 1.6,
        drag: 2.9,
        floorClamp: 0.1,
        sizePow: 0.56,
      });
    }
    // white-hot core jets
    const coreCount = Math.round(24 + s * 6);
    for (let i = 0; i < coreCount; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.25, 1.35);
      const speed = rr(8, 20) * Math.sqrt(s) * power;
      this.fire.emit({
        pos: p.set(pos.x + rr(-0.5, 0.5) * s, Math.max(0.25, pos.y + rr(0.1, 1.2) * s), pos.z + rr(-0.5, 0.5) * s),
        vel: v.set(Math.cos(a) * speed, up * speed, Math.sin(a) * speed),
        life: rr(0.3, 0.62),
        size0: rr(1.1, 1.9) * s,
        size1: rr(2.4, 3.6) * s,
        color0: '#fff0c0',
        color1: '#ff5a12',
        alpha0: 0.74,
        alpha1: 0,
        drag: 3.6,
        sizePow: 0.5,
      });
    }
    // rolling secondary fire lobes
    const rollCount = Math.round(20 + s * 5);
    for (let i = 0; i < rollCount; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(4.5, 11) * Math.sqrt(s) * power;
      const r0 = rr(0.5, 2.4) * s;
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.3, pos.y + rr(0.1, 1.1) * s), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(0.4, 2.2), Math.sin(a) * speed),
        life: rr(0.55, 1.15),
        size0: rr(0.8, 1.4) * s,
        size1: rr(2.2, 3.4) * s,
        color0: i % 2 === 0 ? '#ffb24a' : '#ff8a2a',
        color1: '#a82400',
        alpha0: 0.5,
        alpha1: 0,
        gravity: 1.2,
        drag: 2.2,
        floorClamp: 0.12,
        sizePow: 0.58,
      });
    }

    // 3. Hot sparks — a storm of them
    const sparks = Math.round(130 + s * 24);
    for (let i = 0; i < sparks; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const dx = sr * Math.cos(th);
      const dy = Math.abs(u) * 0.9 + 0.08;
      const dz = sr * Math.sin(th);
      const speed = rr(10, 31) * Math.sqrt(s) * power;
      this.fire.emit({
        pos: p.set(pos.x + dx * 0.6 * s, Math.max(0.25, pos.y + dy * 0.6 * s), pos.z + dz * 0.6 * s),
        vel: v.set(dx * speed, dy * speed, dz * speed),
        life: rr(0.55, 1.55),
        size0: rr(0.11, 0.26) * Math.min(2.1, s),
        size1: 0.03,
        color0: i % 3 === 0 ? '#ffffff' : '#fff0b8',
        color1: '#ff6414',
        alpha0: 1,
        alpha1: 0,
        gravity: -22,
        drag: 0.34,
        bounce: 0.34,
        sizePow: 0.5,
      });
    }

    // 3b. Dozens of hot streaks: radial blast wave + arching arcs
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + rr(-0.22, 0.22);
      const up = rr(0.0, 0.9);
      const speed = rr(20, 46) * Math.sqrt(s) * power;
      this._triggerStreak(
        pos.x,
        Math.max(0.3, pos.y + rr(0.1, 2.2) * s * 0.6),
        pos.z,
        Math.cos(a) * speed,
        up * speed * 0.55 + rr(2, 10),
        Math.sin(a) * speed,
        rr(0.24, 0.56),
        rr(1.8, 4.8) * s * 0.72,
        rr(0.07, 0.15) * Math.sqrt(s),
        0.95,
        i % 4 === 0 ? 0xfff8dc : i % 2 === 0 ? 0xffd27a : 0xff8a2a,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + rr(-0.3, 0.3);
      const speed = rr(10, 19) * Math.sqrt(s) * power;
      this._triggerStreak(
        pos.x,
        baseY + rr(1.6, 3.6) * s,
        pos.z,
        Math.cos(a) * speed,
        rr(14, 28) * (0.7 + 0.3 * s),
        Math.sin(a) * speed,
        rr(0.4, 0.72),
        rr(2.6, 5.2) * s * 0.66,
        rr(0.06, 0.12) * Math.sqrt(s),
        0.9,
        0xffe2a0,
      );
    }

    // 4. Smoke, ground dust wall and giant mushroom column
    this._dustWall(pos, radius, 1.35, 26);
    const cloudCount = Math.round(52 + s * 10);
    for (let i = 0; i < cloudCount; i++) {
      const a = rand() * Math.PI * 2;
      const up = rr(0.15, 1.0);
      const speed = rr(2.8, 8.6) * s * power;
      const startR = rr(0.4, 2.4) * s;
      const startY = Math.max(0.3, pos.y + rr(-0.2, 1.6) * s);
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * startR, startY, pos.z + Math.sin(a) * startR),
        vel: v.set(Math.cos(a) * speed, up * speed * 0.9 + 1.2, Math.sin(a) * speed),
        life: rr(2.0, 4.0),
        size0: rr(1.3, 2.4) * s,
        size1: rr(4.6, 7.4) * s,
        color0: i % 4 === 0 ? '#5d534c' : '#443c37',
        color1: i % 3 === 0 ? '#9b8c80' : '#6f645e',
        alpha0: 0.5,
        alpha1: 0,
        gravity: 0.6,
        drag: 1.45,
        floorClamp: 0.16,
        sizePow: 0.7,
      });
    }
    const groundDust = Math.round(30 + s * 6);
    for (let i = 0; i < groundDust; i++) {
      const a = rand() * Math.PI * 2;
      const speed = rr(11, 24) * Math.sqrt(s) * power;
      const r0 = rr(0.5, 2.0) * s;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.2, groundY + rr(0.05, 0.7)), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(0.3, 1.3), Math.sin(a) * speed),
        life: rr(1.05, 2.1),
        size0: rr(1.1, 1.9) * s,
        size1: rr(3.8, 5.6) * s,
        color0: i % 2 === 0 ? '#c2ad98' : '#a89684',
        color1: '#7d7068',
        alpha0: 0.34,
        alpha1: 0,
        gravity: 0.14,
        drag: 2.0,
        floorClamp: 0.14,
        sizePow: 0.62,
      });
    }
    this._mushroomSmoke(pos, s, true);

    // lingering wisps + late embers
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.5, 3.2) * s;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.5, pos.y + rr(0.6, 3.2) * s), pos.z + Math.sin(a) * r0),
        vel: v.set(rr(-0.4, 0.4), rr(0.7, 1.9), rr(-0.4, 0.4)),
        life: rr(4.0, 6.4),
        size0: rr(1.4, 2.4) * s,
        size1: rr(5.2, 8.0) * s,
        color0: i % 2 === 0 ? '#544b45' : '#665b53',
        color1: '#a2948a',
        alpha0: 0.24,
        alpha1: 0,
        gravity: 0.36,
        drag: 0.7,
        floorClamp: 0.2,
        sizePow: 0.76,
      });
    }
    const embers = Math.round(42 + s * 8);
    for (let i = 0; i < embers; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.6, 3.4) * s;
      const sp = rr(1.2, 7.2) * Math.sqrt(s);
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0 * 0.5, Math.max(0.35, pos.y + rr(0, 3.4) * s), pos.z + Math.sin(a) * r0 * 0.5),
        vel: v.set(Math.cos(a) * sp, rr(1.8, 7.2), Math.sin(a) * sp),
        life: rr(1.6, 3.6),
        size0: rr(0.08, 0.2) * Math.min(1.8, Math.sqrt(s)),
        size1: rr(0.04, 0.09),
        color0: i % 3 === 0 ? '#ffe9a6' : '#ff8a2a',
        color1: '#ff3d00',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -2.2,
        drag: 1.1,
        sizePow: 0.6,
      });
    }
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const r0 = rr(0.6, 3.0) * s;
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.4, pos.y + rr(0.5, 3.0) * s), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * rr(0.5, 2.4), rr(1.0, 3.6), Math.sin(a) * rr(0.5, 2.4)),
        life: rr(3.0, 5.2),
        size0: rr(0.06, 0.13),
        size1: rr(0.03, 0.07),
        color0: i % 2 === 0 ? '#ffd98a' : '#ff9a3a',
        color1: '#d83c00',
        alpha0: 0.86,
        alpha1: 0,
        gravity: -1.2,
        drag: 0.8,
        sizePow: 0.6,
      });
    }

    // 5. Seven staggered ground shockwave rings
    this._triggerRing(pos.x, groundY, pos.z, 0, 0.55, 0.36 * s, radius * 1.5, 0.7, 0xffb45a);
    this._triggerRing(pos.x, groundY + 0.012, pos.z, 0.04, 0.72, 0.3 * s, radius * 2.0, 0.48, 0xffc47a);
    this._triggerRing(pos.x, groundY + 0.024, pos.z, 0.09, 0.88, 0.24 * s, radius * 2.5, 0.34, 0xffe0b0);
    this._triggerRing(pos.x, groundY + 0.016, pos.z, 0.18, 0.95, 0.32 * s, radius * 1.86, 0.38, 0xff9c3f);
    this._triggerRing(pos.x, groundY + 0.03, pos.z, 0.3, 1.12, 0.24 * s, radius * 2.85, 0.24, 0xfff0d0);
    this._triggerRing(pos.x, groundY + 0.02, pos.z, 0.5, 1.35, 0.22 * s, radius * 2.2, 0.17, 0xffb066);
    this._triggerRing(pos.x, groundY + 0.035, pos.z, 0.74, 1.65, 0.2 * s, radius * 3.1, 0.12, 0xffd9a8);

    // 6. Huge flash sprites
    this._triggerFlash(pos.x, Math.max(0.9, pos.y + 0.9), pos.z, 0.12, 1.7 * s, radius * 1.05, 0.85, 0xfffdf2);
    this._triggerFlash(pos.x, Math.max(0.8, pos.y + 0.7), pos.z, 0.32, 2.8 * s, radius * 1.62, 0.5, 0xff8a2a);
    this._triggerFlash(pos.x, Math.max(0.9, pos.y + 0.9), pos.z, 0.6, 2.0 * s, radius * 2.15, 0.28, 0xff6a1e);
    this._triggerFlash(pos.x, Math.max(0.8, pos.y + 0.75), pos.z, 0.18, 1.2 * s, radius * 0.85, 0.42, 0xffe7c2);
    this._triggerFlash(pos.x, baseY + radius * 0.32, pos.z, 0.42, 1.8 * s, radius * 1.1, 0.36, 0xffa040);
    this._triggerFlash(
      pos.x + rr(-1, 1) * radius * 0.16,
      baseY + radius * 0.38,
      pos.z + rr(-1, 1) * radius * 0.16,
      0.58,
      1.4 * s,
      radius * 0.92,
      0.3,
      0xff8a3a,
    );
    this._triggerFlash(pos.x, baseY + radius * 0.72, pos.z, 1.05, 1.6 * s, radius * 1.35, 0.24, 0xff6a20);
    this._triggerFlash(pos.x, groundY + 0.5, pos.z, 1.55, 2.4 * s, radius * 2.0, 0.16, 0xff9c45);

    // 7. Layered point lights with staggered ignition
    const lightK = Math.pow(s, 1.2) * power;
    this._pulseLight(pos.x, Math.max(1.0, pos.y + 1.2), pos.z, 0xffd9a0, 1450 * lightK, 0.88, 4);
    this._pulseLight(pos.x, Math.max(1.0, pos.y + 1.2), pos.z, 0xff8a35, 1050 * lightK, 1.2, 4);
    this._pulseLight(pos.x, Math.max(1.0, pos.y + radius * 0.3), pos.z, 0xfff0d0, 900 * lightK, 0.52, 4, 0.07);
    this._pulseLight(pos.x, baseY + radius * 0.55, pos.z, 0xff6a20, 850 * lightK, 1.4, 4, 0.34);
    this._pulseLight(pos.x, Math.max(0.9, groundY + 1.0), pos.z, 0xffb060, 650 * lightK, 1.75, 3, 0.12);

    // 8. Extra-large debris + multi scorch
    const prof = this._currentDebrisProfile(pos, opts);
    this.debris.blastBurst(pos, s * 1.35, power * 1.15, {
      countMul: 1.85,
      sizeMul: 1.55,
      ...(prof ? { profile: prof.profile, carrier: prof.carrier } : {}),
    });
    this._addScorch(pos, radius * rr(1.25, 1.5), 1.1);
    const sa = rand() * TAU;
    this._addScorch(
      { x: pos.x + Math.cos(sa) * radius * 0.52, y: pos.y, z: pos.z + Math.sin(sa) * radius * 0.52 },
      radius * rr(0.7, 0.95),
      0.9,
    );
    this._addScorch(
      { x: pos.x - Math.cos(sa) * radius * 0.38, y: pos.y, z: pos.z - Math.sin(sa) * radius * 0.38 },
      radius * rr(0.55, 0.78),
      0.8,
    );
  }

  /** Quick radial ground-dust wall + expanding rings for giant stomps / heavy blasts. */
  stompShockwave(pos, radius = 8, opts = null) {
    if (!pos) return;
    const r = Number.isFinite(radius) && radius > 0 ? radius : 8;
    const s = Math.max(0.65, r / 8);
    const groundY = Math.max(this._groundRingY(pos, 0.07), CANAL.water + 0.04);
    const p = _v1;
    const v = _v2;

    // three stacked expanding ground rings
    this._triggerRing(pos.x, groundY, pos.z, 0, 0.52, 0.35 * s, r * 1.45, 0.62, 0xffd39a);
    this._triggerRing(pos.x, groundY + 0.015, pos.z, 0.06, 0.68, 0.26 * s, r * 1.9, 0.4, 0xffb877);
    this._triggerRing(pos.x, groundY + 0.025, pos.z, 0.14, 0.86, 0.2 * s, r * 2.32, 0.24, 0xfff0d2);

    // radial dust wall + low rolling inner dust
    this._dustWall(pos, r, 1.15, 18);
    const innerCount = Math.round(10 * Math.min(1.6, s));
    for (let i = 0; i < innerCount; i++) {
      const a = (i / innerCount) * TAU + rr(-0.2, 0.2);
      const speed = rr(4.5, 9.5) * Math.sqrt(Math.max(0.7, s));
      const r0 = rr(0.4, 1.5) * s;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.16, groundY + rr(0.02, 0.3)), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(0.25, 1.05), Math.sin(a) * speed),
        life: rr(0.7, 1.25),
        size0: rr(0.7, 1.15) * s,
        size1: rr(2.7, 4.1) * s,
        color0: i % 2 === 0 ? '#cbb7a1' : '#b3a08d',
        color1: '#7d7068',
        alpha0: 0.32,
        alpha1: 0,
        gravity: 0.12,
        drag: 2.15,
        floorClamp: 0.13,
        sizePow: 0.62,
      });
    }
    // a couple of grit/ember licks flying up out of the dust wall
    const lickCount = Math.round(10 * Math.min(1.6, s));
    for (let i = 0; i < lickCount; i++) {
      const a = (i / lickCount) * TAU + rr(-0.25, 0.25);
      const speed = rr(7, 16) * Math.sqrt(Math.max(0.7, s));
      const r0 = rr(0.5, 1.2) * s;
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, Math.max(0.2, groundY + 0.1), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * speed, rr(1.0, 4.2), Math.sin(a) * speed),
        life: rr(0.3, 0.68),
        size0: rr(0.09, 0.18) * Math.min(1.5, s),
        size1: 0.03,
        color0: '#ffe4b0',
        color1: '#ff7a2a',
        alpha0: 0.85,
        alpha1: 0,
        gravity: -13,
        drag: 0.55,
        bounce: 0.25,
        sizePow: 0.5,
      });
    }

    // low dust flash + warm bounce light
    this._triggerFlash(pos.x, groundY + 0.75, pos.z, 0.2, 0.9 * s, r * 0.9, 0.3, 0xffd0a0);
    this._triggerFlash(pos.x, groundY + 0.55, pos.z, 0.62, 0.7 * s, r * 1.25, 0.14, 0xffa050);
    this._pulseLight(pos.x, Math.max(0.7, groundY + 0.95), pos.z, 0xffc27a, 430 * Math.pow(s, 1.1), 0.36, 2);

    // light grit spray
    const prof = this._currentDebrisProfile(pos, opts);
    this.debris.blastBurst(pos, Math.max(0.6, s * 0.85), 0.82, {
      countMul: 0.55,
      sizeMul: 0.85,
      ...(prof ? { profile: prof.profile, carrier: prof.carrier } : {}),
    });
  }

  // ---- player mobility FX (rocket jump + ground slam) ----------------------

  /**
   * Small one-shot launch burst for a rocket jump at the player's feet: ground
   * crack ring, warm flash/light, fire puff, sparks, smoke and short downward
   * streaks. Reuses rings/flashes/lights/fire/smoke/streaks pools.
   * @param {THREE.Vector3} pos player feet position
   */
  rocketJump(pos) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
    const gy = this.groundFn ? this.groundFn(pos.x, pos.z) : NaN;
    const ringY =
      Number.isFinite(gy) && pos.y - gy < 1.6 ? Math.max(gy + 0.05, CANAL.water + 0.03) : pos.y + 0.06;

    this._triggerRing(pos.x, ringY, pos.z, 0, 0.34, 0.28, 2.2, 0.55, 0xffc27a);
    this._triggerRing(pos.x, ringY + 0.015, pos.z, 0.04, 0.46, 0.2, 3.0, 0.28, 0x9ff1ff);
    this._triggerFlash(pos.x, pos.y + 0.45, pos.z, 0.18, 0.7, 2.5, 0.5, 0xffd6a0);
    this._pulseLight(pos.x, pos.y + 0.65, pos.z, 0xffb060, 230, 0.22, 1);

    // downward/outward fire puff
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + rr(-0.3, 0.3);
      const sp = rr(3.2, 8.0);
      const cool = i % 3 === 0;
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * rr(0.1, 0.42), pos.y + rr(0.05, 0.55), pos.z + Math.sin(a) * rr(0.1, 0.42)),
        vel: _v2.set(Math.cos(a) * sp, rr(-8.5, -2.2), Math.sin(a) * sp),
        life: rr(0.18, 0.36),
        size0: rr(0.18, 0.34),
        size1: rr(0.04, 0.08),
        color0: cool ? '#d9fbff' : '#fff0c4',
        color1: cool ? '#2fa8ff' : '#ff6a1e',
        alpha0: 0.9,
        alpha1: 0,
        gravity: 2.4,
        drag: 2.6,
        sizePow: 0.5,
      });
    }

    // hot sparks
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU;
      const sp = rr(4, 11);
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y + rr(0.1, 0.4), pos.z),
        vel: _v2.set(Math.cos(a) * sp, rr(-5, 2), Math.sin(a) * sp),
        life: rr(0.22, 0.42),
        size0: rr(0.07, 0.12),
        size1: 0.02,
        color0: '#fff2c8',
        color1: '#ff7a2a',
        alpha0: 0.85,
        alpha1: 0,
        gravity: -9,
        drag: 0.8,
        bounce: 0.25,
        sizePow: 0.5,
      });
    }

    // greasy smoke at the feet
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rr(-0.4, 0.4);
      const sp = rr(1.2, 3.2);
      this.smoke.emit({
        pos: _v1.set(
          pos.x + Math.cos(a) * rr(0.1, 0.35),
          Math.max(0.12, pos.y + rr(0.05, 0.4)),
          pos.z + Math.sin(a) * rr(0.1, 0.35),
        ),
        vel: _v2.set(Math.cos(a) * sp, rr(0.6, 2.0), Math.sin(a) * sp),
        life: rr(0.55, 0.95),
        size0: rr(0.35, 0.55),
        size1: rr(1.3, 2.1),
        color0: '#c9b8a6',
        color1: '#7a7068',
        alpha0: 0.28,
        alpha1: 0,
        gravity: 0.2,
        drag: 2.1,
        floorClamp: 0.1,
        sizePow: 0.65,
      });
    }

    // short downward launch streaks
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + rr(-0.2, 0.2);
      const r0 = rr(0.2, 0.45);
      const sp = rr(9, 15);
      this._triggerStreak(
        pos.x + Math.cos(a) * r0,
        pos.y + rr(0.15, 0.45),
        pos.z + Math.sin(a) * r0,
        Math.cos(a) * sp * 0.5,
        -rr(8, 13),
        Math.sin(a) * sp * 0.5,
        rr(0.16, 0.26),
        rr(0.7, 1.2),
        0.055,
        0.75,
        i % 2 === 0 ? 0xffd08a : 0x9ff1ff,
      );
    }
  }

  /**
   * Brief dive-start burst when a ground slam begins (feet position): cyan
   * flash/light, wind motes rushing up past the diver and a downward cone of
   * streaks under the feet. Reuses flashes/lights/fire/streaks pools.
   * @param {THREE.Vector3} pos player feet position at dive start
   */
  slamStart(pos) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
    this._triggerFlash(pos.x, pos.y + 0.85, pos.z, 0.16, 0.8, 2.3, 0.34, 0x9ff1ff);
    this._pulseLight(pos.x, pos.y + 1.0, pos.z, 0x7fe4ff, 180, 0.18, 1);

    // air rushing up past the diver
    for (let i = 0; i < 12; i++) {
      const a = rand() * TAU;
      const rad = rr(0.25, 0.7);
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * rad, pos.y + rr(0.0, 1.7), pos.z + Math.sin(a) * rad),
        vel: _v2.set(Math.cos(a) * rr(0.4, 1.6), rr(7, 14), Math.sin(a) * rr(0.4, 1.6)),
        life: rr(0.16, 0.32),
        size0: rr(0.1, 0.2),
        size1: 0.03,
        color0: i % 3 === 0 ? '#ffffff' : '#bdf6ff',
        color1: '#3fb6ff',
        alpha0: 0.8,
        alpha1: 0,
        gravity: 0,
        drag: 1.4,
        sizePow: 0.5,
      });
    }

    // downward launch cone under the feet
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rr(-0.25, 0.25);
      const r0 = rr(0.15, 0.4);
      const sp = rr(10, 16);
      this._triggerStreak(
        pos.x + Math.cos(a) * r0,
        pos.y + rr(0.05, 0.35),
        pos.z + Math.sin(a) * r0,
        Math.cos(a) * sp * 0.35,
        -rr(14, 22),
        Math.sin(a) * sp * 0.35,
        rr(0.16, 0.26),
        rr(0.9, 1.5),
        0.06,
        0.8,
        i % 2 === 0 ? 0xbdf6ff : 0xffd08a,
      );
    }
  }

  /**
   * Player ground-slam impact. Layered cyan/white shockwave rings on the impact
   * surface, expanding air halos (torus pool), radial dust skirt, rising dust
   * column, hot sparks, ground-hugging energy spokes, scorch/crack decal,
   * debris + pebble spray, flash sprites and pooled lights. Cheap enough for a
   * 1.1 s cooldown: reuses rings/flashes/lights/smoke/fire/debris/decals/streaks
   * plus the small pooled slamHalos set; all reset in clear().
   * @param {THREE.Vector3} pos impact point (player feet on landing)
   * @param {number} [radius=7] shockwave radius in metres (Player sends 6..7.5)
   * @param {number} [power=1] slam power (Player sends 0.8..1.5)
   */
  slamShockwave(pos, radius = 7, power = 1) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
    const r = Number.isFinite(radius) && radius > 0 ? Math.min(14, radius) : 7;
    const p = Number.isFinite(power) && power > 0 ? clamp(power, 0.5, 2) : 1;
    const s = clamp((r / 7) * (0.78 + 0.22 * p), 0.7, 1.6);

    // impact surface: terrain, block roof (pos.y) or the canal water surface
    let gy = pos.y;
    if (this.groundFn) {
      const g = this.groundFn(pos.x, pos.z);
      if (Number.isFinite(g)) gy = Math.max(g, pos.y);
    }
    gy = Math.max(gy, CANAL.water + 0.04);

    // bright core flash, cool bloom and warm afterglow
    this._triggerFlash(pos.x, gy + 0.75, pos.z, 0.16, 1.3 * s, r * 1.0, 0.9, 0xdcfbff);
    this._triggerFlash(pos.x, gy + 0.5, pos.z, 0.32, 0.95 * s, r * 1.25, 0.42, 0x7fe6ff);
    this._triggerFlash(pos.x, gy + 0.9, pos.z, 0.58, 0.7 * s, r * 0.85, 0.24, 0xffb060);
    this._pulseLight(pos.x, gy + 1.05, pos.z, 0x9ff1ff, 560 * s * (0.75 + 0.25 * p), 0.4, 3);
    this._pulseLight(pos.x, gy + 0.6, pos.z, 0xffb060, 300 * s, 0.55, 2, 0.07);

    // stacked expanding ground shockwave rings (pooled)
    this._triggerRing(pos.x, gy + 0.02, pos.z, 0, 0.34, 0.3 * s, r * 0.92, 0.92, 0xe4fcff);
    this._triggerRing(pos.x, gy + 0.03, pos.z, 0.02, 0.52, 0.34 * s, r * 1.36, 0.85, 0x8fe9ff);
    this._triggerRing(pos.x, gy + 0.04, pos.z, 0.08, 0.7, 0.26 * s, r * 1.82, 0.55, 0x54d2ff);
    this._triggerRing(pos.x, gy + 0.05, pos.z, 0.16, 0.9, 0.2 * s, r * 2.25, 0.34, 0xffb060);
    this._triggerRing(pos.x, gy + 0.06, pos.z, 0.24, 1.05, 0.16 * s, r * 2.6, 0.16, 0xff7a2a);

    // expanding air halos around the impact column (pooled torus rings)
    this._triggerSlamHalo(pos.x, gy + 0.95, pos.z, 0, 0.42, 0.55 * s, r * 0.84, 0.9, 0xbdf6ff);
    this._triggerSlamHalo(pos.x, gy + 1.25, pos.z, 0.05, 0.62, 0.48 * s, r * 1.18, 0.55, 0x6fdcff);
    this._triggerSlamHalo(pos.x, gy + 0.55, pos.z, 0.12, 0.8, 0.38 * s, r * 1.48, 0.28, 0xffc07a);

    // radial dust skirt hugging the impact surface (works on block roofs too)
    const skirtCount = Math.round(24 * Math.min(1.6, s));
    for (let i = 0; i < skirtCount; i++) {
      const a = (i / skirtCount) * TAU + rr(-0.16, 0.16);
      const r0 = r * rr(0.12, 0.34);
      const speed = rr(8.5, 15.0) * Math.sqrt(Math.max(0.65, s));
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r0, Math.max(0.14, gy + rr(0.0, 0.35)), pos.z + Math.sin(a) * r0),
        vel: _v2.set(Math.cos(a) * speed, rr(0.5, 2.3), Math.sin(a) * speed),
        life: rr(0.75, 1.45),
        size0: rr(0.65, 1.05) * s,
        size1: rr(2.8, 4.5) * s,
        color0: i % 4 === 0 ? '#d7e3e8' : i % 3 === 0 ? '#d9d0c4' : '#b9ada0',
        color1: '#6f6862',
        alpha0: 0.38,
        alpha1: 0,
        gravity: 0.12,
        drag: 2.0,
        floorClamp: 0.13,
        sizePow: 0.62,
      });
    }

    // rising central dust column / steam plume
    const columnCount = Math.round(9 * Math.min(1.5, s));
    for (let i = 0; i < columnCount; i++) {
      const a = rand() * TAU;
      const rad = rr(0.2, 1.5) * s;
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * rad, Math.max(0.2, gy + rr(0.15, 0.8)), pos.z + Math.sin(a) * rad),
        vel: _v2.set(Math.cos(a) * rr(0.4, 2.0), rr(3.2, 7.5), Math.sin(a) * rr(0.4, 2.0)),
        life: rr(1.1, 2.1),
        size0: rr(0.9, 1.5) * s,
        size1: rr(3.4, 5.6) * s,
        color0: i % 2 === 0 ? '#cfe0e6' : '#c4b6a6',
        color1: '#6b6560',
        alpha0: 0.3,
        alpha1: 0,
        gravity: 0.28,
        drag: 0.85,
        floorClamp: 0.15,
        sizePow: 0.7,
      });
    }

    // hot sparks and embers
    const sparkCount = Math.round(26 * Math.min(1.6, s));
    for (let i = 0; i < sparkCount; i++) {
      const a = rand() * TAU;
      const r0 = rr(0.2, 1.4) * s;
      const speed = rr(5.5, 17) * Math.sqrt(Math.max(0.7, s));
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r0, Math.max(0.18, gy + rr(0.05, 0.45)), pos.z + Math.sin(a) * r0),
        vel: _v2.set(
          Math.cos(a) * speed,
          rr(2.4, 11.5) * Math.sqrt(Math.max(0.7, s)),
          Math.sin(a) * speed,
        ),
        life: rr(0.28, 0.72),
        size0: rr(0.08, 0.2) * Math.min(1.4, s),
        size1: 0.025,
        color0: i % 4 === 0 ? '#e8fdff' : i % 3 === 0 ? '#fff0c4' : '#ffd28a',
        color1: i % 4 === 0 ? '#3fb6ff' : '#ff5a1e',
        alpha0: 0.9,
        alpha1: 0,
        gravity: -15,
        drag: 0.5,
        bounce: 0.3,
        sizePow: 0.5,
      });
    }

    // energy spokes racing outward along the ground (pooled streaks)
    const spokeCount = Math.round(14 * Math.min(1.5, s));
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * TAU + rr(-0.12, 0.12);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const r0 = rr(0.45, 1.5) * s;
      const speed = rr(17, 31) * Math.sqrt(Math.max(0.7, s));
      this._triggerStreak(
        pos.x + ca * r0,
        Math.max(0.1, gy + rr(0.06, 0.28)),
        pos.z + sa * r0,
        ca * speed,
        rr(0.3, 2.0),
        sa * speed,
        rr(0.16, 0.34),
        rr(1.5, 2.8) * s,
        rr(0.05, 0.11) * s,
        0.85,
        i % 3 === 0 ? 0xffc27a : i % 3 === 1 ? 0x9ff1ff : 0xffffff,
      );
    }

    // scorch/crack decal on the impact surface + debris and pebble spray
    this._addScorch(pos, r * 0.92, 1.3, gy + 0.035);
    this.debris.blastBurst(pos, Math.max(0.55, s * 0.72), 0.78 + 0.22 * p, { countMul: 0.62, sizeMul: 0.78 });
    const pebbleCount = Math.round(14 * Math.min(1.5, s));
    for (let i = 0; i < pebbleCount; i++) {
      const a = rand() * TAU;
      const speed = rr(4.0, 11.5) * Math.sqrt(Math.max(0.7, s));
      const sz = rr(0.05, 0.14) * s;
      this.debris.spawn({
        x: pos.x + Math.cos(a) * rr(0.2, 0.9) * s,
        y: Math.max(0.2, gy + 0.12),
        z: pos.z + Math.sin(a) * rr(0.2, 0.9) * s,
        vx: Math.cos(a) * speed,
        vy: rr(2.4, 8.0),
        vz: Math.sin(a) * speed,
        sx: sz * rr(0.8, 1.5),
        sy: sz * rr(0.5, 1.0),
        sz: sz * rr(0.8, 1.4),
        color: i % 5 === 0 ? '#ff9a36' : i % 2 === 0 ? '#7d7268' : '#4a4540',
        life: 4.2,
      });
    }
  }

  // ---- explosion helpers --------------------------------------------------

  _triggerShell(x, y, z, opts = {}) {
    return this.shells.trigger(x, y, z, opts);
  }

  _triggerRibbon(pool, cursorField, x, y, z, vx, vy, vz, life, len, thick, alpha, color) {
    if (!pool.length) return null;
    const r = pool[this[cursorField]];
    this[cursorField] = (this[cursorField] + 1) % pool.length;
    r.active = true;
    r.age = 0;
    r.life = Math.max(0.05, life);
    r.len = len;
    r.thick = thick;
    r.alpha = alpha;
    r.pos.set(x, y, z);
    r.vel.set(vx, vy, vz);
    r.mesh.position.set(x, y, z);
    _ribbonTarget.set(x + vx, y + vy, z + vz);
    if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) < 1e-4) _ribbonTarget.set(x, y, z - 1);
    r.mesh.lookAt(_ribbonTarget);
    r.mesh.scale.set(thick, thick, len);
    r.mat.color.set(color);
    r.mat.opacity = alpha;
    r.mesh.visible = true;
    return r;
  }

  _triggerStreak(x, y, z, vx, vy, vz, life, len, thick, alpha, color = 0xffe6b0) {
    const s = this.streaks[this.streakCursor];
    this.streakCursor = (this.streakCursor + 1) % this.streaks.length;
    s.active = true;
    s.age = 0;
    s.life = Math.max(0.06, life);
    s.len = len;
    s.thick = thick;
    s.alpha = alpha;
    s.pos.set(x, y, z);
    s.vel.set(vx, vy, vz);
    s.mesh.position.set(x, y, z);
    _v2.set(x + vx, y + vy, z + vz);
    s.mesh.lookAt(_v2);
    s.mesh.scale.set(thick, thick, len);
    s.mat.color.set(color);
    s.mat.opacity = alpha;
    s.mesh.visible = true;
    return s;
  }

  _addScorch(pos, size, alphaMul = 1, yOverride = null) {
    const hasY = Number.isFinite(yOverride);
    if (!this.groundFn || (pos.y >= 6.5 && !hasY)) return;
    const d = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    const gy = this.groundFn(pos.x, pos.z);
    d.active = true;
    d.age = 0;
    d.life = rr(20, 32);
    d.alpha = Math.min(0.85, rr(0.48, 0.66) * alphaMul);
    d.mesh.position.set(pos.x, hasY ? yOverride : Math.max(gy + 0.035, pos.y - 0.05), pos.z);
    d.mesh.rotation.y = rand() * Math.PI * 2;
    d.mesh.scale.set(size, 1, size);
    d.mat.opacity = d.alpha;
    d.mesh.visible = true;
  }

  /** Ring of fast low dust puffs kicked up and outward by a heavy ground hit. */
  _dustWall(pos, radius, strength = 1, count = 18) {
    const r = Number.isFinite(radius) && radius > 0 ? radius : 8;
    const s = Math.max(0.6, (r / 8) * Math.sqrt(Math.max(0.3, strength)));
    const st = Math.min(1.7, Math.max(0.5, strength));
    const speedBase = Math.sqrt(s) * 9.2 * st;
    const puffs = Math.max(8, Math.round(count * Math.min(1.7, s)));
    const gy = Math.max(this._groundRingY(pos, 0.12), CANAL.water + 0.06);
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * TAU + rr(-0.14, 0.14);
      const r0 = r * rr(0.18, 0.36);
      const speed = speedBase * rr(0.82, 1.32);
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r0, Math.max(0.14, gy + rr(-0.02, 0.34)), pos.z + Math.sin(a) * r0),
        vel: _v2.set(Math.cos(a) * speed, rr(0.35, 1.5) * st, Math.sin(a) * speed),
        life: rr(0.65, 1.2),
        size0: rr(0.55, 0.95) * s,
        size1: rr(2.4, 3.9) * s,
        color0: i % 3 === 0 ? '#d2bfa8' : '#bda994',
        color1: '#7e7168',
        alpha0: 0.36,
        alpha1: 0,
        gravity: 0.12,
        drag: 2.1,
        floorClamp: 0.12,
        sizePow: 0.62,
      });
    }
  }

  /** Rising smoke stem + spreading cap + slow fire lobes for big blasts. */
  _mushroomSmoke(pos, strength, mega = false) {
    const baseY = Math.max(0.2, pos.y);
    const p = _v1;
    const v = _v2;

    const stemCount = mega ? 24 : 11;
    for (let i = 0; i < stemCount; i++) {
      const a = rand() * TAU;
      const r = rr(0.15, 1.3) * strength * (mega ? 1.35 : 1);
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r, baseY + rr(0.3, 1.8) * strength, pos.z + Math.sin(a) * r),
        vel: v.set(rr(-0.5, 0.5) * strength, rr(3.2, 7.2) * (mega ? 1.45 : 1), rr(-0.5, 0.5) * strength),
        life: rr(mega ? 3.2 : 2.5, mega ? 5.2 : 4.0),
        size0: rr(1.2, 2.0) * strength,
        size1: rr(mega ? 6.0 : 4.4, mega ? 9.5 : 6.4) * strength,
        color0: i % 2 === 0 ? '#433b37' : '#574b44',
        color1: '#a2948a',
        alpha0: mega ? 0.48 : 0.44,
        alpha1: 0,
        gravity: 0.32,
        drag: mega ? 0.52 : 0.78,
        floorClamp: 0.2,
        sizePow: 0.72,
      });
    }

    const capCount = mega ? 30 : 12;
    const capY = baseY + (mega ? rr(2.6, 4.6) : rr(1.8, 3.4)) * strength;
    for (let i = 0; i < capCount; i++) {
      const a = (i / capCount) * TAU + rr(-0.25, 0.25);
      const out = rr(2.2, 5.4) * (mega ? 1.35 : 1) * Math.sqrt(strength);
      const r0 = rr(0.4, 1.6) * strength;
      this.smoke.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, capY + rr(-0.7, 1.4) * strength, pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * out, rr(0.9, 2.6), Math.sin(a) * out),
        life: rr(mega ? 2.6 : 2.0, mega ? 4.6 : 3.4),
        size0: rr(1.5, 2.6) * strength,
        size1: rr(mega ? 6.0 : 4.2, mega ? 9.0 : 6.2) * strength,
        color0: i % 3 === 0 ? '#4c433d' : '#5e524b',
        color1: '#ab9d92',
        alpha0: mega ? 0.42 : 0.36,
        alpha1: 0,
        gravity: 0.24,
        drag: 0.95,
        floorClamp: 0.25,
        sizePow: 0.74,
      });
    }

    const lobCount = mega ? 16 : 6;
    for (let i = 0; i < lobCount; i++) {
      const a = rand() * TAU;
      const r0 = rr(0.3, 1.6) * strength;
      const out = rr(1.2, 4.4) * (mega ? 1.4 : 1) * Math.sqrt(strength);
      this.fire.emit({
        pos: p.set(pos.x + Math.cos(a) * r0, capY * rr(0.55, 0.98), pos.z + Math.sin(a) * r0),
        vel: v.set(Math.cos(a) * out, rr(1.2, 3.8), Math.sin(a) * out),
        life: rr(0.75, 1.45),
        size0: rr(1.2, 2.0) * strength,
        size1: rr(3.2, 5.0) * strength,
        color0: i % 3 === 0 ? '#ffc46a' : '#ff8a2a',
        color1: '#a82400',
        alpha0: 0.44,
        alpha1: 0,
        gravity: 1.1,
        drag: 1.35,
        floorClamp: 0.2,
        sizePow: 0.62,
      });
    }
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

  _triggerSlamHalo(x, y, z, delay, life, s0, s1, alpha, color) {
    if (!this.slamHalos || this.slamHalos.length === 0) return;
    const h = this.slamHalos[this.slamHaloCursor];
    this.slamHaloCursor = (this.slamHaloCursor + 1) % this.slamHalos.length;
    h.active = true;
    h.age = 0;
    h.life = life;
    h.delay = delay;
    h.s0 = s0;
    h.s1 = s1;
    h.alpha = alpha;
    h.mesh.position.set(x, y, z);
    h.mesh.scale.setScalar(s0);
    h.mat.color.set(color);
    h.mat.opacity = 0;
    h.mesh.visible = false;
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

  /**
   * Pooled transient point light. Prefers an idle slot; when all pooled lights
   * are busy it reuses the weakest remaining light, and low-priority pulses
   * (muzzle, small impacts) bow out instead of stomping a stronger explosion
   * light. `delay` (seconds) lets big blasts stagger their secondary flashes.
   */
  _pulseLight(x, y, z, color = 0xff9b45, peak = 200, life = 0.14, priority = 1, delay = 0) {
    if (!(peak > 0) || !(life > 0)) return null;
    let pick = null;
    let weakest = null;
    let weakestScore = Infinity;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[(this.lightCursor + i) % this.lights.length];
      if (!l.active) {
        pick = l;
        break;
      }
      const eff = Math.max(0, l.age - (l.delay || 0));
      const rem = Math.max(0, 1 - eff / l.life);
      const score = l.age < (l.delay || 0) ? 0 : l.peak * Math.pow(rem, 2.3);
      if (score < weakestScore) {
        weakestScore = score;
        weakest = l;
      }
    }
    if (!pick) {
      pick = weakest;
      if (!pick) return null;
      if ((pick.priority || 0) > priority && weakestScore > peak * 1.5) return null;
    }
    const idx = this.lights.indexOf(pick);
    this.lightCursor = (idx + 1) % this.lights.length;
    pick.active = true;
    pick.age = 0;
    pick.life = life;
    pick.delay = Math.max(0, Number.isFinite(delay) ? delay : 0);
    pick.peak = peak;
    pick.priority = priority;
    pick.light.position.set(x, y, z);
    pick.light.color.set(color == null ? 0xff9b45 : color);
    pick.light.intensity = pick.delay > 0 ? 0 : peak;
    return pick;
  }

  /** Ground height + small offset for flat FX rings, with a safe fallback. */
  _groundRingY(pos, offset = 0.06) {
    const gy = this.groundFn ? this.groundFn(pos.x, pos.z) : NaN;
    if (Number.isFinite(gy)) return gy + offset;
    return Math.max(offset, (pos.y ?? 0) + offset);
  }

  setGroundProvider(fn) {
    this.debris.groundFn = fn;
    this.groundFn = fn;
  }

  /**
   * Run a nested FX call under an explicit debris profile ('air' | 'ground')
   * so explosions fired during a flying-enemy death emit aircraft wreckage.
   */
  withDebrisProfile(profile, fn, opts = {}) {
    const prevProfile = this._debrisProfile;
    const prevCarrier = this._debrisCarrier;
    this._debrisProfile = profile || null;
    this._debrisCarrier = !!opts.carrier;
    try {
      return fn();
    } finally {
      this._debrisProfile = prevProfile;
      this._debrisCarrier = prevCarrier;
    }
  }

  /** Resolve the active debris profile for a blast position. */
  _currentDebrisProfile(pos, opts = null) {
    if (opts && typeof opts.profile === 'string') {
      return { profile: opts.profile, carrier: !!opts.carrier };
    }
    if (opts && opts.enemyType) {
      const spec = ENEMIES.types[opts.enemyType];
      if (spec) return { profile: spec.ground ? 'ground' : 'air', carrier: !!spec.carrier };
    }
    if (this._debrisProfile) return { profile: this._debrisProfile, carrier: this._debrisCarrier };
    if (this.debris && pos && typeof this.debris.airWreckAt === 'function') {
      const zone = this.debris.airWreckAt(pos);
      if (zone) return { profile: 'air', carrier: !!zone.carrier };
    }
    return null;
  }

  /** Ongoing burning-hull plume: dark smoke, flame tongues and sparks. */
  hullBurn(pos, color = '#ff8a2a', scale = 1, opts = {}) {
    if (!pos) return;
    const k = Math.max(0.4, Math.min(2.8, Number.isFinite(scale) ? scale : 1));
    const smokeN = Math.max(1, Math.min(3, Math.round(opts.smoke ?? 1)));
    for (let i = 0; i < smokeN; i++) {
      this.smoke.emit({
        pos: _v1.set(
          pos.x + rr(-0.35, 0.35) * k,
          Math.max(0.2, pos.y + rr(-0.15, 0.4) * k),
          pos.z + rr(-0.35, 0.35) * k,
        ),
        vel: _v2.set(rr(-0.55, 0.55) * k, rr(1.0, 2.8) * (0.55 + k * 0.35), rr(-0.55, 0.55) * k),
        life: rr(0.9, 1.9) * Math.min(1.5, 0.8 + k * 0.2),
        size0: rr(0.35, 0.65) * k,
        size1: rr(1.7, 3.2) * k,
        color0: opts.color0 || '#2b2522',
        color1: opts.color1 || '#6d625b',
        alpha0: opts.alpha ?? 0.42,
        alpha1: 0,
        gravity: 0.45,
        drag: 1.25,
        floorClamp: 0.16,
        sizePow: 0.72,
      });
    }
    const fireN = Math.max(0, Math.min(2, Math.round(opts.fire ?? 1)));
    for (let i = 0; i < fireN; i++) {
      this.fire.emit({
        pos: _v1.set(
          pos.x + rr(-0.25, 0.25) * k,
          Math.max(0.22, pos.y + rr(0, 0.3) * k),
          pos.z + rr(-0.25, 0.25) * k,
        ),
        vel: _v2.set(rr(-0.45, 0.45) * k, rr(1.1, 3.0) * (0.55 + k * 0.4), rr(-0.45, 0.45) * k),
        life: rr(0.26, 0.55),
        size0: rr(0.32, 0.58) * k,
        size1: rr(0.9, 1.5) * k,
        color0: i % 2 === 0 ? '#ffe2a8' : '#ffb04a',
        color1: color,
        alpha0: 0.72,
        alpha1: 0,
        gravity: -2.2,
        drag: 1.7,
        sizePow: 0.55,
      });
    }
    if (opts.sparks) {
      const n = typeof opts.sparks === 'number' ? Math.min(10, Math.max(1, Math.round(opts.sparks))) : 2;
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU;
        const sp = rr(2.2, 7.2) * k;
        this.fire.emit({
          pos: _v1.set(pos.x, Math.max(0.24, pos.y), pos.z),
          vel: _v2.set(Math.cos(a) * sp, rr(1.2, 5.2) * k, Math.sin(a) * sp),
          life: rr(0.28, 0.65),
          size0: rr(0.06, 0.11) * Math.min(1.6, k),
          size1: 0.02,
          color0: '#fff4cc',
          color1: color,
          alpha0: 0.95,
          alpha1: 0,
          gravity: -12,
          drag: 0.55,
          bounce: 0.28,
          sizePow: 0.5,
        });
      }
    }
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
    if (rand() < 0.4) {
      // thicker black smoke licking up over the hood
      this.smoke.emit({
        pos: _v1.set(ox + rr(-0.12, 0.12), oy + 0.15, oz + rr(-0.12, 0.12)),
        vel: _v2.set(rr(-0.25, 0.25), rr(1.6, 2.8), rr(-0.25, 0.25)),
        life: rr(0.75, 1.3),
        size0: rr(0.4, 0.6) * (0.85 + urgency * 0.35),
        size1: rr(1.7, 2.6) * (0.85 + urgency * 0.35),
        color0: '#262220',
        color1: '#625850',
        alpha0: 0.36,
        alpha1: 0,
        gravity: 1.25,
        drag: 1.0,
        floorClamp: 0.12,
        sizePow: 0.7,
      });
    }
    if (rand() < 0.28 + urgency * 0.2) {
      // glowing ember bits kicked up by the fire
      this.fire.emit({
        pos: _v1.set(ox + rr(-0.25, 0.25), oy + rr(0, 0.2), oz + rr(-0.25, 0.25)),
        vel: _v2.set(rr(-0.8, 0.8), rr(1.4, 3.2), rr(-0.8, 0.8)),
        life: rr(0.5, 1.1),
        size0: rr(0.06, 0.11),
        size1: rr(0.03, 0.05),
        color0: '#ffe2a0',
        color1: '#ff5a12',
        alpha0: 0.9,
        alpha1: 0,
        gravity: -1.4,
        drag: 1.0,
        sizePow: 0.6,
      });
    }
  }

  /** Small breath of dust for light impacts. */
  dustPuff(pos, scale = 1) {
    const puffs = 3 + (rand() < 0.45 ? 1 : 0);
    for (let i = 0; i < puffs; i++) {
      const a = rand() * Math.PI * 2;
      const sp = rr(0.4, 1.6) * scale;
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.35, 0.35) * scale, Math.max(0.12, pos.y), pos.z + rr(-0.35, 0.35) * scale),
        vel: _v2.set(Math.cos(a) * sp, rr(0.5, 1.6), Math.sin(a) * sp),
        life: rr(0.5, 0.95),
        size0: rr(0.35, 0.55) * scale,
        size1: rr(1.4, 2.1) * scale,
        color0: i === 3 ? '#b3a696' : '#c6bbae',
        color1: '#8b8179',
        alpha0: 0.3,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.2,
        floorClamp: 0.1,
        sizePow: 0.68,
      });
    }
    if (scale >= 0.55 && rand() < 0.25) {
      const s = rr(0.05, 0.1) * scale;
      this.debris.spawn({
        x: pos.x + rr(-0.2, 0.2),
        y: Math.max(0.08, pos.y + 0.05),
        z: pos.z + rr(-0.2, 0.2),
        vx: rr(-1.3, 1.3),
        vy: rr(1.0, 2.6),
        vz: rr(-1.3, 1.3),
        sx: s * rr(0.8, 1.4),
        sy: s * rr(0.6, 1.0),
        sz: s * rr(0.8, 1.3),
        color: rand() < 0.5 ? '#b9ad9f' : '#8f8478',
        life: 2.4,
      });
    }
  }

  /** Foamy splash when debris or a car drops into the canal. */
  waterSplash(pos, scale = 1) {
    // droplets
    const n = Math.round(20 * Math.min(1.7, scale));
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
    for (let i = 0; i < 9; i++) {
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
    // low drifting mist over the splash
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2;
      const r = rr(0.2, 1.0) * scale;
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r, pos.y + 0.18, pos.z + Math.sin(a) * r),
        vel: _v2.set(Math.cos(a) * rr(0.4, 1.2), rr(0.3, 0.9), Math.sin(a) * rr(0.4, 1.2)),
        life: rr(0.9, 1.5),
        size0: rr(0.6, 0.9) * scale,
        size1: rr(2.0, 2.9) * scale,
        color0: '#e4f4fb',
        color1: '#a9cfe0',
        alpha0: 0.22,
        alpha1: 0,
        gravity: 0.12,
        drag: 1.5,
        floorClamp: pos.y + 0.02,
        sizePow: 0.68,
      });
    }
    this._triggerRing(pos.x, CANAL.water + 0.03, pos.z, 0, 0.55, 0.35, 2.6 * scale, 0.46, 0xcdeeff);
    this._triggerRing(pos.x, CANAL.water + 0.035, pos.z, 0.08, 0.85, 0.2, 1.5 * scale, 0.26, 0x9fd6f0);
    this._triggerRing(pos.x, CANAL.water + 0.032, pos.z, 0.16, 0.8, 0.15, 2.9 * scale, 0.18, 0xe6f7ff);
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
    // pooled glow beads at the hit point so distant tracers still read at night
    this.fire.emit({
      pos: _v1.copy(to),
      vel: _v2.set(0, 0, 0),
      life: 0.085,
      size0: rr(0.2, 0.28),
      size1: rr(0.44, 0.6),
      color0: '#fff8e0',
      color1: '#ffb45a',
      alpha0: 0.95,
      alpha1: 0,
      sizePow: 0.5,
    });
    this.fire.emit({
      pos: _v1.copy(to),
      vel: _v2.set(0, 0, 0),
      life: 0.065,
      size0: rr(0.11, 0.16),
      size1: rr(0.2, 0.28),
      color0: '#ffffff',
      color1: '#fff0c8',
      alpha0: 1,
      alpha1: 0,
      sizePow: 0.5,
    });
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
    // a couple of bright fast streaks
    for (let i = 0; i < 2; i++) {
      const a = rand() * Math.PI * 2;
      const sp = rr(5.5, 11) * scale;
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y + 0.03, pos.z),
        vel: _v2.set(Math.cos(a) * sp, rr(1.0, 4.6) * scale, Math.sin(a) * sp),
        life: rr(0.1, 0.2),
        size0: rr(0.07, 0.13) * scale,
        size1: 0.015,
        color0: '#fffdf0',
        color1: color,
        alpha0: 1,
        alpha1: 0,
        gravity: -16,
        drag: 0.5,
        bounce: 0.2,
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
    // central glow bead so impacts flash against dark surfaces
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y + 0.04, pos.z),
      vel: _v2.set(0, 0, 0),
      life: 0.12,
      size0: rr(0.16, 0.24) * Math.max(0.6, scale),
      size1: 0.04,
      color0: '#fff6da',
      color1: color,
      alpha0: 0.8,
      alpha1: 0,
      drag: 2.0,
      sizePow: 0.5,
    });
    // surface-aware puff: ground hits pop a tiny dust ring, wall hits a glow
    if (rand() < 0.22) {
      const gy = this.groundFn ? this.groundFn(pos.x, pos.z) : NaN;
      const grounded = !Number.isFinite(gy) || Math.abs(pos.y - gy) < 0.6;
      if (grounded) {
        const ringY = Number.isFinite(gy) ? gy + 0.05 : Math.max(0.05, pos.y + 0.03);
        this._triggerRing(pos.x, ringY, pos.z, 0, 0.24, 0.12, 0.85 * Math.max(0.55, scale), 0.22, color);
      } else {
        this._triggerFlash(pos.x, pos.y + 0.05, pos.z, 0.09, 0.25 * scale, 1.0 * scale, 0.24, color);
      }
    }
    // tiny transient light on solid hits so surfaces catch the color
    if (scale >= 0.8 && rand() < 0.55) {
      this._pulseLight(pos.x, pos.y + 0.08, pos.z, color, 72 * scale, 0.08, 1);
    }
  }

  grenadeTrail(pos, color = null) {
    const fuseColor = color || (this._grenadeSpark ? '#7dff9a' : '#ffb03a');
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
      life: rr(0.14, 0.26),
      size0: rr(0.3, 0.4),
      size1: 0.05,
      color0: '#fff8d8',
      color1: fuseColor,
      alpha0: 0.9,
      alpha1: 0,
      drag: 2.0,
      sizePow: 0.5,
    });
    // alternating spark / smoke wisps around the spinning shell
    this._grenadeSpin = (this._grenadeSpin + 1.85) % TAU;
    const spinX = Math.cos(this._grenadeSpin) * 0.16;
    const spinZ = Math.sin(this._grenadeSpin) * 0.16;
    this._grenadeSpark = !this._grenadeSpark;
    if (this._grenadeSpark) {
      this.fire.emit({
        pos: _v1.set(pos.x + spinX, pos.y + rr(-0.03, 0.05), pos.z + spinZ),
        vel: _v2.set(spinX * 7 + rr(-0.3, 0.3), rr(0.2, 1.4), spinZ * 7 + rr(-0.3, 0.3)),
        life: rr(0.16, 0.3),
        size0: rr(0.13, 0.2),
        size1: 0.02,
        color0: '#f4ffe0',
        color1: fuseColor,
        alpha0: 0.98,
        alpha1: 0,
        gravity: -8,
        drag: 0.9,
        bounce: 0.2,
        sizePow: 0.5,
      });
    } else {
      this.smoke.emit({
        pos: _v1.set(pos.x - spinX, pos.y + rr(-0.04, 0.04), pos.z - spinZ),
        vel: _v2.set(-spinX * 1.8 + rr(-0.25, 0.25), rr(0.05, 0.5), -spinZ * 1.8 + rr(-0.25, 0.25)),
        life: rr(0.45, 0.75),
        size0: rr(0.18, 0.28),
        size1: rr(0.7, 1.05),
        color0: '#b9aea0',
        color1: '#5f5752',
        alpha0: 0.24,
        alpha1: 0,
        gravity: 0.35,
        drag: 1.5,
        floorClamp: 0.1,
        sizePow: 0.65,
      });
    }
  }

  /** Glowing ember trail behind enemy projectiles (bright additive at night). */
  enemyTrail(pos, color = '#ff9a3a') {
    this.fire.emit({
      pos: _v1.set(pos.x + rr(-0.05, 0.05), pos.y + rr(-0.05, 0.05), pos.z + rr(-0.05, 0.05)),
      vel: _v2.set(rr(-0.25, 0.25), rr(-0.1, 0.35), rr(-0.25, 0.25)),
      life: rr(0.24, 0.42),
      size0: rr(0.42, 0.62),
      size1: 0.07,
      color0: '#fff0c0',
      color1: color,
      alpha0: 0.86,
      alpha1: 0,
      drag: 1.8,
      sizePow: 0.55,
    });
    // white-hot core bead keeps distant enemy shots readable
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y, pos.z),
      vel: _v2.set(rr(-0.12, 0.12), rr(-0.05, 0.18), rr(-0.12, 0.12)),
      life: rr(0.14, 0.26),
      size0: rr(0.16, 0.26),
      size1: 0.03,
      color0: '#ffffff',
      color1: color,
      alpha0: 0.82,
      alpha1: 0,
      drag: 2.0,
      sizePow: 0.5,
    });
    if (rand() < 0.3) {
      const a = rand() * TAU;
      const sp = rr(0.8, 2.6);
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y, pos.z),
        vel: _v2.set(Math.cos(a) * sp, rr(0.3, 1.8), Math.sin(a) * sp),
        life: rr(0.24, 0.48),
        size0: rr(0.07, 0.12),
        size1: 0.02,
        color0: '#fff2c4',
        color1: color,
        alpha0: 0.9,
        alpha1: 0,
        gravity: -5,
        drag: 1.0,
        sizePow: 0.5,
      });
    }
    if (rand() < 0.4) {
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

  _rocketTrailStyle(style) {
    return ROCKET_TRAIL_STYLES[style] || ROCKET_TRAIL_STYLES.r6;
  }

  /**
   * Core multi-layer rocket exhaust emitter. Draws from the shared smoke/fire
   * particle pools plus the pooled core/smoke ribbon sets, so cadence stays
   * bounded no matter how many rockets are airborne.
   */
  _emitRocketTrail(pos, vel, styleKey, size = 1, hotOverride = null, coreOverride = null) {
    const pal = this._rocketTrailStyle(styleKey);
    const stats = this.rocketFxStats;
    const hot = hotOverride || pal.hot;
    const core = coreOverride || pal.core;
    const speed = Math.hypot(vel.x, vel.y, vel.z) || 1;
    const vx = vel.x / speed;
    const vy = vel.y / speed;
    const vz = vel.z / speed;
    const s = Math.max(0.55, size);

    // 1. thick billowing smoke puffs (expanding, turbulent, long linger)
    if (rand() < 0.62) {
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.08, 0.08) * s, pos.y + rr(-0.08, 0.08) * s, pos.z + rr(-0.08, 0.08) * s),
        vel: _v2.set(
          -vel.x * 0.02 + rr(-0.42, 0.42) * s,
          -vel.y * 0.02 + rr(-0.1, 0.62) * s,
          -vel.z * 0.02 + rr(-0.42, 0.42) * s,
        ),
        life: rr(0.95, 1.65) * (0.9 + 0.1 * s),
        size0: rr(0.34, 0.5) * s,
        size1: rr(1.65, 2.45) * s,
        color0: pal.smokeLight,
        color1: pal.smokeMid,
        alpha0: pal.smokeAlpha,
        alpha1: 0,
        gravity: 0.28,
        drag: 1.05,
        floorClamp: 0.12,
        sizePow: 0.7,
      });
      stats.smokePuffs++;
    }
    // 2. darker turbulent edges wrapping the bright core
    if (rand() < 0.46) {
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.1, 0.1) * s, pos.y + rr(-0.09, 0.09) * s, pos.z + rr(-0.1, 0.1) * s),
        vel: _v2.set(
          -vel.x * 0.018 + rr(-0.55, 0.55) * s,
          -vel.y * 0.015 + rr(-0.1, 0.52) * s,
          -vel.z * 0.018 + rr(-0.55, 0.55) * s,
        ),
        life: rr(1.1, 1.9) * (0.9 + 0.1 * s),
        size0: rr(0.38, 0.56) * s,
        size1: rr(1.9, 2.9) * s,
        color0: pal.smokeDark,
        color1: pal.smokeEdge,
        alpha0: pal.edgeAlpha,
        alpha1: 0,
        gravity: 0.24,
        drag: 0.95,
        floorClamp: 0.12,
        sizePow: 0.72,
      });
      stats.smokePuffs++;
    }

    // 3. bright core flame streak
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y, pos.z),
      vel: _v2.set(
        -vel.x * 0.04 + rr(-0.3, 0.3),
        -vel.y * 0.04 + rr(-0.1, 0.3),
        -vel.z * 0.04 + rr(-0.3, 0.3),
      ),
      life: rr(0.15, 0.28),
      size0: rr(0.44, 0.62) * s,
      size1: 0.06,
      color0: pal.flash,
      color1: hot,
      alpha0: 0.98,
      alpha1: 0,
      drag: 2.4,
      sizePow: 0.5,
    });
    if (rand() < 0.82) {
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y, pos.z),
        vel: _v2.set(
          -vel.x * 0.05 + rr(-0.25, 0.25),
          -vel.y * 0.05 + rr(-0.1, 0.25),
          -vel.z * 0.05 + rr(-0.25, 0.25),
        ),
        life: rr(0.1, 0.2),
        size0: rr(0.26, 0.38) * s,
        size1: 0.03,
        color0: 0xffffff,
        color1: core,
        alpha0: 1,
        alpha1: 0,
        drag: 2.2,
        sizePow: 0.5,
      });
    }

    // 4. shock-diamond / heat flicker beads hugging the nozzle
    const shockN = rand() < 0.7 ? 2 : 1;
    for (let i = 0; i < shockN; i++) {
      const back = rr(0.28, 0.72) + i * 0.22;
      const dsz = (i === 0 ? rr(0.2, 0.3) : rr(0.12, 0.18)) * s;
      this.fire.emit({
        pos: _v1.set(pos.x - vx * back, pos.y - vy * back, pos.z - vz * back),
        vel: _v2.set(-vel.x * 0.02 + rr(-0.2, 0.2), -vel.y * 0.02 + rr(-0.1, 0.2), -vel.z * 0.02 + rr(-0.2, 0.2)),
        life: rr(0.06, 0.13),
        size0: dsz,
        size1: dsz * 0.25,
        color0: 0xffffff,
        color1: pal.shock,
        alpha0: 0.95,
        alpha1: 0,
        drag: 1.5,
        sizePow: 0.5,
      });
      stats.shockDiamonds++;
    }
    if (rand() < 0.4) {
      const back = rr(0.25, 0.6);
      this.fire.emit({
        pos: _v1.set(pos.x - vx * back + rr(-0.08, 0.08), pos.y - vy * back + rr(-0.08, 0.08), pos.z - vz * back + rr(-0.08, 0.08)),
        vel: _v2.set(rr(-0.3, 0.3), rr(-0.1, 0.3), rr(-0.3, 0.3)),
        life: rr(0.05, 0.1),
        size0: rr(0.16, 0.26) * s,
        size1: 0.02,
        color0: pal.core,
        color1: pal.hot,
        alpha0: 0.85,
        alpha1: 0,
        drag: 1.8,
        sizePow: 0.5,
      });
    }

    // 5. pooled core ribbon gives a crisp continuous flame line
    const ribbonLen = clamp(speed * 0.045, 0.9, 2.6) * s;
    this._triggerRibbon(
      this.rocketRibbons,
      'rocketRibbonCursor',
      pos.x - vx * ribbonLen * 0.4,
      pos.y - vy * ribbonLen * 0.4,
      pos.z - vz * ribbonLen * 0.4,
      -vx * 1.1,
      -vy * 1.1,
      -vz * 1.1,
      0.17,
      ribbonLen,
      0.2 * s,
      0.82,
      pal.ribbon,
    );
    stats.ribbons++;
    // 6. subtle normal-blend smoke ribbon so the path reads against the skyline
    if (rand() < 0.72) {
      const smokeLen = clamp(speed * 0.075, 1.2, 3.6) * s;
      this._triggerRibbon(
        this.smokeRibbons,
        'smokeRibbonCursor',
        pos.x - vx * smokeLen * 0.45,
        pos.y - vy * smokeLen * 0.45,
        pos.z - vz * smokeLen * 0.45,
        -vx * 1.4,
        -vy * 1.4,
        -vz * 1.4,
        0.42,
        smokeLen,
        0.55 * s,
        pal.edgeAlpha * 0.72,
        pal.smokeRibbon,
      );
      stats.smokeRibbons++;
    }

    // 7. glowing embers / sparks flicking off the exhaust
    const emberCount = rand() < 0.35 ? 2 : 1;
    for (let i = 0; i < emberCount; i++) {
      if (i === 1 && rand() < 0.45) break;
      const a = rand() * TAU;
      const sp = rr(1.2, 3.8) * s;
      const back = rr(0.2, 0.7);
      this.fire.emit({
        pos: _v1.set(pos.x - vx * back, pos.y - vy * back, pos.z - vz * back),
        vel: _v2.set(
          -vel.x * 0.12 + Math.cos(a) * sp,
          -vel.y * 0.1 + rr(0.2, 2.2) * s,
          -vel.z * 0.12 + Math.sin(a) * sp,
        ),
        life: rr(0.22, 0.5),
        size0: rr(0.07, 0.14) * s,
        size1: 0.02,
        color0: pal.ember0,
        color1: pal.ember1,
        alpha0: 0.95,
        alpha1: 0,
        gravity: -6,
        drag: 0.9,
        sizePow: 0.5,
      });
      stats.embers++;
    }
  }

  /**
   * Rocket exhaust: orange/white by default; pass a color (e.g. '#7fe8ff')
   * for look-specific variants, or opts.style for the richer palettes
   * ('r6' | 'wasp' | 'rocketeer' | 'behemoth').
   */
  rocketTrail(pos, vel, color = null, opts = null) {
    if (!pos || !vel) return;
    const style = opts && opts.style && ROCKET_TRAIL_STYLES[opts.style] ? opts.style : 'r6';
    const size = opts && Number.isFinite(opts.size) ? opts.size : 1;
    const stats = this.rocketFxStats;
    stats.trailTicks++;
    stats.styles[style] = (stats.styles[style] || 0) + 1;
    this._emitRocketTrail(pos, vel, style, size, color, color);
  }

  /** Heavy enemy rocket/shell exhaust (Rocketeer orange/dark, Behemoth dark). */
  enemyRocketTrail(pos, vel, kind = 'rocketeer') {
    if (!pos || !vel) return;
    const style = kind === 'behemoth' ? 'behemoth' : 'rocketeer';
    const stats = this.rocketFxStats;
    stats.trailTicks++;
    stats.styles[style] = (stats.styles[style] || 0) + 1;
    this._emitRocketTrail(pos, vel, style, style === 'behemoth' ? 1.4 : 1.05);
  }

  /**
   * Launch backblast: expanding smoke ring + hot flame gust + spark spray + flash.
   * Shared by player R-6/WASP launches and enemy Rocketeer/Behemoth shots.
   */
  rocketLaunch(pos, dir, style = 'r6') {
    if (!pos) return;
    const pal = this._rocketTrailStyle(style);
    const stats = this.rocketFxStats;
    const scale = style === 'behemoth' ? 1.55 : style === 'rocketeer' ? 1.15 : 1.0;
    let dx = dir && Number.isFinite(dir.x) ? dir.x : 0;
    let dy = dir && Number.isFinite(dir.y) ? dir.y : 0;
    let dz = dir && Number.isFinite(dir.z) ? dir.z : -1;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    // perpendicular basis (a, b) around the launch axis
    let ux = 0;
    let uy = 1;
    let uz = 0;
    if (Math.abs(dy) > 0.9) {
      ux = 1;
      uy = 0;
    }
    let ax = dy * uz - dz * uy;
    let ay = dz * ux - dx * uz;
    let az = dx * uy - dy * ux;
    const al = Math.hypot(ax, ay, az) || 1;
    ax /= al;
    ay /= al;
    az /= al;
    const bx = dy * az - dz * ay;
    const by = dz * ax - dx * az;
    const bz = dx * ay - dy * ax;

    // 1. expanding backblast smoke ring / dust kicked off the muzzle
    const ringN = style === 'r6' ? 12 : 10;
    for (let i = 0; i < ringN; i++) {
      const a = (i / ringN) * TAU + rr(-0.2, 0.2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = ax * ca + bx * sa;
      const ry = ay * ca + by * sa;
      const rz = az * ca + bz * sa;
      const out = rr(2.4, 5.2) * scale;
      const back = rr(1.2, 3.4) * scale;
      const r0 = rr(0.15, 0.4);
      this.smoke.emit({
        pos: _v1.set(pos.x + rx * r0 - dx * 0.15, pos.y + ry * r0 - dy * 0.15, pos.z + rz * r0 - dz * 0.15),
        vel: _v2.set(rx * out - dx * back + rr(-0.3, 0.3), ry * out - dy * back + rr(0.1, 0.7), rz * out - dz * back + rr(-0.3, 0.3)),
        life: rr(0.8, 1.45),
        size0: rr(0.32, 0.5) * scale,
        size1: rr(1.7, 2.6) * scale,
        color0: pal.smokeLight,
        color1: pal.smokeMid,
        alpha0: 0.36,
        alpha1: 0,
        gravity: 0.25,
        drag: 1.5,
        floorClamp: 0.12,
        sizePow: 0.68,
      });
      stats.smokePuffs++;
    }
    // 2. hot flame gust out of the nozzle
    for (let i = 0; i < 7; i++) {
      const a = rand() * TAU;
      const r = rr(0.4, 1.4) * scale;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = ax * ca + bx * sa;
      const ry = ay * ca + by * sa;
      const rz = az * ca + bz * sa;
      const f0 = rr(0.05, 0.35);
      const fwd = rr(2.5, 6.5) * scale;
      this.fire.emit({
        pos: _v1.set(pos.x + dx * f0, pos.y + dy * f0, pos.z + dz * f0),
        vel: _v2.set(
          dx * fwd + rx * r + rr(-0.3, 0.3),
          dy * fwd + ry * r + rr(0.1, 0.6),
          dz * fwd + rz * r + rr(-0.3, 0.3),
        ),
        life: rr(0.16, 0.3),
        size0: rr(0.42, 0.7) * scale,
        size1: 0.06,
        color0: pal.flash,
        color1: pal.hot,
        alpha0: 0.95,
        alpha1: 0,
        drag: 2.4,
        sizePow: 0.5,
      });
    }
    // 3. spark spray + lingering embers
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU;
      const r = rr(0.5, 1.6) * scale;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = ax * ca + bx * sa;
      const ry = ay * ca + by * sa;
      const rz = az * ca + bz * sa;
      const back = rr(1.0, 4.5) * scale;
      const fwd = rr(1.5, 5.0) * scale;
      this.fire.emit({
        pos: _v1.set(pos.x + dx * rr(0.05, 0.4), pos.y + dy * rr(0.05, 0.4), pos.z + dz * rr(0.05, 0.4)),
        vel: _v2.set(rx * r + dx * fwd - dx * back, ry * r + dy * fwd - dy * back + rr(0.2, 1.2), rz * r + dz * fwd - dz * back),
        life: rr(0.24, 0.55),
        size0: rr(0.08, 0.15) * scale,
        size1: 0.02,
        color0: pal.ember0,
        color1: pal.ember1,
        alpha0: 0.95,
        alpha1: 0,
        gravity: -7,
        drag: 0.85,
        sizePow: 0.5,
      });
      stats.embers++;
    }
    // 4. muzzle flash + a short hot ribbon kicked backward
    this._triggerFlash(
      pos.x + dx * 0.25,
      pos.y + dy * 0.25,
      pos.z + dz * 0.25,
      0.12,
      0.65 * scale,
      2.8 * scale,
      0.58,
      pal.flash,
    );
    this._triggerRibbon(
      this.rocketRibbons,
      'rocketRibbonCursor',
      pos.x - dx * 0.4,
      pos.y - dy * 0.4,
      pos.z - dz * 0.4,
      -dx * 3.5,
      -dy * 3.5,
      -dz * 3.5,
      0.16,
      1.3 * scale,
      0.22 * scale,
      0.8,
      pal.ribbon,
    );
    stats.launches++;
    stats.launchBursts++;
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
    // short directional plume out of the barrel
    for (let i = 0; i < 2; i++) {
      this.smoke.emit({
        pos: _v1.set(pos.x + dir.x * (0.35 + i * 0.18), pos.y + dir.y * (0.35 + i * 0.18), pos.z + dir.z * (0.35 + i * 0.18)),
        vel: _v2.set(dir.x * rr(2.4, 4.6) + rr(-0.3, 0.3), dir.y * rr(2.4, 4.6) + rr(0.05, 0.6), dir.z * rr(2.4, 4.6) + rr(-0.3, 0.3)),
        life: rr(0.5, 0.9),
        size0: rr(0.32, 0.5),
        size1: rr(1.25, 1.9),
        color0: '#b9ab9b',
        color1: '#625851',
        alpha0: 0.2,
        alpha1: 0,
        drag: 2.0,
        gravity: 0.35,
        floorClamp: 0.1,
        sizePow: 0.68,
      });
    }
    // small ember spray down the firing line
    for (let i = 0; i < 3; i++) {
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y, pos.z),
        vel: _v2.set(dir.x * rr(7, 15) + rr(-1.5, 1.5), dir.y * rr(7, 15) + rr(-1.2, 1.8), dir.z * rr(7, 15) + rr(-1.5, 1.5)),
        life: rr(0.2, 0.42),
        size0: rr(0.08, 0.14),
        size1: 0.02,
        color0: '#fff2c0',
        color1: '#ff6414',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -15,
        drag: 0.45,
        bounce: 0.22,
        sizePow: 0.5,
      });
    }
    // bright muzzle core glow just ahead of the barrel
    this.fire.emit({
      pos: _v1.set(pos.x + dir.x * 0.14, pos.y + dir.y * 0.14, pos.z + dir.z * 0.14),
      vel: _v2.set(dir.x * 1.6 + rr(-0.2, 0.2), dir.y * 1.6 + rr(-0.2, 0.2), dir.z * 1.6 + rr(-0.2, 0.2)),
      life: 0.1,
      size0: rr(0.42, 0.56),
      size1: 0.08,
      color0: '#ffffff',
      color1: '#ffd58a',
      alpha0: 1,
      alpha1: 0,
      drag: 3.0,
      sizePow: 0.5,
    });
    this._triggerFlash(
      pos.x + dir.x * 0.28,
      pos.y + dir.y * 0.28,
      pos.z + dir.z * 0.28,
      0.09,
      0.55,
      1.8,
      0.44,
      0xffcf7a,
    );
    // brief warm weapon flash on surrounding walls/ground
    this._pulseLight(
      pos.x + dir.x * 0.25,
      pos.y + dir.y * 0.25 + 0.1,
      pos.z + dir.z * 0.25,
      0xffb45a,
      210,
      0.085,
      1,
    );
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
    if (rand() < 0.35) {
      const a = rand() * Math.PI * 2;
      const speed = rr(1.2, 2.8);
      this.smoke.emit({
        pos: _v1.set(pos.x + rr(-0.35, 0.35), Math.max(0.14, pos.y * 0.4), pos.z + rr(-0.35, 0.35)),
        vel: _v2.set(Math.cos(a) * speed, rr(0.2, 0.8), Math.sin(a) * speed),
        life: rr(0.8, 1.5),
        size0: rr(0.55, 0.9),
        size1: rr(2.4, 3.6),
        color0: '#8f8074',
        color1: '#5d534d',
        alpha0: 0.28,
        alpha1: 0,
        gravity: 0.2,
        drag: 1.9,
        floorClamp: 0.12,
        sizePow: 0.7,
      });
    }
  }

  // ---- optional second-pass methods (guarded; safe with missing args) -----

  /** Ground pickup / weapon unlock flourish: ring, coloured sparks, soft flash. */
  pickupBurst(pos, color = 0xffffff, type = '') {
    if (!pos) return;
    const c = color == null ? 0xffffff : color;
    const strength = type === 'overdrive' ? 1.25 : type === 'shield' ? 1.15 : 1;
    const ringY = this._groundRingY(pos, 0.07);
    this._triggerRing(pos.x, ringY, pos.z, 0, 0.55, 0.3, 2.6 * strength, 0.5, c);
    this._triggerRing(pos.x, ringY + 0.015, pos.z, 0.07, 0.45, 0.2, 1.7 * strength, 0.3, c);
    this._triggerFlash(pos.x, pos.y + 0.4, pos.z, 0.28, 0.7 * strength, 3.8 * strength, 0.42, c);
    this._pulseLight(pos.x, pos.y + 0.45, pos.z, c, 240 * strength, 0.32, 2);
    for (let i = 0; i < 14; i++) {
      const a = rand() * TAU;
      const sp = rr(2.4, 7.2) * strength;
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * 0.18, Math.max(0.2, pos.y + rr(0.1, 0.9)), pos.z + Math.sin(a) * 0.18),
        vel: _v2.set(Math.cos(a) * sp, rr(1.5, 5.2) * strength, Math.sin(a) * sp),
        life: rr(0.35, 0.7),
        size0: rr(0.07, 0.15),
        size1: 0.02,
        color0: i % 4 === 0 ? '#ffffff' : c,
        color1: c,
        alpha0: 0.95,
        alpha1: 0,
        gravity: -12,
        drag: 0.75,
        bounce: 0.2,
        sizePow: 0.5,
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = rand() * TAU;
      const sp = rr(0.3, 1.1);
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * 0.3, Math.max(0.25, pos.y + rr(0.3, 0.9)), pos.z + Math.sin(a) * 0.3),
        vel: _v2.set(Math.cos(a) * sp, rr(0.7, 1.8), Math.sin(a) * sp),
        life: rr(0.6, 1.05),
        size0: rr(0.1, 0.18),
        size1: rr(0.03, 0.06),
        color0: c,
        color1: c,
        alpha0: 0.7,
        alpha1: 0,
        gravity: 0.7,
        drag: 1.3,
        sizePow: 0.6,
      });
    }
  }

  /** Cyan Aegis energy ripple + hit sparks. `dir` is optional. */
  shieldHit(pos, dir = null) {
    if (!pos) return;
    const hasDir = !!dir && Number.isFinite(dir.x) && Number.isFinite(dir.z);
    const dx = hasDir ? dir.x : 0;
    const dy = hasDir && Number.isFinite(dir.y) ? dir.y : 0;
    const dz = hasDir ? dir.z : 0;
    const ringY = this._groundRingY(pos, 0.07);
    this._triggerRing(pos.x, ringY, pos.z, 0, 0.45, 0.3, 2.0, 0.42, 0x58eeff);
    this._triggerRing(pos.x, Math.max(ringY + 0.05, pos.y + 0.9), pos.z, 0.04, 0.36, 0.25, 1.6, 0.34, 0x9ff8ff);
    this._triggerFlash(pos.x, pos.y + 0.85, pos.z, 0.2, 0.7, 2.6, 0.36, 0x6ef2ff);
    this._pulseLight(pos.x, pos.y + 0.9, pos.z, 0x58eeff, 190, 0.16, 2);
    for (let i = 0; i < 12; i++) {
      const a = rand() * TAU;
      const sp = rr(3.2, 9);
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * 0.25, Math.max(0.2, pos.y + rr(0.35, 1.4)), pos.z + Math.sin(a) * 0.25),
        vel: _v2.set(Math.cos(a) * sp + dx * rr(0.8, 2.6), rr(0.8, 4.4) + dy * 2, Math.sin(a) * sp + dz * rr(0.8, 2.6)),
        life: rr(0.16, 0.38),
        size0: rr(0.07, 0.14),
        size1: 0.02,
        color0: i % 3 === 0 ? '#ffffff' : '#a8fbff',
        color1: '#2fb6ff',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -8,
        drag: 0.9,
        bounce: 0.15,
        sizePow: 0.5,
      });
    }
    for (let i = 0; i < 3; i++) {
      const a = rand() * TAU;
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * 0.45, Math.max(0.25, pos.y + rr(0.4, 1.1)), pos.z + Math.sin(a) * 0.45),
        vel: _v2.set(Math.cos(a) * rr(0.3, 1.0), rr(0.4, 1.2), Math.sin(a) * rr(0.3, 1.0)),
        life: rr(0.45, 0.85),
        size0: rr(0.12, 0.2),
        size1: rr(0.03, 0.06),
        color0: '#b6fbff',
        color1: '#2fb6ff',
        alpha0: 0.6,
        alpha1: 0,
        gravity: 0.5,
        drag: 1.4,
        sizePow: 0.6,
      });
    }
  }

  /**
   * Jetpack rocket-dash exhaust helper: twin ion/exhaust plumes, pooled streak
   * trails, sparks/embers, heat/smoke wisps, an under-glow light and a big
   * ignition burst (ground dust ring + expanding shock rings + radial sparks).
   * Call every frame while thrusting; `opts.ignite` adds the one-frame burst.
   * Bounded: emitters are accumulator-gated and draw from shared pools only.
   * @param {THREE.Vector3} pos player feet position
   * @param {THREE.Vector3|null} [vel] player velocity (exhaust inherits a little)
   * @param {number} [dt] frame delta in seconds
   * @param {{yaw?: number, ignite?: boolean, strength?: number}} [opts]
   */
  jetpack(pos, vel = null, dt = 0.016, opts = {}) {
    if (!pos) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
    const strength = Math.max(0.4, Math.min(1.6, Number.isFinite(opts.strength) ? opts.strength : 1));
    const ignite = !!opts.ignite;
    const yaw = Number.isFinite(opts.yaw) ? opts.yaw : 0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const pvx = vel && Number.isFinite(vel.x) ? vel.x : 0;
    const pvy = vel && Number.isFinite(vel.y) ? vel.y : 0;
    const pvz = vel && Number.isFinite(vel.z) ? vel.z : 0;
    this._jetFrameParticles = 0;

    // 1. Twin ion plumes: cyan-white cores from both backpack nozzles.
    this._jetAcc += step * (ignite ? 270 : 150) * strength;
    let count = Math.min(14, Math.floor(this._jetAcc));
    this._jetAcc -= count;
    if (ignite) count = Math.max(count, 10);
    for (let i = 0; i < count; i++) {
      const side = (i % 2 === 0 ? -1 : 1) * rr(0.16, 0.32);
      const bx = pos.x + backX * rr(0.2, 0.44) + rightX * side;
      const bz = pos.z + backZ * rr(0.2, 0.44) + rightZ * side;
      const by = pos.y + rr(0.28, 1.02);
      const amber = i % 5 === 0;
      const down = rr(8.5, 15.5) * strength;
      this.fire.emit({
        pos: _v1.set(bx, by, bz),
        vel: _v2.set(
          pvx * 0.35 + backX * rr(0.5, 2.4) + rr(-0.8, 0.8),
          pvy * 0.2 - down,
          pvz * 0.35 + backZ * rr(0.5, 2.4) + rr(-0.8, 0.8),
        ),
        life: rr(0.16, 0.34),
        size0: rr(0.15, 0.28) * strength,
        size1: rr(0.03, 0.07),
        color0: amber ? '#fff0b8' : '#e6feff',
        color1: amber ? '#ff6a1e' : '#2fa8ff',
        alpha0: 0.95,
        alpha1: 0,
        gravity: 0.5,
        drag: 2.4,
        sizePow: 0.5,
      });
      this._jetFrameParticles++;
    }

    // 2. Pooled ion/heat streak trails behind the nozzles.
    this._jetStreakAcc += step * (ignite ? 42 : 22) * strength;
    let streaks = Math.floor(this._jetStreakAcc);
    if (streaks > 0 || ignite) {
      this._jetStreakAcc -= streaks;
      streaks = Math.min(5, streaks + (ignite ? 5 : 0));
      for (let i = 0; i < streaks; i++) {
        const side = (i % 2 === 0 ? -1 : 1) * rr(0.16, 0.32);
        const sx = pos.x + backX * rr(0.14, 0.36) + rightX * side;
        const sz = pos.z + backZ * rr(0.14, 0.36) + rightZ * side;
        const sy = pos.y + rr(0.2, 0.95);
        this._triggerStreak(
          sx,
          sy,
          sz,
          pvx * 0.3 + backX * rr(0.6, 2.6) + rr(-1.4, 1.4),
          pvy * 0.2 - rr(11, 19) * strength,
          pvz * 0.3 + backZ * rr(0.6, 2.6) + rr(-1.4, 1.4),
          rr(0.14, 0.28),
          rr(0.9, 2.0) * strength,
          rr(0.045, 0.085) * strength,
          0.9,
          i % 3 === 0 ? 0xffb060 : 0x9ff4ff,
        );
        this._jetFrameParticles++;
        if (ignite) this.jetIgniteStreaks++;
      }
    }

    // 3. Glowing sparks / embers shed by the thrust.
    this._jetSparkAcc += step * (ignite ? 120 : 38) * strength;
    let sparks = Math.floor(this._jetSparkAcc);
    if (sparks > 0) {
      this._jetSparkAcc -= sparks;
      sparks = Math.min(5, sparks);
      for (let i = 0; i < sparks; i++) {
        const a = rand() * TAU;
        const r0 = rr(0.15, 0.4);
        this.fire.emit({
          pos: _v1.set(pos.x + Math.cos(a) * r0, pos.y + rr(0.2, 1.0), pos.z + Math.sin(a) * r0),
          vel: _v2.set(
            Math.cos(a) * rr(1.6, 5.4) + pvx * 0.35,
            rr(-9, 1.5) + pvy * 0.2,
            Math.sin(a) * rr(1.6, 5.4) + pvz * 0.35,
          ),
          life: rr(0.36, 0.9),
          size0: rr(0.06, 0.14) * strength,
          size1: 0.02,
          color0: i % 3 === 0 ? '#fff0b8' : '#bff7ff',
          color1: i % 3 === 0 ? '#ff7a1e' : '#2fa8ff',
          alpha0: 0.95,
          alpha1: 0,
          gravity: -13,
          drag: 0.55,
          bounce: 0.28,
          sizePow: 0.5,
        });
        this._jetFrameParticles++;
        if (ignite) this.jetIgniteParticles++;
      }
    }

    // 4. Heat / smoke wisps curling off the thrust plume.
    this._jetSmokeAcc += step * (ignite ? 42 : 17) * strength;
    let wisps = Math.floor(this._jetSmokeAcc);
    if (wisps > 0) {
      this._jetSmokeAcc -= wisps;
      wisps = Math.min(3, wisps);
      for (let i = 0; i < wisps; i++) {
        const a = rand() * TAU;
        this.smoke.emit({
          pos: _v1.set(
            pos.x + backX * rr(0.1, 0.5) + Math.cos(a) * 0.25,
            pos.y + rr(0.15, 1.0),
            pos.z + backZ * rr(0.1, 0.5) + Math.sin(a) * 0.25,
          ),
          vel: _v2.set(
            backX * rr(0.5, 1.8) + pvx * 0.2 + rr(-0.5, 0.5),
            rr(-2.6, 0.4),
            backZ * rr(0.5, 1.8) + pvz * 0.2 + rr(-0.5, 0.5),
          ),
          life: rr(0.55, 1.25),
          size0: rr(0.5, 0.85) * strength,
          size1: rr(1.7, 2.8) * strength,
          color0: i % 2 === 0 ? '#d9d2c8' : '#a99f93',
          color1: '#6d655e',
          alpha0: 0.22,
          alpha1: 0,
          gravity: 0.12,
          drag: 1.8,
          floorClamp: 0.1,
          sizePow: 0.68,
        });
      }
    }

    if (ignite) this._jetIgniteBurst(pos, pvx, pvy, pvz, backX, backZ, rightX, rightZ, strength);

    // 5. Pooled under-glow light pulse (illuminates nearby walls and street).
    this._jetLightT -= step;
    if (ignite || this._jetLightT <= 0) {
      this._jetLightT = ignite ? 0.09 : 0.07;
      this._pulseLight(
        pos.x + backX * 0.25,
        pos.y + 0.75,
        pos.z + backZ * 0.25,
        ignite ? 0xbff4ff : 0xff9b45,
        (ignite ? 560 : 190) * strength,
        ignite ? 0.3 : 0.13,
        2,
      );
      if (ignite) {
        this._pulseLight(pos.x, pos.y + 0.9, pos.z, 0xffb060, 260 * strength, 0.2, 1, 0.06);
        this.jetIgniteBursts++;
        this.jetIgniteParticles += this._jetFrameParticles;
        this.lastJetIgnite = {
          particles: this._jetFrameParticles,
          streaks: this.jetIgniteStreaks,
          rings: this.jetIgniteRings,
          at: this.debris ? +this.debris.clock.toFixed(2) : 0,
        };
      }
    }
  }

  /** One-shot rocket-dash ignition burst: shock rings, ground dust, sparks. */
  _jetIgniteBurst(pos, pvx, pvy, pvz, backX, backZ, rightX, rightZ, strength) {
    const gy = this.groundFn ? this.groundFn(pos.x, pos.z) : pos.y;
    const nearGround = Number.isFinite(gy) && pos.y - gy < 2.4;
    const ringY = nearGround ? Math.max(gy + 0.06, CANAL.water + 0.04) : pos.y - 0.02;
    // expanding ion shock rings at the feet
    this._triggerRing(pos.x, ringY, pos.z, 0, 0.44, 0.35, 3.8, 0.62, 0x9ff4ff);
    this._triggerRing(pos.x, ringY + 0.015, pos.z, 0.04, 0.6, 0.28, 5.2, 0.36, 0xffc47a);
    this.jetIgniteRings += 2;
    this._triggerFlash(pos.x, pos.y + 0.55, pos.z, 0.16, 0.8, 3.2, 0.5, 0xbff7ff);
    if (nearGround) this._dustWall(pos, 3.2, 1.2, 14);

    // radial ion spark burst + slow embers
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU + rr(-0.2, 0.2);
      const sp = rr(6, 16) * strength;
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * 0.28, pos.y + rr(0.2, 0.95), pos.z + Math.sin(a) * 0.28),
        vel: _v2.set(Math.cos(a) * sp + pvx * 0.35, rr(-9, -1.5) + pvy * 0.25, Math.sin(a) * sp + pvz * 0.35),
        life: rr(0.3, 0.72),
        size0: rr(0.12, 0.24) * strength,
        size1: 0.03,
        color0: i % 3 === 0 ? '#fff6d8' : '#d6fdff',
        color1: i % 3 === 0 ? '#ff8a2a' : '#2fa8ff',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -12,
        drag: 0.6,
        bounce: 0.3,
        sizePow: 0.5,
      });
      this._jetFrameParticles++;
      this.jetIgniteParticles++;
    }
    // slow lingering embers trailing down
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU;
      this.fire.emit({
        pos: _v1.set(pos.x + backX * 0.3 + Math.cos(a) * 0.25, pos.y + rr(0.15, 0.85), pos.z + backZ * 0.3 + Math.sin(a) * 0.25),
        vel: _v2.set(Math.cos(a) * rr(0.6, 2.2) + backX * 0.8, rr(-2.2, 0.9), Math.sin(a) * rr(0.6, 2.2) + backZ * 0.8),
        life: rr(0.7, 1.5),
        size0: rr(0.05, 0.11),
        size1: 0.02,
        color0: i % 2 === 0 ? '#ffd98a' : '#9ff4ff',
        color1: i % 2 === 0 ? '#ff5a1e' : '#1f8dff',
        alpha0: 0.8,
        alpha1: 0,
        gravity: -2.0,
        drag: 1.0,
        sizePow: 0.6,
      });
      this._jetFrameParticles++;
      this.jetIgniteParticles++;
    }
    // radial shock streaks fanning out and down
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rr(-0.22, 0.22);
      const sp = rr(13, 24) * strength;
      this._triggerStreak(
        pos.x + Math.cos(a) * 0.3,
        pos.y + rr(0.2, 0.9),
        pos.z + Math.sin(a) * 0.3,
        Math.cos(a) * sp + pvx * 0.3,
        rr(-9, 2) + pvy * 0.2,
        Math.sin(a) * sp + pvz * 0.3,
        rr(0.16, 0.32),
        rr(0.9, 1.8),
        rr(0.05, 0.09) * strength,
        0.9,
        i % 2 === 0 ? 0x9ff4ff : 0xffc47a,
      );
      this._jetFrameParticles++;
      this.jetIgniteStreaks++;
    }
  }

  /**
   * Sprint dash dust: low trail puffs kicked behind the feet. `fx.sprintDust`
   * is emitted by MovementFX on a throttle; uses only shared smoke + debris
   * pools with tiny counts so sprinting stays cheap.
   */
  sprintDust(pos, dirX = 0, dirZ = 0, strength = 1) {
    if (!pos) return;
    const st = Math.max(0.3, Math.min(1.6, strength));
    const puffs = 1 + (rand() < 0.4 ? 1 : 0);
    for (let i = 0; i < puffs; i++) {
      this.smoke.emit({
        pos: _v1.set(
          pos.x + dirX * rr(0.1, 0.35) + rr(-0.24, 0.24),
          Math.max(0.12, pos.y + rr(0.04, 0.22)),
          pos.z + dirZ * rr(0.1, 0.35) + rr(-0.24, 0.24),
        ),
        vel: _v2.set(
          dirX * rr(0.8, 2.3) * st + rr(-0.5, 0.5),
          rr(0.3, 1.15) * st,
          dirZ * rr(0.8, 2.3) * st + rr(-0.5, 0.5),
        ),
        life: rr(0.45, 0.9),
        size0: rr(0.3, 0.5) * st,
        size1: rr(1.25, 2.05) * st,
        color0: i % 2 === 0 ? '#c9bca8' : '#b3a794',
        color1: '#7c7168',
        alpha0: 0.26,
        alpha1: 0,
        gravity: 0.12,
        drag: 2.25,
        floorClamp: 0.09,
        sizePow: 0.68,
      });
    }
    if (this.debris && typeof this.debris.sprintKick === 'function') {
      this.debris.sprintKick(pos, dirX, dirZ, st);
    }
  }

  /** Small magenta/ember wake behind the player while Overdrive is active. */
  overdriveTrail(pos) {
    if (!pos) return;
    this.fire.emit({
      pos: _v1.set(pos.x + rr(-0.14, 0.14), pos.y + rr(0.15, 0.95), pos.z + rr(-0.14, 0.14)),
      vel: _v2.set(rr(-0.35, 0.35), rr(0.5, 1.5), rr(-0.35, 0.35)),
      life: rr(0.22, 0.42),
      size0: rr(0.14, 0.24),
      size1: rr(0.04, 0.08),
      color0: '#ff9ae6',
      color1: '#ff2ac0',
      alpha0: 0.72,
      alpha1: 0,
      gravity: 0.6,
      drag: 1.8,
      sizePow: 0.55,
    });
    if (rand() < 0.55) {
      this.fire.emit({
        pos: _v1.set(pos.x + rr(-0.3, 0.3), pos.y + rr(0.1, 1.0), pos.z + rr(-0.3, 0.3)),
        vel: _v2.set(rr(-0.9, 0.9), rr(0.8, 2.4), rr(-0.9, 0.9)),
        life: rr(0.5, 1.1),
        size0: rr(0.06, 0.12),
        size1: rr(0.03, 0.05),
        color0: '#ffe6a0',
        color1: '#ff6a2a',
        alpha0: 0.9,
        alpha1: 0,
        gravity: -1.6,
        drag: 1.1,
        sizePow: 0.6,
      });
    }
  }

  /** Expanding cyan energy ripple (e.g. shield refresh / recharge pulse). */
  shieldRipple(pos, radius = 2.4) {
    if (!pos) return;
    const r = Number.isFinite(radius) && radius > 0 ? radius : 2.4;
    const ringY = this._groundRingY(pos, 0.07);
    this._triggerRing(pos.x, ringY, pos.z, 0, 0.5, 0.25, r, 0.42, 0x5ff0ff);
    this._triggerRing(pos.x, ringY + 0.015, pos.z, 0.1, 0.42, 0.2, r * 0.7, 0.25, 0x9ff8ff);
    this._triggerFlash(pos.x, Math.max(0.6, pos.y + 0.6), pos.z, 0.18, 0.5, r * 0.9, 0.25, 0x7fe8ff);
    this._pulseLight(pos.x, Math.max(0.6, pos.y + 0.6), pos.z, 0x5ff0ff, 200, 0.3, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rr(-0.3, 0.3);
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r * 0.35, Math.max(0.2, pos.y + rr(0.25, 0.8)), pos.z + Math.sin(a) * r * 0.35),
        vel: _v2.set(Math.cos(a) * rr(0.6, 1.8), rr(0.5, 1.4), Math.sin(a) * rr(0.6, 1.8)),
        life: rr(0.4, 0.75),
        size0: rr(0.08, 0.14),
        size1: rr(0.03, 0.05),
        color0: '#c8fbff',
        color1: '#35c8ff',
        alpha0: 0.6,
        alpha1: 0,
        gravity: 0.6,
        drag: 1.4,
        sizePow: 0.6,
      });
    }
  }

  /** Bright cyan sparks + small glow flash at a laser hit point. */
  laserImpact(pos, color = '#8df7ff') {
    if (!pos) return;
    const c = color == null ? '#8df7ff' : color;
    for (let i = 0; i < 6; i++) {
      const a = rand() * TAU;
      const sp = rr(2.8, 8.5);
      this.fire.emit({
        pos: _v1.set(pos.x, pos.y + 0.03, pos.z),
        vel: _v2.set(Math.cos(a) * sp, rr(0.6, 4.0), Math.sin(a) * sp),
        life: rr(0.12, 0.26),
        size0: rr(0.06, 0.12),
        size1: 0.02,
        color0: i % 2 === 0 ? '#ffffff' : c,
        color1: c,
        alpha0: 0.95,
        alpha1: 0,
        gravity: -12,
        drag: 0.7,
        bounce: 0.15,
        sizePow: 0.5,
      });
    }
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y + 0.03, pos.z),
      vel: _v2.set(0, 0.2, 0),
      life: 0.14,
      size0: rr(0.32, 0.44),
      size1: 0.08,
      color0: c,
      color1: c,
      alpha0: 0.82,
      alpha1: 0,
      drag: 2.0,
      sizePow: 0.5,
    });
    if (rand() < 0.45) {
      this.smoke.emit({
        pos: _v1.set(pos.x, Math.max(0.12, pos.y), pos.z),
        vel: _v2.set(rr(-0.3, 0.3), rr(0.4, 1.0), rr(-0.3, 0.3)),
        life: rr(0.3, 0.5),
        size0: 0.14,
        size1: rr(0.45, 0.7),
        color0: '#bfe9f2',
        color1: '#7fa9b5',
        alpha0: 0.24,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.0,
        sizePow: 0.65,
      });
    }
    this._triggerFlash(pos.x, pos.y + 0.04, pos.z, 0.1, 0.35, 1.3, 0.3, c);
    this._pulseLight(pos.x, pos.y + 0.08, pos.z, c, 150, 0.11, 1);
  }

  /** Jagged cyan lightning burst between two points (pooled LineSegments). */
  zapBeam(from, to, color = 0x7fe8ff, duration = 0.16) {
    if (!from || !to) return;
    if (!Number.isFinite(from.x) || !Number.isFinite(from.y) || !Number.isFinite(from.z)) return;
    if (!Number.isFinite(to.x) || !Number.isFinite(to.y) || !Number.isFinite(to.z)) return;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    if (dx * dx + dy * dy + dz * dz < 0.0025) return;
    const c = color == null ? 0x7fe8ff : color;
    const beam = this.zapBeams[this.zapCursor];
    this.zapCursor = (this.zapCursor + 1) % ZAP_MAX_BEAMS;
    beam.active = true;
    beam.age = 0;
    beam.life = Number.isFinite(duration) && duration > 0 ? duration : 0.16;
    beam.from.copy(from);
    beam.to.copy(to);
    beam.color.copy(col(c));
    beam.seed = rand() * TAU;
    this.fire.emit({
      pos: _v1.set((from.x + to.x) * 0.5, (from.y + to.y) * 0.5, (from.z + to.z) * 0.5),
      vel: _v2.set(0, 0, 0),
      life: 0.13,
      size0: rr(0.26, 0.36),
      size1: rr(0.1, 0.16),
      color0: '#ffffff',
      color1: c,
      alpha0: 0.72,
      alpha1: 0,
      sizePow: 0.5,
    });
    this._triggerFlash(to.x, to.y, to.z, 0.12, 0.45, 2.0, 0.4, c);
    this._pulseLight(
      (from.x + to.x) * 0.5,
      (from.y + to.y) * 0.5,
      (from.z + to.z) * 0.5,
      c,
      280,
      Math.max(0.12, Math.min(beam.life, 0.22)),
      2,
    );
    for (let i = 0; i < 3; i++) {
      const a = rand() * TAU;
      const sp = rr(2.5, 7);
      this.fire.emit({
        pos: _v1.set(to.x, to.y, to.z),
        vel: _v2.set(Math.cos(a) * sp, rr(-1.5, 3.5), Math.sin(a) * sp),
        life: rr(0.12, 0.26),
        size0: rr(0.08, 0.16),
        size1: 0.02,
        color0: '#f2ffff',
        color1: '#35c8ff',
        alpha0: 0.95,
        alpha1: 0,
        gravity: -10,
        drag: 0.9,
        bounce: 0.15,
        sizePow: 0.5,
      });
    }
  }

  /** Expanding magenta shockwave + dust ring for Shrieker pulses. */
  sonicRing(pos, radius = 6, color = 0xff4fd8) {
    if (!pos) return;
    const r = Number.isFinite(radius) && radius > 0 ? radius : 6;
    const c = color == null ? 0xff4fd8 : color;
    const ringY = this._groundRingY(pos, 0.06);
    this._triggerRing(pos.x, ringY, pos.z, 0, 0.72, 0.35, r * 1.12, 0.5, c);
    this._triggerRing(pos.x, ringY + 0.02, pos.z, 0.1, 0.55, 0.2, r * 0.72, 0.28, c);
    this._triggerFlash(pos.x, Math.max(0.6, pos.y + 0.5), pos.z, 0.22, 0.8, r * 0.7, 0.26, c);
    this._pulseLight(pos.x, Math.max(0.7, pos.y + 0.7), pos.z, c, 340 * Math.min(1.4, r / 6), 0.38, 2);
    const dustCount = 10;
    for (let i = 0; i < dustCount; i++) {
      const a = (i / dustCount) * TAU + rr(-0.18, 0.18);
      const sp = rr(3.5, 7.5) * Math.min(1.5, r / 6);
      this.smoke.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r * 0.35, Math.max(0.18, pos.y + 0.1), pos.z + Math.sin(a) * r * 0.35),
        vel: _v2.set(Math.cos(a) * sp, rr(0.3, 1.1), Math.sin(a) * sp),
        life: rr(0.55, 1.0),
        size0: rr(0.5, 0.8),
        size1: rr(1.8, 2.8),
        color0: '#d8ccd9',
        color1: '#a99cab',
        alpha0: 0.26,
        alpha1: 0,
        gravity: 0.15,
        drag: 2.1,
        floorClamp: 0.12,
        sizePow: 0.65,
      });
    }
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU;
      const sp = rr(5, 10);
      this.fire.emit({
        pos: _v1.set(pos.x + Math.cos(a) * r * 0.25, Math.max(0.2, pos.y + rr(0.15, 0.7)), pos.z + Math.sin(a) * r * 0.25),
        vel: _v2.set(Math.cos(a) * sp, rr(0.2, 1.6), Math.sin(a) * sp),
        life: rr(0.25, 0.5),
        size0: rr(0.14, 0.26),
        size1: 0.04,
        color0: i % 2 === 0 ? '#ffb6f2' : '#ff5ad8',
        color1: '#b01e8a',
        alpha0: 0.75,
        alpha1: 0,
        gravity: 0,
        drag: 2.2,
        sizePow: 0.55,
      });
    }
  }

  /**
   * Optional guarded helper for enemy code: pooled colored light pulse plus a
   * tiny additive glow bead. Cheap enough for fire/charge/telegraph moments.
   */
  enemyLightPulse(pos, color = '#ff9a3a', intensity = 1, life = 0.18) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
    const c = color == null ? '#ff9a3a' : color;
    const k = Number.isFinite(intensity) && intensity > 0 ? intensity : 1;
    const lf = Number.isFinite(life) && life > 0 ? Math.min(0.8, life) : 0.18;
    this._pulseLight(pos.x, pos.y + 0.1, pos.z, c, 180 * k, lf, 1);
    this.fire.emit({
      pos: _v1.set(pos.x, pos.y, pos.z),
      vel: _v2.set(0, 0, 0),
      life: Math.min(0.45, lf * 1.6),
      size0: rr(0.16, 0.24) * Math.min(1.8, k),
      size1: rr(0.3, 0.42) * Math.min(1.8, k),
      color0: '#fff6dc',
      color1: c,
      alpha0: 0.75,
      alpha1: 0,
      sizePow: 0.5,
    });
  }

  _updateZapBeams(dt) {
    let active = 0;
    const pos = this.zapPositions;
    const cols = this.zapColors;
    const floatsPerBeam = ZAP_SEGMENTS * 2 * 3;
    for (let i = 0; i < ZAP_MAX_BEAMS; i++) {
      const b = this.zapBeams[i];
      const base = i * floatsPerBeam;
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.active = false;
        cols.fill(0, base, base + floatsPerBeam);
        continue;
      }
      active++;
      _zapA.subVectors(b.to, b.from);
      const len = _zapA.length() || 0.001;
      _zapA.multiplyScalar(1 / len);
      if (Math.abs(_zapA.y) < 0.9) _zapB.set(0, 1, 0).cross(_zapA);
      else _zapB.set(1, 0, 0).cross(_zapA);
      _zapB.normalize();
      _zapC.crossVectors(_zapA, _zapB).normalize();

      const k = b.age / b.life;
      const fade = Math.pow(1 - k, 1.35) * (0.68 + 0.32 * Math.abs(Math.sin(b.age * 78 + b.seed)));
      const cr = b.color.r * fade;
      const cg = b.color.g * fade;
      const cb = b.color.b * fade;
      const amp = Math.min(0.85, 0.14 + len * 0.045);

      let w = base;
      for (let s = 0; s < ZAP_STRANDS; s++) {
        const off = s === 0 ? -0.055 : 0.055;
        let prevX = 0;
        let prevY = 0;
        let prevZ = 0;
        for (let j = 0; j <= ZAP_SEG_PER_STRAND; j++) {
          const t = j / ZAP_SEG_PER_STRAND;
          const edge = j === 0 || j === ZAP_SEG_PER_STRAND ? 0 : 1;
          const jA = edge ? rr(-amp, amp) : 0;
          const jB = edge ? rr(-amp, amp) : 0;
          const bx = b.from.x + (b.to.x - b.from.x) * t;
          const by = b.from.y + (b.to.y - b.from.y) * t;
          const bz = b.from.z + (b.to.z - b.from.z) * t;
          const px = bx + _zapB.x * (jA + off * edge) + _zapC.x * jB;
          const py = by + _zapB.y * (jA + off * edge) + _zapC.y * jB;
          const pz = bz + _zapB.z * (jA + off * edge) + _zapC.z * jB;
          if (j > 0) {
            pos[w] = prevX;
            pos[w + 1] = prevY;
            pos[w + 2] = prevZ;
            pos[w + 3] = px;
            pos[w + 4] = py;
            pos[w + 5] = pz;
            cols[w] = cr;
            cols[w + 1] = cg;
            cols[w + 2] = cb;
            cols[w + 3] = cr;
            cols[w + 4] = cg;
            cols[w + 5] = cb;
            w += 6;
          }
          prevX = px;
          prevY = py;
          prevZ = pz;
        }
      }
    }
    if (active > 0 || this._zapWasActive) {
      this.zapGeometry.attributes.position.needsUpdate = true;
      this.zapGeometry.attributes.color.needsUpdate = true;
      this.zapLines.visible = active > 0;
    }
    this._zapWasActive = active > 0;
  }

  update(dt, camera, drawingBufferHeight) {
    this.setViewport(camera, drawingBufferHeight);
    this.smoke.update(dt);
    this.fire.update(dt);
    this.debris.update(dt);
    this.shells.update(dt);
    this.ambient.update(dt, camera, this.groundFn);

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

    // slam air halos
    for (const h of this.slamHalos) {
      if (!h.active) continue;
      h.age += dt;
      const t = (h.age - h.delay) / h.life;
      if (t < 0) {
        h.mesh.visible = false;
        continue;
      }
      if (t >= 1) {
        h.active = false;
        h.mesh.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - t, 3);
      h.mesh.visible = true;
      h.mesh.scale.setScalar(h.s0 + (h.s1 - h.s0) * e);
      h.mat.opacity = h.alpha * Math.pow(1 - t, 1.7);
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

    // blast streaks
    for (const s of this.streaks) {
      if (!s.active) continue;
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        s.mat.opacity = 0;
        continue;
      }
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      const fade = 1 - k;
      s.mat.opacity = s.alpha * fade * fade;
      const w = s.thick * (0.45 + 0.55 * fade);
      s.mesh.scale.set(w, w, s.len * (0.5 + 0.5 * fade));
    }

    // rocket exhaust ribbons: additive core line + soft smoke line
    for (const s of this.rocketRibbons) {
      if (!s.active) continue;
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        s.mat.opacity = 0;
        continue;
      }
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      const fade = 1 - k;
      s.mat.opacity = s.alpha * fade * fade;
      const w = s.thick * (0.5 + 0.65 * (1 - fade));
      s.mesh.scale.set(w, w, s.len * (0.65 + 0.35 * fade));
    }
    for (const s of this.smokeRibbons) {
      if (!s.active) continue;
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        s.mat.opacity = 0;
        continue;
      }
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      const fade = 1 - k;
      s.mat.opacity = s.alpha * fade * (0.45 + 0.55 * fade);
      const w = s.thick * (1 + 0.9 * k);
      s.mesh.scale.set(w, w, s.len * (0.8 + 0.4 * k));
    }

    // lightning beams
    this._updateZapBeams(dt);

    // scorch decals
    for (const d of this.decals) {
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const rem = d.life - d.age;
      d.mat.opacity = rem < 4 ? d.alpha * Math.max(0, rem / 4) : d.alpha;
    }

    // lights
    for (const l of this.lights) {
      if (!l.active) continue;
      l.age += dt;
      const eff = l.age - (l.delay || 0);
      if (eff < 0) {
        l.light.intensity = 0;
        continue;
      }
      const t = eff / l.life;
      if (t >= 1) {
        l.active = false;
        l.light.intensity = 0;
        l.priority = 0;
        l.delay = 0;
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
    this.shells.clear();
    this.ambient.clear();
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const h of this.slamHalos) {
      h.active = false;
      h.mesh.visible = false;
      h.mat.opacity = 0;
    }
    this.slamHaloCursor = 0;
    for (const f of this.flashes) {
      f.active = false;
      f.sprite.visible = false;
    }
    for (const l of this.lights) {
      l.active = false;
      l.light.intensity = 0;
      l.priority = 0;
      l.delay = 0;
    }
    for (const t of this.tracers) {
      t.active = false;
      t.mesh.visible = false;
      t.mat.opacity = 0;
    }
    for (const s of this.streaks) {
      s.active = false;
      s.age = 0;
      s.mesh.visible = false;
      s.mat.opacity = 0;
    }
    this.streakCursor = 0;
    for (const s of this.rocketRibbons) {
      s.active = false;
      s.age = 0;
      s.mesh.visible = false;
      s.mat.opacity = 0;
    }
    this.rocketRibbonCursor = 0;
    for (const s of this.smokeRibbons) {
      s.active = false;
      s.age = 0;
      s.mesh.visible = false;
      s.mat.opacity = 0;
    }
    this.smokeRibbonCursor = 0;
    this.rocketFxStats = {
      trailTicks: 0,
      styles: { r6: 0, wasp: 0, rocketeer: 0, behemoth: 0 },
      launches: 0,
      launchBursts: 0,
      ribbons: 0,
      smokeRibbons: 0,
      shockDiamonds: 0,
      embers: 0,
      smokePuffs: 0,
    };
    for (const d of this.decals) {
      d.active = false;
      d.mesh.visible = false;
      d.mat.opacity = 0;
    }
    for (const b of this.zapBeams) {
      b.active = false;
      b.age = 0;
    }
    this.zapPositions.fill(0);
    this.zapColors.fill(0);
    this.zapGeometry.attributes.position.needsUpdate = true;
    this.zapGeometry.attributes.color.needsUpdate = true;
    this.zapLines.visible = false;
    this.zapCursor = 0;
    this._zapWasActive = false;
    this._grenadeSpin = 0;
    this._grenadeSpark = false;
    this._jetAcc = 0;
    this._jetLightT = 0;
    this._jetStreakAcc = 0;
    this._jetSmokeAcc = 0;
    this._jetSparkAcc = 0;
    this.jetIgniteBursts = 0;
    this.jetIgniteParticles = 0;
    this.jetIgniteStreaks = 0;
    this.jetIgniteRings = 0;
    this.lastJetIgnite = null;
    this._jetFrameParticles = 0;
  }
}
