// Feedback/VFX lane test: stronger explosion camera shake, procedural lens
// grime overlay, airborne debris, sprint dash FX and jetpack rocket-dash FX.
// Run after `npm run build`:  node tests/feature_feedback_fx.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = process.env.FEEDBACK_FX_SHOT_DIR || '/tmp/bp_feedback_fx_shots';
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

// ---- install test helpers on window (persist across in-page restarts) ------
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__FX = {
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
    restart(mode = 'medium') {
      bp.setDifficulty(mode);
      bp.start();
      this.isolate();
    },
    place(x, z, yaw = 0, pitch = 0) {
      g.world.updateChunks(z);
      bp.setPlayer(x, z, yaw, pitch);
      g.player.grounded = true;
      g.player.syncCamera();
    },
    findOpenLane() {
      const blocks = [...g.world.blocks.values()];
      const xs = [0, 4, -4, 8, -8, 12, -12, 16, -16];
      for (const x of xs) {
        for (let z = 60; z >= 30; z -= 2) {
          let clear = true;
          for (const b of blocks) {
            const p = b.pos;
            if (!p) continue;
            if (Math.abs(p.x - x) < 1.95 && p.z > z - 13 && p.z < z + 1.6 && p.y < 4.4) {
              clear = false;
              break;
            }
          }
          if (clear) return { x, z };
        }
      }
      return null;
    },
    canvasAlpha() {
      const c = g.lensFx.canvas;
      const ctx = g.lensFx.ctx;
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      let max = 0;
      let n = 0;
      for (let i = 3; i < d.length; i += 4 * 37) {
        sum += d[i];
        if (d[i] > max) max = d[i];
        n++;
      }
      return { mean: +(sum / n).toFixed(3), max, samples: n };
    },
    debrisAir() {
      const d = g.fx.debris;
      let active = 0;
      let air = 0;
      let maxY = 0;
      let minY = 999;
      for (const it of d.items) {
        if (!it.active || !it.mesh.visible) continue;
        active++;
        const m = it.mesh.position;
        const gh = g.world.groundHeightAt(m.x, m.z);
        const above = m.y - gh;
        if (above > 0.8 && !it.resting) air++;
        if (above > maxY) maxY = above;
        if (above < minY) minY = above;
      }
      return { active, air, maxY: +maxY.toFixed(2), minY: minY > 900 ? 0 : +minY.toFixed(2), spread: +(maxY - (minY > 900 ? 0 : minY)).toFixed(2) };
    },
    particles() {
      const count = (sys) => {
        let n = 0;
        for (const p of sys.pool) if (p.active) n++;
        return n;
      };
      return { fire: count(g.fx.fire), smoke: count(g.fx.smoke), debris: g.fx.debris.activeCount, debrisAir: g.fx.debris.airborneCount };
    },
    snapPlayer() {
      return {
        x: g.player.pos.x,
        y: g.player.pos.y,
        z: g.player.pos.z,
        eye: g.player.eye,
        land: g.player.landOffset,
        yaw: g.player.yaw,
        pitch: g.player.pitch,
        lean: g.player.lean,
      };
    },
  };
});

// ==========================================================================
// A. BOOT / MENU BASELINE
// ==========================================================================
const menu = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  const lensRoot = document.getElementById('lens-fx');
  const mvRoot = document.getElementById('movement-fx');
  const hud = document.getElementById('hud');
  const cs = (el, prop) => (el ? getComputedStyle(el)[prop] : null);
  return {
    state: g.state,
    lens: fb.lens,
    movement: fb.movement,
    debris: fb.debris,
    shake: fb.shake,
    lensDom: !!lensRoot && lensRoot.isConnected,
    mvDom: !!mvRoot && mvRoot.isConnected,
    lensPE: cs(lensRoot, 'pointerEvents'),
    mvPE: cs(mvRoot, 'pointerEvents'),
    lensZ: Number(cs(lensRoot, 'zIndex')),
    mvZ: Number(cs(mvRoot, 'zIndex')),
    hudZ: Number(cs(hud, 'zIndex')),
    lensVis: cs(lensRoot, 'visibility'),
    lensOpacity: cs(lensRoot, 'opacity'),
    mvVis: cs(mvRoot, 'visibility'),
  };
});
check(
  'boot: lens (z7) + movement (z9) overlays injected below HUD (z10), pointer-events none',
  menu.lensDom &&
    menu.mvDom &&
    menu.lensPE === 'none' &&
    menu.mvPE === 'none' &&
    menu.lensZ === 7 &&
    menu.mvZ === 9 &&
    menu.hudZ === 10 &&
    menu.lensZ < menu.hudZ &&
    menu.mvZ < menu.hudZ,
  `lens z=${menu.lensZ} pe=${menu.lensPE} · movement z=${menu.mvZ} pe=${menu.mvPE} · hud z=${menu.hudZ}`,
);
check(
  'menu: overlays hidden, zero dirt splats / debris, shake at rest',
  menu.state === 'menu' &&
    !menu.lens.visible &&
    !menu.movement.visible &&
    menu.lensVis === 'hidden' &&
    menu.mvVis === 'hidden' &&
    menu.lens.activeSplats === 0 &&
    menu.lens.dirtLevel === 0 &&
    menu.debris.active === 0 &&
    menu.shake.trauma === 0,
  `lensVis=${menu.lensVis} mvVis=${menu.mvVis} dirt=${menu.lens.dirtLevel} debris=${menu.debris.active} shake=${menu.shake.trauma}`,
);

// ==========================================================================
// B. START + BASELINE
// ==========================================================================
await page.evaluate(() => {
  window.__FX.restart('medium');
  window.__FX.place(0, 62, 0, 0);
});
await page.waitForTimeout(450);
const startState = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  const cs = getComputedStyle(document.getElementById('lens-fx'));
  return {
    state: g.state,
    lens: fb.lens,
    movement: fb.movement,
    debris: fb.debris,
    shake: fb.shake,
    lensVis: cs.visibility,
    lensOpacity: cs.opacity,
    alpha: window.__FX.canvasAlpha(),
  };
});
check(
  'start: lens layer visible while playing, dynamic dirt empty (base grime only)',
  startState.state === 'playing' &&
    startState.lens.visible &&
    startState.lensVis === 'visible' &&
    startState.lens.activeSplats === 0 &&
    startState.lens.dirtLevel === 0 &&
    startState.lens.dom,
  `visible=${startState.lens.visible} vis=${startState.lensVis} splats=${startState.lens.activeSplats} dirt=${startState.lens.dirtLevel} baseAlpha=${startState.alpha.mean}`,
);
check(
  'start: movement overlay idle + debris cleared',
  !startState.movement.visible &&
    startState.movement.sprintK === 0 &&
    startState.movement.jetK === 0 &&
    startState.debris.active === 0 &&
    startState.debris.spawned === 0,
  `mvVisible=${startState.movement.visible} debris=${startState.debris.active}`,
);

// ==========================================================================
// C. EXPLOSION SHAKE + AIRBORNE DEBRIS + LENS GRIME
// ==========================================================================
const baseLensAlpha = startState.alpha.mean;
const baseDebrisSpawned = startState.debris.spawned;

// Big rocket-style blast 10 m ahead of the player (facing -Z).
const bigBlast = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const p = g.player;
  const snap = window.__FX.snapPlayer();
  p.shakePeak = 0;
  p.shakeCount = 0;
  // Trigger through the real detonate() path (R-6 rocket source).
  bp.explodeAt(0, 1.2, 52, { radius: 7, damage: 60, selfDamage: 0, source: 'rocket' });
  const t0 = performance.now();
  let maxPitch = 0;
  let maxYaw = 0;
  let maxRoll = 0;
  let maxOff = 0;
  let maxTrauma = 0;
  let maxFovKick = 0;
  let peakDebrisAir = 0;
  await new Promise((resolve) => {
    function tick() {
      const s = p.getShakeDebug();
      maxTrauma = Math.max(maxTrauma, s.trauma);
      maxPitch = Math.max(maxPitch, Math.abs(g.camera.rotation.x - p.pitch));
      maxYaw = Math.max(maxYaw, Math.abs(g.camera.rotation.y - p.yaw));
      maxRoll = Math.max(maxRoll, Math.abs(g.camera.rotation.z - p.lean));
      const off = Math.hypot(
        g.camera.position.x - snap.x,
        g.camera.position.y - (snap.y + snap.eye + p.landOffset),
        g.camera.position.z - snap.z,
      );
      maxOff = Math.max(maxOff, off);
      maxFovKick = Math.max(maxFovKick, g.fovKick);
      peakDebrisAir = Math.max(peakDebrisAir, g.fx.debris.airborneCount);
      if (performance.now() - t0 < 150) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
  const fb = bp.feedback();
  const finiteCam =
    [g.camera.position.x, g.camera.position.y, g.camera.position.z, g.camera.rotation.x, g.camera.rotation.y, g.camera.rotation.z].every(
      Number.isFinite,
    );
  return {
    maxPitch: +maxPitch.toFixed(4),
    maxYaw: +maxYaw.toFixed(4),
    maxRoll: +maxRoll.toFixed(4),
    maxOff: +maxOff.toFixed(4),
    maxTrauma: +maxTrauma.toFixed(3),
    maxFovKick: +maxFovKick.toFixed(3),
    peakDebrisAir,
    finiteCam,
    shake: fb.shake,
    lens: fb.lens,
    debris: fb.debris,
    fov: +g.camera.fov.toFixed(2),
    camZ: +g.camera.position.z.toFixed(3),
  };
});
check(
  'explosion shake: big nearby R-6 blast drives strong trauma + peak',
  bigBlast.shake.trauma > 0.45 && bigBlast.shake.peak >= 0.8 && bigBlast.maxTrauma >= 0.65 && bigBlast.shake.count >= 1,
  `trauma=${bigBlast.shake.trauma} peak=${bigBlast.shake.peak} maxTrauma=${bigBlast.maxTrauma} count=${bigBlast.shake.count}`,
);
check(
  'explosion shake: multi-frequency pitch/yaw/roll + positional offsets are active',
  bigBlast.maxPitch > 0.025 && bigBlast.maxYaw > 0.02 && bigBlast.maxRoll > 0.02 && bigBlast.maxOff > 0.025,
  `maxPitch=${bigBlast.maxPitch} maxYaw=${bigBlast.maxYaw} maxRoll=${bigBlast.maxRoll} maxOff=${bigBlast.maxOff}`,
);
check(
  'explosion shake: directional push points away from the blast (blast ahead => dirZ > 0.5)',
  bigBlast.shake.dirZ > 0.5 && Math.abs(bigBlast.shake.dirX) < 0.2 && bigBlast.shake.dirMag > 0.2,
  `dir=(${bigBlast.shake.dirX},${bigBlast.shake.dirZ}) dirMag=${bigBlast.shake.dirMag}`,
);
check(
  'explosion shake: FOV punch fires + camera values stay finite (no NaN)',
  bigBlast.maxFovKick > 1.2 && bigBlast.finiteCam && Number.isFinite(bigBlast.fov),
  `maxFovKick=${bigBlast.maxFovKick} fov=${bigBlast.fov} finite=${bigBlast.finiteCam}`,
);
check(
  'explosion shake: blast also throws a crowd of airborne debris in the first 150 ms',
  bigBlast.peakDebrisAir > 25 && bigBlast.debris.spawned > baseDebrisSpawned + 40 && bigBlast.debris.flakesSpawned > 0,
  `peakAir=${bigBlast.peakDebrisAir} spawned=${bigBlast.debris.spawned} flakes=${bigBlast.debris.flakesSpawned} embers=${bigBlast.debris.embersSpawned}`,
);
check(
  'explosion shake: lens dirt begins accumulating from the nearby blast',
  bigBlast.lens.activeSplats > 0 && bigBlast.lens.dirtLevel > 0.03 && bigBlast.lens.splatsAdded > 0,
  `splats=${bigBlast.lens.activeSplats} dirt=${bigBlast.lens.dirtLevel} added=${bigBlast.lens.splatsAdded}`,
);

// Let the debris arc up and hang, then screenshot airborne debris.
await page.waitForTimeout(260);
const airShot = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  const air = window.__FX.debrisAir();
  return { debris: fb.debris, air, particles: window.__FX.particles(), lens: fb.lens, shake: fb.shake };
});
await page.screenshot({ path: path.join(SHOT_DIR, '02_airborne_debris.png') });
check(
  'airborne debris: chunks/shard/flakes physically airborne across a wide vertical spread',
  airShot.air.air >= 16 && airShot.air.spread >= 3.0 && airShot.air.maxY >= 2.2 && airShot.debris.lastProfile === 'ground',
  `air=${airShot.air.air} active=${airShot.air.active} maxY=${airShot.air.maxY} spread=${airShot.air.spread} profile=${airShot.debris.lastProfile}`,
);
check(
  'airborne debris: embers/sparks + smoke wisps emitted into shared pools (bounded)',
  airShot.debris.embersSpawned > 10 && airShot.particles.fire > 10 && airShot.particles.smoke > 10,
  `embers=${airShot.debris.embersSpawned} fire=${airShot.particles.fire} smoke=${airShot.particles.smoke}`,
);

// Air wreckage profile must still be respected.
const airProfile = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const before = g.fx.debris.airSpawned;
  g.fx.withDebrisProfile('air', () => {
    bp.enemyExplodeAt(2, 4.5, 54, { radius: 4.6, blockDamage: 20, playerDamage: 0, death: true, enemyType: 'scout' });
  });
  const s = g.fx.debris.stats();
  return { before, after: s, lastProfile: g.fx.debris.lastProfile };
});
check(
  'debris profiles: air wreckage profile still spawns aircraft debris via withDebrisProfile',
  airProfile.after.airSpawned > airProfile.before && airProfile.lastProfile === 'air' && airProfile.after.lastBurstCount >= 8,
  `airBefore=${airProfile.before} airAfter=${airProfile.after.airSpawned} burst=${airProfile.after.lastBurstCount} profile=${airProfile.lastProfile}`,
);

// More nearby blasts (car/barrel/grenade sources) to load up the lens grime.
const grime = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  bp.explodeAt(-2.4, 1.2, 55, { radius: 6.4, damage: 40, selfDamage: 0, source: 'car' });
  bp.explodeAt(2.2, 1.2, 56, { radius: 5.6, damage: 40, selfDamage: 0, source: 'barrel' });
  await new Promise((res) => setTimeout(res, 140));
  bp.explodeAt(0.6, 1.4, 53, { radius: 6.6, damage: 40, selfDamage: 0, source: 'grenade' });
  await new Promise((res) => setTimeout(res, 500));
  const fb = bp.feedback();
  return {
    lens: fb.lens,
    alpha: window.__FX.canvasAlpha(),
    baseAlpha: null,
    shake: fb.shake,
    debris: fb.debris,
    air: window.__FX.debrisAir(),
  };
});
await page.screenshot({ path: path.join(SHOT_DIR, '01_lens_dirt.png') });
check(
  'lens dirt: nearby car/barrel/grenade blasts pile up soot/mud/streak splats + canvas pixels',
  grime.lens.activeSplats >= 6 &&
    grime.lens.dirtLevel >= 0.12 &&
    grime.lens.splatsAdded >= 10 &&
    grime.alpha.mean > baseLensAlpha * 1.25 &&
    grime.alpha.max > 20,
  `splats=${grime.lens.activeSplats} dirt=${grime.lens.dirtLevel} added=${grime.lens.splatsAdded} alphaMean=${grime.alpha.mean} (base ${baseLensAlpha}) max=${grime.alpha.max}`,
);

// Damage splatter on hurtPlayer.
const damage = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const before = bp.feedback().lens.splatsAdded;
  bp.hurt(9);
  await new Promise((res) => setTimeout(res, 120));
  const fb = bp.feedback();
  return { before, after: fb.lens.splatsAdded, lastAdd: fb.lens.lastAdd, health: g.player.health, state: g.state };
});
check(
  'lens dirt: taking damage adds grime splats',
  damage.after > damage.before && damage.state === 'playing',
  `before=${damage.before} after=${damage.after} lastAdd=${damage.lastAdd} health=${r(damage.health, 1)}`,
);

// Decay: dirt level drops over a couple of seconds without new grime, and
// airborne debris settles out of the air.
await page.waitForTimeout(1700);
const decayed = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  return { lens: bp.feedback().lens, debris: bp.feedback().debris, air: window.__FX.debrisAir(), shake: bp.shake() };
});
check(
  'lens dirt: decays over time without new blasts (dirtLevel + raw mass drop)',
  decayed.lens.dirtRaw < grime.lens.dirtRaw * 0.94 && decayed.lens.dirtLevel > 0 && decayed.lens.dirtLevel <= grime.lens.dirtLevel,
  `raw=${grime.lens.dirtRaw}->${decayed.lens.dirtRaw} dirt=${grime.lens.dirtLevel}->${decayed.lens.dirtLevel} splats=${decayed.lens.activeSplats} decayed=${decayed.lens.splatsDecayed}`,
);
check(
  'airborne debris: settles/decays (airborne count well below peak, active pool shrinks or rests)',
  decayed.debris.airborne < decayed.debris.peakAirborne * 0.75 && decayed.air.air < decayed.debris.peakAirborne,
  `airborne=${decayed.debris.airborne} peakAir=${decayed.debris.peakAirborne} active=${decayed.debris.active} peakActive=${decayed.debris.peakActive}`,
);
check(
  'explosion shake: trauma decays to rest and camera returns to base pose',
  decayed.shake.trauma < 0.03 && Math.abs(decayed.shake.roll) < 0.006 && decayed.shake.offsetMag < 0.006,
  `trauma=${decayed.shake.trauma} roll=${decayed.shake.roll} offset=${decayed.shake.offsetMag}`,
);

// Blast size scaling + side-direction roll sign.
const scaling = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const p = g.player;
  // small enemy pop at the same spot
  p.shakePeak = 0;
  bp.enemyExplodeAt(0, 1.2, 52, { radius: 2.4, blockDamage: 5, playerDamage: 0 });
  await new Promise((res) => setTimeout(res, 80));
  const smallPeak = p.shakePeak;
  await new Promise((res) => setTimeout(res, 1200));
  // side blast: push should be mostly along X and roll kick should flip sign
  p.shakePeak = 0;
  bp.explodeAt(0, 1.2, 52, { radius: 7, damage: 20, selfDamage: 0, source: 'rocket' });
  await new Promise((res) => setTimeout(res, 80));
  const frontShake = p.getShakeDebug();
  await new Promise((res) => setTimeout(res, 1100));
  bp.explodeAt(9, 1.2, 62, { radius: 7, damage: 20, selfDamage: 0, source: 'rocket' });
  await new Promise((res) => setTimeout(res, 80));
  const sideShake = p.getShakeDebug();
  await new Promise((res) => setTimeout(res, 1100));
  bp.explodeAt(-9, 1.2, 62, { radius: 7, damage: 20, selfDamage: 0, source: 'rocket' });
  await new Promise((res) => setTimeout(res, 80));
  const leftShake = p.getShakeDebug();
  return { smallPeak: +smallPeak.toFixed(3), front: frontShake, side: sideShake, left: leftShake, traumaNow: p.shake };
});
check(
  'explosion shake: blast size + proximity scale trauma (big blast >> small pop)',
  bigBlast.shake.peak > scaling.smallPeak * 1.45 && scaling.smallPeak > 0.15,
  `bigPeak=${bigBlast.shake.peak} smallPeak=${scaling.smallPeak}`,
);
check(
  'explosion shake: side blasts push away along X and roll in opposite directions',
  scaling.side.dirX < -0.6 &&
    Math.abs(scaling.side.dirZ) < 0.6 &&
    Math.abs(scaling.side.rollKick) > 0.005 &&
    scaling.left.dirX > 0.6 &&
    Math.abs(scaling.left.rollKick) > 0.005 &&
    Math.sign(scaling.side.rollKick) === -Math.sign(scaling.left.rollKick),
  `right blast dir=(${scaling.side.dirX},${scaling.side.dirZ}) roll=${scaling.side.rollKick} · left blast dir=(${scaling.left.dirX},${scaling.left.dirZ}) roll=${scaling.left.rollKick}`,
);

// Spam bounded check.
const spam = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const spawns = [];
  for (let i = 0; i < 8; i++) {
    const x = -6 + (i % 4) * 3.4;
    const z = 50 + (i % 3) * 2.2;
    bp.explodeAt(x, 1.2, z, { radius: 6.6, damage: 30, selfDamage: 0, source: i % 2 ? 'car' : 'rocket' });
    spawns.push(g.fx.debris.active);
  }
  await new Promise((res) => setTimeout(res, 220));
  const fb = bp.feedback();
  return { debris: fb.debris, air: window.__FX.debrisAir(), max: g.fx.debris.max, lens: fb.lens };
});
check(
  'debris spam: 8 chained blasts stay bounded in the pooled budget and remain airborne',
  spam.debris.active <= 450 &&
    spam.debris.peakActive <= spam.max &&
    spam.max <= 450 &&
    spam.debris.airborne > 40 &&
    spam.air.spread > 3,
  `active=${spam.debris.active} peak=${spam.debris.peakActive} max=${spam.max} airborne=${spam.debris.airborne} spread=${spam.air.spread}`,
);

// ---- overlays hide on pause, clear on menu / restart ----------------------
await page.evaluate(() => window.__BREAKPOINT__.game.pauseRun());
await page.waitForTimeout(180);
const paused = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  const cs = getComputedStyle(document.getElementById('lens-fx'));
  const mcs = getComputedStyle(document.getElementById('movement-fx'));
  return { state: g.state, lensVisible: fb.lens.visible, lensVis: cs.visibility, mvVisible: fb.movement.visible, mvVis: mcs.visibility, lensOpacity: cs.opacity };
});
check(
  'paused: lens + movement overlays hide (gameplay paused, overlay not blocking pause menu)',
  paused.state === 'paused' && !paused.lensVisible && paused.lensVis === 'hidden' && !paused.mvVisible && paused.mvVis === 'hidden',
  `state=${paused.state} lensVis=${paused.lensVis} mvVis=${paused.mvVis}`,
);

await page.evaluate(() => window.__BREAKPOINT__.game.goToMenu());
await page.waitForTimeout(220);
const menuReset = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  return { state: g.state, lens: fb.lens, debris: fb.debris, movement: fb.movement, alpha: window.__FX.canvasAlpha(), shake: fb.shake };
});
check(
  'menu/restart reset: clears lens grime + canvas, debris pool, movement state and shake stats',
  menuReset.state === 'menu' &&
    menuReset.lens.activeSplats === 0 &&
    menuReset.lens.dirtLevel === 0 &&
    menuReset.lens.splatsAdded === 0 &&
    menuReset.lens.visible === false &&
    menuReset.alpha.mean === 0 &&
    menuReset.alpha.max === 0 &&
    menuReset.debris.active === 0 &&
    menuReset.debris.spawned === 0 &&
    menuReset.movement.sprintK === 0 &&
    menuReset.movement.jetK === 0 &&
    menuReset.shake.trauma === 0 &&
    menuReset.shake.peak === 0,
  `lensSplats=${menuReset.lens.activeSplats} dirt=${menuReset.lens.dirtLevel} alpha=${menuReset.alpha.mean}/${menuReset.alpha.max} debris=${menuReset.debris.active} shake=${menuReset.shake.trauma}`,
);

// ==========================================================================
// D. SPRINT DASH FX
// ==========================================================================
const lane = await page.evaluate(() => {
  window.__FX.restart('medium');
  const lane = window.__FX.findOpenLane();
  if (lane) window.__FX.place(lane.x, lane.z, 0, 0.03);
  return lane;
});
check('setup: found an open sprint lane in Harbor Row', !!lane, JSON.stringify(lane));
await page.waitForTimeout(350);
const sprintBase = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return {
    pos: { x: g.player.pos.x, z: g.player.pos.z },
    movement: bp.feedback().movement,
    debris: bp.feedback().debris,
    lens: bp.feedback().lens,
    fov: +g.camera.fov.toFixed(2),
  };
});
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyW');
await page.waitForTimeout(130);
const sprintStart = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  const g = bp.game;
  return { sprintK: fb.movement.sprintK, dashKick: fb.movement.dashKick, sprintStarts: fb.movement.sprintStarts, sprinting: g.player.sprinting, speed: +g.player.speed2d.toFixed(2) };
});
await page.waitForTimeout(520);
const sprintMid = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  const g = bp.game;
  return {
    movement: fb.movement,
    lens: fb.lens,
    debris: fb.debris,
    particles: window.__FX.particles(),
    sprinting: g.player.sprinting,
    speed: +g.player.speed2d.toFixed(2),
    fov: +g.camera.fov.toFixed(2),
    pos: { x: g.player.pos.x, z: g.player.pos.z },
    domMode: document.getElementById('movement-fx').dataset.mode,
  };
});
await page.screenshot({ path: path.join(SHOT_DIR, '03_sprint_dash.png') });
await page.waitForTimeout(360);
const sprintLate = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  return { movement: fb.movement, lens: fb.lens, debris: fb.debris, particles: window.__FX.particles() };
});
await page.keyboard.up('KeyW');
await page.keyboard.up('ShiftLeft');
await page.waitForTimeout(1100);
const sprintStopped = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  const g = bp.game;
  return { movement: fb.movement, sprinting: g.player.sprinting, speed: +g.player.speed2d.toFixed(2), fov: +g.camera.fov.toFixed(2), dust: fb.movement.dustPuffs };
});
const sprintTravel = Math.hypot(sprintMid.pos.x - sprintBase.pos.x, sprintMid.pos.z - sprintBase.pos.z);
check(
  'sprint: holding Shift+W reaches sprint speed and starts a dash surge',
  sprintMid.sprinting && sprintMid.speed > 6.5 && sprintMid.movement.sprintK > 0.4 && sprintMid.movement.dashKick >= 0 && sprintTravel > 1.5,
  `speed=${sprintMid.speed} sprintK=${sprintMid.movement.sprintK} dashKick=${sprintMid.movement.dashKick} starts=${sprintMid.movement.sprintStarts} travel=${r(sprintTravel, 2)}m`,
);
check(
  'sprint: speed lines / wind / vignette / chroma overlay intensities rise with speed',
  sprintMid.movement.visible &&
    sprintMid.movement.speedLines > 0.3 &&
    sprintMid.movement.speedLines2 > 0.18 &&
    sprintMid.movement.wind > 0.15 &&
    sprintMid.movement.vignette > 0.18 &&
    sprintMid.movement.chroma > 0.14 &&
    sprintMid.movement.mode === 'sprint' &&
    sprintMid.domMode === 'sprint',
  `lines=${sprintMid.movement.speedLines} lines2=${sprintMid.movement.speedLines2} wind=${sprintMid.movement.wind} vig=${sprintMid.movement.vignette} chroma=${sprintMid.movement.chroma} mode=${sprintMid.domMode}`,
);
check(
  'sprint: FOV widens beyond the base sprint FOV and dust puffs/specks fire',
  sprintMid.fov > 82.5 &&
    sprintMid.movement.fovBoost > 1.2 &&
    sprintMid.movement.dustPuffs >= 3 &&
    sprintLate.movement.dustPuffs > sprintMid.movement.dustPuffs &&
    sprintLate.lens.splatsAdded > 0 &&
    sprintLate.particles.smoke > 0,
  `fov=${sprintMid.fov} boost=${sprintMid.movement.fovBoost} dust=${sprintMid.movement.dustPuffs}->${sprintLate.movement.dustPuffs} lensAdded=${sprintLate.lens.splatsAdded} smoke=${sprintLate.particles.smoke}`,
);
check(
  'sprint: kicked-up light debris/flakes spawn in the air',
  sprintLate.debris.flakesSpawned >= 1 && sprintLate.movement.debrisKicks >= 3,
  `flakes=${sprintLate.debris.flakesSpawned} kicks=${sprintLate.movement.debrisKicks}`,
);
check(
  'sprint stop: feedback fades quickly on idle and overlay hides, FOV returns',
  !sprintStopped.sprinting &&
    sprintStopped.speed < 1 &&
    sprintStopped.movement.sprintK < 0.06 &&
    !sprintStopped.movement.visible &&
    sprintStopped.movement.fovBoost < 0.05 &&
    sprintStopped.fov < 80.5,
  `speed=${sprintStopped.speed} sprintK=${sprintStopped.movement.sprintK} visible=${sprintStopped.movement.visible} boost=${sprintStopped.movement.fovBoost} fov=${sprintStopped.fov}`,
);
const centreMask = await page.evaluate(() => {
  const a = document.getElementById('movement-fx').querySelector('.mf-lines-a');
  const cs = getComputedStyle(a);
  const mask = cs.maskImage || cs.webkitMaskImage || '';
  return { mask, ok: /radial-gradient/.test(mask) && /rgba\(0, 0, 0, 0\)|transparent/.test(mask) };
});
check('sprint: dash overlay CSS masks the centre (reticle/ADS stay clear)', centreMask.ok, centreMask.mask.slice(0, 80));

// ==========================================================================
// E. JETPACK ROCKET DASH FX + MECHANICS
// ==========================================================================
await page.evaluate(() => {
  window.__FX.restart('medium');
  const lane2 = window.__FX.findOpenLane();
  window.__FX.place(lane2 ? lane2.x : 0, lane2 ? lane2.z : 62, 0, 0.2);
});
await page.waitForTimeout(350);

// Normal jump first: no jet burst FX.
const jumpBase = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return { jets: bp.feedback().jetFx, lens: bp.feedback().lens, particles: window.__FX.particles(), movement: bp.feedback().movement };
});
await page.keyboard.down('Space');
await page.waitForTimeout(170);
const normalJump = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  const g = bp.game;
  return {
    jetActive: g.player.jetActive,
    jetBursts: fb.jetFx.bursts,
    jetIgnites: fb.movement.jetIgnites,
    jetBurst: fb.movement.jetBurst,
    jetBurstFx: fb.movement.jetBurstFx,
    particles: window.__FX.particles(),
    lensAdded: fb.lens.splatsAdded - 0,
    fovKick: +g.fovKick.toFixed(3),
    grounded: g.player.grounded,
    y: +g.player.pos.y.toFixed(2),
  };
});
await page.keyboard.up('Space');
// Wait to land and settle.
for (let i = 0; i < 30; i++) {
  const grounded = await page.evaluate(() => window.__BREAKPOINT__.game.player.grounded);
  if (grounded) break;
  await page.waitForTimeout(60);
}
await page.waitForTimeout(250);
check(
  'jetpack: a normal jump fires no jet ignition burst/FX',
  !normalJump.jetActive &&
    normalJump.jetBursts === 0 &&
    normalJump.jetIgnites === 0 &&
    normalJump.jetBurstFx < 0.05 &&
    normalJump.y > 0.2 &&
    jumpBase.jets.bursts === 0,
  `jetActive=${normalJump.jetActive} bursts=${normalJump.jetBursts} ignites=${normalJump.jetIgnites} burstFx=${normalJump.jetBurstFx} y=${normalJump.y}`,
);

// Double-tap jump: rocket dash burst.
const preJet = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  g.player.shakePeak = 0;
  g.player.shakeCount = 0;
  window.__preLensSplats = bp.feedback().lens.splatsAdded;
  return { lens: bp.feedback().lens, fov: +g.camera.fov.toFixed(2), fuel: g.player.jetFuel, state: g.state, grounded: g.player.grounded };
});
await page.keyboard.down('Space');
await page.waitForTimeout(90);
await page.keyboard.up('Space');
await page.waitForTimeout(90);
await page.keyboard.down('Space');
await page.waitForTimeout(80);
const jetBurst = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  return {
    jetActive: g.player.jetActive,
    fuel: +g.player.jetFuel.toFixed(1),
    jetBursts: fb.jetFx.bursts,
    jetFx: fb.jetFx,
    movement: fb.movement,
    shake: fb.shake,
    lens: fb.lens,
    particles: window.__FX.particles(),
    fov: +g.camera.fov.toFixed(2),
    fovKick: +g.fovKick.toFixed(2),
    vy: +g.player.vel.y.toFixed(2),
    domMode: document.getElementById('movement-fx').dataset.mode,
    lensAddedDelta: fb.lens.splatsAdded - (window.__preLensSplats || 0),
  };
});
await page.screenshot({ path: path.join(SHOT_DIR, '04_jetpack_burst.png') });
check(
  'jetpack: double-tap ignites the rocket dash (mechanics intact: thrust, fuel cost)',
  jetBurst.jetActive && jetBurst.vy > 3 && jetBurst.fuel <= 70 && jetBurst.fuel >= 45,
  `active=${jetBurst.jetActive} vy=${jetBurst.vy} fuel=${jetBurst.fuel} preFuel=${r(preJet.fuel, 1)}`,
);
check(
  'jetpack: ignition fires a strong FX burst (particles, streaks, shock rings, pooled light)',
  jetBurst.jetBursts === 1 &&
    jetBurst.jetFx.particles >= 20 &&
    jetBurst.jetFx.streaks >= 10 &&
    jetBurst.jetFx.rings >= 2 &&
    jetBurst.particles.fire > normalJump.particles.fire + 15 &&
    jetBurst.particles.smoke > normalJump.particles.smoke + 2,
  `bursts=${jetBurst.jetBursts} particles=${jetBurst.jetFx.particles} streaks=${jetBurst.jetFx.streaks} rings=${jetBurst.jetFx.rings} fire=${normalJump.particles.fire}->${jetBurst.particles.fire} smoke=${normalJump.particles.smoke}->${jetBurst.particles.smoke}`,
);
check(
  'jetpack: dash overlay + FOV kick + shake fire on ignition (vs normal jump)',
  jetBurst.movement.jetIgnites === 1 &&
    jetBurst.movement.jetBurst > 0.25 &&
    jetBurst.movement.jetBurstFx > 0.2 &&
    jetBurst.movement.fovBoost > 2 &&
    jetBurst.fovKick > 1.2 &&
    jetBurst.shake.peak > 0.3 &&
    jetBurst.shake.count >= 1 &&
    ['jet', 'sprint'].includes(jetBurst.domMode) &&
    (jetBurst.domMode === 'jet' || jetBurst.movement.jetK > 0.3),
  `ignites=${jetBurst.movement.jetIgnites} jetK=${jetBurst.movement.jetK} burst=${jetBurst.movement.jetBurst} burstFx=${jetBurst.movement.jetBurstFx} fovBoost=${jetBurst.movement.fovBoost} fovKick=${jetBurst.fovKick} shakePeak=${jetBurst.shake.peak} mode=${jetBurst.domMode}`,
);
check(
  'jetpack: lens grime/dust streaks accumulate from the ignition blast',
  jetBurst.lensAddedDelta >= 2 && jetBurst.lens.activeSplats > preJet.lens.activeSplats,
  `added=${jetBurst.lensAddedDelta} splats=${preJet.lens.activeSplats}->${jetBurst.lens.activeSplats}`,
);

// Release: thrust ends, cooldown/fuel rules intact, no second burst per jump.
await page.keyboard.up('Space');
await page.waitForTimeout(140);
const jetAfterRelease = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return {
    jetActive: g.player.jetActive,
    jetCooldown: +g.player.jetCooldown.toFixed(2),
    jetReady: g.player.jetReady,
    jetIgnites: bp.feedback().movement.jetIgnites,
    grounded: g.player.grounded,
    fuel: +g.player.jetFuel.toFixed(1),
  };
});
await page.keyboard.down('Space');
await page.waitForTimeout(80);
await page.keyboard.up('Space');
await page.waitForTimeout(90);
await page.keyboard.down('Space');
await page.waitForTimeout(90);
const secondTry = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return { jetActive: g.player.jetActive, jetIgnites: bp.feedback().movement.jetIgnites, bursts: bp.feedback().jetFx.bursts, grounded: g.player.grounded };
});
await page.keyboard.up('Space');
check(
  'jetpack: thrust stops on release, cooldown blocks re-ignition, one burst per jump',
  !jetAfterRelease.jetActive && jetAfterRelease.jetCooldown > 0 && !jetAfterRelease.jetReady && !secondTry.jetActive && secondTry.jetIgnites === 1 && secondTry.bursts === 1,
  `active=${jetAfterRelease.jetActive} cooldown=${jetAfterRelease.jetCooldown} ready=${jetAfterRelease.jetReady} secondTryActive=${secondTry.jetActive} ignites=${secondTry.jetIgnites} bursts=${secondTry.bursts}`,
);

// Wait for landing + cooldown, then verify a second burst in the same tank works
// and a third is blocked by the fuel minimum.
const waitReady = async (wantFuel) => {
  for (let i = 0; i < 55; i++) {
    const s = await page.evaluate(() => {
      const g = window.__BREAKPOINT__.game;
      return { grounded: g.player.grounded, cd: g.player.jetCooldown, fuel: g.player.jetFuel, active: g.player.jetActive, state: g.state };
    });
    if (s.state !== 'playing') return s;
    if (s.grounded && s.cd <= 0 && !s.active && s.fuel >= wantFuel) return s;
    await page.waitForTimeout(70);
  }
  return await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return { grounded: g.player.grounded, cd: g.player.jetCooldown, fuel: g.player.jetFuel, active: g.player.jetActive };
  });
};
const ready2 = await waitReady(40);
await page.keyboard.down('Space');
await page.waitForTimeout(90);
await page.keyboard.up('Space');
await page.waitForTimeout(90);
await page.keyboard.down('Space');
await page.waitForTimeout(110);
const secondBurst = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return {
    jetActive: g.player.jetActive,
    jetIgnites: bp.feedback().movement.jetIgnites,
    bursts: bp.feedback().jetFx.bursts,
    fuel: +g.player.jetFuel.toFixed(1),
    readyFuel: g.player.jetRegenDelay,
  };
});
await page.keyboard.up('Space');
check(
  'jetpack: second burst in the same tank ignites (2 bursts/tank) with fuel cost',
  ready2.grounded && ready2.fuel >= 40 && secondBurst.jetActive && secondBurst.jetIgnites === 2 && secondBurst.bursts === 2 && secondBurst.fuel < ready2.fuel - 35,
  `readyFuel=${r(ready2.fuel, 1)} -> igniteFuel=${secondBurst.fuel} active=${secondBurst.jetActive} ignites=${secondBurst.jetIgnites} bursts=${secondBurst.bursts}`,
);

const ready3 = await waitReady(0);
await page.waitForTimeout(350);
await page.keyboard.down('Space');
await page.waitForTimeout(90);
await page.keyboard.up('Space');
await page.waitForTimeout(90);
await page.keyboard.down('Space');
await page.waitForTimeout(110);
const thirdTry = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  return { jetActive: g.player.jetActive, jetIgnites: bp.feedback().movement.jetIgnites, bursts: bp.feedback().jetFx.bursts, fuel: +g.player.jetFuel.toFixed(1), ready: g.player.jetReady };
});
await page.keyboard.up('Space');
check(
  'jetpack: third ignition blocked by fuel (tank empty-ish, jetReady false)',
  thirdTry.fuel < 40 && !thirdTry.jetActive && thirdTry.jetIgnites === 2 && thirdTry.bursts === 2,
  `fuel=${thirdTry.fuel} ready=${thirdTry.ready} active=${thirdTry.jetActive} ignites=${thirdTry.jetIgnites} burns=${thirdTry.bursts}`,
);

// Cleanup: overlays/Jet FX settle after the burst ends; reset clears everything.
await page.waitForTimeout(1300);
const jetSettled = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const fb = bp.feedback();
  return {
    movement: fb.movement,
    fireActive: window.__FX.particles().fire,
    jetActive: g.player.jetActive,
    grounded: g.player.grounded,
    domCount: document.querySelectorAll('#movement-fx').length,
  };
});
check(
  'jetpack cleanup: overlay settles/hides after thrust ends, jet FX particles expire, DOM not duplicated',
  !jetSettled.jetActive &&
    jetSettled.movement.jetK < 0.08 &&
    jetSettled.movement.jetBurst < 0.03 &&
    jetSettled.movement.jetBurstFx < 0.05 &&
    !jetSettled.movement.visible &&
    jetSettled.domCount === 1,
  `active=${jetSettled.jetActive} jetK=${jetSettled.movement.jetK} burst=${jetSettled.movement.jetBurst} visible=${jetSettled.movement.visible} dom=${jetSettled.domCount}`,
);

// ==========================================================================
// F. BUSY SCENE FPS SANITY
// ==========================================================================
const fps = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__FX.restart('medium');
  window.__FX.place(0, 62, 0, 0.02);
  await new Promise((res) => setTimeout(res, 250));
  const types = ['scout', 'trooper', 'bomber', 'brute', 'hornet', 'lancer'];
  for (let i = 0; i < 8; i++) bp.spawnEnemy(types[i % types.length], -8 + i * 2.4, null, 48 - (i % 3) * 5);
  bp.explodeAt(-2, 2, 50, { radius: 8.5, damage: 60 });
  bp.explodeAt(4, 2, 52, { radius: 7, damage: 40, source: 'car' });
  const result = await new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick(now) {
      frames++;
      if (frames === 20) {
        bp.explodeAt(0, 2, 49, { radius: 7, damage: 30, source: 'barrel' });
      }
      if (frames === 40) {
        bp.explodeAt(-4, 2, 51, { radius: 6, damage: 20, source: 'grenade' });
      }
      if (now - t0 < 1600) requestAnimationFrame(tick);
      else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
    }
    requestAnimationFrame(tick);
  });
  const fb = bp.feedback();
  return { ...result, debris: fb.debris, lens: fb.lens, shake: fb.shake };
});
check(
  'busy scene: FPS stays playable with explosions + airborne debris + lens grime',
  fps.fps >= 45 && fps.debris.active <= 450 && fps.debris.max <= 450,
  `${fps.fps} fps over ${fps.frames} frames/${fps.ms}ms · debrisPeak=${fps.debris.peakActive}/${fps.debris.max} lensSplats=${fps.lens.activeSplats} shakePeak=${fps.shake.peak}`,
);

// Final restart clears feedback state once more.
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(350);
const finalReset = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const fb = bp.feedback();
  return { state: bp.state().state, debris: fb.debris, lens: fb.lens, movement: fb.movement, shake: fb.shake, particles: window.__FX.particles() };
});
check(
  'restart: all feedback state resets (debris pool, lens splats, movement, shake, jet counters)',
  finalReset.state === 'playing' &&
    finalReset.debris.active === 0 &&
    finalReset.debris.spawned === 0 &&
    finalReset.lens.activeSplats === 0 &&
    finalReset.lens.dirtLevel === 0 &&
    finalReset.movement.sprintK === 0 &&
    finalReset.movement.jetK === 0 &&
    finalReset.movement.jetIgnites === 0 &&
    finalReset.shake.trauma === 0 &&
    finalReset.shake.peak === 0,
  `debris=${finalReset.debris.active} lens=${finalReset.lens.activeSplats} mvJet=${finalReset.movement.jetIgnites} shake=${finalReset.shake.trauma}`,
);

check('zero console/page errors', errs.length === 0, errs.slice(0, 5).join(' | ') || 'none');

// ---- report ----------------------------------------------------------------
const shots = fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith('.png')).sort();
console.log('\n--- METRICS ---');
console.log(`  shake: bigBlast peak=${bigBlast.shake.peak} maxPitch=${bigBlast.maxPitch} rad maxYaw=${bigBlast.maxYaw} maxRoll=${bigBlast.maxRoll} posOff=${bigBlast.maxOff}m rollKick=${bigBlast.shake.rollKick} dirZ=${bigBlast.shake.dirZ}`);
console.log(`  shake: smallPeak=${scaling.smallPeak} sideRoll=${scaling.side.rollKick} sideDir=(${scaling.side.dirX},${scaling.side.dirZ}) decayedTrauma=${decayed.shake.trauma}`);
console.log(`  lens: dirt=${grime.lens.dirtLevel}->${decayed.lens.dirtLevel} raw=${grime.lens.dirtRaw}->${decayed.lens.dirtRaw} splats=${grime.lens.activeSplats} added=${grime.lens.splatsAdded} redraws=${decayed.lens.redraws} alphaMean=${grime.alpha.mean} (base ${baseLensAlpha}) canvas=${grime.lens.canvas.w}x${grime.lens.canvas.h} z=${grime.lens.zIndex}`);
console.log(`  debris: peakAir=${airShot.debris.peakAirborne} peakActive=${spam.debris.peakActive}/${spam.max} air=${airShot.air.air} maxY=${airShot.air.maxY} spread=${airShot.air.spread} flakes=${airShot.debris.flakesSpawned} embers=${airShot.debris.embersSpawned} settleAir=${decayed.debris.airborne}`);
console.log(`  sprint: speed=${sprintMid.speed} sprintK=${sprintMid.movement.sprintK} lines=${sprintMid.movement.speedLines} fov=${sprintMid.fov} dust=${sprintLate.movement.dustPuffs} flakes=${sprintLate.debris.flakesSpawned} travel=${r(sprintTravel, 2)}m`);
console.log(`  jetpack: particles=${jetBurst.jetFx.particles} streaks=${jetBurst.jetFx.streaks} rings=${jetBurst.jetFx.rings} fovKick=${jetBurst.fovKick} fovBoost=${jetBurst.movement.fovBoost} shakePeak=${jetBurst.shake.peak} fire=${normalJump.particles.fire}->${jetBurst.particles.fire} fuel=${preJet.fuel}->${jetBurst.fuel}->${secondBurst.fuel}`);
console.log(`  fps: ${fps.fps} fps over ${fps.frames} frames/${fps.ms}ms`);
console.log(`  screenshots (${SHOT_DIR}): ${shots.join(', ')}`);

await browser.close();
console.log(`\nFeedback/VFX lane: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
