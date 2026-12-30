// Playwright verification for the VULTURE GUNSHIP expansion enemy.
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vultureDef from '../../src/expansions/defs/vulture.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

const checks = [];
const failures = [];
function assert(cond, label, detail = '') {
  if (cond) {
    checks.push(`PASS ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(`FAIL ${label}${detail ? ` — ${detail}` : ''}`);
    throw new Error(`assertion failed: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}
function approx(actual, expected, tol, label) {
  assert(Math.abs(actual - expected) <= tol, label, `actual=${Number(actual).toFixed(3)} expected=${Number(expected).toFixed(3)} tol=${tol}`);
}

const tStart = Date.now();
const consoleErrors = [];
const pageErrors = [];
let browser = null;

try {
  // ---- static def / contract checks -------------------------------------
  assert(vultureDef.id === 'vulture' && vultureDef.name === 'VULTURE GUNSHIP', 'def identity');
  assert(vultureDef.ground === false && vultureDef.spawnBig === true, 'air big marker', `ground=${vultureDef.ground} spawnBig=${vultureDef.spawnBig}`);
  assert(vultureDef.maxAlive === 1, 'ambient maxAlive 1', `maxAlive=${vultureDef.maxAlive}`);
  assert(vultureDef.pickMinDepth >= 0.45 && vultureDef.pickMinDepth <= 0.52, 'pickMinDepth ~0.48', `pickMinDepth=${vultureDef.pickMinDepth}`);
  assert(vultureDef.pickWeightEarly > 0 && vultureDef.pickWeightLate > vultureDef.pickWeightEarly, 'ambient weights early<late>0', `early=${vultureDef.pickWeightEarly} late=${vultureDef.pickWeightLate}`);
  const defWp = vultureDef.boss && vultureDef.boss.weakPoints && vultureDef.boss.weakPoints[0];
  assert(!!defWp, 'boss weak point configured');
  assert(defWp.id === 'chinCannon' && defWp.name === 'CHIN CANNON', 'weak point id/name', `${defWp.id}/${defWp.name}`);
  assert(Array.isArray(defWp.offset) && defWp.offset.length === 3 && defWp.radius > 0.6, 'weak point offset/radius', `offset=${defWp.offset.join(',')} radius=${defWp.radius}`);
  approx(defWp.hpFrac, 0.18, 0.01, 'weak point hpFrac 0.18');
  approx(defWp.damageMult, 1.7, 0.01, 'weak point damageMult 1.7');
  approx(defWp.breakDamageFrac, 0.05, 0.001, 'weak point breakDamageFrac 0.05');
  approx(defWp.staggerAdd, 30, 0.01, 'weak point staggerAdd 30');
  assert(vultureDef.shotBlockDamage >= 40 && vultureDef.shotBlockDamage <= 50, 'cannon block damage ~45', `${vultureDef.shotBlockDamage}`);
  assert(vultureDef.directPlayerDamage >= 5 && vultureDef.directPlayerDamage <= 8, 'cannon player damage 5-7', `${vultureDef.directPlayerDamage}`);

  browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err && err.message ? err.message : String(err)));

  await page.goto(`file://${ROOT}/index.html`, { waitUntil: 'load', timeout: 15000 });
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, { timeout: 15000 });

  // ---- boot / roster reachability --------------------------------------
  const setup = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setDifficulty('medium');
    bp.start();
    bp.game.enemies._ensureLiveSectionPressure = () => {};
    if (bp.game.districts) bp.game.districts.setEnabled(false);
    const es = g.enemies;
    for (let i = es.pending.length - 1; i >= 0; i--) es._removePending(i, false);
    es.spawnTimer = 1e9;

    const pz0 = g.player.pos.z;
    g.player.pos.z = g.world.zMax - 0.1; // route depth ~0
    let earlyPicks = 0;
    for (let i = 0; i < 1200; i++) {
      if (es._pickType() === 'vulture') earlyPicks++;
    }
    g.player.pos.z = g.world.target.z + 1; // route depth ~1
    let latePicks = 0;
    const lateTotal = 5000;
    for (let i = 0; i < lateTotal; i++) {
      if (es._pickType() === 'vulture') latePicks++;
    }
    g.player.pos.z = pz0;
    const st = bp.state();
    return { state: st.state, difficulty: st.difficulty, earlyPicks, latePicks, lateTotal };
  });
  assert(setup.state === 'playing' && setup.difficulty === 'medium', 'game started on medium', `state=${setup.state} difficulty=${setup.difficulty}`);
  assert(setup.earlyPicks === 0, 'vulture gated out of early roster', `earlyPicks=${setup.earlyPicks}`);
  assert(setup.latePicks > 10, 'vulture reachable in deep ambient roster', `latePicks=${setup.latePicks}/${setup.lateTotal}`);

  // ---- spawn + mesh + boss/HUD -----------------------------------------
  const spawnInfo = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.setPlayer(0, 63.2, 0, 0);
    const id = bp.spawnEnemy('vulture', 0, 15, 39.2);
    const e = g.enemies.enemies.find((x) => x.id === id);
    if (!e) return { ok: false };
    let meshes = 0;
    let sprites = 0;
    e.root.traverse((o) => {
      if (o.isMesh) meshes++;
      else if (o.isSprite) sprites++;
    });
    const info = g.enemies.getBossInfo(e);
    return {
      ok: true,
      id,
      pos: [e.pos.x, e.pos.y, e.pos.z],
      distToPlayer: Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z),
      meshes,
      sprites,
      rootScale: e.root.scale.x,
      hasRig: !!(e.vultureRig && e.vultureRig.group.parent),
      boss: e.boss
        ? {
            type: e.boss.type,
            name: e.boss.name,
            phaseCount: e.boss.phaseCount,
            staggerMax: e.boss.staggerMax,
            weakPoints: e.boss.weakPoints.map((w) => ({ id: w.id, name: w.name, maxHp: w.maxHp, damageMult: w.damageMult, radius: w.radius })),
          }
        : null,
      info,
      maxHp: e.maxHp,
    };
  });
  assert(spawnInfo.ok, 'vulture spawns via debug API', `pos=${spawnInfo.pos && spawnInfo.pos.map((n) => n.toFixed(1)).join(',')}`);
  assert(spawnInfo.distToPlayer > 20 && spawnInfo.distToPlayer < 28, 'spawned ~24 m ahead', `dist=${spawnInfo.distToPlayer.toFixed(2)}`);
  assert(spawnInfo.meshes + spawnInfo.sprites <= 45, 'procedural mesh primitive count <= ~45', `meshes=${spawnInfo.meshes} sprites=${spawnInfo.sprites}`);
  assert(spawnInfo.meshes + spawnInfo.sprites >= 30, 'mesh detailed enough', `meshes=${spawnInfo.meshes} sprites=${spawnInfo.sprites}`);
  approx(spawnInfo.rootScale, 1.7, 0.001, 'mesh scale ~1.7');
  assert(spawnInfo.hasRig, 'owned lane/searchlight rig created');
  assert(spawnInfo.boss && spawnInfo.boss.type === 'vulture' && spawnInfo.boss.weakPoints.length === 1, 'boss state initialized');
  assert(spawnInfo.boss.weakPoints[0].id === 'chinCannon' && spawnInfo.boss.weakPoints[0].name === 'CHIN CANNON', 'boss chinCannon weak point');
  approx(spawnInfo.boss.weakPoints[0].maxHp, spawnInfo.maxHp * 0.18, 0.2, 'boss weak point hp = 18% hull');
  assert(spawnInfo.info && spawnInfo.info.name === 'VULTURE GUNSHIP', 'getBossInfo name');
  assert(spawnInfo.info.weakPoints[0].id === 'chinCannon' && spawnInfo.info.weakPoints[0].broken === false, 'getBossInfo weak point intact');

  await page.waitForTimeout(200);
  const hud = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const panel = document.getElementById('boss-panel');
    const parts = document.getElementById('boss-parts');
    const name = document.getElementById('boss-name');
    const active = g.enemies.getActiveBoss();
    return {
      shown: !!(panel && panel.classList.contains('show')),
      name: name ? name.textContent : '',
      parts: parts ? parts.textContent : '',
      partsHtml: parts ? parts.innerHTML : '',
      activeType: active && active.typeId,
      activeInfo: g.enemies.getBossInfo(active),
    };
  });
  assert(hud.shown, 'boss HUD panel visible');
  assert((hud.name || '').includes('VULTURE'), 'boss HUD name', hud.name);
  assert((hud.parts || '').includes('CHIN CANNON') && !(hud.partsHtml || '').includes('broken'), 'boss HUD lists intact CHIN CANNON', hud.parts);

  // ---- observe full cycle: orbit -> telegraph -> strafe -> orbit --------
  const first = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    if (!e) return { error: 'no vulture' };
    const origExplode = g.enemyExplode;
    const origHurt = g.hurtPlayer;
    let explosions = 0;
    const explosionBlockDamage = [];
    let hurts = 0;
    const hurtAmounts = [];
    g.enemyExplode = function (pos, opts) {
      explosions++;
      if (opts && Number.isFinite(opts.blockDamage)) explosionBlockDamage.push(opts.blockDamage);
      return origExplode.call(g, pos, opts);
    };
    g.hurtPlayer = function (amount, ...rest) {
      hurts++;
      hurtAmounts.push(amount);
      return origHurt.call(g, amount, ...rest);
    };

    const t0 = performance.now();
    const fired0 = e.vultureFired || 0;
    const transitions = [];
    let last = e.vultureState;
    let teleStart = 0;
    let teleEnd = 0;
    let strafeStart = 0;
    let strafeEnd = 0;
    let passExplosions0 = 0;
    let passHurts0 = 0;
    let maxOwnProj = 0;
    let rigVisibleSeen = false;
    let rigPartsVisible = false;
    let rigChildren = 0;
    let rigHotHex = '';
    let minY = 99;
    let maxY = -99;
    const orbitDists = [];
    let orbitYawErrMax = 0;
    let passShots = 0;
    const deadline = t0 + 9200;

    while (performance.now() < deadline) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!e.alive) break;
      const now = performance.now();
      const st = e.vultureState;
      if (st !== last) {
        transitions.push(`${last}>${st}@${Math.round(now - t0)}ms`);
        if (st === 'telegraph') {
          teleStart = now;
          passExplosions0 = explosions;
          passHurts0 = hurts;
          const rig = e.vultureRig;
          if (rig) {
            rigChildren = rig.group.children.length;
            rigVisibleSeen = rig.group.visible;
            rigPartsVisible = !!(rig.beam.visible && rig.lane.visible && rig.ring.visible && rig.searchlight.visible);
            rigHotHex = rig.hotMat.color.getHexString();
          }
        } else if (st === 'strafe' && last === 'telegraph') {
          teleEnd = now;
          strafeStart = now;
        } else if (st === 'orbit' && last === 'strafe') {
          strafeEnd = now;
          passShots = (e.vultureFired || 0) - fired0;
        }
        last = st;
      }
      if (st === 'telegraph' || st === 'strafe') {
        const rig = e.vultureRig;
        if (rig && rig.group.visible && rig.group.parent) rigVisibleSeen = true;
        let own = 0;
        for (let i = 0; i < es.projectiles.length; i++) if (es.projectiles[i].source === e) own++;
        if (own > maxOwnProj) maxOwnProj = own;
      }
      const dist = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
      // Ignore the brief spawn approach / turn-in so orbit checks cover settled orbit before the pass.
      if (st === 'orbit' && teleStart === 0 && now - t0 > 1100) {
        orbitDists.push(dist);
        const yawT = Math.atan2(-(g.player.pos.x - e.pos.x), -(g.player.pos.z - e.pos.z));
        let dy = yawT - e.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        if (Math.abs(dy) > orbitYawErrMax) orbitYawErrMax = Math.abs(dy);
      }
      if (e.pos.y < minY) minY = e.pos.y;
      if (e.pos.y > maxY) maxY = e.pos.y;
      if (strafeEnd && st === 'orbit') break;
    }
    g.enemyExplode = origExplode;
    g.hurtPlayer = origHurt;
    const rig = e.vultureRig;
    let orbitMin = Infinity;
    let orbitMax = 0;
    let orbitSum = 0;
    for (let i = 0; i < orbitDists.length; i++) {
      if (orbitDists[i] < orbitMin) orbitMin = orbitDists[i];
      if (orbitDists[i] > orbitMax) orbitMax = orbitDists[i];
      orbitSum += orbitDists[i];
    }
    let ownAfter = 0;
    for (let i = 0; i < es.projectiles.length; i++) if (es.projectiles[i].source === e) ownAfter++;
    return {
      transitions,
      teleDur: teleStart && teleEnd ? teleEnd - teleStart : -1,
      strafeDur: strafeStart && strafeEnd ? strafeEnd - strafeStart : -1,
      passShots,
      passExplosions: explosions - passExplosions0,
      passHurts: hurts - passHurts0,
      explosionBlockDamage: explosionBlockDamage.slice(0, 4),
      hurtAmounts: hurtAmounts.slice(0, 4),
      maxOwnProj,
      ownAfter,
      rigVisibleSeen,
      rigPartsVisible,
      rigChildren,
      rigHotHex,
      minY,
      maxY,
      orbitCount: orbitDists.length,
      orbitMin,
      orbitMax,
      orbitAvg: orbitSum / Math.max(1, orbitDists.length),
      orbitYawErrMax,
      cycles: e.vultureCycles,
      passes: e.vulturePasses,
      finalState: e.vultureState,
      rigHiddenAfter: rig ? !rig.group.visible : null,
      passEndedAt: strafeEnd,
      cooldownAfter: e.vultureCooldown,
      firedTotal: e.vultureFired,
      explodingBlockDamage: explosionBlockDamage,
    };
  });
  assert(!first.error, 'first-cycle observer ran', first.error || '');
  assert(first.transitions.some((t) => t.startsWith('orbit>telegraph@')), 'orbit -> telegraph transition', first.transitions.join(' | '));
  assert(first.rigVisibleSeen && first.rigPartsVisible && first.rigChildren === 4, 'red lane/searchlight rig visible during telegraph', `children=${first.rigChildren} hot=#${first.rigHotHex}`);
  assert(first.rigHotHex === 'ff2f26', 'telegraph lane material is red', `#${first.rigHotHex}`);
  assert(first.teleDur >= 1050 && first.teleDur <= 1350, 'telegraph duration ~1.2 s', `${first.teleDur.toFixed(0)} ms`);
  assert(first.transitions.some((t) => t.includes('telegraph>strafe@')), 'telegraph -> strafe transition', first.transitions.join(' | '));
  assert(first.strafeDur >= 1550 && first.strafeDur <= 2100, 'strafe pass duration 1.6-2.0 s', `${first.strafeDur.toFixed(0)} ms`);
  assert(first.passShots >= 7 && first.passShots <= 9, 'strafe burst 7-9 shots', `shots=${first.passShots}`);
  assert(first.maxOwnProj >= 1, 'standard projectiles spawned during pass', `maxConcurrent=${first.maxOwnProj}`);
  assert(first.passExplosions >= 1 || first.passHurts >= 1, 'shots hit player/world during pass', `explosions=${first.passExplosions} hurts=${first.passHurts} block=${JSON.stringify(first.explosionBlockDamage)}`);
  assert(first.rigHiddenAfter === true, 'rig hidden after pass');
  assert(first.finalState === 'orbit', 'returned to orbit after pass', first.finalState);
  assert(first.passes === 1 && first.cycles === 1, 'cycle counters advanced once', `cycles=${first.cycles} passes=${first.passes}`);
  assert(first.orbitCount > 20 && first.orbitAvg >= 23 && first.orbitAvg <= 31, 'orbit range ~24-30 m', `avg=${first.orbitAvg.toFixed(1)} min=${first.orbitMin.toFixed(1)} max=${first.orbitMax.toFixed(1)}`);
  assert(first.orbitYawErrMax < 0.35, 'faces target while orbiting', `maxYawErr=${first.orbitYawErrMax.toFixed(2)} rad`);
  assert(first.minY >= 7.9 && first.maxY <= 20.2, 'altitude kept 8-20 m', `min=${first.minY.toFixed(2)} max=${first.maxY.toFixed(2)}`);

  // ---- second cycle: measure cooldown, interrupt telegraph with stagger --
  const second = await page.evaluate(async (prevEnd) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    if (!e) return { error: 'no vulture' };
    const t0 = performance.now();
    let teleAt = 0;
    while (performance.now() - t0 < 4600) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!e.alive) break;
      if (e.vultureState === 'telegraph') {
        teleAt = performance.now();
        break;
      }
    }
    if (!teleAt) return { error: 'second telegraph not reached', state: e.vultureState, cooldown: e.vultureCooldown };
    const cooldownMeasured = teleAt - prevEnd;
    const firedBeforeStagger = e.vultureFired || 0;
    // let the telegraph paint briefly, then land a boss stagger.
    await new Promise((r) => setTimeout(r, 250));
    const before = {
      state: e.vultureState,
      rigVisible: !!(e.vultureRig && e.vultureRig.group.visible),
      rigParent: !!(e.vultureRig && e.vultureRig.group.parent),
    };
    if (e.vultureState !== 'telegraph') return { error: 'left telegraph before stagger', before };
    es._triggerBossStagger(e, 1.0);
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    const afterStagger = {
      staggered: !!(e.boss && e.boss.staggered),
      state: e.vultureState,
      rigVisible: !!(e.vultureRig && e.vultureRig.group.visible),
      staggerCount: e.boss && e.boss.staggerCount,
      staggerT: e.boss && e.boss.staggeredT,
      staggerMax: e.boss && e.boss.staggeredMax,
      fired: e.vultureFired || 0,
      cooldown: e.vultureCooldown,
    };
    let badState = null;
    let shotsDuringStagger = 0;
    let cooldownDrift = 0;
    const tS = performance.now();
    const dur = (e.boss && e.boss.staggeredMax) || 2.2;
    const observeMs = Math.max(800, (dur * 0.65) * 1000);
    while (performance.now() - tS < observeMs) {
      await new Promise((r) => requestAnimationFrame(r));
      if (e.vultureState === 'telegraph' || e.vultureState === 'strafe') badState = e.vultureState;
      if ((e.vultureFired || 0) > afterStagger.fired) shotsDuringStagger += (e.vultureFired || 0) - afterStagger.fired - shotsDuringStagger;
      if (Math.abs(e.vultureCooldown - afterStagger.cooldown) > cooldownDrift) cooldownDrift = Math.abs(e.vultureCooldown - afterStagger.cooldown);
    }
    let endWaitFrames = 0;
    while (performance.now() - tS < (dur + 0.8) * 1000 && e.boss && e.boss.staggered) {
      await new Promise((r) => requestAnimationFrame(r));
      endWaitFrames++;
    }
    const afterEnd = {
      staggered: !!(e.boss && e.boss.staggered),
      state: e.vultureState,
      fired: e.vultureFired || 0,
      cooldown: e.vultureCooldown,
      staggerCount: e.boss && e.boss.staggerCount,
    };
    return {
      cooldownMeasured,
      firedBeforeStagger,
      before,
      afterStagger,
      badState,
      shotsDuringStagger,
      cooldownDrift,
      afterEnd,
      endWaitFrames,
    };
  }, first.passEndedAt);
  assert(!second.error, 'second-cycle/stagger observer ran', second.error || '');
  assert(second.cooldownMeasured >= 2250 && second.cooldownMeasured <= 3450, 'cooldown ~2.4-3.2 s between passes', `${second.cooldownMeasured.toFixed(0)} ms`);
  assert(second.before.state === 'telegraph' && second.before.rigVisible && second.before.rigParent, 'second telegraph paints lane before stagger', JSON.stringify(second.before));
  assert(second.afterStagger.staggered && second.afterStagger.staggerCount === 1, 'boss stagger triggered', `staggered=${second.afterStagger.staggered} count=${second.afterStagger.staggerCount}`);
  assert(second.afterStagger.state === 'orbit' && !second.afterStagger.rigVisible, 'stagger interrupts telegraph & hides lane rig', `state=${second.afterStagger.state} rig=${second.afterStagger.rigVisible}`);
  assert(second.badState === null, 'no telegraph/strafe during stagger', String(second.badState));
  assert(second.shotsDuringStagger === 0, 'no shots during stagger', `${second.shotsDuringStagger}`);
  assert(second.cooldownDrift <= 0.05, 'stagger pauses cooldown', `drift=${second.cooldownDrift.toFixed(3)}`);
  assert(second.afterEnd.staggered === false && second.afterEnd.staggerCount === 1, 'stagger expires cleanly', `staggered=${second.afterEnd.staggered}`);

  // ---- weak-point multiplier / break / withdraw / HUD broken ------------
  const wpTest = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    if (!e) return { error: 'no vulture' };
    e.vultureCooldown = 99; // keep deterministic: no new telegraph during damage probes
    const maxHp = e.maxHp;
    const wp = e.boss.weakPoints[0];
    const wpPos = es.weakPointWorldPos(e, 'chinCannon');
    const bodyPos = e.pos.clone();
    const dir = { x: 0, y: 0, z: 1 };

    const hp0 = e.hp;
    const rBody = es.damageEnemy(e, 10, dir, bodyPos);
    const bodyApplied = hp0 - e.hp;
    const hp1 = e.hp;
    const rWp = es.damageEnemy(e, 10, dir, wpPos);
    const wpApplied = hp1 - e.hp;
    const staggeredNow = !!(e.boss && e.boss.staggered);
    const infoBefore = es.getBossInfo(e);
    const wpHpBefore = wp.hp;
    const hp2 = e.hp;
    // Arm a would-be cooldown so a broken withdrawal can be proven to stay passive past it.
    e.vultureCooldown = 0.2;
    const breakRaw = wp.hp / wp.damageMult + 1;
    const rBreak = es.damageEnemy(e, breakRaw, dir, wpPos);
    const breakDrop = hp2 - e.hp;
    const infoAfter = es.getBossInfo(e);
    const distWp = Math.hypot(wpPos.x - e.pos.x, wpPos.y - e.pos.y, wpPos.z - e.pos.z);
    return {
      maxHp,
      hp0,
      bodyApplied,
      wpApplied,
      staggeredNow,
      rBody,
      rWp,
      wpHpBefore,
      breakRaw,
      rBreak,
      breakDrop,
      breakExpected: breakRaw * 1.7 + maxHp * 0.05,
      wpBroken: wp.broken,
      chinBroken: e.chinBroken,
      cannonBroken: e.cannonBroken,
      infoBefore,
      infoAfter,
      distWp,
      state: e.vultureState,
      rigVisible: !!(e.vultureRig && e.vultureRig.group.visible),
      cannonHex: e.vultureCannonMat ? e.vultureCannonMat.color.getHexString() : null,
      cannonIntensity: e.vultureCannonMat ? e.vultureCannonMat.emissiveIntensity : null,
      firing: e.vultureBurstLeft,
      fired: e.vultureFired,
      cycles: e.vultureCycles,
    };
  });
  assert(!wpTest.error, 'weak-point probe ran', wpTest.error || '');
  assert(wpTest.staggeredNow === false, 'not staggered during weak-point probe');
  approx(wpTest.bodyApplied, 10, 0.001, 'body damage unmultiplied');
  approx(wpTest.wpApplied, 17, 0.001, 'weak point damage x1.7');
  assert(wpTest.rWp && wpTest.rWp.weakPoint === 'chinCannon', 'damageEnemy reports weakPoint chinCannon', JSON.stringify(wpTest.rWp));
  assert(wpTest.infoBefore.weakPoints[0].broken === false && wpTest.infoBefore.weakPoints[0].damageMult === 1.7, 'boss info weak point multiplier');
  assert(wpTest.rBreak && wpTest.rBreak.partBroken === true, 'weak point breaks on lethal part damage', JSON.stringify(wpTest.rBreak));
  approx(wpTest.breakDrop, wpTest.breakExpected, 0.2, 'break applies 5% hull fracture damage');
  assert(wpTest.wpBroken === true, 'wp.broken set');
  assert(wpTest.chinBroken === true && wpTest.cannonBroken === true, 'chinBroken/cannonBroken flags set');
  assert(wpTest.infoAfter.weakPoints[0].broken === true, 'getBossInfo shows weak point broken', JSON.stringify(wpTest.infoAfter.weakPoints[0]));
  assert(wpTest.infoAfter.cannonBroken === true, 'getBossInfo cannonBroken reflects chin break');
  assert(wpTest.state === 'withdraw' && wpTest.rigVisible === false && wpTest.firing <= 0, 'break cancels lane/strafe and enters withdrawal', `state=${wpTest.state} rig=${wpTest.rigVisible} burst=${wpTest.firing}`);
  assert(wpTest.cannonHex === '1c1e21' && wpTest.cannonIntensity === 0, 'chin cannon mesh darkened on break', `#${wpTest.cannonHex} emissive=${wpTest.cannonIntensity}`);
  assert(wpTest.distWp > 2.3 && wpTest.distWp < 3.2, 'weak point offset matches mesh chin (~2.6 m)', `dist=${wpTest.distWp.toFixed(2)} m`);

  await page.waitForTimeout(180);
  const withdraw = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    if (!e) return { error: 'no vulture' };
    const fired0 = e.vultureFired || 0;
    const cycles0 = e.vultureCycles || 0;
    const passed0 = e.vulturePasses || 0;
    const dist0 = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
    const y0 = e.pos.y;
    let minDist = 999;
    let maxDist = 0;
    let maxY = 0;
    let minY = 99;
    let sawAttackState = false;
    let ownProjMax = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 3400) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!e.alive) break;
      const dist = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
      if (dist < minDist) minDist = dist;
      if (dist > maxDist) maxDist = dist;
      if (e.pos.y > maxY) maxY = e.pos.y;
      if (e.pos.y < minY) minY = e.pos.y;
      if (e.vultureState === 'telegraph' || e.vultureState === 'strafe') sawAttackState = true;
      let own = 0;
      for (let i = 0; i < es.projectiles.length; i++) if (es.projectiles[i].source === e) own++;
      if (own > ownProjMax) ownProjMax = own;
    }
    const parts = document.getElementById('boss-parts');
    const info = es.getBossInfo(e);
    return {
      firedDelta: (e.vultureFired || 0) - fired0,
      cyclesDelta: (e.vultureCycles || 0) - cycles0,
      passedDelta: (e.vulturePasses || 0) - passed0,
      state: e.vultureState,
      rigVisible: !!(e.vultureRig && e.vultureRig.group.visible),
      sawAttackState,
      ownProjMax,
      dist0,
      distEnd: Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z),
      minDist,
      maxDist,
      y0,
      minY,
      maxY,
      hp: e.hp,
      alive: e.alive,
      hudPartsText: parts ? parts.textContent : '',
      hudPartsHtml: parts ? parts.innerHTML : '',
      infoBroken: info && info.weakPoints[0].broken,
    };
  });
  assert(!withdraw.error, 'withdraw observer ran', withdraw.error || '');
  assert(withdraw.state === 'withdraw' && !withdraw.rigVisible, 'stays in withdrawal without lane visuals', `state=${withdraw.state}`);
  assert(withdraw.firedDelta === 0 && withdraw.cyclesDelta === 0 && withdraw.passedDelta === 0, 'no attacks after chin cannon break', `fired+${withdraw.firedDelta} cycles+${withdraw.cyclesDelta}`);
  assert(withdraw.sawAttackState === false && withdraw.ownProjMax === 0, 'strafe/cannon disabled after break');
  assert(withdraw.alive && withdraw.hp > 0, 'still alive & killable in withdrawal', `hp=${withdraw.hp.toFixed(0)}`);
  assert(withdraw.maxY > withdraw.y0 + 1.2 && withdraw.maxY >= 13.5, 'withdraw climbs higher', `y ${withdraw.y0.toFixed(1)} -> max ${withdraw.maxY.toFixed(1)}`);
  assert(withdraw.maxDist > withdraw.dist0 + 1.2, 'withdraw opens stand-off distance', `dist ${withdraw.dist0.toFixed(1)} -> max ${withdraw.maxDist.toFixed(1)}`);
  assert(withdraw.hudPartsText.includes('CHIN CANNON') && withdraw.hudPartsHtml.includes('broken'), 'boss HUD shows broken CHIN CANNON', withdraw.hudPartsText);
  assert(withdraw.infoBroken === true, 'getBossInfo remains broken during withdrawal');

  // ---- kill cleanup -----------------------------------------------------
  const death = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const e = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    if (!e) return { error: 'no vulture' };
    const rigsBefore = es.group.children.filter((c) => c.name === 'vulture-rig').length;
    const res = es.damageEnemy(e, 1e6, { x: 0, y: 0, z: 1 }, e.pos.clone());
    const rigAfterDeath = e.vultureRig;
    const ownProj = es.projectiles.filter((p) => p.source === e).length;
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    const rigsAfter = es.group.children.filter((c) => c.name === 'vulture-rig').length;
    return {
      res,
      rigsBefore,
      rigAfterDeath,
      ownProj,
      inList: es.enemies.includes(e),
      rigsAfter,
      state: e.vultureState,
      cannonMatNull: e.vultureCannonMat === null,
      visualNull: e.visual === null,
      panelShown: document.getElementById('boss-panel').classList.contains('show'),
      activeBoss: g.enemies.getActiveBoss(),
    };
  });
  assert(!death.error, 'kill probe ran', death.error || '');
  assert(death.res && death.res.killed === true, 'vulture killed by damageEnemy', JSON.stringify(death.res));
  assert(death.rigsBefore === 1 && death.rigAfterDeath === null && death.rigsAfter === 0, 'onDeath/onRemove removes owned lane rig', `before=${death.rigsBefore} after=${death.rigsAfter}`);
  assert(death.ownProj === 0, 'no leftover owned projectiles on death', `${death.ownProj}`);
  assert(death.inList === false && death.state === 'removed', 'removed from enemy list and onRemove ran', `inList=${death.inList} state=${death.state}`);
  assert(death.cannonMatNull === true && death.visualNull === true, 'owned cannon material disposed/null, visual released');
  assert(death.panelShown === false && death.activeBoss === null, 'boss HUD hides after death');

  // ---- building avoidance near a tower ----------------------------------
  const towerTest = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    let tower = null;
    for (const b of g.world.blocks.values()) {
      if (!b || b.hp <= 0) continue;
      if (b.iy === 5 && b.chunk === 0) {
        tower = b;
        break;
      }
    }
    if (!tower) {
      for (const b of g.world.blocks.values()) {
        if (!b || b.hp <= 0) continue;
        if (b.iy >= 3 && (!tower || b.iy > tower.iy)) tower = b;
      }
    }
    if (!tower) return { error: 'no tower block found' };
    const tx = tower.pos.x;
    const tz = tower.pos.z;
    const side = tx > 0 ? -1 : 1; // player on the in-bounds side of the tower
    const playerX = Math.max(-58, Math.min(58, tx + side * 26));
    // Pick a free-air launch point close to the tower so the flight path must avoid it.
    let spawnX = null;
    let spawnZ = null;
    let spawnR = 0;
    for (let r = 8; r <= 12 && spawnX === null; r += 2) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const cx = tx + Math.cos(a) * r;
        const cz = tz + Math.sin(a) * r;
        if (Math.abs(cx) > 56 || cz < g.world.zMin + 8 || cz > g.world.zMax - 8) continue;
        if (!g.world.sphereHit({ x: cx, y: 12, z: cz }, 1.7)) {
          spawnX = cx;
          spawnZ = cz;
          spawnR = r;
          break;
        }
      }
    }
    if (spawnX === null) {
      spawnX = Math.max(-56, Math.min(56, tx + side * 8));
      spawnZ = tz;
      spawnR = 8;
    }
    bp.setPlayer(playerX, tz, 0, 0);
    const id = bp.spawnEnemy('vulture', spawnX, 12, spawnZ);
    const e = es.enemies.find((x) => x.id === id);
    if (!e) return { error: 'spawn failed' };
    // Aim the orbit target into the tower so the ship must steer around it.
    e.orbitAngle = side > 0 ? Math.PI : 0;
    e.orbitSpeed = 0;
    e.prefDist = 26;
    e.vultureCooldown = 0.5;
    const towerHit = g.world.sphereHit(tower.pos, 0.9);
    let penetrations = 0;
    let maxPenetrationRadius = 0;
    let minTowerDist = 999;
    let minY = 99;
    let maxY = -99;
    let frames = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 1900) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!e.alive) break;
      frames++;
      const hit = g.world.sphereHit(e.pos, 1.0);
      if (hit) penetrations++;
      const dTower = Math.hypot(e.pos.x - tx, e.pos.z - tz);
      if (dTower < minTowerDist) minTowerDist = dTower;
      if (e.pos.y < minY) minY = e.pos.y;
      if (e.pos.y > maxY) maxY = e.pos.y;
    }
    const finalHit = !!g.world.sphereHit(e.pos, 1.0);
    return {
      tower: { x: tx, y: tower.pos.y, z: tz, iy: tower.iy, chunk: tower.chunk },
      towerHit: !!towerHit,
      spawnX,
      spawnZ,
      spawnR,
      playerX,
      penetrations,
      finalHit,
      minTowerDist,
      minY,
      maxY,
      frames,
      state: e.vultureState,
      pos: [e.pos.x, e.pos.y, e.pos.z],
      sphereHitRadius15: !!g.world.sphereHit(e.pos, 1.5),
      inBounds: Math.abs(e.pos.x) <= 64 && e.pos.z >= g.world.zMin + 1 && e.pos.z <= g.world.zMax - 1 && e.pos.y >= 7.9 && e.pos.y <= 20.1,
      hasRig: !!(e.vultureRig && e.vultureRig.group.parent),
    };
  });
  assert(!towerTest.error, 'tower avoidance setup ran', towerTest.error || '');
  assert(towerTest.towerHit === true, 'tower block confirmed solid at test site', JSON.stringify(towerTest.tower));
  assert(towerTest.frames > 30, 'avoidance sampled frames', `${towerTest.frames}`);
  assert(towerTest.penetrations === 0 && towerTest.finalHit === false, 'no building penetration near tower', `penetrations=${towerTest.penetrations} finalHit=${towerTest.finalHit} minTowerDist=${towerTest.minTowerDist.toFixed(1)}`);
  assert(towerTest.sphereHitRadius15 === false, 'keeps air collision clearance near tower');
  assert(towerTest.inBounds === true && towerTest.minY >= 7.9 && towerTest.maxY <= 20.2, 'stays inside arena & altitude bounds', `pos=${towerTest.pos.map((n) => n.toFixed(1)).join(',')} y=[${towerTest.minY.toFixed(1)},${towerTest.maxY.toFixed(1)}]`);

  // ---- reset cleanup + module re-usability ------------------------------
  const resetTest = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const es = g.enemies;
    const v = es.enemies.find((x) => x.typeId === 'vulture' && x.alive);
    const rigBefore = !!(v && v.vultureRig && v.vultureRig.group.parent);
    // trigger at least one cannon shot so reset also clears system projectiles
    if (v) {
      v.vultureState = 'strafe';
      v.vultureStateT = 0;
      v.vultureStrafeDur = 1.8;
      v.vulturePassEndX = v.pos.x;
      v.vulturePassEndY = v.pos.y;
      v.vulturePassEndZ = v.pos.z - 10;
      v.vultureLaneDirX = 0;
      v.vultureLaneDirZ = -1;
      v.vultureBurstLeft = 2;
      v.vultureShotT = 0.01;
      v.vultureShotGap = 0.2;
      v.chinBroken = false;
      v.cannonBroken = false;
      v.vultureChinWp.broken = false;
      v.vultureChinWp.hp = v.vultureChinWp.maxHp;
      await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));
    }
    const projectilesBefore = es.projectiles.filter((p) => p.source === v).length;
    const rigsBeforeReset = es.group.children.filter((c) => c.name === 'vulture-rig').length;

    bp.start(); // resetRun -> enemies.reset -> plugin onReset
    const es2 = bp.game.enemies;
    const rigsAfterReset = es2.group.children.filter((c) => c.name === 'vulture-rig').length;
    const enemiesAfterReset = es2.enemies.length;
    const projectilesAfterReset = es2.projectiles.length;
    const stateAfterReset = bp.state().state;

    for (let i = es2.pending.length - 1; i >= 0; i--) es2._removePending(i, false);
    es2.spawnTimer = 1e9;
    const id = bp.spawnEnemy('vulture', 0, 15, 39.2);
    const e2 = es2.enemies.find((x) => x.id === id);
    const result = {
      rigBefore,
      projectilesBefore,
      rigsBeforeReset,
      rigsAfterReset,
      enemiesAfterReset,
      projectilesAfterReset,
      stateAfterReset,
      freshSpawn: !!e2,
      freshRig: !!(e2 && e2.vultureRig && e2.vultureRig.group.parent),
      freshRigVisible: !!(e2 && e2.vultureRig && e2.vultureRig.group.visible),
      freshState: e2 && e2.vultureState,
      freshWp: !!(e2 && e2.boss && e2.boss.weakPoints[0] && e2.boss.weakPoints[0].broken === false),
      freshCooldown: e2 && e2.vultureCooldown,
    };
    // Force a mid-pass state and break the chin cannon before the next update:
    // the burst must abort with zero shells fired.
    if (e2) {
      e2.vultureState = 'strafe';
      e2.vultureStateT = 0;
      e2.vultureStrafeDur = 2;
      e2.vultureStrafeSpeed = 23;
      e2.vulturePassEndX = e2.pos.x + 20;
      e2.vulturePassEndY = e2.pos.y;
      e2.vulturePassEndZ = e2.pos.z;
      e2.vultureLaneDirX = 1;
      e2.vultureLaneDirZ = 0;
      e2.vultureBurstLeft = 4;
      e2.vultureShotT = 0.01;
      e2.vultureShotGap = 0.2;
      if (e2.vultureRig) e2.vultureRig.group.visible = true;
      const wp2 = e2.boss.weakPoints[0];
      const wpPos2 = es2.weakPointWorldPos(e2, 'chinCannon');
      const firedBefore = e2.vultureFired || 0;
      const breakRes = es2.damageEnemy(e2, wp2.hp / wp2.damageMult + 1, { x: 0, y: 0, z: 1 }, wpPos2);
      await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));
      result.midPassAbort = {
        partBroken: !!(breakRes && breakRes.partBroken),
        firedDelta: (e2.vultureFired || 0) - firedBefore,
        burstLeft: e2.vultureBurstLeft,
        state: e2.vultureState,
        rigVisible: !!(e2.vultureRig && e2.vultureRig.group.visible),
        ownProjectiles: es2.projectiles.filter((p) => p.source === e2).length,
        chinBroken: e2.chinBroken,
      };
    }
    return result;
  });
  assert(resetTest.rigBefore === true && resetTest.rigsBeforeReset === 1, 'live rig existed before reset', `rigs=${resetTest.rigsBeforeReset}`);
  assert(resetTest.projectilesBefore >= 1, 'cannon projectile in flight before reset', `${resetTest.projectilesBefore}`);
  assert(resetTest.rigsAfterReset === 0 && resetTest.enemiesAfterReset === 0 && resetTest.projectilesAfterReset === 0, 'reset clears rigs/enemies/projectiles', `rigs=${resetTest.rigsAfterReset} enemies=${resetTest.enemiesAfterReset} projectiles=${resetTest.projectilesAfterReset}`);
  assert(resetTest.stateAfterReset === 'playing', 'restarted cleanly after reset', resetTest.stateAfterReset);
  assert(resetTest.freshSpawn && resetTest.freshRig && resetTest.freshRigVisible === false && resetTest.freshState === 'orbit', 'onReset leaves plugin reusable', `state=${resetTest.freshState}`);
  assert(resetTest.freshWp === true && resetTest.freshCooldown >= 2.3 && resetTest.freshCooldown <= 3.3, 'fresh vulture boss/cooldown initialized', `cooldown=${resetTest.freshCooldown.toFixed(2)}`);
  assert(resetTest.midPassAbort && resetTest.midPassAbort.partBroken === true, 'mid-pass weak point break detected', JSON.stringify(resetTest.midPassAbort));
  assert(resetTest.midPassAbort.firedDelta === 0 && resetTest.midPassAbort.ownProjectiles === 0, 'mid-pass cannon burst aborts on break', JSON.stringify(resetTest.midPassAbort));
  assert(resetTest.midPassAbort.state === 'withdraw' && resetTest.midPassAbort.rigVisible === false && resetTest.midPassAbort.burstLeft === 0, 'mid-pass break cancels lane & switches to withdrawal', JSON.stringify(resetTest.midPassAbort));

  assert(consoleErrors.length === 0, 'zero console errors', consoleErrors.join(' | '));
  assert(pageErrors.length === 0, 'zero page errors', pageErrors.join(' | '));
} catch (err) {
  failures.push(`EXCEPTION ${err && err.stack ? err.stack : err}`);
} finally {
  if (browser) {
    try {
      await browser.close();
    } catch (err) {
      failures.push(`browser close failed: ${err}`);
    }
  }
}

const elapsed = ((Date.now() - tStart) / 1000).toFixed(2);
for (const line of checks) console.log(line);
if (failures.length) {
  for (const line of failures) console.error(line);
  console.error(`VULTURE TEST FAILED (${elapsed}s)`);
  process.exitCode = 1;
} else {
  console.log(`VULTURE TEST PASSED (${checks.length} checks, ${elapsed}s)`);
  if (Number(elapsed) >= 25) console.log(`WARN runtime ${elapsed}s >= 25s target`);
}
