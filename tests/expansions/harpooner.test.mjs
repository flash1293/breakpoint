// Playwright verification for the HARPOONER expansion enemy.
// Run after `npm run build`: node tests/expansions/harpooner.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

const results = [];
const check = (name, fn) => {
  fn();
  results.push(`PASS ${name}`);
  console.log(`  ✓ ${name}`);
};

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: [
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const page = await browser.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('pageerror', (err) => pageErrors.push(err.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

const startedAt = Date.now();
let exitCode = 0;
try {
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await page.waitForFunction(
    () => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady,
    null,
    { timeout: 30000 },
  );
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    bp.game.enemies._ensureLiveSectionPressure = () => {};
    if (bp.game.districts) bp.game.districts.setEnabled(false);
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });

  // Clear the ambient field (and deployables) so scenarios are deterministic.
  const clearField = () =>
    page.evaluate(() => {
      const bp = window.__BREAKPOINT__;
      const g = bp.game;
      const es = g.enemies;
      es.spawnTimer = 1e9;
      while (es.pending.length) es._removePending(0, false);
      for (const e of es.enemies) {
        es.group.remove(e.root);
        es._disposeEnemyVisual(e);
      }
      es.enemies.length = 0;
      es.expTargets.length = 0;
      for (const p of es.projectiles) es._disposeProjectile(p);
      es.projectiles.length = 0;
      if (typeof es.clearMines === 'function') es.clearMines();
      if (g.deployables && typeof g.deployables.reset === 'function') g.deployables.reset();
      g.player.health = 100;
      g.player.shield = 0;
      g.player.dead = false;
      g.player.vel.set(0, 0, 0);
      bp.setPlayer(0, 63.2, 0, 0);
      window.__H = null;
    });

  const spawnHarpooner = (x, z, { quick = true } = {}) =>
    page.evaluate(
      ({ x, z, quick }) => {
        const bp = window.__BREAKPOINT__;
        const g = bp.game;
        const es = g.enemies;
        const id = bp.spawnEnemy('harpooner', x, null, z);
        const e = es.enemies.find((en) => en.id === id);
        if (!e) return null;
        const initialCooldown = e.harpoonCooldownT;
        if (quick) e.harpoonCooldownT = 0.05;
        window.__H = e;
        return {
          id,
          initialCooldown,
          hp: e.hp,
          state: e.harpoonState,
          pos: [e.pos.x, e.pos.y, e.pos.z],
        };
      },
      { x, z, quick },
    );

  const waitState = (state, timeout = 4000) =>
    page.waitForFunction(
      (want) => window.__H && window.__H.harpoonState === want,
      state,
      { timeout },
    );

  // -----------------------------------------------------------------------
  // 1. Def / ambient roster gating
  // -----------------------------------------------------------------------
  await clearField();
  const ambient = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const es = bp.game.enemies;
    const id1 = bp.spawnEnemy('harpooner', 0, null, 47.2);
    const id2 = bp.spawnEnemy('harpooner', 0, null, 49.2);
    const e1 = es.enemies.find((e) => e.id === id1);
    const e2 = es.enemies.find((e) => e.id === id2);
    const spec = e1 ? e1.spec : null;

    const orig = es._routeDepth;
    es._routeDepth = () => 0.9;
    let cappedHits = 0;
    try {
      for (let i = 0; i < 300; i++) {
        if (es._pickType() === 'harpooner') cappedHits++;
      }
    } finally {
      es._routeDepth = orig;
    }

    // Sample the roster with the cap free (despawn the two live units first
    // but keep their spec reference) to prove the type is reachable at depth.
    es.group.remove(e1.root);
    es._disposeEnemyVisual(e1);
    es.group.remove(e2.root);
    es._disposeEnemyVisual(e2);
    es.enemies.length = 0;

    es._routeDepth = () => 0.9;
    let reachableHits = 0;
    try {
      for (let i = 0; i < 600; i++) {
        if (es._pickType() === 'harpooner') reachableHits++;
      }
    } finally {
      es._routeDepth = orig;
    }

    return {
      spec: spec
        ? {
            pickMinDepth: spec.pickMinDepth,
            pickWeightEarly: spec.pickWeightEarly,
            pickWeightLate: spec.pickWeightLate,
            maxAlive: spec.maxAlive,
            noShoot: spec.noShoot,
            fireMin: spec.fireMin,
            centerH: spec.centerH,
            harpoonRange: spec.harpoonRange,
            harpoonTelegraph: spec.harpoonTelegraph,
            harpoonRecovery: spec.harpoonRecovery,
            harpoonTetherMax: spec.harpoonTetherMax,
            harpoonCableHp: spec.harpoonCableHp,
            harpoonWeakpointMult: spec.harpoonWeakpointMult,
          }
        : null,
      cappedHits,
      reachableHits,
    };
  });
  check('def ambient fields tuned and reachable/capped in _pickType', () => {
    assert.ok(ambient.spec, 'spec present');
    assert.equal(ambient.spec.pickMinDepth, 0.3);
    assert.ok(ambient.spec.pickWeightEarly > 0);
    assert.ok(ambient.spec.pickWeightLate > 0);
    assert.equal(ambient.spec.maxAlive, 2);
    assert.equal(ambient.spec.noShoot, true);
    assert.equal(ambient.spec.fireMin, 99);
    assert.equal(ambient.spec.centerH, 1.35);
    assert.equal(ambient.spec.harpoonRange, 22);
    assert.equal(ambient.spec.harpoonTelegraph, 0.8);
    assert.equal(ambient.spec.harpoonRecovery, 2.0);
    assert.equal(ambient.spec.harpoonTetherMax, 2.2);
    assert.equal(ambient.spec.harpoonCableHp, 45);
    assert.equal(ambient.spec.harpoonWeakpointMult, 1.6);
    assert.equal(ambient.cappedHits, 0, 'cap of 2 suppresses ambient picks');
    assert.ok(ambient.reachableHits > 0, 'harpooner reachable in ambient roster');
  });

  // -----------------------------------------------------------------------
  // 2. Telegraph -> shot -> valid hit pulls player closer -> releases
  // -----------------------------------------------------------------------
  await clearField();
  const spawnA = await spawnHarpooner(0, 47.2);
  check('forced spawn initializes idle state and modest initial cooldown', () => {
    assert.ok(spawnA, 'spawned');
    assert.equal(spawnA.state, 'idle');
    assert.ok(spawnA.initialCooldown >= 1.0 && spawnA.initialCooldown <= 1.9, `cooldown ${spawnA.initialCooldown}`);
    assert.equal(spawnA.pos[0], 0);
    assert.equal(spawnA.pos[2], 47.2);
  });
  await waitState('telegraph', 3000);
  const teleA = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    return {
      state: e.harpoonState,
      t: e.harpoonTelegraphT,
      tMax: e.harpoonTelegraphMax,
      sightVisible: e.harpoonVis.sightLine.visible,
      sightOpacity: e.harpoonVis.sightMat.opacity,
      aim: [e.harpoonAimX, e.harpoonAimY, e.harpoonAimZ],
      player: [g.player.pos.x, g.player.pos.y, g.player.pos.z],
      hp: g.player.health,
    };
  });
  check('telegraph shows orange sight line toward player chest', () => {
    assert.equal(teleA.state, 'telegraph');
    assert.equal(teleA.tMax, 0.8);
    assert.ok(teleA.sightVisible, 'sight line visible');
    assert.ok(teleA.sightOpacity > 0.2, `sight opacity ${teleA.sightOpacity}`);
    assert.ok(Math.abs(teleA.aim[0] - teleA.player[0]) < 0.5);
    assert.ok(Math.abs(teleA.aim[1] - (teleA.player[1] + 1.0)) < 0.5);
    assert.ok(Math.abs(teleA.aim[2] - teleA.player[2]) < 0.5);
    assert.equal(teleA.hp, 100);
  });
  await waitState('tether', 3000);
  const latchAt = Date.now();
  const latchA = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    const cable = es.expTargets.find((t) => t.kind === 'harpoonerCable');
    return {
      state: e.harpoonState,
      isDep: e.harpoonTetherIsDep,
      dist: Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z),
      hp: g.player.health,
      cable: cable
        ? { alive: cable.alive, hp: cable.hp, radius: cable.radius, isExpTarget: !!cable.isExpTarget }
        : null,
      cableVisible: e.harpoonVis.cableMesh.visible,
      markerVisible: e.harpoonVis.marker.visible,
      sightVisible: e.harpoonVis.sightLine.visible,
    };
  });
  check('shot latches player, applies initial damage, registers cable expTarget', () => {
    assert.equal(latchA.state, 'tether');
    assert.equal(latchA.isDep, false);
    assert.ok(latchA.cable, 'cable expTarget registered');
    assert.equal(latchA.cable.alive, true);
    assert.equal(latchA.cable.hp, 45);
    assert.equal(latchA.cable.radius, 0.55);
    assert.equal(latchA.cable.isExpTarget, true);
    assert.ok(latchA.cableVisible, 'cable mesh visible');
    assert.ok(latchA.markerVisible, 'cable marker visible');
    assert.equal(latchA.sightVisible, false);
    assert.ok(latchA.hp < 100 && latchA.hp >= 92, `initial hit hp ${latchA.hp}`);
    assert.ok(latchA.dist > 10, `latch dist ${latchA.dist}`);
  });
  await page.waitForFunction(() => window.__H.harpoonState !== 'tether', null, { timeout: 4500 });
  const releaseElapsedA = Date.now() - latchAt;
  const relA = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    return {
      state: e.harpoonState,
      dist: Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z),
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      cableAlive: e.harpoonCableTarget ? e.harpoonCableTarget.alive : false,
      cableVisible: e.harpoonVis.cableMesh.visible,
      markerVisible: e.harpoonVis.marker.visible,
      tetherTarget: e.harpoonTetherTarget,
      hp: g.player.health,
    };
  });
  check('valid hit pulls player visibly closer then releases to recovery', () => {
    assert.equal(relA.state, 'recovery');
    assert.ok(relA.dist <= latchA.dist - 2.5, `closer: ${latchA.dist.toFixed(2)} -> ${relA.dist.toFixed(2)}`);
    assert.ok(releaseElapsedA >= 1700 && releaseElapsedA <= 3000, `tether window ${releaseElapsedA}ms`);
    assert.equal(relA.expCables, 0, 'cable expTarget unregistered on release');
    assert.equal(relA.cableAlive, false);
    assert.equal(relA.cableVisible, false);
    assert.equal(relA.markerVisible, false);
    assert.equal(relA.tetherTarget, null);
    assert.ok(relA.hp >= latchA.hp - 0.01, `no extra player damage over tether (${latchA.hp.toFixed(2)} -> ${relA.hp.toFixed(2)})`);
    assert.ok(relA.hp <= 100.01, 'health stays within maximum');
  });

  // -----------------------------------------------------------------------
  // 3. Miss / recovery when target leaves range; dodge alignment miss
  // -----------------------------------------------------------------------
  await clearField();
  await spawnHarpooner(0, 47.2);
  await waitState('telegraph', 3000);
  await page.evaluate(() => window.__BREAKPOINT__.setPlayer(32, 55, 0, 0));
  await page.waitForFunction(() => window.__H.harpoonState !== 'telegraph', null, { timeout: 2000 });
  const missOutOfRange = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    return {
      state: e.harpoonState,
      recoveryT: e.harpoonRecoveryT,
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      tetherTarget: e.harpoonTetherTarget,
      sightVisible: e.harpoonVis.sightLine.visible,
      hp: g.player.health,
    };
  });
  check('target leaving range during telegraph causes miss + recovery (no latch)', () => {
    assert.equal(missOutOfRange.state, 'recovery');
    assert.ok(missOutOfRange.recoveryT > 1.5, `recoveryT ${missOutOfRange.recoveryT}`);
    assert.equal(missOutOfRange.expCables, 0);
    assert.equal(missOutOfRange.tetherTarget, null);
    assert.equal(missOutOfRange.sightVisible, false);
    assert.equal(missOutOfRange.hp, 100);
  });
  await waitState('idle', 3500);
  const recovered = await page.evaluate(() => {
    const e = window.__H;
    return { state: e.harpoonState, cd: e.harpoonCooldownT, rec: e.harpoonRecoveryT };
  });
  check('recovery returns to idle and starts 1.6-2.4s shot cooldown', () => {
    assert.equal(recovered.state, 'idle');
    assert.equal(recovered.rec, 0);
    assert.ok(recovered.cd >= 1.5 && recovered.cd <= 2.5, `idle cooldown ${recovered.cd}`);
  });

  await clearField();
  await spawnHarpooner(0, 47.2);
  await waitState('telegraph', 3000);
  // Strafe out of the locked aim ray while remaining in range/LOS.
  await page.evaluate(() => window.__BREAKPOINT__.setPlayer(4.6, 63.2, 0, 0));
  await page.waitForFunction(() => window.__H.harpoonState !== 'telegraph', null, { timeout: 2000 });
  const dodge = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    return {
      state: e.harpoonState,
      expCables: g.enemies.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      hp: g.player.health,
    };
  });
  check('strafe-dodge out of locked telegraph ray misses', () => {
    assert.equal(dodge.state, 'recovery');
    assert.equal(dodge.expCables, 0);
    assert.equal(dodge.hp, 100);
  });

  // -----------------------------------------------------------------------
  // 4. Shooting the cable expTarget snaps the tether
  // -----------------------------------------------------------------------
  await clearField();
  await spawnHarpooner(0, 47.2);
  await waitState('tether', 5000);
  await page.waitForTimeout(140);
  const cableShot = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    const cable = es.expTargets.find((t) => t.kind === 'harpoonerCable');
    if (!cable) return { found: false };
    const hit = es.hitscanHit(cable.pos.clone(), 0.06);
    const r1 = es.damageEnemy(cable, 10, { x: 0, y: 0, z: -1 }, cable.pos.clone());
    const afterPartial = {
      hp: cable.hp,
      state: e.harpoonState,
      stillRegistered: es.expTargets.includes(cable),
    };
    const r2 = es.damageEnemy(cable, 35, { x: 0, y: 0, z: -1 }, cable.pos.clone());
    return {
      found: true,
      hitscanMatched: hit === cable,
      r1,
      afterPartial,
      r2,
      state: e.harpoonState,
      rec: e.harpoonRecoveryT,
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      cableAlive: cable.alive,
      cableHp: cable.hp,
      cableVisible: e.harpoonVis.cableMesh.visible,
      markerVisible: e.harpoonVis.marker.visible,
      player: [g.player.pos.x, g.player.pos.z],
    };
  });
  check('cable expTarget is hitscan-testable and snaps tether when destroyed', () => {
    assert.equal(cableShot.found, true);
    assert.equal(cableShot.hitscanMatched, true);
    assert.equal(cableShot.r1.hit, true);
    assert.equal(cableShot.r1.killed, false);
    assert.equal(cableShot.afterPartial.hp, 35);
    assert.equal(cableShot.afterPartial.state, 'tether');
    assert.equal(cableShot.afterPartial.stillRegistered, true);
    assert.equal(cableShot.r2.hit, true);
    assert.equal(cableShot.r2.killed, false);
    assert.equal(cableShot.state, 'recovery');
    assert.ok(cableShot.rec > 1.5);
    assert.equal(cableShot.expCables, 0);
    assert.equal(cableShot.cableAlive, false);
    assert.equal(cableShot.cableHp, 0);
    assert.equal(cableShot.cableVisible, false);
    assert.equal(cableShot.markerVisible, false);
  });
  await page.waitForTimeout(300);
  const afterSnap = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    return {
      state: e.harpoonState,
      player: [g.player.pos.x, g.player.pos.z],
    };
  });
  check('player stops being reeled after cable snaps', () => {
    const dx = afterSnap.player[0] - cableShot.player[0];
    const dz = afterSnap.player[1] - cableShot.player[1];
    const moved = Math.hypot(dx, dz);
    assert.ok(moved < 1.0, `drift after snap ${moved.toFixed(2)}m`);
  });

  // -----------------------------------------------------------------------
  // 5. Deployable latch: decoy is dragged toward Harpooner and damaged on contact
  // -----------------------------------------------------------------------
  await clearField();
  const depSetup = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setPlayer(0, 63.2, 0, 0);
    bp.giveSupport('decoy', 2);
    bp.selectSupport('decoy');
    const ok = bp.deploySupport();
    const d = g.deployables.list.find((x) => x.kind === 'decoy' && x.alive);
    return {
      ok,
      decoy: d ? { hp: d.hp, pos: [d.pos.x, d.pos.y, d.pos.z], ttl: d.ttl } : null,
    };
  });
  check('decoy deployable placed ahead of player for aggro test', () => {
    assert.equal(depSetup.ok, true);
    assert.ok(depSetup.decoy, 'decoy entity exists');
    assert.ok(depSetup.decoy.hp > 0);
    assert.ok(depSetup.decoy.pos[2] < 60 && depSetup.decoy.pos[2] > 50, `decoy z ${depSetup.decoy.pos[2]}`);
  });
  await spawnHarpooner(0, 44.0);
  await waitState('telegraph', 3000);
  const depTele = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    const d = g.deployables.list[0];
    return {
      isDep: e.harpoonTargetIsDep,
      aim: [e.harpoonAimX, e.harpoonAimY, e.harpoonAimZ],
      decoyPos: d ? [d.pos.x, d.pos.y, d.pos.z] : null,
      aggroTarget: e.aggroTarget ? e.aggroTarget.kind : null,
    };
  });
  check('deployable aggro resolves and telegraph aims at decoy', () => {
    assert.equal(depTele.isDep, true);
    assert.equal(depTele.aggroTarget, 'decoy');
    assert.ok(depTele.decoyPos);
    assert.ok(Math.abs(depTele.aim[0] - depTele.decoyPos[0]) < 0.3);
    assert.ok(Math.abs(depTele.aim[1] - depTele.decoyPos[1]) < 0.3);
    assert.ok(Math.abs(depTele.aim[2] - depTele.decoyPos[2]) < 0.3);
  });
  await waitState('tether', 3000);
  const depLatch = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    const d = g.deployables.list[0];
    return {
      isDep: e.harpoonTetherIsDep,
      dist: d ? Math.hypot(d.pos.x - e.pos.x, d.pos.z - e.pos.z) : null,
      hp: d ? d.hp : null,
      z: d ? d.pos.z : null,
    };
  });
  await page.waitForFunction(() => window.__H.harpoonState !== 'tether', null, { timeout: 4000 });
  const depAfter = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const e = window.__H;
    const d = g.deployables.list[0];
    return {
      state: e.harpoonState,
      dist: d ? Math.hypot(d.pos.x - e.pos.x, d.pos.z - e.pos.z) : null,
      hp: d ? d.hp : null,
      alive: d ? d.alive : false,
      pos: d ? [d.pos.x, d.pos.y, d.pos.z] : null,
      rootPos: d && d.root ? [d.root.position.x, d.root.position.z] : null,
      expCables: g.enemies.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      harnessTether: e.harpoonTetherTarget,
    };
  });
  check('deployable latches, drags toward Harpooner, takes contact damage and releases', () => {
    assert.equal(depLatch.isDep, true);
    assert.ok(depLatch.dist > 6);
    assert.equal(depAfter.state, 'recovery');
    assert.equal(depAfter.alive, true);
    assert.ok(depAfter.dist <= depLatch.dist - 2.5, `dragged ${depLatch.dist.toFixed(2)} -> ${depAfter.dist.toFixed(2)}`);
    assert.ok(depAfter.hp <= depLatch.hp - 29, `contact damage ${depLatch.hp} -> ${depAfter.hp}`);
    assert.ok(depAfter.pos[2] < depLatch.z, 'decoy moved toward Harpooner');
    assert.ok(Math.abs(depAfter.rootPos[0] - depAfter.pos[0]) < 0.01, 'decoy root x synced');
    assert.ok(Math.abs(depAfter.rootPos[1] - depAfter.pos[2]) < 0.01, 'decoy root z synced');
    assert.equal(depAfter.expCables, 0);
    assert.equal(depAfter.harnessTether, null);
  });

  // -----------------------------------------------------------------------
  // 6. Winch weak-point multiplier
  // -----------------------------------------------------------------------
  await clearField();
  await spawnHarpooner(0, 47.2, { quick: false });
  const weak = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    e.harpoonCooldownT = 9999;
    const hp0 = e.hp;
    const r1 = es.damageEnemy(e, 20, null, e.pos.clone());
    const hp1 = e.hp;
    const winch = e.harpoonWinchPos.clone();
    const r2 = es.damageEnemy(e, 20, null, winch);
    const hp2 = e.hp;
    return {
      hp0,
      hp1,
      hp2,
      dropCenter: hp0 - hp1,
      dropWinch: hp1 - hp2,
      r1,
      r2,
      winchDistFromCenter: winch.distanceTo(e.pos),
      winch: [winch.x, winch.y, winch.z],
      center: [e.pos.x, e.pos.y, e.pos.z],
    };
  });
  check('modifyDamage grants ~1.6x only at winch weak point', () => {
    assert.equal(weak.r1.hit, true);
    assert.equal(weak.r2.hit, true);
    assert.ok(Math.abs(weak.dropCenter - 20) < 0.01, `center drop ${weak.dropCenter}`);
    assert.ok(Math.abs(weak.dropWinch - 32) < 0.01, `winch drop ${weak.dropWinch}`);
    assert.ok(Math.abs(weak.dropWinch / weak.dropCenter - 1.6) < 0.01);
    assert.ok(weak.winchDistFromCenter > 0.6, `winch offset ${weak.winchDistFromCenter}`);
  });

  // -----------------------------------------------------------------------
  // 7. Death releases tether and cleans expTargets / cable visuals
  // -----------------------------------------------------------------------
  await clearField();
  const spawnF = await spawnHarpooner(0, 47.2);
  await waitState('tether', 5000);
  await page.waitForTimeout(120);
  const deathInfo = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = window.__H;
    const id = e.id;
    const cableBefore = es.expTargets.filter((t) => t.kind === 'harpoonerCable').length;
    const playerBefore = [g.player.pos.x, g.player.pos.z];
    const kill = es.damageEnemy(e, 99999, null, e.pos.clone());
    return {
      id,
      cableBefore,
      kill,
      alive: e.alive,
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      tetherTarget: e.harpoonTetherTarget,
      cableAlive: e.harpoonCableTarget ? e.harpoonCableTarget.alive : false,
      sightVisible: e.harpoonVis ? e.harpoonVis.sightLine.visible : null,
      cableVisible: e.harpoonVis ? e.harpoonVis.cableMesh.visible : null,
      markerVisible: e.harpoonVis ? e.harpoonVis.marker.visible : null,
      playerBefore,
    };
  });
  await page.waitForTimeout(280);
  const deathAfter = await page.evaluate((id) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    return {
      stillInList: es.enemies.some((e) => e.id === id && e.alive),
      cableGroupPresent: es.group.children.some((c) => c.name === `harpooner-cable-${id}`),
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
      player: [g.player.pos.x, g.player.pos.z],
    };
  }, deathInfo.id);
  check('death while tethered releases tether and removes expTarget + cable group', () => {
    assert.equal(deathInfo.cableBefore, 1);
    assert.equal(deathInfo.kill.killed, true);
    assert.equal(deathInfo.alive, false);
    assert.equal(deathInfo.expCables, 0);
    assert.equal(deathInfo.tetherTarget, null);
    assert.equal(deathInfo.cableAlive, false);
    assert.equal(deathInfo.sightVisible, false);
    assert.equal(deathInfo.cableVisible, false);
    assert.equal(deathInfo.markerVisible, false);
    assert.equal(deathAfter.stillInList, false);
    assert.equal(deathAfter.cableGroupPresent, false, 'cable group cleaned in onRemove');
    assert.equal(deathAfter.expCables, 0);
    const moved = Math.hypot(
      deathAfter.player[0] - deathInfo.playerBefore[0],
      deathAfter.player[1] - deathInfo.playerBefore[1],
    );
    assert.ok(moved < 1.2, `no continued pull after death (${moved.toFixed(2)}m)`);
  });

  // -----------------------------------------------------------------------
  // 8. Reset cleans tether, expTargets, and cable visuals
  // -----------------------------------------------------------------------
  await clearField();
  await spawnHarpooner(0, 47.2);
  await waitState('tether', 5000);
  await page.waitForTimeout(120);
  const beforeReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    return {
      cableGroups: es.group.children.filter((c) => c.name && c.name.startsWith('harpooner-cable-')).length,
      expCables: es.expTargets.filter((t) => t.kind === 'harpoonerCable').length,
    };
  });
  await page.evaluate(() => {
    window.__H = null;
    window.__BREAKPOINT__.start();
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  const afterReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    return {
      state: bp.state().state,
      cableGroups: es.group.children.filter((c) => c.name && c.name.startsWith('harpooner-cable-')).length,
      expTargets: es.expTargets.length,
      harpooners: es.enemies.filter((e) => e.typeId === 'harpooner').length,
    };
  });
  check('reset cleans tether cable groups and expTargets', () => {
    assert.equal(beforeReset.cableGroups, 1);
    assert.equal(beforeReset.expCables, 1);
    assert.equal(afterReset.state, 'playing');
    assert.equal(afterReset.cableGroups, 0);
    assert.equal(afterReset.expTargets, 0);
    assert.equal(afterReset.harpooners, 0);
  });

  // -----------------------------------------------------------------------
  // Console / page errors
  // -----------------------------------------------------------------------
  check('zero console/page errors', () => {
    assert.deepEqual(pageErrors, [], `pageerrors: ${pageErrors.join(' | ')}`);
    assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join(' | ')}`);
  });

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\nHARPOONER expansion tests passed (${results.length} checks, ${elapsed}s)`);
} catch (err) {
  exitCode = 1;
  console.error('\nHARPOONER expansion tests FAILED');
  console.error(err && err.stack ? err.stack : err);
  if (pageErrors.length) console.error('pageerrors:', pageErrors);
  if (consoleErrors.length) console.error('console errors:', consoleErrors);
} finally {
  await browser.close();
}
process.exit(exitCode);
