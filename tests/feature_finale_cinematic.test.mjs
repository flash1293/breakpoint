// Finale horde + extraction pan/convergence cinematic regression test.
// Run after `npm run build`: node tests/feature_finale_cinematic.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const NEW_TYPES = ['underminer', 'harpooner', 'cinder', 'rampart', 'magcrane', 'mirage', 'null', 'watcher', 'sower', 'vulture'];
const TYPE_CAPS = {
  underminer: 2,
  harpooner: 2,
  cinder: 2,
  rampart: 2,
  magcrane: 1,
  mirage: 2,
  null: 2,
  watcher: 2,
  sower: 2,
  vulture: 1,
};

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? ` :: ${detail}` : ''}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}

async function pollEval(page, fn, timeoutMs, interval = 40) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 <= timeoutMs) {
    last = await page.evaluate(fn);
    if (last && last.ok) return { ok: true, elapsed: Date.now() - t0, value: last };
    await page.waitForTimeout(interval);
  }
  return { ok: false, elapsed: Date.now() - t0, value: last };
}

async function startMode(page, mode) {
  await page.evaluate((m) => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty(m);
    bp.start();
  }, mode);
  for (let i = 0; i < 80; i++) {
    const st = await page.evaluate(() => window.__BREAKPOINT__.state().state);
    if (st === 'playing') break;
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(160);
}

async function isolateField(page) {
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    for (const enc of g.encounters) enc.done = true;
    for (const sp of g.expansionSpawns) sp.done = true;
    g._updateEncounters = () => {};
    g._updateExpansionSpawns = () => {};
    g._updateWeaponSupplies = () => {};
    en._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    g.hurtPlayer = () => false;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.pending.length = 0;
    en.spawnTimer = 99999;
  });
}

function quatAngle(a, b) {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return 2 * Math.acos(Math.min(1, dot));
}

function pickSampleNear(samples, t) {
  let best = null;
  for (const s of samples) {
    if (best === null || Math.abs(s.t - t) < Math.abs(best.t - t)) best = s;
  }
  return best;
}

function distanceTrend(samples, t1, t2) {
  const a = pickSampleNear(samples, t1);
  const b = pickSampleNear(samples, t2);
  if (!a || !b) return null;
  const ids = Object.keys(a.dists || {}).filter((id) => b.dists && b.dists[id] !== undefined);
  if (!ids.length) return { matched: 0 };
  let earlier = 0;
  let later = 0;
  let decreased = 0;
  for (const id of ids) {
    earlier += a.dists[id];
    later += b.dists[id];
    if (b.dists[id] < a.dists[id] - 0.05) decreased++;
  }
  return {
    matched: ids.length,
    earlierMean: earlier / ids.length,
    laterMean: later / ids.length,
    fractionDecreased: decreased / ids.length,
  };
}

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, {
    timeout: 30000,
  });

  // ======================================================================
  // 1. Finale horde: last seconds of MEDIUM hold
  // ======================================================================
  await startMode(page, 'medium');
  await isolateField(page);
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setPlayer(0, g.world.target.z, 0, 0);
  });
  const holdOn = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hold.active && g.hold.started && g.state === 'playing', active: g.hold.active, state: g.state };
  }, 1500);
  check('hold: entering beacon starts MEDIUM hold', holdOn.ok, `hold=${holdOn.value.active} elapsed=${holdOn.elapsed}ms`);

  const finale = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    bp.setHoldProgress(0.8);
    const t0 = performance.now();
    while (performance.now() - t0 < 1900 && !g.hold.finaleTriggered) {
      await new Promise((r) => setTimeout(r, 25));
    }
    const trigMs = Math.round(performance.now() - t0);
    const t1 = performance.now();
    let maxTotal = 0;
    let maxPending = 0;
    let maxAlive = 0;
    const seen = new Set();
    const samples = [];
    while (performance.now() - t1 < 3400) {
      const total = en.count + en.pending.length;
      maxTotal = Math.max(maxTotal, total);
      maxPending = Math.max(maxPending, en.pending.length);
      maxAlive = Math.max(maxAlive, en.count);
      for (const e of en.enemies) if (e.alive) seen.add(e.typeId);
      for (const p of en.pending) seen.add(p.typeId);
      for (const k of Object.keys(g.hold.finaleTypesSeen || {})) seen.add(k);
      samples.push({ t: Math.round(performance.now() - t1), total, alive: en.count, pending: en.pending.length });
      await new Promise((r) => setTimeout(r, 100));
    }
    return {
      trigMs,
      triggered: !!g.hold.finaleTriggered,
      surge: !!g.hold.finaleSurge,
      holdActive: g.hold.active,
      progress: +g.hold.progress.toFixed(3),
      timeLeft: +g.hold.timeLeft.toFixed(2),
      cap: g._finaleHordeCap(),
      wavesDone: g.hold.wavesDone,
      spawned: g.hold.finaleSpawned || 0,
      maxTotal,
      maxPending,
      maxAlive,
      seen: [...seen],
      finaleSeen: Object.keys(g.hold.finaleTypesSeen || {}),
      bossCounts: { ...g.bossSpawnCounts },
      samples,
    };
  });
  const missingNew = NEW_TYPES.filter((t) => !finale.seen.includes(t));
  check(
    'finale: surge triggers in last seconds of hold',
    finale.triggered && finale.surge && finale.holdActive && finale.trigMs < 1900 && finale.wavesDone >= 4,
    `trig=${finale.trigMs}ms progress=${finale.progress} timeLeft=${finale.timeLeft} waves=${finale.wavesDone} cap=${finale.cap}`,
  );
  check(
    'finale: hold time left crosses the finale window',
    finale.timeLeft <= 10.5 && finale.cap === 28,
    `timeLeft=${finale.timeLeft} cap=${finale.cap}`,
  );
  check(
    'finale: dense horde fills raised cap (alive+pending >= 20, <= 40)',
    finale.maxTotal >= 20 && finale.maxAlive >= 12 && finale.maxTotal <= 40,
    `maxTotal=${finale.maxTotal} maxAlive=${finale.maxAlive} maxPending=${finale.maxPending} spawned=${finale.spawned}`,
  );
  check(
    'finale: all 10 expansion types appear during the surge',
    missingNew.length === 0,
    `missing=${missingNew.join(',') || 'none'} seen=${finale.seen.length} finaleSeen=${finale.finaleSeen.length}`,
  );
  check(
    'finale: pending markers stay bounded',
    finale.maxPending <= 24,
    `maxPending=${finale.maxPending}`,
  );

  // Wave 5 at 90 % still brings its boss and respects elite caps.
  const wave5 = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    bp.setHoldProgress(0.9);
    const t0 = performance.now();
    let result = null;
    while (performance.now() - t0 < 2200) {
      const bosses = en.enemies
        .filter((e) => e.alive && (e.typeId === 'giant' || e.typeId === 'behemoth'))
        .map((e) => e.typeId)
        .concat(en.pending.filter((p) => p.typeId === 'giant' || p.typeId === 'behemoth').map((p) => p.typeId));
      const expansionCounts = {};
      for (const type of ['cinder', 'sower', 'underminer', 'harpooner', 'rampart', 'magcrane', 'mirage', 'null', 'watcher', 'vulture']) {
        expansionCounts[type] =
          en.enemies.filter((e) => e.alive && e.typeId === type).length +
          en.pending.filter((p) => p.typeId === type).length;
      }
      result = {
        wavesDone: g.hold.wavesDone,
        bosses,
        bossCounts: { ...g.bossSpawnCounts },
        expansionCounts,
        total: en.count + en.pending.length,
        holdActive: g.hold.active,
      };
      if (g.hold.wavesDone >= 5 && bosses.length > 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    return result;
  });
  const bossTotal = (wave5.bossCounts.giant || 0) + (wave5.bossCounts.behemoth || 0);
  const capViolations = Object.entries(wave5.expansionCounts).filter(([type, count]) => count > TYPE_CAPS[type]);
  check(
    'wave5: 90% last push still spawns the boss wave',
    wave5.wavesDone >= 5 && wave5.bosses.length >= 1 && bossTotal >= 1 && wave5.holdActive,
    `waves=${wave5.wavesDone} bosses=${wave5.bosses.join(',') || 'none'} counts=${JSON.stringify(wave5.bossCounts)} total=${wave5.total}`,
  );
  check(
    'wave5: expansion elite caps are respected (no duplicate elites)',
    capViolations.length === 0 && wave5.total <= 40,
    `violations=${JSON.stringify(capViolations)} total=${wave5.total} counts=${JSON.stringify(wave5.expansionCounts)}`,
  );

  // ======================================================================
  // 2. Hold completes -> cleared pan + horde convergence
  // ======================================================================
  const pan = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    // Track every rAF gap across the hold completion so a transition freeze
    // (the old synchronous pending/top-up materialisation burst) is caught.
    const gaps = [];
    let lastTs = performance.now();
    let tracking = true;
    const gapStart = performance.now();
    (function trackGap() {
      const now = performance.now();
      gaps.push([Math.round(now - gapStart), +(now - lastTs).toFixed(1), g.state]);
      lastTs = now;
      if (tracking) requestAnimationFrame(trackGap);
    })();
    bp.setHoldProgress(1);
    const t0 = performance.now();
    while (performance.now() - t0 < 1600 && g.state !== 'cleared') {
      await new Promise((r) => setTimeout(r, 20));
    }
    const clearedDelayMs = Math.round(performance.now() - gapStart);
    if (g.state !== 'cleared') return { error: 'not-cleared', state: g.state };
    const tgt = g.world.target;
    const baseY = g._extraction ? g._extraction.baseY : 0;
    const samples = [];
    const seen = new Set();
    const topUpTypes = {};
    let topUpQueuedMax = 0;
    const tStart = performance.now();
    while (g.state === 'cleared' && performance.now() - tStart < 5800) {
      const cam = g.camera;
      const fwd = cam.position.clone().set(0, 0, -1).applyQuaternion(cam.quaternion);
      const ex = g._extraction;
      const player = g.player;
      let distSum = 0;
      let maxD = 0;
      let finite = true;
      let rootDrift = 0;
      let faceDotSum = 0;
      let faceCount = 0;
      let enemyYSum = 0;
      let enemyYCount = 0;
      let enemyMaxY = -Infinity;
      const dists = {};
      for (const e of en.enemies) {
        if (!e.alive) continue;
        seen.add(e.typeId);
        const dx = e.pos.x - tgt.x;
        const dz = e.pos.z - tgt.z;
        const d = Math.hypot(dx, dz);
        dists[e.id] = d;
        distSum += d;
        enemyYSum += e.pos.y;
        enemyYCount++;
        if (e.pos.y > enemyMaxY) enemyMaxY = e.pos.y;
        if (d > maxD) maxD = d;
        if (!Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.pos.z)) finite = false;
        if (e.root) {
          const rd = Math.hypot(e.root.position.x - e.pos.x, e.root.position.y - e.pos.y, e.root.position.z - e.pos.z);
          if (rd > rootDrift) rootDrift = rd;
          if (!e.spawning) {
            const fx = -Math.sin(e.yaw);
            const fz = -Math.cos(e.yaw);
            const len = Math.hypot(dx, dz);
            if (len > 0.5) {
              faceDotSum += (fx * -dx + fz * -dz) / len;
              faceCount++;
            }
          }
        }
      }
      for (const p of en.pending) seen.add(p.typeId);
      if (ex && ex.topUpTypes) Object.assign(topUpTypes, ex.topUpTypes);
      topUpQueuedMax = Math.max(topUpQueuedMax, ex ? ex.topUpQueued || 0 : 0);
      samples.push({
        t: +g.clearTimer.toFixed(2),
        cam: [cam.position.x, cam.position.y, cam.position.z],
        quat: [cam.quaternion.x, cam.quaternion.y, cam.quaternion.z, cam.quaternion.w],
        fwd: [fwd.x, fwd.y, fwd.z],
        player: [player.pos.x, player.pos.y, player.pos.z],
        fov: cam.fov,
        yaw: player.yaw,
        pitch: player.pitch,
        yawSweep: ex ? ex.yawSweep : 0,
        pitchDown: ex ? ex.pitchDown : 0,
        playerInBeam: ex ? ex.playerInBeam : false,
        beamDist: ex ? ex.beamDist : 999,
        camOffsetXZ: ex ? ex.camOffsetXZ : 999,
        alive: en.count,
        pending: en.pending.length,
        total: en.count + en.pending.length,
        enemyMeanY: enemyYCount ? enemyYSum / enemyYCount : null,
        enemyMaxY: enemyYCount ? enemyMaxY : null,
        topUpRemaining: ex ? ex.topUpRemaining : 0,
        topUpQueued: ex ? ex.topUpQueued : 0,
        distSum,
        maxD,
        dists,
        finite,
        rootDrift,
        faceDot: faceCount ? faceDotSum / faceCount : null,
      });
      await new Promise((r) => setTimeout(r, 110));
    }
    tracking = false;
    await new Promise((r) => setTimeout(r, 40));
    const clearedGaps = gaps.filter((row) => row[0] >= clearedDelayMs - 80);
    const maxGap = clearedGaps.reduce((m, row) => Math.max(m, row[1]), 0);
    const sortedGaps = [...clearedGaps].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return {
      samples,
      seen: [...seen],
      topUpTypes,
      topUpQueuedMax,
      baseY,
      target: { x: tgt.x, z: tgt.z },
      duration: Math.round(performance.now() - tStart),
      endState: g.state,
      clearedDelayMs,
      maxGap,
      sortedGaps,
      framesAfterClear: clearedGaps.length,
    };
  });

  const samples = pan.samples || [];
  const first = samples[0];
  const last = samples[samples.length - 1];
  const baseY = pan.baseY || 0;
  const maxAlivePan = Math.max(...samples.map((s) => s.alive));
  const maxTotalPan = Math.max(...samples.map((s) => s.total));
  const maxRootDrift = Math.max(...samples.map((s) => s.rootDrift));
  const finiteAll = samples.every((s) => s.finite);
  const maxBeamDist = Math.max(...samples.map((s) => s.beamDist));
  const maxCamOffsetXZ = Math.max(...samples.map((s) => s.camOffsetXZ));
  const allInBeam = samples.length > 0 && samples.every((s) => s.playerInBeam && s.beamDist <= 2.4);
  const allCamOnPlayer = samples.length > 0 && samples.every((s) => s.camOffsetXZ <= 0.35);
  const camBeamDistMax = Math.max(...samples.map((s) => Math.hypot(s.cam[0] - pan.target.x, s.cam[2] - pan.target.z)));
  const camRise = last ? last.cam[1] - baseY : 0;
  const playerRise = last ? last.player[1] - baseY : 0;
  const oriChange = first && last ? quatAngle(first.quat, last.quat) : 0;
  const yawTotal = last ? last.yawSweep : 0;
  const yawMonotonic = samples.every((s, i) => i === 0 || s.yawSweep >= samples[i - 1].yawSweep - 1e-6);
  const finalPitch = last ? last.pitch : 0;
  const finalFwdY = last ? last.fwd[1] : 0;
  const midSamples = samples.filter((s) => s.t >= 1.0 && s.t <= 4.2);
  const fovSane = midSamples.length > 0 && midSamples.every((s) => s.fov >= 64 && s.fov <= 70) && samples.every((s) => s.fov >= 62 && s.fov <= 70);
  const fovMid = midSamples.length ? midSamples[Math.floor(midSamples.length / 2)].fov : null;
  const trend = distanceTrend(samples, 1.4, 3.8);
  const faceDots = samples.map((s) => s.faceDot).filter((v) => Number.isFinite(v));
  const meanFaceDot = faceDots.length ? faceDots.reduce((a, b) => a + b, 0) / faceDots.length : 0;
  // Once the lift has carried the player above the low 4-10m air band.
  const lateSamples = samples.filter((s) => s.t >= 3.2);
  const lateBelow = lateSamples
    .filter((s) => s.enemyMeanY !== null)
    .map((s) => s.player[1] - s.enemyMeanY);
  const minBelow = lateBelow.length ? Math.min(...lateBelow) : 0;
  const lateEnemiesAbovePlayer = lateSamples.filter((s) => s.enemyMaxY !== null && s.enemyMaxY > s.player[1] - 2).length;
  const panAliveEnds = last ? last.alive : 0;

  check(
    'pan: cleared pan starts immediately with no transition freeze (rAF gaps bounded)',
    pan.clearedDelayMs <= 400 && pan.maxGap <= 400 && pan.framesAfterClear >= 20 && samples.length >= 20 && first.t <= 0.35,
    `clearDelay=${pan.clearedDelayMs}ms maxGap=${pan.maxGap}ms frames=${pan.framesAfterClear} worst=${JSON.stringify(pan.sortedGaps)} firstT=${first ? first.t : 'n/a'}`,
  );
  check(
    'pan: player stays anchored inside the tractor beam while lifting straight up',
    allInBeam && camBeamDistMax <= 2.4 && maxBeamDist <= 2.4 && camRise >= 15 && camRise <= 26 && playerRise >= 14 && playerRise <= 24,
    `beamDistMax=${maxBeamDist.toFixed(2)} camBeamMax=${camBeamDistMax.toFixed(2)} camRise=${camRise.toFixed(1)} playerRise=${playerRise.toFixed(1)} inBeam=${allInBeam}`,
  );
  check(
    'pan: camera stays attached to the player eye (no detached aerial sweep)',
    allCamOnPlayer && maxCamOffsetXZ <= 0.35,
    `maxOffsetXZ=${maxCamOffsetXZ.toFixed(3)}m onPlayer=${allCamOnPlayer}`,
  );
  check(
    'pan: view slowly yaw-rotates widely and tilts down over the courtyard',
    yawMonotonic && yawTotal >= 2.0 && yawTotal <= 6.5 && oriChange > 0.5 && finalPitch <= -0.5 && finalPitch >= -0.85 && finalFwdY <= -0.55 && finalFwdY >= -0.85,
    `yaw=${yawTotal.toFixed(2)}rad monotonic=${yawMonotonic} ori=${oriChange.toFixed(2)} pitch=${finalPitch.toFixed(2)} fwdY=${finalFwdY.toFixed(2)}`,
  );
  check(
    'pan: converging horde sits below the lifted player during the pan',
    lateBelow.length >= 10 && minBelow >= 8 && lateEnemiesAbovePlayer === 0 && panAliveEnds >= 18,
    `belowSamples=${lateBelow.length} minBelow=${minBelow.toFixed(1)}m above=${lateEnemiesAbovePlayer} aliveEnd=${panAliveEnds}`,
  );
  check(
    'pan: FOV widens gently (~66-70) and settles before victory',
    fovSane && fovMid !== null && fovMid >= 66 && fovMid <= 69,
    `mid=${fovMid ? fovMid.toFixed(1) : 'n/a'} first=${first ? first.fov.toFixed(1) : 'n/a'} last=${last ? last.fov.toFixed(1) : 'n/a'}`,
  );
  check(
    'pan: horde stays large and bounded during cleared cinematic',
    maxAlivePan >= 18 && maxTotalPan <= 40 && maxAlivePan <= 40,
    `maxAlive=${maxAlivePan} maxTotal=${maxTotalPan} topUpQueuedMax=${pan.topUpQueuedMax}`,
  );
  check(
    'pan: all enemies finite, roots synced and facing the beacon',
    finiteAll && maxRootDrift < 0.5 && meanFaceDot > 0.55,
    `finite=${finiteAll} rootDrift=${maxRootDrift.toFixed(3)} faceDot=${meanFaceDot.toFixed(2)}`,
  );
  check(
    'convergence: enemies stream closer to the extraction point over the pan',
    trend && trend.matched >= 12 && trend.laterMean < trend.earlierMean - 0.5 && trend.fractionDecreased >= 0.6,
    trend ? `matched=${trend.matched} mean ${trend.earlierMean.toFixed(1)}m -> ${trend.laterMean.toFixed(1)}m decreased=${(trend.fractionDecreased * 100).toFixed(0)}%` : 'no-trend',
  );

  const victory = await pollEval(page, () => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    const ov = document.getElementById('overlay-victory');
    return {
      ok: s.state === 'victory' && !!ov && ov.classList.contains('active'),
      state: s.state,
      overlay: !!ov && ov.classList.contains('active'),
      fov: bp.game.camera.fov,
      beam: s.tractorBeamVisible,
      extractionActive: s.extractionActive,
      extractionPan: s.extractionPan,
    };
  }, 3500, 80);
  check(
    'victory: overlay appears after extended pan with beam hidden and FOV reset',
    victory.ok && !victory.value.beam && !victory.value.extractionActive && victory.value.extractionPan === null && Math.abs(victory.value.fov - 78) < 0.6,
    `elapsed=${victory.elapsed}ms state=${victory.value.state} overlay=${victory.value.overlay} fov=${victory.value.fov.toFixed(1)} beam=${victory.value.beam}`,
  );

  // ======================================================================
  // 3. Empty-field forceWin: top-up horde + pan + perf, then restart while cleared
  // ======================================================================
  await startMode(page, 'medium');
  await isolateField(page);
  const topupPan = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    bp.forceWin();
    if (g.state !== 'cleared') return { error: 'forceWin failed', state: g.state };
    const tgt = g.world.target;
    const baseY = g._extraction ? g._extraction.baseY : 0;
    // rAF perf sample during the first part of the cleared cinematic.
    let frames = 0;
    const fT0 = performance.now();
    const fpsPromise = new Promise((resolve) => {
      function step() {
        frames++;
        if (performance.now() - fT0 < 1200) requestAnimationFrame(step);
        else resolve({ frames, ms: Math.round(performance.now() - fT0) });
      }
      requestAnimationFrame(step);
    });
    const samples = [];
    const typesSeen = new Set();
    const topUpTypes = {};
    const tStart = performance.now();
    while (g.state === 'cleared' && performance.now() - tStart < 5600) {
      const cam = g.camera;
      const fwd = cam.position.clone().set(0, 0, -1).applyQuaternion(cam.quaternion);
      const ex = g._extraction;
      let finite = true;
      const dists = {};
      let distSum = 0;
      let faceDotSum = 0;
      let faceCount = 0;
      for (const e of en.enemies) {
        if (!e.alive) continue;
        typesSeen.add(e.typeId);
        const dx = e.pos.x - tgt.x;
        const dz = e.pos.z - tgt.z;
        const d = Math.hypot(dx, dz);
        dists[e.id] = d;
        distSum += d;
        if (!Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.pos.z)) finite = false;
        if (!e.spawning) {
          const fx = -Math.sin(e.yaw);
          const fz = -Math.cos(e.yaw);
          const len = Math.hypot(dx, dz);
          if (len > 0.5) {
            faceDotSum += (fx * -dx + fz * -dz) / len;
            faceCount++;
          }
        }
      }
      for (const p of en.pending) typesSeen.add(p.typeId);
      if (ex && ex.topUpTypes) Object.assign(topUpTypes, ex.topUpTypes);
      samples.push({
        t: +g.clearTimer.toFixed(2),
        cam: [cam.position.x, cam.position.y, cam.position.z],
        player: [g.player.pos.x, g.player.pos.y, g.player.pos.z],
        fov: cam.fov,
        pitch: g.player.pitch,
        yawSweep: ex ? ex.yawSweep : 0,
        playerInBeam: ex ? ex.playerInBeam : false,
        beamDist: ex ? ex.beamDist : 999,
        camOffsetXZ: ex ? ex.camOffsetXZ : 999,
        alive: en.count,
        pending: en.pending.length,
        total: en.count + en.pending.length,
        topUpRemaining: ex ? ex.topUpRemaining : 0,
        topUpQueued: ex ? ex.topUpQueued : 0,
        dists,
        distSum,
        finite,
        faceDot: faceCount ? faceDotSum / faceCount : null,
      });
      await new Promise((r) => setTimeout(r, 110));
    }
    const fps = await fpsPromise;
    return {
      samples,
      typesSeen: [...typesSeen],
      topUpTypes,
      baseY,
      target: { x: tgt.x, z: tgt.z },
      fps,
      endState: g.state,
      duration: Math.round(performance.now() - tStart),
    };
  });

  const tSamples = topupPan.samples || [];
  const topupMaxAlive = Math.max(...tSamples.map((s) => s.alive));
  const topupMaxTotal = Math.max(...tSamples.map((s) => s.total));
  const topupQueuedMax = Math.max(...tSamples.map((s) => s.topUpQueued));
  const topupNewMissing = NEW_TYPES.filter((t) => !(topupPan.topUpTypes && topupPan.topUpTypes[t] > 0));
  const topupCapViolations = Object.entries(topupPan.topUpTypes || {}).filter(
    ([type, count]) => TYPE_CAPS[type] !== undefined && count > TYPE_CAPS[type],
  );
  const topupTrend = distanceTrend(tSamples, 1.5, 3.9);
  const tFinite = tSamples.every((s) => s.finite);
  const tLast = tSamples[tSamples.length - 1];
  // debug forceWin starts from the menu spawn, so the tractor yank into the
  // beam finishes inside the first second of the pan.
  const tInBeam = tSamples.filter((s) => s.t >= 0.8);
  const fpsVal = topupPan.fps ? topupPan.fps.frames / (topupPan.fps.ms / 1000) : 0;
  check(
    'top-up: forceWin with empty field queues 18-26 mixed perimeter enemies',
    topupQueuedMax >= 18 && topupQueuedMax <= 26 && topupMaxAlive >= 18 && topupMaxTotal <= 34,
    `queued=${topupQueuedMax} maxAlive=${topupMaxAlive} maxTotal=${topupMaxTotal} duration=${topupPan.duration}ms`,
  );
  check(
    'top-up: includes all 10 expansion types and respects elite caps',
    topupNewMissing.length === 0 && topupCapViolations.length === 0,
    `missing=${topupNewMissing.join(',') || 'none'} violations=${JSON.stringify(topupCapViolations)} types=${Object.keys(topupPan.topUpTypes || {}).length}`,
  );
  check(
    'top-up: convergence pulls the horde closer to the beacon',
    topupTrend && topupTrend.matched >= 12 && topupTrend.laterMean < topupTrend.earlierMean - 0.5 && topupTrend.fractionDecreased >= 0.6,
    topupTrend
      ? `matched=${topupTrend.matched} mean ${topupTrend.earlierMean.toFixed(1)}m -> ${topupTrend.laterMean.toFixed(1)}m decreased=${(topupTrend.fractionDecreased * 100).toFixed(0)}%`
      : 'no-trend',
  );
  check(
    'top-up: enemies finite and the player rides the beam looking down over the horde',
    tFinite &&
      tLast &&
      tInBeam.length >= 10 &&
      tInBeam.every((s) => s.playerInBeam && s.beamDist <= 2.4 && s.camOffsetXZ <= 0.35) &&
      tInBeam.every((s) => Math.hypot(s.cam[0] - topupPan.target.x, s.cam[2] - topupPan.target.z) <= 2.4) &&
      tLast.pitch <= -0.5 &&
      tLast.yawSweep >= 2.0 &&
      tLast.cam[1] - topupPan.baseY >= 15,
    `finite=${tFinite} pitch=${tLast ? tLast.pitch.toFixed(2) : 'n/a'} yaw=${tLast ? tLast.yawSweep.toFixed(2) : 'n/a'} beamDist=${tLast ? tLast.beamDist.toFixed(2) : 'n/a'} camOffXZ=${tLast ? tLast.camOffsetXZ.toFixed(2) : 'n/a'} elev=${tLast ? (tLast.cam[1] - topupPan.baseY).toFixed(1) : 'n/a'}`,
  );
  check('perf: cleared pan with converging horde stays interactive', fpsVal >= 15, `${fpsVal.toFixed(1)} fps (${topupPan.fps ? topupPan.fps.frames : 0} frames / ${topupPan.fps ? topupPan.fps.ms : 0}ms)`);

  const victory2 = await pollEval(page, () => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    const ov = document.getElementById('overlay-victory');
    return { ok: s.state === 'victory' && !!ov && ov.classList.contains('active'), state: s.state };
  }, 3500, 80);
  check('top-up: reaches victory after top-up pan', victory2.ok, `elapsed=${victory2.elapsed}ms state=${victory2.value.state}`);

  // Restart while cleared: beam pulled, cinematic state and camera reset.
  await page.evaluate(() => window.__BREAKPOINT__.start());
  await page.waitForTimeout(180);
  await page.evaluate(() => window.__BREAKPOINT__.forceWin());
  await page.waitForTimeout(260);
  const beforeRestart = await page.evaluate(() => {
    const s = window.__BREAKPOINT__.state();
    return { state: s.state, beam: s.tractorBeamVisible, extraction: s.extractionActive, pan: !!s.extractionPan };
  });
  await page.evaluate(() => window.__BREAKPOINT__.start());
  await page.waitForTimeout(220);
  const afterRestart = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    return {
      state: s.state,
      beam: s.tractorBeamVisible,
      extraction: s.extractionActive,
      pan: s.extractionPan,
      fov: bp.game.camera.fov,
      holdActive: s.holdActive,
    };
  });
  check(
    'restart while cleared: pulls beam, clears cinematic and resets camera/FOV',
    beforeRestart.state === 'cleared' &&
      beforeRestart.beam &&
      beforeRestart.extraction &&
      afterRestart.state === 'playing' &&
      !afterRestart.beam &&
      !afterRestart.extraction &&
      afterRestart.pan === null &&
      !afterRestart.holdActive &&
      Math.abs(afterRestart.fov - 78) < 0.6,
    `before=${JSON.stringify(beforeRestart)} after=${JSON.stringify(afterRestart)}`,
  );

  // ======================================================================
  // 4. Regression: pending-heavy low-alive hold finish with Core cleared
  // ======================================================================
  await startMode(page, 'medium');
  await isolateField(page);
  const clearedSetup = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const t = g.world.target;
    const area = g.enemies.areaAtZ(t.z);
    if (area) area.cleared = true;
    bp.setPlayer(0, t.z, 0, 0);
    return { coreCleared: !!(area && area.cleared) };
  });
  const clearedHold = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hold.active && g.state === 'playing', active: g.hold.active, state: g.state };
  }, 1500);
  const pendingBefore = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    bp.setHoldProgress(0.9);
    await new Promise((r) => setTimeout(r, 260));
    for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    // Keep a heavy but bounded set of pending markers (the defect scenario had
    // only alive counts low while pending markers carried the horde).
    while (en.pending.length > 12) en._removePending(en.pending.length - 1, false);
    const types = [
      'trooper', 'scout', 'rammer', 'brute', 'bomber', 'cinder',
      'mirage', 'watcher', 'vulture', 'underminer', 'harpooner', 'gnat',
    ];
    for (let i = 0; i < 80 && en.pending.length < 12; i++) {
      const type = types[i % types.length];
      const pos = g._pickHoldSpawn(type);
      if (!pos) continue;
      en._queueSpawn(type, pos, 0.42, { suppressWarning: true });
    }
    const out = {
      alive: en.count,
      pending: en.pending.length,
      coreCleared: !!en.areaAtZ(g.world.target.z)?.cleared,
    };
    // Track rAF gaps from the hold completion through the materialisation ramp.
    const gaps = [];
    const gT0 = performance.now();
    let gLast = gT0;
    const tracker = { gaps, stop: false };
    window.__pendingGapTracker = tracker;
    const track = () => {
      const now = performance.now();
      gaps.push([Math.round(now - gT0), +(now - gLast).toFixed(1), g.state]);
      gLast = now;
      if (!tracker.stop) requestAnimationFrame(track);
    };
    requestAnimationFrame(track);
    bp.setHoldProgress(1);
    return out;
  });
  const pendingPan = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    let guard = 0;
    while (g.state !== 'cleared' && guard < 300) {
      await new Promise((r) => setTimeout(r, 5));
      guard++;
    }
    if (g.state !== 'cleared') return { error: 'not-cleared', state: g.state, samples: [] };
    const samples = [];
    const t0 = performance.now();
    while (g.state === 'cleared' && performance.now() - t0 < 5600) {
      const ex = g._extraction;
      samples.push({
        t: +g.clearTimer.toFixed(2),
        alive: en.count,
        pending: en.pending.length,
        total: en.count + en.pending.length,
        topUpQueued: ex ? ex.topUpQueued : 0,
        playerInBeam: ex ? ex.playerInBeam : false,
        beamDist: ex ? ex.beamDist : 999,
        camOffsetXZ: ex ? ex.camOffsetXZ : 999,
      });
      await new Promise((r) => setTimeout(r, 90));
    }
    const tracker = window.__pendingGapTracker;
    if (tracker) tracker.stop = true;
    await new Promise((r) => setTimeout(r, 50));
    const gaps = tracker ? tracker.gaps : [];
    const maxGap = gaps.reduce((m, row) => Math.max(m, row[1]), 0);
    const worstGaps = [...gaps].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const ov = document.getElementById('overlay-victory');
    return {
      samples,
      endState: g.state,
      overlay: !!ov && ov.classList.contains('active'),
      maxGap,
      worstGaps,
      frames: gaps.length,
    };
  });
  const pendingSamples = pendingPan.samples || [];
  const pendingMinAlive = pendingSamples.length ? Math.min(...pendingSamples.map((s) => s.alive)) : 0;
  const pendingLate = pendingSamples.filter((s) => s.t >= 2.0);
  const pendingLateMinAlive = pendingLate.length ? Math.min(...pendingLate.map((s) => s.alive)) : 0;
  const pendingMaxTotal = pendingSamples.length ? Math.max(...pendingSamples.map((s) => s.total)) : 0;
  const pendingMaxQueued = pendingSamples.length ? Math.max(...pendingSamples.map((s) => s.topUpQueued)) : 0;
  const rampSample = pendingSamples.find((s) => s.alive >= 18);
  const rampT = rampSample ? rampSample.t : 99;
  check(
    'regression: Core cleared + pending-heavy low-alive hold finish ramps to horde >=18 with no freeze',
    clearedSetup.coreCleared &&
      clearedHold.ok &&
      pendingBefore.coreCleared &&
      pendingBefore.alive <= 4 &&
      pendingBefore.pending >= 12 &&
      rampT <= 1.9 &&
      pendingPan.maxGap <= 400,
    `core=${clearedSetup.coreCleared} hold=${clearedHold.ok} before=${JSON.stringify(pendingBefore)} rampT=${rampT}s maxGap=${pendingPan.maxGap}ms worst=${JSON.stringify(pendingPan.worstGaps)}`,
  );
  check(
    'regression: pending-heavy pan stays >=18 alive after ramp-up, rides the beam, bounded, reaches victory',
    pendingSamples.length >= 15 &&
      pendingLate.length >= 12 &&
      pendingLateMinAlive >= 18 &&
      pendingMaxTotal <= 40 &&
      pendingMaxQueued <= 26 &&
      pendingSamples.every((s) => s.playerInBeam && s.beamDist <= 2.4 && s.camOffsetXZ <= 0.35) &&
      pendingPan.endState === 'victory' &&
      pendingPan.overlay,
    `samples=${pendingSamples.length} lateMinAlive=${pendingLateMinAlive} maxTotal=${pendingMaxTotal} queued=${pendingMaxQueued} frames=${pendingPan.frames} end=${pendingPan.endState} overlay=${pendingPan.overlay}`,
  );

  // ======================================================================
  // 5. Regression: late-pan air enemies settle into the low 4-11m band
  // ======================================================================
  await startMode(page, 'medium');
  await isolateField(page);
  const airPan = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const t = g.world.target;
    bp.setPlayer(0, t.z, 0, 0);
    bp.forceWin();
    if (g.state !== 'cleared') return { error: 'forceWin failed', state: g.state };
    while (g.state === 'cleared' && g.clearTimer < 1.25) {
      await new Promise((r) => setTimeout(r, 25));
    }
    if (g.state !== 'cleared') return { error: 'pan ended early', state: g.state };
    const types = ['mirage', 'watcher', 'vulture', 'carrier', 'null', 'sower'];
    const spawned = [];
    for (let i = 0; i < types.length; i++) {
      const type = types[i];
      const ang = (i / types.length) * Math.PI * 2 + 0.4;
      const x = t.x + Math.cos(ang) * 22;
      const z = t.z + Math.sin(ang) * 22;
      const id = bp.spawnEnemy(type, x, 22, z);
      if (id != null) spawned.push({ id, type });
    }
    await new Promise((r) => setTimeout(r, 90));
    const samples = [];
    const t0 = performance.now();
    while (g.state === 'cleared' && performance.now() - t0 < 3200) {
      const air = [];
      for (const e of en.enemies) {
        if (!e.alive) continue;
        const sp = spawned.find((s) => s.id === e.id);
        if (!sp) continue;
        const dx = e.pos.x - t.x;
        const dz = e.pos.z - t.z;
        const len = Math.hypot(dx, dz);
        const fx = -Math.sin(e.yaw);
        const fz = -Math.cos(e.yaw);
        air.push({
          id: e.id,
          type: e.typeId,
          y: +e.pos.y.toFixed(2),
          d: +len.toFixed(2),
          face: len > 0.5 ? (fx * -dx + fz * -dz) / len : 1,
          finite: Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y) && Number.isFinite(e.pos.z),
        });
      }
      samples.push({ t: +g.clearTimer.toFixed(2), air });
      await new Promise((r) => setTimeout(r, 90));
    }
    return { samples, spawned, endState: g.state };
  });
  const airSamples = airPan.samples || [];
  const airYs = airSamples.flatMap((s) => s.air.map((a) => a.y));
  const airFaces = airSamples.flatMap((s) => s.air.map((a) => a.face));
  const airFinite = airSamples.every((s) => s.air.every((a) => a.finite));
  const airTypesSeen = new Set(airSamples.flatMap((s) => s.air.map((a) => a.type)));
  const airFirst = airSamples[0] ? airSamples[0].air : [];
  const airLast = airSamples[airSamples.length - 1] ? airSamples[airSamples.length - 1].air : [];
  const airLastById = Object.fromEntries(airLast.map((a) => [a.id, a]));
  let airMatched = 0;
  let airEarlier = 0;
  let airLater = 0;
  let airDecreased = 0;
  for (const a of airFirst) {
    const b = airLastById[a.id];
    if (!b) continue;
    airMatched++;
    airEarlier += a.d;
    airLater += b.d;
    if (b.d < a.d - 0.2) airDecreased++;
  }
  const airMeanFace = airFaces.length ? airFaces.reduce((a, b) => a + b, 0) / airFaces.length : 0;
  check(
    'regression: late-pan air enemies settle within the 4-11m band',
    airPan.spawned &&
      airPan.spawned.length === 6 &&
      airSamples.length >= 8 &&
      airYs.length > 0 &&
      Math.min(...airYs) >= 3.5 &&
      Math.max(...airYs) <= 11 &&
      airFinite &&
      airTypesSeen.size === 6,
    `samples=${airSamples.length} y=[${airYs.length ? Math.min(...airYs).toFixed(2) : 'n/a'}, ${airYs.length ? Math.max(...airYs).toFixed(2) : 'n/a'}] types=${[...airTypesSeen].join(',')} finite=${airFinite}`,
  );
  check(
    'regression: late-pan air enemies face the beacon and converge inward',
    airMatched >= 6 &&
      airLater / Math.max(1, airMatched) < airEarlier / Math.max(1, airMatched) - 1.0 &&
      airDecreased === airMatched &&
      airMeanFace > 0.8,
    `matched=${airMatched} mean ${(airEarlier / Math.max(1, airMatched)).toFixed(1)}m -> ${(airLater / Math.max(1, airMatched)).toFixed(1)}m decreased=${airDecreased}/${airMatched} faceDot=${airMeanFace.toFixed(2)}`,
  );

  // ======================================================================
  // 6. Regression: finale surge bursts even when the field is prefilled near cap
  // ======================================================================
  await startMode(page, 'medium');
  await isolateField(page);
  const prefill = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const t = g.world.target;
    const normalCap = g._finaleHordeCap(); // 28 on MEDIUM
    // Prefill the courtyard with alive units up to the normal finale hold cap
    // before entering the beacon so the hold's opening wave is blocked by the cap.
    let placed = 0;
    for (let i = 0; i < normalCap; i++) {
      const ang = (i / normalCap) * Math.PI * 2;
      const r = 10 + (i % 5) * 3.2;
      const x = Math.max(-40, Math.min(40, t.x + Math.cos(ang) * r));
      const z = Math.max(g.world.zMin + 4, Math.min(g.world.zMax - 4, t.z + Math.sin(ang) * r));
      const id = bp.spawnEnemy(i % 4 === 0 ? 'scout' : 'trooper', x, null, z);
      if (id != null) placed++;
    }
    const prefilledTotal = en.count + en.pending.length;
    bp.setPlayer(0, t.z, 0, 0);
    const th = performance.now();
    while (performance.now() - th < 1500 && !(g.hold.active && g.state === 'playing')) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const holdActive = g.hold.active && g.state === 'playing';
    const holdQueued = en.pending.length;
    bp.setHoldProgress(0.8); // timeLeft ~10.8s -> crosses the 10.5s finale window shortly
    const t0 = performance.now();
    while (performance.now() - t0 < 2200 && !g.hold.finaleTriggered) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const trigMs = Math.round(performance.now() - t0);
    // Field size at the instant the surge opens (includes the authored 50% wave
    // carrier boss queued by the progress jump).
    const triggerTotal = en.count + en.pending.length;
    const tStart = performance.now();
    let firstAddMs = -1;
    let maxTotal = triggerTotal;
    let maxPending = 0;
    let maxAlive = en.count;
    let addedMax = 0;
    while (performance.now() - tStart < 2000) {
      const total = en.count + en.pending.length;
      maxTotal = Math.max(maxTotal, total);
      maxPending = Math.max(maxPending, en.pending.length);
      maxAlive = Math.max(maxAlive, en.count);
      addedMax = Math.max(addedMax, total - triggerTotal);
      if (firstAddMs < 0 && total > triggerTotal) firstAddMs = Math.round(performance.now() - tStart);
      await new Promise((r) => setTimeout(r, 40));
    }
    return {
      normalCap,
      surgeCap: g._finaleSurgeCap(),
      placed,
      prefilledTotal,
      triggerTotal,
      trigMs,
      triggered: !!g.hold.finaleTriggered,
      surge: !!g.hold.finaleSurge,
      holdActive,
      holdQueued,
      spawned: g.hold.finaleSpawned || 0,
      firstAddMs,
      addedMax,
      maxTotal,
      maxPending,
      maxAlive,
    };
  });
  check(
    'surge at cap: field prefilled to normal finale cap still triggers the surge',
    prefill.holdActive &&
      prefill.holdQueued === 0 &&
      prefill.triggered &&
      prefill.surge &&
      prefill.placed === prefill.normalCap &&
      prefill.prefilledTotal === prefill.normalCap &&
      prefill.triggerTotal >= prefill.normalCap &&
      prefill.surgeCap === 38,
    `placed=${prefill.placed} prefilled=${prefill.prefilledTotal} holdQueued=${prefill.holdQueued} triggerTotal=${prefill.triggerTotal}/${prefill.normalCap} surgeCap=${prefill.surgeCap} trig=${prefill.trigMs}ms`,
  );
  check(
    'surge at cap: immediate kickoff batch adds extra units within ~1-2s',
    prefill.firstAddMs >= 0 && prefill.firstAddMs <= 1200 && prefill.addedMax >= 2 && prefill.spawned >= 2,
    `firstAdd=${prefill.firstAddMs}ms added=${prefill.addedMax} spawned=${prefill.spawned} triggerTotal=${prefill.triggerTotal} maxTotal=${prefill.maxTotal}`,
  );
  check(
    'surge at cap: alive+pending stays bounded (<= 40) with pending <= 12',
    prefill.maxTotal <= 40 && prefill.maxPending <= 12 && prefill.maxAlive <= 40,
    `maxTotal=${prefill.maxTotal} maxAlive=${prefill.maxAlive} maxPending=${prefill.maxPending} spawned=${prefill.spawned}`,
  );

  const tuning = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const out = {};
    for (const mode of ['easy', 'medium', 'hard']) {
      bp.setDifficulty(mode);
      out[mode] = { cap: g._finaleHordeCap(), sec: g._finaleHordeSeconds() };
    }
    bp.setDifficulty('medium');
    return out;
  });
  check(
    'finale tuning: EASY shorter/lower cap, MEDIUM/HARD caps in 26-38 range',
    tuning.easy.sec < tuning.medium.sec &&
      tuning.easy.sec < tuning.hard.sec &&
      tuning.easy.cap >= 22 &&
      tuning.easy.cap <= 26 &&
      tuning.medium.cap >= 26 &&
      tuning.medium.cap <= 30 &&
      tuning.hard.cap >= 32 &&
      tuning.hard.cap <= 38,
    JSON.stringify(tuning),
  );

  check('zero console/page errors', pageErrors.length === 0 && consoleErrors.length === 0, [...pageErrors, ...consoleErrors].slice(0, 3).join(' | '));
} catch (err) {
  failed++;
  console.log(`FAIL  test crashed :: ${err && err.stack ? err.stack : err}`);
} finally {
  await browser.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
