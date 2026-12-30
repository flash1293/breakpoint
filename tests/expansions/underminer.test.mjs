// UNDEMINER expansion enemy verification (Playwright against built index.html).
// Covers forced spawn/mesh, ambient roster gating + cap, burrow -> warning ring
// -> eruption -> surfaced loop, weak-point multiplier, melee, canal/loaded
// terrain guards, normal _killEnemy accounting, and reset/restart cleanup.
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

const consoleErrors = [];
const pageErrors = [];
let passed = 0;
function pass(name, detail = '') {
  passed++;
  console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (err) => pageErrors.push(err.message));

const startedAt = Date.now();
try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, { timeout: 15000 });

  // Boot into a clean medium-difficulty run with ambient spawns paused so the
  // measurements below are isolated to the UNDERMINER.
  const boot = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    const g = bp.game;
    g.enemies._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    g.enemies.spawnTimer = 99999;
    for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
    bp.setPlayer(0, 60, 0, 0);
    window.__t = { hurt: [], explode: [], killed: [], area: [] };
    const origHurt = g.hurtPlayer.bind(g);
    g.hurtPlayer = (...args) => {
      window.__t.hurt.push(+args[0].toFixed(3));
      return origHurt(...args);
    };
    const origExplode = g.enemyExplode.bind(g);
    g.enemyExplode = (pos, opts = {}) => {
      window.__t.explode.push({
        x: +pos.x.toFixed(2),
        y: +pos.y.toFixed(2),
        z: +pos.z.toFixed(2),
        radius: opts.radius ?? null,
        blockDamage: opts.blockDamage ?? null,
        playerDamage: opts.playerDamage ?? null,
        death: !!opts.death,
        color: opts.color ?? null,
      });
      return origExplode(pos, opts);
    };
    const origKilled = g.onEnemyKilled.bind(g);
    g.onEnemyKilled = (enemy) => {
      window.__t.killed.push(enemy.typeId);
      return origKilled(enemy);
    };
    return {
      sceneChildren: g.scene.children.length,
      groupChildren: g.enemies.group.children.length,
      difficulty: g.difficulty,
    };
  });
  assert.equal(boot.difficulty, 'medium', 'medium difficulty should be active');

  // 1. Def gating + ambient roster reachability / maxAlive cap.
  const ambient = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const origDepth = en._routeDepth.bind(en);
    en._routeDepth = () => 0;
    let atShallow = 0;
    for (let i = 0; i < 500; i++) if (en._pickType() === 'underminer') atShallow++;
    en._routeDepth = () => 0.5;
    let atMid = 0;
    for (let i = 0; i < 800; i++) if (en._pickType() === 'underminer') atMid++;
    en._routeDepth = origDepth;
    return { atShallow, atMid };
  });
  assert.equal(ambient.atShallow, 0, 'underminer must be gated out before pickMinDepth');
  assert.ok(ambient.atMid > 0, 'underminer must be reachable in the ambient roster at mid depth');
  pass('ambient roster gating/reachability', `shallow=${ambient.atShallow} mid=${ambient.atMid}/800`);

  // 2. Forced spawn builds mesh/fields, starts burrowed with only the wake.
  const id1 = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const id = bp.spawnEnemy('underminer', 0, null, 50);
    const e = g.enemies.enemies.find((x) => x.id === id);
    // swap a second one in to test the alive cap before the main cycle runs
    const id2 = bp.spawnEnemy('underminer', 40, null, 30);
    const e2 = g.enemies.enemies.find((x) => x.id === id2);
    const en = g.enemies;
    const origDepth = en._routeDepth.bind(en);
    en._routeDepth = () => 0.5;
    let capped = 0;
    for (let i = 0; i < 600; i++) if (en._pickType() === 'underminer') capped++;
    en._routeDepth = origDepth;
    en._despawnEnemy(e2);
    window.__e1id = id;
    window.__capSample = { capped, spec: { ...e.spec }, mesh: {} };
    const vis = e.visual;
    let boxes = 0;
    let meshes = 0;
    e.root.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        if (o.geometry === g.enemies.unitBox || o.geometry === g.enemies.cylGeo) boxes++;
      }
    });
    return {
      id,
      spec: { ...e.spec },
      mesh: {
        boxes,
        meshes,
        hasRoot: !!e.root,
        rootName: e.root && e.root.name,
        tilt: !!vis.tilt,
        drill: !!vis.drill,
        wake: !!vis.wake,
        warningRing: !!vis.warningRing,
        legs: e.legs ? e.legs.length : 0,
        accentMat: !!e.accentMat,
        eyeMat: !!e.eyeMat,
        eyeGlow: !!e.eyeGlow,
        engineGlow: !!e.engineGlow,
      },
      state: e.underState,
      tiltVisible: vis.tilt.visible,
      wakeVisible: vis.wake.visible,
      ringVisible: vis.warningRing.visible,
      weak: { x: e.underWeakPos.x, y: e.underWeakPos.y, z: e.underWeakPos.z },
      pos: [e.pos.x, e.pos.y, e.pos.z],
      buriedWeakMult: e.expPlugin.modifyDamage(g.enemies, e, 100, e.underWeakPos, null, false),
      capped: window.__capSample.capped,
    };
  });
  assert.equal(id1.id > 0, true);
  assert.equal(id1.spec.id, 'underminer');
  assert.equal(id1.spec.maxAlive, 2);
  assert.equal(id1.spec.pickMinDepth, 0.28);
  assert.ok(id1.spec.pickWeightEarly > 0 && id1.spec.pickWeightLate > 0, 'ambient weights must be positive');
  assert.equal(id1.capped, 0, 'ambient pick must respect maxAlive=2 while two are alive');
  assert.equal(id1.state, 'burrow');
  assert.equal(id1.tiltVisible, false, 'body hidden while burrowed');
  assert.equal(id1.wakeVisible, true, 'ground wake visible while burrowed');
  assert.equal(id1.ringVisible, false, 'warning ring hidden while burrowed');
  assert.ok(id1.mesh.boxes <= 45, `mesh budget exceeded: ${id1.mesh.boxes} boxes/cyls`);
  assert.ok(id1.mesh.meshes <= 55, `total mesh budget exceeded: ${id1.mesh.meshes}`);
  assert.ok(id1.mesh.hasRoot && id1.mesh.rootName === 'underminer');
  assert.ok(id1.mesh.tilt && id1.mesh.drill && id1.mesh.wake && id1.mesh.warningRing);
  assert.equal(id1.mesh.legs, 6, 'six crab legs expected');
  assert.ok(id1.mesh.accentMat && id1.mesh.eyeMat && id1.mesh.eyeGlow && id1.mesh.engineGlow);
  assert.equal(id1.buriedWeakMult, 1, 'weak-point multiplier must be 1.0 while burrowed');
  pass('forced spawn mesh/fields', `${id1.mesh.boxes} boxes/cyls, ${id1.mesh.meshes} meshes, 6 legs, weak point at (${id1.weak.x.toFixed(2)}, ${id1.weak.y.toFixed(2)}, ${id1.weak.z.toFixed(2)})`);

  // 2b. Max travel forces a warning even when the target is still far away.
  const farId = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const id = bp.spawnEnemy('underminer', 40, null, 20);
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.underTravel = (e.spec.maxTravel ?? 18) - 0.01;
    return id;
  });
  await page.waitForTimeout(140);
  const farState = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const res = {
      state: e.underState,
      ring: !!(e.visual && e.visual.warningRing && e.visual.warningRing.visible),
      ringOpacity: e.visual && e.visual.warningRingMat ? e.visual.warningRingMat.opacity : 0,
      dist: Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z),
      valid: g.world.groundHeightAt(e.pos.x, e.pos.z) >= -0.15 && g.world.isLoadedAt(e.pos.x, e.pos.z),
      travel: e.underTravel,
    };
    g.enemies._despawnEnemy(e);
    return res;
  }, farId);
  assert.equal(farState.state, 'warning', 'max travel must force warning state while target is still far');
  assert.ok(farState.dist > 5, `max-travel warning occurred while far (dist=${farState.dist.toFixed(1)})`);
  assert.equal(farState.ring, true, 'max-travel warning ring visible');
  assert.ok(farState.ringOpacity > 0.2, 'max-travel warning ring opacity visible');
  assert.equal(farState.valid, true, 'max-travel warning stays on valid dry ground');
  pass('max-travel forced warning', `dist=${farState.dist.toFixed(1)}m travel=${farState.travel.toFixed(1)}m`);

  // 3. Burrow -> warning ring -> eruption -> surfaced loop (two cycles).
  let sawWarning = false;
  let sawSurfaced = false;
  let sawReburrow = false;
  let sawSecondWarning = false;
  let sawSecondSurfaced = false;
  let warnStartGameT = null;
  let warnEndGameT = null;
  let firstWarnGameT = null;
  let firstSurfGameT = null;
  let weakCheck = null;
  let meleeCheck = null;
  let firstEruptExplode = null;
  let secondEruptExplode = null;
  let samples = 0;
  let minZ = Infinity;
  const mainStart = Date.now();
  while (Date.now() - mainStart < 14000) {
    const s = await page.evaluate(() => {
      const g = window.__BREAKPOINT__.game;
      const e = g.enemies.enemies.find((x) => x.id === window.__e1id);
      if (!e) return { gone: true };
      return {
        t: g.enemies.time,
        st: e.underState,
        stateT: e.underStateT || 0,
        warnDur: e.underWarnDur,
        surfDur: e.underSurfDur,
        lockT: e.underLockT || 0,
        pos: [e.pos.x, e.pos.y, e.pos.z],
        tiltVisible: !!(e.visual && e.visual.tilt && e.visual.tilt.visible),
        wakeVisible: !!(e.visual && e.visual.wake && e.visual.wake.visible),
        ringVisible: !!(e.visual && e.visual.warningRing && e.visual.warningRing.visible),
        ringOpacity: e.visual && e.visual.warningRingMat ? e.visual.warningRingMat.opacity : 0,
        airborneOk:
          g.world.groundHeightAt(e.pos.x, e.pos.z) >= -0.15 &&
          g.world.isLoadedAt(e.pos.x, e.pos.z) &&
          Math.abs(e.pos.x) <= 63,
        erupt: e.underEruptions || 0,
        blastDone: !!e.underBlastDone,
        melee: e.underMeleeCount || 0,
        hp: e.hp,
        alive: e.alive,
        px: g.player.pos.x,
        pz: g.player.pos.z,
        ph: g.player.health,
        hurts: window.__t.hurt.slice(),
        explodes: window.__t.explode.length,
        lastExplode: window.__t.explode[window.__t.explode.length - 1] || null,
      };
    });
    if (s.gone) throw new Error('underminer disappeared before loop test completed');
    samples++;
    assert.ok(s.alive, 'underminer should still be alive during loop checks');
    assert.ok(s.airborneOk, `underminer on invalid terrain at (${s.pos[0].toFixed(2)}, ${s.pos[2].toFixed(2)})`);
    if (s.st === 'burrow') {
      assert.equal(s.tiltVisible, false, 'burrow: tilt should be hidden');
      assert.equal(s.wakeVisible, true, 'burrow: wake should be visible');
      assert.equal(s.ringVisible, false, 'burrow: warning ring should be hidden');
      minZ = Math.min(minZ, s.pos[2]);
      if (sawSurfaced && !sawReburrow) {
        sawReburrow = true;
        meleeCheck = await page.evaluate(() => {
          const g = window.__BREAKPOINT__.game;
          const e = g.enemies.enemies.find((x) => x.id === window.__e1id);
          return {
            melee: e.underMeleeCount || 0,
            hurts: window.__t.hurt.slice(),
            explodeCount: window.__t.explode.length,
          };
        });
        assert.ok(meleeCheck.melee >= 1, 'drill swipe should have hit a nearby target while surfaced');
        assert.ok(
          meleeCheck.hurts.some((a) => Math.abs(a - 10) < 0.01),
          `melee swipe must call hurtPlayer(10) (hurts=${meleeCheck.hurts.join(',')})`,
        );
        pass('surfacing/burrow loop + melee', `melee hits=${meleeCheck.melee}, hurt calls=[${meleeCheck.hurts.join(', ')}]`);
      }
    } else if (s.st === 'warning') {
      assert.equal(s.ringVisible, true, 'warning: orange ring must be visible');
      assert.ok(s.ringOpacity > 0.2, `warning: ring opacity should pulse visibly (${s.ringOpacity})`);
      assert.equal(s.tiltVisible, false, 'warning: body stays underground');
      assert.equal(s.wakeVisible, false, 'warning: wake hidden during warning');
      assert.equal(s.blastDone, false, 'warning: blast must not have fired yet');
      if (!sawWarning) {
        sawWarning = true;
        firstWarnGameT = s.t - s.stateT;
        warnStartGameT = firstWarnGameT;
        // stand inside the telegraphed blast radius so eruption + melee hit
        await page.evaluate(() => {
          const g = window.__BREAKPOINT__.game;
          const e = g.enemies.enemies.find((x) => x.id === window.__e1id);
          window.__BREAKPOINT__.setPlayer(e.pos.x + 1.4, e.pos.z, 0, 0);
        });
      } else {
        sawSecondWarning = true;
      }
    } else if (s.st === 'surfaced') {
      assert.equal(s.tiltVisible, true, 'surfaced: body should be visible');
      assert.equal(s.wakeVisible, false, 'surfaced: wake hidden');
      assert.equal(s.ringVisible, false, 'surfaced: warning ring hidden');
      assert.equal(s.blastDone, true, 'surfaced: eruption blast must have resolved');
      if (!sawSurfaced) {
        sawSurfaced = true;
        firstSurfGameT = s.t - s.stateT;
        warnEndGameT = firstSurfGameT;
        assert.ok(Math.abs(s.warnDur - 1.05) < 0.06, `warning duration ${s.warnDur} must be ~1.05s`);
        assert.ok(s.erupt === 1, 'first eruption count should be 1');
        assert.ok(Math.abs(s.surfDur - 2.6) < 0.06, `surface duration ${s.surfDur} must be ~2.6s`);
        firstEruptExplode = s.lastExplode;
        weakCheck = await page.evaluate(() => {
          const g = window.__BREAKPOINT__.game;
          const e = g.enemies.enemies.find((x) => x.id === window.__e1id);
          const w = e.underWeakPos;
          const yaw = e.yaw || 0;
          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const fwdDot = (w.x - e.pos.x) * fwdX + (w.z - e.pos.z) * fwdZ;
          const weakMult = e.expPlugin.modifyDamage(g.enemies, e, 100, w, null, false);
          const rear = { x: e.pos.x - fwdX * 0.9, y: e.pos.y, z: e.pos.z - fwdZ * 0.9 };
          const armorMult = e.expPlugin.modifyDamage(g.enemies, e, 100, rear, null, false);
          const hp0 = e.hp;
          g.enemies.damageEnemy(e, 20, null, { x: w.x, y: w.y, z: w.z });
          const weakLoss = hp0 - e.hp;
          const hp1 = e.hp;
          g.enemies.damageEnemy(e, 20, null, rear);
          const armorLoss = hp1 - e.hp;
          return {
            weakMult,
            armorMult,
            weakLoss,
            armorLoss,
            fwdDot,
            weakY: w.y,
            groundY: g.world.groundHeightAt(e.pos.x, e.pos.z),
            hpAfter: e.hp,
          };
        });
        assert.ok(Math.abs(weakCheck.weakMult - 1.55) < 0.03, `weak-point multiplier ~1.55 (got ${weakCheck.weakMult})`);
        assert.ok(Math.abs(weakCheck.armorMult - 1.0) < 0.01, `armor multiplier 1.0 (got ${weakCheck.armorMult})`);
        assert.ok(Math.abs(weakCheck.weakLoss - 31) < 0.4, `weak hit should deal ~31 damage (got ${weakCheck.weakLoss})`);
        assert.ok(Math.abs(weakCheck.armorLoss - 20) < 0.4, `armor hit should deal 20 damage (got ${weakCheck.armorLoss})`);
        assert.ok(weakCheck.fwdDot > 0.5, `weak point must sit on the drill front (${weakCheck.fwdDot})`);
        assert.ok(weakCheck.weakY > weakCheck.groundY && weakCheck.weakY < weakCheck.groundY + 0.8, 'weak point near low drill height');
        pass('weak-point modifyDamage/damageEnemy', `mult=${weakCheck.weakMult}/armor=${weakCheck.armorMult}, loss=${weakCheck.weakLoss}/${weakCheck.armorLoss}`);
      } else if (s.erupt >= 2 && !sawSecondSurfaced) {
        sawSecondSurfaced = true;
        secondEruptExplode = s.lastExplode;
      }
    }
    if (s.erupt >= 2 && sawSecondSurfaced) {
      break;
    }
    await page.waitForTimeout(50);
  }
  assert.ok(sawWarning && sawSurfaced, 'burrow->warning->surfaced cycle must complete');
  assert.ok(sawReburrow && sawSecondWarning && sawSecondSurfaced, 'second burrow/warning/eruption loop must complete');
  assert.ok(firstWarnGameT !== null && firstSurfGameT !== null, 'warning timing recorded');
  const warnElapsed = firstSurfGameT - firstWarnGameT;
  assert.ok(warnElapsed >= 0.9 && warnElapsed <= 1.25, `warning telegraph lasted ~1.05s (got ${warnElapsed.toFixed(2)}s)`);
  assert.ok(firstEruptExplode && firstEruptExplode.death === false, 'eruption must be a non-death blast');
  assert.ok(Math.abs(firstEruptExplode.radius - 2.8) < 0.01, `eruption radius 2.8 (got ${firstEruptExplode.radius})`);
  assert.ok(Math.abs(firstEruptExplode.blockDamage - 65) < 0.01, `eruption blockDamage 65 (got ${firstEruptExplode.blockDamage})`);
  assert.ok(Math.abs(firstEruptExplode.playerDamage - 8) < 0.01, `eruption playerDamage 8 (got ${firstEruptExplode.playerDamage})`);
  const specColor = id1.spec.color;
  assert.equal(firstEruptExplode.color, specColor, 'eruption uses spec color');
  assert.ok(secondEruptExplode && secondEruptExplode.death === false, 'second eruption also fires non-death blast');
  assert.ok(firstEruptExplode && meleeCheck, 'first eruption and melee recorded');
  const firstHurts = await page.evaluate(() => window.__t.hurt.slice());
  assert.ok(firstHurts.some((a) => a > 0 && a < 8), `eruption must deal falloff player damage via hurtPlayer (hurts=${firstHurts.join(',')})`);
  pass('burrow -> warning ring -> eruption -> surfaced loop', `warning=${warnElapsed.toFixed(2)}s, samples=${samples}, blasts=${await page.evaluate(() => window.__t.explode.length)}`);

  // 4. Kill via normal _killEnemy: area kills + onEnemyKilled + visual cleanup.
  const beforeKill = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === window.__e1id);
    const area = g.enemies.areaAtZ(e.pos.z);
    window.__oldVisual = e.visual;
    window.__oldRoot = e.root;
    window.__oldMat = e.visual.warningRingMat;
    window.__oldWakeMat = e.visual.wakeMat;
    const snap = {
      kills: g.kills || 0,
      score: g.score || 0,
      enemyScore: e.score,
      areaKills: area.kills,
      areaCleared: area.cleared,
      killedCalls: window.__t.killed.length,
      aliveBefore: e.alive,
    };
    g.enemies._killEnemy(e, true);
    const areaAfter = g.enemies.areaAtZ(e.pos.z);
    return {
      ...snap,
      aliveAfter: e.alive,
      killsAfter: g.kills || 0,
      scoreAfter: g.score || 0,
      areaKillsAfter: areaAfter.kills,
      killedCallsAfter: window.__t.killed.length,
      lastKilled: window.__t.killed[window.__t.killed.length - 1],
      underState: e.underState,
      ringVisible: e.visual && e.visual.warningRing ? e.visual.warningRing.visible : false,
      wakeVisible: e.visual && e.visual.wake ? e.visual.wake.visible : false,
      tiltVisible: e.visual && e.visual.tilt ? e.visual.tilt.visible : false,
      ringMatNull: e.visual ? e.visual.warningRingMat === null : true,
      wakeMatNull: e.visual ? e.visual.wakeMat === null : true,
    };
  });
  assert.equal(beforeKill.aliveBefore, true);
  assert.equal(beforeKill.aliveAfter, false, '_killEnemy marks enemy dead');
  assert.equal(beforeKill.killsAfter, beforeKill.kills + 1, 'game.kills increments');
  assert.equal(beforeKill.scoreAfter, beforeKill.score + beforeKill.enemyScore, 'score increases by enemy score');
  assert.equal(beforeKill.killedCallsAfter, beforeKill.killedCalls + 1, 'game.onEnemyKilled called');
  assert.equal(beforeKill.lastKilled, 'underminer');
  assert.equal(beforeKill.areaCleared, false);
  assert.equal(beforeKill.areaKillsAfter, beforeKill.areaKills + 1, 'sector kills increment by one');
  assert.equal(beforeKill.ringVisible, false, 'warning ring hidden on death');
  assert.equal(beforeKill.wakeVisible, false, 'wake hidden on death');
  assert.equal(beforeKill.tiltVisible, false, 'body hidden on death');
  assert.equal(beforeKill.ringMatNull, true, 'owned ring material disposed on death');
  assert.equal(beforeKill.wakeMatNull, true, 'owned wake material disposed on death');
  await page.waitForTimeout(120);
  const afterCompact = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const still = g.enemies.enemies.some((x) => x.id === window.__e1id);
    const rootInGroup = g.enemies.group.children.includes(window.__oldRoot);
    const oldRootParent = window.__oldRoot ? window.__oldRoot.parent : 'missing';
    return {
      still,
      rootInGroup,
      oldRootParentNull: oldRootParent === null,
      namedInGroup: g.enemies.group.children.filter((c) => c.name === 'underminer').length,
      oldMatNow: window.__oldVisual.warningRingMat,
    };
  });
  assert.equal(afterCompact.still, false, 'dead enemy compacted out of enemies list');
  assert.equal(afterCompact.rootInGroup, false);
  assert.equal(afterCompact.oldRootParentNull, true, 'dead root detached from scene graph');
  assert.equal(afterCompact.namedInGroup, 0, 'no underminer roots left in enemy group');
  pass('normal _killEnemy accounting + cleanup', `areaKills ${beforeKill.areaKills}->${beforeKill.areaKillsAfter}, kills ${beforeKill.kills}->${beforeKill.killsAfter}, score +${beforeKill.enemyScore}`);

  // 5. Ground/canal guards: bank enemy never enters water; forced water spawn never erupts.
  const guardIds = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setPlayer(10, 1.0, 0, 0);
    const bankId = bp.spawnEnemy('underminer', 10, null, 13.5);
    const waterId = bp.spawnEnemy('underminer', 10, null, 7.0);
    window.__t.hurt.length = 0;
    window.__t.explode.length = 0;
    return { bankId, waterId };
  });
  let bankMoved = false;
  let bankStartZ = null;
  let bankEndZ = null;
  let waterSamples = 0;
  const guardStart = Date.now();
  while (Date.now() - guardStart < 1500) {
    await page.waitForTimeout(60);
    const s = await page.evaluate(({ bankId, waterId }) => {
      const g = window.__BREAKPOINT__.game;
      const bank = g.enemies.enemies.find((x) => x.id === bankId);
      const water = g.enemies.enemies.find((x) => x.id === waterId);
      const pick = (e) =>
        e
          ? {
              pos: [e.pos.x, e.pos.y, e.pos.z],
              st: e.underState,
              erupt: e.underEruptions || 0,
              ring: !!(e.visual && e.visual.warningRing && e.visual.warningRing.visible),
              gy: g.world.groundHeightAt(e.pos.x, e.pos.z),
              loaded: g.world.isLoadedAt(e.pos.x, e.pos.z),
            }
          : null;
      return {
        bank: pick(bank),
        water: pick(water),
        hurts: window.__t.hurt.length,
        explodes: window.__t.explode.length,
      };
    }, guardIds);
    assert.ok(s.bank && s.water, 'guard enemies must remain alive');
    assert.ok(s.bank.gy >= -0.15, `bank undermine entered canal/water at z=${s.bank.pos[2].toFixed(2)}`);
    assert.ok(s.bank.loaded, 'bank undermine left loaded range');
    assert.ok(Math.abs(s.bank.pos[0]) <= 63, 'bank undermine left corridor');
    assert.ok(s.bank.pos[2] > 10.79, `bank undermine crossed canal edge (z=${s.bank.pos[2].toFixed(2)})`);
    assert.equal(s.bank.st, 'burrow', 'bank undermine should stay burrowed while blocked by canal');
    assert.equal(s.bank.erupt, 0, 'bank undermine must not erupt from canal bank');
    assert.equal(s.bank.ring, false, 'bank undermine warning ring hidden');
    assert.equal(s.water.st, 'burrow', 'forced water spawn stays burrowed');
    assert.equal(s.water.erupt, 0, 'forced water spawn must never erupt');
    assert.equal(s.water.ring, false, 'forced water spawn warning ring hidden');
    assert.ok(s.water.gy < -0.15, 'forced water spawn remains on canal terrain');
    assert.equal(s.hurts, 0, 'guard enemies must not damage the player');
    assert.equal(s.explodes, 0, 'guard enemies must not blast');
    waterSamples++;
    if (bankStartZ === null) bankStartZ = s.bank.pos[2];
    bankEndZ = s.bank.pos[2];
  }
  bankMoved = bankStartZ !== null && bankEndZ < bankStartZ - 0.8;
  assert.ok(bankMoved, `bank undermine should burrow toward target until canal edge (${bankStartZ?.toFixed(2)} -> ${bankEndZ?.toFixed(2)})`);
  pass('ground/canal guard', `bank z ${bankStartZ.toFixed(2)}->${bankEndZ.toFixed(2)} stopped at edge; water spawn never erupted over ${waterSamples} samples`);

  // 6. Reset/restart cleanup: spawn a warning-state underminer alongside the
  //    guard pair, then restart and verify zero leaked visuals/materials.
  const preReset = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    // move to open street and trigger warning immediately (3 m away)
    bp.setPlayer(0, 60, 0, 0);
    const idWarn = bp.spawnEnemy('underminer', 0, null, 57);
    const old = g.enemies.enemies
      .filter((x) => x.typeId === 'underminer')
      .map((x) => ({
        id: x.id,
        root: x.root,
        visual: x.visual,
        ringMat: x.visual.warningRingMat,
        wakeMat: x.visual.wakeMat,
      }));
    window.__preReset = old;
    return { count: old.length, idWarn };
  });
  await page.waitForTimeout(160);
  const preResetState = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === window.__preReset[window.__preReset.length - 1].id);
    return {
      state: e ? e.underState : null,
      ringVisible: !!(e && e.visual && e.visual.warningRing && e.visual.warningRing.visible),
      namedInGroup: g.enemies.group.children.filter((c) => c.name === 'underminer').length,
    };
  });
  assert.ok(preReset.count >= 3, 'three underminers alive before reset');
  assert.equal(preResetState.state, 'warning', 'latest spawn should be in warning state before reset');
  assert.equal(preResetState.ringVisible, true, 'warning ring visible before reset');
  assert.ok(preResetState.namedInGroup >= 3, 'underminer roots present before reset');

  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.start();
    const g = bp.game;
    g.enemies._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    g.enemies.spawnTimer = 99999;
    for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
  });
  await page.waitForTimeout(120);
  const postReset = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const old = window.__preReset || [];
    return {
      namedInGroup: g.enemies.group.children.filter((c) => c.name === 'underminer').length,
      oldRootsDetached: old.every((o) => o.root.parent === null),
      oldRootsNotInGroup: old.every((o) => !g.enemies.group.children.includes(o.root)),
      oldMatsNull: old.every((o) => o.visual.warningRingMat === null && o.visual.wakeMat === null),
      oldVisualsDisposed: old.every((o) => o.visual.tilt.visible === false && o.visual.warningRing.visible === false && o.visual.wake.visible === false),
      sceneChildren: g.scene.children.length,
      anyUnderminer: g.enemies.enemies.some((x) => x.typeId === 'underminer'),
      underStates: old.map((o) => {
        const e = g.enemies.enemies.find((x) => x.id === o.id);
        return e ? e.underState : 'gone';
      }),
      resetEnemiesCount: g.enemies.enemies.length,
      resetPending: g.enemies.pending.length,
    };
  });
  assert.equal(postReset.namedInGroup, 0, 'no underminer roots left after reset');
  assert.equal(postReset.oldRootsDetached, true, 'all old roots detached from scene graph');
  assert.equal(postReset.oldRootsNotInGroup, true, 'no old roots remain in enemy group');
  assert.equal(postReset.oldMatsNull, true, 'owned ring/wake materials disposed on reset');
  assert.equal(postReset.oldVisualsDisposed, true, 'all owned visuals hidden on reset');
  assert.equal(postReset.sceneChildren, boot.sceneChildren, 'scene child count unchanged after reset');
  assert.equal(postReset.anyUnderminer, false, 'no underminers survive reset');
  assert.equal(postReset.resetEnemiesCount, 0);
  assert.equal(postReset.resetPending, 0);

  // Fresh spawn after reset still works and starts cleanly buried.
  const postSpawn = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setPlayer(0, 60, 0, 0);
    const id = bp.spawnEnemy('underminer', 0, null, 50);
    const e = g.enemies.enemies.find((x) => x.id === id);
    const res = {
      state: e.underState,
      hasRing: !!e.visual.warningRing,
      ringMatNull: e.visual.warningRingMat === null,
      wakeMatNull: e.visual.wakeMat === null,
      wakeVisible: e.visual.wake.visible,
      tiltVisible: e.visual.tilt.visible,
      inGroup: g.enemies.group.children.includes(e.root),
    };
    return res;
  });
  assert.equal(postSpawn.state, 'burrow');
  assert.equal(postSpawn.hasRing, true);
  assert.equal(postSpawn.ringMatNull, false);
  assert.equal(postSpawn.wakeMatNull, false);
  assert.equal(postSpawn.wakeVisible, true);
  assert.equal(postSpawn.tiltVisible, false);
  assert.equal(postSpawn.inGroup, true);
  pass('reset/restart cleanup', `3 live underminers (incl. warning ring) cleared; scene children=${postReset.sceneChildren}; fresh spawn re-initialised`);

  // 7. No page/console errors across the run.
  assert.equal(consoleErrors.length, 0, `console errors: ${consoleErrors.join(' | ')}`);
  assert.equal(pageErrors.length, 0, `page errors: ${pageErrors.join(' | ')}`);
  pass('no console/page errors');

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\nALL ${passed} CHECKS PASSED in ${elapsed}s`);
} finally {
  await browser.close();
}
