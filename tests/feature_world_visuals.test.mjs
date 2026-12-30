// Lane 6 — district visual identities, Core reactor overhaul, richer geometry.
// Verifies: boot/menu, world integrity & block counts unchanged, per-district
// ambience (lights/fog/sky/particles) distinct + smooth crossfade at chunk
// boundaries, Core megastructure elements, reset safety, busy-scene FPS, and
// zero console/page errors. Captures clean screenshots of every district.
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = '/tmp/bp_world_visuals_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const VIEW = { width: 1280, height: 800 };
const CHUNK_LEN = 139.2;
const DISTRICTS = ['HARBOR ROW', 'IRONWORKS', 'OLD TOWN', 'CIVIC MILE', 'THE CORE'];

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
const page = await browser.newPage({ viewport: VIEW });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });

// ---- boot / menu: default Harbor ambience + screenshot ----------------------
await page.waitForTimeout(350);
const menuShot = path.join(SHOT_DIR, '00_menu_harbor.png');
await page.screenshot({ path: menuShot });
const menuAmb = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
check('boot/menu uses Harbor ambience by default', menuAmb && menuAmb.district === 0 && menuAmb.key.color.toLowerCase() === '#b2dcff' && menuAmb.sky.storm < 0.05,
  `district=${menuAmb?.district} fog=${menuAmb?.fog?.color} key=${menuAmb?.key?.color} storm=${menuAmb?.sky?.storm}`);
const apiOk = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  return {
    api: typeof bp.integrity === 'function' && typeof bp.setPlayer === 'function' && typeof bp.state === 'function' && bp.world === bp.game.world,
    world: typeof w.update === 'function' && typeof w.updateChunks === 'function' && typeof w.reset === 'function' && typeof w.integrityCheck === 'function' && typeof w.groundHeightAt === 'function' && typeof w.sphereHit === 'function' && typeof w.carHit === 'function' && typeof w.blockAtPoint === 'function',
    particles: typeof w._ambParticleCount === 'number' ? w._ambParticleCount : 0,
  };
});
check('debug API + world public methods intact', apiOk.api && apiOk.world);
check('ambience particle budget within 300-600', apiOk.particles >= 300 && apiOk.particles <= 600, `count=${apiOk.particles}`);

// ---- start run, hide HUD for clean visual captures -------------------------
await page.evaluate(() => window.__BREAKPOINT__.setDifficulty('medium'));
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(300);
// Freeze enemy waves for the clean visual/integrity tour (restored for FPS test).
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
const startState = await page.evaluate(() => window.__BREAKPOINT__.state());
check('run starts (playing) with baseline world blocks', startState.state === 'playing' && startState.totalBlocks > 0, `state=${startState.state} totalBlocks=${startState.totalBlocks}`);
const startIntegrity = await page.evaluate(() => window.__BREAKPOINT__.integrity().length);
check('world integrity clean at start', startIntegrity === 0, `failures=${startIntegrity}`);

// ---- district tour: distinct ambience + screenshots ------------------------
// [x, worldZ, yaw, pitch, file]
const VANTAGES = [
  [-4, 60, -0.28, 0.04, '01_harbor_row.png'],
  [-4, -CHUNK_LEN + 42, 0.16, 0.08, '02_ironworks.png'],
  [8, -2 * CHUNK_LEN + 56, -0.05, 0.06, '03_old_town.png'],
  [0, -3 * CHUNK_LEN + 48, 0.0, 0.07, '04_civic_mile.png'],
  [4, -4 * CHUNK_LEN + 54, 0.03, 0.16, '05_core_avenue.png'],
];
const snapshots = [];
const materialTints = [];
const chunkBlockSizes = [];
for (let k = 0; k < VANTAGES.length; k++) {
  const [x, z, yaw, pitch, file] = VANTAGES[k];
  await page.evaluate(([px, pz, pyaw, ppitch]) => window.__BREAKPOINT__.setPlayer(px, pz, pyaw, ppitch), [x, z, yaw, pitch]);
  await page.waitForTimeout(1400);
  const snap = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
  const integ = await page.evaluate(() => window.__BREAKPOINT__.integrity().length);
  const state = await page.evaluate((kk) => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    const ch = bp.world.chunks.get(kk);
    return { chunk: s.chunk, district: s.district, destroyed: s.destroyedTotal, falling: s.falling, chunkBlocks: ch ? ch.blockKeys.size : 0 };
  }, k);
  snapshots.push(snap);
  materialTints.push(await page.evaluate(() => {
    const w = window.__BREAKPOINT__.world;
    const gm = w.assets.ground;
    return {
      fog: '#' + w.scene.fog.color.getHexString(),
      ground: '#' + gm.northMat.color.getHexString(),
      water: '#' + gm.waterMat.color.getHexString(),
    };
  }));
  chunkBlockSizes.push(state.chunkBlocks);
  await page.screenshot({ path: path.join(SHOT_DIR, file) });
  check(`${DISTRICTS[k]} loads chunk ${k + 1} with integrity 0`, integ === 0 && state.chunk === k + 1 && state.district === DISTRICTS[k] && state.destroyed === 0 && state.chunkBlocks > 1500,
    `chunk=${state.chunk} district=${state.district} failures=${integ} destroyed=${state.destroyed} blocks=${state.chunkBlocks}`);
}

// Core extra vistas: citadel approach (south of the last gate) + storm sky
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(8, z, 0.14, 0.22), -4 * CHUNK_LEN - 24);
await page.waitForTimeout(650);
await page.screenshot({ path: path.join(SHOT_DIR, '06_core_citadel.png') });
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0.75, 0.5), -4 * CHUNK_LEN + 30);
await page.waitForTimeout(450);
await page.screenshot({ path: path.join(SHOT_DIR, '07_core_storm_sky.png') });

// ---- distinctness of district ambience -------------------------------------
const metricKeys = ['fog.color', 'key.color', 'sky.horizon', 'sky.storm', 'hemi.sky', 'water.color'];
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colorDist = (a, b) => {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 255;
};
const getPath = (obj, p) => p.split('.').reduce((o, key) => (o == null ? o : o[key]), obj);
let distinctPairs = 0;
const distinctFailures = [];
for (let i = 0; i < 5; i++) {
  for (let j = i + 1; j < 5; j++) {
    const diffs = metricKeys.filter((p) => getPath(snapshots[i], p) !== getPath(snapshots[j], p));
    if (diffs.length >= 4) distinctPairs++;
    else distinctFailures.push(`${DISTRICTS[i]} vs ${DISTRICTS[j]} only ${diffs.length}`);
  }
}
check('all 10 district pairs have distinct ambience (>=4 differing metrics)', distinctPairs === 10, `pairs=${distinctPairs}/10 ${distinctFailures.join('; ')}`);
check('district ambience tints reach scene materials (fog/ground/water)',
  snapshots.every((s, i) => materialTints[i].fog === s.fog.color && materialTints[i].ground === s.ground.color && materialTints[i].water === s.water.color),
  materialTints.map((m, i) => `d${i}:${m.fog}/${m.ground}/${m.water}`).join(' '));
const weatherModes = snapshots.map((s) => s.particles.weather.mode);
check('weather particle mode unique per district (rain/embers/fog/motes/storm)', new Set(weatherModes).size === 5, `modes=${weatherModes.join(',')}`);
const fogHues = snapshots.map((s) => s.fog.color);
check('fog colors all unique', new Set(fogHues).size === 5, fogHues.join(','));
const storms = snapshots.map((s) => s.sky.storm);
check('sky storm weights Harbor/Civic ~0, Core ~1', storms[0] < 0.02 && storms[3] < 0.02 && storms[4] > 0.95 && storms[1] > 0.05, `storm=${storms.join(',')}`);
check('Civic is the brightest district (key + hemi)', snapshots[3].key.intensity > snapshots[0].key.intensity && snapshots[3].hemi.intensity > snapshots[2].hemi.intensity,
  `key=${snapshots.map((s) => s.key.intensity).join(',')}`);
check('Core ambience storm + reactor light active', snapshots[4].coreWeight > 0.95 && snapshots[4].reactorLight > 100 && colorDist(snapshots[4].sky.haze, '#ff2e5e') < 0.03,
  `coreWeight=${snapshots[4].coreWeight} reactorLight=${snapshots[4].reactorLight} haze=${snapshots[4].sky.haze}`);

// ---- transition smoothness across Harbor->Ironworks boundary ---------------
const boundaryZ = -CHUNK_LEN / 2; // d = 0.5
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0, 0), boundaryZ + 70); // back to Harbor centre
await page.waitForTimeout(1200);
const harborCenter = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0, 0), boundaryZ);
await page.waitForTimeout(700);
const atBoundary = await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot());
const ironCenter = snapshots[1];
check('boundary ambience is an intermediate crossfade (not Harbor/Ironworks)',
  colorDist(atBoundary.fog.color, harborCenter.fog.color) > 0.008 &&
  colorDist(atBoundary.fog.color, ironCenter.fog.color) > 0.008 &&
  atBoundary.sky.storm > harborCenter.sky.storm && atBoundary.sky.storm < ironCenter.sky.storm,
  `fog=${atBoundary.fog.color} harbor=${harborCenter.fog.color} iron=${ironCenter.fog.color} storm=${atBoundary.sky.storm}`);
const crossOp = atBoundary.particles.weather.opacity + atBoundary.particles.ambient.opacity;
const centerOp = harborCenter.particles.weather.opacity + harborCenter.particles.ambient.opacity;
check('particle layers crossfade to near-zero at chunk boundary', crossOp < centerOp * 0.55, `boundary=${crossOp.toFixed(3)} center=${centerOp.toFixed(3)}`);

// incremental walk through the boundary: per-step deltas must stay small
await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z, 0, 0), boundaryZ + 12);
await page.waitForTimeout(1300);
const walkSamples = [];
for (let i = 0; i <= 24; i++) {
  const z = boundaryZ + 12 - i;
  await page.evaluate((zz) => window.__BREAKPOINT__.setPlayer(0, zz, 0, 0), z);
  await page.waitForTimeout(70);
  walkSamples.push(await page.evaluate(() => window.__BREAKPOINT__.world.getAmbienceSnapshot()));
}
let maxFogStep = 0;
let maxKeyStep = 0;
let maxStormStep = 0;
let midSamples = 0;
const startFog = walkSamples[0].fog.color;
const endFog = walkSamples[walkSamples.length - 1].fog.color;
for (let i = 1; i < walkSamples.length; i++) {
  maxFogStep = Math.max(maxFogStep, colorDist(walkSamples[i].fog.color, walkSamples[i - 1].fog.color));
  maxKeyStep = Math.max(maxKeyStep, colorDist(walkSamples[i].key.color, walkSamples[i - 1].key.color));
  maxStormStep = Math.max(maxStormStep, Math.abs(walkSamples[i].sky.storm - walkSamples[i - 1].sky.storm));
  const s = walkSamples[i].sky.storm;
  if (s > 0.02 && s < 0.1) midSamples++;
}
const totalFogShift = colorDist(endFog, startFog);
check('ambience transitions are smooth per 1m step (no jumps, gradual band)', maxFogStep < 0.05 && maxKeyStep < 0.1 && maxStormStep < 0.04 && midSamples >= 8,
  `maxStep fog=${maxFogStep.toFixed(4)} key=${maxKeyStep.toFixed(4)} storm=${maxStormStep.toFixed(4)} totalFogShift=${totalFogShift.toFixed(3)} intermediateSamples=${midSamples}/24`);
check('walk across boundary blends storm 0 -> 0.12', walkSamples[0].sky.storm < walkSamples[24].sky.storm && walkSamples[0].sky.storm < 0.03 && walkSamples[24].sky.storm > 0.09,
  `start=${walkSamples[0].sky.storm} end=${walkSamples[24].sky.storm}`);

// ---- Core megastructure elements -------------------------------------------
const coreInfo = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  const fx = w.coreFx;
  const scene = bp.game.scene;
  const names = {};
  for (const n of ['core-reactor-ring', 'core-energy-column', 'core-holo-arc', 'core-gate']) {
    let c = 0;
    scene.traverse((o) => { if (o.name === n) c++; });
    names[n] = c;
  }
  const attachedInScene = fx.attached.every((m) => {
    let p = m;
    while (p.parent) p = p.parent;
    return p === scene;
  });
  return {
    stats: fx.stats,
    spin: fx.spin.length,
    attached: fx.attached.length,
    attachedInScene,
    names,
    glowMats: fx.glowMats.length,
    pulse: fx.pulse.length,
  };
});
check('Core has reactor rings (>=6)', coreInfo.stats.rings >= 6 && coreInfo.names['core-reactor-ring'] >= 3, JSON.stringify(coreInfo.names) + ` rings=${coreInfo.stats.rings}`);
check('Core has armored gates framing the avenue (3)', coreInfo.stats.gates === 3 && coreInfo.names['core-gate'] === 3, `gates=${coreInfo.stats.gates}`);
check('Core has energy columns/beams/pylons', coreInfo.stats.columns >= 4 && coreInfo.stats.beams >= 8 && coreInfo.stats.pylons >= 12,
  `columns=${coreInfo.stats.columns} beams=${coreInfo.stats.beams} pylons=${coreInfo.stats.pylons}`);
check('Core has floating holo arcs + wall vents + conduits', coreInfo.stats.arcs >= 4 && coreInfo.stats.wallVents >= 4 && coreInfo.stats.conduits >= 16,
  `arcs=${coreInfo.stats.arcs} vents=${coreInfo.stats.wallVents} conduits=${coreInfo.stats.conduits}`);
check('Core animated FX registered in scene (rings spin + pulse)', coreInfo.spin >= 6 && coreInfo.pulse >= 3 && coreInfo.glowMats >= 2 && coreInfo.attached >= 12 && coreInfo.attachedInScene,
  `spin=${coreInfo.spin} pulse=${coreInfo.pulse} attached=${coreInfo.attached} inScene=${coreInfo.attachedInScene}`);

// Core reactor FX actually animates over time
const anim = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const fx = bp.world.coreFx;
  const spinMesh = fx.spin[0].mesh;
  const pulseMat = fx.pulse[0].mat;
  const sample = () => ({ rot: spinMesh.rotation.y, op: pulseMat.opacity, glow: fx.glowMats[0].mat.color.r });
  const samples = [sample()];
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 420));
    samples.push(sample());
  }
  const range = (key) => Math.max(...samples.map((s) => s[key])) - Math.min(...samples.map((s) => s[key]));
  return { dRot: +range('rot').toFixed(4), dOp: +range('op').toFixed(4), dGlow: +range('glow').toFixed(4) };
});
check('Core rings/pulse/glow animate over time', anim.dRot > 0.01 && anim.dOp > 0.003 && anim.dGlow > 0.01, JSON.stringify(anim));

// ---- geometry stats: merged static detail + no unbounded meshes ------------
const geoStats = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const scene = bp.game.scene;
  let mergedTris = 0;
  let mergedMeshes = 0;
  let totalMeshes = 0;
  let lights = 0;
  let points = 0;
  let lines = 0;
  scene.traverse((o) => {
    if (o.isMesh) {
      totalMeshes++;
      if (o.name === 'static-merged') {
        mergedMeshes++;
        const pos = o.geometry.attributes.position;
        if (pos) mergedTris += pos.count / 3;
      }
    }
    if (o.isLight) lights++;
    if (o.isPoints) points++;
    if (o.isLine || o.isLineSegments) lines++;
  });
  return {
    mergedTris: Math.round(mergedTris),
    mergedMeshes,
    totalMeshes,
    lights,
    points,
    lines,
    mergeStats: bp.world.staticMergeStats,
    renderInfo: { calls: bp.game.renderer.info.render.calls, tris: bp.game.renderer.info.render.triangles },
  };
});
check('static geometry merged richly (detail added, draw calls bounded)', geoStats.mergedTris > 250000 && geoStats.mergedMeshes < 500 && geoStats.totalMeshes < 6500 && geoStats.renderInfo.calls < 6500,
  `mergedTris=${geoStats.mergedTris} mergedMeshes=${geoStats.mergedMeshes} totalMeshes=${geoStats.totalMeshes} calls=${geoStats.renderInfo.calls} tris=${geoStats.renderInfo.tris} mergeStats=${JSON.stringify(geoStats.mergeStats)}`);
check('lights bounded (<= 24) and particle systems bounded', geoStats.lights <= 24 && geoStats.points <= 80, `lights=${geoStats.lights} points=${geoStats.points} lines=${geoStats.lines}`);

// ---- block count baseline, reset, and re-tour ------------------------------
const baseline = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  const sizes = [];
  for (let k = 0; k < 5; k++) {
    w.updateChunks(-k * 139.2);
    sizes.push(w.chunks.get(k) ? w.chunks.get(k).blockKeys.size : -1);
  }
  w.updateChunks(-4 * 139.2);
  return {
    sizes,
    totalBlocks: w.totalBlocks,
    destroyed: w.destroyedTotal,
    integrity: bp.integrity().length,
    blocksLoaded: w.blocks.size,
    chunks: [...w.chunks.keys()].sort(),
    failuresEval: w._evaluateFailures().size,
    recentRemoved: w._recentRemoved.slice(-4),
    ground: w.groundHeightAt(0, 30),
    canal: w.groundHeightAt(0, 7),
    ramp: +w.groundHeightAt(0, 12).toFixed(3),
  };
});
const uniqueBlocks = chunkBlockSizes.reduce((a, b) => a + b, 0);
check('tour loads all 5 chunks with integrity 0 and untouched blocks', baseline.integrity === 0 && baseline.failuresEval === 0 && baseline.destroyed === 0 && baseline.chunks.join(',') === '3,4' && baseline.sizes.every((s, i) => s === chunkBlockSizes[i]) && baseline.blocksLoaded === chunkBlockSizes[3] + chunkBlockSizes[4] && uniqueBlocks > 5000,
  `uniqueBlocks=${uniqueBlocks} loadedAtCore=${baseline.blocksLoaded} sizes=${chunkBlockSizes.join(',')} destroyed=${baseline.destroyed} recent=${JSON.stringify(baseline.recentRemoved)}`);
check('terrain helpers intact after visuals (ground/canal/ramp heights)', baseline.ground === 0 && baseline.canal === -1.2 && Math.abs(baseline.ramp - 2.0) < 0.01,
  `ground=${baseline.ground} canal=${baseline.canal} ramp=${baseline.ramp}`);

const afterReset = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const w = bp.world;
  w.reset();
  bp.setPlayer(0, 63.2, 0, 0);
  await new Promise((r) => setTimeout(r, 350));
  const first = {
    chunks: [...w.chunks.keys()].sort(),
    totalBlocks: w.totalBlocks,
    destroyed: w.destroyedTotal,
    integrity: bp.integrity().length,
    amb: w.getAmbienceSnapshot(),
  };
  const sizes = [];
  for (let k = 0; k < 5; k++) {
    bp.setPlayer(0, -k * 139.2, 0, 0);
    await new Promise((r) => setTimeout(r, 180));
    sizes.push(w.chunks.get(k) ? w.chunks.get(k).blockKeys.size : -1);
  }
  bp.setPlayer(0, -4 * 139.2, 0, 0);
  await new Promise((r) => setTimeout(r, 180));
  const second = {
    sizes,
    blocksLoaded: w.blocks.size,
    integrity: bp.integrity().length,
    failuresEval: w._evaluateFailures().size,
    destroyed: w.destroyedTotal,
    chunks: [...w.chunks.keys()].sort(),
  };
  return { first, second };
});
check('reset() restores spawn chunks and ambience snaps back to Harbor',
  afterReset.first.chunks.join(',') === '0,1,2' && afterReset.first.integrity === 0 && afterReset.first.destroyed === 0 &&
  afterReset.first.amb.district === 0 && afterReset.first.amb.sky.storm < 0.05,
  `chunks=${afterReset.first.chunks.join(',')} ambDistrict=${afterReset.first.amb.district} storm=${afterReset.first.amb.sky.storm}`);
check('reset() keeps total blocks + integrity unchanged on re-tour',
  afterReset.second.sizes.every((s, i) => s === chunkBlockSizes[i]) && afterReset.second.blocksLoaded === chunkBlockSizes[3] + chunkBlockSizes[4] && afterReset.second.integrity === 0 && afterReset.second.failuresEval === 0 && afterReset.second.destroyed === 0 && afterReset.second.chunks.join(',') === '3,4',
  `before=${chunkBlockSizes.join(',')} after=${afterReset.second.sizes.join(',')} loaded=${afterReset.second.blocksLoaded} failures=${afterReset.second.integrity}`);

// ---- FPS: busy Core fight + Harbor baseline --------------------------------
const fpsCore = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__, g = bp.game;
  Object.assign(g, window.__origSim);
  bp.setDifficulty('medium');
  bp.start();
  await new Promise((r) => setTimeout(r, 300));
  bp.setPlayer(0, -4 * 139.2 + 52, 0, 0.14);
  g.world.updateChunks(-4 * 139.2 + 52);
  const types = ['scout', 'trooper', 'bomber', 'brute', 'hornet', 'lancer'];
  for (let i = 0; i < 10; i++) bp.spawnEnemy(types[i % types.length], -12 + i * 2.6, null, -4 * 139.2 + 30 - (i % 3) * 7);
  bp.explodeAt(0, 3, -4 * 139.2 + 22, { radius: 11, damage: 120 });
  await new Promise((r) => setTimeout(r, 150));
  return await new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick(now) {
      frames++;
      if (now - t0 < 2600) requestAnimationFrame(tick);
      else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
    }
    requestAnimationFrame(tick);
  });
});
check('Core busy-combat FPS >= 50', fpsCore.fps >= 50, `${fpsCore.fps} fps over ${fpsCore.frames} frames/${fpsCore.ms}ms`);
const fpsHarbor = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__, g = bp.game;
  bp.setPlayer(-10, 46, 0.1, 0.05);
  g.world.updateChunks(46);
  await new Promise((r) => setTimeout(r, 350));
  return await new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick(now) {
      frames++;
      if (now - t0 < 1800) requestAnimationFrame(tick);
      else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
    }
    requestAnimationFrame(tick);
  });
});
check('Harbor FPS >= 50', fpsHarbor.fps >= 50, `${fpsHarbor.fps} fps over ${fpsHarbor.frames} frames/${fpsHarbor.ms}ms`);

// final integrity after combat / explosions settle
await page.waitForTimeout(900);
const finalIntegrity = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  return { failures: bp.integrity().length, failuresEval: bp.world._evaluateFailures().size, blocks: bp.world.blocks.size, errsState: bp.state().state };
});
check('integrity remains 0 after busy combat + explosions', finalIntegrity.failures === 0 && finalIntegrity.failuresEval === 0, JSON.stringify(finalIntegrity));
check('zero console/page errors', errs.length === 0, errs.slice(0, 5).join(' | ') || 'none');

// ---- report ----------------------------------------------------------------
const shots = fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(SHOT_DIR, f));
console.log('\n--- DETAIL ---');
console.log('District ambience snapshots:');
for (let i = 0; i < snapshots.length; i++) {
  const s = snapshots[i];
  console.log(`  ${DISTRICTS[i]}: fog=${s.fog.color} near/far=${s.fog.near}/${s.fog.far} key=${s.key.color}@${s.key.intensity} hemi=${s.hemi.sky}@${s.hemi.intensity} horizon=${s.sky.horizon} storm=${s.sky.storm} weather=${s.particles.weather.mode}/${s.particles.weather.opacity} ambient=${s.particles.ambient.mode}/${s.particles.ambient.opacity} accent=${s.accent.color}@${s.accent.intensity}`);
}
console.log(`  Core FX stats: ${JSON.stringify(coreInfo.stats)}`);
console.log(`  Geometry: mergedTris=${geoStats.mergedTris} mergedMeshes=${geoStats.mergedMeshes} totalMeshes=${geoStats.totalMeshes} calls=${geoStats.renderInfo.calls} tris=${geoStats.renderInfo.tris} lights=${geoStats.lights} points=${geoStats.points}`);
console.log(`  Blocks: chunkSizes=${chunkBlockSizes.join(',')} uniqueTotal=${uniqueBlocks} loadedAtCore=${baseline.blocksLoaded}`);
console.log(`  FPS: Core busy=${fpsCore.fps} Harbor=${fpsHarbor.fps}`);
console.log(`  Menu shot: ${menuShot}`);
console.log('  District screenshots:');
for (const s of shots) console.log('    ' + s);
console.log(`\nRESULT ${failed === 0 ? 'PASS' : 'FAIL'}  passed=${passed} failed=${failed}`);

await browser.close();
process.exit(failed === 0 ? 0 : 1);
