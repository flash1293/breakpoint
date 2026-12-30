// MAGCRANE expansion enemy verification (Playwright, headless Chrome).
// Covers: def/registry + mesh + boss HUD, stagger interruption, full
// lock -> lift -> hurl -> impact cycle (player, blocks, enemies, deployables),
// weak-point multiplier/break/arm darkening, post-break stomp, and
// death/removal/reset cleanup (no lingering props, beams, rings or targets).
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PLAYWRIGHT = '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

// Tuning mirrored from src/expansions/defs/magcrane.js + plugins/magcrane.js.
const PROP_BLAST_RADIUS = 5.45;
const PROP_BLOCK_DAMAGE = 200;
const PROP_PLAYER_DAMAGE = 18;
const PROP_ENEMY_DAMAGE = 145;
const DIRECT_PLAYER_DAMAGE = 20;
const STOMP_SHOCK_RADIUS = 3.8;
const STOMP_SHOCK_BLOCK_DAMAGE = 100;
const STOMP_PLAYER_DAMAGE = 19;
const WP_MULT = 1.8;

const { chromium } = await import(PLAYWRIGHT);
const started = Date.now();

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

const log = (msg) => console.log(`  ✓ ${msg}`);

async function waitFor(fn, arg, timeout = 5000, label = 'condition') {
  try {
    await page.waitForFunction(fn, arg, { timeout, polling: 25 });
  } catch (err) {
    const diag = await page
      .evaluate(() => {
        const g = window.__BREAKPOINT__ && window.__BREAKPOINT__.game;
        if (!g) return { noGame: true };
        const e = g.enemies.enemies.find((x) => x.typeId === 'magcrane');
        return {
          state: g.state,
          elapsed: +g.elapsed.toFixed(2),
          playerHp: g.player.health,
          gameState: g.state,
          mag: e && e.mag
            ? { state: e.mag.state, cd: +e.mag.cd.toFixed(2), armBroken: e.mag.armBroken, flight: !!e.mag.flight }
            : null,
          captures: window.__magCaptures || null,
          enemies: g.enemies.enemies.map((x) => x.typeId),
        };
      })
      .catch(() => null);
    throw new Error(`timed out waiting for ${label}: ${JSON.stringify(diag)}`);
  }
}

async function suppressAmbient() {
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const sys = g.enemies;
    sys.spawnTimer = 1e9;
    while (sys.pending.length > 0) sys._removePending(0, false);
  });
}

async function getEnemyById(id) {
  return page.evaluate((enemyId) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === enemyId);
    if (!e) return null;
    return {
      id: e.id,
      typeId: e.typeId,
      alive: e.alive,
      hp: e.hp,
      maxHp: e.maxHp,
      pos: [e.pos.x, e.pos.y, e.pos.z],
      prefDist: e.prefDist,
      mag: e.mag
        ? {
            state: e.mag.state,
            cd: e.mag.cd,
            lockT: e.mag.lockT,
            lockMax: e.mag.lockMax,
            liftT: e.mag.liftT,
            liftMax: e.mag.liftMax,
            stompT: e.mag.stompT,
            stompMax: e.mag.stompMax,
            stompCd: e.mag.stompCd,
            armBroken: e.mag.armBroken,
            hasProp: !!e.mag.prop,
            hasFlight: !!e.mag.flight,
            targetX: e.mag.targetX,
            targetZ: e.mag.targetZ,
            fxAttached: !!(e.mag.fx && e.mag.fx.group && e.mag.fx.group.parent),
            disposed: e.mag.disposed,
          }
        : null,
      bossStaggered: !!(e.boss && e.boss.staggered),
      bossStagger: e.boss ? e.boss.stagger : null,
    };
  }, id);
}

async function fxSnapshot() {
  return page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const fx = g.enemies.group.children.find((c) => c.name === 'magcrane-fx') || null;
    const props = g.enemies.group.children.find((c) => c.name === 'magcrane-props') || null;
    let fxVisible = 0;
    let ringVisible = false;
    let ringScale = 0;
    let dotsVisible = 0;
    let beamsVisible = 0;
    if (fx) {
      for (const c of fx.children) {
        if (!c.visible) continue;
        fxVisible++;
        if (c.geometry && c.geometry.type === 'RingGeometry') {
          ringVisible = true;
          ringScale = c.scale.x;
        } else if (c.geometry && c.geometry.type === 'SphereGeometry') dotsVisible++;
        else if (c.geometry && c.geometry.type === 'CylinderGeometry') beamsVisible++;
      }
    }
    let propRigScale = 0;
    if (props) {
      for (const c of props.children) {
        if (!c.visible) continue;
        const rig = c.getObjectByName('magcrane-prop-rig');
        if (rig) propRigScale = rig.scale.x;
      }
    }
    return {
      fxGroups: g.enemies.group.children.filter((c) => c.name === 'magcrane-fx').length,
      propGroups: g.enemies.group.children.filter((c) => c.name === 'magcrane-props').length,
      fxVisible,
      ringVisible,
      ringScale,
      dotsVisible,
      beamsVisible,
      propVisible: props ? props.children.filter((c) => c.visible).length : 0,
      propRigScale,
    };
  });
}

try {
  // ---- boot ---------------------------------------------------------------
  await page.goto(URL);
  await waitFor(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, 30000, 'bootReady');
  await page.evaluate(() => window.__BREAKPOINT__.setDifficulty('medium'));
  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 8000, 'playing');
  await suppressAmbient();
  log('booted medium run');

  // ---- phase 1: def, registry, mesh, weak point, boss HUD ----------------
  const p1 = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    B.setPlayer(0, 58, 0, 0);
    const id = B.spawnEnemy('magcrane', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    let meshes = 0;
    let sprites = 0;
    e.root.traverse((o) => {
      if (o.isMesh) meshes++;
      else if (o.isSprite) sprites++;
    });
    const wpPos = g.enemies.weakPointWorldPos(e, 'craneArm');
    let clawDelta = null;
    const clawObj = e.root.getObjectByName('magcrane-claw');
    if (clawObj && wpPos) {
      e.root.updateWorldMatrix(true, true);
      const cw = clawObj.getWorldPosition(wpPos.clone());
      clawDelta = Math.hypot(cw.x - wpPos.x, cw.y - wpPos.y, cw.z - wpPos.z);
    }
    const hit = wpPos ? g.enemies.hitscanHit(wpPos, 0.06) : null;
    return {
      id,
      exists: !!e,
      typeId: e.typeId,
      spec: {
        pickMinDepth: e.spec.pickMinDepth,
        pickWeightEarly: e.spec.pickWeightEarly,
        pickWeightLate: e.spec.pickWeightLate,
        maxAlive: e.spec.maxAlive,
        spawnBig: e.spec.spawnBig,
        fireMin: e.spec.fireMin,
        prefDist: e.spec.prefDist,
        scale: e.spec.scale,
        radius: e.spec.radius,
        centerH: e.spec.centerH,
        hp: e.spec.hp,
        score: e.spec.score,
        speed: e.spec.speed,
        directPlayerDamage: e.spec.directPlayerDamage,
      },
      hp: e.hp,
      maxHp: e.maxHp,
      dist: Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z),
      hasBoss: !!e.boss,
      bossType: e.boss && e.boss.type,
      bossName: e.boss && e.boss.name,
      wp: e.boss.weakPoints.map((w) => ({
        id: w.id,
        name: w.name,
        offset: w.offset,
        radius: w.radius,
        damageMult: w.damageMult,
        hpFrac: w.hpFrac,
        breakDamageFrac: w.breakDamageFrac,
        broken: w.broken,
      })),
      wpPos: wpPos ? { x: wpPos.x, y: wpPos.y, z: wpPos.z } : null,
      clawDelta,
      hitscanId: hit ? hit.id : null,
      rootPos: [e.root.position.x, e.root.position.y, e.root.position.z],
      meshes,
      sprites,
      hasPlugin: !!e.expPlugin,
      hasMag: !!e.mag,
    };
  });
  assert.ok(p1.exists && p1.id !== null, 'spawnEnemy creates a magcrane');
  assert.equal(p1.typeId, 'magcrane');
  assert.equal(p1.spec.pickMinDepth, 0.42);
  assert.equal(p1.spec.pickWeightEarly, 0.006);
  assert.equal(p1.spec.pickWeightLate, 0.024);
  assert.equal(p1.spec.maxAlive, 1);
  assert.equal(p1.spec.spawnBig, true);
  assert.equal(p1.spec.fireMin, 99);
  assert.ok(p1.spec.prefDist >= 14 && p1.spec.prefDist <= 22, 'slow stand-off prefDist ~18');
  assert.equal(p1.spec.scale, 2.2, 'massive yard-crane scale');
  assert.equal(p1.spec.radius, 1.6, 'larger body radius');
  assert.equal(p1.spec.centerH, 2.42, 'taller center height');
  assert.equal(p1.spec.hp, 1300);
  assert.ok(p1.maxHp >= 1300 && p1.maxHp <= 1450, `tanky hull HP with medium difficulty scale (${p1.maxHp})`);
  assert.equal(p1.spec.score, 950);
  assert.equal(p1.spec.speed, 2.0);
  assert.equal(p1.spec.directPlayerDamage, DIRECT_PLAYER_DAMAGE);
  assert.ok(Math.abs(p1.dist - 16) < 1.2, `spawn ~16 m from player (got ${p1.dist.toFixed(2)})`);
  assert.ok(p1.hasBoss && p1.bossType === 'magcrane' && p1.bossName === 'MAGCRANE');
  assert.equal(p1.wp.length, 1);
  assert.equal(p1.wp[0].id, 'craneArm');
  assert.equal(p1.wp[0].name, 'CRANE ARM');
  assert.deepEqual(p1.wp[0].offset, [0.86, 0.6, -0.62]);
  assert.equal(p1.wp[0].radius, 1.4);
  assert.equal(p1.wp[0].damageMult, WP_MULT);
  assert.equal(p1.wp[0].hpFrac, 0.16);
  assert.equal(p1.wp[0].breakDamageFrac, 0.06);
  assert.ok(p1.wpPos.y > 3.4 && p1.wpPos.y < 4.1, `weak point world height near bigger arm (got ${p1.wpPos.y.toFixed(2)})`);
  assert.ok(Math.abs(p1.wpPos.x - p1.rootPos[0]) > 0.2, 'weak point offset to the arm side');
  assert.ok(p1.clawDelta !== null && p1.clawDelta < 0.05, `weak point offset matches claw mesh (delta ${p1.clawDelta})`);
  assert.equal(p1.hitscanId, p1.id, 'hitscan at craneArm world position hits the magcrane weak point');
  assert.ok(p1.meshes >= 40 && p1.meshes <= 65, `procedural mesh primitives bounded (${p1.meshes})`);
  assert.ok(p1.sprites <= 4, 'few helper sprites');
  assert.ok(p1.hasPlugin && p1.hasMag, 'plugin init ran');
  log(`spawned 16 m away; bigger boss craneArm weak point (mesh delta ${p1.clawDelta.toFixed(3)}); ${p1.meshes} meshes / ${p1.sprites} sprites`);

  const p1b = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const sys = g.enemies;
    const e = sys.enemies.find((x) => x.typeId === 'magcrane');
    const info = sys.getBossInfo(e);
    return { info, active: sys.getActiveBoss() ? sys.getActiveBoss().id : null, id: e.id };
  });
  assert.ok(p1b.info, 'getBossInfo works');
  assert.equal(p1b.info.type, 'magcrane');
  assert.equal(p1b.info.name, 'MAGCRANE');
  assert.equal(p1b.info.phase, 1);
  assert.equal(p1b.info.phaseCount, 2);
  assert.equal(p1b.info.weakPoints[0].id, 'craneArm');
  assert.equal(p1b.info.weakPoints[0].name, 'CRANE ARM');
  assert.equal(p1b.info.weakPoints[0].broken, false);
  assert.equal(p1b.active, p1b.id);

  await waitFor(() => document.getElementById('boss-panel').classList.contains('show'), null, 2000, 'boss panel show');
  const hud = await page.evaluate(() => ({
    show: document.getElementById('boss-panel').classList.contains('show'),
    name: document.getElementById('boss-name').textContent,
    phase: document.getElementById('boss-phase').textContent,
    parts: document.getElementById('boss-parts').textContent,
  }));
  assert.equal(hud.show, true);
  assert.equal(hud.name, 'MAGCRANE');
  assert.match(hud.phase, /PHASE 1\/2/);
  assert.match(hud.parts, /CRANE ARM/);
  log('getBossInfo + HUD boss panel show MAGCRANE / CRANE ARM');

  // ---- phase 2: stagger interrupts lock windup ---------------------------
  const id1 = p1.id;
  await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
  }, id1);
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, id1, 2500, 'lock start');
  const lockSnap = await getEnemyById(id1);
  const lockFx = await fxSnapshot();
  assert.ok(lockSnap.mag.lockMax >= 1.2 && lockSnap.mag.lockMax <= 1.4, `lock telegraph ${lockSnap.mag.lockMax.toFixed(2)}s in 1.2–1.4s`);
  assert.ok(lockSnap.mag.hasProp, 'scrap prop acquired during lock');
  assert.ok(lockFx.propVisible === 1, 'one held prop visible');
  assert.ok(lockFx.propRigScale >= 1.4 && lockFx.propRigScale <= 1.6, `held prop visual scale boosted (${lockFx.propRigScale}x)`);
  assert.ok(lockFx.ringScale >= 1.6, `lock ground marker enlarged (${lockFx.ringScale.toFixed(2)})`);
  assert.ok(lockFx.fxVisible >= 4 && lockFx.beamsVisible >= 2 && lockFx.ringVisible, 'blue beam/arcs + ground ring telegraph visible');

  await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    g.enemies._triggerBossStagger(e, 0.3);
  }, id1);
  await page.waitForTimeout(140);
  const staggerSnap = await getEnemyById(id1);
  const staggerFx = await fxSnapshot();
  assert.equal(staggerSnap.bossStaggered, true, 'boss staggered active');
  assert.equal(staggerSnap.mag.state, 'idle', 'stagger interrupts lock windup');
  assert.equal(staggerSnap.mag.hasProp, false, 'held prop released on stagger');
  assert.ok(!staggerSnap.mag.hasFlight, 'no prop launched by interrupted windup');
  assert.equal(staggerFx.propVisible, 0, 'no visible prop after interrupt');
  assert.equal(staggerFx.fxVisible, 0, 'combat fx hidden after interrupt');
  assert.ok(staggerSnap.mag.cd >= 1.5, 'interrupt pushes cooldown back');
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && !e.boss.staggered;
  }, id1, 2500, 'stagger end');
  log('stagger interrupts lock: prop released, beams/ring cleared, cooldown delayed');

  // ---- phase 3: full attack cycle + player/enemy/damage captures ---------
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    window.__magCaptures = { explodes: [], apply: [], hurt: [] };
    const origExplode = g.enemyExplode.bind(g);
    g.enemyExplode = (pos, opts = {}) => {
      window.__magCaptures.explodes.push({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        radius: opts.radius,
        blockDamage: opts.blockDamage,
        playerDamage: opts.playerDamage,
        death: !!opts.death,
        color: opts.color,
      });
      return origExplode(pos, opts);
    };
    const origApply = g.enemies.applyExplosion.bind(g.enemies);
    g.enemies.applyExplosion = (pos, radius, damage, scale) => {
      window.__magCaptures.apply.push({ x: pos.x, y: pos.y, z: pos.z, radius, damage, scale });
      return origApply(pos, radius, damage, scale);
    };
    const origHurt = g.hurtPlayer.bind(g);
    g.hurtPlayer = (amount, fromPos, knock, flash) => {
      const before = g.player.health + (g.player.shield || 0);
      const out = origHurt(amount, fromPos, knock, flash);
      window.__magCaptures.hurt.push({
        amount,
        knock,
        before,
        after: g.player.health + (g.player.shield || 0),
        state: g.state,
      });
      return out;
    };
  });

  // Drive the second attack immediately once the short stagger has ended.
  await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
  }, id1);
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, id1, 2000, 'second lock');
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lift';
  }, id1, 2500, 'lift phase');
  const liftSnap = await getEnemyById(id1);
  assert.equal(liftSnap.mag.state, 'lift', 'lock transitions into lift');
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'flight';
  }, id1, 2000, 'flight phase');

  const flightSnap = await page.evaluate((id) => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const fx = g.enemies.group.children.find((c) => c.name === 'magcrane-fx');
    let dots = 0;
    let ring = false;
    let ringScale = 0;
    let beams = 0;
    if (fx) {
      for (const c of fx.children) {
        if (!c.visible) continue;
        if (c.geometry && c.geometry.type === 'SphereGeometry') dots++;
        else if (c.geometry && c.geometry.type === 'RingGeometry') {
          ring = true;
          ringScale = c.scale.x;
        } else if (c.geometry && c.geometry.type === 'CylinderGeometry') beams++;
      }
    }
    // stunned bulwark parked next to the resolved landing point (~1 m offset)
    const tx = e.mag.targetX + 1.0;
    const tz = e.mag.targetZ;
    const dummyId = B.spawnEnemy('bulwark', tx, null, tz);
    const d = g.enemies.enemies.find((x) => x.id === dummyId);
    d.stunT = 60;
    d.vel.set(0, 0, 0);
    return {
      eState: e.mag.state,
      hasFlight: !!e.mag.flight,
      flightActive: !!(e.mag.flight && e.mag.flight.active),
      flightRootVisible: !!(e.mag.flight && e.mag.flight.root.visible),
      fxAttached: !!(e.mag.fx && e.mag.fx.group.parent),
      dots,
      ring,
      ringScale,
      beams,
      targetX: e.mag.targetX,
      targetZ: e.mag.targetZ,
      targetGroundY: e.mag.targetGroundY,
      dummyId,
      dummyHp: d.hp,
      dummyShield: d.shieldHp,
      playerHp: g.player.health,
      propVisible: (() => {
        const pg = g.enemies.group.children.find((c) => c.name === 'magcrane-props');
        return pg ? pg.children.filter((c) => c.visible).length : 0;
      })(),
    };
  }, id1);
  assert.equal(flightSnap.eState, 'flight');
  assert.ok(flightSnap.hasFlight && flightSnap.flightActive && flightSnap.flightRootVisible, 'prop is in flight and visible');
  assert.ok(flightSnap.dots >= 7, `ballistic arc dots visible (${flightSnap.dots})`);
  assert.equal(flightSnap.ring, true, 'landing ground marker ring visible');
  assert.ok(flightSnap.ringScale >= 2.8, `landing marker enlarged for bigger blast (${flightSnap.ringScale.toFixed(2)})`);
  assert.equal(flightSnap.beams, 0, 'magnetic beam hidden during ballistic flight');
  assert.ok(flightSnap.propVisible === 1, 'in-flight prop visible');
  assert.ok(Math.abs(flightSnap.targetX - 0) < 1.5 && Math.abs(flightSnap.targetZ - 58) < 1.5, 'target resolved near player with slight lead');

  await waitFor((arg) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === arg.id);
    const cap = window.__magCaptures;
    return e && e.mag.state === 'idle' && !e.mag.flight && cap.apply.some((a) => a.radius === arg.radius && a.damage === arg.damage);
  }, { id: id1, radius: PROP_BLAST_RADIUS, damage: PROP_ENEMY_DAMAGE }, 7000, 'prop impact');
  const impact = await page.evaluate((ids) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === ids.eid);
    const d = g.enemies.enemies.find((x) => x.id === ids.dummyId);
    const pg = g.enemies.group.children.find((c) => c.name === 'magcrane-props');
    const fx = g.enemies.group.children.find((c) => c.name === 'magcrane-fx');
    let fxVis = 0;
    if (fx) for (const c of fx.children) if (c.visible) fxVis++;
    return {
      eState: e.mag.state,
      hasFlight: !!e.mag.flight,
      cd: e.mag.cd,
      playerHp: g.player.health,
      propVisible: pg ? pg.children.filter((c) => c.visible).length : -1,
      fxVisible: fxVis,
      dummyAlive: d ? d.alive : false,
      dummyHp: d ? d.hp : null,
      dummyShield: d ? d.shieldHp : null,
      captures: window.__magCaptures,
    };
  }, { eid: id1, dummyId: flightSnap.dummyId });
  const propExplode = impact.captures.explodes.find(
    (x) => x.radius === PROP_BLAST_RADIUS && x.blockDamage === PROP_BLOCK_DAMAGE && x.playerDamage === PROP_PLAYER_DAMAGE,
  );
  assert.ok(
    propExplode,
    `enemyExplode called with radius ${PROP_BLAST_RADIUS} / blockDamage ${PROP_BLOCK_DAMAGE} / playerDamage ${PROP_PLAYER_DAMAGE}`,
  );
  assert.equal(propExplode.death, false);
  assert.equal(propExplode.color, 8382719);
  const propApply = impact.captures.apply.find((x) => x.radius === PROP_BLAST_RADIUS && x.damage === PROP_ENEMY_DAMAGE);
  assert.ok(propApply, `applyExplosion called with radius ${PROP_BLAST_RADIUS} / damage ${PROP_ENEMY_DAMAGE}`);
  assert.equal(propApply.scale, 1);
  const directHurt = impact.captures.hurt.find((h) => Math.abs(h.amount - DIRECT_PLAYER_DAMAGE) < 1e-6);
  assert.ok(directHurt, `direct player hit calls hurtPlayer with directPlayerDamage (${DIRECT_PLAYER_DAMAGE})`);
  assert.ok(impact.playerHp < 98, `thrown prop damaged the player (hp ${impact.playerHp.toFixed(1)})`);
  assert.equal(impact.eState, 'idle');
  assert.equal(impact.hasFlight, false);
  assert.equal(impact.propVisible, 0, 'prop hidden after impact');
  assert.equal(impact.fxVisible, 0, 'arc dots / landing marker hidden after impact');
  assert.ok(flightSnap.dummyHp > 0);
  assert.ok(impact.dummyShield < flightSnap.dummyShield || impact.dummyHp < flightSnap.dummyHp, 'applyExplosion damaged nearby enemy');
  assert.ok(impact.cd > 0, 'attack cooldown running from lock start (5.5–7 s cadence)');
  log('lock→lift→flight→impact: arc dots + enlarged marker, enemyExplode/applyExplosion, player + enemy damage');

  // ---- phase 4: world/block impact, weak point break, stomp --------------
  const blockPre = await page.evaluate((id) => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    const w = g.world;
    B.setPlayer(-5.4, 56.5, 0, 0);
    // nearest destructible concrete block to the landing spot
    let best = null;
    let bd = Infinity;
    for (const b of w.blocks.values()) {
      const d = Math.hypot(b.pos.x + 5.4, b.pos.z - 56.5);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    window.__magBlock = best;
    const e = g.enemies.enemies.find((x) => x.id === id);
    window.__magCaptures.explodes.length = 0;
    window.__magCaptures.apply.length = 0;
    window.__magCaptures.hurt.length = 0;
    e.mag.cd = 0;
    return { x: best.pos.x, z: best.pos.z, hp: best.hp, key: best.key, blockDist: bd, epos: [e.pos.x, e.pos.z] };
  }, id1);
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, id1, 2000, 'block-test lock');
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'flight';
  }, id1, 2500, 'block-test flight');
  await waitFor((arg) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === arg.id);
    const cap = window.__magCaptures;
    return e && e.mag.state === 'idle' && !e.mag.flight && cap.explodes.some((x) => x.radius === arg.radius);
  }, { id: id1, radius: PROP_BLAST_RADIUS }, 7000, 'block-test impact');
  const blockPost = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const w = g.world;
    const b = window.__magBlock;
    return {
      blockHp: b.hp,
      blockStillPresent: w.blocks.get(b.key) === b,
      destroyed: w.destroyedCount,
      explodes: window.__magCaptures.explodes.map((x) => ({ radius: x.radius, blockDamage: x.blockDamage })),
    };
  });
  assert.ok(
    blockPost.blockHp < blockPre.hp - 1 || blockPost.destroyed > 0,
    `prop blast damaged/destroyed nearby block (hp ${blockPre.hp.toFixed(1)} -> ${blockPost.blockHp.toFixed(1)})`,
  );
  log(`nearby block damaged by blast (hp ${blockPre.hp.toFixed(0)} -> ${blockPost.blockHp.toFixed(0)})`);

  const wpRes = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const sys = g.enemies;
    const e = sys.enemies.find((x) => x.id === id);
    const dir = { x: 0, y: 0, z: -1 };
    const pos1 = sys.weakPointWorldPos(e, 'craneArm');
    const hp0 = e.hp;
    const wpHp0 = e.mag.armWp.hp;
    const r1 = sys.damageEnemy(e, 20, dir, pos1);
    const hp1 = e.hp;
    const wpHp1 = e.mag.armWp.hp;
    const pos2 = sys.weakPointWorldPos(e, 'craneArm');
    // Medium difficulty scales hull/part HP, so size the breaking hit off the
    // remaining crane-arm HP to keep the test robust across difficulty scalars.
    const breakHit = e.mag.armWp.hp / 1.8 + 1;
    const r2 = sys.damageEnemy(e, breakHit, dir, pos2);
    const info = sys.getBossInfo(e);
    return {
      r1: { hit: r1.hit, killed: r1.killed, weakPoint: r1.weakPoint, partBroken: r1.partBroken },
      r2: { hit: r2.hit, killed: r2.killed, weakPoint: r2.weakPoint, partBroken: r2.partBroken },
      hpDelta1: hp0 - hp1,
      wpDelta1: wpHp0 - wpHp1,
      hpAfter: e.hp,
      alive: e.alive,
      armBroken: e.mag.armBroken,
      prefDist: e.prefDist,
      state: e.mag.state,
      wpBroken: info.weakPoints[0].broken,
      armColor: e.mag.rig.armMat.color.getHexString(),
      armEmissive: e.mag.rig.armMat.emissiveIntensity,
      clawColor: e.mag.rig.clawMat.color.getHexString(),
      clawEmissive: e.mag.rig.clawMat.emissiveIntensity,
      clawGlowVisible: e.mag.rig.clawGlow.visible,
    };
  }, id1);
  assert.equal(wpRes.r1.weakPoint, 'craneArm');
  assert.equal(wpRes.r1.partBroken, false);
  assert.ok(Math.abs(wpRes.hpDelta1 - 20 * WP_MULT) < 0.01, `weak point applies ${WP_MULT}x multiplier (20 -> ${wpRes.hpDelta1})`);
  assert.ok(Math.abs(wpRes.wpDelta1 - 20 * WP_MULT) < 0.01, 'weak point hp takes the multiplied damage');
  assert.equal(wpRes.r2.partBroken, true, 'second hit breaks the crane arm');
  assert.equal(wpRes.r2.killed, false, 'arm break does not kill the hull');
  assert.equal(wpRes.armBroken, true, 'onWeakPointBreak disarms the crane');
  assert.equal(wpRes.wpBroken, true);
  assert.ok(Math.abs(wpRes.prefDist - 4.4) < 0.01, 'arm break switches approach to bigger stomp range');
  assert.equal(wpRes.armColor, '1b1e22', 'arm material darkened');
  assert.equal(wpRes.armEmissive, 0);
  assert.equal(wpRes.clawColor, '181b1e', 'claw material darkened');
  assert.equal(wpRes.clawEmissive, 0);
  assert.equal(wpRes.clawGlowVisible, false, 'claw glow extinguished');
  log('craneArm hit: 1.8x multiplier, partBroken + hull bonus, arm darkened, hurling disabled');

  // After break: hurling stays disabled even with cd=0 while target far.
  await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    window.__magCaptures.explodes.length = 0;
    window.__magCaptures.hurt.length = 0;
    e.mag.cd = 0;
  }, id1);
  await page.waitForTimeout(700);
  const disabledSnap = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const pg = g.enemies.group.children.find((c) => c.name === 'magcrane-props');
    return {
      state: e.mag.state,
      hasProp: !!e.mag.prop,
      hasFlight: !!e.mag.flight,
      propVisible: pg ? pg.children.filter((c) => c.visible).length : -1,
      explodes: window.__magCaptures.explodes.length,
      dist: Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z),
    };
  }, id1);
  assert.equal(disabledSnap.state, 'idle', 'hurling permanently disabled after arm break');
  assert.equal(disabledSnap.hasProp, false);
  assert.equal(disabledSnap.hasFlight, false);
  assert.equal(disabledSnap.propVisible, 0);
  assert.equal(disabledSnap.explodes, 0);
  assert.ok(disabledSnap.dist > 4.5, 'still outside stomp range before close-in test');

  // Stomp when close: teleport player next to the broken walker.
  const preStomp = await page.evaluate((id) => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    window.__magCaptures.explodes.length = 0;
    window.__magCaptures.hurt.length = 0;
    const px = e.pos.x + 2.2;
    const pz = e.pos.z;
    B.setPlayer(px, pz, 0, 0);
    e.mag.stompCd = 0;
    return { playerPos: [g.player.pos.x, g.player.pos.z], epos: [e.pos.x, e.pos.z] };
  }, id1);
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'stomp';
  }, id1, 2500, 'stomp start');
  await page.waitForTimeout(220);
  const midStomp = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const fx = g.enemies.group.children.find((c) => c.name === 'magcrane-fx');
    let ring = null;
    if (fx) {
      for (const c of fx.children) {
        if (c.visible && c.geometry && c.geometry.type === 'RingGeometry') ring = { scale: c.scale.x, opacity: c.material.opacity };
      }
    }
    return { state: e.mag.state, stompT: e.mag.stompT, stompMax: e.mag.stompMax, ring, hp: g.player.health };
  }, id1);
  assert.equal(midStomp.state, 'stomp');
  assert.ok(midStomp.stompMax >= 0.7 && midStomp.stompMax <= 0.9, `stomp telegraph ~0.8 s (got ${midStomp.stompMax})`);
  assert.ok(midStomp.stompT > 0 && midStomp.stompT < midStomp.stompMax);
  assert.ok(
    midStomp.ring && midStomp.ring.scale > 2.6 && midStomp.ring.scale <= 6.0,
    `stomp telegraph ring expanding for bigger slam (scale ${midStomp.ring ? midStomp.ring.scale.toFixed(2) : 'n/a'})`,
  );
  await waitFor((arg) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === arg.id);
    return e && e.mag.state === 'idle' && window.__magCaptures.explodes.some((x) => x.radius === arg.radius);
  }, { id: id1, radius: STOMP_SHOCK_RADIUS }, 2500, 'stomp resolve');
  await page.waitForTimeout(60);
  const postStomp = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return {
      state: e.mag.state,
      stompCd: e.mag.stompCd,
      hp: g.player.health,
      shield: g.player.shield,
      alive: e.alive,
      explodes: window.__magCaptures.explodes,
      hurts: window.__magCaptures.hurt,
      fxVisible: (() => {
        const fx = g.enemies.group.children.find((c) => c.name === 'magcrane-fx');
        if (!fx) return -1;
        let n = 0;
        for (const c of fx.children) if (c.visible) n++;
        return n;
      })(),
    };
  }, id1);
  const shock = postStomp.explodes.find(
    (x) => x.radius === STOMP_SHOCK_RADIUS && x.blockDamage === STOMP_SHOCK_BLOCK_DAMAGE && x.playerDamage === 0,
  );
  assert.ok(shock, `stomp calls bigger enemyExplode shockwave (radius ${STOMP_SHOCK_RADIUS}, blockDamage ${STOMP_SHOCK_BLOCK_DAMAGE})`);
  const stompHurt = postStomp.hurts.find((h) => h.amount === STOMP_PLAYER_DAMAGE);
  assert.ok(stompHurt, `stomp hurts player via hurtPlayer(${STOMP_PLAYER_DAMAGE})`);
  assert.ok(
    stompHurt.after < stompHurt.before - 1,
    `stomp reduced player health/shield (${stompHurt.before.toFixed(1)} -> ${stompHurt.after.toFixed(1)})`,
  );
  assert.equal(postStomp.state, 'idle');
  assert.ok(postStomp.stompCd > 0 && postStomp.stompCd <= 1.15, `shorter stomp cooldown starts (${postStomp.stompCd.toFixed(2)}s)`);
  assert.equal(postStomp.alive, true, 'broken Magcrane still killable/alive');
  assert.equal(postStomp.fxVisible, 0, 'stomp ring hidden after slam');
  log('break → hurling disabled → close-range bigger stomp ring/hurtPlayer/shockwave');

  // ---- phase 5: death/removal/reset cleanup + pool reuse -----------------
  const p5a = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const r = g.enemies.damageEnemy(e, 99999, { x: 0, y: 0, z: -1 }, e.pos);
    return {
      killed: r.killed,
      alive: e.alive,
      state: e.mag.state,
      hasProp: !!e.mag.prop,
      fxParent: e.mag.fx && e.mag.fx.group ? !!e.mag.fx.group.parent : false,
    };
  }, id1);
  assert.equal(p5a.killed, true, 'broken Magcrane killable');
  assert.equal(p5a.alive, false);
  assert.equal(p5a.state, 'idle');
  assert.equal(p5a.hasProp, false);
  assert.equal(p5a.fxParent, false, 'onDeath removes fx group immediately');
  await page.waitForTimeout(120);
  const p5b = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const pg = g.enemies.group.children.find((c) => c.name === 'magcrane-props');
    return {
      stillInList: g.enemies.enemies.some((x) => x.id === id),
      fxGroups: g.enemies.group.children.filter((c) => c.name === 'magcrane-fx').length,
      propVisible: pg ? pg.children.filter((c) => c.visible).length : 0,
    };
  }, id1);
  assert.equal(p5b.stillInList, false, 'dead Magcrane compacted out');
  assert.equal(p5b.fxGroups, 0, 'no lingering fx group after death/removal');
  assert.equal(p5b.propVisible, 0, 'no lingering visible prop after death');
  log('death cleanup removes fx group and props (killed while standoff idle)');

  // Reset while a fresh lock/prop/beam is active.
  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 5000, 'playing after reset 1');
  await suppressAmbient();
  const p5c = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    B.setPlayer(0, 58, 0, 0);
    const id = B.spawnEnemy('magcrane', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
    return { id };
  });
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, p5c.id, 2000, 'post-death lock (pool reuse)');
  const p5d = await fxSnapshot();
  assert.equal(p5d.propVisible, 1, 'prop pool reused after prior death cleanup');
  assert.ok(p5d.fxVisible >= 4, 'magnetic beam/ring fx rebuilt for fresh enemy');
  // kill mid-lock to verify death cleanup of active held prop + beams.
  const p5e = await page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    const r = g.enemies.damageEnemy(e, 99999, { x: 0, y: 0, z: -1 }, e.pos);
    const pg = g.enemies.group.children.find((c) => c.name === 'magcrane-props');
    return {
      killed: r.killed,
      state: e.mag.state,
      hasProp: !!e.mag.prop,
      propVisible: pg ? pg.children.filter((c) => c.visible).length : -1,
      fxParent: e.mag.fx && e.mag.fx.group ? !!e.mag.fx.group.parent : false,
    };
  }, p5c.id);
  assert.equal(p5e.killed, true);
  assert.equal(p5e.state, 'idle');
  assert.equal(p5e.hasProp, false, 'death cleans held prop');
  assert.equal(p5e.propVisible, 0, 'death hides locked prop immediately');
  assert.equal(p5e.fxParent, false, 'death removes beam/ring fx group');
  log('death during lock cleans held prop + beams/ring');

  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 5000, 'playing after reset 2');
  await suppressAmbient();
  const p5f = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    B.setPlayer(0, 58, 0, 0);
    const id = B.spawnEnemy('magcrane', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
    return { id };
  });
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, p5f.id, 2000, 'lock before reset mid-attack');
  const beforeReset = await fxSnapshot();
  assert.ok(beforeReset.propVisible === 1 && beforeReset.fxVisible >= 4, 'active prop/beam present before reset');
  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 5000, 'playing after reset 3');
  await suppressAmbient();
  const afterReset = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return {
      magcranes: g.enemies.enemies.filter((e) => e.typeId === 'magcrane').length,
      fxGroups: g.enemies.group.children.filter((c) => c.name === 'magcrane-fx').length,
      propGroups: g.enemies.group.children.filter((c) => c.name === 'magcrane-props').length,
      expTargets: g.enemies.expTargets.length,
    };
  });
  assert.equal(afterReset.magcranes, 0, 'reset clears enemies');
  assert.equal(afterReset.fxGroups, 0, 'reset clears all magcrane fx groups (props/beams/rings)');
  assert.equal(afterReset.propGroups, 0, 'reset clears pooled props');
  assert.equal(afterReset.expTargets, 0, 'reset leaves no expTargets');
  log('reset mid-lock clears enemies, pooled props, fx groups and expTargets');

  // Pool recreated after reset.
  const p5g = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    B.setPlayer(0, 58, 0, 0);
    const id = B.spawnEnemy('magcrane', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
    return { id };
  });
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'lock';
  }, p5g.id, 2000, 'post-reset lock');
  const postResetFx = await fxSnapshot();
  assert.equal(postResetFx.propVisible, 1, 'prop pool recreated after reset');
  assert.ok(postResetFx.fxVisible >= 4, 'fx recreated after reset');
  log('post-reset pool recreation verified');

  // ---- phase 6: thrown prop damages deployables via blast/direct hit -----
  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 5000, 'playing for deployable test');
  await suppressAmbient();
  const depSetup = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    B.setPlayer(0, 58, 0, 0);
    B.giveSupport('turret', 1);
    B.selectSupport('turret');
    const placed = B.deploySupport();
    const turret = g.deployables.list.find((d) => d.kind === 'turret');
    // Stand next to the turret so the resolved landing point overlaps both.
    B.setPlayer(turret ? turret.pos.x : 0, turret ? turret.pos.z + 1.5 : 50.5, 0, 0);
    const id = B.spawnEnemy('magcrane', 0, null, 42);
    const e = g.enemies.enemies.find((x) => x.id === id);
    e.mag.cd = 0;
    return { placed, turretId: turret ? turret.id : -1, turretHp: turret ? turret.hp : -1, turretPos: turret ? [turret.pos.x, turret.pos.z] : null, id };
  });
  assert.equal(depSetup.placed, true, 'sentry turret deployed via support API');
  assert.ok(depSetup.turretHp > 0);
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'flight';
  }, depSetup.id, 3500, 'deployable-test flight');
  await waitFor((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((x) => x.id === id);
    return e && e.mag.state === 'idle' && !e.mag.flight;
  }, depSetup.id, 7000, 'deployable-test impact');
  await page.waitForTimeout(60);
  const depPost = await page.evaluate((tid) => {
    const g = window.__BREAKPOINT__.game;
    const t = g.deployables.list.find((d) => d.id === tid);
    return { exists: !!t, alive: t ? !!t.alive : false, hp: t ? t.hp : 0 };
  }, depSetup.turretId);
  assert.ok(depPost.hp < depSetup.turretHp, `blast damaged the deployable turret (${depSetup.turretHp} -> ${depPost.hp})`);
  log(`thrown prop blast damaged deployable turret (${depSetup.turretHp} -> ${depPost.hp})`);

  // Finish: clean up and verify zero console/page errors.
  await page.evaluate(() => { window.__BREAKPOINT__.start(); window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {}; if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false); });
  await waitFor(() => window.__BREAKPOINT__.state().state === 'playing', null, 5000, 'final reset');
  await page.waitForTimeout(120);
  assert.deepEqual(consoleErrors, [], `no console/page errors: ${consoleErrors.join(' | ')}`);

  const elapsed = ((Date.now() - started) / 1000).toFixed(2);
  console.log(`MAGCRANE PASS (${elapsed}s)`);
  if (Date.now() - started > 30000) console.log(`WARN runtime ${elapsed}s exceeds 30s target`);
} finally {
  await browser.close();
}
