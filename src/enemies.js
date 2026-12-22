import * as THREE from 'three';
import { ARENA, CANAL, ENEMIES } from './config.js';
import { mulberry32 } from './textures.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _to = new THREE.Vector3();

const SPAWN_MARKER_GEO = {
  beam: new THREE.CylinderGeometry(0.95, 0.42, 18, 18, 1, true),
  ring: new THREE.RingGeometry(0.9, 1.25, 40),
};
SPAWN_MARKER_GEO.ring.rotateX(-Math.PI / 2);
const SPAWN_MARKER_RING2 = new THREE.RingGeometry(1.8, 2.05, 40);
SPAWN_MARKER_RING2.rotateX(-Math.PI / 2);

// ---------------------------------------------------------------------------
// EnemySystem — rogue air drones + ground assault walkers.
// Spawns are slow, finite and telegraphed with a bright marker beam, audio
// alarm and HUD warning. All units are weak alone; their charges wreck the
// city and hurt the player.
// ---------------------------------------------------------------------------
export class EnemySystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;
    this.fx = game.fx;
    this.audio = game.audio;
    this.player = game.player;
    this.time = 0;
    this.elapsedRun = 0;
    this.rand = mulberry32(31337);
    this.group = new THREE.Group();
    this.group.name = 'enemies';
    this.scene.add(this.group);

    this.enemies = [];
    this.projectiles = [];
    this.pending = [];
    this.spawnTimer = ENEMIES.initialDelay;
    this.spawnCounter = 0;
    this.nextId = 1;

    this._buildShared();
  }

  _rr(a, b) {
    return a + this.rand() * (b - a);
  }

  _buildShared() {
    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.eyeGeo = new THREE.SphereGeometry(0.115, 12, 10);
    this.podGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12);
    this.podGeo.rotateZ(Math.PI / 2);
    this.cannonGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.56, 10);
    this.cannonGeo.rotateX(Math.PI / 2);
    this.orbGeo = new THREE.SphereGeometry(0.19, 12, 10);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    this.cylGeo.rotateX(Math.PI / 2);

    this.mats = {
      body: new THREE.MeshStandardMaterial({ color: 0x2c3239, roughness: 0.5, metalness: 0.5 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: 0.45, metalness: 0.55 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x8f989f, roughness: 0.34, metalness: 0.7 }),
      rotor: new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.5, metalness: 0.35 }),
      armor: new THREE.MeshStandardMaterial({ color: 0x4a525a, roughness: 0.55, metalness: 0.42 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.85, metalness: 0.05 }),
      glowWhite: new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe2a6, emissiveIntensity: 2.4, roughness: 0.3 }),
    };

    // shared projectile materials per enemy type
    this.orbMats = {};
    this.glowMats = {};
    for (const type of Object.keys(ENEMIES.types)) {
      const spec = ENEMIES.types[type];
      const color = spec.projectileColor;
      this.orbMats[type] = new THREE.MeshStandardMaterial({
        color: 0x240900,
        emissive: color,
        emissiveIntensity: 3.6,
        roughness: 0.3,
        metalness: 0.1,
      });
      this.glowMats[type] = new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      });
    }
  }

  // =========================================================================
  // Construction
  // =========================================================================

  _buildDroneMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const heavy = typeId === 'bomber';
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: heavy ? 0xf05a2c : 0xf2b132,
      roughness: 0.45,
      metalness: 0.28,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: heavy ? 0xff3a1a : 0xff5a22,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const { body, dark, steel, rotor: rotorMat } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // fuselage
    add(tilt, body, heavy ? 0.98 : 0.76, heavy ? 0.46 : 0.34, heavy ? 1.08 : 0.88, 0, 0, 0);
    add(tilt, dark, heavy ? 0.8 : 0.56, 0.1, heavy ? 0.84 : 0.6, 0, heavy ? 0.28 : 0.2, 0.04);
    add(tilt, accentBase, heavy ? 0.86 : 0.58, 0.09, 0.24, 0, heavy ? 0.33 : 0.25, -0.12);
    add(tilt, accentBase, heavy ? 1.02 : 0.8, 0.11, 0.2, 0, 0.02, 0.26);
    add(tilt, accentBase, 0.18, 0.3, 0.72, heavy ? -0.54 : -0.42, 0.0, 0.08);
    add(tilt, accentBase, 0.18, 0.3, 0.72, heavy ? 0.54 : 0.42, 0.0, 0.08);
    add(tilt, accentBase, 0.1, 0.36, 0.32, 0, 0.28, 0.5, 0.35, 0, 0);
    add(tilt, dark, 0.38, 0.2, 0.16, 0, 0.0, -0.47);
    const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
    eye.position.set(0, 0.0, -0.56);
    tilt.add(eye);
    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: heavy ? 0xff4a22 : 0xff7a2a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.62);
    eyeGlow.position.set(0, 0, -0.62);
    tilt.add(eyeGlow);

    for (const cx of heavy ? [-0.22, 0.22] : [0]) {
      const cannon = new THREE.Mesh(this.cannonGeo, dark);
      cannon.position.set(cx, heavy ? -0.34 : -0.27, -0.2);
      cannon.castShadow = true;
      tilt.add(cannon);
      add(tilt, steel, 0.11, 0.11, 0.12, cx, heavy ? -0.34 : -0.27, -0.5);
    }

    const rotors = [];
    const pods = heavy
      ? [
          [-0.62, -0.02, 0.42],
          [0.62, -0.02, 0.42],
          [-0.62, -0.02, -0.28],
          [0.62, -0.02, -0.28],
        ]
      : [
          [-0.56, -0.02, 0.2],
          [0.56, -0.02, 0.2],
        ];
    for (let i = 0; i < pods.length; i++) {
      const [px, py, pz] = pods[i];
      const pod = new THREE.Mesh(this.podGeo, dark);
      pod.position.set(px, py, pz);
      pod.castShadow = true;
      tilt.add(pod);
      const sign = Math.sign(px);
      add(tilt, dark, 0.28, 0.07, 0.12, sign * (heavy ? 0.42 : 0.38), py + 0.02, pz);
      add(tilt, steel, 0.06, 0.2, 0.06, px, py + 0.14, pz);
      const rotor = new THREE.Group();
      rotor.position.set(px, py + 0.27, pz);
      const b1 = new THREE.Mesh(this.unitBox, rotorMat);
      b1.scale.set(0.66, 0.024, 0.085);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(this.unitBox, rotorMat);
      b2.scale.set(0.085, 0.024, 0.66);
      b2.castShadow = true;
      const hub = new THREE.Mesh(this.unitBox, steel);
      hub.scale.set(0.13, 0.07, 0.13);
      rotor.add(b1, b2, hub);
      tilt.add(rotor);
      rotors.push(rotor);
    }

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: 0xff8a3a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.0);
    engineGlow.position.set(0, -0.45, 0.18);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors, legs: [], eyeGlow, engineGlow };
  }

  _buildWalkerMesh(typeId) {
    const spec = ENEMIES.types[typeId];
    const brute = typeId === 'brute';
    const root = new THREE.Group();
    root.scale.setScalar(spec.scale);

    const accentBase = new THREE.MeshStandardMaterial({
      color: brute ? 0xe4561f : 0xe6b32f,
      roughness: 0.5,
      metalness: 0.25,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a0700,
      emissive: brute ? 0xff3a1a : 0xffc04a,
      emissiveIntensity: 3.0,
      roughness: 0.3,
    });
    const { body, dark, steel, armor, tire } = this.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addCyl = (parent, mat, r, len, x, y, z) => {
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.scale.set(r, r, len);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    const legs = [];
    let eyeGlowPos;

    if (!brute) {
      // ---- SAPPER WALKER: bipedal light assault robot (~1.9 m) ----------
      // torso
      add(tilt, body, 0.56, 0.5, 0.42, 0, 0.1, 0);
      add(tilt, armor, 0.66, 0.2, 0.5, 0, 0.28, 0.02);
      add(tilt, accentBase, 0.6, 0.09, 0.44, 0, 0.41, 0.0);
      add(tilt, dark, 0.38, 0.34, 0.2, 0, 0.08, 0.29);
      // head / sensor cluster
      add(tilt, dark, 0.34, 0.24, 0.3, 0, 0.58, -0.05);
      add(tilt, armor, 0.4, 0.08, 0.34, 0, 0.72, -0.02);
      const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
      eye.scale.set(1.05, 0.72, 0.7);
      eye.position.set(0, 0.6, -0.22);
      tilt.add(eye);
      add(tilt, accentBase, 0.05, 0.3, 0.05, 0.16, 0.86, 0.04, 0, 0, -0.12);
      eyeGlowPos = new THREE.Vector3(0, 0.6, -0.28);
      // shoulder barrel + arms
      add(tilt, armor, 0.24, 0.26, 0.34, -0.42, 0.22, -0.02);
      add(tilt, armor, 0.24, 0.26, 0.34, 0.42, 0.22, -0.02);
      addCyl(tilt, dark, 0.085, 0.75, -0.42, 0.16, -0.38);
      addCyl(tilt, steel, 0.1, 0.14, -0.42, 0.16, -0.7);
      add(tilt, accentBase, 0.14, 0.08, 0.32, -0.42, 0.24, -0.42);
      // forearms with clamps
      add(tilt, dark, 0.16, 0.44, 0.18, 0.45, -0.04, -0.16, 0.35, 0, 0);
      add(tilt, steel, 0.18, 0.16, 0.22, 0.47, -0.24, -0.32);
      add(tilt, dark, 0.16, 0.44, 0.18, -0.45, -0.06, 0.12, -0.3, 0, 0);
      // waist + legs
      add(tilt, dark, 0.36, 0.18, 0.3, 0, -0.2, 0);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.22, -0.24, 0);
        add(leg, armor, 0.2, 0.36, 0.24, 0, -0.17, -0.03);
        add(leg, dark, 0.17, 0.4, 0.2, 0, -0.54, 0.02);
        add(leg, steel, 0.24, 0.12, 0.38, 0, -0.8, -0.08);
        add(leg, accentBase, 0.21, 0.07, 0.24, 0, -0.37, 0.07);
        add(leg, tire, 0.26, 0.14, 0.42, 0, -0.87, -0.08);
        tilt.add(leg);
        legs.push(leg);
      }
      // back power pack vent
      add(tilt, accentBase, 0.3, 0.22, 0.12, 0, 0.3, 0.28);
    } else {
      // ---- SIEGE WALKER: four-legged heavy gun platform (~2.9 m) -------
      // main armoured hull
      add(tilt, body, 1.1, 0.52, 0.98, 0, 0.22, 0);
      add(tilt, armor, 1.25, 0.24, 0.86, 0, 0.5, 0.04);
      add(tilt, accentBase, 0.9, 0.1, 0.7, 0, 0.65, 0.02);
      add(tilt, dark, 1.15, 0.22, 0.5, 0, 0.08, 0.52);
      add(tilt, accentBase, 0.28, 0.4, 0.9, -0.62, 0.28, 0.02);
      add(tilt, accentBase, 0.28, 0.4, 0.9, 0.62, 0.28, 0.02);
      // front sensor slit with twin eyes
      add(tilt, dark, 0.72, 0.28, 0.26, 0, 0.38, -0.5);
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(this.eyeGeo, eyeMat);
        eye.scale.set(1.7, 0.85, 0.8);
        eye.position.set(sx * 0.22, 0.4, -0.61);
        tilt.add(eye);
      }
      eyeGlowPos = new THREE.Vector3(0, 0.4, -0.66);
      // turret + huge cannon
      add(tilt, armor, 0.66, 0.34, 0.62, 0, 0.76, 0.14);
      addCyl(tilt, dark, 0.18, 1.25, 0, 0.79, -0.56);
      addCyl(tilt, steel, 0.23, 0.16, 0, 0.79, -1.12);
      addCyl(tilt, accentBase, 0.2, 0.22, 0, 0.79, -0.46);
      add(tilt, accentBase, 0.5, 0.08, 0.34, 0, 0.96, 0.16);
      // rear exhaust stacks
      for (const sx of [-1, 1]) add(tilt, dark, 0.16, 0.5, 0.16, sx * 0.34, 0.86, 0.56);
      // four legs
      const hipDefs = [
        [-0.58, -0.1, -0.34],
        [0.58, -0.1, -0.34],
        [-0.58, -0.1, 0.38],
        [0.58, -0.1, 0.38],
      ];
      for (let i = 0; i < 4; i++) {
        const [hx, hy, hz] = hipDefs[i];
        const leg = new THREE.Group();
        leg.position.set(hx, hy, hz);
        const s = Math.sign(hx);
        add(leg, armor, 0.34, 0.3, 0.44, s * 0.16, -0.06, 0, 0, 0, -s * 0.35);
        add(leg, dark, 0.26, 0.72, 0.3, s * 0.36, -0.42, 0, 0, 0, -s * 0.22);
        add(leg, steel, 0.4, 0.16, 0.62, s * 0.46, -0.86, -0.06);
        add(leg, tire, 0.46, 0.22, 0.7, s * 0.47, -1.0, -0.06);
        add(leg, accentBase, 0.2, 0.16, 0.34, s * 0.3, -0.3, -0.16);
        tilt.add(leg);
        legs.push(leg);
      }
    }

    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: brute ? 0xff4a22 : 0xffd25a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(brute ? 1.1 : 0.6);
    eyeGlow.position.copy(eyeGlowPos);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.fx.glowTexture,
        color: brute ? 0xff6a2a : 0xffc04a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(brute ? 1.3 : 0.7);
    engineGlow.position.set(0, brute ? 0.95 : 0.35, brute ? 0.7 : 0.36);
    tilt.add(engineGlow);

    return { root, tilt, accentMat: accentBase, eyeMat, rotors: [], legs, eyeGlow, engineGlow };
  }

  // =========================================================================
  // Spawn selection + telegraph markers
  // =========================================================================

  _pickType() {
    const targetZ = this.world.target.z;
    const span = this.game.world.zMax - targetZ;
    const depth = clamp((this.game.world.zMax - this.player.pos.z) / Math.max(1, span), 0, 1);
    const weights = [
      ['scout', 0.45 - 0.25 * depth],
      ['trooper', 0.3 - 0.05 * depth],
      ['bomber', 0.18 + 0.12 * depth],
      ['brute', 0.07 + 0.18 * depth],
    ];
    let r = this.rand();
    for (const [type, w] of weights) {
      r -= w;
      if (r <= 0) return type;
    }
    return 'scout';
  }

  _pickSpawn(typeId, farBias = 1) {
    const spec = ENEMIES.types[typeId];
    const player = this.player;
    const range = this.world.loadedChunkRange || { minZ: this.world.zMin, maxZ: this.world.zMax };
    const zLo = Math.max(this.world.zMin + 5, range.minZ + 7);
    const zHi = Math.min(this.world.zMax - 5, range.maxZ - 7);
    const px = player.pos.x;
    const pz = player.pos.z;

    for (let attempt = 0; attempt < 34; attempt++) {
      // mostly deploy ahead (north) of the player, sometimes to the flank
      let z;
      if (this.rand() < 0.78) z = pz - this._rr(16, 46) * farBias;
      else z = pz + this._rr(-22, 14);
      let x = clamp(px + this._rr(-40, 40), -56, 56);
      z = clamp(z, zLo, zHi);
      if (Math.hypot(x - px, z - pz) < 13) continue;
      if (!this.world.isLoadedAt(x, z)) continue;
      const gy = this.world.groundHeightAt(x, z);
      let fy;
      if (spec.ground) {
        // ground walkers only spawn on solid dry street, never inside geometry
        if (gy < -0.15) continue;
        fy = gy + spec.centerH;
        _v1.set(x, fy, z);
        if (this.world.sphereHit(_v1, spec.radius + 0.5)) continue;
        if (this.world.carHit(_v1, spec.radius + 0.4)) continue;
        if (this.world.barrelHit(_v1, spec.radius)) continue;
        // keep clear of the extraction courtyard
        if (Math.hypot(x - this.world.target.x, z - this.world.target.z) < 14) continue;
      } else {
        fy = gy + spec.hover + this._rr(-0.6, 1.8);
        // don't materialise inside a tower
        _v1.set(x, fy, z);
        if (this.world.sphereHit(_v1, spec.radius + 0.6)) continue;
      }
      // not on top of another unit or pending marker
      let crowded = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(x - e.pos.x, z - e.pos.z) < 7) {
          crowded = true;
          break;
        }
      }
      if (!crowded) {
        for (const p of this.pending) {
          if (Math.hypot(x - p.pos.x, z - p.pos.z) < 7) {
            crowded = true;
            break;
          }
        }
      }
      if (crowded) continue;
      return { x, y: fy, z, groundY: gy };
    }
    // fallback: street directly ahead of the player
    const fz = clamp(pz - 30, zLo, zHi);
    const gy = this.world.groundHeightAt(px, fz);
    if (spec.ground) return { x: px, y: gy + spec.centerH, z: fz, groundY: gy };
    return { x: px, y: Math.max(gy, 0) + spec.hover + 1, z: fz, groundY: this.world.groundHeightAt(px, fz) };
  }

  _queueSpawn(typeId, pos, delay) {
    const spec = ENEMIES.types[typeId];
    const groundY = pos.groundY ?? this.world.groundHeightAt(pos.x, pos.z);
    const marker = new THREE.Group();
    marker.position.set(pos.x, 0, pos.z);

    const beamMat = new THREE.MeshBasicMaterial({
      color: spec.ground ? 0xffc24a : 0xff5a22,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beamH = spec.ground ? 10 : 20;
    const beam = new THREE.Mesh(SPAWN_MARKER_GEO.beam, beamMat);
    beam.position.y = groundY + beamH * 0.45;
    beam.scale.set(spec.ground ? 0.75 : 1, beamH / 18, spec.ground ? 0.75 : 1);
    beam.renderOrder = 4;
    marker.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: spec.ground ? 0xffd76a : 0xff7a2a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const ring = new THREE.Mesh(SPAWN_MARKER_GEO.ring, ringMat);
    ring.position.y = groundY + 0.09;
    marker.add(ring);
    const ring2Mat = ringMat.clone();
    const ring2 = new THREE.Mesh(SPAWN_MARKER_RING2, ring2Mat);
    ring2.position.y = groundY + 0.1;
    marker.add(ring2);

    const glowMat = new THREE.SpriteMaterial({
      map: this.fx.glowTexture,
      color: spec.ground ? 0xffd76a : 0xff7a2a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, pos.y, 0);
    glow.scale.setScalar(spec.ground ? 2.6 : 3.2);
    marker.add(glow);

    this.group.add(marker);
    const entry = {
      typeId,
      pos: pos.clone ? pos.clone() : { ...pos },
      timer: delay,
      total: delay,
      group: marker,
      beamMat,
      ring,
      ring2,
      ringMat,
      ring2Mat,
      glow,
      glowMat,
      groundY,
      ground: spec.ground,
    };
    this.pending.push(entry);
    if (this.game.onEnemySpawnWarning) this.game.onEnemySpawnWarning(typeId, entry.pos);
    if (this.audio.enemyAlert) this.audio.enemyAlert(typeId === 'brute' || typeId === 'bomber');
    return entry;
  }

  _removePending(i, spawn) {
    const p = this.pending[i];
    this.group.remove(p.group);
    p.beamMat.dispose();
    p.ringMat.dispose();
    p.ring2Mat.dispose();
    p.glowMat.dispose();
    this.pending.splice(i, 1);
    if (spawn) {
      const e = this._spawnEnemy(p.typeId, p.pos);
      if (e && this.audio.enemySpawn) this.audio.enemySpawn(p.typeId === 'brute' || p.typeId === 'bomber');
    }
  }

  // =========================================================================
  // Enemy creation
  // =========================================================================

  _spawnEnemy(typeId, presetPos = null) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return null;
    let pos = presetPos;
    if (!pos) {
      pos = this._pickSpawn(typeId);
      if (!pos) return null;
    }
    const ground = !!spec.ground;
    const visual = ground ? this._buildWalkerMesh(typeId) : this._buildDroneMesh(typeId);
    const startPos = new THREE.Vector3(pos.x, pos.y, pos.z);
    visual.root.position.copy(startPos);
    visual.root.scale.setScalar(0.01);
    this.group.add(visual.root);

    const enemy = {
      id: this.nextId++,
      typeId,
      spec,
      ground,
      root: visual.root,
      tilt: visual.tilt,
      accentMat: visual.accentMat,
      eyeMat: visual.eyeMat,
      rotors: visual.rotors,
      legs: visual.legs,
      eyeGlow: visual.eyeGlow,
      engineGlow: visual.engineGlow,
      pos: startPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      orbitAngle: this._rr(0, Math.PI * 2),
      orbitDir: this.rand() > 0.5 ? 1 : -1,
      orbitSpeed: this._rr(0.13, 0.22),
      prefDist: spec.prefDist * this._rr(0.88, 1.14),
      phase: this._rr(0, Math.PI * 2),
      hp: spec.hp,
      maxHp: spec.hp,
      radius: spec.radius,
      alive: true,
      spawning: true,
      spawnT: 0,
      spawnDur: ground ? 0.42 : 0.48,
      flash: 0,
      fireFlash: 0,
      fireTimer: this._rr(2.2, 4.4),
      score: spec.score,
      walkPhase: this._rr(0, Math.PI * 2),
      strafeDir: this.rand() > 0.5 ? 1 : -1,
      strafeTimer: this._rr(1.4, 3.0),
      stuckT: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  _despawnEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
    enemy.root.visible = false;
  }

  reset() {
    for (const e of this.enemies) this.group.remove(e.root);
    for (const p of this.projectiles) this.group.remove(p.group);
    for (const p of this.pending) {
      this.group.remove(p.group);
      p.beamMat.dispose();
      p.ringMat.dispose();
      p.ring2Mat.dispose();
      p.glowMat.dispose();
    }
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.pending.length = 0;
    this.spawnCounter = 0;
    this.nextId = 1;
    this.time = 0;
    this.elapsedRun = 0;
    this.spawnTimer = ENEMIES.initialDelay;
    // small opening wave, telegraphed one at a time
    for (let i = 0; i < ENEMIES.initial; i++) {
      const typeId = i === 1 ? 'trooper' : 'scout';
      const pos = this._pickSpawn(typeId);
      if (pos) this._queueSpawn(typeId, pos, 0.45 + i * 0.85);
    }
  }

  get count() {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }

  // =========================================================================
  // Queries
  // =========================================================================

  projectileHit(pos, radius = 0.2) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const rr = e.radius * 0.95 + radius;
      if (e.pos.distanceToSquared(pos) <= rr * rr) return e;
    }
    return null;
  }

  hitscanHit(pos, radius = 0.06) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const rr = e.radius * 0.98 + radius;
      const d2 = e.pos.distanceToSquared(pos);
      if (d2 <= rr * rr && d2 < bestD) {
        bestD = d2;
        best = e;
      }
    }
    return best;
  }

  /** Homing-missile target acquisition (nearest enemy within range & cone). */
  nearestTarget(pos, maxRange = 125, dir = null, coneDeg = 110) {
    let best = null;
    let bestScore = Infinity;
    const cosCone = Math.cos((coneDeg * Math.PI) / 360);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      _v1.copy(e.pos).sub(pos);
      const d = _v1.length();
      if (d > maxRange || d < 0.1) continue;
      if (dir) {
        _v1.multiplyScalar(1 / d);
        if (dir.dot(_v1) < cosCone) continue;
      }
      const score = d - (e.typeId === 'brute' ? 6 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  // =========================================================================
  // Damage
  // =========================================================================

  _killEnemy(enemy, byPlayer, hitPos = null) {
    if (!enemy.alive) return;
    enemy.alive = false;
    enemy.root.visible = false;
    const pos = enemy.pos.clone();
    const spec = enemy.spec;
    const big = enemy.typeId === 'bomber' || enemy.typeId === 'brute';
    const heavy = enemy.typeId === 'brute' ? 1.7 : enemy.typeId === 'bomber' ? 1.35 : enemy.ground ? 1.05 : 1.0;

    this.fx.debris.enemyBurst(hitPos || pos, heavy);
    this.audio.enemyDown(enemy.typeId === 'brute');
    if (byPlayer) this.game.onEnemyKilled(enemy);

    this.game.enemyExplode(pos, {
      radius: spec.deathRadius ?? (big ? 3.2 : 2.3),
      blockDamage: spec.deathBlockDamage ?? (big ? 78 : 50),
      playerDamage: spec.deathPlayerDamage ?? (big ? 8 : 4),
      death: true,
      color: spec.color,
    });
  }

  applyExplosion(pos, radius, damage, scale = 1) {
    let kills = 0;
    const doomed = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.max(0, e.pos.distanceTo(pos) - e.radius * 0.5);
      if (d >= radius) continue;
      const dmg = damage * Math.pow(1 - d / radius, 1.05) * scale;
      if (dmg < 1) continue;
      e.hp -= dmg;
      e.flash = 1;
      if (e.hp <= 0) doomed.push(e);
    }
    for (const e of doomed) {
      if (e.alive) {
        this._killEnemy(e, true);
        kills++;
      }
    }
    return { kills };
  }

  damageEnemy(enemy, amount, dir, hitPos) {
    if (!enemy.alive) return { hit: false, killed: false };
    enemy.hp -= amount;
    enemy.flash = 1;
    const knock = enemy.ground ? (enemy.typeId === 'brute' ? 0.2 : 0.8) : enemy.typeId === 'bomber' ? 0.9 : 1.8;
    enemy.vel.addScaledVector(dir, knock);
    this.fx.impactSparks(hitPos, enemy.ground ? '#ffd88a' : '#ffd28a', 1.0);
    if (enemy.hp <= 0) {
      this._killEnemy(enemy, true, hitPos);
      return { hit: true, killed: true };
    }
    return { hit: true, killed: false };
  }

  // =========================================================================
  // Firing
  // =========================================================================

  _fire(enemy) {
    const spec = enemy.spec;
    const player = this.player;
    const big = enemy.typeId === 'bomber' || enemy.typeId === 'brute';
    const eyeY = player.pos.y + 1.05;
    const px = player.pos.x;
    const pz = player.pos.z;
    const dx = px - enemy.pos.x;
    const dy = eyeY - enemy.pos.y;
    const dz = pz - enemy.pos.z;
    const dist = Math.hypot(dx, dy, dz) || 1;

    const ox = enemy.pos.x + (dx / dist) * 0.55;
    const oy = enemy.ground ? enemy.pos.y + (enemy.typeId === 'brute' ? 0.25 : 0.18) : enemy.pos.y - (big ? 0.3 : 0.22);
    const oz = enemy.pos.z + (dz / dist) * 0.55;

    const leadTime = (dist / spec.shotSpeed) * (enemy.ground ? (enemy.typeId === 'brute' ? 0.16 : 0.32) : big ? 0.25 : 0.45);
    let tx = px + player.vel.x * leadTime;
    let ty = eyeY + player.vel.y * leadTime * 0.4 - 0.1;
    let tz = pz + player.vel.z * leadTime;
    const spread = dist * (big ? 0.05 : enemy.ground ? 0.05 : 0.07);
    tx += this._rr(-1, 1) * spread;
    ty += this._rr(-0.6, 0.6) * spread;
    tz += this._rr(-1, 1) * spread;

    let vx = tx - ox;
    let vy = ty - oy;
    let vz = tz - oz;
    const len = Math.hypot(vx, vy, vz) || 1;
    vx = (vx / len) * spec.shotSpeed;
    vy = (vy / len) * spec.shotSpeed;
    vz = (vz / len) * spec.shotSpeed;

    const group = new THREE.Group();
    const orb = new THREE.Mesh(this.orbGeo, this.orbMats[enemy.typeId]);
    orb.scale.setScalar(big ? 1.35 : enemy.typeId === 'trooper' ? 0.82 : 1.0);
    group.add(orb);
    const glow = new THREE.Sprite(this.glowMats[enemy.typeId]);
    glow.scale.setScalar(big ? 2.0 : enemy.typeId === 'trooper' ? 1.1 : 1.45);
    group.add(glow);
    group.position.set(ox, oy, oz);
    group.scale.setScalar(big ? 1.3 : enemy.typeId === 'trooper' ? 0.85 : 1.0);
    this.group.add(group);

    this.projectiles.push({
      group,
      pos: new THREE.Vector3(ox, oy, oz),
      vel: new THREE.Vector3(vx, vy, vz),
      typeId: enemy.typeId,
      spec,
      heavy: big,
      ground: enemy.ground,
      color: spec.projectileColor,
      age: 0,
      trailAcc: 0,
      alive: true,
      hitRadius: enemy.typeId === 'brute' ? 0.56 : enemy.typeId === 'trooper' ? 0.32 : big ? 0.58 : 0.44,
      directDamage: spec.directPlayerDamage,
    });
    enemy.fireFlash = 1;
    this.audio.enemyShot(big);
  }

  // =========================================================================
  // Per-frame update
  // =========================================================================

  update(dt) {
    this.time += dt;
    const game = this.game;
    const player = this.player;
    const world = this.world;
    const playing = game.state === 'playing';
    if (playing) this.elapsedRun += dt;

    // ---- spawn telegraphed units slowly over time ----------------------
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.timer -= dt;
      const k = clamp(1 - p.timer / p.total, 0, 1);
      const pulse = 0.55 + Math.abs(Math.sin(this.time * 10 + i)) * 0.45;
      p.beamMat.opacity = (0.12 + k * 0.24) * pulse;
      p.ringMat.opacity = 0.55 + pulse * 0.4;
      p.ring2Mat.opacity = 0.35 + (1 - k) * 0.4;
      p.ring.scale.setScalar(0.7 + k * 1.25);
      p.ring2.scale.setScalar(1.5 - k * 0.75 + Math.sin(this.time * 6) * 0.06);
      p.glowMat.opacity = 0.65 + pulse * 0.3;
      p.glow.scale.setScalar((p.ground ? 2.4 : 3.0) * (1 + Math.sin(this.time * 8) * 0.12));

      const tooFar = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) > 150;
      if (tooFar || !world.isLoadedAt(p.pos.x, p.pos.z)) {
        this._removePending(i, false);
        continue;
      }
      if (p.timer <= 0) this._removePending(i, true);
    }

    if (playing && game.state === 'playing') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const active = this.count + this.pending.length;
        if (active < ENEMIES.maxAlive) {
          const typeId = this._pickType();
          const pos = this._pickSpawn(typeId);
          if (pos) {
            this._queueSpawn(typeId, pos, ENEMIES.telegraphTime);
            this.spawnCounter++;
          }
        }
        const ramp = clamp(this.elapsedRun / ENEMIES.spawnRampTime, 0, 1);
        const base = lerp(ENEMIES.spawnMin, ENEMIES.spawnMax, ramp);
        this.spawnTimer = base * this._rr(0.85, 1.18);
      }
    }

    const px = player.pos.x;
    const py = player.pos.y;
    const pz = player.pos.z;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const spec = e.spec;

      // silently drop units stranded in an unloaded chunk or far behind
      if (!world.isLoadedAt(e.pos.x, e.pos.z) || Math.hypot(e.pos.x - px, e.pos.z - pz) > 165) {
        this._despawnEnemy(e);
        continue;
      }

      // spawn-in scale
      if (e.spawning) {
        e.spawnT += dt;
        const k = clamp(e.spawnT / (e.spawnDur || 0.45), 0, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        e.root.scale.setScalar(spec.scale * Math.max(0.02, ease));
        e.root.rotation.y = e.yaw + (1 - k) * 2.4;
        if (k >= 1) {
          e.spawning = false;
          e.root.scale.setScalar(spec.scale);
        }
        // hover/stand in place while materialising
        e.root.position.copy(e.pos);
        e.eyeMat.emissiveIntensity = 3.2 + (1 - k) * 9;
        continue;
      }

      if (e.ground) this._updateGroundEnemy(e, dt, playing, px, py, pz);
      else this._updateAirEnemy(e, dt, playing, px, py, pz);
    }

    this._updateProjectiles(dt, playing);

    // compact dead units
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.group.remove(e.root);
        e.accentMat.dispose();
        e.eyeMat.dispose();
        this.enemies.splice(i, 1);
      }
    }
  }

  _updateAirEnemy(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const ang = e.orbitAngle + this.time * e.orbitDir * e.orbitSpeed;
    const distP = Math.hypot(e.pos.x - px, e.pos.z - pz);
    let rad = e.prefDist;
    if (distP > e.prefDist * 2.1) rad *= 0.72;
    if (!playing) rad *= 1.6;
    const tx = clamp(px + Math.cos(ang) * rad, -63, 63);
    const tz = clamp(pz + Math.sin(ang) * rad, world.zMin + 4, world.zMax - 4);
    const ty = clamp(py + spec.hover + Math.sin(this.time * 1.4 + e.phase) * 0.9, 3.0, 26);

    _v1.set(tx - e.pos.x, ty - e.pos.y, tz - e.pos.z);
    const d = _v1.length();
    if (d > 0.001) _v1.divideScalar(d);
    const ease = distP > 58 ? 1.35 : 1;
    _v2.copy(_v1).multiplyScalar(spec.speed * ease * Math.min(1, d / 3.5 + 0.18));
    const k = 1 - Math.exp(-1.9 * dt);
    e.vel.lerp(_v2, k);
    e.pos.addScaledVector(e.vel, dt);
    e.pos.x = clamp(e.pos.x, -64, 64);
    e.pos.z = clamp(e.pos.z, world.zMin + 3, world.zMax - 3);
    e.pos.y = clamp(e.pos.y, 2.8, 27);

    const yawTarget = Math.atan2(-(px - e.pos.x), -(pz - e.pos.z));
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-5 * dt));

    const fxLocal = e.vel.x * -Math.sin(e.yaw) + e.vel.z * -Math.cos(e.yaw);
    const fxSide = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw);
    e.tilt.rotation.x += (clamp(-fxLocal * 0.042, -0.3, 0.3) - e.tilt.rotation.x) * (1 - Math.exp(-6 * dt));
    e.tilt.rotation.z += (clamp(fxSide * 0.05, -0.3, 0.3) - e.tilt.rotation.z) * (1 - Math.exp(-6 * dt));
    e.tilt.position.y = Math.sin(this.time * 2.2 + e.phase) * 0.15;

    for (let r = 0; r < e.rotors.length; r++) {
      e.rotors[r].rotation.y += dt * (r % 2 === 0 ? 31 : -29);
    }
    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.42, 0.12);
    e.accentMat.emissiveIntensity = e.flash * 2.4;
    e.eyeMat.emissiveIntensity = 3.2 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    e.engineGlow.material.opacity = 0.36 + Math.sin(this.time * 9 + e.phase) * 0.08 + e.flash * 0.3;
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw;

    if (playing) this._maybeFire(e, dt, px, py, pz, 82, 3.5);
  }

  _updateGroundEnemy(e, dt, playing, px, py, pz) {
    const spec = e.spec;
    const world = this.world;
    const dx = px - e.pos.x;
    const dz = pz - e.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    let mx = 0;
    let mz = 0;
    if (dist > e.prefDist * 1.12) {
      mx = dirX;
      mz = dirZ;
    } else if (dist < e.prefDist * 0.62) {
      mx = -dirX;
      mz = -dirZ;
    } else {
      // strafe sideways around the player
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = this._rr(1.6, 3.2);
        if (this.rand() > 0.6) e.strafeDir *= -1;
      }
      mx = -dirZ * e.strafeDir;
      mz = dirX * e.strafeDir;
    }
    // close in slightly if we've been stuck
    if (e.stuckT > 0.35) {
      mx = mx * 0.4 + dirX * 0.8;
      mz = mz * 0.4 + dirZ * 0.8;
      const l = Math.hypot(mx, mz) || 1;
      mx /= l;
      mz /= l;
    }

    const speed = spec.speed;
    const wantVx = mx * speed;
    const wantVz = mz * speed;
    const k = 1 - Math.exp(-(spec.accel || 8) * dt);
    e.vel.x += (wantVx - e.vel.x) * k;
    e.vel.z += (wantVz - e.vel.z) * k;

    const nx = e.pos.x + e.vel.x * dt;
    const nz = e.pos.z + e.vel.z * dt;
    const gyNow = world.groundHeightAt(nx, nz);
    _v1.set(nx, gyNow + spec.centerH * 0.75, nz);
    let blocked = world.sphereHit(_v1, spec.radius * 0.82) || world.carHit(_v1, spec.radius * 0.6);
    let ax = nx;
    let az = nz;
    if (blocked) {
      // try each axis for simple sliding around obstacles
      const gx = world.groundHeightAt(nx, e.pos.z);
      _v1.set(nx, gx + spec.centerH * 0.75, e.pos.z);
      if (!world.sphereHit(_v1, spec.radius * 0.82) && !world.carHit(_v1, spec.radius * 0.6)) {
        az = e.pos.z;
        e.vel.z = 0;
        e.stuckT = Math.max(e.stuckT, 0.15);
      } else {
        const gz = world.groundHeightAt(e.pos.x, nz);
        _v1.set(e.pos.x, gz + spec.centerH * 0.75, nz);
        if (!world.sphereHit(_v1, spec.radius * 0.82) && !world.carHit(_v1, spec.radius * 0.6)) {
          ax = e.pos.x;
          e.vel.x = 0;
          e.stuckT = Math.max(e.stuckT, 0.15);
        } else {
          blocked = true;
          ax = e.pos.x;
          az = e.pos.z;
          e.vel.x = 0;
          e.vel.z = 0;
          e.stuckT += dt * 2;
          e.strafeDir *= -1;
        }
      }
    } else {
      e.stuckT = Math.max(0, e.stuckT - dt);
    }
    e.pos.x = clamp(ax, -63, 63);
    e.pos.z = clamp(az, world.zMin + 3, world.zMax - 3);

    // settle height smoothly on the chunk-aware ground (wades canal if needed)
    const gy = world.groundHeightAt(e.pos.x, e.pos.z);
    const targetY = gy + spec.centerH;
    const dy = targetY - e.pos.y;
    const maxStep = 5.2 * dt;
    e.pos.y += clamp(dy, -maxStep, maxStep);

    // face the player
    const yawTarget = Math.atan2(-dx, -dz);
    let dyaw = yawTarget - e.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    e.yaw += dyaw * (1 - Math.exp(-6 * dt));

    // walk cycle
    const hsp = Math.hypot(e.vel.x, e.vel.z);
    const moveK = clamp(hsp / Math.max(0.1, spec.speed), 0, 1);
    e.walkPhase += dt * (3.6 + hsp * 2.1);
    const legCount = e.legs.length;
    for (let i = 0; i < legCount; i++) {
      const leg = e.legs[i];
      const ph = e.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI * 0.5 : 0);
      const swing = Math.sin(ph) * (e.typeId === 'brute' ? 0.32 : 0.55) * moveK;
      leg.rotation.x = swing;
      if (e.typeId === 'brute') leg.position.y = -0.1 + Math.max(0, Math.cos(ph)) * 0.07 * moveK;
    }
    e.tilt.position.y = Math.sin(e.walkPhase * 2) * 0.03 * moveK;
    e.tilt.rotation.z = Math.sin(e.walkPhase) * 0.025 * moveK;

    e.flash = Math.max(0, e.flash - dt * 5.5);
    e.fireFlash = Math.max(0, e.fireFlash - dt * 8);
    e.accentMat.emissive.setRGB(1.0, 0.4, 0.1);
    e.accentMat.emissiveIntensity = e.flash * 2.4 + 0.06;
    e.eyeMat.emissiveIntensity = 3.0 + e.fireFlash * 9 + Math.sin(this.time * 6 + e.phase) * 0.5;
    e.engineGlow.material.opacity = 0.34 + Math.sin(this.time * 8 + e.phase) * 0.08 + e.flash * 0.3;
    e.root.position.copy(e.pos);
    e.root.rotation.y = e.yaw + (e.stuckT > 0.5 ? Math.sin(this.time * 7) * 0.08 : 0);

    if (playing) this._maybeFire(e, dt, px, py, pz, 72, 3.2);
  }

  _maybeFire(e, dt, px, py, pz, maxRange, minRange) {
    const spec = e.spec;
    e.fireTimer -= dt;
    if (e.fireTimer > 0 || e.spawning) return;
    const dist3 = Math.hypot(px - e.pos.x, py + 1 - e.pos.y, pz - e.pos.z);
    if (dist3 < maxRange && dist3 > minRange) {
      this._fire(e);
      e.fireTimer = this._rr(spec.fireMin, spec.fireMax) + 0.5;
    } else {
      e.fireTimer = 0.45;
    }
  }

  _updateProjectiles(dt, playing) {
    const game = this.game;
    const player = this.player;
    const world = this.world;

    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.age += dt;
      const speed = p.vel.length();
      const steps = Math.max(1, Math.min(9, Math.ceil((speed * dt) / 0.4)));
      const h = dt / steps;
      let exploded = false;

      for (let s = 0; s < steps && !exploded; s++) {
        p.pos.addScaledVector(p.vel, h);
        p.trailAcc += h;
        while (p.trailAcc >= 0.03) {
          p.trailAcc -= 0.03;
          this.fx.enemyTrail(p.pos, p.heavy ? '#ff5a2a' : p.ground ? '#ffd45a' : '#ff9a3a');
        }

        if (playing) {
          const cx = player.pos.x;
          const cy = player.pos.y + 1.0;
          const cz = player.pos.z;
          const dx = p.pos.x - cx;
          const dy = p.pos.y - cy;
          const dz = p.pos.z - cz;
          const rr = p.hitRadius + 0.4;
          if (dx * dx + dy * dy + dz * dz <= rr * rr) {
            p.alive = false;
            p.group.visible = false;
            game.hurtPlayer(p.directDamage, p.pos, 4.2, 0.55);
            if (game.state === 'playing') {
              game.enemyExplode(p.pos.clone(), {
                radius: p.spec.shotRadius * 0.8,
                blockDamage: p.spec.shotBlockDamage,
                playerDamage: p.spec.shotPlayerDamage * 0.65,
                color: p.color,
              });
            }
            exploded = true;
            break;
          }
        }

        let hit = false;
        let waterHit = false;
        if (world.inCanal(p.pos.x, p.pos.z) && p.pos.y <= CANAL.water + 0.08) {
          p.pos.y = CANAL.water + 0.04;
          hit = true;
          waterHit = true;
        } else if (p.pos.y <= world.groundHeightAt(p.pos.x, p.pos.z) + 0.06) {
          p.pos.y = world.groundHeightAt(p.pos.x, p.pos.z) + 0.06;
          hit = true;
        } else if (world.outOfBounds(p.pos, 8, 78)) {
          p.alive = false;
          p.group.visible = false;
          exploded = true;
          break;
        } else if (world.hitsPerimeter(p.pos, 0.34, 1.45)) {
          p.pos.x = clamp(p.pos.x, -(ARENA.wall - 0.35), ARENA.wall - 0.35);
          p.pos.z = clamp(p.pos.z, world.wallMinZ + 0.35, world.wallMaxZ - 0.35);
          hit = true;
        } else if (world.sphereHit(p.pos, p.heavy ? 0.28 : 0.2)) {
          hit = true;
        } else if (world.carHit(p.pos, p.heavy ? 0.35 : 0.25)) {
          hit = true;
        } else if (world.barrelHit(p.pos, p.heavy ? 0.32 : 0.22)) {
          hit = true;
        }

        if (hit) {
          p.alive = false;
          p.group.visible = false;
          if (waterHit) this.fx.waterSplash(p.pos.clone(), 1.1);
          game.enemyExplode(p.pos.clone(), {
            radius: p.spec.shotRadius,
            blockDamage: p.spec.shotBlockDamage,
            playerDamage: p.spec.shotPlayerDamage,
            color: p.color,
          });
          exploded = true;
          break;
        }
      }

      if (!exploded && p.alive && p.age > 9) {
        p.alive = false;
        p.group.visible = false;
      }
      if (p.alive) p.group.position.copy(p.pos);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (!this.projectiles[i].alive) {
        this.group.remove(this.projectiles[i].group);
        this.projectiles.splice(i, 1);
      }
    }
  }

  clearProjectiles() {
    for (const p of this.projectiles) this.group.remove(p.group);
    this.projectiles.length = 0;
  }
}
