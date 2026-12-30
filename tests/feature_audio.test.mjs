// Verifies the cinematic SFX overhaul in src/audio.js:
//  - pre-ready calls are safe no-ops; live boot/start unlocks a running context
//  - every new optional hook exists and triggers without console/page errors
//  - voice caps bound stacked explosions; tails clean up with no runaway growth
//  - live master output stays below clipping (AnalyserNode tap)
//  - mute + music stop/start + run reset keep working
//  - OfflineAudioContext renders report peak/RMS/low-band energy/tail length
//    for explosion sizes, megaExplosion, weapons and optional hooks
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? '  [' + detail + ']' : ''}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? '  [' + detail + ']' : ''}`);
  }
}

const NEW_METHODS = ['arcOverload', 'railShot', 'gravityPulse', 'thunder', 'geyser', 'districtPulse'];
const LIVE_METHODS = [
  'explosion', 'megaExplosion', 'fire', 'grenadeLaunch', 'seekerLaunch', 'laserShot',
  'enemyShot', 'enemyDown', 'critterPop', 'artilleryFire', 'giantStomp', 'rocketeerLaunch',
  ...NEW_METHODS,
];

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

try {
  // =======================================================================
  // 1) LIVE PAGE: boot, pre-ready safety, unlock, stress/caps, clip, mute
  // =======================================================================
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push('PAGE ' + String(e.message || e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push('CONSOLE ' + m.text());
  });
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });

  const preReady = await page.evaluate((methods) => {
    const audio = window.__BREAKPOINT__.game.audio;
    const before = audio.getDebugStats();
    const errors = [];
    for (const m of methods) {
      try {
        if (m === 'explosion') audio.explosion(0, 1, 1.5, 'car');
        else if (m === 'megaExplosion') audio.megaExplosion(0, 1);
        else if (typeof audio[m] === 'function') audio[m]();
        else errors.push(m + ': missing');
        try { audio[m]?.(); } catch (err) { errors.push(m + ': ' + err.message); }
      } catch (err) {
        errors.push(m + ': ' + String(err && err.message ? err.message : err));
      }
    }
    return { before, after: audio.getDebugStats(), errors };
  }, LIVE_METHODS);
  check('calls before audio ready are safe no-ops', preReady.errors.length === 0 && preReady.before.ready === false && preReady.after.ready === false && preReady.after.createdSfx === 0,
    `errors=${preReady.errors.length} ready=${preReady.after.ready} created=${preReady.after.createdSfx}`);

  // Click to satisfy gesture/unlock policy, then start a medium run.
  await page.mouse.click(640, 400);
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 15000 });
  await page.waitForFunction(() => {
    const a = window.__BREAKPOINT__.game.audio;
    return a && a.ready && a.ctx && a.ctx.state === 'running';
  }, null, { timeout: 8000 });

  const unlocked = await page.evaluate((methods) => {
    const audio = window.__BREAKPOINT__.game.audio;
    const missing = methods.filter((m) => typeof audio[m] !== 'function');
    const stats = audio.getDebugStats();
    return { missing, stats, ctxState: audio.ctx.state, sampleRate: audio.ctx.sampleRate };
  }, LIVE_METHODS);
  check('audio engine boots with running AudioContext', unlocked.ctxState === 'running' && unlocked.stats.ready === true,
    `state=${unlocked.ctxState} sr=${unlocked.sampleRate}`);
  check('all weapon/hook methods exist on AudioEngine', unlocked.missing.length === 0, `missing=${unlocked.missing.join(',') || 'none'}`);
  check('master compressor + safety limiter active (gain 0.6)', unlocked.stats.hasCompressor && unlocked.stats.hasLimiter && Math.abs(unlocked.stats.masterGain - 0.6) < 0.02,
    `comp=${unlocked.stats.hasCompressor} limiter=${unlocked.stats.hasLimiter} gain=${unlocked.stats.masterGain.toFixed(3)}`);

  const liveTrigger = await page.evaluate(async (methods) => {
    const audio = window.__BREAKPOINT__.game.audio;
    const errors = [];
    const deltas = {};
    const run = async (name, fn) => {
      const before = audio.getDebugStats().createdSfx;
      try { fn(); } catch (err) { errors.push(name + ': ' + String(err && err.message ? err.message : err)); }
      await new Promise((r) => setTimeout(r, 45));
      deltas[name] = audio.getDebugStats().createdSfx - before;
    };
    await run('explosion_sz1', () => audio.explosion(0, 1, 1));
    await run('explosion_sz1.5', () => audio.explosion(4, 1.1, 1.5));
    await run('explosion_sz2.4', () => audio.explosion(0, 1.24, 2.4));
    await run('g_rocket', () => audio.fire());
    await run('g_grenade', () => audio.grenadeLaunch());
    await run('g_seeker', () => audio.seekerLaunch());
    await run('g_laser', () => audio.laserShot());
    await run('g_enemy_heavy', () => audio.enemyShot(true));
    await run('g_enemy_down', () => audio.enemyDown(true));
    await run('artilleryFire', () => audio.artilleryFire());
    await run('giantStomp', () => audio.giantStomp(1));
    await run('critterPop', () => audio.critterPop(1));
    await run('rocketeerLaunch', () => audio.rocketeerLaunch());
    for (const m of ['arcOverload', 'railShot', 'gravityPulse', 'thunder', 'geyser', 'districtPulse']) {
      await run(m, () => audio[m]());
    }
    await run('megaExplosion', () => audio.megaExplosion(6, 1));
    await new Promise((r) => setTimeout(r, 120));
    const stats = audio.getDebugStats();
    return { errors, deltas, stats };
  }, LIVE_METHODS);
  const triggerFails = Object.entries(liveTrigger.deltas).filter(([, d]) => d <= 0).map(([k]) => k);
  check('live triggers create SFX voices with no exceptions', liveTrigger.errors.length === 0 && triggerFails.length === 0,
    `errors=${liveTrigger.errors.length} zeroDelta=${triggerFails.join(',') || 'none'}`);
  check('live voice pool bounded (<=128) during busy sequence', liveTrigger.stats.activeSfx <= 128 && liveTrigger.stats.peakActiveSfx <= 128,
    `active=${liveTrigger.stats.activeSfx} peak=${liveTrigger.stats.peakActiveSfx} dropped=${liveTrigger.stats.droppedSfx}`);

  // Live output tap: AnalyserNode on the final master output while blasting.
  const clipProbe = await page.evaluate(async () => {
    const audio = window.__BREAKPOINT__.game.audio;
    const analyser = audio.createOutputAnalyser(2048);
    if (!analyser) return { ok: false, peak: 0 };
    const buf = new Float32Array(analyser.fftSize);
    let peak = 0;
    let samples = 0;
    audio.explosion(0, 1.35, 2.4);
    await new Promise((r) => setTimeout(r, 25));
    audio.megaExplosion(0, 1.15);
    for (let i = 0; i < 70; i++) {
      await new Promise((r) => setTimeout(r, 20));
      analyser.getFloatTimeDomainData(buf);
      for (let k = 0; k < buf.length; k++) {
        const a = Math.abs(buf[k]);
        if (a > peak) peak = a;
        samples++;
      }
    }
    return { ok: true, peak, samples, stats: audio.getDebugStats() };
  });
  check('live master output does not clip (AnalyserNode peak < 0.99)', clipProbe.ok && clipProbe.peak > 0.03 && clipProbe.peak < 0.99,
    `peak=${clipProbe.peak.toFixed(3)} samples=${clipProbe.samples} active=${clipProbe.stats?.activeSfx}`);

  // Hard simultaneous stress to exercise caps.
  const stress = await page.evaluate(() => {
    const audio = window.__BREAKPOINT__.game.audio;
    const before = audio.getDebugStats();
    const errors = [];
    try {
      for (let i = 0; i < 24; i++) audio.explosion(0, 1.4, 2.4, i % 3 === 0 ? 'car' : i % 3 === 1 ? 'barrel' : null);
      for (let i = 0; i < 4; i++) audio.megaExplosion(0, 1.2);
      for (const m of ['arcOverload', 'railShot', 'gravityPulse', 'thunder', 'geyser', 'districtPulse', 'fire', 'artilleryFire', 'giantStomp', 'enemyDown']) {
        audio[m]();
      }
    } catch (err) {
      errors.push(String(err && err.stack ? err.stack : err));
    }
    return { before, stats: audio.getDebugStats(), errors };
  });
  check('explosion spam hits voice cap without errors or runaway nodes',
    stress.errors.length === 0 && stress.stats.peakActiveSfx <= 128 && stress.stats.activeSfx <= 128 && stress.stats.droppedSfx > stress.before.droppedSfx,
    `peak=${stress.stats.peakActiveSfx} active=${stress.stats.activeSfx} dropped=${stress.stats.droppedSfx}`);

  // Wait out the longest tail (~3.8 s) and confirm every tracked voice cleaned up.
  // Pause the run so background enemies/district events cannot schedule new SFX
  // while we measure that the stress burst's own voices and tails drain.
  await page.evaluate(() => window.__BREAKPOINT__.game.pauseRun());
  let settled = null;
  try {
    await page.waitForFunction(() => {
      const stats = window.__BREAKPOINT__.game.audio.getDebugStats();
      return stats.activeSfx === 0 && stats.activeTails === 0;
    }, null, { timeout: 10000 });
  } catch (err) {}
  settled = await page.evaluate(() => {
    const audio = window.__BREAKPOINT__.game.audio;
    const stats = audio.getDebugStats();
    return { ...stats, pruneTimerPending: audio._sfxPruneTimer !== null };
  });
  check('SFX tails finish and clean up (no runaway voices/timers)', settled.activeSfx === 0 && settled.activeTails === 0 && settled.peakActiveSfx <= 128 && settled.pruneTimerPending === false,
    `active=${settled.activeSfx} tails=${settled.activeTails} timer=${settled.pruneTimerPending} created=${settled.createdSfx} peak=${settled.peakActiveSfx}`);

  // Mute / unmute.
  await page.evaluate(() => window.__BREAKPOINT__.game.audio.setMuted(true));
  await page.waitForTimeout(180);
  const mutedStats = await page.evaluate(() => window.__BREAKPOINT__.game.audio.getDebugStats());
  await page.evaluate(() => window.__BREAKPOINT__.game.audio.setMuted(false));
  await page.waitForTimeout(180);
  const unmutedStats = await page.evaluate(() => window.__BREAKPOINT__.game.audio.getDebugStats());
  check('mute silences master and unmute restores gain', mutedStats.muted === true && mutedStats.masterGain < 0.05 && unmutedStats.muted === false && unmutedStats.masterGain > 0.5,
    `mutedGain=${mutedStats.masterGain.toFixed(3)} unmutedGain=${unmutedStats.masterGain.toFixed(3)}`);

  // Music reset (stop/start) + run reset keep audio alive.
  const musicReset = await page.evaluate(async () => {
    const audio = window.__BREAKPOINT__.game.audio;
    const stopped = audio.stopMusic();
    await new Promise((r) => setTimeout(r, 60));
    const stoppedPlaying = audio.musicPlaying;
    const started = audio.startMusic();
    await new Promise((r) => setTimeout(r, 120));
    return { stopped, stoppedPlaying, started, playing: audio.musicPlaying, ready: audio.ready };
  });
  check('music stop/start reset works with live audio context', musicReset.stopped === false && musicReset.stoppedPlaying === false && musicReset.started === true && musicReset.playing === true && musicReset.ready === true,
    `stopped=${musicReset.stopped} started=${musicReset.started} playing=${musicReset.playing}`);

  const runReset = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    await new Promise((r) => setTimeout(r, 260));
    const audio = bp.game.audio;
    return { state: bp.state().state, ready: audio.ready, ctxState: audio.ctx ? audio.ctx.state : 'none', stats: audio.getDebugStats() };
  });
  check('run reset/restart keeps audio ready and bounded', runReset.state === 'playing' && runReset.ready === true && runReset.ctxState === 'running' && runReset.stats.activeSfx <= 128,
    `state=${runReset.state} ctx=${runReset.ctxState} active=${runReset.stats.activeSfx}`);

  check('zero console/page errors in live pass', pageErrors.length === 0 && consoleErrors.length === 0,
    `pageErrors=${pageErrors.length} consoleErrors=${consoleErrors.length}${pageErrors.concat(consoleErrors).slice(0, 3).map((e) => ' | ' + e).join('')}`);

  // =======================================================================
  // 2) OFFLINE RENDER: peak/RMS/low-band energy/tail measurements
  // =======================================================================
  const bundle = await build({
    entryPoints: [path.join(ROOT, 'src/audio.js')],
    bundle: true,
    format: 'iife',
    globalName: 'AudioTest',
    write: false,
    target: 'es2020',
    logLevel: 'silent',
  });
  const offlinePage = await browser.newPage();
  const offlineErrors = [];
  offlinePage.on('pageerror', (e) => offlineErrors.push('PAGE ' + String(e.message || e)));
  offlinePage.on('console', (m) => {
    if (m.type() === 'error') offlineErrors.push('CONSOLE ' + m.text());
  });
  await offlinePage.goto('about:blank');
  await offlinePage.addScriptTag({ content: bundle.outputFiles[0].text });

  const measured = await offlinePage.evaluate(async () => {
    const SR = 44100;
    function analyze(buffer) {
      const L = buffer.getChannelData(0);
      const R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
      const n = buffer.length;
      // RBJ 2nd-order lowpass @ 160 Hz to measure sub/low energy share.
      const w0 = 2 * Math.PI * 160 / SR;
      const alpha = Math.sin(w0) / (2 * 0.70710678);
      const cosw = Math.cos(w0);
      const b0 = (1 - cosw) / 2, b1 = 1 - cosw, b2 = (1 - cosw) / 2;
      const a0 = 1 + alpha, a1 = -2 * cosw, a2 = 1 - alpha;
      // RBJ 2nd-order highpass @ 1500 Hz to measure distance HF loss.
      const wh = 2 * Math.PI * 1500 / SR;
      const ah = Math.sin(wh) / (2 * 0.70710678);
      const cosh = Math.cos(wh);
      const hb0 = (1 + cosh) / 2, hb1 = -(1 + cosh), hb2 = (1 + cosh) / 2;
      const ha0 = 1 + ah, ha1 = -2 * cosh, ha2 = 1 - ah;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      let hx1 = 0, hx2 = 0, hy1 = 0, hy2 = 0;
      let peak = 0, clipSamples = 0, sumSq = 0, lowSq = 0, highSq = 0;
      let winSq = 0, winN = 0;
      const env = [];
      const win = Math.floor(SR * 0.05);
      for (let i = 0; i < n; i++) {
        const l = L[i] || 0, r = R[i] || 0;
        const m = 0.5 * (l + r);
        const a = Math.max(Math.abs(l), Math.abs(r));
        if (a > peak) peak = a;
        if (a >= 0.995) clipSamples++;
        sumSq += m * m;
        const y = (b0 * m + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
        x2 = x1; x1 = m; y2 = y1; y1 = y;
        lowSq += y * y;
        const hy = (hb0 * m + hb1 * hx1 + hb2 * hx2 - ha1 * hy1 - ha2 * hy2) / ha0;
        hx2 = hx1; hx1 = m; hy2 = hy1; hy1 = hy;
        highSq += hy * hy;
        winSq += m * m; winN++;
        if (winN >= win) {
          env.push(Math.sqrt(winSq / winN));
          winSq = 0; winN = 0;
        }
      }
      const rms = Math.sqrt(sumSq / n);
      const lowRms = Math.sqrt(lowSq / n);
      const highRms = Math.sqrt(highSq / n);
      const thresh = Math.max(0.0012, rms * 0.05);
      let last = 0;
      for (let i = 0; i < env.length; i++) if (env[i] > thresh) last = i;
      return {
        peak: +peak.toFixed(4),
        clipSamples,
        rms: +rms.toFixed(4),
        lowRms: +lowRms.toFixed(4),
        lowRatio: +(lowRms / (rms || 1)).toFixed(3),
        highRatio: +(highRms / (rms || 1)).toFixed(3),
        tailSec: +((last + 1) * 0.05).toFixed(2),
      };
    }
    async function render(name, dur, fn) {
      const off = new OfflineAudioContext(2, Math.ceil(SR * dur), SR);
      const engine = new AudioTest.AudioEngine({ context: off });
      engine.init();
      fn(engine, off);
      const buf = await off.startRendering();
      const a = analyze(buf);
      const stats = engine.getDebugStats();
      return { name, ...a, created: stats.createdSfx, dropped: stats.droppedSfx, active: stats.activeSfx };
    }
    async function renderAvg(name, count, dur, fn) {
      const acc = { peak: 0, rms: 0, lowRms: 0, lowRatio: 0, highRatio: 0, tailSec: 0, created: 0 };
      let clipSamples = 0, dropped = 0, active = 0;
      for (let i = 0; i < count; i++) {
        const r = await render(name, dur, fn);
        for (const k of Object.keys(acc)) acc[k] += r[k];
        clipSamples += r.clipSamples;
        dropped += r.dropped;
        active += r.active;
      }
      return {
        name,
        peak: +(acc.peak / count).toFixed(4),
        clipSamples,
        rms: +(acc.rms / count).toFixed(4),
        lowRms: +(acc.lowRms / count).toFixed(4),
        lowRatio: +(acc.lowRatio / count).toFixed(3),
        highRatio: +(acc.highRatio / count).toFixed(3),
        tailSec: +(acc.tailSec / count).toFixed(2),
        created: +(acc.created / count).toFixed(1),
        dropped,
        active,
      };
    }
    async function variation() {
      const make = async () => {
        const off = new OfflineAudioContext(2, Math.ceil(SR * 2.2), SR);
        const engine = new AudioTest.AudioEngine({ context: off });
        engine.init();
        engine.explosion(0, 1, 1);
        const buf = await off.startRendering();
        const L = buf.getChannelData(0), R = buf.getChannelData(1);
        const out = new Float32Array(L.length);
        for (let i = 0; i < L.length; i++) out[i] = 0.5 * (L[i] + R[i]);
        return out;
      };
      const a = await make();
      const b = await make();
      let sq = 0, ref = 0, diff = 0;
      for (let i = 0; i < a.length; i++) {
        ref += a[i] * a[i];
        const d = a[i] - b[i];
        diff += d * d;
      }
      return +(Math.sqrt(diff / Math.max(1e-9, ref))).toFixed(3);
    }
    const out = {};
    out.explosion_sz1 = await renderAvg('explosion_sz1', 3, 3.2, (e) => e.explosion(0, 1, 1));
    out.explosion_sz1_5 = await renderAvg('explosion_sz1.5', 2, 3.8, (e) => e.explosion(0, 1, 1.5));
    out.explosion_sz2_4 = await renderAvg('explosion_sz2.4', 3, 4.4, (e) => e.explosion(0, 1.24, 2.4));
    out.explosion_car = await render('explosion_car', 4.0, (e) => e.explosion(0, 1.24, 1.4));
    out.explosion_barrel = await render('explosion_barrel', 4.0, (e) => e.explosion(0, 1.16, 1.3));
    out.explosion_cluster = await render('explosion_cluster', 4.2, (e) => e.explosion(0, 1.02, 1.12));
    out.explosion_seeker = await render('explosion_seeker', 4.0, (e) => e.explosion(0, 1.12, 1.12));
    out.explosion_grenade = await render('explosion_grenade', 4.0, (e) => e.explosion(0, 1.3, 1.5));
    out.explosion_far = await renderAvg('explosion_far', 3, 3.2, (e) => e.explosion(60, 1, 1));
    out.megaExplosion = await renderAvg('megaExplosion', 2, 4.8, (e) => e.megaExplosion(0, 1));
    out.megaExplosion_far = await render('megaExplosion_far', 4.8, (e) => e.megaExplosion(65, 1));
    out.fire = await render('fire', 2.4, (e) => e.fire());
    out.grenadeLaunch = await render('grenadeLaunch', 2.6, (e) => e.grenadeLaunch());
    out.seekerLaunch = await render('seekerLaunch', 2.6, (e) => e.seekerLaunch());
    out.laserShot = await render('laserShot', 1.0, (e) => e.laserShot());
    out.artilleryFire = await render('artilleryFire', 2.4, (e) => e.artilleryFire());
    out.giantStomp = await render('giantStomp', 2.4, (e) => e.giantStomp(1));
    out.enemyDown = await render('enemyDown', 2.2, (e) => e.enemyDown(true));
    out.critterPop = await render('critterPop', 1.2, (e) => e.critterPop(1));
    out.arcOverload = await render('arcOverload', 3.0, (e) => e.arcOverload());
    out.railShot = await render('railShot', 2.4, (e) => e.railShot());
    out.gravityPulse = await render('gravityPulse', 3.4, (e) => e.gravityPulse());
    out.thunder = await render('thunder', 4.0, (e) => e.thunder());
    out.geyser = await render('geyser', 2.8, (e) => e.geyser());
    out.districtPulse = await render('districtPulse', 4.2, (e) => e.districtPulse());
    out.variation = await variation();
    return out;
  });

  check('zero console/page errors in offline render pass', offlineErrors.length === 0, `errors=${offlineErrors.length}`);

  const all = Object.values(measured).filter((v) => typeof v === 'object');
  const zeroCreated = all.filter((m) => m.created <= 0 || m.dropped !== 0 || m.active !== 0).map((m) => m.name);
  const clipped = all.filter((m) => m.clipSamples !== 0 || !(m.peak > 0.0005) || !(m.peak < 0.99)).map((m) => `${m.name}:${m.peak}/${m.clipSamples}`);
  check('every offline render creates bounded voices and cleans up', zeroCreated.length === 0, `issues=${zeroCreated.join(',') || 'none'}`);
  check('no rendered method clips (peak < 0.99, zero clipped samples)', clipped.length === 0, `issues=${clipped.join(',') || 'none'}`);

  const sz1 = measured.explosion_sz1;
  const sz15 = measured.explosion_sz1_5;
  const sz24 = measured.explosion_sz2_4;
  const mega = measured.megaExplosion;

  check('explosion size 1 is low-heavy with multi-layer count and debris tail',
    sz1.created >= 15 && sz1.lowRatio >= 0.65 && sz1.rms >= 0.02 && sz1.tailSec >= 0.5,
    `created=${sz1.created} peak=${sz1.peak} rms=${sz1.rms} lowRatio=${sz1.lowRatio} tail=${sz1.tailSec}s`);

  check('explosion size scaling grows loudness, sub energy, tail and layer count',
    sz24.peak > sz1.peak * 1.2 && sz24.rms > sz1.rms * 1.2 && sz24.tailSec > sz1.tailSec * 1.3 && sz24.created > sz1.created * 1.3 && sz15.peak > sz1.peak * 1.02 && sz15.created > sz1.created,
    `sz1(peak=${sz1.peak},rms=${sz1.rms},tail=${sz1.tailSec},n=${sz1.created}) sz1.5(peak=${sz15.peak},rms=${sz15.rms},n=${sz15.created}) sz2.4(peak=${sz24.peak},rms=${sz24.rms},tail=${sz24.tailSec},n=${sz24.created})`);

  check('megaExplosion is long, low-heavy, bounded node count and ~3-4s tail',
    mega.created >= 40 && mega.created <= 90 && mega.lowRatio >= 0.65 && mega.rms >= 0.045 && mega.tailSec >= 1.8 && mega.peak < 0.99,
    `created=${mega.created} peak=${mega.peak} rms=${mega.rms} lowRatio=${mega.lowRatio} tail=${mega.tailSec}s`);

  check('variation: repeated identical explosion calls are not identical waveforms',
    measured.variation > 0.1, `relativeDiff=${measured.variation}`);

  const flavorNames = ['explosion_car', 'explosion_barrel', 'explosion_cluster', 'explosion_seeker', 'explosion_grenade'];
  const flavorOk = flavorNames.every((k) => measured[k].created >= 20 && measured[k].lowRatio >= 0.55 && measured[k].tailSec >= 0.5);
  check('barrel/car/grenade/cluster/seeker flavors add distinct layers + tails',
    flavorOk,
    flavorNames.map((k) => `${k.replace('explosion_', '')}(n=${measured[k].created},low=${measured[k].lowRatio},tail=${measured[k].tailSec})`).join(' '));

  check('distance attenuates loudness and high frequencies (lowpass absorption)',
    measured.explosion_far.peak < sz1.peak * 0.75 && measured.explosion_far.rms < sz1.rms * 0.65 && measured.explosion_far.highRatio < sz1.highRatio && measured.explosion_far.lowRatio >= 0.6,
    `near(peak=${sz1.peak},rms=${sz1.rms},low=${sz1.lowRatio},high=${sz1.highRatio}) far(peak=${measured.explosion_far.peak},rms=${measured.explosion_far.rms},low=${measured.explosion_far.lowRatio},high=${measured.explosion_far.highRatio})`);

  check('rocket fire/grenade/seeker launches produce layered tails without clipping',
    measured.fire.created >= 8 && measured.fire.rms >= 0.008 && measured.fire.peak < 0.99 &&
    measured.grenadeLaunch.created >= 5 && measured.grenadeLaunch.peak < 0.99 &&
    measured.seekerLaunch.created >= 5 && measured.seekerLaunch.peak < 0.99,
    `fire(n=${measured.fire.created},peak=${measured.fire.peak},rms=${measured.fire.rms}) grenade(n=${measured.grenadeLaunch.created}) seeker(n=${measured.seekerLaunch.created})`);

  check('laserShot is brighter/less sub-heavy but still has layered body',
    measured.laserShot.created >= 6 && measured.laserShot.lowRatio < 0.7 && measured.laserShot.rms >= 0.001 && measured.laserShot.tailSec <= 0.3,
    `n=${measured.laserShot.created} peak=${measured.laserShot.peak} low=${measured.laserShot.lowRatio} tail=${measured.laserShot.tailSec}s`);

  check('artillery/giant stomp/death pop upgrades layer weight',
    measured.artilleryFire.created >= 7 && measured.artilleryFire.lowRatio >= 0.65 && measured.giantStomp.lowRatio >= 0.65 && measured.enemyDown.created >= 5 && measured.critterPop.created >= 5,
    `artillery(n=${measured.artilleryFire.created},low=${measured.artilleryFire.lowRatio}) stomp(low=${measured.giantStomp.lowRatio}) enemyDown(n=${measured.enemyDown.created}) critterPop(n=${measured.critterPop.created})`);

  const optional = ['arcOverload', 'railShot', 'gravityPulse', 'thunder', 'geyser', 'districtPulse'];
  const optionalOk = optional.every((k) => measured[k].created >= 8 && measured[k].rms >= 0.01 && measured[k].lowRatio >= 0.55 && measured[k].peak < 0.99);
  check('new optional hooks render strong bounded sub/energy effects',
    optionalOk,
    optional.map((k) => `${k}(n=${measured[k].created},peak=${measured[k].peak},low=${measured[k].lowRatio},tail=${measured[k].tailSec})`).join(' '));

  console.log('\nAUDIO MEASUREMENTS (OfflineAudioContext, post master compressor+limiter)');
  for (const key of ['explosion_sz1', 'explosion_sz1_5', 'explosion_sz2_4', 'explosion_car', 'explosion_barrel', 'explosion_cluster', 'explosion_seeker', 'explosion_grenade', 'explosion_far', 'megaExplosion', 'megaExplosion_far', 'fire', 'grenadeLaunch', 'seekerLaunch', 'laserShot', 'artilleryFire', 'giantStomp', 'enemyDown', 'critterPop', 'arcOverload', 'railShot', 'gravityPulse', 'thunder', 'geyser', 'districtPulse']) {
    const m = measured[key];
    console.log(`  ${key.padEnd(22)} peak=${String(m.peak).padEnd(6)} rms=${String(m.rms).padEnd(6)} low=${String(m.lowRms).padEnd(6)} lowRatio=${String(m.lowRatio).padEnd(5)} tail=${String(m.tailSec).padEnd(4)}s created=${m.created}`);
  }
  console.log(`  waveformVariation(relativeDiff)=${measured.variation}`);

  await offlinePage.close();
} finally {
  await browser.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
