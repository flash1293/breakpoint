import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// ---------------------------------------------------------------------------
// Enemy material detail kit.
//
// All 35 enemy types share one bounded set of seamless procedural maps:
//   armor  : painted plating (panel seams, rivets, edge wear, grime, scratches)
//   steel  : brushed gunmetal (streaks, soot, machining bands, scratches)
//   rubber : tire tread (staggered lugs, sipes, grain) for wheels / foot pads
//   chitin : insect polymer carapace for critters, hatchers, gnats, sowers
//   glow   : emissive lens array for eyes, orbs and energy claws
//
// Maps multiply the original material color / roughness / metalness so every
// enemy keeps its color identity. Textures are generated once and shared; the
// post-build hook never allocates materials per spawn except a small cache of
// shared chitin variants for organic types (2 max, never disposed).
// ---------------------------------------------------------------------------

const TEX_SIZE = 256;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2i(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Periodic value noise with independent U/V cell counts (anisotropic brushing).
function pnoise(u, v, cellsU, cellsV, seed) {
  const x = u * cellsU;
  const y = v * cellsV;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % cellsU) + cellsU) % cellsU;
  const iy0 = ((y0 % cellsV) + cellsV) % cellsV;
  const ix1 = (ix0 + 1) % cellsU;
  const iy1 = (iy0 + 1) % cellsV;
  const a = hash2i(ix0, iy0, seed);
  const b = hash2i(ix1, iy0, seed);
  const c = hash2i(ix0, iy1, seed);
  const d = hash2i(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(u, v, cellsU, cellsV, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let cu = cellsU;
  let cv = cellsV;
  for (let o = 0; o < octaves; o++) {
    sum += pnoise(u, v, cu, cv, seed + o * 137) * amp;
    norm += amp;
    amp *= 0.5;
    cu *= 2;
    cv *= 2;
  }
  return sum / norm;
}

function makeScratches(seed, count, minLen, maxLen, wMin, wMax, sMin, sMax) {
  const rand = mulberry32(seed);
  const list = [];
  for (let i = 0; i < count; i++) {
    const ax = rand();
    const ay = rand();
    const ang = rand() * Math.PI * 2;
    const len = minLen + rand() * (maxLen - minLen);
    list.push({
      ax,
      ay,
      bx: ax + Math.cos(ang) * len,
      by: ay + Math.sin(ang) * len,
      w: wMin + rand() * (wMax - wMin),
      s: sMin + rand() * (sMax - sMin),
    });
  }
  return list;
}

// Wrapped distance-to-segment mask in tile space so scratches tile cleanly.
function scratchMask(u, v, list) {
  let best = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    let dx = u - s.ax;
    dx -= Math.round(dx);
    let dy = v - s.ay;
    dy -= Math.round(dy);
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const t = clamp01((dx * ex + dy * ey) / (ex * ex + ey * ey));
    const px = dx - ex * t;
    const py = dy - ey * t;
    const d = Math.sqrt(px * px + py * py);
    if (d < s.w) {
      const k = (1 - d / s.w) * s.s;
      if (k > best) best = k;
    }
  }
  return best;
}

const ARMOR_SCRATCHES = makeScratches(9101, 16, 0.06, 0.34, 0.0022, 0.0055, 0.45, 1);
const STEEL_SCRATCHES = makeScratches(9237, 20, 0.08, 0.42, 0.002, 0.005, 0.4, 1);

// Staggered armor plating layout: three large T-junction plates, a bolted
// access hatch and a worn stencil label. Keeps big faces from reading as a
// uniform checker grid.
const ARMOR_SEAM_V = 0.36;
const ARMOR_SEAM_UA = 0.58;
const ARMOR_SEAM_UB = 0.24;
const ARMOR_HATCH = { cx: 0.79, cy: 0.64, hw: 0.085, hh: 0.135 };
const ARMOR_BOLTS = [
  // below the main horizontal seam
  0.12, 0.425, 0.36, 0.425, 0.7, 0.425, 0.88, 0.425,
  // upper-left plate
  0.185, 0.1, 0.185, 0.26,
  // lower-right vertical seam
  0.635, 0.54, 0.635, 0.76, 0.635, 0.93,
  // hatch corner bolts
  0.725, 0.535, 0.855, 0.535, 0.725, 0.745, 0.855, 0.745,
  // top frame
  0.42, 0.07, 0.94, 0.06,
];

// ---------------------------------------------------------------------------
// Per-pixel surface samplers. Each writes into a shared scratch object:
//   aR/aG/aB albedo (sRGB 0..1), h height (0..1), ro roughness, me metalness
// ---------------------------------------------------------------------------

function armorSample(u, v, out) {
  const dV = Math.abs(v - ARMOR_SEAM_V);
  const dA = v >= ARMOR_SEAM_V ? Math.abs(u - ARMOR_SEAM_UA) : 1;
  const dB = v < ARMOR_SEAM_V ? Math.abs(u - ARMOR_SEAM_UB) : 1;
  const dFrame = Math.min(u, 1 - u, v, 1 - v);
  const dSeam = Math.min(dV, dA, dB, dFrame);
  const groove = smoothstep(0.009, 0.0016, dSeam);
  const bevel = smoothstep(0.03, 0.009, dSeam) * (1 - groove);

  const hatchD = Math.max(Math.abs(u - ARMOR_HATCH.cx) - ARMOR_HATCH.hw, Math.abs(v - ARMOR_HATCH.cy) - ARMOR_HATCH.hh);
  const hatchIn = smoothstep(0.004, -0.006, hatchD);
  const hatchEdge = smoothstep(0.011, 0.002, Math.abs(hatchD));
  const grooveAll = Math.max(groove, hatchEdge);

  let panelId = 0;
  if (v < ARMOR_SEAM_V) panelId = u < ARMOR_SEAM_UB ? 0 : 1;
  else panelId = u < ARMOR_SEAM_UA ? 2 : 3;
  if (hatchIn > 0.5) panelId = 4;
  const panelTint = (hash2i(panelId, 3, 911) - 0.5) * 0.13;

  let rivet = 0;
  for (let i = 0; i < ARMOR_BOLTS.length; i += 2) {
    const dx = u - ARMOR_BOLTS[i];
    const dy = v - ARMOR_BOLTS[i + 1];
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.016) rivet = Math.max(rivet, 1 - d / 0.016);
  }
  const rivetDome = rivet > 0 ? Math.sqrt(rivet) : 0;
  const rivetRing = rivet > 0 ? smoothstep(0.35, 0.05, rivet) * smoothstep(0.0, 0.12, rivet) : 0;

  const paint = fbm(u, v, 6, 6, 101, 4);
  const grain = pnoise(u, v, 128, 128, 7);
  const grimeN = fbm(u, v, 4, 4, 203, 4);
  const chipN = fbm(u, v, 26, 26, 307, 3);
  const scr = scratchMask(u, v, ARMOR_SCRATCHES);

  // Worn stencil label inside the upper-right plate (neutral ink multiplies
  // whatever paint color the material carries).
  let labelInk = 0;
  let labelPlate = 0;
  if (u > 0.63 && u < 0.85 && v > 0.09 && v < 0.2) {
    const lu = (u - 0.63) / 0.22;
    const lv = (v - 0.09) / 0.11;
    const border = lu < 0.08 || lu > 0.92 || lv < 0.15 || lv > 0.85 ? 1 : 0;
    const bars =
      lv > 0.36 && lv < 0.68 && ((lu > 0.14 && lu < 0.31) || (lu > 0.37 && lu < 0.53) || (lu > 0.59 && lu < 0.67) || (lu > 0.73 && lu < 0.9)) ? 1 : 0;
    const wear = smoothstep(0.3, 0.62, chipN + paint * 0.2);
    labelInk = Math.max(border, bars) * wear;
    labelPlate = 1;
  }

  // Grime pools in recesses and the lower half of each tile, plus streaks.
  const streak = pnoise(u, v, 26, 3, 219);
  const grime = smoothstep(0.54, 0.86, grimeN + (v - 0.5) * 0.12 + (1 - smoothstep(0, 0.07, dSeam)) * 0.14 + (streak - 0.5) * 0.22);

  // Worn bare-metal chips hug seams/hatch/bolts plus a few bare specks.
  const edgeBand = Math.max(smoothstep(0.045, 0.004, dSeam) * (1 - groove), hatchEdge * 0.9);
  const chipSpeck = smoothstep(0.78, 0.92, chipN) * smoothstep(0.34, 0.58, paint) * 0.65;
  const chip = Math.max(edgeBand * smoothstep(0.42, 0.68, chipN + grain * 0.08), divotChip(rivet, chipN), chipSpeck);

  let lum = 1.0 + panelTint + (paint - 0.5) * 0.11 + (grain - 0.5) * 0.04;
  lum += bevel * 0.05;
  lum += rivetDome * 0.1;
  lum += rivetRing * 0.05;
  lum += hatchIn * 0.025 + labelPlate * 0.02;
  lum -= labelInk * 0.42;
  lum = lerp(lum, 0.3, grooveAll * 0.95);
  lum = lerp(lum, 1.0, chip * 0.9);
  lum = lerp(lum, 1.0, scr * 0.72);
  lum *= 1 - grime * 0.18;
  lum = clamp01(lum);

  out.aR = lum;
  out.aG = clamp01(lum * 0.992 + grime * 0.008);
  out.aB = clamp01(lum * 0.978 - grime * 0.004);

  let rough = 0.7 + (paint - 0.5) * 0.14 + (grain - 0.5) * 0.06;
  rough = lerp(rough, 0.96, grime);
  rough = lerp(rough, 0.38, chip * 0.9);
  rough = lerp(rough, 0.4, rivetRing * 0.8);
  rough = lerp(rough, 0.48, scr * 0.65);
  rough = lerp(rough, 0.7, labelInk * 0.5);
  rough = lerp(rough, 0.96, grooveAll * 0.9);
  out.ro = clamp01(rough);

  let metal = 0.36 + (paint - 0.5) * 0.1 + bevel * 0.16 + rivetDome * 0.3;
  metal = lerp(metal, 0.22, grime * 0.8);
  metal = lerp(metal, 1.0, chip);
  metal = lerp(metal, 1.0, scr * 0.85);
  metal = lerp(metal, 0.2, labelInk * 0.7);
  metal = lerp(metal, 0.12, grooveAll);
  out.me = clamp01(metal);

  let h = 0.54 + (paint - 0.5) * 0.06 + bevel * 0.18 + rivetDome * 0.3 + hatchIn * 0.08;
  h -= grooveAll * 0.46;
  h -= chip * 0.14;
  h -= scr * 0.12;
  h -= labelInk * 0.035;
  h += (grain - 0.5) * 0.035;
  out.h = clamp01(h);
}

function divotChip(rivet, chipN) {
  // Bolt heads have a tiny worn ring around their base.
  return rivet > 0.35 && rivet < 0.72 ? smoothstep(0.42, 0.68, chipN) * 0.45 : 0;
}

function steelSample(u, v, out) {
  const brushed = pnoise(u, v, 3, 96, 401) * 0.6 + pnoise(u, v, 6, 160, 402) * 0.25 + pnoise(u, v, 12, 64, 403) * 0.15;
  const fine = pnoise(u, v, 128, 128, 407);
  const band = 0.5 + 0.5 * Math.sin((v * 4 + brushed * 0.08) * Math.PI * 2);
  const sootN = fbm(u, v, 4, 4, 411, 4);
  const drip = pnoise(u, v, 28, 4, 419);
  const soot = smoothstep(0.56, 0.88, sootN + (drip - 0.5) * 0.2);
  const pitRaw = pnoise(u, v, 44, 44, 421);
  const pit = smoothstep(0.83, 0.95, pitRaw) * smoothstep(0.4, 0.68, fbm(u, v, 6, 6, 423, 3));
  const scr = scratchMask(u, v, STEEL_SCRATCHES);

  let lum = 0.99 + (brushed - 0.5) * 0.34 + band * 0.05 + (fine - 0.5) * 0.05;
  lum = lerp(lum, 0.52, soot * 0.8);
  lum = lerp(lum, 0.22, pit * 0.9);
  lum = lerp(lum, 1.0, scr * 0.75);
  lum = clamp01(lum);

  out.aR = lum;
  out.aG = clamp01(lum * 0.995 + soot * 0.006);
  out.aB = clamp01(lum * 0.99 + soot * 0.014);

  let rough = 0.68 + (0.5 - brushed) * 0.34 + (band - 0.5) * 0.05;
  rough = lerp(rough, 0.97, soot);
  rough = lerp(rough, 0.95, pit);
  rough = lerp(rough, 0.3, scr * 0.85);
  out.ro = clamp01(rough);

  let metal = 0.88 + (brushed - 0.5) * 0.24;
  metal = lerp(metal, 0.3, soot * 0.85);
  metal = lerp(metal, 0.15, pit);
  metal = lerp(metal, 1.0, scr * 0.85);
  out.me = clamp01(metal);

  let h = 0.5 + (brushed - 0.5) * 0.4 + (band - 0.5) * 0.1;
  h -= pit * 0.38;
  h -= scr * 0.16;
  h += (fine - 0.5) * 0.045;
  out.h = clamp01(h);
}

function rubberSample(u, v, out) {
  // Staggered chevron lugs: 4 columns x 5 rows per tile.
  const cols = 4;
  const rows = 5;
  const rv = v * rows;
  const row = Math.floor(rv);
  const fy = rv - row;
  const cu = (u * cols + (row % 2) * 0.5) % 1;
  const edgeY = Math.min(fy, 1 - fy);
  const edgeX = Math.min(cu, 1 - cu);
  const grooveRow = smoothstep(0.14, 0.03, edgeY);
  // V-shaped lug: the lateral groove slants through each row.
  const vPos = Math.abs((cu - 0.5) + (fy - 0.5) * 0.42);
  const grooveV = smoothstep(0.08, 0.02, vPos);
  const sipe = smoothstep(0.024, 0.006, Math.abs(cu - 0.3)) * 0.7 + smoothstep(0.024, 0.006, Math.abs(cu - 0.7)) * 0.7;
  const groove = clamp01(Math.max(grooveRow, grooveV, sipe * smoothstep(0.2, 0.35, fy) * smoothstep(0.8, 0.65, fy)));
  const lugTop = (1 - groove) * smoothstep(0.2, 0.4, edgeY) * smoothstep(0.14, 0.3, edgeX);

  const grain = pnoise(u, v, 128, 128, 501);
  const mottle = fbm(u, v, 8, 8, 503, 3);
  const scuffN = fbm(u, v, 6, 6, 509, 3);
  const scuff = smoothstep(0.54, 0.8, scuffN) * lugTop;

  let lum = lerp(0.52, 0.98 + (mottle - 0.5) * 0.18, lugTop);
  lum += (grain - 0.5) * 0.14;
  lum = lerp(lum, 0.82, scuff * 0.5);
  lum = clamp01(lum);
  out.aR = lum;
  out.aG = lum;
  out.aB = lum;

  let rough = lerp(1.0, 0.84 + (mottle - 0.5) * 0.1, lugTop);
  rough = lerp(rough, 0.66, scuff * 0.5);
  out.ro = clamp01(rough);

  let h = 0.24 + lugTop * 0.52 + (mottle - 0.5) * 0.05;
  h -= groove * 0.16;
  h += (grain - 0.5) * 0.1;
  h -= scuff * 0.05;
  out.h = clamp01(h);
  out.me = 0;
}

function chitinSample(u, v, out) {
  // Overlapping curved carapace bands: soft tucks, longitudinal striations,
  // mottling and pores instead of a hard plate grid.
  const rows = 3;
  const rv = v * rows;
  const row = Math.floor(rv);
  const fy = rv - row;
  // Wavy band boundary so the plates read as organic shells, not bricks.
  const wav = Math.sin((u * 3 + row * 0.37) * Math.PI * 2) * 0.05;
  const fyW = clamp01(fy + wav);
  const groove = smoothstep(0.11, 0.015, Math.min(fy, 1 - fy));
  const dome = Math.sin(Math.PI * fyW);
  const lip = smoothstep(0.38, 0.14, fyW) * (1 - groove);
  const tuck = smoothstep(0.62, 0.92, fyW) * (1 - groove);
  // Fine longitudinal ribs stretched along the shell.
  const striate = pnoise(u, v, 30, 3, 620) * 0.65 + pnoise(u, v, 14, 2, 622) * 0.35;
  const mottle = fbm(u, v, 6, 6, 601, 4);
  const grain = pnoise(u, v, 96, 96, 603);
  const poreRaw = pnoise(u, v, 46, 46, 607);
  const pore = smoothstep(0.84, 0.95, poreRaw) * smoothstep(0.42, 0.7, fbm(u, v, 5, 5, 609, 3));
  const speck = smoothstep(0.72, 0.86, fbm(u, v, 14, 14, 611, 3));

  let lum = 0.97 + (mottle - 0.5) * 0.18 + (striate - 0.5) * 0.14 + lip * 0.07 + dome * 0.04;
  lum = lerp(lum, 0.78, tuck * 0.55);
  lum = lerp(lum, 0.58, groove * 0.8);
  lum = lerp(lum, 0.4, pore * 0.65);
  lum = lerp(lum, 0.86, speck * 0.35);
  lum += (grain - 0.5) * 0.05;
  lum = clamp01(lum);
  out.aR = lum;
  out.aG = clamp01(lum * 0.99);
  out.aB = clamp01(lum * 0.96);

  let rough = 0.52 + (1 - striate) * 0.2 + (mottle - 0.5) * 0.12;
  rough = lerp(rough, 0.95, groove);
  rough = lerp(rough, 0.9, pore);
  rough = lerp(rough, 0.38, lip * 0.65);
  rough = lerp(rough, 0.8, tuck * 0.5);
  out.ro = clamp01(rough);

  let h = 0.3 + dome * 0.32 + lip * 0.12 + (1 - groove) * 0.08 + (striate - 0.5) * 0.1;
  h -= groove * 0.22;
  h -= tuck * 0.14;
  h -= pore * 0.18;
  h += (grain - 0.5) * 0.05;
  out.h = clamp01(h);
  out.me = 0;
}

function glowSample(u, v, out) {
  // Radial sensor iris centred on the sphere front (sphere UV front pole sits
  // at u=0.75, v=0.5): hot pupil, soft fibrous iris, limbal ring and a strong
  // outer glow so eye materials keep their intensity.
  let du = u - 0.75;
  if (du > 0.5) du -= 1;
  if (du < -0.5) du += 1;
  const dv = v - 0.5;
  const r = Math.sqrt(du * du + dv * dv) * 2;
  const ang = Math.atan2(dv, du);
  const core = 1 - smoothstep(0.05, 0.24, r);
  const iris = smoothstep(0.2, 0.34, r) * (1 - smoothstep(0.7, 0.82, r));
  const limbal = smoothstep(0.6, 0.78, r) * (1 - smoothstep(0.84, 0.96, r));
  const spokes = 0.5 + 0.5 * Math.sin(ang * 16 + r * 4);
  const mottle = fbm(u, v, 8, 8, 701, 3);

  let e = 0.78 + (mottle - 0.5) * 0.05;
  e = lerp(e, 1.0, core);
  e += iris * ((spokes - 0.5) * 0.15 + 0.03 * Math.cos((r - 0.5) * 28));
  e -= limbal * 0.22;
  e = clamp01(e);
  out.aR = e;
  out.aG = e;
  out.aB = e;
  out.e = e;

  const rough = clamp01(0.86 - core * 0.3 + (mottle - 0.5) * 0.08);
  out.ro = rough;
  const h = clamp01(0.68 + core * 0.16 + iris * (spokes - 0.5) * 0.1 - limbal * 0.2 + (mottle - 0.5) * 0.04);
  out.h = h;
  out.me = 0;
}

// ---------------------------------------------------------------------------
// Canvas + texture plumbing
// ---------------------------------------------------------------------------

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function finish(canvas, srgb, repeat) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Runs a sampler over a full tile and returns the requested map textures.
function buildSet(size, sampler, { repeat = 2, metal = true, emissive = false } = {}) {
  const albedoCv = makeCanvas(size);
  const bumpCv = makeCanvas(size);
  const roughCv = makeCanvas(size);
  const metalCv = metal ? makeCanvas(size) : null;
  const aCtx = albedoCv.getContext('2d');
  const bCtx = bumpCv.getContext('2d');
  const rCtx = roughCv.getContext('2d');
  const mCtx = metalCv ? metalCv.getContext('2d') : null;
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const mImg = mCtx ? mCtx.createImageData(size, size) : null;
  const ad = aImg.data;
  const bd = bImg.data;
  const rd = rImg.data;
  const md = mImg ? mImg.data : null;
  const out = { aR: 0, aG: 0, aB: 0, h: 0, ro: 0, me: 0, e: 0 };
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      sampler(u, v, out);
      const i = (y * size + x) * 4;
      ad[i] = Math.round(clamp01(out.aR) * 255);
      ad[i + 1] = Math.round(clamp01(out.aG) * 255);
      ad[i + 2] = Math.round(clamp01(out.aB) * 255);
      ad[i + 3] = 255;
      const hv = Math.round(clamp01(out.h) * 255);
      bd[i] = hv;
      bd[i + 1] = hv;
      bd[i + 2] = hv;
      bd[i + 3] = 255;
      const rv = Math.round(clamp01(out.ro) * 255);
      rd[i] = rv;
      rd[i + 1] = rv;
      rd[i + 2] = rv;
      rd[i + 3] = 255;
      if (md) {
        const mv = Math.round(clamp01(out.me) * 255);
        md[i] = mv;
        md[i + 1] = mv;
        md[i + 2] = mv;
        md[i + 3] = 255;
      }
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  if (mCtx) mCtx.putImageData(mImg, 0, 0);
  const set = {
    albedo: finish(albedoCv, true, repeat),
    bump: finish(bumpCv, false, repeat),
    rough: finish(roughCv, false, repeat),
    metal: mCtx ? finish(metalCv, false, repeat) : null,
  };
  if (emissive) {
    const eCv = makeCanvas(size);
    const eCtx = eCv.getContext('2d');
    const eImg = eCtx.createImageData(size, size);
    const ed = eImg.data;
    for (let i = 0; i < ed.length; i += 4) {
      const ev = ad[i]; // glow sampler writes the emissive scalar into albedo R
      ed[i] = ev;
      ed[i + 1] = ev;
      ed[i + 2] = ev;
      ed[i + 3] = 255;
    }
    eCtx.putImageData(eImg, 0, 0);
    set.emissive = finish(eCv, true, repeat);
    // Emissive sets reuse the bump texture as roughness; drop duplicates.
    set.albedo.dispose();
    set.albedo = null;
    set.rough.dispose();
    set.rough = null;
  }
  return set;
}

const ORGANIC_TYPES = new Set(['critter', 'hatcher', 'gnat', 'sower']);

// Source material role -> detail category for the shared EnemySystem.mats.
const SHARED_ROLES = {
  body: 'armor',
  dark: 'steel',
  steel: 'steel',
  rotor: 'steel',
  armor: 'armor',
  tire: 'rubber',
  glowWhite: 'energy',
};

const UPGRADED = new WeakSet();

function canUpgrade(mat) {
  if (!mat || mat.isMeshStandardMaterial !== true) return false;
  if (mat.transparent === true || mat.opacity < 1) return false;
  if (mat.wireframe === true) return false;
  if (mat.depthWrite === false) return false;
  if (mat.blending !== THREE.NormalBlending) return false;
  return true;
}

function classify(mat, organic) {
  if (mat.emissiveIntensity >= 1.0 && mat.emissive && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.05) return 'energy';
  if (mat.metalness <= 0.15 && mat.roughness >= 0.72) return 'rubber';
  if (organic && mat.metalness < 0.6) return 'chitin';
  if (mat.metalness >= 0.6) return 'steel';
  return 'armor';
}

function applyDetail(mat, category, tex) {
  switch (category) {
    case 'armor':
      mat.map = tex.armor.albedo;
      mat.bumpMap = tex.armor.bump;
      mat.roughnessMap = tex.armor.rough;
      mat.metalnessMap = tex.armor.metal;
      mat.bumpScale = 0.055;
      break;
    case 'steel':
      mat.map = tex.steel.albedo;
      mat.bumpMap = tex.steel.bump;
      mat.roughnessMap = tex.steel.rough;
      mat.metalnessMap = tex.steel.metal;
      mat.bumpScale = 0.055;
      break;
    case 'rubber':
      mat.map = tex.rubber.albedo;
      mat.bumpMap = tex.rubber.bump;
      mat.roughnessMap = tex.rubber.rough;
      mat.metalnessMap = null;
      mat.bumpScale = 0.085;
      break;
    case 'chitin':
      mat.map = tex.chitin.albedo;
      mat.bumpMap = tex.chitin.bump;
      mat.roughnessMap = tex.chitin.rough;
      mat.metalnessMap = null;
      mat.bumpScale = 0.08;
      break;
    case 'energy':
      mat.emissiveMap = tex.glow.emissive;
      mat.bumpMap = tex.glow.bump;
      mat.roughnessMap = tex.glow.bump;
      mat.bumpScale = 0.02;
      break;
    default:
      return false;
  }
  mat.userData.enemyDetail = category;
  mat.needsUpdate = true;
  return true;
}

class EnemyMaterialKit {
  constructor(size = TEX_SIZE) {
    this.size = size;
    this.textures = {
      armor: buildSet(size, armorSample, { repeat: 1, metal: true }),
      steel: buildSet(size, steelSample, { repeat: 2, metal: true }),
      rubber: buildSet(size, rubberSample, { repeat: 2, metal: false }),
      chitin: buildSet(size, chitinSample, { repeat: 1, metal: false }),
      glow: buildSet(size, glowSample, { repeat: 1, metal: false, emissive: true }),
    };
    // Flattened texture list: armor 4 + steel 4 + rubber 3 + chitin 3 + glow 2 = 16.
    this.textureList = [];
    for (const key of Object.keys(this.textures)) {
      const set = this.textures[key];
      for (const slot of ['albedo', 'bump', 'rough', 'metal', 'emissive']) {
        if (set[slot]) this.textureList.push(set[slot]);
      }
    }
    this.sharedRoles = new WeakMap();
    this.sharedCategory = new WeakMap();
    this.variants = new WeakMap();
    this.variantList = [];
    this.sharedPrepared = false;
    this.stats = { spawns: 0, meshes: 0, upgraded: 0, skipped: 0, remapped: 0 };
  }

  get textureCount() {
    return this.textureList.length;
  }

  // Upgrade the shared EnemySystem.mats + projectile orb materials once.
  prepareShared(mats, orbMats) {
    if (!mats) return;
    for (const key of Object.keys(SHARED_ROLES)) {
      const mat = mats[key];
      if (!mat) continue;
      const category = SHARED_ROLES[key];
      this.sharedRoles.set(mat, key);
      this.sharedCategory.set(mat, category);
      if (!UPGRADED.has(mat)) {
        applyDetail(mat, category, this.textures);
        UPGRADED.add(mat);
      }
    }
    if (orbMats) {
      for (const type of Object.keys(orbMats)) {
        const mat = orbMats[type];
        if (mat && !UPGRADED.has(mat)) {
          applyDetail(mat, 'energy', this.textures);
          UPGRADED.add(mat);
        }
      }
    }
    this.sharedPrepared = true;
  }

  _variant(source, category) {
    let byCat = this.variants.get(source);
    if (!byCat) {
      byCat = new Map();
      this.variants.set(source, byCat);
    }
    let variant = byCat.get(category);
    if (variant) return variant;
    variant = source.clone();
    variant.name = `${source.name || 'enemyMat'}:${category}`;
    applyDetail(variant, category, this.textures);
    UPGRADED.add(variant);
    byCat.set(category, variant);
    this.variantList.push(variant);
    return variant;
  }

  // Central post-build hook: detail every opaque MeshStandardMaterial in an
  // enemy visual. Returns a small summary (also accumulated in stats).
  upgradeVisual(root, typeId) {
    if (!root) return null;
    const organic = ORGANIC_TYPES.has(typeId);
    const summary = { meshes: 0, upgraded: 0, skipped: 0, remapped: 0 };
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      summary.meshes++;
      for (let i = 0; i < mats.length; i++) {
        let mat = mats[i];
        if (!mat) continue;
        if (!canUpgrade(mat)) {
          summary.skipped++;
          continue;
        }
        // Shared armor/body shells on organic types swap to cached chitin
        // variants (even though the shared source itself is already detailed).
        const role = this.sharedRoles.get(mat);
        if (organic && (role === 'armor' || role === 'body')) {
          mat = this._variant(mat, 'chitin');
          if (Array.isArray(obj.material)) obj.material[i] = mat;
          else obj.material = mat;
          summary.remapped++;
          summary.upgraded++;
          continue;
        }
        if (UPGRADED.has(mat)) {
          summary.upgraded++;
          continue;
        }
        const category = role ? this.sharedCategory.get(mat) : classify(mat, organic);
        applyDetail(mat, category, this.textures);
        UPGRADED.add(mat);
        summary.upgraded++;
      }
    });
    this.stats.spawns++;
    this.stats.meshes += summary.meshes;
    this.stats.upgraded += summary.upgraded;
    this.stats.skipped += summary.skipped;
    this.stats.remapped += summary.remapped;
    return summary;
  }
}

let sharedKit = null;

export function getEnemyMaterialKit() {
  if (!sharedKit) sharedKit = new EnemyMaterialKit();
  return sharedKit;
}

export function isOrganicEnemyType(typeId) {
  return ORGANIC_TYPES.has(typeId);
}
