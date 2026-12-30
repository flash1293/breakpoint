// CINDER WALKER — Playwright verification.
// Run after `npm run build`: node tests/expansions/cinder.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ARGS = [
  '--use-angle=metal',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
];

let passed = 0;
const ok = (cond, message) => {
  assert.ok(cond, message);
  passed++;
};
const near = (actual, expected, tol, message) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${message}: expected ${expected} +- ${tol}, got ${actual}`,
  );
  passed++;
};
const log = (line) => console.log(line);

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(`console.error: ${msg.text()}`);
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

try {
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await page.waitForFunction(
    () => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady,
    null,
    { timeout: 30000 },
  );

  await page.evaluate(() => {
    const b = window.__BREAKPOINT__;
    b.setDifficulty('medium');
    b.start();
    const g = b.game;
    g.enemies._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    const ct = {
      X: -4,
      ZP: 44,
      ZE: 51,
      depCalls: 0,
      depLast: null,
      resetWorld() {
        g.enemies.reset();
        while (g.enemies.pending.length) g.enemies._removePending(g.enemies.pending.length - 1, false);
        g.enemies.spawnTimer = 1e9;
        g.player.health = 100;
        g.player.shield = 0;
        g.player.dead = false;
        g.player.vel.set(0, 0, 0);
        b.setPlayer(ct.X, ct.ZP, 0, 0);
      },
      spawnCinder(x, z) {
        const id = b.spawnEnemy('cinder', x, null, z);
        return g.enemies.enemies.find((e) => e.id === id) || null;
      },
      spawnPair() {
        b.setPlayer(ct.X, ct.ZP, 0, 0);
        return ct.spawnCinder(ct.X, ct.ZE);
      },
      patches() {
        return g.enemies.group.children.filter((c) => c.name === 'cinder_burn_patch' && c.visible);
      },
      waitFor(fn, ms = 6000) {
        return new Promise((resolve, reject) => {
          const t0 = performance.now();
          const tick = () => {
            let value;
            try {
              value = fn();
            } catch (err) {
              reject(err);
              return;
            }
            if (value) {
              resolve(value);
              return;
            }
            if (performance.now() - t0 > ms) {
              reject(new Error('waitFor timeout'));
              return;
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      },
    };
    const origDamageArea = g.enemies._damageDeployablesArea.bind(g.enemies);
    g.enemies._damageDeployablesArea = (pos, radius, amount, source) => {
      ct.depCalls++;
      ct.depLast = { radius, amount };
      return origDamageArea(pos, radius, amount, source);
    };
    window.__ct = ct;
    ct.resetWorld();
  });

  // -------------------------------------------------------------------------
  // 1. Def fields + ambient roster reachability
  // -------------------------------------------------------------------------
  const meta = await page.evaluate(() => {
    const ct = window.__ct;
    const g = window.__BREAKPOINT__.game;
    ct.resetWorld();
    const e = ct.spawnCinder(0, 50);
    const spec = e.spec;
    const root = e.root;
    let meshCount = 0;
    let spriteCount = 0;
    root.traverse((o) => {
      if (o.isMesh) meshCount++;
      if (o.isSprite) spriteCount++;
    });
    const es = g.enemies;
    const origDepth = es._routeDepth;
    es._routeDepth = () => 0.1;
    let earlyPicks = 0;
    for (let i = 0; i < 1200; i++) if (es._pickType() === 'cinder') earlyPicks++;
    es._routeDepth = () => 0.55;
    let latePicks = 0;
    for (let i = 0; i < 2400; i++) if (es._pickType() === 'cinder') latePicks++;
    es._routeDepth = origDepth;
    const capAtOne = es._typeCapReached('cinder', spec.maxAlive);
    ct.spawnCinder(0, 50); // second alive cinder hits maxAlive 2
    const capAtTwo = es._typeCapReached('cinder', spec.maxAlive);
    const out = {
      id: spec.id,
      ground: spec.ground,
      noShoot: spec.noShoot,
      fireMin: spec.fireMin,
      prefDist: spec.prefDist,
      centerH: spec.centerH,
      pickMinDepth: spec.pickMinDepth,
      pickWeightEarly: spec.pickWeightEarly,
      pickWeightLate: spec.pickWeightLate,
      maxAlive: spec.maxAlive,
      meshCount,
      spriteCount,
      earlyPicks,
      latePicks,
      capAtOne,
      capAtTwo,
    };
    ct.resetWorld();
    return out;
  });
  ok(meta.id === 'cinder', 'def id is cinder');
  ok(meta.ground === true, 'cinder is a ground enemy');
  ok(meta.noShoot === true, 'shared firing is disabled (noShoot)');
  ok(meta.fireMin >= 99, 'fireMin is 99 so shared ground firing stays idle');
  near(meta.prefDist, 9.5, 0.01, 'prefDist');
  near(meta.centerH, 1.0, 0.01, 'centerH');
  ok(meta.pickMinDepth > 0 && meta.pickMinDepth <= 0.3, 'pickMinDepth set');
  ok(meta.pickWeightEarly > 0 && meta.pickWeightLate > 0, 'ambient pick weights > 0');
  ok(meta.maxAlive >= 1 && meta.maxAlive <= 2, 'maxAlive capped at 1-2');
  ok(meta.earlyPicks === 0, 'cinder gated out below pickMinDepth');
  ok(meta.latePicks > 20, `cinder reachable in ambient roster at depth 0.55 (${meta.latePicks}/2400 picks)`);
  ok(meta.capAtOne === false && meta.capAtTwo === true, 'ambient maxAlive cap counts alive cinders');
  ok(meta.meshCount <= 35 && meta.meshCount >= 20, `model primitives modest (${meta.meshCount} meshes, ${meta.spriteCount} sprites)`);
  log(`[1] def+ambient OK (meshes=${meta.meshCount}, sprites=${meta.spriteCount}, latePicks=${meta.latePicks})`);

  // -------------------------------------------------------------------------
  // 2. Forced spawn ~7 m ahead: telegraph ~0.7s, cone hits player, patches, DoT,
  //    death cleanup, expiry, and no per-frame object creation.
  // -------------------------------------------------------------------------
  const scenario = await page.evaluate(() => new Promise((resolve, reject) => {
    const ct = window.__ct;
    const b = window.__BREAKPOINT__;
    const g = b.game;
    ct.resetWorld();
    const depCallsBefore = ct.depCalls;
    const e = ct.spawnPair();
    const start = performance.now();
    const etime = () => g.enemies.time;
    let teleAt = null;
    let coneAt = null;
    let idleMeshCount = null;
    let coneGroupChildren = null;
    let stableConeFrames = 0;
    let killAt = 0;
    let killed = false;
    let cleanupChecked = false;
    let dotStartHp = 0;
    let dotStartedAt = 0;
    let dotDoneAt = 0;
    let dotStartCalls = 0;
    const res = {};

    const frame = () => {
      const now = performance.now();
      const mode = e.expState ? e.expState.mode : 'gone';
      if (mode === 'telegraph') {
        if (teleAt === null) {
          teleAt = now;
          res.telegStartGame = etime();
          res.hpAtTele = g.player.health;
          let mc = 0;
          e.root.traverse((o) => { if (o.isMesh) mc++; });
          idleMeshCount = mc;
        }
      }
      if (teleAt !== null && mode === 'cone' && coneAt === null) {
        coneAt = now;
        res.telegraphMs = coneAt - teleAt;
        res.telegGameTime = etime() - res.telegStartGame;
        res.hpAtCone = g.player.health;
        res.lastConeHit = e.expState.lastConeHit;
        res.lastConeDamage = e.expState.lastConeDamage;
        const ps = ct.patches();
        res.patchesAtCone = ps.length;
        res.patchInfo = ps.map((p) => ({
          x: p.position.x,
          z: p.position.z,
          radius: p.userData.radius,
        }));
        coneGroupChildren = g.enemies.group.children.length;
        res.playerStartDist = Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z);
      }
      if (coneAt !== null && mode === 'cone') {
        if (g.enemies.group.children.length === coneGroupChildren) stableConeFrames++;
      }
      // Kill shortly after the cone to test death cleanup + death patch + expiry.
      if (coneAt !== null && !killed && now - coneAt > 140) {
        killed = true;
        res.killPos = [e.pos.x, e.pos.z];
        res.killRes = g.enemies.damageEnemy(e, 9999, null, e.pos.clone());
        res.patchesAfterKillImmediate = ct.patches().length;
        killAt = now;
      }
      if (killed && !cleanupChecked && now - killAt > 150) {
        cleanupChecked = true;
        res.removedFromList = !g.enemies.enemies.includes(e);
        res.aliveAfterDeath = e.alive;
        res.expPluginNull = e.expPlugin === null;
        res.visualNull = e.visual === null;
        res.stateRemoved = !!(e.expState && e.expState.removed);
        res.rootDetached = !e.root.parent;
        const ps = ct.patches();
        res.patchesAfterCleanup = ps.length;
        res.maxPatchCapOk = ps.length <= 6;
        // Stand on a burn patch away from the death drop (kills may drop a
        // pickup at the wreck, which would otherwise auto-heal the player).
        const kp = res.killPos;
        const targetPatch =
          ps.find((p) => Math.hypot(p.position.x - kp[0], p.position.z - kp[1]) > 1.6) || ps[0];
        if (targetPatch) {
          b.setPlayer(targetPatch.position.x, targetPatch.position.z, 0, 0);
          dotStartHp = g.player.health;
          dotStartedAt = performance.now();
          dotStartCalls = ct.depCalls;
        }
      }
      if (dotStartedAt && !dotDoneAt) {
        const elapsed = now - dotStartedAt;
        const drop = dotStartHp - g.player.health;
        if ((drop >= 1.0 && elapsed >= 1000) || elapsed > 2600) {
          dotDoneAt = now;
          res.dotElapsedMs = elapsed;
          res.dotHpStart = dotStartHp;
          res.dotHpEnd = g.player.health;
          res.dotDrop = drop;
          res.depCallsDelta = ct.depCalls - dotStartCalls;
          res.depLast = ct.depLast;
          res.patchesDuringDot = ct.patches().length;
          res.dotPlayerPos = [g.player.pos.x, g.player.pos.y, g.player.pos.z];
        }
      }
      if (dotDoneAt && ct.patches().length === 0) {
        res.expiryElapsedMs = now - killAt;
        res.patchesAtEnd = ct.patches().length;
        res.stableConeFrames = stableConeFrames;
        res.idleMeshCount = idleMeshCount;
        let mc = 0;
        e.root.traverse((o) => { if (o.isMesh) mc++; });
        res.meshesAfterDeath = mc;
        let groupPatchNodes = 0;
        for (const c of g.enemies.group.children) if (c.name === 'cinder_burn_patch') groupPatchNodes++;
        res.groupPatchNodesAfterExpiry = groupPatchNodes;
        resolve(res);
        return;
      }
      if (now - start > 14000) {
        reject(new Error(`scenario timeout mode=${mode} killed=${killed} dotDone=${!!dotDoneAt}`));
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));

  near(scenario.telegGameTime, 0.7, 0.12, 'telegraph duration (game seconds)');
  ok(scenario.telegraphMs >= 500 && scenario.telegraphMs <= 2500, `telegraph wall time sane (${scenario.telegraphMs.toFixed(0)}ms)`);
  near(scenario.playerStartDist, 7, 0.6, 'forced spawn distance ahead of player');
  ok(scenario.hpAtTele === 100, 'player full HP before cone');
  ok(scenario.lastConeHit === true, 'cone registered hit on player in front');
  ok(scenario.hpAtCone < 100 && scenario.hpAtCone > 85, `cone damaged player with falloff (HP ${scenario.hpAtCone.toFixed(2)})`);
  near(scenario.hpAtTele - scenario.hpAtCone, scenario.lastConeDamage * 0.5, 0.05, 'cone damage uses medium incoming multiplier');
  ok(scenario.patchesAtCone >= 2 && scenario.patchesAtCone <= 6, `burn patches created (${scenario.patchesAtCone})`);
  ok(scenario.patchInfo.every((p) => p.radius > 0.5 && p.radius <= 2.5), 'patch userData radius sane');
  ok(scenario.killRes && scenario.killRes.killed === true, 'enemy killed for death test');
  ok(scenario.patchesAfterKillImmediate <= 6, 'death patch respects cap');
  ok(scenario.removedFromList === true, 'dead enemy compacted out of enemies list');
  ok(scenario.aliveAfterDeath === false, 'enemy alive=false after death');
  ok(scenario.expPluginNull === true, 'expansion plugin unbound on remove');
  ok(scenario.visualNull === true, 'visual disposed on remove');
  ok(scenario.stateRemoved === true, 'onRemove ran idempotently');
  ok(scenario.rootDetached === true, 'enemy root removed from scene group');
  ok(scenario.patchesAfterCleanup >= 1 && scenario.patchesAfterCleanup <= 6, `death fire patch lingers (${scenario.patchesAfterCleanup} active)`);
  ok(scenario.maxPatchCapOk === true, 'active patches <= 6 after death');
  ok(scenario.dotDrop > 1.0 && scenario.dotDrop < 8.0, `burn patch DoT small but real (drop ${scenario.dotDrop.toFixed(2)})`);
  ok(scenario.depCallsDelta > 0, `patches call _damageDeployablesArea periodically (${scenario.depCallsDelta} calls)`);
  ok(scenario.depLast && scenario.depLast.amount > 0 && scenario.depLast.radius > 0.5, 'deployable damage args sane');
  ok(scenario.patchesDuringDot <= 6, 'patches capped while burning');
  ok(
    scenario.expiryElapsedMs >= 3200 && scenario.expiryElapsedMs <= 6800,
    `patch lifetime from death patch spawn until all expired (~3.5s, got ${scenario.expiryElapsedMs.toFixed(0)}ms)`,
  );
  passed++;
  ok(scenario.patchesAtEnd === 0 && scenario.groupPatchNodesAfterExpiry === 0, 'expired patches removed cleanly from group');
  ok(scenario.idleMeshCount <= 35 && scenario.meshesAfterDeath === scenario.idleMeshCount, 'no meshes added/removed per frame (model fixed)');
  ok(scenario.stableConeFrames > 5, 'group child count stable across cone frames (no per-frame creation)');
  log(
    `[2] cone/patches OK (telegraph=${scenario.telegGameTime.toFixed(2)}s game/${scenario.telegraphMs.toFixed(0)}ms wall, coneHP=${scenario.hpAtCone.toFixed(2)}, dotDrop=${scenario.dotDrop.toFixed(2)} in ${(scenario.dotElapsedMs || 0).toFixed(0)}ms, expiry=${scenario.expiryElapsedMs.toFixed(0)}ms, patches=${scenario.patchesAtCone}->${scenario.patchesAfterCleanup}->0)`,
  );

  // -------------------------------------------------------------------------
  // 3. Cone does NOT damage when the player is behind, out of range, or dead enemy
  // -------------------------------------------------------------------------
  const negatives = await page.evaluate(async () => {
    const ct = window.__ct;
    const b = window.__BREAKPOINT__;
    const g = b.game;
    const out = {};

    // BEHIND: lock the aim during telegraph, then step behind the walker.
    ct.resetWorld();
    let e = ct.spawnPair();
    await ct.waitFor(() => e.expState.mode === 'telegraph');
    out.behindHp0 = g.player.health;
    b.setPlayer(e.pos.x, e.pos.z + 2.4, 0, 0);
    await ct.waitFor(() => e.expState.mode === 'cone');
    await ct.waitFor(() => e.expState.mode === 'idle');
    out.behindHp1 = g.player.health;
    out.behindLastHit = e.expState.lastConeHit;
    out.behindLastDmg = e.expState.lastConeDamage;
    out.behindPatches = ct.patches().length;

    // OUT OF RANGE: teleport the player well beyond the 8.5 m cone during the telegraph.
    ct.resetWorld();
    e = ct.spawnPair();
    await ct.waitFor(() => e.expState.mode === 'telegraph');
    out.rangeHp0 = g.player.health;
    b.setPlayer(e.pos.x, 38, 0, 0);
    await ct.waitFor(() => e.expState.mode === 'cone');
    await ct.waitFor(() => e.expState.mode === 'idle');
    out.rangeHp1 = g.player.health;
    out.rangeLastHit = e.expState.lastConeHit;
    out.rangeLastDmg = e.expState.lastConeDamage;
    out.rangeDist = Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z);

    // DEAD ENEMY: kill mid-telegraph; no cone/no damage should land.
    ct.resetWorld();
    e = ct.spawnPair();
    await ct.waitFor(() => e.expState.mode === 'telegraph');
    out.deadHp0 = g.player.health;
    out.deadKill = g.enemies.damageEnemy(e, 9999, null, e.pos.clone());
    await new Promise((r) => setTimeout(r, 1000));
    out.deadHp1 = g.player.health;
    out.deadAlive = e.alive;
    out.deadPatches = ct.patches().length;
    out.deadRemoved = !g.enemies.enemies.includes(e);

    // WEAK POINT: front hull hit vs rear canister hit.
    ct.resetWorld();
    const w = ct.spawnCinder(0, 50);
    w.yaw = 0;
    const fx = -Math.sin(w.yaw);
    const fz = -Math.cos(w.yaw);
    const front = w.pos.clone();
    front.x += fx * 0.7;
    front.z += fz * 0.7;
    front.y = w.pos.y;
    const rear = w.pos.clone();
    rear.x -= fx * 0.6;
    rear.z -= fz * 0.6;
    rear.y = w.pos.y - 0.15;
    const hp0 = w.hp;
    const r1 = g.enemies.damageEnemy(w, 10, null, front);
    const hp1 = w.hp;
    const r2 = g.enemies.damageEnemy(w, 10, null, rear);
    const hp2 = w.hp;
    out.weak = {
      frontDrop: hp0 - hp1,
      rearDrop: hp1 - hp2,
      ratio: (hp1 - hp2) / (hp0 - hp1),
      r1,
      r2,
      alive: w.alive,
    };
    return out;
  });

  ok(negatives.behindHp0 === 100 && negatives.behindHp1 === 100, 'player behind cone takes no damage');
  ok(negatives.behindLastHit === false && negatives.behindLastDmg === 0, 'cone reports miss when player is behind');
  ok(negatives.behindPatches >= 1, 'cone still leaves fire patches even when it misses the player');
  ok(negatives.rangeHp0 === 100 && negatives.rangeHp1 === 100, 'player out of range takes no cone damage');
  ok(negatives.rangeLastHit === false && negatives.rangeDist > 8.5, `cone miss outside 8.5 m (dist=${negatives.rangeDist.toFixed(2)})`);
  ok(negatives.deadHp0 === 100 && negatives.deadHp1 === 100, 'dead enemy cannot damage the player');
  ok(negatives.deadAlive === false && negatives.deadRemoved === true, 'killed enemy cleaned up before cone');
  near(negatives.weak.frontDrop, 10, 0.01, 'front hull damage unmodified');
  near(negatives.weak.rearDrop, 16.5, 0.05, 'rear canister weak-point damage (~1.65x)');
  near(negatives.weak.ratio, 1.65, 0.01, 'weak point multiplier ratio');
  ok(negatives.weak.r1.hit && negatives.weak.r2.hit && negatives.weak.alive, 'weak point test hits keep target alive');
  log(
    `[3] negatives+weapon OK (behind=${negatives.behindHp1}, rangeDist=${negatives.rangeDist.toFixed(2)}, weak=${negatives.weak.frontDrop.toFixed(1)}->${negatives.weak.rearDrop.toFixed(1)})`,
  );

  // -------------------------------------------------------------------------
  // 4. Global patch cap <= 6 with multiple walkers, and idempotent reset
  // -------------------------------------------------------------------------
  const capRes = await page.evaluate(async () => {
    const ct = window.__ct;
    const b = window.__BREAKPOINT__;
    const g = b.game;
    ct.resetWorld();
    b.setPlayer(ct.X, ct.ZP, 0, 0);
    const es = [];
    for (const z of [51, 50, 49, 48]) es.push(ct.spawnCinder(ct.X, z));
    let maxActive = 0;
    const t0 = performance.now();
    await new Promise((resolve, reject) => {
      const tick = () => {
        const n = ct.patches().length;
        if (n > maxActive) maxActive = n;
        const allDone = es.every((e) => {
          const m = e.expState ? e.expState.mode : 'gone';
          return m === 'idle';
        });
        if (allDone && n >= 6) {
          resolve();
          return;
        }
        if (performance.now() - t0 > 7000) {
          reject(new Error(`cap wait timeout maxActive=${maxActive} n=${n}`));
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const activeBeforeReset = ct.patches().length;
    const activeAtSix = maxActive;
    // First reset must clear pooled active patches; second reset must be a safe no-op.
    g.enemies.reset();
    const afterReset1 = g.enemies.group.children.filter((c) => c.name === 'cinder_burn_patch').length;
    g.enemies.reset();
    const afterReset2 = g.enemies.group.children.filter((c) => c.name === 'cinder_burn_patch').length;
    await new Promise((r) => setTimeout(r, 120));
    const afterResetWait = g.enemies.group.children.filter((c) => c.name === 'cinder_burn_patch').length;
    ct.resetWorld();
    return { maxActive, activeBeforeReset, activeAtSix, afterReset1, afterReset2, afterResetWait };
  });
  ok(capRes.maxActive <= 6, `global burn patch cap never exceeded 6 (max ${capRes.maxActive})`);
  ok(capRes.activeAtSix === 6, `cap reached with 4 overlapping walkers (${capRes.activeAtSix})`);
  ok(capRes.activeBeforeReset === 6, '6 active patches before reset');
  ok(capRes.afterReset1 === 0 && capRes.afterReset2 === 0 && capRes.afterResetWait === 0, 'onReset clears patches idempotently');
  log(`[4] cap+reset OK (maxActive=${capRes.maxActive}, afterReset=${capRes.afterReset1}/${capRes.afterReset2})`);

  // -------------------------------------------------------------------------
  // 5. No console / page errors
  // -------------------------------------------------------------------------
  assert.equal(consoleErrors.length, 0, `console/page errors: ${consoleErrors.join(' | ')}`);
  passed++;
  log('[5] console clean (0 console/page errors)');
  log(`ALL CINDER TESTS PASSED (${passed} checks)`);
} catch (err) {
  console.error('CINDER TEST FAILED:', err && err.stack ? err.stack : err);
  if (consoleErrors.length) console.error('PAGE ERRORS:', consoleErrors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
}
