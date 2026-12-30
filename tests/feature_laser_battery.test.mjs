// Laser battery + OVERDRIVE lane feature test.
// Verifies ARC-7 battery reserve/HUD (no bullet pips), charge -> overload ->
// OVERDRIVE window with periodic chain arcs, block surge, resets, FPS/layout.
// Run after `npm run build`:  node tests/feature_laser_battery.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = process.env.LASER_SHOT_DIR || '/tmp/bp_laser_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });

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
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g.enemies._ensureLiveSectionPressure = () => {};
  g.enemies.spawnTimer = 99999;
  window.__T = {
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
    freezeAI(g) {
      if (!window.__origMoveGround) {
        window.__origMoveGround = g.enemies._moveGround;
        g.enemies._moveGround = function (e) {
          e.vel.x = 0;
          e.vel.z = 0;
        };
      }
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
    prep(g, x, z, aimX, aimY, aimZ) {
      bp.setPlayer(x, z, 0, 0);
      this.aim(g, aimX, aimY, aimZ);
    },
    disableProps(g) {
      for (const b of g.world.barrels) b.dead = true;
      for (const c of g.world.cars.list) c.alive = false;
    },
  };
  g.hurtPlayer = () => false;
  window.__T.freezeAI(g);
  window.__T.disableProps(g);
  window.__hold = {
    timer: 0,
    t0: 0,
    enemy: null,
    start(g, T, enemy) {
      this.stop();
      this.t0 = performance.now();
      this.enemy = enemy;
      this.timer = setInterval(() => {
        const target = this.enemy;
        if (!target) return;
        T.aim(g, target.pos.x, target.pos.y, target.pos.z);
        g.tryFire();
      }, 8);
    },
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = 0;
    },
  };
});

// ==========================================================================
// 1. Config + battery reserve + lifetime
// ==========================================================================
const cfg = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  T.prep(g, 0, 62, 0, 40, 20);
  bp.selectWeapon('laser');
  const st = g.launcher.states.laser;
  const def = st.def;
  st.ammo = def.magSize;
  st.cooldown = 0;
  st.reloading = false;
  g.launcher.switchT = 0;
  g._resetArcState(true);
  let shots = 0;
  let tries = 0;
  while (st.ammo > 0 && shots < 1000 && tries < 1200) {
    tries++;
    st.cooldown = 0;
    if (g.tryFire()) shots++;
  }
  const emptied = { shots, ammo: st.ammo, reloading: g.launcher.reloading, reloadTime: def.reloadTime };
  st.reloading = false;
  st.ammo = def.magSize;
  st.cooldown = 0;
  g._resetArcState(true);
  T.prep(g, 0, 62, 0, 1.62, 52);
  return {
    def: {
      display: def.display,
      magSize: def.magSize,
      cooldown: def.cooldown,
      reloadTime: def.reloadTime,
      arcChargeTime: def.arcChargeTime,
      arcGapTolerance: def.arcGapTolerance,
      arcDamageRamp: def.arcDamageRamp,
      arcOverdriveDuration: def.arcOverdriveDuration,
      arcOverdriveDamageMult: def.arcOverdriveDamageMult,
      arcOverdriveChainInterval: def.arcOverdriveChainInterval,
    },
    emptied,
  };
});
const continuousSec = cfg.def.magSize * cfg.def.cooldown;
check(
  'battery: ARC-7 config uses battery display, large reserve and ~2.1s recharge',
  cfg.def.display === 'battery' && cfg.def.magSize >= 200 && cfg.def.magSize <= 240 &&
    cfg.def.reloadTime >= 2.0 && cfg.def.reloadTime <= 2.2 &&
    cfg.def.arcChargeTime >= 0.85 && cfg.def.arcChargeTime <= 0.95 &&
    cfg.def.arcGapTolerance >= 0.22 && cfg.def.arcGapTolerance <= 0.28 &&
    cfg.def.arcDamageRamp >= 2.4 && cfg.def.arcDamageRamp <= 2.6 &&
    cfg.def.arcOverdriveDuration >= 3.8 && cfg.def.arcOverdriveDuration <= 4.2 &&
    cfg.def.arcOverdriveDamageMult >= 2.0 && cfg.def.arcOverdriveDamageMult <= 2.4 &&
    cfg.def.arcOverdriveChainInterval >= 0.35 && cfg.def.arcOverdriveChainInterval <= 0.45,
  JSON.stringify(cfg.def),
);
check(
  'battery: continuous fire from full lasts 10-14s and auto-starts cooling',
  continuousSec >= 10 && continuousSec <= 14 && cfg.emptied.shots === cfg.def.magSize && cfg.emptied.ammo === 0 && cfg.emptied.reloading === true,
  `shots=${cfg.emptied.shots} sec=${continuousSec.toFixed(2)} reloading=${cfg.emptied.reloading}`,
);

// ==========================================================================
// 2. Battery HUD (no bullet pips/count), live drain, cooling, empty, refill
// ==========================================================================
const hudLive = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  T.prep(g, 0, 62, 0, 40, 20);
  bp.selectWeapon('laser');
  const st = g.launcher.states.laser;
  st.ammo = st.def.magSize;
  st.cooldown = 0;
  st.reloading = false;
  g.launcher.switchT = 0;
  g._resetArcState(true);
  await new Promise((r) => setTimeout(r, 80));
  const panel = document.getElementById('weapon-panel');
  const countEl = document.getElementById('ammo-count');
  const pipsEl = document.getElementById('ammo-pips');
  const brow = document.getElementById('battery-row');
  const read = () => ({
    batteryHidden: brow.hidden,
    pct: document.getElementById('battery-pct').textContent,
    fill: document.getElementById('battery-fill').style.width,
    aria: document.getElementById('battery-bar').getAttribute('aria-valuenow'),
    status: document.getElementById('ammo-status').textContent,
    cooling: brow.classList.contains('cooling'),
    empty: brow.classList.contains('empty'),
    overdrive: brow.classList.contains('overdrive'),
  });
  const before = read();
  const layout = {
    panelBattery: panel.classList.contains('battery'),
    countDisplay: getComputedStyle(countEl.parentElement).display,
    pipsDisplay: getComputedStyle(pipsEl).display,
    pipChildren: pipsEl.children.length,
    label: (document.querySelector('#battery-row .battery-label') || {}).textContent || '',
    weaponName: document.getElementById('weapon-name').textContent,
  };
  // live drain at the natural 0.055s cadence (~420ms)
  const t0 = performance.now();
  let fired = 0;
  while (performance.now() - t0 < 420) {
    T.aim(g, 0, 40, 20);
    if (g.tryFire()) fired++;
    await new Promise((r) => setTimeout(r, 8));
  }
  const afterDrain = read();
  const ammoAfterDrain = st.ammo;
  // force battery to empty -> auto cooling
  st.cooldown = 0;
  st.ammo = 1;
  g.tryFire();
  await new Promise((r) => setTimeout(r, 120));
  const cooling = { ...read(), reloading: g.launcher.reloading, ammo: st.ammo, progress: g.launcher.reloadProgress };
  let waited = 0;
  while (waited < 2800 && g.launcher.reloading) {
    await new Promise((r) => setTimeout(r, 50));
    waited += 50;
  }
  const refilled = { ...read(), reloading: g.launcher.reloading, ammo: st.ammo, max: st.def.magSize };
  // empty state (no reload running)
  st.reloading = false;
  st.ammo = 0;
  await new Promise((r) => setTimeout(r, 80));
  const empty = read();
  st.ammo = st.def.magSize;
  st.cooldown = 0;
  await new Promise((r) => setTimeout(r, 60));
  return { before, layout, fired, afterDrain, ammoAfterDrain, cooling, refilled, waited, empty };
});
check(
  'battery HUD: shows BATTERY %/bar and hides bullet count/pips for laser',
  hudLive.before.batteryHidden === false && /^\d+%$/.test(hudLive.before.pct) && hudLive.before.pct === '100%' &&
    parseFloat(hudLive.before.fill) === 100 && hudLive.before.aria === '100' &&
    hudLive.layout.panelBattery === true && hudLive.layout.countDisplay === 'none' &&
    hudLive.layout.pipsDisplay === 'none' && hudLive.layout.pipChildren === 0 &&
    hudLive.layout.label === 'BATTERY' && /ARC-7/.test(hudLive.layout.weaponName),
  JSON.stringify({ before: hudLive.before, layout: hudLive.layout }),
);
check(
  'battery HUD: live beam drain lowers % while firing continuously',
  hudLive.fired >= 4 && hudLive.ammoAfterDrain < 216 && parseInt(hudLive.afterDrain.pct, 10) < 100 && parseInt(hudLive.afterDrain.pct, 10) >= 88,
  `fired=${hudLive.fired} pct=${hudLive.before.pct}->${hudLive.afterDrain.pct} fill=${hudLive.afterDrain.fill}`,
);
check(
  'battery HUD: empty battery enters COOLING with recharge bar then refills to 100%',
  hudLive.cooling.reloading === true && hudLive.cooling.cooling === true && /^COOLING \d+%$/.test(hudLive.cooling.status) &&
    hudLive.cooling.pct !== '100%' && hudLive.refilled.reloading === false && hudLive.refilled.ammo === hudLive.refilled.max &&
    hudLive.refilled.pct === '100%' && hudLive.refilled.cooling === false && hudLive.refilled.status === 'READY' &&
    hudLive.waited >= 1800 && hudLive.waited <= 2800,
  JSON.stringify({ cooling: hudLive.cooling, refilled: hudLive.refilled, waited: hudLive.waited }),
);
check(
  'battery HUD: EMPTY state for a dead battery outside reload',
  hudLive.empty.empty === true && hudLive.empty.pct === '0%' && hudLive.empty.status === 'EMPTY',
  JSON.stringify(hudLive.empty),
);
await page.screenshot({ path: path.join(SHOT_DIR, '01_laser_battery_hud.png') });

// ==========================================================================
// 3. Block full charge: block surge, clean reset, no stuck OVERLOAD/overdrive
// ==========================================================================
const blockOverload = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  T.disableProps(g);
  const st = g.launcher.states.laser;
  const blocks = [...g.world.blocks.values()].filter(
    (b) => b && b.pos && b.pos.z > 18 && b.pos.z < 62 && Math.abs(b.pos.x) < 45 && b.pos.y > 0.5 && b.pos.y < 5,
  );
  let target = null;
  let targetFrom = null;
  const dirs = [[0, 7], [0, -7], [7, 0], [-7, 0], [0, 9], [0, -9], [9, 0], [-9, 0]];
  outer: for (const b of blocks) {
    for (const [ox, oz] of dirs) {
      const px = b.pos.x + ox;
      const pz = b.pos.z + oz;
      if (Math.abs(px) > 60 || pz > 66 || pz < -660) continue;
      const gy = g.world.groundHeightAt(px, pz);
      if (Math.abs(gy) > 0.1) continue;
      bp.setPlayer(px, pz, 0, 0);
      T.aim(g, b.pos.x, b.pos.y, b.pos.z);
      g.camera.updateMatrixWorld(true);
      const origin = g.camera.position.clone();
      const dir = g.camera.getWorldDirection(origin.clone());
      const hit = g._castHitscan(origin, dir, 115);
      if (hit.type === 'block' && hit.block && hit.block.key === b.key) {
        target = b;
        targetFrom = [px, pz];
        break outer;
      }
    }
  }
  T.prep(g, 0, 62, 0, 1.62, 52);
  if (!target) return { ok: false, tried: blocks.length };
  bp.setPlayer(targetFrom[0], targetFrom[1], 0, 0);
  T.aim(g, target.pos.x, target.pos.y, target.pos.z);
  g.camera.updateMatrixWorld(true);
  target.hp = 100000;
  target.maxHp = 100000;
  st.ammo = 80;
  st.cooldown = 0;
  st.reloading = false;
  g.launcher.switchT = 0;
  g._resetArcState(true);
  g.arcCharge = 1;
  g.arcBeamHeld = true;
  g.arcHitGap = 0;
  g.arcOverloadCooldown = 0;
  await new Promise((r) => setTimeout(r, 40));
  const row = document.getElementById('arc-charge');
  const brow = document.getElementById('battery-row');
  const before = { full: row.classList.contains('full'), pct: document.getElementById('arc-charge-pct').textContent, overdrive: row.classList.contains('overdrive') };
  const countBefore = bp.state().laserOverloadCount;
  const fired = g.tryFire();
  const s = bp.state();
  await new Promise((r) => setTimeout(r, 60));
  const after = {
    dmg: (100000 - target.hp) / g._damageScale(),
    charge: s.laserCharge,
    cooldown: s.laserOverloadCooldown,
    countDelta: s.laserOverloadCount - countBefore,
    overdrive: s.laserOverdrive,
    overdriveCount: s.laserOverdriveCount,
    hudFull: row.classList.contains('full'),
    hudPct: document.getElementById('arc-charge-pct').textContent,
    hudOverdrive: row.classList.contains('overdrive'),
    hudBatteryOverdrive: brow.classList.contains('overdrive'),
    label: (document.querySelector('#arc-charge .arc-label') || {}).textContent || '',
  };
  g._resetArcState(true);
  st.ammo = st.def.magSize;
  st.cooldown = 0;
  st.reloading = false;
  T.prep(g, 0, 62, 0, 1.62, 52);
  return { ok: true, fired, before, ...after };
});
check(
  'block surge: full charge on a block discharges ~165, resets cleanly, never enters/sticks OVERDRIVE',
  blockOverload.ok && blockOverload.fired && blockOverload.before.full && blockOverload.dmg >= 155 && blockOverload.dmg <= 220 &&
    blockOverload.charge === 0 && blockOverload.cooldown > 0.45 && blockOverload.cooldown <= 0.8 &&
    blockOverload.countDelta === 1 && blockOverload.overdrive === false && blockOverload.overdriveCount === 0 &&
    blockOverload.hudFull === false && blockOverload.hudOverdrive === false && blockOverload.hudBatteryOverdrive === false &&
    blockOverload.label === 'ARC CHARGE',
  JSON.stringify(blockOverload),
);

// ==========================================================================
// 4. Damage ramp 1x -> 2.5x with charge
// ==========================================================================
const ramp = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  const e = T.spawn(g, 'brute', 0, 1.62, 52, 5000);
  T.aim(g, e.pos.x, e.pos.y, e.pos.z);
  const st = g.launcher.states.laser;
  g.launcher.switchT = 0;
  const fireAt = (charge) => {
    st.cooldown = 0;
    st.reloading = false;
    st.ammo = 50;
    g.arcOverloadCooldown = 999;
    g.arcOverdrive = false;
    g.arcOverdriveT = 0;
    g.arcCharge = charge;
    g.arcBeamHeld = false;
    g.arcHitGap = 0;
    T.aim(g, e.pos.x, e.pos.y, e.pos.z);
    const before = e.hp;
    const fired = g.tryFire();
    return { fired, dmg: before - e.hp };
  };
  const low = fireAt(0);
  const mid = fireAt(0.5);
  const high = fireAt(1);
  g.arcOverloadCooldown = 0;
  g._resetArcState(true);
  st.ammo = st.def.magSize;
  st.cooldown = 0;
  T.clear(g);
  return { low, mid, high, scale: g._damageScale() };
});
check(
  'charge ramp: beam damage ramps 1x -> ~2.5x at full charge',
  ramp.low.dmg >= 11.5 * ramp.scale && ramp.low.dmg <= 12.5 * ramp.scale &&
    ramp.mid.dmg > ramp.low.dmg * 1.5 && ramp.high.dmg >= ramp.low.dmg * 2.3 && ramp.high.dmg <= ramp.low.dmg * 2.7,
  `low=${ramp.low.dmg.toFixed(1)} mid=${ramp.mid.dmg.toFixed(1)} high=${ramp.high.dmg.toFixed(1)}`,
);

// ==========================================================================
// 5. Charge -> ARC OVERLOAD -> OVERDRIVE window, chains, HUD, lockout
// ==========================================================================
const odSetup = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  const primary = T.spawn(g, 'brute', 0, 1.62, 52, 9000);
  const chains = [
    T.spawn(g, 'brute', 3.0, 1.62, 52.0, 9000),
    T.spawn(g, 'brute', -3.0, 1.62, 51.0, 9000),
    T.spawn(g, 'brute', 2.8, 1.62, 48.0, 9000),
    T.spawn(g, 'brute', -2.8, 1.62, 49.0, 9000),
  ].filter(Boolean);
  T.prep(g, 0, 62, primary.pos.x, primary.pos.y, primary.pos.z);
  bp.selectWeapon('laser');
  const st = g.launcher.states.laser;
  st.ammo = st.def.magSize;
  st.cooldown = 0;
  st.reloading = false;
  g.launcher.switchT = 0;
  g._resetArcState(true);
  window.__hold.start(g, T, primary);
  return { spawned: 1 + chains.length, max: st.def.magSize };
});
await page.waitForTimeout(430);
const chargingHud = await page.evaluate(() => {
  const s = window.__BREAKPOINT__.state();
  return {
    charge: s.laserCharge,
    battery: s.laserBattery,
    pct: document.getElementById('battery-pct').textContent,
    arcPct: document.getElementById('arc-charge-pct').textContent,
    arcWidth: document.getElementById('arc-charge-fill').style.width,
    arcHidden: document.getElementById('arc-charge').hidden,
    beam: s.beamVisible,
  };
});
await page.screenshot({ path: path.join(SHOT_DIR, '01_laser_charging_hud.png') });
await page.waitForFunction(() => window.__BREAKPOINT__.state().laserOverdrive === true, null, { timeout: 2600 });
const trigger = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const s = bp.state();
  return {
    now: performance.now(),
    t0: window.__hold.t0,
    charge: s.laserCharge,
    battery: s.laserBattery,
    batteryPct: s.laserBatteryPct,
    overloadCount: s.laserOverloadCount,
    overdrive: s.laserOverdrive,
    overdriveT: s.laserOverdriveT,
    overdriveCount: s.laserOverdriveCount,
    ammo: s.ammo,
  };
});
await page.waitForTimeout(260);
const overdriveHud = await page.evaluate(() => {
  const brow = document.getElementById('battery-row');
  const row = document.getElementById('arc-charge');
  const fill = document.getElementById('arc-charge-fill');
  return {
    batteryOverdrive: brow.classList.contains('overdrive'),
    batteryPct: document.getElementById('battery-pct').textContent,
    batteryFill: document.getElementById('battery-fill').style.width,
    arcHidden: row.hidden,
    arcOverdrive: row.classList.contains('overdrive'),
    arcFull: row.classList.contains('full'),
    arcLabel: (document.querySelector('#arc-charge .arc-label') || {}).textContent || '',
    arcPct: document.getElementById('arc-charge-pct').textContent,
    arcWidth: fill.style.width,
    arcAria: document.getElementById('arc-charge-bar').getAttribute('aria-valuenow'),
    status: document.getElementById('ammo-status').textContent,
    overdriveT: window.__BREAKPOINT__.state().laserOverdriveT,
    beam: window.__BREAKPOINT__.state().beamVisible,
  };
});
await page.screenshot({ path: path.join(SHOT_DIR, '02_laser_overdrive.png') });
const odEnd = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  const tWait = performance.now();
  while (performance.now() - tWait < 5200 && bp.state().laserOverdrive) {
    await new Promise((r) => setTimeout(r, 40));
  }
  const endNow = performance.now();
  const sEnd = bp.state();
  const row = document.getElementById('arc-charge');
  const brow = document.getElementById('battery-row');
  const end = {
    overdrive: sEnd.laserOverdrive,
    overdriveT: sEnd.laserOverdriveT,
    charge: sEnd.laserCharge,
    cooldown: sEnd.laserOverloadCooldown,
    chains: sEnd.laserOverdriveChains,
    overdriveCount: sEnd.laserOverdriveCount,
    battery: sEnd.laserBattery,
    batteryPct: sEnd.laserBatteryPct,
    ammo: sEnd.ammo,
    hudArcOverdrive: row.classList.contains('overdrive'),
    hudArcFull: row.classList.contains('full'),
    hudArcPct: document.getElementById('arc-charge-pct').textContent,
    hudArcLabel: (document.querySelector('#arc-charge .arc-label') || {}).textContent || '',
    hudBatteryOverdrive: brow.classList.contains('overdrive'),
    hudStatus: document.getElementById('ammo-status').textContent,
    enemiesAlive: sEnd.enemiesAlive,
  };
  // Recharge lockout: 250ms after end the charge must still be locked at 0.
  await new Promise((r) => setTimeout(r, 250));
  const mid = { charge: bp.state().laserCharge, cooldown: bp.state().laserOverloadCooldown, overdrive: bp.state().laserOverdrive };
  // Then, still firing, charge should resume once the lockout expires.
  let rearmed = 0;
  const tR = performance.now();
  while (performance.now() - tR < 1400) {
    const c = bp.state().laserCharge;
    if (c > 0.05) {
      rearmed = c;
      break;
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  window.__hold.stop();
  return { end, mid, rearmed };
});
check(
  'overdrive: charge fills ~0.9s (HUD bar/beam active) before overload trigger',
  chargingHud.beam === true && chargingHud.arcHidden === false && chargingHud.charge > 0.25 && chargingHud.charge < 0.75 &&
    parseFloat(chargingHud.arcWidth) > 20 && chargingHud.pct !== '100%' && chargingHud.battery < 1,
  JSON.stringify(chargingHud),
);
check(
  'overdrive: overload triggers within ~1-1.5s while battery still has substantial charge',
  trigger.overdrive === true && trigger.charge === 1 && trigger.overloadCount === 1 && trigger.overdriveCount === 1 &&
    trigger.battery >= 0.78 && trigger.overdriveT > 3.5 && trigger.now - trigger.t0 >= 700 && trigger.now - trigger.t0 <= 1800,
  `elapsed=${(trigger.now - trigger.t0).toFixed(0)}ms battery=${trigger.battery} batteryPct=${trigger.batteryPct} odT=${trigger.overdriveT}`,
);
check(
  'overdrive HUD: OVERDRIVE countdown/bar + battery overdrive state, beam still firing',
  overdriveHud.beam === true && overdriveHud.batteryOverdrive === true && overdriveHud.arcHidden === false &&
    overdriveHud.arcOverdrive === true && overdriveHud.arcFull === false && overdriveHud.arcLabel === 'OVERDRIVE' &&
    /^OVERDRIVE \d\.\ds$/.test(overdriveHud.arcPct) && parseFloat(overdriveHud.arcWidth) > 40 && parseFloat(overdriveHud.arcWidth) <= 100 &&
    /OVERDRIVE/.test(overdriveHud.status) && /^\d+%$/.test(overdriveHud.batteryPct),
  JSON.stringify(overdriveHud),
);
check(
  'overdrive: ends after ~4.0s (3.5-4.5s), resets charge, starts ~0.7s recharge lockout and clears HUD',
  odEnd.end.overdrive === false && odEnd.end.overdriveT === 0 && odEnd.end.charge === 0 &&
    odEnd.end.cooldown > 0.4 && odEnd.end.cooldown <= 0.8 &&
    odEnd.end.hudArcOverdrive === false && odEnd.end.hudArcFull === false && odEnd.end.hudArcLabel === 'ARC CHARGE' &&
    odEnd.end.hudArcPct === '0%' && odEnd.end.hudBatteryOverdrive === false &&
    odEnd.end.overdriveCount === 1,
  JSON.stringify(odEnd.end),
);
check(
  'overdrive: periodic chain lightning hits multiple times during the window',
  odEnd.end.chains >= 5 && odEnd.end.enemiesAlive >= 1,
  `chainEvents=${odEnd.end.chains}`,
);
check(
  'overdrive: battery keeps draining during window (still >0 at end)',
  odEnd.end.battery < trigger.battery && odEnd.end.battery > 0.15,
  `battery ${trigger.battery} -> ${odEnd.end.battery}`,
);
check(
  'overdrive: charge stays locked ~0.7s after window, then re-arms while beam stays on target',
  odEnd.mid.charge === 0 && odEnd.mid.overdrive === false && odEnd.mid.cooldown > 0.2 && odEnd.rearmed > 0.05,
  JSON.stringify({ mid: odEnd.mid, rearmed: odEnd.rearmed }),
);

// ==========================================================================
// 6. Reset paths: switch (weapon + support) and death clear overdrive state
// ==========================================================================
const resets = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  T.prep(g, 0, 62, 0, 1.62, 52);
  bp.selectWeapon('laser');
  const st = g.launcher.states.laser;
  st.ammo = st.def.magSize;
  st.reloading = false;
  st.cooldown = 0;
  const arm = () => {
    g._resetArcState(false);
    g.arcOverdrive = true;
    g.arcOverdriveT = 2.5;
    g.arcOverdriveChainT = 0.2;
    g.arcCharge = 1;
    g.arcBeamHeld = true;
    g.laserOverloadCount = 2;
    g.laserOverdriveCount = 2;
    g.arcOverdriveChains = 3;
    g.hud.update(g);
  };
  arm();
  await new Promise((r) => setTimeout(r, 40));
  const armedHud = {
    arcOverdrive: document.getElementById('arc-charge').classList.contains('overdrive'),
    batteryOverdrive: document.getElementById('battery-row').classList.contains('overdrive'),
  };
  bp.selectWeapon('rocket');
  await new Promise((r) => setTimeout(r, 40));
  const afterSwitch = {
    overdrive: bp.state().laserOverdrive,
    overdriveT: bp.state().laserOverdriveT,
    charge: bp.state().laserCharge,
    overloadCount: bp.state().laserOverloadCount,
    overdriveCount: bp.state().laserOverdriveCount,
    chains: bp.state().laserOverdriveChains,
    arcHidden: document.getElementById('arc-charge').hidden,
    batteryHidden: document.getElementById('battery-row').hidden,
    panelBattery: document.getElementById('weapon-panel').classList.contains('battery'),
  };
  bp.selectWeapon('laser');
  await new Promise((r) => setTimeout(r, 40));
  arm();
  bp.giveSupport('turret', 1);
  bp.selectSupport('turret');
  await new Promise((r) => setTimeout(r, 40));
  const afterSupport = {
    overdrive: bp.state().laserOverdrive,
    charge: bp.state().laserCharge,
    arcHidden: document.getElementById('arc-charge').hidden,
    batteryHidden: document.getElementById('battery-row').hidden,
    panelBattery: document.getElementById('weapon-panel').classList.contains('battery'),
    supportSelected: bp.state().selectedSupport,
  };
  bp.selectWeapon('laser');
  await new Promise((r) => setTimeout(r, 40));
  arm();
  g.beginDeath('TEST');
  const afterDeath = {
    overdrive: bp.state().laserOverdrive,
    overdriveT: bp.state().laserOverdriveT,
    charge: bp.state().laserCharge,
    overloadCount: bp.state().laserOverloadCount,
    overdriveCount: bp.state().laserOverdriveCount,
    beam: bp.state().beamVisible,
  };
  return { armedHud, afterSwitch, afterSupport, afterDeath };
});
check(
  'resets: armed overdrive shows HUD then weapon switch clears state + hides battery/arc rows',
  resets.armedHud.arcOverdrive === true && resets.armedHud.batteryOverdrive === true &&
    resets.afterSwitch.overdrive === false && resets.afterSwitch.overdriveT === 0 && resets.afterSwitch.charge === 0 &&
    resets.afterSwitch.overloadCount === 0 && resets.afterSwitch.overdriveCount === 0 && resets.afterSwitch.chains === 0 &&
    resets.afterSwitch.arcHidden === true && resets.afterSwitch.batteryHidden === true && resets.afterSwitch.panelBattery === false,
  JSON.stringify(resets),
);
check(
  'resets: support switch clears overdrive and hides battery/arc rows',
  resets.afterSupport.overdrive === false && resets.afterSupport.charge === 0 &&
    resets.afterSupport.arcHidden === true && resets.afterSupport.batteryHidden === true &&
    resets.afterSupport.panelBattery === false && resets.afterSupport.supportSelected === 'turret',
  JSON.stringify(resets.afterSupport),
);
check(
  'resets: death clears overdrive/counts/charge and hides beam',
  resets.afterDeath.overdrive === false && resets.afterDeath.overdriveT === 0 && resets.afterDeath.charge === 0 &&
    resets.afterDeath.overloadCount === 0 && resets.afterDeath.overdriveCount === 0 && resets.afterDeath.beam === false,
  JSON.stringify(resets.afterDeath),
);

// Restart to clear death and re-install lab helpers.
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(380);
await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g.enemies._ensureLiveSectionPressure = () => {};
  g.enemies.spawnTimer = 99999;
  g.hurtPlayer = () => false;
  window.__T.clear(g);
  window.__T.freezeAI(g);
  window.__T.disableProps(g);
});

// ==========================================================================
// 7. FPS + layout fit at 1280x800 and 1440x900
// ==========================================================================
const perfLayout = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const T = window.__T;
  T.clear(g);
  T.prep(g, 0, 62, 0, 1.62, 52);
  bp.selectWeapon('laser');
  const st = g.launcher.states.laser;
  st.ammo = st.def.magSize;
  st.reloading = false;
  st.cooldown = 0;
  g.launcher.switchT = 0;
  g.arcCharge = 0.5;
  g.arcBeamHeld = true;
  g.arcHitGap = 0;
  const target = T.spawn(g, 'brute', 0, 1.62, 52, 9000);
  T.aim(g, target.pos.x, target.pos.y, target.pos.z);
  window.__hold.start(g, T, target);
  await new Promise((r) => setTimeout(r, 80));
  const rects = () => {
    const ids = ['weapon-panel', 'battery-row', 'arc-charge'];
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      out[id] = { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), h: +r.height.toFixed(1) };
    }
    return { ...out, vw: window.innerWidth, vh: window.innerHeight };
  };
  const at1280 = rects();
  const fps = await new Promise((resolve) => {
    const dts = [];
    let last = performance.now();
    const t0 = last;
    const tick = (now) => {
      dts.push(now - last);
      last = now;
      if (now - t0 >= 700) {
        const sorted = [...dts].sort((a, b) => a - b);
        resolve({
          frames: dts.length,
          ms: +(now - t0).toFixed(0),
          fps: +(dts.length / ((now - t0) / 1000)).toFixed(1),
          p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1),
        });
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
  window.__hold.stop();
  return { at1280, fps };
});
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(120);
const at1440 = await page.evaluate(() => {
  const out = {};
  for (const id of ['weapon-panel', 'battery-row', 'arc-charge']) {
    const r = document.getElementById(id).getBoundingClientRect();
    out[id] = { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), h: +r.height.toFixed(1) };
  }
  out.vw = window.innerWidth;
  out.vh = window.innerHeight;
  return out;
});
await page.setViewportSize({ width: 1280, height: 800 });
const fits = (r) => {
  const p = r['weapon-panel'];
  const b = r['battery-row'];
  const a = r['arc-charge'];
  return p.left >= 0 && p.right <= r.vw && p.bottom <= r.vh && p.top >= 0 && p.h <= 200 &&
    b.h > 0 && a.h > 0 && b.bottom <= a.top + 1 && a.bottom <= p.bottom + 1;
};
check(
  'HUD layout: weapon/battery/arc rows fit inside 1280x800 and 1440x900 without overlap',
  fits(perfLayout.at1280) && fits(at1440),
  JSON.stringify({ at1280: perfLayout.at1280, at1440 }),
);
check(
  'perf: laser HUD/beam stays playable (~45+ fps) with zero page errors',
  perfLayout.fps.fps >= 45 && errs.length === 0,
  `fps=${perfLayout.fps.fps} p95=${perfLayout.fps.p95Ms}ms errors=${errs.length}`,
);

console.log(`\n${passed} passed, ${failed} failed`);
if (errs.length) {
  console.log('PAGE/CONSOLE ERRORS:');
  for (const e of errs) console.log('  ' + e);
}
console.log(`screenshots: ${SHOT_DIR}`);
await browser.close();
process.exit(failed > 0 || errs.length > 0 ? 1 : 0);
