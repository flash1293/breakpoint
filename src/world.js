import * as THREE from 'three';
import {
  ARENA,
  BARREL,
  BLOCK_TYPES,
  BRIDGES,
  CANAL,
  CELL,
  CHUNK_CELLS,
  CHUNK_LEN,
  CORRIDOR,
  DECK_Y,
  DISTRICTS,
  NUM_CHUNKS,
  RAMP_LEN,
  SITES,
  TARGET,
} from './config.js';
import {
  createBlockTextures,
  createGroundTexture,
  createZoneDecalTexture,
  createSpawnStripTexture,
  createWindowTextures,
  createHazardBandTexture,
  createWaterTexture,
  createRampTexture,
  mulberry32,
} from './textures.js';
import { CarSystem } from './cars.js';

const keyOf = (c, iy, iz) => `${c},${iy},${iz}`;
const HALF = CELL / 2;
const FALL_GRAVITY = 25;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _axis = new THREE.Vector3();

function integrateQuat(q, w, dt) {
  const len = w.length();
  if (len < 1e-6) return;
  _axis.copy(w).divideScalar(len);
  _dq.setFromAxisAngle(_axis, len * dt);
  q.premultiply(_dq).normalize();
}

// ===========================================================================
// World: sunlit city yard, destructible blocks, bridges, structural integrity,
// rigid-body falling debris, barrels and vehicles.
// ===========================================================================
export class World {
  constructor(scene, renderer, fx, audio) {
    this.scene = scene;
    this.renderer = renderer;
    this.fx = fx;
    this.audio = audio;

    this.blocks = new Map();
    this.barrels = [];
    this.falling = [];
    this.totalBlocks = 0;
    this.destroyedTotal = 0;
    this.rand = mulberry32(2025);
    this.time = 0;
    this._fxBudget = 3;

    // Seamless boxes: adjacent blocks read as continuous building facade.
    this.blockGeo = new THREE.BoxGeometry(1, 1, 1);
    this.blockScale = CELL * 1.001;
    this.fallHalf = (CELL / 2) * 0.985;

    this.materials = this._createBlockMaterials();
    this.roofMat = new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.96, metalness: 0.02 });
    this.roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x41454a, roughness: 0.95, metalness: 0.04 });
    for (const type of Object.keys(this.materials)) {
      const m = this.materials[type];
      const top = type === 'wood' ? m.base : this.roofMat;
      const topCracked = type === 'wood' ? m.cracked : this.roofMat;
      m.baseFaces = [m.base, m.base, top, m.base, m.base, m.base];
      m.crackedFaces = [m.cracked, m.cracked, topCracked, m.cracked, m.cracked, m.cracked];
    }
    this.dynamicGroup = new THREE.Group();
    this.dynamicGroup.name = 'dynamic-yard';
    scene.add(this.dynamicGroup);
    this.fallingGroup = new THREE.Group();
    this.fallingGroup.name = 'falling-blocks';
    scene.add(this.fallingGroup);

    // Level bounds (corridor of streamed chunks along -Z)
    this.zMax = CORRIDOR.maxZ;
    this.zMin = CORRIDOR.minZ;
    this.wallMinZ = CORRIDOR.wallMinZ;
    this.wallMaxZ = CORRIDOR.wallMaxZ;
    this.chunks = new Map();
    this._chunkCtx = null;
    this.target = {
      chunk: TARGET.chunk,
      x: TARGET.localX,
      z: TARGET.localZ - TARGET.chunk * CHUNK_LEN,
      radius: TARGET.radius,
      reached: false,
    };

    this._buildSky();
    this._buildLights();
    this._buildBarrelTemplates();
    this._initStaticAssets();

    this.fx.setGroundProvider((x, z) => this.groundHeightAt(x, z));
    this.cars = new CarSystem(this);

    this.reset();
  }

  // ---- chunk helpers ------------------------------------------------------

  chunkIndexAtZ(z) {
    return Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-z / CHUNK_LEN + 0.5)));
  }

  localZ(z, chunkIndex) {
    return z + chunkIndex * CHUNK_LEN;
  }

  isLoadedAt(x, z) {
    if (Math.abs(x) > ARENA.wall + 2) return false;
    const k = Math.floor(-z / CHUNK_LEN + 0.5);
    return this.chunks.has(k);
  }

  districtNameAt(z) {
    const k = Math.max(0, Math.min(NUM_CHUNKS - 1, Math.floor(-z / CHUNK_LEN + 0.5)));
    return DISTRICTS[k] || 'THE CORE';
  }

  /** Is a point inside a static perimeter wall (used by hitscan/projectiles)? */
  hitsPerimeter(pos, inset = 0.34, maxY = 1.45) {
    if (pos.y > maxY) return false;
    if (Math.abs(pos.x) >= ARENA.wall - inset) return true;
    if (pos.z >= this.wallMaxZ - inset || pos.z <= this.wallMinZ + inset) return true;
    return false;
  }

  outOfBounds(pos, margin = 8, maxY = 78) {
    return (
      Math.abs(pos.x) > ARENA.wall + margin ||
      pos.z > this.wallMaxZ + margin ||
      pos.z < this.wallMinZ - margin ||
      pos.y > maxY
    );
  }

  // =========================================================================
  // Terrain helpers
  // =========================================================================

  inCanal(x, z) {
    const k = this.chunkIndexAtZ(z);
    const lz = z + k * CHUNK_LEN;
    // outside the corridor chunks fall back to nearest chunk mapping
    return lz > CANAL.zMin && lz < CANAL.zMax;
  }

  /**
   * Terrain height under a point: canal floor, bridge ramps or flat street.
   * Bridge decks themselves are destructible blocks (top at y = DECK_Y).
   */
  groundHeightAt(x, z) {
    // map global Z into the repeating chunk-local frame ([-69.6, 69.6])
    const k = Math.floor(-z / CHUNK_LEN + 0.5);
    const lz = z + k * CHUNK_LEN;
    if (lz > CANAL.zMin && lz < CANAL.zMax) return CANAL.floor;
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      if (x < xMin || x >= xMax) continue;
      if (lz >= CANAL.zMax && lz < CANAL.zMax + RAMP_LEN) {
        return ((CANAL.zMax + RAMP_LEN - lz) / RAMP_LEN) * DECK_Y;
      }
      if (lz <= CANAL.zMin && lz > CANAL.zMin - RAMP_LEN) {
        return ((lz - (CANAL.zMin - RAMP_LEN)) / RAMP_LEN) * DECK_Y;
      }
    }
    return 0;
  }

  // =========================================================================
  // Materials, sky, light
  // =========================================================================

  _createBlockMaterials() {
    const tex = createBlockTextures();
    const make = (type, opts) => {
      const params = {
        roughness: opts.roughness,
        metalness: opts.metalness,
        color: opts.color ?? 0xffffff,
      };
      return {
        base: new THREE.MeshStandardMaterial({ map: tex[type].base, ...params }),
        cracked: new THREE.MeshStandardMaterial({ map: tex[type].cracked, ...params }),
      };
    };
    this.markerYellow = new THREE.MeshStandardMaterial({
      color: 0xf2c230,
      roughness: 0.78,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.markerWhite = new THREE.MeshStandardMaterial({
      color: 0xe9e4d6,
      roughness: 0.82,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    return {
      concrete: make('concrete', { roughness: 0.93, metalness: 0.02 }),
      brick: make('brick', { roughness: 0.9, metalness: 0.0 }),
      wood: make('wood', { roughness: 0.84, metalness: 0.0 }),
      metal: make('metal', { roughness: 0.55, metalness: 0.18, color: 0xf47c40 }),
      steel: make('steel', { roughness: 0.5, metalness: 0.2, color: 0x66addb }),
      glass: make('glass', { roughness: 0.24, metalness: 0.14 }),
    };
  }

  _buildSky() {
    const skyGeo = new THREE.SphereGeometry(420, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color('#195bc4') },
        midColor: { value: new THREE.Color('#5aa6ee') },
        horizonColor: { value: new THREE.Color('#d9edff') },
        lowColor: { value: new THREE.Color('#a9c7e0') },
        sunColor: { value: new THREE.Color('#fff3d2') },
        sunDir: { value: new THREE.Vector3(0.42, 0.56, 0.38).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = worldPos.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 lowColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.03 + vec2(17.1, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.23, h));
          col = mix(col, topColor, smoothstep(0.16, 0.78, h));
          col = mix(col, lowColor, smoothstep(0.0, 0.18, -h));

          float sd = max(dot(dir, normalize(sunDir)), 0.0);
          col += sunColor * (pow(sd, 1400.0) * 5.0 + pow(sd, 60.0) * 0.45 + pow(sd, 7.0) * 0.1);

          if (h > 0.005) {
            vec2 uv = dir.xz / (dir.y * 0.95 + 0.38) * 0.82 + vec2(uTime * 0.006, uTime * 0.002);
            float n = fbm(uv * 1.05 + vec2(3.1, 7.7));
            float n2 = fbm(uv * 2.3 + vec2(11.2, 4.3));
            float cloud = smoothstep(0.5, 0.74, n * 0.74 + n2 * 0.26);
            cloud *= smoothstep(0.012, 0.13, h);
            vec3 cloudCol = mix(vec3(0.66, 0.76, 0.9), vec3(1.05, 1.03, 1.0), smoothstep(0.46, 0.8, n));
            col = mix(col, cloudCol, cloud * 0.92);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);
    this.sky = sky;
    this.skyMat = skyMat;
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xd4e7ff, 0x8e7f6b, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d4, 3.05);
    sun.position.set(38, 56, 30);
    sun.target.position.set(-1, 0, -5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 150;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.045;
    sun.shadow.radius = 1.6;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.keyLight = sun;

    const fill = new THREE.DirectionalLight(0x9dc0ff, 0.5);
    fill.position.set(-28, 20, -26);
    this.scene.add(fill);
  }

  /** Keep the crisp 2048px shadow window centred on the action. */
  updateShadowFocus(x, z) {
    const sun = this.keyLight;
    if (!sun) return;
    sun.target.position.set(x, 0, z);
    sun.position.set(x + 38, 56, z + 30);
  }

  // =========================================================================
  // Ground, canal, quay walls, decals
  // =========================================================================

  // =========================================================================
  // Chunked corridor: shared static assets + per-chunk city tiles
  // =========================================================================

  _initStaticAssets() {
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const hc = CHUNK_LEN / 2;
    const groundW = 260;
    const northDepth = CANAL.zMin + hc;
    const southDepth = hc - CANAL.zMax;
    const canalMid = (CANAL.zMin + CANAL.zMax) / 2;
    const canalWidth = CANAL.zMax - CANAL.zMin;

    const groundMat = (w, d) => {
      const tex = createGroundTexture();
      tex.anisotropy = aniso;
      tex.repeat.set(w / 8, d / 8);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.02 });
    };
    const northMat = groundMat(groundW, northDepth);
    const southMat = groundMat(groundW, southDepth);

    const waterTex = createWaterTexture();
    waterTex.anisotropy = aniso;
    waterTex.repeat.set(16, 2.2);
    this.waterTex = waterTex;
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.waterMat = waterMat;

    const zoneTex = createZoneDecalTexture();
    zoneTex.anisotropy = aniso;
    const zoneMat = new THREE.MeshStandardMaterial({
      map: zoneTex,
      transparent: true,
      opacity: 0.82,
      roughness: 1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stripTex = createSpawnStripTexture();
    stripTex.anisotropy = aniso;
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    const rampTop = new THREE.MeshStandardMaterial({ map: createRampTexture(), roughness: 0.92, metalness: 0.03 });
    const rampSide = new THREE.MeshStandardMaterial({ color: 0x9fa4a8, roughness: 0.9, metalness: 0.03 });
    const abutMat = new THREE.MeshStandardMaterial({ color: 0xb7b3a8, roughness: 0.92, metalness: 0.02 });
    const rampMats = [rampSide, rampSide, rampTop, rampSide, rampSide, rampSide];
    const slopeLen = Math.hypot(RAMP_LEN, DECK_Y);
    const ang = Math.atan2(DECK_Y, RAMP_LEN);
    const thick = 0.32;
    const ramps = BRIDGES.map((b) => {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      const width = xMax - xMin;
      return {
        width,
        cx: (xMin + xMax) / 2,
        geo: new THREE.BoxGeometry(width, thick, slopeLen),
      };
    });

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.6, metalness: 0.45 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.4, emissive: 0xffedc2, emissiveIntensity: 0.7 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.92, metalness: 0.02 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.85, metalness: 0.04 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf07b2f, roughness: 0.7, metalness: 0.05 });
    const quayMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ac, roughness: 0.92, metalness: 0.02 });
    const quayTrim = new THREE.MeshStandardMaterial({ color: 0x7f858a, roughness: 0.85, metalness: 0.05 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3f4a4d, roughness: 0.96, metalness: 0.0 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xaaa79e, roughness: 0.9, metalness: 0.02 });

    const winTex = createWindowTextures();
    const winMats = winTex.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.0 }));
    const hazeMat = new THREE.MeshLambertMaterial({ color: 0xa9c6e2, map: winTex[1] });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4c35, roughness: 0.92 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c9c4a, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x73b257, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4a8643, roughness: 0.9, flatShading: true }),
    ];
    const craneDark = new THREE.MeshStandardMaterial({ color: 0x535b63, roughness: 0.62, metalness: 0.35 });
    const craneAccent = new THREE.MeshStandardMaterial({ color: 0xf4b731, roughness: 0.55, metalness: 0.2 });
    const craneBeacon = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff3b2a, emissiveIntensity: 1.6 });
    const craneLine = new THREE.LineBasicMaterial({ color: 0x3e454c, transparent: true, opacity: 0.85 });
    const craneGlass = new THREE.MeshBasicMaterial({ color: 0x9ecdf2 });

    this.assets = {
      unitPlane: new THREE.PlaneGeometry(1, 1),
      unitBox: this.blockGeo,
      groundW,
      northDepth,
      southDepth,
      zoneMat,
      stripMat,
      ground: {
        northGeo: new THREE.PlaneGeometry(groundW, northDepth),
        northMat,
        northZ: -hc + northDepth / 2,
        southGeo: new THREE.PlaneGeometry(groundW, southDepth),
        southMat,
        southZ: CANAL.zMax + southDepth / 2,
        bedGeo: new THREE.PlaneGeometry(groundW, canalWidth + 0.6),
        bedMat,
        waterGeo: new THREE.PlaneGeometry(groundW, canalWidth + 0.2),
        waterMat,
        canalMid,
        canalWidth,
      },
      quayMat,
      quayTrim,
      bandMat,
      apronMat: new THREE.MeshStandardMaterial({ color: 0x767d86, roughness: 0.96, metalness: 0.02 }),
      ramps,
      rampMats,
      rampAng: ang,
      rampThick: thick,
      slopeLen,
      abutMat,
      poleMat,
      lampMat,
      wallMat,
      stripeMat,
      orangeMat,
      winMats,
      hazeMat,
      trunkMat,
      leafMats,
      trunkGeo: new THREE.CylinderGeometry(0.22, 0.34, 3.0, 7),
      leafGeo: new THREE.IcosahedronGeometry(1, 1),
      crane: { dark: craneDark, accent: craneAccent, beacon: craneBeacon, line: craneLine, glass: craneGlass },
      target: {
        beamMat: new THREE.MeshBasicMaterial({
          color: 0x5fe9ff,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
        ringMat: new THREE.MeshBasicMaterial({
          color: 0x7df4ff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
        beamGeo: new THREE.CylinderGeometry(0.95, 0.42, 48, 20, 1, true),
        ringGeo: (() => {
          const rg = new THREE.RingGeometry(TARGET.radius - 0.34, TARGET.radius, 56);
          rg.rotateX(-Math.PI / 2);
          return rg;
        })(),
        ring2Geo: (() => {
          const rg = new THREE.RingGeometry(TARGET.radius + 0.9, TARGET.radius + 1.12, 56);
          rg.rotateX(-Math.PI / 2);
          return rg;
        })(),
        decalGeo: new THREE.PlaneGeometry(16, 16),
        decalMat: new THREE.MeshStandardMaterial({
          map: zoneTex,
          color: 0x8ff2ff,
          transparent: true,
          opacity: 0.62,
          roughness: 1,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      },
      materials: new Set(Object.values(this.materials).flatMap((m) => [m.base, m.cracked])),
    };
  }

  _buildChunkStatic(k, g) {
    const A = this.assets;
    const G = A.ground;
    const hc = CHUNK_LEN / 2;
    const addMesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = false, recv = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.scale.set(sx, sy, sz);
      m.castShadow = cast;
      m.receiveShadow = recv;
      g.add(m);
      return m;
    };
    const plane = (geo, mat, x, y, z, sx = 1, sz = 1) =>
      addMesh(geo, mat, x, y, z, -Math.PI / 2, 0, 0, sx, sz, 1, false, true);

    // ---- ground + canal ------------------------------------------------
    plane(G.northGeo, G.northMat, 0, 0, G.northZ);
    plane(G.southGeo, G.southMat, 0, 0, G.southZ);
    plane(G.bedGeo, G.bedMat, 0, CANAL.floor - 0.03, G.canalMid);
    const water = plane(G.waterGeo, G.waterMat, 0, CANAL.water, G.canalMid);
    water.renderOrder = 1;

    for (const side of [-1, 1]) {
      const qz = side < 0 ? CANAL.zMin + 0.16 : CANAL.zMax - 0.16;
      addMesh(A.unitBox, A.quayMat, 0, -0.65, qz, 0, 0, 0, 260, 1.55, 0.32, false, true);
      addMesh(A.unitBox, A.quayTrim, 0, 0.12, qz, 0, 0, 0, 260, 0.08, 0.4, false, true);
      const bz = side < 0 ? CANAL.zMin - 0.95 : CANAL.zMax + 0.95;
      plane(A.unitPlane, A.bandMat, 0, 0.014, bz, 260, 1.7);
    }

    if (k === 0) {
      plane(A.unitPlane, A.zoneMat, 0, 0.018, -8.8, 21.5, 21.5).renderOrder = 2;
      plane(A.unitPlane, A.stripMat, 0, 0.02, 60.4, 7.6, 1.42).renderOrder = 3;
      plane(A.unitPlane, A.apronMat, 0, -0.02, hc + 32, 260, 64);
    }
    if (k === NUM_CHUNKS - 1) {
      plane(A.unitPlane, A.apronMat, 0, -0.02, -hc - 32, 260, 64);
    }

    // ---- bridge ramps + abutments + lamps ------------------------------
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const r = A.ramps[i];
      const ang = A.rampAng;
      const thick = A.rampThick;
      const sMesh = addMesh(r.geo, A.rampMats, r.cx, DECK_Y / 2 - (thick / 2) * Math.cos(ang), CANAL.zMax + RAMP_LEN / 2 - (thick / 2) * Math.sin(ang), ang, 0, 0, 1, 1, 1, true, true);
      const nMesh = addMesh(r.geo, A.rampMats, r.cx, DECK_Y / 2 - (thick / 2) * Math.cos(ang), CANAL.zMin - RAMP_LEN / 2 + (thick / 2) * Math.sin(ang), -ang, 0, 0, 1, 1, 1, true, true);
      sMesh.receiveShadow = true;
      nMesh.receiveShadow = true;
      for (const side of [-1, 1]) {
        const az = side > 0 ? CANAL.zMax + 0.42 : CANAL.zMin - 0.42;
        addMesh(A.unitBox, A.abutMat, r.cx, 0.98, az, 0, 0, 0, r.width - 0.15, 2.0, 0.84, true, true);
      }
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      for (const sx of [-1, 1]) {
        const x = sx < 0 ? xMin - 0.38 : xMax + 0.38;
        for (const z of [CANAL.zMax + 1.35, CANAL.zMin - 1.35]) {
          addMesh(A.unitBox, A.poleMat, x, 2.35, z, 0, 0, 0, 0.13, 4.7, 0.13, true, false);
          const dir = sx < 0 ? 1 : -1;
          addMesh(A.unitBox, A.poleMat, x + dir * 0.42, 4.62, z, 0, 0, 0, 0.95, 0.1, 0.1, false, false);
          addMesh(A.unitBox, A.lampMat, x + dir * 0.82, 4.56, z, 0, 0, 0, 0.46, 0.14, 0.26, false, false);
        }
      }
    }

    // ---- corridor side walls + end caps --------------------------------
    for (const sx of [-1, 1]) {
      addMesh(A.unitBox, A.wallMat, sx * ARENA.wall, 1.25, 0, 0, 0, 0, 0.55, 2.5, CHUNK_LEN + 0.1, true, true);
      addMesh(A.unitBox, A.stripeMat, sx * ARENA.wall, 2.55, 0, 0, 0, 0, 0.65, 0.12, CHUNK_LEN + 0.1, true, false);
      for (let z = -hc + 8; z <= hc - 8; z += 13) {
        addMesh(A.unitBox, A.orangeMat, sx * (ARENA.wall - (sx > 0 ? 0.3 : -0.3)), 1.55, z, 0, 0, 0, 0.05, 0.25, 1.6, false, false);
      }
    }
    if (k === 0) {
      addMesh(A.unitBox, A.wallMat, 0, 1.25, hc - 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 2.5, 0.55, true, true);
      addMesh(A.unitBox, A.stripeMat, 0, 2.55, hc - 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 0.12, 0.65, true, false);
    }
    if (k === NUM_CHUNKS - 1) {
      addMesh(A.unitBox, A.wallMat, 0, 1.25, -hc + 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 2.5, 0.55, true, true);
      addMesh(A.unitBox, A.stripeMat, 0, 2.55, -hc + 0.6, 0, 0, 0, CHUNK_LEN + 0.1, 0.12, 0.65, true, false);
    }

    this._buildChunkBackdrop(g, k);
    if (k % 2 === 0) this._buildChunkCrane(g, k);
    this._buildChunkTrees(g, k);
    if (k === NUM_CHUNKS - 1) this._buildTargetBeacon(g);
  }

  _buildChunkBackdrop(g, k) {
    const A = this.assets;
    const rand = mulberry32(55119 + k * 977);
    const bx = A.unitBox;
    const addBuilding = (x, z, w, d, h, mat, rot) => {
      const m = new THREE.Mesh(bx, mat);
      m.position.set(x, h / 2 - 0.1, z);
      m.scale.set(w, h, d);
      m.rotation.y = rot;
      g.add(m);
    };
    const hc = CHUNK_LEN / 2;
    for (const sx of [-1, 1]) {
      // near canyon wall just outside the perimeter
      let z = -hc + 4 + rand() * 6;
      while (z < hc - 4) {
        const w = 10 + rand() * 9;
        const d = 9 + rand() * 9;
        const x = sx * (ARENA.wall + 12 + w * 0.5 + rand() * 16);
        let h = 15 + rand() * 24;
        if ((Math.round((z + hc) / 16) + k) % 4 === 0) h *= 1.35;
        addBuilding(x, z, w, d, h, A.winMats[(rand() * A.winMats.length) | 0], (rand() - 0.5) * 0.2);
        z += d + 4 + rand() * 8;
      }
      // second, taller row
      z = -hc + rand() * 10;
      while (z < hc) {
        const w = 16 + rand() * 14;
        const d = 15 + rand() * 14;
        const x = sx * (ARENA.wall + 46 + w * 0.5 + rand() * 24);
        const h = 28 + rand() * 38;
        addBuilding(x, z, w, d, h, A.winMats[(rand() * A.winMats.length) | 0], (rand() - 0.5) * 0.4);
        z += d + 8 + rand() * 12;
      }
      // far haze silhouettes
      for (let i = 0; i < 5; i++) {
        const w = 26 + rand() * 22;
        const d = 26 + rand() * 22;
        const x = sx * (ARENA.wall + 104 + w * 0.5 + rand() * 40);
        const zz = -hc + rand() * CHUNK_LEN;
        const h = 44 + rand() * 52;
        addBuilding(x, zz, w, d, h, A.hazeMat, (rand() - 0.5) * 0.6);
      }
    }
    // end-cap skylines beyond the corridor walls
    const capNorth = k === NUM_CHUNKS - 1;
    if (k === 0 || capNorth) {
      const dir = capNorth ? -1 : 1;
      let x = -78;
      while (x <= 78) {
        const w = 14 + rand() * 12;
        const d = 14 + rand() * 10;
        const z = dir * (hc + 26 + rand() * 18);
        const h = 20 + rand() * 34 + (capNorth ? 8 : 0);
        addBuilding(x + rand() * 4, z, w, d, h, A.winMats[(rand() * A.winMats.length) | 0], (rand() - 0.5) * 0.3);
        x += w + 5 + rand() * 6;
      }
      for (let i = 0; i < 4; i++) {
        const w = 30 + rand() * 14;
        const h = 46 + rand() * 32;
        addBuilding(-65 + i * 42 + rand() * 10, dir * (hc + 62 + rand() * 20), w, w, h, A.hazeMat, (rand() - 0.5) * 0.4);
      }
    }
  }

  _buildChunkCrane(g, k) {
    const C = this.assets.crane;
    const rand = mulberry32(881 + k * 313);
    const sx = k % 4 === 0 ? -1 : k % 4 === 2 ? 1 : -1;
    const x = sx * (ARENA.wall + 19 + rand() * 6);
    const z = -20 + rand() * 55 - 25;
    const mastH = 34 + rand() * 8;
    const jib = 27 + rand() * 7;
    const rotY = sx < 0 ? 0.5 : -0.5;
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rotY;
    const box = (mat, w, h, d, px, py, pz) => {
      const m = new THREE.Mesh(C_dummyBox, mat);
      m.scale.set(w, h, d);
      m.position.set(px, py, pz);
      cg.add(m);
    };
    const C_dummyBox = this.assets.unitBox;
    box(C.dark, 1.15, mastH, 1.15, 0, mastH / 2, 0);
    for (let y = 3; y < mastH; y += 4.2) box(C.dark, 1.55, 0.16, 1.55, 0, y, 0);
    box(C.dark, jib, 0.72, 0.78, jib / 2 - 2, mastH + 0.25, 0);
    box(C.dark, 7.5, 0.6, 0.68, -4.25, mastH + 0.2, 0);
    box(C.dark, 2.6, 2.1, 1.7, -6.4, mastH - 0.7, 0);
    box(C.accent, 2.1, 2.3, 2.2, 0.9, mastH - 1.65, 1.5);
    box(C.glass, 1.4, 0.85, 0.06, 0.9, mastH - 1.2, 2.63);
    box(C.dark, 0.42, 5.2, 0.42, 0, mastH + 2.8, 0);
    const tx = jib * 0.6;
    box(C.accent, 1.25, 0.85, 1.1, tx, mastH - 0.35, 0);
    const line = (a, b) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      cg.add(new THREE.Line(geo, C.line));
    };
    const apex = new THREE.Vector3(0, mastH + 5.3, 0);
    line(apex, new THREE.Vector3(jib - 2.2, mastH + 0.7, 0));
    line(apex, new THREE.Vector3(jib * 0.55 - 2, mastH + 0.7, 0));
    line(apex, new THREE.Vector3(-7.6, mastH + 0.5, 0));
    line(new THREE.Vector3(tx, mastH - 0.7, 0), new THREE.Vector3(tx, mastH * 0.43, 0));
    box(C.dark, 0.8, 1.05, 0.8, tx, mastH * 0.43 - 0.5, 0);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), C.beacon);
    b.position.set(0, mastH + 5.55, 0);
    cg.add(b);
    g.add(cg);
  }

  _buildChunkTrees(g, k) {
    const A = this.assets;
    const rand = mulberry32(31337 + k * 401);
    const addTree = (x, z, s = 1) => {
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      const trunk = new THREE.Mesh(A.trunkGeo, A.trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      tg.add(trunk);
      const mat = A.leafMats[(rand() * A.leafMats.length) | 0];
      const blobs = [
        [0, 4.3, 0, 2.3],
        [1.0, 3.5, 0.5, 1.55],
        [-0.9, 3.6, -0.55, 1.5],
      ];
      for (const [bx, by, bz, bs] of blobs) {
        const leaf = new THREE.Mesh(A.leafGeo, mat);
        leaf.position.set(bx * s, by * s, bz * s);
        leaf.scale.set(bs * s, bs * s * 0.9, bs * s);
        leaf.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        leaf.castShadow = true;
        tg.add(leaf);
      }
      g.add(tg);
    };
    const hc = CHUNK_LEN / 2;
    for (const sx of [-1, 1]) {
      for (let z = -hc + 10; z <= hc - 10; z += 17 + rand() * 8) {
        if (z > -2 && z < 17) continue;
        addTree(sx * (ARENA.wall + 4.6 + rand() * 5.5), z, 0.9 + rand() * 0.5);
      }
    }
    addTree(37.2, 63.6, 1.25);
    addTree(-37.2, 64.0, 1.15);
    addTree(61.0, -28.0, 1.1);
    addTree(-61.0, -30.0, 1.1);
  }

  _buildTargetBeacon(g) {
    const T = this.assets.target;
    const z = TARGET.localZ;
    const decal = new THREE.Mesh(T.decalGeo, T.decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.03, z);
    decal.renderOrder = 2;
    g.add(decal);
    const beam = new THREE.Mesh(T.beamGeo, T.beamMat);
    beam.position.set(0, 24, z);
    beam.renderOrder = 3;
    g.add(beam);
    const ring = new THREE.Mesh(T.ringGeo, T.ringMat);
    ring.position.set(0, 0.06, z);
    g.add(ring);
    const ring2 = new THREE.Mesh(T.ring2Geo, T.ringMat);
    ring2.position.set(0, 0.07, z);
    g.add(ring2);
    this.targetBeacon = { group: g, beam, ring, ring2, chunk: NUM_CHUNKS - 1 };
  }

  _buildTargetFortress(add) {
    const site = 'EXTRACTION';
    const opts = { capacity: 34 };
    // Courtyard walls: cols -4..4, rows iz -27..-21, beacon at (0, -24)
    for (let c = -4; c <= 4; c++) {
      for (let iy = 0; iy <= 2; iy++) {
        add(c, iy, -27, iy === 2 ? 'steel' : 'concrete', site, opts);
      }
    }
    for (const c of [-4, 4]) {
      for (let iz = -26; iz <= -21; iz++) {
        for (let iy = 0; iy <= 2; iy++) {
          add(c, iy, iz, iy === 2 ? 'metal' : 'concrete', site, opts);
        }
      }
    }
    for (const c of [-3, -2, 2, 3]) {
      for (let iy = 0; iy <= 2; iy++) add(c, iy, -21, iy === 2 ? 'steel' : 'concrete', site, opts);
    }
    // Heavy crate barricade sealing the south gate
    for (const c of [-1, 0, 1]) {
      add(c, 0, -21, 'wood', site);
      add(c, 1, -21, 'wood', site);
      add(c, 2, -21, 'metal', site, opts);
    }
    add(0, 3, -21, 'concrete', site, opts);
    // outer chicane crates + cover inside the yard
    for (const c of [-2, 2]) add(c, 0, -20, 'wood', 'CRATE STACKS');
    add(-2, 1, -20, 'wood', 'CRATE STACKS');
    add(-3, 0, -23, 'wood', 'CRATE STACKS');
    add(-3, 1, -23, 'wood', 'CRATE STACKS');
    add(3, 0, -23, 'wood', 'CRATE STACKS');
    add(3, 1, -23, 'wood', 'CRATE STACKS');
    add(-3, 0, -25, 'metal', site, opts);
    add(3, 0, -25, 'metal', site, opts);
  }

  _groundMaterial(width, depth, tile = 8) {
    const tex = createGroundTexture();
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    tex.repeat.set(width / tile, depth / tile);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.02 });
  }

  _buildGround() {
    const spanX = 920;
    const spanZ = 920;
    const gMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.02 });

    // split the world ground around the canal cut
    const northDepth = CANAL.zMin - (-spanZ / 2);
    const north = new THREE.Mesh(new THREE.PlaneGeometry(spanX, northDepth), this._groundMaterial(spanX, northDepth));
    north.rotation.x = -Math.PI / 2;
    north.position.set(0, 0, -spanZ / 2 + northDepth / 2);
    north.receiveShadow = true;
    this.scene.add(north);

    const southDepth = spanZ / 2 - CANAL.zMax;
    const south = new THREE.Mesh(new THREE.PlaneGeometry(spanX, southDepth), this._groundMaterial(spanX, southDepth));
    south.rotation.x = -Math.PI / 2;
    south.position.set(0, 0, CANAL.zMax + southDepth / 2);
    south.receiveShadow = true;
    this.scene.add(south);

    // canal bed
    const canalMid = (CANAL.zMin + CANAL.zMax) / 2;
    const canalWidth = CANAL.zMax - CANAL.zMin;
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3f4a4d, roughness: 0.96, metalness: 0.0 });
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(spanX, canalWidth + 0.6), bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, CANAL.floor - 0.03, canalMid);
    bed.receiveShadow = true;
    this.scene.add(bed);

    // water
    const waterTex = createWaterTexture();
    waterTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    waterTex.repeat.set(54, 2.2);
    this.waterTex = waterTex;
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(spanX, canalWidth + 0.2), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, CANAL.water, canalMid);
    water.receiveShadow = true;
    water.renderOrder = 1;
    this.scene.add(water);

    // quay walls (visible vertical faces lining the cut)
    const quayMat = new THREE.MeshStandardMaterial({ color: 0xbcb8ac, roughness: 0.92, metalness: 0.02 });
    const quayTrim = new THREE.MeshStandardMaterial({ color: 0x7f858a, roughness: 0.85, metalness: 0.05 });
    for (const side of [-1, 1]) {
      const z = side < 0 ? CANAL.zMin + 0.16 : CANAL.zMax - 0.16;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(spanX, 1.55, 0.32), quayMat);
      wall.position.set(0, -0.65, z);
      wall.receiveShadow = true;
      wall.castShadow = false;
      this.scene.add(wall);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.08, 0.4), quayTrim);
      trim.position.set(0, 0.12, z);
      trim.receiveShadow = true;
      this.scene.add(trim);

      // pale waterfront pavement strip
      const bandZ = side < 0 ? CANAL.zMin - 0.95 : CANAL.zMax + 0.95;
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xaaa79e, roughness: 0.9, metalness: 0.02 });
      const band = new THREE.Mesh(new THREE.PlaneGeometry(spanX, 1.7), bandMat);
      band.rotation.x = -Math.PI / 2;
      band.position.set(0, 0.014, bandZ);
      band.receiveShadow = true;
      this.scene.add(band);
    }

    // painted demolition zone on the north plaza
    const zoneTex = createZoneDecalTexture();
    zoneTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const zoneMat = new THREE.MeshStandardMaterial({
      map: zoneTex,
      transparent: true,
      opacity: 0.82,
      roughness: 1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(21.5, 21.5), zoneMat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(0, 0.018, -8.8);
    zone.receiveShadow = true;
    zone.renderOrder = 2;
    this.scene.add(zone);

    // staging strip in front of spawn
    const stripTex = createSpawnStripTexture();
    stripTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.42), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.02, 60.4);
    strip.receiveShadow = true;
    strip.renderOrder = 3;
    this.scene.add(strip);

    // deterministic seed for untouched rng helpers
    this._groundMat = gMat;
  }

  // =========================================================================
  // Static environment: ramps, perimeter, lamps, skyline, cranes, trees
  // =========================================================================

  _buildRamps() {
    const slopeLen = Math.hypot(RAMP_LEN, DECK_Y);
    const ang = Math.atan2(DECK_Y, RAMP_LEN);
    const thick = 0.32;
    const topMat = new THREE.MeshStandardMaterial({ map: createRampTexture(), roughness: 0.92, metalness: 0.03 });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x9fa4a8, roughness: 0.9, metalness: 0.03 });
    const abutMat = new THREE.MeshStandardMaterial({ color: 0xb7b3a8, roughness: 0.92, metalness: 0.02 });
    this.rampMats = { topMat, sideMat, abutMat };

    for (const b of BRIDGES) {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      const width = xMax - xMin;
      const cx = (xMin + xMax) / 2;
      const geo = new THREE.BoxGeometry(width, thick, slopeLen);
      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

      // south ramp: high at canal edge, low towards spawn (+Z)
      const sMesh = new THREE.Mesh(geo, mats);
      sMesh.position.set(
        cx,
        DECK_Y / 2 - (thick / 2) * Math.cos(ang),
        CANAL.zMax + RAMP_LEN / 2 - (thick / 2) * Math.sin(ang),
      );
      sMesh.rotation.x = ang;
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      this.scene.add(sMesh);

      // north ramp: low at -Z, high at canal edge
      const nMesh = new THREE.Mesh(geo, mats);
      nMesh.position.set(
        cx,
        DECK_Y / 2 - (thick / 2) * Math.cos(ang),
        CANAL.zMin - RAMP_LEN / 2 + (thick / 2) * Math.sin(ang),
      );
      nMesh.rotation.x = -ang;
      nMesh.castShadow = true;
      nMesh.receiveShadow = true;
      this.scene.add(nMesh);

      // abutments tucked under the high ends of the ramps
      for (const side of [-1, 1]) {
        const z = side > 0 ? CANAL.zMax + 0.42 : CANAL.zMin - 0.42;
        const abut = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 2.0, 0.84), abutMat);
        abut.position.set(cx, 0.98, z);
        abut.castShadow = true;
        abut.receiveShadow = true;
        this.scene.add(abut);
      }
    }
  }

  _buildStreetLamps() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.6, metalness: 0.45 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.4, emissive: 0xffedc2, emissiveIntensity: 0.7 });
    const poleGeo = new THREE.BoxGeometry(0.13, 4.7, 0.13);
    const armGeo = new THREE.BoxGeometry(0.95, 0.1, 0.1);
    const headGeo = new THREE.BoxGeometry(0.46, 0.14, 0.26);
    for (const b of BRIDGES) {
      const xMin = (b.cols[0] - 0.5) * CELL;
      const xMax = (b.cols[b.cols.length - 1] + 0.5) * CELL;
      for (const sx of [-1, 1]) {
        const x = sx < 0 ? xMin - 0.38 : xMax + 0.38;
        for (const z of [CANAL.zMax + 1.35, CANAL.zMin - 1.35]) {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.y = 2.35;
          pole.castShadow = true;
          g.add(pole);
          const dir = sx < 0 ? 1 : -1;
          const arm = new THREE.Mesh(armGeo, poleMat);
          arm.position.set(dir * 0.42, 4.62, 0);
          g.add(arm);
          const head = new THREE.Mesh(headGeo, lampMat);
          head.position.set(dir * 0.82, 4.56, 0);
          g.add(head);
          this.scene.add(g);
        }
      }
    }
  }

  _buildPerimeter() {
    const half = ARENA.wall;
    const len = half * 2;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.92, metalness: 0.02 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.85, metalness: 0.04 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf07b2f, roughness: 0.7, metalness: 0.05 });

    const bodyX = new THREE.BoxGeometry(len, 1.18, 0.55);
    const bodyZ = new THREE.BoxGeometry(0.55, 1.18, len);
    const capX = new THREE.BoxGeometry(len, 0.1, 0.65);
    const capZ = new THREE.BoxGeometry(0.65, 0.1, len);
    const tagX = new THREE.BoxGeometry(1.5, 0.2, 0.05);
    const tagZ = new THREE.BoxGeometry(0.05, 0.2, 1.5);

    const sides = [
      [0, half, true],
      [0, -half, true],
      [half, 0, false],
      [-half, 0, false],
    ];
    for (const [x, z, alongX] of sides) {
      const body = new THREE.Mesh(alongX ? bodyX : bodyZ, wallMat);
      body.position.set(x, 0.59, z);
      body.castShadow = true;
      body.receiveShadow = true;
      this.scene.add(body);

      const cap = new THREE.Mesh(alongX ? capX : capZ, stripeMat);
      cap.position.set(x, 1.23, z);
      cap.castShadow = true;
      this.scene.add(cap);

      if (alongX) {
        const inner = z > 0 ? half - 0.3 : -half + 0.3;
        for (let t = -half + 6; t <= half - 6; t += 12) {
          const tag = new THREE.Mesh(tagX, orangeMat);
          tag.position.set(t, 0.86, inner);
          this.scene.add(tag);
        }
      } else {
        const inner = x > 0 ? half - 0.3 : -half + 0.3;
        for (let t = -half + 6; t <= half - 6; t += 12) {
          const tag = new THREE.Mesh(tagZ, orangeMat);
          tag.position.set(inner, 0.86, t);
          this.scene.add(tag);
        }
      }
    }
  }

  _buildBackdrop() {
    const rand = mulberry32(55119);
    const winTex = createWindowTextures();
    const mats = winTex.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.0 }));
    const bx = new THREE.BoxGeometry(1, 1, 1);
    const addBuilding = (x, z, w, d, h, mat, rot) => {
      const m = new THREE.Mesh(bx, mat);
      m.position.set(x, h / 2 - 0.1, z);
      m.scale.set(w, h, d);
      m.rotation.y = rot;
      this.scene.add(m);
    };

    // near ring around the expanded yard
    const count = 72;
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 700) {
      guard++;
      const a = (placed / count) * Math.PI * 2 + (rand() - 0.5) * 0.09 + guard * 0.004;
      const r = 102 + rand() * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 24) continue; // keep the canal corridor open
      if (Math.hypot(x, z) < 98) continue;
      const w = 11 + rand() * 10;
      const d = 11 + rand() * 10;
      let h = 14 + rand() * 20 + (r - 98) * 0.16;
      if (z < -25) h += 14; // big skyline behind the towers
      if (placed % 5 === 0) h *= 1.45;
      addBuilding(x, z, w, d, h, mats[(rand() * mats.length) | 0], -a + Math.PI / 2 + (rand() - 0.5) * 0.35);
      placed++;
    }

    // far haze layer dissolving into the fog
    const hazeMat = new THREE.MeshLambertMaterial({ color: 0xa9c6e2, map: winTex[1] });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + rand() * 0.14;
      const r = 185 + rand() * 55;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 30) continue;
      const w = 20 + rand() * 22;
      const h = 34 + rand() * 48 + (z < -40 ? 22 : 0);
      addBuilding(x, z, w, w * (0.7 + rand() * 0.5), h, hazeMat, rand() * Math.PI);
    }
  }

  _buildCranes() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x535b63, roughness: 0.62, metalness: 0.35 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xf4b731, roughness: 0.55, metalness: 0.2 });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3e454c, transparent: true, opacity: 0.85 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff3b2a, emissiveIntensity: 1.6 });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const box = (parent, mat, w, h, d, x, y, z) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const addLine = (parent, a, b) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      parent.add(new THREE.Line(geo, lineMat));
    };

    const makeCrane = (x, z, rotY, jib, mastH) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      box(g, dark, 1.15, mastH, 1.15, 0, mastH / 2, 0);
      for (let y = 3; y < mastH; y += 4.2) box(g, dark, 1.55, 0.16, 1.55, 0, y, 0);
      box(g, dark, jib, 0.72, 0.78, jib / 2 - 2, mastH + 0.25, 0);
      box(g, dark, 7.5, 0.6, 0.68, -4.25, mastH + 0.2, 0);
      box(g, dark, 2.6, 2.1, 1.7, -6.4, mastH - 0.7, 0);
      box(g, accent, 2.1, 2.3, 2.2, 0.9, mastH - 1.65, 1.5);
      box(g, new THREE.MeshBasicMaterial({ color: 0x9ecdf2 }), 1.4, 0.85, 0.06, 0.9, mastH - 1.2, 2.63);
      box(g, dark, 0.42, 5.2, 0.42, 0, mastH + 2.8, 0);
      const apex = new THREE.Vector3(0, mastH + 5.3, 0);
      addLine(g, apex, new THREE.Vector3(jib - 2.2, mastH + 0.7, 0));
      addLine(g, apex, new THREE.Vector3(jib * 0.55 - 2, mastH + 0.7, 0));
      addLine(g, apex, new THREE.Vector3(-7.6, mastH + 0.5, 0));
      const tx = jib * 0.6;
      box(g, accent, 1.25, 0.85, 1.1, tx, mastH - 0.35, 0);
      addLine(g, new THREE.Vector3(tx, mastH - 0.7, 0), new THREE.Vector3(tx, mastH * 0.43, 0));
      box(g, dark, 0.8, 1.05, 0.8, tx, mastH * 0.43 - 0.5, 0);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), beaconMat);
      b.position.set(0, mastH + 5.55, 0);
      g.add(b);
      this.scene.add(g);
    };

    makeCrane(-86, -94, 0.5, 36, 42);
    makeCrane(90, -80, -0.55, 32, 38);
    makeCrane(74, 88, 2.35, 28, 34);
  }

  _buildPylons() {
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x4a5159, roughness: 0.6, metalness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.4, emissive: 0xffedc2, emissiveIntensity: 0.55 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x4a0909, emissive: 0xff3b2a, emissiveIntensity: 1.4 });
    const c = ARENA.wall + 0.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = new THREE.Group();
        g.position.set(sx * c, 0, sz * c);
        const mast = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.4, 0.28), mastMat);
        mast.position.y = 4.2;
        mast.castShadow = true;
        g.add(mast);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), mastMat);
        arm.position.set(-sx * 0.55, 8.2, -sz * 0.55);
        arm.rotation.y = Math.atan2(-sz, -sx) + Math.PI / 2;
        g.add(arm);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.36), lampMat);
        lamp.position.set(-sx * 1.15, 8.1, -sz * 1.15);
        lamp.rotation.y = Math.atan2(-sz, -sx) + Math.PI / 2;
        g.add(lamp);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), beaconMat);
        beacon.position.set(0, 8.56, 0);
        g.add(beacon);
        this.scene.add(g);
      }
    }
  }

  _buildTrees() {
    const rand = mulberry32(31337);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4c35, roughness: 0.92 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c9c4a, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x73b257, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4a8643, roughness: 0.9, flatShading: true }),
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.0, 7);
    const leafGeo = new THREE.IcosahedronGeometry(1, 1);

    const addTree = (x, z, s = 1) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      g.add(trunk);
      const mat = leafMats[(rand() * leafMats.length) | 0];
      const blobs = [
        [0, 4.3, 0, 2.3],
        [1.0, 3.5, 0.5, 1.55],
        [-0.9, 3.6, -0.55, 1.5],
      ];
      for (const [bx, by, bz, bs] of blobs) {
        const leaf = new THREE.Mesh(leafGeo, mat);
        leaf.position.set(bx * s, by * s, bz * s);
        leaf.scale.set(bs * s, bs * s * 0.9, bs * s);
        leaf.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        leaf.castShadow = true;
        g.add(leaf);
      }
      this.scene.add(g);
    };

    // tree-lined boulevards just outside the perimeter wall
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const r = ARENA.wall + 4.6 + rand() * 5.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 7.2) < 13) continue;
      addTree(x, z, 0.95 + rand() * 0.5);
    }
    // feature trees flanking the south plaza entrance
    addTree(37.2, 63.6, 1.25);
    addTree(-37.2, 64.0, 1.15);
    addTree(61.0, -28.0, 1.1);
    addTree(-61.0, -30.0, 1.1);
  }

  // =========================================================================
  // Barrels
  // =========================================================================

  _buildBarrelTemplates() {
    this.barrelGeo = {
      body: new THREE.CylinderGeometry(BARREL.radius, BARREL.radius, 1.06, 22),
      band: new THREE.CylinderGeometry(BARREL.radius + 0.008, BARREL.radius + 0.008, 0.2, 22, 1, true),
      rib: new THREE.TorusGeometry(BARREL.radius + 0.012, 0.028, 8, 26),
      lid: new THREE.CylinderGeometry(BARREL.radius - 0.03, BARREL.radius - 0.03, 0.06, 22),
      rim: new THREE.TorusGeometry(BARREL.radius - 0.02, 0.035, 8, 26),
      beacon: new THREE.SphereGeometry(0.085, 12, 10),
    };
    this.barrelMats = {
      body: new THREE.MeshStandardMaterial({ color: 0xd33020, roughness: 0.46, metalness: 0.2, emissive: 0x2a0400, emissiveIntensity: 0.3 }),
      band: new THREE.MeshStandardMaterial({ map: createHazardBandTexture(), roughness: 0.6, metalness: 0.08 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x34383d, roughness: 0.44, metalness: 0.5 }),
      lid: new THREE.MeshStandardMaterial({ color: 0x9a1e14, roughness: 0.52, metalness: 0.25 }),
      beacon: new THREE.MeshStandardMaterial({ color: 0x4a0600, emissive: 0xff3b12, emissiveIntensity: 1.8 }),
    };
  }

  _makeBarrel(x, zLocal) {
    const ctx = this._chunkCtx;
    const baseZ = ctx ? ctx.baseZ : 0;
    const z = zLocal + baseZ;
    const y = this.groundHeightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = this.rand() * Math.PI * 2;
    g.scale.setScalar(1.14);

    const body = new THREE.Mesh(this.barrelGeo.body, this.barrelMats.body);
    body.position.y = 0.56;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const band = new THREE.Mesh(this.barrelGeo.band, this.barrelMats.band);
    band.position.y = 0.62;
    g.add(band);
    for (const yy of [0.14, 1.03]) {
      const rib = new THREE.Mesh(this.barrelGeo.rib, this.barrelMats.metal);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = yy;
      rib.castShadow = true;
      g.add(rib);
    }
    const lid = new THREE.Mesh(this.barrelGeo.lid, this.barrelMats.lid);
    lid.position.y = 1.1;
    g.add(lid);
    const rim = new THREE.Mesh(this.barrelGeo.rim, this.barrelMats.metal);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.115;
    g.add(rim);
    const beacon = new THREE.Mesh(this.barrelGeo.beacon, this.barrelMats.beacon);
    beacon.position.set(0.17, 1.17, 0.09);
    g.add(beacon);

    this.dynamicGroup.add(g);
    return {
      group: g,
      x,
      z,
      y,
      baseY: y,
      chunk: ctx ? ctx.index : 0,
      hp: BARREL.hp,
      armed: false,
      fuse: 0,
      fuseTotal: 0,
      dead: false,
      phase: this.rand() * Math.PI * 2,
    };
  }

  // =========================================================================
  // Destructible layout
  // =========================================================================

  _add(c, iy, izLocal, type, site, opts = {}) {
    const ctx = this._chunkCtx;
    if (!ctx) return null;
    const iz = izLocal + ctx.offset;
    const key = keyOf(c, iy, iz);
    if (this.blocks.has(key)) return null;
    const def = BLOCK_TYPES[type];
    const mats = this.materials[type];
    const mesh = new THREE.Mesh(this.blockGeo, mats.baseFaces);
    mesh.scale.setScalar(this.blockScale);
    mesh.position.set(c * CELL, iy * CELL + HALF, iz * CELL);
    mesh.castShadow = type !== 'glass';
    mesh.receiveShadow = true;
    this.dynamicGroup.add(mesh);
    const capacity = opts.capacity ?? def.capacity;
    const b = {
      key,
      c,
      iy,
      iz,
      type,
      site,
      chunk: ctx.index,
      hp: def.hp,
      maxHp: def.hp,
      damaged: false,
      mesh,
      score: def.score,
      capacity,
      baseCapacity: capacity,
      weight: 1,
    };
    this.blocks.set(key, b);
    ctx.blockKeys.add(key);
    return b;
  }

  _attachRoadDecals(block, bridge) {
    const mesh = block.mesh;
    const makePlane = (w, h, mat) => {
      const geo = new THREE.PlaneGeometry(w, h);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 2;
      mesh.add(m);
      return m;
    };
    const col = block.c;
    if (col === bridge.cols[1]) {
      for (const dz of [-0.24, 0.24]) {
        const dash = makePlane(0.036, 0.28, this.markerYellow);
        dash.position.set(0, 0.5035, dz);
      }
    } else if (col === bridge.cols[0]) {
      const line = makePlane(0.04, 0.94, this.markerWhite);
      line.position.set(-0.44, 0.5035, 0);
    } else if (col === bridge.cols[2]) {
      const line = makePlane(0.04, 0.94, this.markerWhite);
      line.position.set(0.44, 0.5035, 0);
    }
  }

  _buildStructures(chunkIndex = 0) {
    const add = (c, iy, iz, type, site, opts) => this._add(c, iy, iz, type, site, opts);
    const isFinal = chunkIndex === NUM_CHUNKS - 1;

    // ---------------------------------------------------------------------
    // FIVE BRIDGES: 3-wide deck over canal cells iz 2..4, single row of piers
    // under the centre row. Each block is weak under load (capacity 4.2), so
    // knocking out a pier or enough deck blocks drops the whole span.
    // ---------------------------------------------------------------------
    for (const bridge of BRIDGES) {
      for (let iz = 2; iz <= 4; iz++) {
        for (const col of bridge.cols) {
          const b = add(col, 0, iz, bridge.deck, bridge.name, { capacity: 4.2 });
          if (b && bridge.road) this._attachRoadDecals(b, bridge);
        }
      }
      for (const col of bridge.cols) add(col, -1, 3, bridge.pier, bridge.name, { capacity: 4.2 });
    }

    // =====================================================================
    // NORTH DISTRICT
    // =====================================================================

    // --- MERIDIAN TOWER: 4x4, 12 storeys + roof + crown + spire (43.2 m) ---
    const tower = SITES.tower;
    const tCols = [-2, -1, 0, 1];
    const tRow = [-12, -11, -10, -9];
    for (let iy = 0; iy <= 11; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = tCols[ci];
          const iz = tRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 11 || iy % 3 === 0) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, tower);
        }
      }
    }
    for (const c of tCols) for (const iz of tRow) add(c, 12, iz, 'concrete', tower);
    for (let iy = 13; iy <= 15; iy++) {
      for (const c of [-1, 0]) for (const iz of [-11, -10]) add(c, iy, iz, iy === 13 ? 'concrete' : iy === 14 ? 'glass' : 'steel', tower);
    }
    add(0, 16, -10, 'steel', tower);
    add(0, 17, -10, 'steel', tower);

    // --- ATLAS BANK: 3x3, 11 storeys + roof + spire (36 m) ----------------
    const bank = SITES.bank;
    const bCols = [8, 9, 10];
    const bRow = [-12, -11, -10];
    for (let iy = 0; iy <= 10; iy++) {
      for (let ci = 0; ci < 3; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 2 && ri !== 0 && ri !== 2) continue;
          const c = bCols[ci];
          const iz = bRow[ri];
          const corner = (ci === 0 || ci === 2) && (ri === 0 || ri === 2);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 10 || iy === 4 || iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, bank);
        }
      }
    }
    for (const c of bCols) for (const iz of bRow) add(c, 11, iz, 'concrete', bank);
    for (let iy = 12; iy <= 14; iy++) add(9, iy, -11, iy === 12 ? 'concrete' : 'steel', bank);

    // --- GRAPHITE HOTEL: 4x3, 9 storeys + roof + penthouse (28.8 m) --------
    const hotel = SITES.hotel;
    const hCols = [-12, -11, -10, -9];
    const hRow = [-11, -10, -9];
    for (let iy = 0; iy <= 8; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          const c = hCols[ci];
          const iz = hRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 2);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'brick';
          add(c, iy, iz, type, hotel);
        }
      }
    }
    for (const c of hCols) for (const iz of hRow) add(c, 9, iz, 'concrete', hotel);
    for (const c of [-11, -10]) for (const iz of [-10, -9]) add(c, 10, iz, 'brick', hotel);
    add(-11, 11, -10, 'metal', hotel);
    add(-10, 11, -10, 'metal', hotel);

    // --- PLAZA KIOSK: 2x2, 3 storeys --------------------------------------
    const kiosk = SITES.kiosk;
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 0, iz, 'concrete', kiosk);
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 1, iz, 'brick', kiosk);
    for (const c of [4, 5]) for (const iz of [-6, -5]) add(c, 2, iz, 'concrete', kiosk);

    if (isFinal) {
      // Final chunk: the mega tower plot is replaced by the barricaded extraction compound
      this._buildTargetFortress(add);
    } else {
    // --- THE CITADEL: 4x4 mega tower, 20 levels tall (48 m) ---------------
    const citadel = SITES.citadel;
    const ciCols = [-2, -1, 0, 1];
    const ciRow = [-25, -24, -23, -22];
    for (let iy = 0; iy <= 13; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = ciCols[ci];
          const iz = ciRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 2) type = 'concrete';
          else if (iy === 13 || iy === 4 || iy === 8 || iy === 12) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, citadel);
        }
      }
    }
    for (const c of ciCols) for (const iz of ciRow) add(c, 14, iz, 'concrete', citadel);
    for (let iy = 15; iy <= 17; iy++) {
      for (const c of [-1, 0]) for (const iz of [-24, -23]) add(c, iy, iz, iy === 15 ? 'concrete' : iy === 16 ? 'glass' : 'steel', citadel);
    }
    add(0, 18, -23, 'steel', citadel);
    add(0, 19, -23, 'steel', citadel);
    }

    // --- NORTHSTAR TOWER: 4x4, 10 storeys + crown + spire (36 m) ----------
    const northstar = SITES.northstar;
    const nCols = [-22, -21, -20, -19];
    const nRow = [-24, -23, -22, -21];
    for (let iy = 0; iy <= 9; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = nCols[ci];
          const iz = nRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 4 || iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, northstar);
        }
      }
    }
    for (const c of nCols) for (const iz of nRow) add(c, 10, iz, 'concrete', northstar);
    for (const c of [-21, -20]) for (const iz of [-23, -22]) add(c, 11, iz, 'concrete', northstar);
    for (const c of [-21, -20]) for (const iz of [-23, -22]) add(c, 12, iz, 'glass', northstar);
    add(-21, 13, -23, 'steel', northstar);
    add(-21, 14, -23, 'steel', northstar);

    // --- HARBOR EXCHANGE: 4x4, 9 storeys + roof + crown + tank (31.2 m) ---
    const exchange = SITES.exchange;
    const eCols = [19, 20, 21, 22];
    const eRow = [-24, -23, -22, -21];
    for (let iy = 0; iy <= 8; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = eCols[ci];
          const iz = eRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 8) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 2 || iy === 3 || iy === 6 || iy === 7) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, exchange);
        }
      }
    }
    for (const c of eCols) for (const iz of eRow) add(c, 9, iz, 'concrete', exchange);
    for (const c of [20, 21]) for (const iz of [-23, -22]) add(c, 10, iz, 'brick', exchange);
    for (const c of [20, 21]) for (const iz of [-23, -22]) add(c, 11, iz, 'steel', exchange);
    add(20, 12, -23, 'metal', exchange);

    // --- FOUNDRY LOFTS: 3x4, 6 storeys + roof + tanks (19.2 m) ------------
    const lofts = SITES.lofts;
    for (let iy = 0; iy <= 5; iy++) {
      for (let c = -17; c <= -15; c++) {
        for (let iz = -20; iz <= -17; iz++) {
          const edge = c === -17 || c === -15 || iz === -20 || iz === -17;
          if (!edge) continue;
          const corner = (c === -17 || c === -15) && (iz === -20 || iz === -17);
          let type;
          if (iy <= 1 || iy === 5) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 3) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, lofts);
        }
      }
    }
    for (let c = -17; c <= -15; c++) for (let iz = -20; iz <= -17; iz++) add(c, 6, iz, 'concrete', lofts);
    add(-16, 7, -19, 'metal', lofts);
    add(-16, 7, -18, 'metal', lofts);

    // --- DOCK HOUSE: 3x3, 7 storeys + roof + crown (24 m) -----------------
    const dockhouse = SITES.dockhouse;
    for (let iy = 0; iy <= 6; iy++) {
      for (let c = 14; c <= 16; c++) {
        for (let iz = -20; iz <= -18; iz++) {
          const edge = c === 14 || c === 16 || iz === -20 || iz === -18;
          if (!edge) continue;
          const corner = (c === 14 || c === 16) && (iz === -20 || iz === -18);
          let type;
          if (iy <= 1 || iy === 6) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, dockhouse);
        }
      }
    }
    for (let c = 14; c <= 16; c++) for (let iz = -20; iz <= -18; iz++) add(c, 7, iz, 'concrete', dockhouse);
    add(15, 8, -19, 'steel', dockhouse);
    add(15, 9, -19, 'metal', dockhouse);

    // --- CANAL KIOSK & HARBOR KIOSK ---------------------------------------
    const canalKiosk = 'CANAL KIOSK';
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 0, iz, 'concrete', canalKiosk);
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 1, iz, 'wood', canalKiosk);
    for (const c of [-16, -15]) for (const iz of [-7, -6]) add(c, 2, iz, 'concrete', canalKiosk);

    const harborKiosk = 'HARBOR KIOSK';
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 0, iz, 'concrete', harborKiosk);
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 1, iz, 'brick', harborKiosk);
    for (const c of [13, 14]) for (const iz of [-7, -6]) add(c, 2, iz, 'concrete', harborKiosk);

    // =====================================================================
    // SOUTH DISTRICT (spawn side)
    // =====================================================================

    // --- HARBOR HOUSE: 4x4, 8 storeys + roof + crown + tank (28.8 m) ------
    const harborHouse = SITES.harborHouse;
    const hhCols = [-18, -17, -16, -15];
    const hhRow = [15, 16, 17, 18];
    for (let iy = 0; iy <= 7; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = hhCols[ci];
          const iz = hhRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1 || iy === 7) type = 'concrete';
          else if (corner) type = 'concrete';
          else if (iy === 2 || iy === 4 || iy === 6) type = 'glass';
          else type = 'brick';
          add(c, iy, iz, type, harborHouse);
        }
      }
    }
    for (const c of hhCols) for (const iz of hhRow) add(c, 8, iz, 'concrete', harborHouse);
    for (const c of [-17, -16]) for (const iz of [16, 17]) add(c, 9, iz, 'glass', harborHouse);
    for (const c of [-17, -16]) for (const iz of [16, 17]) add(c, 10, iz, 'steel', harborHouse);
    add(-17, 11, 16, 'metal', harborHouse);

    // --- EASTGATE TOWER: 3x3, 10 storeys + roof + spire (33.6 m) ----------
    const eastgate = SITES.eastgate;
    for (let iy = 0; iy <= 9; iy++) {
      for (let c = 15; c <= 17; c++) {
        for (let iz = 14; iz <= 16; iz++) {
          const edge = c === 15 || c === 17 || iz === 14 || iz === 16;
          if (!edge) continue;
          const corner = (c === 15 || c === 17) && (iz === 14 || iz === 16);
          let type;
          if (iy <= 1) type = 'concrete';
          else if (iy === 9 || iy === 4 || iy === 7) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'glass';
          add(c, iy, iz, type, eastgate);
        }
      }
    }
    for (let c = 15; c <= 17; c++) for (let iz = 14; iz <= 16; iz++) add(c, 10, iz, 'concrete', eastgate);
    for (let iy = 11; iy <= 13; iy++) add(16, iy, 15, iy === 11 ? 'concrete' : 'steel', eastgate);

    // --- BRICKYARD LOFTS: 4x4, 7 storeys + roof + crown + tank (24 m) -----
    const brickyard = SITES.brickyard;
    const byCols = [-23, -22, -21, -20];
    const byRow = [16, 17, 18, 19];
    for (let iy = 0; iy <= 6; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 4; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 3) continue;
          const c = byCols[ci];
          const iz = byRow[ri];
          const corner = (ci === 0 || ci === 3) && (ri === 0 || ri === 3);
          let type;
          if (iy <= 1 || iy === 6) type = 'concrete';
          else if (corner) type = 'concrete';
          else type = 'brick';
          add(c, iy, iz, type, brickyard);
        }
      }
    }
    for (const c of byCols) for (const iz of byRow) add(c, 7, iz, 'concrete', brickyard);
    for (const c of [-22, -21]) for (const iz of [17, 18]) add(c, 8, iz, 'brick', brickyard);
    add(-22, 9, 17, 'metal', brickyard);

    // --- PARKING GARAGE: 4x3, 3 open decks + roof (9.6 m) -----------------
    const garage = SITES.garage;
    const gCols = [10, 11, 12, 13];
    const gRow = [21, 22, 23];
    for (let iy = 0; iy <= 2; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          add(gCols[ci], iy, gRow[ri], iy === 1 ? 'metal' : 'concrete', garage);
        }
      }
    }
    for (const c of gCols) for (const iz of gRow) add(c, 3, iz, 'concrete', garage);

    // --- WEST DEPOT: 4x3, 3 decks + roof (9.6 m) --------------------------
    const westDepot = SITES.westDepot;
    const wdCols = [-13, -12, -11, -10];
    const wdRow = [21, 22, 23];
    for (let iy = 0; iy <= 2; iy++) {
      for (let ci = 0; ci < 4; ci++) {
        for (let ri = 0; ri < 3; ri++) {
          if (ci !== 0 && ci !== 3 && ri !== 0 && ri !== 2) continue;
          add(wdCols[ci], iy, wdRow[ri], iy === 0 ? 'concrete' : iy === 1 ? 'brick' : 'steel', westDepot);
        }
      }
    }
    for (const c of wdCols) for (const iz of wdRow) add(c, 3, iz, 'metal', westDepot);

    // --- WEST MARKET: 3x2 solid low block (7.2 m) -------------------------
    const westMarket = SITES.westMarket;
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 0, iz, 'brick', westMarket);
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 1, iz, 'wood', westMarket);
    for (const c of [-9, -8, -7]) for (const iz of [24, 25]) add(c, 2, iz, 'metal', westMarket);

    // --- EAST GARAGE: 3x2 solid low block (7.2 m) -------------------------
    const eastGarage = SITES.eastGarage;
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 0, iz, 'concrete', eastGarage);
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 1, iz, 'metal', eastGarage);
    for (const c of [7, 8, 9]) for (const iz of [24, 25]) add(c, 2, iz, 'concrete', eastGarage);

    // --- SITE OFFICE: 2x2, 3 storeys (7.2 m) ------------------------------
    const office = SITES.office;
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 0, iz, 'concrete', office);
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 1, iz, 'brick', office);
    for (const c of [-5, -4]) for (const iz of [19, 20]) add(c, 2, iz, 'concrete', office);

    // --- STEELWORKS: 4x3, 2 storeys + roof (7.2 m) ------------------------
    const steelworks = SITES.steelworks;
    for (let iy = 0; iy <= 1; iy++) {
      for (let c = 20; c <= 23; c++) {
        for (let iz = 20; iz <= 22; iz++) {
          const edge = c === 20 || c === 23 || iz === 20 || iz === 22;
          if (!edge) continue;
          add(c, iy, iz, iy === 1 ? 'metal' : 'steel', steelworks);
        }
      }
    }
    for (let c = 20; c <= 23; c++) for (let iz = 20; iz <= 22; iz++) add(c, 2, iz, 'steel', steelworks);

    // --- CRATE STACKS -----------------------------------------------------
    const crates = SITES.crates;
    for (const c of [-8, -7]) for (const iz of [16, 17]) add(c, 0, iz, 'wood', crates);
    for (const c of [-8, -7]) add(c, 1, 16, 'wood', crates);
    for (const c of [4, 5]) for (const iz of [15, 16]) add(c, 0, iz, 'wood', crates);
    for (const c of [4, 5]) add(c, 1, 15, 'wood', crates);
    for (const c of [-12, -11]) for (const iz of [25, 26]) add(c, 0, iz, 'wood', crates);
    add(-12, 1, 25, 'wood', crates);
    for (const c of [10, 11]) for (const iz of [25, 26]) add(c, 0, iz, 'wood', crates);
    for (const c of [10, 11]) add(c, 1, 25, 'wood', crates);

    // --- BARRICADES -------------------------------------------------------
    const barricade = SITES.barricade;
    for (const c of [-5, -4, -3]) add(c, 0, 13, 'concrete', barricade);
    add(-4, 1, 13, 'concrete', barricade);
    for (const c of [3, 4, 5]) add(c, 0, 13, 'concrete', barricade);
    add(4, 1, 13, 'concrete', barricade);
    for (const c of [-5, -4, -3]) add(c, 0, 23, 'concrete', barricade);
    add(-4, 1, 23, 'concrete', barricade);
    for (const c of [3, 4, 5]) add(c, 0, 24, 'concrete', barricade);
    add(4, 1, 24, 'concrete', barricade);

    // --- per-district road obstacles so each chunk plays a little differently
    if (chunkIndex === 1) {
      for (const c of [-1, 0, 1]) add(c, 0, 18, 'concrete', 'CHECKPOINT', { capacity: 30 });
      add(0, 1, 18, 'metal', 'CHECKPOINT', { capacity: 30 });
    } else if (chunkIndex === 2) {
      const haul = 'ROAD HAUL';
      for (const c of [-1, 0, 1]) add(c, 0, 17, 'wood', haul);
      add(-1, 1, 17, 'wood', haul);
      add(1, 1, 17, 'steel', haul);
    } else if (chunkIndex === 3) {
      for (const c of [-2, -1, 0, 1, 2]) add(c, 0, 19, 'concrete', 'CHECKPOINT', { capacity: 30 });
      for (const c of [-1, 0, 1]) add(c, 1, 19, 'steel', 'CHECKPOINT', { capacity: 30 });
    }
  }

  _buildBarrels() {
    const ctx = this._chunkCtx;
    // All drums sit on static ground/plaza level so they never float when a
    // bridge or building above them comes down.
    const spots = [
      // south plaza
      [-5.4, 23.8], [5.3, 22.6], [-11.2, 24.2], [11.4, 26.4],
      [-11.4, 35.0], [-21.4, 31.0], [18.4, 36.2], [-34.4, 31.2],
      [-23.2, 45.6], [20.6, 48.0], [-14.8, 51.2], [3.2, 52.0], [-3.1, 56.2],
      // north side
      [-7.6, -19.1], [5.1, -19.1], [16.2, -21.0], [-18.9, -19.2],
      [-41.4, -21.4], [37.6, -20.2], [-41.8, -35.8], [38.8, -38.2],
      [-7.6, -50.0], [6.4, -50.0],
    ];
    for (const [x, z] of spots) {
      const barrel = this._makeBarrel(x, z);
      this.barrels.push(barrel);
      if (ctx) ctx.barrels.push(barrel);
    }
  }

  // =========================================================================
  // Lifecycle
  // =========================================================================

  reset(spawnZ = 63.2) {
    for (const k of [...this.chunks.keys()]) this._unloadChunk(k);
    this.dynamicGroup.clear();
    this.fallingGroup.clear();
    this.blocks.clear();
    this.barrels.length = 0;
    this.falling.length = 0;
    this.rand = mulberry32(2025);
    this.time = 0;
    this._fxBudget = 3;
    this._chunkCtx = null;
    this.destroyedTotal = 0;
    this.totalBlocks = 0;
    this.target.reached = false;
    this.targetBeacon = null;
    if (this.cars) this.cars.reset();
    this.updateChunks(spawnZ);
  }

  // =========================================================================
  // Chunk streaming
  // =========================================================================

  _loadChunk(k) {
    if (this.chunks.has(k) || k < 0 || k >= NUM_CHUNKS) return;
    const baseZ = -k * CHUNK_LEN;
    const staticGroup = new THREE.Group();
    staticGroup.name = `chunk-${k}`;
    staticGroup.position.z = baseZ;
    this.scene.add(staticGroup);
    const chunk = {
      index: k,
      baseZ,
      offset: -k * CHUNK_CELLS,
      staticGroup,
      blockKeys: new Set(),
      barrels: [],
    };
    this.chunks.set(k, chunk);
    this._chunkCtx = chunk;
    this._buildChunkStatic(k, staticGroup);
    this._buildStructures(k);
    this._buildBarrels();
    this.totalBlocks += chunk.blockKeys.size;
    if (this.cars) this.cars.spawnChunk(k, baseZ);
    this._chunkCtx = null;
  }

  _unloadChunk(k) {
    const chunk = this.chunks.get(k);
    if (!chunk) return;
    for (const key of chunk.blockKeys) {
      const b = this.blocks.get(key);
      if (!b) continue;
      this.dynamicGroup.remove(b.mesh);
      this.blocks.delete(key);
    }
    for (const barrel of chunk.barrels) {
      this.dynamicGroup.remove(barrel.group);
      const i = this.barrels.indexOf(barrel);
      if (i >= 0) this.barrels.splice(i, 1);
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      if (this.falling[i].chunk === k) {
        this.dynamicGroup.remove(this.falling[i].mesh);
        this.falling.splice(i, 1);
      }
    }
    if (this.cars) this.cars.removeChunk(k);
    if (this.targetBeacon && this.targetBeacon.group === chunk.staticGroup) this.targetBeacon = null;
    this.scene.remove(chunk.staticGroup);
    this.chunks.delete(k);
  }

  /** Load chunks near the player (current + at most one neighbour). */
  updateChunks(playerZ) {
    // < one chunk length guarantees at most two chunks are resident at once
    const threshold = CHUNK_LEN * 0.94;
    const guess = Math.round(-playerZ / CHUNK_LEN);
    const keep = new Set();
    for (let k = Math.max(0, guess - 1); k <= Math.min(NUM_CHUNKS - 1, guess + 1); k++) {
      const centerZ = -k * CHUNK_LEN;
      if (Math.abs(playerZ - centerZ) <= threshold) keep.add(k);
    }
    // Always keep at least the nearest chunk
    keep.add(Math.max(0, Math.min(NUM_CHUNKS - 1, guess)));
    for (const k of keep) {
      if (!this.chunks.has(k)) this._loadChunk(k);
    }
    for (const k of [...this.chunks.keys()]) {
      if (!keep.has(k)) this._unloadChunk(k);
    }
    this.loadedChunkRange = {
      minZ: Math.min(...[...keep].map((k) => -k * CHUNK_LEN - CHUNK_LEN / 2)),
      maxZ: Math.max(...[...keep].map((k) => -k * CHUNK_LEN + CHUNK_LEN / 2)),
    };
  }

  get destroyedCount() {
    return this.destroyedTotal;
  }

  get progress() {
    if (this.totalBlocks === 0) return 0;
    return Math.min(1, this.destroyedTotal / this.totalBlocks);
  }

  // =========================================================================
  // Projectile queries
  // =========================================================================

  sphereHit(pos, radius = 0.08) {
    const c0 = Math.round(pos.x / CELL);
    const iy0 = Math.floor(pos.y / CELL);
    const iz0 = Math.round(pos.z / CELL);
    const r2 = radius * radius;
    for (let dc = -1; dc <= 1; dc++) {
      for (let di = -1; di <= 1; di++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = this.blocks.get(keyOf(c0 + dc, iy0 + di, iz0 + dz));
          if (!b) continue;
          const dx = pos.x - b.mesh.position.x;
          const dy = pos.y - b.mesh.position.y;
          const dz2 = pos.z - b.mesh.position.z;
          const cx = Math.max(Math.abs(dx) - HALF, 0);
          const cy = Math.max(Math.abs(dy) - HALF, 0);
          const cz = Math.max(Math.abs(dz2) - HALF, 0);
          if (cx * cx + cy * cy + cz * cz <= r2) return b;
        }
      }
    }
    return null;
  }

  carHit(pos, radius = 0.1) {
    return this.cars.carHit(pos, radius);
  }

  barrelHit(pos, radius = 0.08) {
    const rr = BARREL.radius * 1.14 + radius;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (pos.y > b.y + BARREL.height + 0.12 || pos.y < b.y - 0.05) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (dx * dx + dz * dz <= rr * rr) return b;
    }
    return null;
  }

  pushOutOfBarrels(pos, radius, height = 1.74) {
    let pushed = false;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (pos.y > b.y + BARREL.height - 0.05 || pos.y + height < b.y + 0.05) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const minDist = radius + BARREL.radius * 1.1;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minDist * minDist) continue;
      const d = Math.sqrt(d2) || 0.0001;
      pos.x = b.x + (dx / d) * minDist;
      pos.z = b.z + (dz / d) * minDist;
      pushed = true;
    }
    return pushed;
  }

  /** Direct grid lookup for hitscan rays (assumes pos is inside a grid cell). */
  blockAtPoint(pos) {
    const c = Math.round(pos.x / CELL);
    const iy = Math.floor(pos.y / CELL);
    const iz = Math.round(pos.z / CELL);
    return this.blocks.get(keyOf(c, iy, iz)) || null;
  }

  /** Nailer bullets: chip a block, with a chance to trigger a collapse. */
  applyBulletDamage(block, amount, hitPoint, dir) {
    const existing = this.blocks.get(block.key);
    if (!existing) return null;
    const res = { destroyed: false, removedCount: 0, destroyedCount: 0, collapsed: 0, baseScore: 0, sites: {} };
    const state = this._damageBlock(existing, amount);
    if (state === 'destroyed') {
      this.blocks.delete(existing.key);
      this.dynamicGroup.remove(existing.mesh);
      this.fx.debris.burstBlock(existing, dir.x, dir.z, 4, 0.45);
      const fallen = this._enforceIntegrity(hitPoint);
      res.destroyed = true;
      res.removedCount = 1 + fallen.length;
      res.destroyedCount = res.removedCount;
      res.collapsed = fallen.length;
      res.baseScore += existing.score;
      res.sites[existing.site] = (res.sites[existing.site] || 0) + 1;
      for (const f of fallen) {
        res.baseScore += f.score;
        res.sites[f.site] = (res.sites[f.site] || 0) + 1;
      }
      if (fallen.length >= 2) this.audio.collapse(fallen.length);
      else this.audio.breakBlock(0.25);
      this.destroyedTotal += res.destroyedCount;
    } else {
      this.fx.impactSparks(hitPoint, '#d8d2c6', 0.7);
    }
    return res;
  }

  /** Nailer bullets: damage a fuel drum and arm it if it pops. */
  damageBarrel(barrel, amount) {
    if (!barrel || barrel.dead || barrel.armed) return { hit: false, armed: false };
    barrel.hp -= amount;
    this.fx.impactSparks(new THREE.Vector3(barrel.x, barrel.y + 0.7, barrel.z), '#ffd28a', 0.8);
    if (barrel.hp <= 0) {
      const fuse = BARREL.fuseMin + this.rand() * (BARREL.fuseMax - BARREL.fuseMin);
      const armed = this.armBarrel(barrel, fuse);
      return { hit: true, armed };
    }
    return { hit: true, armed: false };
  }

  // =========================================================================
  // Structural integrity: layer-by-layer load flow
  // =========================================================================

  _capacityOf(b) {
    const ratio = Math.max(0, Math.min(1, b.hp / b.maxHp));
    return b.baseCapacity * (0.55 + 0.45 * ratio);
  }

  _isGrounded(b) {
    const gh = this.groundHeightAt(b.c * CELL, b.iz * CELL);
    return b.iy * CELL <= gh + 0.03;
  }

  /**
   * Evaluate the load-carrying structure one horizontal layer at a time.
   * Every block weighs 1 unit. Within a floor, loads are pooled across
   * horizontally connected blocks ("runs") and split evenly across the
   * supports of that run (blocks resting on a grounded block or the ground).
   * Supports that exceed their effective capacity fail, and any run without
   * supports collapses. Returns the Set of block keys that fail this pass.
   */
  _evaluateFailures() {
    const blocks = this.blocks;
    const failed = new Set();
    if (blocks.size === 0) return failed;

    const levels = new Map();
    let maxIy = -Infinity;
    let minIy = Infinity;
    for (const b of blocks.values()) {
      let arr = levels.get(b.iy);
      if (!arr) {
        arr = [];
        levels.set(b.iy, arr);
      }
      arr.push(b);
      if (b.iy > maxIy) maxIy = b.iy;
      if (b.iy < minIy) minIy = b.iy;
    }

    const incoming = new Map();
    const seen = new Set();

    for (let iy = maxIy; iy >= minIy; iy--) {
      const list = levels.get(iy);
      if (!list) continue;
      for (const start of list) {
        if (seen.has(start.key)) continue;
        // gather a horizontal run (4-connected, same level)
        const run = [];
        const stack = [start];
        seen.add(start.key);
        while (stack.length > 0) {
          const b = stack.pop();
          run.push(b);
          const neighbors = [
            blocks.get(keyOf(b.c + 1, iy, b.iz)),
            blocks.get(keyOf(b.c - 1, iy, b.iz)),
            blocks.get(keyOf(b.c, iy, b.iz + 1)),
            blocks.get(keyOf(b.c, iy, b.iz - 1)),
          ];
          for (let n = 0; n < 4; n++) {
            const nb = neighbors[n];
            if (nb && !seen.has(nb.key)) {
              seen.add(nb.key);
              stack.push(nb);
            }
          }
        }

        let total = 0;
        const supports = [];
        for (const b of run) {
          total += b.weight + (incoming.get(b.key) || 0);
          const below = blocks.get(keyOf(b.c, iy - 1, b.iz));
          if (below || this._isGrounded(b)) supports.push(b);
        }

        if (supports.length === 0) {
          // nothing beneath this run → whole run drops
          for (const b of run) failed.add(b.key);
          continue;
        }

        const share = total / supports.length;
        for (const b of supports) {
          if (share > this._capacityOf(b) + 1e-6) {
            failed.add(b.key);
            continue;
          }
          const below = blocks.get(keyOf(b.c, iy - 1, b.iz));
          if (below) incoming.set(below.key, (incoming.get(below.key) || 0) + share);
        }
      }
    }
    return failed;
  }

  /** Debug helper: keys that would fail if the structure were re-evaluated now. */
  integrityCheck() {
    return [...this._evaluateFailures()];
  }

  /**
   * Remove all failed blocks, turning them into delayed rigid bodies. Runs
   * repeatedly so a base failure cascades floor-by-floor up a tower.
   */
  _enforceIntegrity(origin) {
    const collapsed = [];
    let iteration = 0;
    while (iteration < 90) {
      const failed = this._evaluateFailures();
      if (failed.size === 0) break;
      for (const key of failed) {
        const b = this.blocks.get(key);
        if (!b) continue;
        this.blocks.delete(key);
        collapsed.push({ block: b, iteration });
      }
      iteration++;
    }
    if (collapsed.length === 0) return [];

    for (const entry of collapsed) {
      const b = entry.block;
      this._spawnFallingBody(b, origin, entry.iteration);
    }
    return collapsed.map((c) => c.block);
  }

  _spawnFallingBody(b, origin, iteration) {
    const mesh = b.mesh;
    let dx = mesh.position.x - origin.x;
    let dz = mesh.position.z - origin.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const lateral = 0.25 + this.rand() * 0.85;
    const delay = Math.min(0.62, iteration * 0.05 + this.rand() * 0.035);
    this.falling.push({
      mesh,
      block: b,
      chunk: b.chunk,
      type: b.type,
      half: this.fallHalf,
      invI: 1.5 / (this.fallHalf * this.fallHalf),
      pos: mesh.position.clone(),
      quat: mesh.quaternion.clone(),
      vel: new THREE.Vector3(
        dx * lateral * (0.45 + this.rand() * 0.9),
        -0.35 - this.rand() * 0.6,
        dz * lateral * (0.45 + this.rand() * 0.9),
      ),
      angVel: new THREE.Vector3(
        (this.rand() - 0.5) * 2.2,
        (this.rand() - 0.5) * 1.6,
        (this.rand() - 0.5) * 2.2,
      ),
      delay,
      age: 0,
      hits: 0,
      restTime: 0,
      splashed: false,
      dead: false,
    });
  }

  // =========================================================================
  // Destruction
  // =========================================================================

  _damageBlock(block, amount) {
    block.hp -= amount;
    if (block.hp <= 0) return 'destroyed';
    if (block.hp < block.maxHp * 0.74 && !block.damaged) {
      block.damaged = true;
      block.mesh.material = this.materials[block.type].crackedFaces;
    }
    return 'damaged';
  }

  armBarrel(barrel, fuse) {
    if (barrel.dead || barrel.armed) return false;
    barrel.armed = true;
    barrel.fuse = fuse;
    barrel.fuseTotal = fuse;
    return true;
  }

  killBarrel(barrel) {
    if (barrel.dead) return;
    barrel.dead = true;
    barrel.armed = false;
    barrel.group.visible = false;
  }

  applyExplosion(pos, radius, damage, opts = {}) {
    const result = {
      removedCount: 0,
      destroyedCount: 0,
      collapsed: 0,
      baseScore: 0,
      sites: {},
      armed: 0,
      directHit: false,
      directDestroyed: false,
      carsHit: 0,
      carsArmed: 0,
      directCarHit: false,
      directCarDestroyed: false,
    };

    const doomed = [];
    const r2 = radius * radius;

    for (const b of this.blocks.values()) {
      const dx = Math.max(Math.abs(pos.x - b.mesh.position.x) - HALF, 0);
      const dy = Math.max(Math.abs(pos.y - b.mesh.position.y) - HALF, 0);
      const dz = Math.max(Math.abs(pos.z - b.mesh.position.z) - HALF, 0);
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2);
      let dmg = damage * Math.pow(1 - d / radius, 1.12);
      const isDirect = opts.directKey && b.key === opts.directKey;
      if (isDirect) {
        dmg += opts.directBonus ?? 0;
        result.directHit = true;
      }
      if (dmg < 1) continue;
      const state = this._damageBlock(b, dmg);
      if (state === 'destroyed') {
        doomed.push(b);
        if (isDirect) result.directDestroyed = true;
      }
    }

    for (const b of doomed) {
      this.blocks.delete(b.key);
      this.dynamicGroup.remove(b.mesh);
      let bx = b.mesh.position.x - pos.x;
      let bz = b.mesh.position.z - pos.z;
      const bl = Math.hypot(bx, bz) || 1;
      bx /= bl;
      bz /= bl;
      const chunks = b.type === 'wood' || b.type === 'brick' ? 5 : 4;
      this.fx.debris.burstBlock(b, bx, bz, chunks, 1.0);
      result.removedCount++;
      result.destroyedCount++;
      result.baseScore += b.score;
      result.sites[b.site] = (result.sites[b.site] || 0) + 1;
    }
    if (doomed.length > 0) {
      this.audio.breakBlock(0.2 + Math.min(0.16, doomed.length * 0.02));
    }

    // arm nearby barrels
    let newlyArmed = 0;
    const barrelRadius = radius * 0.97;
    for (const barrel of this.barrels) {
      if (barrel.dead || barrel.armed) continue;
      const dx = pos.x - barrel.x;
      const dy = Math.max(0, Math.abs(pos.y - (barrel.y + 0.64)) - 0.62);
      const dz = pos.z - barrel.z;
      if (dx * dx + dy * dy + dz * dz <= barrelRadius * barrelRadius) {
        const fuse = BARREL.fuseMin + this.rand() * (BARREL.fuseMax - BARREL.fuseMin);
        if (this.armBarrel(barrel, fuse)) newlyArmed++;
      }
    }
    result.armed = newlyArmed;

    // vehicles
    const carRes = this.cars.applyExplosion(pos, radius, damage, opts);
    result.carsHit = carRes.carsHit;
    result.carsArmed = carRes.carsArmed;
    result.directCarHit = carRes.directCarHit;
    result.directCarDestroyed = carRes.directCarDestroyed;

    // load-based collapse
    const fallen = this._enforceIntegrity(pos);
    if (fallen.length > 0) {
      result.collapsed = fallen.length;
      result.removedCount += fallen.length;
      result.destroyedCount += fallen.length;
      for (const b of fallen) {
        result.baseScore += b.score;
        result.sites[b.site] = (result.sites[b.site] || 0) + 1;
      }
      if (fallen.length >= 2) this.audio.collapse(fallen.length);
    }

    this.destroyedTotal += result.destroyedCount;
    return result;
  }

  // =========================================================================
  // Rigid-body falling blocks
  // =========================================================================

  _overlapsStatic(p, half) {
    const c0 = Math.round(p.x / CELL);
    const iy0 = Math.floor(p.y / CELL);
    const iz0 = Math.round(p.z / CELL);
    const lim = HALF + half - 0.06;
    for (let dc = -1; dc <= 1; dc++) {
      for (let di = -1; di <= 1; di++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = this.blocks.get(keyOf(c0 + dc, iy0 + di, iz0 + dz));
          if (!b) continue;
          if (
            Math.abs(p.x - b.mesh.position.x) < lim &&
            Math.abs(p.y - b.mesh.position.y) < lim &&
            Math.abs(p.z - b.mesh.position.z) < lim
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  _shatterFalling(f, point, strength) {
    f.dead = true;
    this.dynamicGroup.remove(f.mesh);
    if (this._fxBudget > 0) {
      this._fxBudget--;
      this.fx.collapseImpact(point, f.type);
      if (strength > 4) this.audio.breakBlock(0.22);
    }
  }

  _updateFalling(dt) {
    this._fxBudget = 3;
    let waterBudget = 1;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      if (f.dead) {
        this.falling.splice(i, 1);
        continue;
      }
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.age += dt;
      const steps = 2;
      const h = dt / steps;
      let contactAny = false;
      let maxImpact = 0;
      let splash = false;
      let contactPoint = null;

      for (let s = 0; s < steps && !f.dead; s++) {
        f.vel.y -= FALL_GRAVITY * h;
        f.vel.multiplyScalar(1 - 0.01 * h);
        f.pos.addScaledVector(f.vel, h);
        integrateQuat(f.quat, f.angVel, h);

        // shatter if it slams into a remaining static block
        if (f.vel.lengthSq() > 3 && this._overlapsStatic(f.pos, f.half * 0.78)) {
          this._shatterFalling(f, f.pos.clone(), 6);
          break;
        }

        let deepest = 0;
        let contacts = 0;
        const hh = f.half;
        // sample terrain once under the centre: avoids wedging on quay/ramp cliffs
        const gh = this.groundHeightAt(f.pos.x, f.pos.z);
        const overCanal = this.inCanal(f.pos.x, f.pos.z);
        for (let cx = -1; cx <= 1; cx += 2) {
          for (let cy = -1; cy <= 1; cy += 2) {
            for (let cz = -1; cz <= 1; cz += 2) {
              _v1.set(cx * hh, cy * hh, cz * hh).applyQuaternion(f.quat).add(f.pos);
              if (_v1.y >= gh) continue;
              contacts++;
              const pen = gh - _v1.y;
              if (pen > deepest) deepest = pen;
              if (!contactPoint) contactPoint = new THREE.Vector3(_v1.x, gh + 0.05, _v1.z);

              if (overCanal && !f.splashed && _v1.y < CANAL.water - 0.04) {
                f.splashed = true;
                splash = true;
              }

              // r = corner - center
              _v2.set(_v1.x - f.pos.x, _v1.y - f.pos.y, _v1.z - f.pos.z);
              // point velocity = v + w x r
              _v3.copy(f.angVel).cross(_v2).add(f.vel);
              if (_v3.y < 0) {
                const impact = -_v3.y;
                if (impact > maxImpact) maxImpact = impact;
                const e = impact > 2.5 ? 0.24 : 0.03;
                const denom = 1 + f.invI * (_v2.x * _v2.x + _v2.z * _v2.z);
                const j = (-(1 + e) * _v3.y) / denom;
                f.vel.y += j;
                f.angVel.x += -_v2.z * j * f.invI;
                f.angVel.z += _v2.x * j * f.invI;
              }
            }
          }
        }

        if (contacts > 0) {
          contactAny = true;
          f.pos.y += deepest * 0.78;
          const fr = 1 - Math.min(1, 2.0 * h);
          f.vel.x *= fr;
          f.vel.z *= fr;
          f.angVel.multiplyScalar(1 - Math.min(1, 1.4 * h));
          if (f.splashed) {
            f.vel.multiplyScalar(1 - Math.min(1, 2.6 * h));
            f.angVel.multiplyScalar(1 - Math.min(1, 2.2 * h));
          }
        }
      }

      if (f.dead) {
        this.falling.splice(i, 1);
        continue;
      }

      f.mesh.position.copy(f.pos);
      f.mesh.quaternion.copy(f.quat);

      if (splash && waterBudget > 0) {
        waterBudget--;
        this.fx.waterSplash(new THREE.Vector3(f.pos.x, CANAL.water, f.pos.z), 1.05);
      }

      if (maxImpact > 8.2) {
        // hard ground hit: break apart
        const pt = contactPoint || f.pos.clone();
        this._shatterFalling(f, pt, maxImpact);
      } else if (contactAny) {
        f.hits++;
        if (maxImpact > 3) {
          // small dust kiss, throttled by the shared fx budget
          if (this._fxBudget > 0 && f.hits === 1) {
            this._fxBudget--;
            this.fx.dustPuff(contactPoint || f.pos, 0.6);
          }
          this.audio.breakBlock(0.12);
        }
        const lin = f.vel.length();
        const ang = f.angVel.length();
        if (lin < 0.75 && ang < 1.3) {
          f.restTime += dt;
          if (f.restTime > 0.32) {
            // gently crumble in place
            this._shatterFalling(f, contactPoint || new THREE.Vector3(f.pos.x, f.pos.y - f.half, f.pos.z), 1.5);
          }
        } else {
          f.restTime = 0;
        }
      }

      if (!f.dead && (f.pos.y < -10 || f.age > 7)) {
        f.dead = true;
        this.dynamicGroup.remove(f.mesh);
      }
      if (f.dead) this.falling.splice(i, 1);
    }
  }

  // =========================================================================
  // Per-frame update
  // =========================================================================

  update(dt) {
    this.time += dt;
    if (this.skyMat) this.skyMat.uniforms.uTime.value = this.time;
    if (this.waterTex) {
      this.waterTex.offset.x = (this.waterTex.offset.x + dt * 0.012) % 1;
      this.waterTex.offset.y = Math.sin(this.time * 0.25) * 0.02;
    }

    if (this.targetBeacon) {
      const T = this.assets.target;
      T.beamMat.opacity = 0.2 + Math.sin(this.time * 2.6) * 0.07;
      const pulse = 1 + Math.sin(this.time * 1.9) * 0.035;
      this.targetBeacon.ring.scale.setScalar(pulse);
      const cyc = (this.time * 0.45) % 1;
      this.targetBeacon.ring2.scale.setScalar(0.82 + cyc * 0.3);
      T.ringMat.opacity = 0.9 - cyc * 0.32;
    }

    this.cars.update(dt, this.time);
    this._updateFalling(dt);

    // barrels: warning lights + armed rattle
    let anyArmed = false;
    for (const b of this.barrels) {
      if (b.dead) continue;
      if (b.armed) {
        anyArmed = true;
        const urgency = 1 + (1 - Math.min(1, b.fuse / Math.max(0.001, b.fuseTotal))) * 1.4;
        const shake = 0.04 * urgency;
        b.group.position.x = b.x + Math.sin(this.time * 96 + b.phase) * shake;
        b.group.position.z = b.z + Math.cos(this.time * 88 + b.phase) * shake;
        b.group.rotation.z = Math.sin(this.time * 74 + b.phase) * 0.06;
        b.group.rotation.x = Math.cos(this.time * 67 + b.phase) * 0.05;
        const s = 1.14 * (1 + Math.sin(this.time * 34 + b.phase) * 0.025);
        b.group.scale.setScalar(s);
      } else {
        b.group.position.x = b.x;
        b.group.position.z = b.z;
        b.group.rotation.z = 0;
        b.group.rotation.x = 0;
        b.group.scale.setScalar(1.14);
      }
    }
    this.barrelMats.beacon.emissiveIntensity = anyArmed
      ? 3.0 + Math.abs(Math.sin(this.time * 28)) * 8
      : 1.6 + Math.sin(this.time * 2.6) * 0.3;
  }
}
