import { Vector3 } from 'three';
import { MAX_CHAIN, PLAYER, SUPPORT, SUPPORT_ORDER, WEAPONS, WEAPON_ORDER } from './config.js';
import { getPreset } from './difficulty.js';

const $ = (id) => document.getElementById(id);
const _owWorld = new Vector3();
const _owCam = new Vector3();
const DEATH_RING_LENGTH = 2 * Math.PI * 52;
const TOAST_MAX = 3;
const TOAST_DEDUPE_MS = 800;
const TOAST_POINTS_MS = 1800;
const TOAST_EVENT_MS = 2400;
const TOAST_OUT_MS = 220;
const INCOMING_HOLD_MS = 2400;

function compactProgressText(text) {
  return String(text || '')
    .replace(/^SECTORS CLEARED\s*/i, '')
    .replace(/\s*·\s*/g, ' · ')
    .trim();
}

function compactCheckpointText(text) {
  const raw = String(text || '').trim();
  if (!raw || /^NO CHECKPOINT/i.test(raw)) return 'NO CHECKPOINT';
  const match = raw.match(/^CHECKPOINT\s+\d+\/\d+\s*·\s*(.+)$/i);
  if (match) return `CHECKPOINT · ${match[1].toUpperCase()}`;
  return raw.toUpperCase();
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

export function formatTime(sec, tenths = false) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const whole = Math.floor(s % 60);
  const base = `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}`;
  if (tenths) return `${base}.${Math.floor((s % 1) * 10)}`;
  return base;
}

export function formatScore(n) {
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}

export class HUD {
  constructor() {
    this.app = $('app');
    this.overlays = {
      menu: $('overlay-menu'),
      pause: $('overlay-pause'),
      victory: $('overlay-victory'),
      defeat: $('overlay-defeat'),
    };
    this.toasts = $('toasts');
    this.toastTimers = new Set();
    this.incomingAlert = $('incoming-alert');
    this.incomingCount = $('incoming-count');
    this.incomingLatest = $('incoming-latest');
    this.incomingCountValue = 0;
    this.incomingTimer = null;
    this._toastSeen = new Map();

    // progress
    this.pct = $('progress-pct');
    this.progressCount = $('progress-count');
    this.progressFill = $('progress-fill');
    this.progressBar = $('progress-bar');

    // stats
    this.score = $('stat-score');
    this.time = $('stat-time');
    this.chainChip = $('chain-chip');

    // top-centre objective directive (single "what now" panel)
    this.directive = $('directive');
    this.directiveKicker = $('directive-kicker');
    this.directiveAction = $('directive-action');
    this.directiveSub = $('directive-sub');
    this.routeRow = $('directive-route-row');
    this.holdRow = $('directive-hold-row');
    this.sectorRow = $('directive-sector-row');
    this.sectorName = $('sector-name');
    this.sectorState = $('sector-state');
    this.sectorKills = $('sector-kills');
    this.sectorQuota = $('sector-quota');
    this.sectorFill = $('sector-fill');
    this.sectorBar = $('sector-bar');
    this.sectorHint = $('sector-hint');

    // crosshair
    this.crosshair = $('crosshair');
    this.reloadRing = $('ch-reload-ring');
    this.hitmark = $('ch-hitmark');

    // vitals + weapon
    this.healthPanel = $('health-panel');
    this.healthNum = $('health-num');
    this.healthTag = $('health-tag');
    this.healthFill = $('health-fill');
    this.healthBar = $('health-bar');
    this.jetpackPanel = $('jetpack-panel');
    this.jetpackFill = $('jetpack-fill');
    this.jetpackBar = $('jetpack-bar');
    this.jetpackNum = $('jetpack-num');
    this.jetpackStatus = $('jetpack-status');
    this.brandSub = $('brand-sub');
    this.powerupOverdrive = $('pu-overdrive');
    this.powerupShield = $('pu-shield');
    this.weaponPanel = $('weapon-panel');
    this.weaponName = $('weapon-name');
    this.ammoCount = $('ammo-count');
    this.ammoMax = $('ammo-max');
    this.ammoPips = $('ammo-pips');
    this.ammoStatus = $('ammo-status');
    this.ammoHint = $('ammo-hint');
    this.ammoFoot = document.querySelector('.ammo-foot');
    this.batteryRow = $('battery-row');
    this.batteryFill = $('battery-fill');
    this.batteryPct = $('battery-pct');
    this.batteryBar = $('battery-bar');
    this.arcChargeRow = $('arc-charge');
    this.arcChargeLabel = document.querySelector('#arc-charge .arc-label');
    this.arcChargeFill = $('arc-charge-fill');
    this.arcChargePct = $('arc-charge-pct');
    this.arcChargeBar = $('arc-charge-bar');

    // fx layers
    this.damageEl = $('damage-vignette');
    this.flashEl = $('flash');
    this.lowHealthEl = $('low-health-fx');
    this.fallbackHint = $('fallback-hint');
    this.controllerHint = $('controller-hint');
    this.padMenuHint = $('pad-menu-hint');
    this.fallbackHintWanted = false;
    this.controllerHintText = null;

    // extraction hold progress row (inside the directive)
    this.holdFill = $('hold-fill');
    this.holdBar = $('hold-bar');
    this.holdPct = $('hold-pct');
    this.holdTime = $('hold-time');
    this.holdWave = $('hold-wave');
    this.holdEnemies = $('hold-enemies');
    this.holdEnemiesRow = $('hold-enemies-row');
    this.holdEnemiesState = $('hold-enemies-state');

    // boss health / weak points / stagger widget (top centre, below hold)
    this.bossPanel = $('boss-panel');
    this.bossName = $('boss-name');
    this.bossPhase = $('boss-phase');
    this.bossHpNum = $('boss-hp-num');
    this.bossFill = $('boss-fill');
    this.bossBar = $('boss-bar');
    this.bossParts = $('boss-parts');
    this.bossStaggerLabel = $('boss-stagger-label');
    this.bossStaggerFill = $('boss-stagger-fill');
    this.bossStaggerBar = $('boss-stagger-bar');

    // HARD objective fields (rendered inside the directive)
    this.objectiveStep = $('objective-step');
    this.objectiveTitle = $('objective-title');
    this.objectiveProgress = $('objective-progress');
    this.objectiveCheckpoint = $('objective-checkpoint');

    // Objective waypoint marker (projected target / off-screen edge arrow)
    this.waypoint = $('objective-waypoint');
    this.waypointArrow = $('ow-arrow');
    this.waypointLabel = $('ow-label');
    this.waypointDist = $('ow-dist');
    this._waypointLabelText = '';

    // menu / cards
    this.menuBest = $('menu-best');
    this.pauseScore = $('pause-score');
    this.pauseTime = $('pause-time');
    this.pauseProgress = $('pause-progress');
    this.victorySub = $('victory-sub');
    this.victoryScore = $('victory-score');
    this.victoryTime = $('victory-time');
    this.victoryChain = $('victory-chain');
    this.victoryBlocks = $('victory-blocks');
    this.victoryKills = $('victory-kills');
    this.victoryRetries = $('victory-retries');
    this.victoryBosses = $('victory-bosses');
    this.victoryDifficulty = $('victory-difficulty');
    this.victoryAccuracyCell = $('victory-accuracy-cell');
    this.victoryAccuracy = $('victory-accuracy');
    this.victoryBest = $('victory-best');
    this.victoryNewBest = $('victory-newbest');
    this.victoryRank = $('victory-rank');
    this.victoryRankLabel = $('victory-rank-label');
    this.rankBadge = $('rank-badge');
    this.defeatScore = $('defeat-score');
    this.defeatTime = $('defeat-time');
    this.defeatProgress = $('defeat-progress');
    this.defeatChain = $('defeat-chain');

    // difficulty (menu selector, HUD chip, result cards)
    this.difficultyButtons = {
      easy: $('btn-diff-easy'),
      medium: $('btn-diff-medium'),
      hard: $('btn-diff-hard'),
    };
    this.difficultyTagline = $('difficulty-tagline');
    this.hudModeChip = $('hud-mode-chip');
    this.pauseMode = $('pause-mode');
    this.victoryMode = $('victory-mode');
    this.defeatMode = $('defeat-mode');
    this.difficulty = null;

    // death / kill screen
    this.deathEl = $('death-screen');
    this.deathKicker = $('death-kicker');
    this.deathTitle = $('death-title');
    this.deathCause = $('death-cause');
    this.deathMode = $('death-mode');
    this.deathCount = $('death-count');
    this.deathCountLabel = $('death-count-label');
    this.deathRingFill = $('death-ring-fill');
    this.deathRespawnLabel = $('death-respawn-label');
    this.deathCheckpoint = $('death-checkpoint');
    this.deathBarFill = $('death-bar-fill');
    this.deathFoot = $('death-foot');
    this._deathTotal = 0;
    this._deathLastDisplay = '';
    this._deathLastSecond = null;
    this._deathLastRatio = -1;

    this.pips = [];
    this.currentWeaponId = null;
    this.weaponSlots = $('weapon-slots');
    this.slotEls = {};
    this.slotLabels = {};
    if (this.weaponSlots) {
      for (const id of WEAPON_ORDER) {
        const def = WEAPONS[id];
        const el = document.createElement('span');
        el.className = 'wslot';
        el.dataset.weapon = id;
        const key = document.createElement('b');
        key.textContent = String(def.slot);
        el.appendChild(key);
        const label = document.createElement('span');
        label.className = 'wslot-label';
        label.textContent = def.short;
        el.appendChild(label);
        this.weaponSlots.appendChild(el);
        this.slotEls[id] = el;
        this.slotLabels[id] = label;
      }
    }
    // Deployable support slots (6-8): consumable powerups selected like a weapon.
    this.supportSlots = $('support-slots');
    this.supportSlotEls = {};
    this.supportCountEls = {};
    if (this.supportSlots) {
      for (const id of SUPPORT_ORDER) {
        const def = SUPPORT[id];
        const el = document.createElement('span');
        el.className = 'wslot support-slot locked';
        el.dataset.support = id;
        const key = document.createElement('b');
        key.textContent = String(def.slot);
        el.appendChild(key);
        const label = document.createElement('span');
        label.className = 'wslot-label';
        label.textContent = def.short;
        el.appendChild(label);
        const count = document.createElement('i');
        count.className = 'ws-count';
        count.textContent = '×0';
        el.appendChild(count);
        this.supportSlots.appendChild(el);
        this.supportSlotEls[id] = el;
        this.supportCountEls[id] = count;
      }
    }
    this.unlockSig = null;
    this._ensureWeapon(WEAPONS.rocket);

    this.lastScore = 0;
    this.bumpTimer = null;
    this.lastHealth = 100;
  }

  /** Dim and mask weapons that have not been recovered yet. */
  setUnlocked(ownedSet) {
    const set = ownedSet || new Set(WEAPON_ORDER);
    const sig = WEAPON_ORDER.map((id) => (set.has(id) ? '1' : '0')).join('');
    if (sig === this.unlockSig) return;
    this.unlockSig = sig;
    for (const id of WEAPON_ORDER) {
      const el = this.slotEls[id];
      const label = this.slotLabels[id];
      if (!el) continue;
      const owned = set.has(id);
      el.classList.toggle('locked', !owned);
      if (label) label.textContent = owned ? WEAPONS[id].short : '???';
      el.title = owned ? WEAPONS[id].name : 'Recover from a weapon case';
    }
  }

  /** Reflect the active difficulty in the menu selector, HUD chip and cards. */
  setDifficultyUI(mode) {
    const preset = getPreset(mode);
    const key = preset.id;
    this.difficulty = key;
    for (const [id, btn] of Object.entries(this.difficultyButtons)) {
      if (!btn) continue;
      const active = id === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }
    if (this.difficultyTagline) this.difficultyTagline.textContent = preset.tagline;
    if (this.hudModeChip) {
      this.hudModeChip.textContent = preset.label;
      this.hudModeChip.dataset.mode = key;
    }
    const cardLabel = `${preset.label} MODE`;
    for (const el of [this.pauseMode, this.victoryMode, this.defeatMode]) {
      if (!el) continue;
      el.textContent = cardLabel;
      el.dataset.mode = key;
    }
  }

  /** Rebuild pips / labels when the active weapon changes. */
  _ensureWeapon(def) {
    if (this.currentWeaponId === def.id) return;
    this.currentWeaponId = def.id;
    if (this.weaponName) this.weaponName.textContent = def.name;
    if (this.ammoMax) this.ammoMax.textContent = String(def.magSize);
    this.ammoPips.innerHTML = '';
    this.pips = [];
    this.weaponPanel.classList.remove('ticks', 'shells', 'support', 'battery');
    if (this.ammoHint) this.ammoHint.textContent = '';
    if (def.display === 'ticks') this.weaponPanel.classList.add('ticks');
    else if (def.display === 'shells') this.weaponPanel.classList.add('shells');
    else if (def.display === 'battery') this.weaponPanel.classList.add('battery');
    if (def.display !== 'battery') {
      for (let i = 0; i < def.magSize; i++) {
        const pip = document.createElement('span');
        pip.className = 'pip';
        this.ammoPips.appendChild(pip);
        this.pips.push(pip);
      }
    }
    for (const [id, el] of Object.entries(this.slotEls)) {
      el.classList.toggle('active', id === def.id);
    }
    for (const id of SUPPORT_ORDER) {
      const el = this.supportSlotEls[id];
      if (el) el.classList.toggle('active', false);
    }
  }

  _ensureSupport(def) {
    const key = `support:${def.id}`;
    if (this.currentWeaponId === key) return;
    this.currentWeaponId = key;
    if (this.weaponName) this.weaponName.textContent = def.name;
    const max = def.maxCarry ?? 3;
    if (this.ammoMax) this.ammoMax.textContent = String(max);
    this.ammoPips.innerHTML = '';
    this.pips = [];
    this.weaponPanel.classList.remove('ticks', 'shells', 'battery');
    this.weaponPanel.classList.add('support');
    if (this.batteryRow) this.batteryRow.hidden = true;
    if (this.ammoHint) this.ammoHint.textContent = 'LMB DEPLOY';
    for (let i = 0; i < max; i++) {
      const pip = document.createElement('span');
      pip.className = 'pip';
      this.ammoPips.appendChild(pip);
      this.pips.push(pip);
    }
    for (const [id, el] of Object.entries(this.slotEls)) {
      el.classList.toggle('active', false);
    }
  }

  _updateSupportSlots(game, supportDef) {
    const inv = game.supportInventory || {};
    const dep = game.deployables;
    let anyCarried = false;
    for (const id of SUPPORT_ORDER) {
      const el = this.supportSlotEls[id];
      const def = SUPPORT[id];
      if (!el || !def) continue;
      const count = inv[id] || 0;
      let active = 0;
      try {
        active = dep && typeof dep.getActiveCount === 'function' ? dep.getActiveCount(id) : 0;
      } catch (err) {
        active = 0;
      }
      const selected = !!supportDef && supportDef.id === id;
      const show = count > 0 || selected;
      if (show) anyCarried = true;
      el.hidden = !show;
      el.classList.toggle('active', selected);
      el.classList.toggle('locked', count <= 0);
      const countEl = this.supportCountEls[id];
      if (countEl) countEl.textContent = `×${count}`;
      el.title = `${def.name} · ${count}/${def.maxCarry ?? 3}`;
    }
    if (this.supportSlots) this.supportSlots.hidden = !anyCarried;
  }

  setState(state) {
    this.app.dataset.state = state;
    if (state !== 'dying') this.closeDeathScreen();
  }

  showOverlay(name) {
    for (const [key, el] of Object.entries(this.overlays)) {
      el.classList.toggle('active', key === name);
    }
  }

  // ---- lifecycle resets ----------------------------------------------------

  resetRun() {
    this.lastScore = 0;
    this.lastHealth = 100;
    this.closeDeathScreen();
    if (this.toasts) {
      for (const el of this.toasts.querySelectorAll('.toast')) el.remove();
    }
    for (const t of this.toastTimers) clearTimeout(t);
    this.toastTimers.clear();
    if (this._toastSeen) this._toastSeen.clear();
    this._resetIncoming();
    this.score.textContent = '0';
    this.time.textContent = '00:00';
    this.healthNum.textContent = '100';
    if (this.healthTag) this.healthTag.textContent = 'STABLE';
    this.healthFill.style.width = '100%';
    this.healthBar.setAttribute('aria-valuenow', '100');
    this.healthPanel.classList.remove('low', 'critical', 'hurt', 'regen', 'shielded');
    if (this.jetpackPanel) {
      const maxFuel = PLAYER.jetpack.maxFuel;
      if (this.jetpackFill) this.jetpackFill.style.width = '100%';
      if (this.jetpackNum) this.jetpackNum.textContent = String(maxFuel);
      if (this.jetpackBar) this.jetpackBar.setAttribute('aria-valuenow', String(maxFuel));
      if (this.jetpackStatus) this.jetpackStatus.textContent = '';
      this.jetpackPanel.classList.remove('active', 'recharging', 'empty', 'cooling');
      this.jetpackPanel.classList.add('idle');
    }
    if (this.powerupOverdrive) this.powerupOverdrive.classList.remove('show');
    if (this.powerupShield) this.powerupShield.classList.remove('show');
    this.unlockSig = null;
    this.currentWeaponId = null;
    this.weaponPanel.classList.remove('reloading', 'empty', 'support', 'battery');
    this.ammoStatus.textContent = '';
    if (this.ammoHint) this.ammoHint.textContent = '';
    if (this.ammoFoot) this.ammoFoot.hidden = true;
    if (this.batteryRow) {
      this.batteryRow.hidden = true;
      this.batteryRow.classList.remove('cooling', 'empty', 'overdrive');
    }
    if (this.batteryFill) this.batteryFill.style.width = '100%';
    if (this.batteryPct) this.batteryPct.textContent = '100%';
    if (this.batteryBar) this.batteryBar.setAttribute('aria-valuenow', '100');
    if (this.arcChargeRow) {
      this.arcChargeRow.hidden = true;
      this.arcChargeRow.classList.remove('full', 'overdrive');
    }
    if (this.arcChargeLabel) this.arcChargeLabel.textContent = 'ARC CHARGE';
    if (this.arcChargeFill) this.arcChargeFill.style.width = '0%';
    if (this.arcChargeBar) this.arcChargeBar.setAttribute('aria-valuenow', '0');
    if (this.arcChargePct) this.arcChargePct.textContent = '0%';
    this.crosshair.classList.remove('reloading', 'aiming');
    this.reloadRing.style.setProperty('--p', '0deg');
    if (this.chainChip) {
      this.chainChip.classList.remove('on');
      this.chainChip.textContent = 'CHAIN ×2';
    }
    this.damageEl.style.opacity = '0';
    this.flashEl.style.opacity = '0';
    this.setLowHealthFx(0, 0);
    this.fallbackHintWanted = false;
    this.fallbackHint.classList.remove('show');
    this.controllerHintText = null;
    if (this.controllerHint) this.controllerHint.classList.remove('show');
    this.hitmark.classList.remove('show');
    if (this.holdFill) this.holdFill.style.width = '0%';
    if (this.holdBar) this.holdBar.setAttribute('aria-valuenow', '0');
    if (this.holdPct) this.holdPct.textContent = '0%';
    if (this.holdTime) this.holdTime.textContent = '00:00';
    if (this.holdWave) this.holdWave.textContent = 'WAVE 0/5';
    if (this.holdEnemies) this.holdEnemies.textContent = '0';
    if (this.holdEnemiesState) this.holdEnemiesState.textContent = 'AREA CLEAR';
    if (this.holdEnemiesRow) this.holdEnemiesRow.classList.remove('clear', 'alert');
    if (this.sectorFill) this.sectorFill.style.width = '0%';
    if (this.sectorBar) this.sectorBar.setAttribute('aria-valuenow', '0');
    if (this.sectorRow) this.sectorRow.classList.remove('inside', 'clear');
    if (this.bossPanel) {
      this.bossPanel.classList.remove('show', 'staggered');
      if (this.bossFill) this.bossFill.style.width = '100%';
      if (this.bossStaggerFill) this.bossStaggerFill.style.width = '0%';
    }
    this._resetDirective();
    if (this.waypoint) {
      this.waypoint.classList.remove('show', 'edge', 'gate', 'hold', 'outside', 'inside');
      this.waypoint.dataset.kind = '';
      this.waypoint.style.transform = '';
      this._waypointLabelText = '';
      if (this.waypointLabel) this.waypointLabel.textContent = 'OBJECTIVE';
      if (this.waypointDist) this.waypointDist.textContent = '0m';
    }
  }

  // ---- per-frame HUD sync --------------------------------------------------

  update(game) {
    const { world, launcher, player } = game;

    // route / extraction progress
    const route = game.getRouteInfo();
    const progress = route.progress;
    const pctInt = Math.floor(progress * 100 + 1e-6);
    this.pct.textContent = `${pctInt}%`;
    this.progressCount.textContent = `${Math.round(route.dist)}m`;
    this.progressFill.style.width = `${(progress * 100).toFixed(2)}%`;
    this.progressBar.setAttribute('aria-valuenow', String(pctInt));
    if (this.brandSub) {
      this.brandSub.textContent = route.district;
    }

    // score + timer + chain
    const scoreStr = formatScore(game.score);
    if (this.score.textContent !== scoreStr) {
      this.score.textContent = scoreStr;
      if (game.score > this.lastScore && this.lastScore >= 0) {
        this.score.classList.remove('bump');
        void this.score.offsetWidth;
        this.score.classList.add('bump');
      }
      this.lastScore = game.score;
    }
    this.time.textContent = formatTime(game.elapsed);
    const mult = Math.max(1, Math.min(MAX_CHAIN, game.chainCount || 1));
    const activeChain = game.chainTimer > 0 && game.chainCount >= 2;
    if (this.chainChip) {
      this.chainChip.textContent = `CHAIN ×${mult}`;
      this.chainChip.classList.toggle('on', activeChain);
    }

    // health + shield + regeneration status
    const hp = Math.max(0, Math.round(player.health));
    this.healthNum.textContent = String(hp);
    this.healthFill.style.width = `${Math.max(0, Math.min(100, (player.health / 100) * 100))}%`;
    this.healthBar.setAttribute('aria-valuenow', String(hp));
    this.healthPanel.classList.toggle('low', hp <= 34);
    this.healthPanel.classList.toggle('critical', hp > 0 && hp <= 18);
    this.healthPanel.classList.toggle('regen', !!player.regenerating);
    const shielded = player.shield > 0 && player.shieldTimer > 0;
    this.healthPanel.classList.toggle('shielded', shielded);
    if (this.healthTag) {
      if (shielded) this.healthTag.textContent = `AEGIS ${Math.ceil(player.shield)}`;
      else if (player.health >= 99.95) this.healthTag.textContent = 'STABLE';
      else if (player.regenerating) this.healthTag.textContent = 'REGENERATING';
      else if (player.dead) this.healthTag.textContent = 'DOWN';
      else this.healthTag.textContent = `REGEN ${Math.max(0, player.regenDelay).toFixed(1)}s`;
    }
    if (this.powerupOverdrive) {
      const od = game.overdriveTimer || 0;
      this.powerupOverdrive.classList.toggle('show', od > 0);
      if (od > 0) this.powerupOverdrive.textContent = `OVERDRIVE ${Math.ceil(od)}s`;
    }
    if (this.powerupShield) {
      const sh = player.shield > 0 && player.shieldTimer > 0;
      this.powerupShield.classList.toggle('show', sh);
      if (sh) this.powerupShield.textContent = `AEGIS ${Math.ceil(player.shield)}`;
    }

    // jetpack fuel meter
    if (this.jetpackPanel) {
      const jp = PLAYER.jetpack;
      const maxFuel = Math.max(1, Number.isFinite(player.jetMaxFuel) ? player.jetMaxFuel : jp.maxFuel);
      const fuel = Math.max(0, Math.min(maxFuel, Number.isFinite(player.jetFuel) ? player.jetFuel : maxFuel));
      let state = 'ready';
      let label = 'READY';
      if (player.jetActive) {
        state = 'active';
        label = 'THRUST';
      } else if (fuel < jp.minFuelToStart - 0.01) {
        if (player.jetRegenDelay > 0) {
          state = 'empty';
          label = fuel <= 0.5 ? 'EMPTY' : 'COOLDOWN';
        } else {
          state = 'recharging';
          label = 'RECHARGING';
        }
      } else if (player.jetCooldown > 0) {
        state = 'cooling';
        label = 'COOLDOWN';
      } else if (!player.jetReady && fuel < maxFuel - 0.05) {
        state = 'recharging';
        label = 'RECHARGING';
      }
      if (this.jetpackFill) this.jetpackFill.style.width = `${((fuel / maxFuel) * 100).toFixed(1)}%`;
      if (this.jetpackBar) this.jetpackBar.setAttribute('aria-valuenow', String(Math.round(fuel)));
      if (this.jetpackNum) this.jetpackNum.textContent = String(Math.round(fuel));
      if (this.jetpackStatus) this.jetpackStatus.textContent = label;
      this.jetpackPanel.classList.toggle('active', state === 'active');
      this.jetpackPanel.classList.toggle('recharging', state === 'recharging');
      this.jetpackPanel.classList.toggle('empty', state === 'empty');
      this.jetpackPanel.classList.toggle('cooling', state === 'cooling');
      this.jetpackPanel.classList.toggle('idle', state === 'ready' && fuel >= maxFuel - 0.05);
    }

    // difficulty chip stays in sync even if changed through the debug API
    if (game.difficulty && game.difficulty !== this.difficulty) this.setDifficultyUI(game.difficulty);

    // weapon + support powerups + crosshair
    this.setUnlocked(game.ownedWeapons);
    const supportDef = game.selectedSupport && SUPPORT[game.selectedSupport] ? SUPPORT[game.selectedSupport] : null;
    this._updateSupportSlots(game, supportDef);
    if (supportDef) {
      this._ensureSupport(supportDef);
      this.weaponPanel.classList.remove('battery');
      if (this.batteryRow) this.batteryRow.hidden = true;
      const count = (game.supportInventory && game.supportInventory[supportDef.id]) || 0;
      const max = supportDef.maxCarry ?? 3;
      this.ammoCount.textContent = String(count);
      for (let i = 0; i < this.pips.length; i++) {
        this.pips[i].classList.toggle('spent', i >= count);
      }
      const dep = game.deployables;
      let cooling = 0;
      let activeCount = 0;
      try {
        cooling = dep && typeof dep.getCooldown === 'function' ? Number(dep.getCooldown(supportDef.id)) || 0 : 0;
        activeCount = dep && typeof dep.getActiveCount === 'function' ? Number(dep.getActiveCount(supportDef.id)) || 0 : 0;
      } catch (err) {
        cooling = 0;
        activeCount = 0;
      }
      const cap = supportDef.activeCap ?? 1;
      const cd = Number.isFinite(supportDef.deployCooldown) ? supportDef.deployCooldown : 1;
      this.weaponPanel.classList.toggle('reloading', cooling > 0.01);
      this.weaponPanel.classList.toggle('empty', count === 0);
      this.ammoStatus.textContent =
        cooling > 0.01
          ? `DEPLOYING ${cooling.toFixed(1)}s`
          : count === 0
            ? 'NO CHARGES'
            : activeCount >= cap
              ? `ACTIVE ${activeCount}/${cap}`
              : `READY · ${activeCount}/${cap}`;
      if (this.ammoFoot) this.ammoFoot.hidden = false;
      this.crosshair.classList.remove('reloading', 'aiming');
      this.crosshair.classList.add('support');
      const cdFrac = cooling > 0.01 ? 1 - cooling / Math.max(0.01, cd) : 1;
      this.reloadRing.style.setProperty('--p', `${(Math.max(0, Math.min(1, cdFrac)) * 360).toFixed(1)}deg`);
    } else {
      const def = launcher.def;
      this._ensureWeapon(def);
      const isLaser = def.kind === 'laser';
      this.weaponPanel.classList.toggle('battery', isLaser);
      if (this.batteryRow) this.batteryRow.hidden = !isLaser;
      if (isLaser) {
        // Battery readout replaces bullet count/pips for the ARC-7.
        const max = Math.max(1, def.magSize);
        const ammo = Math.max(0, Math.min(max, launcher.ammo));
        const overdrive = !!game.arcOverdrive;
        const odT = Math.max(0, Number(game.arcOverdriveT) || 0);
        let state = 'ready';
        let frac = ammo / max;
        let pct = Math.round(frac * 100);
        if (launcher.reloading) {
          state = 'cooling';
          frac = Math.max(0, Math.min(1, launcher.reloadProgress));
          pct = Math.round(frac * 100);
        } else if (ammo === 0) {
          state = 'empty';
        } else if (overdrive) {
          state = 'overdrive';
        }
        if (this.batteryFill) this.batteryFill.style.width = `${(frac * 100).toFixed(1)}%`;
        if (this.batteryPct) setText(this.batteryPct, `${pct}%`);
        if (this.batteryBar) this.batteryBar.setAttribute('aria-valuenow', String(pct));
        if (this.batteryRow) {
          this.batteryRow.classList.toggle('cooling', state === 'cooling');
          this.batteryRow.classList.toggle('empty', state === 'empty');
          this.batteryRow.classList.toggle('overdrive', state === 'overdrive');
        }
        this.weaponPanel.classList.toggle('reloading', launcher.reloading);
        this.weaponPanel.classList.toggle('empty', !launcher.reloading && ammo === 0);
        this.ammoStatus.textContent = launcher.reloading
          ? `${def.reloadLabel || 'COOLING'} ${Math.round(launcher.reloadProgress * 100)}%`
          : ammo === 0
            ? 'EMPTY'
            : overdrive
              ? `OVERDRIVE ${odT.toFixed(1)}s`
              : 'READY';
        if (this.ammoHint) this.ammoHint.textContent = 'R · RECHARGE';
        if (this.ammoFoot) this.ammoFoot.hidden = !this.ammoStatus.textContent;
      } else {
        this.ammoCount.textContent = String(launcher.ammo);
        for (let i = 0; i < this.pips.length; i++) {
          this.pips[i].classList.toggle('spent', i >= launcher.ammo);
        }
        this.weaponPanel.classList.toggle('reloading', launcher.reloading);
        this.weaponPanel.classList.toggle('empty', !launcher.reloading && launcher.ammo === 0);
        const reloadWord = def.reloadLabel || 'LOADING';
        this.ammoStatus.textContent = launcher.reloading
          ? `${reloadWord} ${Math.round(launcher.reloadProgress * 100)}%`
          : launcher.ammo === 0
            ? 'EMPTY'
            : '';
        if (this.ammoHint) this.ammoHint.textContent = '';
        if (this.ammoFoot) this.ammoFoot.hidden = !this.ammoStatus.textContent;
      }
      this.crosshair.classList.toggle('reloading', launcher.reloading);
      this.crosshair.classList.toggle('aiming', !!player.aiming);
      this.crosshair.classList.remove('support');
      this.reloadRing.style.setProperty('--p', `${(launcher.reloadProgress * 360).toFixed(1)}deg`);
    }

    // ARC-7 charge / overdrive readout (only while the laser is equipped)
    if (this.arcChargeRow) {
      const laserEquipped = !supportDef && launcher.def.kind === 'laser';
      this.arcChargeRow.hidden = !laserEquipped;
      if (laserEquipped) {
        const charge = Math.max(0, Math.min(1, Number(game.arcCharge) || 0));
        const overdrive = !!game.arcOverdrive;
        const odT = Math.max(0, Number(game.arcOverdriveT) || 0);
        const odDur = Math.max(0.1, Number(WEAPONS.laser.arcOverdriveDuration) || 4);
        const full = charge >= 0.999;
        this.arcChargeRow.classList.toggle('full', full && !overdrive);
        this.arcChargeRow.classList.toggle('overdrive', overdrive);
        if (this.arcChargeLabel) setText(this.arcChargeLabel, overdrive ? 'OVERDRIVE' : 'ARC CHARGE');
        if (overdrive) {
          const frac = Math.max(0, Math.min(1, odT / odDur));
          const pct = Math.round(frac * 100);
          if (this.arcChargeFill) this.arcChargeFill.style.width = `${(frac * 100).toFixed(1)}%`;
          if (this.arcChargeBar) this.arcChargeBar.setAttribute('aria-valuenow', String(pct));
          if (this.arcChargePct) setText(this.arcChargePct, `OVERDRIVE ${odT.toFixed(1)}s`);
        } else {
          const pct = Math.round(charge * 100);
          if (this.arcChargeFill) this.arcChargeFill.style.width = `${(charge * 100).toFixed(1)}%`;
          if (this.arcChargeBar) this.arcChargeBar.setAttribute('aria-valuenow', String(pct));
          if (this.arcChargePct) setText(this.arcChargePct, full ? 'OVERLOAD' : `${pct}%`);
        }
      } else {
        this.arcChargeRow.classList.remove('full', 'overdrive');
        if (this.arcChargeLabel) setText(this.arcChargeLabel, 'ARC CHARGE');
      }
    }

    // directive (objective / hold / completion) + boss + waypoint
    this._updateDirective(game);
    this._updateBossWidget(game);
    this._updateObjectiveWaypoint(game);

    // low-health pulse is driven by main through setDamageFx
  }

  _updateBossWidget(game) {
    const panel = this.bossPanel;
    if (!panel) return;
    const enemies = game.enemies;
    const boss = enemies && typeof enemies.getActiveBoss === 'function' ? enemies.getActiveBoss() : null;
    const show = !!(boss && game.state === 'playing' && typeof enemies.getBossInfo === 'function');
    panel.classList.toggle('show', show);
    if (!show) {
      panel.classList.remove('staggered');
      return;
    }
    const info = enemies.getBossInfo(boss);
    if (!info) return;
    const hpFrac = Math.max(0, Math.min(1, Number.isFinite(info.hpFrac) ? info.hpFrac : 1));
    const pct = Math.round(hpFrac * 100);
    if (this.bossName) this.bossName.textContent = info.name || 'BOSS';
    if (this.bossPhase) {
      const phase = Math.max(1, info.phase || 1);
      const count = Math.max(1, info.phaseCount || 1);
      this.bossPhase.textContent = `PHASE ${phase}/${count}`;
    }
    if (this.bossHpNum) this.bossHpNum.textContent = `${pct}%`;
    if (this.bossFill) this.bossFill.style.width = `${(hpFrac * 100).toFixed(1)}%`;
    if (this.bossBar) this.bossBar.setAttribute('aria-valuenow', String(pct));

    const staggerMax = Math.max(1, info.staggerMax || 1);
    const staggerRatio = info.staggered
      ? 1
      : Math.max(0, Math.min(1, (info.stagger || 0) / staggerMax));
    if (this.bossStaggerFill) this.bossStaggerFill.style.width = `${(staggerRatio * 100).toFixed(1)}%`;
    if (this.bossStaggerBar) this.bossStaggerBar.setAttribute('aria-valuenow', String(Math.round(staggerRatio * 100)));
    if (this.bossStaggerLabel) {
      this.bossStaggerLabel.textContent = info.staggered
        ? `STAGGERED ${Math.max(0, info.staggeredT || 0).toFixed(1)}s`
        : info.phase >= (info.phaseCount || 1) && info.phaseCount > 1
          ? `ENRAGED · STAGGER ${Math.round(staggerRatio * 100)}%`
          : `STAGGER ${Math.round(staggerRatio * 100)}%`;
    }
    panel.classList.toggle('staggered', !!info.staggered);
    if (this.bossParts) {
      const wps = Array.isArray(info.weakPoints) ? info.weakPoints : [];
      const chunks = wps.map((wp) => {
        const short = (wp.name || wp.id || 'PART').replace('SIEGE ', '').replace('THRUSTER', 'THRUSTER');
        return `<span class="${wp.broken ? 'broken' : 'ok'}">${wp.broken ? '✕ ' : ''}${short}</span>`;
      });
      if (info.carrierGrounded) chunks.push('<span class="broken">✕ GROUNDED</span>');
      this.bossParts.innerHTML = chunks.join(' · ') || 'WEAK POINTS';
    }
  }

  _resetDirective() {
    if (this.directive) this.directive.dataset.kind = 'route';
    setText(this.directiveKicker, 'OBJECTIVE');
    setText(this.directiveAction, 'REACH EXTRACTION');
    if (this.objectiveStep) {
      this.objectiveStep.hidden = true;
      this.objectiveStep.textContent = '1/6';
    }
    if (this.directiveSub) this.directiveSub.hidden = true;
    setText(this.objectiveTitle, '');
    setText(this.objectiveProgress, 'SECTION 0/1 · GATE LOCKED');
    if (this.objectiveCheckpoint) {
      this.objectiveCheckpoint.hidden = true;
      this.objectiveCheckpoint.classList.remove('reached');
      this.objectiveCheckpoint.textContent = 'NO CHECKPOINT';
    }
    if (this.routeRow) this.routeRow.hidden = false;
    if (this.holdRow) this.holdRow.hidden = true;
    if (this.sectorRow) {
      this.sectorRow.hidden = true;
      this.sectorRow.classList.remove('inside', 'clear');
    }
    if (this.holdEnemies) this.holdEnemies.textContent = '0';
    if (this.holdEnemiesState) this.holdEnemiesState.textContent = 'AREA CLEAR';
    if (this.holdEnemiesRow) this.holdEnemiesRow.classList.remove('clear', 'alert');
  }

  /**
   * Single top-centre directive: folds route progress, gated-objective text
   * (MEDIUM/HARD), checkpoint state and the extraction-uplink hold into one
   * clear action.
   */
  _updateDirective(game) {
    if (!this.directive) return;
    // Freeze the last directive while the HUD fades out behind the kill screen.
    if (game.state === 'dying') return;
    const objectiveMode = typeof game._hardObjectivesEnabled === 'function'
      ? !!game._hardObjectivesEnabled()
      : game.difficulty === 'hard';
    const hold = game.hold;
    const holdActive = !!(hold && hold.active);
    const info = objectiveMode && typeof game.getHardObjectiveInfo === 'function' ? game.getHardObjectiveInfo() : null;
    const wp = typeof game.getObjectiveWaypoint === 'function' ? game.getObjectiveWaypoint() : null;
    const completed = game.state === 'cleared' || !!(objectiveMode && info && info.index >= info.count);
    const sectorInfo = objectiveMode && info ? info.sector : null;

    let kind = 'route';
    let kicker = 'OBJECTIVE';
    let action = 'REACH EXTRACTION';
    let showSub = false;
    let showCheckpoint = false;
    let showSector = false;
    let stepText = '';

    if (completed) {
      kind = 'complete';
      kicker = 'UPLINK LOCKED';
      action = 'EXTRACTION SECURED';
    } else if (holdActive) {
      const inside = !!hold.playerInside;
      kind = inside ? 'hold' : 'outside';
      kicker = 'EXTRACTION UPLINK';
      action = inside ? 'DEFEND THE UPLINK' : 'RETURN TO UPLINK';
      showCheckpoint = objectiveMode && !!info;
      if (objectiveMode && info) stepText = `${Math.min(info.index + 1, info.count)}/${info.count}`;
    } else if (objectiveMode && info) {
      kind = wp && wp.kind === 'gate' ? 'gate' : wp && wp.kind === 'hold' ? 'hold' : 'sector';
      if (wp && wp.outside) kind = 'outside';
      kicker = game.difficulty === 'hard' ? 'HARD OBJECTIVE' : 'MEDIUM OBJECTIVE';
      action = (wp && wp.label) || 'ADVANCE TO OBJECTIVE';
      showSub = true;
      showCheckpoint = true;
      showSector = !!(sectorInfo && wp && wp.kind === 'sector');
      stepText = `${Math.min(info.index + 1, info.count)}/${info.count}`;
    }

    this.directive.dataset.kind = kind;
    setText(this.directiveKicker, kicker);
    setText(this.directiveAction, action);
    if (this.objectiveStep) {
      if (stepText) {
        setText(this.objectiveStep, stepText);
        this.objectiveStep.hidden = false;
      } else {
        this.objectiveStep.hidden = true;
      }
    }
    if (this.directiveSub) {
      this.directiveSub.hidden = !showSub;
      if (showSub && info) {
        setText(this.objectiveTitle, String(info.title || '').toUpperCase());
        setText(this.objectiveProgress, compactProgressText(info.progressText));
      }
    }
    if (this.objectiveCheckpoint) {
      const cpText = info ? String(info.checkpointText || '') : '';
      const hasSavedCheckpoint = /^CHECKPOINT/i.test(cpText) && !/^NO CHECKPOINT/i.test(cpText);
      this.objectiveCheckpoint.hidden = !(showCheckpoint && hasSavedCheckpoint);
      if (showCheckpoint && hasSavedCheckpoint) {
        setText(this.objectiveCheckpoint, compactCheckpointText(cpText));
        this.objectiveCheckpoint.classList.add('reached');
      }
    }
    // Gated objectives focus purely on the current action + checkpoint; the
    // global extraction progress bar stays on EASY (and racks to 100% on win).
    if (this.routeRow) this.routeRow.hidden = (holdActive && !completed) || (objectiveMode && !completed);
    if (this.holdRow) this.holdRow.hidden = !holdActive || completed;
    if (this.sectorRow) {
      this.sectorRow.hidden = !showSector;
      if (showSector && sectorInfo) {
        const quota = Math.max(1, Number(sectorInfo.quota) || 1);
        const kills = Math.max(0, Math.min(quota, Number(sectorInfo.kills) || 0));
        const remaining = Math.max(0, quota - kills);
        setText(this.sectorName, sectorInfo.name || 'SECTOR');
        setText(this.sectorKills, String(kills));
        setText(this.sectorQuota, String(quota));
        if (this.sectorFill) this.sectorFill.style.width = `${((kills / quota) * 100).toFixed(1)}%`;
        if (this.sectorBar) {
          this.sectorBar.setAttribute('aria-valuemax', String(quota));
          this.sectorBar.setAttribute('aria-valuenow', String(kills));
        }
        const cleared = kills >= quota;
        this.sectorRow.classList.toggle('inside', !!sectorInfo.inside && !cleared);
        this.sectorRow.classList.toggle('clear', cleared);
      }
    }

    if (holdActive && hold) {
      const progress = Math.max(0, Math.min(1, Number.isFinite(hold.progress) ? hold.progress : 0));
      const pct = Math.floor(progress * 100 + 1e-6);
      if (this.holdFill) this.holdFill.style.width = `${(progress * 100).toFixed(2)}%`;
      if (this.holdBar) this.holdBar.setAttribute('aria-valuenow', String(pct));
      if (this.holdPct) setText(this.holdPct, `${pct}%`);
      if (this.holdTime) setText(this.holdTime, formatTime(hold.timeLeft || 0));
      if (this.holdWave) {
        const wavesDone = Math.min(hold.waveCount || 0, hold.wavesDone || 0);
        setText(this.holdWave, `WAVE ${wavesDone}/${hold.waveCount || 0}`);
      }
      // Clear "how many do I still need to kill" count for the hold.
      let left = hold.hostilesLeft;
      if (!Number.isFinite(left) && game.enemies) {
        const t = game.world && game.world.target;
        if (t) {
          left = 0;
          for (const e of game.enemies.enemies) if (e.alive && Math.hypot(e.pos.x - t.x, e.pos.z - t.z) <= 85) left++;
          for (const p of game.enemies.pending) if (p.pos && Math.hypot(p.pos.x - t.x, p.pos.z - t.z) <= 85) left++;
        }
      }
      left = Math.max(0, Math.round(Number.isFinite(left) ? left : 0));
      if (this.holdEnemies) setText(this.holdEnemies, String(left));
      if (this.holdEnemiesState) setText(this.holdEnemiesState, left > 0 ? 'KILL TO CLEAR' : 'AREA CLEAR');
      if (this.holdEnemiesRow) {
        this.holdEnemiesRow.classList.toggle('clear', left === 0);
        this.holdEnemiesRow.classList.toggle('alert', left > 0 && !hold.playerInside);
      }
    }
  }

  /**
   * Screen-space objective waypoint: projected pin + label + distance when the
   * target is in view, otherwise a clamped edge marker with a directional
   * chevron toward the target (also handles targets behind the player).
   */
  _updateObjectiveWaypoint(game) {
    const el = this.waypoint;
    if (!el) return;
    const wp = typeof game.getObjectiveWaypoint === 'function' ? game.getObjectiveWaypoint() : null;
    if (!wp || game.state !== 'playing') {
      el.classList.remove('show', 'edge');
      this._waypointLabelText = '';
      return;
    }
    const cam = game.camera;
    const player = game.player;
    if (!cam || !player) return;
    cam.updateMatrixWorld();
    _owWorld.set(wp.x, wp.y, wp.z);
    _owCam.copy(_owWorld).applyMatrix4(cam.matrixWorldInverse);
    _owWorld.project(cam);

    const w = this.app && this.app.clientWidth ? this.app.clientWidth : window.innerWidth;
    const h = this.app && this.app.clientHeight ? this.app.clientHeight : window.innerHeight;
    const safeX = Math.min(Math.max(108, w * 0.085), w * 0.24);
    const left = safeX;
    const right = w - safeX;
    let top = Math.max(190, h * 0.21);
    // Keep the marker (and its label underneath) above the bottom HUD stack.
    let bottomLimit = h - 24;
    for (const elem of [this.healthPanel, this.jetpackPanel, this.weaponPanel, this.fallbackHint, this.controllerHint]) {
      if (!elem) continue;
      if ((elem === this.fallbackHint || elem === this.controllerHint) && !elem.classList.contains('show')) continue;
      const r = elem.getBoundingClientRect();
      if (r.height > 0 && r.top > h * 0.45) bottomLimit = Math.min(bottomLimit, r.top);
    }
    let bottom = bottomLimit - 54;
    if (bottom < h * 0.55) bottom = h * 0.55;

    // Keep the marker clear of the top-centre directive and boss panel.
    if (this.directive) {
      const dr = this.directive.getBoundingClientRect();
      if (dr.height > 0) top = Math.max(top, dr.bottom + 26);
    }
    const bossShown = this.bossPanel && this.bossPanel.classList.contains('show');
    if (bossShown) {
      const br = this.bossPanel.getBoundingClientRect();
      if (br.height > 0) top = Math.max(top, br.bottom + 26);
    }
    if (bottom - top < 160) {
      top = Math.max(96, Math.min(top, h * 0.26));
      bottom = Math.min(h - 120, Math.max(bottom, h * 0.74));
      if (bottom - top < 120) {
        top = h * 0.3;
        bottom = h * 0.7;
      }
    }

    const inFront = _owCam.z < -0.12;
    const sx = (_owWorld.x * 0.5 + 0.5) * w;
    const sy = (-_owWorld.y * 0.5 + 0.5) * h;
    const finite = Number.isFinite(sx) && Number.isFinite(sy);
    const cx = w * 0.5;
    const cy = h * 0.5;
    let dx = 0;
    let dy = 0;
    if (inFront) {
      if (finite) {
        dx = sx - cx;
        dy = sy - cy;
      }
      if (Math.hypot(dx, dy) < 0.5) dy = -1;
    } else {
      // Behind the camera: steer by yaw so the edge arrow points back toward it.
      const yaw = player.yaw || 0;
      const wx = wp.x - player.pos.x;
      const wz = wp.z - player.pos.z;
      dx = wx * Math.cos(yaw) - wz * Math.sin(yaw);
      dy = -(-wx * Math.sin(yaw) - wz * Math.cos(yaw));
      if (Math.hypot(dx, dy) < 1e-4) dy = 1;
    }

    const horiz = Math.hypot(player.pos.x - wp.x, player.pos.z - wp.z);
    const nearAnchor = horiz < 3.4;
    const onScreen =
      !nearAnchor &&
      inFront &&
      finite &&
      _owWorld.z > -1.5 &&
      _owWorld.z < 1 &&
      sx >= left &&
      sx <= right &&
      sy >= top &&
      sy <= bottom;
    let px;
    let py;
    let angle = 0;
    let edge = false;
    if (nearAnchor) {
      // Standing on the objective (e.g. defending the uplink at the beacon):
      // show a calm status marker under the top HUD instead of an edge arrow.
      px = cx;
      py = top + 30;
    } else if (onScreen) {
      px = sx;
      py = sy;
    } else {
      edge = true;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len;
      const ny = dy / len;
      let tx = Infinity;
      let ty = Infinity;
      if (nx > 1e-5) tx = (right - cx) / nx;
      else if (nx < -1e-5) tx = (left - cx) / nx;
      if (ny > 1e-5) ty = (bottom - cy) / ny;
      else if (ny < -1e-5) ty = (top - cy) / ny;
      const t = Math.max(0, Math.min(tx, ty));
      px = Math.min(right, Math.max(left, cx + nx * t));
      py = Math.min(bottom, Math.max(top, cy + ny * t));
      angle = Math.atan2(ny, nx);
    }

    el.classList.toggle('gate', wp.kind === 'gate');
    el.classList.toggle('hold', wp.kind === 'hold');
    el.classList.toggle('outside', !!wp.outside);
    el.classList.toggle('inside', !!wp.inside);
    el.classList.toggle('edge', edge);
    el.classList.add('show');
    if (el.dataset.kind !== (wp.kind || '')) el.dataset.kind = wp.kind || '';
    el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;

    if (this.waypointLabel) {
      const label = wp.label || 'OBJECTIVE';
      if (label !== this._waypointLabelText) {
        this._waypointLabelText = label;
        this.waypointLabel.textContent = label;
      }
    }
    if (this.waypointDist) {
      const dist = Math.hypot(player.pos.x - wp.x, player.pos.z - wp.z);
      const txt = wp.inside && wp.kind === 'hold' ? 'IN ZONE' : `${Math.max(0, Math.round(dist))}m`;
      if (this.waypointDist.textContent !== txt) this.waypointDist.textContent = txt;
    }
    if (this.waypointArrow) {
      if (edge) {
        // Sit the chevron just inside the edge, pointing outward at the target.
        const ax = -Math.cos(angle) * 30;
        const ay = -Math.sin(angle) * 30;
        const deg = (angle * 180) / Math.PI + 90;
        this.waypointArrow.style.transform =
          `translate(-50%, -50%) translate(${ax.toFixed(1)}px, ${ay.toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;
      } else {
        this.waypointArrow.style.transform = '';
      }
    }
  }

  setOverlayFx(damageOpacity, flashOpacity) {
    this.damageEl.style.opacity = Math.max(0, Math.min(1, damageOpacity)).toFixed(3);
    this.flashEl.style.opacity = Math.max(0, Math.min(1, flashOpacity)).toFixed(3);
  }

  /** Critical-health screen effect: 0..1 severity + 0..1 heartbeat pulse. */
  setLowHealthFx(severity, beat) {
    const el = this.lowHealthEl;
    if (!el) return;
    const s = Math.max(0, Math.min(1, Number.isFinite(severity) ? severity : 0));
    const b = Math.max(0, Math.min(1, Number.isFinite(beat) ? beat : 0));
    el.style.setProperty('--low-sev', s.toFixed(3));
    el.style.setProperty('--low-beat', b.toFixed(3));
    el.style.opacity = s <= 0.001 ? '0' : Math.min(1, 0.16 + s * 0.84).toFixed(3);
    el.classList.toggle('show', s > 0.001);
    el.classList.toggle('critical', s > 0.4);
  }

  setFallbackHint(show) {
    this.fallbackHintWanted = !!show;
    this._syncHintVisibility();
  }

  /** Show a controller mapping hint, or null to restore the mouse fallback hint. */
  setControllerHint(text) {
    const value = typeof text === 'string' && text.length ? text : null;
    this.controllerHintText = value;
    if (this.controllerHint) {
      const next = value || '';
      if (this.controllerHint.textContent !== next) this.controllerHint.textContent = next;
      this.controllerHint.classList.toggle('show', !!value);
    }
    this._syncHintVisibility();
  }

  /** Menu-only controller navigation hint; null hides it. */
  setMenuPadHint(text) {
    if (!this.padMenuHint) return;
    const value = typeof text === 'string' && text.length ? text : null;
    this.padMenuHint.hidden = !value;
    if (value) this.padMenuHint.textContent = value;
  }

  _syncHintVisibility() {
    this.fallbackHint.classList.toggle('show', this.fallbackHintWanted && !this.controllerHintText);
  }

  healthHit() {
    this.healthPanel.classList.remove('hurt');
    void this.healthPanel.offsetWidth;
    this.healthPanel.classList.add('hurt');
  }

  // ---- transient feedback --------------------------------------------------

  toast({ site, sub, points, pointsSuffix = '' }) {
    if (!this.toasts) return;
    const siteText = String(site || '');
    const subText = Array.isArray(sub)
      ? sub.map((part) => (part && part.text ? part.text : '')).join('')
      : String(sub || '');
    const state = this.app ? this.app.dataset.state : '';
    const hidePoints = state === 'playing' || state === 'starting' || state === 'dying' || state === 'cleared';
    if (hidePoints) points = null;
    // Spawn / incoming warnings collapse into one compact alert chip.
    if (/⚠/.test(siteText) && (/INBOUND/i.test(siteText) || /SPAWN SIGNAL/i.test(subText))) {
      this._pushIncoming(siteText, subText);
      return;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this._toastSeen.get(siteText);
    if (last !== undefined && now - last < TOAST_DEDUPE_MS) return;
    this._toastSeen.set(siteText, now);
    if (this._toastSeen.size > 48) {
      for (const [key, seenAt] of this._toastSeen) {
        if (now - seenAt > 5000) this._toastSeen.delete(key);
      }
    }
    while (this.toasts.querySelectorAll('.toast').length >= TOAST_MAX) {
      const oldest = this.toasts.querySelector('.toast');
      if (!oldest) break;
      oldest.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast';

    const top = document.createElement('div');
    top.className = 'toast-top';
    const siteEl = document.createElement('span');
    siteEl.className = 'toast-site';
    siteEl.textContent = siteText;
    top.appendChild(siteEl);
    const isPoints = points !== null && points !== undefined;
    if (isPoints) {
      const ptsEl = document.createElement('span');
      ptsEl.className = 'toast-pts';
      ptsEl.textContent = `+${formatScore(points)}${pointsSuffix}`;
      top.appendChild(ptsEl);
    }

    if (subText) {
      const subEl = document.createElement('div');
      subEl.className = 'toast-sub';
      if (Array.isArray(sub)) {
        for (const part of sub) {
          const span = document.createElement('span');
          if (part.hot) span.className = 'hot';
          span.textContent = part.text;
          subEl.appendChild(span);
        }
      } else {
        subEl.textContent = sub || '';
      }
      el.append(top, subEl);
    } else {
      el.append(top);
    }
    this.toasts.appendChild(el);

    const visibleMs = isPoints ? TOAST_POINTS_MS : TOAST_EVENT_MS;
    const t1 = setTimeout(() => {
      el.classList.add('out');
      this.toastTimers.delete(t1);
    }, visibleMs);
    const t2 = setTimeout(() => {
      el.remove();
      this.toastTimers.delete(t2);
    }, visibleMs + TOAST_OUT_MS);
    this.toastTimers.add(t1);
    this.toastTimers.add(t2);
  }

  _pushIncoming(site, subText) {
    const alert = this.incomingAlert;
    if (!alert) return;
    this.incomingCountValue = (this.incomingCountValue || 0) + 1;
    if (this.incomingTimer) {
      clearTimeout(this.incomingTimer);
      this.incomingTimer = null;
    }
    const name = String(site || '')
      .replace(/⚠/g, '')
      .replace(/\bINBOUND\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const detail = String(subText || '')
      .replace(/^\s*SPAWN SIGNAL\s*·?\s*/i, '')
      .replace(/\bAERIAL UNIT\b/gi, 'AERIAL')
      .replace(/\bGROUND UNIT\b/gi, 'GROUND')
      .replace(/\s+/g, ' ')
      .trim();
    if (this.incomingCount) this.incomingCount.textContent = this.incomingCountValue > 1 ? `×${this.incomingCountValue}` : '';
    if (this.incomingLatest) this.incomingLatest.textContent = name;
    const wasShown = alert.classList.contains('show');
    alert.classList.add('show');
    if (wasShown) {
      alert.classList.remove('pulse');
      void alert.offsetWidth;
      alert.classList.add('pulse');
    }
    this.incomingTimer = setTimeout(() => {
      this.incomingTimer = null;
      this._resetIncoming();
    }, INCOMING_HOLD_MS);
  }

  _resetIncoming() {
    if (this.incomingTimer) {
      clearTimeout(this.incomingTimer);
      this.incomingTimer = null;
    }
    this.incomingCountValue = 0;
    if (this.incomingAlert) this.incomingAlert.classList.remove('show', 'pulse');
    if (this.incomingCount) this.incomingCount.textContent = '';
    if (this.incomingLatest) this.incomingLatest.textContent = '';
  }

  hitmarker(kill = false) {
    this.hitmark.classList.remove('show');
    this.hitmark.classList.toggle('kill', !!kill);
    void this.hitmark.offsetWidth;
    this.hitmark.classList.add('show');
  }

  // ---- overlays ------------------------------------------------------------

  setBest(best) {
    if (!best) {
      this.menuBest.textContent = 'NO RECORD YET';
      return;
    }
    this.menuBest.innerHTML = `<b>${formatScore(best.score)} PTS</b> · ${formatTime(best.time, true)} · RANK ${best.rank || '—'}`;
  }

  openPause(game) {
    this.pauseScore.textContent = formatScore(game.score);
    this.pauseTime.textContent = formatTime(game.elapsed);
    this.pauseProgress.textContent = `${Math.floor(game.getRouteInfo().progress * 100 + 1e-6)}%`;
    this.showOverlay('pause');
  }

  openVictory(data = {}) {
    const {
      score = 0,
      time = 0,
      chain = 1,
      destroyed = 0,
      rank = 'A',
      rankLabel = '',
      isNewBest = false,
      kills,
      bosses,
      difficulty,
      retries,
      accuracy,
      best,
      bestScore,
    } = data;
    this.victoryScore.textContent = formatScore(score);
    this.victoryTime.textContent = formatTime(time, true);
    this.victoryChain.textContent = `×${Math.max(1, chain)}`;
    this.victoryBlocks.textContent = formatScore(destroyed || 0);
    if (this.victoryKills) {
      this.victoryKills.textContent = Number.isFinite(kills) ? formatScore(kills) : '—';
    }
    if (this.victoryRetries) {
      this.victoryRetries.textContent = Number.isFinite(retries) ? String(Math.max(0, Math.round(retries))) : '—';
    }
    if (this.victoryBosses) {
      this.victoryBosses.textContent = Number.isFinite(bosses) ? String(Math.max(0, Math.round(bosses))) : '—';
    }
    const rawMode = String(difficulty || this.difficulty || '').trim().toLowerCase();
    const mode = rawMode.includes('hard') ? 'hard' : rawMode.includes('medium') ? 'medium' : rawMode.includes('easy') ? 'easy' : '';
    if (this.victoryDifficulty) {
      this.victoryDifficulty.textContent = mode ? mode.toUpperCase() : '—';
      this.victoryDifficulty.dataset.mode = mode || 'easy';
      this.victoryDifficulty.classList.toggle('empty', !mode);
    }
    if (this.victoryMode && mode) {
      this.victoryMode.textContent = `${mode.toUpperCase()} MODE`;
      this.victoryMode.dataset.mode = mode;
    }
    let personalBest = null;
    if (Number.isFinite(bestScore)) personalBest = bestScore;
    else if (typeof best === 'number' && Number.isFinite(best)) personalBest = best;
    else if (best && typeof best === 'object' && Number.isFinite(best.score)) personalBest = best.score;
    if (this.victoryBest) {
      if (personalBest === null && isNewBest) personalBest = score;
      this.victoryBest.hidden = personalBest === null;
      if (personalBest !== null) {
        this.victoryBest.innerHTML = `PERSONAL BEST <b>${formatScore(personalBest)} PTS</b>`;
      }
    }
    if (this.victoryNewBest) this.victoryNewBest.hidden = !isNewBest;
    if (this.victoryAccuracyCell) {
      const hasAccuracy = Number.isFinite(accuracy);
      this.victoryAccuracyCell.hidden = !hasAccuracy;
      if (hasAccuracy && this.victoryAccuracy) {
        const pct = Math.max(0, Math.min(100, accuracy <= 1 ? accuracy * 100 : accuracy));
        this.victoryAccuracy.textContent = `${Math.round(pct)}%`;
      }
    }
    const rankKey = ['S', 'A', 'B', 'C'].includes(rank) ? rank : 'A';
    const rankFallback = { S: 'Ghost of the Core', A: 'Clean Extraction', B: 'Hard Passage', C: 'Scorched Survivor' };
    this.victoryRank.textContent = rankKey;
    this.victoryRankLabel.textContent = rankLabel || rankFallback[rankKey];
    this.rankBadge.classList.remove('rank-S', 'rank-A', 'rank-B', 'rank-C');
    this.rankBadge.classList.add(`rank-${rankKey}`);
    const subs = {
      S: 'Through five districts, past every walker and straight into the Core. Barely a scratch — frighteningly clean.',
      A: 'Extraction secured with room to spare. The district behind you will need a new skyline.',
      B: 'You made it to the Core alive. The city behind you is a lot flatter than it used to be.',
      C: 'Bruised, charred, and standing in the extraction zone. A finish is a finish.',
    };
    this.victorySub.textContent = subs[rankKey] || subs.A;
    this.showOverlay('victory');
  }

  openDefeat(data) {
    const { score, time, progress, chain } = data;
    this.defeatScore.textContent = formatScore(score);
    this.defeatTime.textContent = formatTime(time, true);
    this.defeatProgress.textContent = `${Math.floor(progress * 100 + 1e-6)}%`;
    this.defeatChain.textContent = `×${Math.max(1, chain)}`;
    this.showOverlay('defeat');
  }

  // ---- death / kill screen -------------------------------------------------

  /**
   * Show the full-screen kill screen. `canRespawn` switches between the
   * checkpoint redeploy state and the run-failed state; the countdown itself
   * is owned by main (call updateDeathScreen every frame while dying).
   */
  openDeathScreen({ canRespawn = false, checkpointName = '', countdown = 0, total = 0, cause = '', difficulty = '' } = {}) {
    const el = this.deathEl;
    if (!el) return;
    const respawn = !!canRespawn;
    const countdownSec = Number.isFinite(countdown) ? countdown : 0;
    const rawTotal = Number.isFinite(total) && total > 0 ? total : 0;
    const totalSec = rawTotal > 0 ? rawTotal : Math.max(1, countdownSec || 0);
    this._deathTotal = totalSec;
    this._deathLastDisplay = '';
    this._deathLastSecond = null;
    this._deathLastRatio = -1;
    el.classList.remove('show', 'active', 'urgent', 'critical', 'expired', 'redeploying', 'can-respawn', 'failed');
    el.classList.add(respawn ? 'can-respawn' : 'failed');
    el.setAttribute('aria-hidden', 'false');
    if (this.deathKicker) this.deathKicker.textContent = 'VITALS FLATLINE';
    if (this.deathTitle) this.deathTitle.textContent = 'KILLED';
    if (this.deathCause) this.deathCause.textContent = String(cause || 'HOSTILE FIRE').toUpperCase();
    if (this.deathMode) {
      const raw = String(difficulty || '').trim().toLowerCase();
      const mode = raw.includes('hard') ? 'hard' : raw.includes('medium') ? 'medium' : raw.includes('easy') ? 'easy' : raw;
      this.deathMode.hidden = !mode;
      if (mode) {
        this.deathMode.textContent = `${mode.toUpperCase()} MODE`;
        this.deathMode.dataset.mode = mode;
      }
    }
    if (this.deathCountLabel) this.deathCountLabel.textContent = respawn ? 'REDEPLOY IN' : 'DEBRIEF IN';
    if (this.deathRespawnLabel) this.deathRespawnLabel.textContent = respawn ? 'RESPAWNING AT CHECKPOINT' : 'MISSION FAILED';
    if (this.deathCheckpoint) {
      if (respawn) {
        const name = String(checkpointName || '').trim().toUpperCase();
        this.deathCheckpoint.textContent = !name
          ? 'CHECKPOINT — LAST SAVED'
          : /^CHECKPOINT\b/i.test(name) ? name : `CHECKPOINT — ${name}`;
      } else {
        this.deathCheckpoint.textContent = 'NO CHECKPOINT SAVED';
      }
    }
    if (this.deathFoot) {
      this.deathFoot.textContent = respawn
        ? 'VITALS + AMMO RESTORED ON REDEPLOY'
        : 'RUN TERMINATED · DEBRIEF INCOMING';
    }
    this._applyDeathCountdown(countdownSec, totalSec);
    // Re-trigger entry animations even if the screen is reopened rapidly.
    void el.offsetWidth;
    el.classList.add('show', 'active');
  }

  /** Per-frame countdown sync; safe to call before openDeathScreen. */
  updateDeathScreen(countdown, total) {
    if (!this.deathEl) return;
    if (Number.isFinite(total) && total > 0) this._deathTotal = total;
    const totalSec = this._deathTotal > 0 ? this._deathTotal : 1;
    this._applyDeathCountdown(countdown, totalSec);
  }

  /** Hide the kill screen immediately and clear its transient state. */
  closeDeathScreen() {
    const el = this.deathEl;
    if (!el) return;
    el.classList.remove('show', 'active', 'urgent', 'critical', 'expired', 'redeploying', 'can-respawn', 'failed');
    el.setAttribute('aria-hidden', 'true');
    this._deathLastDisplay = '';
    this._deathLastSecond = null;
    this._deathLastRatio = -1;
    if (this.deathCount) this.deathCount.classList.remove('tick');
    if (this.deathRingFill) this.deathRingFill.style.strokeDashoffset = '0';
    if (this.deathBarFill) this.deathBarFill.style.transform = 'scaleX(1)';
  }

  _applyDeathCountdown(countdown, total) {
    const el = this.deathEl;
    if (!el) return;
    const sec = Math.max(0, Number.isFinite(countdown) ? countdown : 0);
    const totalSec = Number.isFinite(total) && total > 0 ? total : (this._deathTotal > 0 ? this._deathTotal : 1);
    const ratio = Math.max(0, Math.min(1, sec / totalSec));
    const rounded = Math.round(sec * 10) / 10;
    const display = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    if (this.deathCount && display !== this._deathLastDisplay) {
      this.deathCount.textContent = display;
      const whole = Math.ceil(sec);
      if (this._deathLastDisplay !== '' && this._deathLastSecond !== null && whole !== this._deathLastSecond && sec > 0) {
        this.deathCount.classList.remove('tick');
        void this.deathCount.offsetWidth;
        this.deathCount.classList.add('tick');
      }
      this._deathLastSecond = whole;
      this._deathLastDisplay = display;
    }
    if (Math.abs(ratio - this._deathLastRatio) > 0.0005 || this._deathLastRatio < 0) {
      this._deathLastRatio = ratio;
      if (this.deathRingFill) {
        this.deathRingFill.style.strokeDashoffset = (DEATH_RING_LENGTH * (1 - ratio)).toFixed(2);
      }
      if (this.deathBarFill) this.deathBarFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    const redeploying = sec > 0.02 && sec <= 0.8;
    el.classList.toggle('urgent', sec <= 1.35 && !redeploying);
    el.classList.toggle('critical', sec <= 0.55 && !redeploying);
    el.classList.toggle('expired', sec <= 0.02);
    const wasRedeploying = el.classList.contains('redeploying');
    el.classList.toggle('redeploying', redeploying);
    if (redeploying && !wasRedeploying) {
      if (this.deathCount) this.deathCount.classList.remove('tick');
    }
    const canRespawn = el.classList.contains('can-respawn');
    if (this.deathCountLabel) {
      setText(this.deathCountLabel, redeploying ? (canRespawn ? 'DEPLOYING' : 'DEBRIEF') : canRespawn ? 'REDEPLOY IN' : 'DEBRIEF IN');
    }
    if (this.deathRespawnLabel) {
      setText(this.deathRespawnLabel, redeploying
        ? (canRespawn ? 'REDEPLOYING NOW' : 'DEBRIEF READY')
        : canRespawn ? 'RESPAWNING AT CHECKPOINT' : 'MISSION FAILED');
    }
  }
}
