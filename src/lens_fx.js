// ---------------------------------------------------------------------------
// Lens grime overlay: procedural smudges, scratches, dust specks and dynamic
// soot / mud / oil / water splatters drawn to a Canvas2D layer sitting over the
// WebGL canvas and below the HUD (z-index 7, under HUD 10 / visor 20 / menus).
//
// Self-contained: DOM + CSS are injected at runtime (no index.html edits) and
// pointer-events are none. Sprites and the static base grime are cached
// offscreen canvases; splats live in a fixed pool, redraws are throttled to
// ~12 Hz and only happen while dirty. Reset clears the canvas and all state.
//
// Integration:
//   const lensFx = new LensFX(game);   // once, after the game/scene exists
//   lensFx.addBlast(pos, {...});       // near explosions
//   lensFx.addDamage(amount, {...});   // player hurt
//   lensFx.addJetBlast(strength, ignite); // jetpack ignition / thrust
//   lensFx.addSprintDust(k);           // sprinting dust
//   lensFx.update(dt);                 // every frame
//   lensFx.reset();                    // run restart / menu
// ---------------------------------------------------------------------------

const MAX_SPLATS = 84;
const REDRAW_HZ = 12;
const VARIANTS = 3;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rnd = (a, b) => a + Math.random() * (b - a);

// Small deterministic PRNG so the base grime and sprites are stable per boot.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LENS_CSS = `
#lens-fx {
  position: absolute;
  inset: 0;
  z-index: 7;
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.24s ease;
  containment: layout paint;
}
#lens-fx canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
`;

// Base map: splat size (fraction of canvas width), alpha, lifetime seconds and
// flat-layer alpha multiplier (used for dirt-level weighting). Dynamic grime
// clears out in a few seconds after the last hit (heavy splats last longest,
// light dust/water wipes first) so the visor recovers quickly once safe.
const SPLAT_DEFS = {
  soot: { size: [0.1, 0.24], alpha: [0.34, 0.58], life: [3.6, 5.2], weight: 1.0 },
  mud: { size: [0.08, 0.2], alpha: [0.34, 0.6], life: [3.4, 4.8], weight: 1.0 },
  oil: { size: [0.11, 0.26], alpha: [0.22, 0.42], life: [4.0, 5.4], weight: 0.85 },
  water: { size: [0.06, 0.17], alpha: [0.16, 0.34], life: [2.6, 3.6], weight: 0.6 },
  dust: { size: [0.09, 0.22], alpha: [0.14, 0.3], life: [2.6, 3.8], weight: 0.75 },
  speck: { size: [0.045, 0.11], alpha: [0.14, 0.28], life: [2.2, 3.4], weight: 0.45 },
  streak: { size: [0.16, 0.38], alpha: [0.18, 0.36], life: [2.6, 4.0], weight: 0.7 },
};
// Dynamic splat lifetime bounds: long enough to read during a firefight, short
// enough that a cleared visor recovers within ~6-7s of calm.
const MIN_SPLAT_LIFE = 0.8;
const MAX_SPLAT_LIFE = 8;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function radialGradient(ctx, cx, cy, r0, r1, stops) {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const s of stops) g.addColorStop(s[0], s[1]);
  return g;
}

/** Paint one cached splat sprite into a small offscreen canvas. */
function paintSplatSprite(type, variant, w, h) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = mulberry32(0x9e37 + variant * 977 + type.charCodeAt(0) * 131);
  const R = (a, b) => a + rng() * (b - a);
  const cx = w / 2;
  const cy = h / 2;
  const min = Math.min(w, h);

  if (type === 'soot') {
    ctx.fillStyle = radialGradient(ctx, cx, cy, min * 0.04, min * 0.48, [
      [0, 'rgba(26, 22, 19, 0.72)'],
      [0.42, 'rgba(44, 37, 32, 0.46)'],
      [0.78, 'rgba(58, 50, 44, 0.2)'],
      [1, 'rgba(58, 50, 44, 0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.47, min * 0.43, R(0, 3.14), 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 18; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.12, 0.42) * min * 0.5;
      const r = R(0.03, 0.12) * min;
      ctx.fillStyle = `rgba(${20 + ((rng() * 24) | 0)}, ${17 + ((rng() * 18) | 0)}, ${14 + ((rng() * 14) | 0)}, ${R(0.18, 0.48).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr * 2, cy + Math.sin(a) * rr * 2, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.15, 0.56) * min;
      ctx.fillStyle = `rgba(18, 15, 13, ${R(0.15, 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R(0.008, 0.02) * min, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'mud') {
    ctx.fillStyle = radialGradient(ctx, cx, cy, min * 0.03, min * 0.34, [
      [0, 'rgba(86, 61, 38, 0.78)'],
      [0.5, 'rgba(112, 82, 52, 0.56)'],
      [0.82, 'rgba(132, 102, 68, 0.24)'],
      [1, 'rgba(132, 102, 68, 0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.34, min * 0.29, R(0, 3.14), 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.14, 0.48) * min;
      const r = R(0.018, 0.075) * min;
      const g = 44 + ((rng() * 44) | 0);
      ctx.fillStyle = `rgba(${g + 34}, ${g}, ${Math.max(18, g - 22)}, ${R(0.34, 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'oil') {
    ctx.fillStyle = radialGradient(ctx, cx, cy, min * 0.04, min * 0.46, [
      [0, 'rgba(24, 26, 34, 0.58)'],
      [0.55, 'rgba(38, 38, 58, 0.36)'],
      [0.82, 'rgba(40, 96, 112, 0.2)'],
      [1, 'rgba(40, 96, 112, 0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.46, min * 0.32, R(-0.7, 0.7), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 186, 210, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.32, min * 0.2, R(-0.6, 0.6), R(0, 1.5), R(2.6, 4.6));
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(20, 22, 30, ${R(0.22, 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + R(-0.26, 0.26) * min, cy + R(-0.18, 0.18) * min, R(0.02, 0.07) * min, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'water') {
    ctx.fillStyle = radialGradient(ctx, cx, cy, min * 0.02, min * 0.34, [
      [0, 'rgba(196, 232, 246, 0.3)'],
      [0.55, 'rgba(150, 208, 232, 0.18)'],
      [1, 'rgba(150, 208, 232, 0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.32, min * 0.26, R(0, 3.14), 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.1, 0.48) * min;
      const r = R(0.012, 0.05) * min;
      ctx.fillStyle = `rgba(${190 + ((rng() * 40) | 0)}, ${228 + ((rng() * 22) | 0)}, 248, ${R(0.18, 0.42).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, r * 0.7, r * 1.35, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'dust') {
    ctx.fillStyle = radialGradient(ctx, cx, cy, min * 0.03, min * 0.48, [
      [0, 'rgba(176, 158, 132, 0.3)'],
      [0.55, 'rgba(158, 142, 118, 0.2)'],
      [1, 'rgba(158, 142, 118, 0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, min * 0.47, min * 0.42, R(0, 3.14), 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 54; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.05, 0.52) * min;
      const light = rng() < 0.5;
      ctx.fillStyle = light
        ? `rgba(214, 200, 176, ${R(0.12, 0.34).toFixed(3)})`
        : `rgba(96, 84, 68, ${R(0.1, 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R(0.006, 0.018) * min, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'speck') {
    for (let i = 0; i < 30; i++) {
      const a = R(0, Math.PI * 2);
      const rr = R(0.02, 0.34) * min;
      const light = rng() < 0.55;
      ctx.fillStyle = light
        ? `rgba(212, 200, 180, ${R(0.16, 0.4).toFixed(3)})`
        : `rgba(62, 54, 44, ${R(0.14, 0.34).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R(0.008, 0.026) * min, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // streak: horizontal smear with a bright core + droplets trailing off it
    const g = ctx.createLinearGradient(0, cy, w, cy);
    g.addColorStop(0, 'rgba(72, 60, 46, 0)');
    g.addColorStop(0.22, 'rgba(72, 60, 46, 0.34)');
    g.addColorStop(0.55, 'rgba(92, 78, 60, 0.42)');
    g.addColorStop(1, 'rgba(72, 60, 46, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.48, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    // soft vertical falloff
    ctx.globalCompositeOperation = 'destination-in';
    const vf = ctx.createLinearGradient(0, 0, 0, h);
    vf.addColorStop(0, 'rgba(0,0,0,0)');
    vf.addColorStop(0.5, 'rgba(0,0,0,1)');
    vf.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vf;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(64, 52, 40, ${R(0.2, 0.48).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(R(0.14, 0.86) * w, cy + R(-0.28, 0.28) * h, R(0.02, 0.09) * h, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

export class LensFX {
  constructor(game) {
    this.game = game || null;
    this.enabled = typeof document !== 'undefined';
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.base = null;
    this.cw = 0;
    this.ch = 0;
    this.visible = false;
    this._shown = false;
    this._dirty = true;
    this._redrawAcc = 0;
    this._rainAcc = 0;
    this._size = 1;
    this.splats = [];
    this._cursor = 0;
    this.activeSplats = 0;
    this.dirtLevel = 0;
    this.dirtRaw = 0;
    this.splatsAdded = 0;
    this.splatsDecayed = 0;
    this.redraws = 0;
    this.lastAdd = null;
    this.sprites = null;

    if (!this.enabled) return;
    this._buildPool();
    this._buildSprites();
    this._injectStyle();
    this._build();
    this._resize();
    this._onResize = () => this._resize();
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', this._onResize);
    }
  }

  _buildPool() {
    this.splats = [];
    for (let i = 0; i < MAX_SPLATS; i++) {
      this.splats.push({
        active: false,
        type: 'soot',
        sprite: null,
        aspect: 1,
        x: 0.5,
        y: 0.5,
        size: 0.15,
        alpha: 0.4,
        rot: 0,
        age: 0,
        life: 4.5,
      });
    }
  }

  _buildSprites() {
    const types = ['soot', 'mud', 'oil', 'water', 'dust', 'speck', 'streak'];
    this.sprites = {};
    for (const type of types) {
      const w = type === 'streak' ? 256 : 128;
      const h = type === 'streak' ? 64 : 128;
      const aspect = h / w;
      const list = [];
      for (let v = 0; v < VARIANTS; v++) {
        list.push({ canvas: paintSplatSprite(type, v, w, h), aspect });
      }
      this.sprites[type] = list;
    }
  }

  _injectStyle() {
    let style = document.getElementById('lens-fx-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'lens-fx-style';
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = LENS_CSS;
  }

  _build() {
    const doc = document;
    const parent = doc.getElementById('app') || doc.body || doc.documentElement;
    const root = doc.createElement('div');
    root.id = 'lens-fx';
    root.setAttribute('aria-hidden', 'true');
    root.style.position = parent === doc.body ? 'fixed' : 'absolute';
    root.style.zIndex = '7';
    root.style.pointerEvents = 'none';
    root.style.opacity = '0';
    root.style.visibility = 'hidden';
    const canvas = doc.createElement('canvas');
    root.appendChild(canvas);
    parent.appendChild(root);
    this.root = root;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  _resize() {
    if (!this.enabled || !this.canvas) return;
    const vw = Math.max(320, window.innerWidth || 1280);
    const vh = Math.max(240, window.innerHeight || 800);
    // Render at a bounded internal resolution: full-screen 2D blits stay cheap.
    const cw = Math.min(1024, vw);
    const ch = Math.max(1, Math.round(cw * (vh / vw)));
    this.cw = cw;
    this.ch = ch;
    this._size = cw;
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;
    this._buildBase();
    this._dirty = true;
    if (this.visible) this._draw();
  }

  /** Cache the static base grime (smudges, micro-scratches, dust, edge film). */
  _buildBase() {
    const c = makeCanvas(this.cw, this.ch);
    const ctx = c.getContext('2d');
    const W = this.cw;
    const H = this.ch;
    const rng = mulberry32(0x51f15e);
    const R = (a, b) => a + rng() * (b - a);

    // keep the centre readable: bias everything toward the outer band
    const edgePoint = (pad = 0.04) => {
      const side = rng();
      if (side < 0.25) return [R(pad, 0.34) * W, R(pad, 0.96) * H];
      if (side < 0.5) return [R(0.66, 1 - pad) * W, R(pad, 0.96) * H];
      if (side < 0.75) return [R(pad, 0.96) * W, R(pad, 0.3) * H];
      return [R(pad, 0.96) * W, R(0.7, 1 - pad) * H];
    };

    // large soft smudges / wipe arcs near the edges
    for (let i = 0; i < 16; i++) {
      const [x, y] = edgePoint(0.02);
      const rx = R(0.1, 0.28) * W;
      const ry = rx * R(0.35, 0.8);
      const light = rng() < 0.55;
      ctx.fillStyle = radialGradient(ctx, x, y, 0, Math.max(rx, ry), [
        [0, light ? `rgba(196, 204, 214, ${R(0.05, 0.1).toFixed(3)})` : `rgba(34, 32, 30, ${R(0.05, 0.11).toFixed(3)})`],
        [0.6, light ? `rgba(178, 188, 200, ${R(0.025, 0.055).toFixed(3)})` : `rgba(34, 32, 30, ${R(0.025, 0.055).toFixed(3)})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.beginPath();
      ctx.ellipse(x, y, rx * R(0.8, 1.2), ry * R(0.8, 1.2), R(0, Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }

    // micro-scratches / wipe streaks
    for (let i = 0; i < 22; i++) {
      const [x, y] = edgePoint(0.03);
      const ang = R(-0.9, 0.9) + (rng() < 0.2 ? Math.PI * 0.5 : 0);
      const len = R(0.05, 0.22) * W;
      ctx.strokeStyle = `rgba(212, 220, 232, ${R(0.035, 0.1).toFixed(3)})`;
      ctx.lineWidth = R(0.5, 1.25);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(ang) * len * 0.5 + R(-4, 4),
        y + Math.sin(ang) * len * 0.5 + R(-4, 4),
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len,
      );
      ctx.stroke();
    }

    // fine dust specks clustered to edges and corners
    for (let i = 0; i < 160; i++) {
      const [x, y] = edgePoint(0.015);
      const r = R(0.6, 2.1);
      const light = rng() < 0.52;
      ctx.fillStyle = light
        ? `rgba(224, 228, 232, ${R(0.05, 0.2).toFixed(3)})`
        : `rgba(26, 24, 22, ${R(0.05, 0.2).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // subtle edge grime / lens housing vignette
    const edge = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(0.72, 'rgba(64, 58, 48, 0.05)');
    edge.addColorStop(1, 'rgba(40, 36, 28, 0.16)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);

    // a few tiny dried water rings / oil spots in the lower corners
    for (let i = 0; i < 5; i++) {
      const x = R(0.02, 0.2) * W + (rng() < 0.5 ? 0 : W * 0.68);
      const y = R(0.62, 0.96) * H;
      const r = R(0.012, 0.035) * W;
      ctx.strokeStyle = `rgba(200, 214, 220, ${R(0.05, 0.11).toFixed(3)})`;
      ctx.lineWidth = R(0.8, 1.8);
      ctx.beginPath();
      ctx.arc(x, y, r, R(0, 1), R(3, 5.6));
      ctx.stroke();
    }

    this.base = c;
  }

  // ---- dynamic splat helpers ------------------------------------------------

  _addSplat(type, x, y, size, alpha, life, rot = null) {
    const slot = this.splats[this._cursor];
    this._cursor = (this._cursor + 1) % this.splats.length;
    const variants = this.sprites[type] || this.sprites.soot;
    const sp = variants[(Math.random() * variants.length) | 0];
    slot.active = true;
    slot.type = type;
    slot.sprite = sp.canvas;
    slot.aspect = sp.aspect;
    slot.x = clamp(x, 0.04, 0.96);
    slot.y = clamp(y, 0.05, 0.95);
    slot.size = clamp(size, 0.03, 0.55);
    slot.alpha = clamp(alpha, 0.05, 0.9);
    slot.rot = rot === null ? Math.random() * Math.PI * 2 : rot;
    slot.age = 0;
    slot.life = clamp(life, MIN_SPLAT_LIFE, MAX_SPLAT_LIFE);
    this.splatsAdded++;
    this.lastAdd = type;
    this._dirty = true;
  }

  _refreshDirt() {
    let active = 0;
    let raw = 0;
    for (let i = 0; i < this.splats.length; i++) {
      const s = this.splats[i];
      if (!s.active) continue;
      const t = s.age / s.life;
      if (t >= 1) continue;
      active++;
      const env = Math.pow(1 - t, 0.85);
      const def = SPLAT_DEFS[s.type] || SPLAT_DEFS.soot;
      raw += s.alpha * env * def.weight * clamp(s.size / 0.14, 0.25, 1.8);
    }
    this.activeSplats = active;
    this.dirtRaw = raw;
    this.dirtLevel = clamp(raw / 18, 0, 1);
    return this.dirtLevel;
  }

  /**
   * Scatter soot/mud/oil/dust grime across the lens from a nearby explosion.
   * Grime lands toward the blast's screen direction, biased to the edges so the
   * centre reticle stays readable. Returns the number of splats added.
   */
  addBlast(pos, opts = null) {
    if (!this.enabled || !this.game || !pos) return 0;
    const cam = this.game.camera;
    if (!cam) return 0;
    const power = clamp(Number.isFinite(opts && opts.power) ? opts.power : 1, 0.35, 2.4);
    const radius = Math.max(1, Number.isFinite(opts && opts.radius) ? opts.radius : 6);
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    const dx = pos.x - cx;
    const dy = pos.y - cy;
    const dz = pos.z - cz;
    const dist = Math.hypot(dx, dy, dz);
    const prox = opts && Number.isFinite(opts.prox) ? opts.prox : clamp(1 - dist / (radius * 2.4 + 12), 0, 1);
    if (prox <= 0.02 || dist > 48) return 0;

    // Project the blast direction to screen space fractions using yaw/pitch.
    let sx = 0.5 + rnd(-0.24, 0.24);
    let sy = 0.5 + rnd(-0.2, 0.2);
    const p = this.game.player;
    if (p && dist > 0.01) {
      const cosP = Math.cos(p.pitch);
      const sinP = Math.sin(p.pitch);
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);
      const fx = -sinY * cosP;
      const fy = sinP;
      const fz = -cosY * cosP;
      const rx = cosY;
      const rz = -sinY;
      const ux = sinY * sinP;
      const uy = cosP;
      const uz = cosY * sinP;
      const inv = 1 / dist;
      const vx = (dx * rx + dz * rz) * inv;
      const vy = (dx * ux + dy * uy + dz * uz) * inv;
      const vz = (dx * fx + dy * fy + dz * fz) * inv;
      if (vz > -0.35) {
        const norm = Math.max(0.45, Math.hypot(vx, vy, vz));
        sx = 0.5 + (vx / norm) * 0.46;
        sy = 0.5 - (vy / norm) * 0.46;
      }
    }
    const strength = 0.4 + prox * 0.85;
    const count = clamp(Math.round((2 + power * 1.5) * strength), 1, 6);
    const radial = rnd(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const type = roll < 0.34 ? 'soot' : roll < 0.58 ? 'mud' : roll < 0.72 ? 'oil' : roll < 0.9 ? 'dust' : 'water';
      const def = SPLAT_DEFS[type];
      const a = radial + rnd(-0.9, 0.9);
      const off = rnd(0.04, 0.24);
      const x = clamp(sx + Math.cos(a) * off * 1.15, 0.05, 0.95);
      const y = clamp(sy + Math.sin(a) * off, 0.07, 0.93);
      const size = rnd(def.size[0], def.size[1]) * (0.62 + prox * 0.75) * (0.7 + power * 0.3);
      const alpha = rnd(def.alpha[0], def.alpha[1]) * (0.5 + prox * 0.72) * (0.72 + power * 0.26);
      const life = rnd(def.life[0], def.life[1]) * (0.85 + prox * 0.25);
      this._addSplat(type, x, y, size, alpha, life);
    }
    // radial streaks flung away from the blast impact point
    const streaks = prox > 0.35 ? 2 : 1;
    for (let i = 0; i < streaks; i++) {
      const a = radial + rnd(-0.7, 0.7);
      const def = SPLAT_DEFS.streak;
      const x = clamp(sx + Math.cos(a) * 0.1, 0.08, 0.92);
      const y = clamp(sy + Math.sin(a) * 0.1, 0.1, 0.9);
      this._addSplat(
        'streak',
        x,
        y,
        rnd(def.size[0], def.size[1]) * (0.7 + prox * 0.7),
        rnd(def.alpha[0], def.alpha[1]) * (0.5 + prox * 0.65),
        rnd(def.life[0], def.life[1]),
        a,
      );
    }
    this._refreshDirt();
    return count + streaks;
  }

  /** Player damage splatter (mud/blood-dark soot/dust). */
  addDamage(amount, opts = null) {
    if (!this.enabled || !this.game) return 0;
    const amt = Number.isFinite(amount) ? Math.abs(amount) : 8;
    const st = clamp(amt / 40, 0.2, 1.4);
    const shielded = !!(opts && opts.shielded);
    const dirX = opts && Number.isFinite(opts.dirX) ? opts.dirX : rnd(-1, 1);
    const dirZ = opts && Number.isFinite(opts.dirZ) ? opts.dirZ : rnd(-1, 1);
    // damage comes from the source direction; splatter lands on the near edge
    const edgeBias = Math.atan2(dirZ, dirX);
    const count = clamp(Math.round(1 + st * 2), 1, 4);
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const type = shielded ? (roll < 0.5 ? 'dust' : 'water') : roll < 0.42 ? 'mud' : roll < 0.72 ? 'soot' : roll < 0.88 ? 'oil' : 'dust';
      const def = SPLAT_DEFS[type];
      const a = edgeBias + Math.PI + rnd(-0.8, 0.8);
      const x = clamp(0.5 + Math.cos(a) * rnd(0.24, 0.46), 0.06, 0.94);
      const y = clamp(0.5 + Math.sin(a) * rnd(0.2, 0.42), 0.08, 0.92);
      const size = rnd(def.size[0], def.size[1]) * (0.7 + st * 0.6);
      const alpha = rnd(def.alpha[0], def.alpha[1]) * (0.55 + st * 0.45) * (shielded ? 0.6 : 1);
      this._addSplat(type, x, y, size, alpha, rnd(def.life[0], def.life[1]));
    }
    this._refreshDirt();
    return count;
  }

  /** Jetpack ignition / thrust soot, dust and streaks (bottom + edges). */
  addJetBlast(strength = 1, ignite = false) {
    if (!this.enabled || !this.game) return 0;
    const st = clamp(Number.isFinite(strength) ? strength : 1, 0.3, 1.6);
    const count = ignite ? 3 + (Math.random() < 0.6 ? 1 : 0) : 1;
    let added = 0;
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const type = i === 0 && ignite ? 'streak' : roll < 0.5 ? 'soot' : roll < 0.8 ? 'dust' : 'streak';
      const def = SPLAT_DEFS[type];
      const leftSide = Math.random() < 0.5;
      const x = clamp(leftSide ? rnd(0.04, 0.34) : rnd(0.66, 0.96), 0.05, 0.95);
      const y = clamp(rnd(0.58, 0.94), 0.1, 0.94);
      const size = rnd(def.size[0], def.size[1]) * (0.55 + st * 0.5);
      const alpha = rnd(def.alpha[0], def.alpha[1]) * (0.4 + st * 0.55) * (ignite ? 1 : 0.7);
      let rot = null;
      if (type === 'streak') rot = (leftSide ? 1 : -1) * rnd(0.9, 1.5);
      this._addSplat(type, x, y, size, alpha, rnd(def.life[0], def.life[1]), rot);
      added++;
    }
    this._refreshDirt();
    return added;
  }

  /** Light dust specks kicked up while sprinting (called on a throttle). */
  addSprintDust(k = 1) {
    if (!this.enabled || !this.game) return 0;
    const st = clamp(Number.isFinite(k) ? k : 1, 0.2, 1.4);
    const leftSide = Math.random() < 0.5;
    const type = Math.random() < 0.55 ? 'speck' : 'dust';
    const def = SPLAT_DEFS[type];
    const x = clamp(leftSide ? rnd(0.03, 0.3) : rnd(0.7, 0.97), 0.04, 0.96);
    const y = clamp(rnd(0.6, 0.95), 0.08, 0.95);
    const size = rnd(def.size[0], def.size[1]) * (0.65 + st * 0.4);
    const alpha = rnd(def.alpha[0], def.alpha[1]) * (0.6 + st * 0.45);
    this._addSplat(type, x, y, size, alpha, rnd(def.life[0], def.life[1]));
    this._refreshDirt();
    return 1;
  }

  /** Dust kicked onto the lens from a hard landing (jetpack touch-down etc.). */
  addLandDust(strength = 1) {
    if (!this.enabled || !this.game) return 0;
    const st = clamp(Number.isFinite(strength) ? strength : 1, 0.3, 1.5);
    const type = Math.random() < 0.6 ? 'dust' : 'speck';
    const def = SPLAT_DEFS[type];
    const leftSide = Math.random() < 0.5;
    const x = clamp(leftSide ? rnd(0.05, 0.35) : rnd(0.65, 0.95), 0.05, 0.95);
    const y = clamp(rnd(0.62, 0.94), 0.1, 0.94);
    this._addSplat(
      type,
      x,
      y,
      rnd(def.size[0], def.size[1]) * (0.6 + st * 0.5),
      rnd(def.alpha[0], def.alpha[1]) * (0.55 + st * 0.5),
      rnd(def.life[0], def.life[1]),
    );
    this._refreshDirt();
    return 1;
  }

  /** Rain / canal water droplets on the lens. */
  addWater(scale = 1) {
    if (!this.enabled || !this.game) return 0;
    const st = clamp(Number.isFinite(scale) ? scale : 1, 0.3, 1.6);
    const def = SPLAT_DEFS.water;
    const n = 1 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const leftSide = Math.random() < 0.5;
      const x = clamp(leftSide ? rnd(0.04, 0.36) : rnd(0.64, 0.96), 0.05, 0.95);
      const y = clamp(rnd(0.1, 0.9), 0.08, 0.92);
      this._addSplat(
        'water',
        x,
        y,
        rnd(def.size[0], def.size[1]) * st,
        rnd(def.alpha[0], def.alpha[1]) * (0.6 + st * 0.4),
        rnd(def.life[0], def.life[1]),
      );
    }
    this._refreshDirt();
    return n;
  }

  /** Slow accumulation of rain streaks from district storms. */
  addRain(dt, intensity = 1) {
    if (!this.enabled || !this.game) return 0;
    this._rainAcc += dt * clamp(intensity, 0, 1.5);
    if (this._rainAcc < 1.15) return 0;
    this._rainAcc = 0;
    const def = SPLAT_DEFS.water;
    const x = clamp(rnd(0.05, 0.95), 0.06, 0.94);
    const y = clamp(rnd(0.12, 0.86), 0.1, 0.9);
    this._addSplat('water', x, y, rnd(def.size[0], def.size[1]) * 0.8, rnd(0.14, 0.26), rnd(def.life[0], def.life[1]));
    this._refreshDirt();
    return 1;
  }

  // ---- per-frame update -----------------------------------------------------

  update(dt = 0.016) {
    if (!this.enabled || !this.game) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0.016;
    const state = this.game.state;
    const wantVisible = state === 'playing' || state === 'cleared' || state === 'dying';

    // weather wetness from the Harbor monsoon (optional)
    const harbor = this.game.districts && this.game.districts.harbor;
    if (wantVisible && state === 'playing' && harbor && harbor.rainK > 0.22) {
      this.addRain(step, harbor.rainK);
    }

    if (wantVisible) {
      for (let i = 0; i < this.splats.length; i++) {
        const s = this.splats[i];
        if (!s.active) continue;
        s.age += step;
        if (s.age >= s.life) {
          s.active = false;
          this.splatsDecayed++;
          this._dirty = true;
        }
      }
      this._refreshDirt();
    }

    if (wantVisible !== this.visible) {
      this.visible = wantVisible;
      if (this.root) {
        if (wantVisible) {
          this.root.style.visibility = 'visible';
          this.root.style.opacity = '1';
          this._dirty = true;
          this._redrawAcc = 1;
        } else {
          this.root.style.opacity = '0';
          this.root.style.visibility = 'hidden';
        }
      }
    }

    if (wantVisible) {
      this._redrawAcc += step;
      if (this._redrawAcc >= 1 / REDRAW_HZ && (this._dirty || this.activeSplats > 0)) {
        this._redrawAcc = 0;
        this._draw();
      }
    } else {
      this._redrawAcc = 1;
    }
  }

  _draw() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const W = this.cw;
    const H = this.ch;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (this.base) ctx.drawImage(this.base, 0, 0);
    for (let i = 0; i < this.splats.length; i++) {
      const s = this.splats[i];
      if (!s.active || !s.sprite) continue;
      const t = s.age / s.life;
      if (t >= 1) continue;
      const env = Math.pow(1 - t, 0.85);
      const a = s.alpha * env;
      if (a <= 0.004) continue;
      const w = s.size * W;
      const h = w * s.aspect * (s.type === 'streak' ? 2.0 : 1.0);
      ctx.save();
      ctx.translate(s.x * W, s.y * H);
      ctx.rotate(s.rot);
      ctx.globalAlpha = a;
      ctx.drawImage(s.sprite, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    this._dirty = false;
    this.redraws++;
  }

  /** Clear all grime, hide the layer and wipe the canvas. */
  reset() {
    for (let i = 0; i < this.splats.length; i++) {
      this.splats[i].active = false;
      this.splats[i].age = 0;
      this.splats[i].sprite = null;
    }
    this._cursor = 0;
    this.activeSplats = 0;
    this.dirtLevel = 0;
    this.dirtRaw = 0;
    this.splatsAdded = 0;
    this.splatsDecayed = 0;
    this.redraws = 0;
    this.lastAdd = null;
    this._dirty = false;
    this._redrawAcc = 0;
    this._rainAcc = 0;
    this.visible = false;
    if (this.root) {
      this.root.style.opacity = '0';
      this.root.style.visibility = 'hidden';
    }
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.globalAlpha = 1;
      this.ctx.clearRect(0, 0, this.cw, this.ch);
    }
  }

  getDebugState() {
    return {
      enabled: this.enabled,
      visible: this.visible,
      activeSplats: this.activeSplats,
      dirtLevel: +this.dirtLevel.toFixed(4),
      dirtRaw: +this.dirtRaw.toFixed(3),
      splatsAdded: this.splatsAdded,
      splatsDecayed: this.splatsDecayed,
      redraws: this.redraws,
      lastAdd: this.lastAdd,
      maxSplats: MAX_SPLATS,
      canvas: { w: this.cw, h: this.ch },
      dom: !!(this.root && this.root.isConnected),
      zIndex: 7,
    };
  }
}
