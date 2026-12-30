// Ambient spawn-mix verification (Playwright, headless Chrome).
// Samples EnemySystem._pickType with a fixed RNG across route depths and
// verifies: expansion roster combined share, per-type reachability, depth
// gates, OG dominance drop, pack presence, alive-or-pending caps, plus a
// boot + medium start smoke with zero console/page errors.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PLAYWRIGHT = '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

const EXPANSION_TYPES = [
  'underminer',
  'harpooner',
  'cinder',
  'rampart',
  'magcrane',
  'mirage',
  'null',
  'watcher',
  'sower',
  'vulture',
];
const ELITE_TYPES = ['magcrane', 'vulture'];
const BASIC_TYPES = ['critter', 'gnat', 'scout', 'trooper', 'leaper', 'rammer', 'hornet', 'bomber'];
const PICK_MIN_DEPTH = {
  underminer: 0.28,
  harpooner: 0.3,
  cinder: 0.16,
  rampart: 0.32,
  magcrane: 0.42,
  mirage: 0.28,
  null: 0.32,
  watcher: 0.34,
  sower: 0.22,
  vulture: 0.48,
};
const SAMPLE_DEPTHS = [0.15, 0.2, 0.45, 0.5, 0.55, 0.8, 1.0];
const SAMPLES_PER_DEPTH = 25000;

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

try {
  // ---- smoke: boot + medium start -----------------------------------------
  await page.goto(URL);
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, {
    timeout: 30000,
    polling: 25,
  });
  await page.evaluate(() => window.__BREAKPOINT__.setDifficulty('medium'));
  await page.evaluate(() => {
    window.__BREAKPOINT__.start();
    const g = window.__BREAKPOINT__.game;
    g.enemies._ensureLiveSectionPressure = () => {};
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 8000, polling: 25 });
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const sys = g.enemies;
    sys.spawnTimer = 1e9;
    while (sys.pending.length > 0) sys._removePending(0, false);
    for (let i = sys.enemies.length - 1; i >= 0; i--) sys._despawnEnemy(sys.enemies[i]);
    sys.enemies.length = 0;
    sys.pending.length = 0;
  });
  log('booted medium run, ambient field emptied');

  // ---- deterministic sampling across depths -------------------------------
  const result = await page.evaluate(
    ({ depths, samples, expansionTypes, basicTypes }) => {
      const g = window.__BREAKPOINT__.game;
      const sys = g.enemies;
      const world = g.world;
      const zMax = world.zMax;
      const targetZ = world.target.z;
      const span = Math.max(1, zMax - targetZ);
      const seedRand = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          return s / 4294967296;
        };
      };
      const origRand = sys.rand;
      const out = { depths: {}, caps: null };
      try {
        for (const depth of depths) {
          g.player.pos.x = 0;
          g.player.pos.z = zMax - depth * span;
          const actualDepth = sys._routeDepth();
          sys.rand = seedRand(0xc0ffee + Math.round(depth * 10000));
          const counts = Object.create(null);
          for (let i = 0; i < samples; i++) {
            const type = sys._pickType();
            counts[type] = (counts[type] || 0) + 1;
          }
          const raw = {};
          for (const [type, count] of Object.entries(counts)) raw[type] = count / samples;
          let expCount = 0;
          for (const t of expansionTypes) expCount += counts[t] || 0;
          const ogEntries = Object.entries(counts)
            .filter(([type]) => !expansionTypes.includes(type))
            .sort((a, b) => b[1] - a[1]);
          const ogTop4 = ogEntries.slice(0, 4);
          let basicCount = 0;
          for (const t of basicTypes) basicCount += counts[t] || 0;
          const packs = (counts.critter || 0) + (counts.gnat || 0);
          out.depths[String(depth)] = {
            requestedDepth: depth,
            actualDepth,
            samples,
            counts,
            shares: raw,
            uniqueTypes: Object.keys(counts).length,
            expansionShare: expCount / samples,
            expansionCounts: Object.fromEntries(expansionTypes.map((t) => [t, counts[t] || 0])),
            ogTop4: ogTop4.map(([type, count]) => ({ type, share: count / samples })),
            ogTop4Share: ogTop4.reduce((sum, [, count]) => sum + count, 0) / samples,
            basicShare: basicCount / samples,
            packShare: packs / samples,
          };
        }

        // Caps: alive magcrane + pending vulture must be excluded from picks.
        g.player.pos.z = zMax - 0.8 * span;
        const fakeAlive = { alive: true, typeId: 'magcrane' };
        const fakePending = { typeId: 'vulture' };
        sys.enemies.push(fakeAlive);
        sys.pending.push(fakePending);
        sys.rand = seedRand(0xbeef);
        const capCounts = Object.create(null);
        const capSamples = 10000;
        for (let i = 0; i < capSamples; i++) {
          const type = sys._pickType();
          capCounts[type] = (capCounts[type] || 0) + 1;
        }
        const capReachedDuringSampling =
          sys._typeCapReached('magcrane', 1) && sys._typeCapReached('vulture', 1);
        sys.enemies.splice(sys.enemies.indexOf(fakeAlive), 1);
        sys.pending.splice(sys.pending.indexOf(fakePending), 1);
        out.caps = {
          samples: capSamples,
          counts: {
            magcrane: capCounts.magcrane || 0,
            vulture: capCounts.vulture || 0,
          },
          otherExpansionPicks: expansionTypes
            .filter((t) => t !== 'magcrane' && t !== 'vulture')
            .reduce((sum, t) => sum + (capCounts[t] || 0), 0),
          totalUnique: Object.keys(capCounts).length,
          capReachedDuringSampling,
          capsRestored: !sys._typeCapReached('magcrane', 1) && !sys._typeCapReached('vulture', 1),
        };
      } finally {
        sys.rand = origRand;
      }
      return out;
    },
    {
      depths: SAMPLE_DEPTHS,
      samples: SAMPLES_PER_DEPTH,
      expansionTypes: EXPANSION_TYPES,
      basicTypes: BASIC_TYPES,
    },
  );

  // ---- report measured distribution ---------------------------------------
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  console.log('\n  Measured _pickType distribution (25k deterministic samples/depth):');
  console.log('  depth | exp%  | ogTop4% | packs% | basics% | top types');
  for (const depth of SAMPLE_DEPTHS) {
    const d = result.depths[String(depth)];
    const top = Object.entries(d.shares)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([t, v]) => `${t}:${pct(v)}`)
      .join(' ');
    console.log(
      `  ${String(depth).padEnd(5)} | ${pct(d.expansionShare).padEnd(5)} | ${pct(d.ogTop4Share).padEnd(7)} | ${pct(d.packShare).padEnd(6)} | ${pct(d.basicShare).padEnd(7)} | ${top}`,
    );
  }
  console.log('\n  Expansion shares by depth:');
  console.log(`  type        | ${SAMPLE_DEPTHS.map((d) => String(d).padStart(6)).join(' | ')}`);
  for (const type of EXPANSION_TYPES) {
    const cols = SAMPLE_DEPTHS.map((depth) => pct(result.depths[String(depth)].shares[type] || 0).padStart(6)).join(' | ');
    console.log(`  ${type.padEnd(11)} | ${cols}`);
  }
  console.log('');

  const d15 = result.depths['0.15'];
  const d20 = result.depths['0.2'];
  const d45 = result.depths['0.45'];
  const d50 = result.depths['0.5'];
  const d55 = result.depths['0.55'];
  const d80 = result.depths['0.8'];
  const d100 = result.depths['1'];
  for (const d of [d15, d20, d45, d50, d55, d80, d100]) {
    assert.ok(Math.abs(d.actualDepth - d.requestedDepth) < 0.01, `route depth ${d.requestedDepth} reached (${d.actualDepth})`);
  }

  // Depth gates: no expansion type below its own pickMinDepth.
  for (const type of EXPANSION_TYPES) {
    const minD = PICK_MIN_DEPTH[type];
    for (const depth of SAMPLE_DEPTHS) {
      if (depth <= minD) {
        assert.equal(
          result.depths[String(depth)].counts[type] || 0,
          0,
          `${type} must not be picked at depth ${depth} <= pickMinDepth ${minD}`,
        );
      }
    }
  }
  assert.equal(d15.expansionShare, 0, 'no expansion types below the earliest pickMinDepth (0.16)');
  assert.ok(d20.expansionCounts.cinder > 0, 'cinder becomes reachable past 0.16 (sampled at 0.2)');
  for (const type of EXPANSION_TYPES) {
    if (type === 'cinder') continue;
    assert.equal(d20.counts[type] || 0, 0, `${type} not reachable at depth 0.2 yet`);
  }
  assert.ok(d45.expansionCounts.magcrane > 0, 'magcrane reachable past its 0.42 gate');
  assert.equal(d45.counts.vulture || 0, 0, 'vulture still gated at depth 0.45 (< 0.48)');

  // Late-depth reachability: all 10 new types present with meaningful shares.
  for (const d of [d55, d80, d100]) {
    for (const type of EXPANSION_TYPES) {
      const share = d.shares[type] || 0;
      assert.ok(share > 0, `${type} appears late at depth ${d.requestedDepth}`);
      assert.ok(share >= 0.01, `${type} late share >= 1% at depth ${d.requestedDepth} (got ${pct(share)})`);
      if (ELITE_TYPES.includes(type)) {
        assert.ok(share <= 0.03, `${type} elite share stays bounded at depth ${d.requestedDepth} (got ${pct(share)})`);
      }
    }
    if (d.requestedDepth >= 0.8) {
      assert.equal(d.uniqueTypes, 35, `all 35 types appear at late depth ${d.requestedDepth} (got ${d.uniqueTypes})`);
    } else {
      // behemoth's 0.55 gate is still zero at exactly depth 0.55.
      assert.ok(d.uniqueTypes >= 34, `almost full roster at depth ${d.requestedDepth} (got ${d.uniqueTypes})`);
    }
  }
  for (const type of EXPANSION_TYPES) {
    if (ELITE_TYPES.includes(type)) continue;
    assert.ok(
      (d80.shares[type] || 0) >= 0.015,
      `${type} is meaningfully encounterable late at 0.8 (got ${pct(d80.shares[type] || 0)})`,
    );
  }

  // Combined expansion share target band (~25-35%) at mid/late depth.
  for (const d of [d50, d55, d80, d100]) {
    assert.ok(
      d.expansionShare >= 0.25 && d.expansionShare <= 0.35,
      `expansion combined share in 25-35% at depth ${d.requestedDepth} (got ${pct(d.expansionShare)})`,
    );
  }

  // OG dominance reduced: top-4 OG combined <= ~35-40% late.
  for (const d of [d55, d80, d100]) {
    assert.ok(d.ogTop4Share <= 0.35, `top-4 OG share <= 35% at depth ${d.requestedDepth} (got ${pct(d.ogTop4Share)})`);
  }
  assert.ok(d80.ogTop4Share <= 0.35, `top-4 OG share reduced late (${d80.ogTop4.map((x) => `${x.type}:${pct(x.share)}`).join(' ')})`);

  // Packs remain present but do not swamp the late table.
  assert.ok(d80.packShare >= 0.04 && d80.packShare <= 0.18, `critter+gnat packs present late but not dominant (${pct(d80.packShare)})`);
  assert.ok(d20.packShare <= 0.4, `early packs stay bounded (${pct(d20.packShare)})`);

  // Early route still mostly basics.
  assert.ok(d20.basicShare >= 0.7, `early route still mostly basic roster (${pct(d20.basicShare)})`);
  assert.ok(d20.expansionShare <= 0.05, `early expansion share stays small (${pct(d20.expansionShare)})`);
  for (const type of BASIC_TYPES) {
    assert.ok((d20.counts[type] || 0) > 0, `${type} appears early at depth 0.2`);
  }

  // maxAlive caps still block capped types (alive or pending).
  assert.equal(result.caps.counts.magcrane, 0, 'maxAlive cap blocks an alive magcrane');
  assert.equal(result.caps.counts.vulture, 0, 'maxAlive cap blocks a pending vulture');
  assert.equal(result.caps.capReachedDuringSampling, true, '_typeCapReached reports active caps on both fakes');
  assert.equal(result.caps.capsRestored, true, 'temporary cap fakes were removed cleanly');
  assert.ok(result.caps.otherExpansionPicks > 0, 'other expansion types still picked while two are capped');
  assert.ok(result.caps.totalUnique >= 20, `sample still spans the roster with caps active (${result.caps.totalUnique})`);

  log('depth gates respected (no expansion below pickMinDepth)');
  log(`mid/late expansion share ${pct(d55.expansionShare)}–${pct(d80.expansionShare)}; top-4 OG ${pct(d80.ogTop4Share)} at depth 0.8`);
  log('all 10 expansion types reachable late; caps still block alive/pending types');

  // Smoke: short live loop after sampling, medium run, zero errors.
  await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    B.setPlayer(0, 58, 0, 0);
    B.start();
    B.game.enemies._ensureLiveSectionPressure = () => {};
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 5000, polling: 25 });
  await page.waitForTimeout(250);
  const smoke = await page.evaluate(() => {
    const s = window.__BREAKPOINT__.state();
    const ens = window.__BREAKPOINT__.game.enemies;
    return { state: s.state, enemies: ens.enemies.length, pending: ens.pending.length };
  });
  assert.equal(smoke.state, 'playing', 'medium run still playing after sampling');
  assert.deepEqual(consoleErrors, [], `no console/page errors: ${consoleErrors.join(' | ')}`);
  log(`smoke medium run healthy (state=${smoke.state}, enemies=${smoke.enemies}, pending=${smoke.pending})`);

  const elapsed = ((Date.now() - started) / 1000).toFixed(2);
  console.log(`SPAWN MIX PASS (${elapsed}s)`);
  if (Date.now() - started > 40000) console.log(`WARN runtime ${elapsed}s exceeds 40s target`);
} finally {
  await browser.close();
}
