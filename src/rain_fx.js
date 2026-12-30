// Harbor Row weather layer: realistic multi-layer rain for the rainy blue docks.
//
// Replaces the old round-dot weather points for Harbor (weather mode 0) with:
//   * three camera-following streak layers (near/mid/far) rendered as one
//     instanced draw call; streaks billboard along their real velocity vector
//     (fall + smoothly varying wind/gusts) with layer-varied length/thickness;
//   * pooled splash impacts around the camera: expanding ripple rings on
//     street / puddles / canal water / roofs (one instanced draw call) plus
//     rising spray puffs (one Points draw call);
//   * a low drifting mist veil (one Points draw call) and wet ground sheen;
//   * occasional distant sheet-lightning cloud flicker (one billboard quad).
//
// Everything is pooled and preallocated: no per-frame allocations, zero CPU
// loops over individual streak particles, 6 draw calls total. The layer fades
// with the existing weather-particle crossfade weight so Harbor rain never
// leaks into other districts, and `reset()` clears all transient state.
import * as THREE from 'three';
import { ARENA, CANAL, CELL } from './config.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const GROUND_ROUGHNESS = 0.95;

/** Near/mid/far streak layers: counts, screen thickness (CSS px), blur length and fall speed. */
export const RAIN_LAYERS = [
  { name: 'near', count: 170, widthPx: 2.2, lenScale: 0.023, speedBase: 25.0, speedVar: 0.36 },
  { name: 'mid', count: 300, widthPx: 1.5, lenScale: 0.021, speedBase: 20.0, speedVar: 0.34 },
  { name: 'far', count: 430, widthPx: 1.1, lenScale: 0.020, speedBase: 15.5, speedVar: 0.32 },
];

export const RAIN_TUNING = {
  layers: RAIN_LAYERS,
  streakTotal: RAIN_LAYERS.reduce((a, l) => a + l.count, 0),
  splashCount: 72,
  sprayCount: 44,
  veilCount: 56,
  baseOpacity: 0.86,
  lightningMin: 9.0,
  lightningMax: 16.0,
};

const streakVert = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uStorm;
  uniform float uFlash;
  uniform vec2 uWind;
  uniform vec2 uDrift;
  uniform vec3 uAnchor;
  uniform vec2 uResolution;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  attribute vec3 aBase;
  attribute float aSeed;
  attribute float aLayer;
  varying float vAlpha;
  varying vec3 vTint;
  varying vec2 vQuad;
  void main() {
    float layer = clamp(aLayer, 0.0, 2.0);
    float lf = layer * 0.5;
    float W = mix(24.0, 80.0, lf);
    float H = mix(19.0, 28.0, lf);
    float speedBase = mix(25.0, 15.5, lf);
    float fall = speedBase * (0.82 + aSeed * 0.36) * (1.0 + uStorm * 0.12);
    float y = mod(aBase.y * H - uTime * fall, H) - 1.5;
    float x = mod(aBase.x * W + uDrift.x, W) - W * 0.5;
    float z = mod(aBase.z * W + uDrift.y, W) - W * 0.5;
    vec3 wp = vec3(uAnchor.x + x, y, uAnchor.z + z);
    vec3 dirW = normalize(vec3(uWind.x, -fall, uWind.y));
    float len = fall * mix(0.023, 0.020, lf) * (0.62 + aSeed * 0.85);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    float dist = -mv.z;
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / max(clip.w, 1e-4);
    vec4 mvT = viewMatrix * vec4(wp + dirW * len, 1.0);
    vec4 clipT = projectionMatrix * mvT;
    vec2 ndcT = clipT.xy / max(clipT.w, 1e-4);
    vec2 halfRes = uResolution * 0.5;
    vec2 dPx = (ndcT - ndc) * halfRes;
    float dLen = length(dPx);
    vec2 perp = dLen > 0.001 ? vec2(-dPx.y, dPx.x) / dLen : vec2(1.0, 0.0);
    float widthPx = mix(2.2, 1.1, lf) * (0.75 + aSeed * 0.5);
    vec2 offPx = perp * (position.x * widthPx) + dPx * position.y;
    vec2 ndcOut = ndc + offPx / halfRes;
    gl_Position = vec4(ndcOut * clip.w, clip.z, clip.w);
    float nearFade = smoothstep(0.6, 2.4, dist);
    float farFade = 1.0 - smoothstep(mix(26.0, 70.0, lf), mix(34.0, 92.0, lf), dist);
    float layerAlpha = mix(0.90, 0.45, lf);
    float alpha = uOpacity * layerAlpha * (0.55 + aSeed * 0.45) * nearFade * farFade
      * (0.85 + uStorm * 0.30 + uFlash * 1.4);
    if (clip.w <= 0.0) alpha = 0.0;
    vAlpha = alpha;
    vTint = mix(uColorA, uColorB, aSeed) + vec3(0.50, 0.66, 0.85) * uFlash;
    vQuad = vec2(position.x + 0.5, position.y + 0.5);
  }
`;

const streakFrag = /* glsl */ `
  varying float vAlpha;
  varying vec3 vTint;
  varying vec2 vQuad;
  void main() {
    float across = abs(vQuad.x - 0.5) * 2.0;
    float side = 1.0 - smoothstep(0.12, 1.0, across);
    float along = smoothstep(0.0, 0.16, vQuad.y) * (1.0 - smoothstep(0.80, 1.0, vQuad.y) * 0.55);
    float a = side * along * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vTint * (0.78 + 0.42 * side), a);
    #include <colorspace_fragment>
  }
`;

const rippleVert = /* glsl */ `
  attribute vec3 iPos;
  attribute vec4 iData;
  varying vec2 vUv;
  varying float vKind;
  varying float vAlpha;
  varying float vPhase;
  varying float vFade;
  varying vec3 vWorld;
  void main() {
    float phase = iData.x;
    float size = iData.y;
    vec3 wp = iPos + vec3(position.x * size * 2.2, 0.0, position.z * size * 2.2);
    vUv = vec2(position.x * 2.0, position.z * 2.0);
    vKind = iData.z;
    vAlpha = iData.w;
    vPhase = phase;
    vWorld = wp;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    float dist = -mv.z;
    vFade = smoothstep(1.0, 3.2, dist) * (1.0 - smoothstep(26.0, 34.0, dist));
    gl_Position = projectionMatrix * mv;
  }
`;

const rippleFrag = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uFlash;
  varying vec2 vUv;
  varying float vKind;
  varying float vAlpha;
  varying float vPhase;
  varying float vFade;
  varying vec3 vWorld;
  void main() {
    float r = length(vUv);
    float ang = atan(vUv.y, vUv.x);
    float wob = 1.0 + 0.05 * sin(ang * 5.0 + vPhase * 6.0 + vWorld.x * 2.3 + vWorld.z * 1.7);
    float rr = (0.16 + 0.68 * vPhase) * wob;
    float thick = 0.048 + 0.030 * (1.0 - vPhase);
    float ring = 1.0 - smoothstep(0.0, thick, abs(r - rr));
    ring *= 1.0 - smoothstep(0.90, 1.0, r);
    // Break the ring up slightly so it reads as disturbed water, not a UI circle.
    ring *= 0.70 + 0.30 * sin(ang * 7.0 - vPhase * 5.0 + vWorld.z * 3.1 + vWorld.x * 1.3);
    float core = (1.0 - smoothstep(0.0, 0.18, r)) * (1.0 - smoothstep(0.0, 0.22, vPhase)) * 0.35;
    float ring2 = 0.0;
    if (vKind > 0.5) {
      float rr2 = (0.08 + 0.34 * vPhase) * (2.0 - wob);
      ring2 = 1.0 - smoothstep(0.0, thick * 0.8, abs(r - rr2));
      ring2 *= (1.0 - smoothstep(0.55, 0.65, r)) * 0.50;
      ring2 *= 0.70 + 0.30 * sin(ang * 4.0 + vPhase * 4.0 + vWorld.x * 2.7);
    }
    float a = (ring + core + ring2) * vAlpha * vFade;
    if (a < 0.004) discard;
    vec3 tint = mix(uColorB, uColorA, 0.5 + 0.5 * vPhase) + vec3(0.45, 0.60, 0.8) * uFlash;
    gl_FragColor = vec4(tint * (0.80 + 0.40 * ring), a);
    #include <colorspace_fragment>
  }
`;

const sprayVert = /* glsl */ `
  uniform float uViewScale;
  uniform float uOpacity;
  uniform float uFlash;
  uniform vec3 uColorA;
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.6, -mv.z);
    gl_PointSize = clamp(aSize * uViewScale / dist, 1.0, 72.0);
    vAlpha = aAlpha * uOpacity * (1.0 + uFlash * 0.8);
    vTint = uColorA + vec3(0.35, 0.5, 0.7) * uFlash;
  }
`;

const sprayFrag = /* glsl */ `
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = pow(max(0.0, 1.0 - d * 2.4), 2.4);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 1.4) * 0.3;
    float a = (core + halo) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vTint * (0.85 + 0.5 * core), a);
    #include <colorspace_fragment>
  }
`;

const veilVert = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uStorm;
  uniform float uFlash;
  uniform float uViewScale;
  uniform vec2 uDrift;
  uniform vec3 uAnchor;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  attribute float aSeed;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    float W = 46.0;
    float H = 5.6;
    float x = mod(position.x * W + uDrift.x * 0.35 + sin(uTime * 0.2 + aSeed * 20.0) * 2.0, W) - W * 0.5;
    float z = mod(position.z * W + uDrift.y * 0.35, W) - W * 0.5;
    float y = 0.5 + position.y * H + sin(uTime * (0.3 + aSeed * 0.4) + aSeed * 17.0) * 0.4;
    vec3 wp = vec3(uAnchor.x + x, y, uAnchor.z + z);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(1.0, -mv.z);
    float size = 7.0 + aSeed * 9.0;
    float breathe = 1.0 + 0.25 * sin(uTime * 0.4 + position.y * 9.0);
    gl_PointSize = clamp(size * breathe * uViewScale / dist, 2.0, 96.0);
    float nearFade = smoothstep(1.5, 5.0, dist);
    float farFade = 1.0 - smoothstep(34.0, 52.0, dist);
    float pulse = 0.65 + 0.35 * sin(uTime * (0.35 + aSeed * 0.5) + aSeed * 31.0);
    vAlpha = uOpacity * (0.25 + 0.75 * aSeed) * pulse * nearFade * farFade * (0.7 + 0.5 * uStorm);
    vTint = mix(uColorA, uColorB, aSeed) + vec3(0.4, 0.52, 0.68) * uFlash;
  }
`;

const veilFrag = /* glsl */ `
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float a = pow(max(0.0, 1.0 - d * 2.0), 1.8) * 0.55 * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vTint * (0.55 + 0.45 * a), a);
    #include <colorspace_fragment>
  }
`;

const boltVert = /* glsl */ `
  uniform vec3 uCenter;
  uniform float uSize;
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 2.0;
    vec4 mv = viewMatrix * vec4(uCenter, 1.0);
    mv.xy += position.xy * uSize * vec2(1.65, 0.95);
    gl_Position = projectionMatrix * mv;
  }
`;

const boltFrag = /* glsl */ `
  uniform float uFlash;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  void main() {
    float d = length(vec2(vUv.x * 1.15, vUv.y * 1.75));
    float glow = pow(max(0.0, 1.0 - d), 2.4);
    float band = 0.55 + 0.45 * sin(vUv.x * 13.0 + vUv.y * 7.0) * sin(vUv.x * 5.0 - vUv.y * 9.0 + 1.0);
    float a = glow * (0.6 + 0.4 * band) * uFlash;
    if (a < 0.004) discard;
    vec3 tint = mix(uColorA, uColorB, clamp(vUv.y + 0.5, 0.0, 1.0));
    gl_FragColor = vec4(tint * (0.85 + 0.4 * glow), a);
    #include <colorspace_fragment>
  }
`;

const QUAD_POS = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]);
const QUAD_INDEX = [0, 1, 2, 2, 1, 3];
const RIPPLE_POS = new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5]);

export class RainFX {
  constructor(world) {
    this.world = world;
    this.scene = world.scene;
    this.group = new THREE.Group();
    this.group.name = 'rain-fx';
    this.scene.add(this.group);

    this.weight = 0;
    this.opacity = 0;
    this.stormK = 0;
    this.gustK = 0;
    this.windX = 0;
    this.windZ = 0;
    this.driftX = 0;
    this.driftZ = 0;
    this.wet = 0;
    this.flash = 0;
    this.flashAge = -1;
    this.lightTimer = RAIN_TUNING.lightningMin + 2.0;
    this._wasActive = false;
    this._frame = 0;
    this._rngState = 0x9e3779b9;
    this.baseRoughness = GROUND_ROUGHNESS;
    this._hit = { y: 0, roof: false, water: false };

    // ---- shared uniforms ---------------------------------------------------
    this._uTime = { value: 0 };
    this._uOpacityStreak = { value: 0 };
    this._uOpacityVeil = { value: 0 };
    this._uStorm = { value: 0 };
    this._uFlash = { value: 0 };
    this._uWind = { value: new THREE.Vector2() };
    this._uDrift = { value: new THREE.Vector2() };
    this._uAnchor = { value: new THREE.Vector3() };
    this._uResolution = { value: new THREE.Vector2(1280, 800) };
    this._uViewScale = { value: 544 };
    this._uColorStreakA = { value: new THREE.Color('#e2f4ff') };
    this._uColorStreakB = { value: new THREE.Color('#8dc2ee') };
    this._uColorSplashA = { value: new THREE.Color('#d6f0ff') };
    this._uColorSplashB = { value: new THREE.Color('#6fb2dc') };
    this._uColorVeilA = { value: new THREE.Color('#9cc6e2') };
    this._uColorVeilB = { value: new THREE.Color('#5f93b8') };
    this._uColorBoltA = { value: new THREE.Color('#cfe2ff') };
    this._uColorBoltB = { value: new THREE.Color('#f2f8ff') };
    this._uBoltCenter = { value: new THREE.Vector3(0, 46, -62) };
    this._uBoltSize = { value: 44 };

    // ---- streak layers (one instanced draw call) ---------------------------
    const streakGeo = new THREE.InstancedBufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(QUAD_POS, 3));
    streakGeo.setIndex(QUAD_INDEX);
    const sBase = new Float32Array(RAIN_TUNING.streakTotal * 3);
    const sSeed = new Float32Array(RAIN_TUNING.streakTotal);
    const sLayer = new Float32Array(RAIN_TUNING.streakTotal);
    let si = 0;
    for (let li = 0; li < RAIN_LAYERS.length; li++) {
      const layer = RAIN_LAYERS[li];
      for (let k = 0; k < layer.count; k++) {
        sBase[si * 3] = this._rand();
        sBase[si * 3 + 1] = this._rand();
        sBase[si * 3 + 2] = this._rand();
        sSeed[si] = this._rand();
        sLayer[si] = li;
        si++;
      }
    }
    streakGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(sBase, 3));
    streakGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sSeed, 1));
    streakGeo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(sLayer, 1));
    streakGeo.instanceCount = RAIN_TUNING.streakTotal;
    this.streaks = new THREE.Mesh(streakGeo, new THREE.ShaderMaterial({
      uniforms: {
        uTime: this._uTime,
        uOpacity: this._uOpacityStreak,
        uStorm: this._uStorm,
        uFlash: this._uFlash,
        uWind: this._uWind,
        uDrift: this._uDrift,
        uAnchor: this._uAnchor,
        uResolution: this._uResolution,
        uColorA: this._uColorStreakA,
        uColorB: this._uColorStreakB,
      },
      vertexShader: streakVert,
      fragmentShader: streakFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    this.streaks.name = 'rain-streaks';
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 4;
    this.group.add(this.streaks);

    // ---- splash ripples (instanced flat rings, pooled) ----------------------
    this._splash = {
      x: new Float32Array(RAIN_TUNING.splashCount),
      y: new Float32Array(RAIN_TUNING.splashCount),
      z: new Float32Array(RAIN_TUNING.splashCount),
      age: new Float32Array(RAIN_TUNING.splashCount),
      life: new Float32Array(RAIN_TUNING.splashCount),
      size: new Float32Array(RAIN_TUNING.splashCount),
      kind: new Float32Array(RAIN_TUNING.splashCount),
      active: new Uint8Array(RAIN_TUNING.splashCount),
      puffed: new Uint8Array(RAIN_TUNING.splashCount),
    };
    const ripGeo = new THREE.InstancedBufferGeometry();
    ripGeo.setAttribute('position', new THREE.BufferAttribute(RIPPLE_POS, 3));
    ripGeo.setIndex(QUAD_INDEX);
    const ripPos = new Float32Array(RAIN_TUNING.splashCount * 3);
    const ripData = new Float32Array(RAIN_TUNING.splashCount * 4);
    this._ripPosAttr = new THREE.InstancedBufferAttribute(ripPos, 3);
    this._ripDataAttr = new THREE.InstancedBufferAttribute(ripData, 4);
    this._ripPosAttr.setUsage(THREE.DynamicDrawUsage);
    this._ripDataAttr.setUsage(THREE.DynamicDrawUsage);
    ripGeo.setAttribute('iPos', this._ripPosAttr);
    ripGeo.setAttribute('iData', this._ripDataAttr);
    ripGeo.instanceCount = RAIN_TUNING.splashCount;
    this.ripples = new THREE.Mesh(ripGeo, new THREE.ShaderMaterial({
      uniforms: {
        uColorA: this._uColorSplashA,
        uColorB: this._uColorSplashB,
        uFlash: this._uFlash,
      },
      vertexShader: rippleVert,
      fragmentShader: rippleFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    this.ripples.name = 'rain-splashes';
    this.ripples.frustumCulled = false;
    this.ripples.renderOrder = 3;
    this.group.add(this.ripples);
    this._ripPos = ripPos;
    this._ripData = ripData;

    // ---- impact spray puffs (pooled Points) --------------------------------
    this._spray = {
      x: new Float32Array(RAIN_TUNING.sprayCount),
      y: new Float32Array(RAIN_TUNING.sprayCount),
      z: new Float32Array(RAIN_TUNING.sprayCount),
      vx: new Float32Array(RAIN_TUNING.sprayCount),
      vy: new Float32Array(RAIN_TUNING.sprayCount),
      vz: new Float32Array(RAIN_TUNING.sprayCount),
      age: new Float32Array(RAIN_TUNING.sprayCount),
      life: new Float32Array(RAIN_TUNING.sprayCount),
      alpha: new Float32Array(RAIN_TUNING.sprayCount),
      active: new Uint8Array(RAIN_TUNING.sprayCount),
      cursor: 0,
    };
    const sprayGeo = new THREE.BufferGeometry();
    const sprayPos = new Float32Array(RAIN_TUNING.sprayCount * 3);
    const spraySize = new Float32Array(RAIN_TUNING.sprayCount);
    const sprayAlpha = new Float32Array(RAIN_TUNING.sprayCount);
    this._sprayPosAttr = new THREE.BufferAttribute(sprayPos, 3);
    this._spraySizeAttr = new THREE.BufferAttribute(spraySize, 1);
    this._sprayAlphaAttr = new THREE.BufferAttribute(sprayAlpha, 1);
    this._sprayPosAttr.setUsage(THREE.DynamicDrawUsage);
    this._spraySizeAttr.setUsage(THREE.DynamicDrawUsage);
    this._sprayAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    sprayGeo.setAttribute('position', this._sprayPosAttr);
    sprayGeo.setAttribute('aSize', this._spraySizeAttr);
    sprayGeo.setAttribute('aAlpha', this._sprayAlphaAttr);
    this.spray = new THREE.Points(sprayGeo, new THREE.ShaderMaterial({
      uniforms: {
        uViewScale: this._uViewScale,
        uOpacity: this._uOpacityStreak,
        uFlash: this._uFlash,
        uColorA: this._uColorSplashA,
      },
      vertexShader: sprayVert,
      fragmentShader: sprayFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    }));
    this.spray.name = 'rain-spray';
    this.spray.frustumCulled = false;
    this.spray.renderOrder = 4;
    this.group.add(this.spray);
    this._sprayPos = sprayPos;
    this._spraySize = spraySize;
    this._sprayAlpha = sprayAlpha;

    // ---- low drifting rain haze veil (Points, GPU animated) -----------------
    const veilGeo = new THREE.BufferGeometry();
    const veilPos = new Float32Array(RAIN_TUNING.veilCount * 3);
    const veilSeed = new Float32Array(RAIN_TUNING.veilCount);
    for (let i = 0; i < RAIN_TUNING.veilCount; i++) {
      veilPos[i * 3] = this._rand();
      veilPos[i * 3 + 1] = this._rand();
      veilPos[i * 3 + 2] = this._rand();
      veilSeed[i] = this._rand();
    }
    veilGeo.setAttribute('position', new THREE.BufferAttribute(veilPos, 3));
    veilGeo.setAttribute('aSeed', new THREE.BufferAttribute(veilSeed, 1));
    this.veil = new THREE.Points(veilGeo, new THREE.ShaderMaterial({
      uniforms: {
        uTime: this._uTime,
        uOpacity: this._uOpacityVeil,
        uStorm: this._uStorm,
        uFlash: this._uFlash,
        uViewScale: this._uViewScale,
        uDrift: this._uDrift,
        uAnchor: this._uAnchor,
        uColorA: this._uColorVeilA,
        uColorB: this._uColorVeilB,
      },
      vertexShader: veilVert,
      fragmentShader: veilFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    }));
    this.veil.name = 'rain-mist';
    this.veil.frustumCulled = false;
    this.veil.renderOrder = 2;
    this.group.add(this.veil);

    // ---- distant sheet lightning (billboard quad) ---------------------------
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(QUAD_POS, 3));
    boltGeo.setIndex(QUAD_INDEX);
    this.lightning = new THREE.Mesh(boltGeo, new THREE.ShaderMaterial({
      uniforms: {
        uFlash: this._uFlash,
        uCenter: this._uBoltCenter,
        uSize: this._uBoltSize,
        uColorA: this._uColorBoltA,
        uColorB: this._uColorBoltB,
      },
      vertexShader: boltVert,
      fragmentShader: boltFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    this.lightning.name = 'rain-lightning';
    this.lightning.frustumCulled = false;
    this.lightning.renderOrder = 1;
    this.lightning.visible = false;
    this.group.add(this.lightning);

    this.group.visible = false;
    this._initSplashes();
  }

  _rand() {
    // xorshift32 — deterministic, allocation-free
    let x = this._rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this._rngState = x >>> 0;
    return (this._rngState & 0xffffff) / 0x1000000;
  }

  _initSplashes() {
    const S = this._splash;
    for (let i = 0; i < RAIN_TUNING.splashCount; i++) {
      S.active[i] = 0;
      S.puffed[i] = 0;
    }
    // Seed immediate, staggered impacts around the camera's current position.
    for (let i = 0; i < RAIN_TUNING.splashCount; i++) {
      this._respawnSplash(i, true);
    }
    const P = this._spray;
    for (let i = 0; i < RAIN_TUNING.sprayCount; i++) P.active[i] = 0;
    P.cursor = 0;
  }

  /** Reset transient state (called from world.reset). */
  reset() {
    this.weight = 0;
    this.opacity = 0;
    this.stormK = 0;
    this.gustK = 0;
    this.windX = 0;
    this.windZ = 0;
    this.driftX = 0;
    this.driftZ = 0;
    this.wet = 0;
    this.flash = 0;
    this.flashAge = -1;
    this.lightTimer = RAIN_TUNING.lightningMin + 3.0;
    this._wasActive = false;
    this._rngState = 0x9e3779b9;
    this._uFlash.value = 0;
    this._uStorm.value = 0;
    this._uTime.value = 0;
    this._uOpacityStreak.value = 0;
    this._uOpacityVeil.value = 0;
    this._uDrift.value.set(0, 0);
    this._uWind.value.set(0, 0);
    this.lightning.visible = false;
    this._applyWet(0);
    const S = this._splash;
    for (let i = 0; i < RAIN_TUNING.splashCount; i++) {
      S.active[i] = 0;
      S.puffed[i] = 0;
      this._ripData[i * 4 + 3] = 0;
    }
    this._ripDataAttr.needsUpdate = true;
    const P = this._spray;
    for (let i = 0; i < RAIN_TUNING.sprayCount; i++) {
      P.active[i] = 0;
      this._sprayAlpha[i] = 0;
    }
    this._sprayAlphaAttr.needsUpdate = true;
    this._sprayPosAttr.needsUpdate = true;
    this._spraySizeAttr.needsUpdate = true;
  }

  /**
   * Find a splash impact surface for (x, z): roof top (highest block in the
   * column), canal water, ramp deck or street. Writes into the reused `_hit`.
   */
  _surfaceAt(x, z) {
    const w = this.world;
    const hit = this._hit;
    const c = Math.round(x / CELL);
    const iz = Math.round(z / CELL);
    let topIy = -1;
    for (let iy = 20; iy >= 0; iy--) {
      if (w.blocks.has(c + ',' + iy + ',' + iz)) { topIy = iy; break; }
    }
    if (topIy >= 0) {
      hit.y = (topIy + 1) * CELL + 0.03;
      hit.roof = true;
      hit.water = false;
      return hit;
    }
    if (w.inCanal && w.inCanal(x, z)) {
      hit.y = CANAL.water + 0.025;
      hit.roof = false;
      hit.water = true;
      return hit;
    }
    const gy = w.groundHeightAt ? w.groundHeightAt(x, z) : 0;
    hit.y = gy + 0.025;
    hit.roof = false;
    hit.water = false;
    return hit;
  }

  _respawnSplash(i, seed = false) {
    const S = this._splash;
    const cam = this.world.game && this.world.game.camera;
    const cx = cam && cam.position ? cam.position.x : 0;
    const cz = cam && cam.position ? cam.position.z : 63.2;
    const w = this.world;
    let x = 0;
    let z = 0;
    let hit = null;
    // Mostly near the camera; a third farther out so roofs/quays catch rain too.
    const wide = this._rand() < 0.3;
    // Try a few samples; fall back to a near point that is always loaded.
    for (let attempt = 0; attempt < 4; attempt++) {
      const radius = wide ? 16 + this._rand() * 15 : 6 + this._rand() * 12;
      const a = this._rand() * TAU;
      x = clamp(cx + Math.cos(a) * radius, -ARENA.wall + 4, ARENA.wall - 4);
      z = cz + Math.sin(a) * radius * (wide ? 0.8 : 1.0);
      if (w.isLoadedAt ? w.isLoadedAt(x, z) : true) {
        hit = this._surfaceAt(x, z);
        break;
      }
    }
    if (!hit) {
      x = clamp(cx + (this._rand() * 2 - 1) * 6, -ARENA.wall + 4, ARENA.wall - 4);
      z = cz + (this._rand() * 2 - 1) * 6;
      hit = this._surfaceAt(x, z);
    }
    // Copy out of `_hit` immediately (it is reused by the next respawn).
    const hitY = hit.y;
    const hitBig = hit.water || hit.roof;
    S.x[i] = x;
    S.y[i] = hitY;
    S.z[i] = z;
    const big = hitBig || this._rand() < 0.3;
    S.kind[i] = big ? 1 : 0;
    S.size[i] = big ? 0.26 + this._rand() * 0.16 : 0.14 + this._rand() * 0.14;
    S.life[i] = big ? 0.78 + this._rand() * 0.62 : 0.45 + this._rand() * 0.4;
    S.age[i] = seed ? this._rand() * S.life[i] * 0.85 : 0;
    S.active[i] = 1;
    S.puffed[i] = 0;
  }

  _spawnSpray(x, y, z, scale, windX, windZ) {
    const P = this._spray;
    const slot = P.cursor;
    P.cursor = (P.cursor + 1) % RAIN_TUNING.sprayCount;
    P.x[slot] = x;
    P.y[slot] = y + 0.04;
    P.z[slot] = z;
    const a = this._rand() * TAU;
    const spread = (0.35 + this._rand() * 0.9) * scale;
    P.vx[slot] = Math.cos(a) * spread + windX * 0.06;
    P.vy[slot] = 0.45 + this._rand() * 1.2;
    P.vz[slot] = Math.sin(a) * spread + windZ * 0.06;
    P.age[slot] = 0;
    P.life[slot] = 0.24 + this._rand() * 0.32;
    P.alpha[slot] = (0.20 + this._rand() * 0.16) * (0.6 + 0.4 * scale);
    P.active[slot] = 1;
  }

  /** Trigger a distant sheet-lightning cloud flicker (Harbor rain only). */
  triggerLightning() {
    if (!(this.weight > 0.02)) return false;
    const cam = this.world.game && this.world.game.camera;
    const cx = cam && cam.position ? cam.position.x : 0;
    const cz = cam && cam.position ? cam.position.z : 63.2;
    const off = (this._rand() * 2 - 1) * 34;
    this._uBoltCenter.value.set(cx + off, 42 + this._rand() * 8, cz - 58 + (this._rand() * 2 - 1) * 18);
    this._uBoltSize.value = 38 + this._rand() * 16;
    this.flashAge = 0;
    this.lightTimer = RAIN_TUNING.lightningMin + this._rand() * (RAIN_TUNING.lightningMax - RAIN_TUNING.lightningMin);
    return true;
  }

  _applyWet(wet) {
    const assets = this.world.assets;
    const gm = assets && assets.ground;
    if (!gm) return;
    const base = this.baseRoughness;
    for (const m of [gm.northMat, gm.southMat]) {
      if (!m) continue;
      m.roughness = wet > 0.002 ? base - 0.27 * wet : base;
    }
  }

  /**
   * Update the Harbor rain layer. `weight` mirrors the weather-layer
   * crossfade weight (1 in Harbor, 0 at/after the boundary, 0 elsewhere),
   * `stormK` follows the Harbor storm cycle's rain intensity, and `gustX` is
   * the signed crosswind gust strength from the district gust events.
   */
  update(dt, weight, time, stormK = 0, gustX = 0) {
    const w = clamp(weight, 0, 1);
    this.weight = w;
    const step = clamp(dt, 0, 0.05);
    const active = w > 0.015;
    this.group.visible = active;

    // Ease toward the target wind/storm values so district gusts never snap.
    const gustTarget = active ? clamp(gustX, -1, 1) : 0;
    const stormTarget = active ? clamp(stormK, 0, 1) : 0;
    this.gustK += (gustTarget - this.gustK) * (1 - Math.exp(-4.0 * step));
    this.stormK += (stormTarget - this.stormK) * (1 - Math.exp(-3.0 * step));

    // Rain-slick sheen: wetter Harbor ground is glossier; eases back in dry districts.
    const wetTarget = active ? w * (0.72 + 0.28 * this.stormK) : 0;
    this.wet += (wetTarget - this.wet) * (1 - Math.exp(-2.6 * step));
    this._applyWet(this.wet);

    if (!active) {
      this._uOpacityStreak.value = 0;
      this._uOpacityVeil.value = 0;
      this._uFlash.value = 0;
      this._uStorm.value = 0;
      this.opacity = 0;
      this._flash = 0;
      this.flash = 0;
      this.lightning.visible = false;
      if (this._wasActive) {
        this.flashAge = -1;
      }
      this._wasActive = false;
      return;
    }
    this._wasActive = true;

    // ---- smooth wind/gusts ------------------------------------------------
    const t = time;
    const windX = -2.4 + Math.sin(t * 0.19) * 1.2 + Math.sin(t * 0.47 + 1.3) * 0.55
      + this.gustK * 13.0 + this.stormK * 2.0;
    const windZ = 0.75 + Math.cos(t * 0.23 + 0.7) * 0.55 + Math.sin(t * 0.33 + 2.1) * 0.25
      + this.gustK * 1.6 + this.stormK * 0.35;
    this.windX = windX;
    this.windZ = windZ;
    this.driftX = (this.driftX + windX * step) % 512;
    this.driftZ = (this.driftZ + windZ * step) % 512;

    this._uWind.value.set(windX, windZ);
    this._uDrift.value.set(this.driftX, this.driftZ);

    const cam = this.world.game && this.world.game.camera;
    const cxp = cam && cam.position ? cam.position.x : 0;
    const cyp = cam && cam.position ? cam.position.y : 1.6;
    const czp = cam && cam.position ? cam.position.z : 63.2;
    this._uAnchor.value.set(cxp, cyp, czp);
    this._uTime.value = t;

    const renderer = this.world.renderer;
    const el = renderer && renderer.domElement;
    if (el) {
      const rw = el.clientWidth || el.width || 1280;
      const rh = el.clientHeight || el.height || 800;
      this._uResolution.value.set(rw || 1280, rh || 800);
      this._uViewScale.value = (el.height || 800) * 0.68;
    }

    // ---- intensity, storm pulse and sheet-lightning envelope --------------
    const surge = 0.84 + 0.20 * this.stormK + 0.05 * Math.sin(t * 0.41);
    this.opacity = w * surge;
    this._uOpacityStreak.value = this.opacity;
    this._uOpacityVeil.value = w * (0.16 + 0.11 * this.stormK + 0.03 * Math.sin(t * 0.29 + 1.0));
    this._uStorm.value = this.stormK;

    // Occasional distant cloud flicker; stronger/faster during the storm cycle.
    this.lightTimer -= step;
    if (this.lightTimer <= 0) this.triggerLightning();
    if (this.flashAge >= 0) {
      this.flashAge += step;
      if (this.flashAge >= 0.5) {
        this.flashAge = -1;
        this.flash = 0;
      } else {
        const e = Math.max(0, 1 - this.flashAge / 0.5);
        const flick = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(this.flashAge * 34.0 + 0.6)), 3.0);
        this.flash = e * e * flick * (0.65 + 0.35 * this.stormK);
      }
    } else {
      this.flash = 0;
    }
    this._uFlash.value = this.flash;
    this.lightning.visible = this.flash > 0.004;

    // ---- splash impacts + spray puffs -------------------------------------
    const S = this._splash;
    const baseAlpha = w * (0.74 + 0.26 * this.stormK);
    const camY = cyp;
    for (let i = 0; i < RAIN_TUNING.splashCount; i++) {
      if (!S.active[i]) this._respawnSplash(i);
      S.age[i] += step;
      if (S.age[i] >= S.life[i]) {
        this._respawnSplash(i);
      }
      // Teleported camera: pull impacts back around the new viewpoint.
      const dx = S.x[i] - cxp;
      const dz = S.z[i] - czp;
      if (dx * dx + dz * dz > 42 * 42) this._respawnSplash(i);
      const phase = Math.min(1, S.age[i] / Math.max(0.001, S.life[i]));
      const p = i * 3;
      const q = i * 4;
      this._ripPos[p] = S.x[i];
      this._ripPos[p + 1] = S.y[i];
      this._ripPos[p + 2] = S.z[i];
      this._ripData[q] = phase;
      this._ripData[q + 1] = S.size[i];
      this._ripData[q + 2] = S.kind[i];
      const fade = 1 - phase;
      this._ripData[q + 3] = baseAlpha * (0.35 + 0.65 * fade) * (0.7 + 0.3 * (1 - fade * fade));
      // Emit a small spray puff once per big impact / randomly on small ones.
      if (!S.puffed[i] && phase > 0.02) {
        S.puffed[i] = 1;
        if (S.kind[i] > 0.5 || this._rand() < 0.42) {
          this._spawnSpray(S.x[i], S.y[i], S.z[i], S.kind[i] > 0.5 ? 1.0 : 0.6, windX, windZ);
        }
      }
    }
    this._ripPosAttr.needsUpdate = true;
    this._ripDataAttr.needsUpdate = true;

    // Spray puffs: rise/expand and fade; reuse pooled slots.
    const P = this._spray;
    for (let i = 0; i < RAIN_TUNING.sprayCount; i++) {
      const k = i * 3;
      if (!P.active[i]) {
        this._sprayAlpha[i] = 0;
        this._spraySize[i] = 0.01;
        continue;
      }
      P.age[i] += step;
      if (P.age[i] >= P.life[i]) {
        P.active[i] = 0;
        this._sprayAlpha[i] = 0;
        this._spraySize[i] = 0.01;
        continue;
      }
      const ph = P.age[i] / P.life[i];
      P.x[i] += P.vx[i] * step;
      P.y[i] += P.vy[i] * step;
      P.z[i] += P.vz[i] * step;
      P.vy[i] -= 2.2 * step;
      P.vx[i] *= 1 - 1.6 * step;
      P.vz[i] *= 1 - 1.6 * step;
      this._sprayPos[k] = P.x[i];
      this._sprayPos[k + 1] = P.y[i];
      this._sprayPos[k + 2] = P.z[i];
      this._spraySize[i] = 0.30 + 0.85 * ph;
      this._sprayAlpha[i] = P.alpha[i] * (1 - ph) * w * (0.75 + 0.35 * this.stormK);
    }
    this._sprayPosAttr.needsUpdate = true;
    this._spraySizeAttr.needsUpdate = true;
    this._sprayAlphaAttr.needsUpdate = true;

    // Keep the veil's anchor height independent of the camera (low haze).
    this._frame++;
  }

  /** Debug/test snapshot of the Harbor rain layer. */
  getSnapshot() {
    const S = this._splash;
    let splashActive = 0;
    for (let i = 0; i < RAIN_TUNING.splashCount; i++) if (S.active[i]) splashActive++;
    const P = this._spray;
    let sprayActive = 0;
    for (let i = 0; i < RAIN_TUNING.sprayCount; i++) if (P.active[i]) sprayActive++;
    let names = [];
    const children = this.group ? this.group.children : [];
    for (const c of children) if (c.name) names.push(c.name);
    const nearSpeed = RAIN_LAYERS[0].speedBase;
    const slantDeg = Math.atan2(Math.hypot(this.windX, this.windZ), nearSpeed) * 180 / Math.PI;
    const g = this.world.game;
    const harbor = g && g.districts && g.districts.harbor;
    return {
      active: !!(this.group && this.group.visible),
      weight: +this.weight.toFixed(3),
      opacity: +this.opacity.toFixed(3),
      storm: +this.stormK.toFixed(3),
      gust: +this.gustK.toFixed(3),
      wind: { x: +this.windX.toFixed(3), z: +this.windZ.toFixed(3) },
      slantDeg: +slantDeg.toFixed(2),
      wet: +this.wet.toFixed(3),
      flash: +this.flash.toFixed(3),
      lightningIn: +Math.max(0, this.lightTimer).toFixed(2),
      lightningVisible: !!(this.lightning && this.lightning.visible),
      harborPhase: harbor ? harbor.phase : 'none',
      harborRainK: harbor ? +(harbor.rainK || 0).toFixed(3) : 0,
      layers: RAIN_LAYERS.map((l) => ({ name: l.name, count: l.count, widthPx: l.widthPx, lenScale: l.lenScale, speedBase: l.speedBase })),
      streakCount: RAIN_TUNING.streakTotal,
      splashCount: RAIN_TUNING.splashCount,
      splashActive,
      sprayCount: RAIN_TUNING.sprayCount,
      sprayActive,
      veilCount: RAIN_TUNING.veilCount,
      objectNames: names,
      uniforms: {
        wind: this._uWind.value.toArray().map((n) => +n.toFixed(2)),
        anchor: this._uAnchor.value.toArray().map((n) => +n.toFixed(2)),
        resolution: this._uResolution.value.toArray(),
        storm: +this._uStorm.value.toFixed(3),
        flash: +this._uFlash.value.toFixed(3),
      },
    };
  }
}
