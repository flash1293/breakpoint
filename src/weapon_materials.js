import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// ---------------------------------------------------------------------------
// Procedural material kit for the seven first-person weapon viewmodels.
//
// Every map is generated once from seeded Canvas2D canvases and shared through
// a module-level cache: 13 textures (256-512px) cover the gunmetal bodywork,
// polymer grips, chipped paint, copper windings, emissive coil/vial patterns,
// hazard stripes and a label atlas used by all weapons.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;

export const WEAPON_TEXTURE_KEYS = [
  'metalAlbedo',
  'metalBump',
  'metalORM',
  'polymerAlbedo',
  'polymerBump',
  'paintAlbedo',
  'paintBump',
  'coilAlbedo',
  'coilBump',
  'emissiveCoils',
  'emissiveCore',
  'hazardStripes',
  'labelAtlas',
];

// Atlas cells are 256x64 in a 2-column x 4-row 512x256 sheet.
export const WEAPON_LABEL_CELLS = {
  rocket: 0,
  nailer: 1,
  grenade: 2,
  seeker: 3,
  laser: 4,
  railgun: 5,
  gravity: 6,
  warning: 7,
};

const LABEL_SPECS = [
  { title: 'R-6 LAUNCHER', sub: '84MM HEAT // DEMOLITION', accent: '#ff7a2c', serial: 'SER 06-4172', danger: true },
  { title: 'NAILER SMG', sub: '9MM CASELESS // 36 RDS', accent: '#ffb23a', serial: 'SER 77-1029', danger: false },
  { title: 'GL-4 CLUSTER', sub: '40MM // 4-SHOT DRUM', accent: '#ffd24a', serial: 'SER 40-2280', danger: true },
  { title: 'WASP SEEKER', sub: 'FIRE & FORGET // 4 RDS', accent: '#a67dff', serial: 'SER 22-0931', danger: true },
  { title: 'ARC-7 LANCE', sub: 'OVERLOAD BEAM // CLASS IV', accent: '#4fe9ff', serial: 'SER 07-5510', danger: true },
  { title: 'M-99 LANCET', sub: 'RAIL // 5 ROUND', accent: '#ffe2a0', serial: 'SER 99-0348', danger: true },
  { title: 'GRV-2 SINGULARITY', sub: 'GRAVITIC // CLASS X', accent: '#c9a8ff', serial: 'SER 02-7719', danger: true },
  { title: 'CAUTION', sub: 'HIGH VOLTAGE // KEEP CLEAR', accent: '#ffcf3f', serial: 'LOT 22-B', danger: true },
];

// ---- canvas / texture plumbing --------------------------------------------

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, name, { srgb = true, repeat = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.name = `weapon:${name}`;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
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

// ---- periodic noise --------------------------------------------------------

function hash2i(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2(x, y, px, py, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % px) + px) % px;
  const iy0 = ((y0 % py) + py) % py;
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;
  const a = hash2i(ix0, iy0, seed);
  const b = hash2i(ix1, iy0, seed);
  const c = hash2i(ix0, iy1, seed);
  const d = hash2i(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm2(u, v, cx, cy, octaves, seed) {
  let val = 0;
  let amp = 0.5;
  let norm = 0;
  let mx = cx;
  let my = cy;
  for (let o = 0; o < octaves; o++) {
    val += valueNoise2(u * mx, v * my, mx, my, seed + o * 137) * amp;
    norm += amp;
    amp *= 0.5;
    mx *= 2;
    my *= 2;
  }
  return val / norm;
}

const noiseTileCache = new Map();

/** Low-res seamless fBm tile (grayscale) reused for canvas overlays. */
function noiseTile(seed, cells = 8, octaves = 3, contrast = 1, res = 128) {
  const key = `${seed}|${cells}|${octaves}|${contrast}|${res}`;
  const hit = noiseTileCache.get(key);
  if (hit) return hit;
  const cv = makeCanvas(res, res);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(res, res);
  const data = img.data;
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const v = fbm2(x / res, y / res, cells, cells, octaves, seed);
      const g = Math.max(0, Math.min(255, Math.round(128 + (v - 0.5) * 255 * contrast)));
      const i = (y * res + x) * 4;
      data[i] = g;
      data[i + 1] = g;
      data[i + 2] = g;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  noiseTileCache.set(key, cv);
  return cv;
}

function fillNoiseTile(ctx, w, h, { seed, cells = 8, octaves = 3, contrast = 1, alpha = 0.35, mode = 'soft-light', res = 128 }) {
  const tile = noiseTile(seed, cells, octaves, contrast, res);
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (let y = 0; y < h; y += res) {
    for (let x = 0; x < w; x += res) ctx.drawImage(tile, x, y);
  }
  ctx.restore();
}

// ---- shared 2D drawing helpers --------------------------------------------

function wrappedDisc(ctx, size, x, y, r, stops) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * size;
      const py = y + dy * size;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      for (const [at, color] of stops) g.addColorStop(at, color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
  }
}

function wrappedPolygon(ctx, size, x, y, radius, rng, fill, stroke = null) {
  const n = 6 + ((rng() * 4) | 0);
  const pts = [];
  const rot = rng() * TAU;
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * TAU;
    const rr = radius * (0.55 + rng() * 0.65);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (0.65 + rng() * 0.5)]);
  }
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * size;
      const py = y + dy * size;
      if (px + radius < 0 || px - radius > size || py + radius < 0 || py - radius > size) continue;
      ctx.beginPath();
      pts.forEach(([ox, oy], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy)));
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
}

function drawRivetAlbedo(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.12, x, y, r);
  g.addColorStop(0, 'rgba(238,242,246,0.95)');
  g.addColorStop(0.5, 'rgba(142,148,154,0.95)');
  g.addColorStop(1, 'rgba(28,30,34,0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,13,15,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y - r * 0.15);
  ctx.lineTo(x + r * 0.6, y + r * 0.2);
  ctx.stroke();
}

function drawRivetBump(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(245,245,245,1)');
  g.addColorStop(0.72, 'rgba(170,170,170,1)');
  g.addColorStop(0.86, 'rgba(40,40,40,1)');
  g.addColorStop(1, 'rgba(128,128,128,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.15, 0, TAU);
  ctx.fill();
}

function drawRivetORM(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,120,255,0.95)');
  g.addColorStop(0.7, 'rgba(210,150,245,0.9)');
  g.addColorStop(0.9, 'rgba(70,235,120,0.85)');
  g.addColorStop(1, 'rgba(128,190,220,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.15, 0, TAU);
  ctx.fill();
}

// ---- metal set (albedo + bump + ORM) --------------------------------------

function buildMetalCanvases() {
  const S = 512;
  const albedo = makeCanvas(S);
  const bump = makeCanvas(S);
  const orm = makeCanvas(S);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');
  const octx = orm.getContext('2d');
  const aimg = actx.createImageData(S, S);
  const bimg = bctx.createImageData(S, S);
  const oimg = octx.createImageData(S, S);
  const ad = aimg.data;
  const bd = bimg.data;
  const od = oimg.data;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = (y * S + x) * 4;
      const mott = fbm2(u, v, 4, 4, 4, 11);
      // Crossed fine brushing + horizontal lathe marks read as machined metal
      // instead of organic wood-grain banding.
      const brushV = fbm2(u, v, 240, 18, 2, 29);
      const latheH = fbm2(u, v, 14, 208, 2, 43);
      const streak = brushV * 0.52 + latheH * 0.48;
      const stain = fbm2(u, v, 3, 3, 3, 67);
      const grain = hash2i(x, y, 91);

      // Gunmetal albedo: neutral cool steel carrying fine brushed streaks.
      let lum = 0.79 + 0.13 * (mott - 0.5) + 0.11 * (streak - 0.5) + 0.05 * (grain - 0.5);
      let r = lum * 0.98;
      let g = lum * 1.0;
      let b = lum * 1.03;
      const stainK = Math.max(0, stain - 0.58) * 0.55;
      if (stainK > 0) {
        r = r * (1 - stainK) + 0.54 * stainK;
        g = g * (1 - stainK) + 0.47 * stainK;
        b = b * (1 - stainK) + 0.41 * stainK;
      }
      ad[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      ad[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      ad[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      ad[idx + 3] = 255;

      // Height: brushed machining grooves + subtle mottled denting.
      const h = 0.5 + 0.08 * (brushV - 0.5) + 0.1 * (latheH - 0.5) + 0.05 * (mott - 0.5) + 0.04 * (grain - 0.5);
      const hb = Math.max(0, Math.min(255, Math.round(h * 255)));
      bd[idx] = hb;
      bd[idx + 1] = hb;
      bd[idx + 2] = hb;
      bd[idx + 3] = 255;

      // ORM: R = AO, G = roughness, B = metalness.
      const ao = 0.94 - 0.22 * Math.max(0, mott - 0.62);
      let rough = 0.7 + 0.24 * (brushV - 0.5) + 0.26 * (latheH - 0.5) + 0.16 * (mott - 0.5) + 0.08 * (grain - 0.5);
      let metal = 0.9 + 0.1 * (brushV - 0.5) + 0.12 * (latheH - 0.5) - 0.14 * (mott - 0.5);
      if (stainK > 0) {
        rough = rough * (1 - stainK) + 0.95 * stainK;
        metal = metal * (1 - stainK) + 0.42 * stainK;
      }
      od[idx] = Math.round(Math.max(0, Math.min(1, ao)) * 255);
      od[idx + 1] = Math.round(Math.max(0, Math.min(1, rough)) * 255);
      od[idx + 2] = Math.round(Math.max(0, Math.min(1, metal)) * 255);
      od[idx + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  octx.putImageData(oimg, 0, 0);

  // Shared deterministic plan so seams/rivets/scratches line up across maps.
  // Tile-edge seams only (tiling continuity), plus small access hatches, weld
  // repairs and scattered bolts: panels stay local so long receiver boxes do
  // not read as a grid of wooden planks.
  const rng = mulberry32(0x51a7c0de);
  const verticalSeams = [0];
  const horizontalSeams = [0];
  const weldSegs = [
    { x0: 296, y0: 118, x1: 472, y1: 118 },
    { x0: 94, y0: 242, x1: 94, y1: 398 },
    { x0: 356, y0: 454, x1: 454, y1: 454 },
  ];
  const hatches = [
    { x: 52, y: 62, w: 106, h: 62, r: 8 },
    { x: 330, y: 284, w: 118, h: 68, r: 9 },
    { x: 166, y: 386, w: 92, h: 56, r: 7 },
    { x: 392, y: 38, w: 74, h: 44, r: 6 },
  ];
  const rivets = [];
  for (const h of hatches) {
    rivets.push([h.x + 9, h.y + 9], [h.x + h.w - 9, h.y + 9], [h.x + 9, h.y + h.h - 9], [h.x + h.w - 9, h.y + h.h - 9]);
  }
  for (let y = 42; y < S; y += 76) {
    rivets.push([13, y]);
    rivets.push([S - 13, y]);
  }
  for (let x = 40; x < S; x += 78) {
    rivets.push([x, 13]);
    rivets.push([x, S - 13]);
  }
  for (let i = 0; i < 16; i++) rivets.push([30 + rng() * (S - 60), 30 + rng() * (S - 60)]);
  const scratches = [];
  for (let i = 0; i < 54; i++) {
    scratches.push({
      x: 20 + rng() * (S - 40),
      y: 20 + rng() * (S - 40),
      a: rng() * TAU,
      len: 8 + rng() * 54,
      w: 0.6 + rng() * 1.5,
      light: rng() > 0.42,
      alpha: 0.25 + rng() * 0.45,
    });
  }
  const chips = [];
  for (let i = 0; i < 22; i++) {
    chips.push({
      x: 18 + rng() * (S - 36),
      y: 18 + rng() * (S - 36),
      r: 2.5 + rng() * 6,
      seed: rng(),
    });
  }
  const grime = [];
  for (let i = 0; i < 16; i++) {
    grime.push({
      x: rng() * S,
      y: rng() * S,
      r: 26 + rng() * 66,
      a: 0.1 + rng() * 0.16,
      warm: rng() > 0.45,
    });
  }
  const drips = [];
  for (let i = 0; i < 10; i++) {
    drips.push({
      x: 24 + rng() * (S - 48),
      y: rng() * S * 0.7,
      len: 30 + rng() * 110,
      w: 2 + rng() * 5,
      a: 0.08 + rng() * 0.1,
    });
  }

  // ---- overlays: albedo -------------------------------------------------
  for (const sy of horizontalSeams) {
    const dg = actx.createLinearGradient(0, sy - 12, 0, sy + 12);
    dg.addColorStop(0, 'rgba(12,14,17,0)');
    dg.addColorStop(0.5, 'rgba(12,14,17,0.16)');
    dg.addColorStop(1, 'rgba(12,14,17,0)');
    actx.fillStyle = dg;
    actx.fillRect(0, sy - 12, S, 24);
  }
  for (const sx of verticalSeams) {
    const dg = actx.createLinearGradient(sx - 10, 0, sx + 10, 0);
    dg.addColorStop(0, 'rgba(12,14,17,0)');
    dg.addColorStop(0.5, 'rgba(12,14,17,0.14)');
    dg.addColorStop(1, 'rgba(12,14,17,0)');
    actx.fillStyle = dg;
    actx.fillRect(sx - 10, 0, 20, S);
  }
  for (const h of hatches) {
    roundRect(actx, h.x, h.y, h.w, h.h, h.r);
    actx.fillStyle = 'rgba(18,21,24,0.16)';
    actx.fill();
    actx.strokeStyle = 'rgba(12,14,16,0.78)';
    actx.lineWidth = 2;
    actx.stroke();
    roundRect(actx, h.x + 3, h.y + 3, h.w - 6, h.h - 6, Math.max(2, h.r - 2));
    actx.strokeStyle = 'rgba(232,238,242,0.3)';
    actx.lineWidth = 1;
    actx.stroke();
  }
  for (const w of weldSegs) {
    actx.strokeStyle = 'rgba(16,18,20,0.55)';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(w.x0, w.y0);
    actx.lineTo(w.x1, w.y1);
    actx.stroke();
    actx.strokeStyle = 'rgba(236,240,244,0.28)';
    actx.lineWidth = 1;
    actx.beginPath();
    actx.moveTo(w.x0 + 1.5, w.y0 + 1.5);
    actx.lineTo(w.x1 + 1.5, w.y1 + 1.5);
    actx.stroke();
  }
  for (const g of grime) {
    const base = g.warm ? [72, 52, 34] : [22, 26, 28];
    wrappedDisc(actx, S, g.x, g.y, g.r, [
      [0, `rgba(${base[0]},${base[1]},${base[2]},${g.a})`],
      [0.6, `rgba(${base[0]},${base[1]},${base[2]},${g.a * 0.45})`],
      [1, `rgba(${base[0]},${base[1]},${base[2]},0)`],
    ]);
  }
  for (const d of drips) {
    const g = actx.createLinearGradient(0, d.y, 0, d.y + d.len);
    g.addColorStop(0, `rgba(18,16,12,${d.a})`);
    g.addColorStop(0.7, `rgba(22,18,13,${d.a * 0.55})`);
    g.addColorStop(1, 'rgba(22,18,13,0)');
    actx.fillStyle = g;
    actx.fillRect(d.x, d.y, d.w, d.len);
  }
  for (const c of chips) {
    const crng = mulberry32((c.seed * 1e9) | 0);
    wrappedPolygon(actx, S, c.x, c.y, c.r, crng, 'rgba(58,60,62,0.55)', 'rgba(220,225,228,0.22)');
    wrappedPolygon(actx, S, c.x - c.r * 0.25, c.y - c.r * 0.2, c.r * 0.55, crng, 'rgba(198,204,208,0.35)');
  }
  for (const sc of scratches) {
    const x2 = sc.x + Math.cos(sc.a) * sc.len;
    const y2 = sc.y + Math.sin(sc.a) * sc.len;
    actx.strokeStyle = `rgba(8,10,12,${sc.alpha * 0.55})`;
    actx.lineWidth = sc.w;
    actx.beginPath();
    actx.moveTo(sc.x + 0.8, sc.y + 0.8);
    actx.lineTo(x2 + 0.8, y2 + 0.8);
    actx.stroke();
    actx.strokeStyle = sc.light ? `rgba(240,244,248,${sc.alpha})` : `rgba(22,24,28,${sc.alpha})`;
    actx.lineWidth = sc.w * 0.8;
    actx.beginPath();
    actx.moveTo(sc.x, sc.y);
    actx.lineTo(x2, y2);
    actx.stroke();
  }
  for (const sy of horizontalSeams) {
    actx.fillStyle = 'rgba(14,16,18,0.7)';
    actx.fillRect(0, sy - 1, S, 2);
    actx.fillStyle = 'rgba(228,234,238,0.24)';
    actx.fillRect(0, sy + 1.5, S, 1);
  }
  for (const sx of verticalSeams) {
    actx.fillStyle = 'rgba(14,16,18,0.7)';
    actx.fillRect(sx - 1, 0, 2, S);
    actx.fillStyle = 'rgba(228,234,238,0.24)';
    actx.fillRect(sx + 1.5, 0, 1, S);
  }
  for (const [rx, ry] of rivets) drawRivetAlbedo(actx, rx, ry, 3.4);
  fillNoiseTile(actx, S, S, { seed: 41, cells: 48, octaves: 1, contrast: 1.1, alpha: 0.16, mode: 'overlay' });

  // ---- overlays: bump ---------------------------------------------------
  for (const sy of horizontalSeams) {
    bctx.fillStyle = 'rgba(30,30,30,0.85)';
    bctx.fillRect(0, sy - 1.5, S, 3);
    bctx.fillStyle = 'rgba(200,200,200,0.5)';
    bctx.fillRect(0, sy + 2, S, 1.5);
  }
  for (const sx of verticalSeams) {
    bctx.fillStyle = 'rgba(30,30,30,0.85)';
    bctx.fillRect(sx - 1.5, 0, 3, S);
    bctx.fillStyle = 'rgba(200,200,200,0.5)';
    bctx.fillRect(sx + 2, 0, 1.5, S);
  }
  for (const h of hatches) {
    roundRect(bctx, h.x, h.y, h.w, h.h, h.r);
    bctx.fillStyle = 'rgba(104,104,104,0.3)';
    bctx.fill();
    bctx.strokeStyle = 'rgba(30,30,30,0.85)';
    bctx.lineWidth = 3;
    bctx.stroke();
    roundRect(bctx, h.x + 3, h.y + 3, h.w - 6, h.h - 6, Math.max(2, h.r - 2));
    bctx.strokeStyle = 'rgba(205,205,205,0.45)';
    bctx.lineWidth = 1.5;
    bctx.stroke();
  }
  for (const w of weldSegs) {
    bctx.strokeStyle = 'rgba(36,36,36,0.75)';
    bctx.lineWidth = 3.5;
    bctx.beginPath();
    bctx.moveTo(w.x0, w.y0);
    bctx.lineTo(w.x1, w.y1);
    bctx.stroke();
    bctx.strokeStyle = 'rgba(210,210,210,0.45)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.moveTo(w.x0 + 2, w.y0 + 2);
    bctx.lineTo(w.x1 + 2, w.y1 + 2);
    bctx.stroke();
  }
  for (const c of chips) {
    const crng = mulberry32((c.seed * 1e9) | 0);
    wrappedPolygon(bctx, S, c.x, c.y, c.r, crng, 'rgba(52,52,52,0.6)', 'rgba(190,190,190,0.35)');
  }
  for (const sc of scratches) {
    const x2 = sc.x + Math.cos(sc.a) * sc.len;
    const y2 = sc.y + Math.sin(sc.a) * sc.len;
    bctx.strokeStyle = sc.light ? 'rgba(218,218,218,0.55)' : 'rgba(38,38,38,0.6)';
    bctx.lineWidth = sc.w;
    bctx.beginPath();
    bctx.moveTo(sc.x, sc.y);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  }
  for (const [rx, ry] of rivets) drawRivetBump(bctx, rx, ry, 3.6);
  fillNoiseTile(bctx, S, S, { seed: 73, cells: 48, octaves: 1, contrast: 1.2, alpha: 0.2, mode: 'overlay' });

  // ---- overlays: ORM (R=AO, G=roughness, B=metalness) -------------------
  for (const g of grime) {
    const base = g.warm ? [150, 250, 125] : [165, 238, 150];
    wrappedDisc(octx, S, g.x, g.y, g.r, [
      [0, `rgba(${base[0]},${base[1]},${base[2]},${Math.min(0.85, g.a * 4)})`],
      [0.6, `rgba(${base[0]},${base[1]},${base[2]},${g.a * 2})`],
      [1, `rgba(${base[0]},${base[1]},${base[2]},0)`],
    ]);
  }
  for (const d of drips) {
    octx.fillStyle = `rgba(150,238,132,${Math.min(0.8, d.a * 4)})`;
    octx.fillRect(d.x, d.y, d.w, d.len);
  }
  for (const sc of scratches) {
    const x2 = sc.x + Math.cos(sc.a) * sc.len;
    const y2 = sc.y + Math.sin(sc.a) * sc.len;
    octx.strokeStyle = sc.light ? 'rgba(240,138,248,0.55)' : 'rgba(110,220,160,0.55)';
    octx.lineWidth = sc.w;
    octx.beginPath();
    octx.moveTo(sc.x, sc.y);
    octx.lineTo(x2, y2);
    octx.stroke();
  }
  for (const sy of horizontalSeams) {
    octx.fillStyle = 'rgba(84,244,140,0.82)';
    octx.fillRect(0, sy - 1.5, S, 3);
  }
  for (const sx of verticalSeams) {
    octx.fillStyle = 'rgba(84,244,140,0.82)';
    octx.fillRect(sx - 1.5, 0, 3, S);
  }
  for (const h of hatches) {
    roundRect(octx, h.x, h.y, h.w, h.h, h.r);
    octx.fillStyle = 'rgba(210,218,232,0.16)';
    octx.fill();
    octx.strokeStyle = 'rgba(84,242,140,0.75)';
    octx.lineWidth = 2.5;
    octx.stroke();
  }
  for (const w of weldSegs) {
    octx.strokeStyle = 'rgba(110,236,150,0.6)';
    octx.lineWidth = 3;
    octx.beginPath();
    octx.moveTo(w.x0, w.y0);
    octx.lineTo(w.x1, w.y1);
    octx.stroke();
  }
  for (const [rx, ry] of rivets) drawRivetORM(octx, rx, ry, 3.6);
  fillNoiseTile(octx, S, S, { seed: 117, cells: 48, octaves: 1, contrast: 1, alpha: 0.22, mode: 'overlay' });

  return { metalAlbedo: albedo, metalBump: bump, metalORM: orm };
}

// ---- polymer / rubber grip pair -------------------------------------------

function buildPolymerCanvases() {
  const S = 256;
  const albedo = makeCanvas(S);
  const bump = makeCanvas(S);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');
  const aimg = actx.createImageData(S, S);
  const bimg = bctx.createImageData(S, S);
  const ad = aimg.data;
  const bd = bimg.data;
  const period = 16;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = (y * S + x) * 4;
      const ca = Math.cos(((x + y) / period) * TAU);
      const cb = Math.cos(((x - y) / period) * TAU);
      const knurl = 0.5 + 0.5 * ca * cb;
      const mott = fbm2(u, v, 5, 5, 3, 131);
      const stip = fbm2(u, v, 64, 64, 2, 149);
      const grain = hash2i(x, y, 157);

      // Rubber albedo stays light neutral so material color tints it.
      let lum = 0.7 + 0.16 * (knurl - 0.5) + 0.11 * (mott - 0.5) + 0.08 * (stip - 0.5) + 0.05 * (grain - 0.5);
      let r = lum * 1.02;
      let g = lum * 1.0;
      let b = lum * 0.96;
      // Dust settled into the low points of the knurl.
      const dust = Math.max(0, 0.35 - knurl) * 0.22 * (0.4 + mott);
      r = r * (1 - dust) + 0.74 * dust;
      g = g * (1 - dust) + 0.7 * dust;
      b = b * (1 - dust) + 0.63 * dust;
      ad[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      ad[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      ad[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      ad[idx + 3] = 255;

      const h = 0.5 + 0.64 * (knurl - 0.5) + 0.08 * (stip - 0.5) + 0.04 * (grain - 0.5) + 0.04 * (mott - 0.5);
      const hb = Math.max(0, Math.min(255, Math.round(h * 255)));
      bd[idx] = hb;
      bd[idx + 1] = hb;
      bd[idx + 2] = hb;
      bd[idx + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const rng = mulberry32(0x9a1b3c4d);
  // Worn, smoothed patches and scuffs.
  for (let i = 0; i < 9; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 14 + rng() * 30;
    wrappedDisc(actx, S, x, y, r, [
      [0, 'rgba(214,210,200,0.22)'],
      [0.65, 'rgba(190,186,176,0.12)'],
      [1, 'rgba(190,186,176,0)'],
    ]);
    wrappedDisc(bctx, S, x, y, r, [
      [0, 'rgba(128,128,128,0.5)'],
      [0.7, 'rgba(128,128,128,0.22)'],
      [1, 'rgba(128,128,128,0)'],
    ]);
  }
  for (let i = 0; i < 7; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 12 + rng() * 34;
    wrappedDisc(actx, S, x, y, r, [
      [0, 'rgba(24,24,22,0.24)'],
      [0.7, 'rgba(24,24,22,0.1)'],
      [1, 'rgba(24,24,22,0)'],
    ]);
  }
  for (let i = 0; i < 26; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const a = rng() * TAU;
    const len = 4 + rng() * 18;
    actx.strokeStyle = rng() > 0.5 ? 'rgba(205,200,188,0.35)' : 'rgba(28,28,25,0.35)';
    actx.lineWidth = 0.6 + rng() * 1.1;
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    actx.stroke();
  }
  fillNoiseTile(actx, S, S, { seed: 163, cells: 40, octaves: 1, contrast: 1.1, alpha: 0.16, mode: 'overlay' });
  return { polymerAlbedo: albedo, polymerBump: bump };
}

// ---- chipped paint pair ---------------------------------------------------

function buildPaintCanvases() {
  const S = 512;
  const albedo = makeCanvas(S);
  const bump = makeCanvas(S);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');
  const aimg = actx.createImageData(S, S);
  const bimg = bctx.createImageData(S, S);
  const ad = aimg.data;
  const bd = bimg.data;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = (y * S + x) * 4;
      const mott = fbm2(u, v, 4, 4, 3, 211);
      const peel = fbm2(u, v, 72, 72, 2, 223);
      const streak = fbm2(u, v, 128, 4, 2, 239);
      const grain = hash2i(x, y, 251);

      let lum = 0.8 + 0.11 * (mott - 0.5) + 0.05 * (streak - 0.5) + 0.035 * (peel - 0.5) + 0.04 * (grain - 0.5);
      const r = lum * 1.015;
      const g = lum * 1.0;
      const b = lum * 0.965;
      ad[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      ad[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      ad[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      ad[idx + 3] = 255;

      const h = 0.5 + 0.07 * (peel - 0.5) + 0.04 * (streak - 0.5) + 0.03 * (mott - 0.5) + 0.03 * (grain - 0.5);
      const hb = Math.max(0, Math.min(255, Math.round(h * 255)));
      bd[idx] = hb;
      bd[idx + 1] = hb;
      bd[idx + 2] = hb;
      bd[idx + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const rng = mulberry32(0x7a1e2f00);
  const chips = [];
  // Edge chipping that wraps around the tile borders.
  for (let i = 0; i < 34; i++) {
    const edge = (rng() * 4) | 0;
    let x = rng() * S;
    let y = rng() * S;
    if (edge === 0) x = rng() * 28;
    else if (edge === 1) x = S - 1 - rng() * 28;
    else if (edge === 2) y = rng() * 28;
    else y = S - 1 - rng() * 28;
    chips.push({ x, y, r: 3 + rng() * 12, seed: rng() });
  }
  for (let i = 0; i < 26; i++) {
    chips.push({ x: 24 + rng() * (S - 48), y: 24 + rng() * (S - 48), r: 2 + rng() * 7, seed: rng() });
  }
  const scratches = [];
  for (let i = 0; i < 46; i++) {
    scratches.push({
      x: rng() * S,
      y: rng() * S,
      a: rng() * TAU,
      len: 6 + rng() * 46,
      w: 0.6 + rng() * 1.4,
      light: rng() > 0.45,
      alpha: 0.2 + rng() * 0.4,
    });
  }
  const grime = [];
  for (let i = 0; i < 12; i++) {
    grime.push({ x: rng() * S, y: rng() * S, r: 24 + rng() * 60, a: 0.1 + rng() * 0.14 });
  }

  // Paint chips: dark primer/metal core with a lighter worn paint lip.
  for (const c of chips) {
    const crng = mulberry32((c.seed * 1e9) | 0);
    wrappedPolygon(actx, S, c.x, c.y, c.r * 1.18, crng, 'rgba(206,200,184,0.45)');
    wrappedPolygon(actx, S, c.x, c.y, c.r * 0.9, crng, 'rgba(52,52,50,0.9)', 'rgba(24,24,24,0.45)');
    wrappedPolygon(actx, S, c.x - c.r * 0.22, c.y - c.r * 0.18, c.r * 0.45, crng, 'rgba(112,108,100,0.65)');
    wrappedPolygon(bctx, S, c.x, c.y, c.r * 0.92, crng, 'rgba(42,42,42,0.88)', 'rgba(196,196,196,0.35)');
  }
  for (const sc of scratches) {
    const x2 = sc.x + Math.cos(sc.a) * sc.len;
    const y2 = sc.y + Math.sin(sc.a) * sc.len;
    actx.strokeStyle = `rgba(30,28,24,${sc.alpha * 0.55})`;
    actx.lineWidth = sc.w + 0.5;
    actx.beginPath();
    actx.moveTo(sc.x, sc.y);
    actx.lineTo(x2, y2);
    actx.stroke();
    actx.strokeStyle = sc.light ? `rgba(242,238,226,${sc.alpha})` : `rgba(42,38,32,${sc.alpha})`;
    actx.lineWidth = sc.w * 0.7;
    actx.beginPath();
    actx.moveTo(sc.x + 0.7, sc.y + 0.7);
    actx.lineTo(x2 + 0.7, y2 + 0.7);
    actx.stroke();
    bctx.strokeStyle = sc.light ? 'rgba(196,196,196,0.4)' : 'rgba(48,48,48,0.5)';
    bctx.lineWidth = sc.w;
    bctx.beginPath();
    bctx.moveTo(sc.x, sc.y);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  }
  for (const g of grime) {
    wrappedDisc(actx, S, g.x, g.y, g.r, [
      [0, `rgba(46,36,24,${g.a})`],
      [0.6, `rgba(46,36,24,${g.a * 0.45})`],
      [1, 'rgba(46,36,24,0)'],
    ]);
  }
  // Soot/dirt creeping in from tile edges (reads as wear on part boundaries).
  const edgeGrad = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = actx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(28,24,18,0.34)');
    g.addColorStop(1, 'rgba(28,24,18,0)');
    actx.fillStyle = g;
    actx.fillRect(rx, ry, rw, rh);
  };
  edgeGrad(0, 0, 34, 0, 0, 0, 34, S);
  edgeGrad(S, 0, S - 34, 0, S - 34, 0, 34, S);
  edgeGrad(0, 0, 0, 30, 0, 0, S, 30);
  edgeGrad(0, S, 0, S - 30, 0, S - 30, S, 30);
  fillNoiseTile(actx, S, S, { seed: 257, cells: 48, octaves: 1, contrast: 1.2, alpha: 0.18, mode: 'overlay' });
  fillNoiseTile(bctx, S, S, { seed: 263, cells: 24, octaves: 1, contrast: 1.1, alpha: 0.16, mode: 'overlay' });
  return { paintAlbedo: albedo, paintBump: bump };
}

// ---- copper coil pair -----------------------------------------------------

function buildCoilCanvases() {
  const S = 256;
  const albedo = makeCanvas(S);
  const bump = makeCanvas(S);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');
  const aimg = actx.createImageData(S, S);
  const bimg = bctx.createImageData(S, S);
  const ad = aimg.data;
  const bd = bimg.data;
  const period = 16;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const row = (y / period) | 0;
    const t = (y % period) / period;
    const wire = Math.sin(Math.PI * t);
    const wireShade = Math.pow(Math.max(0, wire), 0.62);
    const rowVar = (hash2i(row, 7, 307) - 0.5) * 0.14;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = (y * S + x) * 4;
      const glint = 0.5 + 0.5 * Math.cos(u * TAU * 4 + row * 1.73);
      const hi = Math.pow(Math.max(0, wire), 7) * (0.35 + 0.65 * glint);
      const mott = fbm2(u, v, 7, 7, 3, 311);
      const grain = hash2i(x, y, 331);
      const patina = Math.max(0, mott - 0.63) * 0.9;
      const strand = 0.5 + 0.5 * Math.cos(u * TAU * 32);

      let r = 0.16 + 0.66 * wireShade + rowVar + hi * 0.26 + 0.025 * (grain - 0.5);
      let g = 0.082 + 0.42 * wireShade + rowVar * 0.6 + hi * 0.21 + 0.02 * (grain - 0.5);
      let b = 0.04 + 0.25 * wireShade + rowVar * 0.35 + hi * 0.14 + 0.015 * (grain - 0.5);
      if (patina > 0) {
        r = r * (1 - patina * 0.45) + 0.24 * patina * 0.45;
        g = g * (1 - patina * 0.45) + 0.48 * patina * 0.45;
        b = b * (1 - patina * 0.45) + 0.42 * patina * 0.45;
      }
      ad[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      ad[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      ad[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      ad[idx + 3] = 255;

      const h = 0.14 + 0.72 * Math.pow(Math.max(0, wire), 0.55) + 0.06 * (strand - 0.5) + 0.03 * (grain - 0.5) + 0.02 * (mott - 0.5);
      const hb = Math.max(0, Math.min(255, Math.round(h * 255)));
      bd[idx] = hb;
      bd[idx + 1] = hb;
      bd[idx + 2] = hb;
      bd[idx + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const rng = mulberry32(0x3c0ffEE);
  for (let i = 0; i < 18; i++) {
    const x = rng() * S;
    const y = rng() * S;
    wrappedDisc(actx, S, x, y, 10 + rng() * 28, [
      [0, 'rgba(26,22,16,0.2)'],
      [0.65, 'rgba(26,22,16,0.09)'],
      [1, 'rgba(26,22,16,0)'],
    ]);
  }
  for (let i = 0; i < 16; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 8 + rng() * 40;
    actx.strokeStyle = rng() > 0.5 ? 'rgba(255,220,170,0.28)' : 'rgba(30,18,10,0.32)';
    actx.lineWidth = 0.6 + rng() * 1.2;
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + len, y + (rng() - 0.5) * 3);
    actx.stroke();
  }
  fillNoiseTile(actx, S, S, { seed: 337, cells: 36, octaves: 1, contrast: 1.1, alpha: 0.14, mode: 'overlay' });
  return { coilAlbedo: albedo, coilBump: bump };
}

// ---- emissive coil pattern ------------------------------------------------

function buildEmissiveCoilsCanvas() {
  const S = 256;
  const c = makeCanvas(S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(0xec0115);
  // Dim energized medium rather than pure black: the gaps between windings
  // keep a tinted glow so the emissive color stays readable on small rings.
  ctx.fillStyle = '#3a4045';
  ctx.fillRect(0, 0, S, S);

  const rowH = 64;
  for (let row = 0; row < 4; row++) {
    const y0 = row * rowH;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
    g.addColorStop(0, 'rgb(72,78,84)');
    g.addColorStop(0.16, 'rgb(142,152,160)');
    g.addColorStop(0.4, 'rgb(250,252,255)');
    g.addColorStop(0.6, 'rgb(232,238,244)');
    g.addColorStop(0.84, 'rgb(144,154,162)');
    g.addColorStop(1, 'rgb(72,78,84)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, S, rowH);

    // Winding segments: shallow darker seams every 64px so the coil reads as
    // discrete energy cells without punching black holes in the glow.
    for (let k = 0; k < 4; k++) {
      const sx = k * 64 + (row % 2 ? 32 : 0);
      ctx.fillStyle = 'rgba(54,60,66,0.85)';
      ctx.fillRect(sx - 3, y0, 6, rowH);
      ctx.fillStyle = 'rgba(190,202,212,0.55)';
      ctx.fillRect(sx + 3, y0 + 6, 2, rowH - 12);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(sx + 12, y0 + rowH * 0.5, 4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + 52, y0 + rowH * 0.5, 4, 0, TAU);
      ctx.fill();
    }
    // Bright filament core running along the winding.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, y0 + rowH * 0.44, S, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, y0 + rowH * 0.34, S, 1.5);
    ctx.fillRect(0, y0 + rowH * 0.58, S, 1.5);
    // Groove between windings.
    ctx.fillStyle = 'rgba(40,46,52,0.8)';
    ctx.fillRect(0, y0, S, 3);
    ctx.fillStyle = 'rgba(60,66,72,0.7)';
    ctx.fillRect(0, y0 + rowH - 3, S, 3);
  }
  // Fine helical wire grain.
  for (let y = 0; y < S; y += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, S, 1);
    ctx.fillStyle = 'rgba(30,34,38,0.07)';
    ctx.fillRect(0, y + 4, S, 1);
  }
  // Vertical energy buses + solder ticks.
  for (const x of [16, 128, 240]) {
    ctx.fillStyle = 'rgba(200,230,244,0.35)';
    ctx.fillRect(x - 2, 0, 4, S);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x - 0.75, 0, 1.5, S);
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rng() * 56) * 4 + 4;
    const y = Math.floor(rng() * 56) * 4 + 4;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255,255,255,0.35)' : 'rgba(70,78,86,0.4)';
    ctx.fillRect(x, y, 2 + Math.floor(rng() * 4), 2);
  }
  fillNoiseTile(ctx, S, S, { seed: 349, cells: 20, octaves: 2, contrast: 1.1, alpha: 0.1, mode: 'overlay' });
  return c;
}

// ---- emissive core / plasma vial pattern ----------------------------------

function buildEmissiveCoreCanvas() {
  const S = 256;
  const c = makeCanvas(S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(0xc0fe51);
  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, S, S);

  const core = ctx.createRadialGradient(128, 128, 2, 128, 128, 124);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.1, 'rgba(240,252,255,0.96)');
  core.addColorStop(0.28, 'rgba(165,212,232,0.68)');
  core.addColorStop(0.52, 'rgba(78,122,148,0.36)');
  core.addColorStop(0.78, 'rgba(22,40,56,0.18)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, S, S);

  ctx.save();
  ctx.translate(128, 128);
  // Spiral plasma filaments.
  for (let arm = 0; arm < 14; arm++) {
    const a0 = (arm / 14) * TAU;
    ctx.beginPath();
    for (let s = 0; s <= 52; s++) {
      const t = s / 52;
      const r = 6 + 108 * t;
      const a = a0 + t * 2.35 + Math.sin(t * 9 + arm * 1.7) * 0.09;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = arm % 3 === 0 ? 'rgba(255,255,255,0.78)' : 'rgba(198,232,255,0.44)';
    ctx.lineWidth = arm % 3 === 0 ? 2.4 : 1.2;
    ctx.stroke();
  }
  // Broken containment rings.
  for (let ring = 0; ring < 5; ring++) {
    const r = 30 + ring * 19;
    const segs = 6 + ring * 2;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * TAU + ring * 0.43;
      const span = (TAU / segs) * (0.52 + 0.24 * Math.sin(s * 3.1 + ring * 1.9));
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a0 + span);
      ctx.strokeStyle = ring % 2 ? 'rgba(238,250,255,0.55)' : 'rgba(148,204,234,0.48)';
      ctx.lineWidth = ring === 1 || ring === 3 ? 2.1 : 1.1;
      ctx.stroke();
    }
  }
  ctx.restore();

  for (let i = 0; i < 26; i++) {
    const a = rng() * TAU;
    const r = 12 + rng() * 100;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    const rad = 1.2 + rng() * 2.6;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 3);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.4, 'rgba(210,238,255,0.45)');
    g.addColorStop(1, 'rgba(120,170,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad * 3, 0, TAU);
    ctx.fill();
  }
  // Faint vertical scanlines so it reads as an energized medium.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < S; y += 4) ctx.fillRect(0, y, S, 1);
  fillNoiseTile(ctx, S, S, { seed: 353, cells: 18, octaves: 2, contrast: 1.2, alpha: 0.14, mode: 'overlay' });
  return c;
}

// ---- hazard stripes --------------------------------------------------------

function buildHazardStripesCanvas() {
  const W = 256;
  const H = 64;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const period = 32; // 256/32 = 8, 64/32 = 2 -> seamless on both axes
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const stripe = ((x + y) % period) < period / 2;
      const wear = fbm2(x / W, y / H, 8, 4, 3, 359);
      const grain = hash2i(x, y, 367);
      let r, g, b;
      if (stripe) {
        r = 0.1 + 0.06 * wear;
        g = 0.095 + 0.05 * wear;
        b = 0.075 + 0.04 * wear;
      } else {
        const k = 0.82 + 0.16 * (wear - 0.5);
        r = 0.88 * k;
        g = 0.66 * k;
        b = 0.12 * k;
      }
      const n = (grain - 0.5) * 0.06 + (wear - 0.5) * 0.08;
      d[i] = Math.max(0, Math.min(255, Math.round((r + n) * 255)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((g + n) * 255)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((b + n * 0.6) * 255)));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const rng = mulberry32(0x4a2a2d);
  // Chipped paint exposing primer/metal.
  for (let i = 0; i < 16; i++) {
    const x = 10 + rng() * (W - 20);
    const y = 8 + rng() * (H - 16);
    const crng = mulberry32((rng() * 1e9) | 0);
    wrappedSizePolygon(ctx, W, H, x, y, 2 + rng() * 5, crng, 'rgba(88,84,74,0.72)', 'rgba(30,28,22,0.5)');
  }
  for (let i = 0; i < 20; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 4 + rng() * 22;
    const a = (rng() - 0.5) * 0.8;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(245,234,200,0.35)' : 'rgba(24,22,18,0.4)';
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 6 + rng() * 16;
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * W;
      const g = ctx.createRadialGradient(px, y, 0, px, y, r);
      g.addColorStop(0, 'rgba(28,24,18,0.24)');
      g.addColorStop(1, 'rgba(28,24,18,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, y, r, 0, TAU);
      ctx.fill();
    }
  }
  fillNoiseTile(ctx, W, H, { seed: 373, cells: 32, octaves: 1, contrast: 1.2, alpha: 0.16, mode: 'overlay', res: 64 });
  return c;
}

function wrappedSizePolygon(ctx, w, h, x, y, radius, rng, fill, stroke = null) {
  const n = 6 + ((rng() * 4) | 0);
  const pts = [];
  const rot = rng() * TAU;
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * TAU;
    const rr = radius * (0.55 + rng() * 0.65);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (0.65 + rng() * 0.5)]);
  }
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * w;
      const py = y + dy * h;
      if (px + radius < 0 || px - radius > w || py + radius < 0 || py - radius > h) continue;
      ctx.beginPath();
      pts.forEach(([ox, oy], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy)));
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
}

// ---- label atlas -----------------------------------------------------------

function buildLabelAtlasCanvas() {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = mulberry32(0x1abe1a7);
  ctx.fillStyle = '#0d0f11';
  ctx.fillRect(0, 0, W, H);
  const cellW = 256;
  const cellH = 64;

  for (let i = 0; i < LABEL_SPECS.length; i++) {
    const spec = LABEL_SPECS[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = col * cellW;
    const y = row * cellH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cellW, cellH);
    ctx.clip();

    const g = ctx.createLinearGradient(x, y, x + 30, y + cellH);
    g.addColorStop(0, '#ddd8cb');
    g.addColorStop(0.5, '#c9c3b3');
    g.addColorStop(1, '#a9a391');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, cellW, cellH);

    // Brushed plate lines.
    for (let k = 0; k < 26; k++) {
      const ly = y + 5 + rng() * (cellH - 10);
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,252,242,0.10)' : 'rgba(40,38,32,0.08)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 12, ly);
      ctx.lineTo(x + cellW - 4, ly);
      ctx.stroke();
    }
    // Accent bar + engraved divider.
    ctx.fillStyle = spec.accent;
    ctx.fillRect(x + 5, y + 5, 7, cellH - 10);
    ctx.fillStyle = 'rgba(18,20,22,0.82)';
    ctx.fillRect(x + 12, y + 5, 1.5, cellH - 10);
    ctx.strokeStyle = 'rgba(22,24,27,0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1.5, y + 1.5, cellW - 3, cellH - 3);

    // Title.
    ctx.fillStyle = '#131518';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let titleFont = 17;
    ctx.font = `bold ${titleFont}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    while (ctx.measureText(spec.title).width > 174 && titleFont > 11) {
      titleFont -= 1;
      ctx.font = `bold ${titleFont}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    }
    ctx.fillText(spec.title, x + 19, y + 25);

    // Subtitle + microtext.
    ctx.font = 'bold 8.5px "Courier New", monospace';
    ctx.fillStyle = 'rgba(24,26,30,0.92)';
    ctx.fillText(spec.sub, x + 19, y + 38.5);
    ctx.font = '6px "Courier New", monospace';
    ctx.fillStyle = 'rgba(38,40,44,0.82)';
    ctx.fillText(`${spec.serial} // LOT 22-B // INSPECT BEFORE USE`, x + 19, y + 53);

    // Warning glyph top-right.
    if (spec.danger) {
      ctx.save();
      ctx.translate(x + 233, y + 17);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(11, 8);
      ctx.lineTo(-11, 8);
      ctx.closePath();
      ctx.fillStyle = '#f2c230';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,20,18,0.9)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#151513';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 5.5);
      ctx.restore();
    } else {
      ctx.fillStyle = spec.accent;
      ctx.fillRect(x + 223, y + 8, 20, 4);
      ctx.fillStyle = 'rgba(20,22,24,0.8)';
      ctx.fillRect(x + 223, y + 14, 20, 2);
    }

    // Barcode.
    let bx = x + 218;
    while (bx < x + cellW - 8) {
      const bw = rng() > 0.55 ? 2 : 1;
      ctx.fillStyle = 'rgba(18,20,23,0.86)';
      ctx.fillRect(bx, y + 36, bw, 17);
      bx += bw + (rng() > 0.35 ? 1 : 2);
    }

    // Plate wear: scratches, corner grime, chipped ink.
    for (let k = 0; k < 7; k++) {
      const sx = x + 15 + rng() * (cellW - 30);
      const sy = y + 5 + rng() * (cellH - 10);
      const len = 4 + rng() * 16;
      const a = (rng() - 0.5) * 0.9;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(248,244,232,0.32)' : 'rgba(34,32,28,0.28)';
      ctx.lineWidth = 0.7 + rng() * 0.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.stroke();
    }
    for (const [cx, cy, cr] of [
      [x + 3, y + cellH - 4, 14],
      [x + cellW - 5, y + 4, 12],
    ]) {
      const gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      gg.addColorStop(0, 'rgba(28,25,20,0.32)');
      gg.addColorStop(1, 'rgba(28,25,20,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
    }
    fillNoiseTile(ctx, cellW, cellH, { seed: 383 + i * 7, cells: 24, octaves: 1, contrast: 1.1, alpha: 0.12, mode: 'overlay', res: 64 });
    ctx.restore();
  }
  return c;
}

// ---- cached texture set ----------------------------------------------------

let cachedTextures = null;

export function getWeaponTextures() {
  if (cachedTextures) return cachedTextures;
  const metal = buildMetalCanvases();
  const polymer = buildPolymerCanvases();
  const paint = buildPaintCanvases();
  const coil = buildCoilCanvases();
  cachedTextures = {
    metalAlbedo: canvasTexture(metal.metalAlbedo, 'metalAlbedo', { srgb: true, repeat: true }),
    metalBump: canvasTexture(metal.metalBump, 'metalBump', { srgb: false, repeat: true }),
    metalORM: canvasTexture(metal.metalORM, 'metalORM', { srgb: false, repeat: true }),
    polymerAlbedo: canvasTexture(polymer.polymerAlbedo, 'polymerAlbedo', { srgb: true, repeat: true }),
    polymerBump: canvasTexture(polymer.polymerBump, 'polymerBump', { srgb: false, repeat: true }),
    paintAlbedo: canvasTexture(paint.paintAlbedo, 'paintAlbedo', { srgb: true, repeat: true }),
    paintBump: canvasTexture(paint.paintBump, 'paintBump', { srgb: false, repeat: true }),
    coilAlbedo: canvasTexture(coil.coilAlbedo, 'coilAlbedo', { srgb: true, repeat: true }),
    coilBump: canvasTexture(coil.coilBump, 'coilBump', { srgb: false, repeat: true }),
    emissiveCoils: canvasTexture(buildEmissiveCoilsCanvas(), 'emissiveCoils', { srgb: true, repeat: true }),
    emissiveCore: canvasTexture(buildEmissiveCoreCanvas(), 'emissiveCore', { srgb: true, repeat: true }),
    hazardStripes: canvasTexture(buildHazardStripesCanvas(), 'hazardStripes', { srgb: true, repeat: true }),
    labelAtlas: canvasTexture(buildLabelAtlasCanvas(), 'labelAtlas', { srgb: true, repeat: false }),
  };
  return cachedTextures;
}

// ---- cached material kit ---------------------------------------------------

let cachedMaterials = null;

export function createWeaponMaterials() {
  if (cachedMaterials) return cachedMaterials;
  const t = getWeaponTextures();
  const std = (opts) => new THREE.MeshStandardMaterial({ fog: false, ...opts });
  const metal = (opts) =>
    std({
      map: t.metalAlbedo,
      bumpMap: t.metalBump,
      bumpScale: 0.55,
      roughnessMap: t.metalORM,
      metalnessMap: t.metalORM,
      ...opts,
    });
  const paint = (opts) =>
    std({
      map: t.paintAlbedo,
      bumpMap: t.paintBump,
      bumpScale: 0.4,
      ...opts,
    });
  const emissive = (pattern, opts) =>
    std({
      map: t.metalAlbedo,
      bumpMap: t.metalBump,
      bumpScale: 0.18,
      roughnessMap: t.metalORM,
      metalnessMap: t.metalORM,
      emissiveMap: pattern,
      ...opts,
    });

  cachedMaterials = {
    body: metal({ name: 'weapon:body', color: 0x4f5d4a, roughness: 0.6, metalness: 0.26 }),
    bodyDark: metal({ name: 'weapon:bodyDark', color: 0x374035, roughness: 0.64, metalness: 0.24 }),
    dark: metal({ name: 'weapon:dark', color: 0x272c33, roughness: 0.54, metalness: 0.42 }),
    steel: metal({ name: 'weapon:steel', color: 0xb2bac0, roughness: 0.42, metalness: 0.6 }),
    copper: std({
      name: 'weapon:copper',
      color: 0xfff2de,
      map: t.coilAlbedo,
      bumpMap: t.coilBump,
      bumpScale: 0.8,
      roughness: 0.4,
      metalness: 0.42,
    }),
    rubber: std({
      name: 'weapon:rubber',
      color: 0x232321,
      map: t.polymerAlbedo,
      bumpMap: t.polymerBump,
      bumpScale: 0.9,
      roughness: 0.93,
      metalness: 0.02,
    }),
    orange: paint({
      name: 'weapon:orange',
      color: 0xffa24a,
      roughness: 0.48,
      metalness: 0.2,
      emissive: 0xff4b0a,
      emissiveIntensity: 0.42,
    }),
    amberPaint: paint({
      name: 'weapon:amberPaint',
      color: 0xffbd55,
      roughness: 0.46,
      metalness: 0.22,
      emissive: 0xff7a14,
      emissiveIntensity: 0.4,
    }),
    violetPaint: paint({
      name: 'weapon:violetPaint',
      color: 0xae86ff,
      roughness: 0.46,
      metalness: 0.22,
      emissive: 0x5a2cff,
      emissiveIntensity: 0.4,
    }),
    cream: paint({ name: 'weapon:cream', color: 0xeee4ce, roughness: 0.66, metalness: 0.06 }),
    hazard: std({
      name: 'weapon:hazard',
      color: 0xffffff,
      map: t.hazardStripes,
      bumpMap: t.paintBump,
      bumpScale: 0.35,
      roughness: 0.5,
      metalness: 0.28,
    }),
    label: std({
      name: 'weapon:label',
      color: 0xffffff,
      map: t.labelAtlas,
      roughness: 0.62,
      metalness: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    lens: std({
      name: 'weapon:lens',
      color: 0x3a1a06,
      map: t.emissiveCore,
      emissiveMap: t.emissiveCore,
      emissive: 0xffb23d,
      emissiveIntensity: 3.8,
      roughness: 0.14,
      metalness: 0.55,
    }),
    cyan: emissive(t.emissiveCoils, {
      name: 'weapon:cyan',
      color: 0x0c3c46,
      roughness: 0.26,
      metalness: 0.3,
      emissive: 0x4fe9ff,
      emissiveIntensity: 2.8,
    }),
    cyanDim: emissive(t.emissiveCore, {
      name: 'weapon:cyanDim',
      color: 0x123f49,
      roughness: 0.3,
      metalness: 0.28,
      emissive: 0x2ec8e0,
      emissiveIntensity: 2.4,
    }),
    amber: emissive(t.emissiveCoils, {
      name: 'weapon:amber',
      color: 0x3a2a06,
      roughness: 0.28,
      metalness: 0.3,
      emissive: 0xffc45a,
      emissiveIntensity: 2.8,
    }),
    amberHot: emissive(t.emissiveCoils, {
      name: 'weapon:amberHot',
      color: 0x3a2a06,
      roughness: 0.24,
      metalness: 0.34,
      emissive: 0xffd48a,
      emissiveIntensity: 3.2,
    }),
    violet: emissive(t.emissiveCoils, {
      name: 'weapon:violet',
      color: 0x1b0c38,
      roughness: 0.28,
      metalness: 0.3,
      emissive: 0xa67dff,
      emissiveIntensity: 2.8,
    }),
    violetDim: emissive(t.emissiveCore, {
      name: 'weapon:violetDim',
      color: 0x241348,
      roughness: 0.32,
      metalness: 0.28,
      emissive: 0x7c5cff,
      emissiveIntensity: 2.6,
    }),
  };
  return cachedMaterials;
}

/** Plane geometry whose UVs sample one 256x64 cell of the shared label atlas. */
export function createWeaponLabelGeometry(cell, width, height) {
  const idx = ((cell | 0) % 8 + 8) % 8;
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const u0 = col * 0.5;
  const u1 = u0 + 0.5;
  const vTop = 1 - row * 0.25;
  const vBottom = vTop - 0.25;
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), vBottom + v * (vTop - vBottom));
  }
  uv.needsUpdate = true;
  return geo;
}
