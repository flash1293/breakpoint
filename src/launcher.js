import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER } from './config.js';
import { createWeaponMaterials, createWeaponLabelGeometry, WEAPON_LABEL_CELLS } from './weapon_materials.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const _muzzle = new THREE.Vector3();

// ADS blend response (~20/s): crisp enough to feel immediate, smooth enough
// that the weapon settles into the sight picture instead of snapping.
const AIM_BLEND_RATE = 20;

// ---------------------------------------------------------------------------
// Pose per weapon viewmodel
// ---------------------------------------------------------------------------
const POSES = {
  rocket: {
    scale: 0.8,
    hipPos: [0.415, -0.315, -0.73],
    // Centered under the reticle with the sight line clear of screen center.
    aimPos: [0.05, -0.258, -0.66],
    hipRot: [0.02, 0.115, -0.035],
    aimRot: [0.015, 0.06, -0.012],
    recoilZ: 0.095,
    recoilY: 0.02,
    recoilX: 0.115,
    recoilRz: 0.045,
    flashSize: 0.72,
    muzzle: [0, 0.005, -0.72],
    reloadY: 0.26,
    reloadZ: 0.04,
    reloadX: 0.62,
    reloadRz: -0.42,
    reloadRy: 0.2,
    bobX: 0.0085,
    bobY: 0.012,
    sway: 1,
  },
  nailer: {
    scale: 1.0,
    hipPos: [0.315, -0.29, -0.56],
    aimPos: [0.05, -0.288, -0.5],
    hipRot: [0.015, 0.075, -0.02],
    aimRot: [0.012, 0.035, -0.008],
    recoilZ: 0.042,
    recoilY: 0.009,
    recoilX: 0.036,
    recoilRz: 0.018,
    flashSize: 0.34,
    muzzle: [0, 0.02, -0.73],
    reloadY: 0.2,
    reloadZ: 0.035,
    reloadX: 0.5,
    reloadRz: -0.52,
    reloadRy: 0.18,
    bobX: 0.0065,
    bobY: 0.009,
    sway: 0.75,
  },
  grenade: {
    scale: 0.92,
    hipPos: [0.36, -0.305, -0.64],
    aimPos: [0.05, -0.333, -0.56],
    hipRot: [0.02, 0.095, -0.03],
    aimRot: [0.012, 0.045, -0.01],
    recoilZ: 0.11,
    recoilY: 0.022,
    recoilX: 0.14,
    recoilRz: 0.05,
    flashSize: 0.6,
    muzzle: [0, 0.01, -0.73],
    reloadY: 0.26,
    reloadZ: 0.04,
    reloadX: 0.58,
    reloadRz: -0.36,
    reloadRy: 0.2,
    bobX: 0.008,
    bobY: 0.012,
    sway: 0.9,
  },
  seeker: {
    scale: 0.86,
    hipPos: [0.41, -0.315, -0.64],
    aimPos: [0.05, -0.279, -0.56],
    hipRot: [0.02, 0.11, -0.03],
    aimRot: [0.014, 0.05, -0.01],
    recoilZ: 0.085,
    recoilY: 0.018,
    recoilX: 0.1,
    recoilRz: 0.038,
    flashSize: 0.48,
    muzzle: [0, 0.085, -0.7],
    reloadY: 0.26,
    reloadZ: 0.04,
    reloadX: 0.6,
    reloadRz: -0.4,
    reloadRy: 0.2,
    bobX: 0.0082,
    bobY: 0.0115,
    sway: 0.9,
  },
  laser: {
    scale: 0.95,
    hipPos: [0.34, -0.3, -0.6],
    aimPos: [0.05, -0.233, -0.54],
    hipRot: [0.015, 0.085, -0.022],
    aimRot: [0.01, 0.045, -0.008],
    recoilZ: 0.022,
    recoilY: 0.005,
    recoilX: 0.018,
    recoilRz: 0.01,
    flashSize: 0.26,
    muzzle: [0, 0.055, -0.79],
    reloadY: 0.2,
    reloadZ: 0.035,
    reloadX: 0.52,
    reloadRz: -0.44,
    reloadRy: 0.16,
    bobX: 0.0062,
    bobY: 0.0086,
    sway: 0.7,
  },
  railgun: {
    scale: 0.96,
    hipPos: [0.39, -0.31, -0.66],
    aimPos: [0.05, -0.258, -0.6],
    hipRot: [0.02, 0.1, -0.025],
    aimRot: [0.012, 0.05, -0.009],
    recoilZ: 0.16,
    recoilY: 0.03,
    recoilX: 0.19,
    recoilRz: 0.06,
    flashSize: 0.62,
    muzzle: [0, 0.06, -0.94],
    reloadY: 0.24,
    reloadZ: 0.04,
    reloadX: 0.56,
    reloadRz: -0.36,
    reloadRy: 0.18,
    bobX: 0.008,
    bobY: 0.011,
    sway: 0.85,
  },
  gravity: {
    scale: 0.98,
    hipPos: [0.42, -0.32, -0.68],
    aimPos: [0.05, -0.275, -0.59],
    hipRot: [0.02, 0.11, -0.03],
    aimRot: [0.012, 0.05, -0.01],
    recoilZ: 0.11,
    recoilY: 0.022,
    recoilX: 0.13,
    recoilRz: 0.045,
    flashSize: 0.5,
    muzzle: [0, 0.07, -0.82],
    reloadY: 0.26,
    reloadZ: 0.04,
    reloadX: 0.6,
    reloadRz: -0.4,
    reloadRy: 0.2,
    bobX: 0.0084,
    bobY: 0.012,
    sway: 0.9,
  },
};

// ---------------------------------------------------------------------------
// WeaponSystem (exported as Launcher for the game loop): 3 viewmodels + state
// ---------------------------------------------------------------------------
export class Launcher {
  constructor(camera, glowTexture) {
    this.camera = camera;
    this.glowTexture = glowTexture;
    this.group = new THREE.Group();
    this.group.name = 'weapon-viewmodels';
    camera.add(this.group);
    this.visible = true;

    this.time = 0;
    this.current = 'rocket';
    this.prevWeapon = 'rocket';
    this.switchT = 0;
    this.recoil = 0;
    this.flash = 0;
    this.flashSeed = 1;
    this.swayX = 0;
    this.swayY = 0;
    this.aimBlend = 0;

    this.states = {};
    this.models = {};
    this._createMaterials();
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      this.states[id] = { def, ammo: def.magSize, reloading: false, reloadT: 0, cooldown: 0 };
      const pose = POSES[id];
      const root = new THREE.Group();
      root.name = `viewmodel-${id}`;
      root.scale.setScalar(pose.scale);
      this.group.add(root);
      const builders = {
        rocket: this._buildRocket,
        nailer: this._buildNailer,
        grenade: this._buildGrenade,
        seeker: this._buildSeeker,
        laser: this._buildLaser,
        railgun: this._buildRailgun,
        gravity: this._buildGravity,
      };
      const model = builders[id].call(this, root, pose);
      model.root = root;
      model.pose = pose;
      model.flashSprite = this._makeFlash(root, pose);
      if (id === 'laser') model.flashSprite.material.color.set(0x8df7ff);
      else if (id === 'seeker') model.flashSprite.material.color.set(0xffc27a);
      else if (id === 'railgun') model.flashSprite.material.color.set(0xfff0c0);
      else if (id === 'gravity') model.flashSprite.material.color.set(0xc9a8ff);
      model.muzzleAnchor = new THREE.Object3D();
      model.muzzleAnchor.position.set(...pose.muzzle);
      root.add(model.muzzleAnchor);
      this.models[id] = model;
    }

    this.reset();
    this._applyTransform(0);
  }

  // ---- state getters (HUD / game use launcher.ammo etc.) ------------------

  get def() {
    return this.states[this.current].def;
  }

  get state() {
    return this.states[this.current];
  }

  get ammo() {
    return this.state.ammo;
  }

  get reloading() {
    return this.state.reloading;
  }

  get cooldown() {
    return this.state.cooldown;
  }

  get reloadProgress() {
    const s = this.state;
    return s.reloading ? clamp(s.reloadT / s.def.reloadTime, 0, 1) : 0;
  }

  get switchProgress() {
    return this.switchT;
  }

  // ---- lifecycle ----------------------------------------------------------

  reset() {
    for (const id of WEAPON_ORDER) {
      const s = this.states[id];
      s.ammo = s.def.magSize;
      s.reloading = false;
      s.reloadT = 0;
      s.cooldown = 0;
      const m = this.models[id];
      if (id === 'grenade' && m.drum) {
        m.drumTarget = 0;
        m.drum.rotation.z = 0;
      }
      m.flashSprite.visible = false;
      m.flashSprite.material.opacity = 0;
    }
    this.current = 'rocket';
    this.prevWeapon = 'rocket';
    this.switchT = 0;
    this.recoil = 0;
    this.flash = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.aimBlend = 0;
    this._syncVisibility();
  }

  setVisible(visible) {
    this.visible = !!visible;
    this._syncVisibility();
    if (!visible) {
      for (const id of WEAPON_ORDER) {
        const sp = this.models[id].flashSprite;
        sp.visible = false;
        sp.material.opacity = 0;
      }
    }
  }

  _syncVisibility() {
    for (const id of WEAPON_ORDER) {
      this.models[id].root.visible = this.visible && id === this.current;
    }
  }

  select(id) {
    if (!WEAPONS[id] || id === this.current) return false;
    const old = this.state;
    if (old.reloading) {
      old.reloading = false;
      old.reloadT = 0;
    }
    this.prevWeapon = this.current;
    this.current = id;
    this.switchT = 1;
    this.recoil = 0;
    this.flash = 0;
    this.aimBlend = 0;
    this.swayX = 0;
    this.swayY = 0;
    for (const key of WEAPON_ORDER) {
      const sp = this.models[key].flashSprite;
      sp.visible = false;
      sp.material.opacity = 0;
    }
    this._syncVisibility();
    return true;
  }

  cycle(dir) {
    const idx = WEAPON_ORDER.indexOf(this.current);
    const next = WEAPON_ORDER[(idx + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length];
    return this.select(next);
  }

  canFire() {
    return !this.reloading && this.cooldown <= 0 && this.ammo > 0 && this.switchT <= 0.2;
  }

  fire() {
    if (!this.canFire()) return false;
    const s = this.state;
    const def = s.def;
    s.ammo--;
    s.cooldown = def.cooldown;
    this.recoil = 1;
    this.flash = 1;
    this.flashSeed = Math.random() * Math.PI * 2;
    if (def.id === 'grenade') {
      const m = this.models.grenade;
      if (m.drum) m.drumTarget += Math.PI / 3;
    }
    if (s.ammo <= 0) this.startReload();
    return true;
  }

  startReload() {
    const s = this.state;
    if (s.reloading || s.ammo >= s.def.magSize) return false;
    s.reloading = true;
    s.reloadT = 0;
    return true;
  }

  getMuzzleWorld(out = _muzzle) {
    return this.models[this.current].muzzleAnchor.getWorldPosition(out);
  }

  // ---- per-frame ----------------------------------------------------------

  update(dt, opts = {}) {
    this.time += dt;
    const s = this.state;
    const def = s.def;

    s.cooldown = Math.max(0, s.cooldown - dt);
    if (s.reloading) {
      s.reloadT += dt;
      if (s.reloadT >= def.reloadTime) {
        s.reloadT = def.reloadTime;
        s.reloading = false;
        s.ammo = def.magSize;
      }
    }
    this.switchT = Math.max(0, this.switchT - dt / 0.26);
    const recoilDecay = def.kind === 'hitscan' || def.kind === 'laser' ? 17 : def.kind === 'rail' ? 7.5 : 9.5;
    this.recoil *= Math.exp(-recoilDecay * dt);
    if (this.recoil < 0.002) this.recoil = 0;
    const flashTime = def.kind === 'laser' ? 0.06 : def.kind === 'hitscan' ? 0.052 : def.kind === 'rail' ? 0.14 : 0.075;
    this.flash = Math.max(0, this.flash - dt / flashTime);

    const aiming = !!opts.aiming;
    this.aimBlend += ((aiming ? 1 : 0) - this.aimBlend) * (1 - Math.exp(-AIM_BLEND_RATE * dt));

    const targetSwayX = clamp((opts.lookDX || 0) * 0.028, -1, 1);
    const targetSwayY = clamp((opts.lookDY || 0) * 0.028, -1, 1);
    const swayLerp = 1 - Math.exp(-12 * dt);
    this.swayX += (targetSwayX - this.swayX) * swayLerp;
    this.swayY += (targetSwayY - this.swayY) * swayLerp;

    // grenade launcher drum advances one chamber per shot
    const gm = this.models.grenade;
    if (gm.drum) gm.drum.rotation.z += (gm.drumTarget - gm.drum.rotation.z) * (1 - Math.exp(-16 * dt));

    this._applyTransform(dt, opts);
  }

  _applyTransform(dt, opts = {}) {
    const id = this.current;
    const model = this.models[id];
    const pose = model.pose;
    const s = this.state;
    const def = s.def;
    const aim = this.aimBlend;
    // ADS steadies the viewmodel: bob/sway/breathing drop to a minimum.
    const moveScale = 1 - 0.82 * aim;
    const breathScale = 1 - 0.72 * aim;

    const px = lerp(pose.hipPos[0], pose.aimPos[0], aim);
    const py = lerp(pose.hipPos[1], pose.aimPos[1], aim);
    const pz = lerp(pose.hipPos[2], pose.aimPos[2], aim);
    const rx = lerp(pose.hipRot[0], pose.aimRot[0], aim);
    const ry = lerp(pose.hipRot[1], pose.aimRot[1], aim);
    const rz = lerp(pose.hipRot[2], pose.aimRot[2], aim);

    const bobAmp = (opts.bobAmp ?? 0) * moveScale;
    const bobPhase = opts.bobPhase ?? 0;
    let x = px + Math.sin(bobPhase) * pose.bobX * bobAmp;
    let y = py - Math.abs(Math.sin(bobPhase)) * pose.bobY * bobAmp;
    let z = pz;

    const sw = pose.sway * moveScale;
    x -= this.swayX * 0.026 * sw;
    y += this.swayY * 0.02 * sw;
    let outRx = rx + this.swayY * 0.055 * sw;
    let outRy = ry - this.swayX * 0.07 * sw;
    let outRz = rz - this.swayX * 0.045 * sw;

    // firing recoil
    const rc = this.recoil;
    z += rc * pose.recoilZ;
    y += rc * pose.recoilY;
    outRx += rc * pose.recoilX;
    outRz += rc * pose.recoilRz;
    outRy += rc * 0.015;

    // weapon swap dip/raise
    if (this.switchT > 0) {
      const e = this.switchT * this.switchT;
      y -= e * 0.26;
      z += e * 0.04;
      outRx += e * 0.45;
      outRz += e * 0.16;
    }

    // reload animation
    if (s.reloading) {
      const t = clamp(s.reloadT / def.reloadTime, 0, 1);
      const sn = Math.sin(Math.PI * t);
      const dip = Math.pow(sn, 1.25);
      const jiggle = Math.sin(t * Math.PI * 6) * 0.014 * (1 - sn) * sn;
      x -= dip * 0.05 + jiggle;
      y -= dip * pose.reloadY;
      z += dip * pose.reloadZ;
      outRx += dip * pose.reloadX;
      outRz += dip * pose.reloadRz;
      outRy += dip * pose.reloadRy;
    }

    // gentle breathing
    y += Math.sin(this.time * 1.7) * 0.0035 * breathScale;
    outRz += Math.sin(this.time * 1.1) * 0.004 * breathScale;

    model.root.position.set(x, y, z);
    model.root.rotation.set(outRx, outRy, outRz);

    // muzzle flash sprite (only for active weapon)
    const sp = model.flashSprite;
    if (this.flash > 0.01) {
      const f = this.flash;
      sp.visible = true;
      sp.material.opacity = Math.pow(f, 0.65);
      sp.material.rotation = this.flashSeed + (1 - f) * 2.4;
      const fs = pose.flashSize * (0.8 + (1 - f) * 0.55);
      sp.scale.setScalar(fs);
      sp.position.set(
        pose.muzzle[0] + Math.sin(this.flashSeed) * 0.03 * (def.kind === 'hitscan' ? 0.5 : 1),
        pose.muzzle[1] + Math.cos(this.flashSeed) * 0.03 * (def.kind === 'hitscan' ? 0.5 : 1),
        pose.muzzle[2] - (1 - f) * 0.12,
      );
    } else {
      sp.visible = false;
    }
  }

  // =========================================================================
  // Viewmodel construction
  // =========================================================================

  _createMaterials() {
    // Shared, cached procedural material kit (see weapon_materials.js).
    this.mats = createWeaponMaterials();
  }

  _flashSprite(root, pose) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffd28a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(pose.muzzle[0], pose.muzzle[1], pose.muzzle[2]);
    sprite.visible = false;
    sprite.renderOrder = 30;
    root.add(sprite);
    return sprite;
  }

  // helper closures used by the individual builders
  _kit(root) {
    const add = (mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      root.add(mesh);
      return mesh;
    };
    const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const zCyl = (rRear, rFront, len, mat, seg = 20) => {
      const geo = new THREE.CylinderGeometry(rRear, rFront, len, seg);
      geo.rotateX(Math.PI / 2); // +Y -> +Z (rear)
      return new THREE.Mesh(geo, mat);
    };
    return { add, box, zCyl };
  }

  _makeFlash(root, pose) {
    return this._flashSprite(root, pose);
  }

  _buildRocket(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);

    // main tube
    add(zCyl(0.078, 0.086, 0.9, m.body), 0, 0, -0.1);
    add(zCyl(0.092, 0.112, 0.11, m.dark), 0, 0, -0.6);
    add(zCyl(0.104, 0.104, 0.026, m.orange), 0, 0, -0.532);
    add(zCyl(0.089, 0.089, 0.028, m.orange), 0, 0, -0.4);
    add(zCyl(0.087, 0.087, 0.022, m.cream), 0, 0, -0.335);
    add(zCyl(0.09, 0.09, 0.04, m.steel), 0, 0, -0.08);
    add(zCyl(0.089, 0.089, 0.026, m.orange), 0, 0, 0.14);
    add(zCyl(0.108, 0.09, 0.1, m.dark), 0, 0, 0.385);
    add(zCyl(0.112, 0.112, 0.028, m.steel), 0, 0, 0.332);
    // copper heat-exchanger windings + hazard warning band + receiver label
    add(zCyl(0.091, 0.091, 0.05, m.copper), 0, 0, 0.235);
    add(zCyl(0.087, 0.087, 0.028, m.hazard), 0, 0, -0.46);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.rocket, 0.105, 0.028), m.label), -0.1015, -0.006, -0.02, 0, -Math.PI / 2, 0);

    // top rail + iron sights
    add(box(0.055, 0.034, 0.56, m.dark), 0, 0.102, -0.07);
    add(box(0.075, 0.05, 0.055, m.dark), 0, 0.135, 0.145);
    add(box(0.018, 0.07, 0.05, m.steel), 0.033, 0.168, 0.145);
    add(box(0.018, 0.07, 0.05, m.steel), -0.033, 0.168, 0.145);
    add(box(0.078, 0.018, 0.05, m.steel), 0, 0.2, 0.145);
    add(box(0.028, 0.1, 0.035, m.steel), 0, 0.16, -0.35);
    add(box(0.048, 0.024, 0.06, m.dark), 0, 0.12, -0.35);
    add(box(0.02, 0.022, 0.03, m.lens), 0, 0.218, -0.35);

    // side plates, bolts, vents
    add(box(0.022, 0.096, 0.3, m.bodyDark), 0.092, -0.006, -0.06);
    for (let i = 0; i < 3; i++) add(box(0.012, 0.016, 0.075, m.dark), 0.106, 0.025 - i * 0.03, -0.14);
    for (const z of [-0.18, 0.06]) add(zCyl(0.016, 0.016, 0.026, m.steel, 10), 0.108, -0.005, z, 0, 0, Math.PI / 2);
    add(box(0.02, 0.08, 0.24, m.bodyDark), -0.09, -0.006, -0.02);

    // under-barrel rail, grip, trigger
    add(box(0.05, 0.036, 0.42, m.dark), 0, -0.098, -0.12);
    add(box(0.072, 0.2, 0.095, m.rubber), 0, -0.175, 0.085, -0.22, 0, 0);
    add(box(0.07, 0.026, 0.12, m.dark), 0, -0.102, 0.02);
    add(box(0.018, 0.06, 0.026, m.steel), 0, -0.098, 0.055, -0.35, 0, 0);
    add(box(0.06, 0.07, 0.035, m.body), 0, -0.14, 0.27, 0.15, 0, 0);
    add(zCyl(0.05, 0.065, 0.03, m.rubber), 0, 0, 0.45);

    return {};
  }

  _buildNailer(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);

    // receiver
    add(box(0.105, 0.15, 0.44, m.body), 0, 0.02, 0.02);
    add(box(0.112, 0.045, 0.2, m.bodyDark), 0, 0.02, 0.11);
    add(box(0.055, 0.036, 0.46, m.dark), 0, 0.112, 0.0);
    // iron sights with orange dot
    add(box(0.07, 0.058, 0.045, m.dark), 0, 0.155, 0.12);
    add(box(0.017, 0.065, 0.05, m.steel), 0.031, 0.186, 0.12);
    add(box(0.017, 0.065, 0.05, m.steel), -0.031, 0.186, 0.12);
    add(box(0.078, 0.017, 0.05, m.steel), 0, 0.218, 0.12);
    add(box(0.026, 0.086, 0.032, m.steel), 0, 0.155, -0.31);
    add(box(0.018, 0.018, 0.028, m.lens), 0, 0.202, -0.31);

    // handguard with amber vent slits
    add(box(0.095, 0.092, 0.27, m.bodyDark), 0, 0.012, -0.335);
    for (let i = 0; i < 3; i++) {
      add(box(0.012, 0.015, 0.085, m.amberPaint), 0.052, 0.038 - i * 0.027, -0.335);
      add(box(0.012, 0.015, 0.085, m.dark), -0.052, 0.038 - i * 0.027, -0.335);
    }
    add(box(0.05, 0.034, 0.34, m.dark), 0, -0.055, -0.28);

    // barrel + copper solenoid + muzzle brake
    add(zCyl(0.03, 0.03, 0.38, m.steel, 12), 0, 0.02, -0.46);
    add(zCyl(0.0345, 0.0345, 0.085, m.copper, 12), 0, 0.02, -0.44);
    add(zCyl(0.052, 0.056, 0.1, m.dark, 12), 0, 0.02, -0.665);
    add(zCyl(0.058, 0.058, 0.022, m.amberPaint, 12), 0, 0.02, -0.62);
    add(zCyl(0.04, 0.04, 0.03, m.steel, 12), 0, 0.02, -0.6);

    // magazine (slightly angled forward)
    add(box(0.065, 0.24, 0.115, m.steel), 0, -0.155, -0.065, 0.2, 0, 0);
    add(box(0.072, 0.032, 0.122, m.amberPaint), 0, -0.262, -0.043, 0.2, 0, 0);
    add(box(0.012, 0.1, 0.06, m.dark), 0.036, -0.15, -0.066, 0.2, 0, 0);
    add(box(0.012, 0.1, 0.06, m.dark), -0.036, -0.15, -0.066, 0.2, 0, 0);

    // grip, trigger guard, trigger
    add(box(0.062, 0.17, 0.082, m.rubber), 0, -0.15, 0.14, -0.28, 0, 0);
    add(box(0.04, 0.02, 0.12, m.dark), 0, -0.085, 0.08);
    add(box(0.018, 0.055, 0.024, m.steel), 0, -0.095, 0.065, -0.32, 0, 0);

    // stock
    add(box(0.052, 0.094, 0.16, m.bodyDark), 0, 0.02, 0.325);
    add(box(0.064, 0.13, 0.035, m.rubber), 0, 0.0, 0.418);
    add(box(0.022, 0.03, 0.17, m.steel), 0, 0.085, 0.34);

    // receiver accents + designation label
    add(box(0.012, 0.018, 0.13, m.amberPaint), 0.055, 0.064, -0.02);
    add(box(0.012, 0.018, 0.13, m.amberPaint), -0.055, 0.064, -0.02);
    add(box(0.013, 0.04, 0.07, m.steel), 0.055, 0.03, 0.055);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.nailer, 0.095, 0.026), m.label), -0.0575, 0.02, 0.115, 0, -Math.PI / 2, 0);

    return {};
  }

  _buildGrenade(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);

    // rear receiver & stock
    add(box(0.12, 0.17, 0.3, m.body), 0, 0.0, 0.2);
    add(box(0.095, 0.115, 0.2, m.bodyDark), 0, -0.02, 0.37);
    add(box(0.11, 0.15, 0.035, m.rubber), 0, -0.02, 0.478);
    add(box(0.13, 0.05, 0.12, m.bodyDark), 0, 0.07, 0.11);

    // barrel
    add(zCyl(0.112, 0.102, 0.42, m.dark, 20), 0, 0.01, -0.36);
    add(zCyl(0.118, 0.118, 0.03, m.orange, 20), 0, 0.01, -0.5);
    add(zCyl(0.115, 0.115, 0.022, m.hazard, 20), 0, 0.01, -0.435);
    add(zCyl(0.117, 0.117, 0.045, m.copper, 20), 0, 0.01, -0.383);
    add(zCyl(0.12, 0.138, 0.095, m.steel, 20), 0, 0.01, -0.6);

    // revolving drum (rotates one chamber per shot)
    const drum = new THREE.Group();
    drum.position.set(0, 0.01, -0.08);
    const drumMain = zCyl(0.135, 0.135, 0.34, m.body, 20);
    drum.add(drumMain);
    const drumRingF = zCyl(0.141, 0.141, 0.028, m.steel, 20);
    drumRingF.position.z = -0.155;
    drum.add(drumRingF);
    const drumRingR = zCyl(0.141, 0.141, 0.028, m.steel, 20);
    drumRingR.position.z = 0.155;
    drum.add(drumRingR);
    const hub = zCyl(0.045, 0.045, 0.365, m.copper, 12);
    drum.add(hub);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const chamber = zCyl(0.044, 0.044, 0.372, m.dark, 10);
      chamber.position.set(Math.cos(a) * 0.073, Math.sin(a) * 0.073, 0);
      drum.add(chamber);
      const roundTip = zCyl(0.03, 0.03, 0.02, m.orange, 8);
      roundTip.position.set(Math.cos(a) * 0.073, Math.sin(a) * 0.073, -0.185);
      drum.add(roundTip);
    }
    root.add(drum);

    // top rail/handle
    add(box(0.045, 0.035, 0.55, m.dark), 0, 0.185, 0.02);
    add(box(0.042, 0.085, 0.055, m.dark), 0, 0.15, 0.22);
    add(box(0.042, 0.085, 0.055, m.dark), 0, 0.15, -0.2);
    add(box(0.065, 0.02, 0.06, m.steel), 0, 0.235, 0.22);
    add(box(0.026, 0.075, 0.032, m.steel), 0, 0.235, -0.23);
    add(box(0.018, 0.018, 0.026, m.lens), 0, 0.282, -0.23);

    // grip + trigger
    add(box(0.075, 0.2, 0.095, m.rubber), 0, -0.17, 0.17, -0.25, 0, 0);
    add(box(0.045, 0.022, 0.13, m.dark), 0, -0.098, 0.12);
    add(box(0.02, 0.06, 0.026, m.steel), 0, -0.108, 0.1, -0.32, 0, 0);

    // side accents, hazard strips + designation label
    add(box(0.014, 0.03, 0.14, m.orange), 0.066, 0.03, 0.19);
    add(box(0.014, 0.03, 0.14, m.orange), -0.066, 0.03, 0.19);
    add(box(0.012, 0.018, 0.09, m.hazard), 0.066, 0.064, 0.19);
    add(box(0.012, 0.018, 0.09, m.hazard), -0.066, 0.064, 0.19);
    add(box(0.016, 0.085, 0.09, m.steel), 0.066, -0.025, 0.14);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.grenade, 0.105, 0.027), m.label), -0.0615, -0.032, 0.22, 0, -Math.PI / 2, 0);

    return { drum, drumTarget: 0 };
  }

  _buildSeeker(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);
    // main housing
    add(box(0.15, 0.16, 0.5, m.body), 0, 0.02, 0.05);
    add(box(0.12, 0.05, 0.28, m.bodyDark), 0, 0.125, 0.08);
    // twin launch tubes with induction coils
    for (const ty of [0.045, 0.145]) {
      add(zCyl(0.072, 0.072, 0.56, m.dark, 16), -0.005, ty, -0.3);
      add(zCyl(0.08, 0.08, 0.035, m.violetPaint, 16), -0.005, ty, -0.55);
      add(zCyl(0.074, 0.074, 0.02, m.steel, 16), -0.005, ty, -0.585);
      add(zCyl(0.076, 0.076, 0.075, m.copper, 16), -0.005, ty, -0.36);
      // missile nose glow peeking out
      add(zCyl(0.045, 0.03, 0.03, m.violetDim, 12), -0.005, ty, -0.596);
    }
    // side targeting pod with violet lens
    add(box(0.07, 0.115, 0.22, m.bodyDark), 0.105, 0.075, -0.12);
    add(zCyl(0.036, 0.036, 0.03, m.violet, 12), 0.105, 0.08, -0.24);
    // top carry handle / sight rail
    add(box(0.05, 0.035, 0.34, m.dark), 0, 0.205, 0.0);
    add(box(0.035, 0.075, 0.045, m.dark), 0, 0.18, 0.18);
    add(box(0.035, 0.075, 0.045, m.dark), 0, 0.18, -0.15);
    // grip + trigger + rear stock
    add(box(0.068, 0.19, 0.09, m.rubber), 0, -0.155, 0.17, -0.26, 0, 0);
    add(box(0.042, 0.022, 0.12, m.dark), 0, -0.092, 0.12);
    add(box(0.02, 0.055, 0.026, m.steel), 0, -0.102, 0.1, -0.32, 0, 0);
    add(box(0.08, 0.11, 0.16, m.bodyDark), 0, 0.02, 0.36);
    add(box(0.095, 0.135, 0.035, m.rubber), 0, -0.005, 0.455);
    // violet accent strips + designation label
    add(box(0.012, 0.025, 0.14, m.violetPaint), 0.077, 0.05, 0.12);
    add(box(0.012, 0.025, 0.14, m.violetPaint), -0.077, 0.05, 0.12);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.seeker, 0.1, 0.027), m.label), -0.0765, -0.02, 0.1, 0, -Math.PI / 2, 0);
    return {};
  }

  _buildLaser(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);
    // rear energy cell / stock
    add(box(0.105, 0.15, 0.36, m.body), 0, 0.02, 0.14);
    add(box(0.09, 0.11, 0.15, m.bodyDark), 0, 0.02, 0.36);
    add(box(0.102, 0.145, 0.03, m.rubber), 0, 0.02, 0.442);
    // glowing energy cell cylinder on the side, held by copper coils
    add(zCyl(0.048, 0.048, 0.24, m.cyanDim, 14), 0.078, 0.01, 0.12);
    add(zCyl(0.054, 0.054, 0.026, m.steel, 14), 0.078, 0.01, 0.0);
    add(zCyl(0.054, 0.054, 0.026, m.steel, 14), 0.078, 0.01, 0.24);
    add(zCyl(0.056, 0.056, 0.035, m.copper, 14), 0.078, 0.01, 0.06);
    add(zCyl(0.056, 0.056, 0.035, m.copper, 14), 0.078, 0.01, 0.18);
    // emitter housing
    add(box(0.12, 0.13, 0.36, m.bodyDark), 0, 0.035, -0.17);
    add(box(0.13, 0.035, 0.22, m.dark), 0, 0.105, -0.17);
    // emitter rails / prongs
    add(box(0.035, 0.045, 0.44, m.steel), -0.048, 0.055, -0.42);
    add(box(0.035, 0.045, 0.44, m.steel), 0.048, 0.055, -0.42);
    add(box(0.085, 0.022, 0.36, m.dark), 0, 0.025, -0.42);
    // focusing coils glowing cyan between copper winding collars
    for (let i = 0; i < 4; i++) {
      add(zCyl(0.052, 0.052, 0.024, m.cyan, 14), 0, 0.055, -0.32 - i * 0.085);
      add(zCyl(0.062, 0.062, 0.022, m.copper, 14), 0, 0.055, -0.354 - i * 0.085);
    }
    // muzzle emitter lens
    add(zCyl(0.034, 0.034, 0.03, m.cyan, 14), 0, 0.055, -0.64);
    add(zCyl(0.048, 0.055, 0.045, m.dark, 14), 0, 0.055, -0.615);
    // top optic
    add(box(0.055, 0.055, 0.16, m.dark), 0, 0.155, -0.08);
    add(box(0.04, 0.03, 0.04, m.cyan), 0, 0.16, -0.16);
    add(box(0.02, 0.055, 0.04, m.steel), -0.035, 0.14, 0.02);
    add(box(0.02, 0.055, 0.04, m.steel), 0.035, 0.14, 0.02);
    // grip / trigger
    add(box(0.066, 0.18, 0.085, m.rubber), 0, -0.14, 0.15, -0.26, 0, 0);
    add(box(0.04, 0.02, 0.12, m.dark), 0, -0.08, 0.1);
    add(box(0.018, 0.05, 0.024, m.steel), 0, -0.09, 0.085, -0.32, 0, 0);
    // hazard bands + designation label
    add(box(0.016, 0.028, 0.1, m.hazard), 0.064, 0.07, -0.11);
    add(box(0.016, 0.028, 0.1, m.hazard), -0.064, 0.07, -0.11);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.laser, 0.11, 0.026), m.label), -0.054, 0.035, 0.17, 0, -Math.PI / 2, 0);
    return {};
  }

  _buildRailgun(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);
    // heavy receiver + rear stock
    add(box(0.15, 0.19, 0.55, m.body), 0, 0.02, 0.06);
    add(box(0.12, 0.14, 0.3, m.bodyDark), 0, 0.02, 0.36);
    add(box(0.14, 0.18, 0.035, m.rubber), 0, 0.02, 0.52);
    add(box(0.17, 0.05, 0.24, m.dark), 0, 0.115, 0.06);
    // twin electromagnetic rails
    add(box(0.045, 0.075, 1.05, m.steel), -0.062, 0.055, -0.72);
    add(box(0.045, 0.075, 1.05, m.steel), 0.062, 0.055, -0.72);
    add(box(0.19, 0.09, 0.22, m.dark), 0, 0.055, -0.34);
    for (let i = 0; i < 5; i++) {
      add(zCyl(0.075, 0.075, 0.045, m.amberHot, 14), 0, 0.055, -0.42 - i * 0.13);
      add(zCyl(0.088, 0.088, 0.016, m.steel, 14), 0, 0.055, -0.49 - i * 0.13);
    }
    add(zCyl(0.05, 0.065, 0.12, m.dark, 14), 0, 0.055, -1.18);
    add(zCyl(0.03, 0.03, 0.06, m.amberHot, 12), 0, 0.055, -1.27);
    // copper collars clamping the twin rails
    add(box(0.055, 0.09, 0.055, m.copper), -0.062, 0.055, -1.06);
    add(box(0.055, 0.09, 0.055, m.copper), 0.062, 0.055, -1.06);
    // top scope + side capacitor + copper coil pack
    add(box(0.075, 0.075, 0.28, m.dark), 0, 0.18, -0.02);
    add(zCyl(0.038, 0.038, 0.06, m.amberHot, 12), 0, 0.18, -0.17);
    add(box(0.07, 0.12, 0.3, m.copper), 0.13, 0.02, 0.02);
    add(zCyl(0.055, 0.055, 0.26, m.copper, 14), -0.115, 0.02, 0.02);
    add(zCyl(0.057, 0.057, 0.018, m.amberHot, 14), -0.115, 0.02, -0.115);
    add(zCyl(0.057, 0.057, 0.018, m.amberHot, 14), -0.115, 0.02, 0.155);
    // grip, trigger, under-rail brace
    add(box(0.075, 0.19, 0.095, m.rubber), 0, -0.16, 0.18, -0.24, 0, 0);
    add(box(0.045, 0.022, 0.13, m.dark), 0, -0.092, 0.12);
    add(box(0.02, 0.058, 0.026, m.steel), 0, -0.102, 0.1, -0.32, 0, 0);
    add(box(0.09, 0.05, 0.5, m.bodyDark), 0, -0.06, -0.56);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.railgun, 0.1, 0.026), m.label), -0.0765, 0.02, 0.24, 0, -Math.PI / 2, 0);
    return {};
  }

  _buildGravity(root, pose) {
    const m = this.mats;
    const { add, box, zCyl } = this._kit(root);
    // bulky containment housing
    add(box(0.22, 0.22, 0.6, m.body), 0, 0.02, 0.08);
    add(box(0.17, 0.16, 0.3, m.bodyDark), 0, 0.02, 0.4);
    add(box(0.18, 0.2, 0.035, m.rubber), 0, 0.02, 0.57);
    // main launcher throat + accelerator rings
    add(zCyl(0.155, 0.175, 0.72, m.dark, 20), 0, 0.03, -0.5);
    add(zCyl(0.195, 0.195, 0.09, m.steel, 20), 0, 0.03, -0.28);
    add(zCyl(0.185, 0.185, 0.055, m.violet, 20), 0, 0.03, -0.42);
    add(zCyl(0.2, 0.2, 0.065, m.steel, 20), 0, 0.03, -0.64);
    add(zCyl(0.185, 0.185, 0.055, m.violet, 20), 0, 0.03, -0.78);
    add(zCyl(0.16, 0.18, 0.1, m.steel, 20), 0, 0.03, -0.9);
    // exposed singularity core in a side cradle, ringed by copper coils
    add(zCyl(0.09, 0.09, 0.34, m.violetDim, 16), -0.19, 0.03, -0.08);
    add(zCyl(0.11, 0.11, 0.035, m.steel, 16), -0.19, 0.03, -0.25);
    add(zCyl(0.11, 0.11, 0.035, m.steel, 16), -0.19, 0.03, 0.09);
    add(zCyl(0.096, 0.096, 0.05, m.copper, 16), -0.19, 0.03, -0.15);
    add(zCyl(0.096, 0.096, 0.05, m.copper, 16), -0.19, 0.03, -0.015);
    add(zCyl(0.065, 0.065, 0.22, m.violet, 14), 0.19, 0.03, -0.02);
    // top targeting rail + optic
    add(box(0.055, 0.04, 0.48, m.dark), 0, 0.17, -0.04);
    add(box(0.09, 0.07, 0.14, m.bodyDark), 0, 0.21, 0.06);
    add(box(0.045, 0.045, 0.05, m.violet), 0, 0.21, -0.02);
    // under-barrel canisters wrapped in a copper winding sleeve
    add(zCyl(0.07, 0.07, 0.42, m.violetDim, 14), 0, -0.155, -0.24);
    add(zCyl(0.075, 0.075, 0.04, m.steel, 14), 0, -0.155, -0.46);
    add(zCyl(0.075, 0.075, 0.04, m.steel, 14), 0, -0.155, -0.02);
    add(zCyl(0.0735, 0.0735, 0.2, m.copper, 14), 0, -0.155, -0.24);
    // grip + trigger
    add(box(0.072, 0.19, 0.095, m.rubber), 0, -0.17, 0.18, -0.25, 0, 0);
    add(box(0.044, 0.022, 0.13, m.dark), 0, -0.098, 0.12);
    add(box(0.02, 0.058, 0.026, m.steel), 0, -0.108, 0.1, -0.32, 0, 0);
    // cyan trim + designation label
    add(box(0.015, 0.028, 0.12, m.cyan), 0.115, 0.07, 0.18);
    add(box(0.015, 0.028, 0.12, m.cyan), -0.115, 0.07, 0.18);
    add(new THREE.Mesh(createWeaponLabelGeometry(WEAPON_LABEL_CELLS.gravity, 0.11, 0.03), m.label), -0.1115, 0.02, 0.22, 0, -Math.PI / 2, 0);
    return {};
  }
}
