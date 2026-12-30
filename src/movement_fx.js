// ---------------------------------------------------------------------------
// Movement feedback overlay: sprint speed lines / wind streaks / dust and the
// jetpack rocket-dash radial burst. A single pointer-events:none DOM layer
// (z-index 9, above lens grime 7, below HUD 10) driven by cheap CSS gradients
// and transforms; the centre of the screen stays clear so the reticle and ADS
// remain readable. Also drives sprint dust puffs through FX and lens grime.
//
// Integration:
//   const movementFx = new MovementFX(game); // once
//   movementFx.update(dt);                   // every frame (from _frame)
//   movementFx.fovBoost                      // add to FOV while active
//   movementFx.reset();                      // run restart / menu
// ---------------------------------------------------------------------------
import { PLAYER } from './config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const MF_CSS = `
#movement-fx {
  position: absolute;
  inset: 0;
  z-index: 9;
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  will-change: opacity;
}
#movement-fx .mf-layer {
  position: absolute;
  inset: -14%;
  pointer-events: none;
  opacity: 0;
  will-change: opacity, transform;
  transform-origin: 50% 50%;
}
#movement-fx .mf-lines-a {
  background: repeating-conic-gradient(
    from 0deg at 50% 50%,
    rgba(255, 255, 255, 0) 0deg 2.6deg,
    rgba(198, 232, 255, 0.62) 2.95deg 3.3deg,
    rgba(255, 255, 255, 0) 3.7deg 6.2deg
  );
  -webkit-mask-image: radial-gradient(ellipse at 50% 50%, transparent 36%, rgba(0, 0, 0, 0.32) 54%, #000 84%);
  mask-image: radial-gradient(ellipse at 50% 50%, transparent 36%, rgba(0, 0, 0, 0.32) 54%, #000 84%);
  mix-blend-mode: screen;
}
#movement-fx .mf-lines-b {
  background: repeating-conic-gradient(
    from 1.6deg at 50% 50%,
    rgba(255, 255, 255, 0) 0deg 4.2deg,
    rgba(255, 214, 150, 0.5) 4.5deg 4.85deg,
    rgba(255, 255, 255, 0) 5.3deg 9.4deg
  );
  -webkit-mask-image: radial-gradient(ellipse at 50% 50%, transparent 44%, rgba(0, 0, 0, 0.28) 60%, #000 88%);
  mask-image: radial-gradient(ellipse at 50% 50%, transparent 44%, rgba(0, 0, 0, 0.28) 60%, #000 88%);
  mix-blend-mode: screen;
}
#movement-fx .mf-wind {
  inset: -10% -24%;
  background: repeating-linear-gradient(
    90deg,
    rgba(205, 234, 255, 0) 0px,
    rgba(205, 234, 255, 0) 84px,
    rgba(205, 234, 255, 0.42) 90px,
    rgba(205, 234, 255, 0.12) 96px,
    rgba(205, 234, 255, 0) 104px
  );
  -webkit-mask-image: radial-gradient(ellipse at 50% 50%, transparent 44%, rgba(0, 0, 0, 0.45) 66%, #000 96%);
  mask-image: radial-gradient(ellipse at 50% 50%, transparent 44%, rgba(0, 0, 0, 0.45) 66%, #000 96%);
  mix-blend-mode: screen;
}
#movement-fx .mf-vignette {
  background:
    radial-gradient(ellipse at 50% 50%, transparent 42%, rgba(96, 168, 255, 0.24) 78%, rgba(42, 96, 190, 0.4) 100%),
    linear-gradient(90deg, rgba(255, 130, 60, 0.12), transparent 14%, transparent 86%, rgba(120, 200, 255, 0.14));
}
#movement-fx .mf-chroma {
  background: linear-gradient(
    90deg,
    rgba(255, 70, 48, 0.22) 0%,
    rgba(255, 70, 48, 0) 9%,
    rgba(255, 255, 255, 0) 91%,
    rgba(48, 200, 255, 0.22) 100%
  );
  mix-blend-mode: screen;
}
#movement-fx .mf-jetburst {
  inset: -18%;
  background: repeating-conic-gradient(
    from 0deg at 50% 50%,
    rgba(255, 255, 255, 0) 0deg 3.8deg,
    rgba(190, 246, 255, 0.9) 4.4deg 5.2deg,
    rgba(255, 255, 255, 0) 6deg 8.6deg,
    rgba(255, 196, 120, 0.8) 9.2deg 9.8deg,
    rgba(255, 255, 255, 0) 10.6deg 13.4deg
  );
  -webkit-mask-image: radial-gradient(ellipse at 50% 50%, transparent 30%, rgba(0, 0, 0, 0.4) 50%, #000 82%);
  mask-image: radial-gradient(ellipse at 50% 50%, transparent 30%, rgba(0, 0, 0, 0.4) 50%, #000 82%);
  mix-blend-mode: screen;
}
#movement-fx .mf-jetring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 74vmin;
  height: 74vmin;
  margin-left: -37vmin;
  margin-top: -37vmin;
  border-radius: 50%;
  border: 2px solid rgba(160, 242, 255, 0.75);
  box-shadow:
    0 0 38px rgba(80, 204, 255, 0.45),
    inset 0 0 30px rgba(255, 180, 96, 0.32);
  opacity: 0;
  will-change: opacity, transform;
  transform-origin: 50% 50%;
}
`;

export class MovementFX {
  constructor(game) {
    this.game = game || null;
    this.enabled = typeof document !== 'undefined';
    this.root = null;
    this.el = {};
    this.visible = false;
    this.mode = 'idle';

    // smoothed intensities
    this.sprintK = 0;
    this.dashKick = 0;
    this.jetK = 0;
    this.jetBurst = 0;
    this.fovBoost = 0;

    // telemetry / debug
    this.dustPuffs = 0;
    this.debrisKicks = 0;
    this.lensSplats = 0;
    this.sprintStarts = 0;
    this.jetIgnites = 0;

    this._sprinting = false;
    this._jetActive = false;
    this._dustAcc = 0;
    this._lensDustAcc = 0;
    this._time = 0;
    this._styleCache = {};
    this._applied = {
      k: 0,
      jet: 0,
      linesA: 0,
      linesB: 0,
      wind: 0,
      vignette: 0,
      chroma: 0,
      burst: 0,
      ring: 0,
    };

    if (!this.enabled) return;
    this._injectStyle();
    this._build();
  }

  _injectStyle() {
    let style = document.getElementById('movement-fx-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'movement-fx-style';
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = MF_CSS;
  }

  _build() {
    const doc = document;
    const parent = doc.getElementById('app') || doc.body || doc.documentElement;
    const make = (tag, cls, par) => {
      const node = doc.createElement(tag);
      if (cls) node.className = cls;
      par.appendChild(node);
      return node;
    };
    const root = make('div', null, parent);
    root.id = 'movement-fx';
    root.setAttribute('aria-hidden', 'true');
    root.style.position = parent === doc.body ? 'fixed' : 'absolute';
    root.style.zIndex = '9';
    root.style.pointerEvents = 'none';
    root.style.opacity = '0';
    root.style.visibility = 'hidden';
    this.root = root;

    this.el.linesA = make('div', 'mf-layer mf-lines-a', root);
    this.el.linesB = make('div', 'mf-layer mf-lines-b', root);
    this.el.wind = make('div', 'mf-layer mf-wind', root);
    this.el.vignette = make('div', 'mf-layer mf-vignette', root);
    this.el.chroma = make('div', 'mf-layer mf-chroma', root);
    this.el.burst = make('div', 'mf-layer mf-jetburst', root);
    this.el.ring = make('div', 'mf-jetring', root);
  }

  _style(key, el, prop, value) {
    if (!el) return;
    if (this._styleCache[key] === value) return;
    this._styleCache[key] = value;
    el.style[prop] = value;
  }

  _setOpacity(key, value) {
    const v = +value.toFixed(3);
    this._style(key + '.o', this.el[key], 'opacity', v === 0 ? '0' : String(v));
  }

  /** Public hook for a manual jet ignition trigger (tests / event wiring). */
  onJetIgnite() {
    this.jetBurst = 1;
    this.jetK = Math.max(this.jetK, 0.85);
    this.jetIgnites++;
  }

  reset() {
    this.sprintK = 0;
    this.dashKick = 0;
    this.jetK = 0;
    this.jetBurst = 0;
    this.fovBoost = 0;
    this.dustPuffs = 0;
    this.debrisKicks = 0;
    this.lensSplats = 0;
    this.sprintStarts = 0;
    this.jetIgnites = 0;
    this._sprinting = false;
    this._jetActive = false;
    this._dustAcc = 0;
    this._lensDustAcc = 0;
    this._time = 0;
    this.visible = false;
    this.mode = 'idle';
    this._styleCache = {};
    const a = this._applied;
    a.k = 0;
    a.jet = 0;
    a.linesA = 0;
    a.linesB = 0;
    a.wind = 0;
    a.vignette = 0;
    a.chroma = 0;
    a.burst = 0;
    a.ring = 0;
    if (this.root) {
      this.root.style.opacity = '0';
      this.root.style.visibility = 'hidden';
    }
    for (const key of ['linesA', 'linesB', 'wind', 'vignette', 'chroma', 'burst']) {
      if (this.el[key]) this.el[key].style.opacity = '0';
    }
    if (this.el.ring) this.el.ring.style.opacity = '0';
  }

  update(dt = 0.016) {
    if (!this.enabled) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0.016;
    const g = this.game;
    const p = g && g.player;
    const playing = !!g && g.state === 'playing';
    this._time += step;

    // ---- sprint dash intensity -------------------------------------------
    const speed = p ? p.speed2d : 0;
    const overdrive = !!g && g.overdriveTimer > 0;
    const fast = !!p && (p.sprinting || (overdrive && speed > PLAYER.walkSpeed * 1.05));
    const sprintTarget =
      playing && p && !p.aiming && p.grounded && fast
        ? clamp((speed - 5.1) / (PLAYER.sprintSpeed - 5.1), 0, 1.15)
        : 0;
    const wasSprinting = this._sprinting;
    this._sprinting = sprintTarget > 0.12;
    if (this._sprinting && !wasSprinting) {
      this.dashKick = 1;
      this.sprintStarts++;
      this._dustAcc = 1.2;
      this._burstSprintKick(p);
    }
    this.sprintK += (sprintTarget - this.sprintK) * (1 - Math.exp(-(sprintTarget > this.sprintK ? 11 : 7.5) * step));
    if (this.sprintK < 0.002) this.sprintK = 0;
    this.dashKick *= Math.exp(-5.0 * step);
    if (this.dashKick < 0.002) this.dashKick = 0;

    // ---- jetpack rocket dash intensity -----------------------------------
    const jetActive = playing && !!p && p.jetActive;
    if (jetActive && !this._jetActive) this.onJetIgnite();
    this._jetActive = jetActive;
    const jetTarget = jetActive ? 1 : 0;
    this.jetK += (jetTarget - this.jetK) * (1 - Math.exp(-(jetActive ? 18 : 8.5) * step));
    if (this.jetK < 0.002) this.jetK = 0;
    this.jetBurst *= Math.exp(-4.4 * step);
    if (this.jetBurst < 0.002) this.jetBurst = 0;

    // ---- sprint dust puffs / kicked debris / lens specks ------------------
    if (playing && p && p.grounded && this.sprintK > 0.16 && speed > 4.8) {
      const rate = 6 + 9 * Math.min(1.2, this.sprintK);
      this._dustAcc += step * rate;
      let guard = 0;
      while (this._dustAcc >= 1 && guard < 3) {
        this._dustAcc -= 1;
        guard++;
        const vx = p.vel.x;
        const vz = p.vel.z;
        const len = Math.hypot(vx, vz) || 1;
        const dx = -vx / len;
        const dz = -vz / len;
        if (g.fx && typeof g.fx.sprintDust === 'function') {
          g.fx.sprintDust(p.pos, dx, dz, 0.55 + 0.5 * Math.min(1.1, this.sprintK));
          this.dustPuffs++;
          this.debrisKicks++;
        }
      }
      this._lensDustAcc += step * (0.55 + 0.55 * Math.min(1.1, this.sprintK));
      if (this._lensDustAcc >= 0.7) {
        this._lensDustAcc = 0;
        if (g.lensFx && g.lensFx.addSprintDust(0.28 + 0.3 * Math.min(1, this.sprintK))) this.lensSplats++;
      }
    } else {
      if (this._dustAcc > 0.6) this._dustAcc = 0.6;
      if (this._lensDustAcc > 0.8) this._lensDustAcc = 0.8;
    }

    // ---- FOV boost + DOM overlay -----------------------------------------
    const adsScale = p && p.aiming ? 0.25 : 1;
    this.fovBoost = playing
      ? (this.sprintK * 1.4 + this.dashKick * 1.8 + this.jetK * 4.4 + this.jetBurst * 3.6) * adsScale
      : 0;
    this._applyDom(playing, adsScale);
  }

  _burstSprintKick(p) {
    const g = this.game;
    if (!g || !g.fx || typeof g.fx.sprintDust !== 'function' || !p) return;
    const v = p.vel;
    const len = Math.hypot(v.x, v.z) || 1;
    const dx = -v.x / len;
    const dz = -v.z / len;
    for (let i = 0; i < 2; i++) {
      g.fx.sprintDust(p.pos, dx, dz, 1.15);
      this.dustPuffs++;
      this.debrisKicks++;
    }
  }

  _applyDom(playing, adsScale) {
    const k = Math.min(1.15, this.sprintK + this.dashKick * 0.42) * adsScale;
    // Running feedback is intentionally subtle (~55% of the original overlay)
    // so speed lines/vignette/chroma never overpower the view; jetpack bursts
    // stay full-strength for their rocket-dash moment.
    const ks = k * 0.55;
    const jet = Math.min(1.25, this.jetK + this.jetBurst * 0.78) * adsScale;
    const active = playing && (k > 0.012 || jet > 0.012);
    const a = this._applied;
    a.k = k;
    a.jet = jet;

    if (active !== this.visible) {
      this.visible = active;
      if (this.root) {
        if (active) {
          this.root.style.visibility = 'visible';
          this.root.style.opacity = '1';
        } else {
          this.root.style.opacity = '0';
          this.root.style.visibility = 'hidden';
        }
      }
    }
    if (!active) {
      this.mode = 'idle';
      if (a.linesA !== 0 || a.burst !== 0 || this._styleCache['root.mode'] !== 'idle') {
        a.linesA = a.linesB = a.wind = a.vignette = a.chroma = a.burst = a.ring = 0;
        this._setOpacity('linesA', 0);
        this._setOpacity('linesB', 0);
        this._setOpacity('wind', 0);
        this._setOpacity('vignette', 0);
        this._setOpacity('chroma', 0);
        this._setOpacity('burst', 0);
        this._setOpacity('ring', 0);
        if (this.root && this.root.dataset.mode !== 'idle') this.root.dataset.mode = 'idle';
        this._styleCache['root.mode'] = 'idle';
      }
      return;
    }

    const linesA = clamp(0.04 + ks * 0.6 + jet * 0.34, 0, 0.86);
    const linesB = clamp(0.02 + ks * 0.34 + jet * 0.5, 0, 0.72);
    const wind = clamp(ks * 0.36 + jet * 0.16, 0, 0.6);
    const vignette = clamp(ks * 0.4 + jet * 0.34, 0, 0.66);
    const chroma = clamp(ks * 0.32 + jet * 0.26, 0, 0.5);
    const burst = clamp(this.jetBurst * 0.9 * adsScale, 0, 0.9);
    const ring = clamp(this.jetBurst * 0.62 * adsScale, 0, 0.62);
    this.mode = jet > 0.2 ? 'jet' : 'sprint';
    if (this.root) {
      if (this.root.dataset.mode !== this.mode) this.root.dataset.mode = this.mode;
    }

    a.linesA = linesA;
    a.linesB = linesB;
    a.wind = wind;
    a.vignette = vignette;
    a.chroma = chroma;
    a.burst = burst;
    a.ring = ring;

    this._setOpacity('linesA', linesA);
    this._setOpacity('linesB', linesB);
    this._setOpacity('wind', wind);
    this._setOpacity('vignette', vignette);
    this._setOpacity('chroma', chroma);
    this._setOpacity('burst', burst);
    this._setOpacity('ring', ring);

    const t = this._time;
    this._style(
      'linesA.t',
      this.el.linesA,
      'transform',
      `rotate(${(t * (9 + ks * 24)).toFixed(1)}deg) scale(${(1.015 + 0.03 * ks + 0.03 * jet).toFixed(3)})`,
    );
    this._style(
      'linesB.t',
      this.el.linesB,
      'transform',
      `rotate(${(-t * (16 + 26 * (k + jet))).toFixed(1)}deg) scale(${(1.05 + 0.06 * k).toFixed(3)})`,
    );
    this._style(
      'wind.t',
      this.el.wind,
      'transform',
      `translate3d(${(Math.sin(t * 13) * 1.5 * k).toFixed(2)}%, 0, 0) skewX(${(-6 - 6 * k).toFixed(1)}deg)`,
    );
    this._style(
      'burst.t',
      this.el.burst,
      'transform',
      `rotate(${(t * 44).toFixed(1)}deg) scale(${(0.86 + 0.55 * (1 - this.jetBurst)).toFixed(3)})`,
    );
    this._style(
      'ring.t',
      this.el.ring,
      'transform',
      `scale(${(0.55 + 1.35 * (1 - this.jetBurst)).toFixed(3)})`,
    );
  }

  getDebugState() {
    const a = this._applied;
    return {
      enabled: this.enabled,
      visible: this.visible,
      mode: this.mode,
      sprintK: +this.sprintK.toFixed(4),
      dashKick: +this.dashKick.toFixed(4),
      jetK: +this.jetK.toFixed(4),
      jetBurst: +this.jetBurst.toFixed(4),
      fovBoost: +this.fovBoost.toFixed(3),
      speedLines: +a.linesA.toFixed(3),
      speedLines2: +a.linesB.toFixed(3),
      wind: +a.wind.toFixed(3),
      vignette: +a.vignette.toFixed(3),
      chroma: +a.chroma.toFixed(3),
      jetBurstFx: +a.burst.toFixed(3),
      jetRing: +a.ring.toFixed(3),
      dustPuffs: this.dustPuffs,
      debrisKicks: this.debrisKicks,
      lensSplats: this.lensSplats,
      sprintStarts: this.sprintStarts,
      jetIgnites: this.jetIgnites,
      dom: !!(this.root && this.root.isConnected),
      zIndex: 9,
    };
  }
}
