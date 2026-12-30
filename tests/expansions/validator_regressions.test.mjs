// Regression coverage for issues found by the independent expansion validators:
//  - WATCHER impacts damage deployables + release rings when leaving play
//  - NULL DRONE killing one of two overlapping jammers keeps deployables jammed
//  - RAMPART barricades keep blocking/animating while the owner is stunned
//  - CINDER burn patches freeze on pause instead of expiring away
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../index.html')).href;
let failed = 0;
let passed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`PASS  ${name}${detail ? '  [' + detail + ']' : ''}`); }
  else { failed++; console.log(`FAIL  ${name}${detail ? '  [' + detail + ']' : ''}`); }
}
const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pageErrors = [];
async function fresh() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push('CONSOLE ' + m.text()); });
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    const g = bp.game, en = g.enemies;
    en._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    g._updateEncounters = () => {};
    g._updateWeaponSupplies = () => {};
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.pending.length = 0;
    en.spawnTimer = 99999;
    g.hurtPlayer = () => false;
    bp.setPlayer(0, 60, 0, 0);
  });
  await page.waitForTimeout(250);
  return page;
}

// ---- 1. WATCHER damages deployables + cleans rings when play stops ----
{
  let page = await fresh();
  const deploy = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__, g = bp.game;
    bp.giveSupport('decoy', 1);
    bp.setPlayer(0, 60, 0, 0);
    bp.selectSupport('decoy');
    const ok = bp.deploySupport();
    bp.setPlayer(0, 60, 0, 0);
    const decoy = g.deployables.list.find((d) => d.kind === 'decoy');
    const id = bp.spawnEnemy('watcher', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    return { ok, decoyHp: decoy ? decoy.hp : -1, decoyPos: decoy ? decoy.pos.toArray() : null, watcherId: id };
  });
  await page.waitForFunction(() => {
    const g = window.__BREAKPOINT__.game;
    const d = g.deployables.list.find((x) => x.kind === 'decoy');
    return d && d.hp < 159.9;
  }, null, { timeout: 9000 }).catch(() => {});
  const dmg = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const d = g.deployables.list.find((x) => x.kind === 'decoy');
    return { hp: d ? d.hp : -1, aggro: g.enemies.enemies[0] && g.enemies.enemies[0].aggroTarget ? g.enemies.enemies[0].aggroTarget.kind : null };
  });
  check('WATCHER strike damages targeted deployable', deploy.ok && dmg.hp > 0 && dmg.hp < deploy.decoyHp - 0.5, `decoy hp ${deploy.decoyHp} -> ${dmg.hp.toFixed(1)} aggro=${dmg.aggro}`);
  await page.close();

  page = await fresh();
  const victory = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__, g = bp.game, tz = g.world.target.z;
    bp.setPlayer(0, tz + 14, 0, 0);
    const id = bp.spawnEnemy('watcher', 0, null, tz + 2);
    const e = g.enemies.enemies.find((x) => x.id === id);
    const t0 = performance.now();
    while (performance.now() - t0 < 6500) {
      if (e && e.watcher && e.watcher.phase === 'strike' && e.watcher.impacts && e.watcher.impacts.length === 3) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    const before = g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing && c.visible).length;
    const phaseBefore = e && e.watcher ? e.watcher.phase : null;
    bp.forceWin();
    await new Promise((r) => setTimeout(r, 120));
    const after = g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing && c.visible).length;
    return { before, after, phaseBefore, phaseAfter: e && e.watcher ? e.watcher.phase : null, state: g.state };
  });
  check('WATCHER victory/cleared releases active strike rings', victory.before === 3 && victory.after === 0 && victory.phaseAfter === 'idle', `rings ${victory.before}->${victory.after} phase ${victory.phaseBefore}->${victory.phaseAfter} state=${victory.state}`);
  await page.close();
}

// ---- 2. NULL DRONE two-overlap jam survives one death ----
{
  const page = await fresh();
  const res = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
    bp.giveSupport('turret', 1);
    bp.setPlayer(0, 60, 0, 0);
    bp.selectSupport('turret');
    const ok = bp.deploySupport();
    bp.setPlayer(0, 60, 0, 0);
    const turret = g.deployables.list.find((d) => d.kind === 'turret');
    const idA = bp.spawnEnemy('null', -5, null, 53);
    const idB = bp.spawnEnemy('null', 5, null, 53);
    await new Promise((r) => setTimeout(r, 600));
    const eA = en.enemies.find((x) => x.id === idA);
    const eB = en.enemies.find((x) => x.id === idB);
    const jamBefore = turret ? turret.jamT : 0;
    const hpB0 = eB ? eB.hp : -1;
    if (eA) en.damageEnemy(eA, 9999, null, eA.pos.clone());
    const jamAfter = turret ? turret.jamT : 0;
    await new Promise((r) => setTimeout(r, 700));
    const hpB1 = eB ? eB.hp : -1;
    return { ok, jamBefore, jamAfter, hpB0, hpB1, aliveB: !!(eB && eB.alive), turretAlive: !!(turret && turret.alive) };
  });
  check('killing one of two overlapping NULL DRONEs keeps deployable jam active', res.ok && res.jamBefore > 0.1 && res.jamAfter > 0.1 && res.aliveB && Math.abs(res.hpB1 - res.hpB0) < 0.05, `jam ${res.jamBefore.toFixed(2)}->${res.jamAfter.toFixed(2)} B hp ${res.hpB0.toFixed(1)}->${res.hpB1.toFixed(1)}`);
  await page.close();
}

// ---- 3. RAMPART barricade collision persists through owner stun ----
{
  const page = await fresh();
  const prep = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
    const id = bp.spawnEnemy('rampart', 0, null, 48);
    const r = en.enemies.find((x) => x.id === id);
    const t0 = performance.now();
    while (performance.now() - t0 < 7000) {
      const bar = en.expTargets.find((t) => t && t.kind === 'rampart_barricade' && t.alive);
      if (bar) return { ok: true, rampartId: id, x: bar.pos.x, z: bar.pos.z, yaw: bar.yaw, halfDepth: bar.halfDepth || 0.34, halfWidth: bar.halfWidth || 1.5 };
      await new Promise((r) => setTimeout(r, 50));
    }
    return { ok: false };
  });
  check('rampart built a solid barricade for stun test', prep.ok, JSON.stringify(prep));
  if (prep.ok) {
    const res = await page.evaluate(async ({ rampartId, x, z, yaw }) => {
      const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
      const r = en.enemies.find((e) => e.id === rampartId);
      r.stunT = 1.4;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const lx = 0, lz = 0.15; // inside the panel footprint
      const wx = x + lx * cos + lz * sin;
      const wz = z - lx * sin + lz * cos;
      bp.setPlayer(wx, wz, 0, 0);
      g.player.vel.set(0, 0, 0);
      await new Promise((r2) => setTimeout(r2, 150));
      const dx = g.player.pos.x - x, dz = g.player.pos.z - z;
      const outLz = dx * sin + dz * cos;
      return { localZ: outLz, stunT: r.stunT };
    }, prep);
    check('solid barricade pushes player out while Rampart owner is stunned', res.stunT > 0.7 && Math.abs(res.localZ) >= 0.64, `localZ=${res.localZ.toFixed(2)} stunT=${res.stunT.toFixed(2)}`);
  }
  await page.close();
}

// ---- 4. CINDER burn patches freeze during pause ----
{
  const page = await fresh();
  const res = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
    bp.setPlayer(0, 60, 0, 0);
    bp.spawnEnemy('cinder', 0, null, 52);
    const t0 = performance.now();
    let n0 = 0;
    while (performance.now() - t0 < 6500) {
      n0 = en.group.children.filter((c) => c.name === 'cinder_burn_patch' && c.visible).length;
      if (n0 > 0) break;
      await new Promise((r) => setTimeout(r, 60));
    }
    g.pauseRun();
    await new Promise((r) => setTimeout(r, 3800));
    const nPaused = en.group.children.filter((c) => c.name === 'cinder_burn_patch' && c.visible).length;
    g.resumeRun();
    await new Promise((r) => setTimeout(r, 300));
    return { n0, nPaused, state: g.state };
  });
  check('CINDER burn patches stay frozen during pause', res.n0 > 0 && res.nPaused === res.n0, `patches ${res.n0} -> ${res.nPaused} state=${res.state}`);
  await page.close();
}

check('zero console/page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
