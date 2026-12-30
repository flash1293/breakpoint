// Lens grime recovery regression test: dynamic splats/dirt must clear in a few
// seconds of calm instead of lingering for 10-20s, while still accumulating
// under sustained fire and resetting cleanly on menu/pause/restart.
// Run after `npm run build`: node tests/feature_lens_recovery.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = process.env.LENS_RECOVERY_SHOT_DIR || '/tmp/bp_lens_recovery_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const VIEW = { width: 1280, height: 800 };

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? ' :: ' + detail : ''}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${detail ? ' :: ' + detail : ''}`);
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
await page.waitForTimeout(250);

await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  window.__LENS = {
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
      for (const enc of g.encounters) enc.done = true;
      for (const sp of g.expansionSpawns) sp.done = true;
      if (g.districts) g.districts.setEnabled(false);
      g.hurtPlayer = () => false;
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
    snap() {
      const l = g.lensFx.getDebugState();
      return {
        lens: l,
        state: g.state,
        splats: g.lensFx.splats.filter((s) => s.active).length,
      };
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
  };
});

// ==========================================================================
// 1. Boot: overlay DOM/CSS invariants
// ==========================================================================
const boot = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const root = document.getElementById('lens-fx');
  const cs = root ? getComputedStyle(root) : null;
  return {
    lens: g.lensFx.getDebugState(),
    dom: !!root && root.isConnected,
    pointerEvents: cs ? cs.pointerEvents : null,
    zIndex: cs ? Number(cs.zIndex) : null,
    visibility: cs ? cs.visibility : null,
    hudZ: Number(getComputedStyle(document.getElementById('hud')).zIndex),
  };
});
check(
  'boot: lens layer stays z-index 7 with pointer-events none and hidden on menu',
  boot.dom &&
    boot.pointerEvents === 'none' &&
    boot.zIndex === 7 &&
    boot.zIndex < boot.hudZ &&
    boot.visibility === 'hidden' &&
    boot.lens.activeSplats === 0 &&
    boot.lens.dirtLevel === 0,
  `z=${boot.zIndex} pe=${boot.pointerEvents} vis=${boot.visibility} hudZ=${boot.hudZ} splats=${boot.lens.activeSplats}`,
);

// ==========================================================================
// 2. Start + baseline canvas
// ==========================================================================
await page.evaluate(() => {
  window.__LENS.restart('medium');
  window.__LENS.place(0, 62, 0, 0);
});
await page.waitForTimeout(450);
const start = await page.evaluate(() => ({
  snap: window.__LENS.snap(),
  alpha: window.__LENS.canvasAlpha(),
  vis: getComputedStyle(document.getElementById('lens-fx')).visibility,
}));
const baseAlpha = start.alpha.mean;
check(
  'start: dynamic lens grime empty while playing (static base grime only)',
  start.snap.state === 'playing' &&
    start.snap.lens.visible &&
    start.vis === 'visible' &&
    start.snap.lens.activeSplats === 0 &&
    start.snap.lens.dirtLevel === 0 &&
    baseAlpha > 0,
  `splats=${start.snap.lens.activeSplats} dirt=${start.snap.lens.dirtLevel} baseAlpha=${baseAlpha}`,
);

// ==========================================================================
// 3. Blasts + damage coat the visor, then fade on their own
// ==========================================================================
const coated = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  bp.explodeAt(-2.4, 1.2, 59.4, { radius: 6.4, damage: 40, selfDamage: 0, source: 'car' });
  bp.explodeAt(2.2, 1.2, 59.8, { radius: 5.6, damage: 40, selfDamage: 0, source: 'barrel' });
  await new Promise((res) => setTimeout(res, 140));
  bp.explodeAt(0.6, 1.4, 58.6, { radius: 6.6, damage: 40, selfDamage: 0, source: 'grenade' });
  bp.explodeAt(0, 1.3, 58.2, { radius: 5.2, damage: 30, selfDamage: 0, source: 'car' });
  bp.hurt(8);
  const lastDirtAt = performance.now();
  await new Promise((res) => setTimeout(res, 420));
  return { snap: window.__LENS.snap(), alpha: window.__LENS.canvasAlpha(), lastDirtAt };
});
await page.screenshot({ path: path.join(SHOT_DIR, '01_lens_coated.png') });
check(
  'coated: blasts + damage add soot/mud/oil splats and visible canvas grime',
  coated.snap.lens.activeSplats >= 8 &&
    coated.snap.lens.dirtLevel >= 0.12 &&
    coated.snap.lens.splatsAdded >= 12 &&
    coated.alpha.mean > baseAlpha * 1.15,
  `splats=${coated.snap.lens.activeSplats} dirt=${coated.snap.lens.dirtLevel} raw=${coated.snap.lens.dirtRaw} added=${coated.snap.lens.splatsAdded} alpha=${coated.alpha.mean} (base ${baseAlpha})`,
);

// Mid-idle: still dirty but already wiping (dirt mass clearly dropping).
await page.waitForTimeout(2100);
const midIdle = await page.evaluate(() => ({ snap: window.__LENS.snap(), alpha: window.__LENS.canvasAlpha(), now: performance.now() }));
const midDirt = midIdle.snap.lens.dirtLevel;
const midRaw = midIdle.snap.lens.dirtRaw;
check(
  'recovery: grime fades steadily after ~2.5s of calm (mass down, still present)',
  midIdle.snap.lens.activeSplats > 0 &&
    midIdle.snap.lens.dirtLevel > 0 &&
    midIdle.snap.lens.dirtRaw < coated.snap.lens.dirtRaw * 0.8 &&
    midDirt < coated.snap.lens.dirtLevel,
  `raw ${coated.snap.lens.dirtRaw} -> ${midRaw} dirt ${coated.snap.lens.dirtLevel} -> ${midDirt} splats=${midIdle.snap.lens.activeSplats}`,
);

// Poll until every dynamic splat has expired; must be fully clean by ~7s idle.
const cleared = await page.evaluate(async (lastDirtAt) => {
  const g = window.__BREAKPOINT__.game;
  const t0 = performance.now();
  let snap = window.__LENS.snap();
  while (snap.lens.activeSplats > 0 && performance.now() - t0 < 6000) {
    await new Promise((res) => setTimeout(res, 150));
    snap = window.__LENS.snap();
  }
  await new Promise((res) => setTimeout(res, 180));
  return {
    snap: window.__LENS.snap(),
    alpha: window.__LENS.canvasAlpha(),
    idleSeconds: +((performance.now() - lastDirtAt) / 1000).toFixed(2),
  };
}, coated.lastDirtAt);
await page.screenshot({ path: path.join(SHOT_DIR, '02_lens_recovered.png') });
check(
  'recovery: splats + dirt clear within ~7s idle and canvas returns to base grime',
  cleared.snap.lens.activeSplats === 0 &&
    cleared.snap.splats === 0 &&
    cleared.snap.lens.dirtLevel === 0 &&
    cleared.snap.lens.dirtRaw === 0 &&
    cleared.snap.lens.splatsDecayed > 0 &&
    cleared.idleSeconds <= 7.0 &&
    cleared.idleSeconds >= 1.5 &&
    Math.abs(cleared.alpha.mean - baseAlpha) < 0.6 &&
    cleared.alpha.max <= start.alpha.max + 2,
  `idleClear=${cleared.idleSeconds}s splats=${cleared.snap.lens.activeSplats} dirt=${cleared.snap.lens.dirtLevel} raw=${cleared.snap.lens.dirtRaw} decayed=${cleared.snap.lens.splatsDecayed} alpha=${cleared.alpha.mean} (base ${baseAlpha}) max=${cleared.alpha.max}/${start.alpha.max}`,
);

// ==========================================================================
// 4. Sustained pressure still accumulates and caps the pool
// ==========================================================================
const heavy = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const beforeAdded = g.lensFx.splatsAdded;
  let peakSplats = 0;
  let peakDirt = 0;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    bp.explodeAt(Math.cos(ang) * 3.2, 1.2, 59 + Math.sin(ang) * 2.4, { radius: 6.2, damage: 30, selfDamage: 0, source: i % 2 ? 'barrel' : 'car' });
    if (i % 3 === 0) bp.hurt(6);
    await new Promise((res) => setTimeout(res, 55));
    const l = g.lensFx.getDebugState();
    if (l.activeSplats > peakSplats) peakSplats = l.activeSplats;
    if (l.dirtLevel > peakDirt) peakDirt = l.dirtLevel;
  }
  const snap = window.__LENS.snap();
  return { snap, peakSplats, peakDirt, alpha: window.__LENS.canvasAlpha(), addedDelta: snap.lens.splatsAdded - beforeAdded };
});
check(
  'heavy pressure: repeated blasts/damage accumulate dirt and stay within the splat pool cap',
  heavy.addedDelta >= 30 &&
    heavy.peakSplats >= 20 &&
    heavy.snap.lens.activeSplats <= heavy.snap.lens.maxSplats &&
    heavy.snap.lens.maxSplats === 84 &&
    heavy.peakDirt >= 0.3 &&
    heavy.snap.lens.dirtLevel <= 1 &&
    heavy.snap.lens.dirtLevel > 0,
  `added=${heavy.addedDelta} peakSplats=${heavy.peakSplats} cap=${heavy.snap.lens.maxSplats} peakDirt=${r(heavy.peakDirt, 3)} dirt=${heavy.snap.lens.dirtLevel} alpha=${heavy.alpha.mean}`,
);

// ==========================================================================
// 5. Pause hides, menu/restart clear instantly
// ==========================================================================
await page.evaluate(() => window.__BREAKPOINT__.game.pauseRun());
await page.waitForTimeout(360);
const paused = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const cs = getComputedStyle(document.getElementById('lens-fx'));
  return { state: g.state, visible: g.lensFx.getDebugState().visible, vis: cs.visibility, opacity: cs.opacity, splats: g.lensFx.getDebugState().activeSplats };
});
check(
  'pause: lens overlay hides while grime state is preserved for resume',
  paused.state === 'paused' && !paused.visible && paused.vis === 'hidden' && Number(paused.opacity) <= 0.05 && paused.splats > 0,
  `state=${paused.state} vis=${paused.vis} opacity=${paused.opacity} splats=${paused.splats}`,
);

await page.evaluate(() => window.__BREAKPOINT__.game.goToMenu());
await page.waitForTimeout(200);
const menuReset = await page.evaluate(() => ({ snap: window.__LENS.snap(), alpha: window.__LENS.canvasAlpha(), vis: getComputedStyle(document.getElementById('lens-fx')).visibility }));
check(
  'menu reset: clears splats, dirt and canvas instantly',
  menuReset.snap.state === 'menu' &&
    menuReset.snap.lens.activeSplats === 0 &&
    menuReset.snap.lens.dirtLevel === 0 &&
    menuReset.snap.lens.splatsAdded === 0 &&
    menuReset.snap.lens.visible === false &&
    menuReset.vis === 'hidden' &&
    menuReset.alpha.mean === 0 &&
    menuReset.alpha.max === 0,
  `state=${menuReset.snap.state} splats=${menuReset.snap.lens.activeSplats} dirt=${menuReset.snap.lens.dirtLevel} alpha=${menuReset.alpha.mean}/${menuReset.alpha.max} vis=${menuReset.vis}`,
);

// Coat the lens, then restart mid-run and confirm the fresh run starts clean.
await page.evaluate(async () => {
  window.__LENS.restart('medium');
  window.__LENS.place(0, 62, 0, 0);
  await new Promise((res) => setTimeout(res, 220));
  const bp = window.__BREAKPOINT__;
  bp.explodeAt(-1.8, 1.2, 59.4, { radius: 6.4, damage: 30, selfDamage: 0, source: 'car' });
  bp.explodeAt(2, 1.2, 59.2, { radius: 5.6, damage: 30, selfDamage: 0, source: 'barrel' });
  bp.hurt(10);
  await new Promise((res) => setTimeout(res, 260));
});
const beforeRestart = await page.evaluate(() => window.__LENS.snap());
await page.evaluate(() => {
  window.__BREAKPOINT__.start();
  window.__LENS.isolate();
});
await page.waitForTimeout(320);
const afterRestart = await page.evaluate(() => ({ snap: window.__LENS.snap(), alpha: window.__LENS.canvasAlpha() }));
check(
  'restart: cleans the lens immediately for the new run',
  beforeRestart.lens.activeSplats > 0 &&
    beforeRestart.lens.dirtLevel > 0 &&
    afterRestart.snap.state === 'playing' &&
    afterRestart.snap.lens.activeSplats === 0 &&
    afterRestart.snap.lens.dirtLevel === 0 &&
    afterRestart.snap.lens.dirtRaw === 0,
  `before=${beforeRestart.lens.activeSplats}/${beforeRestart.lens.dirtLevel} after=${afterRestart.snap.lens.activeSplats}/${afterRestart.snap.lens.dirtLevel} state=${afterRestart.snap.state}`,
);

check('zero console/page errors', errs.length === 0, errs.slice(0, 4).join(' | ') || 'none');

const shots = fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith('.png')).sort();
console.log('\n--- METRICS ---');
console.log(`  lens: coated splats=${coated.snap.lens.activeSplats} dirt=${coated.snap.lens.dirtLevel} raw=${coated.snap.lens.dirtRaw} alpha=${coated.alpha.mean} (base ${baseAlpha})`);
console.log(`  lens: midIdle raw=${midRaw} dirt=${midDirt} splats=${midIdle.snap.lens.activeSplats}`);
console.log(`  lens: cleared in ${cleared.idleSeconds}s splats=${cleared.snap.lens.activeSplats} dirt=${cleared.snap.lens.dirtLevel} alpha=${cleared.alpha.mean} redraws=${cleared.snap.lens.redraws}`);
console.log(`  lens: heavy peakSplats=${heavy.peakSplats}/${heavy.snap.lens.maxSplats} peakDirt=${r(heavy.peakDirt, 3)} added=${heavy.addedDelta}`);
console.log(`  screenshots (${SHOT_DIR}): ${shots.join(', ')}`);

await browser.close();
console.log(`\nLens recovery lane: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
