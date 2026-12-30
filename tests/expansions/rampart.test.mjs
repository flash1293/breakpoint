// Playwright verification for the RAMPART ENGINEER expansion enemy.
// Run after `npm run build`: node tests/expansions/rampart.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL = 'file://' + path.join(ROOT, 'index.html');

const checks = [];
function check(label, ok, detail = '') {
  checks.push({ label, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  return !!ok;
}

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
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

let failed = false;
try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, {
    timeout: 30000,
  });
  await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    b.setDifficulty('medium');
    b.start();
    b.game.enemies._ensureLiveSectionPressure = () => {};
    if (b.game.districts) b.game.districts.setEnabled(false);
  });
  await page.waitForTimeout(400);

  const clearAmbient = async () => {
    await page.evaluate(() => {
      const en = window.__BREAKPOINT__.game.enemies;
      en.spawnTimer = 1e9;
      while (en.pending.length) en._removePending(en.pending.length - 1, false);
      for (const e of en.enemies) {
        if (e.alive && typeof en._despawnEnemy === 'function') en._despawnEnemy(e);
      }
    });
    await page.waitForTimeout(80);
  };
  await clearAmbient();

  // =========================================================================
  // Phase A — single Rampart: telegraph, solid barricade, hitscan, weakness,
  // pushout, explosion damage, break cleanup and no generic shots.
  // =========================================================================
  const spawnInfo = await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    window.__rt = {};
    b.setPlayer(4, 58, 0, 0);
    const id = b.spawnEnemy('rampart', 4, null, 46);
    window.__rt.r1Id = id;
    return { id, state: b.state().state, difficulty: b.state().difficulty };
  });
  check('spawnId', spawnInfo.id != null && spawnInfo.id > 0, JSON.stringify(spawnInfo));
  check('statePlaying', spawnInfo.state === 'playing' && spawnInfo.difficulty === 'medium', spawnInfo.state);

  // Wait for the visible build telegraph (rising wireframe, not yet an expTarget).
  await page.waitForFunction(
    () => {
      const en = window.__BREAKPOINT__.game.enemies;
      const r1 = en.enemies.find((e) => e.id === window.__rt.r1Id);
      const b = r1 && r1.rampartBuilding;
      return !!(b && b.state === 'building' && b.group && b.group.parent && b.wirePanel && b.wirePanel.visible);
    },
    null,
    { timeout: 6000 },
  );
  const telegraph = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const r1 = en.enemies.find((e) => e.id === window.__rt.r1Id);
    const b = r1.rampartBuilding;
    const p = g.player.pos;
    return {
      buildDur: b.buildDur,
      buildT: b.buildT,
      wireVisible: b.wirePanel.visible,
      panelVisible: b.panel.visible,
      riseY: b.rise.scale.y,
      groupName: b.group.name,
      groupVisible: b.group.visible,
      parentIsEnemies: b.group.parent === en.group,
      targetNull: b.target === null,
      expCount: en.expTargets.filter((t) => t.kind === 'rampart_barricade').length,
      activeList: en._rampartBarricades.length,
      playerDist: Math.hypot(b.x - p.x, b.z - p.z),
      fireMin: r1.spec.fireMin,
      fireMax: r1.spec.fireMax,
      noShoot: r1.spec.noShoot === true,
    };
  });
  check('telegraphState', telegraph.buildDur >= 1.0 && telegraph.buildDur <= 1.4, `buildDur=${telegraph.buildDur}`);
  check('telegraphVisible', telegraph.wireVisible && telegraph.groupVisible && telegraph.parentIsEnemies, JSON.stringify({ w: telegraph.wireVisible, p: telegraph.parentIsEnemies }));
  check('telegraphRising', telegraph.riseY < 1 && telegraph.buildT >= 0 && telegraph.buildT < telegraph.buildDur, `rise=${telegraph.riseY.toFixed(2)} t=${telegraph.buildT.toFixed(2)}`);
  check('telegraphNotTarget', telegraph.targetNull && telegraph.expCount === 0 && telegraph.activeList === 1, JSON.stringify({ expCount: telegraph.expCount, active: telegraph.activeList }));
  check('defNoShoot', telegraph.noShoot && telegraph.fireMin >= 99 && telegraph.fireMax >= 99, JSON.stringify({ noShoot: telegraph.noShoot, fireMin: telegraph.fireMin, fireMax: telegraph.fireMax }));

  // Wait for the solid expTarget + mesh.
  await page.waitForFunction(
    () => {
      const en = window.__BREAKPOINT__.game.enemies;
      const t = en.expTargets.find((x) => x.kind === 'rampart_barricade' && x.alive);
      return !!(t && t.mesh && t.mesh.parent);
    },
    null,
    { timeout: 5000 },
  );
  const solid = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const r1 = en.enemies.find((e) => e.id === window.__rt.r1Id);
    const t = en.expTargets.find((x) => x.kind === 'rampart_barricade' && x.alive);
    const b = en._rampartBarricades.find((x) => x.target === t);
    window.__rt.target = t;
    window.__rt.bar = b;
    window.__rt.r1 = r1;
    window.__rt.spec = {
      pickMinDepth: r1.spec.pickMinDepth,
      pickWeightEarly: r1.spec.pickWeightEarly,
      pickWeightLate: r1.spec.pickWeightLate,
      maxAlive: r1.spec.maxAlive,
      noShoot: r1.spec.noShoot === true,
    };
    const w = g.world;
    const p = g.player.pos;
    const dRTx = p.x - r1.pos.x;
    const dRTz = p.z - r1.pos.z;
    const dRBx = t.pos.x - r1.pos.x;
    const dRBz = t.pos.z - r1.pos.z;
    const along = (dRBx * dRTx + dRBz * dRTz) / (dRTx * dRTx + dRTz * dRTz);
    const checkPt = t.pos.clone();
    let meshCount = 0;
    t.mesh.traverse((o) => {
      if (o.isMesh) meshCount++;
    });
    return {
      id: t.id,
      kind: t.kind,
      alive: t.alive,
      isExpTarget: t.isExpTarget === true,
      hp: t.hp,
      maxHp: t.maxHp,
      radius: t.radius,
      inTargets: en.expTargets.includes(t),
      barricadeTargets: en.expTargets.filter((x) => x.kind === 'rampart_barricade').length,
      meshParentIsEnemies: t.mesh.parent === en.group,
      meshVisible: t.mesh.visible === true,
      meshCount,
      riseChildren: b.rise.children.length,
      meshName: t.mesh.name,
      panelVisible: b.panel.visible === true && b.wirePanel.visible === false,
      riseY: b.rise.scale.y,
      state: b.state,
      ownerIsR1: b.owner === r1 && r1.rampartOwned.includes(b) && r1.rampartOwned.length === 1,
      pos: [+t.pos.x.toFixed(2), +t.pos.y.toFixed(2), +t.pos.z.toFixed(2)],
      between: along > 0.02 && along < 0.98,
      along: +along.toFixed(2),
      playerDist: +Math.hypot(t.pos.x - p.x, t.pos.z - p.z).toFixed(2),
      placedOnLoaded: w.isLoadedAt(t.pos.x, t.pos.z),
      notInCanal: !w.inCanal(t.pos.x, t.pos.z),
      groundOk: w.groundHeightAt(t.pos.x, t.pos.z) >= -0.15,
      blockHit: !!w.sphereHit(checkPt, 0.3),
      projectiles: en.projectiles.length,
      r1Hp: r1.hp,
      playerHealth: g.player.health,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
    };
  });
  check('solidTargetRegistered', solid.alive && solid.isExpTarget && solid.inTargets && solid.barricadeTargets === 1, `${solid.id} hp=${solid.hp}`);
  check('solidTargetKindFields', solid.kind === 'rampart_barricade' && solid.ownerIsR1, `radius=${solid.radius}`);
  check('solidTargetHpRadius', solid.hp === 140 && solid.maxHp === 140 && solid.radius >= 1.3 && solid.radius <= 1.55, `hp=${solid.hp}/${solid.maxHp} r=${solid.radius}`);
  check('solidMeshVisible', solid.meshParentIsEnemies && solid.meshVisible && solid.meshCount >= 10 && solid.riseChildren >= 10 && solid.meshName === 'rampart_barricade', `meshes=${solid.meshCount} panels=${solid.riseChildren}`);
  check('solidPanelVisual', solid.panelVisible && solid.riseY > 0.99 && solid.state === 'solid' && solid.groupMeshes === 1, `rise=${solid.riseY}`);
  check('placedBetweenAndClear', solid.between && solid.playerDist >= 2.5 && solid.placedOnLoaded && solid.notInCanal && solid.groundOk && !solid.blockHit, `along=${solid.along} playerDist=${solid.playerDist} pos=${solid.pos}`);
  check('noGenericShots', solid.projectiles === 0 && solid.r1Hp > 0, `projectiles=${solid.projectiles} r1Hp=${solid.r1Hp}`);

  // hitscanHit / projectileHit resolve to the barricade expTarget (center + panel offset).
  const hits = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const t = window.__rt.target;
    const center = en.hitscanHit(t.pos, 0.06);
    const off = t.pos.clone();
    off.x += 0.55;
    off.y -= 0.45;
    const offset = en.hitscanHit(off, 0.06);
    const proj = en.projectileHit(t.pos.clone(), 0.2);
    return {
      centerIsTarget: center === t,
      offsetIsTarget: offset === t,
      offsetDist: Math.hypot(0.55, 0.45),
      projIsTarget: proj === t,
    };
  });
  check('hitscanBarricade', hits.centerIsTarget && hits.offsetIsTarget, `offsetDist=${hits.offsetDist.toFixed(2)}`);
  check('projectileBarricade', hits.projIsTarget);

  // Backpack fabricator weak point: ~1.65x near the rear fabricator, 1.0x on the hull.
  const weak = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r1 = window.__rt.r1;
    const zero = r1.pos.clone().set(0, 0, 0);
    const hp0 = r1.hp;
    const bodyPos = r1.pos.clone();
    const bodyRes = en.damageEnemy(r1, 10, zero, bodyPos);
    const hp1 = r1.hp;
    const bp = r1.backpackWorld.clone();
    const weakRes = en.damageEnemy(r1, 10, zero, bp);
    const hp2 = r1.hp;
    const dx = bp.x - r1.pos.x;
    const dz = bp.z - r1.pos.z;
    const sin = Math.sin(r1.yaw);
    const cos = Math.cos(r1.yaw);
    return {
      hp0,
      hp1,
      hp2,
      bodyHit: bodyRes.hit === true,
      weakHit: weakRes.hit === true,
      bodyLoss: hp0 - hp1,
      weakLoss: hp1 - hp2,
      ratio: (hp1 - hp2) / (hp0 - hp1),
      bpDist: Math.hypot(dx, bp.y - r1.pos.y, dz),
      localZ: dx * sin + dz * cos,
      alive: r1.alive,
    };
  });
  check('weakPointBodyBaseline', weak.bodyHit && Math.abs(weak.bodyLoss - 10) < 0.01, `loss=${weak.bodyLoss.toFixed(2)}`);
  check('weakPointBackpackMult', weak.weakHit && Math.abs(weak.weakLoss - 16.5) < 0.02 && Math.abs(weak.ratio - 1.65) < 0.02, `loss=${weak.weakLoss.toFixed(2)} ratio=${weak.ratio.toFixed(3)}`);
  check('weakPointIsRearBackpack', weak.localZ > 0.5 && weak.bpDist > 0.7 && weak.bpDist < 1.2 && weak.alive, `localZ=${weak.localZ.toFixed(2)} dist=${weak.bpDist.toFixed(2)}`);

  // Walk into the solid barricade with W: the player must be blocked, not pass through.
  const pushStart = await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    const t = window.__rt.target;
    const sin = Math.sin(t.yaw);
    const cos = Math.cos(t.yaw);
    const sx = t.pos.x + sin * 3.2;
    const sz = t.pos.z + cos * 3.2;
    b.setPlayer(sx, sz, t.yaw, 0);
    return { sx, sz, yaw: t.yaw, state: b.state().state };
  });
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1150);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(140);
  const walk = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const p = g.player.pos;
    const t = window.__rt.target;
    const sin = Math.sin(t.yaw);
    const cos = Math.cos(t.yaw);
    const dx = p.x - t.pos.x;
    const dz = p.z - t.pos.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    return {
      lx,
      lz,
      dist: Math.hypot(dx, dz),
      health: g.player.health,
    };
  });
  check('walkIntoBarricadeBlocked', walk.lz >= 0.58 && walk.lz < 1.2 && Math.abs(walk.lx) < 1.5, `localZ=${walk.lz.toFixed(2)} localX=${walk.lx.toFixed(2)}`);
  check('walkApproachedBarricade', walk.lz < 3.0, `localZ=${walk.lz.toFixed(2)} (started at 3.2)`);

  // Step into the footprint from the near face with inward velocity: pushed out, inward velocity zeroed.
  await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    const t = window.__rt.target;
    const sin = Math.sin(t.yaw);
    const cos = Math.cos(t.yaw);
    const near = t.halfDepth + (b.game.player.radius || 0.34) - 0.12;
    b.setPlayer(t.pos.x + sin * near, t.pos.z + cos * near, t.yaw, 0);
    b.game.player.vel.x = -sin * 5;
    b.game.player.vel.z = -cos * 5;
  });
  await page.waitForTimeout(90);
  const pushOut = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const p = g.player.pos;
    const t = window.__rt.target;
    const sin = Math.sin(t.yaw);
    const cos = Math.cos(t.yaw);
    const dx = p.x - t.pos.x;
    const dz = p.z - t.pos.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const vzLocal = g.player.vel.x * sin + g.player.vel.z * cos;
    const r = g.player.radius || 0.34;
    const outside = Math.abs(lz) >= t.halfDepth + r - 0.03 || Math.abs(lx) >= t.halfWidth + r - 0.03;
    return { lx, lz, outside, vzLocal, radius: r, halfDepth: t.halfDepth, halfWidth: t.halfWidth };
  });
  check('teleportPushedOut', pushOut.outside && pushOut.lz > 0.5, `lz=${pushOut.lz.toFixed(2)} lx=${pushOut.lx.toFixed(2)} outside=${pushOut.outside}`);
  check('inwardVelocityZeroed', pushOut.vzLocal <= 0.05, `vzLocal=${pushOut.vzLocal.toFixed(3)}`);

  // Barricade damage: direct hit, explosion, then break → unregister + mesh removed.
  const dmg = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const t = window.__rt.target;
    const bar = window.__rt.bar;
    const r1 = window.__rt.r1;
    const before = { hp: t.hp, alive: t.alive, r1Hp: r1.hp };
    const zero = t.pos.clone().set(0, 0, 0);
    const hitA = en.damageEnemy(t, 50, zero, t.pos.clone());
    const afterHit = t.hp;
    const flashAfterHit = bar.flash;
    const opacityAfterHit = bar.panelMat.opacity;
    const exPos = t.pos.clone();
    exPos.x += Math.sin(t.yaw) * 0.8;
    exPos.z += Math.cos(t.yaw) * 0.8;
    const r1BeforeExplosion = r1.hp;
    en.applyExplosion(exPos, 3, 80, 1);
    const afterExplosion = t.hp;
    const r1AfterExplosion = r1.hp;
    const aliveAfterExplosion = t.alive && en.expTargets.includes(t);
    const hitB = en.damageEnemy(t, 60, zero, t.pos.clone());
    const barAfter = {
      alive: t.alive,
      disposed: bar.disposed,
      inTargets: en.expTargets.includes(t),
      meshParent: t.mesh ? t.mesh.parent : 'gone',
      r1Owned: r1.rampartOwned.length,
      activeList: en._rampartBarricades.length,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
    };
    return {
      before,
      afterHit,
      flashAfterHit,
      opacityAfterHit,
      hitA: { hit: hitA.hit, killed: hitA.killed },
      afterExplosion,
      r1BeforeExplosion,
      r1AfterExplosion,
      aliveAfterExplosion,
      hitB: { hit: hitB.hit, killed: hitB.killed },
      barAfter,
    };
  });
  check('damageReducesHp', dmg.hitA.hit && dmg.hitA.killed === false && Math.abs(dmg.before.hp - 140) < 0.01 && Math.abs(dmg.afterHit - 90) < 0.01, `hp ${dmg.before.hp} -> ${dmg.afterHit}`);
  check('damageFlashesVisual', dmg.flashAfterHit > 0.9 && dmg.opacityAfterHit > 0.8, `flash=${dmg.flashAfterHit.toFixed(2)} opacity=${dmg.opacityAfterHit.toFixed(2)}`);
  check('explosionDamagesBarricade', dmg.afterExplosion < dmg.afterHit - 40 && dmg.afterExplosion > 0 && dmg.aliveAfterExplosion, `hp ${dmg.afterHit.toFixed(1)} -> ${dmg.afterExplosion.toFixed(1)}`);
  check('explosionKeepsRampartAlive', dmg.r1AfterExplosion === dmg.r1BeforeExplosion && dmg.before.alive, `r1=${dmg.r1AfterExplosion.toFixed(1)}`);
  check('breakUnregistersAndRemovesMesh', dmg.hitB.hit && dmg.hitB.killed === true && !dmg.barAfter.alive && dmg.barAfter.disposed && !dmg.barAfter.inTargets && dmg.barAfter.meshParent === null && dmg.barAfter.r1Owned === 0 && dmg.barAfter.activeList === 0 && dmg.barAfter.groupMeshes === 0, JSON.stringify(dmg.barAfter));

  // Kill R1 so it cannot interfere with the sync/cap phase.
  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r1 = window.__rt.r1;
    const zero = r1.pos.clone().set(0, 0, 0);
    en.damageEnemy(r1, 9999, zero, r1.pos.clone());
  });
  await page.waitForTimeout(120);
  const r1Dead = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r1 = window.__rt.r1;
    return {
      alive: r1.alive,
      r1Owned: Array.isArray(r1.rampartOwned) ? r1.rampartOwned.length : 0,
      barricadeTargets: en.expTargets.filter((t) => t.kind === 'rampart_barricade').length,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
      activeList: en._rampartBarricades.length,
    };
  });
  check('r1DeathCleanup', !r1Dead.alive && r1Dead.r1Owned === 0 && r1Dead.barricadeTargets === 0 && r1Dead.groupMeshes === 0 && r1Dead.activeList === 0, JSON.stringify(r1Dead));

  // =========================================================================
  // Phase B — global cap (max 2), ownership cleanup on death, reset cleanup.
  // =========================================================================
  await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    b.setPlayer(4, 58, 0, 0);
    window.__rt.r2Id = b.spawnEnemy('rampart', -7, null, 46);
    window.__rt.r3Id = b.spawnEnemy('rampart', 10, null, 46);
  });
  await page.waitForFunction(
    () => {
      const en = window.__BREAKPOINT__.game.enemies;
      const ts = en.expTargets.filter((t) => t.kind === 'rampart_barricade' && t.alive);
      return ts.length === 2;
    },
    null,
    { timeout: 7000 },
  );
  const two = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r2 = en.enemies.find((e) => e.id === window.__rt.r2Id);
    const r3 = en.enemies.find((e) => e.id === window.__rt.r3Id);
    window.__rt.r2 = r2;
    window.__rt.r3 = r3;
    const targets = en.expTargets.filter((t) => t.kind === 'rampart_barricade' && t.alive);
    window.__rt.bar2 = en._rampartBarricades.find((b) => b.target === targets.find((t) => t.ownerId === r2.id));
    window.__rt.target2 = targets.find((t) => t.ownerId === r2.id);
    window.__rt.target3 = targets.find((t) => t.ownerId === r3.id);
    return {
      count: targets.length,
      activeList: en._rampartBarricades.length,
      r2Owned: r2.rampartOwned.length,
      r3Owned: r3.rampartOwned.length,
      owners: targets.map((t) => t.ownerId).sort((a, b) => a - b),
      ids: [r2.id, r3.id].sort((a, b) => a - b),
      meshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
    };
  });
  check('twoBarricadesBuilt', two.count === 2 && two.activeList === 2 && two.meshes === 2 && two.r2Owned === 1 && two.r3Owned === 1, JSON.stringify(two));
  check('barricadeOwnersDistinct', JSON.stringify(two.owners) === JSON.stringify(two.ids), JSON.stringify(two.owners));

  // Third Rampart must not exceed the global cap of two active barricades.
  await page.evaluate(() => {
    window.__rt.r4Id = window.__BREAKPOINT__.spawnEnemy('rampart', 4, null, 46);
  });
  const cap = await page.evaluate(async () => {
    const w = window.__BREAKPOINT__;
    const g = w.game;
    const en = g.enemies;
    const sample = () => {
      const solid = en.expTargets.filter((t) => t.kind === 'rampart_barricade' && t.alive).length;
      let building = 0;
      for (const e of en.enemies) {
        if (e.alive && e.typeId === 'rampart' && e.rampartBuilding) building++;
      }
      return {
        solid,
        building,
        activeList: en._rampartBarricades.length,
        total: solid + building,
      };
    };
    let maxTotal = 0;
    let maxList = 0;
    let last = sample();
    for (let i = 0; i < 34; i++) {
      await new Promise((r) => setTimeout(r, 100));
      last = sample();
      if (last.total > maxTotal) maxTotal = last.total;
      if (last.activeList > maxList) maxList = last.activeList;
    }
    const r4 = en.enemies.find((e) => e.id === window.__rt.r4Id);
    window.__rt.r4 = r4;
    return {
      maxTotal,
      maxList,
      finalTotal: last.total,
      finalSolid: last.solid,
      r4Exists: !!r4,
      r4Owned: r4 && Array.isArray(r4.rampartOwned) ? r4.rampartOwned.length : -1,
      r4Building: !!(r4 && r4.rampartBuilding),
      elapsed: +en.time.toFixed(2),
    };
  });
  check('capAtTwoActive', cap.maxTotal <= 2 && cap.maxList <= 2 && cap.finalTotal === 2 && cap.finalSolid === 2, JSON.stringify({ maxTotal: cap.maxTotal, maxList: cap.maxList, finalTotal: cap.finalTotal }));
  check('thirdRampartBlockedByCap', cap.r4Exists && cap.r4Owned === 0 && !cap.r4Building, `owned=${cap.r4Owned} building=${cap.r4Building}`);

  // Kill R4 (cleanup) then R2: only R2's barricade collapses, R3's stays.
  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const zero4 = window.__rt.r4.pos.clone().set(0, 0, 0);
    en.damageEnemy(window.__rt.r4, 9999, zero4, window.__rt.r4.pos.clone());
  });
  await page.waitForTimeout(100);
  const beforeKillR2 = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    return {
      total: en.expTargets.filter((t) => t.kind === 'rampart_barricade' && t.alive).length,
      t2Alive: window.__rt.target2.alive,
      t3Alive: window.__rt.target3.alive,
      activeList: en._rampartBarricades.length,
    };
  });
  check('twoStillActiveBeforeKill', beforeKillR2.total === 2 && beforeKillR2.t2Alive && beforeKillR2.t3Alive && beforeKillR2.activeList === 2, JSON.stringify(beforeKillR2));

  await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r2 = window.__rt.r2;
    const zero2 = r2.pos.clone().set(0, 0, 0);
    en.damageEnemy(r2, 9999, zero2, r2.pos.clone());
  });
  await page.waitForTimeout(140);
  const deathR2 = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const r2 = window.__rt.r2;
    const r3 = window.__rt.r3;
    const t2 = window.__rt.target2;
    const t3 = window.__rt.target3;
    const aliveTargets = en.expTargets.filter((t) => t.kind === 'rampart_barricade' && t.alive);
    return {
      r2Alive: r2.alive,
      r2Owned: Array.isArray(r2.rampartOwned) ? r2.rampartOwned.length : -1,
      t2Alive: t2.alive,
      t2InTargets: en.expTargets.includes(t2),
      t2MeshParent: t2.mesh ? t2.mesh.parent : 'gone',
      t3Alive: t3.alive,
      t3InTargets: en.expTargets.includes(t3),
      t3MeshParentOk: !!(t3.mesh && t3.mesh.parent === en.group && t3.mesh.visible),
      r3Owned: r3.rampartOwned.length,
      aliveTargets: aliveTargets.length,
      activeList: en._rampartBarricades.length,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
    };
  });
  check('deathCollapsesOwnBarricades', !deathR2.r2Alive && deathR2.r2Owned === 0 && !deathR2.t2Alive && !deathR2.t2InTargets && deathR2.t2MeshParent === null, JSON.stringify({ t2Alive: deathR2.t2Alive, meshParent: deathR2.t2MeshParent, r2Owned: deathR2.r2Owned }));
  check('otherRampartBarricadeSurvives', deathR2.t3Alive && deathR2.t3InTargets && deathR2.t3MeshParentOk && deathR2.r3Owned === 1 && deathR2.aliveTargets === 1 && deathR2.activeList === 1 && deathR2.groupMeshes === 1, JSON.stringify({ t3Alive: deathR2.t3Alive, aliveTargets: deathR2.aliveTargets, meshes: deathR2.groupMeshes }));

  // Reset cleanup: R3 + its barricade must disappear and module state must clear.
  await page.evaluate(() => {
    window.__BREAKPOINT__.start();
    window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {};
    if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false);
  });
  await page.waitForTimeout(400);
  await clearAmbient();
  const reset = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    return {
      state: g.state,
      rampartEnemies: en.enemies.filter((e) => e.typeId === 'rampart').length,
      barricadeTargets: en.expTargets.filter((t) => t.kind === 'rampart_barricade').length,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
      activeList: Array.isArray(en._rampartBarricades) ? en._rampartBarricades.length : -1,
      t3Alive: window.__rt.target3 ? window.__rt.target3.alive : null,
      t3Parent: window.__rt.target3 && window.__rt.target3.mesh ? window.__rt.target3.mesh.parent : 'gone',
    };
  });
  check('resetCleansBarricades', reset.state === 'playing' && reset.rampartEnemies === 0 && reset.barricadeTargets === 0 && reset.groupMeshes === 0 && reset.activeList === 0, JSON.stringify(reset));
  check('resetDeactivatesTarget', reset.t3Alive === false && reset.t3Parent === null, JSON.stringify({ alive: reset.t3Alive, parent: reset.t3Parent }));

  // Ambient roster gating: reachable mid-route, unreachable before pickMinDepth; def values tuned.
  const ambient = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const origZ = g.player.pos.z;
    g.player.pos.z = -273.45; // route depth ~0.5
    let mid = 0;
    const N_MID = 6000;
    for (let i = 0; i < N_MID; i++) if (en._pickType() === 'rampart') mid++;
    g.player.pos.z = 63.2; // route depth ~0.006 (< pickMinDepth)
    let early = 0;
    const N_EARLY = 3000;
    for (let i = 0; i < N_EARLY; i++) if (en._pickType() === 'rampart') early++;
    g.player.pos.z = origZ;
    return {
      mid,
      early,
      N_MID,
      N_EARLY,
      spec: window.__rt.spec,
      cap15: typeof en._typeCapReached === 'function' ? en._typeCapReached('rampart', 2) : null,
    };
  });
  check('ambientReachableMidRoute', ambient.mid > 0, `rampart picks mid=${ambient.mid}/${ambient.N_MID}`);
  check('ambientGatedEarlyRoute', ambient.early === 0, `rampart picks early=${ambient.early}/${ambient.N_EARLY}`);
  check(
    'defAmbientTuning',
    ambient.spec &&
      ambient.spec.pickMinDepth >= 0.25 &&
      ambient.spec.pickMinDepth <= 0.4 &&
      ambient.spec.pickWeightEarly > 0 &&
      ambient.spec.pickWeightLate > 0 &&
      ambient.spec.maxAlive === 2 &&
      ambient.spec.noShoot === true,
    JSON.stringify(ambient.spec),
  );

  // Phase C — placement guards: a build lane that would seal the Core gate /
  // extraction beacon must be refused (Rampart keeps retrying, no barricade).
  const guardSetup = await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    const g = b.game;
    b.setPlayer(0, -598, 0, 0);
    const rampartId = b.spawnEnemy('rampart', 0, null, -610);
    window.__rt.guardRampartId = rampartId;
    return {
      rampartId,
      beacon: { x: g.world.target.x, z: g.world.target.z, r: g.world.target.radius },
      gateZ: (g._hardGates || []).map((x) => x.z),
    };
  });
  check('guardSetupValid', guardSetup.rampartId != null && guardSetup.beacon.z < -600, JSON.stringify(guardSetup.beacon));
  await page.waitForTimeout(3400);
  const guard = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const w = g.world;
    const rampart = en.enemies.find((e) => e.id === window.__rt.guardRampartId);
    const barricades = en._rampartBarricades;
    const nearBeacon = barricades.filter(
      (b) => Math.hypot(b.x - w.target.x, b.z - w.target.z) < (w.target.radius || 4.2) + 8,
    ).length;
    const gateZs = (g._hardGates || []).map((x) => x.z);
    const nearGate = barricades.filter((b) => gateZs.some((gz) => Math.abs(b.z - gz) < 7)).length;
    return {
      rampartAlive: !!(rampart && rampart.alive),
      retrying: !!(rampart && rampart.rampartCooldown > 0 && rampart.rampartCooldown <= 1.25),
      owned: rampart ? rampart.rampartOwned.length : -1,
      building: !!(rampart && rampart.rampartBuilding),
      active: barricades.length,
      expBarricades: en.expTargets.filter((t) => t.kind === 'rampart_barricade').length,
      groupMeshes: en.group.children.filter((c) => c.name === 'rampart_barricade').length,
      nearBeacon,
      nearGate,
    };
  });
  check('guardRefusesBeaconAndGate', guard.rampartAlive && guard.owned === 0 && !guard.building && guard.active === 0 && guard.expBarricades === 0 && guard.groupMeshes === 0 && guard.nearBeacon === 0 && guard.nearGate === 0, JSON.stringify(guard));
  check('guardKeepsRetrying', guard.retrying, `cooldown in retry window=${guard.retrying}`);
} catch (err) {
  failed = true;
  console.log('TEST ERROR:', err && err.stack ? err.stack : String(err));
} finally {
  check('noConsoleOrPageErrors', errors.length === 0, errors.slice(0, 5).join(' | '));
  await browser.close();
}

const failedChecks = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failedChecks.length}/${checks.length} checks passed`);
if (failed || failedChecks.length > 0) {
  console.log('FAILED: ' + failedChecks.map((c) => c.label).join(', '));
  process.exitCode = 1;
} else {
  console.log('ALL RAMPART CHECKS PASSED');
}
