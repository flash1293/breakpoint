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

function speckle(ctx, rng, count, area, palette, minR, maxR, alpha) {
  const [x0, y0, x1, y1] = area;
  for (let i = 0; i < count; i++) {
    const x = x0 + rng() * (x1 - x0);
    const y = y0 + rng() * (y1 - y0);
    const r = minR + rng() * (maxR - minR);
    ctx.globalAlpha = alpha * (0.35 + rng() * 0.65);
    ctx.fillStyle = palette[(rng() * palette.length) | 0];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Slightly blocky chips read better than perfectly round dots.
    if (rng() > 0.72) {
      ctx.fillRect(x - r, y - r * 0.4, r * 2, r * 0.8);
    }
  }
  ctx.globalAlpha = 1;
}

/** Dark, chunky cracks + a few chipped highlights for the damaged block state. */
function drawCracks(ctx, rng, size = 256) {
  const s = size / 256;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // light chips / scuffs around impact
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 13; i++) {
    const x = size * (0.18 + rng() * 0.64);
    const y = size * (0.18 + rng() * 0.64);
    ctx.beginPath();
    ctx.ellipse(x, y, (5 + rng() * 16) * s, (3 + rng() * 9) * s, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const cracks = 4 + ((rng() * 2) | 0);
  for (let c = 0; c < cracks; c++) {
    const edge = (rng() * 4) | 0;
    let x = edge === 0 ? 12 * s : edge === 1 ? size - 12 * s : size * (0.2 + rng() * 0.6);
    let y = edge === 2 ? 12 * s : edge === 3 ? size - 12 * s : size * (0.2 + rng() * 0.6);
    if (edge === 0 || edge === 1) y = size * (0.15 + rng() * 0.7);
    const angToCenter = Math.atan2(size * 0.5 - y, size * 0.5 - x);
    let angle = angToCenter + (rng() - 0.5) * 0.9;
    const pts = [[x, y]];
    const steps = 6 + ((rng() * 4) | 0);
    for (let i = 0; i < steps; i++) {
      angle += (rng() - 0.5) * 1.05;
      const len = size * (0.045 + rng() * 0.075);
      x = THREE.MathUtils.clamp(x + Math.cos(angle) * len, 12 * s, size - 12 * s);
      y = THREE.MathUtils.clamp(y + Math.sin(angle) * len, 12 * s, size - 12 * s);
      pts.push([x, y]);
      // occasional branch
      if (rng() > 0.62) {
        const ba = angle + (rng() > 0.5 ? 1 : -1) * (0.6 + rng() * 0.6);
        const bl = size * (0.04 + rng() * 0.06);
        const bx = THREE.MathUtils.clamp(x + Math.cos(ba) * bl, 12 * s, size - 12 * s);
        const by = THREE.MathUtils.clamp(y + Math.sin(ba) * bl, 12 * s, size - 12 * s);
        ctx.strokeStyle = 'rgba(12,10,10,0.62)';
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }
    // highlight offset gives the cracks some depth
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px + 2 * s, py + 2 * s) : ctx.lineTo(px + 2 * s, py + 2 * s)));
    ctx.stroke();
    // dark core
    ctx.strokeStyle = 'rgba(8,7,7,0.82)';
    ctx.lineWidth = (3.5 + rng() * 2.5) * s;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }
  ctx.restore();
}

/** Very light bevel: blocks tile into continuous building walls, not toy bricks. */
function drawBevel(ctx, size, strength = 1) {
  const s = size / 256;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.07 * strength})`;
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(3 * s, size - 3 * s);
  ctx.lineTo(3 * s, 3 * s);
  ctx.lineTo(size - 3 * s, 3 * s);
  ctx.stroke();
  ctx.strokeStyle = `rgba(0,0,0,${0.14 * strength})`;
  ctx.beginPath();
  ctx.moveTo(size - 3 * s, 3 * s);
  ctx.lineTo(size - 3 * s, size - 3 * s);
  ctx.lineTo(3 * s, size - 3 * s);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Block surfaces (256px, crisp enough up close)
// ---------------------------------------------------------------------------

function drawConcreteBase(ctx, rng, size) {
  const s = size / 256;
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#c2c6c8');
  g.addColorStop(0.5, '#b3b8bb');
  g.addColorStop(1, '#9fa5a9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // broad weather stains / tonal blotches
  const blotches = ['#d0d3d4', '#979da1', '#b9bec1', '#c6cacc', '#8e9498'];
  for (let i = 0; i < 26; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = size * (0.08 + rng() * 0.24);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, blotches[(rng() * blotches.length) | 0]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.16 + rng() * 0.12;
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  speckle(ctx, rng, 1000, [8 * s, 8 * s, size - 8 * s, size - 8 * s], ['#e0e3e4', '#7d8488', '#c4c8ca', '#6d7478'], 0.6 * s, 2.2 * s, 0.34);

  // concrete formwork seams
  ctx.fillStyle = 'rgba(30,34,38,0.32)';
  ctx.fillRect(10 * s, 88 * s, size - 20 * s, 2.2 * s);
  ctx.fillRect(10 * s, 174 * s, size - 20 * s, 2.2 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(10 * s, 90.5 * s, size - 20 * s, 1.2 * s);
  ctx.fillRect(10 * s, 176.5 * s, size - 20 * s, 1.2 * s);

  // tie holes
  const holes = [
    [46, 48], [210, 48], [128, 131], [46, 220], [210, 220], [128, 217],
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = 'rgba(20,22,25,0.55)';
    ctx.beginPath();
    ctx.arc(hx * s, hy * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(hx * s - 1.5 * s, hy * s - 1.5 * s, 2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // subtle precast panel joint down the centre
  ctx.fillStyle = 'rgba(30,34,38,0.16)';
  ctx.fillRect(size * 0.5 - 1.2 * s, 8 * s, 2.4 * s, size - 16 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(size * 0.5 + 1.2 * s, 8 * s, 1.2 * s, size - 16 * s);
}

function drawBrickBase(ctx, rng, size) {
  const s = size / 256;
  // mortar
  ctx.fillStyle = '#4a3a33';
  ctx.fillRect(0, 0, size, size);
  // mortar noise
  speckle(ctx, rng, 500, [0, 0, size, size], ['#6a564c', '#332823', '#7a6559'], 0.6 * s, 2 * s, 0.4);

  ctx.save();
  ctx.beginPath();
  ctx.rect(10 * s, 10 * s, size - 20 * s, size - 20 * s);
  ctx.clip();

  const palette = ['#b25c43', '#c2684c', '#a5513a', '#cc7659', '#984935', '#be6448', '#ab553d'];
  const rowH = 41 * s;
  const mortar = 5 * s;
  let row = 0;
  for (let y = 8 * s; y < size - 6 * s; y += rowH) {
    const bw = 62 * s;
    const offset = row % 2 === 0 ? -bw * 0.5 : 0;
    for (let x = offset - bw; x < size + bw; x += bw) {
      const bx = x + mortar * 0.5;
      const by = y + mortar * 0.5;
      const w = bw - mortar;
      const h = rowH - mortar;
      const col = palette[(rng() * palette.length) | 0];
      ctx.fillStyle = col;
      roundRect(ctx, bx, by, w, h, 3.5 * s);
      ctx.fill();

      // per-brick shading
      const g = ctx.createLinearGradient(bx, by, bx, by + h);
      g.addColorStop(0, 'rgba(255,225,200,0.16)');
      g.addColorStop(0.45, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(20,8,5,0.28)');
      ctx.fillStyle = g;
      roundRect(ctx, bx, by, w, h, 3.5 * s);
      ctx.fill();

      // pits and flecks
      const flecks = 5 + ((rng() * 5) | 0);
      for (let i = 0; i < flecks; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(40,16,10,0.32)' : 'rgba(255,220,190,0.16)';
        const fx = bx + 3 * s + rng() * (w - 6 * s);
        const fy = by + 3 * s + rng() * (h - 6 * s);
        ctx.fillRect(fx, fy, (1 + rng() * 4) * s, (1 + rng() * 2.5) * s);
      }
      // top highlight
      ctx.fillStyle = 'rgba(255,235,215,0.18)';
      ctx.fillRect(bx + 3 * s, by + 1.5 * s, w - 6 * s, 1.6 * s);
    }
    row++;
  }
  ctx.restore();
}

function drawWoodBase(ctx, rng, size) {
  const s = size / 256;
  // base planks
  const plankH = (size - 20 * s) / 5;
  for (let i = 0; i < 5; i++) {
    const y = 10 * s + i * plankH;
    const tone = ['#ac7a45', '#b98751', '#a3713f', '#bd8b54', '#a87643'][i % 5];
    ctx.fillStyle = tone;
    ctx.fillRect(8 * s, y, size - 16 * s, plankH + 1);
    const g = ctx.createLinearGradient(0, y, 0, y + plankH);
    g.addColorStop(0, 'rgba(255,235,205,0.14)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(35,18,6,0.24)');
    ctx.fillStyle = g;
    ctx.fillRect(8 * s, y, size - 16 * s, plankH);
    // grain streaks
    for (let k = 0; k < 8; k++) {
      const gy = y + (0.12 + rng() * 0.76) * plankH;
      const gx = 10 * s + rng() * 100 * s;
      const gw = (60 + rng() * 120) * s;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(78,45,18,0.26)' : 'rgba(255,225,180,0.14)';
      ctx.lineWidth = (0.8 + rng() * 1.4) * s;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + gw * 0.3, gy - 3 * s, gx + gw * 0.6, gy + 3 * s, gx + gw, gy);
      ctx.stroke();
    }
    // plank seam
    ctx.fillStyle = 'rgba(40,22,9,0.6)';
    ctx.fillRect(8 * s, y + plankH - 2 * s, size - 16 * s, 2.4 * s);
    ctx.fillStyle = 'rgba(255,235,205,0.2)';
    ctx.fillRect(8 * s, y, size - 16 * s, 1.4 * s);
  }

  // diagonal brace (classic crate X)
  ctx.save();
  ctx.lineCap = 'butt';
  const brace = (x1, y1, x2, y2) => {
    ctx.strokeStyle = 'rgba(44,24,9,0.7)';
    ctx.lineWidth = 25 * s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#b58149';
    ctx.lineWidth = 20 * s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,190,0.25)';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x1 - 4 * s, y1 - 4 * s);
    ctx.lineTo(x2 - 4 * s, y2 - 4 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,34,12,0.5)';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x1 + 5 * s, y1 + 5 * s);
    ctx.lineTo(x2 + 5 * s, y2 + 5 * s);
    ctx.stroke();
  };
  brace(28 * s, 28 * s, size - 28 * s, size - 28 * s);
  brace(size - 28 * s, 28 * s, 28 * s, size - 28 * s);
  ctx.restore();

  // outer frame planks
  const frameW = 24 * s;
  const drawFrame = (x, y, w, h) => {
    ctx.fillStyle = '#8f5f32';
    ctx.fillRect(x, y, w, h);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,230,190,0.24)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(25,12,4,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  drawFrame(8 * s, 8 * s, size - 16 * s, frameW);
  drawFrame(8 * s, size - 8 * s - frameW, size - 16 * s, frameW);
  drawFrame(8 * s, 8 * s, frameW, size - 16 * s);
  drawFrame(size - 8 * s - frameW, 8 * s, frameW, size - 16 * s);

  // frame outline + seams
  ctx.strokeStyle = 'rgba(35,18,6,0.72)';
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(8 * s + frameW, 8 * s + frameW, size - 16 * s - frameW * 2, size - 16 * s - frameW * 2);
  ctx.strokeStyle = 'rgba(255,225,180,0.22)';
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(8 * s + 2 * s, 8 * s + 2 * s, size - 16 * s - 4 * s, size - 16 * s - 4 * s);
  ctx.strokeStyle = 'rgba(30,15,5,0.5)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(8 * s + frameW, 8 * s);
  ctx.lineTo(8 * s + frameW, 8 * s + frameW);
  ctx.moveTo(size - 8 * s - frameW, size - 8 * s - frameW);
  ctx.lineTo(size - 8 * s, size - 8 * s - frameW);
  ctx.stroke();

  // corner brackets
  const bracket = (x, y, sx, sy) => {
    ctx.fillStyle = '#2c3035';
    ctx.fillRect(x, y, 15 * s * sx, 15 * s * sy);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, 15 * s * sx, 2 * s);
    ctx.fillStyle = '#8d9499';
    ctx.beginPath();
    ctx.arc(x + 5.5 * s * sx, y + 5.5 * s * sy, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  bracket(10 * s, 10 * s, 1, 1);
  bracket(size - 10 * s, 10 * s, -1, 1);
  bracket(10 * s, size - 10 * s, 1, -1);
  bracket(size - 10 * s, size - 10 * s, -1, -1);

  // stencil marking on a plank band
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = 'rgba(32,18,8,0.55)';
  ctx.fillRect(-48 * s, -16 * s, 96 * s, 32 * s);
  ctx.fillStyle = 'rgba(245,226,190,0.82)';
  ctx.font = `900 ${18 * s}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B/07', 0, 1 * s);
  ctx.restore();
}

function drawCorrugatedBase(ctx, rng, size) {
  const s = size / 256;
  // neutral grey, tinted by the material colour
  ctx.fillStyle = '#dedfe0';
  ctx.fillRect(0, 0, size, size);

  // vertical corrugation ribs
  const rib = 16 * s;
  for (let x = 0; x < size; x += rib) {
    const g = ctx.createLinearGradient(x, 0, x + rib, 0);
    g.addColorStop(0.0, '#b2b5b6');
    g.addColorStop(0.18, '#e4e5e4');
    g.addColorStop(0.46, '#fbfbf8');
    g.addColorStop(0.7, '#ebebe8');
    g.addColorStop(0.88, '#c1c4c4');
    g.addColorStop(1.0, '#9da1a3');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rib, size);
  }

  // grime streaks
  for (let i = 0; i < 18; i++) {
    const x = rng() * size;
    const y = 24 * s + rng() * 70 * s;
    const h = 40 * s + rng() * 110 * s;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(45,38,32,0.26)');
    g.addColorStop(1, 'rgba(45,38,32,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, (2 + rng() * 5) * s, h);
  }
  // worn scuffs
  speckle(ctx, rng, 240, [10 * s, 30 * s, size - 10 * s, size - 30 * s], ['#5e6264', '#ffffff', '#8f9293'], 0.6 * s, 2.6 * s, 0.24);

  // top / bottom rails
  const rail = (y) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 24 * s);
    g.addColorStop(0, '#e2e3e0');
    g.addColorStop(0.35, '#b9bcbc');
    g.addColorStop(1, '#85898b');
    ctx.fillStyle = g;
    ctx.fillRect(6 * s, y, size - 12 * s, 24 * s);
    ctx.fillStyle = 'rgba(20,22,24,0.45)';
    ctx.fillRect(6 * s, y + (y < 100 ? 24 : -2) * s, size - 12 * s, 2.5 * s);
  };
  rail(10 * s);
  rail(size - 34 * s);

  // rivets
  for (let x = 22 * s; x < size - 12 * s; x += 32 * s) {
    for (const y of [22 * s, size - 22 * s]) {
      ctx.fillStyle = 'rgba(20,22,24,0.55)';
      ctx.beginPath();
      ctx.arc(x + 1.4 * s, y + 1.6 * s, 3.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecece8';
      ctx.beginPath();
      ctx.arc(x, y, 3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(80,84,86,0.7)';
      ctx.beginPath();
      ctx.arc(x + 0.8 * s, y + 0.8 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // center seam / locking bar
  ctx.fillStyle = 'rgba(25,28,30,0.35)';
  ctx.fillRect(110 * s, 34 * s, 3 * s, size - 68 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillRect(113 * s, 34 * s, 2 * s, size - 68 * s);
  ctx.fillStyle = '#73787a';
  roundRect(ctx, 102 * s, 118 * s, 22 * s, 26 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(105 * s, 121 * s, 16 * s, 3 * s);
}


function drawGlassBase(ctx, rng, size) {
  const s = size / 256;
  // light aluminium frame
  const frameGrad = ctx.createLinearGradient(0, 0, size, size);
  frameGrad.addColorStop(0, '#dfe4e6');
  frameGrad.addColorStop(1, '#aeb6bb');
  ctx.fillStyle = frameGrad;
  ctx.fillRect(0, 0, size, size);

  const panes = [
    [15, 15, 108, 108],
    [133, 15, 108, 108],
    [15, 133, 108, 108],
    [133, 133, 108, 108],
  ];
  const k = 256 / 256;
  for (let i = 0; i < panes.length; i++) {
    const [x, y, w, h] = panes[i].map((v) => v * s);
    ctx.save();
    roundRect(ctx, x, y, w, h, 3 * s);
    ctx.clip();

    const base = ctx.createLinearGradient(x, y, x + w, y + h);
    const top = i % 2 === 0 ? '#9bd3ec' : '#84c4e3';
    const mid = i < 2 ? '#4f9bc3' : '#3f88b2';
    const bot = i < 2 ? '#2c6a92' : '#255a80';
    base.addColorStop(0, top);
    base.addColorStop(0.48, mid);
    base.addColorStop(1, bot);
    ctx.fillStyle = base;
    ctx.fillRect(x, y, w, h);

    // diagonal sky reflection
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.25, y + h * 0.72);
    ctx.lineTo(x + w * 0.45, y - h * 0.1);
    ctx.lineTo(x + w * 0.78, y - h * 0.1);
    ctx.lineTo(x + w * 0.08, y + h * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * 1.02);
    ctx.lineTo(x + w * 0.8, y + h * 0.18);
    ctx.lineTo(x + w * 0.95, y + h * 0.18);
    ctx.lineTo(x + w * 0.23, y + h * 1.02);
    ctx.closePath();
    ctx.fill();

    // soft cloud reflection near the top
    const cloud = ctx.createLinearGradient(0, y, 0, y + h * 0.55);
    cloud.addColorStop(0, 'rgba(255,255,255,0.36)');
    cloud.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.ellipse(x + w * (0.25 + rng() * 0.5), y + h * 0.16, w * 0.55, h * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();

    // interior shadow bands / blinds
    ctx.fillStyle = 'rgba(10,30,46,0.22)';
    ctx.fillRect(x, y + h * (0.68 + rng() * 0.1), w, h * 0.32);
    if (rng() > 0.55) {
      ctx.fillStyle = 'rgba(12,32,48,0.28)';
      ctx.fillRect(x + w * (0.15 + rng() * 0.55), y + h * 0.08, w * 0.08, h * 0.8);
    }
    // edge shading
    ctx.strokeStyle = 'rgba(8,26,40,0.55)';
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(x + 1.5 * s, y + 1.5 * s, w - 3 * s, h - 3 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(x + 3 * s, y + h - 3 * s);
    ctx.lineTo(x + 3 * s, y + 3 * s);
    ctx.lineTo(x + w - 3 * s, y + 3 * s);
    ctx.stroke();
    ctx.restore();
  }

  // centre mullion highlight
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(size * 0.5 - 1.5 * s, 12 * s, 3 * s, size - 24 * s);
  ctx.fillRect(12 * s, size * 0.5 - 1.5 * s, size - 24 * s, 3 * s);
}

const BASE_DRAWERS = {
  concrete: drawConcreteBase,
  brick: drawBrickBase,
  wood: drawWoodBase,
  metal: drawCorrugatedBase,
  steel: drawCorrugatedBase,
  glass: drawGlassBase,
};

/** Returns crisp base + damaged textures for each block archetype. */
export function createBlockTextures() {
  const result = {};
  const size = 256;
  let seed = 1337;
  for (const type of Object.keys(BASE_DRAWERS)) {
    seed += 101;
    const rng = mulberry32(seed);
    const baseCanvas = makeCanvas(size);
    const bctx = baseCanvas.getContext('2d');
    BASE_DRAWERS[type](bctx, rng, size);
    drawBevel(bctx, size, 0.45);

    const crackCanvas = makeCanvas(size);
    const cctx = crackCanvas.getContext('2d');
    cctx.drawImage(baseCanvas, 0, 0);
    // grime + cracks
    cctx.fillStyle = 'rgba(18,14,12,0.18)';
    cctx.fillRect(0, 0, size, size);
    const crng = mulberry32(seed + 77);
    drawCracks(cctx, crng, size);
    drawBevel(cctx, size, 0.95);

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
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(9081);

  ctx.fillStyle = '#7d848d';
  ctx.fillRect(0, 0, size, size);

  // large tonal patches (asphalt wear in daylight)
  const patches = ['#8a919a', '#707780', '#868d96', '#989ea6', '#69707a', '#7a818a'];
  for (let i = 0; i < 34; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 30 + rng() * 110;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, patches[(rng() * patches.length) | 0]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.3 + rng() * 0.24;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // aggregate noise
  for (let i = 0; i < 5200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = rng();
    ctx.fillStyle = v > 0.5 ? `rgba(226,230,234,${0.06 + rng() * 0.17})` : `rgba(34,38,45,${0.06 + rng() * 0.18})`;
    const s = 0.7 + rng() * 2.2;
    ctx.fillRect(x, y, s, s);
  }

  // expansion joints at tile edges
  ctx.fillStyle = 'rgba(36,40,46,0.78)';
  ctx.fillRect(0, 0, 5, size);
  ctx.fillRect(0, 0, size, 5);
  ctx.fillStyle = 'rgba(235,238,240,0.2)';
  ctx.fillRect(5, 0, 2, size);
  ctx.fillRect(0, 5, size, 2);

  // hairline cracks
  ctx.strokeStyle = 'rgba(34,38,44,0.56)';
  for (let c = 0; c < 4; c++) {
    let x = 40 + rng() * (size - 80);
    let y = 40 + rng() * (size - 80);
    let a = rng() * Math.PI * 2;
    ctx.lineWidth = 1.2 + rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 10; i++) {
      a += (rng() - 0.5) * 1.1;
      x += Math.cos(a) * (14 + rng() * 26);
      y += Math.sin(a) * (14 + rng() * 26);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // faint tyre scuffs
  for (let i = 0; i < 5; i++) {
    const x = 60 + rng() * (size - 120);
    const y = 60 + rng() * (size - 120);
    ctx.strokeStyle = `rgba(26,29,34,${0.08 + rng() * 0.07})`;
    ctx.lineWidth = 7 + rng() * 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 80, y - 35 + rng() * 70, x + 160, y + (rng() - 0.5) * 50);
    ctx.stroke();
  }

  return finishTexture(canvas, { repeat: true });
}

export function createZoneDecalTexture() {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // outer dashed ring
  ctx.save();
  ctx.strokeStyle = 'rgba(255,220,84,0.62)';
  ctx.lineWidth = 10;
  ctx.setLineDash([46, 28]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(cx, cy, 480, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // inner rings
  ctx.strokeStyle = 'rgba(255,220,84,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 446, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243,236,223,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 300, 0, Math.PI * 2);
  ctx.stroke();

  // degree tick marks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r1 = 420;
    const r2 = major ? 452 : 436;
    ctx.strokeStyle = major ? 'rgba(243,236,223,0.5)' : 'rgba(243,236,223,0.22)';
    ctx.lineWidth = major ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // hazard blocks at the four cardinal points
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 480, cy + Math.sin(a) * 480);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(255,107,31,0.82)';
    ctx.fillRect(-70, -15, 140, 30);
    ctx.fillStyle = 'rgba(12,13,16,0.9)';
    for (let k = -70; k < 70; k += 24) {
      ctx.beginPath();
      ctx.moveTo(k, 15);
      ctx.lineTo(k + 12, -15);
      ctx.lineTo(k + 24, -15);
      ctx.lineTo(k + 12, 15);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // labels
  ctx.fillStyle = 'rgba(243,236,223,0.62)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 62px "Arial Black", Impact, sans-serif';
  ctx.fillText('DEMOLITION ZONE', cx, 104);
  ctx.font = '700 27px "SF Mono", Menlo, monospace';
  ctx.fillStyle = 'rgba(255,220,84,0.6)';
  ctx.fillText('S I T E  0 7  /  K E E P  C L E A R', cx, size - 96);

  // corner brackets
  ctx.strokeStyle = 'rgba(243,236,223,0.38)';
  ctx.lineWidth = 8;
  const m = 46;
  const len = 95;
  const corners = [
    [m, m, 1, 1],
    [size - m, m, -1, 1],
    [m, size - m, 1, -1],
    [size - m, size - m, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  }

  const tex = finishTexture(canvas);
  return tex;
}

/** 512 x 96 hazard banner: stripes + stencil text. */
export function createSpawnStripTexture() {
  const w = 512;
  const h = 96;
  const canvas = makeCanvas(512);
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  // side hazard stripes
  const stripes = (x0, x1) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, x1 - x0, h);
    ctx.clip();
    ctx.fillStyle = 'rgba(14,15,18,0.85)';
    ctx.fillRect(x0, 0, x1 - x0, h);
    ctx.fillStyle = 'rgba(255,196,48,0.9)';
    for (let x = x0 - h; x < x1 + h; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 23, h);
      ctx.lineTo(x + 23 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  stripes(0, 128);
  stripes(w - 128, w);
  ctx.fillStyle = 'rgba(245,238,226,0.84)';
  ctx.font = '900 34px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAGING AREA · 07', w / 2, h / 2 + 2);
  return finishTexture(canvas);
}

export function createGlowTexture() {
  const size = 128;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.16, 'rgba(255,244,214,0.96)');
  g.addColorStop(0.36, 'rgba(255,170,74,0.62)');
  g.addColorStop(0.62, 'rgba(255,92,22,0.2)');
  g.addColorStop(1.0, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finishTexture(canvas);
}

/** Lit-window facades for the distant skyline (4 variants). */
export function createWindowTextures() {
  const variants = [];
  const size = 256;
  const rng = mulberry32(77123);
  const facades = [
    ['#d7cfc2', '#bcb3a5', '#a59fd0'],
    ['#b8c7d6', '#93a6b8', '#d9e2ea'],
    ['#cfc6ba', '#b1a89b', '#98b7ca'],
    ['#c9b8a9', '#a89687', '#8fa9bd'],
  ];
  const glassTones = ['#42657f', '#547c98', '#35556d', '#6a93ad', '#7fa5bb', '#2c485d'];
  for (let v = 0; v < 4; v++) {
    const canvas = makeCanvas(size);
    const ctx = canvas.getContext('2d');

    // sunlit facade with a soft vertical gradient
    const fg = ctx.createLinearGradient(0, 0, 0, size);
    fg.addColorStop(0, facades[v][0]);
    fg.addColorStop(0.55, facades[v][1]);
    fg.addColorStop(1, facades[v][2]);
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, size, size);

    // floor slab bands
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, y, size, 3);
      ctx.fillStyle = 'rgba(30,36,44,0.18)';
      ctx.fillRect(0, y + 28, size, 4);
    }
    // windows: 6 columns x 8 rows
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 6; col++) {
        const x = 11 + col * 40;
        const y = 8 + row * 32;
        ctx.fillStyle = 'rgba(34,40,48,0.5)';
        ctx.fillRect(x - 1.5, y - 1.5, 25, 20);
        const wg = ctx.createLinearGradient(x, y, x + 22, y + 17);
        const tone = glassTones[(rng() * glassTones.length) | 0];
        wg.addColorStop(0, '#a9cce0');
        wg.addColorStop(0.35, tone);
        wg.addColorStop(1, '#1f3a4f');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y, 22, 17);
        // sky glint
        if (rng() > 0.45) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.moveTo(x, y + 13);
          ctx.lineTo(x + 12, y);
          ctx.lineTo(x + 17, y);
          ctx.lineTo(x + 5, y + 13);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(20,34,46,0.45)';
        ctx.fillRect(x + 10, y, 2, 17);
        ctx.fillRect(x, y + 8, 22, 2);
      }
    }
    // ground-floor shadow strip
    const bg = ctx.createLinearGradient(0, size - 26, 0, size);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(20,26,34,0.35)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, size - 26, size, 26);

    variants.push(finishTexture(canvas));
  }
  return variants;
}

/** Sunlit water surface, scrolled slowly at runtime. */
export function createWaterTexture() {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(4411);
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#3f93b8');
  g.addColorStop(0.5, '#2e7da3');
  g.addColorStop(1, '#3a8eb4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // soft ripple bands
  for (let i = 0; i < 26; i++) {
    const y = rng() * size;
    const amp = 3 + rng() * 7;
    const len = 60 + rng() * 120;
    const x = rng() * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(224,245,255,0.42)' : 'rgba(18,67,94,0.3)';
    ctx.lineWidth = 1 + rng() * 2.4;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const px = x + (k / 20) * len;
      const py = y + Math.sin((k / 20) * Math.PI * 2 + i) * amp;
      if (k === 0) ctx.moveTo(px % size, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // sparkles
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = `rgba(240,252,255,${0.12 + rng() * 0.35})`;
    ctx.fillRect(rng() * size, rng() * size, 1.5 + rng() * 3, 1);
  }
  return finishTexture(canvas, { repeat: true });
}

/** Asphalt ramp deck: white edge lines, dashed yellow centre line. */
export function createRampTexture() {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(8812);

  ctx.fillStyle = '#636a73';
  ctx.fillRect(0, 0, w, h);
  // asphalt grain
  for (let i = 0; i < 4200; i++) {
    const v = rng();
    ctx.fillStyle = v > 0.5 ? `rgba(225,230,235,${0.04 + rng() * 0.11})` : `rgba(24,28,34,${0.05 + rng() * 0.13})`;
    const s = 0.7 + rng() * 2.4;
    ctx.fillRect(rng() * w, rng() * h, s, s);
  }
  // subtle patches
  for (let i = 0; i < 10; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 30 + rng() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(118,126,136,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // white edge lines
  ctx.fillStyle = 'rgba(238,234,222,0.88)';
  ctx.fillRect(14, 0, 7, h);
  ctx.fillRect(w - 21, 0, 7, h);
  // yellow centre dashes
  ctx.fillStyle = 'rgba(244,196,62,0.92)';
  for (let y = 20; y < h; y += 148) {
    ctx.fillRect(w / 2 - 5, y, 10, 92);
  }
  // expansion seam across the ramp
  ctx.fillStyle = 'rgba(24,28,34,0.45)';
  ctx.fillRect(0, h - 5, w, 5);
  ctx.fillStyle = 'rgba(235,238,240,0.14)';
  ctx.fillRect(0, h - 8, w, 2);
  return finishTexture(canvas);
}

export function createHazardBandTexture() {
  const canvas = makeCanvas(128);
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17191c';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#ffc933';
  for (let x = -48; x < 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 16, 32);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 16, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = finishTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}
