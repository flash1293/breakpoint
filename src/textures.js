import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Small deterministic RNG so the yard looks the same every run
// ---------------------------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function finishTexture(canvas, { repeat = false, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 4;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Draws a soft radial/elliptical patch at (x, y) and its wrap copies so the
 * shape stays seamless under RepeatWrapping. `draw(px, py)` receives the
 * absolute coordinates of each copy.
 */
function tiled(ctx, size, x, y, r, draw) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * size;
      const py = y + dy * size;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
      draw(px, py);
    }
  }
}

/** Draws a path-based feature at all 9 wrap offsets (solid strokes/fills). */
function wrapTiles(ctx, size, draw) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      ctx.save();
      ctx.translate(dx * size, dy * size);
      draw();
      ctx.restore();
    }
  }
}

function speckle(ctx, rng, count, area, palette, minR, maxR, alpha) {
  const [x0, y0, x1, y1] = area;
  for (let i = 0; i < count; i++) {
    const x = x0 + rng() * (x1 - x0);
    const y = y0 + rng() * (y1 - y0);
    const r = minR + rng() * (maxR - minR);
    ctx.globalAlpha = alpha * (0.35 + rng() * 0.65);
    ctx.fillStyle = palette[(rng() * palette.length) | 0];
    ctx.fillRect(x - r, y - r * 0.5, r * 2, r);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// High-detail surface toolkit: seamless multi-octave noise, micro-grain,
// baked edge shading and wrapped scatter helpers shared by all generators.
// ---------------------------------------------------------------------------

function hash2i(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Periodic smooth value noise in [0,1]; wraps on `period` lattice cells. */
function tileValueNoise(u, v, period, seed) {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;
  const a = hash2i(ix0, iy0, seed);
  const b = hash2i(ix1, iy0, seed);
  const c = hash2i(ix0, iy1, seed);
  const d = hash2i(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const noiseTileCache = new Map();

/**
 * Low-res seamless fBm tile (grayscale around 128) generated once per recipe.
 * Scaled up over a texture and composited with soft-light/overlay for organic
 * multi-octave mottling without per-pixel cost on the full texture.
 */
function noiseTile(seed, cells = 5, octaves = 3, contrast = 1, res = 128) {
  const key = `${seed}|${cells}|${octaves}|${contrast}|${res}`;
  const hit = noiseTileCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = res;
  cv.height = res;
  const c2 = cv.getContext('2d');
  const img = c2.createImageData(res, res);
  const data = img.data;
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      let v = 0;
      let amp = 0.5;
      let cellsNow = cells;
      let norm = 0;
      for (let o = 0; o < octaves; o++) {
        v += tileValueNoise((x / res) * cellsNow, (y / res) * cellsNow, cellsNow, seed + o * 137) * amp;
        norm += amp;
        amp *= 0.5;
        cellsNow *= 2;
      }
      v /= norm;
      const clamped = Math.max(0, Math.min(255, Math.round(128 + (v - 0.5) * 255 * contrast)));
      const i = (y * res + x) * 4;
      data[i] = clamped;
      data[i + 1] = clamped;
      data[i + 2] = clamped;
      data[i + 3] = 255;
    }
  }
  c2.putImageData(img, 0, 0);
  noiseTileCache.set(key, cv);
  return cv;
}

const grainTileCache = new Map();

function grainTile(seed = 17, res = 128) {
  const key = `${seed}|${res}`;
  const hit = grainTileCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = res;
  cv.height = res;
  const c2 = cv.getContext('2d');
  const img = c2.createImageData(res, res);
  const data = img.data;
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const n = hash2i(x, y, seed) * 0.62 + hash2i(x + 37, y + 91, seed + 5) * 0.38;
      const v = Math.max(0, Math.min(255, Math.round(128 + (n - 0.5) * 255)));
      const i = (y * res + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  c2.putImageData(img, 0, 0);
  grainTileCache.set(key, cv);
  return cv;
}

/**
 * Bakes multi-octave tonal mottling plus fine film grain into an opaque
 * Canvas2D texture. Both layers are periodic so tiled surfaces stay seamless.
 */
function applySurfaceNoise(ctx, size, opts = {}) {
  const {
    seed = 1,
    cells = 5,
    octaves = 3,
    coarse = 0.5,
    contrast = 1,
    mode = 'soft-light',
    grain = 0.14,
    grainSeed = 17,
    grainMode = 'overlay',
  } = opts;
  ctx.save();
  const W = ctx.canvas.width || size;
  const H = ctx.canvas.height || size;
  if (coarse > 0) {
    const tile = noiseTile(seed, cells, octaves, contrast);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = Math.min(1, coarse);
    ctx.drawImage(tile, 0, 0, W, H);
  }
  if (grain > 0) {
    const pat = ctx.createPattern(grainTile(grainSeed), 'repeat');
    if (pat) {
      ctx.globalCompositeOperation = grainMode;
      ctx.globalAlpha = Math.min(1, grain);
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.restore();
}

/**
 * Baked directional shading for individual block faces: soft top/left
 * catch-light, bottom/right occlusion, bevel highlights and a faint corner
 * vignette so flat boxes read with thickness under any lighting.
 */
function drawEdgeShading(ctx, size, opts = {}) {
  const {
    bevel = 0.09,
    top = 0.14,
    bottom = 0.22,
    side = 0.1,
    corner = 0.13,
    band = 0.06,
  } = opts;
  const s = size / 256;
  ctx.save();
  const bandPx = Math.max(2, size * band);
  let g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, `rgba(255,250,236,${top})`);
  g.addColorStop(band, 'rgba(255,250,236,0)');
  g.addColorStop(1 - band, 'rgba(6,8,12,0)');
  g.addColorStop(1, `rgba(6,8,12,${bottom})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, `rgba(255,250,238,${side})`);
  g.addColorStop(band, 'rgba(255,250,238,0)');
  g.addColorStop(1 - band, 'rgba(4,6,10,0)');
  g.addColorStop(1, `rgba(4,6,10,${side * 1.15})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, `rgba(255,248,232,${bevel})`);
  g.addColorStop(0.48, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(6,8,12,${bottom * 0.55})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  if (corner > 0) {
    const rg = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.34, size * 0.5, size * 0.5, size * 0.74);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(1, `rgba(5,7,11,${corner})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
  }
  // Thin crisp bevel lines along the top/left and bottom/right edges.
  ctx.fillStyle = `rgba(255,252,244,${0.12 + 0.05 * s})`;
  ctx.fillRect(0, 0, size, Math.max(1, 1.2 * s));
  ctx.fillRect(0, 0, Math.max(1, 1.2 * s), size);
  ctx.fillStyle = `rgba(5,7,10,${0.24})`;
  ctx.fillRect(0, size - Math.max(1, 1.4 * s), size, Math.max(1, 1.4 * s));
  ctx.fillRect(size - Math.max(1, 1.4 * s), 0, Math.max(1, 1.4 * s), size);
  ctx.restore();
}

/**
 * Seamless scatter of small specks/dots for tileable textures. Each speck
 * duplicates onto opposite edges when it crosses a seam.
 */
function wrappedSpeckle(ctx, rng, size, count, palette, minR, maxR, alpha, stretch = 1) {
  for (let i = 0; i < count; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = minR + rng() * (maxR - minR);
    const w = r * 2;
    const h = r * (0.6 + rng() * 0.8) * stretch;
    ctx.globalAlpha = alpha * (0.35 + rng() * 0.65);
    ctx.fillStyle = palette[(rng() * palette.length) | 0];
    for (let oy = 0; oy < 2; oy++) {
      for (let ox = 0; ox < 2; ox++) {
        const px = x - r + ox * size;
        const py = y - r * 0.5 - oy * size;
        if (px < -w || px > size || py < -h || py > size) continue;
        ctx.fillRect(px, py, w, h);
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** Wrapped irregular rock/aggregate chip with a specular fleck. */
function wrappedStone(ctx, rng, size, x, y, rx, ry, palette, alpha = 1) {
  const col = palette[(rng() * palette.length) | 0];
  const rot = rng() * Math.PI;
  const aShadow = alpha * (0.3 + rng() * 0.3);
  const aBody = alpha * (0.5 + rng() * 0.45);
  const aSpec = alpha * (0.22 + rng() * 0.26);
  const draw = (px, py) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = aShadow;
    ctx.fillStyle = 'rgba(10,12,16,0.9)';
    ctx.beginPath();
    ctx.ellipse(rx * 0.18, ry * 0.28, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = aBody;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = aSpec;
    ctx.fillStyle = 'rgba(245,248,252,0.95)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.28, -ry * 0.3, rx * 0.44, ry * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  tiled(ctx, size, x, y, Math.max(rx, ry) + 2, draw);
}

/** Jagged hairline crack drawn at all wrap offsets (for tileable surfaces). */
function wrappedCrack(ctx, rng, size, x, y, angle, length, opts = {}) {
  const {
    width = 1.2,
    dark = 'rgba(18,21,26,0.6)',
    light = 'rgba(246,249,252,0.16)',
    branch = 0.35,
    steps = Math.max(5, Math.round(length / 9)),
  } = opts;
  let a = angle;
  let cx = x;
  let cy = y;
  const pts = [[cx, cy]];
  for (let i = 0; i < steps; i++) {
    a += (rng() - 0.5) * 1.05;
    cx += Math.cos(a) * (length / steps) * (0.7 + rng() * 0.6);
    cy += Math.sin(a) * (length / steps) * (0.7 + rng() * 0.6);
    pts.push([cx, cy]);
  }
  const branches = [];
  if (branch > 0) {
    for (let i = 2; i < pts.length - 1; i++) {
      if (rng() < branch) {
        branches.push([pts[i][0], pts[i][1], a + (rng() > 0.5 ? 1 : -1) * (0.6 + rng() * 0.7), length * (0.25 + rng() * 0.25)]);
      }
    }
  }
  wrapTiles(ctx, size, () => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = light;
    ctx.lineWidth = Math.max(0.5, width * 0.8);
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px + 1.1, py + 1.1) : ctx.lineTo(px + 1.1, py + 1.1)));
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    for (const [bx, by, ba, bl] of branches) {
      let x1 = bx;
      let y1 = by;
      let ba2 = ba;
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(0.5, width * 0.6);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const segs = 4;
      for (let k = 0; k < segs; k++) {
        ba2 += (rng() - 0.5) * 0.7;
        x1 += Math.cos(ba2) * (bl / segs);
        y1 += Math.sin(ba2) * (bl / segs);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------------------
// Block surfaces (256px, tileable across instanced 2.4m facade cells)
// ---------------------------------------------------------------------------

function drawConcreteBase(ctx, rng, size) {
  const s = size / 256;

  // Precast / architectural concrete base
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#c9cbca');
  base.addColorStop(0.5, '#bcbebe');
  base.addColorStop(1, '#afb2b3');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Soft large tonal variation (wrapped so blocks blend across seams)
  const tones = ['#d5d7d6', '#c4c6c6', '#a5a8a9', '#b9bcbc', '#cccecc', '#9fa3a4'];
  for (let i = 0; i < 14; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (42 + rng() * 96) * s;
    const tone = tones[(rng() * tones.length) | 0];
    const a = 0.07 + rng() * 0.08;
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Board-form grain: faint horizontal pour lines
  for (let i = 0; i < 150; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = (18 + rng() * 95) * s;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(78,83,86,0.055)';
    ctx.lineWidth = (0.6 + rng() * 1.2) * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 1.4 * s);
    ctx.stroke();
  }

  // Fine aggregate: dense, low-contrast specks (no blobby dark circles)
  const aggLight = ['#e5e7e6', '#dbdedd', '#eef0ee'];
  const aggDark = ['#8b9092', '#797e81', '#999d9e', '#6f7577'];
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = (0.55 + rng() * 0.95) * s;
    ctx.globalAlpha = 0.1 + rng() * 0.2;
    ctx.fillStyle = rng() > 0.42 ? aggLight[(rng() * aggLight.length) | 0] : aggDark[(rng() * aggDark.length) | 0];
    ctx.fillRect(x, y, w * 1.7, w);
  }
  for (let i = 0; i < 80; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (0.9 + rng() * 1.1) * s;
    ctx.globalAlpha = 0.09 + rng() * 0.12;
    ctx.fillStyle = rng() > 0.5 ? '#7f8486' : '#e3e5e4';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Horizontal formwork lift seams (subtle)
  for (const sy of [size * 0.333, size * 0.667]) {
    ctx.fillStyle = 'rgba(60,64,67,0.2)';
    ctx.fillRect(8 * s, sy, size - 16 * s, 1.8 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(8 * s, sy + 1.8 * s, size - 16 * s, 1.1 * s);
  }

  // Vertical formwork panel joints near the edges (become seams between blocks)
  for (const jx of [10 * s, size - 12 * s]) {
    ctx.fillStyle = 'rgba(52,56,59,0.3)';
    ctx.fillRect(jx, 0, 2 * s, size);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(jx + 2 * s, 0, 1.2 * s, size);
  }

  // Light water staining running down from seams / top
  for (let i = 0; i < 15; i++) {
    const x = rng() * size;
    const fromTop = rng() > 0.45;
    const y0 = fromTop ? 0 : [size * 0.333, size * 0.667][(rng() * 2) | 0];
    const len = (28 + rng() * 105) * s;
    const w = (1.6 + rng() * 4.4) * s;
    const light = rng() > 0.72;
    const a = light ? 0.05 + rng() * 0.06 : 0.07 + rng() * 0.09;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
    g.addColorStop(0, light ? `rgba(238,240,236,${a})` : `rgba(92,101,104,${a})`);
    g.addColorStop(0.45, light ? `rgba(238,240,236,${a * 0.6})` : `rgba(92,101,104,${a * 0.65})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, len);
  }

  // Tiny tie / bolt holes with a faint water weep below each
  const holes = [
    [58, 62], [198, 62], [58, 194], [198, 194], [128, 128],
  ];
  for (const [hx, hy] of holes) {
    const x = hx * s;
    const y = hy * s;
    const weep = ctx.createLinearGradient(0, y, 0, y + 16 * s);
    weep.addColorStop(0, 'rgba(84,92,95,0.16)');
    weep.addColorStop(1, 'rgba(84,92,95,0)');
    ctx.fillStyle = weep;
    ctx.fillRect(x - 2 * s, y + 2 * s, 4 * s, 16 * s);
    ctx.fillStyle = 'rgba(44,47,49,0.72)';
    ctx.beginPath();
    ctx.arc(x, y, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.arc(x, y, 3.1 * s, Math.PI * 0.85, Math.PI * 1.75);
    ctx.stroke();
    // Rust weep on some tie holes
    if (rng() > 0.45) {
      const rust = ctx.createLinearGradient(0, y, 0, y + 22 * s);
      rust.addColorStop(0, 'rgba(140,82,42,0.22)');
      rust.addColorStop(1, 'rgba(140,82,42,0)');
      ctx.fillStyle = rust;
      ctx.fillRect(x - 1.6 * s, y + 1.5 * s, 3.2 * s, 22 * s);
    }
  }

  const inc = s * s;

  // Trowel / float sweep arcs from hand-finished concrete
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 90 * s; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = (14 + rng() * 36) * s;
    const a0 = rng() * Math.PI * 2;
    const span = 0.35 + rng() * 0.8;
    const light = rng() > 0.5;
    ctx.strokeStyle = light ? `rgba(255,255,255,${0.035 + rng() * 0.045})` : `rgba(66,72,76,${0.035 + rng() * 0.05})`;
    ctx.lineWidth = (0.6 + rng() * 1.4) * s;
    ctx.beginPath();
    ctx.arc(x, y, rad, a0, a0 + span);
    ctx.stroke();
  }
  ctx.restore();

  // Exposed aggregate pebbles with top-left catch-light and lower shadow
  const pebblePalette = ['#a7abad', '#8f9497', '#c4c7c6', '#7b8184', '#b9bcbb', '#d5d7d5', '#96938c', '#c4bdb2'];
  for (let i = 0; i < 230 * inc; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (0.9 + rng() * 2.4) * s;
    const ry = rx * (0.55 + rng() * 0.5);
    const rot = rng() * Math.PI;
    const alpha = 0.3 + rng() * 0.42;
    const col = pebblePalette[(rng() * pebblePalette.length) | 0];
    const drawPebble = (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillStyle = 'rgba(18,20,22,0.85)';
      ctx.beginPath();
      ctx.ellipse(rx * 0.22, ry * 0.34, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.6;
      ctx.fillStyle = 'rgba(250,252,250,0.85)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.28, -ry * 0.32, rx * 0.42, ry * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (const [ox, oy] of [[0, 0], [-size, 0], [0, -size], [-size, -size]]) {
      const px = x + ox;
      const py = y + oy;
      if (px < -rx * 2 || px > size + rx * 2 || py < -rx * 2 || py > size + rx * 2) continue;
      drawPebble(px, py);
    }
  }
  ctx.globalAlpha = 1;

  // Air pockets / pores clustered irregularly
  for (let i = 0; i < 760 * inc; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (0.35 + rng() * rng() * 1.5) * s;
    ctx.globalAlpha = 0.18 + rng() * 0.42;
    ctx.fillStyle = 'rgba(48,52,55,0.9)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (rng() > 0.55) {
      ctx.globalAlpha *= 0.75;
      ctx.fillStyle = 'rgba(236,238,235,0.8)';
      ctx.beginPath();
      ctx.arc(x + r * 0.5, y + r * 0.55, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // A few hairline shrinkage cracks (wrapped for seamless facades)
  for (let i = 0; i < 3; i++) {
    wrappedCrack(
      ctx,
      rng,
      size,
      rng() * size,
      rng() * size,
      rng() * Math.PI * 2,
      (30 + rng() * 46) * s,
      { width: (0.7 + rng() * 0.5) * s, dark: 'rgba(56,60,62,0.42)', light: 'rgba(244,246,242,0.16)', branch: 0.25 },
    );
  }

  // Efflorescence / mineral bloom and damp weathering patches (wrapped)
  const blooms = [
    ['rgba(236,238,232,1)', 0.11],
    ['rgba(74,82,86,1)', 0.1],
    ['rgba(196,200,194,1)', 0.1],
    ['rgba(80,92,96,1)', 0.08],
  ];
  for (let i = 0; i < 10; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (26 + rng() * 72) * s;
    const [tone, baseA] = blooms[(rng() * blooms.length) | 0];
    const a = baseA * (0.6 + rng() * 0.7);
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone);
      g.addColorStop(0.55, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Extra grime streaks + vertical drip trails below the lift seams
  for (let i = 0; i < 18 * s; i++) {
    const x = rng() * size;
    const fromSeam = rng() > 0.45;
    const y0 = fromSeam ? [size * 0.333, size * 0.667][(rng() * 2) | 0] : rng() * size * 0.3;
    const len = (22 + rng() * 90) * s;
    const w = (0.9 + rng() * 3.2) * s;
    const dark = rng() > 0.3;
    const a = dark ? 0.05 + rng() * 0.09 : 0.04 + rng() * 0.05;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
    g.addColorStop(0, dark ? `rgba(58,64,66,${a})` : `rgba(242,242,234,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, len);
  }

  // Formwork board emboss + fine grain along lift seams
  for (const sy of [size * 0.333, size * 0.667]) {
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = 0.05 + rng() * 0.07;
      ctx.fillStyle = rng() > 0.5 ? '#f2f1ea' : '#4c5154';
      ctx.fillRect(rng() * size, sy - (1 + rng() * 3) * s, (14 + rng() * 36) * s, (0.5 + rng() * 0.8) * s);
    }
    ctx.globalAlpha = 1;
  }

  // Grime gathering in panel corners / along bottom
  const grimeBottom = ctx.createLinearGradient(0, size * 0.82, 0, size);
  grimeBottom.addColorStop(0, 'rgba(54,60,62,0)');
  grimeBottom.addColorStop(1, 'rgba(54,60,62,0.17)');
  ctx.fillStyle = grimeBottom;
  ctx.fillRect(0, size * 0.82, size, size * 0.18);

  applySurfaceNoise(ctx, size, {
    seed: 311,
    cells: 5,
    octaves: 4,
    coarse: 0.5,
    contrast: 1.25,
    grain: 0.16,
    grainSeed: 23,
  });
  drawEdgeShading(ctx, size, { top: 0.13, bottom: 0.2, side: 0.09, bevel: 0.08, corner: 0.12 });
}

function drawBrickBase(ctx, rng, size) {
  const s = size / 256;

  // Mortar bed (daytime gray-tan, lets brick tones stay crisp)
  ctx.fillStyle = '#8c8478';
  ctx.fillRect(0, 0, size, size);
  // Troweled mortar ridges and darker recessed grooves
  for (let r = 0; r < 6; r++) {
    const gy = rng() * size;
    const g = ctx.createLinearGradient(0, gy, 0, gy + 12 * s);
    g.addColorStop(0, rng() > 0.5 ? 'rgba(192,184,168,0.16)' : 'rgba(94,86,74,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, gy, size, 12 * s);
  }
  for (let i = 0; i < 2600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.globalAlpha = 0.1 + rng() * 0.2;
    ctx.fillStyle = rng() > 0.5 ? '#a9a193' : '#6b6359';
    const w = (0.5 + rng() * 1.5) * s;
    ctx.fillRect(x, y, w, w * 0.7);
  }
  // Coarser sand grains in the mortar joints (wrapped)
  wrappedSpeckle(ctx, rng, size, 2600, ['#b3aa96', '#d3c9b2', '#625a4f', '#7d7466'], 0.4 * s, 1.2 * s, 0.26);
  ctx.globalAlpha = 1;

  const rows = 12;
  const rowH = size / rows;
  const brickW = 54 * s;
  const joint = 4 * s;
  const palette = [
    '#a85a41', '#b4674b', '#9c513b', '#c07a5c', '#904b37',
    '#b56d51', '#a35c46', '#c88465', '#965640', '#7f4435', '#be7054',
  ];

  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const offset = row % 2 === 0 ? -brickW * 0.5 : 0;
    for (let bx0 = offset; bx0 < size; bx0 += brickW) {
      const bx = bx0 + joint * 0.5;
      const by = y + joint * 0.5;
      const w = brickW - joint;
      const h = rowH - joint;

      // Roll all per-brick randomness once (independent of wrap copies)
      const col = palette[(rng() * palette.length) | 0];
      const warm = rng() > 0.72;
      const burnt = rng() < 0.1;
      const shade = rng();
      const chipCorner = rng() < 0.12 ? (rng() * 4) | 0 : -1;
      const spall = rng() < 0.05;
      const cracked = rng() < 0.08;
      const header = rng() < 0.06;
      const flecks = [];
      const flCount = 5 + ((rng() * 7) | 0);
      for (let i = 0; i < flCount; i++) {
        flecks.push([
          rng(), rng(), (0.6 + rng() * 2.4) * s, (0.5 + rng() * 1.5) * s, rng() > 0.5,
        ]);
      }
      const mottles = [];
      for (let i = 0; i < 3; i++) {
        mottles.push([
          0.15 + rng() * 0.7, 0.2 + rng() * 0.6, (4 + rng() * 10) * s, (2 + rng() * 5) * s,
          rng() > 0.5 ? 'rgba(255,226,198,0.16)' : 'rgba(40,16,10,0.16)', rng() * Math.PI,
        ]);
      }

      const drawOne = (ox) => {
        const px = bx + ox;
        if (px + w < 0 || px > size) return;
        if (header) ctx.fillStyle = burnt ? '#6f3a2b' : col;
        else ctx.fillStyle = col;
        roundRect(ctx, px, by, w, h, 1.5 * s);
        ctx.fill();

        // Mortar recess shadow hugging the brick perimeter
        ctx.strokeStyle = 'rgba(26,14,10,0.45)';
        ctx.lineWidth = 1.6 * s;
        roundRect(ctx, px + 0.8 * s, by + 0.8 * s, w - 1.6 * s, h - 1.6 * s, 1.3 * s);
        ctx.stroke();

        // Kiln-fired color striations + soft mottling
        const g = ctx.createLinearGradient(0, by, 0, by + h);
        g.addColorStop(0, warm ? 'rgba(255,228,200,0.22)' : 'rgba(255,236,214,0.15)');
        g.addColorStop(0.45, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(26,10,6,0.34)');
        ctx.fillStyle = g;
        roundRect(ctx, px, by, w, h, 1.5 * s);
        ctx.fill();
        // Horizontal color bands from extrusion
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k % 2 === 0 ? `rgba(255,214,180,${0.04 + shade * 0.05})` : `rgba(44,16,10,${0.05 + (1 - shade) * 0.07})`;
          ctx.fillRect(px + 1.5 * s, by + (0.18 + k * 0.26 + rng() * 0.08) * h, w - 3 * s, (1.2 + rng() * 2.4) * s);
        }
        ctx.save();
        roundRect(ctx, px, by, w, h, 1.5 * s);
        ctx.clip();
        for (const [mx, my, rx, ry, mc, mr] of mottles) {
          ctx.save();
          ctx.translate(px + mx * w, by + my * h);
          ctx.rotate(mr);
          ctx.fillStyle = mc;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        if (burnt) {
          ctx.fillStyle = 'rgba(52,28,22,0.34)';
          roundRect(ctx, px + 2 * s, by + 2 * s, w - 4 * s, h - 4 * s, 1.2 * s);
          ctx.fill();
        }

        // Crisp top-left highlight / bottom-right shade
        ctx.fillStyle = 'rgba(255,240,220,0.3)';
        ctx.fillRect(px + 2 * s, by + 1 * s, w - 4 * s, 1.2 * s);
        ctx.fillStyle = 'rgba(28,12,8,0.28)';
        ctx.fillRect(px + 1.2 * s, by + h - 2 * s, w - 2.4 * s, 1.6 * s);

        // Pits and flecks
        for (const [fx, fy, fw, fh, light] of flecks) {
          ctx.fillStyle = light ? 'rgba(255,226,198,0.22)' : 'rgba(42,18,12,0.3)';
          ctx.fillRect(px + 2 * s + fx * (w - 4 * s), by + 2 * s + fy * (h - 4 * s), fw, fh);
        }
        // Tiny dark pores
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = `rgba(38,16,10,${0.24 + rng() * 0.2})`;
          ctx.beginPath();
          ctx.arc(px + 3 * s + rng() * (w - 6 * s), by + 3 * s + rng() * (h - 6 * s), (0.35 + rng() * 0.6) * s, 0, Math.PI * 2);
          ctx.fill();
        }

        // Occasional chipped corner (irregular flake, lighter fresh clay edge)
        if (chipCorner >= 0) {
          const cx = chipCorner % 2 === 0 ? px + 0.2 * s : px + w - 0.2 * s;
          const cy = chipCorner < 2 ? by + 0.2 * s : by + h - 0.2 * s;
          const dx = chipCorner % 2 === 0 ? 1 : -1;
          const dy = chipCorner < 2 ? 1 : -1;
          ctx.fillStyle = 'rgba(112,94,80,0.92)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + dx * (4 + rng() * 4) * s, cy);
          ctx.lineTo(cx + dx * (2 + rng() * 2) * s, cy + dy * (3 + rng() * 3) * s);
          ctx.lineTo(cx, cy + dy * (5 + rng() * 4) * s);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,228,198,0.34)';
          ctx.lineWidth = 0.8 * s;
          ctx.beginPath();
          ctx.moveTo(cx + dx * 2 * s, cy + dy * 2.2 * s);
          ctx.lineTo(cx + dx * 4.5 * s, cy + dy * 1.4 * s);
          ctx.stroke();
        }

        // Occasional spalled face showing rough lighter core
        if (spall) {
          const sx = px + (0.16 + rng() * 0.28) * w;
          const sy = by + (0.14 + rng() * 0.2) * h;
          const sw = (0.24 + rng() * 0.3) * w;
          const sh = (0.34 + rng() * 0.36) * h;
          ctx.fillStyle = 'rgba(156,120,96,0.7)';
          ctx.beginPath();
          ctx.moveTo(sx, sy + sh * 0.3);
          ctx.lineTo(sx + sw * 0.3, sy);
          ctx.lineTo(sx + sw * 0.84, sy + sh * 0.14);
          ctx.lineTo(sx + sw, sy + sh * 0.62);
          ctx.lineTo(sx + sw * 0.66, sy + sh);
          ctx.lineTo(sx + sw * 0.2, sy + sh * 0.86);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(28,14,10,0.34)';
          ctx.beginPath();
          ctx.moveTo(sx + sw * 0.3, sy);
          ctx.lineTo(sx + sw * 0.84, sy + sh * 0.14);
          ctx.lineTo(sx + sw * 0.8, sy + sh * 0.24);
          ctx.lineTo(sx + sw * 0.32, sy + sh * 0.12);
          ctx.closePath();
          ctx.fill();
          for (let k = 0; k < 8; k++) {
            ctx.fillStyle = rng() > 0.5 ? 'rgba(228,198,170,0.3)' : 'rgba(62,36,24,0.34)';
            ctx.fillRect(sx + rng() * sw * 0.8, sy + rng() * sh * 0.8, (1 + rng() * 2) * s, (0.8 + rng() * 1.4) * s);
          }
        }

        // Hairline crack across a few bricks
        if (cracked) {
          ctx.strokeStyle = 'rgba(24,12,8,0.56)';
          ctx.lineWidth = (0.8 + rng() * 0.5) * s;
          ctx.beginPath();
          const c0x = px + w * (0.2 + rng() * 0.2);
          ctx.moveTo(c0x, by + 1.5 * s);
          ctx.lineTo(c0x + w * 0.16 * (rng() > 0.5 ? 1 : -1), by + h * 0.34);
          ctx.lineTo(c0x + w * 0.1, by + h * 0.6);
          ctx.lineTo(c0x + w * 0.22, by + h - 1.5 * s);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,230,204,0.2)';
          ctx.lineWidth = 0.6 * s;
          ctx.beginPath();
          ctx.moveTo(c0x + 1.2 * s, by + 2 * s);
          ctx.lineTo(c0x + w * 0.16 + 1.2 * s, by + h * 0.34);
          ctx.lineTo(c0x + w * 0.1 + 1.2 * s, by + h * 0.6);
          ctx.stroke();
        }
      };

      drawOne(0);
      if (bx < 0) drawOne(size);
      if (bx + w > size) drawOne(-size);
    }
  }

  // Mortar joint recess shading + gritty erosion along joints (wrapped)
  for (let row = 0; row <= rows; row++) {
    const gy = row * rowH;
    ctx.fillStyle = 'rgba(40,32,26,0.2)';
    ctx.fillRect(0, gy - 1.2 * s, size, 2.4 * s);
    ctx.fillStyle = 'rgba(232,222,202,0.16)';
    ctx.fillRect(0, gy + 1.2 * s, size, 1.2 * s);
  }


  // Subtle soot / weathering clouds (wrapped)
  const soot = ['rgba(38,34,32,1)', 'rgba(58,50,46,1)', 'rgba(96,86,78,1)', 'rgba(28,26,26,1)'];
  for (let i = 0; i < 10; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (38 + rng() * 78) * s;
    const tone = soot[(rng() * soot.length) | 0];
    const a = 0.07 + rng() * 0.08;
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Efflorescence salt bloom creeping out of mortar joints (wrapped)
  for (let i = 0; i < 12; i++) {
    const x = rng() * size;
    const y = (rng() * rows) * rowH;
    const rx = (12 + rng() * 34) * s;
    const ry = (4 + rng() * 12) * s;
    const bloomA = 0.08 + rng() * 0.07;
    tiled(ctx, size, x, y, rx + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.globalAlpha = bloomA;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(244,238,224,0.9)');
      g.addColorStop(1, 'rgba(244,238,224,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Light rain streaks + soot runs
  for (let i = 0; i < 20 * s; i++) {
    const x = rng() * size;
    const y = rng() * size * 0.8;
    const len = (24 + rng() * 90) * s;
    const w = (1.2 + rng() * 3.6) * s;
    const dark = rng() > 0.3;
    const a = dark ? 0.07 + rng() * 0.1 : 0.05 + rng() * 0.06;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, dark ? `rgba(34,28,25,${a})` : `rgba(238,236,228,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
  }

  // Damp darkening at the base + a few hairline brick cracks
  const damp = ctx.createLinearGradient(0, size * 0.78, 0, size);
  damp.addColorStop(0, 'rgba(30,26,24,0)');
  damp.addColorStop(1, 'rgba(30,26,24,0.2)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, size * 0.78, size, size * 0.22);
  for (let i = 0; i < 2; i++) {
    wrappedCrack(ctx, rng, size, rng() * size, rng() * size, rng() * Math.PI * 2, (34 + rng() * 44) * s, {
      width: (0.8 + rng() * 0.5) * s,
      dark: 'rgba(28,16,10,0.5)',
      light: 'rgba(255,226,192,0.18)',
      branch: 0.3,
    });
  }

  // Fine dust / mortar grit
  speckle(ctx, rng, 520, [0, 0, size, size], ['#e4d3be', '#4a3c32', '#b7a48e', '#2f2620'], 0.4 * s, 1.1 * s, 0.18);

  applySurfaceNoise(ctx, size, {
    seed: 419,
    cells: 6,
    octaves: 3,
    coarse: 0.42,
    contrast: 1.2,
    grain: 0.13,
    grainSeed: 41,
  });
  drawEdgeShading(ctx, size, { top: 0.12, bottom: 0.2, side: 0.08, bevel: 0.07, corner: 0.12 });
}

function drawWoodBase(ctx, rng, size) {
  const s = size / 256;
  const margin = 8 * s;
  const frameW = 24 * s;

  // Dark backing behind planks
  ctx.fillStyle = '#4a2f17';
  ctx.fillRect(0, 0, size, size);

  // Interior planks (5 horizontal boards)
  const plankH = (size - margin * 2) / 5;
  const plankTones = ['#b5854e', '#c2945c', '#ad7c46', '#bf8f57', '#b2834d'];
  for (let i = 0; i < 5; i++) {
    const y = margin + i * plankH;
    ctx.fillStyle = plankTones[i % plankTones.length];
    ctx.fillRect(margin, y, size - margin * 2, plankH + 0.5);

    const g = ctx.createLinearGradient(0, y, 0, y + plankH);
    g.addColorStop(0, 'rgba(255,236,206,0.15)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(34,18,7,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(margin, y, size - margin * 2, plankH);

    // Wood grain: wavy horizontal streaks (layered coarse + fine fibres)
    const grains = (16 + ((rng() * 8) | 0)) * s;
    for (let k = 0; k < grains; k++) {
      const gy = y + (0.08 + rng() * 0.84) * plankH;
      const gx = margin + rng() * (size - margin * 2 - 40 * s);
      const gw = (28 + rng() * 120) * s;
      const bow = (rng() - 0.5) * 4 * s;
      ctx.strokeStyle = rng() > 0.45 ? 'rgba(78,45,18,0.28)' : 'rgba(255,226,184,0.16)';
      ctx.lineWidth = (0.6 + rng() * 1.5) * s;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + gw * 0.33, gy + bow, gx + gw * 0.66, gy - bow, gx + gw, gy);
      ctx.stroke();
    }
    // Fine longitudinal fibres and open pores
    for (let k = 0; k < 26 * s; k++) {
      const gy = y + (0.04 + rng() * 0.92) * plankH;
      const gx = margin + rng() * (size - margin * 2 - 18 * s);
      const gw = (18 + rng() * 90) * s;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(66,38,15,0.2)' : 'rgba(255,230,192,0.12)';
      ctx.lineWidth = (0.35 + rng() * 0.6) * s;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + gw * 0.5, gy + (rng() - 0.5) * 2.4 * s, gx + gw, gy + (rng() - 0.5) * 1.2 * s);
      ctx.stroke();
    }
    for (let k = 0; k < 16 * s; k++) {
      ctx.globalAlpha = 0.25 + rng() * 0.3;
      ctx.fillStyle = 'rgba(52,28,10,0.9)';
      ctx.fillRect(margin + rng() * (size - margin * 2), y + 2 * s + rng() * (plankH - 4 * s), (1.4 + rng() * 4) * s, (0.5 + rng() * 0.8) * s);
    }
    ctx.globalAlpha = 1;

    // Knots with concentric rings + radiating grain distortion
    const knotCount = rng() > 0.55 ? 2 : 1;
    for (let kk = 0; kk < knotCount; kk++) {
      if (kk === 1 && rng() < 0.35) continue;
      const kx = margin + frameW + rng() * (size - (margin + frameW) * 2);
      const ky = y + plankH * (0.25 + rng() * 0.5);
      const kr = (2.6 + rng() * 3.4) * s;
      const rot = rng() * Math.PI;
      for (let ring = 4; ring >= 1; ring--) {
        ctx.strokeStyle = ring % 2 === 0 ? 'rgba(74,42,17,0.44)' : 'rgba(48,25,10,0.5)';
        ctx.lineWidth = (0.7 + ring * 0.2) * s;
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr * ring * 0.55, kr * ring * 0.28, rot, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(44,22,8,0.8)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 0.42, kr * 0.24, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,224,180,0.22)';
      ctx.lineWidth = 0.6 * s;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 1.35, kr * 0.7, rot, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
      // Darker flow streak around the knot
      ctx.strokeStyle = 'rgba(62,34,12,0.18)';
      ctx.lineWidth = (1.2 + rng() * 1.4) * s;
      ctx.beginPath();
      ctx.moveTo(kx - 16 * s, ky + (rng() - 0.5) * 4 * s);
      ctx.quadraticCurveTo(kx, ky - kr * 1.4, kx + 16 * s, ky + (rng() - 0.5) * 4 * s);
      ctx.stroke();
    }

    // Plank bevel shading: raised board edge, dark gap, lower lip catch-light
    const edgeShade = ctx.createLinearGradient(0, y, 0, y + plankH);
    edgeShade.addColorStop(0, 'rgba(255,238,206,0.16)');
    edgeShade.addColorStop(0.08, 'rgba(255,238,206,0)');
    edgeShade.addColorStop(0.9, 'rgba(28,14,5,0)');
    edgeShade.addColorStop(1, 'rgba(28,14,5,0.42)');
    ctx.fillStyle = edgeShade;
    ctx.fillRect(margin, y, size - margin * 2, plankH);

    // Plank seam with crisp lit top lip and dark recessed gap
    ctx.fillStyle = 'rgba(22,11,4,0.82)';
    ctx.fillRect(margin, y + plankH - 2.4 * s, size - margin * 2, 2.8 * s);
    ctx.fillStyle = 'rgba(255,236,206,0.28)';
    ctx.fillRect(margin, y, size - margin * 2, 1.5 * s);
    // Small end-grain splinters at the frame edges
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = 'rgba(52,28,10,0.38)';
      ctx.fillRect(margin + 1 * s, y + (0.2 + rng() * 0.6) * plankH, (1 + rng() * 3) * s, (0.8 + rng() * 1.4) * s);
      ctx.fillRect(size - margin - (2 + rng() * 3) * s, y + (0.2 + rng() * 0.6) * plankH, (1 + rng() * 3) * s, (0.8 + rng() * 1.4) * s);
    }
  }

  // Circular saw / planing marks across the planks (very subtle arcs)
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 26 * s; i++) {
    const x = margin + frameW + rng() * (size - (margin + frameW) * 2);
    const y = margin + frameW + rng() * (size - (margin + frameW) * 2);
    const r = (16 + rng() * 30) * s;
    const a0 = Math.PI * (0.6 + rng() * 0.5);
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,232,196,0.06)' : 'rgba(56,30,10,0.07)';
    ctx.lineWidth = (0.6 + rng() * 1.2) * s;
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a0 + 0.3 + rng() * 0.35);
    ctx.stroke();
  }
  ctx.restore();

  // Weathering: damp stains, scuffs and worn patches over the crate face
  const woodStains = [
    { x: 0.28, y: 0.32, r: 0.2, tone: 'rgba(52,30,12,1)', a: 0.14 },
    { x: 0.7, y: 0.6, r: 0.24, tone: 'rgba(46,28,12,1)', a: 0.12 },
    { x: 0.48, y: 0.82, r: 0.18, tone: 'rgba(232,204,160,1)', a: 0.1 },
    { x: 0.76, y: 0.22, r: 0.15, tone: 'rgba(232,204,160,1)', a: 0.09 },
  ];
  for (const st of woodStains) {
    const x = st.x * size;
    const y = st.y * size;
    const r = st.r * size;
    const a = st.a * (0.7 + rng() * 0.6);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, st.tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 28 * s; i++) {
    const horizontal = rng() > 0.35;
    const x = margin + frameW + rng() * (size - (margin + frameW) * 2);
    const y = margin + frameW + rng() * (size - (margin + frameW) * 2);
    const len = (5 + rng() * 20) * s;
    ctx.strokeStyle = rng() > 0.45 ? 'rgba(255,238,210,0.16)' : 'rgba(48,26,10,0.22)';
    ctx.lineWidth = (0.5 + rng() * 1.1) * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (horizontal ? len : (rng() - 0.5) * 3 * s), y + (horizontal ? (rng() - 0.5) * 3 * s : len));
    ctx.stroke();
  }

  // A couple of butt joints on individual planks
  for (const idx of [1, 3]) {
    const jx = (68 + rng() * 108) * s;
    const jy = margin + idx * plankH;
    ctx.fillStyle = 'rgba(40,22,9,0.55)';
    ctx.fillRect(jx, jy + 1.5 * s, 2 * s, plankH - 3 * s);
    ctx.fillStyle = 'rgba(255,236,206,0.18)';
    ctx.fillRect(jx + 2 * s, jy + 1.5 * s, 1.2 * s, plankH - 3 * s);
  }

  // Diagonal crate braces with grain
  ctx.save();
  ctx.lineCap = 'butt';
  const brace = (x1, y1, x2, y2) => {
    ctx.strokeStyle = 'rgba(44,24,9,0.72)';
    ctx.lineWidth = 25 * s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#b2814a';
    ctx.lineWidth = 20 * s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // brace grain
    const nx = -(y2 - y1);
    const ny = x2 - x1;
    const nl = Math.hypot(nx, ny) || 1;
    for (let k = -2; k <= 2; k++) {
      const off = k * 3.4 * s;
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(70,40,14,0.24)' : 'rgba(255,230,190,0.16)';
      ctx.lineWidth = (0.8 + rng() * 0.8) * s;
      ctx.beginPath();
      ctx.moveTo(x1 + (nx / nl) * off, y1 + (ny / nl) * off);
      ctx.lineTo(x2 + (nx / nl) * off, y2 + (ny / nl) * off);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,230,190,0.26)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(x1 - 4 * s, y1 - 4 * s);
    ctx.lineTo(x2 - 4 * s, y2 - 4 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56,32,11,0.55)';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x1 + 5 * s, y1 + 5 * s);
    ctx.lineTo(x2 + 5 * s, y2 + 5 * s);
    ctx.stroke();
  };
  brace(30 * s, 30 * s, size - 30 * s, size - 30 * s);
  brace(size - 30 * s, 30 * s, 30 * s, size - 30 * s);
  ctx.restore();

  // Outer frame planks
  const drawFrame = (x, y, w, h, horizontal) => {
    ctx.fillStyle = '#946437';
    ctx.fillRect(x, y, w, h);
    const g = horizontal
      ? ctx.createLinearGradient(0, y, 0, y + h)
      : ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,232,194,0.24)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(26,12,4,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // frame grain
    const n = 7;
    for (let k = 0; k < n; k++) {
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(66,37,13,0.25)' : 'rgba(255,230,190,0.15)';
      ctx.lineWidth = (0.7 + rng() * 0.9) * s;
      ctx.beginPath();
      if (horizontal) {
        const gy = y + (0.15 + rng() * 0.7) * h;
        const gx = x + rng() * w * 0.5;
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + w * (0.3 + rng() * 0.45), gy + (rng() - 0.5) * 2 * s);
      } else {
        const gx = x + (0.15 + rng() * 0.7) * w;
        const gy = y + rng() * h * 0.5;
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + (rng() - 0.5) * 2 * s, gy + h * (0.3 + rng() * 0.45));
      }
      ctx.stroke();
    }
  };
  drawFrame(margin, margin, size - margin * 2, frameW, true);
  drawFrame(margin, size - margin - frameW, size - margin * 2, frameW, true);
  drawFrame(margin, margin, frameW, size - margin * 2, false);
  drawFrame(size - margin - frameW, margin, frameW, size - margin * 2, false);

  // Frame outline + inner shadow
  ctx.strokeStyle = 'rgba(35,18,6,0.75)';
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(margin + frameW, margin + frameW, size - (margin + frameW) * 2, size - (margin + frameW) * 2);
  ctx.strokeStyle = 'rgba(255,225,180,0.22)';
  ctx.lineWidth = 1.5 * s;
  ctx.strokeRect(margin + 2 * s, margin + 2 * s, size - (margin + 2 * s) * 2, size - (margin + 2 * s) * 2);
  ctx.strokeStyle = 'rgba(30,15,5,0.5)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(margin + frameW, margin);
  ctx.lineTo(margin + frameW, margin + frameW);
  ctx.moveTo(size - margin - frameW, size - margin - frameW);
  ctx.lineTo(size - margin, size - margin - frameW);
  ctx.stroke();

  // Nail heads along the frame
  const nail = (nx, ny) => {
    // Rust bleed around the nail head
    const rust = ctx.createRadialGradient(nx, ny + 0.6 * s, 0, nx, ny + 0.6 * s, 5.2 * s);
    rust.addColorStop(0, 'rgba(112,56,24,0.36)');
    rust.addColorStop(1, 'rgba(112,56,24,0)');
    ctx.fillStyle = rust;
    ctx.beginPath();
    ctx.arc(nx, ny + 0.6 * s, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,22,14,0.5)';
    ctx.beginPath();
    ctx.arc(nx + 0.7 * s, ny + 0.8 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a5056';
    ctx.beginPath();
    ctx.arc(nx, ny, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(235,240,242,0.6)';
    ctx.beginPath();
    ctx.arc(nx - 0.5 * s, ny - 0.5 * s, 0.7 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let nx = 44 * s; nx < size - 36 * s; nx += 38 * s) {
    nail(nx, margin + frameW * 0.5);
    nail(nx, size - margin - frameW * 0.5);
  }
  for (let ny = 54 * s; ny < size - 46 * s; ny += 42 * s) {
    nail(margin + frameW * 0.5, ny);
    nail(size - margin - frameW * 0.5, ny);
  }
  // Brace end nails near the corners
  for (const [nx, ny] of [[39, 39], [size - 39, 39], [39, size - 39], [size - 39, size - 39]]) {
    nail(nx * s, ny * s);
  }

  // Corner steel brackets with twin bolts
  const bracket = (x, y, sx, sy) => {
    ctx.fillStyle = '#343a40';
    ctx.fillRect(x, y, 16 * s * sx, 16 * s * sy);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, 16 * s * sx, 1.8 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + (sx > 0 ? 0 : 16 * s), y + (sy > 0 ? 16 * s - 1.8 * s : 0), 16 * s, 1.8 * s);
    for (const [ox, oy] of [[5.5, 5.5], [11, 10.5]]) {
      ctx.fillStyle = '#98a0a5';
      ctx.beginPath();
      ctx.arc(x + ox * s * sx, y + oy * s * sy, 2.3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x + (ox - 0.6) * s * sx, y + (oy - 0.6) * s * sy, 0.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  bracket(margin + 2 * s, margin + 2 * s, 1, 1);
  bracket(size - margin - 2 * s, margin + 2 * s, -1, 1);
  bracket(margin + 2 * s, size - margin - 2 * s, 1, -1);
  bracket(size - margin - 2 * s, size - margin - 2 * s, -1, -1);

  // Stenciled crate mark, readable at 2.4m
  ctx.save();
  ctx.fillStyle = 'rgba(28,17,8,0.66)';
  roundRect(ctx, 52 * s, 98 * s, 152 * s, 52 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,230,198,0.28)';
  ctx.lineWidth = 1.6 * s;
  roundRect(ctx, 56 * s, 102 * s, 144 * s, 44 * s, 3 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(246,232,200,0.92)';
  ctx.font = `900 ${36 * s}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B/07', size * 0.5, size * 0.5 + 2.5 * s);
  // Secondary stencil marks (worn, lower contrast)
  ctx.fillStyle = 'rgba(244,228,194,0.62)';
  ctx.font = `700 ${11 * s}px "Courier New", monospace`;
  ctx.fillText('LOT 07 // NET 240 KG', size * 0.5, 162 * s);
  ctx.strokeStyle = 'rgba(244,228,194,0.56)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(60 * s, 174 * s);
  ctx.lineTo(196 * s, 174 * s);
  ctx.moveTo(60 * s, 184 * s);
  ctx.lineTo(150 * s, 184 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240,204,116,0.58)';
  ctx.fillRect(176 * s, 176 * s, 16 * s, 16 * s);
  ctx.fillStyle = 'rgba(46,28,12,0.7)';
  ctx.beginPath();
  ctx.moveTo(184 * s, 179 * s);
  ctx.lineTo(190 * s, 189 * s);
  ctx.lineTo(178 * s, 189 * s);
  ctx.closePath();
  ctx.fill();
  // Stencil wear chips across paint/text
  for (let i = 0; i < 42 * s; i++) {
    ctx.fillStyle = rng() > 0.65 ? `rgba(246,232,200,${0.14 + rng() * 0.2})` : `rgba(150,112,66,${0.18 + rng() * 0.24})`;
    ctx.fillRect((50 + rng() * 156) * s, (96 + rng() * 90) * s, (1.2 + rng() * 4) * s, (0.8 + rng() * 2) * s);
  }
  ctx.restore();

  // Paint overspray specks around the stencil + edge grime
  for (let i = 0; i < 30; i++) {
    ctx.globalAlpha = 0.06 + rng() * 0.1;
    ctx.fillStyle = 'rgba(242,226,192,0.9)';
    const a = rng() * Math.PI * 2;
    const d = (58 + rng() * 30) * s;
    ctx.fillRect(size * 0.5 + Math.cos(a) * d, size * 0.5 + Math.sin(a) * d * 0.6, (1 + rng() * 2) * s, (1 + rng() * 1.4) * s);
  }
  ctx.globalAlpha = 1;
  const edgeGrime = ctx.createLinearGradient(0, size * 0.84, 0, size);
  edgeGrime.addColorStop(0, 'rgba(34,20,8,0)');
  edgeGrime.addColorStop(1, 'rgba(34,20,8,0.26)');
  ctx.fillStyle = edgeGrime;
  ctx.fillRect(0, size * 0.84, size, size * 0.16);

  applySurfaceNoise(ctx, size, {
    seed: 523,
    cells: 6,
    octaves: 3,
    coarse: 0.46,
    contrast: 1.15,
    grain: 0.14,
    grainSeed: 59,
  });
  drawEdgeShading(ctx, size, { top: 0.12, bottom: 0.2, side: 0.09, bevel: 0.08, corner: 0.12 });
}

function drawCorrugatedBase(ctx, rng, size) {
  const s = size / 256;

  // Neutral light gray so material tint (orange container) reads cleanly
  ctx.fillStyle = '#dcdedd';
  ctx.fillRect(0, 0, size, size);

  // Vertical corrugation ribs
  const rib = 16 * s;
  for (let x = 0; x < size; x += rib) {
    const g = ctx.createLinearGradient(x, 0, x + rib, 0);
    g.addColorStop(0.0, '#b0b4b5');
    g.addColorStop(0.18, '#e3e5e4');
    g.addColorStop(0.46, '#fbfbf8');
    g.addColorStop(0.7, '#ebebe8');
    g.addColorStop(0.88, '#c0c4c4');
    g.addColorStop(1.0, '#9da1a3');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rib, size);
  }
  // Slight per-rib tone variation
  for (let x = 0; x < size; x += rib) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,66,70,0.055)';
    ctx.fillRect(x, 0, rib, size);
  }

  // Fine brushed-metal / rolling streaks running along each corrugation
  ctx.save();
  for (let i = 0; i < 520 * s; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = (14 + rng() * 88) * s;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(84,92,96,0.1)';
    ctx.lineWidth = (0.5 + rng() * 1.1) * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 1.6 * s, y + len);
    ctx.stroke();
  }
  ctx.restore();

  // Dirt and rust wash pooling in the corrugation valleys
  for (let x = 0; x < size; x += rib) {
    const vg = ctx.createLinearGradient(x, 0, x + rib, 0);
    vg.addColorStop(0.0, 'rgba(42,34,26,0.16)');
    vg.addColorStop(0.22, 'rgba(42,34,26,0)');
    vg.addColorStop(0.78, 'rgba(42,34,26,0)');
    vg.addColorStop(1.0, 'rgba(42,34,26,0.14)');
    ctx.fillStyle = vg;
    ctx.fillRect(x, 34 * s, rib, size - 68 * s);
  }

  // Pressed dents and buckles catching light on one side / shadow on the other
  for (let i = 0; i < 7; i++) {
    const x = (18 + rng() * 220) * s;
    const y = (46 + rng() * 164) * s;
    const rx = (6 + rng() * 15) * s;
    const ry = rx * (0.6 + rng() * 0.6);
    const rot = rng() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    let g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.04)');
    g.addColorStop(0.62, 'rgba(30,34,38,0.12)');
    g.addColorStop(1, 'rgba(30,34,38,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.92, ry * 0.9, 0, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();
  }

  // Grime streaks running from the top rail
  for (let i = 0; i < 30 * s; i++) {
    const x = rng() * size;
    const y = 24 * s + rng() * 65 * s;
    const h = 40 * s + rng() * 115 * s;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(45,38,32,0.25)');
    g.addColorStop(0.5, 'rgba(45,38,32,0.12)');
    g.addColorStop(1, 'rgba(45,38,32,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (2 + rng() * 5) * s, h);
  }

  // Worn scuffs / scratches on paint
  speckle(ctx, rng, 180 * s * s, [10 * s, 30 * s, size - 10 * s, size - 30 * s], ['#6c7173', '#9a9e9f', '#c8ccca', '#7d8284'], 0.5 * s, 1.8 * s, 0.22);
  for (let i = 0; i < 40 * s; i++) {
    const x = rng() * size;
    const y = 36 * s + rng() * (size - 72 * s);
    const len = (8 + rng() * 26) * s;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(58,62,66,0.2)';
    ctx.lineWidth = (0.6 + rng() * 1.1) * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.9);
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Top / bottom rails
  const rail = (y, top) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 24 * s);
    g.addColorStop(0, '#e2e3e0');
    g.addColorStop(0.35, '#b9bcbc');
    g.addColorStop(1, '#85898b');
    ctx.fillStyle = g;
    ctx.fillRect(6 * s, y, size - 12 * s, 24 * s);
    ctx.fillStyle = 'rgba(20,22,24,0.48)';
    ctx.fillRect(6 * s, y + (top ? 24 * s : -2 * s), size - 12 * s, 2.5 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(6 * s, y + (top ? 1 * s : 22 * s), size - 12 * s, 1.4 * s);
  };
  rail(10 * s, true);
  rail(size - 34 * s, false);

  // Subtle rust / wear creeping in at the rails and rivets
  for (let i = 0; i < 16; i++) {
    const x = (10 + rng() * 236) * s;
    const atTop = rng() > 0.45;
    const y = atTop ? (34 + rng() * 8) * s : (size - 40 - rng() * 8) * s;
    const r = (2 + rng() * 5.5) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(146,84,44,${0.2 + rng() * 0.18})`);
    g.addColorStop(1, 'rgba(146,84,44,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const x = rng() * size;
    const y = rng() > 0.5 ? 34 * s : size - 38 * s;
    const len = (14 + rng() * 40) * s;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(138,80,42,0.24)');
    g.addColorStop(1, 'rgba(138,80,42,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (2 + rng() * 3) * s, len);
  }

  // Rivets
  for (let x = 22 * s; x < size - 12 * s; x += 32 * s) {
    for (const y of [22 * s, size - 22 * s]) {
      ctx.fillStyle = 'rgba(20,22,24,0.6)';
      ctx.beginPath();
      ctx.arc(x + 1.4 * s, y + 1.6 * s, 3.7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecece8';
      ctx.beginPath();
      ctx.arc(x, y, 3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(76,80,84,0.72)';
      ctx.beginPath();
      ctx.arc(x + 0.8 * s, y + 0.8 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(x - 0.9 * s, y - 0.9 * s, 0.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center seam / locking bar with worn edges
  ctx.fillStyle = 'rgba(25,28,30,0.38)';
  ctx.fillRect(110 * s, 34 * s, 3 * s, size - 68 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fillRect(113 * s, 34 * s, 2 * s, size - 68 * s);
  ctx.fillStyle = '#73787a';
  roundRect(ctx, 101 * s, 116 * s, 24 * s, 28 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(104 * s, 119 * s, 18 * s, 3 * s);
  ctx.fillStyle = 'rgba(30,33,35,0.5)';
  ctx.fillRect(104 * s, 139 * s, 18 * s, 2.2 * s);
  // wear around the lock
  for (let i = 0; i < 14 * s; i++) {
    ctx.fillStyle = `rgba(120,72,40,${0.12 + rng() * 0.14})`;
    const wx = (104 + rng() * 18) * s;
    const wy = (118 + rng() * 24) * s;
    ctx.fillRect(wx, wy, (2 + rng() * 4) * s, (1.5 + rng() * 2) * s);
  }

  // Salt-air rust blooms + pitted cores along seams, rails and lock
  for (let i = 0; i < 26 * s; i++) {
    const onRail = rng() > 0.55;
    const x = rng() * size;
    const y = onRail ? (rng() > 0.5 ? (32 + rng() * 8) * s : (size - 42 - rng() * 8) * s) : (60 + rng() * (size - 120)) * s;
    const r = (3 + rng() * 12) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const core = 0.26 + rng() * 0.2;
    g.addColorStop(0, `rgba(108,56,26,${core})`);
    g.addColorStop(0.35, `rgba(142,82,42,${core * 0.8})`);
    g.addColorStop(0.7, `rgba(156,96,48,${core * 0.34})`);
    g.addColorStop(1, 'rgba(156,96,48,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // pitting inside larger rust blooms
    if (r > 8 * s) {
      for (let k = 0; k < 5; k++) {
        const a = rng() * Math.PI * 2;
        const rr = rng() * r * 0.55;
        ctx.fillStyle = `rgba(52,28,14,${0.34 + rng() * 0.3})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, (0.5 + rng() * 1.3) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Chipped paint flakes showing bare steel with a bright torn edge
  for (let i = 0; i < 90 * s; i++) {
    const x = rng() * size;
    const y = (34 + rng() * (size - 68)) * s;
    const cw = (1 + rng() * 4.2) * s;
    const ch = (0.7 + rng() * 2.2) * s;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(92,100,104,0.7)' : 'rgba(138,92,58,0.62)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + cw, y + ch * 0.25);
    ctx.lineTo(x + cw * 0.7, y + ch);
    ctx.lineTo(x + cw * 0.12, y + ch * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 0.6 * s;
    ctx.beginPath();
    ctx.moveTo(x + cw * 0.12, y + ch * 0.75);
    ctx.lineTo(x, y);
    ctx.lineTo(x + cw, y + ch * 0.25);
    ctx.stroke();
  }

  // Oil / grime wash accumulating along the bottom and lock seam
  const bottomGrime = ctx.createLinearGradient(0, size * 0.72, 0, size - 34 * s);
  bottomGrime.addColorStop(0, 'rgba(36,30,24,0)');
  bottomGrime.addColorStop(0.7, 'rgba(36,30,24,0.12)');
  bottomGrime.addColorStop(1, 'rgba(36,30,24,0.24)');
  ctx.fillStyle = bottomGrime;
  ctx.fillRect(6 * s, size * 0.72, size - 12 * s, size * 0.28 - 34 * s);
  for (let i = 0; i < 10; i++) {
    const x = rng() * size;
    const y = 50 * s + rng() * (size - 100 * s);
    const len = (20 + rng() * 55) * s;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(32,28,22,0.18)');
    g.addColorStop(1, 'rgba(32,28,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (1.2 + rng() * 3) * s, len);
  }

  applySurfaceNoise(ctx, size, {
    seed: 641,
    cells: 6,
    octaves: 3,
    coarse: 0.4,
    contrast: 1.15,
    grain: 0.13,
    grainSeed: 71,
  });
  drawEdgeShading(ctx, size, { top: 0.12, bottom: 0.2, side: 0.09, bevel: 0.08, corner: 0.12 });
}

function drawSteelBase(ctx, rng, size) {
  const s = size / 256;

  // Painted steel panel base (bluish; material tint multiplies further)
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#c6d4de');
  base.addColorStop(0.5, '#b5c6d2');
  base.addColorStop(1, '#a9bcc9');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Soft painted sheen / tonal variation wrapped for seamless tiling
  const tones = ['#d4e0e8', '#a9bdcb', '#c1d0da', '#98adbb', '#bccbd6'];
  for (let i = 0; i < 9; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (45 + rng() * 85) * s;
    const tone = tones[(rng() * tones.length) | 0];
    const a = 0.1 + rng() * 0.1;
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Broad diagonal enamel reflection
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#f2f8fc';
  ctx.beginPath();
  ctx.moveTo(30 * s, size);
  ctx.lineTo(120 * s, size);
  ctx.lineTo(size, 150 * s);
  ctx.lineTo(size, 100 * s);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.06;
  ctx.beginPath();
  ctx.moveTo(150 * s, size);
  ctx.lineTo(185 * s, size);
  ctx.lineTo(size, 196 * s);
  ctx.lineTo(size, 178 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Fine paint grain
  speckle(ctx, rng, 420, [4 * s, 4 * s, size - 4 * s, size - 4 * s], ['#e6eef3', '#8fa4b2', '#c8d6e0', '#7d93a2'], 0.4 * s, 1.1 * s, 0.2);

  // Panel seams: vertical at block edges (joins neighbors), horizontal mid-panel
  ctx.fillStyle = 'rgba(38,50,60,0.5)';
  ctx.fillRect(0, 0, 2.5 * s, size);
  ctx.fillRect(size - 2.5 * s, 0, 2.5 * s, size);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(2.5 * s, 0, 1.4 * s, size);
  ctx.fillRect(size - 4 * s, 0, 1.2 * s, size);

  ctx.fillStyle = 'rgba(38,50,60,0.46)';
  ctx.fillRect(4 * s, 127 * s, size - 8 * s, 2.4 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(4 * s, 129.6 * s, size - 8 * s, 1.4 * s);
  ctx.fillStyle = 'rgba(24,34,42,0.18)';
  ctx.fillRect(4 * s, 131.5 * s, size - 8 * s, 2.4 * s);

  // Pressed stiffening ribs (subtle light/dark groove pairs)
  for (const ry of [63 * s, 192 * s]) {
    ctx.fillStyle = 'rgba(30,42,52,0.16)';
    ctx.fillRect(10 * s, ry, size - 20 * s, 2 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.fillRect(10 * s, ry + 2 * s, size - 20 * s, 1.4 * s);
  }

  // Rivets: rows along top/bottom and flanking the mid seam
  const rivet = (x, y) => {
    ctx.fillStyle = 'rgba(24,34,42,0.55)';
    ctx.beginPath();
    ctx.arc(x + 1.1 * s, y + 1.3 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dbe6ee';
    ctx.beginPath();
    ctx.arc(x, y, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(92,112,126,0.8)';
    ctx.beginPath();
    ctx.arc(x + 0.6 * s, y + 0.6 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(x - 0.7 * s, y - 0.7 * s, 0.65 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let x = 16 * s; x < size - 8 * s; x += 28 * s) {
    rivet(x, 12 * s);
    rivet(x, size - 12 * s);
  }
  for (let x = 26 * s; x < size - 12 * s; x += 36 * s) {
    rivet(x, 121 * s);
    rivet(x, 135 * s);
  }

  // Chipped paint / wear at seams (bare steel showing through)
  for (let i = 0; i < 22; i++) {
    const atSeam = rng() > 0.35;
    const x = atSeam
      ? (rng() > 0.5 ? (1 + rng() * 5) * s : size - (1 + rng() * 5) * s)
      : (4 + rng() * (size - 8)) * s;
    const y = atSeam ? rng() * size : (126 + rng() * 10) * s;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(96,110,120,0.55)' : 'rgba(198,208,214,0.6)';
    ctx.beginPath();
    ctx.ellipse(x, y, (1.2 + rng() * 3.2) * s, (0.8 + rng() * 1.8) * s, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grime streaks below the middle seam and along the sides
  for (let i = 0; i < 12; i++) {
    const x = rng() * size;
    const seamed = rng() > 0.5;
    const y = seamed ? 132 * s : rng() * size * 0.5;
    const len = (18 + rng() * 56) * s;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(52,66,78,0.16)');
    g.addColorStop(1, 'rgba(52,66,78,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (1.4 + rng() * 3.6) * s, len);
  }

  // A few fine scratches
  for (let i = 0; i < 14; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = (10 + rng() * 34) * s;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(60,76,88,0.22)';
    ctx.lineWidth = (0.5 + rng() * 0.8) * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 1.6);
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Fine isotropic brushed-metal hairlines (two crossing directions)
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 420 * s; i++) {
    const diagonal = rng() > 0.72;
    const x = rng() * size;
    const y = rng() * size;
    const len = (14 + rng() * 62) * s;
    const ang = diagonal ? (rng() > 0.5 ? 0.9 : -0.9) + (rng() - 0.5) * 0.25 : (rng() - 0.5) * 0.06;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(255,255,255,${0.05 + rng() * 0.09})` : `rgba(58,76,90,${0.05 + rng() * 0.09})`;
    ctx.lineWidth = (0.35 + rng() * 0.65) * s;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5);
    ctx.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Shallow impact dents / oil-canning on the sheet metal
  for (let i = 0; i < 6; i++) {
    const x = (22 + rng() * 212) * s;
    const y = (24 + rng() * 208) * s;
    const rx = (8 + rng() * 22) * s;
    const ry = rx * (0.5 + rng() * 0.5);
    const rot = rng() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(-rx * 0.2, -ry * 0.25, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    g.addColorStop(0.62, 'rgba(24,38,50,0.12)');
    g.addColorStop(1, 'rgba(24,38,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.9, ry * 0.88, 0, Math.PI * 0.86, Math.PI * 1.66);
    ctx.stroke();
    ctx.restore();
  }

  // Weld beads / stitch seams along the mid panel joint
  ctx.save();
  ctx.lineCap = 'round';
  for (let x = 10 * s; x < size - 10 * s; x += 7 * s) {
    ctx.fillStyle = 'rgba(60,78,92,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, 128.2 * s, (3 + rng() * 1.6) * s, (2.1 + rng() * 0.8) * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(226,238,246,0.42)';
    ctx.beginPath();
    ctx.ellipse(x - 0.8 * s, 127.2 * s, (1.7 + rng() * 0.9) * s, (0.8 + rng() * 0.4) * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(28,42,54,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 0.6 * s, 129.5 * s, (2.4 + rng() * 1.2) * s, (0.8 + rng() * 0.5) * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rust weep and oil streaks running from seams, rivets and chips
  for (let i = 0; i < 20 * s; i++) {
    const fromMid = rng() > 0.4;
    const x = rng() * size;
    const y = fromMid ? (130 + rng() * 9) * s : rng() * size * 0.45;
    const len = (22 + rng() * 70) * s;
    const rusty = rng() < 0.42;
    const a = rusty ? 0.12 + rng() * 0.14 : 0.09 + rng() * 0.13;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, rusty ? `rgba(138,78,40,${a})` : `rgba(32,44,54,${a})`);
    g.addColorStop(0.4, rusty ? `rgba(138,78,40,${a * 0.6})` : `rgba(32,44,54,${a * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (1.2 + rng() * 3.8) * s, len);
  }

  // Extra chipped-paint scallops with primer ring + rust bloom
  for (let i = 0; i < 44 * s; i++) {
    const atSeam = rng() > 0.4;
    const x = atSeam
      ? (rng() > 0.5 ? (1 + rng() * 8) * s : size - (1 + rng() * 8) * s)
      : (6 + rng() * (size - 12)) * s;
    const y = atSeam ? rng() * size : (124 + rng() * 14) * s;
    const rx = (1.5 + rng() * 4.2) * s;
    const ry = rx * (0.45 + rng() * 0.5);
    const rot = rng() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = rng() > 0.4 ? 'rgba(146,90,52,0.4)' : 'rgba(70,84,94,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rng() > 0.5 ? 'rgba(178,190,198,0.62)' : 'rgba(100,114,124,0.72)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.14, -ry * 0.14, rx * 0.64, ry * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.6 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.86, ry * 0.8, 0, Math.PI * 0.8, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  // Grime accumulation along the bottom edge and in corners
  const bottomG = ctx.createLinearGradient(0, size * 0.82, 0, size);
  bottomG.addColorStop(0, 'rgba(30,44,56,0)');
  bottomG.addColorStop(1, 'rgba(30,44,56,0.2)');
  ctx.fillStyle = bottomG;
  ctx.fillRect(0, size * 0.82, size, size * 0.18);

  applySurfaceNoise(ctx, size, {
    seed: 757,
    cells: 6,
    octaves: 3,
    coarse: 0.4,
    contrast: 1.12,
    grain: 0.13,
    grainSeed: 83,
  });
  drawEdgeShading(ctx, size, { top: 0.13, bottom: 0.2, side: 0.09, bevel: 0.08, corner: 0.12 });
}

function drawGlassBase(ctx, rng, size) {
  const s = size / 256;

  // Aluminium mullion frame; 6px borders at edges join to 12px between blocks
  const frameGrad = ctx.createLinearGradient(0, 0, size, size);
  frameGrad.addColorStop(0, '#7e8c9c');
  frameGrad.addColorStop(0.5, '#5c6876');
  frameGrad.addColorStop(1, '#3e4854');
  ctx.fillStyle = frameGrad;
  ctx.fillRect(0, 0, size, size);

  const edge = 6 * s;
  const mull = 12 * s;
  const inner = size - edge * 2;
  const paneW = (inner - mull) / 2;
  const panes = [
    [edge, edge, paneW, paneW],
    [edge + paneW + mull, edge, paneW, paneW],
    [edge, edge + paneW + mull, paneW, paneW],
    [edge + paneW + mull, edge + paneW + mull, paneW, paneW],
  ];

  const skyTops = ['#4a7698', '#3f6d90', '#5682a6', '#447296'];
  const skyMids = ['#1d3a58', '#183350', '#224160', '#1b3856'];
  const skyBots = ['#0a1424', '#0b1729', '#0d1b2e', '#091220'];

  for (let i = 0; i < panes.length; i++) {
    const [x, y, w, h] = panes[i];

    // Rebate shadow around pane
    ctx.fillStyle = 'rgba(28,38,46,0.65)';
    ctx.fillRect(x, y, w, h);

    const gx = x + 2 * s;
    const gy = y + 2 * s;
    const gw = w - 4 * s;
    const gh = h - 4 * s;

    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, gw, gh);
    ctx.clip();

    // Rich blue sky reflection gradient
    const base = ctx.createLinearGradient(gx, gy, gx + gw * 0.35, gy + gh);
    base.addColorStop(0, skyTops[(rng() * skyTops.length) | 0]);
    base.addColorStop(0.48, skyMids[(rng() * skyMids.length) | 0]);
    base.addColorStop(1, skyBots[(rng() * skyBots.length) | 0]);
    ctx.fillStyle = base;
    ctx.fillRect(gx, gy, gw, gh);

    // Soft moonlit cloud reflection near the top
    ctx.fillStyle = 'rgba(190,220,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(
      gx + gw * (0.22 + rng() * 0.56),
      gy + gh * (0.12 + rng() * 0.14),
      gw * (0.32 + rng() * 0.28),
      gh * (0.1 + rng() * 0.1),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Moonlit diagonal sky-reflection bands
    ctx.fillStyle = 'rgba(170,215,255,0.11)';
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.1, gy + gh * 0.72);
    ctx.lineTo(gx + gw * 0.58, gy - gh * 0.08);
    ctx.lineTo(gx + gw * 0.86, gy - gh * 0.08);
    ctx.lineTo(gx + gw * 0.18, gy + gh * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(150,205,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(gx + gw * 0.14, gy + gh * 1.04);
    ctx.lineTo(gx + gw * 0.82, gy + gh * 0.2);
    ctx.lineTo(gx + gw * 0.98, gy + gh * 0.2);
    ctx.lineTo(gx + gw * 0.3, gy + gh * 1.04);
    ctx.closePath();
    ctx.fill();

    // Interior depth: darker ceiling/floor bands + back wall mass
    const ceil = ctx.createLinearGradient(0, gy, 0, gy + gh * 0.38);
    ceil.addColorStop(0, 'rgba(8,26,40,0.5)');
    ceil.addColorStop(1, 'rgba(8,26,40,0)');
    ctx.fillStyle = ceil;
    ctx.fillRect(gx, gy, gw, gh * 0.38);

    const floor = ctx.createLinearGradient(0, gy + gh * 0.6, 0, gy + gh);
    floor.addColorStop(0, 'rgba(8,24,38,0)');
    floor.addColorStop(1, 'rgba(8,24,38,0.48)');
    ctx.fillStyle = floor;
    ctx.fillRect(gx, gy + gh * 0.6, gw, gh * 0.4);

    // Occasional dark interior column / partition
    if (rng() > 0.5) {
      const bx = gx + gw * (0.16 + rng() * 0.58);
      ctx.fillStyle = 'rgba(12,30,44,0.24)';
      ctx.fillRect(bx, gy + gh * 0.14, gw * (0.06 + rng() * 0.08), gh * 0.7);
    }

    // Interior blinds of varying drop
    const blindDrop = rng();
    const litPane = rng() < 0.28;
    const litColors = ['#ffd58a', '#ffb45e', '#ffe6b0', '#8fe4ff', '#ffc4ec', '#ffd27a'];
    const litColor = litColors[(rng() * litColors.length) | 0];
    if (litPane) {
      const warm = ctx.createLinearGradient(0, gy, 0, gy + gh);
      warm.addColorStop(0, litColor);
      warm.addColorStop(0.55, 'rgba(255,206,140,0.55)');
      warm.addColorStop(1, 'rgba(255,180,100,0.1)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = warm;
      ctx.fillRect(gx, gy, gw, gh);
      ctx.restore();
      // bright ceiling lamp bar + tiny interior silhouette
      ctx.fillStyle = 'rgba(255,248,226,0.62)';
      ctx.fillRect(gx + gw * 0.18, gy + gh * 0.16, gw * 0.52, 2.4 * s);
      if (rng() < 0.5) {
        ctx.fillStyle = 'rgba(18,22,30,0.42)';
        ctx.fillRect(gx + gw * (0.2 + rng() * 0.42), gy + gh * 0.52, gw * 0.16, gh * 0.36);
      }
    } else if (rng() < 0.35) {
      // faint neon street reflection smeared across dark glass
      const neon = rng() < 0.5 ? 'rgba(255,95,210,0.16)' : 'rgba(95,255,224,0.14)';
      ctx.fillStyle = neon;
      ctx.save();
      ctx.translate(gx + gw * 0.5, gy + gh * 0.62);
      ctx.rotate(-0.32);
      ctx.fillRect(-gw * 0.36, -2.2 * s, gw * 0.72, 4.4 * s);
      ctx.restore();
    }
    if (blindDrop > 0.34) {
      const cover = 0.2 + rng() * (blindDrop > 0.78 ? 0.72 : 0.52);
      const bh = gh * Math.min(cover, 0.94);
      const blindGrad = ctx.createLinearGradient(0, gy, 0, gy + bh);
      if (litPane) {
        blindGrad.addColorStop(0, 'rgba(255,226,166,0.46)');
        blindGrad.addColorStop(1, 'rgba(210,160,96,0.32)');
      } else {
        blindGrad.addColorStop(0, 'rgba(74,86,104,0.46)');
        blindGrad.addColorStop(1, 'rgba(44,54,70,0.34)');
      }
      ctx.fillStyle = blindGrad;
      ctx.fillRect(gx, gy, gw, bh);
      ctx.strokeStyle = litPane ? 'rgba(76,52,26,0.24)' : 'rgba(14,22,34,0.42)';
      ctx.lineWidth = 1 * s;
      for (let sy = gy + 3 * s; sy < gy + bh; sy += 3.4 * s) {
        ctx.beginPath();
        ctx.moveTo(gx, sy);
        ctx.lineTo(gx + gw, sy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(16,22,32,0.42)';
      ctx.fillRect(gx, gy + bh - 1.4 * s, gw, 1.8 * s);
    }

    // Side curtains with vertical folds on some panes
    if (rng() < 0.42) {
      const foldCount = 3 + ((rng() * 3) | 0);
      const side = rng() > 0.5 ? 0 : 1;
      const cw = gw * (0.16 + rng() * 0.16);
      const cx0 = side === 0 ? gx : gx + gw - cw;
      const curtainTone = litPane
        ? 'rgba(255,224,170,0.34)'
        : rng() > 0.5 ? 'rgba(82,98,122,0.34)' : 'rgba(58,74,96,0.36)';
      ctx.fillStyle = curtainTone;
      ctx.fillRect(cx0, gy, cw, gh);
      for (let f = 0; f < foldCount; f++) {
        const fx = cx0 + (f + 0.5) * (cw / foldCount);
        ctx.strokeStyle = litPane ? 'rgba(92,60,28,0.3)' : 'rgba(12,20,32,0.42)';
        ctx.lineWidth = (1.1 + rng() * 0.8) * s;
        ctx.beginPath();
        ctx.moveTo(fx, gy);
        ctx.bezierCurveTo(fx + 2 * s, gy + gh * 0.35, fx - 2 * s, gy + gh * 0.7, fx + (rng() - 0.5) * 2 * s, gy + gh);
        ctx.stroke();
        ctx.strokeStyle = litPane ? 'rgba(255,240,206,0.24)' : 'rgba(170,200,230,0.16)';
        ctx.lineWidth = 0.9 * s;
        ctx.beginPath();
        ctx.moveTo(fx + 1.4 * s, gy);
        ctx.lineTo(fx + 1.4 * s + (rng() - 0.5) * 2 * s, gy + gh);
        ctx.stroke();
      }
    }

    // Rain/condensation streaks and smudge in pane corners (clipped to glass)
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, gw, gh);
    ctx.clip();
    for (let k = 0; k < 3; k++) {
      const sx = gx + rng() * gw;
      const sl = gh * (0.18 + rng() * 0.5);
      const sg = ctx.createLinearGradient(0, gy, 0, gy + sl);
      sg.addColorStop(0, 'rgba(190,220,245,0.12)');
      sg.addColorStop(1, 'rgba(190,220,245,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, gy, (0.8 + rng() * 1.6) * s, sl);
    }
    const cornerDirt = ctx.createLinearGradient(gx, gy + gh * 0.7, gx, gy + gh);
    cornerDirt.addColorStop(0, 'rgba(10,18,26,0)');
    cornerDirt.addColorStop(1, 'rgba(10,18,26,0.34)');
    ctx.fillStyle = cornerDirt;
    ctx.fillRect(gx, gy + gh * 0.7, gw, gh * 0.3);
    // crisp diagonal specular streak across the glass
    ctx.fillStyle = `rgba(210,232,252,${0.06 + rng() * 0.08})`;
    ctx.beginPath();
    const sx0 = gx + gw * (0.12 + rng() * 0.3);
    ctx.moveTo(sx0, gy + gh);
    ctx.lineTo(sx0 + gw * 0.2, gy + gh);
    ctx.lineTo(sx0 + gw * 0.62, gy);
    ctx.lineTo(sx0 + gw * 0.42, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Edge shading inside pane
    ctx.strokeStyle = 'rgba(8,26,40,0.6)';
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(gx + 1.5 * s, gy + 1.5 * s, gw - 3 * s, gh - 3 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(gx + 2.5 * s, gy + gh - 2.5 * s);
    ctx.lineTo(gx + 2.5 * s, gy + 2.5 * s);
    ctx.lineTo(gx + gw - 2.5 * s, gy + 2.5 * s);
    ctx.stroke();

    ctx.restore();
  }

  // Center mullion faces: crisp light edge + shadow for depth
  const mx = edge + paneW;
  const my = edge + paneW;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(mx + 1 * s, edge, 2 * s, inner);
  ctx.fillRect(edge, my + 1 * s, inner, 2 * s);
  ctx.fillStyle = 'rgba(40,52,60,0.55)';
  ctx.fillRect(mx + mull - 2.4 * s, edge, 1.8 * s, inner);
  ctx.fillRect(edge, my + mull - 2.4 * s, inner, 1.8 * s);
  ctx.fillStyle = 'rgba(60,76,86,0.28)';
  ctx.fillRect(mx + mull * 0.5 - 0.8 * s, edge, 1.6 * s, inner);
  ctx.fillRect(edge, my + mull * 0.5 - 0.8 * s, inner, 1.6 * s);

  // Frame weathering: brushed streaks, weathering drips, corner screws
  ctx.save();
  for (let i = 0; i < 180 * s; i++) {
    const alongX = rng() > 0.5;
    const t = rng();
    const px = alongX ? t * size : (rng() > 0.5 ? edge * 0.5 : size - edge * 0.5) + (rng() - 0.5) * edge * 0.7;
    const py = alongX ? (rng() > 0.5 ? edge * 0.5 : size - edge * 0.5) + (rng() - 0.5) * edge * 0.7 : t * size;
    const len = (6 + rng() * 24) * s;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(230,240,250,${0.05 + rng() * 0.09})` : `rgba(24,34,44,${0.07 + rng() * 0.1})`;
    ctx.lineWidth = (0.4 + rng() * 0.6) * s;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (alongX ? len : 0), py + (alongX ? 0 : len));
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const alongTop = rng() > 0.5;
    const px = alongTop ? rng() * size : (rng() > 0.5 ? edge * 0.45 : size - edge * 0.45);
    const py = alongTop ? (rng() > 0.5 ? edge * 0.45 : size - edge * 0.45) : rng() * size;
    const len = (14 + rng() * 40) * s;
    const g = ctx.createLinearGradient(px, py, px + (alongTop ? 0 : 0), py + (alongTop ? len : 0));
    g.addColorStop(0, 'rgba(86,58,38,0.24)');
    g.addColorStop(1, 'rgba(86,58,38,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - 1.2 * s, py, 2.4 * s, len);
  }
  // Corner bracket screws
  const screw = (sx, sy) => {
    ctx.fillStyle = 'rgba(16,22,28,0.7)';
    ctx.beginPath();
    ctx.arc(sx + 0.5 * s, sy + 0.6 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fb0be';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250,252,255,0.72)';
    ctx.beginPath();
    ctx.arc(sx - 0.5 * s, sy - 0.5 * s, 0.65 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,36,44,0.7)';
    ctx.lineWidth = 0.5 * s;
    ctx.beginPath();
    ctx.moveTo(sx - 1.1 * s, sy - 0.3 * s);
    ctx.lineTo(sx + 1.1 * s, sy + 0.3 * s);
    ctx.stroke();
  };
  for (const [sx, sy] of [[edge * 0.5, edge * 0.5], [size - edge * 0.5, edge * 0.5], [edge * 0.5, size - edge * 0.5], [size - edge * 0.5, size - edge * 0.5], [size * 0.5, edge * 0.5], [size * 0.5, size - edge * 0.5]]) {
    screw(sx, sy);
  }
  ctx.restore();

  applySurfaceNoise(ctx, size, {
    seed: 863,
    cells: 5,
    octaves: 3,
    coarse: 0.32,
    contrast: 1.1,
    grain: 0.11,
    grainSeed: 97,
  });
  drawEdgeShading(ctx, size, { top: 0.11, bottom: 0.18, side: 0.08, bevel: 0.06, corner: 0.1 });
}

const BASE_DRAWERS = {
  concrete: drawConcreteBase,
  brick: drawBrickBase,
  wood: drawWoodBase,
  metal: drawCorrugatedBase,
  steel: drawSteelBase,
  glass: drawGlassBase,
};

const DAMAGE_PALETTES = {
  concrete: { exposed: '#666a6c', exposedLight: '#a6aaaa', scorch: 'rgba(16,14,12,', debris: ['#7d8183', '#5a5e60', '#b7babb'] },
  brick: { exposed: '#5a3b2f', exposedLight: '#8f5f49', scorch: 'rgba(14,11,9,', debris: ['#8a4f3a', '#6b3b2c', '#b07058'] },
  wood: { exposed: '#5d3a1d', exposedLight: '#cfa369', scorch: 'rgba(14,9,5,', debris: ['#a3763f', '#7c5627', '#d3ab73'] },
  metal: { exposed: '#6d757a', exposedLight: '#e4e8ea', scorch: 'rgba(14,12,10,', debris: ['#9aa1a5', '#5d6468', '#e0e4e6'] },
  steel: { exposed: '#55636e', exposedLight: '#d2dde5', scorch: 'rgba(12,12,12,', debris: ['#8e9ba5', '#4c5a64', '#dbe4ea'] },
  glass: { exposed: '#132531', exposedLight: '#e8f5fc', scorch: 'rgba(10,14,18,', debris: ['#cfeaf7', '#9bc9dd', '#2c4f66'] },
};

/**
 * Damage overlay for cracked blocks: dramatic cracks, chipped edges, exposed
 * inner material and dark scorch so damaged blocks read clearly.
 */
function drawDamage(ctx, rng, size, type = 'concrete') {
  const s = size / 256;
  const pal = DAMAGE_PALETTES[type] || DAMAGE_PALETTES.concrete;
  const isGlass = type === 'glass';
  const min = 3 * s;
  const max = size - 3 * s;
  const clamp = (v) => THREE.MathUtils.clamp(v, min, max);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Overall darken / grime so cracks and damage contrast strongly
  ctx.fillStyle = 'rgba(20,16,13,0.14)';
  ctx.fillRect(0, 0, size, size);

  // Jagged crack helper (white shatter lines for glass, dark for everything else)
  const crack = (x0, y0, ang, len, w0, alpha = 1, allowBranches = true) => {
    let x = x0;
    let y = y0;
    let a = ang;
    const steps = Math.max(4, Math.round(len / (8 * s)));
    const pts = [[x, y]];
    for (let i = 1; i <= steps; i++) {
      a += (rng() - 0.5) * 0.95;
      const seg = len / steps;
      x = clamp(x + Math.cos(a) * seg);
      y = clamp(y + Math.sin(a) * seg);
      pts.push([x, y]);
    }
    const branches = [];
    for (let i = 1; i < pts.length; i++) {
      const t = i / pts.length;
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const lw = Math.max(0.6 * s, w0 * (1 - t * 0.72));
      if (isGlass) {
        ctx.strokeStyle = `rgba(228,246,254,${(0.55 + 0.38 * (1 - t)) * alpha})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeStyle = `rgba(8,20,28,${0.36 * alpha})`;
        ctx.lineWidth = lw * 0.55;
        ctx.beginPath();
        ctx.moveTo(ax + 0.9 * s, ay + 0.9 * s);
        ctx.lineTo(bx + 0.9 * s, by + 0.9 * s);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(255,255,255,${0.17 * alpha})`;
        ctx.lineWidth = Math.max(0.5 * s, lw * 0.75);
        ctx.beginPath();
        ctx.moveTo(ax + 1.2 * s, ay + 1.2 * s);
        ctx.lineTo(bx + 1.2 * s, by + 1.2 * s);
        ctx.stroke();
        ctx.strokeStyle = `rgba(10,9,8,${(0.72 + 0.16 * (1 - t)) * alpha})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      if (allowBranches && i > 1 && i < pts.length - 1 && rng() > 0.62) {
        branches.push([bx, by, a + (rng() > 0.5 ? 1 : -1) * (0.55 + rng() * 0.55), len * (0.28 + rng() * 0.2)]);
      }
    }
    for (const [bx, by, ba, bl] of branches) {
      crack(bx, by, ba, bl, w0 * 0.55, alpha * 0.85, false);
    }
  };

  // Two impact centers
  const impacts = [
    [size * (0.26 + rng() * 0.2), size * (0.28 + rng() * 0.2)],
    [size * (0.56 + rng() * 0.24), size * (0.56 + rng() * 0.24)],
  ];

  for (const [ix, iy] of impacts) {
    // Scorch halo
    const sr = 66 * s;
    const scorch = ctx.createRadialGradient(ix, iy, 2 * s, ix, iy, sr);
    scorch.addColorStop(0, `${pal.scorch}0.58)`);
    scorch.addColorStop(0.4, `${pal.scorch}0.3)`);
    scorch.addColorStop(1, `${pal.scorch}0)`);
    ctx.fillStyle = scorch;
    ctx.beginPath();
    ctx.arc(ix, iy, sr, 0, Math.PI * 2);
    ctx.fill();

    // Debris / pitting around impact
    for (let i = 0; i < 18; i++) {
      const a = rng() * Math.PI * 2;
      const rr = (9 + rng() * 34) * s;
      ctx.globalAlpha = 0.35 + rng() * 0.45;
      ctx.fillStyle = pal.debris[(rng() * pal.debris.length) | 0];
      const dw = (1.2 + rng() * 2.8) * s;
      ctx.fillRect(ix + Math.cos(a) * rr, iy + Math.sin(a) * rr, dw, dw * (0.5 + rng() * 0.7));
    }
    ctx.globalAlpha = 1;

    if (isGlass) {
      // Spiderweb fracture: radial lines + jagged concentric rings
      const radials = 8 + ((rng() * 3) | 0);
      for (let i = 0; i < radials; i++) {
        const a = (i / radials) * Math.PI * 2 + rng() * 0.35;
        crack(ix, iy, a, (46 + rng() * 54) * s, (2.4 + rng() * 1.2) * s, 1, false);
      }
      for (const ringR of [13 * s, 26 * s, 42 * s, 62 * s]) {
        ctx.strokeStyle = 'rgba(230,247,255,0.7)';
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        const segs = 12;
        for (let k = 0; k <= segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          const rr = ringR * (0.82 + rng() * 0.36);
          const px = ix + Math.cos(a) * rr;
          const py = iy + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      // Bright shard facets
      for (let i = 0; i < 6; i++) {
        const a0 = rng() * Math.PI * 2;
        const r0 = (10 + rng() * 30) * s;
        const r1 = r0 + (8 + rng() * 18) * s;
        ctx.fillStyle = `rgba(214,242,253,${0.08 + rng() * 0.12})`;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a0) * r0, iy + Math.sin(a0) * r0);
        ctx.lineTo(ix + Math.cos(a0 + 0.4) * r1, iy + Math.sin(a0 + 0.4) * r1);
        ctx.lineTo(ix + Math.cos(a0 + 0.9) * r0, iy + Math.sin(a0 + 0.9) * r0);
        ctx.closePath();
        ctx.fill();
      }
      // Dark hole at impact
      ctx.fillStyle = pal.exposed;
      ctx.beginPath();
      ctx.ellipse(ix, iy, (6 + rng() * 2.5) * s, (5 + rng() * 2.5) * s, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,251,255,0.9)';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(ix, iy, (8 + rng() * 2.5) * s, Math.PI * 0.7, Math.PI * 1.7);
      ctx.stroke();
    } else {
      // Radial crack network
      const radials = 5 + ((rng() * 3) | 0);
      for (let i = 0; i < radials; i++) {
        const a = (i / radials) * Math.PI * 2 + (rng() - 0.5) * 0.6;
        crack(ix, iy, a, (42 + rng() * 58) * s, (2.6 + rng() * 1.2) * s, 1, true);
      }
      // Irregular crater
      const cr = (6.5 + rng() * 4.5) * s;
      const pts = [];
      const n = 9;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = cr * (0.72 + rng() * 0.55);
        pts.push([ix + Math.cos(a) * rr, iy + Math.sin(a) * rr]);
      }
      ctx.fillStyle = 'rgba(8,7,7,0.88)';
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.exposed;
      ctx.beginPath();
      ctx.arc(ix + 0.8 * s, iy + 0.8 * s, cr * 0.55, 0, Math.PI * 2);
      ctx.fill();
      // Rim highlight
      ctx.strokeStyle = pal.exposedLight;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(ix, iy, cr * 1.06, Math.PI * 0.95, Math.PI * 1.85);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Spall zones, splintering, torn metal and soot runs around each impact
  for (const [ix, iy] of impacts) {
    if (isGlass) {
      // Extra glittering shard slivers radiating outward
      for (let i = 0; i < 9; i++) {
        const a0 = rng() * Math.PI * 2;
        const r0 = (14 + rng() * 22) * s;
        const r1 = r0 + (8 + rng() * 12) * s;
        ctx.fillStyle = `rgba(224,246,255,${0.07 + rng() * 0.13})`;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a0) * r0, iy + Math.sin(a0) * r0);
        ctx.lineTo(ix + Math.cos(a0 + 0.14) * r1, iy + Math.sin(a0 + 0.14) * r1);
        ctx.lineTo(ix + Math.cos(a0 + 0.34) * r0, iy + Math.sin(a0 + 0.34) * r0);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === 'wood') {
      // Splintered fibres radiating from the break
      for (let i = 0; i < 16; i++) {
        const a = rng() * Math.PI * 2;
        const r0 = (6 + rng() * 8) * s;
        const len = (10 + rng() * 22) * s;
        ctx.strokeStyle = rng() > 0.5 ? 'rgba(214,176,118,0.6)' : 'rgba(56,32,12,0.62)';
        ctx.lineWidth = (0.8 + rng() * 1.4) * s;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0);
        ctx.lineTo(ix + Math.cos(a + (rng() - 0.5) * 0.25) * (r0 + len), iy + Math.sin(a + (rng() - 0.5) * 0.25) * (r0 + len));
        ctx.stroke();
      }
    } else if (type === 'metal' || type === 'steel') {
      // Torn / curled sheet-metal petals around the puncture
      for (let i = 0; i < 7; i++) {
        const a0 = (i / 7) * Math.PI * 2 + rng() * 0.5;
        const r0 = (6 + rng() * 4) * s;
        const r1 = r0 + (6 + rng() * 9) * s;
        const w = 0.34 + rng() * 0.24;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(196,206,212,0.55)' : 'rgba(54,60,66,0.62)';
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a0) * r0, iy + Math.sin(a0) * r0);
        ctx.lineTo(ix + Math.cos(a0 - w) * r1, iy + Math.sin(a0 - w) * r1);
        ctx.lineTo(ix + Math.cos(a0 + w) * r1, iy + Math.sin(a0 + w) * r1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.exposedLight;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a0 - w) * r1, iy + Math.sin(a0 - w) * r1);
        ctx.lineTo(ix + Math.cos(a0 + w) * r1, iy + Math.sin(a0 + w) * r1);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // Rust bleeding below the puncture
      for (let i = 0; i < 6; i++) {
        const rx = ix + (rng() - 0.5) * 20 * s;
        const ry = iy + (4 + rng() * 6) * s;
        const len = (12 + rng() * 24) * s;
        const g = ctx.createLinearGradient(0, ry, 0, ry + len);
        g.addColorStop(0, 'rgba(134,72,34,0.34)');
        g.addColorStop(1, 'rgba(134,72,34,0)');
        ctx.fillStyle = g;
        ctx.fillRect(rx, ry, (1 + rng() * 2.2) * s, len);
      }
    } else {
      // Concrete / brick spall ring: irregular exposed band with aggregate
      const ringPts = [];
      const rn = 14;
      for (let k = 0; k < rn; k++) {
        const a = (k / rn) * Math.PI * 2;
        const rr = (17 + rng() * 16) * s * (0.72 + rng() * 0.45);
        ringPts.push([ix + Math.cos(a) * rr, iy + Math.sin(a) * rr]);
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = pal.exposed;
      ctx.beginPath();
      ringPts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(8,7,7,0.62)';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      // Exposed aggregate pebbles inside the spall
      const aggPal = type === 'brick' ? ['#b07058', '#8f5f49', '#62392c', '#d09474'] : ['#8d9193', '#b4b7b6', '#6a6e70', '#d0d2cf'];
      for (let k = 0; k < 16; k++) {
        const a = rng() * Math.PI * 2;
        const rr = rng() * 21 * s;
        const px = ix + Math.cos(a) * rr;
        const py = iy + Math.sin(a) * rr;
        const pr = (0.8 + rng() * 2) * s;
        ctx.fillStyle = aggPal[(rng() * aggPal.length) | 0];
        ctx.globalAlpha = 0.4 + rng() * 0.4;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Soot / dust drips running down from the impact
      for (let k = 0; k < 5; k++) {
        const sx = ix + (rng() - 0.5) * 24 * s;
        const sy = iy + (10 + rng() * 8) * s;
        const len = (20 + rng() * 44) * s;
        const g = ctx.createLinearGradient(0, sy, 0, sy + len);
        g.addColorStop(0, `${pal.scorch}0.26)`);
        g.addColorStop(1, `${pal.scorch}0)`);
        ctx.fillStyle = g;
        ctx.fillRect(sx, sy, (1.2 + rng() * 2.8) * s, len);
      }
    }
    // Kick-up debris chips around the impact area
    for (let k = 0; k < 26; k++) {
      const a = rng() * Math.PI * 2;
      const rr = (14 + rng() * 36) * s;
      const px = ix + Math.cos(a) * rr;
      const py = iy + Math.sin(a) * rr;
      const dw = (1 + rng() * 3.2) * s;
      ctx.globalAlpha = 0.42 + rng() * 0.42;
      ctx.fillStyle = pal.debris[(rng() * pal.debris.length) | 0];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rng() * Math.PI);
      ctx.fillRect(-dw * 0.5, -dw * 0.3, dw, dw * (0.35 + rng() * 0.55));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Harline secondary cracks networked across the face (non-glass)
  if (!isGlass) {
    for (let i = 0; i < 7; i++) {
      const sx = rng() * size;
      const sy = rng() * size;
      const a = rng() * Math.PI * 2;
      const len = (26 + rng() * 52) * s;
      let x = sx;
      let y = sy;
      let ang = a;
      const pts = [[x, y]];
      for (let k = 0; k < 8; k++) {
        ang += (rng() - 0.5) * 1.1;
        x = clamp(x + Math.cos(ang) * (len / 8));
        y = clamp(y + Math.sin(ang) * (len / 8));
        pts.push([x, y]);
      }
      ctx.strokeStyle = 'rgba(18,14,12,0.34)';
      ctx.lineWidth = (0.6 + rng() * 0.6) * s;
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    }
  }

  // Chipped edges showing exposed inner material
  const chipCount = 3;
  for (let i = 0; i < chipCount; i++) {
    const side = (rng() * 4) | 0;
    const pos = size * (0.14 + rng() * 0.72);
    const halfW = (10 + rng() * 16) * s;
    const depth = (8 + rng() * 15) * s;
    const pts = [
      [-halfW, 0],
      [-halfW * (0.72 + rng() * 0.14), depth * (0.34 + rng() * 0.22)],
      [-halfW * 0.24, depth * (0.76 + rng() * 0.28)],
      [halfW * 0.22, depth * (0.6 + rng() * 0.28)],
      [halfW * (0.68 + rng() * 0.16), depth * (0.26 + rng() * 0.2)],
      [halfW, 0],
    ];
    ctx.save();
    if (side === 0) ctx.translate(pos, 0);
    else if (side === 1) {
      ctx.translate(size, pos);
      ctx.rotate(Math.PI / 2);
    } else if (side === 2) {
      ctx.translate(pos, size);
      ctx.rotate(Math.PI);
    } else {
      ctx.translate(0, pos);
      ctx.rotate(-Math.PI / 2);
    }
    ctx.fillStyle = pal.exposed;
    ctx.beginPath();
    pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    // Deeper inner strip near the edge
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(halfW, 0);
    ctx.lineTo(halfW * 0.72, depth * 0.24);
    ctx.lineTo(-halfW * 0.7, depth * 0.28);
    ctx.closePath();
    ctx.fill();
    // Broken-edge highlight
    ctx.strokeStyle = pal.exposedLight;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[3][0], pts[3][1]);
    ctx.lineTo(pts[4][0], pts[4][1]);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();

    // Crack running inward from the chip
    const dir = [Math.PI / 2, Math.PI, -Math.PI / 2, 0][side] + (rng() - 0.5) * 0.5;
    crack(
      side === 0 ? pos : side === 2 ? pos : side === 1 ? size - depth * 0.6 : depth * 0.6,
      side === 0 ? depth * 0.6 : side === 2 ? size - depth * 0.6 : pos,
      dir,
      (26 + rng() * 34) * s,
      2.1 * s,
      0.9,
      false,
    );
  }

  // A couple of long edge-to-interior cracks for silhouette readability
  for (let i = 0; i < 2; i++) {
    const side = (rng() * 4) | 0;
    const pos = size * (0.2 + rng() * 0.6);
    const ang = side === 0 ? Math.PI / 2 : side === 2 ? -Math.PI / 2 : side === 1 ? Math.PI : 0;
    const sx = side === 0 || side === 2 ? pos : side === 1 ? size - 2 * s : 2 * s;
    const sy = side === 0 ? 2 * s : side === 2 ? size - 2 * s : pos;
    crack(sx, sy, ang + (rng() - 0.5) * 0.6, (38 + rng() * 40) * s, 2.2 * s, 0.9, true);
  }

  // Extra corner / edge scorch vignette
  const vig = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.3, size * 0.5, size * 0.5, size * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(12,10,8,0.26)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();
}

const NIGHT_GRADE = {
  concrete: '#b9c4dc',
  brick: '#b6b8d4',
  wood: '#c2bdd0',
  metal: '#b3c4de',
  steel: '#b0c3de',
};

/**
 * Subtle nighttime grade for block bases: a cool moonlit multiply wash plus
 * wrapped warm/cool bounce patches so surfaces stay readable without turning
 * pitch black. Glass draws its own night palette and skips this pass.
 */
function gradeNightBase(ctx, rng, size, type) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = NIGHT_GRADE[type] || '#b9c4dc';
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const tones = ['#6fa8ff', '#8fd8ff', '#ffb066', '#c98cff'];
  const ns = size / 256;
  for (let i = 0; i < 7; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (46 + rng() * 86) * ns;
    const tone = tones[(rng() * tones.length) | 0];
    const a = 0.05 + rng() * 0.045;
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
}

/** Returns crisp base + damaged textures for each block archetype. */
export function createBlockTextures() {
  const result = {};
  const size = 512;
  let seed = 1337;
  for (const type of Object.keys(BASE_DRAWERS)) {
    seed += 101;
    const rng = mulberry32(seed);
    const baseCanvas = makeCanvas(size);
    const bctx = baseCanvas.getContext('2d');
    BASE_DRAWERS[type](bctx, rng, size);
    if (type !== 'glass') gradeNightBase(bctx, mulberry32(seed + 31), size, type);

    const crackCanvas = makeCanvas(size);
    const cctx = crackCanvas.getContext('2d');
    cctx.drawImage(baseCanvas, 0, 0);
    const crng = mulberry32(seed + 77);
    drawDamage(cctx, crng, size, type);

    result[type] = {
      base: finishTexture(baseCanvas),
      cracked: finishTexture(crackCanvas),
    };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Ground + painted markings
// ---------------------------------------------------------------------------

export function createGroundTexture() {
  const size = 1024;
  const s = size / 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(9081);

  // Night asphalt: cool mid-dark binder with a subtle directional wash
  const baseG = ctx.createLinearGradient(0, 0, size, size);
  baseG.addColorStop(0, '#6b7380');
  baseG.addColorStop(0.5, '#636b77');
  baseG.addColorStop(1, '#5d6571');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, size, size);

  // Large tonal wear patches (wrapped for seamless tiling)
  const patchTones = ['#727a86', '#5e6672', '#6c7480', '#7a828e', '#58606c', '#646c78', '#808894', '#555d69'];
  for (let i = 0; i < 34; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (36 + rng() * 112) * s;
    const ry = (36 + rng() * 88) * s;
    const rot = rng() * Math.PI;
    const tone = patchTones[(rng() * patchTones.length) | 0];
    const a = 0.16 + rng() * 0.2;
    const r = Math.max(rx, ry);
    tiled(ctx, size, x, y, r, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, tone);
      g.addColorStop(0.6, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Oxidized / binder-rich mottling patches (subtle, wrapped)
  for (let i = 0; i < 22; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (20 + rng() * 54) * s;
    const dark = rng() > 0.5;
    const a = 0.07 + rng() * 0.08;
    tiled(ctx, size, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, dark ? '#3f4650' : '#7e8794');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Damp sheen patches catching distant streetlights (cool wet reflections)
  for (let i = 0; i < 14; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (22 + rng() * 54) * s;
    const ry = rx * (0.35 + rng() * 0.4);
    const rot = rng() * Math.PI;
    const a = 0.06 + rng() * 0.09;
    tiled(ctx, size, x, y, Math.max(rx, ry) + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, '#b6d4ec');
      g.addColorStop(0.55, 'rgba(130,160,190,0.5)');
      g.addColorStop(1, 'rgba(100,130,160,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Faint warm streetlight stain hints
  for (let i = 0; i < 8; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (30 + rng() * 58) * s;
    const a = 0.05 + rng() * 0.06;
    tiled(ctx, size, x, y, r, (px, py) => {
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, '#ffce8a');
      g.addColorStop(0.5, 'rgba(220,170,100,0.45)');
      g.addColorStop(1, 'rgba(180,140,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Coarse exposed aggregate stones with baked 3D highlight/shadow
  const stonePalette = ['#8b9199', '#9ba1a8', '#767c84', '#a9afb4', '#686f77', '#c2c6c8', '#847d74', '#b0a89a', '#6e747c', '#d0d2cf'];
  for (let i = 0; i < 980; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (0.9 + rng() * rng() * 3.6) * s;
    const ry = rx * (0.5 + rng() * 0.5);
    wrappedStone(ctx, rng, size, x, y, rx, ry, stonePalette, 0.5 + rng() * 0.35);
  }
  ctx.globalAlpha = 1;

  // Fine aggregate noise (two passes: pale quartz + dark basalt)
  const lightAgg = ['#e7ebee', '#d8dde2', '#cbd1d7', '#f1f2ee'];
  const darkAgg = ['#2d3239', '#3d434b', '#4a5058', '#353b42', '#20252b'];
  wrappedSpeckle(ctx, rng, size, 17000, lightAgg, 0.5 * s, 1.5 * s, 0.2);
  wrappedSpeckle(ctx, rng, size, 17000, darkAgg, 0.5 * s, 1.7 * s, 0.26);

  // Tar patches / crack sealant bleed blotches (wrapped)
  for (let i = 0; i < 5; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (10 + rng() * 26) * s;
    const ry = rx * (0.4 + rng() * 0.5);
    const rot = rng() * Math.PI;
    tiled(ctx, size, x, y, rx + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.2 + rng() * 0.1;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(20,22,26,0.82)');
      g.addColorStop(0.7, 'rgba(24,27,32,0.45)');
      g.addColorStop(1, 'rgba(24,27,32,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Patch repairs (darker fresh asphalt, jagged edges, raised lip + fresh aggregate)
  for (let i = 0; i < 3; i++) {
    const px = (60 + rng() * 230) * s;
    const py = (80 + rng() * 260) * s;
    const pw = (54 + rng() * 74) * s;
    const ph = (38 + rng() * 62) * s;
    const pts = [];
    const n = 16;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = 0.74 + rng() * 0.42;
      pts.push([px + pw * 0.5 + Math.cos(a) * pw * 0.5 * rr, py + ph * 0.5 + Math.sin(a) * ph * 0.5 * rr]);
    }
    const innerSpecks = [];
    for (let k = 0; k < 80; k++) innerSpecks.push([px + rng() * pw, py + rng() * ph, (0.6 + rng() * 1.8) * s, rng() > 0.45]);
    wrapTiles(ctx, size, () => {
      // Raised lip highlight on the top-left edge, shadow bottom-right
      ctx.save();
      ctx.translate(1.8 * s, 2.2 * s);
      ctx.fillStyle = 'rgba(16,18,22,0.32)';
      ctx.beginPath();
      pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(42,46,54,0.36)';
      ctx.beginPath();
      pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (const [ax, ay, aw, light] of innerSpecks) {
        ctx.globalAlpha = 0.16 + rng() * 0.2;
        ctx.fillStyle = light ? '#aab0b8' : '#20242a';
        ctx.fillRect(ax, ay, aw, aw);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(26,30,36,0.44)';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(176,186,198,0.22)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0 - 0.8 * s, y0 - 0.8 * s) : ctx.lineTo(x0 - 0.8 * s, y0 - 0.8 * s)));
      ctx.closePath();
      ctx.stroke();
    });
  }

  // Expansion joints at tile edges (wrap naturally under RepeatWrapping)
  ctx.fillStyle = 'rgba(40,44,50,0.62)';
  ctx.fillRect(0, 0, 3.5 * s, size);
  ctx.fillRect(0, 0, size, 3.5 * s);
  ctx.fillStyle = 'rgba(12,14,18,0.45)';
  ctx.fillRect(3.5 * s, 0, 2 * s, size);
  ctx.fillRect(0, 3.5 * s, size, 2 * s);
  ctx.fillStyle = 'rgba(238,241,244,0.24)';
  ctx.fillRect(5.5 * s, 0, 1.6 * s, size);
  ctx.fillRect(0, 5.5 * s, size, 1.6 * s);
  // Joint grit / chipped bitumen along seams (wrapped)
  wrappedSpeckle(ctx, rng, size, 700, ['#2a2f36', '#7f8894', '#b8bec6'], 0.5 * s, 1.5 * s, 0.3);

  // Hairline cracks (wrapped)
  for (let c = 0; c < 7; c++) {
    wrappedCrack(ctx, rng, size, rng() * size, rng() * size, rng() * Math.PI * 2, (90 + rng() * 170) * s, {
      width: (1 + rng() * 1.1) * s,
      dark: 'rgba(24,28,34,0.62)',
      light: 'rgba(250,252,254,0.14)',
      branch: 0.5,
    });
  }
  // Alligator cracking cluster (fine polygon mesh, wrapped)
  {
    const cx = 360 * s;
    const cy = 230 * s;
    const cellsPts = [];
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2;
      const rr = rng() * 46 * s;
      cellsPts.push([cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr]);
    }
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = 'rgba(24,28,34,0.48)';
      ctx.lineWidth = 1.1 * s;
      for (let i = 0; i < cellsPts.length; i++) {
        for (let j = i + 1; j < cellsPts.length; j++) {
          if ((i + j) % 3 !== 0) continue;
          ctx.beginPath();
          ctx.moveTo(cellsPts[i][0], cellsPts[i][1]);
          const mx = (cellsPts[i][0] + cellsPts[j][0]) * 0.5 + (rng() - 0.5) * 6 * s;
          const my = (cellsPts[i][1] + cellsPts[j][1]) * 0.5 + (rng() - 0.5) * 6 * s;
          ctx.quadraticCurveTo(mx, my, cellsPts[j][0], cellsPts[j][1]);
          ctx.stroke();
        }
      }
    });
  }

  // Tar-sealed cracks (wider, glossy dark with a raised centre highlight)
  for (let c = 0; c < 3; c++) {
    let x = (60 + rng() * (512 - 120)) * s;
    let y = (60 + rng() * (512 - 120)) * s;
    let a = rng() * Math.PI * 2;
    const pts = [[x, y]];
    for (let i = 0; i < 15; i++) {
      a += (rng() - 0.5) * 0.8;
      x += Math.cos(a) * (14 + rng() * 18) * s;
      y += Math.sin(a) * (14 + rng() * 18) * s;
      pts.push([x, y]);
    }
    const lw = (3.2 + rng() * 1.8) * s;
    const sealAlpha = 0.5 + rng() * 0.12;
    wrapTiles(ctx, size, () => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(16,18,22,${sealAlpha})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(108,116,126,0.42)';
      ctx.lineWidth = lw * 0.28;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py - 0.9 * s) : ctx.lineTo(px, py - 0.9 * s)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = lw * 0.16;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py + 1.1 * s) : ctx.lineTo(px, py + 1.1 * s)));
      ctx.stroke();
    });
  }

  // Oil stains: dark sump blotches with a faint iridescent sheen ring
  for (let i = 0; i < 8; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (14 + rng() * 40) * s;
    const ry = rx * (0.55 + rng() * 0.45);
    const rot = rng() * Math.PI;
    const a = 0.16 + rng() * 0.14;
    tiled(ctx, size, x, y, Math.max(rx, ry) + 4, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(16,19,24,1)');
      g.addColorStop(0.55, 'rgba(22,25,31,0.6)');
      g.addColorStop(0.85, 'rgba(30,34,40,0.24)');
      g.addColorStop(1, 'rgba(34,38,44,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // rainbow oil sheen crescent
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = '#6fb8d8';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, Math.PI * 1.08, Math.PI * 1.6);
      ctx.stroke();
      ctx.strokeStyle = '#b58be0';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.6, ry * 0.6, 0, Math.PI * 0.15, Math.PI * 0.55);
      ctx.stroke();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Faint tyre scuffs: lane tracks with tread lugs (wrapped)
  const trackCenters = [[110, 148], [356, 396]];
  for (const pair of trackCenters) {
    for (const cx of pair) {
      const x = cx * s;
      const alpha = 0.055 + rng() * 0.04;
      const w = (11 + rng() * 6) * s;
      wrapTiles(ctx, size, () => {
        const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
        g.addColorStop(0, 'rgba(26,29,34,0)');
        g.addColorStop(0.35, `rgba(26,29,34,${alpha})`);
        g.addColorStop(0.65, `rgba(26,29,34,${alpha})`);
        g.addColorStop(1, 'rgba(26,29,34,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - w, 0, w * 2, size);
        // tread lugs: short horizontal bars with staggered offsets
        ctx.fillStyle = `rgba(18,21,26,${alpha * 1.6})`;
        for (let ly = 0; ly < size; ly += 11 * s) {
          const lx = x + Math.sin(ly / (38 * s)) * 4 * s;
          ctx.fillRect(lx - w * 0.62, ly, w * 0.55, 3.4 * s);
          ctx.fillRect(lx + w * 0.08, ly + 3 * s, w * 0.55, 3.4 * s);
        }
        // faint sheen down the centre of the track
        const sg = ctx.createLinearGradient(x - w * 0.5, 0, x + w * 0.5, 0);
        sg.addColorStop(0, 'rgba(170,200,225,0)');
        sg.addColorStop(0.5, 'rgba(170,200,225,0.05)');
        sg.addColorStop(1, 'rgba(170,200,225,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x - w * 0.5, 0, w, size);
      });
    }
  }
  // Additional curved rubber scuff arcs
  for (let i = 0; i < 5; i++) {
    const x = (60 + rng() * 400) * s;
    const y = (60 + rng() * 400) * s;
    const len = (120 + rng() * 110) * s;
    const curve = (rng() - 0.5) * 70 * s;
    const lw = (8 + rng() * 12) * s;
    const alpha = 0.05 + rng() * 0.05;
    const endY = y + (rng() - 0.5) * 0.01;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = `rgba(20,23,28,${alpha})`;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + curve, x + len, endY);
      ctx.stroke();
    });
  }

  // Faded, chipped lane-paint remnants. Paint is drawn as a coherent stripe
  // and then eroded with asphalt-toned chips so it reads as worn lane paint.
  const wornPaint = (x, y, w, h, color, baseAlpha, horizontal = false) => {
    const radius = Math.min(w, h) * 0.36;
    const chips = [];
    const chipCount = Math.round((w * h) / (55 * s * s)) * 4 + 36;
    for (let i = 0; i < chipCount; i++) {
      chips.push([
        x - 2 * s + rng() * (w + 4 * s),
        y - 2 * s + rng() * (h + 4 * s),
        (2 + rng() * (horizontal ? 9 : 5)) * s,
        (2 + rng() * (horizontal ? 3.5 : 8)) * s,
        0.35 + rng() * 0.5,
        rng() > 0.5 ? 'ha' : 'hb',
      ]);
    }
    // Faded wear bands across the stripe
    const scuffs = [];
    for (let i = 0; i < 9; i++) {
      scuffs.push([
        x + rng() * w,
        y + rng() * h,
        (horizontal ? 3 + rng() * 4 : 4 + rng() * 10) * s,
        (horizontal ? 5 + rng() * 8 : 3 + rng() * 4) * s,
        0.18 + rng() * 0.22,
      ]);
    }
    // Crazed paint crackle lines
    const craze = [];
    for (let i = 0; i < 7; i++) {
      const vertical = horizontal ? rng() > 0.7 : rng() > 0.3;
      craze.push([
        x + rng() * w,
        y + rng() * h,
        vertical ? (rng() - 0.5) * 0.5 : Math.PI * 0.5 + (rng() - 0.5) * 0.5,
        (horizontal ? Math.min(w, 18 * s) : Math.min(h, 24 * s)) * (0.4 + rng() * 0.6),
      ]);
    }
    wrapTiles(ctx, size, () => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = baseAlpha;
      roundRect(ctx, x, y, w, h, radius);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Scuffed/faded patches
      for (const [sx, sy, sw, sh, sa] of scuffs) {
        ctx.globalAlpha = sa;
        ctx.fillStyle = '#666e7a';
        ctx.fillRect(sx, sy, sw, sh);
      }
      // Chipped-away paint showing asphalt
      const palettes = { ha: '#606874', hb: '#747c88' };
      for (const [cx, cy, cw, ch, ca, kind] of chips) {
        ctx.globalAlpha = ca;
        ctx.fillStyle = palettes[kind];
        ctx.fillRect(cx, cy, cw, ch);
      }
      // Fine crackle lines in the paint film
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = '#565e6a';
      ctx.lineWidth = 0.8 * s;
      ctx.beginPath();
      for (const [cx, cy, ang, len] of craze) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      }
      ctx.stroke();
      // Subtle paint lip highlight along the top edge
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = '#f4f0e4';
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.moveTo(x + 3 * s, y + 1.5 * s);
      ctx.lineTo(x + w - 3 * s, y + 1.5 * s);
      ctx.stroke();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  };
  wornPaint(206 * s, 122 * s, 26 * s, 156 * s, '#e8e4d6', 0.42);
  wornPaint(330 * s, 274 * s, 96 * s, 24 * s, '#e8e4d6', 0.36, true);
  wornPaint(74 * s, 322 * s, 54 * s, 11 * s, '#e6c15a', 0.34, true);
  wornPaint(410 * s, 92 * s, 20 * s, 78 * s, '#e8e4d6', 0.28);
  wornPaint(90 * s, 430 * s, 40 * s, 9 * s, '#e6c15a', 0.24, true);

  // Standing puddles: irregular wet patches with soft sky reflection + ripples
  const drawPuddle = (x, y, rx, ry, rot, wob = 0) => {
    const pts = [];
    const n = 26;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = 1 + Math.sin(a * 3 + wob) * 0.11 + Math.sin(a * 5 + wob * 2.1) * 0.055;
      pts.push([Math.cos(a) * rx * rr, Math.sin(a) * ry * rr]);
    }
    const tracePath = () => {
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
    };
    tiled(ctx, size, x, y, rx * 1.15 + 3, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      // wet darkening halo
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.16);
      g.addColorStop(0, 'rgba(18,24,32,0.3)');
      g.addColorStop(0.8, 'rgba(18,24,32,0.2)');
      g.addColorStop(1, 'rgba(18,24,32,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.16, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // water body (soft cool sky reflection)
      g = ctx.createLinearGradient(-rx * 0.35, -ry, rx * 0.35, ry);
      g.addColorStop(0, 'rgba(138,170,196,0.38)');
      g.addColorStop(0.45, 'rgba(78,112,142,0.34)');
      g.addColorStop(1, 'rgba(26,44,62,0.4)');
      ctx.fillStyle = g;
      tracePath();
      ctx.fill();
      // subtle wet edge: light upper-left, dark lower-right
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(210,232,250,0.26)';
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      for (let k = 2; k <= 8; k++) {
        const [qx, qy] = pts[k];
        if (k === 2) ctx.moveTo(qx, qy);
        else ctx.lineTo(qx, qy);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(6,12,18,0.28)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      for (let k = 14; k <= 20; k++) {
        const [qx, qy] = pts[k % n];
        if (k === 14) ctx.moveTo(qx, qy);
        else ctx.lineTo(qx, qy);
      }
      ctx.stroke();
      // faint reflected warm / cyan smears
      ctx.strokeStyle = 'rgba(255,214,150,0.2)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.38, -ry * 0.16);
      ctx.quadraticCurveTo(0, -ry * 0.32, rx * 0.34, -ry * 0.1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150,230,255,0.18)';
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.28, ry * 0.2);
      ctx.quadraticCurveTo(rx * 0.05, ry * 0.1, rx * 0.32, ry * 0.24);
      ctx.stroke();
      // tiny ripple rings
      ctx.strokeStyle = 'rgba(230,246,255,0.16)';
      ctx.lineWidth = 0.8 * s;
      ctx.beginPath();
      ctx.ellipse(rx * 0.16, -ry * 0.06, rx * 0.2, ry * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  };
  drawPuddle(118 * s, 300 * s, 38 * s, 17 * s, 0.35, 0.4);
  drawPuddle(360 * s, 144 * s, 30 * s, 12 * s, -0.25, 1.7);
  drawPuddle(454 * s, 386 * s, 26 * s, 11 * s, 0.5, 2.9);
  drawPuddle(262 * s, 420 * s, 20 * s, 8.5 * s, -0.1, 4.2);

  // Moon-dew sparkle on aggregate + wet sheen flecks
  for (let i = 0; i < 640; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.22;
    ctx.fillStyle = rng() > 0.2 ? '#dbe8f8' : '#fff2d8';
    ctx.fillRect(rng() * size, rng() * size, (0.8 + rng() * 1.8) * s, (0.6 + rng() * 1.1) * s);
  }
  ctx.globalAlpha = 1;

  applySurfaceNoise(ctx, size, {
    seed: 19081,
    cells: 7,
    octaves: 4,
    coarse: 0.46,
    contrast: 1.2,
    grain: 0.15,
    grainSeed: 107,
  });

  return finishTexture(canvas, { repeat: true });
}

export function createZoneDecalTexture() {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Night-readable luminous paint palette (brighter, slightly cooler whites)
  const yellow = 'rgba(255,224,86,';
  const cream = 'rgba(250,246,236,';
  const orange = 'rgba(255,126,38,';
  const cyan = 'rgba(132,236,255,';
  const dark = 'rgba(8,10,14,';

  const plate = (x, y, w, h, r) => {
    ctx.fillStyle = `${dark}0.84)`;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = `${yellow}0.82)`;
    ctx.lineWidth = 3;
    ctx.stroke();
  };

  // Outer dashed ring with soft glow accent
  ctx.save();
  ctx.shadowColor = 'rgba(255,214,64,0.85)';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = `${yellow}0.96)`;
  ctx.lineWidth = 12;
  ctx.setLineDash([54, 26]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(cx, cy, 468, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer hairline + inner rings (cool cyan accent ring for night contrast)
  ctx.strokeStyle = `${cream}0.55)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 496, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `${yellow}0.62)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 428, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `${cyan}0.52)`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 300, 0, Math.PI * 2);
  ctx.stroke();

  // Degree tick marks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r1 = 406;
    const r2 = major ? 442 : 424;
    ctx.strokeStyle = major ? `${cream}0.68)` : `${cream}0.34)`;
    ctx.lineWidth = major ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // Cardinal hazard blocks (placed on the diagonals so labels stay clear)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 466, cy + Math.sin(a) * 466);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = `${dark}0.9)`;
    roundRect(ctx, -82, -23, 164, 46, 5);
    ctx.fill();
    ctx.strokeStyle = `${orange}0.9)`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = `${orange}0.95)`;
    ctx.fillRect(-72, -15, 144, 30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-72, -15, 144, 30);
    ctx.clip();
    ctx.fillStyle = `${dark}0.92)`;
    for (let k = -72; k < 72; k += 24) {
      ctx.beginPath();
      ctx.moveTo(k, 15);
      ctx.lineTo(k + 12, -15);
      ctx.lineTo(k + 24, -15);
      ctx.lineTo(k + 12, 15);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // Center target reticle (glow accent)
  ctx.save();
  ctx.shadowColor = 'rgba(255,214,64,0.8)';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = `${yellow}0.86)`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 168, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = `${cream}0.62)`;
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.arc(cx, cy, 116, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = `${cream}0.78)`;
  ctx.lineWidth = 6;
  ctx.lineCap = 'butt';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    ctx.lineTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
    ctx.stroke();
  }

  // Center diamond marker
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = `${yellow}0.95)`;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.fillStyle = `${dark}0.92)`;
  ctx.fillRect(-12, -12, 24, 24);
  ctx.restore();

  // Corner brackets
  const m = 42;
  const len = 112;
  const corners = [
    [m, m, 1, 1],
    [size - m, m, -1, 1],
    [m, size - m, 1, -1],
    [size - m, size - m, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.strokeStyle = `${cream}0.85)`;
    ctx.lineWidth = 12;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
    ctx.strokeStyle = `${yellow}0.45)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + sx * (len - 26), y + sy * 18);
    ctx.lineTo(x + sx * 18, y + sy * 18);
    ctx.lineTo(x + sx * 18, y + sy * (len - 26));
    ctx.stroke();
  }

  // Labels with dark backing plates for contrast
  plate(158, 44, 708, 92, 14);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 58px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  ctx.save();
  ctx.shadowColor = 'rgba(255,224,96,0.65)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = `${dark}0.88)`;
  ctx.fillText('DEMOLITION ZONE', cx + 3, 94);
  ctx.fillStyle = `${cream}0.99)`;
  ctx.fillText('DEMOLITION ZONE', cx, 90);
  ctx.restore();

  plate(248, size - 132, 528, 66, 12);
  ctx.font = '700 26px "SF Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = `${yellow}0.98)`;
  ctx.fillText('SITE 07  /  KEEP CLEAR', cx, size - 98);

  // --- Extra layered detail: inner data rings, chevrons, hazard pips ---
  const wrng = mulberry32(3307);
  ctx.save();
  // fine dotted data ring
  ctx.fillStyle = `${cream}0.34)`;
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rr = 340;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, i % 4 === 0 ? 3.4 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // dashed cyan arc segments ring
  ctx.strokeStyle = `${cyan}0.42)`;
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 26]);
  ctx.beginPath();
  ctx.arc(cx, cy, 372, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // directional chevrons orbiting between rings
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 318, cy + Math.sin(a) * 318);
    ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = `${cream}0.7)`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-13, -8);
    ctx.lineTo(0, 7);
    ctx.lineTo(13, -8);
    ctx.stroke();
    ctx.restore();
  }
  // small warning triangles at E/W/N/S just outside inner ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 254, cy + Math.sin(a) * 254);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = `${yellow}0.86)`;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(21, 15);
    ctx.lineTo(-21, 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `${dark}0.94)`;
    ctx.font = '900 25px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 5);
    ctx.restore();
  }
  // small side data labels
  const sideLabel = (x, y, rot, text) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `${dark}0.8)`;
    roundRect(ctx, -108, -18, 216, 36, 6);
    ctx.fill();
    ctx.strokeStyle = `${cyan}0.45)`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = `${cyan}0.92)`;
    ctx.font = '700 18px "SF Mono", Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 1);
    ctx.restore();
  };
  sideLabel(138, cy, -Math.PI / 2, 'SECTOR 07 // BLAST');
  sideLabel(size - 138, cy, Math.PI / 2, 'KEEP CLEAR // 21M');
  ctx.restore();

  // Paint scumbling / grime scuffs within the ink (source-atop so alpha remains)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26; i++) {
    const x = wrng() * size;
    const y = wrng() * size;
    const r = 40 + wrng() * 130;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = wrng() > 0.45;
    g.addColorStop(0, dark ? 'rgba(20,18,14,0.16)' : 'rgba(120,132,140,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i++) {
    ctx.globalAlpha = 0.06 + wrng() * 0.14;
    ctx.fillStyle = wrng() > 0.5 ? '#0c0d10' : '#d8d4c8';
    const sz = 1 + wrng() * 5;
    ctx.fillRect(wrng() * size, wrng() * size, sz * (1 + wrng() * 3), sz);
  }
  ctx.restore();

  // Worn/eroded paint flecks (erase tiny chips so the ground shows through)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2200; i++) {
    const x = wrng() * size;
    const y = wrng() * size;
    const w = 1 + wrng() * 4.5;
    const h = 1 + wrng() * 2.5;
    ctx.globalAlpha = 0.16 + wrng() * 0.5;
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
  }
  // larger scraped/worn patches along the outer ring
  for (let i = 0; i < 26; i++) {
    const a = wrng() * Math.PI * 2;
    const rr = 120 + wrng() * 380;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    ctx.globalAlpha = 0.2 + wrng() * 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + wrng() * 15, 2 + wrng() * 6, wrng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return finishTexture(canvas);
}

/** 512 x 96 staging banner: hazard stripes + legible stencil text. */
export function createSpawnStripTexture() {
  const w = 512;
  const h = 96;
  const canvas = makeCanvas(512);
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(6067);
  ctx.clearRect(0, 0, w, h);

  // Side hazard stripes
  const stripePanel = (x0, x1) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, x1 - x0, h);
    ctx.clip();
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#15181d');
    bg.addColorStop(0.45, '#0d0f13');
    bg.addColorStop(1, '#07090c');
    ctx.fillStyle = bg;
    ctx.fillRect(x0, 0, x1 - x0, h);
    ctx.fillStyle = 'rgba(255,210,66,0.98)';
    const period = 48;
    for (let x = x0 - h - period; x < x1 + h + period; x += period) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 23, h);
      ctx.lineTo(x + 23 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
    // Paint shading: top sheen, bottom dirt, brushed streaks
    const sheen = ctx.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, 'rgba(255,246,214,0.22)');
    sheen.addColorStop(0.35, 'rgba(255,246,214,0.02)');
    sheen.addColorStop(0.7, 'rgba(0,0,0,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x0, 0, x1 - x0, h);
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = 0.04 + rng() * 0.08;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect(x0 + rng() * (x1 - x0), rng() * h, 8 + rng() * 22, 0.8 + rng() * 1.2);
    }
    // light wear / scuffing + paint chips
    for (let i = 0; i < 44; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.16;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#17191c';
      ctx.fillRect(x0 + rng() * (x1 - x0), rng() * h, 2 + rng() * 9, 1 + rng() * 2.5);
    }
    for (let i = 0; i < 16; i++) {
      ctx.globalAlpha = 0.24 + rng() * 0.3;
      ctx.fillStyle = '#1b1d1f';
      ctx.beginPath();
      ctx.ellipse(x0 + rng() * (x1 - x0), rng() * h, 1 + rng() * 2.6, 0.8 + rng() * 1.4, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // panel edge lines + corner rivets
    ctx.fillStyle = 'rgba(246,239,226,0.6)';
    ctx.fillRect(x0 === 0 ? x1 - 3 : x0, 0, 3, h);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x0 === 0 ? x1 : x0 - 2, 0, 2, h);
    for (const ry of [8, h - 8]) {
      const rx = (x0 + x1) / 2;
      ctx.fillStyle = 'rgba(10,12,14,0.7)';
      ctx.beginPath();
      ctx.arc(rx + 0.8, ry + 0.9, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b8bcc0';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(rx - 0.6, ry - 0.6, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  stripePanel(0, 90);
  stripePanel(422, w);

  // Center plate with luminous edge for night readability
  ctx.save();
  ctx.shadowColor = 'rgba(255,204,70,0.75)';
  ctx.shadowBlur = 10;
  const plateG = ctx.createLinearGradient(0, 12, 0, 84);
  plateG.addColorStop(0, 'rgba(26,30,38,0.96)');
  plateG.addColorStop(0.22, 'rgba(12,15,21,0.94)');
  plateG.addColorStop(0.78, 'rgba(8,10,14,0.94)');
  plateG.addColorStop(1, 'rgba(22,24,30,0.96)');
  ctx.fillStyle = plateG;
  roundRect(ctx, 88, 12, 336, 72, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,86,0.95)';
  ctx.lineWidth = 3;
  roundRect(ctx, 88, 12, 336, 72, 10);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,235,255,0.4)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 94, 18, 324, 60, 7);
  ctx.stroke();

  // Brushed plate grain + faint top sheen (clipped to the plate)
  ctx.save();
  roundRect(ctx, 88, 12, 336, 72, 10);
  ctx.clip();
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.04 + rng() * 0.07;
    ctx.fillStyle = rng() > 0.5 ? '#dce8f2' : '#000000';
    ctx.fillRect(90 + rng() * 330, 14 + rng() * 68, 10 + rng() * 34, 0.8 + rng() * 1.4);
  }
  const topGlint = ctx.createLinearGradient(0, 12, 0, 44);
  topGlint.addColorStop(0, 'rgba(200,228,255,0.2)');
  topGlint.addColorStop(1, 'rgba(200,228,255,0)');
  ctx.fillStyle = topGlint;
  ctx.fillRect(88, 12, 336, 34);
  // corner bolts on the plate
  for (const [bx, by] of [[100, 24], [w - 100, 24], [100, h - 24], [w - 100, h - 24]]) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.beginPath();
    ctx.arc(bx + 0.7, by + 0.8, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#98a2ab';
    ctx.beginPath();
    ctx.arc(bx, by, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(bx - 0.5, by - 0.5, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Legible staging text, fitted to the plate width
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 27px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.fillText('STAGING AREA · 07', w / 2 + 2, h / 2 + 3, 304);
  ctx.save();
  ctx.shadowColor = 'rgba(255,240,196,0.55)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(252,248,238,1)';
  ctx.fillText('STAGING AREA · 07', w / 2, h / 2 + 1, 304);
  ctx.restore();

  // Small secondary stencil line + end caps on the plate
  ctx.font = '700 8px "SF Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = 'rgba(150,235,255,0.58)';
  ctx.fillText('HARBOR DISTRICT // KEEP CLEAR', w / 2, 27, 250);
  ctx.fillStyle = 'rgba(255,208,72,0.95)';
  ctx.fillRect(104, 29, 3, 38);
  ctx.fillRect(w - 107, 29, 3, 38);

  // Subtle worn-paint flecks over the whole banner (erase small chips)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.3;
    ctx.fillStyle = '#000';
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 2);
  }
  ctx.restore();

  return finishTexture(canvas);
}

export function createGlowTexture() {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.07, 'rgba(255,254,248,0.99)');
  g.addColorStop(0.14, 'rgba(255,248,230,0.94)');
  g.addColorStop(0.24, 'rgba(255,240,214,0.82)');
  g.addColorStop(0.34, 'rgba(255,232,198,0.64)');
  g.addColorStop(0.44, 'rgba(255,222,180,0.46)');
  g.addColorStop(0.55, 'rgba(255,208,158,0.3)');
  g.addColorStop(0.66, 'rgba(255,190,128,0.17)');
  g.addColorStop(0.76, 'rgba(255,178,108,0.09)');
  g.addColorStop(0.85, 'rgba(255,168,96,0.045)');
  g.addColorStop(0.93, 'rgba(255,162,82,0.014)');
  g.addColorStop(1.0, 'rgba(255,160,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finishTexture(canvas);
}

/** Nighttime window facades for the distant skyline (4 variants, seamless). */
export function createWindowTextures() {
  const variants = [];
  const size = 512;
  const rng = mulberry32(77123);

  // Every variant is a dark blue/purple facade with its own lit ratio and
  // window palette, so the skyline reads as a living city at night.
  const specs = [
    {
      // Mostly-dark residential block with a few warm windows
      wall: '#1d2336', wallShade: '#151a2a', spandrel: '#242b40',
      frame: '#30384e', frameLight: '#4f5a74', trim: '#6e7994',
      glassTones: ['#0d1726', '#122036', '#0a1320', '#16273d', '#101b2d'],
      litColors: ['#ffd27a', '#ffb44e', '#ffe0a0', '#f6c46a'],
      litRatio: 0.2, neon: 0, balcony: true, ac: true, blinds: 0.5, panes: 'cross',
      win: { mx: 11, my: 10, w: 42, h: 40 },
    },
    {
      // Balanced cool/warm block, lively but not overpowering
      wall: '#1a2434', wallShade: '#121a28', spandrel: '#202c3f',
      frame: '#2c384c', frameLight: '#51627a', trim: '#7a8ca4',
      glassTones: ['#0c1a2a', '#112438', '#0a1624', '#162c42', '#0f1f31'],
      litColors: ['#ffd27a', '#ffbf5e', '#9fe8ff', '#e8f4ff', '#ffdca0', '#7ce6ff'],
      litRatio: 0.36, neon: 0.035, balcony: false, ac: false, blinds: 0.35, panes: 'v',
      win: { mx: 5, my: 7, w: 54, h: 46 },
    },
    {
      // Dark purple block with balconies + occasional pink/teal neon trim
      wall: '#241f33', wallShade: '#1a1526', spandrel: '#2c2540',
      frame: '#3a3350', frameLight: '#5f567c', trim: '#847aa4',
      glassTones: ['#120f20', '#1a1630', '#0e0c1a', '#201b38', '#161228'],
      litColors: ['#ffd27a', '#ffe6b0', '#ff9ae0', '#8fffe0', '#ffb86a'],
      litRatio: 0.28, neon: 0.09, balcony: true, ac: false, blinds: 0.55, panes: 'cross',
      win: { mx: 13, my: 11, w: 38, h: 38 },
    },
    {
      // Brighter commercial block: cool/warm/neon panes + small signage
      wall: '#1c2036', wallShade: '#131729', spandrel: '#242a44',
      frame: '#333b58', frameLight: '#5a6688', trim: '#8894b4',
      glassTones: ['#0b1628', '#102038', '#091320', '#172c48', '#0e1c30'],
      litColors: ['#ffcf7a', '#9fe8ff', '#ff9ae0', '#8fffe0', '#fff1d0', '#ffb45e', '#c8b6ff'],
      litRatio: 0.44, neon: 0.12, balcony: false, ac: true, blinds: 0.45, panes: 'v',
      win: { mx: 8, my: 9, w: 48, h: 42 },
    },
  ];

  const NEON_COLORS = ['#ff5fd2', '#5fffe0', '#7fe8ff', '#ffb24a', '#b98cff', '#ff6f8a'];
  const cell = size / 8; // 64px bays / floors
  for (let v = 0; v < specs.length; v++) {
    const spec = specs[v];
    const canvas = makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const litWindows = [];
    const neonGlows = [];
    const vrng = mulberry32(77123 + v * 7919);

    // Flat dark wall base (seamless; tonal variation is wrapped below)
    ctx.fillStyle = spec.wall;
    ctx.fillRect(0, 0, size, size);

    // Wrapped soft wall shading / night weather patches
    const wallTones = [spec.wallShade, spec.spandrel, spec.wall, '#2c3550'];
    for (let i = 0; i < 12; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 50 + rng() * 120;
      const tone = wallTones[(rng() * wallTones.length) | 0];
      const a = 0.08 + rng() * 0.08;
      tiled(ctx, size, x, y, r, (px, py) => {
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, tone);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;

    // ---- Wall material detailing (brick courses / panel seams / pilasters) ----
    // Vertical pilaster seams at every bay boundary, wrapped naturally.
    for (let col = 0; col < 8; col++) {
      const px = col * cell + 0.5;
      ctx.fillStyle = 'rgba(2,4,10,0.42)';
      ctx.fillRect(px, 0, 1.4, size);
      ctx.fillStyle = 'rgba(170,200,255,0.09)';
      ctx.fillRect(px + 1.4, 0, 1.2, size);
    }
    // Masonry courses on residential / purple buildings, panel joints on commercial.
    if (v === 0 || v === 2) {
      for (let y = 5; y < size; y += 11) {
        const off = ((y / 11) | 0) % 2 === 0 ? 0 : 16;
        ctx.fillStyle = 'rgba(4,6,14,0.24)';
        ctx.fillRect(0, y, size, 1.1);
        ctx.fillStyle = 'rgba(170,200,255,0.05)';
        ctx.fillRect(0, y + 1.1, size, 0.8);
        ctx.fillStyle = 'rgba(4,6,14,0.18)';
        for (let x = off; x < size; x += 32) ctx.fillRect(x, y - 9, 1, 10);
      }
    } else {
      for (let y = 16; y < size; y += 64) {
        ctx.fillStyle = 'rgba(2,4,10,0.34)';
        ctx.fillRect(0, y - 1, size, 1.6);
        ctx.fillStyle = 'rgba(170,200,255,0.1)';
        ctx.fillRect(0, y + 0.6, size, 1.1);
      }
    }
    // Wrapped weather stains and grime runs down the facade
    const wallStain = (sx, sy, len, w, color) => {
      for (const ox of [-size, 0, size]) {
        if (sx + ox + w < 0 || sx + ox > size) continue;
        const g = ctx.createLinearGradient(0, sy, 0, sy + len);
        g.addColorStop(0, color);
        g.addColorStop(0.5, color.replace(/[\d.]+\)$/, '0.55)'));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(sx + ox, sy, w, len);
      }
    };
    for (let i = 0; i < 46; i++) {
      const sx = vrng() * size;
      const sy = vrng() * size * 0.8;
      const len = 18 + vrng() * 90;
      const w = 0.8 + vrng() * 3.4;
      const dark = vrng() > 0.28;
      wallStain(sx, sy, len, w, dark ? 'rgba(3,5,12,0.3)' : 'rgba(150,180,220,0.12)');
    }
    // Drain pipes with brackets and rust/grime
    const pipeCols = v === 1 ? [6, 3] : v === 3 ? [5, 1] : [2];
    for (const pc of pipeCols) {
      const px = pc * cell + 6;
      const pipeG = ctx.createLinearGradient(px - 3, 0, px + 3, 0);
      pipeG.addColorStop(0, 'rgba(4,6,12,0.6)');
      pipeG.addColorStop(0.35, spec.frameLight);
      pipeG.addColorStop(0.65, spec.frame);
      pipeG.addColorStop(1, 'rgba(4,6,12,0.65)');
      ctx.fillStyle = pipeG;
      ctx.fillRect(px - 2.4, 0, 4.8, size);
      ctx.fillStyle = 'rgba(190,220,255,0.28)';
      ctx.fillRect(px - 1.6, 0, 1, size);
      for (let y = 16; y < size; y += 64) {
        ctx.fillStyle = 'rgba(6,8,14,0.72)';
        ctx.fillRect(px - 4, y, 8, 3);
        ctx.fillStyle = 'rgba(160,190,230,0.3)';
        ctx.fillRect(px - 4, y, 8, 0.9);
        const rg = ctx.createLinearGradient(0, y + 3, 0, y + 22);
        rg.addColorStop(0, 'rgba(126,74,40,0.32)');
        rg.addColorStop(1, 'rgba(126,74,40,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(px - 2, y + 3, 4, 19);
      }
    }
    // Sagging utility cables across the facade
    ctx.save();
    ctx.strokeStyle = 'rgba(3,5,10,0.8)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < (v === 0 || v === 2 ? 3 : 2); i++) {
      const cy = 5 + vrng() * (size - 10);
      const sag = 2 + vrng() * 5;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.quadraticCurveTo(size * 0.5, cy + sag * 2, size, cy + sag * 0.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,150,190,0.16)';
      ctx.beginPath();
      ctx.moveTo(0, cy - 0.8);
      ctx.quadraticCurveTo(size * 0.5, cy + sag * 2 - 0.8, size, cy + sag * 0.2 - 0.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(3,5,10,0.8)';
    }
    ctx.restore();

    // Per-bay / per-floor facades
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const x0 = col * cell;
        const y0 = row * cell;
        const { mx, my, w, h } = spec.win;
        const wx = x0 + mx;
        const wy = y0 + my;
        const ww = w;
        const wh = h;

        // Slight per-bay wall tone variation + occasional louvered wall vent
        ctx.fillStyle = rng() > 0.5 ? 'rgba(160,190,255,0.045)' : 'rgba(4,6,14,0.14)';
        ctx.fillRect(x0, y0, cell, cell);
        if (vrng() < 0.16) {
          const vx = x0 + 5;
          const vy = y0 + 56;
          ctx.fillStyle = 'rgba(4,6,12,0.55)';
          ctx.fillRect(vx - 1, vy - 1, 12, 7);
          ctx.fillStyle = spec.frameLight;
          ctx.fillRect(vx, vy, 10, 5);
          ctx.fillStyle = 'rgba(6,8,16,0.72)';
          for (let l = 0; l < 3; l++) ctx.fillRect(vx + 1, vy + 1 + l * 1.4, 8, 0.7);
        }

        // Spandrel band + ledge at the bottom of each floor
        ctx.fillStyle = spec.spandrel;
        ctx.fillRect(x0, y0 + 54, cell, 10);
        ctx.fillStyle = 'rgba(170,200,255,0.22)';
        ctx.fillRect(x0, y0 + 54, cell, 2);
        ctx.fillStyle = 'rgba(4,6,12,0.5)';
        ctx.fillRect(x0, y0 + 62, cell, 2);
        ctx.fillStyle = 'rgba(4,6,12,0.4)';
        ctx.fillRect(x0, y0, cell, 2);

        // Recessed frame around the window with cast shadow + bevel
        ctx.fillStyle = 'rgba(2,3,8,0.42)';
        ctx.fillRect(wx - 6, wy - 6, ww + 12, 2);
        ctx.fillRect(wx - 6, wy - 6, 2, wh + 12);
        ctx.fillStyle = spec.frame;
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        ctx.fillStyle = spec.frameLight;
        ctx.fillRect(wx - 4, wy - 4, ww + 8, 2);
        ctx.fillRect(wx - 4, wy - 4, 2, wh + 8);
        ctx.fillStyle = 'rgba(2,4,10,0.55)';
        ctx.fillRect(wx + ww + 2.4, wy - 4, 1.6, wh + 8);
        ctx.fillRect(wx - 2, wy + wh + 3, ww + 4, 2);
        // frame grime / rust at the lower corners
        ctx.fillStyle = 'rgba(120,74,42,0.2)';
        ctx.fillRect(wx - 4, wy + wh + 1, 5, 3);
        ctx.fillRect(wx + ww - 1, wy + wh + 1, 5, 3);

        // Glass: lit windows glow warm/cool/neon, unlit panes stay deep blue
        const tone = spec.glassTones[(rng() * spec.glassTones.length) | 0];
        const lit = rng() < spec.litRatio * (row % 3 === 0 ? 1.35 : 0.82);
        const shaded = rng() < 0.3;
        const litColor = lit ? spec.litColors[(rng() * spec.litColors.length) | 0] : null;
        ctx.save();
        ctx.beginPath();
        ctx.rect(wx, wy, ww, wh);
        ctx.clip();

        const gg = ctx.createLinearGradient(wx, wy, wx + ww * 0.3, wy + wh);
        if (lit) {
          gg.addColorStop(0, '#fff4d6');
          gg.addColorStop(0.34, litColor);
          gg.addColorStop(1, tone);
        } else if (shaded) {
          gg.addColorStop(0, tone);
          gg.addColorStop(1, '#050a14');
        } else {
          gg.addColorStop(0, tone);
          gg.addColorStop(0.55, '#0a1524');
          gg.addColorStop(1, '#060c16');
        }
        ctx.fillStyle = gg;
        ctx.fillRect(wx, wy, ww, wh);

        // Cool moonlit sky reflection glint on dark panes
        if (!lit && rng() > 0.42) {
          ctx.fillStyle = `rgba(150,205,255,${0.07 + rng() * 0.09})`;
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.78);
          ctx.lineTo(wx + ww * 0.62, wy);
          ctx.lineTo(wx + ww * 0.86, wy);
          ctx.lineTo(wx + ww * 0.24, wy + wh * 0.78);
          ctx.closePath();
          ctx.fill();
        }
        if (!lit && rng() > 0.68) {
          ctx.fillStyle = 'rgba(180,220,255,0.09)';
          ctx.beginPath();
          ctx.ellipse(wx + ww * (0.25 + rng() * 0.5), wy + wh * 0.2, ww * 0.4, wh * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Interior depth shadow
        const ig = ctx.createLinearGradient(0, wy, 0, wy + wh);
        ig.addColorStop(0, 'rgba(4,8,16,0.4)');
        ig.addColorStop(0.35, 'rgba(4,8,16,0)');
        ig.addColorStop(0.75, 'rgba(4,8,16,0)');
        ig.addColorStop(1, 'rgba(4,8,16,0.48)');
        ctx.fillStyle = ig;
        ctx.fillRect(wx, wy, ww, wh);

        // Window treatment: blinds or side curtains
        const hasBlinds = rng() < spec.blinds;
        if (hasBlinds) {
          const cover = 0.22 + rng() * 0.68;
          const bh = wh * cover;
          ctx.fillStyle = lit
            ? rng() > 0.5 ? 'rgba(255,236,196,0.42)' : 'rgba(240,206,150,0.36)'
            : rng() > 0.5 ? 'rgba(92,106,128,0.44)' : 'rgba(66,78,96,0.44)';
          ctx.fillRect(wx, wy, ww, bh);
          ctx.strokeStyle = lit ? 'rgba(96,66,30,0.3)' : 'rgba(10,16,26,0.54)';
          ctx.lineWidth = 1;
          for (let sy = wy + 3; sy < wy + bh; sy += 3.4) {
            ctx.beginPath();
            ctx.moveTo(wx, sy);
            ctx.lineTo(wx + ww, sy);
            ctx.stroke();
          }
          // slat highlight + bottom rail + pull cord
          ctx.fillStyle = lit ? 'rgba(255,248,226,0.22)' : 'rgba(170,198,230,0.14)';
          for (let sy = wy + 2.4; sy < wy + bh; sy += 3.4) {
            ctx.fillRect(wx, sy, ww, 0.7);
          }
          ctx.fillStyle = 'rgba(8,12,20,0.58)';
          ctx.fillRect(wx, wy + bh - 1.4, ww, 1.8);
          ctx.strokeStyle = lit ? 'rgba(120,92,54,0.5)' : 'rgba(100,116,140,0.4)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(wx + ww * 0.72, wy);
          ctx.lineTo(wx + ww * 0.72, wy + Math.min(bh + 5, wh - 2));
          ctx.stroke();
        } else if (rng() < 0.52) {
          // Side curtain with soft vertical folds
          const side = rng() > 0.5 ? 0 : 1;
          const cw = ww * (0.16 + rng() * 0.18);
          const cx0 = side === 0 ? wx : wx + ww - cw;
          const cg = ctx.createLinearGradient(cx0, 0, cx0 + cw, 0);
          if (lit) {
            cg.addColorStop(0, 'rgba(255,226,176,0.44)');
            cg.addColorStop(0.5, 'rgba(214,160,98,0.32)');
            cg.addColorStop(1, 'rgba(255,226,176,0.42)');
          } else {
            cg.addColorStop(0, 'rgba(84,100,128,0.44)');
            cg.addColorStop(0.5, 'rgba(42,54,76,0.36)');
            cg.addColorStop(1, 'rgba(70,86,112,0.42)');
          }
          ctx.fillStyle = cg;
          ctx.fillRect(cx0, wy, cw, wh);
          for (let f = 0; f < 4; f++) {
            const fx = cx0 + (f + 0.5) * (cw / 4);
            ctx.strokeStyle = lit ? 'rgba(90,58,24,0.34)' : 'rgba(8,14,24,0.48)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(fx, wy);
            ctx.bezierCurveTo(fx + 1.4, wy + wh * 0.35, fx - 1.4, wy + wh * 0.7, fx, wy + wh);
            ctx.stroke();
          }
        }

        // Lit interior: ceiling bar(s), warm spill and occasional fixtures
        if (lit) {
          ctx.fillStyle = 'rgba(255,250,232,0.76)';
          ctx.fillRect(wx + ww * (0.14 + rng() * 0.16), wy + 3.4, ww * (0.36 + rng() * 0.3), 2.4);
          if (rng() < 0.36) {
            ctx.fillStyle = 'rgba(255,248,224,0.5)';
            ctx.fillRect(wx + ww * (0.1 + rng() * 0.2), wy + wh * 0.42, ww * 0.26, 1.6);
          }
          const lg = ctx.createLinearGradient(0, wy, 0, wy + wh);
          lg.addColorStop(0, 'rgba(255,246,218,0.36)');
          lg.addColorStop(0.55, 'rgba(255,226,172,0.08)');
          lg.addColorStop(1, 'rgba(255,206,140,0.02)');
          ctx.fillStyle = lg;
          ctx.fillRect(wx, wy, ww, wh);
          if (rng() < 0.48) {
            ctx.fillStyle = 'rgba(70,44,20,0.34)';
            ctx.fillRect(wx + ww * (0.14 + rng() * 0.36), wy + wh * (0.5 + rng() * 0.12), ww * 0.18, wh * 0.24);
          }
          // interior wall shelf / picture frame hint
          if (rng() < 0.36) {
            ctx.fillStyle = 'rgba(58,36,18,0.34)';
            ctx.fillRect(wx + ww * (0.55 + rng() * 0.12), wy + wh * 0.24, ww * 0.16, 1.4);
            ctx.fillRect(wx + ww * (0.58 + rng() * 0.08), wy + wh * 0.14, ww * 0.1, wh * 0.1);
          }
        }

        // Glowing television / monitor inside some rooms (lit and unlit)
        if (rng() < 0.32) {
          const tx = wx + ww * (0.18 + rng() * 0.46);
          const ty = wy + wh * (0.26 + rng() * 0.26);
          const tw = ww * (0.2 + rng() * 0.16);
          const th = wh * (0.14 + rng() * 0.1);
          const tvCol = rng() > 0.5 ? 'rgba(150,220,255,0.46)' : 'rgba(255,150,220,0.38)';
          ctx.fillStyle = tvCol;
          ctx.fillRect(tx, ty, tw, th);
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.fillRect(tx + 0.8, ty + 0.8, tw * 0.58, th * 0.42);
        }

        // Occasional interior silhouette (desk / figure)
        if (rng() < (lit ? 0.34 : 0.14)) {
          ctx.fillStyle = lit ? 'rgba(24,18,16,0.46)' : 'rgba(4,8,14,0.4)';
          const bx = wx + ww * (0.15 + rng() * 0.4);
          ctx.fillRect(bx, wy + wh * (0.58 + rng() * 0.16), ww * (0.2 + rng() * 0.25), wh * 0.34);
        }

        // Glazing bars with a metal catch-light
        if (spec.panes === 'cross' || rng() > 0.45) {
          ctx.fillStyle = 'rgba(8,12,20,0.8)';
          ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
          ctx.fillStyle = 'rgba(170,205,240,0.24)';
          ctx.fillRect(wx + ww * 0.5 - 1.8, wy, 0.8, wh);
        }
        if (rng() > 0.5) {
          ctx.fillStyle = 'rgba(8,12,20,0.72)';
          ctx.fillRect(wx, wy + wh * 0.42, ww, 2);
          ctx.fillStyle = 'rgba(170,205,240,0.2)';
          ctx.fillRect(wx, wy + wh * 0.42 - 0.8, ww, 0.8);
        }

        // Glass grime: dirt gathering at the top corners, rain streaks,
        // bottom condensation haze and a diagonal specular glint.
        const grimeTop = ctx.createLinearGradient(0, wy, 0, wy + wh * 0.34);
        grimeTop.addColorStop(0, 'rgba(6,9,14,0.4)');
        grimeTop.addColorStop(1, 'rgba(6,9,14,0)');
        ctx.fillStyle = grimeTop;
        ctx.fillRect(wx, wy, ww, wh * 0.34);
        for (let k = 0; k < 2; k++) {
          const sx = wx + rng() * ww;
          const len = wh * (0.2 + rng() * 0.48);
          const sg = ctx.createLinearGradient(0, wy, 0, wy + len);
          sg.addColorStop(0, 'rgba(190,220,245,0.16)');
          sg.addColorStop(1, 'rgba(190,220,245,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(sx, wy, 1 + rng() * 1.4, len);
        }
        if (rng() > 0.5) {
          const cond = ctx.createLinearGradient(0, wy + wh * 0.68, 0, wy + wh);
          cond.addColorStop(0, 'rgba(170,200,225,0)');
          cond.addColorStop(1, 'rgba(170,200,225,0.18)');
          ctx.fillStyle = cond;
          ctx.fillRect(wx, wy + wh * 0.68, ww, wh * 0.32);
        }
        ctx.fillStyle = `rgba(200,228,255,${0.05 + rng() * 0.07})`;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.06, wy + wh);
        ctx.lineTo(wx + ww * 0.24, wy + wh);
        ctx.lineTo(wx + ww * 0.72, wy);
        ctx.lineTo(wx + ww * 0.54, wy);
        ctx.closePath();
        ctx.fill();

        // Inner glass border shadow + cool top highlight
        ctx.strokeStyle = 'rgba(4,8,16,0.6)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(wx + 1.2, wy + 1.2, ww - 2.4, wh - 2.4);
        ctx.strokeStyle = 'rgba(170,210,255,0.2)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(wx + 2, wy + wh - 2);
        ctx.lineTo(wx + 2, wy + 2);
        ctx.lineTo(wx + ww - 2, wy + 2);
        ctx.stroke();
        ctx.restore();

        if (lit) {
          litWindows.push({
            x: wx + ww * 0.5,
            y: wy + wh * 0.5,
            r: Math.max(24, Math.max(ww, wh) * 1.15),
            color: litColor,
          });
        }

        // Window sill (cool trim catch-light) + drip stain below it
        ctx.fillStyle = spec.frameLight;
        ctx.fillRect(wx - 6, wy + wh + 3, ww + 12, 4);
        ctx.fillStyle = 'rgba(190,220,255,0.28)';
        ctx.fillRect(wx - 6, wy + wh + 3, ww + 12, 1);
        ctx.fillStyle = 'rgba(4,6,12,0.55)';
        ctx.fillRect(wx - 6, wy + wh + 7, ww + 12, 2);
        if (vrng() < 0.65) {
          const dx = wx + ww * (0.15 + vrng() * 0.7);
          const dl = 6 + vrng() * 16;
          const dg = ctx.createLinearGradient(0, wy + wh + 9, 0, wy + wh + 9 + dl);
          dg.addColorStop(0, 'rgba(4,7,12,0.34)');
          dg.addColorStop(1, 'rgba(4,7,12,0)');
          ctx.fillStyle = dg;
          ctx.fillRect(dx, wy + wh + 9, 1.4 + vrng() * 2.4, dl);
        }

        // Balcony slab + railing on some bays
        if (spec.balcony && rng() < 0.32) {
          const bx = x0 + 4;
          const bw = cell - 8;
          ctx.fillStyle = 'rgba(4,6,12,0.46)';
          ctx.fillRect(bx, y0 + 57, bw, 5);
          ctx.fillStyle = spec.frameLight;
          ctx.fillRect(bx, y0 + 51, bw, 5);
          ctx.fillStyle = 'rgba(190,220,255,0.3)';
          ctx.fillRect(bx, y0 + 51, bw, 1.4);
          // railing
          const railTop = y0 + 34;
          ctx.strokeStyle = 'rgba(8,12,20,0.82)';
          ctx.lineWidth = 1.6;
          for (let rx = bx + 3; rx <= bx + bw - 3; rx += 5) {
            ctx.beginPath();
            ctx.moveTo(rx, railTop + 2);
            ctx.lineTo(rx, y0 + 51);
            ctx.stroke();
          }
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(bx, railTop);
          ctx.lineTo(bx + bw, railTop);
          ctx.stroke();
        }

        // Occasional AC unit under the window with fan grille + drip stain
        if (spec.ac && rng() < 0.16) {
          const ax = x0 + 42;
          const ay = y0 + 44;
          ctx.fillStyle = 'rgba(4,6,10,0.55)';
          ctx.fillRect(ax + 1.5, ay + 1.5, 19, 12);
          ctx.fillStyle = '#8794a8';
          ctx.fillRect(ax, ay, 17, 11);
          ctx.fillStyle = 'rgba(210,230,255,0.3)';
          ctx.fillRect(ax, ay, 17, 1.2);
          ctx.fillStyle = '#4e586a';
          ctx.fillRect(ax + 2, ay + 2, 13, 7);
          ctx.strokeStyle = 'rgba(10,14,22,0.75)';
          ctx.lineWidth = 1;
          for (let ly = ay + 3.5; ly < ay + 9; ly += 2) {
            ctx.beginPath();
            ctx.moveTo(ax + 3, ly);
            ctx.lineTo(ax + 14, ly);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(160,190,225,0.32)';
          ctx.beginPath();
          ctx.arc(ax + 8.5, ay + 5.5, 2.4, 0, Math.PI * 2);
          ctx.stroke();
          const dr = ctx.createLinearGradient(0, ay + 11, 0, ay + 24);
          dr.addColorStop(0, 'rgba(100,64,38,0.3)');
          dr.addColorStop(1, 'rgba(100,64,38,0)');
          ctx.fillStyle = dr;
          ctx.fillRect(ax + 6, ay + 11, 2.2, 13);
        }

        // Occasional neon trim or small facade sign for nightlife color
        if (spec.neon > 0 && rng() < spec.neon) {
          const nc = NEON_COLORS[(rng() * NEON_COLORS.length) | 0];
          const vertical = rng() < 0.5;
          ctx.save();
          ctx.fillStyle = nc;
          ctx.globalAlpha = 0.95;
          if (vertical) {
            ctx.fillRect(x0 + 59.5, y0 + 9, 2.2, cell - 24);
          } else {
            ctx.fillRect(x0 + 5, y0 + 55.5, cell - 10, 2.6);
          }
          ctx.restore();
          neonGlows.push(vertical
            ? { x: x0 + 60.6, y: y0 + cell * 0.5, r: 24, color: nc }
            : { x: x0 + cell * 0.5, y: y0 + 56.8, r: 22, color: nc });
        }
      }
    }

    // Soft rain streaks from window corners / ledges (wrapped, night cool)
    for (let i = 0; i < 52; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 14 + rng() * 56;
      const w = 0.8 + rng() * 2.6;
      const a = 0.045 + rng() * 0.075;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, `rgba(4,8,16,${a})`);
      g.addColorStop(0.5, `rgba(4,8,16,${a * 0.55})`);
      g.addColorStop(1, 'rgba(4,8,16,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, len);
    }
    // Occasional damp facade wash / grime cloud (wrapped)
    for (let i = 0; i < 6; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 46 + rng() * 90;
      const a = 0.05 + rng() * 0.06;
      tiled(ctx, size, x, y, r, (px, py) => {
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, 'rgba(4,7,14,0.9)');
        g.addColorStop(1, 'rgba(4,7,14,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;

    // Floor shadow bands for depth (periodic so seams stay continuous)
    for (let row = 0; row < 8; row++) {
      const y = row * cell;
      ctx.fillStyle = 'rgba(2,4,10,0.3)';
      ctx.fillRect(0, y, size, 2);
      ctx.fillStyle = 'rgba(150,190,255,0.1)';
      ctx.fillRect(0, y + 2, size, 1.5);
    }

    // Additive glow halos around lit windows and neon trim (wrapped)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of litWindows) {
      const a = (0.11 + rng() * 0.07) * (spec.litRatio > 0.3 ? 0.85 : 1);
      tiled(ctx, size, g.x, g.y, g.r, (px, py) => {
        const rg = ctx.createRadialGradient(px, py, 0, px, py, g.r);
        rg.addColorStop(0, g.color);
        rg.addColorStop(0.22, g.color);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, g.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (const n of neonGlows) {
      tiled(ctx, size, n.x, n.y, n.r, (px, py) => {
        const rg = ctx.createRadialGradient(px, py, 0, px, py, n.r);
        rg.addColorStop(0, n.color);
        rg.addColorStop(0.3, n.color);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, n.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();

    applySurfaceNoise(ctx, size, {
      seed: 77123 + v * 131,
      cells: 8,
      octaves: 3,
      coarse: 0.34,
      contrast: 1.14,
      grain: 0.1,
      grainSeed: 149,
    });

    variants.push(finishTexture(canvas));
  }
  return variants;
}

/** Nighttime canal water with bright ripples/neon reflections, tileable. */
export function createWaterTexture() {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(4411);

  ctx.fillStyle = '#113349';
  ctx.fillRect(0, 0, size, size);

  // Large tonal water patches (wrapped)
  const tones = ['#1b506e', '#0e3148', '#17465f', '#0b2a3e', '#215d7c', '#133c54'];
  for (let i = 0; i < 18; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 60 + rng() * 130;
    const ry = rx * (0.45 + rng() * 0.5);
    const rot = rng() * Math.PI;
    const tone = tones[(rng() * tones.length) | 0];
    const a = 0.16 + rng() * 0.16;
    tiled(ctx, size, x, y, Math.max(rx, ry), (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Deep channels and shallow current streaks (wrapped)
  for (let i = 0; i < 22; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 40 + rng() * 110;
    const ry = rx * (0.14 + rng() * 0.24);
    const rot = (rng() - 0.5) * 0.45;
    const deep = i % 3 !== 0;
    const a = deep ? 0.12 + rng() * 0.12 : 0.08 + rng() * 0.09;
    tiled(ctx, size, x, y, rx + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, deep ? '#06202f' : '#3d8aa8');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Soft moonlit caustic blobs
  for (let i = 0; i < 72; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 8 + rng() * 26;
    const ry = rx * (0.3 + rng() * 0.35);
    const rot = (rng() - 0.5) * 0.9;
    const a = 0.07 + rng() * 0.11;
    tiled(ctx, size, x, y, rx + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, '#d4f4ff');
      g.addColorStop(0.6, 'rgba(120,214,246,0.55)');
      g.addColorStop(1, 'rgba(80,180,220,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Wrapped neon / streetlight reflection smears drifting on the surface
  const neonSmears = ['#7fe8ff', '#ffc878', '#ff7ad8', '#8dffd0'];
  for (let i = 0; i < 26; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 26 + rng() * 62;
    const ry = 3 + rng() * 7;
    const rot = (rng() - 0.5) * 0.35;
    const tone = neonSmears[(rng() * neonSmears.length) | 0];
    const a = 0.1 + rng() * 0.1;
    tiled(ctx, size, x, y, rx + 2, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, tone);
      g.addColorStop(0.55, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Broken reflection ripples: short bright dashes scattered across the canal
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 4 + rng() * 18;
    const lw = 0.8 + rng() * 1.4;
    const col = rng() > 0.65 ? '#ffdca8' : rng() > 0.5 ? '#a8f0ff' : '#e8f8ff';
    const a = 0.14 + rng() * 0.22;
    const dy1 = (rng() - 0.5) * 1.2;
    const dy2 = (rng() - 0.5) * 2.4;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = col;
      ctx.globalAlpha = a;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + dy1, x + len, y + dy2);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;

  // Caustic web: interlocking bright arcs forming a light lattice
  for (let i = 0; i < 30; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 14 + rng() * 38;
    const ry = rx * (0.25 + rng() * 0.3);
    const rot = (rng() - 0.5) * 0.7;
    const a0 = rng() * Math.PI * 2;
    const span = 1.1 + rng() * 1.3;
    const a = 0.1 + rng() * 0.14;
    const cw1 = 0.8 + rng() * 0.9;
    wrapTiles(ctx, size, () => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = '#c8f2ff';
      ctx.globalAlpha = a;
      ctx.lineWidth = cw1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, a0, a0 + span);
      ctx.stroke();
      ctx.strokeStyle = '#6fd0f0';
      ctx.globalAlpha = a * 0.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, a0 + 0.4, a0 + span * 0.8);
      ctx.stroke();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Ripple bands: integer periods in x so each stroke wraps left/right,
  // repeated in y so strokes near edges wrap vertically too.
  const drawWave = (y0, amp, k, phase, lenRatio, color, lw, alpha) => {
    const xStart = Math.abs((phase / (Math.PI * 2)) % 1);
    const xa = xStart * size;
    const xb = xa + lenRatio * size;
    const steps = 28;
    for (const dy of [-size, 0, size]) {
      for (const dx of [-size, 0, size]) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const px = xa + ((xb - xa) * i) / steps;
          const py = y0 + Math.sin((px / size) * Math.PI * 2 * k + phase) * amp;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  // Soft swell strokes (multi-pass for a blurred painterly edge)
  for (let i = 0; i < 46; i++) {
    const y0 = rng() * size;
    const amp = 3 + rng() * 8;
    const k = 2 + ((rng() * 4) | 0);
    const phase = rng() * Math.PI * 2;
    const light = i % 3 === 0;
    const lenRatio = 0.5 + rng() * 0.5;
    const lw = 1 + rng() * 2.6;
    const alpha = light ? 0.2 + rng() * 0.2 : 0.14 + rng() * 0.14;
    if (light) {
      drawWave(y0, amp, k, phase, lenRatio, '#cfeeff', lw * 2.6, alpha * 0.4);
      drawWave(y0, amp, k, phase, lenRatio, '#e8f8ff', lw, alpha * 1.08);
    } else {
      drawWave(y0, amp, k, phase, lenRatio, '#052236', lw * 2.4, alpha * 0.4);
      drawWave(y0, amp, k, phase, lenRatio, '#082b44', lw, alpha * 1.08);
    }
  }

  // Finer bright ripple crests
  for (let i = 0; i < 76; i++) {
    const y0 = rng() * size;
    const amp = 1.5 + rng() * 4;
    const k = 3 + ((rng() * 5) | 0);
    const phase = rng() * Math.PI * 2;
    drawWave(y0, amp, k, phase, 0.18 + rng() * 0.3, '#f2fcff', 0.8 + rng() * 1.2, 0.24 + rng() * 0.26);
  }

  // Foam flecks / bubble clusters riding the crests (wrapped)
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.4;
    const a = 0.14 + rng() * 0.24;
    const foamCol = rng() > 0.4 ? '#eafaff' : '#a6e6fa';
    tiled(ctx, size, x, y, r + 2, (px, py) => {
      ctx.globalAlpha = a;
      ctx.fillStyle = foamCol;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - r * 0.3, py - r * 0.3, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  // Expanding ripple rings
  for (let i = 0; i < 16; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 8 + rng() * 20;
    const ry = rx * (0.28 + rng() * 0.22);
    const a = 0.14 + rng() * 0.16;
    const rlw = 0.8 + rng() * 0.6;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = '#dff6ff';
      ctx.globalAlpha = a;
      ctx.lineWidth = rlw;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;

  // Sparkles (wrapped)
  for (let i = 0; i < 260; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 1.5 + rng() * 4;
    const h = 0.8 + rng() * 1.2;
    const a = 0.22 + rng() * 0.36;
    tiled(ctx, size, x, y, w + 1, (px, py) => {
      ctx.globalAlpha = a;
      ctx.fillStyle = '#f4fcff';
      ctx.beginPath();
      ctx.ellipse(px, py, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  applySurfaceNoise(ctx, size, {
    seed: 4411,
    cells: 6,
    octaves: 4,
    coarse: 0.42,
    contrast: 1.22,
    grain: 0.11,
    grainSeed: 163,
  });

  return finishTexture(canvas, { repeat: true });
}

/** Asphalt ramp deck: rich aggregate, curbs, edge lines, centre dashes. */
export function createRampTexture() {
  const w = 512;
  const h = 1024;
  const s = 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(8812);

  // Night asphalt base (medium-dark cool, still readable under lights)
  const baseG = ctx.createLinearGradient(0, 0, w, h);
  baseG.addColorStop(0, '#616974');
  baseG.addColorStop(0.5, '#5b636e');
  baseG.addColorStop(1, '#555d68');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, w, h);

  // Soft tonal patches
  const tones = ['#6a727d', '#555d68', '#646c77', '#707883', '#58606b', '#4f5762', '#7b8490'];
  for (let i = 0; i < 30; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rx = (24 + rng() * 55) * s;
    const ry = (40 + rng() * 100) * s;
    const tone = tones[(rng() * tones.length) | 0];
    ctx.globalAlpha = 0.2 + rng() * 0.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Coarse exposed aggregate stones with 3D highlight + shadow
  const stonePal = ['#8b9199', '#9ba1a8', '#767c84', '#a9afb4', '#686f77', '#c2c6c8', '#847d74', '#b0a89a', '#6e747c'];
  for (let i = 0; i < 720; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rx = (0.7 + rng() * rng() * 2.9) * s;
    const ry = rx * (0.5 + rng() * 0.5);
    const rot = rng() * Math.PI;
    const col = stonePal[(rng() * stonePal.length) | 0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.3 + rng() * 0.24;
    ctx.fillStyle = 'rgba(10,12,16,0.9)';
    ctx.beginPath();
    ctx.ellipse(rx * 0.2, ry * 0.3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.45 + rng() * 0.32;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = 'rgba(245,248,252,0.95)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.28, -ry * 0.3, rx * 0.42, ry * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Aggregate grain (fine light + dark specks)
  const lightAgg = ['#e4e8ec', '#d4d9de', '#c8ced4', '#f1f2ee'];
  const darkAgg = ['#2c3138', '#3c424a', '#484e56', '#343a41', '#20252b'];
  for (let i = 0; i < 26000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const sz = (0.5 + rng() * 1.5) * s;
    ctx.globalAlpha = 0.06 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.48 ? lightAgg[(rng() * lightAgg.length) | 0] : darkAgg[(rng() * darkAgg.length) | 0];
    ctx.fillRect(x, y, sz, sz * (0.6 + rng() * 0.6));
  }
  ctx.globalAlpha = 1;

  // Patch repair (fresh dark asphalt with jagged edge + raised lip)
  {
    const px = 120 * s;
    const py = 300 * s;
    const pw = 150 * s;
    const ph = 100 * s;
    const pts = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const rr = 0.76 + rng() * 0.36;
      pts.push([px + Math.cos(a) * pw * 0.5 * rr, py + Math.sin(a) * ph * 0.5 * rr]);
    }
    ctx.save();
    ctx.translate(2 * s, 2.4 * s);
    ctx.fillStyle = 'rgba(14,16,20,0.32)';
    ctx.beginPath();
    pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(48,52,60,0.36)';
    ctx.beginPath();
    pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 160; i++) {
      const ax = px - pw * 0.5 + rng() * pw;
      const ay = py - ph * 0.5 + rng() * ph;
      const aw = (0.6 + rng() * 1.8) * s;
      ctx.globalAlpha = 0.14 + rng() * 0.2;
      ctx.fillStyle = rng() > 0.45 ? '#9da4ae' : '#1d2127';
      ctx.fillRect(ax, ay, aw, aw);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(26,30,36,0.44)';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,190,202,0.2)';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0 - 0.8 * s, y0 - 0.8 * s) : ctx.lineTo(x0 - 0.8 * s, y0 - 0.8 * s)));
    ctx.closePath();
    ctx.stroke();
  }

  // Tyre wear bands along the lanes with faint tread lugs
  for (const [x0, x1] of [[46, 86], [112, 142], [170, 208]]) {
    const c0 = x0 * s;
    const c1 = x1 * s;
    const g = ctx.createLinearGradient(c0, 0, c1, 0);
    g.addColorStop(0, 'rgba(34,38,44,0)');
    g.addColorStop(0.5, 'rgba(34,38,44,0.18)');
    g.addColorStop(1, 'rgba(34,38,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c0, 0, c1 - c0, h);
    ctx.fillStyle = 'rgba(22,25,30,0.09)';
    for (let y = 0; y < h; y += 22) {
      ctx.fillRect(c0 + (c1 - c0) * 0.18 + ((y / 22) % 2) * 6, y, (c1 - c0) * 0.3, 9);
      ctx.fillRect(c0 + (c1 - c0) * 0.52, y + 5, (c1 - c0) * 0.3, 9);
    }
    const sg = ctx.createLinearGradient(c0, 0, c1, 0);
    sg.addColorStop(0, 'rgba(170,200,225,0)');
    sg.addColorStop(0.5, 'rgba(170,200,225,0.05)');
    sg.addColorStop(1, 'rgba(170,200,225,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(c0, 0, c1 - c0, h);
  }

  // Surface cracks (with highlight and small branches)
  for (let c = 0; c < 5; c++) {
    let x = (30 + rng() * 196) * s;
    let y = (30 + rng() * 452) * s;
    let a = rng() * Math.PI * 2;
    const pts = [[x, y]];
    for (let i = 0; i < 12; i++) {
      a += (rng() - 0.5) * 1.05;
      x += Math.cos(a) * (10 + rng() * 18) * s;
      y += Math.sin(a) * (10 + rng() * 18) * s;
      pts.push([x, y]);
    }
    const lw = (1.1 + rng() * 0.9) * s;
    ctx.strokeStyle = 'rgba(250,252,254,0.14)';
    ctx.lineWidth = lw * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px + 1.2, py + 1.2) : ctx.lineTo(px + 1.2, py + 1.2)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(24,28,34,0.64)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    // branch
    if (c < 3) {
      const bi = 3 + ((rng() * (pts.length - 5)) | 0);
      const [bx, by] = pts[bi];
      let ba = a + (rng() > 0.5 ? 1 : -1) * (0.7 + rng() * 0.5);
      ctx.strokeStyle = 'rgba(24,28,34,0.54)';
      ctx.lineWidth = lw * 0.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      let bxx = bx;
      let byy = by;
      for (let k = 0; k < 5; k++) {
        ba += (rng() - 0.5) * 0.7;
        bxx += Math.cos(ba) * 10 * s;
        byy += Math.sin(ba) * 10 * s;
        ctx.lineTo(bxx, byy);
      }
      ctx.stroke();
    }
  }
  // Tar-sealed crack
  {
    let x = 150 * s;
    let y = 40 * s;
    let a = 1.1;
    const pts = [[x, y]];
    for (let i = 0; i < 16; i++) {
      a += (rng() - 0.5) * 0.7;
      x += Math.cos(a) * 18 * s;
      y += Math.sin(a) * 22 * s;
      pts.push([x, y]);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(18,20,24,0.6)';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(114,122,132,0.42)';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px - 1, py) : ctx.lineTo(px - 1, py)));
    ctx.stroke();
  }

  // Curb strips along both sides with joints, chips, stains, grit
  const curbW = 12 * s;
  for (const side of [0, 1]) {
    const cx = side === 0 ? 0 : w - curbW;
    const cg = ctx.createLinearGradient(cx, 0, cx + curbW, 0);
    if (side === 0) {
      cg.addColorStop(0, '#8b9099');
      cg.addColorStop(0.35, '#a6abb2');
      cg.addColorStop(0.8, '#969ba3');
      cg.addColorStop(1, '#737780');
    } else {
      cg.addColorStop(0, '#666a72');
      cg.addColorStop(0.3, '#8f949b');
      cg.addColorStop(0.75, '#a1a6ad');
      cg.addColorStop(1, '#7e828b');
    }
    ctx.fillStyle = cg;
    ctx.fillRect(cx, 0, curbW, h);
    ctx.fillStyle = side === 0 ? 'rgba(206,228,255,0.34)' : 'rgba(4,8,14,0.55)';
    ctx.fillRect(side === 0 ? cx + 1.6 : cx + curbW - 3.4, 0, 2.2, h);
    ctx.fillStyle = 'rgba(30,32,36,0.42)';
    ctx.fillRect(side === 0 ? cx + curbW - 2.6 : cx, 0, 2.6, h);
    // curb blocks joints
    for (let y = 96; y < h; y += 192) {
      const jg = ctx.createLinearGradient(0, y, 0, y + 8);
      jg.addColorStop(0, 'rgba(34,36,38,0.72)');
      jg.addColorStop(0.45, 'rgba(48,50,52,0.42)');
      jg.addColorStop(1, 'rgba(240,244,248,0.24)');
      ctx.fillStyle = jg;
      ctx.fillRect(cx, y, curbW, 4 * s);
      // chipped joint corner
      if (rng() > 0.4) {
        ctx.fillStyle = 'rgba(58,60,64,0.8)';
        ctx.beginPath();
        ctx.moveTo(cx + (side === 0 ? 0 : curbW), y + 4 * s);
        ctx.lineTo(cx + (side === 0 ? 8 * s : curbW - 8 * s), y + 4 * s);
        ctx.lineTo(cx + (side === 0 ? 0 : curbW), y + 10 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
    // stains, moss and grime on the curb
    for (let i = 0; i < 18; i++) {
      const sx = cx + rng() * curbW;
      const sy = rng() * h;
      const sr = (3 + rng() * 12) * s * 0.6;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      const dark = rng() > 0.35;
      g.addColorStop(0, dark ? 'rgba(40,44,42,0.34)' : 'rgba(196,200,190,0.24)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    // curb grit
    for (let i = 0; i < 480; i++) {
      ctx.globalAlpha = 0.14 + rng() * 0.2;
      ctx.fillStyle = rng() > 0.5 ? '#e2e0d6' : '#666760';
      ctx.fillRect(cx + rng() * curbW, rng() * h, (0.8 + rng() * 1.6) * s * 0.7, (0.8 + rng() * 1.6) * s * 0.7);
    }
    ctx.globalAlpha = 1;
    // inner curb shadow onto asphalt
    const sg = ctx.createLinearGradient(side === 0 ? curbW : w - curbW, 0, side === 0 ? curbW + 20 : w - curbW - 20, 0);
    sg.addColorStop(0, 'rgba(20,24,28,0.42)');
    sg.addColorStop(1, 'rgba(20,24,28,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(side === 0 ? curbW : w - curbW - 20, 0, 20, h);
  }

  // White edge lines (slightly worn, luminous for night contrast)
  const edgeLine = (x) => {
    ctx.fillStyle = 'rgba(246,242,230,0.94)';
    ctx.fillRect(x, 0, 7 * s, h);
    // top edge highlight / bottom dark edge for paint thickness
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, 0, 1.4 * s, h);
    ctx.fillStyle = 'rgba(40,44,50,0.35)';
    ctx.fillRect(x + 7 * s - 1.4 * s, 0, 1.4 * s, h);
    for (let i = 0; i < 560; i++) {
      ctx.globalAlpha = 0.22 + rng() * 0.58;
      ctx.fillStyle = rng() > 0.5 ? '#5f6772' : '#7d8792';
      const by = rng() * h;
      ctx.fillRect(x - 0.5 * s + rng() * 7 * s, by, (1 + rng() * 3.2) * s, (1 + rng() * 4.5) * s);
    }
    // crazing cracks in the paint film
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#565e6a';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const cy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(x + rng() * 7 * s, cy);
      ctx.lineTo(x + rng() * 7 * s, cy + (8 + rng() * 22) * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  edgeLine(19 * s);
  edgeLine(w - 26 * s);

  // Yellow centre dashes with wear + faint night glow
  for (let y = 22 * s; y < h; y += 148 * s) {
    const dy = y;
    const dh = 92 * s;
    const cxp = w / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(255,204,72,0.6)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(255,206,72,0.96)';
    ctx.fillRect(cxp - 5 * s, dy, 10 * s, dh);
    ctx.restore();
    ctx.fillStyle = 'rgba(160,110,16,0.4)';
    ctx.fillRect(cxp - 5 * s, dy, 1.8 * s, dh);
    ctx.fillRect(cxp + 3.4 * s, dy, 1.6 * s, dh);
    ctx.fillStyle = 'rgba(255,246,200,0.4)';
    ctx.fillRect(cxp - 4.2 * s, dy, 1.2 * s, dh);
    for (let i = 0; i < 130; i++) {
      ctx.globalAlpha = 0.25 + rng() * 0.5;
      ctx.fillStyle = rng() > 0.5 ? '#5a626d' : '#858e99';
      ctx.fillRect(cxp - 5 * s + rng() * 10 * s, dy + rng() * dh, (1 + rng() * 3.4) * s, (1 + rng() * 4) * s);
    }
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#4f5762';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const lx = cxp - 4 * s + rng() * 8 * s;
      const ly = dy + rng() * dh;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + (rng() - 0.5) * 6, ly + 8 * s + rng() * 16 * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Faint dark scuffs across the centre dashes (tyre / brake marks)
  for (let i = 0; i < 9; i++) {
    const y = rng() * h;
    ctx.fillStyle = `rgba(28,31,36,${0.08 + rng() * 0.1})`;
    ctx.fillRect(w / 2 - 44, y, 88, (10 + rng() * 20) * 2);
  }
  // Road studs: small amber reflectors along the lane edges
  for (const sx of [27 * s, w - 34 * s]) {
    for (let sy = 120; sy < h; sy += 256) {
      ctx.fillStyle = 'rgba(8,10,14,0.8)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1.4, 5.4, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffce5a';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 4, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,248,210,0.85)';
      ctx.beginPath();
      ctx.ellipse(sx - 1, sy - 1.4, 1.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expansion seams across the ramp deck
  for (const sy of [h - 5 * s, 252 * s, 512 * s]) {
    ctx.fillStyle = 'rgba(24,28,33,0.62)';
    ctx.fillRect(curbW, sy, w - curbW * 2, 4 * s);
    ctx.fillStyle = 'rgba(238,241,244,0.18)';
    ctx.fillRect(curbW, sy + 4 * s, w - curbW * 2, 1.6 * s);
    ctx.fillStyle = 'rgba(8,10,14,0.42)';
    ctx.fillRect(curbW, sy - 1.4 * s, w - curbW * 2, 1.4 * s);
    // chipped bits along seam
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(34,38,44,0.6)' : 'rgba(120,128,138,0.42)';
      ctx.fillRect(curbW + rng() * (w - curbW * 2), sy + rng() * 4 * s, (1 + rng() * 4) * s, (0.8 + rng() * 1.6) * s);
    }
  }

  // Damp sheen streaks + standing puddles catching streetlights
  for (let i = 0; i < 12; i++) {
    const x = (20 + rng() * (w - 40));
    const y = 30 + rng() * (h - 60);
    const rx = (10 + rng() * 26) * s * 0.7;
    const ry = (26 + rng() * 60) * s * 0.7;
    const a = 0.06 + rng() * 0.07;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, '#b6d4ec');
    g.addColorStop(1, 'rgba(100,130,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  const puddles = [
    [190 * s, 190 * s, 44 * s, 20 * s, 0.2, 0.7],
    [330 * s, 640 * s, 36 * s, 15 * s, -0.2, 2.4],
    [130 * s, 800 * s, 28 * s, 12 * s, 0.3, 4.1],
  ];
  for (const [px, py, rx, ry, rot, wob] of puddles) {
    const pts = [];
    const n = 26;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = 1 + Math.sin(a * 3 + wob) * 0.12 + Math.sin(a * 5 + wob * 2.1) * 0.06;
      pts.push([Math.cos(a) * rx * rr, Math.sin(a) * ry * rr]);
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    let g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.15);
    g.addColorStop(0, 'rgba(16,22,30,0.3)');
    g.addColorStop(0.85, 'rgba(16,22,30,0.2)');
    g.addColorStop(1, 'rgba(16,22,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.14, ry * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    g = ctx.createLinearGradient(-rx * 0.35, -ry, rx * 0.35, ry);
    g.addColorStop(0, 'rgba(138,170,196,0.36)');
    g.addColorStop(0.45, 'rgba(78,112,142,0.32)');
    g.addColorStop(1, 'rgba(26,44,62,0.38)');
    ctx.fillStyle = g;
    ctx.beginPath();
    pts.forEach(([qx, qy], k) => (k === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(210,232,250,0.26)';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    for (let k = 2; k <= 8; k++) {
      const [qx, qy] = pts[k];
      if (k === 2) ctx.moveTo(qx, qy);
      else ctx.lineTo(qx, qy);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(6,12,18,0.26)';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    for (let k = 14; k <= 20; k++) {
      const [qx, qy] = pts[k];
      if (k === 14) ctx.moveTo(qx, qy);
      else ctx.lineTo(qx, qy);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,150,0.2)';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.36, -ry * 0.14);
    ctx.quadraticCurveTo(0, -ry * 0.3, rx * 0.32, -ry * 0.08);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,246,255,0.16)';
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.ellipse(rx * 0.14, -ry * 0.06, rx * 0.2, ry * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Light oil stains + a few dropped leaves / grit clumps
  for (let i = 0; i < 5; i++) {
    const x = (30 + rng() * (w - 60));
    const y = 60 + rng() * (h - 120);
    const r = (14 + rng() * 26) * s * 0.7;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(12,16,22,0.44)');
    g.addColorStop(1, 'rgba(12,16,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const x = 24 * s + rng() * (w - 48 * s);
    const y = rng() * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.globalAlpha = 0.5 + rng() * 0.3;
    ctx.fillStyle = rng() > 0.5 ? '#6f5a34' : '#3f4a36';
    ctx.beginPath();
    ctx.ellipse(0, 0, (2 + rng() * 3) * s, (0.8 + rng() * 1.2) * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Moon-dew sparkle on aggregate
  for (let i = 0; i < 380; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.22;
    ctx.fillStyle = rng() > 0.2 ? '#dbe8f8' : '#fff2d8';
    ctx.fillRect(rng() * w, rng() * h, (0.8 + rng() * 1.6) * s * 0.7, (0.6 + rng() * 1) * s * 0.7);
  }
  ctx.globalAlpha = 1;

  applySurfaceNoise(ctx, w, {
    seed: 8812,
    cells: 6,
    octaves: 4,
    coarse: 0.44,
    contrast: 1.18,
    grain: 0.14,
    grainSeed: 181,
  });

  return finishTexture(canvas);
}

export function createHazardBandTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(5521);

  // Dark painted-metal band base
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#171a1f');
  bg.addColorStop(0.45, '#1f2329');
  bg.addColorStop(0.55, '#181b20');
  bg.addColorStop(1, '#0c0e11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Brushed-metal streaks along the band
  for (let i = 0; i < 260; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 12 + rng() * 70;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(190,214,240,${0.03 + rng() * 0.06})` : `rgba(0,0,0,${0.06 + rng() * 0.1})`;
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 1.4);
    ctx.stroke();
  }

  // Crisp luminous amber diagonal stripes (128px period => tiles horizontally)
  const period = 128;
  const sw = 64;
  ctx.save();
  ctx.shadowColor = 'rgba(255,204,62,0.55)';
  ctx.shadowBlur = 8;
  for (let x = -period; x < w + period; x += period) {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + sw, h);
    ctx.lineTo(x + sw + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Paint modelling inside the amber: subtle top sheen and edge shading
  const paintSheen = ctx.createLinearGradient(0, 0, 0, h);
  paintSheen.addColorStop(0, 'rgba(255,246,196,0.22)');
  paintSheen.addColorStop(0.35, 'rgba(255,246,196,0.02)');
  paintSheen.addColorStop(0.72, 'rgba(0,0,0,0.02)');
  paintSheen.addColorStop(1, 'rgba(60,34,0,0.34)');
  ctx.fillStyle = paintSheen;
  ctx.fillRect(0, 0, w, h);
  // dark leading edges on each amber stripe for depth
  ctx.save();
  for (let x = -period; x < w + period; x += period) {
    ctx.strokeStyle = 'rgba(74,44,4,0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + sw, h);
    ctx.lineTo(x + sw + h, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,200,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Chipped / worn amber paint patches revealing dark metal
  for (let i = 0; i < 46; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const cw = 2 + rng() * 9;
    const ch = 1 + rng() * 3.4;
    ctx.globalAlpha = 0.22 + rng() * 0.4;
    ctx.fillStyle = rng() > 0.5 ? '#25282d' : '#6e6552';
    ctx.beginPath();
    ctx.ellipse(x, y, cw * 0.5, ch * 0.5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Top / bottom steel guard rails with bevels and bolts
  const rail = (y, top) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 13);
    g.addColorStop(0, top ? '#d8dce0' : '#7f858c');
    g.addColorStop(0.35, '#a8adb3');
    g.addColorStop(0.75, '#6f757c');
    g.addColorStop(1, top ? '#4b5057' : '#33373c');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, 13);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(0, y + (top ? 1 : 1), w, 1.4);
    ctx.fillStyle = 'rgba(6,8,10,0.62)';
    ctx.fillRect(0, y + (top ? 13 : -2), w, 2.4);
    // brushed wear on rail
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${0.08 + rng() * 0.14})` : `rgba(20,22,26,${0.1 + rng() * 0.16})`;
      ctx.fillRect(rng() * w, y + 1 + rng() * 10, 4 + rng() * 22, 0.6 + rng() * 1);
    }
    // bolts
    for (let x = 16; x < w; x += 64) {
      const by = y + 6.5;
      ctx.fillStyle = 'rgba(8,10,12,0.7)';
      ctx.beginPath();
      ctx.arc(x + 0.8, by + 0.9, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c4c8cc';
      ctx.beginPath();
      ctx.arc(x, by, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,74,80,0.7)';
      ctx.beginPath();
      ctx.arc(x + 0.5, by + 0.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(x - 0.7, by - 0.7, 0.7, 0, Math.PI * 2);
      ctx.fill();
      // rust halo
      ctx.strokeStyle = 'rgba(128,72,36,0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, by, 4.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  rail(4, true);
  rail(h - 17, false);
  // dark recessed gaps behind rails
  ctx.fillStyle = 'rgba(2,3,5,0.68)';
  ctx.fillRect(0, 17, w, 3);
  ctx.fillRect(0, h - 21, w, 3);
  ctx.fillStyle = 'rgba(180,204,232,0.16)';
  ctx.fillRect(0, 20, w, 1.2);
  ctx.fillRect(0, h - 18, w, 1.2);

  // Weld seam / stitch marks along the rails
  ctx.save();
  for (let x = 8; x < w; x += 22) {
    ctx.fillStyle = 'rgba(62,66,72,0.72)';
    ctx.beginPath();
    ctx.ellipse(x, 18.4, 7 + rng() * 3, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(206,214,222,0.34)';
    ctx.beginPath();
    ctx.ellipse(x - 2, 17.4, 4.5 + rng() * 2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Fine wear: scratches, grime streaks, edge grime and chips
  for (let i = 0; i < 90; i++) {
    const x = rng() * w;
    const y = 20 + rng() * (h - 40);
    const lw = 0.5 + rng() * 1.3;
    const len = 5 + rng() * 26;
    ctx.globalAlpha = 0.08 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#08090b';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.5);
    ctx.fillRect(-len / 2, -lw / 2, len, lw);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // vertical grime drips from top rail / pooling at the bottom
  for (let i = 0; i < 22; i++) {
    const x = rng() * w;
    const y = 20;
    const len = 12 + rng() * 44;
    const a = 0.08 + rng() * 0.1;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(18,15,12,${a})`);
    g.addColorStop(1, 'rgba(18,15,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rng() * 3.4, len);
  }
  const bottomGrime = ctx.createLinearGradient(0, h - 34, 0, h);
  bottomGrime.addColorStop(0, 'rgba(12,12,12,0)');
  bottomGrime.addColorStop(1, 'rgba(12,12,12,0.4)');
  ctx.fillStyle = bottomGrime;
  ctx.fillRect(0, h - 34, w, 34);

  // thin cool top edge catch-light + dark bottom rim
  ctx.fillStyle = 'rgba(190,224,255,0.3)';
  ctx.fillRect(0, 0, w, 1.8);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, h - 2, w, 2);

  applySurfaceNoise(ctx, w, {
    seed: 5521,
    cells: 8,
    octaves: 3,
    coarse: 0.4,
    contrast: 1.15,
    grain: 0.12,
    grainSeed: 199,
  });

  const tex = finishTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

// ===========================================================================
// Cyberpunk city + hazard signage (procedural canvas, shared by world.js).
// ===========================================================================

/** Blocky katakana/tech glyph strip drawn from seeded strokes (no fonts). */
function drawTechGlyphs(ctx, rng, x, y, w, h, color, count = 6) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  const cell = w / count;
  for (let i = 0; i < count; i++) {
    const gx = x + i * cell + cell * 0.16;
    const gy = y + h * 0.1;
    const gw = cell * 0.68;
    const gh = h * 0.8;
    const lw = Math.max(1.4, h * 0.085);
    ctx.lineWidth = lw;
    ctx.globalAlpha = 0.7 + rng() * 0.3;
    const strokes = 2 + ((rng() * 3) | 0);
    for (let s = 0; s < strokes; s++) {
      const kind = (rng() * 6) | 0;
      ctx.beginPath();
      if (kind === 0) {
        const yy = gy + gh * (0.12 + rng() * 0.76);
        ctx.moveTo(gx, yy);
        ctx.lineTo(gx + gw, yy);
      } else if (kind === 1) {
        const xx = gx + gw * (0.12 + rng() * 0.76);
        ctx.moveTo(xx, gy);
        ctx.lineTo(xx, gy + gh);
      } else if (kind === 2) {
        const yy = gy + gh * (0.25 + rng() * 0.55);
        ctx.moveTo(gx + gw * 0.5, gy);
        ctx.lineTo(gx + gw * 0.5, yy);
        ctx.lineTo(gx + gw, yy);
      } else if (kind === 3) {
        ctx.moveTo(gx, gy + gh * 0.25);
        ctx.lineTo(gx + gw * 0.65, gy + gh * 0.25);
        ctx.lineTo(gx + gw * 0.65, gy + gh * 0.85);
        ctx.lineTo(gx + gw, gy + gh * 0.85);
      } else if (kind === 4) {
        // diagonal slash with hook
        ctx.moveTo(gx, gy + gh * 0.15);
        ctx.lineTo(gx + gw * 0.8, gy + gh * 0.85);
        ctx.moveTo(gx + gw * 0.2, gy + gh * 0.55);
        ctx.lineTo(gx + gw * 0.9, gy + gh * 0.55);
      } else {
        // partial box (open corner)
        ctx.moveTo(gx + gw, gy);
        ctx.lineTo(gx, gy);
        ctx.lineTo(gx, gy + gh * 0.72);
        ctx.lineTo(gx + gw * 0.7, gy + gh * 0.72);
      }
      ctx.stroke();
    }
    // accent dot / tick
    if (rng() > 0.42) {
      ctx.globalAlpha = 0.55 + rng() * 0.35;
      ctx.fillRect(gx + gw * (0.1 + rng() * 0.7), gy + gh * (rng() > 0.5 ? 0 : 0.9), lw * 1.3, lw * 0.75);
    }
    // faint cell frame tick
    if (i > 0) {
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x + i * cell - 0.5, y + h * 0.18, 0.9, h * 0.64);
    }
  }
  ctx.restore();
}

/** Horizontal glowing neon sign (dark panel, neon frame, label + glyphs). */
export function createNeonSignTexture(label, accent = '#35e6ff', sub = '') {
  const w = 512;
  const h = 176;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32((label.length * 977 + accent.length * 131 + sub.length * 7) >>> 0);

  // Dark painted-metal sign panel with subtle vertical falloff
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0b101b');
  bg.addColorStop(0.48, '#0e1526');
  bg.addColorStop(1, '#060911');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Brushed panel streaks
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = rng() > 0.5 ? `rgba(150,190,235,${0.025 + rng() * 0.045})` : `rgba(0,0,0,${0.06 + rng() * 0.1})`;
    ctx.fillRect(rng() * w, rng() * h, 10 + rng() * 52, 0.6 + rng() * 1);
  }

  // Faint circuit hatch grid
  ctx.strokeStyle = 'rgba(120,160,220,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  // Circuit traces / vias
  ctx.strokeStyle = accent;
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = 0.12 + rng() * 0.16;
    ctx.lineWidth = 1.2;
    const x = 24 + rng() * (w - 48);
    const y = 24 + rng() * (h - 48);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() > 0.5 ? 1 : -1) * (8 + rng() * 16), y);
    ctx.lineTo(x + (rng() > 0.5 ? 1 : -1) * 14, y + (rng() > 0.5 ? 1 : -1) * 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Diagonal glass / acrylic reflection sheen across the panel
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sheen = ctx.createLinearGradient(40, 0, 240, h);
  sheen.addColorStop(0, 'rgba(190,225,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(190,225,255,0.035)');
  sheen.addColorStop(1, 'rgba(190,225,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(30, h);
  ctx.lineTo(130, 0);
  ctx.lineTo(210, 0);
  ctx.lineTo(110, h);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(260, h);
  ctx.lineTo(330, 0);
  ctx.lineTo(356, 0);
  ctx.lineTo(286, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Outer housing frame: dark metal bevel + accent inner tube
  ctx.strokeStyle = 'rgba(2,4,8,0.9)';
  ctx.lineWidth = 10;
  roundRect(ctx, 5, 5, w - 10, h - 10, 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130,160,200,0.34)';
  ctx.lineWidth = 2;
  roundRect(ctx, 8, 8, w - 16, h - 16, 8);
  ctx.stroke();

  // Neon frame: layered blur + white-hot core
  const framePath = () => {
    roundRect(ctx, 14, 14, w - 28, h - 28, 7);
  };
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.55;
  framePath();
  ctx.stroke();
  ctx.shadowBlur = 10;
  ctx.globalAlpha = 1;
  ctx.lineWidth = 4;
  framePath();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 1.3;
  framePath();
  ctx.stroke();
  // Inner accent hairline
  ctx.shadowColor = accent;
  ctx.shadowBlur = 6;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.4;
  roundRect(ctx, 25, 25, w - 50, h - 50, 4);
  ctx.stroke();
  ctx.restore();

  // Corner notches + mounting bolts
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 34, 5);
  ctx.fillRect(w - 34, h - 5, 34, 5);
  ctx.fillRect(w - 34, 0, 34, 5);
  ctx.fillRect(0, h - 5, 34, 5);
  for (const [bx, by] of [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]]) {
    ctx.fillStyle = 'rgba(2,4,8,0.9)';
    ctx.beginPath();
    ctx.arc(bx + 0.8, by + 0.9, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa5b2';
    ctx.beginPath();
    ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(bx - 0.7, by - 0.7, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fit the label inside the frame for any label length
  let fontSize = 68;
  ctx.font = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
  const maxTextW = w - 108;
  const measured = ctx.measureText(label).width;
  if (measured > maxTextW) fontSize = Math.max(26, Math.floor(fontSize * (maxTextW / measured)));
  const labelFont = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
  const labelY = sub ? h * 0.41 : h * 0.46;

  // Label: dark drop shadow, neon glow, white-hot core, subtle chromatic fringe
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.font = labelFont;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillText(label, w / 2 + 3, labelY + 3, maxTextW);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 26;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.95;
  ctx.fillText(label, w / 2, labelY, maxTextW);
  ctx.shadowBlur = 10;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f8fcff';
  ctx.fillText(label, w / 2, labelY, maxTextW);
  ctx.shadowBlur = 0;
  ctx.restore();

  // Top accent rule + service micro-dot row
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(48, 34, 34, 2);
  ctx.fillRect(w - 82, 34, 34, 2);
  ctx.globalAlpha = 0.5;
  for (let x = 88; x < w - 88; x += 9) {
    ctx.beginPath();
    ctx.arc(x, 35, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sub line with small pill underline
  if (sub) {
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillStyle = accent;
    ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, w / 2, h * 0.72, w - 100);
    ctx.restore();
    const sw = Math.min(w - 120, Math.max(80, sub.length * 11));
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(w / 2 - sw / 2, h * 0.72 + 16, sw, 1.8);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(w / 2 - sw / 2 - 16, h * 0.72 + 16, 12, 1.8);
    ctx.fillRect(w / 2 + sw / 2 + 4, h * 0.72 + 16, 12, 1.8);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(w / 2 - 70, h * 0.7, 140, 2);
    ctx.globalAlpha = 1;
  }

  // Tech glyph strip along the bottom, softly glowing
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 6;
  drawTechGlyphs(ctx, rng, 54, h - 40, w - 108, 20, accent, 12);
  ctx.restore();

  // Dust, scratches, corner grime
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng() > 0.5 ? `rgba(210,230,255,${0.04 + rng() * 0.08})` : `rgba(0,0,0,${0.1 + rng() * 0.16})`;
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 14, 0.6 + rng() * 1.2);
  }
  for (let i = 0; i < 8; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 8 + rng() * 20;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scanlines + the faintest glitch tear
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.5);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.18;
    ctx.fillRect(rng() * w * 0.7, 24 + rng() * (h - 48), 26 + rng() * 70, 1.4);
  }
  ctx.globalAlpha = 1;

  return finishTexture(canvas);
}

/** Tall holographic billboard / ad panel with seeded tech-ad layout. */
export function createHoloBillboardTexture(variant = 0) {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(0x8f3a12 + variant * 7919);
  const themes = [
    { a: '#35e6ff', b: '#a06bff', title: 'NEXUS', sub: 'NEURAL LINK', tag: '24H' },
    { a: '#ff4fd8', b: '#ffb24a', title: 'SYNTH', sub: 'RAMEN + NOODLE', tag: 'OPEN' },
    { a: '#ffd76a', b: '#4fe8ff', title: 'AETHER', sub: 'CLOUD DISTRICT', tag: 'LVL 9' },
    { a: '#ff3b4e', b: '#a34bff', title: 'KIRA-9', sub: 'SECURITY DRONES', tag: 'ONLINE' },
    { a: '#4dffc3', b: '#35c8ff', title: 'OMNI', sub: 'OFF-WORLD TRANSIT', tag: 'GATE 3' },
    { a: '#35e6ff', b: '#ff4fd8', title: 'HARBOR', sub: 'PIER 09 NIGHT MARKET', tag: '24H' },
    { a: '#ff8a2e', b: '#ffd23f', title: 'FORGE', sub: 'IRONWORKS LOCAL 9', tag: 'HOT' },
    { a: '#a06bff', b: '#ff4fd8', title: 'ARCADE', sub: 'OLD TOWN NIGHTS', tag: 'B2' },
    { a: '#ffd76a', b: '#9d7bff', title: 'CIVIC', sub: 'MUNICIPAL GRID LIVE', tag: 'LIVE' },
    { a: '#ff2e5e', b: '#35f0ff', title: 'CORE', sub: 'ZERO-G COLISEUM', tag: 'MAX' },
  ];
  const t = themes[((variant % themes.length) + themes.length) % themes.length];

  // Deep gradient holo backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#060a15');
  bg.addColorStop(0.45, '#0c1430');
  bg.addColorStop(0.78, '#0a0d22');
  bg.addColorStop(1, '#050611');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Perspective floor grid receding into the panel
  ctx.save();
  ctx.strokeStyle = t.a;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  const horizon = h * 0.66;
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * w;
    ctx.beginPath();
    ctx.moveTo(w / 2 + (x - w / 2) * 0.16, horizon);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let i = 1; i <= 7; i++) {
    const yy = horizon + Math.pow(i / 7, 2.2) * (h - horizon);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Diagonal holo light bands
  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.shadowBlur = 14;
  for (let i = 0; i < 6; i++) {
    const c = i % 2 === 0 ? t.a : t.b;
    ctx.fillStyle = c;
    ctx.shadowColor = c;
    const y = 18 + i * 58 + rng() * 18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y - 48 - rng() * 22);
    ctx.lineTo(w, y - 24 - rng() * 16);
    ctx.lineTo(0, y + 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Vertical holographic scan pillars
  for (let i = 0; i < 5; i++) {
    const x = 14 + rng() * (w - 28);
    const g = ctx.createLinearGradient(0, 20, 0, h - 20);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, i % 2 === 0 ? `rgba(120,220,255,0.11)` : `rgba(255,140,230,0.1)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 20, 1.4 + rng() * 2.4, h - 40);
  }

  // Technical grid + frame
  ctx.save();
  ctx.strokeStyle = t.a;
  ctx.globalAlpha = 0.1;
  ctx.lineWidth = 1;
  for (let x = 12; x < w - 10; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 12);
    ctx.lineTo(x + 0.5, h - 12);
    ctx.stroke();
  }
  for (let y = 12; y < h - 10; y += 18) {
    ctx.beginPath();
    ctx.moveTo(12, y + 0.5);
    ctx.lineTo(w - 12, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Glowing outer frame
  ctx.save();
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = t.a;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.8;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.shadowBlur = 4;
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#e8fbff';
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.restore();
  // inner accent frame + corner brackets
  ctx.strokeStyle = t.b;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.a;
  ctx.fillRect(7, 7, 26, 3);
  ctx.fillRect(w - 33, h - 10, 26, 3);
  ctx.fillStyle = t.b;
  ctx.fillRect(w - 33, 7, 26, 3);
  ctx.fillRect(7, h - 10, 26, 3);
  // corner bolts
  for (const [bx, by] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) {
    ctx.fillStyle = '#0a0e18';
    ctx.beginPath();
    ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.a;
    ctx.beginPath();
    ctx.arc(bx, by, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header microtext strip
  ctx.font = 'bold 8px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = t.a;
  ctx.globalAlpha = 0.8;
  ctx.fillText(`LIVE // SIG-${String(variant + 1).padStart(3, '0')} // 24H`, 22, 24);
  ctx.textAlign = 'right';
  ctx.fillText('CH-09', w - 22, 24);
  ctx.globalAlpha = 1;

  // Big title fitted inside the panel with chromatic split + glow
  const maxTitleW = w - 44;
  let titleSize = 60;
  ctx.font = `bold ${titleSize}px Arial, Helvetica, sans-serif`;
  const tw0 = ctx.measureText(t.title).width;
  if (tw0 > maxTitleW) titleSize = Math.max(30, Math.floor(titleSize * (maxTitleW / tw0)));
  const titleFont = `bold ${titleSize}px Arial, Helvetica, sans-serif`;
  const titleY = 82;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = titleFont;
  // chromatic offset ghosts
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = t.b;
  ctx.fillText(t.title, w / 2 - 2.4, titleY + 1.4, maxTitleW);
  ctx.fillStyle = t.a;
  ctx.fillText(t.title, w / 2 + 2.4, titleY - 1.2, maxTitleW);
  ctx.globalAlpha = 1;
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#f6fcff';
  ctx.fillText(t.title, w / 2, titleY, maxTitleW);
  ctx.shadowBlur = 0;
  ctx.restore();

  // Divider bars top/bottom of title
  ctx.fillStyle = t.b;
  ctx.fillRect(26, titleY + titleSize * 0.48, w - 52, 3);
  ctx.fillStyle = t.a;
  ctx.fillRect(26, titleY + titleSize * 0.48 + 3, w - 52, 1.4);
  ctx.globalAlpha = 0.45;
  for (let x = 26; x < w - 26; x += 12) {
    ctx.fillRect(x, titleY - titleSize * 0.52, 5, 1.4);
  }
  ctx.globalAlpha = 1;

  // Subtitle fitted
  let subSize = 23;
  ctx.font = `bold ${subSize}px Arial, Helvetica, sans-serif`;
  const sw0 = ctx.measureText(t.sub).width;
  if (sw0 > w - 54) subSize = Math.max(12, Math.floor(subSize * ((w - 54) / sw0)));
  ctx.save();
  ctx.font = `bold ${subSize}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = t.b;
  ctx.shadowBlur = 8;
  ctx.fillStyle = t.b;
  ctx.fillText(t.sub, w / 2, 180, w - 46);
  ctx.restore();

  // Tech glyph strip
  ctx.save();
  ctx.shadowColor = t.b;
  ctx.shadowBlur = 6;
  drawTechGlyphs(ctx, rng, 30, 206, w - 60, 34, t.b, 6);
  ctx.restore();

  // Stylised holo product motif: radar rings + diamond core + orbit pips
  ctx.save();
  ctx.translate(w / 2, 286);
  ctx.strokeStyle = t.a;
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.9 - i * 0.18;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + i * 13, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = t.b;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0.2, Math.PI - 0.4);
  ctx.stroke();
  // diamond core
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.a;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(11, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eaffff';
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(5, 0);
  ctx.lineTo(0, 5);
  ctx.lineTo(-5, 0);
  ctx.closePath();
  ctx.fill();
  // orbit pips
  ctx.fillStyle = t.b;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 54, Math.sin(a) * 20, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Micro data rows + barcode block
  ctx.fillStyle = t.a;
  for (let i = 0; i < 3; i++) {
    const yy = 330 + i * 6;
    ctx.globalAlpha = 0.35 - i * 0.07;
    ctx.fillRect(26, yy, 70 + rng() * 34, 2);
  }
  ctx.globalAlpha = 0.55;
  const bx = w - 86;
  for (let i = 0; i < 20; i++) {
    const bw = 1 + (rng() > 0.55 ? 1 : 0) * 1.4;
    ctx.fillStyle = i % 2 === 0 ? t.a : '#e8f8ff';
    ctx.fillRect(bx + i * 2.9, 326, bw, 16);
  }
  ctx.globalAlpha = 1;

  // Tag pill
  ctx.save();
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 12;
  const pillW = 124;
  const pillX = w / 2 - pillW / 2;
  const pillY = 346;
  const pillG = ctx.createLinearGradient(0, pillY, 0, pillY + 28);
  pillG.addColorStop(0, t.a);
  pillG.addColorStop(1, t.b);
  ctx.fillStyle = pillG;
  roundRect(ctx, pillX, pillY, pillW, 28, 6);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(pillX + 4, pillY + 2, pillW - 8, 1.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  roundRect(ctx, pillX + 1.5, pillY + 1.5, pillW - 3, 25, 5);
  ctx.stroke();
  ctx.fillStyle = '#05070c';
  ctx.font = 'bold 18px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.tag, w / 2, pillY + 14, pillW - 20);

  // Surface wear / dust spots + military scanlines + glitch tears
  for (let i = 0; i < 14; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 10 + rng() * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.4);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? t.a : t.b;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(rng() * w * 0.6, 24 + rng() * (h - 48), 20 + rng() * 70, 1.6 + rng() * 1.8);
  }
  ctx.globalAlpha = 1;

  // Vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  return finishTexture(canvas);
}

/** Warning sign for district kill hazards (striped border, hazard label). */
export function createHazardSignTexture(label, accent = '#ffcf3f', sub = 'DANGER // AREA') {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32((label.length * 733 + accent.length * 97 + 511) >>> 0);

  // Dark metal plate base with subtle vertical falloff
  const plateBg = ctx.createLinearGradient(0, 0, 0, h);
  plateBg.addColorStop(0, '#12151b');
  plateBg.addColorStop(0.5, '#0c0e13');
  plateBg.addColorStop(1, '#07090c');
  ctx.fillStyle = plateBg;
  ctx.fillRect(0, 0, w, h);

  // Brushed metal streaks + plate seams
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = rng() > 0.5 ? `rgba(170,200,235,${0.025 + rng() * 0.05})` : `rgba(0,0,0,${0.08 + rng() * 0.12})`;
    ctx.fillRect(rng() * w, rng() * h, 10 + rng() * 56, 0.6 + rng() * 1.2);
  }
  ctx.fillStyle = 'rgba(170,200,235,0.08)';
  ctx.fillRect(10, 34, w - 20, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(10, 35.4, w - 20, 1.2);

  // Hazard stripe border (top + bottom) with paint shading and wear
  const stripeH = 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, stripeH);
  ctx.rect(0, h - stripeH, w, stripeH);
  ctx.clip();
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#12130f';
  const period = 32;
  for (let x = -h; x < w + h; x += period * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + period, 0);
    ctx.lineTo(x + period + stripeH, stripeH);
    ctx.lineTo(x + stripeH, stripeH);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, h - stripeH);
    ctx.lineTo(x + period, h - stripeH);
    ctx.lineTo(x + period + stripeH, h);
    ctx.lineTo(x + stripeH, h);
    ctx.closePath();
    ctx.fill();
  }
  // stripe shading + wear
  const stripeSheen = ctx.createLinearGradient(0, 0, 0, stripeH);
  stripeSheen.addColorStop(0, 'rgba(255,248,206,0.28)');
  stripeSheen.addColorStop(0.5, 'rgba(0,0,0,0)');
  stripeSheen.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = stripeSheen;
  ctx.fillRect(0, 0, w, stripeH);
  ctx.fillStyle = stripeSheen;
  ctx.fillRect(0, h - stripeH, w, stripeH);
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.14 + rng() * 0.3;
    ctx.fillStyle = rng() > 0.5 ? '#1a1b16' : '#5f5a42';
    ctx.fillRect(rng() * w, rng() < 0.5 ? rng() * stripeH : h - stripeH + rng() * stripeH, 2 + rng() * 10, 1 + rng() * 2.4);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // dark top/bottom edge lines
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, 0, w, 2);
  ctx.fillRect(0, h - 2, w, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 2, w, 1);
  ctx.fillRect(0, h - 3, w, 1);

  // Accent inner border with glow + corner brackets
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 9;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.4;
  ctx.strokeRect(10, stripeH + 8, w - 20, h - (stripeH + 8) * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(13.5, stripeH + 11.5, w - 27, h - (stripeH + 11.5) * 2);
  // corners
  ctx.fillStyle = accent;
  ctx.fillRect(10, stripeH + 58, 3.4, 24);
  ctx.fillRect(w - 13.4, h - stripeH - 82, 3.4, 24);
  // corner bolts
  for (const [bx, by] of [[20, 38], [w - 20, 38], [20, h - 38], [w - 20, h - 38]]) {
    ctx.fillStyle = 'rgba(2,4,6,0.9)';
    ctx.beginPath();
    ctx.arc(bx + 0.8, by + 0.9, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a4adb6';
    ctx.beginPath();
    ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(bx - 0.7, by - 0.7, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warning triangle icon with layered borders + glow
  ctx.save();
  ctx.translate(72, h / 2 + 2);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(38, 30);
  ctx.lineTo(-38, 30);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(20,20,16,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(32, 26);
  ctx.lineTo(-32, 26);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(38, 30);
  ctx.lineTo(26, 30);
  ctx.lineTo(0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0c0d10';
  ctx.font = 'bold 46px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 8);
  ctx.restore();

  // Label fitted to available space
  const maxLabelW = w - 162;
  let labelSize = 46;
  ctx.font = `bold ${labelSize}px Arial, Helvetica, sans-serif`;
  const lw0 = ctx.measureText(label).width;
  if (lw0 > maxLabelW) labelSize = Math.max(22, Math.floor(labelSize * (maxLabelW / lw0)));
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = accent;
  ctx.font = `bold ${labelSize}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 130, h * 0.43, maxLabelW);
  ctx.restore();
  // label dark outline under-glow for crispness
  ctx.fillStyle = '#d7dce2';
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(sub, 132, h * 0.7, maxLabelW);

  // Microtext + corner chevrons
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.7;
  ctx.font = '700 9px "Courier New", monospace';
  ctx.fillText('RESTRICTED // HAZARD ZONE // KEEP OUT', 132, h - 30, maxLabelW);
  ctx.globalAlpha = 1;
  // Right-side diagonal chevrons
  ctx.save();
  ctx.translate(w - 34, h / 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-8, -14 + i * 10);
    ctx.lineTo(2, -6 + i * 10);
    ctx.lineTo(-8, 2 + i * 10);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Grime / scratches / scanlines
  for (let i = 0; i < 44; i++) {
    ctx.globalAlpha = 0.06 + rng() * 0.12;
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.save();
    ctx.translate(rng() * w, rng() * h);
    ctx.rotate((rng() - 0.5) * 0.7);
    ctx.fillRect(-10 - rng() * 18, -1, 20 + rng() * 36, 1 + rng() * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // grime clouds
  for (let i = 0; i < 6; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 26 + rng() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.2);
  // Edge AO
  const edge = ctx.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(255,255,255,0.08)');
  edge.addColorStop(0.08, 'rgba(0,0,0,0)');
  edge.addColorStop(0.92, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  applySurfaceNoise(ctx, w, {
    seed: (label.length * 733 + accent.length * 97) | 0,
    cells: 8,
    octaves: 3,
    coarse: 0.34,
    contrast: 1.12,
    grain: 0.12,
    grainSeed: 211,
  });

  return finishTexture(canvas);
}

/** White-on-transparent ground zone decal (ring + chevrons + bang), tinted in world. */
export function createHazardZoneTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const rng = mulberry32(9241);
  ctx.clearRect(0, 0, size, size);

  // Soft outer halo ring
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.6)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 14;
  ctx.setLineDash([46, 22]);
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Outer hairline ring + tick marks
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 247, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 4 === 0;
    ctx.strokeStyle = `rgba(255,255,255,${major ? 0.62 : 0.3})`;
    ctx.lineWidth = major ? 3.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (major ? 238 : 242), cy + Math.sin(a) * (major ? 238 : 242));
    ctx.lineTo(cx + Math.cos(a) * 248, cy + Math.sin(a) * 248);
    ctx.stroke();
  }

  // Inner broken ring + dotted ring
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(cx, cy, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Chevrons around the inner ring (two ranks: bright inner + dim outer)
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 208, cy + Math.sin(a) * 208);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(13, 8);
    ctx.lineTo(-13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.PI / 24;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 278, cy + Math.sin(a) * 278);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, 4.5);
    ctx.lineTo(-7, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Cardinal tick crosshairs + small diamonds
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'butt';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102);
    ctx.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160);
    ctx.rotate(a + Math.PI / 4);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
  }
  // inner dashed ring
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Centre hazard diamond with double stroke
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.86)';
  ctx.lineWidth = 10;
  ctx.strokeRect(-62, -62, 124, 124);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-74, -74, 148, 148);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(-56, -56, 112, 112);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.7)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 120px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', cx, cy + 6);
  ctx.restore();

  // Paint wear: score marks and eroded flecks (destination-out keeps alpha)
  for (let i = 0; i < 34; i++) {
    const a = rng() * Math.PI * 2;
    const rr = 70 + rng() * 175;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    ctx.rotate(rng() * Math.PI);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 0.12 + rng() * 0.22;
    ctx.fillStyle = '#000';
    ctx.fillRect(-6 - rng() * 16, -1.4, 12 + rng() * 32, 2 + rng() * 2.4);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 1 + rng() * 4;
    const h = 1 + rng() * 2;
    ctx.globalAlpha = 0.1 + rng() * 0.3;
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  return finishTexture(canvas);
}

/** Lit vertical signage strip for skyline holo towers (opaque, merges). */
export function createHoloTowerTexture(accent = '#35e6ff') {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(0x51a7 + accent.length * 13);

  // Deep holo tower gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070c1a');
  bg.addColorStop(0.5, '#0c1730');
  bg.addColorStop(1, '#04060d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Vertical light columns / holo scan beams
  for (let i = 0; i < 5; i++) {
    const x = 14 + rng() * (w - 28);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, accent);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.12 + rng() * 0.1;
    ctx.fillStyle = g;
    ctx.fillRect(x, 20, 1.4 + rng() * 2.6, h - 40);
  }
  ctx.globalAlpha = 1;

  // Fine horizontal circuit hatching
  ctx.strokeStyle = 'rgba(130,170,230,0.08)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }

  // Outer glowing frame + inner hairline
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.shadowBlur = 5;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(13, 13, w - 26, h - 26);
  ctx.restore();
  ctx.globalAlpha = 1;

  // Crown / base cap bands with segment ticks
  const cap = (y, top) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, top ? '#e9fbff' : accent);
    g.addColorStop(0.5, accent);
    g.addColorStop(1, top ? '#0b1626' : '#e9fbff');
    ctx.fillStyle = g;
    ctx.fillRect(8, y, w - 16, 12);
    ctx.fillStyle = 'rgba(4,8,14,0.7)';
    for (let x = 14; x < w - 12; x += 12) ctx.fillRect(x, y + 2, 5, 8);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, top ? 0 : h - 6, w, 6);
    ctx.globalAlpha = 1;
  };
  cap(20, true);
  cap(h - 32, false);

  // Window rungs with varied lit / dim / half states
  for (let y = 46; y < h - 46; y += 22) {
    const roll = rng();
    const lit = roll > 0.24;
    const half = roll > 0.82;
    const segs = 3;
    const sw = (w - 40) / segs;
    for (let k = 0; k < segs; k++) {
      const on = lit && (!half || k < 2);
      ctx.fillStyle = on
        ? accent
        : `rgba(72,96,136,${0.24 + rng() * 0.14})`;
      ctx.globalAlpha = on ? 0.55 + rng() * 0.4 : 1;
      ctx.fillRect(20 + k * sw + 1.5, y, sw - 4, 7);
      if (on) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(20 + k * sw + 1.5, y, sw - 4, 1.4);
      }
    }
    ctx.globalAlpha = 1;
    // thin divider below rung
    ctx.fillStyle = 'rgba(4,8,16,0.55)';
    ctx.fillRect(18, y + 9, w - 36, 1.4);
  }

  // Vertical accent spine + node pips
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.2;
  for (let y = 42; y < h - 40; y += 22) {
    ctx.beginPath();
    ctx.moveTo(w - 15, y);
    ctx.lineTo(w - 15, y + 14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Vertical glyph blocks
  for (let i = 0; i < 4; i++) {
    const gy = 92 + i * 94;
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 6;
    ctx.fillStyle = 'rgba(4,8,16,0.78)';
    roundRect(ctx, 16, gy - 6, w - 32, 48, 4);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    roundRect(ctx, 16, gy - 6, w - 32, 48, 4);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawTechGlyphs(ctx, rng, 22, gy, w - 44, 34, accent, 2);
    ctx.restore();
  }

  // Antenna / data chevrons near bottom
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const yy = h - 96 + i * 9;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 20, yy + 6);
    ctx.lineTo(w / 2, yy);
    ctx.lineTo(w / 2 + 20, yy + 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Scanlines + grime streaks
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.3);
  for (let i = 0; i < 12; i++) {
    const x = rng() * w;
    const y = rng() * h * 0.7;
    const len = 20 + rng() * 70;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(0,0,0,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rng() * 2.4, len);
  }

  // Edge shading
  const edge = ctx.createLinearGradient(0, 0, w, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.32)');
  edge.addColorStop(0.12, 'rgba(0,0,0,0)');
  edge.addColorStop(0.88, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  applySurfaceNoise(ctx, w, {
    seed: 0x51a7 + accent.length * 17,
    cells: 6,
    octaves: 3,
    coarse: 0.32,
    contrast: 1.12,
    grain: 0.1,
    grainSeed: 223,
  });

  return finishTexture(canvas);
}

/** Tall vertical neon blade sign (stacked glyph letters, double neon frame). */
export function createBladeSignTexture(label, accent = '#35e6ff', accent2 = '#ff4fd8', variant = 0) {
  const w = 160;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32((label.length * 613 + accent.length * 53 + variant * 97) >>> 0);

  // Deep gradient panel
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b16');
  bg.addColorStop(0.45, '#0d1328');
  bg.addColorStop(0.8, '#0a0d1d');
  bg.addColorStop(1, '#04060e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Horizontal circuit hatch + faint vertical grid
  ctx.strokeStyle = 'rgba(120,160,220,0.09)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,160,220,0.05)';
  for (let x = 0; x < w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  // Vertical light wash down the centre
  const wash = ctx.createLinearGradient(0, 20, 0, h - 20);
  wash.addColorStop(0, 'rgba(255,255,255,0)');
  wash.addColorStop(0.5, accent);
  wash.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = wash;
  ctx.fillRect(w / 2 - 26, 20, 52, h - 40);
  ctx.globalAlpha = 1;

  // Outer housing bevel
  ctx.strokeStyle = 'rgba(2,3,7,0.9)';
  ctx.lineWidth = 9;
  ctx.strokeRect(4.5, 4.5, w - 9, h - 9);

  // Double neon border with layered glow + white-hot core
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 20;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.shadowBlur = 8;
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3.6;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.74)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.shadowColor = accent2;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = accent2;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.restore();

  // Corner notches
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 26, 6);
  ctx.fillRect(w - 26, h - 6, 26, 6);
  ctx.fillStyle = accent2;
  ctx.fillRect(w - 26, 0, 26, 6);
  ctx.fillRect(0, h - 6, 26, 6);

  // Mounting brackets with bolts on both edges
  for (const by of [44, 254, 462]) {
    for (const side of [0, 1]) {
      const bx = side === 0 ? 2 : w - 12;
      ctx.fillStyle = 'rgba(4,6,10,0.92)';
      ctx.fillRect(bx, by, 10, 18);
      ctx.fillStyle = 'rgba(160,180,205,0.4)';
      ctx.fillRect(bx, by, 10, 1.6);
      ctx.fillStyle = '#9aa6b4';
      ctx.beginPath();
      ctx.arc(bx + 5, by + 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(bx + 4.2, by + 8.2, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top icon cluster: double chevrons + diamond core + micro ticks
  ctx.fillStyle = accent;
  ctx.fillRect(26, 30, w - 52, 3.4);
  ctx.fillRect(26, 38, w - 52, 1.6);
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 - 22, 48 + i * 9);
    ctx.lineTo(w / 2, 40 + i * 9);
    ctx.lineTo(w / 2 + 22, 48 + i * 9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(w / 2, 66);
  ctx.lineTo(w / 2 + 18, 84);
  ctx.lineTo(w / 2, 102);
  ctx.lineTo(w / 2 - 18, 84);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = accent2;
  ctx.fillRect(w / 2 - 4, 78, 8, 12);
  ctx.restore();
  // side ticks near icon
  ctx.fillStyle = accent2;
  ctx.fillRect(26, 72, 16, 1.6);
  ctx.fillRect(w - 42, 72, 16, 1.6);
  ctx.fillRect(26, 96, 16, 1.6);
  ctx.fillRect(w - 42, 96, 16, 1.6);

  // Stacked letters, each with glow + white core + chromatic echo
  const chars = [...label.toUpperCase()].filter((ch) => ch !== ' ').slice(0, 7);
  const rows = Math.max(chars.length, 1);
  const top = 112;
  const bottom = h - 102;
  const step = (bottom - top) / rows;
  const fontSize = Math.min(58, Math.max(24, Math.floor(step * 0.82)));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
  for (let i = 0; i < chars.length; i++) {
    const y = top + step * (i + 0.5);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(160,200,255,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(28, top + step * i);
      ctx.lineTo(w - 28, top + step * i);
      ctx.stroke();
      ctx.fillStyle = accent2;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(28, top + step * i - 0.6, 8, 1.2);
      ctx.fillRect(w - 36, top + step * i - 0.6, 8, 1.2);
      ctx.globalAlpha = 1;
    }
    // chromatic ghosts
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = accent2;
    ctx.fillText(chars[i], w / 2 + 2.4, y + 1.8);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = accent;
    ctx.fillText(chars[i], w / 2, y);
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#f8fcff';
    ctx.fillText(chars[i], w / 2, y);
    ctx.restore();
    // small side index ticks per row
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(27, y - 2, 6, 4);
    ctx.fillRect(w - 33, y - 2, 6, 4);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Bottom divider + glyph strip
  ctx.fillStyle = accent2;
  ctx.fillRect(24, h - 92, w - 48, 2.6);
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 6;
  drawTechGlyphs(ctx, rng, 26, h - 84, w - 52, 26, accent, 3);
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.fillRect(24, h - 50, w - 48, 2.6);
  // tiny status dots
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 0 ? accent : 'rgba(140,170,210,0.5)';
    ctx.beginPath();
    ctx.arc(38 + i * 10, h - 38, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(200,224,255,0.5)';
  ctx.fillRect(w - 66, h - 40, 28, 3);

  // Rain streaks, grime & scanlines
  for (let i = 0; i < 22; i++) {
    const x = rng() * w;
    const y = rng() * h * 0.7;
    const len = 18 + rng() * 70;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(2,4,8,0.32)');
    g.addColorStop(1, 'rgba(2,4,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rng() * 2.2, len);
  }
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(200,228,255,0.06)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 12, 0.7 + rng() * 1.2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.4);

  applySurfaceNoise(ctx, w, {
    seed: (label.length * 613 + accent.length * 53 + variant * 97 + 19) | 0,
    cells: 6,
    octaves: 3,
    coarse: 0.32,
    contrast: 1.12,
    grain: 0.1,
    grainSeed: 227,
  });

  return finishTexture(canvas);
}

/** Repeating horizontal neon marquee / LED fascia band. */
export function createMarqueeBandTexture(accent = '#35e6ff', accent2 = '#ff4fd8', variant = 0) {
  const w = 512;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32((0x4d17 + variant * 733 + accent.length * 29) >>> 0);

  // Dark LED fascia panel
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b15');
  bg.addColorStop(0.5, '#101a30');
  bg.addColorStop(1, '#06080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // LED dot-matrix cell grid
  for (let y = 22; y < h - 20; y += 8) {
    for (let x = 4; x < w; x += 8) {
      const on = rng() > 0.72;
      ctx.fillStyle = on ? accent2 : 'rgba(90,120,160,0.16)';
      ctx.globalAlpha = on ? 0.16 + rng() * 0.22 : 1;
      ctx.fillRect(x, y, 2.4, 2.4);
    }
  }
  ctx.globalAlpha = 1;

  // Top + bottom metal rails with bevels
  const rail = (y, top) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 12);
    g.addColorStop(0, top ? '#d6dfe8' : '#7d8896');
    g.addColorStop(0.4, '#98a5b4');
    g.addColorStop(1, top ? '#3c4350' : '#242a33');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(0, y + 1, w, 1.3);
    ctx.fillStyle = 'rgba(2,4,8,0.7)';
    ctx.fillRect(0, y + (top ? 12 : -2), w, 2);
    for (let x = 14; x < w; x += 48) {
      ctx.fillStyle = 'rgba(6,8,12,0.72)';
      ctx.beginPath();
      ctx.arc(x + 0.8, y + 7, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b8c0c8';
      ctx.beginPath();
      ctx.arc(x, y + 6.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(x - 0.5, y + 5.7, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  rail(0, true);
  rail(h - 12, false);

  // Top + bottom neon rails with layered glow
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(0, 13, w, 8);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 6;
  ctx.fillRect(0, 14, w, 5);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillRect(0, 15.4, w, 1.5);
  ctx.restore();

  ctx.save();
  ctx.shadowColor = accent2;
  ctx.shadowBlur = 10;
  ctx.fillStyle = accent2;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 23, w, 2.4);
  ctx.fillRect(0, h - 26, w, 2.4);
  ctx.globalAlpha = 0.4;
  ctx.shadowBlur = 4;
  ctx.fillRect(0, 26, w, 1);
  ctx.fillRect(0, h - 28, w, 1);
  ctx.restore();
  ctx.globalAlpha = 1;

  // Running chevron / marquee arrows with glow + echo
  ctx.save();
  const period = 64;
  for (let x = -period; x < w + period; x += period) {
    const col = (Math.round(x / period) & 1) === 0 ? accent : accent2;
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = col;
    ctx.lineWidth = 9;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x + 10, 32);
    ctx.lineTo(x + 34, 48);
    ctx.lineTo(x + 10, 64);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, 32);
    ctx.lineTo(x + 34, 48);
    ctx.lineTo(x + 10, 64);
    ctx.stroke();
    ctx.restore();
    // trailing echo chevron
    ctx.globalAlpha = 0.46;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x - 10, 32);
    ctx.lineTo(x + 14, 48);
    ctx.lineTo(x - 10, 64);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // node block
    ctx.fillStyle = col;
    ctx.fillRect(x + 44, 40, 14, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x + 44, 40, 14, 2);
    ctx.fillStyle = 'rgba(2,4,8,0.55)';
    ctx.fillRect(x + 47, 45, 8, 6);
  }
  ctx.restore();

  // Alternating tick row + panel seams
  ctx.fillStyle = 'rgba(190,225,255,0.55)';
  for (let x = 0; x < w; x += 16) ctx.fillRect(x, 70, 7, 2.4);
  ctx.fillStyle = 'rgba(2,4,8,0.5)';
  for (let x = 0; x < w; x += 128) ctx.fillRect(x, 12, 1.5, h - 24);
  ctx.fillStyle = 'rgba(190,225,255,0.14)';
  for (let x = 0; x < w; x += 128) ctx.fillRect(x + 1.5, 12, 1, h - 24);

  // Light wear: scratches and grime
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rng() > 0.5 ? `rgba(220,236,255,${0.05 + rng() * 0.1})` : `rgba(0,0,0,${0.1 + rng() * 0.15})`;
    ctx.fillRect(rng() * w, 16 + rng() * (h - 30), 4 + rng() * 26, 0.6 + rng() * 1.2);
  }
  const grime = ctx.createLinearGradient(0, h - 30, 0, h);
  grime.addColorStop(0, 'rgba(8,8,10,0)');
  grime.addColorStop(1, 'rgba(8,8,10,0.4)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, h - 30, w, 30);

  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.3);

  return finishTexture(canvas);
}

/** Lit street-level storefront / shopfront glass with neon fascia. */
export function createShopfrontTexture(label, accent = '#35e6ff', accent2 = '#ffb24a', variant = 0) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32((0x7a11 + variant * 419 + label.length * 31) >>> 0);

  // Dark masonry / steel storefront base
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0c121e');
  bg.addColorStop(0.5, '#0a0e18');
  bg.addColorStop(1, '#05070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // wall courses / panel seams behind glazing
  for (let y = 12; y < h; y += 28) {
    ctx.fillStyle = 'rgba(120,150,190,0.06)';
    ctx.fillRect(0, y, w, 1.2);
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rng() > 0.5 ? `rgba(160,190,230,${0.03 + rng() * 0.05})` : `rgba(0,0,0,${0.1 + rng() * 0.12})`;
    ctx.fillRect(rng() * w, rng() * h, 6 + rng() * 30, 0.8 + rng() * 1.4);
  }

  // Fascia sign band (brushed metal panel + bevel)
  const fascia = ctx.createLinearGradient(0, 6, 0, 66);
  fascia.addColorStop(0, '#1a2231');
  fascia.addColorStop(0.45, '#0c1320');
  fascia.addColorStop(1, '#070b13');
  ctx.fillStyle = fascia;
  roundRect(ctx, 8, 6, w - 16, 62, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,214,255,0.16)';
  ctx.fillRect(12, 7.4, w - 24, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(12, 65, w - 24, 2.4);
  // fascia bolts
  for (const bx of [18, w - 18]) {
    for (const by of [16, 58]) {
      ctx.fillStyle = 'rgba(2,4,8,0.9)';
      ctx.beginPath();
      ctx.arc(bx + 0.7, by + 0.8, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9aa6b4';
      ctx.beginPath();
      ctx.arc(bx, by, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(bx - 0.5, by - 0.5, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Neon fascia frame with layered glow + white core
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 7;
  roundRect(ctx, 11, 9, w - 22, 56, 3);
  ctx.stroke();
  ctx.shadowBlur = 6;
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3;
  roundRect(ctx, 11, 9, w - 22, 56, 3);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.1;
  roundRect(ctx, 11, 9, w - 22, 56, 3);
  ctx.stroke();
  ctx.restore();

  // Fascia label, fitted, with glow + drop shadow
  let fsize = 36;
  ctx.font = `bold ${fsize}px Arial, Helvetica, sans-serif`;
  const maxFw = w - 130;
  const fm = ctx.measureText(label).width;
  if (fm > maxFw) fsize = Math.max(18, Math.floor(fsize * (maxFw / fm)));
  ctx.save();
  ctx.font = `bold ${fsize}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillText(label, w / 2 + 2.4, 41, maxFw);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.fillText(label, w / 2, 39, maxFw);
  ctx.shadowBlur = 4;
  ctx.fillStyle = '#f8fcff';
  ctx.globalAlpha = 1;
  ctx.fillText(label, w / 2, 39, maxFw);
  ctx.restore();
  // small logo mark left of label
  ctx.save();
  ctx.translate(32, 38);
  ctx.strokeStyle = accent2;
  ctx.fillStyle = accent2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
  ctx.restore();

  // Glowing interior glazing
  const gx = 18;
  const gy = 78;
  const gw = w - 36;
  const gh = h - gy - 22;
  const glass = ctx.createLinearGradient(0, gy, 0, gy + gh);
  glass.addColorStop(0, accent2);
  glass.addColorStop(0.34, '#8a5a34');
  glass.addColorStop(0.68, '#3a2a34');
  glass.addColorStop(1, '#12131c');
  ctx.save();
  ctx.shadowColor = accent2;
  ctx.shadowBlur = 20;
  ctx.fillStyle = glass;
  ctx.fillRect(gx, gy, gw, gh);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();

  // Warm interior depth gradient + ceiling band
  const ceilG = ctx.createLinearGradient(0, gy, 0, gy + 26);
  ceilG.addColorStop(0, 'rgba(10,8,10,0.6)');
  ceilG.addColorStop(1, 'rgba(10,8,10,0)');
  ctx.fillStyle = ceilG;
  ctx.fillRect(gx, gy, gw, 26);

  // Back-wall shelves with product silhouettes
  for (let s = 0; s < 3; s++) {
    const sy = gy + 34 + s * 26;
    ctx.fillStyle = 'rgba(26,18,14,0.5)';
    ctx.fillRect(gx + 26, sy + 17, gw - 120, 3);
    ctx.fillStyle = 'rgba(255,224,176,0.26)';
    ctx.fillRect(gx + 26, sy + 17, gw - 120, 1);
    for (let i = 0; i < 9; i++) {
      const ix = gx + 32 + i * ((gw - 140) / 9) + rng() * 4;
      const iw = 8 + rng() * 9;
      const ih = 8 + rng() * 9;
      ctx.fillStyle = `rgba(${20 + rng() * 40 | 0},${14 + rng() * 20 | 0},${12 + rng() * 16 | 0},0.72)`;
      ctx.fillRect(ix, sy + 17 - ih, iw, ih);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,214,150,0.45)' : 'rgba(120,210,235,0.32)';
      ctx.fillRect(ix + 1, sy + 17 - ih + 1.4, iw - 2, 1.6);
    }
  }

  // Counter / service bar + register silhouette
  ctx.fillStyle = 'rgba(10,10,16,0.78)';
  ctx.fillRect(gx, gy + gh - 22, gw, 22);
  ctx.fillStyle = 'rgba(255,214,150,0.2)';
  ctx.fillRect(gx, gy + gh - 22, gw, 1.4);
  ctx.fillStyle = 'rgba(12,12,18,0.86)';
  ctx.fillRect(gx + 250, gy + gh - 38, 44, 18);
  ctx.fillStyle = 'rgba(120,220,255,0.36)';
  ctx.fillRect(gx + 255, gy + gh - 35, 18, 8);
  ctx.fillStyle = 'rgba(255,206,130,0.5)';
  ctx.fillRect(gx + 277, gy + gh - 35, 12, 6);

  // Hanging pendant lamps with glow cones
  for (let i = 0; i < 4; i++) {
    const lx = gx + 46 + i * ((gw - 80) / 3);
    ctx.strokeStyle = 'rgba(12,10,12,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx, gy);
    ctx.lineTo(lx, gy + 14);
    ctx.stroke();
    ctx.fillStyle = 'rgba(12,10,12,0.9)';
    ctx.beginPath();
    ctx.moveTo(lx - 8, gy + 20);
    ctx.lineTo(lx + 8, gy + 20);
    ctx.lineTo(lx + 4, gy + 13);
    ctx.lineTo(lx - 4, gy + 13);
    ctx.closePath();
    ctx.fill();
    const lg = ctx.createRadialGradient(lx, gy + 21, 0, lx, gy + 21, 14);
    lg.addColorStop(0, 'rgba(255,244,208,0.95)');
    lg.addColorStop(0.45, 'rgba(255,220,160,0.5)');
    lg.addColorStop(1, 'rgba(255,210,150,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, gy + 21, 14, 0, Math.PI * 2);
    ctx.fill();
    // downward light cone
    const cone = ctx.createLinearGradient(0, gy + 20, 0, gy + gh);
    cone.addColorStop(0, 'rgba(255,232,186,0.16)');
    cone.addColorStop(1, 'rgba(255,232,186,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 8, gy + 20);
    ctx.lineTo(lx + 8, gy + 20);
    ctx.lineTo(lx + 44, gy + gh);
    ctx.lineTo(lx - 44, gy + gh);
    ctx.closePath();
    ctx.fill();
  }

  // Mullions + door with frame, handle and kick plate
  ctx.fillStyle = '#070b12';
  for (let i = 1; i < 5; i++) {
    const mx = gx + (gw * i) / 5;
    ctx.fillRect(mx - 4, gy, 8, gh);
  }
  // door highlight between mullion 3 and 4
  const dx = gx + (gw * 3) / 5 + 4;
  const dw = gw / 5 - 8;
  ctx.strokeStyle = 'rgba(170,210,245,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(dx + 2, gy + 6, dw - 4, gh - 6);
  ctx.fillStyle = 'rgba(8,14,22,0.7)';
  ctx.fillRect(dx + 4, gy + 22, dw - 8, gh - 32);
  ctx.fillStyle = 'rgba(200,225,250,0.55)';
  ctx.fillRect(dx + dw - 13, gy + gh * 0.5, 3, 26);
  ctx.fillStyle = 'rgba(60,70,82,0.9)';
  ctx.fillRect(dx + 4, gy + gh - 20, dw - 8, 14);
  ctx.fillStyle = 'rgba(190,214,240,0.2)';
  ctx.fillRect(dx + 4, gy + gh - 20, dw - 8, 1.4);
  // mullion catch-lights
  for (let i = 1; i < 5; i++) {
    const mx = gx + (gw * i) / 5;
    ctx.fillStyle = 'rgba(190,222,255,0.34)';
    ctx.fillRect(mx - 3.2, gy, 1.2, gh);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(mx + 2.4, gy, 1.4, gh);
  }
  ctx.fillStyle = '#070b12';
  ctx.fillRect(gx, gy, gw, 7);

  // Glass glare streak + reflections + interior dirt at base
  ctx.fillStyle = 'rgba(190,225,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(gx + 26, gy + 8);
  ctx.lineTo(gx + 104, gy + 8);
  ctx.lineTo(gx + 42, gy + gh);
  ctx.lineTo(gx - 34, gy + gh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(190,225,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(gx + 150, gy + 8);
  ctx.lineTo(gx + 190, gy + 8);
  ctx.lineTo(gx + 128, gy + gh);
  ctx.lineTo(gx + 88, gy + gh);
  ctx.closePath();
  ctx.fill();
  const glassDirt = ctx.createLinearGradient(0, gy + gh * 0.7, 0, gy + gh);
  glassDirt.addColorStop(0, 'rgba(6,8,12,0)');
  glassDirt.addColorStop(1, 'rgba(6,8,12,0.42)');
  ctx.fillStyle = glassDirt;
  ctx.fillRect(gx, gy + gh * 0.7, gw, gh * 0.3);
  ctx.restore();

  // Neon window frame with layered glow
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 8;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.shadowBlur = 5;
  ctx.globalAlpha = 1;
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.74)';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.restore();

  // Sidewalk / threshold strip below the window
  const base = ctx.createLinearGradient(0, h - 20, 0, h);
  base.addColorStop(0, '#1a1f27');
  base.addColorStop(1, '#0a0c11');
  ctx.fillStyle = base;
  ctx.fillRect(0, h - 20, w, 20);
  ctx.fillStyle = 'rgba(180,214,255,0.14)';
  ctx.fillRect(0, h - 20, w, 1.4);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = 'rgba(140,160,185,0.16)';
    ctx.fillRect(rng() * w, h - 17 + rng() * 12, 10 + rng() * 30, 1.4);
  }
  // hazard strips at the threshold ends
  ctx.fillStyle = accent2;
  ctx.fillRect(12, h - 14, 22, 4);
  ctx.fillRect(w - 34, h - 14, 22, 4);
  ctx.fillStyle = 'rgba(8,10,14,0.8)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(15 + i * 5, h - 14, 2.4, 4);
    ctx.fillRect(w - 31 + i * 5, h - 14, 2.4, 4);
  }

  // Glyph strip + microtext under fascia
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 4;
  drawTechGlyphs(ctx, rng, 26, 68, w - 52, 9, accent, 14);
  ctx.restore();
  ctx.fillStyle = 'rgba(220,238,255,0.42)';
  ctx.font = '700 7px "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`UNIT ${String(variant + 1).padStart(2, '0')} // HARBOR ROW`, w - 22, 70);

  // Grime streaks, edge wear, subtle scanlines & noise
  for (let i = 0; i < 16; i++) {
    const x = rng() * w;
    const y = rng() * h * 0.5;
    const len = 16 + rng() * 50;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(2,4,8,0.24)');
    g.addColorStop(1, 'rgba(2,4,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rng() * 2.4, len);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.2);

  drawEdgeShading(ctx, w, { top: 0.1, bottom: 0.16, side: 0.06, bevel: 0.05, corner: 0.1 });

  applySurfaceNoise(ctx, w, {
    seed: (0x7a11 + variant * 419 + label.length * 31) | 0,
    cells: 6,
    octaves: 3,
    coarse: 0.3,
    contrast: 1.1,
    grain: 0.1,
    grainSeed: 233,
  });

  return finishTexture(canvas);
}
