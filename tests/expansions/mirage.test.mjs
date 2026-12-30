import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAYWRIGHT_MODULE = '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

const here = path.dirname(fileURLToPath(import.meta.url));
const indexUrl = new URL('../../index.html', import.meta.url).href;

const { chromium } = await import(PLAYWRIGHT_MODULE);

const errors = [];
const steps = [];
function pass(name, info = '') {
  steps.push({ name, info });
  console.log(`PASS ${name}${info ? ` — ${info}` : ''}`);
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err && err.message ? err.message : err}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.goto(indexUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, { timeout: 30000 });

  const started = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    bp.game.enemies._ensureLiveSectionPressure = () => {};
    if (bp.game.districts) bp.game.districts.setEnabled(false);
    return true;
  });
  assert.equal(started, true);
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', { timeout: 10000 });
  pass('boot + medium run started');

  // Keep the arena deterministic: clear initial pending wave + ambient spawns
  // so only the Mirage under test is present.
  const spawnInfo = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const game = bp.game;
    const en = bp.enemies();
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    en.spawnTimer = 9999;
    for (let i = en.enemies.length - 1; i >= 0; i--) {
      const e = en.enemies[i];
      en._disposeEnemyVisual(e);
      en.group.remove(e.root);
      en.enemies.splice(i, 1);
    }
    const p = game.player;
    bp.setPlayer(p.pos.x, p.pos.z, 0, 0);
    const px = game.player.pos.x;
    const pz = game.player.pos.z;
    const id = bp.spawnEnemy('mirage', px, null, pz - 14);
    const real = en.enemies.find((e) => e.id === id);
    let primitives = 0;
    real.root.traverse((o) => {
      if (o.isMesh || o.isSprite) primitives++;
    });
    return {
      id,
      spawnTime: en.time,
      px,
      pz,
      playerY: game.player.pos.y,
      enemy: { x: real.pos.x, y: real.pos.y, z: real.pos.z },
      hp: real.hp,
      maxHp: real.maxHp,
      primitives,
      radius: real.radius,
      scale: real.scale,
      hasVisual: !!real.visual,
      accent: !!real.accentMat,
      eye: !!real.eyeMat,
      rotors: real.rotors.length,
      spec: {
        pickMinDepth: real.spec.pickMinDepth,
        pickWeightEarly: real.spec.pickWeightEarly,
        pickWeightLate: real.spec.pickWeightLate,
        maxAlive: real.spec.maxAlive,
        cloneLife: real.spec.cloneLife,
        cloneBoltDamage: real.spec.cloneBoltDamage,
        cloneBoltMax: real.spec.cloneBoltMax,
        coreMult: real.spec.coreMult,
        noShoot: real.spec.noShoot,
      },
    };
  });
  const id = spawnInfo.id;
  assert.ok(Number.isFinite(id) && id > 0, 'Mirage spawn id');
  assert.ok(spawnInfo.hasVisual && spawnInfo.accent && spawnInfo.eye, 'Mirage visual modules present');
  assert.ok(spawnInfo.rotors === 2, `expected 2 rotors, got ${spawnInfo.rotors}`);
  assert.ok(spawnInfo.primitives > 0 && spawnInfo.primitives <= 35, `real mesh primitives ${spawnInfo.primitives} <= 35`);
  assert.ok(spawnInfo.radius === 0.9 && spawnInfo.scale === 1.3, 'def radius/scale match brief');
  assert.ok(spawnInfo.spec.pickMinDepth >= 0.16 && spawnInfo.spec.pickMinDepth <= 0.5, 'ambient pickMinDepth reasonable');
  assert.ok(spawnInfo.spec.pickWeightEarly > 0 && spawnInfo.spec.pickWeightLate > 0, 'ambient weights > 0');
  assert.ok(spawnInfo.spec.maxAlive >= 1 && spawnInfo.spec.maxAlive <= 2, 'ambient maxAlive 1-2');
  pass('Mirage spawned ~14m ahead with bounded mesh', `${spawnInfo.primitives} primitives, hp ${spawnInfo.hp.toFixed(1)}`);

  // Initial projection after ~1.2s: 2 expTarget clones.
  await page.waitForFunction(
    (mid) => {
      const en = window.__BREAKPOINT__.enemies();
      const real = en.enemies.find((e) => e.id === mid);
      if (!real || !real.mirage) return false;
      const clones = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive);
      return clones.length === 2;
    },
    id,
    { timeout: 5000, polling: 40 },
  );
  const cloneInfo = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const clones = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive);
    return {
      count: clones.length,
      expTargets: en.expTargets.length,
      clones: clones.map((c) => ({
        radius: c.radius,
        dist: +c.pos.distanceTo(real.pos).toFixed(2),
        visible: !!c.group.visible,
        parented: c.group.parent === en.group,
        isExpTarget: !!c.isExpTarget,
        groupName: c.group.name,
      })),
      projectT: real.mirage.lastProjectT,
      time: en.time,
      realAlive: real.alive,
    };
  }, id);
  assert.equal(cloneInfo.count, 2);
  assert.equal(cloneInfo.expTargets, 2);
  for (const c of cloneInfo.clones) {
    assert.equal(c.radius, 0.9);
    assert.equal(c.visible, true);
    assert.equal(c.parented, true);
    assert.equal(c.isExpTarget, true);
    assert.equal(c.groupName, 'mirage-clone');
    assert.ok(c.dist > 1.0 && c.dist < 4.0, `clone offset ${c.dist} near parent`);
  }
  assert.ok(cloneInfo.projectT - spawnInfo.spawnTime >= 0.9 && cloneInfo.projectT - spawnInfo.spawnTime <= 1.8,
    `initial projection delay ${(cloneInfo.projectT - spawnInfo.spawnTime).toFixed(2)}s ~1.2s`);
  pass('initial projection created 2 hologram expTarget clones', `offset ${cloneInfo.clones.map((c) => c.dist).join('/')}m`);

  // Hitscan + damage pops a clone in one hit, unregisters it, and touches nothing on the real enemy.
  const popRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const game = bp.game;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const clones = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive);
    const clone = clones[0];
    const clonePos = clone.pos.clone();
    const hit = en.hitscanHit(clonePos, 0.08);
    const hpBefore = real.hp;
    const scoreBefore = game.score;
    const killsBefore = game.kills;
    const res = en.damageEnemy(hit, 12, null, clonePos);
    const remaining = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive).length;
    const cloneGroups = en.group.children.filter((c) => c.name === 'mirage-clone').length;
    return {
      hitIsClone: hit === clone,
      hitKind: hit && hit.kind,
      res,
      cloneAlive: clone.alive,
      remaining,
      cloneGroups,
      realAlive: real.alive,
      hpUnchanged: real.hp === hpBefore,
      scoreUnchanged: game.score === scoreBefore,
      killsUnchanged: game.kills === killsBefore,
    };
  }, id);
  assert.equal(popRes.hitIsClone, true, 'hitscanHit returns the clone expTarget');
  assert.equal(popRes.res.hit, true);
  assert.equal(popRes.res.killed, true);
  assert.equal(popRes.cloneAlive, false);
  assert.equal(popRes.remaining, 1, 'other clone survives the pop');
  assert.equal(popRes.cloneGroups, 1, 'popped clone mesh removed from group');
  assert.equal(popRes.realAlive, true);
  assert.equal(popRes.hpUnchanged, true, 'real Mirage takes no damage from clone pop');
  assert.equal(popRes.scoreUnchanged, true, 'no score from expTarget pop');
  assert.equal(popRes.killsUnchanged, true, 'no kill credit from expTarget pop');
  pass('hitscanHit on clone + damageEnemy pops/unregisters it in one hit; real enemy untouched');

  // ADS Visor locks only the real Mirage, never the hologram expTargets.
  const visorRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const game = bp.game;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const clones = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.alive);
    const p = game.player;
    const camY = p.pos.y + p.eye;
    const dx = real.pos.x - p.pos.x;
    const dz = real.pos.z - p.pos.z;
    const dy = real.pos.y - camY;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 0.001);
    bp.setPlayer(p.pos.x, p.pos.z, yaw, pitch);
    p.aiming = true;
    game.visor.update(1 / 60);
    const target = game.visor._target;
    const out = {
      targetExists: !!target,
      targetIsReal: target === real,
      targetIsClone: !!(target && target.kind === 'mirage-clone'),
      targetType: target && target.typeId,
      cloneCountAtAim: clones.length,
    };
    p.aiming = false;
    game.visor.update(1 / 60);
    return out;
  }, id);
  assert.equal(visorRes.cloneCountAtAim, 1, 'one clone alive during visor check');
  assert.equal(visorRes.targetExists, true, 'visor has a lock');
  assert.equal(visorRes.targetIsReal, true, 'visor locks the real Mirage enemy object');
  assert.equal(visorRes.targetIsClone, false, 'visor never locks a clone expTarget');
  pass('ADS Visor locks the real Mirage, not the hologram clone');

  // Weak point modifier: core local offset gives ~1.5x damage vs body center.
  const weakRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const scale = real.scale || real.spec.scale;
    const cos = Math.cos(real.yaw);
    const sin = Math.sin(real.yaw);
    const lx = 0;
    const ly = 0.05 * scale;
    const lz = -0.68 * scale;
    const core = real.pos.clone();
    core.x += lx * cos + lz * sin;
    core.y += ly;
    core.z += -lx * sin + lz * cos;
    const body = real.pos.clone();
    const hp0 = real.hp;
    const rBody = en.damageEnemy(real, 8, null, body);
    const hp1 = real.hp;
    const rCore = en.damageEnemy(real, 8, null, core);
    const hp2 = real.hp;
    return {
      bodyDrop: +(hp0 - hp1).toFixed(3),
      coreDrop: +(hp1 - hp2).toFixed(3),
      ratio: +((hp1 - hp2) / (hp0 - hp1)).toFixed(3),
      bodyKilled: rBody.killed,
      coreKilled: rCore.killed,
      alive: real.alive,
      hp: real.hp,
    };
  }, id);
  assert.equal(weakRes.bodyKilled, false);
  assert.equal(weakRes.coreKilled, false);
  assert.ok(Math.abs(weakRes.bodyDrop - 8) < 0.01, `body damage ${weakRes.bodyDrop} should be 1x`);
  assert.ok(Math.abs(weakRes.coreDrop - 12) < 0.01, `core damage ${weakRes.coreDrop} should be 1.5x`);
  assert.ok(Math.abs(weakRes.ratio - 1.5) < 0.01, `weak core ratio ${weakRes.ratio}`);
  assert.equal(weakRes.alive, true);
  pass('weak core modifier applies 1.5x near core local offset', `body ${weakRes.bodyDrop} vs core ${weakRes.coreDrop}`);

  // Clones fire weak 3-damage bolts that hurt the player (medium scales to ~1.5).
  const healthBefore = await page.evaluate(() => window.__BREAKPOINT__.game.player.health);
  await page.waitForFunction(
    (h) => window.__BREAKPOINT__.game.player.health < h - 0.15,
    healthBefore,
    { timeout: 9000, polling: 50 },
  );
  const boltRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const game = bp.game;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    return {
      health: game.player.health,
      boltsFired: real.mirage ? real.mirage.boltsFired : -1,
      boltCount: real.mirage ? real.mirage.boltCount : -1,
      activeBoltGroups: en.group.children.filter((c) => c.name === 'mirage-bolt').length,
      enemyAlive: real.alive,
      incomingMult: game.difficultyPreset ? game.difficultyPreset.incomingDamageMult : 1,
    };
  }, id);
  const healthDrop = +(healthBefore - boltRes.health).toFixed(2);
  assert.ok(healthDrop >= 0.5, `clone bolt should damage the player (drop ${healthDrop})`);
  assert.ok(healthDrop <= 6.1, `clone bolt damage should be weak (drop ${healthDrop})`);
  assert.ok(boltRes.boltsFired >= 1, 'clones fired at least one bolt');
  assert.ok(boltRes.boltCount >= 0 && boltRes.boltCount <= 8, `active bolts capped: ${boltRes.boltCount}`);
  assert.ok(boltRes.activeBoltGroups <= 8, `bolt meshes capped: ${boltRes.activeBoltGroups}`);
  assert.equal(boltRes.enemyAlive, true);
  pass('clones fire weak bolts that damage the player', `health drop ${healthDrop} (incoming x${boltRes.incomingMult}), boltsFired ${boltRes.boltsFired}`);

  // Clones expire after ~8s (timer elapsed during life; brief recharge window before next wave).
  await page.waitForFunction(
    (mid) => {
      const en = window.__BREAKPOINT__.enemies();
      const real = en.enemies.find((e) => e.id === mid);
      if (!real || !real.mirage) return false;
      const aliveClones = en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.alive).length;
      return real.mirage.lastLife > 0 && aliveClones === 0;
    },
    id,
    { timeout: 9000, polling: 20 },
  );
  const expireRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    return {
      lastLife: +real.mirage.lastLife.toFixed(2),
      aliveClones: en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.alive).length,
      cloneGroups: en.group.children.filter((c) => c.name === 'mirage-clone').length,
      projectTimer: +real.mirage.projectTimer.toFixed(2),
      realAlive: real.alive,
    };
  }, id);
  assert.ok(expireRes.lastLife >= 7.5 && expireRes.lastLife <= 8.6, `clone lifetime ${expireRes.lastLife}s ~8s`);
  assert.equal(expireRes.aliveClones, 0, 'clones expired');
  assert.equal(expireRes.cloneGroups, 0, 'expired clone meshes removed from group');
  assert.equal(expireRes.realAlive, true);
  pass('clones expire after ~8s and clean up meshes/targets', `lifetime ${expireRes.lastLife}s`);

  // Next wave projects after the brief recharge window.
  await page.waitForFunction(
    (mid) => {
      const en = window.__BREAKPOINT__.enemies();
      const real = en.enemies.find((e) => e.id === mid);
      if (!real || !real.mirage) return false;
      return en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive).length === 2;
    },
    id,
    { timeout: 2500, polling: 40 },
  );
  pass('Mirage re-projects 2 clones after recharge window');

  // Wait until a clone bolt is mid-flight, then kill the real Mirage and verify onDeath/onRemove cleanup.
  const firedBefore = await page.evaluate((mid) => {
    const en = window.__BREAKPOINT__.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    return real.mirage ? real.mirage.boltsFired : 0;
  }, id);
  await page.waitForFunction(
    (args) => {
      const en = window.__BREAKPOINT__.enemies();
      const real = en.enemies.find((e) => e.id === args.id);
      if (!real || !real.mirage) return false;
      return real.mirage.boltsFired > args.prev && real.mirage.boltCount > 0;
    },
    { id, prev: firedBefore },
    { timeout: 5000, polling: 40 },
  );

  const deathRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const before = {
      clones: en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.alive).length,
      cloneGroups: en.group.children.filter((c) => c.name === 'mirage-clone').length,
      boltGroups: en.group.children.filter((c) => c.name === 'mirage-bolt').length,
      boltCount: real.mirage ? real.mirage.boltCount : -1,
    };
    const res = en.damageEnemy(real, 9999, null, real.pos.clone());
    return {
      before,
      res,
      realAlive: real.alive,
      cloneTargetsAfter: en.expTargets.filter((t) => t && t.kind === 'mirage-clone').length,
      cloneGroupsAfter: en.group.children.filter((c) => c.name === 'mirage-clone').length,
      boltGroupsAfter: en.group.children.filter((c) => c.name === 'mirage-bolt').length,
      boltCountAfter: real.mirage ? real.mirage.boltCount : 0,
    };
  }, id);
  assert.equal(deathRes.res.killed, true);
  assert.equal(deathRes.realAlive, false);
  assert.equal(deathRes.before.clones, 2);
  assert.equal(deathRes.before.cloneGroups, 2);
  assert.ok(deathRes.before.boltCount >= 1, `expected an active bolt before death, got ${deathRes.before.boltCount}`);
  assert.ok(deathRes.before.boltGroups >= 1, `expected a bolt mesh before death, got ${deathRes.before.boltGroups}`);
  assert.equal(deathRes.cloneTargetsAfter, 0, 'onDeath removes all clone expTargets');
  assert.equal(deathRes.cloneGroupsAfter, 0, 'onDeath removes clone meshes');
  assert.equal(deathRes.boltGroupsAfter, 0, 'onDeath removes bolt meshes');
  assert.equal(deathRes.boltCountAfter, 0, 'onDeath clears active bolt count');

  await page.waitForFunction(
    (mid) => !window.__BREAKPOINT__.enemies().enemies.some((e) => e.id === mid),
    id,
    { timeout: 2000, polling: 40 },
  );
  const removeRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    return {
      realInList: en.enemies.some((e) => e.id === mid),
      mirageClones: en.expTargets.filter((t) => t && t.kind === 'mirage-clone').length,
      cloneGroups: en.group.children.filter((c) => c.name === 'mirage-clone').length,
      boltGroups: en.group.children.filter((c) => c.name === 'mirage-bolt').length,
    };
  }, id);
  assert.equal(removeRes.realInList, false);
  assert.equal(removeRes.mirageClones, 0);
  assert.equal(removeRes.cloneGroups, 0);
  assert.equal(removeRes.boltGroups, 0);
  pass('real death/onDeath/onRemove clears clones, bolts and expTargets idempotently');

  // Reset cleanup: spawn a fresh Mirage, let it project clones, then reset the enemy system.
  const spawn2 = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const game = bp.game;
    const en = bp.enemies();
    for (let i = en.pending.length - 1; i >= 0; i--) en._removePending(i, false);
    en.spawnTimer = 9999;
    const p = game.player;
    bp.setPlayer(p.pos.x, p.pos.z, 0, 0);
    const id2 = bp.spawnEnemy('mirage', game.player.pos.x, null, game.player.pos.z - 14);
    return id2;
  });
  await page.waitForFunction(
    (mid) => {
      const en = window.__BREAKPOINT__.enemies();
      const real = en.enemies.find((e) => e.id === mid);
      if (!real || !real.mirage) return false;
      return en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.owner === real && t.alive).length === 2;
    },
    spawn2,
    { timeout: 5000, polling: 40 },
  );
  const resetRes = await page.evaluate((mid) => {
    const bp = window.__BREAKPOINT__;
    const en = bp.enemies();
    const real = en.enemies.find((e) => e.id === mid);
    const before = {
      clones: en.expTargets.filter((t) => t && t.kind === 'mirage-clone' && t.alive).length,
      cloneGroups: en.group.children.filter((c) => c.name === 'mirage-clone').length,
    };
    en.reset();
    return {
      before,
      expTargetsAfter: en.expTargets.length,
      cloneGroupsAfter: en.group.children.filter((c) => c.name === 'mirage-clone').length,
      boltGroupsAfter: en.group.children.filter((c) => c.name === 'mirage-bolt').length,
      mirageNulled: real.mirage === null,
      enemiesAfter: en.enemies.length,
    };
  }, spawn2);
  assert.equal(resetRes.before.clones, 2);
  assert.equal(resetRes.before.cloneGroups, 2);
  assert.equal(resetRes.expTargetsAfter, 0, 'reset clears expTargets');
  assert.equal(resetRes.cloneGroupsAfter, 0, 'reset removes clone meshes');
  assert.equal(resetRes.boltGroupsAfter, 0, 'reset removes bolt meshes');
  assert.equal(resetRes.mirageNulled, true, 'reset triggers idempotent onRemove');
  assert.equal(resetRes.enemiesAfter, 0);
  pass('enemy reset clears clone/bolt visuals, expTargets and module pooled state');

  // Let any asynchronous frame errors surface before the final console check.
  await page.waitForTimeout(250);
  assert.deepEqual(errors, [], `expected 0 console/page errors, got:\n${errors.join('\n')}`);
  pass('0 console/page errors');

  console.log(`\nALL MIRAGE CHECKS PASSED (${steps.length} steps)`);
} finally {
  await browser.close();
}
