// ---------------------------------------------------------------------------
// ADS visor overlay: neon sight frame, zoom/weapon readout and a live target
// lock card driven by the camera and EnemySystem. Everything is created at
// runtime (DOM + injected CSS, no external assets), pointer-events are none,
// and the layer sits above the HUD (z-index 10) but below menu overlays (30)
// and diagnostics (180).
//
// Integration:
//   const visor = new Visor(game);   // once, after HUD exists
//   visor.update(dt);                // every frame (e.g. at end of stepSimulation or _frame)
//   visor.reset();                   // on run restart / hard state reset
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { WEAPON } from './config.js';

const TARGET_RANGE = 90;
const CARD_WIDTH = 236;
const CARD_HEIGHT = 156;
const clamp = THREE.MathUtils.clamp;

const VISOR_CSS = `
#visor-overlay {
  --v-cyan: #7ef6ff;
  --v-cyan-soft: rgba(126, 246, 255, 0.72);
  --v-faint: rgba(126, 246, 255, 0.24);
  --v-lock: var(--v-cyan);
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  color: var(--v-cyan);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-variant-numeric: tabular-nums;
  text-transform: uppercase;
  -webkit-user-select: none;
  user-select: none;
  will-change: opacity;
}
#visor-overlay.is-boss { --v-lock: #ffbd5c; }
#visor-overlay *,
#visor-overlay *::before,
#visor-overlay *::after {
  box-sizing: border-box;
  pointer-events: none !important;
}
#visor-overlay .visor-lens {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
#visor-overlay .visor-vignette {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse at 50% 50%, transparent 46%, rgba(0, 12, 22, 0.16) 74%, rgba(0, 5, 12, 0.46) 100%),
    linear-gradient(90deg, rgba(0, 18, 28, 0.22), transparent 12%, transparent 88%, rgba(0, 18, 28, 0.22));
}
#visor-overlay .visor-scanlines {
  position: absolute;
  inset: 0;
  opacity: 0.5;
  mix-blend-mode: screen;
  background: repeating-linear-gradient(
    0deg,
    rgba(126, 246, 255, 0.055) 0px,
    rgba(126, 246, 255, 0.055) 1px,
    transparent 1px,
    transparent 3px
  );
  -webkit-mask-image: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.5), #000 90%);
  mask-image: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.5), #000 90%);
}
#visor-overlay .visor-sweep {
  position: absolute;
  left: 11%;
  right: 11%;
  top: 12%;
  height: 1px;
  opacity: 0.55;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(126, 246, 255, 0.34) 18%,
    rgba(190, 255, 255, 0.62) 50%,
    rgba(126, 246, 255, 0.34) 82%,
    transparent
  );
  box-shadow: 0 0 12px rgba(80, 230, 255, 0.4);
  animation: visor-sweep 5.6s linear infinite;
}
@keyframes visor-sweep {
  0% { transform: translateY(0); opacity: 0; }
  12% { opacity: 0.55; }
  88% { opacity: 0.55; }
  100% { transform: translateY(74vh); opacity: 0; }
}
#visor-overlay .visor-frame {
  position: absolute;
  inset: 16px;
  border: 1px solid var(--v-faint);
  border-radius: 28px;
  box-shadow:
    inset 0 0 46px rgba(40, 210, 255, 0.07),
    inset 0 0 2px rgba(180, 250, 255, 0.28),
    0 0 26px rgba(20, 180, 255, 0.1);
}
#visor-overlay .visor-frame::before {
  content: "";
  position: absolute;
  inset: 8px;
  border: 1px solid rgba(126, 246, 255, 0.09);
  border-radius: 20px;
}
#visor-overlay .visor-frame::after {
  content: "";
  position: absolute;
  left: 18%;
  right: 18%;
  top: -1px;
  height: 2px;
  opacity: 0.65;
  background: linear-gradient(90deg, transparent, rgba(126, 246, 255, 0.8), transparent);
}
#visor-overlay .visor-arc {
  position: absolute;
  opacity: 0.7;
  filter: drop-shadow(0 0 7px rgba(80, 230, 255, 0.5));
}
#visor-overlay .visor-arc-l,
#visor-overlay .visor-arc-r {
  top: 50%;
  width: 4.8vw;
  height: 46vh;
  min-height: 240px;
  border: 2px solid transparent;
  transform: translateY(-50%);
}
#visor-overlay .visor-arc-l {
  left: 1.8vw;
  border-left-color: rgba(126, 246, 255, 0.75);
  border-radius: 100% 0 0 100% / 50% 0 0 50%;
}
#visor-overlay .visor-arc-r {
  right: 1.8vw;
  border-right-color: rgba(126, 246, 255, 0.75);
  border-radius: 0 100% 100% 0 / 0 50% 50% 0;
}
#visor-overlay .visor-arc-t,
#visor-overlay .visor-arc-b {
  left: 50%;
  width: 34vw;
  height: 3.6vh;
  min-height: 26px;
  border: 2px solid transparent;
  transform: translateX(-50%);
}
#visor-overlay .visor-arc-t {
  top: 1.4vh;
  border-top-color: rgba(126, 246, 255, 0.56);
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
}
#visor-overlay .visor-arc-b {
  bottom: 1.4vh;
  border-bottom-color: rgba(126, 246, 255, 0.56);
  border-radius: 0 0 50% 50% / 0 0 100% 100%;
}
#visor-overlay .visor-chevron {
  position: absolute;
  width: 44px;
  height: 44px;
  border: 2px solid transparent;
  opacity: 0.88;
  filter: drop-shadow(0 0 6px rgba(90, 235, 255, 0.55));
}
#visor-overlay .visor-chevron::after {
  content: "";
  position: absolute;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(160, 250, 255, 0.9);
}
#visor-overlay .visor-chevron.tl {
  top: 28px;
  left: 28px;
  border-top-color: var(--v-cyan-soft);
  border-left-color: var(--v-cyan-soft);
  border-top-left-radius: 13px;
}
#visor-overlay .visor-chevron.tl::after {
  top: 8px;
  left: 8px;
  border-right: 0;
  border-bottom: 0;
  border-top-left-radius: 8px;
}
#visor-overlay .visor-chevron.tr {
  top: 28px;
  right: 28px;
  border-top-color: var(--v-cyan-soft);
  border-right-color: var(--v-cyan-soft);
  border-top-right-radius: 13px;
}
#visor-overlay .visor-chevron.tr::after {
  top: 8px;
  right: 8px;
  border-left: 0;
  border-bottom: 0;
  border-top-right-radius: 8px;
}
#visor-overlay .visor-chevron.bl {
  bottom: 28px;
  left: 28px;
  border-bottom-color: var(--v-cyan-soft);
  border-left-color: var(--v-cyan-soft);
  border-bottom-left-radius: 13px;
}
#visor-overlay .visor-chevron.bl::after {
  bottom: 8px;
  left: 8px;
  border-right: 0;
  border-top: 0;
  border-bottom-left-radius: 8px;
}
#visor-overlay .visor-chevron.br {
  bottom: 28px;
  right: 28px;
  border-bottom-color: var(--v-cyan-soft);
  border-right-color: var(--v-cyan-soft);
  border-bottom-right-radius: 13px;
}
#visor-overlay .visor-chevron.br::after {
  bottom: 8px;
  right: 8px;
  border-left: 0;
  border-top: 0;
  border-bottom-right-radius: 8px;
}
#visor-overlay .visor-reticle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 132px;
  height: 132px;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 3px rgba(0, 8, 12, 0.9)) drop-shadow(0 0 10px rgba(80, 235, 255, 0.45));
}
#visor-overlay .visor-ring-outer {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(
    from -90deg,
    rgba(126, 246, 255, 0.9) 0 16%,
    transparent 16% 25%,
    rgba(126, 246, 255, 0.72) 25% 41%,
    transparent 41% 50%,
    rgba(126, 246, 255, 0.9) 50% 66%,
    transparent 66% 75%,
    rgba(126, 246, 255, 0.72) 75% 91%,
    transparent 91% 100%
  );
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  animation: visor-spin 18s linear infinite;
}
@keyframes visor-spin { to { transform: rotate(360deg); } }
#visor-overlay .visor-ring-inner {
  position: absolute;
  inset: 34px;
  border-radius: 50%;
  border: 1px solid rgba(126, 246, 255, 0.55);
  background: radial-gradient(circle, rgba(126, 246, 255, 0.06), transparent 68%);
  box-shadow: 0 0 10px rgba(80, 235, 255, 0.28), inset 0 0 12px rgba(40, 220, 255, 0.16);
}
#visor-overlay .visor-dot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 50%;
  background: #eaffff;
  box-shadow: 0 0 6px #b8fbff, 0 0 14px rgba(90, 235, 255, 0.85);
}
#visor-overlay .visor-tick {
  position: absolute;
  background: rgba(170, 250, 255, 0.88);
  box-shadow: 0 0 6px rgba(90, 235, 255, 0.6);
}
#visor-overlay .visor-tick.t { left: 50%; top: 18px; width: 1.5px; height: 10px; transform: translateX(-50%); }
#visor-overlay .visor-tick.b { left: 50%; bottom: 18px; width: 1.5px; height: 10px; transform: translateX(-50%); }
#visor-overlay .visor-tick.l { top: 50%; left: 18px; width: 10px; height: 1.5px; transform: translateY(-50%); }
#visor-overlay .visor-tick.r { top: 50%; right: 18px; width: 10px; height: 1.5px; transform: translateY(-50%); }
#visor-overlay .visor-readout {
  position: absolute;
  left: 34px;
  top: 126px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-shadow: 0 0 6px rgba(0, 8, 12, 0.95), 0 0 14px rgba(70, 230, 255, 0.45);
}
#visor-overlay .visor-readout-r {
  left: auto;
  right: 34px;
  top: 126px;
  align-items: flex-end;
  text-align: right;
}
#visor-overlay .visor-kicker {
  font-size: 10px;
  letter-spacing: 0.22em;
  font-weight: 700;
  color: rgba(126, 246, 255, 0.7);
}
#visor-overlay .visor-weapon {
  font-size: 15px;
  letter-spacing: 0.12em;
  font-weight: 800;
  color: #eaffff;
}
#visor-overlay .visor-zoom {
  margin-top: 4px;
  padding-left: 10px;
  border-left: 2px solid var(--v-cyan);
  font-size: 24px;
  line-height: 1;
  letter-spacing: 0.06em;
  font-weight: 800;
  color: var(--v-cyan);
  text-shadow: 0 0 12px rgba(80, 235, 255, 0.55), 0 0 4px rgba(0, 8, 12, 0.95);
}
#visor-overlay .visor-sys {
  font-size: 10px;
  letter-spacing: 0.2em;
  font-weight: 700;
  color: rgba(126, 246, 255, 0.68);
}
#visor-overlay .visor-sys::before {
  content: "";
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--v-cyan);
  box-shadow: 0 0 8px var(--v-cyan);
  animation: visor-blink 1.8s ease-in-out infinite;
}
@keyframes visor-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
#visor-overlay .visor-fov {
  font-size: 12px;
  letter-spacing: 0.12em;
  font-weight: 700;
  color: #d8fdff;
}
#visor-overlay .visor-scan {
  position: absolute;
  left: 50%;
  bottom: 13%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
  font-size: 11px;
  letter-spacing: 0.22em;
  font-weight: 700;
  color: rgba(160, 250, 255, 0.78);
  text-shadow: 0 0 6px rgba(0, 6, 10, 0.9), 0 0 12px rgba(70, 230, 255, 0.35);
}
#visor-overlay .visor-scan-range {
  padding-left: 12px;
  border-left: 1px solid rgba(126, 246, 255, 0.35);
  font-size: 10px;
  letter-spacing: 0.16em;
  color: rgba(126, 246, 255, 0.62);
}
#visor-overlay .visor-bracket {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  opacity: 0.95;
  filter: drop-shadow(0 0 6px rgba(80, 235, 255, 0.55));
}
#visor-overlay .visor-bracket-corner {
  position: absolute;
  width: 15px;
  height: 15px;
  border: 2px solid var(--v-lock);
}
#visor-overlay .visor-bracket-corner.tl { left: 0; top: 0; border-right: 0; border-bottom: 0; }
#visor-overlay .visor-bracket-corner.tr { right: 0; top: 0; border-left: 0; border-bottom: 0; }
#visor-overlay .visor-bracket-corner.bl { left: 0; bottom: 0; border-right: 0; border-top: 0; }
#visor-overlay .visor-bracket-corner.br { right: 0; bottom: 0; border-left: 0; border-top: 0; }
#visor-overlay .visor-leader {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 1px;
  transform-origin: 0 50%;
  opacity: 0.8;
  background: linear-gradient(90deg, var(--v-lock), rgba(126, 246, 255, 0.45));
  box-shadow: 0 0 7px rgba(80, 235, 255, 0.5);
}
#visor-overlay .visor-leader::after {
  content: "";
  position: absolute;
  right: -3px;
  top: -2.5px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--v-lock);
  box-shadow: 0 0 8px var(--v-lock);
}
#visor-overlay .visor-card {
  position: absolute;
  width: 236px;
  padding: 10px 12px 11px;
  background: linear-gradient(135deg, rgba(4, 16, 24, 0.86), rgba(6, 28, 38, 0.72));
  border: 1px solid rgba(126, 246, 255, 0.45);
  border-left: 3px solid var(--v-lock);
  border-radius: 3px;
  box-shadow: 0 0 26px rgba(0, 170, 255, 0.16), inset 0 0 22px rgba(40, 220, 255, 0.07);
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
  text-shadow: 0 0 6px rgba(0, 6, 10, 0.9);
  will-change: left, top;
}
#visor-overlay .visor-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 13px;
  height: 1px;
  opacity: 0.8;
  background: linear-gradient(90deg, var(--v-lock), transparent);
}
#visor-overlay .visor-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 3px;
}
#visor-overlay .visor-card-kind {
  font-size: 9px;
  letter-spacing: 0.18em;
  font-weight: 800;
  color: var(--v-lock);
}
#visor-overlay .visor-card-dist {
  font-size: 11px;
  letter-spacing: 0.08em;
  font-weight: 800;
  color: #d8fdff;
}
#visor-overlay .visor-card-name {
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.2;
  letter-spacing: 0.06em;
  font-weight: 800;
  color: #f2ffff;
}
#visor-overlay .visor-hp-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 9px;
  letter-spacing: 0.14em;
  color: rgba(160, 250, 255, 0.74);
}
#visor-overlay .visor-hp-value {
  font-size: 10px;
  letter-spacing: 0.06em;
  font-weight: 700;
  color: #eaffff;
}
#visor-overlay .visor-hp-track {
  position: relative;
  height: 6px;
  overflow: hidden;
  background: rgba(0, 24, 34, 0.9);
  border: 1px solid rgba(126, 246, 255, 0.28);
}
#visor-overlay .visor-hp-fill {
  height: 100%;
  width: 100%;
  background: linear-gradient(90deg, #4ff0ff, #a6ff8a);
  box-shadow: 0 0 10px rgba(80, 235, 255, 0.6);
  transition: width 0.12s linear, background 0.18s ease;
}
#visor-overlay .visor-hp-fill.is-low {
  background: linear-gradient(90deg, #ffc24a, #ffe07a);
  box-shadow: 0 0 10px rgba(255, 190, 80, 0.5);
}
#visor-overlay .visor-hp-fill.is-crit {
  background: linear-gradient(90deg, #ff4d5a, #ff8a6a);
  box-shadow: 0 0 10px rgba(255, 80, 90, 0.55);
}
#visor-overlay .visor-card-sub {
  margin-top: 7px;
  font-size: 9.5px;
  line-height: 1.35;
  letter-spacing: 0.12em;
  font-weight: 700;
  color: rgba(160, 250, 255, 0.82);
}
#visor-overlay .visor-card-sub.is-weak {
  color: #ffd08a;
}
#visor-overlay .visor-pulse {
  position: absolute;
  left: 0;
  top: 0;
  padding: 3px 9px;
  white-space: nowrap;
  font-size: 10px;
  letter-spacing: 0.24em;
  font-weight: 800;
  color: #f2ffff;
  background: rgba(3, 22, 30, 0.82);
  border: 1px solid var(--v-lock);
  border-radius: 2px;
  box-shadow: 0 0 16px rgba(80, 235, 255, 0.35);
  text-shadow: 0 0 8px rgba(80, 235, 255, 0.7);
  transform: translate(-50%, -100%);
  will-change: opacity, transform;
}
#visor-overlay:not(.is-active) .visor-ring-outer,
#visor-overlay:not(.is-active) .visor-sweep,
#visor-overlay:not(.is-active) .visor-sys::before {
  animation-play-state: paused;
}
@media (max-width: 1100px), (max-height: 760px) {
  #visor-overlay .visor-reticle { width: 112px; height: 112px; }
  #visor-overlay .visor-ring-inner { inset: 29px; }
  #visor-overlay .visor-zoom { font-size: 20px; }
  #visor-overlay .visor-readout { left: 24px; top: 110px; }
  #visor-overlay .visor-readout-r { left: auto; right: 24px; top: 110px; }
  #visor-overlay .visor-chevron { width: 36px; height: 36px; }
  #visor-overlay .visor-chevron.tl { top: 22px; left: 22px; }
  #visor-overlay .visor-chevron.tr { top: 22px; right: 22px; }
  #visor-overlay .visor-chevron.bl { bottom: 22px; left: 22px; }
  #visor-overlay .visor-chevron.br { bottom: 22px; right: 22px; }
}
`;

export class Visor {
  constructor(game) {
    this.game = game || null;
    this._vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280;
    this._vh = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 800;
    this.root = null;
    this.el = {};
    this.alpha = 0;
    this.active = false;
    this._visible = false;
    this._target = null;
    this._rect = null;
    this._lockPulse = 0;
    this._text = {};
    this._shown = {};
    this._styleCache = {};
    this._lastHpFrac = -1;
    this._lastHpClass = null;
    this._lastBoss = null;
    this._camPos = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._delta = new THREE.Vector3();
    this._proj = new THREE.Vector3();

    this._injectStyle();
    this._build();
    this._clearTargetDom();
    this.root.style.opacity = '0';
    this.root.style.visibility = 'hidden';
    this.root.classList.remove('is-active', 'is-boss');

    this._onResize = () => {
      if (typeof window === 'undefined') return;
      this._vw = window.innerWidth || this._vw;
      this._vh = window.innerHeight || this._vh;
    };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', this._onResize);
    }
  }

  /** True while the overlay is shown (used by the movement diagnostics). */
  get isActive() {
    return this.active;
  }

  /** Call every frame. Fades in while ADS is held and tracks the best target. */
  update(dt = 0) {
    const game = this.game;
    const aiming = !!game && game.state === 'playing' && !!game.player && !!game.player.aiming;
    if (!aiming) {
      if (this.active || this._visible || this._target || this.alpha > 0) this._hide();
      return;
    }

    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 1 / 60;
    if (!this._visible) {
      this._visible = true;
      this.root.classList.add('is-active');
      this.root.style.visibility = 'visible';
    }
    this.active = true;
    this.alpha += (1 - this.alpha) * (1 - Math.exp(-22 * step));
    if (this.alpha > 0.999) this.alpha = 1;
    this._style(this.root, 'root.opacity', 'opacity', this.alpha.toFixed(3));

    this._updateReadouts(game);
    this._updateTarget(game, step);
  }

  /** Hide immediately and forget the locked target. Use on run restart. */
  reset() {
    this._text = {};
    this._styleCache = {};
    this._hide();
  }

  // ---- internals -----------------------------------------------------------

  _injectStyle() {
    let style = document.getElementById('visor-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'visor-style';
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = VISOR_CSS;
  }

  _build() {
    const doc = document;
    const parent = doc.getElementById('app') || doc.body || doc.documentElement;
    const make = (tag, id, cls, par, text) => {
      const node = doc.createElement(tag);
      if (id) node.id = id;
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      if (par) par.appendChild(node);
      return node;
    };

    const root = make('div', 'visor-overlay', null, null);
    root.setAttribute('aria-hidden', 'true');
    root.style.position = parent === doc.body ? 'fixed' : 'absolute';
    parent.appendChild(root);
    this.root = root;

    const lens = make('div', 'visor-lens', 'visor-lens', root);
    make('div', null, 'visor-vignette', lens);
    make('div', null, 'visor-scanlines', lens);
    make('div', null, 'visor-sweep', lens);
    make('div', null, 'visor-frame', lens);
    for (const side of ['l', 'r', 't', 'b']) {
      make('div', null, `visor-arc visor-arc-${side}`, lens);
    }
    for (const corner of ['tl', 'tr', 'bl', 'br']) {
      make('div', null, `visor-chevron ${corner}`, lens);
    }

    const reticle = make('div', 'visor-reticle', 'visor-reticle', lens);
    make('div', null, 'visor-ring-outer', reticle);
    make('div', null, 'visor-ring-inner', reticle);
    for (const tick of ['t', 'b', 'l', 'r']) {
      make('div', null, `visor-tick ${tick}`, reticle);
    }
    make('div', null, 'visor-dot', reticle);

    const readout = make('div', 'visor-readout', 'visor-readout', lens);
    make('div', null, 'visor-kicker', readout, 'OPTIC // ADS');
    this.el.weapon = make('div', 'visor-weapon', 'visor-weapon', readout, '');
    this.el.zoom = make('div', 'visor-zoom', 'visor-zoom', readout, 'VISOR 1.0x');
    const readoutR = make('div', 'visor-readout-right', 'visor-readout visor-readout-r', lens);
    make('div', null, 'visor-sys', readoutR, 'OPTIC LINK');
    this.el.fov = make('div', 'visor-fov', 'visor-fov', readoutR, '');

    this.el.scan = make('div', 'visor-scan', 'visor-scan', lens);
    make('span', 'visor-scan-text', 'visor-scan-text', this.el.scan, 'SCANNING...');
    make('span', 'visor-scan-range', 'visor-scan-range', this.el.scan, 'RANGE 0-90 M');

    this.el.bracket = make('div', 'visor-bracket', 'visor-bracket', root);
    for (const corner of ['tl', 'tr', 'bl', 'br']) {
      make('span', null, `visor-bracket-corner ${corner}`, this.el.bracket);
    }
    this.el.leader = make('div', 'visor-leader', 'visor-leader', root);

    const card = make('div', 'visor-target-card', 'visor-card', root);
    const head = make('div', null, 'visor-card-head', card);
    this.el.kind = make('span', 'visor-target-kind', 'visor-card-kind', head, '');
    this.el.dist = make('span', 'visor-target-dist', 'visor-card-dist', head, '');
    this.el.name = make('div', 'visor-target-name', 'visor-card-name', card, '');
    const hpRow = make('div', null, 'visor-hp-row', card);
    make('span', null, 'visor-hp-label', hpRow, 'HULL');
    this.el.hp = make('span', 'visor-target-hp', 'visor-hp-value', hpRow, '');
    const track = make('div', null, 'visor-hp-track', card);
    this.el.hpFill = make('div', 'visor-target-hpfill', 'visor-hp-fill', track, '');
    this.el.boss = make('div', 'visor-target-boss', 'visor-card-sub', card, '');
    this.el.weak = make('div', 'visor-target-weak', 'visor-card-sub is-weak', card, '');
    this.el.card = card;

    this.el.pulse = make('div', 'visor-lock-pulse', 'visor-pulse', root, 'TARGET LOCK');
  }

  _setText(key, el, value) {
    const str = String(value);
    if (this._text[key] === str) return;
    this._text[key] = str;
    el.textContent = str;
  }

  _showEl(el, key, show) {
    const visible = !!show;
    if (this._shown[key] === visible) return;
    this._shown[key] = visible;
    el.style.display = visible ? '' : 'none';
  }

  _style(el, key, prop, value) {
    if (this._styleCache[key] === value) return;
    this._styleCache[key] = value;
    el.style[prop] = value;
  }

  _updateReadouts(game) {
    const def = game.launcher && game.launcher.def;
    const weaponName = (def && (def.name || def.short || def.id)) || 'WEAPON';
    this._setText('weapon', this.el.weapon, weaponName);

    const fov = Number(game.camera && game.camera.fov) || WEAPON.fovHip;
    const zoom = WEAPON.fovHip / Math.max(1, fov);
    this._setText('zoom', this.el.zoom, `VISOR ${zoom.toFixed(1)}x`);
    this._setText('fov', this.el.fov, `FOV ${Math.round(fov)}°`);
  }

  _enemyList(game) {
    const src = game.enemies;
    if (!src) return null;
    if (Array.isArray(src)) return src;
    if (Array.isArray(src.enemies)) return src.enemies;
    return null;
  }

  _updateTarget(game, step) {
    const cam = game.camera;
    if (!cam) {
      this._clearTargetDom();
      return;
    }
    cam.updateMatrixWorld();
    cam.getWorldPosition(this._camPos);
    cam.getWorldDirection(this._camDir);

    const w = this._vw || 1280;
    const h = this._vh || 800;
    const minDim = Math.min(w, h);
    const maxPix = minDim * 0.46;
    const list = this._enemyList(game);

    let best = null;
    let bestScore = Infinity;
    let currentValid = false;
    let currentScore = Infinity;
    const current = this._target;

    if (list) {
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || !e.alive || e.dying || !e.pos) continue;
        this._delta.subVectors(e.pos, this._camPos);
        const dist = this._delta.length();
        if (!(dist > 0.01) || dist > TARGET_RANGE) continue;
        const forward = this._delta.dot(this._camDir);
        if (forward <= 0.5) continue;
        this._proj.copy(e.pos).project(cam);
        if (!(this._proj.z < 1)) continue;
        const dx = this._proj.x * 0.5 * w;
        const dy = -this._proj.y * 0.5 * h;
        const pix = Math.hypot(dx, dy);
        if (pix > maxPix) continue;

        const isBoss = !!(e.boss || (e.spec && e.spec.boss));
        let score = pix / minDim + Math.min(1, dist / TARGET_RANGE) * 0.03;
        if (isBoss) score *= 0.55;
        if (e === current) {
          currentValid = true;
          currentScore = score;
        }
        if (score < bestScore) {
          bestScore = score;
          best = e;
        }
      }
    }

    // Hysteresis keeps the bracket from flickering between two similar targets.
    if (currentValid && current && currentScore <= bestScore * 1.18 + 0.02) {
      best = current;
    }

    if (!best) {
      if (this._target) this._clearTargetDom();
      this._showEl(this.el.scan, 'scan', true);
      return;
    }

    const isNew = this._target !== best;
    if (isNew) {
      this._target = best;
      this._rect = null;
      this._lockPulse = 1;
      this._lastHpFrac = -1;
      this._lastHpClass = null;
      this._lastBoss = null;
    } else {
      this._lockPulse = Math.max(0, this._lockPulse - step / 0.45);
    }

    const enemy = best;
    const spec = enemy.spec || {};
    const isBoss = !!(enemy.boss || spec.boss);
    if (this._lastBoss !== isBoss) {
      this._lastBoss = isBoss;
      if (isBoss) this.root.classList.add('is-boss');
      else this.root.classList.remove('is-boss');
    }

    this._delta.subVectors(enemy.pos, this._camPos);
    const dist = this._delta.length();
    const forward = Math.max(0.6, this._delta.dot(this._camDir));
    const targetRect = this._computeTargetRect(enemy, cam, forward, w, h);

    if (!this._rect) {
      this._rect = { ...targetRect };
    } else {
      const k = 1 - Math.exp(-24 * step);
      this._rect.x += (targetRect.x - this._rect.x) * k;
      this._rect.y += (targetRect.y - this._rect.y) * k;
      this._rect.w += (targetRect.w - this._rect.w) * k;
      this._rect.h += (targetRect.h - this._rect.h) * k;
    }

    const rx = Math.round(this._rect.x);
    const ry = Math.round(this._rect.y);
    const rw = Math.round(this._rect.w);
    const rh = Math.round(this._rect.h);

    const bracket = this.el.bracket;
    this._style(bracket, 'bracket.left', 'left', `${rx}px`);
    this._style(bracket, 'bracket.top', 'top', `${ry}px`);
    this._style(bracket, 'bracket.width', 'width', `${rw}px`);
    this._style(bracket, 'bracket.height', 'height', `${rh}px`);
    this._showEl(bracket, 'bracket', true);
    this._showEl(this.el.scan, 'scan', false);

    // Target card content.
    const maxHp = Number(enemy.maxHp) > 0 ? Number(enemy.maxHp) : Math.max(1, Number(enemy.hp) || 1);
    const hp = Number.isFinite(Number(enemy.hp)) ? Math.max(0, Number(enemy.hp)) : maxHp;
    const hpFrac = clamp(hp / maxHp, 0, 1);
    const name = spec.name || (enemy.boss && enemy.boss.name) || enemy.typeId || 'UNKNOWN';

    this._setText('kind', this.el.kind, isBoss ? 'BOSS // PRIORITY' : 'HOSTILE // TRACKING');
    this._setText('name', this.el.name, name);
    this._setText('dist', this.el.dist, `${Math.round(dist)} M`);
    this._setText('hp', this.el.hp, `${Math.max(0, Math.ceil(hp))} / ${Math.max(1, Math.ceil(maxHp))}`);

    const hpClass = hpFrac <= 0.25 ? 'is-crit' : hpFrac <= 0.55 ? 'is-low' : '';
    if (this._lastHpClass !== hpClass) {
      this._lastHpClass = hpClass;
      this.el.hpFill.className = `visor-hp-fill${hpClass ? ` ${hpClass}` : ''}`;
    }
    if (this._lastHpFrac < 0 || Math.abs(hpFrac - this._lastHpFrac) > 0.002) {
      this._lastHpFrac = hpFrac;
      this.el.hpFill.style.width = `${(hpFrac * 100).toFixed(1)}%`;
    }

    const boss = enemy.boss;
    let bossText = '';
    if (boss) {
      const parts = ['BOSS'];
      if (Number(boss.phaseCount) > 1) parts.push(`PHASE ${Number(boss.phase) || 1}/${boss.phaseCount}`);
      if (boss.staggered) parts.push('STAGGERED');
      bossText = parts.join(' · ');
    } else if (isBoss) {
      bossText = 'BOSS';
    }
    const weakPoints =
      boss && Array.isArray(boss.weakPoints) && boss.weakPoints.length
        ? boss.weakPoints
        : Array.isArray(enemy.weakPoints) && enemy.weakPoints.length
          ? enemy.weakPoints
          : null;
    let weakText = '';
    if (weakPoints) {
      const intact = [];
      for (const wp of weakPoints) {
        if (!wp) continue;
        const broken = !!wp.broken || (wp.hp !== undefined && Number(wp.hp) <= 0);
        if (!broken) intact.push(wp);
      }
      const names = intact
        .map((wp) => wp.name || wp.id)
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => String(n).toUpperCase());
      weakText = `WEAK PTS ${intact.length}/${weakPoints.length}`;
      if (names.length) weakText += ` · ${names.join(' + ')}`;
      else if (!intact.length) weakText += ' · EXPOSED';
    }
    this._setText('boss', this.el.boss, bossText);
    this._showEl(this.el.boss, 'boss', !!bossText);
    this._setText('weak', this.el.weak, weakText);
    this._showEl(this.el.weak, 'weak', !!weakText);

    // Card placement: prefer the right of the bracket, flip left near the edge.
    let sideRight = true;
    let cardX = rx + rw + 28;
    if (cardX + CARD_WIDTH > w - 14) {
      sideRight = false;
      cardX = rx - 28 - CARD_WIDTH;
    }
    cardX = clamp(cardX, 14, Math.max(14, w - CARD_WIDTH - 14));
    const cardY = clamp(ry + rh * 0.5 - CARD_HEIGHT * 0.5, 14, Math.max(14, h - CARD_HEIGHT - 14));
    const card = this.el.card;
    this._style(card, 'card.left', 'left', `${Math.round(cardX)}px`);
    this._style(card, 'card.top', 'top', `${Math.round(cardY)}px`);
    this._showEl(card, 'card', true);

    // Leader line from bracket edge to card header.
    const startX = sideRight ? rx + rw : rx;
    const startY = ry + rh * 0.5;
    const endX = sideRight ? cardX : cardX + CARD_WIDTH;
    const endY = cardY + 30;
    const ldx = endX - startX;
    const ldy = endY - startY;
    const llen = Math.hypot(ldx, ldy);
    const lang = Math.atan2(ldy, ldx);
    const leader = this.el.leader;
    this._style(leader, 'leader.left', 'left', `${Math.round(startX)}px`);
    this._style(leader, 'leader.top', 'top', `${Math.round(startY)}px`);
    this._style(leader, 'leader.width', 'width', `${Math.max(0, Math.round(llen))}px`);
    this._style(leader, 'leader.transform', 'transform', `rotate(${lang.toFixed(3)}rad)`);
    this._showEl(leader, 'leader', true);

    // Brief acquisition pulse above the bracket.
    if (this._lockPulse > 0.005) {
      const p = clamp(this._lockPulse, 0, 1);
      const px = clamp(rx + rw * 0.5, 80, w - 80);
      const py = Math.max(18, ry - 8);
      const pulse = this.el.pulse;
      this._style(pulse, 'pulse.left', 'left', `${Math.round(px)}px`);
      this._style(pulse, 'pulse.top', 'top', `${Math.round(py)}px`);
      this._style(pulse, 'pulse.opacity', 'opacity', p.toFixed(3));
      this._style(pulse, 'pulse.transform', 'transform', `translate(-50%, -100%) scale(${(1 + 0.06 * p).toFixed(3)})`);
      this._showEl(pulse, 'pulse', true);
    } else {
      this._showEl(this.el.pulse, 'pulse', false);
    }
  }

  _computeTargetRect(enemy, cam, forward, w, h) {
    const spec = enemy.spec || {};
    const radius = Math.max(0.25, Number(enemy.radius) || Number(spec.radius) || 0.8);
    const centerH = Number(spec.centerH) || 0;
    const grounded = !!enemy.ground || !!spec.ground;
    const halfW = radius * 1.1;
    const halfHUp = grounded ? Math.max(radius * 1.05, centerH * 0.85) : radius * 1.05;
    const halfHDown = grounded ? Math.max(radius * 0.9, centerH) : radius * 1.05;

    this._proj.copy(enemy.pos).project(cam);
    const cx = (this._proj.x * 0.5 + 0.5) * w;
    const cy = (-this._proj.y * 0.5 + 0.5) * h;

    const fov = clamp(Number(cam.fov) || 60, 10, 120);
    const focal = (h * 0.5) / Math.tan((fov * Math.PI) / 360);
    const scale = focal / Math.max(0.6, forward);

    let left = cx - halfW * scale;
    let right = cx + halfW * scale;
    let top = cy - halfHUp * scale;
    let bottom = cy + halfHDown * scale;

    const minHalf = 26;
    if (right - left < minHalf * 2) {
      const mid = (left + right) * 0.5;
      left = mid - minHalf;
      right = mid + minHalf;
    }
    if (bottom - top < minHalf * 2) {
      const mid = (top + bottom) * 0.5;
      top = mid - minHalf;
      bottom = mid + minHalf;
    }

    left = clamp(left, 10, w - 10);
    right = clamp(right, 10, w - 10);
    top = clamp(top, 10, h - 10);
    bottom = clamp(bottom, 10, h - 10);
    if (right - left < 24) right = Math.min(w - 10, left + 24);
    if (bottom - top < 24) bottom = Math.min(h - 10, top + 24);

    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  _clearTargetDom() {
    this._target = null;
    this._rect = null;
    this._lockPulse = 0;
    this._lastHpFrac = -1;
    this._lastHpClass = null;
    this._lastBoss = null;
    if (this.root) this.root.classList.remove('is-boss');
    if (!this.el.card) return;
    this._showEl(this.el.bracket, 'bracket', false);
    this._showEl(this.el.leader, 'leader', false);
    this._showEl(this.el.card, 'card', false);
    this._showEl(this.el.pulse, 'pulse', false);
    this._showEl(this.el.scan, 'scan', true);
  }

  _hide() {
    this.active = false;
    this.alpha = 0;
    this._visible = false;
    this._text = {};
    this._styleCache = {};
    this._shown = {};
    this.root.classList.remove('is-active', 'is-boss');
    this.root.style.opacity = '0';
    this.root.style.visibility = 'hidden';
    this._clearTargetDom();
  }
}
