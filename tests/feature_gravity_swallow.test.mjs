// GRV-2 SINGULARITY swallow lane: giant high-altitude black hole pulls in
// world barrels, cars, destructible blocks and deployables, orbits them with
// space-time bending visuals and swallows them at the event horizon.
// Run after `npm run build`: node tests/feature_gravity_swallow.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOT_DIR = '/tmp/bp_gravity4_shots';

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

fs.mkdirSync(SHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('CONSOLE ' + m.text());
});

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  bp.setDifficulty('medium');
  bp.start();
});
await page.waitForTimeout(400);

await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = {
    origHurt: g.hurtPlayer,
    rearm() {
      g._updateEncounters = () => {};
      g._updateExpansionSpawns = () => {};
      g.enemies._ensureLiveSectionPressure = () => {};
      g.enemies.spawnTimer = 99999;
      g.hurtPlayer = this.origHurt;
      this.clear(g);
    },
    clear(g) {
      for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
      for (const e of [...g.enemies.enemies]) if (e.alive) g.enemies._despawnEnemy(e);
      g.enemies.enemies.length = 0;
      g.enemies.pending.length = 0;
      g.enemies.spawnTimer = 99999;
    },
    aim(g, x, y, z) {
      const p = g.player;
      const dx = x - p.pos.x;
      const dy = y - (p.pos.y + p.eye);
      const dz = z - p.pos.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      p.syncCamera();
    },
    prep(g, x, z, aimX, aimY, aimZ) {
      bp.setPlayer(x, z, 0, 0);
      this.aim(g, aimX, aimY, aimZ);
    },
    disableProps(g) {
      for (const b of g.world.barrels) b.dead = true;
      for (const c of g.world.cars.list) c.alive = false;
    },
  };
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g.enemies._ensureLiveSectionPressure = () => {};
  g.enemies.spawnTimer = 99999;
  T.clear(g);
  window.__T = T;
});
await page.evaluate(() => window.__BREAKPOINT__.selectWeapon('gravity'));
await page.waitForTimeout(380);

// ==========================================================================
// 1. Selected black hole opens higher (ground + 17–19 m) with huge visuals
// ==========================================================================
{
  const open = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.prep(g, 0, 66, 0, 0.1, 42);
    const st = g.launcher.states.gravity;
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    T.prep(g, 0, 66, 0, 0.1, 42);
    const fired = g.tryFire();
    const target = bp.state().gravityTarget;
    // Step clear of the well immediately so the observer survives.
    bp.setPlayer(58, target ? target.z : 60, 0, 0);
    await new Promise((r) => setTimeout(r, 900));
    const v = g.gravity.vortices[0];
    const overlay = document.getElementById('gravity-warp-overlay');
    const res = {
      fired,
      active: bp.state().activeVortices,
      centerY: bp.state().vortexCenterY,
      pos: v ? [+v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2)] : null,
      groundY: v ? g.world.groundHeightAt(v.pos.x, v.pos.z) : null,
      config: { centerHeight: st.def.centerHeight, coreRadius: st.def.coreRadius, radius: st.def.vortexRadius, duration: st.def.vortexDuration },
      rings: v ? v.rings.length : 0,
      photons: v ? v.photonRings.length : 0,
      knots: v ? v.knots.length : 0,
      streams: v ? v.streams.length : 0,
      lens: v ? v.lensRings.length : 0,
      chunkPool: g.gravity.chunkPool.length,
      overlay: overlay
        ? { exists: true, display: overlay.style.display, active: overlay.dataset.active, opacity: Number(overlay.style.opacity || 0) }
        : { exists: false },
      standingH: v ? g.player.pos.y : 0,
      state: g.state,
    };
    g.gravity.clear();
    return res;
  });
  check('SWALLOW: selected black hole opens at ground + 17–19 m (config centerHeight ~18)', open.fired && open.active === 1 && open.pos && open.groundY !== null && open.pos[1] - open.groundY >= 17 && open.pos[1] - open.groundY <= 19 && open.centerY === open.pos[1] && open.config.centerHeight >= 17 && open.config.centerHeight <= 19, JSON.stringify({ pos: open.pos, ground: open.groundY, centerY: open.centerY, cfg: open.config }));
  check('SWALLOW: bigger/longer tuning (core 3.6–4.5 m, pull 20–24 m, duration 5.0–5.8 s)', open.config.coreRadius >= 3.6 && open.config.coreRadius <= 4.5 && open.config.radius >= 20 && open.config.radius <= 24 && open.config.duration >= 5.0 && open.config.duration <= 5.8, JSON.stringify(open.config));
  check('SWALLOW: space-time bending visuals present (6 rings, photon/lens rings, helix arms, <=160 streams, <=40 chunk pool)', open.rings >= 6 && open.photons >= 2 && open.lens >= 2 && open.knots >= 2 && open.streams >= 100 && open.streams <= 160 && open.chunkPool <= 40, JSON.stringify({ rings: open.rings, photons: open.photons, lens: open.lens, knots: open.knots, streams: open.streams, pool: open.chunkPool }));
  check('SWALLOW: warp overlay active while the well is open', open.overlay.exists && open.overlay.display !== 'none' && open.overlay.active === '1' && open.overlay.opacity > 0.1, JSON.stringify(open.overlay));
}

// ==========================================================================
// 2. Pulls in barrels, cars and destructible blocks → orbits → swallows
// ==========================================================================
{
  const res = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    const CX = -20;
    const CZ = 40;
    bp.setPlayer(40, 40, 0, 0);
    T.aim(g, CX, 14, CZ);
    const before = {
      blocks: g.world.blocks.size,
      barrels: g.world.barrels.filter((b) => !b.dead).length,
      cars: g.world.cars.list.filter((c) => c.alive).length,
      integrity: g.world.integrityCheck().length,
      score: g.score,
    };
    const nearBarrels = g.world.barrels
      .filter((b) => !b.dead && Math.hypot(b.x - CX, b.z - CZ) < 21)
      .sort((a, b) => Math.hypot(b.x - CX, b.z - CZ) - Math.hypot(a.x - CX, a.z - CZ));
    const nearCars = g.world.cars.list
      .filter((c) => c.alive && Math.hypot(c.pos.x - CX, c.pos.z - CZ) < 21)
      .sort((a, b) => Math.hypot(b.pos.x - CX, b.pos.z - CZ) - Math.hypot(a.pos.x - CX, a.pos.z - CZ));
    const trackBarrel = nearBarrels[0] || null;
    const trackCar = nearCars[0] || null;
    const bStart = trackBarrel ? { x: trackBarrel.x, z: trackBarrel.z, ang: Math.atan2(trackBarrel.z - CZ, trackBarrel.x - CX) } : null;
    const cStart = trackCar ? { x: trackCar.pos.x, z: trackCar.pos.z, ang: Math.atan2(trackCar.pos.z - CZ, trackCar.pos.x - CX), y: trackCar.pos.y } : null;
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 2.8 };
    g.gravity._spawnVortex(g, g.player.pos.clone().set(CX, 1.3, CZ), def);
    const v = g.gravity.vortices[0];
    const snap = () => {
      const orb = g.gravity.orbitingCounts;
      const sw = { ...g.gravity.swallowed };
      const bPos = trackBarrel && trackBarrel.group ? trackBarrel.group.position : null;
      const cPos = trackCar && trackCar.group ? trackCar.group.position : null;
      return {
        t: v ? +v.age.toFixed(2) : -1,
        orb: { ...orb },
        sw,
        barrel: trackBarrel
          ? {
              dead: trackBarrel.dead,
              visible: !!(trackBarrel.group && trackBarrel.group.visible),
              x: bPos ? +bPos.x.toFixed(2) : null,
              y: bPos ? +bPos.y.toFixed(2) : null,
              z: bPos ? +bPos.z.toFixed(3) : null,
              d: bPos ? +Math.hypot(bPos.x - CX, bPos.z - CZ).toFixed(3) : null,
              ang: bPos ? +Math.atan2(bPos.z - CZ, bPos.x - CX).toFixed(3) : null,
            }
          : null,
        car: trackCar
          ? {
              alive: trackCar.alive,
              visible: !!(trackCar.group && trackCar.group.visible),
              x: +trackCar.pos.x.toFixed(2),
              y: +trackCar.pos.y.toFixed(2),
              z: +trackCar.pos.z.toFixed(3),
              d: +Math.hypot(trackCar.pos.x - CX, trackCar.pos.z - CZ).toFixed(3),
              ang: +Math.atan2(trackCar.pos.z - CZ, trackCar.pos.x - CX).toFixed(3),
            }
          : null,
      };
    };
    await new Promise((r) => setTimeout(r, 90));
    const s1 = snap();
    await new Promise((r) => setTimeout(r, 180));
    const s2 = snap();
    const chunkBusy = g.gravity.chunkPool.filter((m) => m.visible).length;
    await new Promise((r) => setTimeout(r, 1400));
    const mid = snap();
    await new Promise((r) => setTimeout(r, 1700));
    const end = {
      t: v ? +v.age.toFixed(2) : -1,
      active: bp.state().activeVortices,
      orb: { ...g.gravity.orbitingCounts },
      sw: { ...g.gravity.swallowed },
      dbg: {
        total: bp.state().gravitySwallowedTotal,
        barrels: bp.state().gravitySwallowedBarrels,
        cars: bp.state().gravitySwallowedCars,
        blocks: bp.state().gravitySwallowedBlocks,
        orbiting: bp.state().gravityOrbitingTotal,
        last: bp.state().gravityLastSwallowed,
        overlay: bp.state().gravityWarpOverlay,
      },
      blocks: g.world.blocks.size,
      barrels: g.world.barrels.filter((b) => !b.dead).length,
      cars: g.world.cars.list.filter((c) => c.alive).length,
      integrity: g.world.integrityCheck().length,
      chunkBusy: g.gravity.chunkPool.filter((m) => m.visible).length,
      score: g.score,
      lastImplosion: bp.state().gravityLastImplosion,
      barrelRef: trackBarrel
        ? {
            dead: trackBarrel.dead,
            visible: !!(trackBarrel.group && trackBarrel.group.visible),
            inList: g.world.barrels.includes(trackBarrel),
            hit: !!g.world.barrelHit(trackBarrel.group ? trackBarrel.group.position.clone().setY(0.5) : g.player.pos.clone(), 0.2),
          }
        : null,
      carRef: trackCar
        ? {
            alive: trackCar.alive,
            visible: !!(trackCar.group && trackCar.group.visible),
            inList: g.world.cars.list.includes(trackCar),
            hit: !!g.world.carHit(trackCar.pos, 0.2),
          }
        : null,
      overlayAfter: (() => {
        const el = document.getElementById('gravity-warp-overlay');
        return el ? { display: el.style.display, active: el.dataset.active, opacity: Number(el.style.opacity || 0) } : null;
      })(),
      state: g.state,
    };
    return { before, hasBarrel: !!trackBarrel, hasCar: !!trackCar, bStart, cStart, s1, s2, mid, end, chunkBusy };
  });
  const barrelMoved = res.hasBarrel && res.s2.barrel && res.s1.barrel && res.s2.barrel.d < res.s1.barrel.d - 0.05;
  const barrelSwirled = res.hasBarrel && res.s2.barrel && res.s1.barrel && Math.abs(res.s2.barrel.ang - res.s1.barrel.ang) > 0.02;
  const carMoved = res.hasCar && res.s2.car && res.s1.car && (res.s2.car.d < res.s1.car.d - 0.05 || Math.abs(res.s2.car.ang - res.s1.car.ang) > 0.02 || res.s2.car.y > res.s1.car.y + 0.1);
  check('SWALLOW: nearby barrels/cars/blocks are captured into orbit on opening', res.s1.orb.barrels > 0 && res.s1.orb.cars > 0 && res.s1.orb.blocks > 0 && res.chunkBusy > 0 && res.s1.orb.blocks <= 40, JSON.stringify(res.s1.orb));
  check('SWALLOW: orbiting barrel/car spirals inward with tangential rotation', barrelMoved && barrelSwirled && carMoved, JSON.stringify({ s1b: res.s1.barrel, s2b: res.s2.barrel, s1c: res.s1.car, s2c: res.s2.car }));
  check('SWALLOW: barrels, cars and blocks are swallowed over the vortex lifetime', res.mid.sw.barrels > 0 && res.mid.sw.cars > 0 && res.mid.sw.blocks > 0 && res.end.sw.barrels > 0 && res.end.sw.cars > 0 && res.end.sw.blocks > 0, JSON.stringify({ mid: res.mid.sw, end: res.end.sw }));
  check('SWALLOW: swallowed totals are capped/bounded and exposed in debug state', res.end.sw.blocks >= 8 && res.end.sw.blocks <= 40 && res.end.dbg.total === res.end.sw.barrels + res.end.sw.cars + res.end.sw.blocks + res.end.sw.deployables && res.end.dbg.barrels === res.end.sw.barrels && res.end.dbg.cars === res.end.sw.cars && res.end.dbg.blocks === res.end.sw.blocks && res.end.dbg.last && res.end.dbg.last.kind, JSON.stringify({ sw: res.end.sw, dbg: res.end.dbg }));
  check('SWALLOW: originals removed cleanly (no ghosts, no floating props, no phantom colliders)', res.end.barrels === res.before.barrels - res.end.sw.barrels && res.end.cars === res.before.cars - res.end.sw.cars && res.end.barrelRef && res.end.barrelRef.dead && !res.end.barrelRef.visible && !res.end.barrelRef.inList && !res.end.barrelRef.hit && res.end.carRef && !res.end.carRef.alive && !res.end.carRef.visible && !res.end.carRef.hit && res.end.chunkBusy === 0 && res.end.orb.blocks === 0 && res.end.active === 0 && res.end.state === 'playing', JSON.stringify({ before: res.before, end: res.end }));
  check('SWALLOW: world integrity stays 0 after block torn out / swallowed and score rises', res.before.integrity === 0 && res.end.integrity === 0 && res.end.blocks < res.before.blocks && res.end.score > res.before.score, JSON.stringify({ before: res.before.blocks, after: res.end.blocks, integrity: res.end.integrity, score: Math.round(res.end.score - res.before.score) }));
  check('SWALLOW: overlay + orbit props cleaned up on implosion', res.end.orb.blocks === 0 && res.end.dbg.overlay === false && res.end.overlayAfter && res.end.overlayAfter.display === 'none' && res.end.lastImplosion && res.end.lastImplosion.swallowed && res.end.lastImplosion.swallowed.blocks === res.end.sw.blocks, JSON.stringify({ overlay: res.end.overlayAfter, last: res.end.lastImplosion }));
}

// ==========================================================================
// 3. Deployables: pulled/spun, swallowed at core, never left floating
// ==========================================================================
{
  const dep = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    g.deployables.reset();
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 80));
    bp.giveSupport('turret', 1);
    bp.selectWeapon('turret');
    T.prep(g, 0, 40, 0, 0.1, 34);
    const placed = g.tryDeploySupport();
    const ent = g.deployables.list[0];
    if (!placed || !ent) return { placed, hasEnt: false };
    bp.setPlayer(48, 48, 0, 0); // far away, safe
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 2.0 };
    const axisX = ent.pos.x + 16;
    const axisZ = ent.pos.z;
    const startDist = Math.hypot(ent.pos.x - axisX, ent.pos.z - axisZ);
    const startY = ent.pos.y;
    const startHp = ent.hp;
    g.gravity._spawnVortex(g, g.player.pos.clone().set(axisX, 1.3, axisZ), def);
    await new Promise((r) => setTimeout(r, 360));
    const pulled = {
      dist: Math.hypot(ent.pos.x - axisX, ent.pos.z - axisZ),
      y: ent.pos.y,
      hp: ent.hp,
      alive: ent.alive,
      rootSynced: ent.root ? Math.hypot(ent.pos.x - ent.root.position.x, ent.pos.z - ent.root.position.z) : -1,
      orbDep: bp.state().gravityOrbitingDeployables,
      pulls: bp.state().gravityPulls,
    };
    await new Promise((r) => setTimeout(r, 2500));
    const afterImplosion = {
      alive: ent.alive,
      inList: g.deployables.list.includes(ent),
      swallowed: bp.state().gravitySwallowedDeployables,
      orb: bp.state().gravityOrbitingTotal,
      active: bp.state().activeVortices,
      overlay: bp.state().gravityWarpOverlay,
      state: g.state,
      chunkBusy: g.gravity.chunkPool.filter((m) => m.visible).length,
    };
    // Second turret: interrupt the pull with clear() to test grounding.
    g.deployables.reset();
    g.gravity.clear();
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 80));
    bp.giveSupport('turret', 1);
    bp.selectWeapon('turret');
    T.prep(g, 0, 40, 0, 0.1, 34);
    const placed2 = g.tryDeploySupport();
    const ent2 = g.deployables.list[0];
    if (!placed2 || !ent2) return { placed, ent: true, pulled, startDist, startY, startHp, afterImplosion, placed2 };
    bp.setPlayer(48, 48, 0, 0);
    const axis2X = ent2.pos.x + 16;
    const axis2Z = ent2.pos.z;
    g.gravity._spawnVortex(g, g.player.pos.clone().set(axis2X, 1.3, axis2Z), def);
    await new Promise((r) => setTimeout(r, 360));
    const lifted = { y: ent2.pos.y, groundY: g.world.groundHeightAt(ent2.pos.x, ent2.pos.z), alive: ent2.alive };
    g.gravity.clear();
    await new Promise((r) => setTimeout(r, 60));
    const gy = g.world.groundHeightAt(ent2.pos.x, ent2.pos.z);
    const afterClear = {
      alive: ent2.alive,
      inList: g.deployables.list.includes(ent2),
      y: ent2.pos.y,
      groundY: gy,
      baseY: ent2.baseY,
      rootY: ent2.root ? ent2.root.position.y : null,
      rootSynced: ent2.root ? Math.hypot(ent2.pos.x - ent2.root.position.x, ent2.pos.z - ent2.root.position.z) : -1,
      floating: ent2.alive && (ent2.pos.y - gy > 2.2 || (ent2.root && ent2.root.position.y - gy > 1.0)),
      orb: bp.state().gravityOrbitingTotal,
      active: bp.state().activeVortices,
      overlay: bp.state().gravityWarpOverlay,
    };
    g.deployables.reset();
    return { placed, hasEnt: true, startDist, startY, startHp, pulled, afterImplosion, placed2, lifted, afterClear, state: g.state };
  });
  check('SWALLOW: deployable inside pull is pulled closer, lifted and damaged/spun', dep.hasEnt && dep.pulled.alive && dep.pulled.dist < dep.startDist - 0.3 && dep.pulled.y > dep.startY + 0.5 && dep.pulled.hp < dep.startHp && dep.pulled.rootSynced < 1.5 && dep.pulled.pulls > 0, JSON.stringify({ start: dep.startDist, pulled: dep.pulled }));
  check('SWALLOW: deployable is swallowed/destroyed by implosion (no floating survivor)', dep.hasEnt && (!dep.afterImplosion.alive || !dep.afterImplosion.inList) && dep.afterImplosion.swallowed >= 1 && dep.afterImplosion.orb === 0 && dep.afterImplosion.active === 0 && dep.afterImplosion.overlay === false && dep.afterImplosion.state === 'playing' && dep.afterImplosion.chunkBusy === 0, JSON.stringify(dep.afterImplosion));
  check('SWALLOW: cleared vortex grounds surviving deployable (never left floating)', dep.hasEnt && dep.afterClear && dep.afterClear.alive && dep.afterClear.inList && !dep.afterClear.floating && dep.afterClear.rootSynced < 1.5 && dep.afterClear.groundY !== null && Math.abs(dep.afterClear.rootY - dep.afterClear.groundY) < 0.25 && dep.afterClear.orb === 0 && dep.afterClear.active === 0 && dep.afterClear.overlay === false, JSON.stringify({ lifted: dep.lifted, clear: dep.afterClear }));
}

// ==========================================================================
// 4. Player self-kill inside core, outside safe, death/reset cleanup
// ==========================================================================
{
  const playerRes = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    g.gravity.resetStats();
    T.clear(g);
    T.rearm();
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 60));
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 360));
    bp.setPlayer(0, 60, 0, 0);
    g.player.health = 100;
    g.player.vel.set(0, 0, 0);
    const def = g.launcher.states.gravity.def;
    g.gravity._spawnVortex(g, g.player.pos.clone().set(0, 1.3, 52), def); // 8 m from axis
    const t0 = performance.now();
    let died = false;
    while (performance.now() - t0 < 2200) {
      await new Promise((r) => setTimeout(r, 60));
      if (g.state !== 'playing') {
        died = true;
        break;
      }
    }
    const overlay = document.getElementById('gravity-warp-overlay');
    const death = {
      died,
      state: g.state,
      cause: bp.state().deathCause,
      selfKills: bp.state().gravitySelfKills,
      active: bp.state().activeVortices,
      markers: bp.state().gravityMarkers,
      chunkBusy: g.gravity.chunkPool.filter((m) => m.visible).length,
      overlay: overlay ? { display: overlay.style.display, active: overlay.dataset.active, opacity: Number(overlay.style.opacity || 0) } : null,
    };
    // Restart resets counters and leaves everything cleaned up.
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    const afterRestart = {
      state: g.state,
      active: bp.state().activeVortices,
      markers: bp.state().gravityMarkers,
      selfKills: bp.state().gravitySelfKills,
      swallowed: bp.state().gravitySwallowedTotal,
      orbiting: bp.state().gravityOrbitingTotal,
      chunkBusy: g.gravity.chunkPool.filter((m) => m.visible).length,
      overlay: overlay ? { display: overlay.style.display, active: overlay.dataset.active, opacity: Number(overlay.style.opacity || 0) } : null,
    };
    // Outside pull radius: untouched and safe.
    g.gravity.clear();
    g.hurtPlayer = () => false;
    bp.setPlayer(0, 64, 0, 0);
    g.player.health = 100;
    const p0 = { x: g.player.pos.x, z: g.player.pos.z };
    g.gravity._spawnVortex(g, g.player.pos.clone().set(0, 1.3, 40), { ...def, vortexDuration: 1.0 }); // 24 m
    await new Promise((r) => setTimeout(r, 550));
    const outside = {
      dx: Math.abs(g.player.pos.x - p0.x),
      dz: Math.abs(g.player.pos.z - p0.z),
      health: g.player.health,
      state: g.state,
      pulls: bp.state().gravityPlayerPulls,
    };
    g.gravity.clear();
    // Deployable/barrel floating check after death clear: shadow a lifted turret.
    bp.giveSupport('turret', 1);
    bp.selectWeapon('turret');
    T.prep(g, 0, 40, 0, 0.1, 34);
    const placed = g.tryDeploySupport();
    const ent = g.deployables.list[0];
    let deathClear = null;
    if (placed && ent) {
      bp.setPlayer(44, 44, 0, 0);
      g.gravity._spawnVortex(g, g.player.pos.clone().set(ent.pos.x + 15, 1.3, ent.pos.z), { ...def, vortexDuration: 5.0 });
      await new Promise((r) => setTimeout(r, 300));
      const liftedY = ent.pos.y;
      g.beginDeath('TEST');
      await new Promise((r) => setTimeout(r, 80));
      const gy = g.world.groundHeightAt(ent.pos.x, ent.pos.z);
      deathClear = {
        liftedY,
        alive: ent.alive,
        y: ent.pos.y,
        groundY: gy,
        rootY: ent.root ? ent.root.position.y : null,
        floating: ent.alive && ent.pos.y - gy > 2.2,
        active: bp.state().activeVortices,
        overlay: overlay ? { display: overlay.style.display, active: overlay.dataset.active } : null,
      };
      bp.start();
      await new Promise((r) => setTimeout(r, 300));
      T.rearm();
    }
    return { death, afterRestart, outside, deathClear, state: g.state };
  });
  check('SWALLOW: player inside core self-kills with GRAVITY WELL and cleans up', playerRes.death.died && playerRes.death.state === 'dying' && playerRes.death.cause === 'GRAVITY WELL' && playerRes.death.selfKills === 1 && playerRes.death.active === 0 && playerRes.death.markers === 0 && playerRes.death.overlay && playerRes.death.overlay.display === 'none' && playerRes.death.chunkBusy === 0, JSON.stringify(playerRes.death));
  check('SWALLOW: restart clears counters, orbits, overlay and props', playerRes.afterRestart.state === 'playing' && playerRes.afterRestart.active === 0 && playerRes.afterRestart.markers === 0 && playerRes.afterRestart.selfKills === 0 && playerRes.afterRestart.swallowed === 0 && playerRes.afterRestart.orbiting === 0 && playerRes.afterRestart.chunkBusy === 0 && playerRes.afterRestart.overlay && playerRes.afterRestart.overlay.display === 'none', JSON.stringify(playerRes.afterRestart));
  check('SWALLOW: player outside pull radius is safe (24 m from axis)', playerRes.outside.dx < 0.05 && playerRes.outside.dz < 0.05 && playerRes.outside.health === 100 && playerRes.outside.state === 'playing' && playerRes.outside.pulls === 0, JSON.stringify(playerRes.outside));
  check('SWALLOW: death clear grounds a lifted deployable (never left floating)', playerRes.deathClear && (!playerRes.deathClear.alive || (!playerRes.deathClear.floating && playerRes.deathClear.rootY !== null && playerRes.deathClear.rootY <= playerRes.deathClear.groundY + 2.0)) && playerRes.deathClear.active === 0 && playerRes.deathClear.overlay && playerRes.deathClear.overlay.display === 'none', JSON.stringify(playerRes.deathClear));
}

// ==========================================================================
// 4b. Bosses caught in the well: visible spin/tumble + lethal shred
// ==========================================================================
{
  const bossRes = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48); // 26 m from axis → safe observer
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const spawn = (type, x, z) => {
      const id = bp.spawnEnemy(type, x, null, z);
      const e = g.enemies.enemies.find((q) => q.id === id) || null;
      if (e) e.stunT = 300;
      return e;
    };
    const behemoth = spawn('behemoth', 0, 36); // 12 m from axis
    const goliath = spawn('giant', 0, 60); // 12 m from axis
    const kill0 = g.kills || 0;
    const bossKill0 = g.bossKills || 0;
    const makeTrack = (e) => ({
      maxDrop: 0,
      maxSpinY: 0,
      maxTilt: 0,
      maxShredFrac: 0,
      aliveSamples: 0,
      hp0: e ? e.hp : 0,
      maxHp: e ? e.maxHp : 1,
    });
    const track = { behemoth: makeTrack(behemoth), goliath: makeTrack(goliath) };
    g.gravity._spawnVortex(g, center, g.launcher.states.gravity.def);
    const d0 = {
      behemoth: behemoth ? Math.hypot(behemoth.pos.x - center.x, behemoth.pos.z - center.z) : 0,
      goliath: goliath ? Math.hypot(goliath.pos.x - center.x, goliath.pos.z - center.z) : 0,
    };
    for (let i = 0; i < 46; i++) {
      await new Promise((r) => setTimeout(r, 55));
      let anyAlive = false;
      for (const [key, e] of [['behemoth', behemoth], ['goliath', goliath]]) {
        if (!e || !e.alive) continue;
        anyAlive = true;
        const tr = track[key];
        tr.aliveSamples++;
        const d = Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
        tr.maxDrop = Math.max(tr.maxDrop, d0[key] - d);
        tr.maxSpinY = Math.max(tr.maxSpinY, Math.abs(e.root.rotation.y - (e.yaw || 0)));
        tr.maxTilt = Math.max(tr.maxTilt, Math.max(Math.abs(e.root.rotation.x), Math.abs(e.root.rotation.z)));
        tr.maxShredFrac = Math.max(tr.maxShredFrac, (tr.hp0 - e.hp) / Math.max(1, tr.maxHp));
      }
      if (!anyAlive) break;
    }
    const t0 = performance.now();
    while ((behemoth && behemoth.alive || goliath && goliath.alive) && performance.now() - t0 < 2400) {
      await new Promise((r) => setTimeout(r, 70));
    }
    const res = {
      spawned: !!behemoth && !!goliath,
      track,
      behemothAlive: behemoth ? behemoth.alive : null,
      goliathAlive: goliath ? goliath.alive : null,
      kills: (g.kills || 0) - kill0,
      bossKills: (g.bossKills || 0) - bossKill0,
      shredded: bp.state().gravityShredded,
      shreddedBosses: bp.state().gravityShreddedBosses,
      spins: bp.state().gravityEnemySpins,
      maxAngle: bp.state().gravityMaxSpinAngle,
      caught: bp.state().gravityCaughtSpins,
      tiltAfter: {
        behemoth: behemoth ? Math.max(Math.abs(behemoth.root.rotation.x), Math.abs(behemoth.root.rotation.z)) : null,
        goliath: goliath ? Math.max(Math.abs(goliath.root.rotation.x), Math.abs(goliath.root.rotation.z)) : null,
      },
      lastShred: bp.state().gravityLastShred,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  const bt = bossRes.track.behemoth;
  const gt = bossRes.track.goliath;
  check('SWALLOW: Behemoth + Goliath are dragged inward and visibly spun/tumbled across frames', bossRes.spawned && bt.maxDrop > 2 && gt.maxDrop > 2 && bt.maxSpinY > 1.0 && gt.maxSpinY > 1.0 && bt.maxTilt > 0.2 && gt.maxTilt > 0.2 && bt.aliveSamples >= 3 && gt.aliveSamples >= 3 && bossRes.spins >= 2 && bossRes.maxAngle > 1.0, JSON.stringify({ bt, gt, spins: bossRes.spins, maxAngle: bossRes.maxAngle }));
  check('SWALLOW: proximity shred melts bosses while caught (%max-HP ticks, not chip damage)', bt.maxShredFrac > 0.03 && gt.maxShredFrac > 0.03, `behemoth=${(bt.maxShredFrac * 100).toFixed(1)}% goliath=${(gt.maxShredFrac * 100).toFixed(1)}%`);
  check('SWALLOW: Behemoth + Goliath are shredded by the event horizon (never survive, no double kills, spin cleaned)', bossRes.behemothAlive === false && bossRes.goliathAlive === false && bossRes.kills === 2 && bossRes.bossKills === 2 && bossRes.shredded >= 2 && bossRes.shreddedBosses >= 2 && bossRes.caught === 0 && bossRes.state === 'playing' && bossRes.tiltAfter.behemoth < 0.05 && bossRes.tiltAfter.goliath < 0.05 && bossRes.lastShred && bossRes.lastShred.cause === 'core' && bossRes.lastShred.boss === true, JSON.stringify({ alive: [bossRes.behemothAlive, bossRes.goliathAlive], kills: bossRes.kills, bossKills: bossRes.bossKills, shredded: bossRes.shredded, bosses: bossRes.shreddedBosses, caught: bossRes.caught, tilt: bossRes.tiltAfter, last: bossRes.lastShred }));
}

// ==========================================================================
// 4c. Implosion execute: a boss survivor inside the collapse radius dies once
// ==========================================================================
{
  const execRes = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48);
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const id = bp.spawnEnemy('behemoth', 0, null, 36);
    const boss = g.enemies.enemies.find((q) => q.id === id) || null;
    if (boss) boss.stunT = 300;
    const kill0 = g.kills || 0;
    const bossKill0 = g.bossKills || 0;
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 0.4 };
    g.gravity._spawnVortex(g, center, def);
    await new Promise((r) => setTimeout(r, 980));
    const res = {
      spawned: !!boss,
      alive: boss ? boss.alive : null,
      executed: bp.state().gravityExecuted,
      executedBosses: bp.state().gravityExecutedBosses,
      kills: (g.kills || 0) - kill0,
      bossKills: (g.bossKills || 0) - bossKill0,
      lastImplosion: bp.state().gravityLastImplosion,
      caught: bp.state().gravityCaughtSpins,
      active: bp.state().activeVortices,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check('SWALLOW: implosion executes a surviving boss inside collapse radius exactly once', execRes.spawned && execRes.alive === false && execRes.executed >= 1 && execRes.executedBosses >= 1 && execRes.kills === 1 && execRes.bossKills === 1 && execRes.lastImplosion && execRes.lastImplosion.executed >= 1 && execRes.lastImplosion.executedBosses >= 1 && execRes.caught === 0 && execRes.active === 0 && execRes.state === 'playing', JSON.stringify(execRes));
}

// ==========================================================================
// 4d. Spin cleanup: release restores rotations; reset/restart clears counters
// ==========================================================================
{
  const cleanup = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48);
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const id = bp.spawnEnemy('brute', 0, null, 36);
    const brute = g.enemies.enemies.find((q) => q.id === id) || null;
    if (brute) {
      brute.hp = 5000;
      brute.stunT = 300;
    }
    g.gravity._spawnVortex(g, center, { ...g.launcher.states.gravity.def, vortexDuration: 5.0 });
    await new Promise((r) => setTimeout(r, 320));
    const spinning = brute
      ? {
          alive: brute.alive,
          spinY: Math.abs(brute.root.rotation.y - (brute.yaw || 0)),
          tilt: Math.max(Math.abs(brute.root.rotation.x), Math.abs(brute.root.rotation.z)),
          caught: bp.state().gravityCaughtSpins,
          spins: bp.state().gravityEnemySpins,
        }
      : null;
    g.gravity.clear();
    const afterClear = brute
      ? {
          alive: brute.alive,
          yaw: brute.yaw,
          rotY: brute.root.rotation.y,
          rotX: brute.root.rotation.x,
          rotZ: brute.root.rotation.z,
          caught: bp.state().gravityCaughtSpins,
          active: bp.state().activeVortices,
        }
      : null;
    const beforeRestart = {
      spins: bp.state().gravityEnemySpins,
      maxAngle: bp.state().gravityMaxSpinAngle,
    };
    T.clear(g);
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    const afterRestart = {
      state: g.state,
      active: bp.state().activeVortices,
      markers: bp.state().gravityMarkers,
      shredded: bp.state().gravityShredded,
      shreddedBosses: bp.state().gravityShreddedBosses,
      executed: bp.state().gravityExecuted,
      executedBosses: bp.state().gravityExecutedBosses,
      spins: bp.state().gravityEnemySpins,
      maxAngle: bp.state().gravityMaxSpinAngle,
      caught: bp.state().gravityCaughtSpins,
      lastShred: bp.state().gravityLastShred,
    };
    return { spinning, afterClear, beforeRestart, afterRestart };
  });
  check('SWALLOW: caught enemy visibly spins/tumbles while held', cleanup.spinning && cleanup.spinning.alive && cleanup.spinning.spinY > 0.5 && cleanup.spinning.tilt > 0.1 && cleanup.spinning.caught === 1 && cleanup.spinning.spins === 1, JSON.stringify(cleanup.spinning));
  check('SWALLOW: clear releases spin state and restores enemy root rotation (AI yaw intact)', cleanup.afterClear && cleanup.afterClear.alive && cleanup.afterClear.caught === 0 && cleanup.afterClear.active === 0 && Math.abs(cleanup.afterClear.rotX) < 1e-6 && Math.abs(cleanup.afterClear.rotZ) < 1e-6 && Math.abs(cleanup.afterClear.rotY - cleanup.afterClear.yaw) < 1e-6, JSON.stringify(cleanup.afterClear));
  check('SWALLOW: restart resets shred/spin counters and last-shred debug state', cleanup.afterRestart.state === 'playing' && cleanup.afterRestart.active === 0 && cleanup.afterRestart.markers === 0 && cleanup.afterRestart.shredded === 0 && cleanup.afterRestart.shreddedBosses === 0 && cleanup.afterRestart.executed === 0 && cleanup.afterRestart.executedBosses === 0 && cleanup.afterRestart.spins === 0 && cleanup.afterRestart.maxAngle === 0 && cleanup.afterRestart.caught === 0 && cleanup.afterRestart.lastShred === null, JSON.stringify({ before: cleanup.beforeRestart, after: cleanup.afterRestart }));
}

// ==========================================================================
// 5. FPS sanity under load (vortex + objects + 8 enemies)
// ==========================================================================
{
  const fpsRes = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    g.gravity.clear();
    const CX = -20;
    const CZ = 40;
    bp.setPlayer(42, 40, 0, 0);
    T.aim(g, CX, 12, CZ);
    const def = g.launcher.states.gravity.def;
    g.gravity._spawnVortex(g, g.player.pos.clone().set(CX, 1.3, CZ), def);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const id = bp.spawnEnemy('brute', CX + Math.cos(a) * 7, null, CZ + Math.sin(a) * 7);
      const e = g.enemies.enemies.find((q) => q.id === id);
      if (e) {
        e.stunT = 300;
        e.roundRoot = true;
      }
    }
    await new Promise((r) => setTimeout(r, 350));
    const frames = await new Promise((resolve) => {
      let frames = 0;
      const t0 = performance.now();
      const tick = () => {
        frames++;
        const now = performance.now();
        if (now - t0 < 1500) requestAnimationFrame(tick);
        else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
      };
      requestAnimationFrame(tick);
    });
    const v = g.gravity.vortices[0];
    const res = {
      frames,
      active: bp.state().activeVortices,
      state: g.state,
      streams: v ? v.streams.length : 0,
      chunkBusy: g.gravity.chunkPool.filter((m) => m.visible).length,
      orb: bp.state().gravityOrbitingTotal,
      sw: bp.state().gravitySwallowedTotal,
      overlay: bp.state().gravityWarpOverlay,
      zapActive: g.fx.zapBeams.filter((b) => b.active).length,
      zapPool: g.fx.zapBeams.length,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check('SWALLOW: 60fps-friendly with vortex + orbiting props + 8 enemies', fpsRes.frames.fps >= 45 && fpsRes.active === 1 && fpsRes.state === 'playing' && fpsRes.streams <= 160 && fpsRes.chunkBusy <= 40 && fpsRes.zapActive <= fpsRes.zapPool && (fpsRes.orb > 0 || fpsRes.sw > 0), JSON.stringify(fpsRes.frames) + ` active=${fpsRes.active} streams=${fpsRes.streams} chunkProps=${fpsRes.chunkBusy} orb=${fpsRes.orb} sw=${fpsRes.sw}`);
}

// ==========================================================================
// 6. Screenshots: giant space-time black hole with orbiting barrels/cars/blocks
// ==========================================================================
{
  await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    g.gravity.clear();
    const CX = -20;
    const CZ = 40;
    // Safe vantage just outside the pull radius, framed on the singularity.
    bp.setPlayer(6, 40, 0, 0);
    T.aim(g, CX, 13, CZ);
    g.gravity._spawnVortex(g, g.player.pos.clone().set(CX, 1.3, CZ), g.launcher.states.gravity.def);
  });
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_swallow_orbit.png') });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_swallow_mid.png') });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_swallow_late.png') });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_swallow_implosion.png') });
  const shotState = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    return {
      sw: bp.state().gravitySwallowed,
      orb: bp.state().gravityOrbiting,
      state: bp.state().activeVortices,
      overlay: bp.state().gravityWarpOverlay,
      playerState: bp.game.state,
    };
  });
  check('SWALLOW: screenshots captured with orbiting + swallowed props', shotState.sw.barrels + shotState.sw.cars > 0 && shotState.sw.blocks > 0 && shotState.playerState === 'playing', JSON.stringify(shotState));
  await page.evaluate(() => window.__BREAKPOINT__.game.gravity.clear());
}

// ==========================================================================
// 7. Screenshots: spinning boss + event-horizon shred + implosion
// ==========================================================================
{
  await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    const CX = -20;
    const CZ = 40;
    bp.setPlayer(8, 40, 0, 0); // 28 m from the well → safe observer, aimed at the singularity
    T.aim(g, CX, 14, CZ);
    const id = bp.spawnEnemy('behemoth', CX + 12, null, CZ); // 12 m from the axis, in view
    const boss = g.enemies.enemies.find((q) => q.id === id) || null;
    if (boss) boss.stunT = 300;
    window.__bossRef = boss;
    g.gravity._spawnVortex(g, g.player.pos.clone().set(CX, 1.3, CZ), g.launcher.states.gravity.def);
    return !!boss;
  });
  await page.waitForTimeout(420);
  const spinShot = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const b = window.__bossRef;
    // Frame the spinning boss in the foreground with the singularity behind it.
    if (b) window.__T.aim(g, b.pos.x, b.pos.y, b.pos.z);
    return {
      alive: b ? b.alive : null,
      spinY: b ? +(Math.abs(b.root.rotation.y - (b.yaw || 0))).toFixed(2) : 0,
      tilt: b ? +(Math.max(Math.abs(b.root.rotation.x), Math.abs(b.root.rotation.z))).toFixed(2) : 0,
      hp: b ? +b.hp.toFixed(0) : 0,
      active: bp.state().activeVortices,
      state: g.state,
    };
  });
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity4_boss_spin.png') });
  const shredState = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const b = window.__bossRef;
    const t0 = performance.now();
    while (b && b.alive && performance.now() - t0 < 2800) {
      await new Promise((r) => setTimeout(r, 25));
    }
    return {
      alive: b ? b.alive : null,
      shredded: bp.state().gravityShredded,
      shreddedBosses: bp.state().gravityShreddedBosses,
      zapsActive: g.fx.zapBeams.filter((z) => z.active).length,
      lastShred: bp.state().gravityLastShred,
      state: g.state,
    };
  });
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const b = window.__bossRef;
    if (b) window.__T.aim(g, b.pos.x, b.pos.y + 1, b.pos.z);
  });
  await page.waitForTimeout(40);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity4_boss_shred.png') });
  const spinPath = path.join(SHOT_DIR, 'gravity4_boss_spin.png');
  const shredPath = path.join(SHOT_DIR, 'gravity4_boss_shred.png');
  check(
    'SWALLOW: boss spin screenshot captured while visibly spun/tumbled',
    spinShot.alive === true && spinShot.spinY > 0.8 && spinShot.tilt > 0.15 && spinShot.active === 1 && spinShot.state === 'playing' && fs.existsSync(spinPath) && fs.statSync(spinPath).size > 5000,
    JSON.stringify(spinShot),
  );
  check(
    'SWALLOW: boss shred screenshot captured at event-horizon death (shreddedBosses increments)',
    shredState.alive === false && shredState.shredded >= 1 && shredState.shreddedBosses >= 1 && shredState.lastShred && shredState.lastShred.boss === true && fs.existsSync(shredPath) && fs.statSync(shredPath).size > 5000,
    JSON.stringify(shredState),
  );
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    g.gravity.clear();
    window.__T.clear(g);
  });
}

check('zero console/page errors', errs.length === 0, errs.slice(0, 4).join(' | '));

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
