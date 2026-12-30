// Regression + visual-quality test for the procedural textures lane.
// Run after `npm run build`:  node tests/feature_textures.test.mjs
//
// Part 1 bundles src/textures.js in-memory and checks every exported generator
// (dimensions, texture flags, pixel-level detail, determinism, seamless water /
// hazard band, cracked-vs-base deltas) and renders raw showcase sheets.
// Part 2 boots the real game, verifies zero errors, boot time, FPS and renderer
// budgets, and captures 1440x900 review screenshots.
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_URL = new URL('../index.html', import.meta.url).href;
const SHOT_DIR = process.env.TEXTURE_SHOT_DIR || '/tmp/bp_lane_textures_shots';
mkdirSync(SHOT_DIR, { recursive: true });

let passed = 0;
let failed = 0;
const failures = [];
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? `  [${detail}]` : ''}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? `  [${detail}]` : ''}`);
  }
}
const num = (v, d = 2) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);

const EXPECTED_EXPORTS = [
  'createBladeSignTexture', 'createBlockTextures', 'createGlowTexture', 'createGroundTexture',
  'createHazardBandTexture', 'createHazardSignTexture', 'createHazardZoneTexture',
  'createHoloBillboardTexture', 'createHoloTowerTexture', 'createMarqueeBandTexture',
  'createNeonSignTexture', 'createRampTexture', 'createShopfrontTexture', 'createSpawnStripTexture',
  'createWaterTexture', 'createWindowTextures', 'createZoneDecalTexture', 'mulberry32',
];

const EXPECTED_DIMS = {
  ground: [1024, 1024],
  water: [512, 512],
  ramp: [512, 1024],
  hazardBand: [512, 128],
  zone: [1024, 1024],
  strip: [512, 96],
  glow: [256, 256],
  neon: [512, 176],
  holo: [256, 384],
  hazardSign: [512, 160],
  hazardZone: [512, 512],
  tower: [128, 512],
  blade: [160, 512],
  marquee: [512, 96],
  shop: [512, 256],
  window: [512, 512],
  block: [512, 512],
};
const TRANSPARENT_KEYS = new Set(['zone', 'hazardZone', 'glow']);
const REPEAT_KEYS = new Set(['ground', 'water', 'hazardBand']);

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

try {
  // ---------------------------------------------------------------- Part 1
  const bundle = await build({
    entryPoints: [path.join(ROOT, 'src', 'textures.js')],
    bundle: true,
    format: 'iife',
    globalName: 'BT',
    target: 'es2020',
    write: false,
    logLevel: 'silent',
  });
  const bundleCode = bundle.outputFiles[0].text;

  const harness = await browser.newPage({ viewport: { width: 1600, height: 1160 } });
  const harnessErrors = [];
  harness.on('pageerror', (e) => harnessErrors.push(String(e.message || e)));
  await harness.setContent('<!DOCTYPE html><html><body style="margin:0;background:#0c0e13"></body></html>');
  await harness.addScriptTag({ content: bundleCode });

  const report = await harness.evaluate(({ expectedExports, transparentKeys, repeatKeys }) => {
    const keys = Object.keys(BT).sort();
    const gen = (name, args = []) => {
      const t0 = performance.now();
      const out = BT[name](...args);
      return { out, ms: performance.now() - t0 };
    };

    const timings = {};
    const blocksRes = gen('createBlockTextures');
    timings.createBlockTextures = blocksRes.ms;
    const blocks = blocksRes.out;

    const envCalls = [
      ['createGroundTexture', []], ['createWaterTexture', []], ['createRampTexture', []],
      ['createHazardBandTexture', []], ['createZoneDecalTexture', []], ['createSpawnStripTexture', []],
      ['createGlowTexture', []],
    ];
    const env = {};
    for (const [name, args] of envCalls) {
      const r = gen(name, args);
      env[name] = r.out;
      timings[name] = r.ms;
    }

    const winRes = gen('createWindowTextures');
    timings.createWindowTextures = winRes.ms;
    const windows = winRes.out;

    const signCalls = [
      ['neon', 'createNeonSignTexture', ['SYNTH RAMEN', '#ff4fd8', 'OPEN ALL NIGHT // 24H']],
      ['holo', 'createHoloBillboardTexture', [1]],
      ['hazardSign', 'createHazardSignTexture', ['CRYO FLOOR', '#ffcf3f', 'DANGER // AREA']],
      ['hazardZone', 'createHazardZoneTexture', []],
      ['tower', 'createHoloTowerTexture', ['#35e6ff']],
      ['blade', 'createBladeSignTexture', ['RAMEN', '#ff4fd8', '#35e6ff', 0]],
      ['marquee', 'createMarqueeBandTexture', ['#35e6ff', '#ff4fd8', 0]],
      ['shop', 'createShopfrontTexture', ['QUAY MART', '#35e6ff', '#ffb24a', 0]],
    ];
    const signs = {};
    for (const [key, name, args] of signCalls) {
      const r = gen(name, args);
      signs[key] = r.out;
      timings[name] = (timings[name] || 0) + r.ms;
    }

    const entries = [];
    const push = (key, texture, kind) => entries.push({ key, kind, texture });
    for (const type of ['concrete', 'brick', 'wood', 'metal', 'steel', 'glass']) {
      push(`block:${type}:base`, blocks[type].base, 'block');
      push(`block:${type}:cracked`, blocks[type].cracked, 'block');
    }
    const envMap = {
      ground: env.createGroundTexture,
      water: env.createWaterTexture,
      ramp: env.createRampTexture,
      hazardBand: env.createHazardBandTexture,
      zone: env.createZoneDecalTexture,
      strip: env.createSpawnStripTexture,
      glow: env.createGlowTexture,
    };
    for (const [k, tex] of Object.entries(envMap)) push(k, tex, 'env');
    windows.forEach((tex, i) => push(`window${i}`, tex, 'window'));
    for (const [k, tex] of Object.entries(signs)) push(k, tex, k === 'hazardZone' || k === 'hazardSign' || k === 'neon' ? 'sign' : 'sign');

    // --- helpers -----------------------------------------------------------
    const hashCanvas = (canvas) => {
      const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let h = 2166136261;
      const step = Math.max(4, Math.floor(d.length / 14000) * 4);
      for (let i = 0; i < d.length; i += step) {
        h ^= d[i];
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0).toString(16);
    };
    const pixelDiff = (a, b, w, h) => {
      const da = a.getContext('2d').getImageData(0, 0, w, h).data;
      const db = b.getContext('2d').getImageData(0, 0, w, h).data;
      let sum = 0;
      let changed = 0;
      let n = 0;
      for (let i = 0; i < da.length; i += 4 * 7) {
        const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        sum += d / 3;
        if (d / 3 > 16) changed++;
        n++;
      }
      return { meanAbs: +(sum / n).toFixed(2), changedFrac: +(changed / n).toFixed(3) };
    };
    const statsFor = (canvas) => {
      const W = canvas.width;
      const H = canvas.height;
      const d = canvas.getContext('2d').getImageData(0, 0, W, H).data;
      const step = Math.max(1, Math.floor(Math.sqrt((W * H) / 16000)));
      let n = 0;
      let opaqueN = 0;
      let lumSum = 0;
      let lumSq = 0;
      let minL = 255;
      let maxL = 0;
      let aSum = 0;
      let aSq = 0;
      let minA = 1;
      let maxA = 0;
      const colors = new Set();
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const i = (y * W + x) * 4;
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const a = d[i + 3] / 255;
          n++;
          aSum += a;
          aSq += a * a;
          if (a < minA) minA = a;
          if (a > maxA) maxA = a;
          if (a > 0.02) {
            const l = r * 0.299 + g * 0.587 + b * 0.114;
            opaqueN++;
            lumSum += l;
            lumSq += l * l;
            if (l < minL) minL = l;
            if (l > maxL) maxL = l;
            // Include a 5-bit alpha bucket so white-on-transparent decals
            // (whose RGB is monochrome by design) register their mask detail.
            colors.add(((r >> 4) << 13) | ((g >> 4) << 9) | ((b >> 4) << 5) | (d[i + 3] >> 3));
          }
        }
      }
      const lumMean = opaqueN ? lumSum / opaqueN : 0;
      const lumSd = opaqueN ? Math.sqrt(Math.max(0, lumSq / opaqueN - lumMean * lumMean)) : 0;
      const aMean = aSum / n;
      const aSd = Math.sqrt(Math.max(0, aSq / n - aMean * aMean));
      return {
        w: W, h: H,
        coverage: +(opaqueN / n).toFixed(3),
        lumMean: +lumMean.toFixed(1),
        lumSd: +Math.max(lumSd, aSd * 255).toFixed(1),
        lumRange: +(maxL - minL).toFixed(1),
        alphaRange: +((maxA - minA) * 255).toFixed(1),
        colors: colors.size,
      };
    };
    const seamMetric = (canvas) => {
      const W = canvas.width;
      const H = canvas.height;
      const d = canvas.getContext('2d').getImageData(0, 0, W, H).data;
      const lum = (x, y) => {
        const i = (y * W + x) * 4;
        return (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) * (d[i + 3] / 255);
      };
      const avg = (fn, count) => {
        let s = 0;
        for (let k = 0; k < count; k++) s += fn(k);
        return s / count;
      };
      const wrapX = avg((y) => Math.abs(lum(W - 1, y) - lum(0, y)), H);
      const nearX = avg((y) => (Math.abs(lum(W - 2, y) - lum(W - 1, y)) + Math.abs(lum(0, y) - lum(1, y))) / 2, H);
      const wrapY = avg((x) => Math.abs(lum(x, H - 1) - lum(x, 0)), W);
      const nearY = avg((x) => (Math.abs(lum(x, H - 2) - lum(x, H - 1)) + Math.abs(lum(x, 0) - lum(x, 1))) / 2, W);
      return {
        wrapX: +wrapX.toFixed(2), nearX: +nearX.toFixed(2), ratioX: +(wrapX / (nearX + 0.02)).toFixed(2),
        wrapY: +wrapY.toFixed(2), nearY: +nearY.toFixed(2), ratioY: +(wrapY / (nearY + 0.02)).toFixed(2),
      };
    };

    // --- invariants + pixel stats -----------------------------------------
    const results = entries.map(({ key, kind, texture }) => {
      const t = texture;
      const img = t.image;
      const st = statsFor(img);
      // Expected dimensions by kind/key.
      let dims;
      if (kind === 'block') dims = [512, 512];
      else if (kind === 'window') dims = [512, 512];
      else {
        const baseKey = key;
        dims = {
          ground: [1024, 1024], water: [512, 512], ramp: [512, 1024], hazardBand: [512, 128],
          zone: [1024, 1024], strip: [512, 96], glow: [256, 256], neon: [512, 176],
          holo: [256, 384], hazardSign: [512, 160], hazardZone: [512, 512],
          tower: [128, 512], blade: [160, 512], marquee: [512, 96], shop: [512, 256],
        }[baseKey];
      }
      return {
        key, kind,
        isCanvasTexture: !!t.isCanvasTexture,
        imageIsCanvas: typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement,
        dims: [img.width, img.height],
        expectDims: dims,
        colorSpace: t.colorSpace,
        anisotropy: t.anisotropy,
        wrapS: t.wrapS,
        wrapT: t.wrapT,
        repeat: [t.repeat.x, t.repeat.y],
        stats: st,
        hash: hashCanvas(img),
      };
    });

    // cracked vs base deltas
    const crackedDiffs = {};
    for (const type of ['concrete', 'brick', 'wood', 'metal', 'steel', 'glass']) {
      crackedDiffs[type] = pixelDiff(blocks[type].base.image, blocks[type].cracked.image, 512, 512);
    }

    // determinism + variant diversity
    const det = {
      ground: [hashCanvas(env.createGroundTexture.image), hashCanvas(BT.createGroundTexture().image)],
      neon: [hashCanvas(signs.neon.image), hashCanvas(BT.createNeonSignTexture('SYNTH RAMEN', '#ff4fd8', 'OPEN ALL NIGHT // 24H').image)],
      blockConcrete: [hashCanvas(blocks.concrete.base.image), hashCanvas(BT.createBlockTextures().concrete.base.image)],
      window1: [hashCanvas(windows[1].image), hashCanvas(BT.createWindowTextures()[1].image)],
    };
    const variants = {
      neonOther: hashCanvas(BT.createNeonSignTexture('NEO DOCKS', '#35e6ff', 'HARBOR DISTRICT // PIER 09').image),
      holoOther: hashCanvas(BT.createHoloBillboardTexture(0).image),
      bladeOther: hashCanvas(BT.createBladeSignTexture('DOCK 9', '#35e6ff', '#ff4fd8', 1).image),
      windowHashes: windows.map((t) => hashCanvas(t.image)),
    };

    // seamless checks
    const seams = {
      water: seamMetric(env.createWaterTexture.image),
      hazardBand: seamMetric(env.createHazardBandTexture.image),
      groundInfo: seamMetric(env.createGroundTexture.image),
    };

    const totalGenMs = Object.values(timings).reduce((a, b) => a + b, 0);

    // stash for showcase rendering
    window.__TEXALL__ = {
      blocks, env, windows, signs,
      extra: {
        holo0: BT.createHoloBillboardTexture(0),
        holo4: BT.createHoloBillboardTexture(4),
        blade1: BT.createBladeSignTexture('DOCK 9', '#35e6ff', '#ff4fd8', 1),
        blade2: BT.createBladeSignTexture('FORGE', '#ff9a2e', '#ffd23f', 2),
        tower2: BT.createHoloTowerTexture('#ff4fd8'),
        tower3: BT.createHoloTowerTexture('#ffb24a'),
        neon2: BT.createNeonSignTexture('NEO DOCKS', '#35e6ff', 'HARBOR DISTRICT // PIER 09'),
        shop2: BT.createShopfrontTexture('FORGE BAR', '#ff9a2e', '#ffd23f', 1),
        marquee2: BT.createMarqueeBandTexture('#ffb24a', '#3ff0d8', 1),
      },
    };

    return {
      keys,
      expectedExports,
      transparentKeys,
      repeatKeys,
      timings,
      totalGenMs: +totalGenMs.toFixed(1),
      results,
      crackedDiffs,
      det,
      variants,
      seams,
    };
  }, { expectedExports: EXPECTED_EXPORTS, transparentKeys: [...TRANSPARENT_KEYS], repeatKeys: [...REPEAT_KEYS] });

  const allResults = report.results;
  const byKey = Object.fromEntries(allResults.map((r) => [r.key, r]));

  // --- exports / API shape --------------------------------------------------
  const missingExports = EXPECTED_EXPORTS.filter((k) => !report.keys.includes(k));
  check('textures module exports all expected functions', missingExports.length === 0 && report.keys.length === EXPECTED_EXPORTS.length,
    `exports=${report.keys.length} missing=[${missingExports.join(',')}]`);
  check('harness ran without page errors', harnessErrors.length === 0, harnessErrors.join(' | '));

  // --- texture invariants ---------------------------------------------------
  const notCanvasTex = allResults.filter((r) => !r.isCanvasTexture || !r.imageIsCanvas).map((r) => r.key);
  check('all generators return CanvasTexture backed by HTMLCanvasElement', notCanvasTex.length === 0, notCanvasTex.join(',') || `${allResults.length} textures`);
  const badColorSpace = allResults.filter((r) => r.colorSpace !== 'srgb').map((r) => `${r.key}:${r.colorSpace}`);
  check('all textures preserve sRGB colorSpace', badColorSpace.length === 0, badColorSpace.join(',') || 'srgb');
  const badAniso = allResults.filter((r) => r.anisotropy !== 4).map((r) => `${r.key}:${r.anisotropy}`);
  check('all textures preserve anisotropy=4', badAniso.length === 0, badAniso.join(',') || '4');
  const wrapBad = allResults.filter((r) => {
    if (REPEAT_KEYS.has(r.key)) return !(r.wrapS === 1000 && (r.key === 'hazardBand' ? r.wrapT === 1001 : r.wrapT === 1000));
    return r.wrapS !== 1001;
  }).map((r) => `${r.key}:${r.wrapS}/${r.wrapT}`);
  check('wrap modes preserved (ground/water repeat both, hazard band repeat X)', wrapBad.length === 0, wrapBad.join(',') || 'ok');
  const bandRepeat = byKey.hazardBand.repeat.join(',');
  check('hazard band repeat.set(2,1) preserved', bandRepeat === '2,1', bandRepeat);

  const dimBad = allResults.filter((r) => !r.expectDims || r.dims[0] !== r.expectDims[0] || r.dims[1] !== r.expectDims[1])
    .map((r) => `${r.key}:${r.dims.join('x')}!=${(r.expectDims || []).join('x')}`);
  check('all textures have expected dimensions', dimBad.length === 0, dimBad.join(',') || `${allResults.length} checked`);
  console.log(`INFO  dimensions: ${allResults.filter((r) => r.kind !== 'block' && r.kind !== 'window').map((r) => `${r.key}=${r.dims.join('x')}`).join(' ')}`);
  console.log(`INFO  block/window dims: block=${byKey['block:concrete:base'].dims.join('x')} windows=${byKey.window0.dims.join('x')} (x4)`);
  console.log(`INFO  cracked blocks differ: ${Object.entries(report.crackedDiffs).map(([k, v]) => `${k}:${v.meanAbs}/${v.changedFrac}`).join(' ')}`);

  // --- pixel detail / variance --------------------------------------------
  const flat = allResults.filter((r) => !(r.stats.lumSd >= 8));
  check('all textures have non-trivial luminance/alpha variance (sd >= 8)', flat.length === 0,
    flat.map((r) => `${r.key}:${r.stats.lumSd}`).join(',') || `min sd=${num(Math.min(...allResults.map((r) => r.stats.lumSd)), 1)}`);
  const lowColors = allResults.filter((r) => r.stats.colors < 16);
  check('all textures have rich pixel palette (>=16 quantized colors)', lowColors.length === 0,
    lowColors.map((r) => `${r.key}:${r.stats.colors}`).join(',') || `min colors=${Math.min(...allResults.map((r) => r.stats.colors))}`);
  const lowRange = allResults.filter((r) => Math.max(r.stats.lumRange, r.stats.alphaRange) < 60);
  check('all textures have real contrast (luma/alpha range >= 60)', lowRange.length === 0,
    lowRange.map((r) => `${r.key}:${r.stats.lumRange}/${r.stats.alphaRange}`).join(',') || 'ok');
  const opaqueBad = allResults.filter((r) => !TRANSPARENT_KEYS.has(r.key) && r.stats.coverage < 0.97).map((r) => `${r.key}:${r.stats.coverage}`);
  check('opaque textures fill their canvas', opaqueBad.length === 0, opaqueBad.join(',') || 'ok');
  const transparentBad = allResults.filter((r) => TRANSPARENT_KEYS.has(r.key) && !(r.stats.coverage > 0.05 && r.stats.coverage < 0.95))
    .map((r) => `${r.key}:${r.stats.coverage}`);
  check('transparent decals/glow keep partial alpha coverage', transparentBad.length === 0,
    transparentBad.join(',') || allResults.filter((r) => TRANSPARENT_KEYS.has(r.key)).map((r) => `${r.key}:${r.stats.coverage}`).join(' '));

  const crackedBad = Object.entries(report.crackedDiffs).filter(([, d]) => !(d.meanAbs >= 3 && d.changedFrac >= 0.02));
  check('cracked block textures clearly differ from bases', crackedBad.length === 0,
    crackedBad.map(([k, d]) => `${k}:${d.meanAbs}/${d.changedFrac}`).join(',') || 'all 6 archetypes');

  // --- determinism / variety ------------------------------------------------
  const detGround = report.det.ground[0] === report.det.ground[1];
  const detNeon = report.det.neon[0] === report.det.neon[1];
  const detBlock = report.det.blockConcrete[0] === report.det.blockConcrete[1];
  const detWin = report.det.window1[0] === report.det.window1[1];
  check('generators are deterministic across calls (ground/neon/blocks/windows)', detGround && detNeon && detBlock && detWin,
    `ground=${detGround} neon=${detNeon} block=${detBlock} window=${detWin}`);
  const neonVaried = report.variants.neonOther !== report.det.neon[0];
  const holoVaried = report.variants.holoOther !== byKey.holo.hash;
  const bladeVaried = report.variants.bladeOther !== byKey.blade.hash;
  const winDistinct = new Set(report.variants.windowHashes).size === 4;
  check('seeded arguments produce varied textures (neon/holo/blade/window variants)', neonVaried && holoVaried && bladeVaried && winDistinct,
    `neon=${neonVaried} holo=${holoVaried} blade=${bladeVaried} windows=${new Set(report.variants.windowHashes).size}/4`);

  // --- seamless checks ------------------------------------------------------
  const wSeam = report.seams.water;
  check('water texture stays seamless under RepeatWrapping', wSeam.ratioX <= 2.5 && wSeam.ratioY <= 2.5,
    `ratioX=${wSeam.ratioX} ratioY=${wSeam.ratioY}`);
  const bSeam = report.seams.hazardBand;
  check('hazard band tiles seamlessly along X', bSeam.ratioX <= 2.5, `ratioX=${bSeam.ratioX}`);
  console.log(`INFO  seam metric ground (tile has intentional expansion joints): ratioX=${report.seams.groundInfo.ratioX} ratioY=${report.seams.groundInfo.ratioY}`);

  // --- timing ---------------------------------------------------------------
  console.log(`INFO  generator timings (ms): ${Object.entries(report.timings).map(([k, v]) => `${k}=${num(v, 1)}`).join(' ')}`);
  check('texture generation total is reasonable (<1500ms for one of each)', report.totalGenMs < 1500, `${report.totalGenMs}ms`);
  check('blocks generation < 600ms', report.timings.createBlockTextures < 600, `${num(report.timings.createBlockTextures, 1)}ms`);
  check('ground generation < 300ms', report.timings.createGroundTexture < 300, `${num(report.timings.createGroundTexture, 1)}ms`);

  // --- showcase sheets ------------------------------------------------------
  async function renderSheet(kind, width, height) {
    await harness.evaluate(({ kind, width, height }) => {
      let sheet = document.getElementById('sheet');
      if (!sheet) {
        sheet = document.createElement('canvas');
        sheet.id = 'sheet';
        sheet.style.display = 'block';
        sheet.style.margin = '0';
        document.body.style.margin = '0';
        document.body.appendChild(sheet);
      }
      sheet.width = width;
      sheet.height = height;
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#0c0e13';
      ctx.fillRect(0, 0, width, height);
      const A = window.__TEXALL__;
      const panel = (tex, x, y, w, h, label, backdrop) => {
        if (backdrop) {
          ctx.fillStyle = backdrop;
          ctx.fillRect(x, y, w, h);
        }
        ctx.drawImage(tex.image, x, y, w, h);
        ctx.fillStyle = 'rgba(4,6,10,0.78)';
        ctx.fillRect(x, y, Math.min(w, 150), 15);
        ctx.fillStyle = '#e8f0fa';
        ctx.font = '11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 4, y + 8);
      };
      if (kind === 'blocks') {
        const types = ['concrete', 'brick', 'wood', 'metal', 'steel', 'glass'];
        types.forEach((type, i) => {
          const x = 6 + i * 254;
          panel(A.blocks[type].base, x, 22, 250, 250, `${type} base 512`);
          panel(A.blocks[type].cracked, x, 292, 250, 250, `${type} cracked 512`);
        });
      } else if (kind === 'env') {
        panel(A.env.createGroundTexture, 10, 24, 500, 500, 'ground 1024 (asphalt: aggregate/cracks/tar/oil/paint/puddles)');
        panel(A.env.createWaterTexture, 520, 24, 400, 400, 'water 512 (caustics/ripples/foam)');
        panel(A.env.createRampTexture, 930, 24, 200, 400, 'ramp 512x1024');
        for (let i = 0; i < 4; i++) {
          const x = 1140 + (i % 2) * 195;
          const y = 24 + Math.floor(i / 2) * 205;
          panel(A.windows[i], x, y, 190, 190, `windows v${i} 512`);
        }
        panel(A.env.createZoneDecalTexture, 10, 548, 220, 220, 'zone decal 1024', '#2a2e38');
        panel(A.signs.hazardZone, 240, 548, 200, 200, 'hazard zone 512', '#2a2e38');
        panel(A.env.createGlowTexture, 240, 770, 110, 110, 'glow 256', '#0c0e13');
        panel(A.env.createHazardBandTexture, 450, 548, 512, 128, 'hazard band 512x128');
        panel(A.env.createSpawnStripTexture, 450, 690, 512, 96, 'spawn strip 512x96', '#2a2e38');
        panel(A.signs.hazardSign, 450, 800, 512, 160, 'hazard sign 512x160');
        panel(A.signs.marquee, 450, 974, 512, 96, 'marquee band 512x96');
        panel(A.signs.shop, 980, 548, 512, 256, 'shopfront 512x256');
        panel(A.signs.neon, 980, 820, 512, 176, 'neon sign 512x176');
      } else {
        panel(A.extra.holo0, 14, 24, 256, 384, 'holo billboard v0');
        panel(A.extra.holo4, 280, 24, 256, 384, 'holo billboard v4');
        panel(A.signs.holo, 546, 24, 256, 384, 'holo billboard v1');
        panel(A.extra.blade1, 818, 24, 160, 512, 'blade DOCK 9');
        panel(A.extra.blade2, 986, 24, 160, 512, 'blade FORGE');
        panel(A.extra.tower2, 1156, 24, 128, 512, 'tower pink');
        panel(A.extra.tower3, 1292, 24, 128, 512, 'tower amber');
        panel(A.signs.neon, 14, 560, 512, 176, 'neon SYNTH RAMEN');
        panel(A.extra.neon2, 14, 746, 512, 176, 'neon NEO DOCKS');
        panel(A.signs.shop, 542, 560, 512, 256, 'shopfront QUAY MART');
        panel(A.extra.shop2, 542, 826, 512, 256, 'shopfront FORGE BAR');
        panel(A.signs.hazardSign, 1070, 560, 512, 160, 'hazard sign');
        panel(A.extra.marquee2, 1070, 730, 512, 96, 'marquee band v1');
      }
    }, { kind, width, height });
    const file = path.join(SHOT_DIR, `texture_showcase_${kind}.png`);
    await harness.screenshot({ path: file, clip: { x: 0, y: 0, width, height } });
    return file;
  }
  const sheetFiles = [];
  sheetFiles.push(await renderSheet('blocks', 1540, 560));
  sheetFiles.push(await renderSheet('env', 1540, 1100));
  sheetFiles.push(await renderSheet('signs', 1540, 1130));
  const sheetSizes = sheetFiles.map((f) => statSync(f).size);
  check('showcase sheets rendered to PNG files', sheetSizes.every((sz) => sz > 30000), sheetFiles.map((f, i) => `${path.basename(f)}=${Math.round(sheetSizes[i] / 1024)}KB`).join(' '));
  await harness.close();

  // ---------------------------------------------------------------- Part 2
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });

  const bootT0 = Date.now();
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
  const bootMs = Date.now() - bootT0;
  check('game boots to bootReady with zero console/page errors', pageErrors.length === 0 && consoleErrors.length === 0,
    `boot=${bootMs}ms errors=${pageErrors.length + consoleErrors.length}`);
  check('boot duration reasonable (<6000ms)', bootMs < 6000, `${bootMs}ms`);

  const started = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    return true;
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await page.waitForTimeout(450);

  const runtime = await page.evaluate(async () => {
    const g = window.__BREAKPOINT__.game;
    const r = g.renderer;
    const info = {
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      textures: r.info.memory.textures,
      geometries: r.info.memory.geometries,
      state: window.__BREAKPOINT__.state().state,
    };
    const fps = await new Promise((resolve) => {
      const dts = [];
      let last = performance.now();
      const t0 = last;
      function step(t) {
        dts.push(t - last);
        last = t;
        if (t - t0 < 1600) requestAnimationFrame(step);
        else {
          const sorted = [...dts].sort((a, b) => a - b);
          const sum = dts.reduce((a, b) => a + b, 0);
          resolve({
            frames: dts.length,
            fps: +(dts.length / ((t - t0) / 1000)).toFixed(1),
            avgMs: +(sum / dts.length).toFixed(1),
            p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1),
          });
        }
      }
      requestAnimationFrame(step);
    });
    return { info, fps };
  });

  check('game enters playing state', started && runtime.info.state === 'playing', runtime.info.state);
  check('FPS sanity holds during gameplay (>=30 fps average)', runtime.fps.fps >= 30, JSON.stringify(runtime.fps));
  check('renderer budgets safe (textures<400, calls<10000, tris<2M, geometries<3000)',
    runtime.info.textures < 400 && runtime.info.calls < 10000 && runtime.info.triangles < 2000000 && runtime.info.geometries < 3000,
    JSON.stringify(runtime.info));

  const gameShots = [];
  async function gameShot(name) {
    const file = path.join(SHOT_DIR, name);
    await page.screenshot({ path: file });
    gameShots.push(file);
    return file;
  }
  await gameShot('game_street_start_1440.png');
  await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-13, 20, 1.2, 0.2));
  await page.waitForTimeout(650);
  await gameShot('game_facade_skyline_1440.png');
  await page.evaluate(() => window.__BREAKPOINT__.setPlayer(14, 8, -1.45, 0.2));
  await page.waitForTimeout(650);
  await gameShot('game_block_closeup_1440.png');
  await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-4, 40, 0.1, 0.03));
  await page.waitForTimeout(650);
  await gameShot('game_street_blocks_1440.png');

  const shotSizes = gameShots.map((f) => statSync(f).size);
  check('1440x900 game review screenshots captured', shotSizes.every((sz) => sz > 20000), gameShots.map((f, i) => `${path.basename(f)}=${Math.round(shotSizes[i] / 1024)}KB`).join(' '));
  check('full-game run produced zero console/page errors', pageErrors.length === 0 && consoleErrors.length === 0,
    [...pageErrors, ...consoleErrors].slice(0, 4).join(' | ') || 'clean');
  await page.close();

  console.log(`INFO  screenshots: ${SHOT_DIR}`);
  console.log(`INFO  showcase: ${sheetFiles.map((f) => path.basename(f)).join(', ')}`);
  console.log(`INFO  game shots: ${gameShots.map((f) => path.basename(f)).join(', ')}`);
} finally {
  await browser.close();
}

console.log(`\nRESULT  passed=${passed} failed=${failed}${failed ? ` (${failures.join('; ')})` : ''}`);
process.exit(failed ? 1 : 0);
