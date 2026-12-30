// Rocket trails + enemy rocket-booster FX lane test.
// Covers: R-6 / WASP multi-layer exhaust trails + launch backblast, enemy
// Rocketeer/Behemoth rocket exhaust, Condor Carrier / Vulture / drone booster
// plumes + flicker + broken-thruster cutout + cleanup, event/particle bounds,
// reset behaviour and busy-scene FPS.
// Run after `npm run build`:  node tests/feature_rocket_boost_fx.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = process.env.ROCKET_BOOST_SHOT_DIR || '/tmp/bp_rocket_boost_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const VIEW = { width: 1280, height: 800 };

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? '  [' + detail + ']' : ''}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? '  [' + detail + ']' : ''}`);
  }
};
const r = (v, d = 3) => (Number.isFinite(v) ? +v.toFixed(d) : v);
const shotPath = (name) => path.join(SHOT_DIR, name);
const shotOk = (name) => {
  const p = shotPath(name);
  return fs.existsSync(p) && fs.statSync(p).size > 18000;
};

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: VIEW });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('CONSOLE ' + m.text());
});

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
await page.waitForTimeout(300);

// ---- test helpers installed on window (persist across in-page restarts) ----
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T = {
    isolate() {
      g._updateEncounters = () => {};
      g._updateExpansionSpawns = () => {};
      g._updateWeaponSupplies = () => {};
      g.enemies._ensureLiveSectionPressure = () => {};
      g.enemies.spawnTimer = 99999;
      for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
      for (const e of [...g.enemies.enemies]) if (e.alive) g.enemies._despawnEnemy(e);
      g.enemies.enemies.length = 0;
      g.enemies.pending.length = 0;
      for (const b of g.world.barrels) b.dead = true;
      for (const c of g.world.cars.list) c.alive = false;
    },
    start(mode = 'medium') {
      bp.setDifficulty(mode);
      bp.start();
      this.isolate();
      g.hurtPlayer = () => false;
    },
    place(x, z, yaw = 0, pitch = 0) {
      g.world.updateChunks(z);
      bp.setPlayer(x, z, yaw, pitch);
      g.player.grounded = true;
      g.player.syncCamera();
    },
    prepWeapon(id) {
      bp.selectWeapon(id);
      const st = g.launcher.states[id];
      st.ammo = st.def.magSize;
      st.cooldown = 0;
      st.reloading = false;
      g.launcher.switchT = 0;
      return { current: g.launcher.current, def: { ...st.def } };
    },
    counts() {
      const cnt = (sys) => {
        let n = 0;
        for (const p of sys.pool) if (p.active) n++;
        return n;
      };
      return {
        fire: cnt(g.fx.fire),
        smoke: cnt(g.fx.smoke),
        fireMax: g.fx.fire.max,
        smokeMax: g.fx.smoke.max,
        ribbons: g.fx.rocketRibbons.filter((x) => x.active).length,
        ribbonMax: g.fx.rocketRibbons.length,
        smokeRibbons: g.fx.smokeRibbons.filter((x) => x.active).length,
        smokeRibbonMax: g.fx.smokeRibbons.length,
      };
    },
    rocketStats() {
      return JSON.parse(JSON.stringify(g.fx.rocketFxStats));
    },
    boosterStats() {
      return g.enemies.boosterFx.stats();
    },
  };
});

// ==========================================================================
// A. BOOT / MENU BASELINE
// ==========================================================================
const menu = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const bfx = g.enemies.boosterFx;
  const bs = bfx.stats();
  return {
    state: g.state,
    bootReady: bp.state().bootReady,
    fxMethods: ['rocketTrail', 'rocketLaunch', 'enemyRocketTrail', 'enemyTrail'].every((k) => typeof g.fx[k] === 'function'),
    ribbons: g.fx.rocketRibbons.length,
    smokeRibbons: g.fx.smokeRibbons.length,
    ribbonActive: g.fx.rocketRibbons.filter((x) => x.active).length,
    stats: g.fx.rocketFxStats,
    booster: { cap: bs.slotsCap, active: bs.slotsActive, visible: bs.slotsVisible, enemies: bs.enemiesWithBoosters },
  };
});
check(
  'boot: rocket trail + booster FX systems ready with empty pools',
  menu.state === 'menu' &&
    menu.bootReady &&
    menu.fxMethods &&
    menu.ribbons >= 48 &&
    menu.smokeRibbons >= 32 &&
    menu.ribbonActive === 0 &&
    menu.stats.trailTicks === 0 &&
    menu.stats.launches === 0 &&
    menu.booster.cap >= 32 &&
    menu.booster.active === 0 &&
    menu.booster.visible === 0 &&
    menu.booster.enemies === 0,
  `ribbons=${menu.ribbons}/${menu.smokeRibbons} boosterCap=${menu.booster.cap} state=${menu.state}`,
);

// ==========================================================================
// B. R-6 ROCKET TRAIL + LAUNCH BACKBLAST
// ==========================================================================
await page.evaluate(() => {
  window.__T.start('medium');
  window.__T.place(0, 62, 0, 0);
});
await page.waitForTimeout(420);
const base = await page.evaluate(() => {
  window.__T.prepWeapon('rocket');
  return { p: window.__T.counts(), stats: window.__T.rocketStats() };
});
await page.evaluate(() => {
  window.__BREAKPOINT__.game.tryFire();
});
await page.waitForTimeout(150);
const r6a = await page.evaluate(() => ({
  p: window.__T.counts(),
  stats: window.__T.rocketStats(),
  rockets: window.__BREAKPOINT__.state().rockets,
}));
await page.waitForTimeout(320);
const r6b = await page.evaluate(() => ({
  p: window.__T.counts(),
  stats: window.__T.rocketStats(),
  rockets: window.__BREAKPOINT__.state().rockets,
}));
check(
  'R-6: firing spawns a live rocket with a visible multi-layer exhaust trail',
  r6a.rockets >= 1 &&
    r6a.stats.trailTicks >= 4 &&
    r6a.stats.styles.r6 >= 4 &&
    r6a.stats.launches >= 1 &&
    r6a.stats.launchBursts >= 1 &&
    r6a.stats.shockDiamonds >= 4 &&
    r6a.stats.embers >= 4 &&
    r6a.stats.smokePuffs >= 8 &&
    r6a.stats.ribbons >= 4 &&
    r6a.stats.smokeRibbons >= 2,
  `rockets=${r6a.rockets} ticks=${r6a.stats.trailTicks} launch=${r6a.stats.launches} shock=${r6a.stats.shockDiamonds} embers=${r6a.stats.embers} smoke=${r6a.stats.smokePuffs} ribbons=${r6a.stats.ribbons}/${r6a.stats.smokeRibbons}`,
);
check(
  'R-6: exhaust populates smoke + fire + ribbon pools and stays within pool caps',
  r6a.p.smoke > base.p.smoke && r6a.p.fire > base.p.fire && r6a.p.ribbons > 0 && r6a.p.smokeRibbons > 0 &&
    r6b.p.smoke > r6a.p.smoke &&
    r6b.p.smoke <= r6b.p.smokeMax &&
    r6b.p.fire <= r6b.p.fireMax &&
    r6b.p.ribbons <= r6b.p.ribbonMax &&
    r6b.p.smokeRibbons <= r6b.p.smokeRibbonMax,
  `smoke ${base.p.smoke}->${r6a.p.smoke}->${r6b.p.smoke}/${r6b.p.smokeMax} fire=${r6b.p.fire}/${r6b.p.fireMax} ribbons=${r6b.p.ribbons}/${r6b.p.ribbonMax} smokeRibbons=${r6b.p.smokeRibbons}/${r6b.p.smokeRibbonMax}`,
);
check(
  'R-6: trail sustains while in flight (ticks, ribbons, embers keep climbing)',
  r6b.stats.trailTicks > r6a.stats.trailTicks &&
    r6b.stats.styles.r6 > r6a.stats.styles.r6 &&
    r6b.stats.ribbons > r6a.stats.ribbons &&
    r6b.stats.embers > r6a.stats.embers &&
    r6b.stats.shockDiamonds > r6a.stats.shockDiamonds,
  `ticks ${r6a.stats.trailTicks}->${r6b.stats.trailTicks} ribbons ${r6a.stats.ribbons}->${r6b.stats.ribbons}`,
);
// screenshot: rocket crossing the open street with its trail behind it
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T.isolate();
  window.__T.place(0, 62, 0, 0.04);
  window.__T.prepWeapon('rocket');
  const origin = g.player.pos.clone();
  origin.set(-8, 7.2, 49);
  const dir = g.player.pos.clone();
  dir.set(1, 0.08, -0.08);
  g.rockets.spawn(origin, dir, g.launcher.def);
});
await page.waitForTimeout(270);
await page.screenshot({ path: shotPath('rocket_r6_trail.png') });
const r6shot = await page.evaluate(() => ({
  p: window.__T.counts(),
  rockets: window.__BREAKPOINT__.state().rockets,
  stats: window.__T.rocketStats(),
}));
check(
  'R-6 screenshot: rocket in flight with visible core + smoke trail',
  shotOk('rocket_r6_trail.png') && r6shot.rockets >= 1 && r6shot.p.smoke > 0 && r6shot.p.fire > 0 && r6shot.p.ribbons > 0,
  `file=${fs.statSync(shotPath('rocket_r6_trail.png')).size}B smoke=${r6shot.p.smoke} fire=${r6shot.p.fire} ribbons=${r6shot.p.ribbons}`,
);

// ==========================================================================
// C. WASP SEEKER VIOLET/BLUE TRAIL
// ==========================================================================
const waspStart = await page.evaluate(() => {
  window.__T.isolate();
  window.__T.place(0, 62, 0, 0);
  const w = window.__T.prepWeapon('seeker');
  const before = window.__T.rocketStats();
  const fired = window.__BREAKPOINT__.game.tryFire();
  return { w, fired, before, p: window.__T.counts() };
});
await page.waitForTimeout(230);
const waspA = await page.evaluate(() => ({
  p: window.__T.counts(),
  stats: window.__T.rocketStats(),
  rockets: window.__BREAKPOINT__.state().rockets,
}));
await page.waitForTimeout(280);
const waspB = await page.evaluate(() => ({
  p: window.__T.counts(),
  stats: window.__T.rocketStats(),
  rockets: window.__BREAKPOINT__.state().rockets,
}));
check(
  'WASP: seeker fires with wasp-style violet/blue trail + launch burst',
  waspStart.fired &&
    waspStart.w.current === 'seeker' &&
    waspA.stats.styles.wasp > waspStart.before.styles.wasp &&
    waspB.stats.styles.wasp > waspA.stats.styles.wasp &&
    waspB.stats.launches > waspStart.before.launches &&
    waspB.stats.ribbons > waspStart.before.ribbons &&
    waspB.p.smoke <= waspB.p.smokeMax &&
    waspB.p.fire <= waspB.p.fireMax &&
    waspB.p.ribbons <= waspB.p.ribbonMax,
  `fired=${waspStart.fired} waspTicks=${waspB.stats.styles.wasp} smoke=${waspB.p.smoke}/${waspB.p.smokeMax} fire=${waspB.p.fire}/${waspB.p.fireMax}`,
);
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T.isolate();
  window.__T.place(0, 62, 0, 0.06);
  window.__T.prepWeapon('seeker');
  const origin = g.player.pos.clone();
  origin.set(9, 3.6, 55);
  const dir = g.player.pos.clone();
  dir.set(-1, 0.12, -0.12);
  g.rockets.spawn(origin, dir, g.launcher.def);
});
await page.waitForTimeout(260);
await page.screenshot({ path: shotPath('rocket_wasp_trail.png') });
check('WASP screenshot: violet seeker trail in flight', shotOk('rocket_wasp_trail.png'), `file=${fs.statSync(shotPath('rocket_wasp_trail.png')).size}B`);

// ==========================================================================
// D. ENEMY ROCKETS / SHELLS
// ==========================================================================
const rockStart = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T.isolate();
  window.__T.place(0, 62, 0, 0);
  const before = window.__T.rocketStats();
  const beforeP = window.__T.counts();
  const id = bp.spawnEnemy('rocketeer', 0, null, 44);
  const e = g.enemies.enemies.find((x) => x.id === id);
  e.spawning = false;
  e.spawnT = 1;
  e.root.scale.setScalar(e.spec.scale);
  e.yaw = 0;
  g.enemies._fireRocket(e, 0, g.player.pos.y, 62);
  return { before, beforeP, projectiles: g.enemies.projectiles.length, rocket: !!g.enemies.projectiles[0]?.rocket };
});
await page.waitForTimeout(240);
const rockMid = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  return {
    stats: window.__T.rocketStats(),
    p: window.__T.counts(),
    projectiles: g.enemies.projectiles.map((p) => ({ rocket: !!p.rocket, heavyShell: !!p.heavyShell, alive: !!p.alive })),
  };
});
check(
  'Rocketeer: live rocket gets orange/red dark-smoke trail + launch backblast',
  rockStart.rocket &&
    rockMid.stats.styles.rocketeer > rockStart.before.styles.rocketeer &&
    rockMid.stats.launches > rockStart.before.launches &&
    rockMid.stats.smokePuffs > rockStart.before.smokePuffs &&
    rockMid.p.smoke > rockStart.beforeP.smoke &&
    rockMid.p.fire > rockStart.beforeP.fire &&
    rockMid.p.smoke <= rockMid.p.smokeMax &&
    rockMid.p.fire <= rockMid.p.fireMax,
  `rocket=${rockStart.rocket} projectiles=${rockMid.projectiles.length} rocketeerTicks=${rockMid.stats.styles.rocketeer} smoke=${rockMid.p.smoke}/${rockMid.p.smokeMax}`,
);
const heavyRes = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const before = window.__T.rocketStats();
  const pos = g.player.pos.clone();
  pos.set(6, 8, 48);
  const vel = g.player.pos.clone();
  vel.set(-6, 2, -18);
  for (let i = 0; i < 14; i++) g.fx.enemyRocketTrail(pos, vel, 'behemoth');
  const afterTrail = window.__T.rocketStats();
  g.fx.rocketLaunch(pos, vel, 'behemoth');
  const afterLaunch = window.__T.rocketStats();
  const p = window.__T.counts();
  // legacy orb trail still works alongside the new rocket trail
  const beforeOrb = window.__T.counts().fire;
  g.fx.enemyTrail(pos, '#ff9a3a');
  const afterOrb = window.__T.counts().fire;
  return { before, afterTrail, afterLaunch, p, orbDelta: afterOrb - beforeOrb };
});
check(
  'Behemoth: heavy shell uses distinct dark-smoke trail + launch burst; legacy enemyTrail intact',
  heavyRes.afterTrail.styles.behemoth >= heavyRes.before.styles.behemoth + 14 &&
    heavyRes.afterTrail.smokePuffs >= heavyRes.before.smokePuffs + 10 &&
    heavyRes.afterLaunch.launches === heavyRes.afterTrail.launches + 1 &&
    heavyRes.p.smoke <= heavyRes.p.smokeMax &&
    heavyRes.p.fire <= heavyRes.p.fireMax &&
    heavyRes.orbDelta >= 0,
  `behemothTicks=${heavyRes.afterTrail.styles.behemoth} smokePuffs=${heavyRes.afterTrail.smokePuffs} launch=${heavyRes.afterLaunch.launches} orbDelta=${heavyRes.orbDelta}`,
);

// ==========================================================================
// E. ENEMY BOOSTER PLUMES / THRUSTERS
// ==========================================================================
const boostSpawn = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T.start('medium');
  window.__T.isolate();
  window.__T.place(0, 60, 0, 0.3);
  const ids = {
    carrier: bp.spawnEnemy('carrier', -4, 10, 43),
    vulture: bp.spawnEnemy('vulture', 7, 9, 45),
    scout: bp.spawnEnemy('scout', -12, 7, 49),
    bomber: bp.spawnEnemy('bomber', 0, 8, 51),
    mirage: bp.spawnEnemy('mirage', 11, 7, 50),
  };
  const before = window.__T.boosterStats();
  return { ids, before, p: window.__T.counts() };
});
await page.waitForTimeout(780);
const boostA = await page.evaluate(() => {
  window.__T.place(0, 60, 0, 0.3);
  return {
    stats: window.__T.boosterStats(),
    p: window.__T.counts(),
    enemies: window.__BREAKPOINT__.game.enemies.enemies.map((e) => ({ id: e.id, typeId: e.typeId, alive: e.alive, x: +e.pos.x.toFixed(1), y: +e.pos.y.toFixed(1), z: +e.pos.z.toFixed(1) })),
  };
});
await page.screenshot({ path: shotPath('enemy_boosters.png') });
await page.waitForTimeout(150);
const boostB = await page.evaluate(() => ({
  stats: window.__T.boosterStats(),
  p: window.__T.counts(),
}));
const carrierPlumes = boostA.stats.plumes.filter((p) => p.typeId === 'carrier');
const vulturePlumes = boostA.stats.plumes.filter((p) => p.typeId === 'vulture');
const miragePlumes = boostA.stats.plumes.filter((p) => p.typeId === 'mirage');
const allAttached = boostA.stats.plumes.every((p) => p.attached && p.visible && p.len > 0.3 && p.width > 0.2);
const flickerCount = boostA.stats.plumes.filter((p, i) => Math.abs((boostB.stats.plumes[i]?.len ?? p.len) - p.len) > 0.01).length;
check(
  'Boosters: Condor Carrier, Vulture, heavy + small drones + expansion air all get attached plumes',
  boostA.stats.enemiesWithBoosters >= 5 &&
    boostA.stats.slotsActive >= 8 &&
    boostA.stats.slotsVisible === boostA.stats.slotsActive &&
    boostA.stats.slotsActive <= boostA.stats.slotsCap &&
    boostA.stats.counters.poolExhausted === 0 &&
    carrierPlumes.length === 2 &&
    carrierPlumes.every((p) => p.style === 'carrier' && p.visible) &&
    vulturePlumes.length === 2 &&
    vulturePlumes.every((p) => p.style === 'vulture' && p.visible) &&
    miragePlumes.length === 1 &&
    miragePlumes[0].style === 'ionCyan' &&
    allAttached,
  `enemies=${boostA.stats.enemiesWithBoosters} slots=${boostA.stats.slotsActive}/${boostA.stats.slotsCap} carrier=${carrierPlumes.length} vulture=${vulturePlumes.length} mirage=${miragePlumes.length} attached=${allAttached}`,
);
check(
  'Boosters: plumes flicker (length changes) and emit ion cores + smoke + embers',
  flickerCount >= Math.ceil(boostA.stats.plumes.length * 0.6) &&
    boostB.stats.counters.emitted > boostA.stats.counters.emitted &&
    boostB.stats.counters.ions > boostA.stats.counters.ions &&
    boostB.stats.counters.smokePuffs > boostA.stats.counters.smokePuffs &&
    boostB.stats.counters.embers > boostA.stats.counters.embers &&
    boostB.stats.slotsActive <= boostB.stats.slotsCap &&
    boostB.p.fire <= boostB.p.fireMax &&
    boostB.p.smoke <= boostB.p.smokeMax,
  `flicker=${flickerCount}/${boostA.stats.plumes.length} emitted=${boostA.stats.counters.emitted}->${boostB.stats.counters.emitted} smoke=${boostB.p.smoke}/${boostB.p.smokeMax} fire=${boostB.p.fire}/${boostB.p.fireMax}`,
);
check(
  'Boosters screenshot: carrier + vulture + drones with visible booster plumes',
  shotOk('enemy_boosters.png') &&
    boostA.stats.plumes.filter((p) => p.typeId === 'carrier' || p.typeId === 'vulture').length === 4,
  `file=${fs.statSync(shotPath('enemy_boosters.png')).size}B`,
);

// ---- carrier broken thruster cut-out ----
const brokeL = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const c = g.enemies.enemies.find((e) => e.typeId === 'carrier');
  const wp = c.boss.weakPoints.find((w) => w.effect === 'thrusterL');
  g.enemies._breakWeakPoint(c, wp);
  return { broken: { ...c.thrusterBroken }, grounded: !!c.carrierGrounded, thrusterVisible: c.thrusters.map((t) => t.visible) };
});
await page.waitForTimeout(240);
const afterL = await page.evaluate(() => {
  const s = window.__T.boosterStats();
  return { stats: s, carrier: s.plumes.filter((p) => p.typeId === 'carrier'), p: window.__T.counts() };
});
await page.screenshot({ path: shotPath('carrier_one_thruster_broken.png') });
const brokeR = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const c = g.enemies.enemies.find((e) => e.typeId === 'carrier');
  const wp = c.boss.weakPoints.find((w) => w.effect === 'thrusterR');
  g.enemies._breakWeakPoint(c, wp);
  return { broken: { ...c.thrusterBroken }, grounded: !!c.carrierGrounded };
});
await page.waitForTimeout(260);
const afterR = await page.evaluate(() => {
  const s = window.__T.boosterStats();
  return { stats: s, carrier: s.plumes.filter((p) => p.typeId === 'carrier'), p: window.__T.counts() };
});
check(
  'Carrier: breaking L thruster cuts only the L plume, breaking both grounds it and cuts both',
  brokeL.broken.L === true && brokeL.broken.R === false && brokeL.grounded === false &&
    brokeL.thrusterVisible[0] === false && brokeL.thrusterVisible[1] === true &&
    afterL.carrier.length === 2 &&
    afterL.carrier.find((p) => p.side === 'L').visible === false &&
    afterL.carrier.find((p) => p.side === 'R').visible === true &&
    afterL.stats.slotsCut >= 1 &&
    afterL.stats.counters.cutoffs >= 1 &&
    brokeR.broken.L && brokeR.broken.R && brokeR.grounded === true &&
    afterR.carrier.every((p) => p.visible === false) &&
    afterR.stats.slotsCut >= 2 &&
    afterR.stats.counters.cutoffs >= 2 &&
    afterR.p.fire <= afterR.p.fireMax && afterR.p.smoke <= afterR.p.smokeMax,
  `Lbroken=${JSON.stringify(brokeL.broken)} cutAfterL=${afterL.carrier.map((p) => p.visible)} grounded=${brokeR.grounded} cutAfterBoth=${afterR.carrier.map((p) => p.visible)} cutoffs=${afterR.stats.counters.cutoffs}`,
);
check(
  'Carrier broken-thruster screenshot captured',
  shotOk('carrier_one_thruster_broken.png'),
  `file=${fs.statSync(shotPath('carrier_one_thruster_broken.png')).size}B`,
);

// ---- cleanup on kill / despawn ----
const killed = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const before = window.__T.boosterStats();
  for (const e of [...g.enemies.enemies]) {
    if (e.typeId === 'carrier' || e.typeId === 'vulture') {
      e.alive = false;
      e.root.visible = false;
    }
  }
  return { before: { active: before.slotsActive, visible: before.slotsVisible, enemies: before.enemiesWithBoosters } };
});
await page.waitForTimeout(260);
const afterKill = await page.evaluate(() => {
  const s = window.__T.boosterStats();
  return {
    stats: s,
    types: s.plumes.map((p) => p.typeId),
    p: window.__T.counts(),
  };
});
check(
  'Cleanup: killing carrier + vulture releases their plume slots immediately',
  afterKill.stats.slotsActive === killed.before.active - 4 &&
    afterKill.stats.slotsVisible === afterKill.stats.slotsActive &&
    killed.before.visible - afterKill.stats.slotsVisible === 2 &&
    afterKill.stats.enemiesWithBoosters === killed.before.enemies - 2 &&
    !afterKill.types.includes('carrier') &&
    !afterKill.types.includes('vulture') &&
    afterKill.stats.slotsActive <= afterKill.stats.slotsCap,
  `before=${JSON.stringify(killed.before)} afterActive=${afterKill.stats.slotsActive} visible=${afterKill.stats.slotsVisible} types=${[...new Set(afterKill.types)].join(',')}`,
);
const resetRes = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  bp.start();
  const bs = g.enemies.boosterFx.stats();
  return {
    booster: { active: bs.slotsActive, visible: bs.slotsVisible, enemies: bs.enemiesWithBoosters, emitted: bs.counters.emitted, acquired: bs.counters.acquired },
    p: window.__T.counts(),
    stats: window.__T.rocketStats(),
    fxPools: { smoke: g.fx.smoke.pool.filter((x) => x.active).length, fire: g.fx.fire.pool.filter((x) => x.active).length },
  };
});
check(
  'Consistency: reset clears booster plumes, rocket trails, ribbons and telemetry',
  resetRes.booster.active === 0 &&
    resetRes.booster.visible === 0 &&
    resetRes.booster.enemies === 0 &&
    resetRes.booster.emitted === 0 &&
    resetRes.booster.acquired === 0 &&
    resetRes.p.ribbons === 0 &&
    resetRes.p.smokeRibbons === 0 &&
    resetRes.stats.trailTicks === 0 &&
    resetRes.stats.launches === 0 &&
    resetRes.stats.styles.r6 === 0 &&
    resetRes.p.smoke === 0 &&
    resetRes.p.fire === 0,
  `booster=${JSON.stringify(resetRes.booster)} ribbons=${resetRes.p.ribbons}/${resetRes.p.smokeRibbons} particles=${resetRes.p.smoke}/${resetRes.p.fire}`,
);

// ==========================================================================
// F. BUSY-SCENE FPS + POOL BOUNDS (rockets + many air enemies)
// ==========================================================================
const perf = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__T.start('medium');
  window.__T.isolate();
  window.__T.place(0, 60, 0, 0.18);
  const air = [
    ['carrier', -4, 10, 43],
    ['vulture', 7, 9, 45],
    ['scout', -12, 7, 49],
    ['bomber', 0, 8, 51],
    ['lancer', 9, 8, 49],
    ['hornet', -7, 6, 53],
    ['gnat', 4, 6, 50],
    ['gnat', -2, 7, 52],
    ['mirage', 11, 7, 50],
    ['null', -10, 7, 48],
    ['sower', 3, 7, 48],
    ['watcher', -3, 9, 46],
  ];
  const spawned = air.map(([t, x, y, z]) => bp.spawnEnemy(t, x, y, z)).filter((x) => x !== null).length;
  window.__T.prepWeapon('rocket');
  g.tryFire();
  await new Promise((res) => setTimeout(res, 220));
  const st = g.launcher.states.rocket;
  st.cooldown = 0;
  g.tryFire();
  const dts = [];
  let peakSmoke = 0;
  let peakFire = 0;
  const t0 = performance.now();
  let last = t0;
  await new Promise((resolve) => {
    function tick(now) {
      dts.push(now - last);
      last = now;
      const c = window.__T.counts();
      if (c.smoke > peakSmoke) peakSmoke = c.smoke;
      if (c.fire > peakFire) peakFire = c.fire;
      if (now - t0 >= 1000) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  const sorted = [...dts].sort((a, b) => a - b);
  const sum = dts.reduce((a, b) => a + b, 0);
  const ms = performance.now() - t0;
  const s = window.__T.boosterStats();
  const c = window.__T.counts();
  return {
    spawned,
    fps: +(dts.length / (ms / 1000)).toFixed(1),
    frames: dts.length,
    ms: +ms.toFixed(0),
    avgMs: +(sum / Math.max(1, dts.length)).toFixed(1),
    p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1),
    peakSmoke,
    peakFire,
    booster: { active: s.slotsActive, visible: s.slotsVisible, cap: s.slotsCap, enemies: s.enemiesWithBoosters, emitted: s.counters.emitted },
    rocket: window.__T.rocketStats(),
    p: c,
    counts: { smokeMax: c.smokeMax, fireMax: c.fireMax, ribbonMax: c.ribbonMax, smokeRibbonMax: c.smokeRibbonMax },
  };
});
check(
  'Perf: busy air scene (12 air enemies incl. carrier/vulture + live rockets) holds playable FPS',
  perf.spawned >= 12 &&
    perf.fps >= 45 &&
    perf.p95Ms <= 40 &&
    perf.peakSmoke <= perf.counts.smokeMax &&
    perf.peakFire <= perf.counts.fireMax &&
    perf.p.ribbons <= perf.counts.ribbonMax &&
    perf.p.smokeRibbons <= perf.counts.smokeRibbonMax,
  `${perf.fps} fps over ${perf.frames}f/${perf.ms}ms avg=${perf.avgMs}ms p95=${perf.p95Ms}ms peakSmoke=${perf.peakSmoke}/${perf.counts.smokeMax} peakFire=${perf.peakFire}/${perf.counts.fireMax}`,
);
check(
  'Perf: booster slots + trail particles remain bounded under load',
  perf.booster.active <= perf.booster.cap &&
    perf.booster.visible <= perf.booster.active &&
    perf.booster.enemies >= 10 &&
    perf.booster.emitted > 0 &&
    perf.rocket.trailTicks > 0 &&
    perf.rocket.styles.r6 > 0,
  `slots=${perf.booster.active}/${perf.booster.cap} visible=${perf.booster.visible} enemies=${perf.booster.enemies} emitted=${perf.booster.emitted} r6tick=${perf.rocket.styles.r6}`,
);

// ==========================================================================
// G. ZERO CONSOLE / PAGE ERRORS
// ==========================================================================
await page.waitForTimeout(120);
check('console: zero page/console errors for whole run', errs.length === 0, errs.slice(0, 3).join(' | '));

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
console.log(`Screenshots: ${SHOT_DIR}`);
console.log(`Perf: ${perf.fps} fps (${perf.frames}f/${perf.ms}ms, p95 ${perf.p95Ms}ms)`);
console.log(`Rocket FX: launches=${perf.rocket.launches} r6=${perf.rocket.styles.r6} wasp=${perf.rocket.styles.wasp} rocketeer=${perf.rocket.styles.rocketeer} behemoth=${perf.rocket.styles.behemoth}`);
console.log(`Booster FX: slots=${perf.booster.active}/${perf.booster.cap} enemies=${perf.booster.enemies}`);
console.log(`Particles(peak): smoke=${perf.peakSmoke}/${perf.counts.smokeMax} fire=${perf.peakFire}/${perf.counts.fireMax}`);

await browser.close();
process.exit(failed > 0 ? 1 : 0);
