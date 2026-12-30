// Lane 3 feature test: ARC-7 OVERLOAD LANCE rework + M-99 LANCET railgun +
// GRV-2 SINGULARITY gravity launcher.
// Run after `npm run build`:  node tests/feature_weapons.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const CHUNK_LEN = 139.2;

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

// Disable authored ambient waves for deterministic weapon lab tests and install helpers.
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
    origHurt: g.hurtPlayer,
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
    restoreAI(g) {
      if (window.__origMoveGround) {
        g.enemies._moveGround = window.__origMoveGround;
        window.__origMoveGround = null;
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
  window.__T.disableProps(g);
});

// ==========================================================================
// ARC-7 OVERLOAD LANCE
// ==========================================================================
{
  const setup = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.freezeAI(g);
    T.prep(g, 0, 62, 0, 1.62, 52);
    bp.selectWeapon('laser');
    const st = g.launcher.states.laser;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    st.reloading = false;
    return { weapon: g.launcher.current, def: { ...st.def } };
  });
  check('ARC-7: laser selectable and charge state reset on switch', setup.weapon === 'laser', `weapon=${setup.weapon}`);
  check(
    'ARC-7: config has charge time/ramp/overload/chain/overdrive tuning',
    setup.def.arcChargeTime >= 0.85 && setup.def.arcChargeTime <= 0.95 &&
      setup.def.arcDamageRamp >= 2.4 && setup.def.arcDamageRamp <= 2.6 &&
      setup.def.arcGapTolerance >= 0.22 && setup.def.arcGapTolerance <= 0.28 &&
      setup.def.arcOverloadDamage >= 140 && setup.def.arcOverloadDamage <= 180 &&
      setup.def.arcChainDamage >= 65 && setup.def.arcChainDamage <= 85 &&
      setup.def.arcChainMaxTargets === 4 &&
      setup.def.arcOverdriveDuration >= 3.8 && setup.def.arcOverdriveDuration <= 4.2 &&
      setup.def.arcOverdriveDamageMult >= 2.0 && setup.def.arcOverdriveDamageMult <= 2.4 &&
      setup.def.arcOverdriveChainInterval >= 0.35 && setup.def.arcOverdriveChainInterval <= 0.45,
    JSON.stringify({ ct: setup.def.arcChargeTime, ramp: setup.def.arcDamageRamp, burst: setup.def.arcOverloadDamage, chain: setup.def.arcChainDamage, od: setup.def.arcOverdriveDuration }),
  );
  await page.waitForTimeout(380);

  // ---- controlled damage ramp + beam visual intensification -----------------
  const ramp = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const e = T.spawn(g, 'brute', 0, 1.62, 52, 5000);
    T.aim(g, e.pos.x, e.pos.y, e.pos.z);
    const st = g.launcher.states.laser;
    const fireAt = (charge) => {
      st.cooldown = 0;
      st.reloading = false;
      st.ammo = st.def.magSize;
      g.arcOverloadCooldown = 999; // suppress overload while measuring raw ramp
      g.arcCharge = charge;
      g.arcBeamHeld = false;
      g.arcHitGap = 0;
      T.aim(g, e.pos.x, e.pos.y, e.pos.z);
      const before = e.hp;
      const fired = g.tryFire();
      const dmg = before - e.hp;
      return {
        fired,
        dmg,
        coreT: g.beamCore.scale.x,
        glowT: g.beamGlow.scale.x,
        glowHex: g.beamGlowMat.color.getHex(),
        coreHex: g.beamCoreMat.color.getHex(),
      };
    };
    const low = fireAt(0);
    const mid = fireAt(0.5);
    const high = fireAt(1);
    // restore cooldown/charge state
    g.arcOverloadCooldown = 0;
    g.arcCharge = 0;
    g.arcBeamHeld = false;
    g.arcHitGap = 0;
    return { low, mid, high, hpLeft: e.hp, scale: g._damageScale() };
  });
  check('ARC-7: base tick damage ~12 (x difficulty damage scale)', ramp.low.fired && ramp.low.dmg >= 11.5 * ramp.scale && ramp.low.dmg <= 12.5 * ramp.scale, `dmg=${ramp.low.dmg.toFixed(1)} scale=${ramp.scale}`);
  check(
    'ARC-7: damage ramps with charge (~2.6x at full)',
    ramp.mid.dmg > ramp.low.dmg * 1.4 && ramp.high.dmg > ramp.low.dmg * 2.2,
    `low=${ramp.low.dmg.toFixed(1)} mid=${ramp.mid.dmg.toFixed(1)} high=${ramp.high.dmg.toFixed(1)}`,
  );
  check(
    'ARC-7: beam visuals intensify with charge (thickness + cyan→gold)',
    ramp.high.coreT > ramp.low.coreT * 1.5 && ramp.high.glowT > ramp.low.glowT * 1.5 && ramp.high.glowHex !== ramp.low.glowHex,
    `core=${ramp.low.coreT.toFixed(3)}→${ramp.high.coreT.toFixed(3)} glow=${ramp.low.glowT.toFixed(3)}→${ramp.high.glowT.toFixed(3)} hex=${ramp.low.glowHex.toString(16)}→${ramp.high.glowHex.toString(16)}`,
  );
  await page.waitForTimeout(160);

  // ---- no-target fire never builds charge ------------------------------------
  const noTarget = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.prep(g, 0, 62, 0, 40, 20); // open sky
    const st = g.launcher.states.laser;
    g._resetArcState(true);
    st.ammo = 80;
    st.reloading = false;
    const t0 = performance.now();
    while (performance.now() - t0 < 320) {
      T.aim(g, 0, 40, 20);
      st.cooldown = 0;
      g.tryFire();
      await new Promise((r) => setTimeout(r, 16));
    }
    return { charge: bp.state().laserCharge, count: bp.state().laserOverloadCount };
  });
  check('ARC-7: charge does not build without a valid enemy/block hit', noTarget.charge === 0 && noTarget.count === 0, JSON.stringify(noTarget));

  // ---- continuous hit builds charge; partial loss resets after gap tolerance --
  const partial = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const e = T.spawn(g, 'brute', 0, 1.62, 52, 5000);
    const st = g.launcher.states.laser;
    g._resetArcState(true);
    st.ammo = 80;
    st.reloading = false;
    const t0 = performance.now();
    while (performance.now() - t0 < 420) {
      T.aim(g, e.pos.x, e.pos.y, e.pos.z);
      st.cooldown = 0;
      g.tryFire();
      await new Promise((r) => setTimeout(r, 16));
    }
    const midCharge = bp.state().laserCharge;
    const hudMid = {
      hidden: document.getElementById('arc-charge').hidden,
      pct: document.getElementById('arc-charge-pct').textContent,
      width: document.getElementById('arc-charge-fill').style.width,
      full: document.getElementById('arc-charge').classList.contains('full'),
    };
    const beamScales = { core: g.beamCore.scale.x, glow: g.beamGlow.scale.x, visible: g.beamCore.visible };
    // stop firing: beam hides, charge resets after the ~0.2s gap tolerance
    await new Promise((r) => setTimeout(r, 140));
    const beamAfterRelease = bp.state().beamVisible;
    await new Promise((r) => setTimeout(r, 160));
    const chargeAfterLoss = bp.state().laserCharge;
    return { midCharge, hudMid, beamScales, beamAfterRelease, chargeAfterLoss };
  });
  check('ARC-7: continuous hits build charge 0→1 over ~0.9s', partial.midCharge > 0.25 && partial.midCharge < 0.62, `charge@420ms=${partial.midCharge}`);
  check(
    'ARC-7: HUD ARC CHARGE row updates while laser equipped',
    partial.hudMid.hidden === false && /^\d+%$/.test(partial.hudMid.pct) && parseFloat(partial.hudMid.width) > 5 && partial.hudMid.full === false,
    JSON.stringify(partial.hudMid),
  );
  check('ARC-7: beam intensifies mid-charge', partial.beamScales.visible && partial.beamScales.core > 0.055 && partial.beamScales.glow > 0.22, JSON.stringify(partial.beamScales));
  check('ARC-7: beam hides on release', partial.beamAfterRelease === false, `visible=${partial.beamAfterRelease}`);
  check('ARC-7: charge resets to 0 after target loss / gap tolerance', partial.chargeAfterLoss === 0, `charge=${partial.chargeAfterLoss}`);

  // ---- HUD full / OVERLOAD readout -------------------------------------------
  const hudFull = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    g.arcCharge = 1;
    g.arcBeamHeld = true;
    g.arcHitGap = 0;
    g.arcOverloadCooldown = 0;
    await new Promise((r) => setTimeout(r, 60));
    const row = document.getElementById('arc-charge');
    const res = {
      hidden: row.hidden,
      full: row.classList.contains('full'),
      pct: document.getElementById('arc-charge-pct').textContent,
      width: document.getElementById('arc-charge-fill').style.width,
      aria: document.getElementById('arc-charge-bar').getAttribute('aria-valuenow'),
    };
    g._resetArcState(true);
    return res;
  });
  check(
    'ARC-7: HUD reads OVERLOAD and flashes at full charge',
    hudFull.hidden === false && hudFull.full === true && hudFull.pct === 'OVERLOAD' && hudFull.aria === '100',
    JSON.stringify(hudFull),
  );

  // ---- full charge on a block discharges as a block surge (HUD cannot stick) --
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
    st.switchT = 0;
    g._resetArcState(true);
    g.arcCharge = 1;
    g.arcBeamHeld = true;
    g.arcHitGap = 0;
    g.arcOverloadCooldown = 0;
    await new Promise((r) => setTimeout(r, 40));
    const row = document.getElementById('arc-charge');
    const hudBefore = { full: row.classList.contains('full'), pct: document.getElementById('arc-charge-pct').textContent };
    const countBefore = bp.state().laserOverloadCount;
    const fired = g.tryFire();
    const after = {
      dmg: 100000 - target.hp,
      charge: bp.state().laserCharge,
      cooldown: bp.state().laserOverloadCooldown,
      countDelta: bp.state().laserOverloadCount - countBefore,
      scale: g._damageScale(),
    };
    await new Promise((r) => setTimeout(r, 50));
    const hudAfter = { full: row.classList.contains('full'), pct: document.getElementById('arc-charge-pct').textContent };
    g._resetArcState(true);
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    st.reloading = false;
    T.prep(g, 0, 62, 0, 1.62, 52);
    return { ok: true, fired, hudBefore, hudAfter, ...after };
  });
  const boScale = blockOverload.scale || 1;
  check(
    'ARC-7: full charge on a block discharges a block surge and clears OVERLOAD HUD',
    blockOverload.ok && blockOverload.fired && blockOverload.hudBefore.full && blockOverload.hudBefore.pct === 'OVERLOAD' &&
      blockOverload.dmg >= 160 * boScale && blockOverload.dmg <= 215 * boScale &&
      blockOverload.charge === 0 && blockOverload.cooldown > 0.5 && blockOverload.countDelta === 1 &&
      !blockOverload.hudAfter.full && blockOverload.hudAfter.pct !== 'OVERLOAD',
    JSON.stringify(blockOverload),
  );

  // ---- natural charge → ARC OVERLOAD burst + chain lightning + stuns + cooldown
  const overload = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const primary = T.spawn(g, 'brute', 0, 1.62, 52, 5000);
    const chains = [
      T.spawn(g, 'brute', 3.0, 1.62, 52.0, 5000),
      T.spawn(g, 'brute', -3.0, 1.62, 51.0, 5000),
      T.spawn(g, 'brute', 2.8, 1.62, 48.0, 5000),
      T.spawn(g, 'brute', -2.8, 1.62, 49.0, 5000),
    ].filter(Boolean);
    const far = T.spawn(g, 'brute', 11.8, 1.62, 52, 5000);
    T.aim(g, primary.pos.x, primary.pos.y, primary.pos.z);
    const st = g.launcher.states.laser;
    st.ammo = 120;
    st.reloading = false;
    g._resetArcState(true);
    const beforePrimary = primary.hp;
    const beforeChains = chains.map((e) => e.hp);
    const beforeFar = far.hp;
    const t0 = performance.now();
    let seenCharge = 0;
    let sawOverload = false;
    while (performance.now() - t0 < 2300) {
      T.aim(g, primary.pos.x, primary.pos.y, primary.pos.z);
      st.cooldown = 0;
      g.tryFire();
      const s = bp.state();
      seenCharge = Math.max(seenCharge, s.laserCharge);
      if (s.laserOverloadCount > 0) {
        sawOverload = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 16));
    }
    const s = bp.state();
    const res = {
      sawOverload,
      seenCharge,
      elapsed: performance.now() - t0,
      count: s.laserOverloadCount,
      chargeAfter: s.laserCharge,
      cooldown: s.laserOverloadCooldown,
      overdrive: s.laserOverdrive,
      overdriveT: s.laserOverdriveT,
      overdriveCount: s.laserOverdriveCount,
      primaryDmg: beforePrimary - primary.hp,
      primaryStun: primary.stunT,
      chainDmg: chains.map((e, i) => beforeChains[i] - e.hp),
      chainStun: chains.map((e) => e.stunT),
      farDmg: beforeFar - far.hp,
      toast: (document.getElementById('toasts') || {}).textContent || '',
      scale: g._damageScale(),
    };
    return res;
  });
  const arcScale = overload.scale || 1;
  check('ARC-7: overload triggers after ~0.9s of continuous enemy hits', overload.sawOverload && overload.elapsed > 750 && overload.elapsed < 1500, `elapsed=${overload.elapsed.toFixed(0)}ms seenCharge=${overload.seenCharge}`);
  check('ARC-7: primary takes bonus burst (~165) + ~1.5s stun', overload.primaryDmg > 165 * arcScale * 0.95 && overload.primaryStun > 1.0, `dmg=${overload.primaryDmg.toFixed(1)} stun=${overload.primaryStun.toFixed(2)} scale=${arcScale}`);
  check(
    'ARC-7: chain lightning hits up to 4 nearby enemies (~75 each) + ~0.8s stun',
    overload.chainDmg.length === 4 &&
      overload.chainDmg.every((d) => d >= 75 * arcScale * 0.85 && d <= 75 * arcScale * 1.15) &&
      overload.chainStun.every((t) => t > 0.55),
    `dmg=${overload.chainDmg.map((d) => d.toFixed(0)).join(',')} stun=${overload.chainStun.map((t) => t.toFixed(2)).join(',')}`,
  );
  check('ARC-7: out-of-range enemy is not chained', overload.farDmg === 0, `farDmg=${overload.farDmg}`);
  check(
    'ARC-7: overload keeps full charge and enters OVERDRIVE window',
    overload.chargeAfter === 1 && overload.overdrive === true && overload.overdriveT > 3.0 && overload.overdriveT <= 4.0 && overload.overdriveCount === 1 && overload.cooldown === 0,
    `charge=${overload.chargeAfter} od=${overload.overdrive} t=${overload.overdriveT} count=${overload.overdriveCount}`,
  );
  check('ARC-7: overload count increments and toast fires', overload.count === 1 && /ARC OVERLOAD/.test(overload.toast), `count=${overload.count}`);

  // ---- charge/build reset on switch, reload, death; still cools/reloads ------
  const resets = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const e = T.spawn(g, 'brute', 0, 1.62, 52, 5000);
    const st = g.launcher.states.laser;
    g._resetArcState(true);
    st.cooldown = 0;
    st.ammo = 80;
    st.reloading = false;
    // partial charge
    const t0 = performance.now();
    while (performance.now() - t0 < 300) {
      T.aim(g, e.pos.x, e.pos.y, e.pos.z);
      st.cooldown = 0;
      g.tryFire();
      await new Promise((r) => setTimeout(r, 16));
    }
    const built = bp.state().laserCharge;
    bp.selectWeapon('rocket');
    const afterSwitch = { charge: bp.state().laserCharge, count: bp.state().laserOverloadCount, hudHidden: document.getElementById('arc-charge').hidden };
    bp.selectWeapon('laser');
    await new Promise((r) => setTimeout(r, 360));
    // reload reset + cooling reload
    const st2 = g.launcher.states.laser;
    st2.ammo = 80;
    st2.reloading = false;
    st2.cooldown = 0;
    const t1 = performance.now();
    while (performance.now() - t1 < 260) {
      T.aim(g, e.pos.x, e.pos.y, e.pos.z);
      st2.cooldown = 0;
      g.tryFire();
      await new Promise((r) => setTimeout(r, 16));
    }
    const built2 = bp.state().laserCharge;
    st2.ammo = 10;
    const reloadOk = bp.reload();
    const afterReload = { charge: bp.state().laserCharge, beam: bp.state().beamVisible, reloading: g.launcher.reloading };
    const hudHiddenDuringReload = document.getElementById('arc-charge').hidden;
    let reloadElapsed = 0;
    while (reloadElapsed < 2600 && g.launcher.reloading) {
      await new Promise((r) => setTimeout(r, 50));
      reloadElapsed += 50;
    }
    const reloadDone = { ammo: g.launcher.ammo, reloading: g.launcher.reloading, max: g.launcher.def.magSize, elapsed: reloadElapsed };
    // death reset
    const st3 = g.launcher.states.laser;
    g.arcCharge = 0.7;
    g.arcBeamHeld = true;
    g.arcHitGap = 0;
    g.laserOverloadCount = 3;
    g.beginDeath('TEST');
    const afterDeath = { charge: bp.state().laserCharge, count: bp.state().laserOverloadCount, cooldown: bp.state().laserOverloadCooldown, beam: bp.state().beamVisible };
    return { built, afterSwitch, built2, reloadOk, afterReload, hudHiddenDuringReload, reloadDone, afterDeath };
  });
  check('ARC-7: charge builds before switch', resets.built > 0.12, `built=${resets.built}`);
  check('ARC-7: weapon switch resets charge/count and hides HUD row', resets.afterSwitch.charge === 0 && resets.afterSwitch.count === 0 && resets.afterSwitch.hudHidden === true, JSON.stringify(resets.afterSwitch));
  check('ARC-7: reload resets charge and hides beam', resets.built2 > 0.1 && resets.reloadOk === true && resets.afterReload.charge === 0 && resets.afterReload.beam === false && resets.afterReload.reloading === true, JSON.stringify({ built2: resets.built2, ...resets.afterReload }));
  check('ARC-7: laser still cools/reloads to full battery (~2.1s)', resets.reloadDone.ammo === resets.reloadDone.max && resets.reloadDone.reloading === false && resets.reloadDone.elapsed >= 1700 && resets.reloadDone.elapsed <= 2700, JSON.stringify(resets.reloadDone));
  check('ARC-7: death resets charge/count/cooldown and hides beam', resets.afterDeath.charge === 0 && resets.afterDeath.count === 0 && resets.afterDeath.cooldown === 0 && resets.afterDeath.beam === false, JSON.stringify(resets.afterDeath));

  // restart after forced death to restore playing state + helpers
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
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
    g.hurtPlayer = () => false;
    window.__T.clear(g);
    window.__T.freezeAI(g);
    window.__T.disableProps(g);
  });
}

// ==========================================================================
// M-99 LANCET railgun
// ==========================================================================
{
  const select = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.prep(g, 0, 62, 0, 1.62, 52);
    const ok = bp.selectWeapon('railgun');
    const afterDebug = { ok, weapon: g.launcher.current, owned: [...g.ownedWeapons].includes('railgun') };
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 60));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit9', key: '9' }));
    await new Promise((r) => setTimeout(r, 120));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit9', key: '9' }));
    const afterKey = { weapon: g.launcher.current };
    await new Promise((r) => setTimeout(r, 260));
    const hud = {
      name: document.getElementById('weapon-name').textContent,
      count: document.getElementById('ammo-count').textContent,
      max: document.getElementById('ammo-max').textContent,
    };
    bp.unlockAll();
    const unlocked = bp.state().ownedWeapons;
    // Q / wheel cycling order includes railgun then gravity
    bp.selectWeapon('laser');
    await new Promise((r) => setTimeout(r, 300));
    g.cycleWeapon(1);
    const cycle1 = g.launcher.current;
    g.cycleWeapon(1);
    const cycle2 = g.launcher.current;
    // Digits 1-8 still work (spot-check support key)
    bp.giveSupport('turret', 1);
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 40));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit6', key: '6' }));
    await new Promise((r) => setTimeout(r, 100));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit6', key: '6' }));
    const supportSel = bp.state().selectedSupport;
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 380));
    return { afterDebug, afterKey, hud, unlocked, cycle1, cycle2, supportSel, def: { ...g.launcher.states.railgun.def } };
  });
  check('M-99: debug select unlocks + equips railgun', select.afterDebug.ok && select.afterDebug.weapon === 'railgun' && select.afterDebug.owned, JSON.stringify(select.afterDebug));
  check('M-99: Digit9 selects railgun', select.afterKey.weapon === 'railgun', JSON.stringify(select.afterKey));
  check('M-99: HUD shows M-99 LANCET 5/5', select.hud.name === 'M-99 LANCET' && select.hud.count === '5' && select.hud.max === '5', JSON.stringify(select.hud));
  check('M-99: unlockAll owns all 7 weapons', select.unlocked.length === 7 && ['rocket', 'nailer', 'grenade', 'seeker', 'laser', 'railgun', 'gravity'].every((id) => select.unlocked.includes(id)), JSON.stringify(select.unlocked));
  check('M-99: weapon cycling includes railgun then gravity', select.cycle1 === 'railgun' && select.cycle2 === 'gravity', `${select.cycle1}→${select.cycle2}`);
  check('M-99: support key 6 still selects turret', select.supportSel === 'turret', `support=${select.supportSel}`);
  check(
    'M-99: configured mag/reload/cooldown/range/damage/pierce',
    select.def.magSize === 5 && Math.abs(select.def.reloadTime - 2.1) < 0.01 && Math.abs(select.def.cooldown - 0.85) < 0.01 &&
      select.def.range === 150 && select.def.damageEnemy === 260 && select.def.damageBlock === 160 &&
      select.def.pierceEnemies === 4 && select.def.pierceBlocks === 2 && select.def.fovAim === 40,
    JSON.stringify({ mag: select.def.magSize, reload: select.def.reloadTime, cd: select.def.cooldown, range: select.def.range }),
  );
  check(
    'M-99: configured railburn DoT + plasma priming tuning',
    select.def.railburnTickDamage >= 18 && select.def.railburnTickDamage <= 20 &&
      Math.abs(select.def.railburnTickInterval - 0.35) < 0.03 && select.def.railburnDuration >= 2.0 && select.def.railburnDuration <= 2.4 &&
      select.def.railburnMaxTargets === 6 && select.def.plasmaPrimeDelay >= 0.4 && select.def.plasmaPrimeDelay <= 0.5 &&
      select.def.plasmaBurstRadius >= 3.5 && select.def.plasmaBurstRadius <= 4.0 &&
      select.def.plasmaBurstEnemyDamage >= 80 && select.def.plasmaBurstEnemyDamage <= 90 &&
      select.def.plasmaBurstBlockDamage >= 55 && select.def.plasmaBurstBlockDamage <= 65 &&
      select.def.plasmaBurstStun >= 0.45 && select.def.plasmaBurstStun <= 0.55,
    JSON.stringify({ dot: select.def.railburnTickDamage, iv: select.def.railburnTickInterval, dur: select.def.railburnDuration, delay: select.def.plasmaPrimeDelay, r: select.def.plasmaBurstRadius }),
  );

  const shot = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const e = T.spawn(g, 'brute', 0, 1.62, 54, 5000);
    T.aim(g, e.pos.x, e.pos.y, e.pos.z);
    const st = g.launcher.states.railgun;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    st.reloading = false;
    const before = e.hp;
    const fired = g.tryFire();
    const immediate = { visible: g.railCore.visible, beamVisible: bp.state().railBeamVisible, scale: g.railCore.scale.x, glow: g.railCoreMat.color.getHex() };
    const dmg = before - e.hp;
    await new Promise((r) => setTimeout(r, 320));
    const after = { visible: g.railCore.visible, beamVisible: bp.state().railBeamVisible };
    return { fired, dmg, immediate, after, ammo: g.launcher.ammo, scale: g._damageScale() };
  });
  const railScale = shot.scale || 1;
  check('M-99: single target takes ~260 (x damage scale) and is not double-hit', shot.fired && shot.dmg >= 235 * railScale && shot.dmg <= 285 * railScale, `dmg=${shot.dmg.toFixed(1)} scale=${railScale} fired=${shot.fired}`);
  check('M-99: bright rail beam shows briefly then auto-hides', shot.immediate.visible && shot.immediate.beamVisible && shot.immediate.scale > 0.05 && !shot.after.visible && !shot.after.beamVisible, JSON.stringify(shot.immediate));

  const pierce = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    const targets = [
      T.spawn(g, 'brute', 0, 1.62, 55, 5000),
      T.spawn(g, 'brute', 0, 1.62, 52, 5000),
      T.spawn(g, 'brute', 0, 1.62, 49, 5000),
    ];
    T.prep(g, 0, 62, 0, 1.62, 55);
    const st = g.launcher.states.railgun;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    st.reloading = false;
    const before = targets.map((e) => e.hp);
    g.tryFire();
    const deltas = targets.map((e, i) => before[i] - e.hp);
    return { deltas, scale: g._damageScale() };
  });
  const pierceScale = pierce.scale || 1;
  check(
    'M-99: pierces 3 enemies in a line with 0.85x falloff per penetration',
    pierce.deltas[0] >= 235 * pierceScale && pierce.deltas[0] <= 285 * pierceScale &&
      pierce.deltas[1] >= pierce.deltas[0] * 0.72 && pierce.deltas[1] <= pierce.deltas[0] * 0.95 &&
      pierce.deltas[2] >= pierce.deltas[1] * 0.72 && pierce.deltas[2] <= pierce.deltas[1] * 0.95,
    `deltas=${pierce.deltas.map((d) => d.toFixed(1)).join(',')} scale=${pierceScale}`,
  );

  // ---- block damage + block penetration behind enemies -----------------------
  const blockShot = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.disableProps(g);
    const st = g.launcher.states.railgun;
    const blocks = [...g.world.blocks.values()].filter(
      (b) => b && b.pos && b.pos.z > 18 && b.pos.z < 62 && Math.abs(b.pos.x) < 45 && b.pos.y > 0.5 && b.pos.y < 5,
    );
    let target = null;
    let origin = null;
    let dir = null;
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
        origin = g.camera.position.clone();
        dir = g.camera.getWorldDirection(origin.clone());
        const hit = g._castHitscan(origin.clone(), dir.clone(), 150);
        if (hit.type === 'block' && hit.block && hit.block.key === b.key) {
          target = b;
          break outer;
        }
      }
    }
    if (!target || !origin || !dir) return { ok: false, tried: blocks.length };
    // base block damage
    target.hp = 100000;
    target.maxHp = 100000;
    st.ammo = 10;
    st.cooldown = 0;
    st.reloading = false;
    T.aim(g, target.pos.x, target.pos.y, target.pos.z);
    g.tryFire();
    const baseDmg = 100000 - target.hp;
    const dist = origin.distanceTo(target.pos);
    // two enemies in front of the block along the same ray
    T.clear(g);
    const e1 = T.spawn(g, 'brute', origin.x + dir.x * dist * 0.34, origin.y + dir.y * dist * 0.34, origin.z + dir.z * dist * 0.34, 5000);
    const e2 = T.spawn(g, 'brute', origin.x + dir.x * dist * 0.56, origin.y + dir.y * dist * 0.56, origin.z + dir.z * dist * 0.56, 5000);
    target.hp = 100000;
    target.maxHp = 100000;
    st.ammo = 10;
    st.cooldown = 0;
    st.reloading = false;
    T.aim(g, target.pos.x, target.pos.y, target.pos.z);
    const h1 = e1 ? e1.hp : 0;
    const h2 = e2 ? e2.hp : 0;
    g.tryFire();
    return {
      ok: true,
      baseDmg,
      scale: g._damageScale(),
      e1Dmg: h1 - (e1 ? e1.hp : 0),
      e2Dmg: h2 - (e2 ? e2.hp : 0),
      blockPiercedDmg: 100000 - target.hp,
    };
  });
  const bsScale = blockShot.scale || 1;
  check('M-99: base block damage ~160 (x damage scale)', blockShot.ok && blockShot.baseDmg >= 140 * bsScale && blockShot.baseDmg <= 180 * bsScale, JSON.stringify(blockShot));
  check(
    'M-99: penetrates enemies into destructible block along one ray',
    blockShot.ok && blockShot.e1Dmg >= 235 * bsScale && blockShot.e1Dmg <= 285 * bsScale &&
      blockShot.e2Dmg >= blockShot.e1Dmg * 0.72 && blockShot.e2Dmg <= blockShot.e1Dmg * 0.95 &&
      blockShot.blockPiercedDmg >= 70 * bsScale,
    JSON.stringify({ e1: blockShot.e1Dmg, e2: blockShot.e2Dmg, block: blockShot.blockPiercedDmg, scale: bsScale }),
  );

  const ammoReload = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.prep(g, 0, 62, 0, 1.62, 30);
    const st = g.launcher.states.railgun;
    const audio = g.audio;
    const origReload = audio.reload;
    let reloadSfx = 0;
    audio.reload = (...args) => { reloadSfx++; return origReload.apply(audio, args); };
    st.ammo = st.def.magSize;
    st.reloading = false;
    st.reloadT = 0;
    let fired = 0;
    for (let i = 0; i < 5; i++) {
      st.cooldown = 0;
      if (g.tryFire()) fired++;
    }
    const autoReloadSfx = reloadSfx;
    const afterMag = { fired, ammo: g.launcher.ammo, reloading: g.launcher.reloading };
    // switch/reload hides beam immediately
    st.ammo = 4;
    st.reloading = false;
    st.cooldown = 0;
    g.tryFire();
    const beamBeforeReload = g.railCore.visible;
    const beforeManualSfx = reloadSfx;
    const reloadOk = bp.reload();
    const manualReloadSfx = reloadSfx - beforeManualSfx;
    const afterReloadStart = { reloadOk, beam: g.railCore.visible, reloading: g.launcher.reloading };
    let relElapsed = 0;
    while (relElapsed < 2800 && g.launcher.reloading) {
      await new Promise((r) => setTimeout(r, 50));
      relElapsed += 50;
    }
    const done = { ammo: g.launcher.ammo, reloading: g.launcher.reloading, elapsed: relElapsed };
    // switch hides rail beam
    st.ammo = 5;
    st.reloading = false;
    st.cooldown = 0;
    T.prep(g, 0, 62, 0, 1.62, 30);
    g.tryFire();
    const beamAfterShot = g.railCore.visible;
    bp.selectWeapon('rocket');
    const beamAfterSwitch = g.railCore.visible;
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 360));
    audio.reload = origReload;
    return { afterMag, beamBeforeReload, afterReloadStart, done, beamAfterShot, beamAfterSwitch, autoReloadSfx, manualReloadSfx };
  });
  check('M-99: 5 shots exhaust mag and trigger reload', ammoReload.afterMag.fired === 5 && ammoReload.afterMag.ammo === 0 && ammoReload.afterMag.reloading === true, JSON.stringify(ammoReload.afterMag));
  check('M-99: manual reload hides beam and completes to full mag (~2.1s)', ammoReload.beamBeforeReload && ammoReload.afterReloadStart.reloadOk && !ammoReload.afterReloadStart.beam && ammoReload.afterReloadStart.reloading && ammoReload.done.ammo === 5 && !ammoReload.done.reloading, JSON.stringify({ start: ammoReload.afterReloadStart, done: ammoReload.done }));
  check('M-99: switching weapons hides rail beam', ammoReload.beamAfterShot && !ammoReload.beamAfterSwitch, `shot=${ammoReload.beamAfterShot} switch=${ammoReload.beamAfterSwitch}`);
  check('M-99: auto reload plays one reload SFX on final shell; manual reload plays one', ammoReload.autoReloadSfx === 1 && ammoReload.manualReloadSfx === 1, `auto=${ammoReload.autoReloadSfx} manual=${ammoReload.manualReloadSfx}`);

  // ---- ADS FOV + visor for railgun ------------------------------------------
  const ads = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    window.__T.clear(g);
    bp.selectWeapon('railgun');
    await new Promise((r) => setTimeout(r, 360));
    g.input.right = true;
    g.input._mouseRight = true;
    await new Promise((r) => setTimeout(r, 360));
    const aimRail = { aiming: bp.state().aiming, fov: g.camera.fov, visor: bp.state().visorActive };
    g.input.right = false;
    g.input._mouseRight = false;
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 360));
    g.input.right = true;
    g.input._mouseRight = true;
    await new Promise((r) => setTimeout(r, 360));
    const aimGrav = { aiming: bp.state().aiming, fov: g.camera.fov, visor: bp.state().visorActive };
    g.input.right = false;
    g.input._mouseRight = false;
    await new Promise((r) => setTimeout(r, 250));
    return { aimRail, aimGrav, fovBack: g.camera.fov };
  });
  check('M-99: ADS zooms to ~40 FOV and shows visor', ads.aimRail.aiming && ads.aimRail.fov > 36 && ads.aimRail.fov < 46 && ads.aimRail.visor === true, JSON.stringify(ads.aimRail));
  check('GRV-2: ADS zoom/visor works', ads.aimGrav.aiming && ads.aimGrav.fov > 39 && ads.aimGrav.fov < 50 && ads.aimGrav.visor === true, JSON.stringify(ads.aimGrav));

  // ---- weapon cases: chunk 3 (railgun + laser), chunk 4 (gravity) -----------
  const cases = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g._clearWeaponPickups();
    g.ownedWeapons = new Set(['rocket']);
    g.hud.setUnlocked(g.ownedWeapons);
    bp.setPlayer(0, -3 * 139.2 + 0, 0, 0);
    await new Promise((r) => setTimeout(r, 220));
    const chunk3 = g.weaponPickups.filter((p) => p.chunk === 3).map((p) => ({ weapon: p.weapon, x: +p.x.toFixed(1), z: +p.z.toFixed(1) }));
    const chunk3Names = chunk3.map((p) => p.weapon);
    const distinct = new Set(chunk3.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`)).size === chunk3.length;
    // gravity must not spawn in chunk 3
    const gravityIn3 = chunk3Names.includes('gravity');
    // collect railgun case by teleporting onto it
    const railCase = g.weaponPickups.find((p) => p.weapon === 'railgun');
    let collected = false;
    if (railCase) {
      bp.setPlayer(railCase.x, railCase.z, 0, 0);
      await new Promise((r) => setTimeout(r, 180));
      collected = g.ownedWeapons.has('railgun');
    }
    // chunk 4: gravity case
    g._clearWeaponPickups();
    g.ownedWeapons = new Set(['rocket']);
    g.hud.setUnlocked(g.ownedWeapons);
    bp.setPlayer(0, -4 * 139.2 + 0, 0, 0);
    await new Promise((r) => setTimeout(r, 240));
    const chunk4 = g.weaponPickups.filter((p) => p.chunk === 4).map((p) => ({ weapon: p.weapon, x: +p.x.toFixed(1), z: +p.z.toFixed(1) }));
    const distinct4 = new Set(chunk4.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`)).size === chunk4.length;
    const gravCase = g.weaponPickups.find((p) => p.weapon === 'gravity');
    let gravityCollected = false;
    if (gravCase) {
      bp.setPlayer(gravCase.x, gravCase.z, 0, 0);
      await new Promise((r) => setTimeout(r, 180));
      gravityCollected = g.ownedWeapons.has('gravity');
    }
    return { chunk3, distinct, gravityIn3, collected, chunk4, distinct4, gravityCollected };
  });
  check('Cases: chunk 3 spawns laser + railgun cases at distinct spots', cases.chunk3.some((p) => p.weapon === 'railgun') && cases.chunk3.some((p) => p.weapon === 'laser') && cases.distinct, JSON.stringify(cases.chunk3));
  check('Cases: gravity case does not spawn before chunk 4', cases.gravityIn3 === false, `gravityIn3=${cases.gravityIn3}`);
  check('Cases: railgun case can be collected', cases.collected === true, `collected=${cases.collected}`);
  check('Cases: chunk 4 spawns all cases incl. gravity at distinct spots and collects gravity', cases.chunk4.some((p) => p.weapon === 'gravity') && cases.chunk4.length === 6 && cases.distinct4 && cases.gravityCollected === true, JSON.stringify(cases.chunk4));
  await page.evaluate(() => window.__BREAKPOINT__.selectWeapon('gravity'));
  await page.waitForTimeout(360);
}

// ==========================================================================
// GRV-2 SINGULARITY gravity launcher (target-selected high-altitude black hole)
// ==========================================================================
{
  const select = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.prep(g, 0, 60, 0, 1.62, 52);
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 60));
    const ok = bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 360));
    const hud = {
      name: document.getElementById('weapon-name').textContent,
      count: document.getElementById('ammo-count').textContent,
      max: document.getElementById('ammo-max').textContent,
    };
    bp.selectWeapon('rocket');
    await new Promise((r) => setTimeout(r, 80));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit0', key: '0' }));
    await new Promise((r) => setTimeout(r, 130));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit0', key: '0' }));
    const afterKey = g.launcher.current;
    await new Promise((r) => setTimeout(r, 320));
    const def = { ...g.launcher.states.gravity.def };
    return { ok, weapon: g.launcher.current, hud, afterKey, def };
  });
  check('GRV-2: debug select equips gravity launcher', select.ok && select.hud.name === 'GRV-2 SINGULARITY', JSON.stringify(select.hud));
  check('GRV-2: Digit0 selects gravity launcher', select.afterKey === 'gravity', `weapon=${select.afterKey}`);
  check('GRV-2: HUD shows 3/3 shells', select.hud.count === '3' && select.hud.max === '3', JSON.stringify(select.hud));
  check(
    'GRV-2: configured mag/reload/cooldown/high-altitude vortex/implosion tuning',
    select.def.magSize === 3 && Math.abs(select.def.reloadTime - 2.5) < 0.01 && Math.abs(select.def.cooldown - 1.2) < 0.01 &&
      select.def.centerHeight >= 17 && select.def.centerHeight <= 19 && select.def.selectTime >= 0.35 && select.def.selectTime <= 0.5 &&
      select.def.coreRadius >= 3.6 && select.def.coreRadius <= 4.5 &&
      select.def.vortexRadius >= 20 && select.def.vortexRadius <= 24 &&
      select.def.vortexDuration >= 5.0 && select.def.vortexDuration <= 5.8 &&
      select.def.implodeRadius >= 13 && select.def.implodeRadius <= 14 &&
      select.def.implodeEnemyDamage >= 300 && select.def.implodeEnemyDamage <= 380 &&
      select.def.implodeBlockDamage >= 180 && select.def.implodeBlockDamage <= 220 &&
      select.def.implodePlayerDamage >= 16 && select.def.implodePlayerDamage <= 20,
    JSON.stringify({ mag: select.def.magSize, vr: select.def.vortexRadius, dur: select.def.vortexDuration, ie: select.def.implodeEnemyDamage, cr: select.def.coreRadius }),
  );

  // ---- final shell auto reload plays exactly one reload SFX -------------------
  const reloadSfx = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const audio = g.audio;
    const origReload = audio.reload;
    let calls = 0;
    audio.reload = (...args) => { calls++; return origReload.apply(audio, args); };
    g.gravity.clear();
    const st = g.launcher.states.gravity;
    st.ammo = 1;
    st.cooldown = 0;
    st.reloading = false;
    st.reloadT = 0;
    const fired = g.tryFire();
    const autoCalls = calls;
    const autoReloading = st.reloading;
    const autoAmmo = st.ammo;
    st.reloading = false;
    st.reloadT = 0;
    st.ammo = 2;
    st.cooldown = 0;
    g.gravity.clear();
    const beforeManual = calls;
    const manual = bp.reload();
    const manualCalls = calls - beforeManual;
    st.reloading = false;
    st.reloadT = 0;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    g.gravity.clear();
    audio.reload = origReload;
    return { fired, autoCalls, autoReloading, autoAmmo, manual, manualCalls };
  });
  check(
    'GRV-2: auto reload plays one reload SFX on final shell; manual reload plays one',
    reloadSfx.fired && reloadSfx.autoCalls === 1 && reloadSfx.autoReloading && reloadSfx.autoAmmo === 0 && reloadSfx.manual && reloadSfx.manualCalls === 1,
    JSON.stringify(reloadSfx),
  );

  // ---- target selection marker -> high-altitude black hole (no projectile) ----
  const launch = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    T.prep(g, 0, 62, 0, 0.1, 42);
    const st = g.launcher.states.gravity;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    st.reloading = false;
    const hasSpawn = typeof g.gravity.spawn === 'function';
    const fired = g.tryFire();
    const marker = {
      markers: bp.state().gravityMarkers,
      target: bp.state().gravityTarget,
      vort: bp.state().activeVortices,
      projStart: g.gravity.projectiles.length,
      markerVisible: g.gravity.markerSlot.group.visible,
      ammo: g.launcher.ammo,
    };
    const t0 = performance.now();
    while (performance.now() - t0 < 1800) {
      if (bp.state().activeVortices > 0) break;
      await new Promise((r) => setTimeout(r, 20));
    }
    // let the opening bloom settle so the visual core reaches full horizon size
    await new Promise((r) => setTimeout(r, 380));
    const v = g.gravity.vortices[0];
    const pos = v ? [+v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2)] : null;
    const res = {
      fired,
      hasSpawn,
      marker,
      markersAfter: bp.state().gravityMarkers,
      markerVisibleAfter: g.gravity.markerSlot.group.visible,
      activeVortexCount: bp.state().activeVortexCount,
      vortexCenterY: bp.state().vortexCenterY,
      targetAfter: bp.state().gravityTarget,
      projEnd: g.gravity.projectiles.length,
      pos,
      groundY: v ? g.world.groundHeightAt(v.pos.x, v.pos.z) : null,
      radius: v ? v.radius : 0,
      duration: v ? v.duration : 0,
      coreX: v ? v.core.scale.x : 0,
      rings: v ? v.rings.length : 0,
      streams: v ? v.streams.length : 0,
      ammo: g.launcher.ammo,
    };
    g.gravity.clear();
    return res;
  });
  check(
    'GRV-2: firing selects aim point with marker, no ballistic projectile',
    launch.fired && launch.hasSpawn === false && launch.marker.markers === 1 && launch.marker.markerVisible &&
      launch.marker.vort === 0 && launch.marker.projStart === 0 && launch.marker.ammo === 2 && launch.projEnd === 0,
    JSON.stringify({ ...launch.marker, hasSpawn: launch.hasSpawn, projEnd: launch.projEnd }),
  );
  check(
    'GRV-2: black hole opens at selected x/z ~18m above ground (no projectile)',
    launch.activeVortexCount === 1 && launch.markersAfter === 0 && !launch.markerVisibleAfter &&
      launch.pos && Math.abs(launch.pos[1] - (launch.groundY + 18)) < 0.05 && launch.vortexCenterY === launch.pos[1] &&
      Math.abs(launch.pos[0] - launch.targetAfter.x) < 0.1 && Math.abs(launch.pos[2] - launch.targetAfter.z) < 0.1,
    JSON.stringify({ pos: launch.pos, ground: launch.groundY, centerY: launch.vortexCenterY, target: launch.targetAfter }),
  );
  check(
    'GRV-2: giant spectacle (core ~4m horizon, 6 rings, <=160 pooled streams, ~22m pull radius)',
    launch.coreX >= 3.6 && launch.coreX <= 4.5 && launch.rings >= 3 && launch.streams >= 80 && launch.streams <= 160 &&
      launch.radius >= 20 && launch.radius <= 24 && launch.duration >= 5.0 && launch.duration <= 5.8,
    JSON.stringify({ coreX: launch.coreX, rings: launch.rings, streams: launch.streams, radius: launch.radius, dur: launch.duration }),
  );

  // ---- radial pull + tangential swirl + ground lift + DoT ---------------------
  const pull = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    g.gravity.clear();
    T.disableProps(g);
    T.prep(g, 0, 74, 0, 1.3, 48); // player 26 m from the selected axis → safe
    const center = g.player.pos.clone().set(0, 1.3, 48);
    const def = g.launcher.states.gravity.def;
    const light = [
      T.spawn(g, 'brute', 0, null, 34, 5000),
      T.spawn(g, 'brute', 0, null, 62, 5000),
      T.spawn(g, 'brute', 0, null, 33, 5000),
    ].filter(Boolean);
    const giant = T.spawn(g, 'giant', 0, null, 34, 5000);
    for (const e of [...light, giant]) {
      if (!e) continue;
      e.stunT = 300;
    }
    const axisDist = (e) => Math.hypot(e.pos.x - 0, e.pos.z - 48);
    const angle = (e) => Math.atan2(e.pos.x - 0, e.pos.z - 48);
    const before = {
      light: light.map(axisDist),
      giant: axisDist(giant),
      hp: light.map((e) => e.hp),
      giantHp: giant.hp,
      y: light.map((e) => e.pos.y),
      ang: light.map(angle),
    };
    g.gravity._spawnVortex(g, center, def);
    const v = g.gravity.vortices[0];
    const centerY = v ? v.pos.y : 0;
    // Track the light enemies while alive; they are shredded if they reach the
    // event horizon (~0.8s from 14 m), so record the last alive sample.
    const lightTrack = light.map((e) => ({
      drop: 0,
      swirl: 0,
      dot: 0,
      y: e.pos.y,
      alive: e.alive,
      dropEarly: 0,
      earlySet: false,
    }));
    const giantTrack = { drop: 0, dot: 0, early: null };
    for (let t = 0; t < 19; t++) {
      await new Promise((r) => setTimeout(r, 55));
      light.forEach((e, i) => {
        const tr = lightTrack[i];
        if (!e.alive) return;
        tr.alive = true;
        const dropNow = before.light[i] - axisDist(e);
        tr.drop = Math.max(tr.drop, dropNow);
        if (t === 6) {
          tr.dropEarly = dropNow;
          tr.earlySet = true;
        }
        let da = angle(e) - before.ang[i];
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        tr.swirl = Math.max(tr.swirl, Math.abs(da));
        tr.dot = Math.max(tr.dot, before.hp[i] - e.hp);
        tr.y = e.pos.y;
      });
      if (giant && giant.alive) {
        const gd = before.giant - axisDist(giant);
        giantTrack.drop = Math.max(giantTrack.drop, gd);
        giantTrack.dot = Math.max(giantTrack.dot, before.giantHp - giant.hp);
        if (t === 6) giantTrack.early = { drop: gd, dot: before.giantHp - giant.hp };
      }
    }
    const after = {
      giant: axisDist(giant),
      giantHp: giant.hp,
      active: bp.state().activeVortices,
      pulls: bp.state().gravityPulls,
    };
    const lightDrop = lightTrack.map((t) => t.drop);
    const giantDrop = giantTrack.early ? giantTrack.early.drop : giantTrack.drop;
    const giantDot = giantTrack.early ? giantTrack.early.dot : giantTrack.dot;
    const lightEarly = lightTrack.map((t) => t.dropEarly).filter((v) => v > 0);
    const lift = lightTrack.map((t, i) => t.y - before.y[i]);
    const swirl = lightTrack.map((t) => t.swirl);
    const dot = lightTrack.map((t) => t.dot);
    g.gravity.clear();
    T.clear(g);
    return { before, after, lightDrop, giantDrop, dot, giantDot, lift, swirl, lightEarly, centerY, active: after.active };
  });
  check(
    'GRV-2: vortex pulls light enemies strongly closer over time',
    pull.lightDrop.every((d) => d > 1.5) && pull.lightDrop.reduce((a, b) => a + b, 0) / 3 > 2.0,
    `drops=${pull.lightDrop.map((d) => d.toFixed(1)).join(',')} centerY=${pull.centerY}`,
  );
  check(
    'GRV-2: giant boss resists pull but is dragged inward (~22% resist)',
    pull.giantDrop > 0.15 && pull.lightEarly.length === 3 && pull.giantDrop < Math.min(...pull.lightEarly) * 0.95,
    `giantDrop=${pull.giantDrop.toFixed(2)} lightEarlyMin=${Math.min(...pull.lightEarly).toFixed(2)}`,
  );
  check(
    'GRV-2: ground enemies are lifted off the ground toward the singularity (~10m)',
    pull.lift.every((l) => l > 1.0) && Math.max(...pull.lift) > 3.5,
    `lift=${pull.lift.map((l) => l.toFixed(1)).join(',')} centerY=${pull.centerY}`,
  );
  check(
    'GRV-2: tangential swirl spins enemies around the well axis',
    pull.swirl.every((a) => a > 0.15),
    `swirl=${pull.swirl.map((a) => a.toFixed(2)).join(',')} rad`,
  );
  check(
    'GRV-2: vortex tick DoT + proximity shred damages enemies inside radius, including the giant',
    pull.dot.every((d) => d >= 4 && d <= 140) && pull.giantDot >= 20,
    `dot=${pull.dot.map((d) => d.toFixed(1)).join(',')} giantDot=${pull.giantDot.toFixed(1)}`,
  );
  check('GRV-2: debug state exposes gravityPulls counter', pull.after.pulls > 0, `pulls=${pull.after.pulls}`);

  // ---- heavy pull resist matches documented ratios (incl. air multiplier) ----
  const pullRatios = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const center = g.player.pos.clone().set(0, 1.3, 52);
    const v = { pos: center, radius: 16.5, def: { vortexPullSpeed: 14, vortexSwirl: 0, vortexLiftRate: 0 } };
    const world = { wallMinZ: -624, wallMaxZ: 69, groundHeightAt: () => 0, sphereHit: () => false };
    const run = (typeId, ground) => {
      const e = { typeId, ground, pos: center.clone().set(0, 1.3, 57.5), radius: 1, spec: { centerH: 1.3 }, vel: null, root: null };
      const d0 = Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
      g.gravity._pullEnemy(e, v, 0.1, world, false);
      return d0 - Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
    };
    const bruteGround = run('brute', true);
    return {
      vulture: run('vulture', false) / bruteGround,
      magcrane: run('magcrane', true) / bruteGround,
      giant: run('giant', true) / bruteGround,
    };
  });
  check(
    'GRV-2: elite pull resistance matches documented ratios (vulture/magcrane ~0.88, giant ~0.78)',
    Math.abs(pullRatios.vulture - 0.88) < 0.02 && Math.abs(pullRatios.magcrane - 0.88) < 0.02 && Math.abs(pullRatios.giant - 0.78) < 0.02,
    `vulture=${pullRatios.vulture.toFixed(3)} magcrane=${pullRatios.magcrane.toFixed(3)} giant=${pullRatios.giant.toFixed(3)}`,
  );

  // ---- final implosion: enemy + block + player falloff + cleanup --------------
  const implode = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.disableProps(g);
    g.gravity.clear();
    g.hurtPlayer = T.origHurt;
    T.prep(g, 0, 57, 0, 1.3, 48); // 9 m from axis → inside implosion falloff, safe for 0.3s
    g.player.health = 100;
    g.player.shield = 0;
    g.player.shieldTimer = 0;
    g.player.vel.set(0, 0, 0);
    const center = g.player.pos.clone().set(0, 1.3, 48);
    // 8 m from the axis: survives the 0.3 s vortex and is executed by the collapse.
    const enemy = T.spawn(g, 'brute', 0.0, null, 36.5, 5000);
    if (enemy) enemy.stunT = 300;
    let block = null;
    const def = { ...g.launcher.states.gravity.def, vortexDuration: 0.3 };
    const hpBefore = enemy ? enemy.hp : 0;
    const playerBefore = g.player.health;
    g.gravity._spawnVortex(g, center, def);
    const activeAtStart = bp.state().activeVortices;
    await new Promise((r) => setTimeout(r, 800));
    const res = {
      activeAtStart,
      activeAfter: bp.state().activeVortices,
      countAfter: bp.state().activeVortexCount,
      enemyDmg: enemy ? hpBefore - enemy.hp : 0,
      enemyAlive: enemy ? enemy.alive : null,
      executed: bp.state().gravityExecuted,
      playerDmg: playerBefore - g.player.health,
      playerHealth: g.player.health,
      playerState: g.state,
      implosions: bp.state().gravityImplosions,
      last: bp.state().gravityLastImplosion,
      poolVisible: g.gravity.pool.filter((s) => s.group.visible).length,
      vortices: g.gravity.vortices.length,
    };
    g.hurtPlayer = () => false;
    return res;
  });
  check(
    'GRV-2: implosion executes surviving enemies inside collapse radius (lethal, no double kill)',
    implode.activeAtStart === 1 && implode.enemyDmg > 180 && implode.enemyAlive === false && implode.executed >= 1 &&
      implode.implosions >= 1 && implode.last && implode.last.radius >= 13 && implode.last.radius <= 14 && implode.last.executed >= 1,
    `enemyDmg=${implode.enemyDmg.toFixed(1)} alive=${implode.enemyAlive} executed=${implode.executed} last=${JSON.stringify(implode.last)}`,
  );
  check(
    'GRV-2: implosion hurts nearby player with horizontal falloff (scaled by difficulty) without self-kill',
    implode.playerDmg > 0.5 && implode.playerDmg < 22 && implode.playerHealth < 100 && implode.playerState === 'playing',
    `playerDmg=${implode.playerDmg.toFixed(1)} health=${implode.playerHealth.toFixed(1)} state=${implode.playerState}`,
  );
  check('GRV-2: vortex expires cleanly (pool hidden, count 0)', implode.activeAfter === 0 && implode.countAfter === 0 && implode.vortices === 0 && implode.poolVisible === 0, JSON.stringify({ after: implode.activeAfter, pool: implode.poolVisible }));

  // ---- boss caught in the well: visible spin/tumble + shred death ------------
  const bossWell = await page.evaluate(async () => {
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
    const kills0 = g.kills || 0;
    const bossKills0 = g.bossKills || 0;
    const hp0 = boss ? boss.hp : 0;
    g.gravity._spawnVortex(g, center, g.launcher.states.gravity.def);
    let maxSpinY = 0;
    let maxTilt = 0;
    let spinSamples = 0;
    const rotations = [];
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 60));
      if (!boss || !boss.alive) break;
      const dy = Math.abs(boss.root.rotation.y - (boss.yaw || 0));
      const tilt = Math.max(Math.abs(boss.root.rotation.x), Math.abs(boss.root.rotation.z));
      maxSpinY = Math.max(maxSpinY, dy);
      maxTilt = Math.max(maxTilt, tilt);
      if (dy > 0.3) spinSamples++;
      rotations.push(+dy.toFixed(2));
    }
    const t0 = performance.now();
    while (boss && boss.alive && performance.now() - t0 < 2600) {
      await new Promise((r) => setTimeout(r, 80));
    }
    const res = {
      spawned: !!boss,
      alive: boss ? boss.alive : null,
      maxSpinY,
      maxTilt,
      spinSamples,
      rotations,
      hp0,
      kills: (g.kills || 0) - kills0,
      bossKills: (g.bossKills || 0) - bossKills0,
      shredded: bp.state().gravityShredded,
      shreddedBosses: bp.state().gravityShreddedBosses,
      maxAngle: bp.state().gravityMaxSpinAngle,
      spins: bp.state().gravityEnemySpins,
      caught: bp.state().gravityCaughtSpins,
      rootTiltAfter: boss ? Math.max(Math.abs(boss.root.rotation.x), Math.abs(boss.root.rotation.z)) : null,
      state: g.state,
    };
    g.gravity.clear();
    T.clear(g);
    return res;
  });
  check(
    'GRV-2: caught Behemoth boss visibly spins/tumbles (root rotation advances across frames)',
    bossWell.spawned && bossWell.maxSpinY > 1.0 && bossWell.maxTilt > 0.2 && bossWell.spinSamples >= 3 && bossWell.spins >= 1 && bossWell.maxAngle > 1.0,
    JSON.stringify({ spinY: +bossWell.maxSpinY.toFixed(2), tilt: +bossWell.maxTilt.toFixed(2), samples: bossWell.spinSamples, rot: bossWell.rotations }),
  );
  check(
    'GRV-2: caught Behemoth boss is shredded (dead, kill + bossKill increment once, spin cleaned)',
    bossWell.alive === false && bossWell.kills === 1 && bossWell.bossKills === 1 && bossWell.shredded >= 1 && bossWell.shreddedBosses >= 1 && bossWell.caught === 0 && bossWell.rootTiltAfter < 0.05 && bossWell.state === 'playing',
    JSON.stringify({ alive: bossWell.alive, kills: bossWell.kills, bossKills: bossWell.bossKills, shredded: bossWell.shredded, bosses: bossWell.shreddedBosses, caught: bossWell.caught, tiltAfter: bossWell.rootTiltAfter }),
  );

  // ---- block implosion + single active cap + reset cleanup --------------------
  const misc = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__T;
    T.clear(g);
    T.disableProps(g);
    g.gravity.clear();
    g.hurtPlayer = () => false;
    T.prep(g, 0, 66, 0, 1.3, 50);
    let block = null;
    for (const b of g.world.blocks.values()) {
      if (b && b.pos && b.pos.z > 20 && b.pos.z < 60 && Math.abs(b.pos.x) < 30 && b.pos.y > 0 && b.pos.y < 5) {
        block = b;
        break;
      }
    }
    let blockDmg = 0;
    let blockPos = null;
    let blockRemoved = false;
    if (block) {
      block.hp = 100000;
      block.maxHp = 100000;
      blockPos = [+block.pos.x.toFixed(1), +block.pos.y.toFixed(1), +block.pos.z.toFixed(1)];
      const def = { ...g.launcher.states.gravity.def, vortexDuration: 0.35 };
      g.gravity._spawnVortex(g, g.player.pos.clone().set(block.pos.x, 1.3, block.pos.z), def);
      await new Promise((r) => setTimeout(r, 750));
      blockDmg = 100000 - block.hp;
      blockRemoved = !g.world.blocks.has(block.key);
    }
    // single active cap: spawning a second vortex replaces the first
    g.gravity.clear();
    const defLong = { ...g.launcher.states.gravity.def, vortexDuration: 5.0 };
    const p1 = g.player.pos.clone().set(0, 1.3, 48);
    const p2 = g.player.pos.clone().set(4, 1.3, 48);
    g.gravity._spawnVortex(g, p1, defLong);
    g.gravity._spawnVortex(g, p2, defLong);
    const maxCount = bp.state().activeVortices;
    const poolVisibleMax = g.gravity.pool.filter((s) => s.group.visible).length;
    // firing while active is denied without consuming ammo
    const st = g.launcher.states.gravity;
    bp.selectWeapon('gravity');
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    g.player.pitch = -0.15;
    g.player.syncCamera();
    const denied = g.tryFire();
    const deniedOk = !denied && g.launcher.ammo === 3;
    const beforeReset = bp.state().activeVortices;
    bp.start();
    await new Promise((r) => setTimeout(r, 300));
    const afterReset = { vortices: bp.state().activeVortices, markers: bp.state().gravityMarkers, list: g.gravity.vortices.length, proj: g.gravity.projectiles.length, poolVisible: g.gravity.pool.filter((s) => s.group.visible).length, markerVisible: g.gravity.markerSlot.group.visible };
    return { blockDmg, blockPos, blockRemoved, maxCount, poolVisibleMax, deniedOk, beforeReset, afterReset };
  });
  check('GRV-2: implosion damages blocks (~220 via ground-projected collapse or swallow)', misc.blockDmg > 70 || misc.blockRemoved, `blockDmg=${misc.blockDmg.toFixed(1)} removed=${misc.blockRemoved} pos=${JSON.stringify(misc.blockPos)}`);
  check('GRV-2: max 1 active vortex (pooled slot reused) and firing while active is denied', misc.maxCount === 1 && misc.poolVisibleMax === 1 && misc.deniedOk && misc.beforeReset === 1, `count=${misc.maxCount} visible=${misc.poolVisibleMax} denied=${misc.deniedOk} beforeReset=${misc.beforeReset}`);
  check('GRV-2: run reset cleans up vortices + markers + pool', misc.afterReset.vortices === 0 && misc.afterReset.markers === 0 && misc.afterReset.list === 0 && misc.afterReset.proj === 0 && misc.afterReset.poolVisible === 0 && !misc.afterReset.markerVisible, JSON.stringify(misc.afterReset));

  // verify gravity still works after reset (fresh run) and no errors
  const postReset = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    g._updateEncounters = () => {};
    g._updateExpansionSpawns = () => {};
    g.enemies._ensureLiveSectionPressure = () => {};
    g.enemies.spawnTimer = 99999;
    bp.selectWeapon('gravity');
    await new Promise((r) => setTimeout(r, 360));
    g.player.pitch = -0.12;
    g.player.syncCamera();
    const st = g.launcher.states.gravity;
    st.ammo = 3;
    st.cooldown = 0;
    st.reloading = false;
    const fired = g.tryFire();
    const mark = bp.state().gravityMarkers;
    await new Promise((r) => setTimeout(r, 900));
    return { fired, mark, vort: bp.state().activeVortices, weapon: bp.state().weapon, state: g.state };
  });
  check('GRV-2: launcher works after run reset (marker → black hole at safe aim distance)', postReset.fired && postReset.mark === 1 && postReset.vort >= 1 && postReset.weapon === 'gravity' && postReset.state === 'playing', JSON.stringify(postReset));
}

// Nailer auto-reload SFX must also fire exactly once on the final round.
{
  const nailerReload = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    bp.selectWeapon('nailer');
    await new Promise((r) => setTimeout(r, 360));
    const audio = g.audio;
    const origReload = audio.reload;
    let calls = 0;
    audio.reload = (...args) => { calls++; return origReload.apply(audio, args); };
    const st = g.launcher.states.nailer;
    st.ammo = 1;
    st.cooldown = 0;
    st.reloading = false;
    st.reloadT = 0;
    const fired = g.tryFire();
    const reloading = g.launcher.reloading;
    audio.reload = origReload;
    st.reloading = false;
    st.reloadT = 0;
    st.ammo = st.def.magSize;
    st.cooldown = 0;
    return { fired, reloading, calls };
  });
  check('Nailer: auto reload plays exactly one reload SFX on final round', nailerReload.fired && nailerReload.reloading && nailerReload.calls === 1, JSON.stringify(nailerReload));
}

check('zero console/page errors', errs.length === 0, errs.slice(0, 4).join(' | '));
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
