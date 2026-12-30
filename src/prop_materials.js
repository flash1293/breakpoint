import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// ---------------------------------------------------------------------------
// Procedural material / texture kit for interactive props:
// fuel barrels, vehicles, pickups, weapon cases and support deployables.
//
// Every texture is a small (256-512) CanvasTexture generated once and cached
// for the lifetime of the page. Systems build their materials from these
// shared maps so repeated spawns/resets never allocate new GPU textures.
// ---------------------------------------------------------------------------

const TEX = {
  metal: 'metal', // neutral painted/scuffed steel albedo
  metalBump: 'metalBump', // matching bump map
  metalRough: 'metalRough', // G=roughness, B=metalness control map
  paint: 'paint', // automotive paint albedo (flake / seams / chips)
  paintRough: 'paintRough', // G=roughness, B=metalness clearcoat variation
  tire: 'tire', // tread albedo / bump
  glass: 'glass', // tinted window reflection + grime
  hazard: 'hazard', // worn yellow/black diagonal hazard stripes
  barrel: 'barrel', // red fuel drum wrap with hazard diamonds + labels
  barrelTop: 'barrelTop', // drum lid detail (bung, rim, rust, warning)
  light: 'light', // lens / LED ribbing for emissive lamps and beacons
  medkit: 'medkit', // medical case face
  ammo: 'ammo', // ammo crate face
  overdrive: 'overdrive', // overdrive energy cell badge
  shield: 'shield', // AEGIS shield badge
  turret: 'turret', // sentry turret badge
  drone: 'drone', // wasp escort badge
  decoy: 'decoy', // holo decoy badge
  cache: 'cache', // rooftop cache crate face
  rim: 'rim', // alloy / steel wheel face (spokes, lugs, brake slots)
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, { srgb = true, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = anisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function fillGradient(ctx, w, h, stops, vertical = true) {
  const g = vertical ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, 0);
  for (const [t, col] of stops) g.addColorStop(t, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function addGrain(ctx, w, h, rng, amount = 10) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * 2 * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function addMottle(ctx, w, h, rng, count, palette, minR, maxR, minA, maxA) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = minR + rng() * (maxR - minR);
    const col = palette[(rng() * palette.length) | 0];
    const a = minA + rng() * (maxA - minA);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col},${a})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function addScratches(ctx, w, h, rng, count, { light = 'rgba(255,255,255,0.38)', dark = 'rgba(18,20,24,0.35)', maxLen = 70 } = {}) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 6 + rng() * maxLen;
    const ang = (rng() - 0.5) * 2.2 + (rng() > 0.6 ? Math.PI / 2 : 0);
    ctx.strokeStyle = rng() > 0.48 ? light : dark;
    ctx.lineWidth = 0.5 + rng() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(ang) * len * 0.5 + (rng() - 0.5) * 8,
      y + Math.sin(ang) * len * 0.5 + (rng() - 0.5) * 8,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    );
    ctx.stroke();
  }
}

function addStreaks(ctx, w, h, rng, count, colors, minH, maxH, alpha, width = 2) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = minH + rng() * (maxH - minH);
    const col = colors[(rng() * colors.length) | 0];
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(${col},${alpha * (0.6 + rng() * 0.7)})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    const ww = width * (0.4 + rng() * 1.4);
    ctx.fillRect(x, y, ww, len);
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawRivets(ctx, pts, r = 3.2) {
  for (const [x, y] of pts) {
    ctx.fillStyle = 'rgba(10,12,15,0.62)';
    ctx.beginPath();
    ctx.arc(x + 0.8, y + 1.0, r, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.4, x, y, r);
    g.addColorStop(0, '#f0f1f2');
    g.addColorStop(0.55, '#9da1a6');
    g.addColorStop(1, '#5a5e63');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Encode a grayscale "roughness" canvas into a map where G = roughness and
// B = inverse metalness, matching three.js roughnessMap / metalnessMap channel
// reads so one small texture drives both material responses.
function encodeRoughMetal(roughCanvas, metalSlope = 0.9) {
  const w = roughCanvas.width;
  const h = roughCanvas.height;
  const src = roughCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < src.length; i += 4) {
    const g = src[i];
    d[i] = g;
    d[i + 1] = g;
    d[i + 2] = Math.max(0, Math.min(255, Math.round(255 - g * metalSlope)));
    d[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return out;
}

// ---------------------------------------------------------------------------
// Texture generators
// ---------------------------------------------------------------------------

function makeMetalAlbedo() {
  const w = 512;
  const h = 512;
  const rng = mulberry32(0x6d657461);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [
    [0, '#dedede'],
    [0.45, '#cfd0d1'],
    [0.7, '#d6d6d6'],
    [1, '#c3c5c7'],
  ]);
  addMottle(ctx, w, h, rng, 70, ['255,255,255', '120,124,130', '86,80,72', '190,196,204'], 18, 105, 0.03, 0.12);

  // fine brushed grain
  for (let i = 0; i < 720; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 18 + rng() * 90;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(255,255,255,${0.03 + rng() * 0.06})` : `rgba(30,34,40,${0.03 + rng() * 0.07})`;
    ctx.lineWidth = 0.5 + rng() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 1.6);
    ctx.stroke();
  }

  // Panel seams: border framing + centre split; dark groove with a light bevel.
  const seam = (x1, y1, x2, y2, width = 3) => {
    ctx.strokeStyle = 'rgba(42,46,52,0.82)';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1 + 2, y1 + 2);
    ctx.lineTo(x2 + 2, y2 + 2);
    ctx.stroke();
  };
  ctx.save();
  ctx.strokeStyle = 'rgba(50,54,60,0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.restore();
  seam(0, h * 0.5, w, h * 0.5);
  seam(w * 0.5, 0, w * 0.5, h);

  // Rivet rows along panel edges.
  const rivets = [];
  for (let x = 22; x < w; x += 52) {
    rivets.push([x, 16], [x, h - 16], [x, h * 0.5 - 12], [x, h * 0.5 + 12]);
  }
  for (let y = 40; y < h - 20; y += 52) {
    rivets.push([16, y], [w - 16, y], [w * 0.5 - 12, y], [w * 0.5 + 12, y]);
  }
  drawRivets(ctx, rivets, 2.6);

  // Chipped paint / exposed metal / grime blotches.
  for (let i = 0; i < 46; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 2 + rng() * 10;
    const rh = 1.5 + rng() * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = rng() > 0.55 ? `rgba(88,92,98,${0.3 + rng() * 0.4})` : `rgba(128,88,58,${0.22 + rng() * 0.32})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  addStreaks(ctx, w, h, rng, 28, ['62,58,52', '98,82,62', '36,38,42'], 26, 140, 0.12, 3);
  addScratches(ctx, w, h, rng, 48, { maxLen: 90 });
  addGrain(ctx, w, h, rng, 7);
  return canvasTexture(c, { srgb: true });
}

function makeMetalBump() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x6d62756d);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  addMottle(ctx, w, h, rng, 32, ['200,200,200', '50,50,50'], 12, 54, 0.05, 0.16);

  // panel grooves
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  // bevelled highlight next to grooves
  ctx.strokeStyle = 'rgba(235,235,235,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2 + 3);
  ctx.lineTo(w, h / 2 + 3);
  ctx.moveTo(w / 2 + 3, 0);
  ctx.lineTo(w / 2 + 3, h);
  ctx.stroke();

  // rivets: bright domes with dark ring
  const rivets = [];
  for (let x = 12; x < w; x += 26) rivets.push([x, 9], [x, h - 9], [x, h / 2 - 7], [x, h / 2 + 7]);
  for (let y = 22; y < h - 10; y += 26) rivets.push([9, y], [w - 9, y], [w / 2 - 7, y], [w / 2 + 7, y]);
  for (const [x, y] of rivets) {
    ctx.fillStyle = '#323232';
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6d6d6';
    ctx.beginPath();
    ctx.arc(x, y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  addScratches(ctx, w, h, rng, 34, { light: 'rgba(255,255,255,0.6)', dark: 'rgba(20,20,20,0.55)', maxLen: 48 });
  addGrain(ctx, w, h, rng, 22);
  return canvasTexture(c, { srgb: false });
}

function makeMetalRough() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x6d726f75);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a8a8a'; // ~0.54 roughness base
  ctx.fillRect(0, 0, w, h);
  addMottle(ctx, w, h, rng, 42, ['205,205,205', '70,70,70', '150,150,150'], 14, 62, 0.08, 0.24);
  // grime / dirt patches: rougher, less metallic
  for (let i = 0; i < 30; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 8 + rng() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(225,225,225,${0.12 + rng() * 0.24})`);
    g.addColorStop(1, 'rgba(225,225,225,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // smooth scratches / polished metal
  addScratches(ctx, w, h, rng, 36, { light: 'rgba(40,40,40,0.7)', dark: 'rgba(220,220,220,0.35)', maxLen: 52 });
  // seams rough
  ctx.strokeStyle = 'rgba(215,215,215,0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  addGrain(ctx, w, h, rng, 12);
  const encoded = encodeRoughMetal(c, 0.9);
  return canvasTexture(encoded, { srgb: false });
}

function makePaintAlbedo() {
  const w = 512;
  const h = 512;
  const rng = mulberry32(0x7061696e);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [
    [0, '#e7e4df'],
    [0.5, '#dedcd8'],
    [1, '#d2d0cc'],
  ]);
  addMottle(ctx, w, h, rng, 46, ['255,255,255', '120,126,134', '170,160,150'], 24, 120, 0.025, 0.09);

  // metallic flake speckle
  for (let i = 0; i < 4800; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${0.04 + rng() * 0.08})` : `rgba(60,64,70,${0.03 + rng() * 0.06})`;
    ctx.fillRect(x, y, 1 + rng() * 1.3, 1 + rng() * 1.3);
  }

  // panel edge framing (reads as panel gaps between body boxes)
  ctx.strokeStyle = 'rgba(38,42,48,0.78)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // fine clearcoat polish streaks
  for (let i = 0; i < 90; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 20 + rng() * 150;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(255,255,255,${0.03 + rng() * 0.05})` : `rgba(40,44,50,${0.02 + rng() * 0.04})`;
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 3);
    ctx.stroke();
  }

  // scuffs, light dirt and a few stone chips
  addMottle(ctx, w, h, rng, 18, ['92,88,80', '140,132,120'], 20, 80, 0.04, 0.12);
  addScratches(ctx, w, h, rng, 16, { light: 'rgba(255,255,255,0.42)', dark: 'rgba(52,54,58,0.42)', maxLen: 60 });
  for (let i = 0; i < 24; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.4 ? 'rgba(56,58,62,0.55)' : 'rgba(150,124,96,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + rng() * 3.2, 0.8 + rng() * 1.8, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  addGrain(ctx, w, h, rng, 4);
  return canvasTexture(c, { srgb: true });
}

function makePaintRough() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x70726f75);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  // dark base = glossy clearcoat
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, w, h);
  // polish / clearcoat patches
  addMottle(ctx, w, h, rng, 34, ['100,100,100', '20,20,20', '150,150,150'], 18, 70, 0.12, 0.34);
  // streaky buff marks
  for (let i = 0; i < 60; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 24 + rng() * 110;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(150,150,150,${0.08 + rng() * 0.14})` : `rgba(18,18,18,${0.1 + rng() * 0.18})`;
    ctx.lineWidth = 1 + rng() * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 6);
    ctx.stroke();
  }
  // dirt/grime patches = rough
  for (let i = 0; i < 16; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 14 + rng() * 46;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(205,205,205,${0.2 + rng() * 0.25})`);
    g.addColorStop(1, 'rgba(205,205,205,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // scratches = rougher
  addScratches(ctx, w, h, rng, 22, { light: 'rgba(190,190,190,0.6)', dark: 'rgba(30,30,30,0.5)', maxLen: 48 });
  // panel gap edges rough
  ctx.strokeStyle = 'rgba(210,210,210,0.8)';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  addGrain(ctx, w, h, rng, 10);
  const encoded = encodeRoughMetal(c, 0.75);
  return canvasTexture(encoded, { srgb: false });
}

function makeTire() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x74697265);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#757575';
  ctx.fillRect(0, 0, w, h);

  // sidewall shoulder zones top/bottom (v direction wraps across the tyre width)
  for (const y0 of [0, h - 34]) {
    ctx.save();
    ctx.translate(0, y0);
    ctx.fillStyle = 'rgba(150,150,150,0.55)';
    ctx.fillRect(0, 0, w, 34);
    ctx.strokeStyle = 'rgba(40,40,40,0.5)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x + 6, 30);
      ctx.stroke();
    }
    ctx.restore();
  }

  // longitudinal grooves
  const grooves = [54, 96, 138, 180];
  for (const gy of grooves) {
    ctx.fillStyle = '#262626';
    ctx.fillRect(0, gy - 5, w, 10);
    ctx.fillStyle = 'rgba(230,230,230,0.18)';
    ctx.fillRect(0, gy - 7, w, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, gy + 5, w, 2);
  }

  // tread blocks between grooves, angled sipes on the ribs
  const lanes = [[34, 54], [64, 96], [106, 138], [148, 180], [190, 226]];
  for (let li = 0; li < lanes.length; li++) {
    const [y0, y1] = lanes[li];
    const step = 32;
    for (let x = -step; x < w + step; x += step) {
      const off = li % 2 === 0 ? 0 : step / 2;
      const bx = x + off;
      ctx.fillStyle = li % 2 === 0 ? '#9a9a9a' : '#8c8c8c';
      ctx.beginPath();
      ctx.moveTo(bx + 2, y0 + 1);
      ctx.lineTo(bx + step - 4, y0 + 1);
      ctx.lineTo(bx + step - 8, y1 - 1);
      ctx.lineTo(bx - 2, y1 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(28,28,28,0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx + 2, y0 + 1);
      ctx.lineTo(bx - 2, y1 - 1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,240,0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 4, y0 + 3);
      ctx.lineTo(bx + step - 7, y0 + 3);
      ctx.stroke();
      // sipes
      ctx.strokeStyle = 'rgba(30,30,30,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx + step * 0.45, y0 + 3);
      ctx.lineTo(bx + step * 0.32, y1 - 3);
      ctx.stroke();
    }
  }

  // rubber scuffs + dust
  addMottle(ctx, w, h, rng, 30, ['210,205,196', '40,40,42'], 10, 40, 0.04, 0.14);
  addScratches(ctx, w, h, rng, 24, { light: 'rgba(210,205,196,0.22)', dark: 'rgba(10,10,12,0.35)', maxLen: 34 });
  addGrain(ctx, w, h, rng, 8);
  return canvasTexture(c, { srgb: true });
}

function makeGlass() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x676c6173);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [
    [0, '#1d3442'],
    [0.42, '#294c60'],
    [0.68, '#1b3446'],
    [1, '#10222e'],
  ]);
  // sky reflection streaks
  for (let i = 0; i < 26; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 40 + rng() * 180;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.55 + (rng() - 0.5) * 0.3);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, 'rgba(190,225,240,0)');
    g.addColorStop(0.5, `rgba(190,225,240,${0.05 + rng() * 0.16})`);
    g.addColorStop(1, 'rgba(190,225,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, -1 - rng() * 4, len, 2 + rng() * 9);
    ctx.restore();
  }
  // bright horizon reflection band
  const band = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.52);
  band.addColorStop(0, 'rgba(180,225,245,0)');
  band.addColorStop(0.45, 'rgba(180,225,245,0.26)');
  band.addColorStop(1, 'rgba(180,225,245,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, h * 0.28, w, h * 0.26);
  // tinted edge dirt
  const edge = ctx.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(20,16,12,0.34)');
  edge.addColorStop(0.14, 'rgba(20,16,12,0)');
  edge.addColorStop(0.85, 'rgba(20,16,12,0)');
  edge.addColorStop(1, 'rgba(20,16,12,0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
  // dust specks / water spots
  for (let i = 0; i < 90; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? `rgba(210,220,220,${0.05 + rng() * 0.1})` : `rgba(20,18,16,${0.06 + rng() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + rng() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  addScratches(ctx, w, h, rng, 10, { light: 'rgba(220,240,250,0.18)', dark: 'rgba(10,12,16,0.3)', maxLen: 50 });
  return canvasTexture(c, { srgb: true });
}

function makeHazard() {
  const w = 512;
  const h = 128;
  const rng = mulberry32(0x68617a61);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#171a1e');
  bg.addColorStop(0.45, '#20242a');
  bg.addColorStop(0.55, '#191c21');
  bg.addColorStop(1, '#0d0f12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // brushed metal streaks along the band
  for (let i = 0; i < 240; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 12 + rng() * 80;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(190,214,240,${0.03 + rng() * 0.06})` : `rgba(0,0,0,${0.06 + rng() * 0.1})`;
    ctx.lineWidth = 0.6 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 1.4);
    ctx.stroke();
  }

  // diagonal hazard stripes (128px period tiles horizontally)
  const period = 128;
  const sw = 64;
  ctx.save();
  ctx.shadowColor = 'rgba(255,196,42,0.5)';
  ctx.shadowBlur = 6;
  for (let x = -period; x < w + period; x += period) {
    const g = ctx.createLinearGradient(x, h, x + sw + h, 0);
    g.addColorStop(0, '#d99a16');
    g.addColorStop(0.45, '#ffd23f');
    g.addColorStop(1, '#e8ad22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + sw, h);
    ctx.lineTo(x + sw + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // edge shading on stripes
  for (let x = -period; x < w + period; x += period) {
    ctx.strokeStyle = 'rgba(74,44,4,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + sw, h);
    ctx.lineTo(x + sw + h, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,200,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
    ctx.stroke();
  }
  // paint wear / chips / grime
  for (let i = 0; i < 90; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.globalAlpha = 0.2 + rng() * 0.45;
    ctx.fillStyle = rng() > 0.45 ? '#24272c' : '#6d6350';
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + rng() * 6, 0.8 + rng() * 3, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addStreaks(ctx, w, h, rng, 26, ['20,18,14', '70,52,30'], 16, 70, 0.16, 2);

  // top/bottom steel guard rails with bolts
  const rail = (y, top) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 12);
    g.addColorStop(0, top ? '#d8dce0' : '#7f858c');
    g.addColorStop(0.35, '#a8adb3');
    g.addColorStop(0.75, '#6f757c');
    g.addColorStop(1, top ? '#4b5057' : '#33373c');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    ctx.fillRect(0, y + 1, w, 1.4);
    ctx.fillStyle = 'rgba(6,8,10,0.6)';
    ctx.fillRect(0, y + (top ? 12 : -1.5), w, 2);
  };
  rail(0, true);
  rail(h - 12, false);
  const bolts = [];
  for (let x = 16; x < w; x += 64) bolts.push([x, 6], [x, h - 6]);
  drawRivets(ctx, bolts, 2.4);
  addGrain(ctx, w, h, rng, 6);
  return canvasTexture(c, { srgb: true });
}

function drawFlameIcon(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#17181a';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.95);
  ctx.bezierCurveTo(s * 0.38, -s * 0.45, s * 0.66, -s * 0.1, s * 0.55, s * 0.35);
  ctx.bezierCurveTo(s * 0.45, s * 0.75, s * 0.18, s * 0.88, 0, s * 0.9);
  ctx.bezierCurveTo(-s * 0.35, s * 0.86, -s * 0.62, s * 0.55, -s * 0.56, s * 0.18);
  ctx.bezierCurveTo(-s * 0.52, -s * 0.12, -s * 0.22, -s * 0.28, 0, -s * 0.95);
  ctx.fill();
  ctx.fillStyle = '#f6d35a';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.25);
  ctx.bezierCurveTo(s * 0.22, s * 0.02, s * 0.3, s * 0.28, s * 0.18, s * 0.52);
  ctx.bezierCurveTo(s * 0.08, s * 0.7, -s * 0.12, s * 0.72, -s * 0.22, s * 0.52);
  ctx.bezierCurveTo(-s * 0.32, s * 0.24, -s * 0.14, s * 0.05, 0, -s * 0.25);
  ctx.fill();
  ctx.restore();
}

function makeBarrel() {
  const w = 512;
  const h = 512;
  const rng = mulberry32(0x62617272);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // painted steel drum wrap: canvas top = top of drum
  fillGradient(ctx, w, h, [
    [0, '#b82c1f'],
    [0.18, '#cf3424'],
    [0.48, '#c22c1e'],
    [0.78, '#a72419'],
    [1, '#7e1a12'],
  ]);
  addMottle(ctx, w, h, rng, 70, ['255,160,120', '70,16,10', '235,90,50', '40,30,24'], 18, 110, 0.04, 0.15);

  // vertical brush / wear grain
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 20 + rng() * 120;
    ctx.strokeStyle = rng() > 0.5 ? `rgba(255,190,150,${0.03 + rng() * 0.06})` : `rgba(50,12,8,${0.04 + rng() * 0.08})`;
    ctx.lineWidth = 0.6 + rng() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 2.5, y + len);
    ctx.stroke();
  }

  // vertical welded side seam
  ctx.fillStyle = 'rgba(34,16,12,0.55)';
  ctx.fillRect(254, 0, 4, h);
  ctx.fillStyle = 'rgba(255,180,140,0.3)';
  ctx.fillRect(258, 0, 2, h);
  for (let y = 16; y < h; y += 34) {
    ctx.fillStyle = 'rgba(30,20,16,0.5)';
    ctx.beginPath();
    ctx.arc(256, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,160,120,0.35)';
    ctx.beginPath();
    ctx.arc(255, y - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // top / bottom rolled edge wear bands
  for (const [y0, y1, alpha] of [[0, 26, 0.45], [h - 34, h, 0.55]]) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(32,22,18,${alpha})`);
    g.addColorStop(1, 'rgba(32,22,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, y1 - y0);
  }

  // warning diamonds around the drum (4 per turn). Kept compact and above the
  // lower rib/grime band so FLAMMABLE / DANGER // FUEL stay readable in
  // close-ups (the hazard band covers canvas y ~176-276, lower rib ~459).
  const labelXs = [70, 198, 326, 454];
  for (let li = 0; li < labelXs.length; li++) {
    const cx = labelXs[li];
    const cy = 322;
    const s = 29;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f0c22c';
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeStyle = '#17181a';
    ctx.lineWidth = 7;
    ctx.strokeRect(-s + 4, -s + 4, s * 2 - 8, s * 2 - 8);
    ctx.restore();
    // flame glyph upright over the diamond
    drawFlameIcon(ctx, cx, cy - 1, 21);
    // text below
    ctx.fillStyle = '#f8f1e2';
    ctx.font = '800 20px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLAMMABLE', cx, cy + 52);
    ctx.font = '700 14px "Menlo", "Courier New", monospace';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('DANGER // FUEL', cx, cy + 70);
  }

  // secondary safety placards on the upper visible panel
  for (let li = 0; li < labelXs.length; li++) {
    const cx = labelXs[li];
    const cy = 118;
    ctx.fillStyle = 'rgba(14,16,18,0.88)';
    roundRectPath(ctx, cx - 52, cy - 20, 104, 40, 5);
    ctx.fill();
    ctx.strokeStyle = '#e8b62a';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, cx - 52, cy - 20, 104, 40, 5);
    ctx.stroke();
    ctx.fillStyle = '#f2e8d2';
    ctx.font = '800 15px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO SMOKING', cx, cy - 5);
    ctx.font = '700 12px "Menlo", "Courier New", monospace';
    ctx.fillStyle = '#e8b62a';
    ctx.fillText('CLASS 3 FLAMMABLE', cx, cy + 10);
  }

  // chipped paint, rust patches and scrapes (keep labels mostly readable)
  for (let i = 0; i < 80; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.globalAlpha = 0.22 + rng() * 0.4;
    ctx.fillStyle = rng() > 0.45 ? '#7d4a2a' : '#6c7075';
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + rng() * 10, 1.4 + rng() * 5, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addStreaks(ctx, w, h, rng, 34, ['42,26,18', '86,48,24', '30,20,16'], 26, 150, 0.16, 3);
  addScratches(ctx, w, h, rng, 60, { light: 'rgba(255,220,190,0.32)', dark: 'rgba(36,18,12,0.5)', maxLen: 80 });
  // grime accumulating at the bottom
  const grime = ctx.createLinearGradient(0, h * 0.78, 0, h);
  grime.addColorStop(0, 'rgba(24,20,16,0)');
  grime.addColorStop(1, 'rgba(24,20,16,0.52)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);
  addGrain(ctx, w, h, rng, 6);
  return canvasTexture(c, { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeBarrelTop() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x62746f70);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a2017';
  ctx.fillRect(0, 0, w, h);
  addMottle(ctx, w, h, rng, 28, ['220,80,50', '40,18,14', '120,60,36'], 16, 70, 0.08, 0.22);
  // outer rim
  ctx.strokeStyle = '#22262b';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8d949c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  // concentric pressed ribs
  for (const [r, col, lw] of [[86, 'rgba(48,18,12,0.7)', 6], [82, 'rgba(255,160,130,0.4)', 2], [56, 'rgba(48,18,12,0.55)', 4], [54, 'rgba(255,160,130,0.34)', 1.6]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // bung hole + vent cap
  ctx.fillStyle = '#15181c';
  ctx.beginPath();
  ctx.arc(166, 106, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8bec4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(166, 106, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4a5057';
  ctx.beginPath();
  ctx.arc(166, 106, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20252b';
  ctx.beginPath();
  ctx.arc(94, 162, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa1a8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(94, 162, 12, 0, Math.PI * 2);
  ctx.stroke();
  // hazard arrow arc near the edge
  ctx.save();
  ctx.strokeStyle = '#f0c22c';
  ctx.lineWidth = 8;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(128, 128, 96, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.restore();
  // warning triangle sticker
  ctx.save();
  ctx.translate(82, 86);
  ctx.fillStyle = '#f0c22c';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(24, 20);
  ctx.lineTo(-24, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#17181a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#17181a';
  ctx.font = '900 26px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 5);
  ctx.restore();
  // rust streaks, scuffs, grime
  addMottle(ctx, w, h, rng, 30, ['60,34,20', '30,24,20', '170,110,70'], 8, 35, 0.1, 0.3);
  addScratches(ctx, w, h, rng, 26, { light: 'rgba(255,210,180,0.4)', dark: 'rgba(30,16,10,0.5)', maxLen: 44 });
  addGrain(ctx, w, h, rng, 6);
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeLight() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x6c696768);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [
    [0, '#d9d9d9'],
    [0.5, '#f2f2f2'],
    [1, '#cacaca'],
  ]);
  // horizontal lens ribs
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = 'rgba(92,96,102,0.45)';
    ctx.fillRect(0, y + 11, w, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(0, y + 2, w, 2.5);
  }
  // circular reflector / LED array centre
  for (const r of [108, 82, 56, 32]) {
    const g = ctx.createRadialGradient(128, 128, r * 0.1, 128, 128, r);
    g.addColorStop(0, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.72, 'rgba(210,215,220,0.28)');
    g.addColorStop(1, 'rgba(50,54,60,0.55)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // LED dots
  for (let gy = 40; gy < h - 30; gy += 32) {
    for (let gx = 38; gx < w - 30; gx += 32) {
      const dx = gx - 128;
      const dy = gy - 128;
      if (Math.hypot(dx, dy) > 108) continue;
      const g = ctx.createRadialGradient(gx - 2, gy - 2, 0.4, gx, gy, 7);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.6, 'rgba(200,206,212,0.7)');
      g.addColorStop(1, 'rgba(70,74,80,0.5)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // dark housing border
  ctx.strokeStyle = 'rgba(44,48,54,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  addMottle(ctx, w, h, rng, 16, ['80,84,90', '255,255,255'], 10, 40, 0.04, 0.12);
  addScratches(ctx, w, h, rng, 14, { light: 'rgba(255,255,255,0.4)', dark: 'rgba(40,44,48,0.4)', maxLen: 40 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

// ---- pickup / badge label plates ------------------------------------------

function drawBadgeBase(ctx, { accent, accent2 = '#ffffff', bg1 = '#0d1117', bg2 = '#1b232d', seed = 1 }) {
  const w = 256;
  const h = 256;
  const rng = mulberry32(seed);
  fillGradient(ctx, w, h, [[0, bg1], [0.55, bg2], [1, bg1]]);
  // tech grid
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1;
  for (let x = 16; x < w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 16; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // diagonal stripe header/footer
  for (const y of [0, h - 26]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, w, 26);
    ctx.clip();
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, y, w, 26);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 12;
    for (let x = -30; x < w + 30; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, y + 26);
      ctx.lineTo(x + 26, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  roundRectPath(ctx, 3, 3, w - 6, h - 6, 12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 10, 10, w - 20, h - 20, 8);
  ctx.stroke();
  // corner screws
  drawRivets(ctx, [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]], 3.2);
  // subtle grime / wear
  addMottle(ctx, w, h, rng, 16, ['0,0,0', '255,255,255'], 14, 50, 0.05, 0.14);
  addScratches(ctx, w, h, rng, 14, { light: 'rgba(255,255,255,0.16)', dark: 'rgba(0,0,0,0.3)', maxLen: 48 });
  // top accent bar behind the stripe? keep clean
  ctx.fillStyle = accent2;
  ctx.fillRect(18, h - 22, w - 36, 2);
}

function drawBadgeText(ctx, title, sub, accent, { titleY = 196, subY = 220, size = 34 } = {}) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  ctx.fillStyle = '#f4efe6';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText(title, 128, titleY);
  ctx.shadowBlur = 0;
  ctx.font = '700 15px "Menlo", "Courier New", monospace';
  ctx.fillStyle = accent;
  ctx.fillText(sub, 128, subY);
}

function makeMedkit() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x6d65646b);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [[0, '#f0faf2'], [0.5, '#e2f3e8'], [1, '#d3e9da']]);
  // plastic hatch texture
  for (let y = 0; y < h; y += 12) {
    ctx.strokeStyle = y % 24 === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(40,80,56,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // dark green border + hazard stripe
  ctx.strokeStyle = '#1b6b3a';
  ctx.lineWidth = 9;
  roundRectPath(ctx, 5, 5, w - 10, h - 10, 12);
  ctx.stroke();
  ctx.fillStyle = '#1b6b3a';
  ctx.fillRect(16, 186, w - 32, 40);
  for (let x = -20; x < w; x += 24) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(16, 186, w - 32, 40);
    ctx.clip();
    ctx.strokeStyle = '#8dffb8';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, 226);
    ctx.lineTo(x + 40, 186);
    ctx.stroke();
    ctx.restore();
  }
  // large medical cross centered (3D cross overlays this too)
  ctx.fillStyle = 'rgba(35,200,105,0.9)';
  ctx.fillRect(108, 52, 40, 120);
  ctx.fillRect(68, 92, 120, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(108, 52, 8, 120);
  ctx.fillRect(68, 92, 120, 7);
  // labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 30px "Arial Black", Impact, sans-serif';
  ctx.fillStyle = '#0f4d28';
  ctx.fillText('MEDKIT', 128, 30);
  ctx.font = '700 13px "Menlo", "Courier New", monospace';
  ctx.fillStyle = '#0f4d28';
  ctx.fillText('TRAUMA KIT // +40 HEALTH', 128, 179);
  ctx.font = '900 20px "Arial Black", Impact, sans-serif';
  ctx.fillStyle = '#eafff0';
  ctx.fillText('EMERGENCY', 128, 206);
  // scuffs/grime
  addMottle(ctx, w, h, rng, 16, ['40,70,50', '255,255,255'], 10, 40, 0.04, 0.12);
  addScratches(ctx, w, h, rng, 16, { light: 'rgba(255,255,255,0.45)', dark: 'rgba(30,60,40,0.25)', maxLen: 42 });
  drawRivets(ctx, [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]], 3);
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeAmmo() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x616d6d6f);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [[0, '#3a352c'], [0.5, '#2d2a23'], [1, '#221f1a']]);
  // wooden/metal crate slats
  for (let y = 24; y < h; y += 48) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,170,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(w, y + 3);
    ctx.stroke();
  }
  // amber hazard header/footer
  for (const y of [0, h - 32]) {
    ctx.fillStyle = '#17181a';
    ctx.fillRect(0, y, w, 32);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, w, 32);
    ctx.clip();
    ctx.strokeStyle = '#f2a51f';
    ctx.lineWidth = 14;
    for (let x = -24; x < w + 24; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y + 32);
      ctx.lineTo(x + 32, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // stencil border
  ctx.strokeStyle = '#e8a22a';
  ctx.lineWidth = 5;
  roundRectPath(ctx, 7, 7, w - 14, h - 14, 8);
  ctx.stroke();
  // bullet icons
  for (const bx of [88, 128, 168]) {
    ctx.fillStyle = '#e8c06a';
    ctx.beginPath();
    ctx.moveTo(bx - 10, 142);
    ctx.lineTo(bx - 10, 104);
    ctx.quadraticCurveTo(bx, 78, bx + 10, 104);
    ctx.lineTo(bx + 10, 142);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b8862e';
    ctx.fillRect(bx - 13, 142, 26, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(bx - 5, 100, 4, 34);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 46px "Arial Black", Impact, sans-serif';
  ctx.fillStyle = '#f0e6d2';
  ctx.fillText('AMMO', 128, 182);
  ctx.font = '700 15px "Menlo", "Courier New", monospace';
  ctx.fillStyle = '#f2b23a';
  ctx.fillText('7.62 // RIFLE CRATE', 128, 216);
  ctx.font = '700 12px "Menlo", "Courier New", monospace';
  ctx.fillStyle = '#c9c0b0';
  ctx.fillText('NAILER SMG FEED', 128, 48);
  drawRivets(ctx, [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]], 3.2);
  addMottle(ctx, w, h, rng, 18, ['0,0,0', '180,140,80'], 12, 42, 0.05, 0.16);
  addScratches(ctx, w, h, rng, 20, { light: 'rgba(255,230,180,0.2)', dark: 'rgba(0,0,0,0.4)', maxLen: 48 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeOverdrive() {
  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  drawBadgeBase(ctx, { accent: '#ff3dcf', accent2: '#ffe35a', bg1: '#2a0b2c', bg2: '#4a134d', seed: 0x6f766472 });
  // lightning bolt icon
  ctx.save();
  ctx.translate(128, 86);
  ctx.shadowColor = '#ffe35a';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffe35a';
  ctx.beginPath();
  ctx.moveTo(12, -58);
  ctx.lineTo(-34, 2);
  ctx.lineTo(-4, 2);
  ctx.lineTo(-16, 56);
  ctx.lineTo(36, -10);
  ctx.lineTo(6, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ff3dcf';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 86, 56, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(255,227,90,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 50, 86 + Math.sin(a) * 50);
    ctx.lineTo(128 + Math.cos(a) * 60, 86 + Math.sin(a) * 60);
    ctx.stroke();
  }
  drawBadgeText(ctx, 'OVERDRIVE', '10s // RAPID FIRE', '#ff3dcf', { titleY: 178, subY: 204, size: 30 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeShield() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  drawBadgeBase(ctx, { accent: '#35e6ff', accent2: '#d6fbff', bg1: '#062430', bg2: '#0d3e50', seed: 0x73686965 });
  // shield + hex icon
  ctx.save();
  ctx.translate(128, 86);
  ctx.shadowColor = '#35e6ff';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(53,230,255,0.24)';
  ctx.strokeStyle = '#8ff4ff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(46, -34);
  ctx.lineTo(46, 6);
  ctx.quadraticCurveTo(42, 38, 0, 56);
  ctx.quadraticCurveTo(-42, 38, -46, 6);
  ctx.lineTo(-46, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#35e6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 24;
    const y = Math.sin(a) * 24;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  drawBadgeText(ctx, 'AEGIS', '60 SHIELD // 12s', '#35e6ff', { titleY: 178, subY: 204, size: 38 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function drawReticleIcon(ctx, cx, cy, accent) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
    ctx.stroke();
  }
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function makeTurret() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  drawBadgeBase(ctx, { accent: '#ffc24a', accent2: '#8fe7e0', bg1: '#1d1a12', bg2: '#37301f', seed: 0x74757272 });
  drawReticleIcon(ctx, 128, 84, '#ffc24a');
  // turret silhouette under reticle
  ctx.fillStyle = '#d6dde3';
  ctx.fillRect(104, 120, 48, 22);
  ctx.fillRect(120, 100, 16, 24);
  ctx.strokeStyle = '#8fe7e0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(150, 128);
  ctx.lineTo(176, 128);
  ctx.moveTo(78, 128);
  ctx.lineTo(104, 128);
  ctx.stroke();
  drawBadgeText(ctx, 'SENTRY', 'TURRET // DEPLOY', '#ffc24a', { titleY: 180, subY: 206, size: 36 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeDrone() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  drawBadgeBase(ctx, { accent: '#78ffd0', accent2: '#8fe7e0', bg1: '#12231e', bg2: '#1d3a31', seed: 0x64726f6e });
  // quad-rotor icon
  ctx.save();
  ctx.translate(128, 86);
  ctx.shadowColor = '#78ffd0';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#d9fff2';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(20, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(-20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#78ffd0';
  ctx.lineWidth = 4;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(sx * 14, sy * 12);
    ctx.lineTo(sx * 46, sy * 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(sx * 48, sy * 32, 20, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  drawBadgeText(ctx, 'WASP', 'ESCORT // DEPLOY', '#78ffd0', { titleY: 180, subY: 206, size: 38 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeDecoy() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  drawBadgeBase(ctx, { accent: '#ff5fd2', accent2: '#ffe35a', bg1: '#25122b', bg2: '#43204d', seed: 0x6465636f });
  // holo bust + rings icon
  ctx.save();
  ctx.translate(128, 86);
  ctx.shadowColor = '#ff5fd2';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = 'rgba(255,95,210,0.65)';
  ctx.lineWidth = 5;
  for (const [rx, ry, tilt] of [[54, 17, 0.2], [46, 13, -0.35], [38, 10, 0.55]]) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 12, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,95,210,0.42)';
  ctx.strokeStyle = '#ffd7f4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -28, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-28, 14);
  ctx.quadraticCurveTo(-26, -10, 0, -10);
  ctx.quadraticCurveTo(26, -10, 28, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe35a';
  ctx.fillRect(-8, -2, 16, 5);
  ctx.restore();
  drawBadgeText(ctx, 'HOLO DECOY', 'PROJECTOR // DEPLOY', '#ff5fd2', { titleY: 180, subY: 206, size: 27 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeCache() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x63616368);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  fillGradient(ctx, w, h, [[0, '#22394f'], [0.5, '#182b3d'], [1, '#0f1d2b']]);
  // armored panel seams
  ctx.strokeStyle = 'rgba(6,12,18,0.8)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(w, 60);
  ctx.moveTo(0, h - 44);
  ctx.lineTo(w, h - 44);
  ctx.moveTo(w * 0.5, 60);
  ctx.lineTo(w * 0.5, h - 44);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,200,240,0.26)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  // gold trim bands
  ctx.fillStyle = '#e0a82c';
  ctx.fillRect(0, 48, w, 12);
  ctx.fillRect(0, h - 58, w, 12);
  ctx.fillStyle = 'rgba(255,238,170,0.55)';
  ctx.fillRect(0, 48, w, 3);
  // stenciled chevrons
  for (const y of [48, h - 58]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, w, 12);
    ctx.clip();
    ctx.strokeStyle = 'rgba(55,32,4,0.65)';
    ctx.lineWidth = 5;
    for (let x = -16; x < w + 16; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, y + 12);
      ctx.lineTo(x + 18, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // cache lock / crate icon
  ctx.save();
  ctx.translate(128, 118);
  ctx.shadowColor = '#58f4ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(88,244,255,0.22)';
  ctx.strokeStyle = '#9ef8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.rect(-34, -24, 68, 48);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -24, 20, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd45e';
  ctx.beginPath();
  ctx.arc(0, 2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-2.5, 4, 5, 12);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 38px "Arial Black", Impact, sans-serif';
  ctx.fillStyle = '#f4efe6';
  ctx.fillText('CACHE', 128, 184);
  ctx.font = '700 13px "Menlo", "Courier New", monospace';
  ctx.fillStyle = '#58f4ff';
  ctx.fillText('RESUPPLY // +60', 128, 214);
  drawRivets(ctx, [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18], [128, 34]], 3.2);
  addMottle(ctx, w, h, rng, 18, ['0,0,0', '140,210,240'], 12, 48, 0.04, 0.14);
  addScratches(ctx, w, h, rng, 22, { light: 'rgba(200,240,255,0.18)', dark: 'rgba(0,0,0,0.4)', maxLen: 46 });
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function makeRim() {
  const w = 256;
  const h = 256;
  const rng = mulberry32(0x72696d73);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  // dark wheel well around the circular face (cap UVs sample the inscribed circle)
  ctx.fillStyle = '#171a1d';
  ctx.fillRect(0, 0, w, h);

  // tyre sidewall ring
  ctx.fillStyle = '#26282b';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,196,202,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  // alloy rim dish
  const dish = ctx.createRadialGradient(110, 108, 12, 128, 128, 106);
  dish.addColorStop(0, '#dde4ea');
  dish.addColorStop(0.5, '#9aa3ab');
  dish.addColorStop(0.82, '#747d86');
  dish.addColorStop(1, '#3a4046');
  ctx.fillStyle = dish;
  ctx.beginPath();
  ctx.arc(128, 128, 100, 0, Math.PI * 2);
  ctx.fill();

  // dark windows between spokes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const a0 = a - 0.36;
    const a1 = a + 0.36;
    ctx.fillStyle = '#1e2226';
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a0) * 42, 128 + Math.sin(a0) * 44);
    ctx.lineTo(128 + Math.cos(a0) * 94, 128 + Math.sin(a0) * 94);
    ctx.lineTo(128 + Math.cos(a1) * 94, 128 + Math.sin(a1) * 94);
    ctx.lineTo(128 + Math.cos(a1) * 42, 128 + Math.sin(a1) * 44);
    ctx.closePath();
    ctx.fill();
    // brake rotor glimpse
    ctx.fillStyle = 'rgba(120,128,136,0.45)';
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // five spokes with bevel highlights
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    const sp = ctx.createLinearGradient(38, -14, 94, 14);
    sp.addColorStop(0, '#c6ced6');
    sp.addColorStop(0.45, '#eef2f5');
    sp.addColorStop(1, '#7f8890');
    ctx.fillStyle = sp;
    ctx.beginPath();
    ctx.moveTo(40, -16);
    ctx.lineTo(94, -11);
    ctx.lineTo(96, 12);
    ctx.lineTo(40, 17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,32,36,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // centre hub + lug nuts
  const hub = ctx.createRadialGradient(120, 118, 2, 128, 128, 40);
  hub.addColorStop(0, '#f0f4f7');
  hub.addColorStop(0.55, '#aab3bb');
  hub.addColorStop(1, '#59626a');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,38,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#343b42';
  ctx.beginPath();
  ctx.arc(128, 128, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + 0.3;
    const lx = 128 + Math.cos(a) * 27;
    const ly = 128 + Math.sin(a) * 27;
    ctx.fillStyle = 'rgba(16,18,22,0.85)';
    ctx.beginPath();
    ctx.arc(lx + 1, ly + 1.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8dfe5';
    ctx.beginPath();
    ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // rim lip highlight + curb scuffs and brake dust
  ctx.strokeStyle = 'rgba(240,246,250,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 101, Math.PI * 1.08, Math.PI * 1.82);
  ctx.stroke();
  addMottle(ctx, w, h, rng, 22, ['40,34,28', '190,196,200'], 8, 34, 0.06, 0.2);
  addScratches(ctx, w, h, rng, 18, { light: 'rgba(255,255,255,0.35)', dark: 'rgba(20,20,22,0.4)', maxLen: 34 });
  addGrain(ctx, w, h, rng, 6);
  return canvasTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

// ---------------------------------------------------------------------------
// Kit creation + cached materials
// ---------------------------------------------------------------------------

function buildKit() {
  const rng = mulberry32(0x70726f70);
  const textures = {
    metal: makeMetalAlbedo(),
    metalBump: makeMetalBump(),
    metalRough: makeMetalRough(),
    paint: makePaintAlbedo(),
    paintRough: makePaintRough(),
    tire: makeTire(),
    glass: makeGlass(),
    hazard: makeHazard(),
    barrel: makeBarrel(),
    barrelTop: makeBarrelTop(),
    light: makeLight(),
    medkit: makeMedkit(),
    ammo: makeAmmo(),
    overdrive: makeOverdrive(),
    shield: makeShield(),
    turret: makeTurret(),
    drone: makeDrone(),
    decoy: makeDecoy(),
    cache: makeCache(),
    rim: makeRim(),
  };
  // Clamp wrap for label / non-tiling maps where needed.
  for (const key of ['medkit', 'ammo', 'overdrive', 'shield', 'turret', 'drone', 'decoy', 'cache', 'barrelTop', 'light', 'rim']) {
    textures[key].wrapS = THREE.ClampToEdgeWrapping;
    textures[key].wrapT = THREE.ClampToEdgeWrapping;
  }
  textures.barrel.wrapT = THREE.ClampToEdgeWrapping;
  textures.paint.wrapS = textures.paint.wrapT = THREE.RepeatWrapping;
  textures.paintRough.wrapS = textures.paintRough.wrapT = THREE.RepeatWrapping;
  textures.tire.wrapS = textures.tire.wrapT = THREE.RepeatWrapping;
  textures.glass.wrapS = textures.glass.wrapT = THREE.RepeatWrapping;
  textures.metal.wrapS = textures.metal.wrapT = THREE.RepeatWrapping;
  textures.metalBump.wrapS = textures.metalBump.wrapT = THREE.RepeatWrapping;
  textures.metalRough.wrapS = textures.metalRough.wrapT = THREE.RepeatWrapping;
  textures.hazard.wrapS = THREE.RepeatWrapping;
  textures.hazard.wrapT = THREE.RepeatWrapping;

  const kit = { textures, _paintCache: new Map(), _weaponAccentCache: new Map(), barrelMats: null, weaponCase: null };
  void rng;
  return kit;
}

let _kit = null;

/** Return the shared, lazily-built prop texture/material kit. */
export function getPropKit() {
  if (!_kit) {
    _kit = buildKit();
    // Diagnostic handle for tests / inspection (same cached object, never rebuilt).
    if (typeof window !== 'undefined') window.__BREAKPOINT_PROP_KIT__ = _kit;
  }
  return _kit;
}

export const PROP_TEXTURE_KEYS = Object.keys(TEX);

/** Shared textures object (20 cached CanvasTextures). */
export function getPropTextures() {
  return getPropKit().textures;
}

/** Shared rugged fuel-drum materials (world.js creates barrel meshes with these). */
export function getBarrelMaterials() {
  const kit = getPropKit();
  if (kit.barrelMats) return kit.barrelMats;
  const T = kit.textures;
  const metalMaps = {
    map: T.metal,
    bumpMap: T.metalBump,
    bumpScale: 0.018,
    roughnessMap: T.metalRough,
    metalnessMap: T.metalRough,
  };
  const mats = {
    body: new THREE.MeshStandardMaterial({
      map: T.barrel,
      bumpMap: T.metalBump,
      bumpScale: 0.016,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.34,
      emissive: 0x2a0400,
      emissiveIntensity: 0.3,
    }),
    band: new THREE.MeshStandardMaterial({
      map: T.hazard,
      bumpMap: T.metalBump,
      bumpScale: 0.014,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.3,
    }),
    metal: new THREE.MeshStandardMaterial({
      ...metalMaps,
      color: 0x69707a,
      roughness: 0.62,
      metalness: 0.8,
    }),
    lid: new THREE.MeshStandardMaterial({
      map: T.barrelTop,
      bumpMap: T.metalBump,
      bumpScale: 0.014,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      color: 0xffffff,
      roughness: 0.64,
      metalness: 0.38,
    }),
    beacon: new THREE.MeshStandardMaterial({
      color: 0x4a0600,
      roughness: 0.3,
      metalness: 0.2,
      emissive: 0xff3b12,
      emissiveIntensity: 1.8,
    }),
  };
  kit.barrelMats = mats;
  return mats;
}

/** Cached automotive paint material per body colour (shares texture maps). */
export function getCarPaintMaterial(color) {
  const kit = getPropKit();
  const key = String(color);
  let mat = kit._paintCache.get(key);
  if (!mat) {
    const T = kit.textures;
    mat = new THREE.MeshStandardMaterial({
      color,
      map: T.paint,
      bumpMap: T.paint,
      bumpScale: 0.004,
      roughnessMap: T.paintRough,
      metalnessMap: T.paintRough,
      roughness: 0.64,
      metalness: 0.36,
    });
    kit._paintCache.set(key, mat);
  }
  return mat;
}

/** Shared sci-fi weapon-case materials; accent is cached per pickup colour. */
export function getWeaponCaseMaterials() {
  const kit = getPropKit();
  if (kit.weaponCase) return kit.weaponCase;
  const T = kit.textures;
  const metalMaps = {
    map: T.metal,
    bumpMap: T.metalBump,
    bumpScale: 0.014,
    roughnessMap: T.metalRough,
    metalnessMap: T.metalRough,
  };
  const accentFor = (color) => {
    const key = String(color);
    let mat = kit._weaponAccentCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        ...metalMaps,
        color,
        roughness: 0.4,
        metalness: 0.38,
        emissive: color,
        emissiveIntensity: 1.4,
      });
      kit._weaponAccentCache.set(key, mat);
    }
    return mat;
  };
  kit.weaponCase = {
    body: new THREE.MeshStandardMaterial({ ...metalMaps, color: 0x59626d, roughness: 0.68, metalness: 0.66 }),
    lid: new THREE.MeshStandardMaterial({ ...metalMaps, color: 0x737d89, roughness: 0.62, metalness: 0.74 }),
    steel: new THREE.MeshStandardMaterial({ ...metalMaps, color: 0xc4ccd3, roughness: 0.44, metalness: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ ...metalMaps, color: 0x2e343b, roughness: 0.58, metalness: 0.62 }),
    rubber: new THREE.MeshStandardMaterial({
      map: T.tire,
      bumpMap: T.tire,
      bumpScale: 0.02,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      color: 0x4c5158,
      roughness: 0.94,
      metalness: 0.06,
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: T.hazard,
      bumpMap: T.metalBump,
      bumpScale: 0.012,
      roughnessMap: T.metalRough,
      metalnessMap: T.metalRough,
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.34,
    }),
    accentFor,
  };
  return kit.weaponCase;
}

/** Small diagnostic summary (used by tests / debugging). */
export function getPropKitStats() {
  const kit = getPropKit();
  return {
    textureCount: Object.keys(kit.textures).length,
    textureKeys: Object.keys(kit.textures),
    paintMaterials: kit._paintCache.size,
    weaponAccentMaterials: kit._weaponAccentCache.size,
    hasBarrelMaterials: !!kit.barrelMats,
    hasWeaponCaseMaterials: !!kit.weaponCase,
  };
}
