// Lane — realistic Harbor Row rain (multi-layer streaks, splash impacts, mist,
// wet sheen, storm/wind gusts, sheet lightning) + district isolation.
// Run after `npm run build`:  node tests/feature_rain.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = '/tmp/bp_rain_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const CHUNK_LEN = 139.2;
const BOUNDARY_Z = -CHUNK_LEN / 2;

let failed = 0;
let passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? '  [' + detail + ']' : ''}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? '  [' + detail + ']' : ''}`);
  }
};

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
await page.waitForTimeout(400);

// ---- menu/boot: Harbor rain objects + budgets + shaders ---------------------
const menuInfo = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  const r = w.rainFx;
  const snap = w.getAmbienceSnapshot();
  if (!r) return { missing: true };
  const geo = r.streaks.geometry;
  const keys = (m) => Object.keys(m.uniforms || {});
  let inScene = r.group;
  while (inScene.parent) inScene = inScene.parent;
  const ch = r.group.children;
  return {
    groupInScene: inScene === bp.game.scene,
    groupVisible: r.group.visible,
    children: ch.map((c) => ({ name: c.name, type: c.type, visible: c.visible })),
    counts: {
      streaks: geo.attributes.aBase ? geo.attributes.aBase.count : 0,
      instanceCount: geo.instanceCount,
      splashes: r.ripples.geometry.instanceCount,
      spray: r.spray.geometry.attributes.position.count,
      veil: r.veil.geometry.attributes.position.count,
    },
    instanced: !!geo.isInstancedBufferGeometry && !!r.ripples.geometry.isInstancedBufferGeometry,
    attrs: ['aBase', 'aSeed', 'aLayer'].every((k) => !!geo.attributes[k]) && ['iPos', 'iData'].every((k) => !!r.ripples.geometry.attributes[k]),
    streakUniforms: keys(r.streaks.material),
    rippleUniforms: keys(r.ripples.material),
    sprayUniforms: keys(r.spray.material),
    veilUniforms: keys(r.veil.material),
    boltUniforms: keys(r.lightning.material),
    vert: r.streaks.material.vertexShader,
    frag: r.streaks.material.fragmentShader,
    additive: r.streaks.material.blending === 2 && r.ripples.material.blending === 2,
    noDepthWrite: r.streaks.material.depthWrite === false && r.ripples.material.depthWrite === false,
    frustumCulled: r.streaks.frustumCulled === false && r.ripples.frustumCulled === false,
    rain: snap.rain,
    weather: snap.particles.weather,
    amb: snap,
  };
});
check('RainFX attached to scene with 5 pooled rain objects', menuInfo.groupInScene && menuInfo.children.length === 5 &&
  ['rain-streaks', 'rain-splashes', 'rain-spray', 'rain-mist', 'rain-lightning'].every((n, i) => menuInfo.children.some((c) => c.name === n)),
  menuInfo.children.map((c) => c.name).join(','));
check('streak layers bounded 600-1000 (near/mid/far) in one instanced draw',
  menuInfo.counts.streaks >= 600 && menuInfo.counts.streaks <= 1000 && menuInfo.counts.streaks === menuInfo.counts.instanceCount && menuInfo.instanced && menuInfo.attrs,
  `streaks=${menuInfo.counts.streaks} instanceCount=${menuInfo.counts.instanceCount}`);
const layers = menuInfo.rain.layers || [];
check('three streak layers with varied counts/length/thickness/speed',
  layers.length === 3 && layers.map((l) => l.name).join(',') === 'near,mid,far' &&
  layers[0].count < layers[1].count && layers[1].count < layers[2].count &&
  layers[0].widthPx > layers[1].widthPx && layers[1].widthPx > layers[2].widthPx &&
  layers[0].lenScale > layers[2].lenScale && layers[0].speedBase > layers[1].speedBase && layers[1].speedBase > layers[2].speedBase,
  layers.map((l) => `${l.name}:${l.count}/${l.widthPx}px/${l.lenScale}/${l.speedBase}`).join(' '));
check('splash ripple + spray pools bounded (40-100 splashes)',
  menuInfo.counts.splashes >= 40 && menuInfo.counts.splashes <= 100 &&
  menuInfo.counts.spray > 0 && menuInfo.counts.spray <= 80 &&
  menuInfo.rain.splashCount === menuInfo.counts.splashes && menuInfo.rain.splashActive >= 40,
  `splashes=${menuInfo.counts.splashes}/${menuInfo.rain.splashActive} active spray=${menuInfo.counts.spray}/${menuInfo.rain.sprayActive} veil=${menuInfo.counts.veil}`);
check('streak shader is a wind-driven elongated billboard quad, not point dots',
  menuInfo.vert.includes('uWind') && menuInfo.vert.includes('aBase') && menuInfo.vert.includes('aLayer') &&
  menuInfo.vert.includes('iData') === false && menuInfo.frag.includes('vQuad') && !menuInfo.frag.includes('gl_PointCoord'),
  `vert=${menuInfo.vert.length}B frag=${menuInfo.frag.length}B`);
check('rain materials are additive, depth-write off, frustum-culling off', menuInfo.additive && menuInfo.noDepthWrite && menuInfo.frustumCulled);
check('shader uniforms exposed for wind/time/anchor/opacity/storm/flash/resolution',
  ['uTime', 'uOpacity', 'uStorm', 'uFlash', 'uWind', 'uDrift', 'uAnchor', 'uResolution', 'uColorA', 'uColorB'].every((k) => menuInfo.streakUniforms.includes(k)) &&
  menuInfo.rippleUniforms.includes('uFlash') && menuInfo.sprayUniforms.includes('uViewScale') && menuInfo.veilUniforms.includes('uDrift') && menuInfo.boltUniforms.includes('uCenter'),
  menuInfo.streakUniforms.join(','));
check('menu/boot: Harbor rain is active at full weight (weather mode 0)',
  menuInfo.rain.active && menuInfo.rain.weight > 0.95 && menuInfo.rain.opacity > 0.7 && menuInfo.weather.mode === 0 && menuInfo.groupVisible,
  `weight=${menuInfo.rain.weight} opacity=${menuInfo.rain.opacity} mode=${menuInfo.weather.mode}`);
check('legacy Harbor weather points replaced (hidden) while snapshot opacity preserved',
  menuInfo.weather.visible === false && menuInfo.weather.opacity > 0.8, JSON.stringify(menuInfo.weather));

// ---- start run, freeze waves, hide HUD for clean visual captures -----------
await page.evaluate(() => window.__BREAKPOINT__.setDifficulty('medium'));
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(300);
await page.evaluate(() => {
  for (const sel of ['#hud', '#vignette', '#damage-vignette', '#low-health-fx', '#flash', '.overlay', '#death-screen', '#menu-screen', '#boss-panel']) {
    document.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
  }
  const g = window.__BREAKPOINT__.game;
  const en = g.enemies;
  window.__origSim = {
    _updateEncounters: g._updateEncounters,
    _updateExpansionSpawns: g._updateExpansionSpawns,
    _updateWeaponSupplies: g._updateWeaponSupplies,
  };
  en._ensureLiveSectionPressure = () => {};
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g._updateWeaponSupplies = () => {};
  for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
  en.pending.length = 0;
  en.spawnTimer = 99999;
});

// ---- Harbor screenshots: street, look up/side, splashes, 1440x900 ----------
await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-4, 60, -0.28, 0.04));
await page.waitForTimeout(1200);
const streetSnap = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
const streetIntegrity = await page.evaluate(() => window.__BREAKPOINT__.integrity().length);
await page.screenshot({ path: path.join(SHOT_DIR, '01_harbor_street_1280x800.png') });
check('Harbor street: rain active, 72 splashes pooled, world integrity 0',
  streetSnap.rain.active && streetSnap.rain.weight > 0.95 && streetSnap.rain.splashActive >= 60 && streetIntegrity === 0 &&
  streetSnap.rain.uniforms.resolution[0] === 1280 && streetSnap.rain.uniforms.resolution[1] === 800,
  `wind=${JSON.stringify(streetSnap.rain.wind)} slant=${streetSnap.rain.slantDeg}deg splash=${streetSnap.rain.splashActive} wet=${streetSnap.rain.wet} integrity=${streetIntegrity}`);

await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-4, 48, 0.55, 0.42));
await page.waitForTimeout(650);
await page.screenshot({ path: path.join(SHOT_DIR, '02_harbor_up_side_1280x800.png') });
await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-3, 55, -0.08, -0.32));
await page.waitForTimeout(650);
await page.screenshot({ path: path.join(SHOT_DIR, '03_harbor_splashes_1280x800.png') });

await page.setViewportSize({ width: 1440, height: 900 });
await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-4, 60, -0.28, 0.06));
await page.waitForTimeout(700);
const res1440 = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain.uniforms.resolution);
await page.screenshot({ path: path.join(SHOT_DIR, '04_harbor_street_1440x900.png') });
check('rain resolution uniform tracks 1440x900 viewport', res1440[0] === 1440 && res1440[1] === 900, `res=${res1440.join('x')}`);
await page.setViewportSize({ width: 1280, height: 800 });
await page.waitForTimeout(200);

// ---- storm / wind / gust variation -----------------------------------------
const windA = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain);
await page.waitForTimeout(900);
const windB = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain);
const windDrift = Math.hypot(windB.wind.x - windA.wind.x, windB.wind.z - windA.wind.z);
check('wind varies smoothly over time (base breeze, small slant)',
  windDrift > 0.02 && windA.slantDeg > 0.5 && windA.slantDeg < 15,
  `dWind=${windDrift.toFixed(3)} windA=(${windA.wind.x},${windA.wind.z}) windB=(${windB.wind.x},${windB.wind.z}) slantA=${windA.slantDeg}`);

await page.evaluate(() => window.__BREAKPOINT__.game.districts.forcePhase('gust'));
await page.waitForTimeout(900);
const gustSnap = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain);
check('Harbor gust event drives rain slant + gust strength',
  gustSnap.harborPhase === 'storm' && gustSnap.gust > 0.25 && gustSnap.slantDeg > windA.slantDeg + 4,
  `gust=${gustSnap.gust} slant=${gustSnap.slantDeg}deg vs base=${windA.slantDeg}deg wind=(${gustSnap.wind.x},${gustSnap.wind.z})`);
await page.evaluate(() => window.__BREAKPOINT__.setPlayer(-4, 60, -0.28, 0.12));
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(SHOT_DIR, '05_harbor_gust_1280x800.png') });

await page.evaluate(() => window.__BREAKPOINT__.game.districts.forcePhase('storm'));
await page.waitForTimeout(800);
const stormSnap = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain);
check('Harbor storm cycle intensifies rain (storm weight + opacity + wet sheen)',
  stormSnap.storm > 0.5 && stormSnap.harborRainK > 0.5 && stormSnap.opacity > streetSnap.rain.opacity + 0.04 && stormSnap.wet > streetSnap.rain.wet + 0.1,
  `storm=${stormSnap.storm} rainK=${stormSnap.harborRainK} opacity=${stormSnap.opacity} vs base=${streetSnap.rain.opacity} wet=${stormSnap.wet}`);

// ---- distant sheet lightning (Harbor only) ---------------------------------
const boltTriggered = await page.evaluate(() => window.__BREAKPOINT__.world.rainFx.triggerLightning());
await page.waitForTimeout(70);
const boltPeak = await page.evaluate(() => {
  const r = window.__BREAKPOINT__.world.rainFx;
  const s = window.__BREAKPOINT__.world.getAmbienceSnapshot().rain;
  return { flash: s.flash, visible: s.lightningVisible, meshVisible: r.lightning.visible, boltCenter: r._uBoltCenter.value.toArray().map((n) => +n.toFixed(1)) };
});
await page.screenshot({ path: path.join(SHOT_DIR, '06_harbor_lightning_1280x800.png') });
await page.waitForTimeout(750);
const boltDecay = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot().rain);
check('distant sheet lightning flickers then decays (no lingering flash)',
  boltTriggered && boltPeak.flash > 0.05 && boltPeak.visible && boltPeak.meshVisible && boltPeak.boltCenter[1] > 30 &&
  boltDecay.flash === 0 && !boltDecay.lightningVisible,
  `triggered=${boltTriggered} peak=${boltPeak.flash} centerY=${boltPeak.boltCenter[1]} after=${boltDecay.flash}`);

// ---- no rain leak into other districts / boundary crossfade ----------------
await page.evaluate(() => window.__BREAKPOINT__.game.districts.forcePhase('calm'));
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0.16, 0.08), BOUNDARY_Z - 42);
await page.waitForTimeout(1300);
const ironSnap = await page.evaluate(() => {
  const w = window.__BREAKPOINT__.world;
  const sn = w.getAmbienceSnapshot();
  const r = w.rainFx;
  const gm = w.assets.ground;
  return {
    rain: sn.rain,
    weather: sn.particles.weather,
    groupVisible: r.group.visible,
    streakOpacity: r.streaks.material.uniforms.uOpacity.value,
    groundRoughness: +gm.northMat.roughness.toFixed(3),
    triggerHere: r.triggerLightning(),
  };
});
check('Ironworks: rain hidden, weight/opacity 0, wet sheen restored, no lightning leak',
  ironSnap.rain.active === false && ironSnap.rain.weight === 0 && ironSnap.rain.opacity === 0 && ironSnap.groupVisible === false &&
  ironSnap.streakOpacity === 0 && ironSnap.rain.flash === 0 && ironSnap.triggerHere === false &&
  Math.abs(ironSnap.groundRoughness - 0.95) < 0.03 && ironSnap.weather.mode === 1 && ironSnap.weather.visible === true,
  `active=${ironSnap.rain.active} weight=${ironSnap.rain.weight} op=${ironSnap.rain.opacity} rough=${ironSnap.groundRoughness} weather=${ironSnap.weather.mode}/${ironSnap.weather.visible}`);
check('rain intensity differs Harbor vs Ironworks (no heavy rain leak)',
  streetSnap.rain.opacity > 0.7 && ironSnap.rain.opacity === 0 && streetSnap.rain.active && !ironSnap.rain.active,
  `harborOp=${streetSnap.rain.opacity} ironOp=${ironSnap.rain.opacity}`);

const otherDistricts = [];
for (const [name, z] of [['OLD TOWN', -2 * CHUNK_LEN + 56], ['CIVIC MILE', -3 * CHUNK_LEN + 48], ['THE CORE', -4 * CHUNK_LEN + 54]]) {
  await page.evaluate((zz) => window.__BREAKPOINT__.setPlayer(4, zz, 0.0, 0.1), z);
  await page.waitForTimeout(520);
  const d = await page.evaluate(() => {
    const w = window.__BREAKPOINT__.world;
    const sn = w.getAmbienceSnapshot();
    return { rain: sn.rain, weatherMode: sn.particles.weather.mode, groupVisible: w.rainFx.group.visible };
  });
  otherDistricts.push({ name, ...d });
}
check('no rain leak in Old Town / Civic Mile / Core',
  otherDistricts.every((d) => !d.rain.active && d.rain.weight === 0 && d.rain.opacity === 0 && !d.groupVisible && d.rain.flash === 0),
  otherDistricts.map((d) => `${d.name}:op=${d.rain.opacity},vis=${d.groupVisible},mode=${d.weatherMode}`).join(' '));

// walk across the Harbor -> Ironworks boundary in 1m steps: weight fades gradually
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0, 0), BOUNDARY_Z + 12);
await page.waitForTimeout(700);
const walk = [];
for (let dz = 12; dz >= -12; dz--) {
  await page.evaluate((zz) => window.__BREAKPOINT__.setPlayer(0, zz, 0, 0), BOUNDARY_Z + dz);
  await page.waitForTimeout(70);
  const s = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
  walk.push({ dz, weight: s.rain.weight, active: s.rain.active, opacity: s.rain.opacity, cross: s.particles.weather.opacity });
}
let maxStep = 0;
let monotone = true;
let midSamples = 0;
let minWeight = 1;
for (let i = 0; i < walk.length; i++) {
  const s = walk[i];
  if (i > 0 && s.weight > 0 && walk[i - 1].weight > 0) {
    // measure smoothness before the quarantine wall ejects the player
    maxStep = Math.max(maxStep, Math.abs(s.weight - walk[i - 1].weight));
    if (s.weight > walk[i - 1].weight + 0.02) monotone = false;
  }
  if (s.weight > 0.08 && s.weight < 0.92) midSamples++;
  minWeight = Math.min(minWeight, s.weight);
}
const walkActive = walk.filter((s) => s.weight > 0).length;
check('Harbor->Ironworks boundary: rain fades smoothly to the wall, zero past it (no leak)',
  monotone && maxStep < 0.2 && walk[0].weight > 0.9 && midSamples >= 8 && walkActive >= 10 && walk[walk.length - 1].weight === 0 &&
  walk[walk.length - 1].active === false && walk[walk.length - 1].opacity === 0 && minWeight === 0,
  `start=${walk[0].weight} end=${walk[walk.length - 1].weight} fadeSamples=${walkActive} mid=${midSamples}/25 maxStep=${maxStep.toFixed(3)} (wall ejection ends the band)`);

// Isolate the crossfade math across the boundary (the quarantine wall physically
// ejects a walking player across the last ~5m of the blend band, so drive the
// ambience update directly at 1m intervals to prove the full band is gradual).
const crossfade = await page.evaluate((B) => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  const p = bp.game.player;
  const savedZ = p.pos.z;
  p.pos.x = 0;
  const samples = [];
  for (let dz = 12; dz >= -12; dz--) {
    p.pos.z = B + dz;
    w._updateAmbience(1 / 60);
    w.rainFx.update(1 / 60, w._rainWeight, w.time, 0, 0);
    const s = w.getAmbienceSnapshot();
    samples.push({ dz, weight: s.rain.weight, active: s.rain.active, layerOp: s.particles.weather.opacity });
  }
  p.pos.z = savedZ;
  w._updateAmbience(1 / 60);
  return samples;
}, BOUNDARY_Z);
let cfMaxStep = 0;
let cfMonotone = true;
let cfMid = 0;
for (let i = 0; i < crossfade.length; i++) {
  const s = crossfade[i];
  if (i > 0) {
    cfMaxStep = Math.max(cfMaxStep, Math.abs(s.weight - crossfade[i - 1].weight));
    if (s.weight > crossfade[i - 1].weight + 0.001) cfMonotone = false;
  }
  if (s.weight > 0.1 && s.weight < 0.9) cfMid++;
}
const cfMin = Math.min(...crossfade.map((s) => s.weight));
const cfMinLayerOp = Math.min(...crossfade.map((s) => s.layerOp));
check('crossfade band (isolated 1m samples): rain weight eases 1 -> 0 monotonically with no pop',
  cfMonotone && cfMaxStep < 0.16 && crossfade[0].weight > 0.95 && cfMid >= 8 && cfMin === 0 && cfMinLayerOp < 0.02 &&
  crossfade[crossfade.length - 1].active === false,
  `start=${crossfade[0].weight} end=${crossfade[crossfade.length - 1].weight} mid=${cfMid}/25 maxStep=${cfMaxStep.toFixed(3)} minLayerOp=${cfMinLayerOp.toFixed(3)}`);

// ---- reset restores spawn rain state ---------------------------------------
const afterReset = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  w.reset();
  bp.setPlayer(0, 63.2, 0, 0);
  await new Promise((r) => setTimeout(r, 500));
  const s = w.getAmbienceSnapshot();
  const r = w.rainFx;
  return {
    rain: s.rain,
    groupVisible: r.group.visible,
    lightningVisible: r.lightning.visible,
    chunks: [...w.chunks.keys()].sort(),
    integrity: bp.integrity().length,
    destroyed: w.destroyedTotal,
  };
});
check('reset() restores Harbor rain, splash pool and world integrity',
  afterReset.chunks.join(',') === '0,1,2' && afterReset.integrity === 0 && afterReset.destroyed === 0 &&
  afterReset.rain.active && afterReset.rain.weight > 0.95 && afterReset.groupVisible && !afterReset.lightningVisible &&
  afterReset.rain.splashActive >= 60 && afterReset.rain.flash === 0 && afterReset.rain.storm < 0.05,
  `chunks=${afterReset.chunks.join(',')} weight=${afterReset.rain.weight} splash=${afterReset.rain.splashActive} storm=${afterReset.rain.storm} integrity=${afterReset.integrity}`);

// ---- FPS: busy Harbor scene in storm/gust rain ------------------------------
const fpsHarbor = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  Object.assign(g, window.__origSim);
  bp.setDifficulty('medium');
  bp.start();
  await new Promise((r) => setTimeout(r, 300));
  bp.setPlayer(-10, 46, 0.1, 0.05);
  g.world.updateChunks(46);
  const types = ['scout', 'trooper', 'bomber', 'brute', 'hornet', 'lancer'];
  for (let i = 0; i < 10; i++) bp.spawnEnemy(types[i % types.length], -12 + i * 2.6, null, 30 - (i % 3) * 7);
  bp.explodeAt(0, 3, 22, { radius: 11, damage: 120 });
  g.districts.forcePhase('gust');
  await new Promise((r) => setTimeout(r, 200));
  const rainBefore = g.world.getAmbienceSnapshot().rain;
  return await new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick(now) {
      frames++;
      if (now - t0 < 2000) requestAnimationFrame(tick);
      else {
        const r = g.world.getAmbienceSnapshot().rain;
        resolve({
          frames,
          ms: +(now - t0).toFixed(0),
          fps: +(frames / ((now - t0) / 1000)).toFixed(1),
          rainBefore: { active: rainBefore.active, streakCount: rainBefore.streakCount, splashActive: rainBefore.splashActive },
          rainAfter: { active: r.active, storm: r.storm, gust: r.gust, slantDeg: r.slantDeg, splashActive: r.splashActive },
          calls: g.renderer.info.render.calls,
          tris: g.renderer.info.render.triangles,
        });
      }
    }
    requestAnimationFrame(tick);
  });
});
check('busy Harbor storm FPS >= 55', fpsHarbor.fps >= 55, `${fpsHarbor.fps} fps over ${fpsHarbor.frames} frames/${fpsHarbor.ms}ms calls=${fpsHarbor.calls} tris=${fpsHarbor.tris}`);
check('rain stays active during busy Harbor fight', fpsHarbor.rainAfter.active && fpsHarbor.rainAfter.splashActive >= 50, JSON.stringify(fpsHarbor.rainAfter));

check('zero console/page errors', errs.length === 0, errs.slice(0, 5).join(' | ') || 'none');

// ---- report ----------------------------------------------------------------
const shots = fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(SHOT_DIR, f));
console.log('\n--- DETAIL ---');
console.log(`  Rain: streaks=${menuInfo.counts.streaks} layers=${layers.map((l) => `${l.name}:${l.count}`).join('/')} splashes=${menuInfo.counts.splashes} spray=${menuInfo.counts.spray} veil=${menuInfo.counts.veil}`);
console.log(`  Harbor base: wind=${JSON.stringify(streetSnap.rain.wind)} slant=${streetSnap.rain.slantDeg}deg wet=${streetSnap.rain.wet} opacity=${streetSnap.rain.opacity}`);
console.log(`  Gust: slant=${gustSnap.slantDeg}deg gust=${gustSnap.gust}; Storm: storm=${stormSnap.storm} opacity=${stormSnap.opacity} wet=${stormSnap.wet}`);
console.log(`  Boundary walk: start=${walk[0].weight} end=${walk[walk.length - 1].weight} mid=${midSamples}/25 maxStep=${maxStep.toFixed(3)} fadeSamples=${walkActive}`);
console.log(`  Crossfade band (isolated): start=${crossfade[0].weight} end=${crossfade[crossfade.length - 1].weight} mid=${cfMid}/25 maxStep=${cfMaxStep.toFixed(3)} minLayerOp=${cfMinLayerOp.toFixed(3)}`);
console.log(`  FPS busy Harbor storm: ${fpsHarbor.fps} fps (${fpsHarbor.frames} frames / ${fpsHarbor.ms}ms)`);
console.log('  Screenshots:');
for (const s of shots) console.log('    ' + s);
console.log(`\nRESULT ${failed === 0 ? 'PASS' : 'FAIL'}  passed=${passed} failed=${failed}`);

await browser.close();
process.exit(failed === 0 ? 0 : 1);
