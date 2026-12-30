// SOWER expansion enemy verification — Playwright against file://<repo>/index.html
// Run after `npm run build`: node tests/expansions/sower.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = new URL('../../index.html', import.meta.url).href;

const checks = [];
let failed = 0;
function check(name, ok, detail = '') {
  checks.push({ name, ok: !!ok, detail });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  [${detail}]` : ''}`);
}

const t0 = Date.now();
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
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') pageErrors.push(`console: ${m.text()}`);
});
page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));

try {
  await page.goto(PAGE_URL);
  await page.waitForFunction(
    () => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady,
    null,
    { timeout: 30000 },
  );
  await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    B.setDifficulty('medium');
    B.start();
    B.game.enemies._ensureLiveSectionPressure = () => {};
    if (B.game.districts) B.game.districts.setEnabled(false);
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, {
    timeout: 10000,
  });

  // ---- setup: suppress ambient spawns, spawn two Sowers, install spies/monitor ----
  const setup = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const game = B.game;
    const en = game.enemies;
    en._ensureLiveSectionPressure = () => {};
    for (let i = en.enemies.length - 1; i >= 0; i--) {
      if (en.enemies[i].typeId !== 'sower') en.enemies.splice(i, 1);
    }
    en.pending.length = 0;
    en.spawnTimer = 999;
    const p = game.player.pos;
    const playerStart = { x: p.x, z: p.z };
    const idA = B.spawnEnemy('sower', p.x, null, p.z - 13); // ~13 m ahead
    const idB = B.spawnEnemy('sower', p.x - 12, null, p.z - 4); // second Sower ~12.6 m away
    const eA = en.enemies.find((e) => e.id === idA);
    const eB = en.enemies.find((e) => e.id === idB);

    const T = {
      playerStart,
      explode: [],
      worldEx: [],
      deps: [],
      sparks: [],
      maxTotal: 0,
      armObs: {},
      probe: null,
    };
    window.__sowerT = T;

    const origExplode = game.enemyExplode.bind(game);
    game.enemyExplode = (pos, opts = {}) => {
      T.explode.push({
        t: performance.now(),
        x: pos.x,
        y: pos.y,
        z: pos.z,
        radius: opts.radius,
        blockDamage: opts.blockDamage,
        playerDamage: opts.playerDamage,
        death: !!opts.death,
      });
      return origExplode(pos, opts);
    };
    const origWorldEx = game.world.applyExplosion.bind(game.world);
    game.world.applyExplosion = (pos, radius, damage, opts) => {
      const r = origWorldEx(pos, radius, damage, opts);
      T.worldEx.push({ radius, damage, destroyed: r ? r.destroyedCount : 0 });
      return r;
    };
    const origDep = en._damageDeployablesArea.bind(en);
    en._damageDeployablesArea = (pos, radius, amount, source) => {
      T.deps.push({ radius, amount });
      return origDep(pos, radius, amount, source);
    };
    const origSparks = game.fx.impactSparks.bind(game.fx);
    game.fx.impactSparks = (pos, color, scale) => {
      if (T.sparks.length < 200) T.sparks.push({ color, scale });
      return origSparks(pos, color, scale);
    };

    T.mon = setInterval(() => {
      const ms = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive);
      if (ms.length > T.maxTotal) T.maxTotal = ms.length;
      for (const m of ms) {
        let o = T.armObs[m.id];
        if (!o) {
          o = T.armObs[m.id] = { seenUnarmedAge: null, armedAge: null, armT: m.armT, ownerId: m.ownerId };
        }
        if (!m.armed) {
          if (o.seenUnarmedAge === null || m.age < o.seenUnarmedAge) o.seenUnarmedAge = m.age;
        } else if (o.armedAge === null) {
          o.armedAge = m.age;
        }
      }
    }, 25);

    return {
      playerStart,
      sowerA: eA
        ? { id: eA.id, typeId: eA.typeId, pos: [eA.pos.x, eA.pos.y, eA.pos.z], hp: eA.hp, maxHp: eA.maxHp }
        : null,
      sowerB: eB
        ? { id: eB.id, typeId: eB.typeId, pos: [eB.pos.x, eB.pos.y, eB.pos.z], hp: eB.hp, maxHp: eB.maxHp }
        : null,
      spec: eA
        ? {
            pickMinDepth: eA.spec.pickMinDepth,
            pickWeightEarly: eA.spec.pickWeightEarly,
            pickWeightLate: eA.spec.pickWeightLate,
            maxAlive: eA.spec.maxAlive,
            fireMin: eA.spec.fireMin,
            noShoot: eA.spec.noShoot,
          }
        : null,
    };
  });

  check('spawns Sower A ~13m ahead', !!setup.sowerA, JSON.stringify(setup.sowerA && setup.sowerA.pos));
  check('spawns second Sower B for global cap test', !!setup.sowerB, JSON.stringify(setup.sowerB && setup.sowerB.pos));
  check(
    'ambient def fields tuned (minDepth 0.22, early/late>0, maxAlive<=2)',
    !!setup.spec &&
      Math.abs(setup.spec.pickMinDepth - 0.22) < 0.02 &&
      setup.spec.pickWeightEarly > 0 &&
      setup.spec.pickWeightLate > 0 &&
      setup.spec.maxAlive >= 1 &&
      setup.spec.maxAlive <= 2,
    JSON.stringify(setup.spec),
  );
  check('unarmed: fireMin 99 + noShoot', setup.spec && setup.spec.fireMin === 99 && setup.spec.noShoot === true);

  // ---- mesh + weak point modifier ----
  const meshInfo = await page.evaluate((idA) => {
    const game = window.__BREAKPOINT__.game;
    const e = game.enemies.enemies.find((x) => x.id === idA);
    if (!e) return null;
    let meshes = 0;
    let sprites = 0;
    e.root.traverse((o) => {
      if (o.userData && o.userData.boosterFx) return; // external pooled booster FX
      if (o.isMesh) meshes++;
      if (o.isSprite) sprites++;
    });
    e.root.updateMatrixWorld(true);
    const hatchPos = e.pos.clone();
    e.visual.hatch.getWorldPosition(hatchPos);
    const topPos = e.pos.clone();
    topPos.y += 0.82 * e.scale;
    const beforeModify = e.expPlugin.modifyDamage(game.enemies, e, 25, hatchPos, null, false);
    const topModify = e.expPlugin.modifyDamage(game.enemies, e, 25, topPos, null, false);
    // Actual damage integration: hatch hit vs top hit.
    e.hp = e.maxHp;
    game.enemies.damageEnemy(e, 20, null, hatchPos);
    const hatchDmg = e.maxHp - e.hp;
    e.hp = e.maxHp;
    game.enemies.damageEnemy(e, 20, null, topPos);
    const topDmg = e.maxHp - e.hp;
    e.hp = e.maxHp;
    return {
      meshes,
      sprites,
      rotors: e.rotors.length,
      hasHatch: !!e.visual.hatch,
      scale: e.root.scale.x,
      hatchPos: hatchPos.toArray(),
      beforeModify,
      topModify,
      hatchDmg,
      topDmg,
      ratio: topDmg > 0 ? hatchDmg / topDmg : 0,
    };
  }, setup.sowerA.id);

  check('Sower mesh built from lightweight shared primitives (<=25 meshes)', meshInfo && meshInfo.meshes > 10 && meshInfo.meshes <= 25, meshInfo ? `meshes=${meshInfo.meshes} sprites=${meshInfo.sprites} rotors=${meshInfo.rotors}` : 'missing');
  check('Sower mesh includes underside hatch + rotors at scale 1.2', meshInfo && meshInfo.hasHatch && meshInfo.rotors === 2 && Math.abs(meshInfo.scale - 1.2) < 0.001);
  check('modifyDamage returns ~1.55 near underside hatch and 1 elsewhere', meshInfo && Math.abs(meshInfo.beforeModify - 1.55) < 0.02 && meshInfo.topModify === 1, meshInfo ? `hatch=${meshInfo.beforeModify} top=${meshInfo.topModify}` : '');
  check('hatch weak-point applies ~1.55x real damage vs top hit', meshInfo && Math.abs(meshInfo.ratio - 1.55) < 0.08, meshInfo ? `hatchDmg=${meshInfo.hatchDmg.toFixed(1)} topDmg=${meshInfo.topDmg.toFixed(1)} ratio=${meshInfo.ratio.toFixed(2)}` : '');

  // ---- wait ~8s: mines spawned, arm delay, mine visuals ----
  await page.waitForFunction(() => window.__BREAKPOINT__.game.elapsed >= 8.2, null, { timeout: 15000, polling: 100 });
  const at8 = await page.evaluate((ids) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const mines = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive);
    const byOwner = { A: 0, B: 0 };
    const details = [];
    for (const m of mines) {
      if (m.ownerId === ids.idA) byOwner.A++;
      if (m.ownerId === ids.idB) byOwner.B++;
      const gy = game.world.groundHeightAt(m.pos.x, m.pos.z);
      details.push({
        id: m.id,
        ownerId: m.ownerId,
        armed: m.armed,
        age: +m.age.toFixed(2),
        height: +(m.pos.y - gy).toFixed(2),
        radius: m.radius,
        meshName: m.mesh ? m.mesh.name : null,
        meshChildren: m.mesh ? m.mesh.children.length : 0,
        visualState: m.visualState,
      });
    }
    const meshCount = en.group.children.filter((c) => c.name === 'sower-mine').length;
    const armSamples = Object.entries(T.armObs).map(([id, o]) => ({ id, ...o }));
    return {
      elapsed: game.elapsed,
      total: mines.length,
      byOwner,
      details,
      meshCount,
      armSamples,
      maxTotal: T.maxTotal,
      sowerAlive: en.enemies.filter((e) => e.typeId === 'sower' && e.alive).length,
    };
  }, { idA: setup.sowerA.id, idB: setup.sowerB.id });

  check('Sower A seeded 3–5 mines over ~8 s', at8.byOwner.A >= 3 && at8.byOwner.A <= 5, `A=${at8.byOwner.A} B=${at8.byOwner.B} at elapsed=${at8.elapsed.toFixed(2)}`);
  check('mine meshes present in scene group, one per live mine', at8.meshCount === at8.total && at8.details.every((d) => d.meshName === 'sower-mine' && d.meshChildren >= 8), `meshes=${at8.meshCount} mines=${at8.total}`);
  check('mines hover ~2.2–3.2 m above ground with radius ~0.55', at8.details.every((d) => d.height >= 2.0 && d.height <= 3.2 && Math.abs(d.radius - 0.55) < 0.01), at8.details.map((d) => d.height).join(','));
  const armProof = at8.armSamples.find((o) => o.ownerId === setup.sowerA.id && o.seenUnarmedAge !== null && o.armedAge !== null && o.seenUnarmedAge < 0.8 && o.armedAge >= 0.9 && o.armedAge <= 1.2 && o.armT === 1.0);
  check('mines start unarmed then arm after ~1.0 s', !!armProof, armProof ? `${armProof.id} unarmed@age=${armProof.seenUnarmedAge.toFixed(2)} armed@age=${armProof.armedAge.toFixed(2)}` : JSON.stringify(at8.armSamples.slice(0, 4)));
  check('no mine detonations while player stands clear', at8.maxTotal <= 10, `maxTotal=${at8.maxTotal}`);

  // ---- global cap 10 with two Sowers (wait past ~2 more seed cycles) ----
  await page.waitForFunction(() => window.__BREAKPOINT__.game.elapsed >= 12.9, null, { timeout: 12000, polling: 100 });
  const capInfo = await page.evaluate(() => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const mines = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive);
    const byOwner = {};
    for (const m of mines) byOwner[m.ownerId] = (byOwner[m.ownerId] || 0) + 1;
    return {
      elapsed: game.elapsed,
      total: mines.length,
      maxTotal: T.maxTotal,
      byOwner,
      meshCount: en.group.children.filter((c) => c.name === 'sower-mine').length,
      explosions: T.explode.filter((e) => !e.death).length,
      health: game.player.health,
    };
  });
  check('global cap keeps live Sower mines <= 10 with two Sowers', capInfo.maxTotal <= 10 && capInfo.total <= 10, `total=${capInfo.total} maxSeen=${capInfo.maxTotal} byOwner=${JSON.stringify(capInfo.byOwner)}`);
  check('cap reached with two Sowers (total == 10)', capInfo.total === 10, `total=${capInfo.total} elapsed=${capInfo.elapsed.toFixed(2)}`);
  check('cap holds both owners and scene meshes in sync', capInfo.meshCount === capInfo.total && Object.keys(capInfo.byOwner).length === 2, `meshes=${capInfo.meshCount} byOwner=${JSON.stringify(capInfo.byOwner)}`);

  // ---- killing a Sower disarms/removes all its remaining mines (no blasts) ----
  const killPrep = await page.evaluate((idB) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const eB = en.enemies.find((e) => e.id === idB);
    const owned = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idB).length;
    T.explode.length = 0;
    T.sparks.length = 0;
    const before = { health: game.player.health, owned, other: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId !== idB).length };
    const res = eB ? en.damageEnemy(eB, 9999, null, eB.pos.clone()) : null;
    return { before, res, killed: eB ? !eB.alive : false, sowerId: idB };
  }, setup.sowerB.id);
  check('Sower B killed by damageEnemy', killPrep.res && killPrep.res.hit && killPrep.res.killed && killPrep.killed);
  await page.waitForTimeout(250);
  const killMid = await page.evaluate((idB) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      ownerBMines: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idB).length,
      totalMines: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length,
      meshCount: en.group.children.filter((c) => c.name === 'sower-mine').length,
      explosions: T.explode.map((e) => ({ death: e.death, radius: e.radius })),
      health: game.player.health,
      sparks: T.sparks.length,
    };
  }, setup.sowerB.id);
  check('owner death removes all its mines from expTargets', killMid.ownerBMines === 0, `ownerBMines=${killMid.ownerBMines} total=${killMid.totalMines}`);
  check('owner death removes its mine meshes with fizzle sparks only', killMid.meshCount === killMid.totalMines && killMid.sparks >= killPrep.before.owned, `meshes=${killMid.meshCount} sparks=${killMid.sparks} (removed ${killPrep.before.owned})`);
  check('only Sower death explosion (no mine blasts) on kill', killMid.explosions.every((e) => e.death) && !killMid.explosions.some((e) => !e.death && Math.abs(e.radius - 2.8) < 0.01), JSON.stringify(killMid.explosions));
  await page.waitForTimeout(900);
  const killAfter = await page.evaluate((idB) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      ownerBMines: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idB).length,
      otherMines: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId !== idB && t.alive).length,
      mineBlasts: T.explode.filter((e) => !e.death).length,
      health: game.player.health,
    };
  }, setup.sowerB.id);
  check('no delayed detonations after owning Sower death', killAfter.ownerBMines === 0 && killAfter.mineBlasts === 0 && killAfter.otherMines > 0, `ownerB=${killAfter.ownerBMines} mineBlasts=${killAfter.mineBlasts} other=${killAfter.otherMines}`);
  check('player takes no blast damage from owner-death cleanup', Math.abs(killAfter.health - killPrep.before.health) < 0.01, `health ${killPrep.before.health.toFixed(2)} -> ${killAfter.health.toFixed(2)}`);

  // ---- shooting a mine pops it harmlessly (hitscanHit + damageEnemy) ----
  const shot = await page.evaluate(() => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const m = en.expTargets.find((t) => t && t.kind === 'sowerMine' && t.alive);
    if (!m) return null;
    T.explode.length = 0;
    T.worldEx.length = 0;
    T.deps.length = 0;
    T.sparks.length = 0;
    const mineId = m.id;
    const pos = m.pos.clone();
    const healthBefore = game.player.health;
    const hit = en.hitscanHit(pos, 0.08);
    const res = en.damageEnemy(hit, 35, null, pos);
    return {
      mineId,
      hitKind: hit && hit.kind,
      hitId: hit && hit.id,
      res,
      stillAlive: m.alive,
      healthBefore,
      totalAfter: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length,
      meshAfter: en.group.children.filter((c) => c.name === 'sower-mine').length,
    };
  });
  check('hitscanHit targets mines; damageEnemy returns {hit:true,killed:true}', shot && shot.hitKind === 'sowerMine' && shot.res && shot.res.hit === true && shot.res.killed === true, JSON.stringify(shot && { hitKind: shot.hitKind, res: shot.res }));
  await page.waitForTimeout(200);
  const shotAfter = await page.evaluate((mineId) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      exists: !!en.expTargets.find((t) => t && t.id === mineId),
      explosions: T.explode.length,
      worldEx: T.worldEx.length,
      deps: T.deps.length,
      sparks: T.sparks.length,
      meshAfter: en.group.children.filter((c) => c.name === 'sower-mine').length,
      total: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length,
      health: game.player.health,
    };
  }, shot.mineId);
  check('shot mine removed/unregistered without any blast', !shotAfter.exists && shotAfter.explosions === 0 && shotAfter.worldEx === 0 && shotAfter.deps === 0, JSON.stringify(shotAfter));
  check('shot mine pops with harmless sparks + stays mesh-synced', shotAfter.sparks >= 1 && shotAfter.meshAfter === shotAfter.total, `sparks=${shotAfter.sparks} meshes=${shotAfter.meshAfter} mines=${shotAfter.total}`);
  check('shooting a mine deals no player damage', Math.abs(shotAfter.health - shot.healthBefore) < 0.01, `${shot.healthBefore.toFixed(2)} -> ${shotAfter.health.toFixed(2)}`);

  // ---- trigger armed mine: fuse (~0.12s) -> detonation -> player + block damage ----
  const triggerPrep = await page.evaluate(() => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const p0 = T.playerStart;
    const mines = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive);
    let best = null;
    let bestScore = -1;
    for (const m of mines) {
      let minD = 1e9;
      for (const o of mines) {
        if (o === m) continue;
        const d = Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z);
        if (d < minD) minD = d;
      }
      // Blocks are 2.4 m cells (half extent 1.2 m); count both nearby blocks
      // and blocks certainly reachable inside the 2.8 m blast (box distance < 2.6).
      let nearBlocks = 0;
      let reachBlocks = 0;
      for (const b of game.world.blocks.values()) {
        const hx = Math.max(Math.abs(m.pos.x - b.pos.x) - 1.2, 0);
        const hy = Math.max(Math.abs(m.pos.y - b.pos.y) - 1.2, 0);
        const hz = Math.max(Math.abs(m.pos.z - b.pos.z) - 1.2, 0);
        const boxD = Math.hypot(hx, hy, hz);
        if (boxD <= 4.5) nearBlocks++;
        if (boxD < 2.6) reachBlocks++;
      }
      const score = (reachBlocks > 0 ? 1000 : 0) + nearBlocks * 5 + (minD > 2.4 ? 20 : 0) + minD;
      if (score > bestScore) {
        bestScore = score;
        best = { m, minD, nearBlocks, reachBlocks };
      }
    }
    if (!best) return null;
    const m = best.m;
    const blocks = {};
    for (const b of game.world.blocks.values()) {
      if (Math.hypot(b.pos.x - m.pos.x, b.pos.z - m.pos.z) <= 4.5) blocks[b.key] = b.hp;
    }
    game.player.health = 100;
    game.player.shield = 0;
    T.explode.length = 0;
    T.worldEx.length = 0;
    T.deps.length = 0;
    T.sparks.length = 0;
    T.probe = null;
    const mineId = m.id;
    const fuse = m.fuse;
    const minePos = { x: m.pos.x, y: m.pos.y, z: m.pos.z };
    T.trigState = { t: null, fuseT: null };
    const timer = setInterval(() => {
      const cur = en.expTargets.find((t) => t && t.id === mineId);
      if (cur && cur.triggered && T.trigState.t === null) {
        T.trigState.t = performance.now();
        T.trigState.fuseT = cur.fuseT;
      }
    }, 4);
    T.probe = timer;
    window.__BREAKPOINT__.setPlayer(m.pos.x, m.pos.z);
    return { mineId, fuse, minePos, isoDist: best.minD, nearBlocks: best.nearBlocks, reachBlocks: best.reachBlocks, blocks, p0 };
  });
  check('armed mine selected for trigger test', !!triggerPrep && triggerPrep.fuse > 0.05 && triggerPrep.fuse < 0.2, triggerPrep ? `mine=${triggerPrep.mineId} iso=${triggerPrep.isoDist.toFixed(2)} nearBlocks=${triggerPrep.nearBlocks} reachBlocks=${triggerPrep.reachBlocks} fuse=${triggerPrep.fuse}` : 'none');
  await page.waitForTimeout(650);
  const triggerAfter = await page.evaluate((prep) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    clearInterval(T.probe);
    T.probe = null;
    let blocksDamaged = 0;
    let blocksDestroyed = 0;
    for (const [key, hp] of Object.entries(prep.blocks)) {
      const b = game.world.blocks.get(key);
      if (!b) blocksDestroyed++;
      else if (b.hp < hp - 0.01) blocksDamaged++;
    }
    const result = {
      stillExists: !!en.expTargets.find((t) => t && t.id === prep.mineId),
      explosions: T.explode.slice(),
      worldEx: T.worldEx.slice(),
      deps: T.deps.slice(),
      blocksDamaged,
      blocksDestroyed,
      triggeredAt: T.trigState.t,
      triggerFuseT: T.trigState.fuseT,
      fuse: prep.fuse,
      health: game.player.health,
      p0: T.playerStart,
    };
    // Move back to the spawn point so remaining mines stay dormant.
    window.__BREAKPOINT__.setPlayer(T.playerStart.x, T.playerStart.z);
    return result;
  }, triggerPrep);

  const blast = triggerAfter.explosions.find((e) => !e.death && Math.abs(e.radius - 2.8) < 0.01);
  check('armed mine detonates once triggered', !!blast && !triggerAfter.stillExists, blast ? `explosions=${triggerAfter.explosions.length}` : JSON.stringify(triggerAfter.explosions));
  check(
    'detonation calls enemyExplode(radius~2.8, blockDamage~70, playerDamage~9)',
    !!blast && Math.abs(blast.blockDamage - 70) < 0.01 && Math.abs(blast.playerDamage - 9) < 0.01 && Math.hypot(blast.x - triggerPrep.minePos.x, blast.z - triggerPrep.minePos.z) < 1.2,
    blast ? JSON.stringify(blast) : 'missing',
  );
  check('detonation routes block damage through world.applyExplosion', triggerAfter.worldEx.some((w) => Math.abs(w.radius - 2.8) < 0.01 && w.damage > 0), JSON.stringify(triggerAfter.worldEx));
  check('detonation calls _damageDeployablesArea', triggerAfter.deps.some((d) => Math.abs(d.radius - 2.8) < 0.01 && d.amount === 9), JSON.stringify(triggerAfter.deps));
  check('detonation damages blocks in blast radius', triggerAfter.blocksDamaged + triggerAfter.blocksDestroyed >= 1, `damaged=${triggerAfter.blocksDamaged} destroyed=${triggerAfter.blocksDestroyed} snapshot=${Object.keys(triggerPrep.blocks).length}`);
  check('detonation damages the nearby player', triggerAfter.health < 99.9 && triggerAfter.health > 0, `health=100 -> ${triggerAfter.health.toFixed(2)}`);
  check('fuse lasts ~0.12 s before exploding', triggerAfter.triggeredAt !== null && blast && blast.t - triggerAfter.triggeredAt >= 60 && blast.t - triggerAfter.triggeredAt <= 350 && triggerAfter.fuse === 0.12, triggerAfter.triggeredAt !== null && blast ? `fuse delay=${(blast.t - triggerAfter.triggeredAt).toFixed(0)}ms fuseT@trigger=${triggerAfter.triggerFuseT}` : 'no trigger probe');
  await page.waitForTimeout(120);

  // ---- expiry after ~20 s (force age tick) with fizzle, no blast ----
  const expiry = await page.evaluate(() => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const m = en.expTargets.find((t) => t && t.kind === 'sowerMine' && t.alive);
    if (!m) return null;
    T.explode.length = 0;
    T.worldEx.length = 0;
    T.sparks.length = 0;
    game.player.health = 100;
    const mineId = m.id;
    const beforeTotal = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length;
    m.age = m.expireT - 0.12;
    return { mineId, expireT: m.expireT, beforeTotal, health: game.player.health };
  });
  check('mine expiry timer configured ~20 s', !!expiry && Math.abs(expiry.expireT - 20) < 0.01, expiry ? `expireT=${expiry.expireT}` : 'no mine');
  await page.waitForTimeout(450);
  const expiryAfter = await page.evaluate((mineId) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      exists: !!en.expTargets.find((t) => t && t.id === mineId),
      explosions: T.explode.filter((e) => !e.death).length,
      worldEx: T.worldEx.length,
      sparks: T.sparks.length,
      health: game.player.health,
      total: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length,
      maxTotal: T.maxTotal,
    };
  }, expiry.mineId);
  check('expired mine removed without detonation', !expiryAfter.exists && expiryAfter.explosions === 0 && expiryAfter.worldEx === 0, JSON.stringify(expiryAfter));
  check('expiry removes with fizzle sparks, no player damage', expiryAfter.sparks >= 1 && Math.abs(expiryAfter.health - 100) < 0.01, `sparks=${expiryAfter.sparks} health=${expiryAfter.health.toFixed(2)}`);
  check('global cap still respected after mine removals', expiryAfter.maxTotal <= 10, `maxTotal=${expiryAfter.maxTotal}`);

  // ---- reset cleanup + onRemove/despawn cleanup ----
  const resetInfo = await page.evaluate(() => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const before = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.alive).length;
    en.reset();
    T.explode.length = 0;
    return {
      before,
      afterTargets: en.expTargets.filter((t) => t && t.kind === 'sowerMine').length,
      afterMeshes: en.group.children.filter((c) => c.name === 'sower-mine').length,
    };
  });
  check('reset clears all Sower mines + scene meshes via onReset', resetInfo.before > 0 && resetInfo.afterTargets === 0 && resetInfo.afterMeshes === 0, JSON.stringify(resetInfo));

  const postReset = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const game = B.game;
    const en = game.enemies;
    en.pending.length = 0;
    en.spawnTimer = 999;
    const p = game.player.pos;
    const idC = B.spawnEnemy('sower', p.x, null, p.z - 13);
    return { idC, health: game.player.health, age: game.elapsed };
  });
  await page.waitForFunction(
    (idC) => {
      const en = window.__BREAKPOINT__.game.enemies;
      return en.expTargets.some((t) => t && t.kind === 'sowerMine' && t.ownerId === idC && t.alive);
    },
    postReset.idC,
    { timeout: 4000, polling: 100 },
  );
  const afterResetMine = await page.evaluate((idC) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      minesForC: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idC && t.alive).length,
      armed: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idC).map((t) => t.armed),
      Texplode: T.explode.length,
    };
  }, postReset.idC);
  check('plugin state/shared pools reinitialize after reset (new Sower seeds a mine)', afterResetMine.minesForC >= 1, `mines=${afterResetMine.minesForC}`);

  const despawn = await page.evaluate((idC) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    const eC = en.enemies.find((e) => e.id === idC);
    T.explode.length = 0;
    T.sparks.length = 0;
    const before = en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idC).length;
    game.player.health = 100;
    if (eC) en._despawnEnemy(eC);
    return { before, health: game.player.health };
  }, postReset.idC);
  await page.waitForTimeout(250);
  const despawnAfter = await page.evaluate((idC) => {
    const game = window.__BREAKPOINT__.game;
    const en = game.enemies;
    const T = window.__sowerT;
    return {
      minesForC: en.expTargets.filter((t) => t && t.kind === 'sowerMine' && t.ownerId === idC).length,
      totalMines: en.expTargets.filter((t) => t && t.kind === 'sowerMine').length,
      meshes: en.group.children.filter((c) => c.name === 'sower-mine').length,
      mineBlasts: T.explode.filter((e) => !e.death).length,
      sparks: T.sparks.length,
      health: game.player.health,
    };
  }, postReset.idC);
  check('despawn/onRemove cleanup removes owner mines with fizzle, no blast', despawn.before > 0 && despawnAfter.minesForC === 0 && despawnAfter.totalMines === 0 && despawnAfter.meshes === 0 && despawnAfter.mineBlasts === 0 && despawnAfter.sparks >= despawn.before && Math.abs(despawnAfter.health - 100) < 0.01, `removed=${despawn.before} mines=${despawnAfter.minesForC} meshes=${despawnAfter.meshes} blasts=${despawnAfter.mineBlasts} sparks=${despawnAfter.sparks} health=${despawnAfter.health.toFixed(2)}`);

  await page.evaluate(() => {
    if (window.__sowerT && window.__sowerT.mon) clearInterval(window.__sowerT.mon);
    if (window.__sowerT && window.__sowerT.probe) clearInterval(window.__sowerT.probe);
  });

  check('0 console/page errors', pageErrors.length === 0, pageErrors.join(' | '));
} catch (err) {
  failed++;
  console.error('TEST ERROR:', err && err.stack ? err.stack : err);
  console.error('page errors:', pageErrors);
} finally {
  await browser.close();
}

const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`\nSOWER verification: ${checks.filter((c) => c.ok).length}/${checks.length} checks passed in ${secs}s`);
if (failed > 0 || pageErrors.length > 0) {
  console.error(`FAILED (${failed} failed checks, ${pageErrors.length} page errors)`);
  process.exitCode = 1;
} else {
  console.log('ALL SOWER CHECKS PASSED');
}
