// Single-section gates + guaranteed live enemy pressure regression test.
// Run after `npm run build`:  node tests/single_section_gate.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const PAGE_URL = new URL('../index.html', import.meta.url).href;
const CHUNK_LEN = 139.2;
const CHECKPOINT_Z = (i) => 58 - (i + 1) * CHUNK_LEN; // HARD_CHECKPOINTS[0..3]
const CORE_CHECKPOINT_Z = -15 - 4 * CHUNK_LEN;
const CORE_GATE_Z = -57.6 - 4 * CHUNK_LEN + 14.8; // HARD_SECTION_LOCK_Z[4]
const BEACON_Z = -57.6 - 4 * CHUNK_LEN;

const results = [];
function check(name, ok, detail = '') {
  const pass = !!ok;
  results.push({ name, ok: pass });
  const suffix = detail === '' || detail === null || detail === undefined ? '' : ` :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${suffix}`);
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
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => window.__BREAKPOINT__.state().state);
    if (st === 'playing') break;
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(220); // let a few frames update gates/HUD
}

async function readHud(page) {
  return page.evaluate(() => {
    const t = (id) => {
      const el = document.getElementById(id);
      return el ? el.textContent.trim() : null;
    };
    const row = document.getElementById('directive-sector-row');
    const cp = document.getElementById('objective-checkpoint');
    return {
      action: t('directive-action'),
      progress: t('objective-progress'),
      title: t('objective-title'),
      sectorName: t('sector-name'),
      sectorKills: t('sector-kills'),
      sectorQuota: t('sector-quota'),
      sectorRowHidden: row ? row.hidden : null,
      checkpoint: t('objective-checkpoint'),
      checkpointHidden: cp ? cp.hidden : null,
      routeRowHidden: document.getElementById('directive-route-row').hidden,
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
  // ------------------------------------------------------------------ boot
  const bootT0 = Date.now();
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  let booted = false;
  for (let i = 0; i < 160; i++) {
    booted = await page.evaluate(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state && window.__BREAKPOINT__.state().bootReady));
    if (booted) break;
    await page.waitForTimeout(100);
  }
  const bootMs = Date.now() - bootT0;
  check('boot: game reaches bootReady', booted, `boot=${bootMs}ms`);
  check('boot: boot time reasonable (<15s)', bootMs < 15000, `${bootMs}ms`);

  // -------------------------------------------- area model + quotas per mode
  const expectedQuota = { easy: 15, medium: 21, hard: 33 };
  for (const mode of ['easy', 'medium', 'hard']) {
    await startMode(page, mode);
    const info = await page.evaluate((L) => {
      const bp = window.__BREAKPOINT__;
      const g = bp.game;
      const en = g.enemies;
      const areas = bp.areas();
      const bands = [];
      for (let k = 0; k < 5; k++) {
        const center = -k * L;
        const results = [45, 0, -45].map((lz) => {
          const a = en.areaAtZ(center + lz);
          return a ? { id: a.id, chunk: a.chunk, sector: a.sector } : null;
        });
        bands.push({ k, results });
      }
      const s = bp.state();
      const gatesVisible = g._hardGates ? g._hardGates.filter((x) => x.group.visible).length : -1;
      return {
        totalAreas: en.totalAreas,
        debugAreaTotal: s.areaTotal,
        areas,
        clearedCount: en.clearedCount,
        bands,
        objEnabled: g._hardObjectivesEnabled(),
        gatesVisible,
        gatesOpened: [...g.hardGatesOpened],
        ambientUndefined: en._ambientHardDistrict() === undefined,
        wp: g.getObjectiveWaypoint(),
      };
    }, CHUNK_LEN);
    check(`${mode}: totalAreas 5`, info.totalAreas === 5 && info.debugAreaTotal === 5, `total=${info.totalAreas} debug=${info.debugAreaTotal}`);
    check(`${mode}: one area per chunk (5 areas)`, info.areas.length === 5 && info.areas.every((a, i) => a.chunk === i && a.id === i && a.sector === 0), info.areas.map((a) => `${a.id}:${a.chunk}:${a.sector}`).join(','));
    check(
      `${mode}: quotas ${expectedQuota[mode]} for every section`,
      info.areas.every((a) => a.quota === expectedQuota[mode]),
      info.areas.map((a) => a.quota).join(','),
    );
    check(
      `${mode}: areaAtZ same single area across local south/mid/north`,
      info.bands.every((b) => b.results.every((r) => r && r.id === b.k && r.chunk === b.k && r.sector === 0)),
      info.bands.map((b) => b.results.map((r) => r && r.id).join('')).join('|'),
    );
    check(
      `${mode}: area names/labels are district-based (no SOUTH/MID/NORTH)`,
      info.areas.every((a) => a.name && !/SOUTH|MID|NORTH/.test(a.name) && !/SOUTH|MID|NORTH/.test(a.label)) && info.areas[0].name === 'HARBOR ROW' && info.areas[4].name === 'THE CORE',
      info.areas.map((a) => a.name).join(' / '),
    );
    if (mode === 'easy') {
      check('easy: objectives/gates disabled, no waypoint', info.objEnabled === false && info.gatesVisible === 0 && info.gatesOpened.every((x) => !x) && info.wp === null && info.ambientUndefined === true, { objEnabled: info.objEnabled, gatesVisible: info.gatesVisible, wp: info.wp });
    } else {
      check(`${mode}: gate 0 initially locked and visible, waypoint guides to single section`, info.gatesOpened.every((x) => !x) && info.gatesVisible === 1 && info.wp && info.wp.kind === 'sector' && info.wp.label === 'CLEAR HARBOR ROW' && info.wp.district === 0, { gatesVisible: info.gatesVisible, wp: info.wp });
    }
  }

  // --------------------------------------------------------- EASY behaviour
  // (mode loop ended on hard; restart easy for its checks)
  await startMode(page, 'easy');
  const easyHud = await readHud(page);
  check('easy: route HUD intact, gate section row hidden', easyHud.routeRowHidden === false && easyHud.sectorRowHidden === true && easyHud.action === 'REACH EXTRACTION', easyHud);
  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.spawnTimer = 100;
  });
  await page.waitForTimeout(1100);
  const easyForce = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    return { alive: en.count, pending: en.pending.length };
  });
  check('easy: no forced live-pressure spawn', easyForce.alive === 0 && easyForce.pending === 0, easyForce);
  const easyClear = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = 0; i < 15; i++) en._registerAreaKill(20);
    return { areas: en.getAreaStatus().map((a) => ({ k: a.kills, q: a.quota, c: a.cleared })), cleared: en.clearedCount };
  });
  check('easy: 15 kills clears district section only', easyClear.areas[0].k === 15 && easyClear.areas[0].c === true && easyClear.areas[1].c === false && easyClear.areas[1].k === 0 && easyClear.cleared === 1, easyClear);

  // -------------------------------------------------------------- MEDIUM flow
  await startMode(page, 'medium');
  let med = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const s = bp.state();
    return {
      areas: bp.areas(),
      lock: s.hardSectionLock,
      gatesOpened: [...g.hardGatesOpened],
      wp: g.getObjectiveWaypoint(),
      sectorInfo: s.hardSectorInfo,
      progress: s.hardObjectiveProgress,
      gateVisible0: !!(g._hardGates && g._hardGates[0] && g._hardGates[0].group.visible),
    };
  });
  let medHud = await readHud(page);
  check('medium: gate locked initially (0/1 sections)', med.lock && med.lock.district === 0 && med.lock.locked === true && med.lock.sectorsCleared === 0 && med.lock.sectorsRequired === 1 && med.gatesOpened.every((x) => !x) && med.gateVisible0 === true, med.lock);
  check('medium: waypoint CLEAR HARBOR ROW (sector kind)', med.wp && med.wp.kind === 'sector' && med.wp.label === 'CLEAR HARBOR ROW' && med.wp.district === 0 && med.wp.sector === 'D', med.wp);
  check('medium: HUD single-section action/progress/quota', medHud.action === 'CLEAR HARBOR ROW' && medHud.progress === 'SECTION 0/1 · GATE LOCKED' && medHud.title === 'SECURE HARBOR ROW' && medHud.sectorName === 'HARBOR ROW' && medHud.sectorQuota === '21' && medHud.sectorKills === '0' && medHud.sectorRowHidden === false, medHud);
  check('medium: hardSectorInfo single section payload', med.sectorInfo && med.sectorInfo.name === 'HARBOR ROW' && med.sectorInfo.quota === 21 && med.sectorInfo.kills === 0 && med.sectorInfo.remaining === 21 && med.sectorInfo.inside === true, med.sectorInfo);

  // 20 kills across the whole district (south/mid/north local bands) -> still locked
  const med20 = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = 0; i < 20; i++) {
      const z = i % 3 === 0 ? 40 : i % 3 === 1 ? 0 : -40;
      en._registerAreaKill(z);
    }
    return { areas: en.getAreaStatus().map((a) => ({ k: a.kills, c: a.cleared })) };
  });
  await page.waitForTimeout(160);
  medHud = await readHud(page);
  med = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    return { gatesOpened: [...bp.game.hardGatesOpened], lock: bp.state().hardSectionLock, progress: bp.state().hardObjectiveProgress };
  });
  check('medium: kills anywhere in district count toward one section', med20.areas[0].k === 20 && med20.areas[0].c === false && med20.areas.slice(1).every((a) => a.k === 0 && !a.c), med20);
  check('medium: quota-1 (20/21) gate still locked', med.gatesOpened[0] === false && med.lock.locked === true && med.progress === 'SECTION 0/1 · GATE LOCKED' && medHud.sectorKills === '20' && medHud.progress === 'SECTION 0/1 · GATE LOCKED', { ...med, hudKills: medHud.sectorKills });

  // brood kills must not count; then real player kill completes quota
  const medKill = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const en = bp.game.enemies;
    const pos = { x: 12, y: 2, z: 20, groundY: 0 };
    const broodChild = en._spawnEnemy('critter', pos);
    broodChild.brood = true;
    en._killEnemy(broodChild, true);
    const killsAfterBrood = en.areas[0].kills;
    const id = bp.spawnEnemy('trooper', 14, null, 22);
    const enemy = en.enemies.find((e) => e.id === id);
    en._killEnemy(enemy, true);
    return {
      killsAfterBrood,
      area: { ...en.areas[0] },
      gatesImmediate: [...bp.game.hardGatesOpened],
    };
  });
  check('medium: brood kill does not count toward section quota', medKill.killsAfterBrood === 20 && medKill.area.kills === 21 && medKill.area.cleared === true, { afterBrood: medKill.killsAfterBrood, area: medKill.area });
  const medGateOpen = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hardGatesOpened[0] === true, gates: [...g.hardGatesOpened], objIdx: g.hardObjectiveIndex, gateVisible0: !!(g._hardGates && g._hardGates[0] && g._hardGates[0].group.visible) };
  }, 1200);
  await page.waitForTimeout(140);
  const medToast = await page.evaluate(() => (document.getElementById('toasts') ? document.getElementById('toasts').textContent.replace(/\s+/g, ' ').trim() : ''));
  medHud = await readHud(page);
  med = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const s = bp.state();
    return {
      sector: s.hardSectorInfo,
      progress: s.hardObjectiveProgress,
      wp: s.objectiveWaypoint,
      areas: bp.areas().map((a) => ({ k: a.kills, c: a.cleared })),
      gatesOpened: [...g.hardGatesOpened],
    };
  });
  check('medium: quota met -> section cleared, gate opens, gate mesh hidden', medGateOpen.ok && medGateOpen.value.gateVisible0 === false, medGateOpen.value);
  check('medium: other district gates/sections unaffected', med.areas.slice(1).every((a) => a.k === 0 && !a.c) && med.gatesOpened.slice(1).every((x) => !x), { areas: med.areas, gates: med.gatesOpened });
  check('medium: objective still waits for checkpoint after section cleared', medGateOpen.value.objIdx === 0 && med.sector === null && med.progress === 'SECTION 1/1 · GATE OPEN' && med.wp && med.wp.kind === 'gate' && med.wp.label === 'REACH GATE', { objIdx: medGateOpen.value.objIdx, progress: med.progress, wp: med.wp });
  check('medium: HUD/toast reflect cleared single section + gate', medHud.action === 'REACH GATE' && medHud.progress === 'SECTION 1/1 · GATE OPEN' && medHud.sectorRowHidden === true && /SECTION CLEARED/.test(medToast) && /GATE UNLOCKED/.test(medToast), { hud: medHud.action, toast: medToast.slice(0, 160) });

  // checkpoint reached -> objective completes, checkpoint saved, next district locked
  await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z), CHECKPOINT_Z(0));
  const medObjDone = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hardObjectiveIndex === 1, objIdx: g.hardObjectiveIndex, cp: g.checkpoint ? { index: g.checkpoint.index, name: g.checkpoint.name } : null };
  }, 1200);
  await page.waitForTimeout(160);
  const medNext = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const s = bp.state();
    return {
      gatesOpened: [...g.hardGatesOpened],
      areas: bp.areas().map((a) => ({ k: a.kills, c: a.cleared, q: a.quota })),
      lock: s.hardSectionLock,
      title: s.hardObjectiveTitle,
      progress: s.hardObjectiveProgress,
      wp: s.objectiveWaypoint,
    };
  });
  medHud = await readHud(page);
  check('medium: checkpoint + cleared section completes objective 0', medObjDone.ok && medObjDone.value.cp && medObjDone.value.cp.index === 0 && medObjDone.value.cp.name === 'IRONWORKS GATE', medObjDone.value);
  check('medium: district 1 starts locked at 0/21, gate 0 stays open', medNext.gatesOpened[0] === true && medNext.gatesOpened.slice(1).every((x) => !x) && medNext.lock && medNext.lock.district === 1 && medNext.lock.locked === true && medNext.areas[1].q === 21 && medNext.areas[1].k === 0 && medNext.areas[1].c === false, { gates: medNext.gatesOpened, lock: medNext.lock, area1: medNext.areas[1] });
  check('medium: HUD moves to CLEAR IRONWORKS section', medHud.action === 'CLEAR IRONWORKS' && medHud.progress === 'SECTION 0/1 · GATE LOCKED' && medHud.title === 'SECURE IRONWORKS' && medHud.sectorName === 'IRONWORKS' && medHud.sectorQuota === '21' && medHud.sectorKills === '0' && medHud.checkpointHidden === false && /IRONWORKS GATE/.test(medHud.checkpoint || ''), medHud);

  // checkpoint respawn preserves cleared gate + district; live pressure resumes in new district
  const medRespawn = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const r = bp.respawnCheckpoint();
    const g = bp.game;
    return {
      ok: r.ok,
      objIdx: r.state.hardObjectiveIndex,
      gatesOpened: [...g.hardGatesOpened],
      areas: bp.areas().map((a) => ({ k: a.kills, c: a.cleared, q: a.quota })),
      cpName: r.state.checkpointName,
      pos: r.state.playerPos,
      lock: r.state.hardSectionLock,
    };
  });
  await page.waitForTimeout(160);
  medHud = await readHud(page);
  check('medium: checkpoint respawn preserves cleared district 0 gate', medRespawn.ok === true && medRespawn.objIdx === 1 && medRespawn.cpName === 'IRONWORKS GATE' && medRespawn.gatesOpened[0] === true && medRespawn.areas[0].c === true && medRespawn.areas[0].k === 21 && medRespawn.areas[1].k === 0 && medRespawn.areas[1].c === false, { ok: medRespawn.ok, objIdx: medRespawn.objIdx, gates: medRespawn.gatesOpened, area0: medRespawn.areas[0], area1: medRespawn.areas[1] });
  check('medium: respawn HUD quota/status preserved (21)', medHud.sectorQuota === '21' && medHud.progress === 'SECTION 0/1 · GATE LOCKED' && medHud.action === 'CLEAR IRONWORKS' && Math.abs(medRespawn.pos[2] - CHECKPOINT_Z(0)) < 0.5, { hud: medHud, z: medRespawn.pos[2] });
  const medRespawnLive = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const inD = en.enemies.filter((e) => e.alive && !e.brood && en.areaAtZ(e.pos.z).chunk === 1);
    return { ok: inD.length > 0, n: inD.length, list: inD.map((e) => ({ t: e.typeId, z: +e.pos.z.toFixed(1) })) };
  }, 1600);
  check('medium: guaranteed live hostile in district 1 after respawn (<1.6s)', medRespawnLive.ok, { elapsed: medRespawnLive.elapsed, got: medRespawnLive.value });

  // restart resets sections/gates/HUD quota
  await startMode(page, 'medium');
  const medReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    return {
      areas: bp.areas().map((a) => ({ k: a.kills, c: a.cleared, q: a.quota })),
      gatesOpened: [...g.hardGatesOpened],
      objIdx: g.hardObjectiveIndex,
      cp: g.checkpoint,
      clearedCount: g.enemies.clearedCount,
    };
  });
  medHud = await readHud(page);
  check('medium restart: kills/cleared/gates/checkpoint reset', medReset.areas.every((a) => a.k === 0 && a.c === false && a.q === 21) && medReset.gatesOpened.every((x) => !x) && medReset.objIdx === 0 && medReset.cp === null && medReset.clearedCount === 0, medReset);
  check('medium restart: HUD quota/status reset', medHud.action === 'CLEAR HARBOR ROW' && medHud.progress === 'SECTION 0/1 · GATE LOCKED' && medHud.sectorQuota === '21' && medHud.sectorKills === '0' && medHud.sectorName === 'HARBOR ROW', medHud);

  // ---------------------------------------------------------------- HARD flow
  await startMode(page, 'hard');
  let hardHud = await readHud(page);
  check('hard: HUD single-section quota 33 / gate locked', hardHud.action === 'CLEAR HARBOR ROW' && hardHud.progress === 'SECTION 0/1 · GATE LOCKED' && hardHud.sectorQuota === '33' && hardHud.sectorKills === '0', hardHud);
  const hardKills = await page.evaluate((L) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.game.enemies;
    // whole district counts: south/mid/north bands of chunk 0
    en._registerAreaKill(40);
    en._registerAreaKill(0);
    en._registerAreaKill(-40);
    const afterBands = en.getAreaStatus().map((a) => a.kills);
    // a real player kill adds one
    const id = bp.spawnEnemy('trooper', 12, null, 18);
    const enemy = en.enemies.find((e) => e.id === id);
    en._killEnemy(enemy, true);
    const afterRealKill = en.areas[0].kills;
    // a kill registered in district 1 does not touch district 0
    en._registerAreaKill(-L);
    const areas = en.getAreaStatus().map((a) => ({ k: a.kills, c: a.cleared }));
    en.areas[1].kills = 0; // undo probe so later district-1 checks start clean
    return { afterBands, afterRealKill, areas };
  }, CHUNK_LEN);
  check('hard: 3 district-band kills + 1 real kill count toward district 0 section', hardKills.afterBands[0] === 3 && hardKills.afterBands.slice(1).every((k) => k === 0) && hardKills.afterRealKill === 4 && hardKills.areas[0].k === 4 && hardKills.areas[0].c === false, hardKills);
  check('hard: kill in another district does not increment district 0', hardKills.areas[1].k === 1 && hardKills.areas[0].k === 4, { area0: hardKills.areas[0], area1: hardKills.areas[1] });

  // register to quota-1 (32/33); gate must stay locked
  const hard32 = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = 0; i < 28; i++) en._registerAreaKill(20);
    return { area: { ...en.areas[0] }, gatesImmediate: [...window.__BREAKPOINT__.game.hardGatesOpened] };
  });
  await page.waitForTimeout(180);
  const hardLocked = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    return { gates: [...g.hardGatesOpened], lock: bp.state().hardSectionLock, progress: bp.state().hardObjectiveProgress };
  });
  hardHud = await readHud(page);
  check('hard: 32/33 kills keeps gate locked', hard32.area.kills === 32 && hard32.area.cleared === false && hardLocked.gates[0] === false && hardLocked.lock.locked === true && hardLocked.progress === 'SECTION 0/1 · GATE LOCKED' && hardHud.sectorKills === '32', { area: hard32.area, hudKills: hardHud.sectorKills, locked: hardLocked });

  // guarantee A: kill/clear all alive + pending in target district while quota unmet -> real spawned hostile fast
  const guaranteeClear = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.spawnTimer = 100; // isolate guarantee from ambient flow
    en._livePressureCooldown = 0;
    window.__t0 = performance.now();
    return { alive: en.count, pending: en.pending.length, area: { k: en.areas[0].kills, c: en.areas[0].cleared } };
  });
  const liveFound = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const inD = en.enemies.filter((e) => e.alive && !e.brood && en.areaAtZ(e.pos.z).chunk === 0);
    if (!inD.length) return { ok: false, alive0: 0, pending0: en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0).length };
    return {
      ok: true,
      alive0: inD.length,
      pending0: en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0).length,
      list: inD.map((e) => ({
        type: e.typeId,
        chunk: en.areaAtZ(e.pos.z).chunk,
        z: +e.pos.z.toFixed(1),
        dist: +Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z).toFixed(1),
      })),
      elapsed: Math.round(performance.now() - window.__t0),
      spawnTimer: +en.spawnTimer.toFixed(2),
    };
  }, 1500, 30);
  const lv = liveFound.value || {};
  const firstEnemy = lv.list && lv.list[0];
  check('guarantee: actual alive hostile spawns in target district (<1.5s) without pending', liveFound.ok && lv.pending0 === 0 && lv.elapsed <= 1500, { elapsed: lv.elapsed, alive: lv.alive0, pending: lv.pending0 });
  check('guarantee: spawned hostile is inside target district, off-player, spawnTimer short', firstEnemy && firstEnemy.chunk === 0 && firstEnemy.dist >= 8 && lv.spawnTimer <= 0.62, { enemy: firstEnemy, spawnTimer: lv.spawnTimer });

  // guarantee B: pending marker in district is accelerated to spawn instead of full telegraph
  const pendingSetup = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.spawnTimer = 100;
    en._livePressureCooldown = 0;
    let pos = en._pickSpawn('trooper', 1, { hardDistrict: 0, hardAreaId: 0 });
    if (!pos) pos = en._pickSpawn('trooper', 1, { hardDistrict: 0, hardAreaId: 0, minDist: 12, relaxedMin: 10 });
    if (!pos) {
      const gy = g.world.groundHeightAt(20, 20);
      pos = { x: 20, y: gy + 1.2, z: 20, groundY: gy };
    }
    en._queueSpawn('trooper', pos, 2.0, { suppressWarning: true });
    window.__t0 = performance.now();
    return { ok: true, pos: { x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), chunk: en.areaAtZ(pos.z).chunk }, timer: en.pending[en.pending.length - 1].timer };
  });
  const accFound = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const pendingHere = en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0);
    if (pendingHere.length) {
      const t = Math.min(...pendingHere.map((p) => p.timer));
      window.__minTimer = window.__minTimer === undefined ? t : Math.min(window.__minTimer, t);
    }
    const inD = en.enemies.filter((e) => e.alive && !e.brood && en.areaAtZ(e.pos.z).chunk === 0);
    return {
      ok: inD.length > 0,
      types: inD.map((e) => e.typeId),
      elapsed: Math.round(performance.now() - window.__t0),
      minTimer: window.__minTimer === undefined ? null : +window.__minTimer.toFixed(3),
      pending0: en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0).length,
    };
  }, 900, 25);
  const av = accFound.value || {};
  check('guarantee: pending marker in district accelerates to actual spawn (<0.9s vs 2.0s telegraph)', pendingSetup.ok && accFound.ok && av.elapsed <= 900 && av.types.includes('trooper') && av.pending0 === 0, { pos: pendingSetup.pos, elapsed: av.elapsed, types: av.types });

  // guarantee C: clearing the section removes pressure; no replacement spawns in cleared district
  const clearKill = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    let pos = en._pickSpawn('trooper', 1, { hardDistrict: 0, hardAreaId: 0 });
    if (!pos) pos = en._pickSpawn('trooper', 1, { hardDistrict: 0, hardAreaId: 0, minDist: 12, relaxedMin: 10 });
    if (!pos) {
      const gy = g.world.groundHeightAt(20, 20);
      pos = { x: 20, y: gy + 1.2, z: 20, groundY: gy };
    }
    const e = en._spawnEnemy('trooper', pos);
    e.spawning = false;
    e.spawnT = 1;
    en._killEnemy(e, true);
    en.spawnTimer = 0.05; // ambient would fire quickly if the cleared district were not blocking it
    window.__t0 = performance.now();
    return { area: { ...en.areas[0] }, alive0: en.enemies.filter((x) => x.alive && en.areaAtZ(x.pos.z).chunk === 0).length, pending0: en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0).length };
  });
  check('hard: last kill at quota clears section and removes district pending', clearKill.area.kills === 33 && clearKill.area.cleared === true && clearKill.pending0 === 0, clearKill);
  await page.waitForTimeout(1600);
  const afterClear = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const s = bp.state();
    return {
      alive0: en.enemies.filter((e) => e.alive && en.areaAtZ(e.pos.z).chunk === 0).length,
      pending0: en.pending.filter((p) => en.areaAtZ(p.pos.z).chunk === 0).length,
      gatesOpened: [...g.hardGatesOpened],
      objIdx: g.hardObjectiveIndex,
      progress: s.hardObjectiveProgress,
      sector: s.hardSectorInfo,
      wp: s.objectiveWaypoint,
      areaClearedZ: en.isAreaClearedZ(20),
    };
  });
  hardHud = await readHud(page);
  check('guarantee: no forced replacement spawn after section clears (~1.6s)', afterClear.alive0 === 0 && afterClear.pending0 === 0 && afterClear.areaClearedZ === true, { alive0: afterClear.alive0, pending0: afterClear.pending0 });
  check('hard: cleared section opens gate 0, objective waits for checkpoint', afterClear.gatesOpened[0] === true && afterClear.gatesOpened.slice(1).every((x) => !x) && afterClear.objIdx === 0 && afterClear.progress === 'SECTION 1/1 · GATE OPEN' && afterClear.sector === null && afterClear.wp && afterClear.wp.kind === 'gate' && afterClear.wp.label === 'REACH GATE', { gates: afterClear.gatesOpened, objIdx: afterClear.objIdx, progress: afterClear.progress, wp: afterClear.wp });
  check('hard: HUD after clear shows REACH GATE / GATE OPEN', hardHud.action === 'REACH GATE' && hardHud.progress === 'SECTION 1/1 · GATE OPEN' && hardHud.sectorRowHidden === true, hardHud);

  // HARD checkpoint completion -> district 1 locked
  await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z), CHECKPOINT_Z(0));
  const hardObjDone = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hardObjectiveIndex === 1, objIdx: g.hardObjectiveIndex, cp: g.checkpoint ? { index: g.checkpoint.index, name: g.checkpoint.name } : null };
  }, 1200);
  await page.waitForTimeout(160);
  const hardNext = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    return {
      gatesOpened: [...g.hardGatesOpened],
      areas: bp.areas().map((a) => ({ k: a.kills, c: a.cleared, q: a.quota })),
      lock: bp.state().hardSectionLock,
      wp: bp.state().objectiveWaypoint,
    };
  });
  hardHud = await readHud(page);
  check('hard: checkpoint + cleared section completes objective 0', hardObjDone.ok && hardObjDone.value.cp && hardObjDone.value.cp.index === 0, hardObjDone.value);
  check('hard: district 1 locked 0/33, gate 0 remains open', hardNext.gatesOpened[0] === true && hardNext.gatesOpened.slice(1).every((x) => !x) && hardNext.lock && hardNext.lock.district === 1 && hardNext.lock.locked === true && hardNext.areas[1].q === 33 && hardNext.areas[1].k === 0 && hardNext.areas[1].c === false && hardNext.wp && hardNext.wp.label === 'CLEAR IRONWORKS', { gates: hardNext.gatesOpened, lock: hardNext.lock, area1: hardNext.areas[1], wp: hardNext.wp });
  check('hard: HUD moves to CLEAR IRONWORKS at quota 33', hardHud.action === 'CLEAR IRONWORKS' && hardHud.progress === 'SECTION 0/1 · GATE LOCKED' && hardHud.sectorName === 'IRONWORKS' && hardHud.sectorQuota === '33' && hardHud.sectorKills === '0', hardHud);

  // ---------------------------------------------- HARD: start pressure, barrier clamp, ambient restriction
  await startMode(page, 'hard');
  const startLive = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const aliveIn0 = en.enemies.filter((e) => e.alive && !e.brood && en.areaAtZ(e.pos.z).chunk === 0);
    return { ok: aliveIn0.length > 0, alive: aliveIn0.length, pending: en.pending.length };
  }, 1500, 25);
  check('hard: at start an actual hostile is spawned in district 0 (<1.5s, no marker-only wait)', startLive.ok, { elapsed: startLive.elapsed, got: startLive.value });

  // ambient spawns stay in the target district (chunk 0) while player is in it
  await page.waitForTimeout(1900);
  const ambient = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const alive = en.enemies.filter((e) => e.alive).map((e) => ({ t: e.typeId, chunk: en.areaAtZ(e.pos.z).chunk, z: +e.pos.z.toFixed(1) }));
    const pending = en.pending.map((p) => ({ t: p.typeId, chunk: en.areaAtZ(p.pos.z).chunk }));
    return { alive, pending, state: g.state, targetDistrict: en._ambientHardDistrict() };
  });
  check('hard: ambient spawns stay inside target district (chunk 0)', ambient.alive.length > 0 && ambient.alive.every((e) => e.chunk === 0) && ambient.pending.every((p) => p.chunk === 0) && ambient.state === 'playing', ambient);

  // locked gate clamps the player walking north
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.spawnTimer = 100;
    window.__BREAKPOINT__.setPlayer(0, -62, 0, 0);
  });
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  let minZ = 0;
  let lockHit = false;
  for (let i = 0; i < 26; i++) {
    await page.waitForTimeout(50);
    const r = await page.evaluate(() => {
      const g = window.__BREAKPOINT__.game;
      return { z: g.player.pos.z, hit: !!g._sectionLockHit, state: g.state };
    });
    if (r.z < minZ) minZ = r.z;
    if (r.hit) lockHit = true;
    if (r.state !== 'playing') break;
  }
  await page.keyboard.up('KeyW');
  const gateStopZ = -65.7 + 0.85; // HARD_SECTION_LOCK_Z[0] + 0.85
  const lockWalk = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return { gates: [...g.hardGatesOpened], z: +g.player.pos.z.toFixed(2), state: g.state };
  });
  check('hard: locked district gate clamps northward walk', minZ <= gateStopZ + 0.12 && minZ >= gateStopZ - 0.12 && lockHit === true && lockWalk.gates[0] === false && lockWalk.state === 'playing', { minZ: +minZ.toFixed(2), stopZ: +gateStopZ.toFixed(2), lockHit, gates: lockWalk.gates });

  // ------------------------------------------------- HARD Core lock/hold/victory
  await startMode(page, 'hard');
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    for (let i = 0; i < 4; i++) bp.completeObjective();
    bp.setPlayer(0, -540);
  });
  await page.waitForTimeout(200);
  const coreState = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const s = bp.state();
    return { objIdx: g.hardObjectiveIndex, title: s.hardObjectiveTitle, lock: s.hardSectionLock, gatesOpened: [...g.hardGatesOpened], wp: s.objectiveWaypoint };
  });
  check('core: objective 4 locked 0/1, gate 4 closed, waypoint CLEAR THE CORE', coreState.objIdx === 4 && coreState.title === 'SECURE THE CORE' && coreState.lock && coreState.lock.district === 4 && coreState.lock.locked === true && coreState.lock.sectorsRequired === 1 && coreState.gatesOpened[4] === false && coreState.wp && coreState.wp.label === 'CLEAR THE CORE' && coreState.wp.kind === 'sector', coreState);
  const coreLive = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const in4 = en.enemies.filter((e) => e.alive && !e.brood && en.areaAtZ(e.pos.z).chunk === 4);
    return { ok: in4.length > 0, n: in4.length, list: in4.map((e) => e.typeId) };
  }, 1500);
  check('core: guaranteed live hostile present in district 4', coreLive.ok, { elapsed: coreLive.elapsed, got: coreLive.value });

  // Core barrier clamps at HARD_SECTION_LOCK_Z[4] + 0.85
  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    for (const e of en.enemies) if (e.alive) en._despawnEnemy(e);
    en.enemies.length = 0;
    en.spawnTimer = 100;
    window.__BREAKPOINT__.setPlayer(0, -596, 0, 0);
  });
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  let coreMinZ = 0;
  let coreHit = false;
  for (let i = 0; i < 26; i++) {
    await page.waitForTimeout(50);
    const r = await page.evaluate(() => {
      const g = window.__BREAKPOINT__.game;
      return { z: g.player.pos.z, hit: !!g._sectionLockHit, state: g.state };
    });
    if (r.z < coreMinZ) coreMinZ = r.z;
    if (r.hit) coreHit = true;
    if (r.state !== 'playing') break;
  }
  await page.keyboard.up('KeyW');
  const coreStopZ = CORE_GATE_Z + 0.85;
  const coreWalkState = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return { gates: [...g.hardGatesOpened], gate4: g.hardGatesOpened[4], state: g.state, z: +g.player.pos.z.toFixed(2) };
  });
  check('core: locked Core barrier clamps player before Core compound', coreMinZ <= coreStopZ + 0.12 && coreMinZ >= coreStopZ - 0.12 && coreHit === true && coreWalkState.gate4 === false && coreWalkState.state === 'playing', { minZ: +coreMinZ.toFixed(2), stopZ: +coreStopZ.toFixed(2), hit: coreHit, gates: coreWalkState.gates });

  // clear Core section -> gate 4 opens -> Core approach checkpoint completes objective 4
  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    for (let i = 0; i < 33; i++) en._registerAreaKill(-560);
  });
  const coreGateOpen = await pollEval(page, () => {
    const g = window.__BREAKPOINT__.game;
    return { ok: g.hardGatesOpened[4] === true, gate4: g.hardGatesOpened[4], gates: [...g.hardGatesOpened] };
  }, 1200);
  check('core: clearing Core section opens gate 4', coreGateOpen.ok && coreGateOpen.value.gate4 === true, coreGateOpen.value);

  await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z), CORE_CHECKPOINT_Z);
  const holdObj = await pollEval(page, () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const s = bp.state();
    return { ok: g.hardObjectiveIndex === 5, objIdx: g.hardObjectiveIndex, title: s.hardObjectiveTitle, lock: s.hardSectionLock, gates: [...g.hardGatesOpened] };
  }, 1200);
  check('core: Core approach checkpoint completes objective 4 -> uplink objective (gate lock debug null)', holdObj.ok && holdObj.value.title === 'HOLD THE EXTRACTION UPLINK' && holdObj.value.lock === null && holdObj.value.gates[4] === true, holdObj.value);

  // hold finale + victory
  await page.evaluate((z) => window.__BREAKPOINT__.setPlayer(0, z), BEACON_Z);
  const holdOn = await pollEval(page, () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const s = bp.state();
    return {
      ok: s.holdActive === true && s.holdStarted === true,
      holdActive: s.holdActive,
      holdStarted: s.holdStarted,
      ambient: g.enemies._ambientHardDistrict(),
      gate4: g.hardGatesOpened[4],
      state: s.state,
    };
  }, 1200);
  await page.waitForTimeout(160);
  const holdHud = await readHud(page);
  check('hold: entering beacon starts uplink hold, guarantee off (ambient null)', holdOn.ok && holdOn.value.ambient === null && holdOn.value.gate4 === true && holdHud.action === 'DEFEND THE UPLINK', { hold: holdOn.value, action: holdHud.action, progress: holdHud.progress });
  await page.evaluate(() => window.__BREAKPOINT__.setHoldProgress(1));
  const clearedState = await pollEval(page, () => {
    const bp = window.__BREAKPOINT__;
    const s = bp.state();
    return { ok: s.state === 'cleared', state: s.state, holdActive: s.holdActive, objIdx: s.hardObjectiveIndex };
  }, 1200);
  check('hold: completed uplink ends hold and starts extraction (cleared)', clearedState.ok && clearedState.value.holdActive === false && clearedState.value.objIdx === 6, clearedState.value);
  const victoryState = await pollEval(page, () => {
    const s = window.__BREAKPOINT__.state();
    const ov = document.getElementById('overlay-victory');
    return { ok: s.state === 'victory' && !!ov && ov.classList.contains('active'), state: s.state, overlay: !!ov && ov.classList.contains('active') };
  }, 7000, 120);
  check('victory: extraction sequence reaches victory overlay', victoryState.ok && victoryState.value.state === 'victory' && victoryState.value.overlay === true, { elapsed: victoryState.elapsed, got: victoryState.value });

  // ---------------------------------------------------- layout, HUD, FPS, all-cleared
  await page.setViewportSize({ width: 1280, height: 800 });
  await startMode(page, 'hard');
  const fps = await page.evaluate(() => new Promise((res) => {
    let n = 0;
    const t0 = performance.now();
    function frame() {
      n++;
      if (performance.now() - t0 < 1000) requestAnimationFrame(frame);
      else res({ frames: n, ms: Math.round(performance.now() - t0) });
    }
    requestAnimationFrame(frame);
  }));
  const fpsVal = fps.frames / (fps.ms / 1000);
  check('perf: reasonable FPS while playing hard', fpsVal >= 20, `${fpsVal.toFixed(1)} fps (${fps.frames} frames / ${fps.ms}ms)`);

  const layoutAt = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(320);
    const layout = await page.evaluate(() => {
      const rect = (id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
      };
      const row = document.getElementById('directive-sector-row');
      const dir = document.getElementById('directive');
      const de = document.documentElement;
      return {
        vw: window.innerWidth,
        vh: window.innerHeight,
        scrollW: de.scrollWidth,
        scrollH: de.scrollHeight,
        rowOverflow: row ? row.scrollWidth - row.clientWidth : null,
        dirOverflow: dir ? dir.scrollWidth - dir.clientWidth : null,
        directive: rect('directive'),
        action: rect('directive-action'),
        progress: rect('objective-progress'),
        sectorRow: rect('directive-sector-row'),
      };
    });
    const hud = await readHud(page);
    return { layout, hud };
  };

  for (const [w, h] of [[1280, 800], [1440, 900]]) {
    const { layout, hud } = await layoutAt(w, h);
    const inBounds =
      layout.scrollW <= layout.vw &&
      layout.scrollH <= layout.vh &&
      layout.rowOverflow <= 0 &&
      layout.dirOverflow <= 0 &&
      layout.directive &&
      layout.directive.l >= 0 &&
      layout.directive.r <= layout.vw &&
      layout.directive.t >= 0 &&
      layout.directive.b <= layout.vh &&
      layout.sectorRow &&
      layout.sectorRow.r <= layout.vw &&
      layout.sectorRow.b <= layout.vh;
    check(`layout ${w}x${h}: no overflow / directive + sector row in bounds`, inBounds, layout);
    check(
      `layout ${w}x${h}: single-section HUD texts`,
      hud.action === 'CLEAR HARBOR ROW' && hud.progress === 'SECTION 0/1 · GATE LOCKED' && hud.sectorName === 'HARBOR ROW' && hud.sectorKills === '0' && hud.sectorQuota === '33' && hud.sectorRowHidden === false,
      hud,
    );
  }

  // onAllAreasCleared fires once after all 5 district sections clear
  const allCleared = await page.evaluate((L) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    let calls = 0;
    const orig = g.onAllAreasCleared.bind(g);
    g.onAllAreasCleared = () => { calls++; orig(); };
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i < 33; i++) en._registerAreaKill(-k * L + 10);
    }
    const s = bp.state();
    return {
      calls,
      cleared: en.clearedCount,
      total: en.totalAreas,
      areas: en.getAreaStatus().map((a) => a.cleared),
      allDebug: s.allAreasCleared,
      clearedDebug: s.areaCleared,
      totalDebug: s.areaTotal,
      pendingAfter: en.pending.length,
    };
  }, CHUNK_LEN);
  check('all sections cleared: 5/5 clears fire onAllAreasCleared once', allCleared.calls === 1 && allCleared.cleared === 5 && allCleared.total === 5 && allCleared.areas.every(Boolean) && allCleared.allDebug === true && allCleared.totalDebug === 5 && allCleared.pendingAfter === 0, allCleared);
} catch (err) {
  check('test harness completed without throwing', false, String(err && err.stack ? err.stack : err));
} finally {
  check('console/page errors: none', pageErrors.length === 0 && consoleErrors.length === 0, { pageErrors: pageErrors.slice(0, 5), consoleErrors: consoleErrors.slice(0, 5) });
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  for (const f of failed) console.log(` - ${f.name}`);
  process.exitCode = 1;
}
