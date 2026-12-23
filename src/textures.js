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
  }
}

function drawBrickBase(ctx, rng, size) {
  const s = size / 256;

  // Mortar bed (daytime gray-tan, lets brick tones stay crisp)
  ctx.fillStyle = '#8c8478';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.globalAlpha = 0.12 + rng() * 0.18;
    ctx.fillStyle = rng() > 0.5 ? '#a39b8f' : '#6f675d';
    const w = (0.6 + rng() * 1.5) * s;
    ctx.fillRect(x, y, w, w * 0.7);
  }
  ctx.globalAlpha = 1;

  const rowH = 32 * s;
  const brickW = 64 * s;
  const joint = 4 * s;
  const palette = [
    '#a85a41', '#b4674b', '#9c513b', '#c07a5c', '#904b37',
    '#b56d51', '#a35c46', '#c88465', '#965640', '#7f4435', '#be7054',
  ];
  const rows = Math.round(size / rowH);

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
      const burnt = rng() < 0.09;
      const chipCorner = rng() < 0.08 ? (rng() * 4) | 0 : -1;
      const flecks = [];
      const flCount = 3 + ((rng() * 5) | 0);
      for (let i = 0; i < flCount; i++) {
        flecks.push([
          rng(), rng(), (0.7 + rng() * 2.2) * s, (0.6 + rng() * 1.4) * s, rng() > 0.5,
        ]);
      }

      const drawOne = (ox) => {
        const px = bx + ox;
        if (px + w < 0 || px > size) return;
        ctx.fillStyle = col;
        roundRect(ctx, px, by, w, h, 1.3 * s);
        ctx.fill();

        // Per-brick shading: light top edge, darker base
        const g = ctx.createLinearGradient(0, by, 0, by + h);
        g.addColorStop(0, warm ? 'rgba(255,228,200,0.2)' : 'rgba(255,236,214,0.14)');
        g.addColorStop(0.45, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(26,10,6,0.3)');
        ctx.fillStyle = g;
        roundRect(ctx, px, by, w, h, 1.3 * s);
        ctx.fill();

        if (burnt) {
          ctx.fillStyle = 'rgba(52,28,22,0.32)';
          roundRect(ctx, px + 2 * s, by + 2 * s, w - 4 * s, h - 4 * s, 1.2 * s);
          ctx.fill();
        }

        // Crisp top-left highlight / bottom-right shade
        ctx.fillStyle = 'rgba(255,238,218,0.24)';
        ctx.fillRect(px + 2 * s, by + 1.2 * s, w - 4 * s, 1.2 * s);
        ctx.fillStyle = 'rgba(28,12,8,0.24)';
        ctx.fillRect(px + 1.2 * s, by + h - 1.8 * s, w - 2.4 * s, 1.6 * s);

        // Pits and flecks
        for (const [fx, fy, fw, fh, light] of flecks) {
          ctx.fillStyle = light ? 'rgba(255,224,196,0.2)' : 'rgba(42,18,12,0.28)';
          ctx.fillRect(px + 2.5 * s + fx * (w - 5 * s), by + 2.5 * s + fy * (h - 5 * s), fw, fh);
        }

        // Occasional chipped corner
        if (chipCorner >= 0) {
          const cx = chipCorner % 2 === 0 ? px + 0.5 * s : px + w - 5.5 * s;
          const cy = chipCorner < 2 ? by + 0.5 * s : by + h - 5.5 * s;
          ctx.fillStyle = 'rgba(98,84,72,0.85)';
          ctx.beginPath();
          ctx.moveTo(cx, cy + (chipCorner < 2 ? 0 : 5 * s));
          ctx.lineTo(cx + 5 * s, cy + (chipCorner < 2 ? 0 : 5 * s));
          ctx.lineTo(cx + (chipCorner % 2 === 0 ? 0 : 5 * s), cy + (chipCorner < 2 ? 5 * s : 0));
          ctx.closePath();
          ctx.fill();
        }
      };

      drawOne(0);
      if (bx < 0) drawOne(size);
      if (bx + w > size) drawOne(-size);
    }
  }

  // Subtle soot / weathering clouds (wrapped)
  const soot = ['rgba(38,34,32,1)', 'rgba(58,50,46,1)', 'rgba(96,86,78,1)'];
  for (let i = 0; i < 7; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = (38 + rng() * 78) * s;
    const tone = soot[(rng() * soot.length) | 0];
    const a = 0.07 + rng() * 0.07;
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

  // Light rain streaks + soot runs
  for (let i = 0; i < 12; i++) {
    const x = rng() * size;
    const y = rng() * size * 0.8;
    const len = (24 + rng() * 90) * s;
    const w = (1.4 + rng() * 4) * s;
    const dark = rng() > 0.3;
    const a = dark ? 0.07 + rng() * 0.09 : 0.05 + rng() * 0.06;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, dark ? `rgba(34,28,25,${a})` : `rgba(238,236,228,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
  }

  // Fine dust / mortar grit
  speckle(ctx, rng, 220, [0, 0, size, size], ['#e4d3be', '#4a3c32', '#b7a48e'], 0.4 * s, 1.1 * s, 0.18);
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

    // Wood grain: wavy horizontal streaks
    const grains = 16 + ((rng() * 8) | 0);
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

    // Occasional knot
    if (rng() > 0.42) {
      const kx = margin + frameW + rng() * (size - (margin + frameW) * 2);
      const ky = y + plankH * (0.3 + rng() * 0.4);
      ctx.strokeStyle = 'rgba(74,42,17,0.5)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 5 * s, 2.8 * s, rng() * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(66,36,14,0.55)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 2 * s, 1.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(38,21,9,0.7)';
    ctx.fillRect(margin, y + plankH - 1.8 * s, size - margin * 2, 2.4 * s);
    ctx.fillStyle = 'rgba(255,236,206,0.22)';
    ctx.fillRect(margin, y, size - margin * 2, 1.3 * s);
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
  // Stencil wear chips across paint/text
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(150,112,66,${0.18 + rng() * 0.22})`;
    ctx.fillRect((54 + rng() * 148) * s, (100 + rng() * 48) * s, (1.5 + rng() * 4) * s, (1 + rng() * 2) * s);
  }
  ctx.restore();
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

  // Grime streaks running from the top rail
  for (let i = 0; i < 20; i++) {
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
  speckle(ctx, rng, 180, [10 * s, 30 * s, size - 10 * s, size - 30 * s], ['#6c7173', '#ffffff', '#929697', '#7d8284'], 0.5 * s, 2.1 * s, 0.22);
  for (let i = 0; i < 22; i++) {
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
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(120,72,40,${0.12 + rng() * 0.14})`;
    const wx = (104 + rng() * 18) * s;
    const wy = (118 + rng() * 24) * s;
    ctx.fillRect(wx, wy, (2 + rng() * 4) * s, (1.5 + rng() * 2) * s);
  }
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
  for (let i = 0; i < 7; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 46 + rng() * 86;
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
  const size = 256;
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
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(9081);

  // Night asphalt: medium-dark cool base that still reads under streetlights
  ctx.fillStyle = '#666e7a';
  ctx.fillRect(0, 0, size, size);

  // Large tonal wear patches (wrapped for seamless tiling)
  const patchTones = ['#727a86', '#5e6672', '#6c7480', '#7a828e', '#58606c', '#646c78', '#808894'];
  for (let i = 0; i < 28; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 36 + rng() * 112;
    const ry = 36 + rng() * 88;
    const rot = rng() * Math.PI;
    const tone = patchTones[(rng() * patchTones.length) | 0];
    const a = 0.2 + rng() * 0.22;
    const r = Math.max(rx, ry);
    tiled(ctx, size, x, y, r, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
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

  // Damp sheen patches catching distant streetlights (cool wet reflections)
  for (let i = 0; i < 9; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 22 + rng() * 54;
    const ry = rx * (0.35 + rng() * 0.4);
    const rot = rng() * Math.PI;
    const a = 0.07 + rng() * 0.08;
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
  for (let i = 0; i < 5; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 30 + rng() * 58;
    const a = 0.06 + rng() * 0.06;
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

  // Patch repairs (darker fresh asphalt, jagged edges so they read as repairs)
  for (let i = 0; i < 2; i++) {
    const px = 76 + rng() * 210;
    const py = 96 + rng() * 230;
    const pw = 54 + rng() * 62;
    const ph = 38 + rng() * 54;
    const pts = [];
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = 0.78 + rng() * 0.34;
      pts.push([px + pw * 0.5 + Math.cos(a) * pw * 0.5 * rr, py + ph * 0.5 + Math.sin(a) * ph * 0.5 * rr]);
    }
    wrapTiles(ctx, size, () => {
      ctx.fillStyle = 'rgba(38,42,50,0.4)';
      ctx.beginPath();
      pts.forEach(([x0, y0], k) => (k === 0 ? ctx.moveTo(x0, y0) : ctx.lineTo(x0, y0)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(26,30,36,0.42)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,134,150,0.2)';
      ctx.fillRect(px + pw * 0.18, py + ph * 0.2, pw * 0.5, 2.5);
    });
  }

  // Fine aggregate noise
  const lightAgg = ['#e7ebee', '#d8dde2', '#cbd1d7'];
  const darkAgg = ['#2d3239', '#3d434b', '#4a5058', '#353b42'];
  for (let i = 0; i < 9500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 0.6 + rng() * 1.9;
    ctx.globalAlpha = 0.06 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.48 ? lightAgg[(rng() * lightAgg.length) | 0] : darkAgg[(rng() * darkAgg.length) | 0];
    ctx.fillRect(x, y, w, w);
  }
  ctx.globalAlpha = 1;

  // Expansion joints at tile edges (wrap naturally under RepeatWrapping)
  ctx.fillStyle = 'rgba(44,48,54,0.58)';
  ctx.fillRect(0, 0, 3.5, size);
  ctx.fillRect(0, 0, size, 3.5);
  ctx.fillStyle = 'rgba(238,241,244,0.2)';
  ctx.fillRect(3.5, 0, 1.6, size);
  ctx.fillRect(0, 3.5, size, 1.6);

  // Hairline cracks (wrapped)
  for (let c = 0; c < 5; c++) {
    let x = 40 + rng() * (size - 80);
    let y = 40 + rng() * (size - 80);
    let a = rng() * Math.PI * 2;
    const pts = [[x, y]];
    const steps = 9 + ((rng() * 4) | 0);
    for (let i = 0; i < steps; i++) {
      a += (rng() - 0.5) * 1.05;
      x += Math.cos(a) * (12 + rng() * 24);
      y += Math.sin(a) * (12 + rng() * 24);
      pts.push([x, y]);
    }
    const lw = 1 + rng() * 0.9;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = 'rgba(250,252,254,0.09)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px + 1.2, py + 1.2) : ctx.lineTo(px + 1.2, py + 1.2)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(28,32,38,0.58)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    });
  }

  // Tar-sealed cracks (wider, glossy dark)
  for (let c = 0; c < 2; c++) {
    let x = 60 + rng() * (size - 120);
    let y = 60 + rng() * (size - 120);
    let a = rng() * Math.PI * 2;
    const pts = [[x, y]];
    for (let i = 0; i < 12; i++) {
      a += (rng() - 0.5) * 0.8;
      x += Math.cos(a) * (16 + rng() * 18);
      y += Math.sin(a) * (16 + rng() * 18);
      pts.push([x, y]);
    }
    const lw = 3.2 + rng() * 1.8;
    const sealAlpha = 0.46 + rng() * 0.1;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = `rgba(22,24,28,${sealAlpha})`;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(64,68,74,0.42)';
      ctx.lineWidth = lw * 0.36;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py - 0.6) : ctx.lineTo(px, py - 0.6)));
      ctx.stroke();
    });
  }

  // Oil stains (soft dark blotches, wrapped)
  for (let i = 0; i < 6; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 16 + rng() * 44;
    const ry = rx * (0.55 + rng() * 0.45);
    const rot = rng() * Math.PI;
    const a = 0.15 + rng() * 0.15;
    tiled(ctx, size, x, y, Math.max(rx, ry) + 4, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(22,25,30,1)');
      g.addColorStop(0.55, 'rgba(28,31,37,0.55)');
      g.addColorStop(0.85, 'rgba(36,40,46,0.2)');
      g.addColorStop(1, 'rgba(40,44,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;

  // Faint tyre scuffs (wrapped)
  for (let i = 0; i < 5; i++) {
    const x = 60 + rng() * (size - 120);
    const y = 60 + rng() * (size - 120);
    const len = 120 + rng() * 110;
    const curve = (rng() - 0.5) * 70;
    const lw = 8 + rng() * 12;
    const alpha = 0.06 + rng() * 0.06;
    const endY = y + (rng() - 0.5) * 0.01;
    wrapTiles(ctx, size, () => {
      ctx.strokeStyle = `rgba(24,27,32,${alpha})`;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + curve, x + len, endY);
      ctx.stroke();
    });
  }

  // Faded, chipped lane-paint remnants. Paint is drawn as a coherent stripe
  // and then eroded with asphalt-toned chips so it reads as worn lane paint
  // instead of pixel noise; placement is irregular so the 8m tile stays subtle.
  const wornPaint = (x, y, w, h, color, baseAlpha, horizontal = false) => {
    const radius = Math.min(w, h) * 0.36;
    const chips = [];
    const chipCount = Math.round((w * h) / 55) + 24;
    for (let i = 0; i < chipCount; i++) {
      chips.push([
        x - 2 + rng() * (w + 4),
        y - 2 + rng() * (h + 4),
        2 + rng() * (horizontal ? 9 : 5),
        2 + rng() * (horizontal ? 3.5 : 8),
        0.35 + rng() * 0.5,
        rng() > 0.5 ? 'ha' : 'hb',
      ]);
    }
    // Faded wear bands across the stripe
    const scuffs = [];
    for (let i = 0; i < 7; i++) {
      scuffs.push([
        x + rng() * w,
        y + rng() * h,
        horizontal ? 3 + rng() * 4 : 4 + rng() * 10,
        horizontal ? 5 + rng() * 8 : 3 + rng() * 4,
        0.18 + rng() * 0.22,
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
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  };
  wornPaint(206, 122, 26, 156, '#e8e4d6', 0.44);
  wornPaint(330, 274, 96, 24, '#e8e4d6', 0.38, true);
  wornPaint(74, 322, 54, 11, '#e6c15a', 0.36, true);
  wornPaint(410, 92, 20, 78, '#e8e4d6', 0.3);

  // Moon-dew sparkle on aggregate
  for (let i = 0; i < 240; i++) {
    ctx.globalAlpha = 0.12 + rng() * 0.24;
    ctx.fillStyle = '#dbe8f8';
    ctx.fillRect(rng() * size, rng() * size, 1 + rng() * 1.6, 1);
  }
  ctx.globalAlpha = 1;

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
    ctx.fillStyle = 'rgba(10,12,16,0.94)';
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
    // light wear / scuffing
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.14;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#17191c';
      ctx.fillRect(x0 + rng() * (x1 - x0), rng() * h, 2 + rng() * 9, 1 + rng() * 2.5);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // panel edge lines
    ctx.fillStyle = 'rgba(246,239,226,0.55)';
    ctx.fillRect(x0 === 0 ? x1 - 3 : x0, 0, 3, h);
  };
  stripePanel(0, 90);
  stripePanel(422, w);

  // Center plate with luminous edge for night readability
  ctx.save();
  ctx.shadowColor = 'rgba(255,204,70,0.75)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(9,11,15,0.9)';
  roundRect(ctx, 88, 12, 336, 72, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,86,0.92)';
  ctx.lineWidth = 3;
  roundRect(ctx, 88, 12, 336, 72, 10);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,235,255,0.34)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 94, 18, 324, 60, 7);
  ctx.stroke();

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

  // Small end caps on the plate
  ctx.fillStyle = 'rgba(255,208,72,0.95)';
  ctx.fillRect(104, 29, 3, 38);
  ctx.fillRect(w - 107, 29, 3, 38);

  return finishTexture(canvas);
}

export function createGlowTexture() {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.1, 'rgba(255,252,242,0.98)');
  g.addColorStop(0.24, 'rgba(255,240,214,0.84)');
  g.addColorStop(0.44, 'rgba(255,222,180,0.48)');
  g.addColorStop(0.66, 'rgba(255,190,128,0.18)');
  g.addColorStop(0.85, 'rgba(255,168,96,0.05)');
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

        // Slight per-bay wall tone variation
        ctx.fillStyle = rng() > 0.5 ? 'rgba(160,190,255,0.045)' : 'rgba(4,6,14,0.14)';
        ctx.fillRect(x0, y0, cell, cell);

        // Spandrel band + ledge at the bottom of each floor
        ctx.fillStyle = spec.spandrel;
        ctx.fillRect(x0, y0 + 54, cell, 10);
        ctx.fillStyle = 'rgba(170,200,255,0.22)';
        ctx.fillRect(x0, y0 + 54, cell, 2);
        ctx.fillStyle = 'rgba(4,6,12,0.5)';
        ctx.fillRect(x0, y0 + 62, cell, 2);
        ctx.fillStyle = 'rgba(4,6,12,0.4)';
        ctx.fillRect(x0, y0, cell, 2);

        // Recessed frame around the window
        ctx.fillStyle = spec.frame;
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        ctx.fillStyle = spec.frameLight;
        ctx.fillRect(wx - 4, wy - 4, ww + 8, 2);
        ctx.fillRect(wx - 4, wy - 4, 2, wh + 8);
        ctx.fillStyle = 'rgba(4,6,12,0.55)';
        ctx.fillRect(wx - 2, wy + wh + 3, ww + 4, 2);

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

        // Blinds of varying drop; lit rooms show warm slats, dark rooms cool
        if (rng() < spec.blinds) {
          const cover = 0.22 + rng() * 0.68;
          const bh = wh * cover;
          ctx.fillStyle = lit
            ? rng() > 0.5 ? 'rgba(255,236,196,0.4)' : 'rgba(240,206,150,0.34)'
            : rng() > 0.5 ? 'rgba(92,106,128,0.42)' : 'rgba(66,78,96,0.42)';
          ctx.fillRect(wx, wy, ww, bh);
          ctx.strokeStyle = lit ? 'rgba(96,66,30,0.26)' : 'rgba(10,16,26,0.5)';
          ctx.lineWidth = 1;
          for (let sy = wy + 3; sy < wy + bh; sy += 3.4) {
            ctx.beginPath();
            ctx.moveTo(wx, sy);
            ctx.lineTo(wx + ww, sy);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(8,12,20,0.5)';
          ctx.fillRect(wx, wy + bh - 1.4, ww, 1.8);
        }

        // Lit interior: ceiling bar, warm spill and occasional fixtures
        if (lit) {
          ctx.fillStyle = 'rgba(255,250,232,0.7)';
          ctx.fillRect(wx + ww * (0.14 + rng() * 0.16), wy + 3.4, ww * (0.36 + rng() * 0.3), 2.4);
          const lg = ctx.createLinearGradient(0, wy, 0, wy + wh);
          lg.addColorStop(0, 'rgba(255,246,218,0.34)');
          lg.addColorStop(0.55, 'rgba(255,226,172,0.08)');
          lg.addColorStop(1, 'rgba(255,206,140,0.02)');
          ctx.fillStyle = lg;
          ctx.fillRect(wx, wy, ww, wh);
          if (rng() < 0.45) {
            ctx.fillStyle = 'rgba(70,44,20,0.32)';
            ctx.fillRect(wx + ww * (0.14 + rng() * 0.36), wy + wh * (0.5 + rng() * 0.12), ww * 0.18, wh * 0.24);
          }
        }

        // Occasional interior silhouette (desk / figure)
        if (rng() < (lit ? 0.34 : 0.14)) {
          ctx.fillStyle = lit ? 'rgba(24,18,16,0.46)' : 'rgba(4,8,14,0.4)';
          const bx = wx + ww * (0.15 + rng() * 0.4);
          ctx.fillRect(bx, wy + wh * (0.58 + rng() * 0.16), ww * (0.2 + rng() * 0.25), wh * 0.34);
        }

        // Glazing bars
        if (spec.panes === 'cross' || rng() > 0.45) {
          ctx.fillStyle = 'rgba(8,12,20,0.78)';
          ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        }
        if (rng() > 0.5) {
          ctx.fillStyle = 'rgba(8,12,20,0.7)';
          ctx.fillRect(wx, wy + wh * 0.42, ww, 2);
        }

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

        // Window sill (cool trim catch-light)
        ctx.fillStyle = spec.frameLight;
        ctx.fillRect(wx - 6, wy + wh + 3, ww + 12, 4);
        ctx.fillStyle = 'rgba(4,6,12,0.5)';
        ctx.fillRect(wx - 6, wy + wh + 7, ww + 12, 2);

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

        // Occasional AC unit under the window
        if (spec.ac && rng() < 0.16) {
          const ax = x0 + 42;
          const ay = y0 + 44;
          ctx.fillStyle = 'rgba(4,6,10,0.5)';
          ctx.fillRect(ax + 1.5, ay + 1.5, 17, 11);
          ctx.fillStyle = '#7e8a9e';
          ctx.fillRect(ax, ay, 17, 11);
          ctx.fillStyle = '#4e586a';
          ctx.fillRect(ax + 2, ay + 2, 13, 7);
          ctx.strokeStyle = 'rgba(10,14,22,0.7)';
          ctx.lineWidth = 1;
          for (let ly = ay + 3.5; ly < ay + 9; ly += 2) {
            ctx.beginPath();
            ctx.moveTo(ax + 3, ly);
            ctx.lineTo(ax + 14, ly);
            ctx.stroke();
          }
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
    for (let i = 0; i < 26; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 14 + rng() * 46;
      const w = 1 + rng() * 2.6;
      const a = 0.05 + rng() * 0.07;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, `rgba(4,8,16,${a})`);
      g.addColorStop(1, 'rgba(4,8,16,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, len);
    }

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

  // Soft moonlit caustic blobs
  for (let i = 0; i < 46; i++) {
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
  for (let i = 0; i < 16; i++) {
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
  for (let i = 0; i < 30; i++) {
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
  for (let i = 0; i < 42; i++) {
    const y0 = rng() * size;
    const amp = 1.5 + rng() * 4;
    const k = 3 + ((rng() * 5) | 0);
    const phase = rng() * Math.PI * 2;
    drawWave(y0, amp, k, phase, 0.18 + rng() * 0.3, '#f2fcff', 0.8 + rng() * 1.2, 0.24 + rng() * 0.26);
  }

  // Sparkles (wrapped)
  for (let i = 0; i < 150; i++) {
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

  return finishTexture(canvas, { repeat: true });
}

/** Asphalt ramp deck: textured surface, curbs, edge lines, centre dashes. */
export function createRampTexture() {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(8812);

  // Night asphalt base (medium-dark cool, still readable under lights)
  ctx.fillStyle = '#5f6772';
  ctx.fillRect(0, 0, w, h);

  // Soft tonal patches
  const tones = ['#6a727d', '#555d68', '#646c77', '#707883', '#58606b', '#4f5762'];
  for (let i = 0; i < 18; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rx = 24 + rng() * 55;
    const ry = 40 + rng() * 100;
    const tone = tones[(rng() * tones.length) | 0];
    ctx.globalAlpha = 0.22 + rng() * 0.2;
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

  // Aggregate grain
  const lightAgg = ['#e4e8ec', '#d4d9de', '#c8ced4'];
  const darkAgg = ['#2c3138', '#3c424a', '#484e56', '#343a41'];
  for (let i = 0; i < 6800; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = 0.6 + rng() * 2.1;
    ctx.globalAlpha = 0.06 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.48 ? lightAgg[(rng() * lightAgg.length) | 0] : darkAgg[(rng() * darkAgg.length) | 0];
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  // Tyre wear bands along the lanes
  for (const [x0, x1] of [[46, 86], [112, 142], [170, 208]]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(34,38,44,0)');
    g.addColorStop(0.5, 'rgba(34,38,44,0.16)');
    g.addColorStop(1, 'rgba(34,38,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, x1 - x0, h);
  }

  // Surface cracks
  for (let c = 0; c < 3; c++) {
    let x = 30 + rng() * (w - 60);
    let y = 30 + rng() * (h - 60);
    let a = rng() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(28,32,38,0.55)';
    ctx.lineWidth = 1.2 + rng() * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 10; i++) {
      a += (rng() - 0.5) * 1.05;
      x += Math.cos(a) * (10 + rng() * 18);
      y += Math.sin(a) * (10 + rng() * 18);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Curb strips along both sides with expansion ticks
  const curbW = 12;
  for (const side of [0, 1]) {
    const cx = side === 0 ? 0 : w - curbW;
    ctx.fillStyle = '#989ca4';
    ctx.fillRect(cx, 0, curbW, h);
    ctx.fillStyle = side === 0 ? 'rgba(200,224,255,0.32)' : 'rgba(4,8,14,0.5)';
    ctx.fillRect(side === 0 ? cx + 1 : cx + curbW - 2.2, 0, 1.8, h);
    ctx.fillStyle = 'rgba(40,42,44,0.32)';
    ctx.fillRect(side === 0 ? cx + curbW - 2 : cx, 0, 2, h);
    // curb joints
    ctx.fillStyle = 'rgba(62,64,62,0.45)';
    for (let y = 48; y < h; y += 96) {
      ctx.fillRect(cx, y, curbW, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(cx, y + 2, curbW, 1.2);
      ctx.fillStyle = 'rgba(62,64,62,0.45)';
    }
    // curb grit
    for (let i = 0; i < 130; i++) {
      ctx.globalAlpha = 0.14 + rng() * 0.2;
      ctx.fillStyle = rng() > 0.5 ? '#e2e0d6' : '#74736b';
      ctx.fillRect(cx + rng() * curbW, rng() * h, 1 + rng() * 1.6, 1 + rng() * 1.6);
    }
    ctx.globalAlpha = 1;
    // inner curb shadow onto asphalt
    const sg = ctx.createLinearGradient(side === 0 ? curbW : w - curbW, 0, side === 0 ? curbW + 10 : w - curbW - 10, 0);
    sg.addColorStop(0, 'rgba(22,26,30,0.34)');
    sg.addColorStop(1, 'rgba(22,26,30,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(side === 0 ? curbW : w - curbW - 10, 0, 10, h);
  }

  // White edge lines (slightly worn, luminous for night contrast)
  const edgeLine = (x) => {
    ctx.fillStyle = 'rgba(250,247,236,0.94)';
    ctx.fillRect(x, 0, 7, h);
    for (let i = 0; i < 260; i++) {
      ctx.globalAlpha = 0.25 + rng() * 0.55;
      ctx.fillStyle = rng() > 0.5 ? '#5f6772' : '#7d8792';
      const by = rng() * h;
      ctx.fillRect(x - 0.5 + rng() * 7, by, 1 + rng() * 3.2, 1 + rng() * 4.5);
    }
    ctx.globalAlpha = 1;
  };
  edgeLine(19);
  edgeLine(w - 26);

  // Yellow centre dashes with wear + faint night glow
  for (let y = 22; y < h; y += 148) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,204,72,0.65)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(255,206,72,0.96)';
    ctx.fillRect(w / 2 - 5, y, 10, 92);
    ctx.restore();
    ctx.fillStyle = 'rgba(160,110,16,0.35)';
    ctx.fillRect(w / 2 - 5, y, 1.8, 92);
    ctx.fillRect(w / 2 + 3.4, y, 1.6, 92);
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = 0.25 + rng() * 0.5;
      ctx.fillStyle = rng() > 0.5 ? '#5a626d' : '#858e99';
      ctx.fillRect(w / 2 - 5 + rng() * 10, y + rng() * 92, 1 + rng() * 3.4, 1 + rng() * 4);
    }
    ctx.globalAlpha = 1;
  }
  // Faint dark scuffs across the centre dashes (tyre / brake marks)
  for (let i = 0; i < 5; i++) {
    const y = rng() * h;
    ctx.fillStyle = `rgba(28,31,36,${0.08 + rng() * 0.08})`;
    ctx.fillRect(w / 2 - 22, y, 44, 10 + rng() * 20);
  }

  // Expansion seams across the ramp deck
  for (const sy of [h - 5, 252]) {
    ctx.fillStyle = 'rgba(26,30,35,0.55)';
    ctx.fillRect(curbW, sy, w - curbW * 2, 4);
    ctx.fillStyle = 'rgba(238,241,244,0.16)';
    ctx.fillRect(curbW, sy + 4, w - curbW * 2, 1.6);
  }

  // Damp sheen streaks catching streetlights
  for (let i = 0; i < 7; i++) {
    const x = 20 + rng() * (w - 40);
    const y = 30 + rng() * (h - 60);
    const rx = 10 + rng() * 26;
    const ry = 26 + rng() * 60;
    const a = 0.07 + rng() * 0.07;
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

  // Light oil stain
  for (let i = 0; i < 3; i++) {
    const x = 40 + rng() * (w - 80);
    const y = 60 + rng() * (h - 120);
    const r = 14 + rng() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(12,16,22,0.42)');
    g.addColorStop(1, 'rgba(12,16,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finishTexture(canvas);
}

export function createHazardBandTexture() {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(5521);

  // Dark band base
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#121417');
  bg.addColorStop(0.48, '#1d2024');
  bg.addColorStop(0.52, '#16181c');
  bg.addColorStop(1, '#0d0f12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Crisp luminous amber diagonal stripes (64px period => tiles horizontally)
  const period = 64;
  const sw = 32;
  ctx.save();
  ctx.shadowColor = 'rgba(255,204,62,0.55)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#ffd23f';
  for (let x = -period; x < w + period; x += period) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + sw, h);
    ctx.lineTo(x + sw + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle sheen + edge shading for a painted-metal band look
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(210,232,255,0.18)');
  sheen.addColorStop(0.35, 'rgba(210,232,255,0.04)');
  sheen.addColorStop(0.7, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  // thin cool top edge catch-light
  ctx.fillStyle = 'rgba(170,215,255,0.26)';
  ctx.fillRect(0, 0, w, 1.5);

  // Light wear: fine scratches and grime chips keeping stripes crisp
  for (let i = 0; i < 55; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const lw = 0.6 + rng() * 1.5;
    const len = 6 + rng() * 26;
    ctx.globalAlpha = 0.08 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#0b0c0e';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.5);
    ctx.fillRect(-len / 2, -lw / 2, len, lw);
    ctx.restore();
  }
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.16;
    ctx.fillStyle = '#0d0e10';
    const x = rng() * w;
    const y = rng() < 0.5 ? rng() * 8 : h - rng() * 8;
    ctx.fillRect(x, y, 4 + rng() * 14, 1 + rng() * 3);
  }
  ctx.globalAlpha = 1;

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
  const cell = w / count;
  for (let i = 0; i < count; i++) {
    const gx = x + i * cell + cell * 0.18;
    const gy = y + h * 0.12;
    const gw = cell * 0.64;
    const gh = h * 0.76;
    ctx.lineWidth = Math.max(1.5, h * 0.09);
    ctx.globalAlpha = 0.72 + rng() * 0.28;
    const strokes = 2 + ((rng() * 3) | 0);
    for (let s = 0; s < strokes; s++) {
      const kind = (rng() * 4) | 0;
      ctx.beginPath();
      if (kind === 0) {
        const yy = gy + gh * rng();
        ctx.moveTo(gx, yy);
        ctx.lineTo(gx + gw, yy);
      } else if (kind === 1) {
        const xx = gx + gw * rng();
        ctx.moveTo(xx, gy);
        ctx.lineTo(xx, gy + gh);
      } else if (kind === 2) {
        const yy = gy + gh * rng();
        ctx.moveTo(gx + gw * 0.5, gy);
        ctx.lineTo(gx + gw * 0.5, yy);
        ctx.lineTo(gx + gw, yy);
      } else {
        ctx.moveTo(gx, gy + gh * 0.25);
        ctx.lineTo(gx + gw * 0.65, gy + gh * 0.25);
        ctx.lineTo(gx + gw * 0.65, gy + gh * 0.85);
        ctx.lineTo(gx + gw, gy + gh * 0.85);
      }
      ctx.stroke();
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
  const rng = mulberry32((label.length * 977 + accent.length * 131) >>> 0);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0a0e18');
  bg.addColorStop(0.55, '#0d1322');
  bg.addColorStop(1, '#060810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // faint circuit hatch
  ctx.strokeStyle = 'rgba(120,160,220,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  // neon frame
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.shadowBlur = 6;
  ctx.lineWidth = 2;
  ctx.strokeRect(19, 19, w - 38, h - 38);
  ctx.restore();
  // corner notches
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 34, 5);
  ctx.fillRect(w - 34, h - 5, 34, 5);
  // label with glow
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f4f9ff';
  ctx.font = 'bold 68px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h * 0.44);
  ctx.restore();
  if (sub) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, w / 2, h * 0.78);
  }
  drawTechGlyphs(ctx, rng, 42, h - 44, w - 84, 24, accent, 10);
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.5);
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
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#070b16');
  bg.addColorStop(0.5, '#0d1430');
  bg.addColorStop(1, '#080612');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // diagonal holo light bands
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 === 0 ? t.a : t.b;
    const y = 26 + i * 68 + rng() * 18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y - 54 - rng() * 22);
    ctx.lineTo(w, y - 24 - rng() * 18);
    ctx.lineTo(0, y + 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // grid + frame
  ctx.strokeStyle = t.a;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.globalAlpha = 1;
  // big title
  ctx.save();
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#f4fbff';
  ctx.font = 'bold 62px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.title, w / 2, 96);
  ctx.restore();
  ctx.fillStyle = t.b;
  ctx.fillRect(28, 146, w - 56, 5);
  ctx.fillStyle = t.a;
  ctx.font = 'bold 26px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t.sub, w / 2, 182);
  // glyph column
  drawTechGlyphs(ctx, rng, 26, 210, w - 52, 44, t.b, 5);
  // stylised arrow / product motif
  ctx.save();
  ctx.translate(w / 2, 288);
  ctx.strokeStyle = t.a;
  ctx.shadowColor = t.a;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.9 - i * 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + i * 16, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }
  ctx.restore();
  // tag pill
  ctx.fillStyle = t.a;
  roundRect(ctx, w / 2 - 62, 334, 124, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#05070c';
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.tag, w / 2, 350);
  // scanlines + glitch bars
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.4);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? t.a : t.b;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(rng() * w * 0.6, rng() * h, 20 + rng() * 90, 2 + rng() * 2);
  }
  ctx.globalAlpha = 1;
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
  // dark base
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, w, h);
  // hazard stripe border
  const stripeH = 20;
  const period = 32;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, stripeH);
  ctx.rect(0, h - stripeH, w, stripeH);
  ctx.clip();
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#12130f';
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
  ctx.restore();
  // accent inner border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, stripeH + 8, w - 20, h - (stripeH + 8) * 2);
  // warning triangle icon on the left
  ctx.save();
  ctx.translate(72, h / 2);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(38, 30);
  ctx.lineTo(-38, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0c0d10';
  ctx.font = 'bold 46px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 8);
  ctx.restore();
  // label
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = accent;
  ctx.font = 'bold 46px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 130, h * 0.44);
  ctx.restore();
  ctx.fillStyle = '#d7dce2';
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.fillText(sub, 132, h * 0.72);
  // grime/scanlines
  for (let i = 0; i < 20; i++) {
    ctx.globalAlpha = 0.08 + rng() * 0.12;
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(rng() * w, rng() * h, 8 + rng() * 30, 1 + rng() * 2);
  }
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#000000';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.2);
  ctx.globalAlpha = 1;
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
  ctx.clearRect(0, 0, size, size);
  // outer broken ring
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 14;
  ctx.setLineDash([46, 22]);
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // inner ring
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(cx, cy, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // chevrons around the ring
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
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
  // centre hazard diamond
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 10;
  ctx.strokeRect(-62, -62, 124, 124);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 120px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', cx, cy + 6);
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
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b16');
  bg.addColorStop(0.5, '#0c1730');
  bg.addColorStop(1, '#05070e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.globalAlpha = 1;
  // horizontal window rungs
  for (let y = 26; y < h - 26; y += 26) {
    const lit = rng() > 0.25;
    ctx.fillStyle = lit ? accent : 'rgba(90,110,150,0.24)';
    ctx.globalAlpha = lit ? 0.55 + rng() * 0.4 : 1;
    ctx.fillRect(18, y, w - 36, 8);
  }
  ctx.globalAlpha = 1;
  // vertical glyph column
  for (let i = 0; i < 3; i++) {
    drawTechGlyphs(ctx, rng, 20, 150 + i * 94, w - 40, 44, accent, 2);
  }
  // crown glow band
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 0, w, 6);
  ctx.fillRect(0, h - 6, w, 6);
  ctx.globalAlpha = 1;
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
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b15');
  bg.addColorStop(0.5, '#0c1226');
  bg.addColorStop(1, '#05070f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // circuit hatch
  ctx.strokeStyle = 'rgba(120,160,220,0.09)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  // double neon border with glow
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.shadowColor = accent2;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = accent2;
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, w - 34, h - 34);
  ctx.restore();
  // corner notches
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 26, 6);
  ctx.fillRect(w - 26, h - 6, 26, 6);
  ctx.fillStyle = accent2;
  ctx.fillRect(w - 26, 0, 26, 6);
  ctx.fillRect(0, h - 6, 26, 6);
  // top icon cluster
  ctx.fillStyle = accent;
  ctx.fillRect(26, 32, w - 52, 4);
  ctx.fillRect(26, 42, w - 52, 2);
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(w / 2, 50);
  ctx.lineTo(w / 2 + 18, 68);
  ctx.lineTo(w / 2, 86);
  ctx.lineTo(w / 2 - 18, 68);
  ctx.closePath();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = accent2;
  ctx.fillRect(w / 2 - 4, 62, 8, 12);
  ctx.restore();
  // stacked letters
  const chars = [...label.toUpperCase()].filter((ch) => ch !== ' ').slice(0, 7);
  const rows = Math.max(chars.length, 1);
  const top = 102;
  const bottom = h - 96;
  const step = (bottom - top) / rows;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.min(62, Math.max(26, Math.floor(step * 0.82)))}px Arial, Helvetica, sans-serif`;
  for (let i = 0; i < chars.length; i++) {
    const y = top + step * (i + 0.5);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(160,200,255,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(28, top + step * i);
      ctx.lineTo(w - 28, top + step * i);
      ctx.stroke();
    }
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#f4fbff';
    ctx.fillText(chars[i], w / 2, y);
    if (i % 2 === 0) {
      ctx.shadowBlur = 6;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = accent2;
      ctx.fillText(chars[i], w / 2 + 3, y + 2);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  // bottom divider glyph strip
  ctx.fillStyle = accent2;
  ctx.fillRect(24, h - 88, w - 48, 3);
  drawTechGlyphs(ctx, rng, 26, h - 80, w - 52, 26, accent, 3);
  ctx.fillStyle = accent;
  ctx.fillRect(24, h - 48, w - 48, 3);
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.4);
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
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#101a30');
  bg.addColorStop(1, '#06080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // top + bottom neon rails
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = accent;
  ctx.fillRect(0, 4, w, 6);
  ctx.fillRect(0, h - 10, w, 6);
  ctx.shadowColor = accent2;
  ctx.fillStyle = accent2;
  ctx.fillRect(0, 14, w, 2);
  ctx.fillRect(0, h - 16, w, 2);
  ctx.restore();
  // running chevron / marquee arrows
  ctx.save();
  ctx.shadowBlur = 10;
  const period = 64;
  for (let x = -period; x < w + period; x += period) {
    const col = ((x / period) & 1) === 0 ? accent : accent2;
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.lineWidth = 9;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x + 10, 28);
    ctx.lineTo(x + 34, 48);
    ctx.lineTo(x + 10, 68);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, 28);
    ctx.lineTo(x + 14, 48);
    ctx.lineTo(x - 10, 68);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.fillRect(x + 44, 40, 14, 16);
  }
  ctx.restore();
  // small alternating ticks
  ctx.fillStyle = 'rgba(190,225,255,0.6)';
  for (let x = 0; x < w; x += 16) ctx.fillRect(x, 22, 7, 3);
  // scanlines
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
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0a101c');
  bg.addColorStop(1, '#05070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // fascia sign band
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(10, 8, w - 20, 58);
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 10, w - 24, 54);
  ctx.fillStyle = '#f2fbff';
  ctx.font = 'bold 36px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, 39);
  ctx.restore();
  // glowing interior glazing
  const gx = 20;
  const gy = 80;
  const gw = w - 40;
  const gh = h - gy - 18;
  const glass = ctx.createLinearGradient(0, gy, 0, gy + gh);
  glass.addColorStop(0, accent2);
  glass.addColorStop(0.42, '#6b4a30');
  glass.addColorStop(0.75, '#2a2130');
  glass.addColorStop(1, '#12131c');
  ctx.save();
  ctx.shadowColor = accent2;
  ctx.shadowBlur = 18;
  ctx.fillStyle = glass;
  ctx.fillRect(gx, gy, gw, gh);
  ctx.restore();
  // interior silhouettes: shelves, counter, hanging lamps
  ctx.fillStyle = 'rgba(8,10,18,0.72)';
  for (let i = 0; i < 5; i++) {
    const x = gx + 18 + i * (gw / 5);
    const hh = 22 + rng() * 28;
    ctx.fillRect(x, gy + gh - hh, 42, hh);
  }
  ctx.fillRect(gx, gy + gh - 18, gw, 18);
  ctx.fillStyle = 'rgba(255,244,210,0.85)';
  for (let i = 0; i < 4; i++) {
    const x = gx + 50 + i * ((gw - 80) / 3);
    ctx.beginPath();
    ctx.arc(x, gy + 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // mullions + door
  ctx.fillStyle = '#060a12';
  for (let i = 1; i < 4; i++) ctx.fillRect(gx + (gw * i) / 4 - 4, gy, 8, gh);
  ctx.fillRect(gx, gy, gw, 7);
  ctx.fillStyle = 'rgba(180,220,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(gx + 30, gy + 8);
  ctx.lineTo(gx + 100, gy + 8);
  ctx.lineTo(gx + 40, gy + gh);
  ctx.lineTo(gx - 30, gy + gh);
  ctx.closePath();
  ctx.fill();
  // neon window frame
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.restore();
  // accent corner blocks + glyph strip
  ctx.fillStyle = accent2;
  ctx.fillRect(12, h - 14, 22, 4);
  ctx.fillRect(w - 34, h - 14, 22, 4);
  drawTechGlyphs(ctx, rng, 24, 68, w - 48, 14, accent, 9);
  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y + 2, w, 1.2);
  return finishTexture(canvas);
}
