import * as THREE from 'three';
import {
  ARENA,
  BARREL,
  CANAL,
  CAR,
  CHAIN_WINDOW,
  CORRIDOR,
  ENEMIES,
  MAX_CHAIN,
  NUM_CHUNKS,
  PLAYER,
  STORAGE_KEY,
  TARGET,
  WEAPONS,
  WEAPON,
  WEAPON_ORDER,
} from './config.js';
import { createGlowTexture } from './textures.js';
import { AudioEngine } from './audio.js';
import { FX } from './effects.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Launcher } from './launcher.js';
import { RocketSystem } from './rockets.js';
import { EnemySystem } from './enemies.js';
import { HUD } from './hud.js';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;

const _vDir = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vOrigin = new THREE.Vector3();
const _vChest = new THREE.Vector3();
const _vMuzzle = new THREE.Vector3();
const _vPoint = new THREE.Vector3();
const _vBeamDir = new THREE.Vector3();
const _vBeamFrom = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

const RANKS = {
  S: 'Ghost of the Core',
  A: 'Clean Extraction',
  B: 'Hard Passage',
  C: 'Scorched Survivor',
};

class Game {
  constructor() {
    this.canvas = $('game');
    this.app = $('app');

    // ---- renderer ---------------------------------------------------------
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch (err) {
      this.fatal('WebGL is not available in this browser. Try enabling hardware acceleration or using a recent desktop browser.');
      throw err;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // ---- scene / camera ---------------------------------------------------
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xc6def0, 110, 330);
    this.camera = new THREE.PerspectiveCamera(WEAPON.fovHip, window.innerWidth / window.innerHeight, 0.03, 960);
    this.scene.add(this.camera);

    // ---- systems ----------------------------------------------------------
    const glowTexture = createGlowTexture();
    this.audio = new AudioEngine();
    this.hud = new HUD();
    this.fx = new FX(this.scene, glowTexture);
    this.world = new World(this.scene, this.renderer, this.fx, this.audio);
    this.player = new Player(this.camera, this.world, this.audio);
    this.launcher = new Launcher(this.camera, glowTexture);
    this.rockets = new RocketSystem(this.scene, glowTexture);
    this.input = new Input(this.canvas);
    this.enemies = new EnemySystem(this);

    // ---- laser beam visuals ----------------------------------------------
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    beamGeo.translate(0, 0.5, 0);
    this.beamCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe8ffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.beamGlowMat = new THREE.MeshBasicMaterial({
      color: 0x24d7ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.beamCore = new THREE.Mesh(beamGeo, this.beamCoreMat);
    this.beamGlow = new THREE.Mesh(beamGeo, this.beamGlowMat);
    this.beamCore.frustumCulled = false;
    this.beamGlow.frustumCulled = false;
    this.beamCore.visible = false;
    this.beamGlow.visible = false;
    this.beamCore.renderOrder = 25;
    this.beamGlow.renderOrder = 24;
    this.scene.add(this.beamCore, this.beamGlow);
    this.beamT = 0;
    this.laserSoundT = -1;
    this.delayedBlasts = [];

    // ---- mutable run state ------------------------------------------------
    this.state = 'menu'; // menu | starting | playing | paused | cleared | dying | victory | defeat
    this.locked = false;
    this.fallback = false;
    this.resuming = false;
    this.expectingUnlock = false;
    this.lockTimeout = null;

    this.menuTime = 0;
    this.elapsed = 0;
    this.finishTime = 0;
    this.score = 0;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.maxChain = 1;
    this.clearTimer = 0;
    this.deathTimer = 0;

    this.fov = WEAPON.fovHip;
    this.damageFlash = 0;
    this.screenFlash = 0;
    this.bufferHeight = 900;

    this.best = this.loadBest();
    this.lastTs = performance.now();

    this._bindUI();
    this._bindPointerLock();
    this._resize();
    window.addEventListener('resize', () => this._resize());

    // initial state: pristine city behind the title screen
    this.state = 'menu';
    this.resetRun();
    this.state = 'menu';
    this.hud.setState('menu');
    this.hud.showOverlay('menu');
    this.hud.setBest(this.best);
    this.launcher.setVisible(false);
    this.updateMenu(0);

    this._installDebugApi();
    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);
  }

  // =========================================================================
  // Setup helpers
  // =========================================================================

  fatal(message) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:32px;background:#07080b;text-align:center;font-family:monospace;line-height:1.6;color:#f3ecdf';
    box.textContent = message;
    document.body.appendChild(box);
  }

  _bindUI() {
    const wire = (id, fn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.resume();
        this.audio.uiClick();
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        fn();
      });
    };
    wire('btn-start', () => this.startNewRun());
    wire('btn-resume', () => this.resumeRun());
    wire('btn-restart-pause', () => this.startNewRun());
    wire('btn-title-pause', () => this.goToMenu());
    wire('btn-restart-win', () => this.startNewRun());
    wire('btn-title-win', () => this.goToMenu());
    wire('btn-restart-lose', () => this.startNewRun());
    wire('btn-title-lose', () => this.goToMenu());
  }

  _bindPointerLock() {
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked) {
        if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
          this.enterPlaying(true);
        } else if (this.state === 'playing' && this.fallback) {
          this.fallback = false;
          this.locked = true;
          this.input.fallbackLook = false;
          this.input.reset();
          this.hud.setFallbackHint(false);
        }
        return;
      }
      if (this.state === 'playing' && !this.expectingUnlock) {
        this.pauseRun();
      }
    });
    document.addEventListener('pointerlockerror', () => {
      if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
        this.enterPlayingFallback();
      }
    });
  }

  _clearLockTimeout() {
    if (this.lockTimeout) {
      clearTimeout(this.lockTimeout);
      this.lockTimeout = null;
    }
  }

  _requestPointerLock() {
    this._clearLockTimeout();
    this.lockTimeout = setTimeout(() => {
      this.lockTimeout = null;
      if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
        this.enterPlayingFallback();
      }
    }, 600);
    try {
      const maybePromise = this.canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          if (this.state === 'starting' || (this.state === 'paused' && this.resuming)) {
            this.enterPlayingFallback();
          }
        });
      }
    } catch (err) {
      this.enterPlayingFallback();
    }
  }

  _releasePointerLock() {
    this._clearLockTimeout();
    this.expectingUnlock = true;
    this.locked = false;
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch (err) {
        /* ignore */
      }
    }
    setTimeout(() => {
      this.expectingUnlock = false;
    }, 140);
  }

  _resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.bufferHeight = size.y;
  }

  // =========================================================================
  // Persistence
  // =========================================================================

  loadBest() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data.score !== 'number' || typeof data.time !== 'number') return null;
      return data;
    } catch (err) {
      return null;
    }
  }

  saveBest(best) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
    } catch (err) {
      /* ignore */
    }
  }

  // =========================================================================
  // Run lifecycle
  // =========================================================================

  resetRun() {
    this.world.reset();
    this.player.reset();
    this.launcher.reset();
    this.rockets.clear();
    this.fx.clear();
    this.input.reset();
    this.input.fallbackLook = false;
    this.hud.resetRun();
    this.hud.setOverlayFx(0, 0);
    this.enemies.reset();

    this.elapsed = 0;
    this.finishTime = 0;
    this.score = 0;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.maxChain = 1;
    this.clearTimer = 0;
    this.deathTimer = 0;
    this.damageFlash = 0;
    this.screenFlash = 0;
    this.delayedBlasts.length = 0;
    this.beamT = 0;
    this.laserSoundT = -1;
    this.hideLaserBeam();
    this.fov = WEAPON.fovHip;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.player.aiming = false;

    this.world.updateShadowFocus(PLAYER.spawn.x, PLAYER.spawn.z);
  }

  startNewRun() {
    this._clearLockTimeout();
    this.audio.resume();
    this.resetRun();

    this.state = 'starting';
    this.resuming = false;
    this.fallback = false;
    this.locked = false;
    this.hud.setState('starting');
    this.hud.showOverlay(null);
    this.player.syncCamera();
    this.launcher.setVisible(true);
    this.camera.fov = WEAPON.fovHip;
    this.camera.updateProjectionMatrix();
    this._requestPointerLock();
  }

  resumeRun() {
    if (this.state !== 'paused') return;
    this.audio.resume();
    this.resuming = true;
    this._requestPointerLock();
  }

  pauseRun() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.player.aiming = false;
    this.fallback = false;
    this.input.fallbackLook = false;
    this.input.reset();
    this.beamT = 0;
    this.hideLaserBeam();
    this._releasePointerLock();
    this.hud.setFallbackHint(false);
    this.hud.openPause(this);
    this.hud.setState('paused');
  }

  goToMenu() {
    if (!['paused', 'victory', 'defeat'].includes(this.state)) return;
    this._clearLockTimeout();
    this.locked = false;
    this.fallback = false;
    this.resuming = false;
    this._releasePointerLock();
    this.resetRun();
    this.state = 'menu';
    this.menuTime = 0;
    this.hud.setState('menu');
    this.hud.showOverlay('menu');
    this.hud.setBest(this.best);
    this.launcher.setVisible(false);
    this.updateMenu(0);
  }

  enterPlaying(locked) {
    this._clearLockTimeout();
    this.state = 'playing';
    this.locked = !!locked;
    this.fallback = !locked;
    this.resuming = false;
    this.input.fallbackLook = !locked;
    this.input.reset();
    this.lastTs = performance.now();
    this.hud.setState('playing');
    this.hud.showOverlay(null);
    this.launcher.setVisible(true);
    this.hud.setFallbackHint(!locked);
    this.audio.resume();
    this.player.syncCamera();
    this.hud.update(this);
  }

  enterPlayingFallback() {
    this.enterPlaying(false);
  }

  // =========================================================================
  // Objective / route helpers
  // =========================================================================

  getRouteInfo() {
    const t = this.world.target;
    const startZ = PLAYER.spawn.z;
    const span = Math.max(1, startZ - t.z);
    const progress = clamp((startZ - this.player.pos.z) / span, 0, 1);
    const dist = Math.hypot(this.player.pos.x - t.x, this.player.pos.z - t.z);
    return {
      progress,
      dist,
      district: this.world.districtNameAt(this.player.pos.z),
      chunk: this.world.chunkIndexAtZ(this.player.pos.z) + 1,
      chunks: NUM_CHUNKS,
    };
  }

  // =========================================================================
  // Laser beam
  // =========================================================================

  hideLaserBeam() {
    this.beamCore.visible = false;
    this.beamGlow.visible = false;
  }

  _setLaserBeam(from, to) {
    _vBeamDir.copy(to).sub(from);
    const len = _vBeamDir.length();
    if (len < 0.15) {
      this.hideLaserBeam();
      return;
    }
    _vBeamDir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(_upVec, _vBeamDir);
    this.beamCore.position.copy(from);
    this.beamCore.quaternion.copy(q);
    this.beamCore.scale.set(0.05, len, 0.05);
    this.beamGlow.position.copy(from);
    this.beamGlow.quaternion.copy(q);
    this.beamGlow.scale.set(0.21, len, 0.21);
    this.beamCore.visible = true;
    this.beamGlow.visible = true;
    this.beamT = 0.09;
    this.beamCoreMat.opacity = 1;
    this.beamGlowMat.opacity = 0.55;
  }

  _updateLaserBeam(dt) {
    if (this.beamT > 0) {
      this.beamT = Math.max(0, this.beamT - dt);
      const k = clamp(this.beamT / 0.09, 0, 1);
      this.beamCoreMat.opacity = 1 * k;
      this.beamGlowMat.opacity = 0.55 * k;
      if (this.beamT <= 0) this.hideLaserBeam();
    }
  }

  // =========================================================================
  // Weapons
  // =========================================================================

  selectWeapon(id) {
    if (this.state !== 'playing') return false;
    if (!this.launcher.select(id)) return false;
    this.audio.weaponSwitch();
    this.hud.update(this);
    return true;
  }

  cycleWeapon(dir) {
    if (this.state !== 'playing') return false;
    const idx = WEAPON_ORDER.indexOf(this.launcher.current);
    const next = WEAPON_ORDER[(idx + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length];
    return this.selectWeapon(next);
  }

  tryReload() {
    if (this.state !== 'playing') return false;
    const def = this.launcher.def;
    if (this.launcher.startReload()) {
      this.audio.reload(def.reloadTime);
      return true;
    }
    return false;
  }

  tryFire() {
    if (this.state !== 'playing') return false;
    if (this.launcher.reloading) return false;
    if (!this.launcher.canFire()) return false;
    const def = this.launcher.def;
    if (!this.launcher.fire()) return false;

    if (def.kind === 'hitscan') {
      this._fireNailer(def);
    } else if (def.kind === 'laser') {
      this._fireLaser(def);
    } else {
      const grenade = def.kind === 'grenade';
      const seeker = def.kind === 'seeker';
      if (grenade) this.audio.grenadeLaunch();
      else if (seeker) this.audio.seekerLaunch();
      else this.audio.fire();
      this.player.kick(def.kickPitch + Math.random() * 0.007, (Math.random() - 0.5) * 0.007);
      this.player.addShake(def.kickShake);

      this.camera.updateMatrixWorld(true);
      this.camera.getWorldDirection(_vDir);
      _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
      _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
      _vOrigin
        .copy(this.camera.position)
        .addScaledVector(_vDir, grenade ? 0.45 : 0.55)
        .addScaledVector(_vRight, 0.075)
        .addScaledVector(_vUp, -0.06);

      this.rockets.spawn(_vOrigin, _vDir, def);
      this.launcher.getMuzzleWorld(_vMuzzle);
      this.fx.muzzle(_vMuzzle, _vDir);
    }

    if (this.launcher.reloading) this.audio.reload(def.reloadTime);
    this.hud.update(this);
    return true;
  }

  _fireNailer(def) {
    this.audio.nailShot();
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const sx = (Math.random() - 0.5) * 2 * def.spread;
    const sy = (Math.random() - 0.5) * 2 * def.spread;
    _vDir.addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();
    _vOrigin.copy(this.camera.position);

    this.player.kick(def.kickPitch + Math.random() * 0.0028, (Math.random() - 0.5) * 0.0045);
    this.player.addShake(def.kickShake + Math.random() * 0.025);

    const hit = this._castHitscan(_vOrigin, _vDir, def.range);
    this._onHitscanHit(hit, def);
    this.launcher.getMuzzleWorld(_vMuzzle);
    this.fx.impactSparks(_vMuzzle, '#ffe0a0', 0.5);
    this.fx.tracer(_vMuzzle, hit.point);
    if (this.launcher.reloading) this.audio.reload(def.reloadTime);
  }

  _fireLaser(def) {
    if (this.elapsed - this.laserSoundT > 0.085) {
      this.audio.laserShot();
      this.laserSoundT = this.elapsed;
    }
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    _vRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _vUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const sx = (Math.random() - 0.5) * 2 * def.spread;
    const sy = (Math.random() - 0.5) * 2 * def.spread;
    _vDir.addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();
    _vOrigin.copy(this.camera.position);

    this.player.kick(def.kickPitch, (Math.random() - 0.5) * 0.0012);
    this.player.addShake(def.kickShake + Math.random() * 0.008);

    const hit = this._castHitscan(_vOrigin, _vDir, def.range);
    this._onHitscanHit(hit, def, true);
    this.launcher.getMuzzleWorld(_vMuzzle);
    this._setLaserBeam(_vMuzzle, hit.point);
    if (hit.type !== 'none' && hit.type !== 'water') {
      this.fx.impactSparks(hit.point, '#8df7ff', 0.4);
    }
  }

  _castHitscan(origin, dir, range) {
    const step = 0.28;
    let t = 0;
    const p = _vPoint;
    while (t < range) {
      t = Math.min(range, t + step);
      p.copy(origin).addScaledVector(dir, t);

      if (this.world.outOfBounds(p, 8, 85)) {
        return { type: 'none', point: p.clone(), distance: t };
      }
      if (this.world.inCanal(p.x, p.z) && p.y <= CANAL.water + 0.03) {
        p.y = CANAL.water + 0.03;
        return { type: 'water', point: p.clone(), distance: t };
      }
      const gh = this.world.groundHeightAt(p.x, p.z);
      if (p.y <= gh + 0.02) {
        p.y = gh + 0.02;
        return { type: 'ground', point: p.clone(), distance: t };
      }
      if (this.world.hitsPerimeter(p, 0.32, 1.45)) {
        p.x = clamp(p.x, -(ARENA.wall - 0.34), ARENA.wall - 0.34);
        p.z = clamp(p.z, this.world.wallMinZ + 0.34, this.world.wallMaxZ - 0.34);
        return { type: 'wall', point: p.clone(), distance: t };
      }
      const block = this.world.blockAtPoint(p);
      if (block) return { type: 'block', point: p.clone(), block, distance: t };

      const enemy = this.enemies.hitscanHit(p, 0.08);
      if (enemy) return { type: 'enemy', point: p.clone(), enemy, distance: t };

      const car = this.world.carHit(p, 0.07);
      if (car) return { type: 'car', point: p.clone(), car, distance: t };

      const barrel = this.world.barrelHit(p, 0.07);
      if (barrel) return { type: 'barrel', point: p.clone(), barrel, distance: t };
    }
    return { type: 'none', point: origin.clone().addScaledVector(dir, range), distance: range };
  }

  _onHitscanHit(hit, def, isLaser = false) {
    const p = hit.point;
    switch (hit.type) {
      case 'block': {
        const res = this.world.applyBulletDamage(hit.block, def.damageBlock, p, _vDir);
        if (res && res.destroyed) {
          if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
          else this.chainCount = 1;
          this.chainTimer = CHAIN_WINDOW;
          if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
          const mult = Math.min(MAX_CHAIN, this.chainCount);
          const points = res.baseScore * mult;
          this.score += points;
          const site = this._topSite(res.sites) || 'BLOCK';
          const sub = [{ text: `${res.destroyedCount} BLOCK${res.destroyedCount === 1 ? '' : 'S'} DOWN${res.collapsed > 0 ? ` · ${res.collapsed} COLLAPSED` : ''}` }];
          if (mult > 1) sub.push({ text: ` · CHAIN ×${mult}`, hot: true });
          this.hud.toast({ site, sub, points });
          this.hud.hitmarker(true);
          this.player.addShake(Math.min(0.75, 0.12 + res.collapsed / 100));
        }
        break;
      }
      case 'enemy': {
        const r = this.enemies.damageEnemy(hit.enemy, def.damageEnemy, _vDir, p);
        if (r.hit) this.hud.hitmarker(r.killed);
        break;
      }
      case 'car': {
        const r = this.world.cars.applyBulletDamage(hit.car, def.damageCar, p, _vDir);
        if (r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        break;
      }
      case 'barrel': {
        const r = this.world.damageBarrel(hit.barrel, def.damageBarrel);
        if (r.hit) {
          this.hud.hitmarker(r.armed);
          if (r.armed) this.audio.armBarrel();
        }
        break;
      }
      case 'water':
        if (!isLaser || Math.random() < 0.3) this.fx.waterSplash(p, 0.42);
        break;
      case 'ground':
      case 'wall':
        if (!isLaser || Math.random() < 0.45) this.fx.dustPuff(p, 0.42);
        break;
      default:
        break;
    }
  }

  // =========================================================================
  // Projectiles & explosions
  // =========================================================================

  onProjectileImpact(projectile, impact, hitPos) {
    if (!['playing', 'cleared', 'dying'].includes(this.state)) return;
    if (impact.type === 'out') return;
    const def = projectile.def;
    const grenade = def.kind === 'grenade';
    const seeker = def.kind === 'seeker';
    const source = grenade ? 'grenade' : seeker ? 'seeker' : 'rocket';

    let directKey = null;
    let directCarId = null;
    const pos = hitPos.clone();
    if (impact.type === 'block' && impact.block) {
      directKey = impact.block.key;
    } else if (impact.type === 'barrel' && impact.barrel) {
      pos.set(impact.barrel.x, impact.barrel.y + 0.68, impact.barrel.z);
    } else if (impact.type === 'car' && impact.car) {
      directCarId = impact.car.id;
      pos.copy(impact.car.pos);
    } else if (impact.type === 'enemy' && impact.enemy) {
      pos.copy(impact.enemy.pos);
    } else if (impact.type === 'water') {
      this.fx.waterSplash(pos, grenade ? 1.15 : 1.5);
    }

    this.detonate(pos, {
      radius: def.blastRadius,
      damage: def.blastDamage,
      directKey,
      directCarId,
      directBonus: def.directBonus ?? 0,
      selfDamage: def.selfDamage ?? 0,
      source,
    });

    // GL-4 cluster munition: two delayed secondary detonations around the main blast
    if (grenade && def.cluster) {
      const c = def.cluster;
      const baseAng = Math.random() * Math.PI * 2;
      for (let i = 0; i < c.count; i++) {
        const ang = baseAng + (i / c.count) * Math.PI * 2;
        const p = pos.clone();
        p.x += Math.cos(ang) * c.offset;
        p.z += Math.sin(ang) * c.offset;
        p.y = Math.max(0.55, pos.y * 0.75 + 0.5);
        this.delayedBlasts.push({
          delay: c.delay * (i + 1),
          pos: p,
          spec: {
            radius: c.radius,
            damage: c.damage,
            directKey: null,
            directCarId: null,
            directBonus: 0,
            selfDamage: 0,
            source: 'grenade',
            cluster: true,
          },
        });
      }
    }
  }

  onProjectileBounce(pos, def, speed) {
    if (this.fx && Math.random() < 0.8) this.fx.dustPuff(pos, 0.55);
    if (speed > 3) this.audio.land(Math.min(0.45, speed / 20));
  }

  detonateBarrel(barrel) {
    if (!barrel || barrel.dead) return;
    this.world.killBarrel(barrel);
    const pos = new THREE.Vector3(barrel.x, barrel.y + 0.64, barrel.z);
    this.detonate(pos, {
      radius: BARREL.blastRadius,
      damage: BARREL.blastDamage,
      directKey: null,
      directCarId: null,
      directBonus: 0,
      selfDamage: BARREL.selfDamage,
      source: 'barrel',
    });
  }

  detonateCar(car) {
    if (!car || !car.alive) return;
    const pos = car.pos.clone();
    this.world.cars.kill(car);
    this.detonate(pos, {
      radius: CAR.blastRadius,
      damage: CAR.blastDamage,
      directKey: null,
      directCarId: null,
      directBonus: 0,
      selfDamage: CAR.selfDamage,
      source: 'car',
    });
  }

  /** Called when the player destroys an air drone or ground walker. */
  onEnemyKilled(enemy) {
    this.score += enemy.score;
    this.hud.toast({
      site: `${enemy.spec.name || 'HOSTILE'} DOWN`,
      sub: enemy.ground ? 'ASSAULT WALKER NEUTRALIZED' : 'ROGUE DRONE NEUTRALIZED',
      points: enemy.score,
    });
    this.hud.hitmarker(true);
  }

  /** Spawn telegraph warning: marker beam goes up + HUD callout. */
  onEnemySpawnWarning(typeId, pos) {
    const spec = ENEMIES.types[typeId];
    if (!spec) return;
    const dx = pos.x - this.player.pos.x;
    const dz = pos.z - this.player.pos.z;
    const dist = Math.round(Math.hypot(dx, dz));
    let bearing;
    if (Math.abs(dz) > Math.abs(dx)) bearing = dz < 0 ? 'NORTH' : 'SOUTH';
    else bearing = dx < 0 ? 'WEST' : 'EAST';
    this.hud.toast({
      site: `⚠ ${spec.name} INBOUND`,
      sub: [{ text: `SPAWN SIGNAL · ${dist}m ${bearing} · ${spec.ground ? 'GROUND UNIT' : 'AERIAL UNIT'}` }],
      points: null,
    });
  }

  /** Damage to the player from drones / drone charges. */
  hurtPlayer(amount, fromPos, knock = 4, flash = 0.5) {
    if (this.state !== 'playing') return;
    if (amount <= 0) return;
    const p = this.player.pos;
    let kx = p.x - fromPos.x;
    let kz = p.z - fromPos.z;
    const len = Math.hypot(kx, kz) || 1;
    kx /= len;
    kz /= len;
    const died = this.player.damage(amount, kx * knock, kz * knock, 1.2 + knock * 0.25);
    this.player.addShake(Math.min(0.55, 0.1 + amount * 0.016));
    this.damageFlash = Math.min(1, this.damageFlash + flash);
    this.screenFlash = Math.max(this.screenFlash, flash * 0.35);
    this.hud.healthHit();
    this.audio.hurt();
    if (died) this.beginDeath();
  }

  /**
   * Rogue drone charges (and drone death pops): they damage blocks, cars,
   * barrels and — with falloff — the player, but don't award demolition points.
   */
  enemyExplode(pos, opts = {}) {
    const radius = opts.radius ?? 3.0;
    const active = this.state === 'playing';
    const res = this.world.applyExplosion(pos, radius, opts.blockDamage ?? 60, {});
    if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();

    const dist = this.camera.position.distanceTo(pos);
    const power = opts.death ? 0.82 : 0.76;
    this.fx.explosion(pos, radius * 0.92, { power });
    this.audio.explosion(dist, opts.death ? 0.82 : 0.7);
    const prox = clamp(1 - dist / 28, 0, 1);
    this.player.addShake(Math.max(prox * 0.55, Math.min(0.55, res.collapsed / 130)));

    if (opts.playerDamage > 0 && this.state === 'playing') {
      _vChest.set(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z);
      const d = _vChest.distanceTo(pos);
      const fall = Math.pow(Math.max(0, 1 - d / (radius * 1.1)), 1.3);
      const dmg = opts.playerDamage * fall;
      if (dmg > 0.6) this.hurtPlayer(dmg, pos, 2.2 + fall * 3.2, 0.28 + fall * 0.45);
    }
  }

  /**
   * Core destruction event: damages the world, scores, chains, plays the
   * fireworks, hurts the player if they stood too close.
   */
  detonate(pos, spec) {
    const active = this.state === 'playing';
    const isBarrel = spec.source === 'barrel';
    const isCar = spec.source === 'car';
    const isGrenade = spec.source === 'grenade';
    const isSeeker = spec.source === 'seeker';
    const isCluster = !!spec.cluster;
    const res = this.world.applyExplosion(pos, spec.radius, spec.damage, {
      directKey: spec.directKey || null,
      directCarId: spec.directCarId || null,
      directBonus: spec.directBonus ?? 0,
      barrelBoom: isBarrel,
    });

    if (isBarrel) {
      res.baseScore += BARREL.score;
      res.sites['FUEL DRUM'] = (res.sites['FUEL DRUM'] || 0) + 1;
    }
    if (isCar) {
      res.baseScore += CAR.score;
      res.sites['VEHICLE'] = (res.sites['VEHICLE'] || 0) + 1;
    }
    if (res.armed > 0 || res.carsArmed > 0) this.audio.armBarrel();

    // drones caught in the blast (may trigger death pops + kill toasts)
    const enemyRes = this.enemies.applyExplosion(pos, spec.radius, spec.damage, isCar ? 0.9 : 1.0);

    // ---- score + chain
    const destructive = res.destroyedCount > 0 || isBarrel || isCar;
    if (destructive) {
      if (this.chainTimer > 0) this.chainCount = Math.min(MAX_CHAIN, Math.max(1, this.chainCount) + 1);
      else this.chainCount = 1;
      this.chainTimer = CHAIN_WINDOW;
      if (this.chainCount > this.maxChain) this.maxChain = this.chainCount;
      const mult = Math.min(MAX_CHAIN, this.chainCount);
      const points = res.baseScore * mult;
      this.score += points;

      let site = this._topSite(res.sites);
      if (isBarrel) {
        if (res.destroyedCount === 0) site = 'FUEL DRUM';
        else if (res.sites['FUEL DRUM'] >= 2) site = 'FUEL DRUM CHAIN';
        else site = `${site || 'FUEL DRUM'} · DRUM CHAIN`;
      } else if (isCar) {
        if (res.destroyedCount === 0) site = 'VEHICLE';
        else site = `${site || 'VEHICLE'} · VEHICLE BLAST`;
      }

      const parts = [];
      if (res.destroyedCount > 0) parts.push(`${res.destroyedCount} BLOCK${res.destroyedCount === 1 ? '' : 'S'} DOWN`);
      if (res.collapsed > 0) parts.push(`${res.collapsed} COLLAPSED`);
      if (res.armed > 0) parts.push(`${res.armed} DRUM${res.armed === 1 ? '' : 'S'} ARMED`);
      if (res.carsArmed > 0) parts.push(`${res.carsArmed} VEHICLE${res.carsArmed === 1 ? '' : 'S'} COOKING`);
      if (isCar) parts.push('VEHICLE DETONATED');
      const sub = [];
      if (parts.length) sub.push({ text: parts.join(' · ') });
      if (mult > 1) sub.push({ text: `${parts.length ? ' · ' : ''}CHAIN ×${mult}`, hot: true });
      if (!isCluster) this.hud.toast({ site: site || 'BLAST', sub, points });
    }

    // ---- fireworks + sound
    const power = isCluster ? 0.98 : isCar ? 1.16 : isBarrel ? 1.07 : isGrenade ? 1.28 : isSeeker ? 1.05 : 1.0;
    const radiusScale = isCluster ? 0.98 : isCar ? 1.07 : isBarrel ? 1.03 : isGrenade ? 1.16 : isSeeker ? 1.0 : 1.0;
    this.fx.explosion(pos, spec.radius * radiusScale, { power });
    const dist = this.camera.position.distanceTo(pos);
    const prox = clamp(1 - dist / 30, 0, 1);
    const collapseShake = Math.min(0.95, res.collapsed / 95);
    const proxShake = isCar ? 0.98 : isBarrel ? 0.92 : isGrenade ? 0.92 : isSeeker ? 0.78 : 0.76;
    this.player.addShake(Math.max(prox * proxShake, collapseShake));
    this.screenFlash = Math.max(this.screenFlash, clamp(1 - dist / 18, 0, 1) * (isCluster ? 0.38 : 0.52));
    this.audio.explosion(dist, isCluster ? 0.92 : isCar ? 1.16 : isBarrel ? 1.08 : isGrenade ? 1.18 : isSeeker ? 1.03 : 1.0);

    if (!isCluster) {
      if (res.destroyedCount > 0 || enemyRes.kills > 0) {
        this.hud.hitmarker(true);
      } else if (res.directHit || res.directCarHit) {
        this.hud.hitmarker(false);
      }
    }

    // ---- self damage + knockback
    if (this.state === 'playing' && spec.selfDamage > 0) {
      _vChest.set(this.player.pos.x, this.player.pos.y + 1.0, this.player.pos.z);
      const d = _vChest.distanceTo(pos);
      const rSelf = spec.radius * 0.9;
      const falloff = Math.pow(Math.max(0, 1 - d / rSelf), 1.25);
      if (falloff > 0.02) {
        const dmg = spec.selfDamage * falloff;
        let kx = _vChest.x - pos.x;
        let kz = _vChest.z - pos.z;
        const kl = Math.hypot(kx, kz) || 1;
        kx /= kl;
        kz /= kl;
        const kb = WEAPON.maxSelfKnockback * falloff + 2.4;
        const died = this.player.damage(dmg, kx * kb, kz * kb, 3.4 + 4.6 * falloff);
        this.damageFlash = Math.min(1, this.damageFlash + 0.32 + falloff * 0.78);
        this.screenFlash = Math.max(this.screenFlash, falloff * 0.45);
        this.hud.healthHit();
        if (falloff > 0.2) this.audio.hurt();
        if (died) {
          this.beginDeath();
          return;
        }
      }
    }

  }

  _topSite(sites) {
    let best = null;
    let bestCount = 0;
    for (const [name, count] of Object.entries(sites)) {
      if (name === 'FUEL DRUM' || name === 'VEHICLE') continue;
      if (count > bestCount) {
        best = name;
        bestCount = count;
      }
    }
    return best;
  }

  beginClear() {
    if (this.state !== 'playing') return;
    this.state = 'cleared';
    this.clearTimer = 0;
    this.finishTime = this.elapsed;
    this.player.aiming = false;
    this.input.reset();
    this.hud.setFallbackHint(false);
  }

  beginDeath() {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.deathTimer = 0.7;
    this.finishTime = this.elapsed;
    this.player.aiming = false;
    this.player.dead = true;
    this.input.reset();
    this.hud.setFallbackHint(false);
  }

  rankFor(time, health) {
    if (time <= 300 && health >= 45) return 'S';
    if (time <= 480) return 'A';
    if (time <= 720) return 'B';
    return 'C';
  }

  showVictory() {
    if (this.state !== 'cleared') return;
    this.state = 'victory';
    this._releasePointerLock();
    this.input.reset();
    this.hud.setFallbackHint(false);

    const rank = this.rankFor(this.finishTime, this.player.health);
    const isNewBest = !this.best || this.score > this.best.score;
    if (isNewBest) {
      this.best = {
        score: Math.round(this.score),
        time: Math.round(this.finishTime * 10) / 10,
        chain: this.maxChain,
        rank,
        health: Math.round(this.player.health),
      };
      this.saveBest(this.best);
      this.hud.setBest(this.best);
    }

    this.hud.openVictory({
      score: this.score,
      time: this.finishTime,
      chain: this.maxChain,
      destroyed: this.world.destroyedCount,
      rank,
      rankLabel: RANKS[rank],
      isNewBest,
    });
    this.hud.setState('victory');
    this.audio.win();
  }

  showDefeat() {
    if (this.state !== 'dying') return;
    this.state = 'defeat';
    this._releasePointerLock();
    this.input.reset();
    this.hud.setFallbackHint(false);
    this.hud.openDefeat({
      score: this.score,
      time: this.finishTime,
      progress: this.getRouteInfo().progress,
      chain: this.maxChain,
    });
    this.hud.setState('defeat');
    this.audio.lose();
  }

  // =========================================================================
  // Main loop
  // =========================================================================

  _frame() {
    requestAnimationFrame(this._frame);
    const now = performance.now();
    let dt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    if (this.input.wasPressed('KeyM')) {
      const muted = this.audio.toggleMute();
      if (['playing', 'cleared', 'dying'].includes(this.state)) {
        this.hud.toast({
          site: muted ? 'AUDIO MUTED' : 'AUDIO ON',
          sub: muted ? 'PRESS M TO BRING THE NOISE BACK' : 'TURN IT UP',
          points: null,
        });
      }
    }
    if (this.input.wasPressed('Escape') && this.state === 'playing') {
      this.pauseRun();
    }

    if (this.state === 'playing' || this.state === 'cleared' || this.state === 'dying') {
      this.stepSimulation(dt);
    } else if (this.state === 'menu') {
      this.updateMenu(dt);
    }

    // sky dome follows the camera so the corridor never leaves it behind
    if (this.world.sky) this.world.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  stepSimulation(dt) {
    const active = this.state === 'playing';
    const input = this.input;
    const player = this.player;

    if (active) {
      this.elapsed += dt;
      if (this.chainTimer > 0) {
        this.chainTimer -= dt;
        if (this.chainTimer <= 0) {
          this.chainTimer = 0;
          this.chainCount = 0;
        }
      }
    }

    // ---- look -------------------------------------------------------------
    let lookDX = 0;
    let lookDY = 0;
    if (active) {
      if (this.locked) {
        lookDX = input.mouseDX;
        lookDY = input.mouseDY;
        const sens = WEAPON.mouseSensitivity * (this.camera.fov / WEAPON.fovHip);
        if (lookDX !== 0 || lookDY !== 0) player.applyLook(lookDX, lookDY, sens);
      } else if (this.fallback) {
        const ax = (input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('ArrowLeft') ? 1 : 0);
        const ay = (input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('ArrowUp') ? 1 : 0);
        if (ax !== 0 || ay !== 0) {
          player.addLook(-ax * 2.15 * dt, -ay * 1.55 * dt);
          lookDX = ax * 12;
          lookDY = ay * 9;
        }
      }
      player.aiming = !!input.right;
    } else {
      player.aiming = false;
    }

    // ---- weapon input -----------------------------------------------------
    if (active) {
      if (input.wasPressed('Digit1')) this.selectWeapon('rocket');
      else if (input.wasPressed('Digit2')) this.selectWeapon('nailer');
      else if (input.wasPressed('Digit3')) this.selectWeapon('grenade');
      else if (input.wasPressed('Digit4')) this.selectWeapon('seeker');
      else if (input.wasPressed('Digit5')) this.selectWeapon('laser');
      else if (input.wasPressed('KeyQ')) this.cycleWeapon(1);
      if (input.wheel !== 0) this.cycleWeapon(input.wheel > 0 ? 1 : -1);

      if (input.wasPressed('KeyR')) this.tryReload();

      const kind = this.launcher.def.kind;
      const auto = kind === 'hitscan' || kind === 'laser';
      let wantsFire = false;
      if (this.locked) {
        wantsFire = auto ? input.left : input.leftPressed;
      } else {
        wantsFire = auto
          ? input.left || input.isDown('KeyF') || input.wasPressed('KeyF')
          : input.leftPressed || input.wasPressed('KeyF');
      }
      if (wantsFire) this.tryFire();
    }

    // ---- player physics / camera base ------------------------------------
    player.update(dt, input, active);

    // stream chunks around the player, then keep shadows on the action
    this.world.updateChunks(player.pos.z);
    this.world.updateShadowFocus(player.pos.x, player.pos.z);

    // extraction objective: step into the beacon courtyard
    if (this.state === 'playing') {
      const t = this.world.target;
      if (
        this.world.chunks.has(t.chunk) &&
        Math.hypot(player.pos.x - t.x, player.pos.z - t.z) <= t.radius &&
        player.pos.y > -0.5 &&
        player.pos.y < 4.5
      ) {
        t.reached = true;
        this.hud.toast({
          site: 'EXTRACTION REACHED',
          sub: [{ text: 'ROUTE COMPLETE · OBJECTIVE SECURED' }],
          points: null,
        });
        this.beginClear();
      }
    }

    // ---- FOV --------------------------------------------------------------
    const fovTarget = !active
      ? WEAPON.fovHip
      : player.aiming
        ? this.launcher.def.fovAim
        : player.sprinting && player.speed2d > 4.2
          ? WEAPON.fovSprint
          : WEAPON.fovHip;
    const fovLerp = 1 - Math.exp(-(player.aiming ? 18 : 9) * dt);
    this.fov += (fovTarget - this.fov) * fovLerp;
    if (Math.abs(this.camera.fov - this.fov) > 0.001) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    // ---- viewmodel, projectiles, world, fuses, enemies --------------------
    this.launcher.update(dt, {
      aiming: player.aiming,
      lookDX,
      lookDY,
      bobAmp: player.bobAmp,
      bobPhase: player.bobPhase,
      moving: player.moving,
      grounded: player.grounded,
      sprinting: player.sprinting,
    });

    this.rockets.update(dt, this);

    // delayed GL-4 cluster bomblets
    for (let i = this.delayedBlasts.length - 1; i >= 0; i--) {
      const b = this.delayedBlasts[i];
      b.delay -= dt;
      if (b.delay <= 0) {
        this.delayedBlasts.splice(i, 1);
        this.detonate(b.pos, b.spec);
      }
    }

    this.world.update(dt);
    this._updateLaserBeam(dt);

    for (const barrel of this.world.barrels) {
      if (barrel.dead || !barrel.armed) continue;
      barrel.fuse -= dt;
      if (barrel.fuse <= 0) this.detonateBarrel(barrel);
    }
    for (const car of this.world.cars.list) {
      if (!car.alive || !car.armed) continue;
      car.fuse -= dt;
      if (car.fuse <= 0) this.detonateCar(car);
    }

    this.enemies.update(dt);

    // ---- fx + screen feedback --------------------------------------------
    this.fx.update(dt, this.camera, this.bufferHeight);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.0);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 4.6);

    let lowPulse = 0;
    if (this.state !== 'victory' && this.state !== 'defeat' && player.health < 35) {
      const factor = 1 - player.health / 35;
      lowPulse = factor * (0.22 + 0.11 * Math.sin(this.elapsed * 6.4 + player.time * 2.0));
    }
    const damageOpacity = clamp(Math.max(this.damageFlash, lowPulse) + (this.damageFlash > 0.05 ? 0.06 : 0), 0, 1);
    this.hud.setOverlayFx(damageOpacity, this.screenFlash);

    // ---- transitions ------------------------------------------------------
    if (this.state === 'cleared') {
      this.clearTimer += dt;
      if (this.clearTimer >= 1.9) this.showVictory();
    } else if (this.state === 'dying') {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) this.showDefeat();
    }

    this.hud.update(this);
  }

  updateMenu(dt) {
    this.menuTime += dt;
    // slow aerial arc over the whole district
    const a = 0.5 + Math.sin(this.menuTime * 0.055) * 0.2;
    const r = 93;
    this.camera.position.set(Math.sin(a) * r, 31 + Math.sin(this.menuTime * 0.09) * 1.8, Math.cos(a) * r + 4);
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(-1.5, 15.5, -14);
    this.launcher.setVisible(false);
    if (this.world.updateShadowFocus) this.world.updateShadowFocus(0, -2);
    this.world.time += dt;
    if (this.world.skyMat) this.world.skyMat.uniforms.uTime.value = this.world.time;
    if (this.world.waterTex) {
      this.world.waterTex.offset.x = (this.world.waterTex.offset.x + dt * 0.008) % 1;
      this.world.waterTex.offset.y = Math.sin(this.world.time * 0.25) * 0.02;
    }
    this.world.barrelMats.beacon.emissiveIntensity = 1.6 + Math.sin(this.world.time * 2.6) * 0.3;
    this.fx.update(dt, this.camera, this.bufferHeight);
  }

  // =========================================================================
  // Debug / automation API (window.__BREAKPOINT__)
  // =========================================================================

  debugStart() {
    this._clearLockTimeout();
    this.resetRun();
    this.state = 'starting';
    this.enterPlaying(false);
  }

  debugExplode(x, y, z, opts = {}) {
    const pos = new THREE.Vector3(x, y, z);
    const spec = {
      radius: opts.radius ?? WEAPON.blastRadius,
      damage: opts.damage ?? WEAPON.blastDamage,
      directKey: opts.directKey ?? null,
      directCarId: opts.directCarId ?? null,
      directBonus: opts.directBonus ?? 0,
      selfDamage: opts.selfDamage ?? 0,
      source: opts.source ?? 'rocket',
    };
    this.detonate(pos, spec);
    return this.getDebugState();
  }

  debugExplodeAhead(dist = 9) {
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_vDir);
    const p = this.camera.position.clone().addScaledVector(_vDir, dist);
    return this.debugExplode(p.x, Math.max(0.4, p.y), p.z, { selfDamage: 0 });
  }

  debugEnemyExplode(x, y, z, opts = {}) {
    this.enemyExplode(new THREE.Vector3(x, y, z), opts);
    return this.getDebugState();
  }

  getDebugState() {
    const route = this.getRouteInfo();
    return {
      state: this.state,
      district: route.district,
      chunk: route.chunk,
      routeProgress: route.progress,
      targetDistance: route.dist,
      targetReached: this.world.target.reached,
      loadedChunks: [...this.world.chunks.keys()].sort(),
      pendingSpawns: this.enemies.pending.length,
      beamVisible: this.beamCore.visible,
      destroyedTotal: this.world.destroyedCount,
      regenDelay: this.player.regenDelay,
      regenerating: !!this.player.regenerating,
      locked: this.locked,
      fallback: this.fallback,
      score: this.score,
      elapsed: this.elapsed,
      finishTime: this.finishTime,
      blocksRemaining: this.world.blocks.size,
      totalBlocks: this.world.totalBlocks,
      destroyed: this.world.destroyedCount,
      progress: this.world.progress,
      chainCount: this.chainCount,
      chainTimer: this.chainTimer,
      maxChain: this.maxChain,
      health: this.player.health,
      weapon: this.launcher.current,
      ammo: this.launcher.ammo,
      magSize: this.launcher.def.magSize,
      reloading: this.launcher.reloading,
      cooldown: this.launcher.cooldown,
      player: {
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
      },
      barrelsAlive: this.world.barrels.filter((b) => !b.dead).length,
      barrelsArmed: this.world.barrels.filter((b) => b.armed && !b.dead).length,
      carsAlive: this.world.cars.list.filter((c) => c.alive).length,
      carsArmed: this.world.cars.list.filter((c) => c.alive && c.armed).length,
      enemiesAlive: this.enemies.count,
      enemyProjectiles: this.enemies.projectiles.length,
      falling: this.world.falling.length,
      rockets: this.rockets.rockets.length,
      best: this.best,
    };
  }

  _installDebugApi() {
    const game = this;
    window.__BREAKPOINT__ = {
      game,
      start: () => game.debugStart(),
      fire: () => game.tryFire(),
      reload: () => game.tryReload(),
      selectWeapon: (id) => {
        const ok = game.launcher.select(id);
        if (ok) game.audio.weaponSwitch();
        return ok;
      },
      explodeAt: (x, y, z, opts) => game.debugExplode(x, y, z, opts),
      explodeAhead: (dist, opts) => game.debugExplodeAhead(dist ?? 9, opts),
      enemyExplodeAt: (x, y, z, opts) => game.debugEnemyExplode(x, y, z, opts),
      spawnEnemy: (type = 'scout', x = null, y = null, z = null) => {
        let pos = null;
        if (x !== null && z !== null) {
          const gy = game.world.groundHeightAt(x, z);
          const spec = ENEMIES.types[type] || ENEMIES.types.scout;
          pos = { x, y: y !== null ? y : gy + (spec.ground ? spec.centerH : spec.hover), z, groundY: gy };
        }
        const e = game.enemies._spawnEnemy(type, pos);
        if (!e) return null;
        e.spawning = false;
        e.spawnT = 1;
        e.root.scale.setScalar(e.spec.scale);
        return e.id;
      },
      hurt: (amount) => game.hurtPlayer(amount, new THREE.Vector3(game.player.pos.x, game.player.pos.y, game.player.pos.z - 1), 2, 0.5),
      queueSpawn: (type = 'scout') => {
        const pos = game.enemies._pickSpawn(type);
        if (!pos) return null;
        game.enemies._queueSpawn(type, pos, 1.0);
        return pos;
      },
      setPlayer: (x, z, yaw = 0, pitch = 0, y = null) => {
        game.world.updateChunks(z);
        const py = y === null || y === undefined ? game.world.groundHeightAt(x, z) : y;
        game.player.pos.set(x, py, z);
        game.player.vel.set(0, 0, 0);
        game.player.yaw = yaw;
        game.player.pitch = pitch;
        game.player.grounded = true;
        game.player.wasInWater = false;
        game.player.syncCamera();
      },
      forceWin: () => {
        game.beginClear();
      },
      forceLose: () => {
        game.hurtPlayer(999, new THREE.Vector3(game.player.pos.x, game.player.pos.y, game.player.pos.z - 1), 0, 0.6);
      },
      state: () => game.getDebugState(),
      enemies: () => game.enemies,
      world: game.world,
      fx: game.fx,
      carSystem: game.world.cars,
      integrity: () => game.world.integrityCheck(),
    };
  }
}

// Boot once the DOM is ready (script is deferred, so this is immediate).
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new Game());
} else {
  new Game();
}
