// Final cleanup fixes regression test: run kill counters reset on restart
// (while checkpoint respawn preserves them), and victory debrief stats are
// clean after a restart. Run after `npm run build`: node tests/feature_final_fixes.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;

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

/** Real kill path: spawn a trooper + boss carrier, then run EnemySystem._killEnemy. */
async function killGroundAndBoss(page) {
  return page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const p = g.player.pos;
    const trooperId = bp.spawnEnemy('trooper', p.x + 8, null, p.z);
    const carrierId = bp.spawnEnemy('carrier', p.x + 14, null, p.z);
    const trooper = en.enemies.find((e) => e.id === trooperId);
    const carrier = en.enemies.find((e) => e.id === carrierId);
    const before = { kills: g.kills || 0, bossKills: g.bossKills || 0, score: g.score || 0 };
    if (trooper) en._killEnemy(trooper, true);
    if (carrier) en._killEnemy(carrier, true);
    await new Promise((r) => setTimeout(r, 120));
    return {
      spawned: !!trooper && !!carrier,
      before,
      after: { kills: g.kills || 0, bossKills: g.bossKills || 0, score: g.score || 0 },
      dbg: { kills: bp.state().kills, bossKills: bp.state().bossKills },
    };
  });
}

/** Force victory, fast-forward the cleared cinematic, and read the debrief DOM. */
async function readVictoryDebrief(page) {
  return page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.forceWin();
    const t0 = performance.now();
    while (g.state !== 'cleared' && performance.now() - t0 < 1200) {
      await new Promise((r) => setTimeout(r, 20));
    }
    if (g.state !== 'cleared') return { error: 'not-cleared', state: g.state };
    g.clearTimer = 6.0;
    const t1 = performance.now();
    while (g.state !== 'victory' && performance.now() - t1 < 1500) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const ov = document.getElementById('overlay-victory');
    return {
      state: g.state,
      overlay: !!ov && ov.classList.contains('active'),
      killsText: document.getElementById('victory-kills')?.textContent ?? null,
      bossesText: document.getElementById('victory-bosses')?.textContent ?? null,
      retriesText: document.getElementById('victory-retries')?.textContent ?? null,
    };
  });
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
  // 1. EASY flow: kills/bossKills count, restart resets them, debrief clean
  // ======================================================================
  await startMode(page, 'easy');
  const easyKill = await killGroundAndBoss(page);
  check(
    'easy: trooper + boss carrier kills increment kills/bossKills',
    easyKill.spawned &&
      easyKill.after.kills === easyKill.before.kills + 2 &&
      easyKill.after.bossKills === easyKill.before.bossKills + 1 &&
      easyKill.dbg.kills === 2 &&
      easyKill.dbg.bossKills === 1,
    `before=${JSON.stringify(easyKill.before)} after=${JSON.stringify(easyKill.after)} dbg=${JSON.stringify(easyKill.dbg)}`,
  );
  const easyRespawnEnabled = await page.evaluate(() => window.__BREAKPOINT__.game._hardCheckpointRespawnEnabled());
  check('easy: checkpoint respawn disabled as before', easyRespawnEnabled === false, `enabled=${easyRespawnEnabled}`);
  await startMode(page, 'easy');
  const easyReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    return { kills: s.kills, bossKills: s.bossKills, gameKills: bp.game.kills, gameBossKills: bp.game.bossKills };
  });
  check(
    'easy: restart (bp.start) resets run kills/bossKills to 0',
    easyReset.kills === 0 && easyReset.bossKills === 0 && easyReset.gameKills === 0 && easyReset.gameBossKills === 0,
    JSON.stringify(easyReset),
  );
  const easyVictory = await readVictoryDebrief(page);
  check(
    'easy: victory debrief after restart shows clean 0 kills / 0 bosses / 0 retries',
    easyVictory.overlay &&
      easyVictory.killsText === '0' &&
      easyVictory.bossesText === '0' &&
      easyVictory.retriesText === '0',
    JSON.stringify(easyVictory),
  );

  // ======================================================================
  // 2. MEDIUM flow: checkpoint respawn preserves run kills; restart resets
  // ======================================================================
  await startMode(page, 'medium');
  const medKill = await killGroundAndBoss(page);
  const medRespawn = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    g.checkpoint = { index: 0, name: 'TEST CHECKPOINT', x: g.player.pos.x, z: g.player.pos.z, yaw: 0 };
    const before = { kills: g.kills || 0, bossKills: g.bossKills || 0, respawns: g.checkpointRespawns || 0 };
    const r = bp.respawnCheckpoint();
    return {
      ok: r.ok,
      state: r.state.state,
      before,
      after: { kills: g.kills || 0, bossKills: g.bossKills || 0, respawns: g.checkpointRespawns || 0 },
    };
  });
  check(
    'medium: checkpoint respawn preserves run kills/bossKills (no reset)',
    medKill.after.kills === 2 &&
      medKill.after.bossKills === 1 &&
      medRespawn.ok &&
      medRespawn.state === 'playing' &&
      medRespawn.after.kills === medRespawn.before.kills &&
      medRespawn.after.bossKills === medRespawn.before.bossKills &&
      medRespawn.after.respawns === medRespawn.before.respawns + 1,
    `kill=${JSON.stringify(medKill.after)} respawn=${JSON.stringify(medRespawn)}`,
  );
  await startMode(page, 'medium');
  const medReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    return { kills: s.kills, bossKills: s.bossKills, respawns: s.checkpointRespawns };
  });
  check(
    'medium: restart (bp.start) resets run kills/bossKills (and respawn count) to 0',
    medReset.kills === 0 && medReset.bossKills === 0 && medReset.respawns === 0,
    JSON.stringify(medReset),
  );
  const medVictory = await readVictoryDebrief(page);
  check(
    'medium: victory debrief after restart shows clean 0 kills / 0 bosses / 0 retries',
    medVictory.overlay &&
      medVictory.killsText === '0' &&
      medVictory.bossesText === '0' &&
      medVictory.retriesText === '0',
    JSON.stringify(medVictory),
  );

  check(
    'zero console/page errors',
    pageErrors.length === 0 && consoleErrors.length === 0,
    [...pageErrors, ...consoleErrors].slice(0, 4).join(' | '),
  );
} catch (err) {
  failed++;
  console.log(`FAIL  test crashed :: ${err && err.stack ? err.stack : err}`);
} finally {
  await browser.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
