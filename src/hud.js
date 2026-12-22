import { CHAIN_WINDOW, MAX_CHAIN, WEAPONS, WEAPON_ORDER } from './config.js';

const $ = (id) => document.getElementById(id);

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

    // progress
    this.pct = $('progress-pct');
    this.progressCount = $('progress-count');
    this.progressFill = $('progress-fill');
    this.progressBar = $('progress-bar');

    // stats
    this.score = $('stat-score');
    this.time = $('stat-time');
    this.chainChip = $('chain-chip');
    this.chainFill = $('chain-fill');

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
    this.brandSub = $('brand-sub');
    this.weaponPanel = $('weapon-panel');
    this.weaponName = $('weapon-name');
    this.ammoCount = $('ammo-count');
    this.ammoMax = $('ammo-max');
    this.ammoPips = $('ammo-pips');
    this.ammoStatus = $('ammo-status');

    // fx layers
    this.damageEl = $('damage-vignette');
    this.flashEl = $('flash');
    this.fallbackHint = $('fallback-hint');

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
    this.victoryNewBest = $('victory-newbest');
    this.victoryRank = $('victory-rank');
    this.victoryRankLabel = $('victory-rank-label');
    this.rankBadge = $('rank-badge');
    this.defeatScore = $('defeat-score');
    this.defeatTime = $('defeat-time');
    this.defeatProgress = $('defeat-progress');
    this.defeatChain = $('defeat-chain');

    this.pips = [];
    this.currentWeaponId = null;
    this.weaponSlots = $('weapon-slots');
    this.slotEls = {};
    if (this.weaponSlots) {
      for (const id of WEAPON_ORDER) {
        const def = WEAPONS[id];
        const el = document.createElement('span');
        el.className = 'wslot';
        el.dataset.weapon = id;
        const key = document.createElement('b');
        key.textContent = String(def.slot);
        el.appendChild(key);
        el.appendChild(document.createTextNode(def.short));
        this.weaponSlots.appendChild(el);
        this.slotEls[id] = el;
      }
    }
    this._ensureWeapon(WEAPONS.rocket);

    this.lastScore = 0;
    this.bumpTimer = null;
    this.lastHealth = 100;
  }

  /** Rebuild pips / labels when the active weapon changes. */
  _ensureWeapon(def) {
    if (this.currentWeaponId === def.id) return;
    this.currentWeaponId = def.id;
    if (this.weaponName) this.weaponName.textContent = def.name;
    if (this.ammoMax) this.ammoMax.textContent = String(def.magSize);
    this.ammoPips.innerHTML = '';
    this.pips = [];
    this.weaponPanel.classList.remove('ticks', 'shells');
    if (def.display === 'ticks') this.weaponPanel.classList.add('ticks');
    else if (def.display === 'shells') this.weaponPanel.classList.add('shells');
    for (let i = 0; i < def.magSize; i++) {
      const pip = document.createElement('span');
      pip.className = 'pip';
      this.ammoPips.appendChild(pip);
      this.pips.push(pip);
    }
    for (const [id, el] of Object.entries(this.slotEls)) {
      el.classList.toggle('active', id === def.id);
    }
  }

  setState(state) {
    this.app.dataset.state = state;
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
    this.toasts.innerHTML = '';
    for (const t of this.toastTimers) clearTimeout(t);
    this.toastTimers.clear();
    this.score.textContent = '0';
    this.time.textContent = '00:00';
    this.healthNum.textContent = '100';
    if (this.healthTag) this.healthTag.textContent = 'STABLE';
    this.healthFill.style.width = '100%';
    this.healthBar.setAttribute('aria-valuenow', '100');
    this.healthPanel.classList.remove('low', 'hurt', 'regen');
    this.currentWeaponId = null;
    this.weaponPanel.classList.remove('reloading', 'empty');
    this.ammoStatus.textContent = 'READY';
    this.crosshair.classList.remove('reloading', 'aiming');
    this.reloadRing.style.setProperty('--p', '0deg');
    this.chainChip.classList.remove('on');
    this.chainChip.textContent = 'CHAIN ×1';
    this.chainFill.style.width = '0%';
    this.damageEl.style.opacity = '0';
    this.flashEl.style.opacity = '0';
    this.fallbackHint.classList.remove('show');
    this.hitmark.classList.remove('show');
  }

  // ---- per-frame HUD sync --------------------------------------------------

  update(game) {
    const { world, launcher, player } = game;

    // route / extraction progress
    const route = game.getRouteInfo();
    const progress = route.progress;
    const pctInt = Math.floor(progress * 100 + 1e-6);
    this.pct.textContent = `${pctInt}%`;
    this.progressCount.textContent = `${Math.round(route.dist)}m TO EXTRACTION`;
    this.progressFill.style.width = `${(progress * 100).toFixed(2)}%`;
    this.progressBar.setAttribute('aria-valuenow', String(pctInt));
    if (this.brandSub) {
      this.brandSub.textContent = `DISTRICT ${route.chunk}/${route.chunks} // ${route.district}`;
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
    this.chainChip.textContent = `CHAIN ×${activeChain ? mult : 1}`;
    this.chainChip.classList.toggle('on', activeChain);
    this.chainFill.style.width = `${Math.max(0, Math.min(1, game.chainTimer / CHAIN_WINDOW)) * 100}%`;

    // health + regeneration status
    const hp = Math.max(0, Math.round(player.health));
    this.healthNum.textContent = String(hp);
    this.healthFill.style.width = `${Math.max(0, Math.min(100, (player.health / 100) * 100))}%`;
    this.healthBar.setAttribute('aria-valuenow', String(hp));
    this.healthPanel.classList.toggle('low', hp <= 34);
    this.healthPanel.classList.toggle('regen', !!player.regenerating);
    if (this.healthTag) {
      if (player.health >= 99.95) this.healthTag.textContent = 'STABLE';
      else if (player.regenerating) this.healthTag.textContent = 'REGENERATING';
      else if (player.dead) this.healthTag.textContent = 'DOWN';
      else this.healthTag.textContent = `REGEN ${Math.max(0, player.regenDelay).toFixed(1)}s`;
    }

    // weapon + crosshair
    const def = launcher.def;
    this._ensureWeapon(def);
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
        : 'READY';
    this.crosshair.classList.toggle('reloading', launcher.reloading);
    this.crosshair.classList.toggle('aiming', !!player.aiming);
    this.reloadRing.style.setProperty('--p', `${(launcher.reloadProgress * 360).toFixed(1)}deg`);

    // low-health pulse is driven by main through setDamageFx
  }

  setOverlayFx(damageOpacity, flashOpacity) {
    this.damageEl.style.opacity = Math.max(0, Math.min(1, damageOpacity)).toFixed(3);
    this.flashEl.style.opacity = Math.max(0, Math.min(1, flashOpacity)).toFixed(3);
  }

  setFallbackHint(show) {
    this.fallbackHint.classList.toggle('show', !!show);
  }

  healthHit() {
    this.healthPanel.classList.remove('hurt');
    void this.healthPanel.offsetWidth;
    this.healthPanel.classList.add('hurt');
  }

  // ---- transient feedback --------------------------------------------------

  toast({ site, sub, points, pointsSuffix = '' }) {
    while (this.toasts.children.length >= 4) {
      this.toasts.firstElementChild.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast';

    const top = document.createElement('div');
    top.className = 'toast-top';
    const siteEl = document.createElement('span');
    siteEl.className = 'toast-site';
    siteEl.textContent = site;
    top.appendChild(siteEl);
    if (points !== null && points !== undefined) {
      const ptsEl = document.createElement('span');
      ptsEl.className = 'toast-pts';
      ptsEl.textContent = `+${formatScore(points)}${pointsSuffix}`;
      top.appendChild(ptsEl);
    }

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
    this.toasts.appendChild(el);

    const t1 = setTimeout(() => {
      el.classList.add('out');
      this.toastTimers.delete(t1);
    }, 2500);
    const t2 = setTimeout(() => {
      el.remove();
      this.toastTimers.delete(t2);
    }, 2820);
    this.toastTimers.add(t1);
    this.toastTimers.add(t2);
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
      this.menuBest.textContent = 'NO RECORD YET — SET THE BAR';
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

  openVictory(data) {
    const { score, time, chain, destroyed, rank, rankLabel, isNewBest } = data;
    this.victoryScore.textContent = formatScore(score);
    this.victoryTime.textContent = formatTime(time, true);
    this.victoryChain.textContent = `×${Math.max(1, chain)}`;
    this.victoryBlocks.textContent = formatScore(destroyed || 0);
    this.victoryNewBest.hidden = !isNewBest;
    this.victoryRank.textContent = rank;
    this.victoryRankLabel.textContent = rankLabel;
    this.rankBadge.classList.remove('rank-S', 'rank-A', 'rank-B', 'rank-C');
    this.rankBadge.classList.add(`rank-${rank}`);
    const subs = {
      S: 'Through five districts, past every walker and straight into the Core. Barely a scratch — frighteningly clean.',
      A: 'Extraction secured with room to spare. The district behind you will need a new skyline.',
      B: 'You made it to the Core alive. The city behind you is a lot flatter than it used to be.',
      C: 'Bruised, charred, and standing in the extraction zone. A finish is a finish.',
    };
    this.victorySub.textContent = subs[rank] || subs.A;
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
}
