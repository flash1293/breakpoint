// Verifies all 35 enemy types are in authored encounter waves, all 10 new
// expansion types are in hold waves, and each expansion type has a guaranteed
// district spawn point that still materialises even after a section is cleared.
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const ALL_TYPES = ['scout','bomber','trooper','brute','rammer','critter','lancer','hornet','artillery','bulwark','hatcher','rocketeer','shrieker','overseer','leaper','giant','behemoth','splitter','tether','tesla','gnat','welder','carrier','minelayer','projector','underminer','harpooner','cinder','rampart','magcrane','mirage','null','watcher','sower','vulture'];
const NEW_TYPES = ['underminer','harpooner','cinder','rampart','magcrane','mirage','null','watcher','sower','vulture'];
let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) { passed++; console.log(`PASS  ${name}${detail ? '  [' + detail + ']' : ''}`); } else { failed++; console.log(`FAIL  ${name}${detail ? '  [' + detail + ']' : ''}`); } };

const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });

// ---- plan-level coverage ----
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(250);
const plans = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const encTypes = new Set();
  for (const enc of g.encounters) for (const [t] of enc.types) encTypes.add(t);
  const holdLists = [];
  for (let i = 0; i < g.hold.waveCount; i++) holdLists.push(g._holdWaveTypes(i).map(([t, c]) => [t, c]))
  const holdTypes = new Set(holdLists.flat().map(([t]) => t));
  return {
    encTypes: [...encTypes],
    holdTypes: [...holdTypes],
    holdLists,
    spawns: (g.expansionSpawns || []).map((s) => ({ chunk: s.chunk, z: s.z, typeId: s.typeId, label: s.label })),
    encounters: g.encounters.length,
  };
});
const encSet = new Set(plans.encTypes), holdSet = new Set(plans.holdTypes);
check('all 35 enemy types appear in authored encounter waves', ALL_TYPES.every((t) => encSet.has(t)), `missing=${ALL_TYPES.filter((t) => !encSet.has(t)).join(',') || 'none'} encounters=${plans.encounters}`);
check('all 10 expansion types appear in encounter waves', NEW_TYPES.every((t) => encSet.has(t)), `missing=${NEW_TYPES.filter((t) => !encSet.has(t)).join(',') || 'none'}`);
check('all 10 expansion types appear in hold waves', NEW_TYPES.every((t) => holdSet.has(t)), `missing=${NEW_TYPES.filter((t) => !holdSet.has(t)).join(',') || 'none'} waves=${plans.holdLists.length}`);
const spawnTypes = plans.spawns.map((s) => s.typeId);
check('one guaranteed expansion spawn point per new type (10 total)', plans.spawns.length === 10 && new Set(spawnTypes).size === 10 && NEW_TYPES.every((t) => spawnTypes.includes(t)), JSON.stringify(plans.spawns.map((s) => `${s.typeId}@${s.chunk}:${s.z.toFixed(1)}`)));
check('spawn points are valid chunk/type entries', plans.spawns.every((s) => s.chunk >= 0 && s.chunk < 5 && NEW_TYPES.includes(s.typeId)), plans.spawns.map((s) => s.chunk).join(','));

// ---- real wave trigger check: IRONWORKS WELCOME queues sower + mirage ----
const waveProbe = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
  bp.setPlayer(0, 59, 0, 0);
  en._ensureLiveSectionPressure = () => {};
  const origUpdate = g._updateEncounters;
  const origExp = g._updateExpansionSpawns;
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g._updateWeaponSupplies = () => {};
  for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
  for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
  en.enemies.length = 0; en.pending.length = 0; en.spawnTimer = 99999;
  const enc = g.encounters.find((e) => e.label === 'IRONWORKS WELCOME');
  if (!enc) return { ok: false };
  for (const e of g.encounters) if (e !== enc) e.done = true; // isolate this one wave
  const waveTypes = new Set(enc.types.map(([t]) => t));
  // load Ironworks chunk just before the trigger point, then let the real
  // _updateEncounters -> _queueWave path run against a clean field.
  bp.setPlayer(0, enc.z + 4, 0, 0);
  await new Promise((r) => setTimeout(r, 80));
  g._updateEncounters = origUpdate;
  bp.setPlayer(0, enc.z - 0.5, 0, 0);
  await new Promise((r) => setTimeout(r, 300));
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = origExp;
  const pendingTypes = [...new Set(en.pending.map((p) => p.typeId))];
  const aliveTypes = [...new Set(en.enemies.filter((e) => e.alive || e.spawning).map((e) => e.typeId))];
  return { ok: true, done: enc.done, waveTypes: [...waveTypes], pendingTypes, aliveTypes };
});
const queuedAll = waveProbe.ok ? new Set([...(waveProbe.pendingTypes || []), ...(waveProbe.aliveTypes || [])]) : new Set();
check('authored wave IRONWORKS WELCOME triggers sower + mirage weaver', waveProbe.ok && waveProbe.done && queuedAll.has('sower') && queuedAll.has('mirage'), JSON.stringify(waveProbe));

// ---- guaranteed spawn point triggers across the route even with cleared sections ----
const trigger = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__, g = bp.game, en = g.enemies;
  bp.setDifficulty('easy');
  bp.start();
  await new Promise((r) => setTimeout(r, 260));
  en._ensureLiveSectionPressure = () => {};
  g._updateEncounters = () => {};
  g._updateWeaponSupplies = () => {};
  g.hurtPlayer = () => false;
  // Mark every district section cleared: guaranteed points must still spawn
  // (their pending marker has ignoreCleared).
  for (const a of en.areas) { a.kills = a.quota; a.cleared = true; }
  for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
  for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
  en.enemies.length = 0; en.pending.length = 0; en.spawnTimer = 99999;
  const points = g.expansionSpawns.map((s) => ({ typeId: s.typeId, z: s.z, chunk: s.chunk }));
  const seen = [];
  for (const p of points) {
    // teleport just north of the trigger point, then step over it
    bp.setPlayer(0, p.z + 2.5, 0, 0);
    await new Promise((r) => setTimeout(r, 60));
    bp.setPlayer(0, p.z - 1.5, 0, 0);
    await new Promise((r) => setTimeout(r, 80));
    const pendingRel = en.pending.find((q) => q.typeId === p.typeId);
    // Simulate the section clearing during the 0.35 s telegraph window: the
    // guaranteed marker must survive _clearAreaPending (ignoreCleared).
    const area = en.areaAtZ(p.z);
    if (area) { area.kills = area.quota; area.cleared = true; en._clearAreaPending(area.id); }
    await new Promise((r) => setTimeout(r, 560));
    const alive = en.enemies.some((e) => e.typeId === p.typeId && (e.alive || e.spawning));
    const sp = g.expansionSpawns.find((s) => s.typeId === p.typeId);
    seen.push({ typeId: p.typeId, done: !!sp.done, alive, pending: !!pendingRel, ignoreCleared: pendingRel ? !!pendingRel.ignoreCleared : null });
    // clear the spawned unit before the next point to keep the field bounded
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0; en.pending.length = 0;
    await new Promise((r) => setTimeout(r, 40));
  }
  return { seen, allDone: g.expansionSpawns.every((s) => s.done) };
});
const allSeen = trigger.seen.length === 10 && trigger.seen.every((s) => s.done && s.alive && s.pending && s.ignoreCleared) && trigger.allDone;
check('all 10 guaranteed spawn points materialise a live hostile (even after sections cleared)', allSeen, trigger.seen.map((s) => `${s.typeId}:${s.done ? 'done' : 'miss'}/${s.alive ? 'alive' : 'none'}`).join(' '));

// restart resets all spawn points for the next run
const reset = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  bp.start();
  await new Promise((r) => setTimeout(r, 200));
  const g = bp.game;
  return { done: g.expansionSpawns.filter((s) => s.done).length, total: g.expansionSpawns.length, debugTotal: bp.state().expansionSpawnsTotal };
});
check('restart resets guaranteed expansion spawn points', reset.done === 0 && reset.total === 10 && reset.debugTotal === 10, JSON.stringify(reset));

check('zero console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
