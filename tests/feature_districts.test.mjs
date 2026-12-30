// Per-district gameplay mechanics regression test.
// Run after `npm run build`:  node tests/feature_districts.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = new URL('../index.html', import.meta.url).href;

let passed = 0;
let failed = 0;
const failures = [];
function check(name, ok, detail = '') {
  const pass = !!ok;
  if (pass) passed++;
  else {
    failed++;
    failures.push(name);
  }
  const suffix = detail === '' || detail === null || detail === undefined ? '' : ` :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${suffix}`);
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

const tStart = Date.now();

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

  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await page.waitForTimeout(300);

  // in-page helpers (test-only isolation + spot finding)
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const T = {};
    T.g = () => window.__BREAKPOINT__.game;
    T.d = () => window.__BREAKPOINT__.game.districts;
    T.sleep = (ms) => new Promise((res) => setTimeout(res, ms));
    T.poll = async (fn, timeout = 2000, interval = 40) => {
      const t0 = performance.now();
      let v = fn();
      while (!v && performance.now() - t0 <= timeout) {
        await T.sleep(interval);
        v = fn();
      }
      return v;
    };
    T.dbg = () => window.__BREAKPOINT__.state().districtMechanics;
    T.heal = () => {
      const p = T.g().player;
      p.health = 100;
      p.shield = 0;
      p.shieldMax = 0;
      p.shieldTimer = 0;
      p.dead = false;
      p.regenDelay = 0;
      p.slowTimer = 0;
      p.slowFactor = 1;
      p.vel.set(0, 0, 0);
    };
    T.suppress = () => {
      const g = T.g();
      const en = g.enemies;
      for (const enc of g.encounters || []) enc.done = true;
      for (const sp of g.expansionSpawns || []) sp.done = true;
      g.suppressSpawnWarnings = true;
      en._ensureLiveSectionPressure = () => {};
      en.spawnTimer = 99999;
      en._livePressureCooldown = 99999;
      for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
      for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
      en.enemies.length = 0;
      en.pending.length = 0;
      if (typeof en.clearProjectiles === 'function') en.clearProjectiles();
    };
    T.setPlayer = (x, z, yaw = 0, pitch = 0, y = null) => {
      const g = T.g();
      g.world.updateChunks(z);
      const gy = y === null || y === undefined ? g.world.groundHeightAt(x, z) : y;
      g.player.pos.set(x, gy, z);
      g.player.vel.set(0, 0, 0);
      g.player.yaw = yaw;
      g.player.pitch = pitch;
      g.player.grounded = true;
      g.player.wasInWater = false;
      g.player.syncCamera();
    };
    T.vec = (x, y, z) => T.g().camera.position.clone().set(x, y, z);
    T.openAt = (x, z, clearance = 0.55) => {
      const g = T.g();
      if (g.world.inCanal(x, z)) return false;
      const gy = g.world.groundHeightAt(x, z);
      return !g.world.sphereHit(T.vec(x, gy + 0.9, z), clearance);
    };
    // Open spot within chunk `chunk` at radius [rMin, rMax] from source with desired line-of-sight block state.
    T.findCoreSpot = (wantBlocked, rMin, rMax, chunk = 4) => {
      const g = T.g();
      const d = T.d();
      const c = d.core;
      for (let r = rMin; r <= rMax; r += 0.5) {
        for (let a = 0; a < 64; a++) {
          const ang = (a / 64) * Math.PI * 2 + 0.05;
          const x = Math.round((c.srcX + Math.cos(ang) * r) * 10) / 10;
          const z = Math.round((c.srcZ + Math.sin(ang) * r) * 10) / 10;
          if (g.world.chunkIndexAtZ(z) !== chunk) continue;
          if (g.world.outOfBounds(T.vec(x, 0.9, z), 2, 20)) continue;
          if (!T.openAt(x, z, 0.55)) continue;
          if (d.coreLineBlocked(x, z) === wantBlocked) return { x, z, r, gy: g.world.groundHeightAt(x, z) };
        }
      }
      return null;
    };
    T.deployPlayer = (spot) => {
      const g = T.g();
      g.world.updateChunks(spot.z);
      g.player.pos.set(spot.x, spot.gy, spot.z);
      g.player.vel.set(0, 0, 0);
      g.player.grounded = true;
      g.player.yaw = 0;
      g.player.pitch = 0;
      g.player.syncCamera();
    };
    T.toastTexts = () => [...document.querySelectorAll('#toasts .toast-site')].map((e) => e.textContent || '');
    window.__T = T;
  });

  // shared sanity: fixed FX pool size (no unbounded mesh creation)
  const fxPool = await page.evaluate(() => {
    const g = window.__T.g();
    const d = window.__T.d();
    return { children: d.group ? d.group.children.length : -1, hasForceDistrict: typeof d.forceDistrict === 'function', hasForcePhase: typeof d.forcePhase === 'function' };
  });
  check('foundation: district FX group exists with fixed pool', fxPool.children > 30 && fxPool.children < 140, fxPool);
  check('foundation: debug helpers forceDistrict/forcePhase exposed', fxPool.hasForceDistrict && fxPool.hasForcePhase);

  // ---------------------------------------------------- setEnabled opt-out API
  const toggle = await page.evaluate(async () => {
    const T = window.__T;
    const d = T.d();
    const out = {};
    T.suppress();
    d.forceDistrict(0);
    d.forcePhase('storm');
    await T.sleep(170);
    const before = T.dbg();
    out.before = {
      enabled: before.enabled,
      active: before.activeDistrict,
      visible: before.hud.visibleMeshes,
      rain: before.hud.rainVisible,
      overlay: before.hud.overlay,
      fog: before.hud.fogActive,
    };
    const r1 = d.setEnabled(false);
    const r2 = d.setEnabled(false); // idempotent
    await T.sleep(90);
    const off = T.dbg();
    out.off = {
      r1,
      r2,
      enabled: off.enabled,
      active: off.activeDistrict,
      phase: off.phase,
      engaged: off.engaged,
      visible: off.hud.visibleMeshes,
      rain: off.hud.rainVisible,
      overlay: off.hud.overlay,
      overlayDom: !!document.getElementById('district-fx-overlay'),
      fog: off.hud.fogActive,
      hazards: off.activeHazards,
    };
    // debug forcing must not resurrect anything while disabled
    d.forcePhase('storm');
    d.forceDistrict(2);
    await T.sleep(120);
    const off2 = T.dbg();
    out.offAfterForce = {
      district: off2.district,
      active: off2.activeDistrict,
      phase: off2.phase,
      visible: off2.hud.visibleMeshes,
      pockets: off2.oldtown.pockets,
    };
    const r3 = d.setEnabled(true);
    await T.sleep(160);
    const on = T.dbg();
    out.on = { r3, enabled: on.enabled, active: on.activeDistrict, phase: on.phase, district: on.district, visible: on.hud.visibleMeshes };
    out.allDistricts = [];
    const hazardSetups = [
      () => {
        d.forcePhase('storm');
        d.forcePhase('lightning');
      },
      () => {
        d.forcePhase('surge');
        d.forcePhase('vent');
      },
      () => {
        d.forcePhase('eclipse');
        d.forcePhase('gas');
      },
      () => d.forcePhase('active'),
      () => d.forcePhase('ring'),
    ];
    for (let k = 0; k < 5; k++) {
      d.setEnabled(true);
      d.forceDistrict(k);
      hazardSetups[k]();
      await T.sleep(90);
      const preDbg = T.dbg();
      const pre = {
        soup: Object.values(preDbg.activeHazards).reduce((a, b) => a + b, 0),
        visible: preDbg.hud.visibleMeshes,
        hazards: preDbg.activeHazards,
      };
      const r = d.setEnabled(false);
      await T.sleep(70);
      const offD = T.dbg();
      out.allDistricts.push({
        k,
        pre,
        r,
        after: {
          enabled: offD.enabled,
          active: offD.activeDistrict,
          phase: offD.phase,
          engaged: offD.engaged,
          visible: offD.hud.visibleMeshes,
          rain: offD.hud.rainVisible,
          overlay: offD.hud.overlay,
          overlayDom: !!document.getElementById('district-fx-overlay'),
          fog: offD.hud.fogActive,
          hazards: offD.activeHazards,
          expTargets: offD.expTargets,
          pockets: offD.oldtown.pockets,
        },
      });
    }
    d.setEnabled(true);
    // resetRun preserves the disabled flag (test isolation across restarts)
    d.setEnabled(false);
    T.g().resetRun();
    await T.sleep(110);
    const offAfterReset = T.dbg();
    d.setEnabled(true);
    await T.sleep(160);
    const reenabled = T.dbg();
    out.resetKeepsDisabled = {
      enabled: offAfterReset.enabled,
      active: offAfterReset.activeDistrict,
      phase: offAfterReset.phase,
      visible: offAfterReset.hud.visibleMeshes,
      reenabled: reenabled.enabled,
      reenabledActive: reenabled.activeDistrict,
    };
    return out;
  });

  check('toggle: default enabled with active storm FX', toggle.before.enabled === true && toggle.before.active === 0 && toggle.before.visible > 0 && toggle.before.rain && toggle.before.overlay && toggle.before.fog, toggle.before);
  check('toggle: setEnabled(false) is idempotent and cleans hazards/FX/DOM/fog', toggle.off.r1 === false && toggle.off.r2 === false && toggle.off.enabled === false && toggle.off.active === -1 && toggle.off.phase === 'idle' && toggle.off.engaged === false && toggle.off.visible === 0 && !toggle.off.rain && !toggle.off.overlay && !toggle.off.overlayDom && !toggle.off.fog && toggle.off.hazards.telegraphs === 0 && toggle.off.hazards.flashes === 0, toggle.off);
  check('toggle: disabled skips forcing/spawning entirely', toggle.offAfterForce.district === 0 && toggle.offAfterForce.active === -1 && toggle.offAfterForce.phase === 'idle' && toggle.offAfterForce.visible === 0 && toggle.offAfterForce.pockets === 0, toggle.offAfterForce);
  check('toggle: setEnabled(true) resumes with a fresh entry state', toggle.on.r3 === true && toggle.on.enabled === true && toggle.on.active === toggle.on.district && toggle.on.phase === 'calm' && toggle.on.visible === 0, toggle.on);
  check(
    'toggle: setEnabled(false) cleans active hazards for every district',
    toggle.allDistricts.length === 5 &&
      toggle.allDistricts.every(
        (e) =>
          e.pre.soup > 0 &&
          e.r === false &&
          e.after.enabled === false &&
          e.after.active === -1 &&
          e.after.phase === 'idle' &&
          e.after.engaged === false &&
          e.after.visible === 0 &&
          !e.after.rain &&
          !e.after.overlay &&
          !e.after.overlayDom &&
          !e.after.fog &&
          e.after.expTargets === 0 &&
          e.after.pockets === 0 &&
          Object.values(e.after.hazards).every((v) => v === 0),
      ),
    toggle.allDistricts,
  );
  check('toggle: resetRun preserves disabled state', toggle.resetKeepsDisabled.enabled === false && toggle.resetKeepsDisabled.active === -1 && toggle.resetKeepsDisabled.phase === 'idle' && toggle.resetKeepsDisabled.visible === 0 && toggle.resetKeepsDisabled.reenabled === true && toggle.resetKeepsDisabled.reenabledActive === 0, toggle.resetKeepsDisabled);

  // =========================================================================
  // 1. HARBOR ROW — MONSOON SURGE (real cycle + forced strikes + gust)
  // =========================================================================
  const harbor = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    T.suppress();
    const out = {};
    let st = d.forceDistrict(0);
    out.enter = { district: st.district, districtId: st.districtId, name: st.districtName, active: st.activeDistrict, phase: st.phase, calmPhase: st.harbor.phase, entry: st.harbor.entry };
    await T.sleep(400);
    let dbg = T.dbg();
    out.entryAdvance = { phase: dbg.harbor.phase, phaseT: dbg.harbor.phaseT, engaged: dbg.engaged };

    // real timer chain: warning -> storm (3.0 s) -> telegraphed strike (~0.55 + 0.95 s)
    d.forcePhase('warning');
    await T.sleep(120);
    out.warning = { phase: T.dbg().harbor.phase, phaseT: T.dbg().harbor.phaseT, warningFlag: T.dbg().harbor.warning, toasts: T.toastTexts() };
    await T.sleep(3050);
    dbg = T.dbg();
    out.storm = { phase: dbg.harbor.phase, storming: dbg.harbor.storming, rainVisible: dbg.hud.rainVisible, rainOpacity: dbg.hud.rainOpacity, overlay: dbg.hud.overlay, fog: dbg.hud.fogActive, strikes: dbg.harbor.strikes };
    const sawTelegraph = await T.poll(() => T.dbg().activeHazards.telegraphs >= 1, 1200, 30);
    const sawStrike = await T.poll(() => T.dbg().harbor.strikes >= 1, 1800, 30);
    out.realStrike = { sawTelegraph: !!sawTelegraph, sawStrike: !!sawStrike, strikes: T.dbg().harbor.strikes, blocksDestroyed: T.dbg().harbor.blocksDestroyed };

    // real calm cleanup: rain/fog/overlay/telegraphs clear
    d.forcePhase('calm');
    await T.sleep(900);
    dbg = T.dbg();
    out.calmCleanup = { phase: dbg.harbor.phase, rainVisible: dbg.hud.rainVisible, overlay: dbg.hud.overlay, fog: dbg.hud.fogActive, telegraphs: dbg.activeHazards.telegraphs, visible: dbg.hud.visibleMeshes };

    // forced strike at player + spawned brute: telegraph, damage, stun, cleanup
    T.heal();
    const p = g.player.pos;
    const px = p.x;
    const pz = p.z;
    const enemyId = bp.spawnEnemy('brute', px + 2.0, null, pz);
    await T.sleep(30);
    const e0 = g.enemies.enemies.find((e) => e.id === enemyId);
    const hp0 = e0 ? e0.hp : -1;
    const strikes0 = T.dbg().harbor.strikes;
    d.forcePhase('lightning', { x: px + 1.5, z: pz });
    await T.sleep(90);
    dbg = T.dbg();
    out.strikeTelegraph = { telegraphs: dbg.activeHazards.telegraphs, visible: dbg.hud.visibleMeshes, strikesDelta: dbg.harbor.strikes - strikes0 };
    await T.sleep(1080);
    const e1 = g.enemies.enemies.find((e) => e.id === enemyId);
    dbg = T.dbg();
    out.strikeResult = {
      strikesDelta: dbg.harbor.strikes - strikes0,
      playerHits: dbg.harbor.playerHits,
      health: g.player.health,
      enemiesHit: dbg.harbor.enemiesHit,
      enemyHpBefore: Math.round(hp0),
      enemyHpAfter: e1 ? Math.round(e1.hp) : -1,
      enemyStun: e1 && e1.alive ? +(e1.stunT || 0).toFixed(2) : e1 ? 0 : -1,
      telegraphsLeft: T.dbg().activeHazards.telegraphs,
    };
    if (e1 && e1.alive) g.enemies._despawnEnemy(e1);
    g.enemies.enemies.length = 0;

    // gust: telegraphed, pushes player sideways, no damage
    T.heal();
    T.setPlayer(0, pz, 0, 0);
    await T.sleep(60);
    const x0 = g.player.pos.x;
    d.forcePhase('gust');
    await T.sleep(110);
    out.gustWarning = { state: T.dbg().harbor.gustState, dirX: T.dbg().harbor.gustDirX, rainVisible: T.dbg().hud.rainVisible, toasts: T.toastTexts() };
    await T.sleep(1950);
    dbg = T.dbg();
    out.gustResult = {
      gusts: dbg.harbor.gusts,
      state: dbg.harbor.gustState,
      dx: +(g.player.pos.x - x0).toFixed(2),
      health: g.player.health,
      playerHits: dbg.harbor.playerHits,
    };
    d.forcePhase('calm');
    return out;
  });

  check('harbor: forceDistrict enters HARBOR ROW in calm entry state', harbor.enter.district === 0 && harbor.enter.districtId === 'harbor' && harbor.enter.name === 'HARBOR ROW' && harbor.enter.active === 0 && harbor.enter.calmPhase === 'calm' && harbor.enter.entry === true, harbor.enter);
  check('harbor: entry calm timer advances while playing', harbor.entryAdvance.phase === 'calm' && harbor.entryAdvance.phaseT > 0.2 && harbor.entryAdvance.engaged === true, harbor.entryAdvance);
  check('harbor: warning phase starts with STORM FRONT toast', harbor.warning.phase === 'warning' && harbor.warning.warningFlag === true && harbor.warning.toasts.includes('STORM FRONT'), harbor.warning);
  check('harbor: real timer transitions warning -> storm with rain/fog/overlay', harbor.storm.phase === 'storm' && harbor.storm.storming && harbor.storm.rainVisible && harbor.storm.rainOpacity > 0.2 && harbor.storm.overlay && harbor.storm.fog, harbor.storm);
  check('harbor: real storm produces telegraphed lightning strike', harbor.realStrike.sawTelegraph && harbor.realStrike.sawStrike && harbor.realStrike.strikes >= 1, harbor.realStrike);
  check('harbor: calm cleanup hides rain/fog/overlay and cancels telegraphs', harbor.calmCleanup.phase === 'calm' && !harbor.calmCleanup.rainVisible && !harbor.calmCleanup.overlay && !harbor.calmCleanup.fog && harbor.calmCleanup.telegraphs === 0, harbor.calmCleanup);
  check('harbor: forced lightning shows pulsing telegraph ring before impact', harbor.strikeTelegraph.telegraphs === 1 && harbor.strikeTelegraph.visible >= 2 && harbor.strikeTelegraph.strikesDelta === 0, harbor.strikeTelegraph);
  check('harbor: lightning damages player via hurtPlayer', harbor.strikeResult.strikesDelta === 1 && harbor.strikeResult.playerHits >= 1 && harbor.strikeResult.health < 99, harbor.strikeResult);
  check('harbor: lightning damages + stuns nearby enemy', harbor.strikeResult.enemiesHit >= 1 && harbor.strikeResult.enemyHpAfter >= 0 && harbor.strikeResult.enemyHpAfter < harbor.strikeResult.enemyHpBefore && harbor.strikeResult.enemyStun > 0, harbor.strikeResult);
  check('harbor: strike hazard cleans up after resolving', harbor.strikeResult.telegraphsLeft === 0, harbor.strikeResult);
  check('harbor: gust is telegraphed in storm and pushes player without damage', harbor.gustWarning.state === 'warning' && harbor.gustWarning.rainVisible && harbor.gustResult.gusts >= 1 && Math.abs(harbor.gustResult.dx) > 0.6 && harbor.gustResult.health >= 99, { warn: harbor.gustWarning, res: harbor.gustResult });

  // =========================================================================
  // 2. IRONWORKS — FURNACE PRESSURE
  // =========================================================================
  const iron = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    T.suppress();
    T.heal();
    const out = {};
    let st = d.forceDistrict(1);
    out.enter = { district: st.district, name: st.districtName, phase: st.ironworks.phase, entry: st.ironworks.entry };

    // forced surge: batches of telegraphed vents spawn around the player
    d.forcePhase('surge');
    await T.sleep(120);
    out.surgeStart = { phase: T.dbg().ironworks.phase, overlay: T.dbg().hud.overlay, toasts: T.toastTexts() };
    const gotVents = await T.poll(() => T.dbg().ironworks.ventsSpawned >= 3 && T.dbg().activeHazards.ventsTelegraphing >= 1, 1000, 30);
    out.surgeVents = { spawned: T.dbg().ironworks.ventsSpawned, telegraphing: T.dbg().activeHazards.ventsTelegraphing, visible: T.dbg().hud.visibleMeshes, overlayOp: T.dbg().hud.overlayOpacity, gotVents: !!gotVents };
    // stop spawning, then verify vents finish erupting + cleanup
    d.forcePhase('calm');
    await T.sleep(1900);
    out.surgeCleanup = { telegraphing: T.dbg().activeHazards.ventsTelegraphing, after: T.dbg().activeHazards.ventsAfter, overlay: T.dbg().hud.overlay, fog: T.dbg().hud.fogActive, visible: T.dbg().hud.visibleMeshes, eruptions: T.dbg().ironworks.eruptions };

    // forced vent under the player: telegraph ring, then damage + upward launch
    T.heal();
    const p = g.player.pos;
    const px = p.x;
    const pz = p.z;
    T.setPlayer(px, pz, 0, 0);
    await T.sleep(40);
    const launches0 = T.dbg().ironworks.playerLaunches;
    const hits0 = T.dbg().ironworks.playerHits;
    d.forcePhase('vent', { x: px + 2.0, z: pz });
    await T.sleep(130);
    let dbg = T.dbg();
    out.ventTelegraph = { telegraphing: dbg.activeHazards.ventsTelegraphing, health: g.player.health, visible: dbg.hud.visibleMeshes, toasts: T.toastTexts() };
    await T.sleep(1120);
    dbg = T.dbg();
    out.ventPlayer = {
      health: g.player.health,
      playerHits: dbg.ironworks.playerHits - hits0,
      launches: dbg.ironworks.playerLaunches - launches0,
      y: +(g.player.pos.y - g.world.groundHeightAt(g.player.pos.x, g.player.pos.z)).toFixed(2),
      vy: +g.player.vel.y.toFixed(2),
      grounded: g.player.grounded,
    };
    await T.sleep(750);
    dbg = T.dbg();
    out.ventCleanup = { telegraphing: dbg.activeHazards.ventsTelegraphing, after: dbg.activeHazards.ventsAfter, visible: dbg.hud.visibleMeshes };

    // forced vent on an enemy: damage + stun
    T.heal();
    g.player.pos.set(px, g.world.groundHeightAt(px, pz), pz);
    g.player.vel.set(0, 0, 0);
    g.player.grounded = true;
    g.player.syncCamera();
    await T.sleep(60);
    const ex = px + 6.0;
    const ez = pz;
    const enemyId = bp.spawnEnemy('brute', ex, null, ez);
    await T.sleep(30);
    const e0 = g.enemies.enemies.find((e) => e.id === enemyId);
    const hp0 = e0 ? e0.hp : -1;
    const enemyHits0 = T.dbg().ironworks.enemiesHit;
    d.forcePhase('vent', { x: ex, z: ez });
    await T.sleep(1380);
    const e1 = g.enemies.enemies.find((e) => e.id === enemyId);
    dbg = T.dbg();
    out.ventEnemy = {
      enemiesHit: dbg.ironworks.enemiesHit - enemyHits0,
      hpBefore: Math.round(hp0),
      hpAfter: e1 ? Math.round(e1.hp) : -1,
      stun: e1 && e1.alive ? +(e1.stunT || 0).toFixed(2) : -1,
      erupt: dbg.ironworks.eruptions,
    };
    if (e1 && e1.alive) g.enemies._despawnEnemy(e1);
    g.enemies.enemies.length = 0;
    d.forcePhase('calm');
    return out;
  });

  check('ironworks: forceDistrict enters IRONWORKS calm entry state', iron.enter.district === 1 && iron.enter.name === 'IRONWORKS' && iron.enter.phase === 'calm' && iron.enter.entry === true, iron.enter);
  check('ironworks: forced surge fires FURNACE SURGE toast + warm overlay', iron.surgeStart.phase === 'surge' && iron.surgeStart.overlay && iron.surgeStart.toasts.includes('FURNACE SURGE'), iron.surgeStart);
  check('ironworks: surge spawns >=3 telegraphed vents around player', iron.surgeVents.gotVents && iron.surgeVents.spawned >= 3 && iron.surgeVents.telegraphing >= 1 && iron.surgeVents.visible >= 3, iron.surgeVents);
  check('ironworks: vents finish erupting and clean up after surge', iron.surgeCleanup.telegraphing === 0 && iron.surgeCleanup.after === 0 && iron.surgeCleanup.eruptions >= 1 && !iron.surgeCleanup.overlay && !iron.surgeCleanup.fog, iron.surgeCleanup);
  check('ironworks: vent telegraph appears before damage (player unharmed)', iron.ventTelegraph.telegraphing === 1 && iron.ventTelegraph.health >= 99 && iron.ventTelegraph.visible >= 3, iron.ventTelegraph);
  check('ironworks: eruption damages player and launches upward', iron.ventPlayer.playerHits === 1 && iron.ventPlayer.health < 99 && iron.ventPlayer.launches === 1 && (iron.ventPlayer.y > 0.4 || iron.ventPlayer.vy > 1) && iron.ventPlayer.grounded === false, iron.ventPlayer);
  check('ironworks: eruption hazard cleans up after afterglow', iron.ventCleanup.telegraphing === 0 && iron.ventCleanup.after === 0 && iron.ventCleanup.visible === 0, iron.ventCleanup);
  check('ironworks: eruption damages + stuns enemy', iron.ventEnemy.enemiesHit >= 1 && iron.ventEnemy.hpAfter >= 0 && iron.ventEnemy.hpAfter < iron.ventEnemy.hpBefore && iron.ventEnemy.stun > 0, iron.ventEnemy);

  // =========================================================================
  // 3. OLD TOWN — GASLIGHT ECLIPSE
  // =========================================================================
  const oldtown = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    T.suppress();
    T.heal();
    const out = {};
    const st = d.forceDistrict(2);
    out.enter = { district: st.district, name: st.districtName, eclipse: st.oldtown.eclipse, gasTimer: st.oldtown.gasTimer };
    // freeze the natural gas timer so forced spawns in this scenario stay deterministic
    d.oldtown.gasTimer = 9999;

    // eclipse overlay + fog, then fade back normal
    d.forcePhase('eclipse');
    await T.sleep(750);
    let dbg = T.dbg();
    out.eclipse = { eclipse: dbg.oldtown.eclipse, vis: dbg.oldtown.eclipseVis, overlay: dbg.hud.overlay, overlayOp: dbg.hud.overlayOpacity, fog: dbg.hud.fogActive, toasts: T.toastTexts() };
    d.forcePhase('normal');
    await T.sleep(900);
    dbg = T.dbg();
    out.normal = { eclipse: dbg.oldtown.eclipse, vis: dbg.oldtown.eclipseVis, overlay: dbg.hud.overlay, overlayOp: dbg.hud.overlayOpacity, fog: dbg.hud.fogActive };

    // natural gas pocket spawn via debug (default lifetime range) + expTarget registration
    T.heal();
    const p = g.player.pos;
    const px = p.x;
    const pz = p.z;
    d.forcePhase('gas');
    await T.sleep(100);
    dbg = T.dbg();
    const pocket0 = d.oldtown.pockets.find((s) => s.active) || null;
    out.spawn = {
      pockets: dbg.oldtown.pockets,
      registered: dbg.oldtown.pocketsRegistered,
      expTargets: dbg.expTargets,
      life: pocket0 ? +pocket0.life.toFixed(2) : -1,
      inExpArray: pocket0 ? g.enemies.expTargets.includes(pocket0.target) : false,
      targetAlive: pocket0 ? !!pocket0.target.alive : false,
      isExpTarget: pocket0 ? !!pocket0.target.isExpTarget : false,
      toasts: T.toastTexts(),
    };

    // expiry: short-life forced pocket unregisters and hides cleanly
    for (const s of d.oldtown.pockets) if (s.active) d._expirePocket(s);
    await T.sleep(40);
    const spawnedBefore = T.dbg().oldtown.spawned;
    d.forcePhase('gas', { x: px + 5, z: pz, life: 1.2 });
    await T.sleep(150);
    const mid = T.dbg();
    out.expiryMid = { pockets: mid.oldtown.pockets, registered: mid.oldtown.pocketsRegistered, expTargets: mid.expTargets, spawnedDelta: mid.oldtown.spawned - spawnedBefore };
    await T.sleep(1350);
    dbg = T.dbg();
    out.expiry = { pockets: dbg.oldtown.pockets, registered: dbg.oldtown.pocketsRegistered, expTargets: dbg.expTargets };

    // ignition + chain reaction + player/enemy damage (rocket-explosion route)
    T.heal();
    d.forcePhase('normal');
    for (const s of d.oldtown.pockets) if (s.active) d._expirePocket(s);
    T.setPlayer(px, pz, 0, 0);
    await T.sleep(60);
    const enemyId = bp.spawnEnemy('brute', px + 2.0, null, pz);
    await T.sleep(30);
    const e0 = g.enemies.enemies.find((e) => e.id === enemyId);
    const hp0 = e0 ? e0.hp : -1;
    d.forcePhase('gas', { x: px + 2.5, z: pz, life: 6 });
    d.forcePhase('gas', { x: px + 7.0, z: pz, life: 6 });
    await T.sleep(120);
    const pre = T.dbg();
    out.chainPre = { pockets: pre.oldtown.pockets, registered: pre.oldtown.pocketsRegistered, expTargets: pre.expTargets };
    const ign0 = pre.oldtown.ignited;
    const exp0 = pre.oldtown.explosions;
    // direct rocket-style explosion near the first pocket -> expTarget.takeDamage route
    bp.explodeAt(px + 2.5, 1.2, pz, { radius: 2.0, damage: 60, selfDamage: 0, source: 'rocket' });
    await T.sleep(600);
    const e1 = g.enemies.enemies.find((e) => e.id === enemyId);
    dbg = T.dbg();
    out.chain = {
      ignited: dbg.oldtown.ignited - ign0,
      explosions: dbg.oldtown.explosions - exp0,
      chains: dbg.oldtown.chains,
      playerHits: dbg.oldtown.playerHits,
      health: g.player.health,
      pockets: dbg.oldtown.pockets,
      registered: dbg.oldtown.pocketsRegistered,
      expTargets: dbg.expTargets,
      enemyHpBefore: Math.round(hp0),
      enemyHpAfter: e1 ? Math.round(e1.hp) : -1,
      enemyAlive: e1 ? !!e1.alive : false,
      enemyKilled: dbg.oldtown.enemiesKilled,
    };
    if (e1 && e1.alive) g.enemies._despawnEnemy(e1);
    g.enemies.enemies.length = 0;

    // hitscan/laser bullet route: verify hitscanHit resolves the pocket target, then fire laser
    T.heal();
    // let any barrels/cars armed by the gas blasts finish their chain first so a
    // late secondary explosion can't ignite the freshly spawned test pocket
    await T.poll(
      () =>
        g.world.barrels.every((b) => b.dead || !b.armed) &&
        g.world.cars.list.every((c) => !c.alive || !c.armed),
      2500,
      60,
    );
    await T.sleep(150);
    for (const s of d.oldtown.pockets) if (s.active) d._expirePocket(s);
    T.setPlayer(px, pz, 0, 0);
    await T.sleep(60);
    // find an open straight lane around the player's z for a 6 m shot
    let lane = null;
    for (let dx = 0; dx <= 8 && !lane; dx += 2) {
      for (const s of dx === 0 ? [0] : [dx, -dx]) {
        const gx = px + s;
        const gz = pz - 6;
        if (!T.openAt(gx, gz, 1.2)) continue;
        let clear = true;
        for (let t = 1; t <= 5; t++) {
          const zz = pz - (6 * t) / 6;
          if (g.world.sphereHit(T.vec(gx, 1.25, zz), 0.12)) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        if (g.world.sphereHit(T.vec(gx, 1.62, pz), 0.12)) continue;
        lane = { gx, gz };
        break;
      }
    }
    d.forcePhase('gas', { x: lane ? lane.gx : px, z: lane ? lane.gz : pz - 6, life: 8 });
    await T.sleep(90);
    const slot = d.oldtown.pockets.find((s) => s.active);
    const spawnDiag = { found: !!slot, active: d.oldtown.pockets.filter((s) => s.active).length, slots: d.oldtown.pockets.map((s) => ({ a: s.active, i: s.igniting, life: s.life })) };
    const gpos = slot ? slot.pos : T.vec(px, 1.2, pz - 6);
    const pgy = g.world.groundHeightAt(gpos.x - 0, gpos.z + 6);
    // stand 6 m south of the pocket and aim directly at it
    T.setPlayer(gpos.x, gpos.z + 6, 0, 0);
    await T.sleep(50);
    const cam = g.camera.position;
    const tx = gpos.x - cam.x;
    const ty = gpos.y - cam.y;
    const tz = gpos.z - cam.z;
    const hlen = Math.hypot(tx, tz);
    const yaw = Math.atan2(-tx, -tz);
    const pitch = Math.atan2(ty, hlen);
    T.setPlayer(gpos.x, gpos.z + 6, yaw, pitch);
    g.player.syncCamera();
    await T.sleep(30);
    const hit = g.enemies.hitscanHit(gpos, 0.06);
    const before = T.dbg();
    const selected = bp.selectWeapon('laser');
    await T.sleep(300); // weapon swap takes ~0.21 s before it can fire
    // re-aim at the drifting pocket right before firing
    const cam2 = g.camera.position;
    const ax = gpos.x - cam2.x;
    const ay = gpos.y - cam2.y;
    const az = gpos.z - cam2.z;
    T.setPlayer(gpos.x, gpos.z + 6, Math.atan2(-ax, -az), Math.atan2(ay, Math.hypot(ax, az)));
    g.player.syncCamera();
    await T.sleep(40);
    const fired = bp.fire();
    await T.sleep(450);
    dbg = T.dbg();
    out.laser = {
      lane,
      spawnDiag,
      hitKind: hit ? hit.kind || hit.type || 'other' : null,
      hitscanResolvedPocket: !!(hit && hit.kind === 'gasPocket'),
      selected,
      fired,
      ignitedDelta: dbg.oldtown.ignited - before.oldtown.ignited,
      explosionsDelta: dbg.oldtown.explosions - before.oldtown.explosions,
      pockets: dbg.oldtown.pockets,
      expTargets: dbg.expTargets,
    };
    for (const s of d.oldtown.pockets) if (s.active) d._expirePocket(s);

    // block damage evidence: ignite a pocket next to a ground-floor wooden crate
    T.heal();
    let crate = null;
    for (const b of g.world.blocks.values()) {
      if (b.type !== 'wood') continue;
      if (g.world.chunkIndexAtZ(b.pos.z) !== 2) continue;
      if (b.pos.y > 3.0) continue;
      for (let ox = -2.4; ox <= 2.4 && !crate; ox += 0.6) {
        for (let oz = -2.4; oz <= 2.4 && !crate; oz += 0.6) {
          const x = +(b.pos.x + ox).toFixed(2);
          const z = +(b.pos.z + oz).toFixed(2);
          if (!T.openAt(x, z, 0.45)) continue;
          const gy = g.world.groundHeightAt(x, z);
          if (Math.hypot(x - b.pos.x, gy + 1.15 - b.pos.y, z - b.pos.z) <= 2.0) crate = { x, z, gy };
        }
      }
      if (crate) break;
    }
    let crateOut = { found: !!crate };
    if (crate) {
      const destroyed0 = T.dbg().oldtown.blocksDestroyed;
      const worldDestroyed0 = g.world.destroyedTotal;
      d.forcePhase('gas', { x: crate.x, z: crate.z, life: 8 });
      await T.sleep(90);
      // tiny triggering pop so the gas-pocket blast itself is what damages the crate
      bp.explodeAt(crate.x, crate.gy + 1.15, crate.z, { radius: 0.4, damage: 5, selfDamage: 0, source: 'rocket' });
      await T.sleep(550);
      const dd = T.dbg();
      crateOut = {
        found: true,
        blocksDestroyedDelta: dd.oldtown.blocksDestroyed - destroyed0,
        worldDestroyedDelta: g.world.destroyedTotal - worldDestroyed0,
        explosionsDelta: dd.oldtown.explosions,
        pockets: dd.oldtown.pockets,
      };
    }
    out.crate = crateOut;
    for (const s of d.oldtown.pockets) if (s.active) d._expirePocket(s);

    // central blast feedback: a solo gas detonation 10m away (outside the 7m
    // player damage falloff) must still drive shake, FOV punch and lens grime.
    T.heal();
    T.setPlayer(px, pz, 0, 0);
    await T.sleep(80);
    for (const b of g.world.barrels) if (!b.dead && b.armed) { b.armed = false; b.fuse = 0; }
    for (const c of g.world.cars.list) if (c.alive && c.armed) { c.armed = false; c.fuse = 0; }
    await T.sleep(60);
    const fb0 = bp.feedback();
    d._detonateGas(px + 10, 1.2, pz);
    const fb1 = bp.feedback();
    out.gasFeedback = {
      dist: 10,
      shakeCountDelta: fb1.shake.count - fb0.shake.count,
      trauma: fb1.shake.trauma,
      peak: fb1.shake.peak,
      fovKick: fb1.fovKick,
      lensAdded: fb1.lens.splatsAdded - fb0.lens.splatsAdded,
      rollKick: fb1.shake.rollKick,
      punch: fb1.shake.punch,
      health: g.player.health,
    };
    // defuse any props armed by the test blast so later scenarios start clean
    for (const b of g.world.barrels) if (!b.dead && b.armed) { b.armed = false; b.fuse = 0; }
    for (const c of g.world.cars.list) if (c.alive && c.armed) { c.armed = false; c.fuse = 0; }

    d.forcePhase('normal');
    return out;
  });

  check('oldtown: forceDistrict enters OLD TOWN calm entry state', oldtown.enter.district === 2 && oldtown.enter.name === 'OLD TOWN' && oldtown.enter.eclipse === false && oldtown.enter.gasTimer > 3.5, oldtown.enter);
  check('oldtown: eclipse adds dark violet overlay + fog and toast', oldtown.eclipse.eclipse && oldtown.eclipse.vis > 0.5 && oldtown.eclipse.overlay && oldtown.eclipse.overlayOp > 0.4 && oldtown.eclipse.fog && oldtown.eclipse.toasts.includes('GASLIGHT ECLIPSE'), oldtown.eclipse);
  check('oldtown: eclipse cleanup removes overlay/fog when normal', !oldtown.normal.eclipse && !oldtown.normal.overlay && !oldtown.normal.fog && oldtown.normal.vis < 0.15, oldtown.normal);
  check('oldtown: natural gas pocket spawns with lifetime 7-9s and registers expTarget', oldtown.spawn.pockets === 1 && oldtown.spawn.registered === 1 && oldtown.spawn.expTargets === 1 && oldtown.spawn.life >= 7 && oldtown.spawn.life <= 9 && oldtown.spawn.inExpArray && oldtown.spawn.targetAlive && oldtown.spawn.isExpTarget, oldtown.spawn);
  check('oldtown: GAS LEAK toast throttled/emitted on spawn', oldtown.spawn.toasts.includes('GAS LEAK'), oldtown.spawn.toasts);
  check('oldtown: short-life pocket registers then expires + unregisters cleanly', oldtown.expiryMid.expTargets === oldtown.expiryMid.pockets && oldtown.expiryMid.expTargets >= 1 && oldtown.expiry.pockets === 0 && oldtown.expiry.registered === 0 && oldtown.expiry.expTargets === 0, { mid: oldtown.expiryMid, end: oldtown.expiry });
  check('oldtown: explosion ignites pocket, chains to neighbour within 8m', oldtown.chainPre.pockets === 2 && oldtown.chainPre.registered === 2 && oldtown.chain.ignited >= 2 && oldtown.chain.explosions >= 2 && oldtown.chain.chains >= 1, { pre: oldtown.chainPre, chain: oldtown.chain });
  check('oldtown: gas ignition hurts player (falloff) via hurtPlayer', oldtown.chain.playerHits >= 1 && oldtown.chain.health < 99, oldtown.chain);
  check('oldtown: gas ignition damages enemy', oldtown.chain.enemyKilled >= 1 && ((oldtown.chain.enemyAlive && oldtown.chain.enemyHpAfter < oldtown.chain.enemyHpBefore) || !oldtown.chain.enemyAlive), oldtown.chain);
  check('oldtown: gas ignition damages nearby crate blocks (~100 block damage)', oldtown.crate.found && oldtown.crate.blocksDestroyedDelta >= 1 && oldtown.crate.worldDestroyedDelta >= 1, oldtown.crate);
  check('oldtown: all ignited pockets unregister + clean up', oldtown.chain.pockets === 0 && oldtown.chain.registered === 0 && oldtown.chain.expTargets === 0, oldtown.chain);
  check('oldtown: laser hitscan resolves pocket expTarget and ignites it', oldtown.laser.hitscanResolvedPocket && oldtown.laser.ignitedDelta >= 1 && oldtown.laser.explosionsDelta >= 1 && oldtown.laser.pockets === 0 && oldtown.laser.expTargets === 0, oldtown.laser);
  check('oldtown: gas detonation routes through central blast feedback (shake/FOV/lens at distance)',
    oldtown.gasFeedback &&
      oldtown.gasFeedback.shakeCountDelta >= 1 &&
      oldtown.gasFeedback.trauma >= 0.35 &&
      oldtown.gasFeedback.fovKick >= 0.8 &&
      oldtown.gasFeedback.lensAdded >= 1 &&
      oldtown.gasFeedback.health >= 99,
    oldtown.gasFeedback);

  // =========================================================================
  // 4. CIVIC MILE — AEGIS SWEEP
  // =========================================================================
  const civic = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    T.suppress();
    T.heal();
    const out = {};
    const st = d.forceDistrict(3);
    out.enter = { district: st.district, name: st.districtName, phase: st.civic.phase, timer: st.civic.timer };

    // real warning -> active transition + player hit + slow/knockback
    T.heal();
    d.forcePhase('warning');
    await T.sleep(140);
    let dbg = T.dbg();
    out.warning = {
      phase: dbg.civic.phase,
      beamsWarning: dbg.activeHazards.beamsWarning,
      beamsActive: dbg.activeHazards.beamsActive,
      visible: dbg.hud.visibleMeshes,
      dirs: dbg.civic.beams.map((b) => b.dir),
      toasts: T.toastTexts(),
      health: g.player.health,
    };
    await T.sleep(1050);
    dbg = T.dbg();
    out.active = {
      phase: dbg.civic.phase,
      beamsActive: dbg.activeHazards.beamsActive,
      beamsWarning: dbg.activeHazards.beamsWarning,
      sweeps: dbg.civic.sweeps,
      health: g.player.health,
      dirs: dbg.civic.beams.map((b) => b.dir),
      z: dbg.civic.beams.map((b) => b.z),
    };
    await T.sleep(720);
    dbg = T.dbg();
    out.hit = {
      playerHits: dbg.civic.playerHits,
      health: g.player.health,
      slowTimer: +g.player.slowTimer.toFixed(2),
      slowFactor: g.player.slowFactor,
      phase: dbg.civic.phase,
    };
    await T.sleep(1150);
    dbg = T.dbg();
    out.cleanup = { phase: dbg.civic.phase, beamsActive: dbg.activeHazards.beamsActive, beamsWarning: dbg.activeHazards.beamsWarning, visible: dbg.hud.visibleMeshes };

    // side-lane dodge + enemy hit
    T.heal();
    const pz = g.player.pos.z;
    let laneX = null;
    for (const x of [24, -24, 22, -22, 26, -26, 28, -28]) {
      if (T.openAt(x, pz, 0.55)) {
        laneX = x;
        break;
      }
    }
    T.setPlayer(laneX || 24, pz, 0, 0);
    await T.sleep(60);
    const enemyId = bp.spawnEnemy('brute', 0, null, pz - 6);
    await T.sleep(30);
    const e0 = g.enemies.enemies.find((e) => e.id === enemyId);
    const hp0 = e0 ? e0.hp : -1;
    const hits0 = T.dbg().civic.playerHits;
    const eh0 = T.dbg().civic.enemyHits;
    d.forcePhase('active');
    await T.sleep(520);
    const e1 = g.enemies.enemies.find((e) => e.id === enemyId);
    dbg = T.dbg();
    out.avoid = {
      laneX: laneX || 24,
      playerHitsDelta: dbg.civic.playerHits - hits0,
      health: g.player.health,
      enemyHitsDelta: dbg.civic.enemyHits - eh0,
      enemyHpBefore: Math.round(hp0),
      enemyHpAfter: e1 ? Math.round(e1.hp) : -1,
      enemyStun: e1 && e1.alive ? +(e1.stunT || 0).toFixed(2) : -1,
    };
    if (e1 && e1.alive) g.enemies._despawnEnemy(e1);
    g.enemies.enemies.length = 0;
    await T.sleep(1350);
    dbg = T.dbg();
    out.sweepEnd = { phase: dbg.civic.phase, beamsActive: dbg.activeHazards.beamsActive, visible: dbg.hud.visibleMeshes };
    return out;
  });

  check('civic: forceDistrict enters CIVIC MILE idle entry state', civic.enter.district === 3 && civic.enter.name === 'CIVIC MILE' && civic.enter.phase === 'idle' && civic.enter.timer > 4, civic.enter);
  check('civic: warning telegraphs two glowing floor strips/ghost fences + toast', civic.warning.phase === 'warning' && civic.warning.beamsWarning === 2 && civic.warning.beamsActive === 0 && civic.warning.visible >= 4 && civic.warning.toasts.includes('AEGIS SWEEP') && civic.warning.health >= 99, civic.warning);
  check('civic: real timer warning -> active turns on two opposite beams', civic.warning.phase === 'warning' && civic.active.phase === 'active' && civic.active.beamsActive === 2 && civic.active.beamsWarning === 0 && civic.active.sweeps >= 1 && civic.active.dirs[0] === 1 && civic.active.dirs[1] === -1, civic.active);
  check('civic: sweeping beam damages + slows player caught in avenue', civic.hit.playerHits >= 1 && civic.hit.health < 99 && civic.hit.slowTimer > 0 && civic.hit.slowFactor < 1, civic.hit);
  check('civic: beams/meshes clean up after active duration', civic.cleanup.phase === 'idle' && civic.cleanup.beamsActive === 0 && civic.cleanup.beamsWarning === 0 && civic.cleanup.visible === 0, civic.cleanup);
  check('civic: side lane avoids beam (no player damage)', civic.avoid.playerHitsDelta === 0 && civic.avoid.health >= 99, civic.avoid);
  check('civic: ground enemy in beam takes damage + stun', civic.avoid.enemyHitsDelta >= 1 && civic.avoid.enemyHpAfter >= 0 && civic.avoid.enemyHpAfter < civic.avoid.enemyHpBefore && civic.avoid.enemyStun > 0, civic.avoid);
  check('civic: second sweep ends clean', civic.sweepEnd.phase === 'idle' && civic.sweepEnd.beamsActive === 0 && civic.sweepEnd.visible === 0, civic.sweepEnd);

  // =========================================================================
  // 5. THE CORE — REACTOR PULSES
  // =========================================================================
  const core = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    T.suppress();
    T.heal();
    const out = {};
    const st = d.forceDistrict(4);
    out.enter = { district: st.district, name: st.districtName, phase: st.core.phase, timer: st.core.timer, source: st.core.source };
    await T.sleep(320);
    let dbg = T.dbg();
    out.entryTimer = { phase: dbg.core.phase, timer: dbg.core.timer, pulses: dbg.core.pulses };

    // ---- telegraph -> expanding ring -> player hit in the open
    T.heal();
    const openSpot = T.findCoreSpot(false, 6.5, 9.2);
    out.openSpot = openSpot;
    if (openSpot) T.deployPlayer(openSpot);
    await T.sleep(40);
    const hits0 = T.dbg().core.playerHits;
    d.forcePhase('telegraph');
    await T.sleep(420);
    dbg = T.dbg();
    out.telegraph = {
      phase: dbg.core.phase,
      visible: dbg.hud.visibleMeshes,
      overlay: dbg.hud.overlay,
      overlayOp: dbg.hud.overlayOpacity,
      accelerated: dbg.core.accelerated,
      speed: dbg.core.speed,
      maxRadius: dbg.core.maxRadius,
      health: g.player.health,
      toasts: T.toastTexts(),
    };
    await T.sleep(800);
    dbg = T.dbg();
    out.stillTelegraph = { phase: dbg.core.phase, health: g.player.health, ring: dbg.activeHazards.ring };
    // catch the ring right as it starts expanding (before it reaches the open spot)
    const ringStartDbg = await T.poll(() => {
      const s = T.dbg();
      return s.core.phase === 'ring' && s.core.ringRadius > 0 ? s : null;
    }, 900, 16);
    dbg = ringStartDbg || T.dbg();
    out.ringStart = { phase: dbg.core.phase, ringRadius: dbg.core.ringRadius, maxRadius: dbg.core.maxRadius, speed: dbg.core.speed, health: g.player.health };
    // wait for ring to cross the player
    const gotHit = await T.poll(() => T.dbg().core.playerHits > hits0, 1500, 30);
    dbg = T.dbg();
    out.playerHit = {
      gotHit: !!gotHit,
      playerHits: dbg.core.playerHits - hits0,
      health: g.player.health,
      ringRadius: dbg.core.ringRadius,
      dist: openSpot ? openSpot.r : -1,
    };

    // ---- cover dodge: solid block between source and player
    T.heal();
    const coverSpot = T.findCoreSpot(true, 9, 24);
    out.coverSpot = coverSpot;
    if (coverSpot) T.deployPlayer(coverSpot);
    await T.sleep(40);
    const cover0 = T.dbg().core.blockedByCover;
    const coverHits0 = T.dbg().core.playerHits;
    d.forcePhase('ring');
    await T.sleep(coverSpot ? Math.max(700, Math.round((coverSpot.r / 18) * 1000) + 320) : 1000);
    dbg = T.dbg();
    out.cover = {
      blockedDelta: dbg.core.blockedByCover - cover0,
      hitsDelta: dbg.core.playerHits - coverHits0,
      health: g.player.health,
      playerHit: dbg.core.playerHit,
    };

    // ---- height dodge: jumping over the ring as it crosses
    T.heal();
    const jumpSpot = T.findCoreSpot(false, 7, 8.4);
    out.jumpSpot = jumpSpot;
    if (jumpSpot) T.deployPlayer(jumpSpot);
    await T.sleep(40);
    const dodge0 = T.dbg().core.dodgedByHeight;
    const jumpHits0 = T.dbg().core.playerHits;
    g.player.vel.set(0, 8.0, 0);
    g.player.grounded = false;
    d.forcePhase('ring');
    await T.sleep(jumpSpot ? Math.round((jumpSpot.r / 18) * 1000) + 200 : 800);
    dbg = T.dbg();
    out.jump = {
      dodgedDelta: dbg.core.dodgedByHeight - dodge0,
      hitsDelta: dbg.core.playerHits - jumpHits0,
      health: g.player.health,
      y: +(g.player.pos.y - g.world.groundHeightAt(g.player.pos.x, g.player.pos.z)).toFixed(2),
    };

    // ---- enemy caught by the wave (player parked far from the source)
    T.heal();
    const parkSpot = T.findCoreSpot(true, 30, 70);
    if (parkSpot) T.deployPlayer(parkSpot);
    const enemySpot = T.findCoreSpot(true, 11, 14);
    out.enemySpot = enemySpot;
    let enemyId = null;
    if (enemySpot) enemyId = bp.spawnEnemy('brute', enemySpot.x, null, enemySpot.z);
    await T.sleep(60);
    const e0 = g.enemies.enemies.find((e) => e.id === enemyId);
    const hp0 = e0 ? e0.hp : -1;
    const enemyHits0 = T.dbg().core.enemyHits;
    d.forcePhase('ring');
    await T.sleep(enemySpot ? Math.round((enemySpot.r / 18) * 1000) + 350 : 1100);
    const e1 = g.enemies.enemies.find((e) => e.id === enemyId);
    dbg = T.dbg();
    out.enemy = {
      enemyHitsDelta: dbg.core.enemyHits - enemyHits0,
      hpBefore: Math.round(hp0),
      hpAfter: e1 ? Math.round(e1.hp) : -1,
      stun: e1 && e1.alive ? +(e1.stunT || 0).toFixed(2) : -1,
      parkDist: parkSpot ? parkSpot.r : -1,
      playerHits: dbg.core.playerHits,
    };
    if (e1 && e1.alive) g.enemies._despawnEnemy(e1);
    g.enemies.enemies.length = 0;

    // ---- active hold acceleration (timeLeft <= 15s)
    g.hold.active = true;
    g.hold.started = true;
    g.hold.duration = 54;
    g.hold.progress = 0.85;
    g.hold.timeLeft = 8.1;
    g.hold.nextWave = 99;
    await T.sleep(70);
    d.forcePhase('telegraph');
    await T.sleep(80);
    dbg = T.dbg();
    out.accel = {
      timeLeft: +g.hold.timeLeft.toFixed(1),
      accelerated: dbg.core.accelerated,
      speed: dbg.core.speed,
      holdActive: !!g.hold.active,
    };
    g._resetHold();

    // ---- ring end cleanup at max radius (shortened for test runtime)
    d.forcePhase('ring', { maxRadius: 26, speed: 30 });
    await T.sleep(1150);
    dbg = T.dbg();
    out.ringCleanup = { phase: dbg.core.phase, ring: dbg.activeHazards.ring, ringRadius: dbg.core.ringRadius, visible: dbg.hud.visibleMeshes, overlay: dbg.hud.overlay };

    // ---- verify source/beacon location in THE CORE chunk
    out.sourceCheck = {
      targetX: g.world.target.x,
      targetZ: g.world.target.z,
      srcX: d.core.srcX,
      srcZ: d.core.srcZ,
      chunk: g.world.chunkIndexAtZ(d.core.srcZ),
      lineBlockedHelper: typeof d.coreLineBlocked === 'function',
    };
    return out;
  });

  check('core: forceDistrict enters THE CORE with safe 6-9s entry delay', core.enter.district === 4 && core.enter.name === 'THE CORE' && core.enter.phase === 'idle' && core.enter.timer >= 6 && core.enter.timer <= 9, core.enter);
  check('core: entry idle timer advances, no pulse yet', core.entryTimer.phase === 'idle' && core.entryTimer.timer < core.enter.timer && core.entryTimer.pulses === 0, core.entryTimer);
  check('core: telegraph shows source glow ring/column with red edge overlay + toast', core.telegraph.phase === 'telegraph' && core.telegraph.visible >= 4 && core.telegraph.overlay && core.telegraph.overlayOp > 0.02 && core.telegraph.toasts.includes('REACTOR PULSE') && core.telegraph.health >= 99, core.telegraph);
  check('core: telegraph lasts 2s before ring launches (safe telegraph)', core.stillTelegraph.phase === 'telegraph' && core.stillTelegraph.health >= 99 && core.stillTelegraph.ring === 0 && core.ringStart.phase === 'ring' && core.ringStart.ringRadius > 0 && core.ringStart.maxRadius >= 90 && core.ringStart.maxRadius <= 110 && core.ringStart.speed >= 16 && core.ringStart.speed <= 20, { still: core.stillTelegraph, start: core.ringStart });
  check('core: expanding ring hits exposed player for ~14-18 raw via hurtPlayer', core.playerHit.gotHit && core.playerHit.playerHits === 1 && core.playerHit.health < 99 && Math.abs(core.playerHit.health - 92) < 0.2, core.playerHit);
  check('core: solid cover between source and player blocks the pulse', !!core.coverSpot && core.cover.blockedDelta === 1 && core.cover.hitsDelta === 0 && core.cover.health >= 99, { spot: core.coverSpot, cover: core.cover });
  check('core: jumping over the ring avoids damage', !!core.jumpSpot && core.jump.dodgedDelta === 1 && core.jump.hitsDelta === 0 && core.jump.health >= 99, { spot: core.jumpSpot, jump: core.jump });
  check('core: enemies caught take ~30-50 damage + stun', !!core.enemySpot && core.enemy.enemyHitsDelta >= 1 && core.enemy.hpAfter >= 0 && core.enemy.hpAfter < core.enemy.hpBefore && core.enemy.stun > 0, { spot: core.enemySpot, enemy: core.enemy });
  check('core: active hold near end accelerates pulses (speed 20)', core.accel.holdActive && core.accel.accelerated === true && core.accel.speed > 18, core.accel);
  check('core: ring hides + cleans up after reaching max radius', core.ringCleanup.phase === 'idle' && core.ringCleanup.ring === 0 && core.ringCleanup.ringRadius === 0 && core.ringCleanup.visible === 0 && !core.ringCleanup.overlay, core.ringCleanup);
  check('core: source anchored at THE CORE target/beacon', core.sourceCheck.chunk === 4 && Math.abs(core.sourceCheck.srcX - core.sourceCheck.targetX) < 0.01 && Math.abs(core.sourceCheck.srcZ - core.sourceCheck.targetZ) < 0.01 && core.sourceCheck.lineBlockedHelper, core.sourceCheck);

  // =========================================================================
  // 6. Cross-cutting: outside district, paused, cleared, died, reset
  // =========================================================================
  const lifecycle = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const out = {};

    // ---- leaving district cleans up Old Town (expTargets, DOM overlay, fog, meshes)
    d.forceDistrict(2);
    T.suppress();
    d.forcePhase('eclipse');
    d.forcePhase('gas', { x: g.player.pos.x + 4, z: g.player.pos.z, life: 8 });
    await T.sleep(450);
    let dbg = T.dbg();
    out.beforeLeave = { pockets: dbg.oldtown.pockets, expTargets: dbg.expTargets, overlay: dbg.hud.overlay, fog: dbg.hud.fogActive };
    d.forceDistrict(3);
    await T.sleep(100);
    dbg = T.dbg();
    out.afterLeave = {
      district: dbg.district,
      active: dbg.activeDistrict,
      pockets: dbg.oldtown.pockets,
      registered: dbg.oldtown.pocketsRegistered,
      expTargets: dbg.expTargets,
      overlay: dbg.hud.overlay,
      fog: dbg.hud.fogActive,
      visible: dbg.hud.visibleMeshes,
      gasTargetsInArray: g.enemies.expTargets.filter((t) => t && t.kind === 'gasPocket').length,
    };

    // ---- paused: hazard timers freeze, pending telegraph cannot hurt player
    d.forceDistrict(0);
    T.heal();
    const px = g.player.pos.x;
    const pz = g.player.pos.z;
    d.forcePhase('lightning', { x: px + 1.5, z: pz });
    await T.sleep(40);
    const pausedPhaseT = T.dbg().harbor.phaseT;
    const strikesAtPause = T.dbg().harbor.strikes;
    g.pauseRun();
    const stateAtPause = g.state;
    await T.sleep(1400);
    out.paused = {
      state: stateAtPause,
      stillPaused: g.state === 'paused',
      health: g.player.health,
      strikesDelta: T.dbg().harbor.strikes - strikesAtPause,
      phaseDelta: +(T.dbg().harbor.phaseT - pausedPhaseT).toFixed(2),
      telegraphs: T.dbg().activeHazards.telegraphs,
    };

    // ---- resume playing, stage active Old Town hazards, then resetRun clears everything
    g.enterPlaying(false);
    await T.sleep(300);
    T.suppress();
    d.forceDistrict(2);
    T.heal();
    d.oldtown.gasTimer = 9999;
    d.forcePhase('eclipse');
    d.forcePhase('gas', { x: g.player.pos.x + 4, z: g.player.pos.z, life: 8 });
    await T.sleep(380);
    out.beforeReset = { state: g.state, overlay: T.dbg().hud.overlay, expTargets: T.dbg().expTargets };
    g.resetRun();
    // inspect synchronously, before the next frame can re-enter Harbor Row
    dbg = T.dbg();
    out.afterReset = {
      active: dbg.activeDistrict,
      phase: dbg.phase,
      pockets: dbg.oldtown.pockets,
      expTargets: dbg.expTargets,
      overlayDom: !!document.getElementById('district-fx-overlay'),
      overlay: dbg.hud.overlay,
      fog: dbg.hud.fogActive,
      visible: dbg.hud.visibleMeshes,
      gasTargetsInArray: g.enemies.expTargets.filter((t) => t && t.kind === 'gasPocket').length,
    };

    // ---- restart, then cleared state cleans up active hazards
    window.__BREAKPOINT__.start();
    await T.sleep(360);
    T.suppress();
    d.forceDistrict(2);
    d.forcePhase('eclipse');
    d.forcePhase('gas', { x: g.player.pos.x + 4, z: g.player.pos.z, life: 8 });
    await T.sleep(400);
    out.beforeClear = { state: g.state, pockets: T.dbg().oldtown.pockets, expTargets: T.dbg().expTargets, overlay: T.dbg().hud.overlay };
    g.beginClear();
    await T.sleep(220);
    dbg = T.dbg();
    out.cleared = {
      state: g.state,
      active: dbg.activeDistrict,
      phase: dbg.phase,
      pockets: dbg.oldtown.pockets,
      expTargets: dbg.expTargets,
      overlayDom: !!document.getElementById('district-fx-overlay'),
      overlay: dbg.hud.overlay,
      fog: dbg.hud.fogActive,
      visible: dbg.hud.visibleMeshes,
    };

    // ---- restart, then dying state cleans up active hazards
    window.__BREAKPOINT__.start();
    await T.sleep(360);
    T.suppress();
    d.forceDistrict(2);
    d.forcePhase('eclipse');
    d.forcePhase('gas', { x: g.player.pos.x + 4, z: g.player.pos.z, life: 8 });
    await T.sleep(400);
    window.__BREAKPOINT__.forceLose();
    await T.sleep(240);
    dbg = T.dbg();
    out.died = {
      state: g.state,
      active: dbg.activeDistrict,
      phase: dbg.phase,
      pockets: dbg.oldtown.pockets,
      expTargets: dbg.expTargets,
      overlay: dbg.hud.overlay,
      fog: dbg.hud.fogActive,
      visible: dbg.hud.visibleMeshes,
    };

    // ---- restart for FPS + integrity + pool-size checks
    window.__BREAKPOINT__.start();
    await T.sleep(380);
    T.suppress();
    T.heal();
    d.forceDistrict(0);
    d.forcePhase('storm');
    await T.sleep(120);
    const fps = await new Promise((res) => {
      let n = 0;
      const t0 = performance.now();
      const frame = () => {
        n++;
        if (performance.now() - t0 < 900) requestAnimationFrame(frame);
        else res({ frames: n, ms: Math.round(performance.now() - t0) });
      };
      requestAnimationFrame(frame);
    });
    out.fps = { fps: +(fps.frames / (fps.ms / 1000)).toFixed(1), frames: fps.frames, ms: fps.ms };
    out.integrity = typeof g.world.integrityCheck === 'function' ? g.world.integrityCheck().length : -1;
    out.poolChildren = d.group ? d.group.children.length : -1;
    out.stormCheck = { strikes: T.dbg().harbor.strikes, rainVisible: T.dbg().hud.rainVisible, visible: T.dbg().hud.visibleMeshes };
    return out;
  });

  check('lifecycle: leaving district clears pockets, expTargets, overlay, fog and FX', lifecycle.beforeLeave.pockets >= 1 && lifecycle.beforeLeave.expTargets >= 1 && lifecycle.beforeLeave.overlay && lifecycle.afterLeave.district === 3 && lifecycle.afterLeave.active === 3 && lifecycle.afterLeave.pockets === 0 && lifecycle.afterLeave.registered === 0 && lifecycle.afterLeave.expTargets === 0 && lifecycle.afterLeave.gasTargetsInArray === 0 && !lifecycle.afterLeave.overlay && !lifecycle.afterLeave.fog && lifecycle.afterLeave.visible === 0, lifecycle.afterLeave);
  check('lifecycle: paused freezes timers and pending telegraph does not strike', lifecycle.paused.state === 'paused' && lifecycle.paused.stillPaused && lifecycle.paused.health >= 99 && lifecycle.paused.strikesDelta === 0 && Math.abs(lifecycle.paused.phaseDelta) < 0.001 && lifecycle.paused.telegraphs === 1, lifecycle.paused);
  check('lifecycle: resetRun clears active hazards, DOM overlay, fog and expTargets', lifecycle.beforeReset.overlay && lifecycle.beforeReset.expTargets >= 1 && lifecycle.afterReset.active === -1 && lifecycle.afterReset.phase === 'idle' && lifecycle.afterReset.pockets === 0 && lifecycle.afterReset.expTargets === 0 && lifecycle.afterReset.gasTargetsInArray === 0 && !lifecycle.afterReset.overlayDom && !lifecycle.afterReset.overlay && !lifecycle.afterReset.fog && lifecycle.afterReset.visible === 0, lifecycle.afterReset);
  check('lifecycle: cleared state deactivates and cleans up hazards', lifecycle.beforeClear.pockets >= 1 && lifecycle.cleared.state === 'cleared' && lifecycle.cleared.active === -1 && lifecycle.cleared.phase === 'idle' && lifecycle.cleared.pockets === 0 && lifecycle.cleared.expTargets === 0 && !lifecycle.cleared.overlayDom && !lifecycle.cleared.overlay && !lifecycle.cleared.fog && lifecycle.cleared.visible === 0, lifecycle.cleared);
  check('lifecycle: dying state deactivates and cleans up hazards', lifecycle.died.state === 'dying' && lifecycle.died.active === -1 && lifecycle.died.phase === 'idle' && lifecycle.died.pockets === 0 && lifecycle.died.expTargets === 0 && !lifecycle.died.overlay && !lifecycle.died.fog && lifecycle.died.visible === 0, lifecycle.died);
  check('perf: >= 20 fps during peak monsoon storm', lifecycle.fps.fps >= 20, lifecycle.fps);
  check('perf: fixed FX pool (no meshes added/removed)', lifecycle.poolChildren === fxPool.children, { before: fxPool.children, after: lifecycle.poolChildren });
  check('integrity: world structural integrity clean', lifecycle.integrity === 0, `failures=${lifecycle.integrity}`);

  // ---------------------------------------------------- difficulty sanity (EASY/HARD)
  const diff = await page.evaluate(async () => {
    const T = window.__T;
    const g = T.g();
    const d = T.d();
    const bp = window.__BREAKPOINT__;
    const out = {};
    T.suppress();
    d.forceDistrict(0);
    T.setPlayer(0, g.player.pos.z, 0, 0);
    bp.setDifficulty('easy');
    T.heal();
    d.forcePhase('lightning', { x: 1.2, z: g.player.pos.z });
    await T.sleep(1200);
    out.easy = { health: +g.player.health.toFixed(2), hits: T.dbg().harbor.playerHits };
    bp.setDifficulty('hard');
    T.heal();
    d.forcePhase('lightning', { x: 1.2, z: g.player.pos.z });
    await T.sleep(1200);
    out.hard = { health: +g.player.health.toFixed(2), hits: T.dbg().harbor.playerHits };
    bp.setDifficulty('medium');
    d.forcePhase('calm');
    return out;
  });
  check('difficulty: lightning uses hurtPlayer scaling on EASY (12 * 0.35 ~ 4.2)', diff.easy.hits >= 1 && Math.abs(100 - diff.easy.health - 4.2) < 0.35, diff.easy);
  check('difficulty: lightning uses hurtPlayer scaling on HARD (12 * 1.22 ~ 14.6)', diff.hard.hits >= 2 && Math.abs(100 - diff.hard.health - 14.64) < 0.4, diff.hard);

  // ------------------------------------------------------- console/page errors
  check('console: zero page errors', pageErrors.length === 0, pageErrors.slice(0, 3));
  check('console: zero console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3));
} catch (err) {
  failed++;
  failures.push('test harness exception');
  console.log('FAIL test harness exception ::', err && err.stack ? err.stack : String(err));
} finally {
  await browser.close();
}

const totalMs = Date.now() - tStart;
console.log(`\n${passed} passed, ${failed} failed in ${(totalMs / 1000).toFixed(1)}s`);
if (failed > 0) console.log('failures:', failures.join(' | '));
process.exit(failed > 0 ? 1 : 0);
