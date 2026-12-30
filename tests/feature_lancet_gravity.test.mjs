// Lane rework test: M-99 LANCET (RAILBURN + PLASMA PRIMING) and
// GRV-2 SINGULARITY (target-selected high-altitude black hole, self-kill risk).
// Run after `npm run build`:  node tests/feature_lancet_gravity.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOT_DIR = '/tmp/bp_weapons2_shots';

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

fs.mkdirSync(SHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('CONSOLE ' + m.text());
});

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });

await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  bp.setDifficulty('medium');
  bp.start();
});
await page.waitForTimeout(350);
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = {
    origHurt: g.hurtPlayer,
    rearm() {
      g._updateEncounters = () => {};
      g._updateExpansionSpawns = () => {};
      g.enemies._ensureLiveSectionPressure = () => {};
      g.enemies.spawnTimer = 99999;
      g.hurtPlayer = () => false;
      this.clear(g);
      this.disableProps(g);
    },
    clear(g) {
      for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
      for (const e of [...g.enemies.enemies]) if (e.alive) g.enemies._despawnEnemy(e);
      g.enemies.enemies.length = 0;
      g.enemies.pending.length = 0;
      g.enemies.spawnTimer = 99999;
    },
    aim(g, x, y, z) {
      const p = g.player;
      const dx = x - p.pos.x;
      const dy = y - (p.pos.y + p.eye);
      const dz = z - p.pos.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      p.syncCamera();
    },
    prep(g, x, z, aimX, aimY, aimZ) {
      bp.setPlayer(x, z, 0, 0);
      this.aim(g, aimX, aimY, aimZ);
    },
    spawn(g, type, x, y, z, hp) {
      const id = bp.spawnEnemy(type, x, y, z);
      const e = g.enemies.enemies.find((q) => q.id === id);
      if (e) {
        if (Number.isFinite(hp)) e.hp = hp;
        e.stunT = 0;
        e.roundRoot = true;
      }
      return e;
    },
    disableProps(g) {
      for (const b of g.world.barrels) b.dead = true;
      for (const c of g.world.cars.list) c.alive = false;
    },
    holdKey(code, key, down) {
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key }));
    },
  };
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g.enemies._ensureLiveSectionPressure = () => {};
  g.enemies.spawnTimer = 99999;
  g.hurtPlayer = () => false;
  T.disableProps(g);
  window.__T = T;
});
await page.evaluate(() => window.__BREAKPOINT__.selectWeapon('railgun'));
await page.waitForTimeout(380);

// ==========================================================================
// M-99 LANCET — RAILBURN + PLASMA PRIMING
// ==========================================================================
{
  const burn = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    g.lancet.resetStats();
    T.prep(g, 0, 62, 0, 1.62, 52);
    const e = T.spawn(g, 'brute', 0, null, 52, 5000);
    e.stunT = 300;
    T.aim(g, e.pos.x, e.pos.y, e.pos.z);
    const st = g.launcher.states.railgun;
    st.ammo = 5;
    st.cooldown = 0;
    st.reloading = false;
    const before = e.hp;
    const fired = g.tryFire();
    const immediate = {
      dmg: before - e.hp,
      burns: bp.state().lancetBurns,
      stun: e.stunT,
      beam: g.railCore.visible,
      glow: g.railGlow.visible,
      coreScale: g.railCore.scale.x,
      glowScale: g.railGlow.scale.x,
      coreHex: g.railCoreMat.color.getHex(),
      glowHex: g.railGlowMat.color.getHex(),
      zapActive: g.fx.zapBeams.filter((b) => b.active).length,
      embersActive: g.fx.fire.activeCount ?? -1,
    };
    await new Promise((r) => setTimeout(r, 190));
    const afterglow = { beam: g.railCore.visible, glow: g.railGlow.visible };
    await new Promise((r) => setTimeout(r, 500));
    const mid = {
      dmg: before - e.hp,
      burns: bp.state().lancetBurns,
      bursts: bp.state().lancetBursts,
      burnTicks: bp.state().lancetBurnTicks,
      beamLate: g.railCore.visible,
    };
    await new Promise((r) => setTimeout(r, 2000));
    const late = {
      dmg: before - e.hp,
      burns: bp.state().lancetBurns,
      bursts: bp.state().lancetBursts,
      burnTicks: bp.state().lancetBurnTicks,
      scale: g._damageScale(),
      stun: e.stunT,
    };
    return { fired, immediate, afterglow, mid, late };
  });
  const sc = burn.late.scale || 1;
  check('LANCET: rail shot ignites railburn, stuns and shows layered beam + plasma FX', burn.fired && burn.immediate.burns === 1 && burn.immediate.stun >= 0.3 && burn.immediate.beam && burn.immediate.glow && burn.immediate.coreScale > 0.05 && burn.immediate.glowScale > 0.4 && burn.immediate.coreHex === 0xfff7e2 && burn.immediate.glowHex === 0xffb347 && burn.immediate.zapActive >= 1, JSON.stringify(burn.immediate));
  check('LANCET: beam has longer afterglow (~0.24s) then hides', burn.afterglow.beam && burn.afterglow.glow && !burn.mid.beamLate, JSON.stringify({ afterglow: burn.afterglow, late: burn.mid.beamLate }));
  check('LANCET: burn DoT ticks (18 dmg / ~0.36s) and total ~90–110 over ~2.2s', burn.mid.dmg > 260 * sc && burn.mid.burns === 1 && burn.late.burnTicks >= 5 && burn.late.burnTicks <= 8 && burn.late.dmg >= 350 * sc && burn.late.dmg <= 390 * sc && burn.late.burns === 0, JSON.stringify({ mid: burn.mid.dmg.toFixed(1), late: burn.late.dmg.toFixed(1), ticks: burn.late.burnTicks, scale: sc }));
  check('LANCET: primed target bursts ~0.45s after first hit', burn.mid.bursts === 1 && burn.mid.burnTicks >= 1, JSON.stringify({ bursts: burn.mid.bursts, ticks: burn.mid.burnTicks }));

  const burst = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    g.lancet.resetStats();
    T.prep(g, 0, 62, 0, 1.62, 52);
    const target = T.spawn(g, 'brute', 0, null, 52, 5000);
    const neighbor = T.spawn(g, 'brute', 2.2, null, 51.3, 5000);
    target.stunT = 300;
    neighbor.stunT = 0;
    T.aim(g, target.pos.x, target.pos.y, target.pos.z);
    const st = g.launcher.states.railgun;
    st.ammo = 5;
    st.cooldown = 0;
    st.reloading = false;
    const nb0 = neighbor.hp;
    const fired = g.tryFire();
    await new Promise((r) => setTimeout(r, 560));
    const nbDmg = nb0 - neighbor.hp;
    const res = {
      fired,
      nbDmg,
      nbStun: neighbor.stunT,
      bursts: bp.state().lancetBursts,
      scale: g._damageScale(),
      neighborBurning: g.lancet.burns.some((b) => b.enemy === neighbor),
    };
    // deterministic chain: A -> B -> C primed entries
    T.clear(g);
    g.lancet.clear();
    const A = T.spawn(g, 'brute', 0, null, 52, 5000);
    const B = T.spawn(g, 'brute', 2.0, null, 52, 5000);
    const C = T.spawn(g, 'brute', 4.0, null, 52, 5000);
    for (const e of [A, B, C]) e.stunT = 300;
    const b0 = B.hp;
    const c0 = C.hp;
    const bursts0 = g.lancet.bursts;
    const chains0 = g.lancet.chains;
    const eA = g.lancet.ignite(A, g, 1);
    g.lancet.ignite(B, g, 1);
    g.lancet.ignite(C, g, 1);
    g.lancet._detonate(eA, g, { cause: 'prime' });
    const chain = {
      bursts: g.lancet.bursts - bursts0,
      chains: g.lancet.chains - chains0,
      bDmg: b0 - B.hp,
      cDmg: c0 - C.hp,
      bStun: B.stunT,
      scale: g._damageScale(),
    };
    g.lancet.clear();
    return { res, chain };
  });
  const bsc = burst.res.scale || 1;
  check('LANCET: plasma arc burst damages nearby enemy (~85 w/ falloff) + stuns', burst.res.fired && burst.res.bursts >= 1 && burst.res.nbDmg >= 25 * bsc && burst.res.nbDmg <= 90 * bsc && burst.res.nbStun >= 0.1, JSON.stringify({ nbDmg: burst.res.nbDmg.toFixed(1), stun: burst.res.nbStun, scale: bsc }));
  check('LANCET: plasma bursts chain between primed targets (A→B→C)', burst.chain.bursts >= 2 && burst.chain.chains >= 1 && burst.chain.bDmg > 20 * bsc && burst.chain.cDmg > 0 && burst.chain.bStun >= 0.4, JSON.stringify(burst.chain));

  const block = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    let blk = null;
    for (const b of g.world.blocks.values()) {
      if (b && b.pos && b.pos.z > 20 && b.pos.z < 60 && Math.abs(b.pos.x) < 30 && b.pos.y > 0 && b.pos.y < 5) {
        blk = b;
        break;
      }
    }
    if (!blk) return { ok: false };
    blk.hp = 100000;
    blk.maxHp = 100000;
    const e = T.spawn(g, 'brute', blk.pos.x + 1.5, null, blk.pos.z, 5000);
    e.stunT = 300;
    const entry = g.lancet.ignite(e, g, 3);
    g.lancet._detonate(entry, g, { cause: 'prime' });
    g.lancet.clear();
    return { ok: true, blockDmg: 100000 - blk.hp, scale: g._damageScale(), blk: [+blk.pos.x.toFixed(1), +blk.pos.y.toFixed(1), +blk.pos.z.toFixed(1)] };
  });
  check('LANCET: plasma burst damages nearby blocks (~60)', block.ok && block.blockDmg >= 12 * (block.scale || 1), JSON.stringify(block));

  const refund = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    g.lancet.resetStats();
    T.prep(g, 0, 62, 0, 1.62, 52);
    const st = g.launcher.states.railgun;
    // single kill refunds 1 (4 -> fire 3 -> refund 4)
    let weak = T.spawn(g, 'scout', 0, null, 52, 30);
    weak.stunT = 300;
    T.aim(g, weak.pos.x, weak.pos.y, weak.pos.z);
    st.ammo = 4;
    st.cooldown = 0;
    st.reloading = false;
    const fired1 = g.tryFire();
    const single = { fired1, ammo: st.ammo, refunds: g.lancet.refunds, reloading: st.reloading };
    // two pierce kills in one shot refund twice (1 -> fire 0 -> +1 -> +1 = 2)
    T.clear(g);
    g.lancet.clear();
    const r0 = g.lancet.refunds;
    const w1 = T.spawn(g, 'brute', 0, null, 53.2, 150);
    const w2 = T.spawn(g, 'brute', 0, null, 51.4, 150);
    w1.stunT = 300;
    w2.stunT = 300;
    T.aim(g, w1.pos.x, w1.pos.y, w1.pos.z);
    st.ammo = 1;
    st.cooldown = 0;
    st.reloading = false;
    const fired2 = g.tryFire();
    await new Promise((r) => setTimeout(r, 80));
    const multi = { fired2, ammo: st.ammo, refunds: g.lancet.refunds - r0, reloading: st.reloading, w2Alive: w2.alive };
    // cap: full magazine never exceeds magSize
    T.clear(g);
    g.lancet.clear();
    const r1 = g.lancet.refunds;
    const w3 = T.spawn(g, 'scout', 0, null, 52, 30);
    T.aim(g, w3.pos.x, w3.pos.y, w3.pos.z);
    st.ammo = 5;
    st.cooldown = 0;
    st.reloading = false;
    const fired3 = g.tryFire();
    const capped1 = { fired3, ammo: st.ammo, refunds: g.lancet.refunds - r1 };
    T.clear(g);
    const w4 = T.spawn(g, 'scout', 0, null, 52, 30);
    const ent = g.lancet.ignite(w4, g, 9);
    st.ammo = 5;
    const r2 = g.lancet.refunds;
    g.lancet.onKill(w4, g);
    const capped2 = { ammo: st.ammo, refundsDelta: g.lancet.refunds - r2 };
    return { single, multi, capped1, capped2 };
  });
  check('LANCET: killing a primed enemy refunds 1 round (capped at magSize) + toast', refund.single.fired1 && refund.single.ammo === 4 && refund.single.refunds === 1, JSON.stringify(refund.single));
  check('LANCET: multiple Lancet kills in one shot refund each (up to mag cap)', refund.multi.fired2 && refund.multi.ammo === 2 && refund.multi.refunds === 2 && !refund.multi.reloading, JSON.stringify(refund.multi));
  check('LANCET: refund never exceeds magSize (5)', refund.capped1.fired3 && refund.capped1.ammo === 5 && refund.capped1.refunds === 1 && refund.capped2.ammo === 5 && refund.capped2.refundsDelta === 0, JSON.stringify({ c1: refund.capped1, c2: refund.capped2 }));
  const toastOk = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return [...document.querySelectorAll('.toast .toast-site')].some((el) => el.textContent.includes('LANCET +1'));
  });
  check('LANCET: refund shows concise LANCET +1 toast', toastOk);

  const caps = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    const list = [];
    for (let i = 0; i < 8; i++) list.push(T.spawn(g, 'brute', -21 + i * 6, null, 46, 5000));
    let added = 0;
    for (const e of list) if (g.lancet.ignite(e, g, 1)) added++;
    const afterCap = g.lancet.burnCount;
    // same shot re-ignite must not duplicate
    g.lancet.ignite(list[0], g, 1);
    const sameShot = g.lancet.burnCount;
    // later shot refreshes the existing entry rather than adding one
    g.lancet.ignite(list[0], g, 2);
    const laterShot = g.lancet.burnCount;
    const entriesForFirst = g.lancet.burns.filter((b) => b.enemy === list[0]).length;
    // burn stops and detonates once when the target dies from anything else
    T.clear(g);
    g.lancet.clear();
    const dead = T.spawn(g, 'brute', 0, null, 52, 5000);
    dead.stunT = 300;
    g.lancet.ignite(dead, g, 5);
    const b0 = g.lancet.bursts;
    dead.alive = false;
    await new Promise((r) => setTimeout(r, 90));
    const death = { burns: g.lancet.burnCount, burstsDelta: g.lancet.bursts - b0 };
    g.lancet.clear();
    return { added, afterCap, sameShot, laterShot, entriesForFirst, death };
  });
  check('LANCET: caps active railburn at 6, one entry per target/shot, detonates once on death', caps.added === 6 && caps.afterCap === 6 && caps.sameShot === 6 && caps.laterShot === 6 && caps.entriesForFirst === 1 && caps.death.burns === 0 && caps.death.burstsDelta === 1, JSON.stringify(caps));

  const cleanup = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.lancet.clear();
    T.prep(g, 0, 62, 0, 1.62, 52);
    const e = T.spawn(g, 'brute', 0, null, 52, 5000);
    e.stunT = 300;
    g.lancet.ignite(e, g, 1);
    const beforeDeath = bp.state().lancetBurns;
    g.beginDeath('TEST');
    const afterDeath = { burns: bp.state().lancetBurns, state: g.state };
    bp.start();
    await new Promise((r) => setTimeout(r, 300));
    T.rearm();
    const afterReset = { burns: bp.state().lancetBurns, bursts: bp.state().lancetBursts, refunds: bp.state().lancetRefunds };
    // still works after reset
    await new Promise((r) => setTimeout(r, 0));
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 380));
    T.prep(g, 0, 62, 0, 1.62, 52);
    const e2 = T.spawn(g, 'brute', 0, null, 52, 5000);
    e2.stunT = 300;
    T.aim(g, e2.pos.x, e2.pos.y, e2.pos.z);
    const st = g.launcher.states.railgun;
    st.ammo = 5;
    st.cooldown = 0;
    st.reloading = false;
    const fired = g.tryFire();
    const afterRestart = { fired, burns: bp.state().lancetBurns, state: g.state };
    g.lancet.clear();
    return { beforeDeath, afterDeath, afterReset, afterRestart };
  });
  check('LANCET: burns cleaned on death, reset and restart; works after restart', cleanup.beforeDeath === 1 && cleanup.afterDeath.burns === 0 && cleanup.afterDeath.state === 'dying' && cleanup.afterReset.burns === 0 && cleanup.afterReset.bursts === 0 && cleanup.afterReset.refunds === 0 && cleanup.afterRestart.fired && cleanup.afterRestart.burns === 1 && cleanup.afterRestart.state === 'playing', JSON.stringify(cleanup));
}

// ==========================================================================
// GRV-2 SINGULARITY — target selection, spectacle, player risk
// ==========================================================================
{
  // ---- formation telegraph (marker) then black hole opens at target --------
  const telegraph = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.prep(g, 0, 62, 0, 0.1, 42);
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 380));
    const st = g.launcher.states.gravity;
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    T.prep(g, 0, 62, 0, 0.1, 42);
    const fired = g.tryFire();
    const atFire = {
      markers: bp.state().gravityMarkers,
      markerVisible: g.gravity.markerSlot.group.visible,
      markerPos: [+g.gravity.markerSlot.x.toFixed(2), +g.gravity.markerSlot.groundY.toFixed(2), +g.gravity.markerSlot.z.toFixed(2)],
      target: bp.state().gravityTarget,
      vort: bp.state().activeVortices,
      ammo: g.launcher.ammo,
      proj: g.gravity.projectiles.length,
      hasSpawn: typeof g.gravity.spawn === 'function',
    };
    await new Promise((r) => setTimeout(r, 130));
    const mid = { markers: bp.state().gravityMarkers, vort: bp.state().activeVortices, markerVisible: g.gravity.markerSlot.group.visible, beamScaleY: g.gravity.markerSlot.beam.scale.y, hoops: g.gravity.markerSlot.hoops.length };
    await new Promise((r) => setTimeout(r, 600));
    const v = g.gravity.vortices[0];
    const opened = {
      markers: bp.state().gravityMarkers,
      markerVisible: g.gravity.markerSlot.group.visible,
      vort: bp.state().activeVortices,
      pos: v ? [+v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2)] : null,
      groundY: v ? g.world.groundHeightAt(v.pos.x, v.pos.z) : null,
      target: bp.state().gravityTarget,
      centerY: bp.state().vortexCenterY,
      proj: g.gravity.projectiles.length,
      ammo: g.launcher.ammo,
      state: g.state,
    };
    g.gravity.clear();
    return { fired, atFire, mid, opened };
  });
  check('GRV-2: fire selects target with visible holographic marker (consumes 1 charge, no projectile)', telegraph.fired && telegraph.atFire.markers === 1 && telegraph.atFire.markerVisible && telegraph.atFire.vort === 0 && telegraph.atFire.ammo === 2 && telegraph.atFire.proj === 0 && telegraph.atFire.hasSpawn === false, JSON.stringify(telegraph.atFire));
  check('GRV-2: marker telegraph holds ~0.42s with vertical locator beam/hoops', telegraph.mid.markers === 1 && telegraph.mid.vort === 0 && telegraph.mid.markerVisible && telegraph.mid.beamScaleY >= 8 && telegraph.mid.hoops >= 3, JSON.stringify(telegraph.mid));
  check('GRV-2: black hole opens at the selected x/z 17–19m above ground (marker gone)', telegraph.opened.vort === 1 && telegraph.opened.markers === 0 && !telegraph.opened.markerVisible && telegraph.opened.pos && Math.abs(telegraph.opened.pos[0] - telegraph.atFire.target.x) < 0.2 && Math.abs(telegraph.opened.pos[2] - telegraph.atFire.target.z) < 0.2 && Math.abs(telegraph.opened.pos[1] - (telegraph.opened.groundY + 18)) < 0.05 && telegraph.opened.centerY === telegraph.opened.pos[1] && telegraph.opened.proj === 0, JSON.stringify(telegraph.opened));

  // ---- player inside pull: pull + spin + warning + core self-kill -----------
  const selfKill = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 60, 0, 1.3, 52); // 8m from axis
    g.player.health = 100;
    g.player.vel.set(0, 0, 0);
    const def = g.launcher.states.gravity.def;
    const cx = 0;
    const cz = 52;
    const startDist = Math.hypot(g.player.pos.x - cx, g.player.pos.z - cz);
    const startAng = Math.atan2(g.player.pos.x - cx, g.player.pos.z - cz);
    g.gravity._spawnVortex(g, g.player.pos.clone().set(cx, 1.3, cz), def);
    const track = [];
    let spin = 0;
    let prevAng = startAng;
    let minDist = startDist;
    const t0 = performance.now();
    while (performance.now() - t0 < 4000) {
      await new Promise((r) => setTimeout(r, 60));
      const dx = g.player.pos.x - cx;
      const dz = g.player.pos.z - cz;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dx, dz);
      let da = a - prevAng;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      spin += Math.abs(da);
      prevAng = a;
      minDist = Math.min(minDist, d);
      track.push({ t: +(performance.now() - t0).toFixed(0), d: +d.toFixed(2), a: +a.toFixed(2), x: +g.player.pos.x.toFixed(2), z: +g.player.pos.z.toFixed(2), state: g.state });
      if (g.state !== 'playing') break;
    }
    const res = {
      state: g.state,
      cause: bp.state().deathCause,
      selfKills: bp.state().gravitySelfKills,
      warnings: bp.state().gravityWarnings,
      playerPulls: bp.state().gravityPlayerPulls,
      activeAfter: bp.state().activeVortices,
      startDist,
      minDist,
      spin,
      samples: track.length,
      first: track[0],
      last: track[track.length - 1],
    };
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    const afterReset = { state: g.state, selfKills: bp.state().gravitySelfKills, warns: bp.state().gravityWarnings };
    return { res, afterReset };
  });
  check('GRV-2: player caught in pull is dragged closer and spun', selfKill.res.playerPulls > 3 && selfKill.res.minDist < selfKill.res.startDist - 1.5 && selfKill.res.spin > 0.3 && selfKill.res.samples >= 3, JSON.stringify({ start: selfKill.res.startDist, min: selfKill.res.minDist, spin: selfKill.res.spin, samples: selfKill.res.samples }));
  check('GRV-2: reaching the core self-kills with GRAVITY WELL + throttled warning', selfKill.res.state === 'dying' && selfKill.res.cause === 'GRAVITY WELL' && selfKill.res.selfKills === 1 && selfKill.res.warnings >= 1 && selfKill.res.activeAfter === 0, JSON.stringify({ state: selfKill.res.state, cause: selfKill.res.cause, self: selfKill.res.selfKills, warns: selfKill.res.warnings, active: selfKill.res.activeAfter, last: selfKill.res.last }));
  check('GRV-2: reset after self-kill clears counters and resumes play', selfKill.afterReset.state === 'playing' && selfKill.afterReset.selfKills === 0 && selfKill.afterReset.warns === 0, JSON.stringify(selfKill.afterReset));

  // ---- safe outside pull radius + escape from outer pull by sprinting -------
  const escape = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    const def = g.launcher.states.gravity.def;
    // outside radius: 24m from axis (pull radius is 22m)
    T.prep(g, 0, 64, 0, 1.3, 40);
    g.player.health = 100;
    const p0 = [g.player.pos.x, g.player.pos.z];
    g.gravity._spawnVortex(g, g.player.pos.clone().set(0, 1.3, 40), def);
    await new Promise((r) => setTimeout(r, 900));
    const outside = { dx: Math.abs(g.player.pos.x - p0[0]), dz: Math.abs(g.player.pos.z - p0[1]), health: g.player.health, state: g.state, pulls: bp.state().gravityPlayerPulls };
    g.gravity.clear();

    // inside outer pull (12m): sprint backwards away from the well axis
    T.prep(g, 0, 60, 0, 1.3, 48);
    // face away from the well (+Z) so W+Shift sprints directly outward
    g.player.yaw = Math.PI;
    g.player.pitch = 0;
    g.player.syncCamera();
    g.player.health = 100;
    const cx = 0;
    const cz = 48;
    const before = Math.hypot(g.player.pos.x - cx, g.player.pos.z - cz);
    g.gravity._spawnVortex(g, g.player.pos.clone().set(cx, 1.3, cz), def);
    await new Promise((r) => setTimeout(r, 60));
    T.holdKey('KeyW', 'w', true);
    T.holdKey('ShiftLeft', 'Shift', true);
    await new Promise((r) => setTimeout(r, 1000));
    T.holdKey('KeyW', 'w', false);
    T.holdKey('ShiftLeft', 'Shift', false);
    const after = Math.hypot(g.player.pos.x - cx, g.player.pos.z - cz);
    const sprint = {
      before: +before.toFixed(2),
      after: +after.toFixed(2),
      delta: +(after - before).toFixed(2),
      state: g.state,
      health: g.player.health,
      z: +g.player.pos.z.toFixed(2),
      warnings: bp.state().gravityWarnings,
    };
    g.gravity.clear();
    T.clear(g);
    return { outside, sprint };
  });
  check('GRV-2: player outside pull radius is safe (no drag, no damage)', escape.outside.dx < 0.05 && escape.outside.dz < 0.05 && escape.outside.health === 100 && escape.outside.state === 'playing' && escape.outside.pulls === 0, JSON.stringify(escape.outside));
  check('GRV-2: outer pull is escapable by sprinting away (net outward movement, alive)', escape.sprint.state === 'playing' && escape.sprint.health === 100 && escape.sprint.delta > 0.3 && escape.sprint.after > escape.sprint.before, JSON.stringify(escape.sprint));

  // ---- deployables pulled + damaged by the well -----------------------------
  const deploy = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    g.deployables.reset();
    bp.giveSupport('turret', 1);
    bp.selectWeapon('turret');
    T.prep(g, 0, 40, 0, 0.1, 34);
    const placed = g.tryDeploySupport();
    const ent = g.deployables.list[0];
    if (!placed || !ent) return { placed, count: g.deployables.list.length };
    bp.setPlayer(0, 66, 0, 0);
    const def = g.launcher.states.gravity.def;
    const vx = ent.pos.x + 18;
    const vz = ent.pos.z;
    const before = { dist: Math.hypot(ent.pos.x - vx, ent.pos.z - vz), hp: ent.hp, y: ent.pos.y };
    g.gravity._spawnVortex(g, g.player.pos.clone().set(vx, 1.3, vz), def);
    await new Promise((r) => setTimeout(r, 950));
    const after = {
      dist: Math.hypot(ent.pos.x - vx, ent.pos.z - vz),
      hp: ent.hp,
      y: ent.pos.y,
      alive: ent.alive,
      state: g.state,
      rootSynced: ent.root ? Math.hypot(ent.pos.x - ent.root.position.x, ent.pos.z - ent.root.position.z) : -1,
      pulls: bp.state().gravityPulls,
    };
    g.gravity.clear();
    await new Promise((r) => setTimeout(r, 30));
    const groundY = g.world.groundHeightAt(ent.pos.x, ent.pos.z);
    const afterClear = {
      alive: ent.alive,
      y: ent.pos.y,
      groundY,
      rootY: ent.root ? ent.root.position.y : null,
      rootSynced: ent.root ? Math.hypot(ent.pos.x - ent.root.position.x, ent.pos.z - ent.root.position.z) : -1,
      floating: ent.alive && ent.pos.y - groundY > 2.6,
    };
    g.deployables.reset();
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 100));
    return { placed, count: 1, before, after, afterClear };
  });
  check('GRV-2: deployables inside radius are pulled closer, lifted and damaged', deploy.placed && deploy.before && deploy.after.alive && deploy.after.dist < deploy.before.dist - 0.3 && deploy.after.y > deploy.before.y + 0.5 && deploy.after.hp < deploy.before.hp && deploy.after.rootSynced < 1.5 && deploy.after.state === 'playing', JSON.stringify(deploy));
  check('GRV-2: deployables are grounded again after vortex clear (never left floating)', deploy.afterClear && (!deploy.afterClear.alive || (!deploy.afterClear.floating && deploy.afterClear.rootSynced < 1.5 && deploy.afterClear.rootY !== null && deploy.afterClear.rootY <= deploy.afterClear.groundY + 2.5)), JSON.stringify(deploy.afterClear));

  // ---- implosion damage to blocks + enemies, then restart cleanup -----------
  const implode = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    let blk = null;
    for (const b of g.world.blocks.values()) {
      if (b && b.pos && b.pos.z > 20 && b.pos.z < 60 && Math.abs(b.pos.x) < 28 && b.pos.y > 0 && b.pos.y < 5) {
        blk = b;
        break;
      }
    }
    if (!blk) return { ok: false };
    blk.hp = 100000;
    blk.maxHp = 100000;
    bp.setPlayer(blk.pos.x + 26, blk.pos.z, 0, 0);
    g.player.health = 100;
    g.player.vel.set(0, 0, 0);
    g.hurtPlayer = () => false; // isolate damage counted via direct blocks/enemies
    const enemy = T.spawn(g, 'brute', blk.pos.x + 1.5, null, blk.pos.z, 5000);
    enemy.stunT = 300;
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 0.28 };
    g.gravity._spawnVortex(g, g.player.pos.clone().set(blk.pos.x, 1.3, blk.pos.z), def);
    const e0 = enemy.hp;
    const pState0 = g.state;
    await new Promise((r) => setTimeout(r, 780));
    const res = {
      ok: true,
      blockDmg: 100000 - blk.hp,
      blockRemoved: !g.world.blocks.has(blk.key),
      swallowedBlocks: bp.state().gravitySwallowedBlocks,
      enemyDmg: e0 - enemy.hp,
      state: g.state,
      pState0,
      implosions: bp.state().gravityImplosions,
      last: bp.state().gravityLastImplosion,
      active: bp.state().activeVortices,
      poolVisible: g.gravity.pool.filter((s) => s.group.visible).length,
      scale: g._damageScale(),
    };
    bp.start();
    await new Promise((r) => setTimeout(r, 320));
    T.rearm();
    const afterRestart = {
      state: g.state,
      active: bp.state().activeVortices,
      markers: bp.state().gravityMarkers,
      poolVisible: g.gravity.pool.filter((s) => s.group.visible).length,
      markerVisible: g.gravity.markerSlot.group.visible,
      implosions: bp.state().gravityImplosions,
      selfKills: bp.state().gravitySelfKills,
    };
    return { res, afterRestart };
  });
  const isc = implode.res ? implode.res.scale || 1 : 1;
  check('GRV-2: implosion tears up blocks (~220 via collapse or swallow) and damages enemies inside collapse radius', implode.res && implode.res.ok && (implode.res.blockDmg >= 80 * isc || implode.res.blockRemoved) && implode.res.enemyDmg >= 20 * isc && implode.res.implosions === 1 && implode.res.last && implode.res.last.radius >= 13 && implode.res.last.radius <= 14 && implode.res.active === 0 && implode.res.poolVisible === 0, JSON.stringify(implode.res && { block: implode.res.blockDmg, removed: implode.res.blockRemoved, swallowed: implode.res.swallowedBlocks, enemy: implode.res.enemyDmg, impl: implode.res.implosions, last: implode.res.last }));
  check('GRV-2: restart clears vortices, markers, pool and counters', implode.afterRestart && implode.afterRestart.state === 'playing' && implode.afterRestart.active === 0 && implode.afterRestart.markers === 0 && implode.afterRestart.poolVisible === 0 && !implode.afterRestart.markerVisible && implode.afterRestart.implosions === 0 && implode.afterRestart.selfKills === 0, JSON.stringify(implode.afterRestart));

  // ---- elite bosses (Magcrane/Vulture): visible spin/tumble + shred death ----
  const elites = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48);
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const idM = bp.spawnEnemy('magcrane', 0, null, 36);
    const idV = bp.spawnEnemy('vulture', 8, null, 44);
    const mag = g.enemies.enemies.find((q) => q.id === idM);
    const vul = g.enemies.enemies.find((q) => q.id === idV);
    for (const e of [mag, vul]) if (e) { e.stunT = 300; e._speed0 = e.spec.speed || 0; }
    const kills0 = g.kills || 0;
    g.gravity._spawnVortex(g, center, g.launcher.states.gravity.def);
    const track = { mag: { spinY: 0, tilt: 0, aliveSamples: 0 }, vul: { spinY: 0, tilt: 0, aliveSamples: 0 } };
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 60));
      for (const [key, e] of [['mag', mag], ['vul', vul]]) {
        if (!e || !e.alive) continue;
        track[key].aliveSamples++;
        track[key].spinY = Math.max(track[key].spinY, Math.abs(e.root.rotation.y - (e.yaw || 0)));
        track[key].tilt = Math.max(track[key].tilt, Math.max(Math.abs(e.root.rotation.x), Math.abs(e.root.rotation.z)));
      }
    }
    const t0 = performance.now();
    while ((mag && mag.alive || vul && vul.alive) && performance.now() - t0 < 2400) {
      await new Promise((r) => setTimeout(r, 80));
    }
    const res = {
      spawned: !!mag && !!vul,
      magAlive: mag ? mag.alive : null,
      vulAlive: vul ? vul.alive : null,
      track,
      kills: (g.kills || 0) - kills0,
      shredded: bp.state().gravityShredded,
      shreddedBosses: bp.state().gravityShreddedBosses,
      spins: bp.state().gravityEnemySpins,
      caught: bp.state().gravityCaughtSpins,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check('GRV-2: Magcrane/Vulture caught in well visibly spin/tumble across frames', elites.spawned && elites.track.mag.spinY > 0.8 && elites.track.vul.spinY > 0.8 && (elites.track.mag.tilt > 0.15 || elites.track.vul.tilt > 0.15) && elites.track.mag.aliveSamples >= 2 && elites.track.vul.aliveSamples >= 2 && elites.spins >= 2, JSON.stringify(elites.track) + ` spins=${elites.spins}`);
  check('GRV-2: Magcrane/Vulture are shredded by the event horizon (no survival, kills increment)', elites.magAlive === false && elites.vulAlive === false && elites.kills === 2 && elites.shredded >= 2 && elites.shreddedBosses >= 2 && elites.caught === 0 && elites.state === 'playing', JSON.stringify({ mag: elites.magAlive, vul: elites.vulAlive, kills: elites.kills, shredded: elites.shredded, bosses: elites.shreddedBosses, caught: elites.caught }));

  // ---- implosion execute: survivor boss inside collapse radius ---------------
  const execBoss = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    g.gravity.resetStats();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48);
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const id = bp.spawnEnemy('behemoth', 0, null, 36);
    const boss = g.enemies.enemies.find((q) => q.id === id);
    if (boss) boss.stunT = 300;
    const bossKills0 = g.bossKills || 0;
    const kills0 = g.kills || 0;
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 0.4 };
    g.gravity._spawnVortex(g, center, def);
    await new Promise((r) => setTimeout(r, 950));
    const res = {
      spawned: !!boss,
      alive: boss ? boss.alive : null,
      executed: bp.state().gravityExecuted,
      executedBosses: bp.state().gravityExecutedBosses,
      kills: (g.kills || 0) - kills0,
      bossKills: (g.bossKills || 0) - bossKills0,
      lastImplosion: bp.state().gravityLastImplosion,
      caught: bp.state().gravityCaughtSpins,
      active: bp.state().activeVortices,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check('GRV-2: implosion executes surviving boss inside collapse radius once', execBoss.spawned && execBoss.alive === false && execBoss.executed >= 1 && execBoss.executedBosses >= 1 && execBoss.kills === 1 && execBoss.bossKills === 1 && execBoss.lastImplosion && execBoss.lastImplosion.executed >= 1 && execBoss.lastImplosion.executedBosses >= 1 && execBoss.caught === 0 && execBoss.active === 0 && execBoss.state === 'playing', JSON.stringify(execBoss));

  // ---- FPS with active black hole + pooled streams bound --------------------
  const fpsRes = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    T.prep(g, 0, 68, 0, 0.1, 42);
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 380));
    const st = g.launcher.states.gravity;
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    T.prep(g, 0, 68, 0, 0.1, 42);
    const fired = g.tryFire();
    const target = bp.state().gravityTarget;
    // Step clear of the well immediately so the observer survives the capture.
    bp.setPlayer(58, target ? target.z : 60, 0, 0);
    await new Promise((r) => setTimeout(r, 700));
    const v = g.gravity.vortices[0];
    if (v) {
      // observer stands clear of the well while the scene runs under load
      bp.setPlayer(58, v.pos.z, 0, 0);
      T.aim(g, v.pos.x, v.pos.y, v.pos.z);
    }
    // populate nearby enemies so pull + stream FX run under load
    const enemies = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      enemies.push(T.spawn(g, 'brute', (v ? v.pos.x : 0) + Math.cos(a) * 7, null, (v ? v.pos.z : 44) + Math.sin(a) * 7, 5000));
    }
    for (const e of enemies) if (e) e.stunT = 300;
    await new Promise((r) => setTimeout(r, 500));
    const frames = await new Promise((resolve) => {
      let frames = 0;
      const t0 = performance.now();
      const tick = () => {
        frames++;
        const now = performance.now();
        if (now - t0 < 1600) requestAnimationFrame(tick);
        else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
      };
      requestAnimationFrame(tick);
    });
    const res = {
      fired,
      frames,
      active: bp.state().activeVortices,
      streams: v ? v.streams.length : 0,
      zapActive: g.fx.zapBeams.filter((b) => b.active).length,
      zapPool: g.fx.zapBeams.length,
      poolVisible: g.gravity.pool.filter((s) => s.group.visible).length,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check('GRV-2: 60fps-friendly with active black hole (bounded <=160 streams, pooled FX)', fpsRes.fired && fpsRes.frames.fps >= 40 && fpsRes.active === 1 && fpsRes.streams >= 80 && fpsRes.streams <= 160 && fpsRes.zapActive <= fpsRes.zapPool, JSON.stringify(fpsRes.frames) + ` streams=${fpsRes.streams} zap=${fpsRes.zapActive}/${fpsRes.zapPool}`);

  // ---- screenshots: marker telegraph, giant black hole, lancet burst --------
  const shots = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 380));
    const st = g.launcher.states.gravity;
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    T.prep(g, 0, 66, 0, 0.1, 42);
    const fired = g.tryFire();
    const target = bp.state().gravityTarget;
    // Step well outside the pull radius while keeping the camera aimed at the
    // singularity so the long capture is not interrupted by a self-kill.
    const safeZ = Math.max(-60, Math.min(66, target.z - 26));
    T.prep(g, 0, safeZ, target.x, target.y - 1, target.z);
    return { fired, target };
  });
  await page.waitForTimeout(170);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_marker.png') });
  await page.waitForTimeout(1250);
  await page.screenshot({ path: path.join(SHOT_DIR, 'gravity_blackhole.png') });
  const shotInfo = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const v = g.gravity.vortices[0];
    return { active: bp.state().activeVortices, centerY: bpsafe(bp), pos: v ? [v.pos.x, v.pos.y, v.pos.z] : null };
    function bpsafe(x) { return x.state().vortexCenterY; }
  });
  check('GRV-2: screenshot states captured (marker + giant black hole)', shots.fired && shotInfo.active === 1 && shotInfo.centerY > 16, JSON.stringify(shotInfo));

  // Lancet burst screenshot on a fresh run
  await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    g.gravity.clear();
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 380));
    T.clear(g);
    T.disableProps(g);
    T.prep(g, 0, 62, 0, 1.62, 52);
    const a = T.spawn(g, 'brute', 0, null, 52, 5000);
    const b = T.spawn(g, 'brute', 2.0, null, 51.2, 5000);
    a.stunT = 300;
    b.stunT = 300;
    T.aim(g, a.pos.x, a.pos.y, a.pos.z);
    const st = g.launcher.states.railgun;
    st.ammo = 5;
    st.cooldown = 0;
    st.reloading = false;
    g.tryFire();
  });
  await page.waitForTimeout(520);
  await page.screenshot({ path: path.join(SHOT_DIR, 'lancet_burst.png') });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, 'lancet_afterglow.png') });

  check('zero console/page errors', errs.length === 0, errs.slice(0, 4).join(' | '));
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
