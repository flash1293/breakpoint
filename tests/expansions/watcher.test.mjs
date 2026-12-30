// Playwright verification for the WATCHER expansion enemy (air T3 strike spotter).
// Run after `npm run build`: node tests/expansions/watcher.test.mjs
import { chromium } from 'file:///opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const CHROME_PATH =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

let failures = 0;
let checks = 0;
function check(cond, label, detail = '') {
  checks++;
  if (cond) {
    console.log(`  PASS  ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failures++;
    console.log(`  FAIL  ${label}${detail ? ` (${detail})` : ''}`);
  }
}

async function findWatcherInfo(page, id) {
  return page.evaluate((id) => {
    const g = window.__BREAKPOINT__.game;
    const e = g.enemies.enemies.find((en) => en.id === id);
    if (!e) return { found: false };
    let meshes = 0;
    let sprites = 0;
    e.visual.root.traverse((o) => {
      if (o.isMesh) meshes++;
      if (o.isSprite) sprites++;
    });
    const lens = e.visual.tilt.children.find((c) => c.isMesh && c.material === e.eyeMat);
    return {
      found: true,
      typeId: e.typeId,
      isExpansion: e.isExpansion,
      scale: e.scale,
      rotors: e.rotors.length,
      accentHex: e.accentMat.color.getHex(),
      eyeEmissiveHex: e.eyeMat.emissive.getHex(),
      eyeEmissiveIntensity: e.eyeMat.emissiveIntensity,
      hasEyeGlow: !!e.eyeGlow,
      hasEngineGlow: !!e.engineGlow,
      hasStrobe: !!e.muzzleGlow,
      meshes,
      sprites,
      total: meshes + sprites,
      lensPos: lens ? [lens.position.x, lens.position.y, lens.position.z] : null,
      pos: [e.pos.x, e.pos.y, e.pos.z],
      distPlayer: Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z),
      spec: {
        noShoot: !!e.spec.noShoot,
        fireMin: e.spec.fireMin,
        fireMax: e.spec.fireMax,
        prefDist: e.spec.prefDist,
        hover: e.spec.hover,
        pickMinDepth: e.spec.pickMinDepth,
        pickWeightEarly: e.spec.pickWeightEarly,
        pickWeightLate: e.spec.pickWeightLate,
        maxAlive: e.spec.maxAlive,
        lockTime: e.spec.lockTime,
        impactRadius: e.spec.impactRadius,
        impactBlockDamage: e.spec.impactBlockDamage,
        impactPlayerDamage: e.spec.impactPlayerDamage,
        impactStagger: e.spec.impactStagger,
        warningTime: e.spec.warningTime,
        lensMult: e.spec.lensMult,
      },
    };
  }, id);
}

async function spawnWatcher(page, dx = 0, dz = -18, hover = 14) {
  return page.evaluate(({ dx, dz, hover }) => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    const p = g.player.pos;
    const x = p.x + dx;
    const z = p.z + dz;
    const gy = g.world.groundHeightAt(x, z);
    const id = B.spawnEnemy('watcher', x, gy + hover, z);
    const e = g.enemies.enemies.find((en) => en.id === id);
    window.__watcherRef = e;
    return { id, x, y: gy + hover, z, groundY: gy, player: [p.x, p.y, p.z] };
  }, { dx, dz, hover });
}

async function suppressAmbient(page) {
  return page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    g.enemies._ensureLiveSectionPressure = () => {};
    if (g.districts) g.districts.setEnabled(false);
    g.enemies.spawnTimer = 999999;
    for (let i = g.enemies.pending.length - 1; i >= 0; i--) g.enemies._removePending(i, false);
    return true;
  });
}

async function installSpy(page) {
  return page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    window.__strikeSpy = [];
    if (!g.__watcherOrigExplode) {
      g.__watcherOrigExplode = g.enemyExplode.bind(g);
      g.enemyExplode = function (pos, opts = {}) {
        window.__strikeSpy.push({
          t: g.enemies.time,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          radius: opts.radius,
          blockDamage: opts.blockDamage,
          playerDamage: opts.playerDamage,
          color: opts.color,
          death: !!opts.death,
        });
        return g.__watcherOrigExplode(pos, opts);
      };
    }
    return true;
  });
}

async function snap(page) {
  return page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = window.__watcherRef || g.enemies.enemies.find((en) => en.typeId === 'watcher');
    const ringChildren = g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing);
    const visible = ringChildren.filter((c) => c.visible);
    const st = e && e.watcher;
    if (!st) {
      return {
        hasWatcher: false,
        ringVisible: visible.length,
        ringTotal: ringChildren.length,
        rings: visible.map((r) => ({ x: r.position.x, y: r.position.y, z: r.position.z, sx: r.scale.x })),
        spy: window.__strikeSpy ? window.__strikeSpy.slice() : [],
        health: g.player.health,
        player: [g.player.pos.x, g.player.pos.y, g.player.pos.z],
        watcherAlive: g.enemies.enemies.filter((en) => en.alive && en.typeId === 'watcher').length,
      };
    }
    return {
      hasWatcher: true,
      id: e.id,
      alive: e.alive,
      pos: [e.pos.x, e.pos.y, e.pos.z],
      yaw: e.yaw,
      scale: e.scale,
      hp: e.hp,
      phase: st.phase,
      timer: st.timer,
      lockT: st.lockT,
      lockDur: st.lockDur,
      strikeT: st.strikeT,
      strikeCount: st.strikeCount,
      explosionCount: st.explosionCount,
      cancelled: st.cancelled,
      cancelledImpacts: st.cancelledImpacts,
      marker:
        st.marker && st.marker.mesh
          ? {
              x: st.marker.mesh.position.x,
              y: st.marker.mesh.position.y,
              z: st.marker.mesh.position.z,
              sx: st.marker.mesh.scale.x,
              opacity: st.marker.mat.opacity,
            }
          : null,
      markerX: st.markerX,
      markerY: st.markerY,
      markerZ: st.markerZ,
      impacts: st.impacts
        ? st.impacts.map((imp) => ({
            x: imp.x,
            gy: imp.gy,
            z: imp.z,
            delay: imp.delay,
            warnDur: imp.warnDur,
            detonateAt: imp.detonateAt,
            done: imp.done,
            ring:
              imp.ring && imp.ring.mesh
                ? {
                    x: imp.ring.mesh.position.x,
                    y: imp.ring.mesh.position.y,
                    z: imp.ring.mesh.position.z,
                    sx: imp.ring.mesh.scale.x,
                    opacity: imp.ring.mat.opacity,
                  }
                : null,
          }))
        : null,
      ringVisible: visible.length,
      ringTotal: ringChildren.length,
      rings: visible.map((r) => ({ x: r.position.x, y: r.position.y, z: r.position.z, sx: r.scale.x })),
      spy: window.__strikeSpy ? window.__strikeSpy.slice() : [],
      health: g.player.health,
      player: [g.player.pos.x, g.player.pos.y, g.player.pos.z],
      watcherAlive: g.enemies.enemies.filter((en) => en.alive && en.typeId === 'watcher').length,
      enemyCount: g.enemies.enemies.length,
    };
  });
}

const isStrikeBlast = (b) => !b.death && b.radius === 2.9 && b.playerDamage === 10 && b.blockDamage === 70;

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const pageErrors = [];
let page;
try {
  page = await browser.newPage();
  page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(`console: ${msg.text()}`);
  });

  await page.goto(URL);
  await page.waitForFunction(() => window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady, null, { timeout: 30000 });
  await page.evaluate(() => {
    window.__BREAKPOINT__.setDifficulty('medium');
    window.__BREAKPOINT__.start();
    window.__BREAKPOINT__.game.enemies._ensureLiveSectionPressure = () => {};
    if (window.__BREAKPOINT__.game.districts) window.__BREAKPOINT__.game.districts.setEnabled(false);
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await suppressAmbient(page);
  await installSpy(page);

  // ---------------------------------------------------------------------
  // 1. Spawn + procedural mesh + def fields
  // ---------------------------------------------------------------------
  console.log('\n[1] WATCHER spawn + mesh');
  const info = await spawnWatcher(page, 0, -18, 14);
  check(info.id > 0, 'spawnEnemy returned watcher id', `id=${info.id}`);
  const mesh = await findWatcherInfo(page, info.id);
  check(mesh.found && mesh.typeId === 'watcher' && mesh.isExpansion, 'watcher registered as expansion enemy');
  check(mesh.total <= 32, 'procedural mesh stays within primitive budget', `meshes=${mesh.meshes} sprites=${mesh.sprites} total=${mesh.total}`);
  check(mesh.rotors === 2 && mesh.hasStrobe && mesh.hasEyeGlow && mesh.hasEngineGlow, 'wide-wing rotors, red lens glow, underside strobe, engine glow present');
  check(mesh.eyeEmissiveHex === 0xff3326 && mesh.eyeEmissiveIntensity >= 3, 'targeting lens is red/emissive', `hex=0x${mesh.eyeEmissiveHex.toString(16)}`);
  check(!!mesh.lensPos && Math.abs(mesh.lensPos[2] + 0.66) < 0.01 && Math.abs(mesh.lensPos[0]) < 0.001, 'front lens sits at documented local offset', `lens=${JSON.stringify(mesh.lensPos)}`);
  check(mesh.scale === 1.35 && mesh.spec.prefDist === 24 && mesh.spec.hover === 14, 'scale/prefDist/hover match spec', `scale=${mesh.scale}`);
  check(mesh.spec.noShoot && mesh.spec.fireMin === 99 && mesh.spec.fireMax === 99, 'custom strike attack instead of base fire');
  check(
    mesh.spec.pickMinDepth === 0.34 &&
      mesh.spec.pickWeightEarly === 0.008 &&
      mesh.spec.pickWeightLate === 0.035 &&
      mesh.spec.maxAlive === 2,
    'ambient roster gating fields set',
    JSON.stringify({ min: mesh.spec.pickMinDepth, early: mesh.spec.pickWeightEarly, late: mesh.spec.pickWeightLate, cap: mesh.spec.maxAlive }),
  );
  check(mesh.distPlayer >= 12 && mesh.distPlayer <= 26 && mesh.pos[1] >= 10, 'spawned ~18 m ahead and high above', `dist=${mesh.distPlayer.toFixed(1)} y=${mesh.pos[1].toFixed(2)}`);
  let s = await snap(page);
  check(s.phase === 'idle' && s.timer > 0.8 && s.timer <= 2.0, 'starts idle with first-strike delay', `timer=${s.timer.toFixed(2)}`);
  check(s.ringVisible === 0 && s.ringTotal === 0, 'no rings before first lock');

  // ---------------------------------------------------------------------
  // 2. Lock marker, moving target tracking, warning rings, impacts, cooldown
  // ---------------------------------------------------------------------
  console.log('\n[2] Strike cycle');
  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'lock' && e.watcher.marker);
    },
    null,
    { timeout: 5000 },
  );
  s = await snap(page);
  check(s.phase === 'lock' && !!s.marker, 'tracking marker appears at lock start');
  check(s.ringVisible === 1 && s.ringTotal === 1, 'exactly one pooled tracking ring is active', `visible=${s.ringVisible} total=${s.ringTotal}`);
  const lockPlayer = s.player;
  const ground1 = await page.evaluate(({ x, z }) => {
    const g = window.__BREAKPOINT__.game;
    return { y: g.world.groundHeightAt(x, z) + 0.07, loaded: g.world.isLoadedAt(x, z) };
  }, { x: lockPlayer[0], z: lockPlayer[2] });
  check(
    Math.abs(s.marker.x - lockPlayer[0]) < 0.3 && Math.abs(s.marker.z - lockPlayer[2]) < 0.3 && Math.abs(s.marker.y - ground1.y) < 0.15,
    'marker sits on loaded ground under the target',
    `marker=[${s.marker.x.toFixed(2)},${s.marker.y.toFixed(2)},${s.marker.z.toFixed(2)}] target=[${lockPlayer[0].toFixed(2)},${lockPlayer[2].toFixed(2)}]`,
  );

  const newX = lockPlayer[0] + 4;
  const newZ = lockPlayer[2] - 3;
  await page.evaluate(({ x, z }) => window.__BREAKPOINT__.setPlayer(x, z), { x: newX, z: newZ });
  await page.waitForTimeout(160);
  s = await snap(page);
  check(s.phase === 'lock', 'still in lock phase after target move');
  check(
    Math.abs(s.marker.x - newX) < 0.35 && Math.abs(s.marker.z - newZ) < 0.35,
    'tracking marker follows moving target during lock',
    `marker=[${s.marker.x.toFixed(2)},${s.marker.z.toFixed(2)}] target=[${newX.toFixed(2)},${newZ.toFixed(2)}]`,
  );

  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'strike' && e.watcher.impacts && e.watcher.impacts.length === 3);
    },
    null,
    { timeout: 3500 },
  );
  const strikeSnap = await snap(page);
  const impacts = strikeSnap.impacts;
  check(impacts && impacts.length === 3, 'strike commits a cluster of 3 delayed impacts');
  check(strikeSnap.ringVisible === 3 && strikeSnap.ringTotal === 3, '3 warning rings active during strike', `visible=${strikeSnap.ringVisible}`);
  const center = impacts[0];
  check(
    Math.abs(center.x - newX) < 0.4 && Math.abs(center.z - newZ) < 0.4,
    'center impact locks onto the final marked point',
    `center=[${center.x.toFixed(2)},${center.z.toFixed(2)}] target=[${newX.toFixed(2)},${newZ.toFixed(2)}]`,
  );
  const off1 = Math.hypot(impacts[1].x - center.x, impacts[1].z - center.z);
  const off2 = Math.hypot(impacts[2].x - center.x, impacts[2].z - center.z);
  check(off1 >= 2.4 && off1 <= 3.3 && off2 >= 2.4 && off2 <= 3.3, 'offset impacts sit ~2.5-3.2 m around the centre', `off1=${off1.toFixed(2)} off2=${off2.toFixed(2)}`);
  check(
    impacts[0].delay === 0 && Math.abs(impacts[1].delay - 0.18) < 1e-6 && Math.abs(impacts[2].delay - 0.36) < 1e-6,
    'impact stagger is 0 / 0.18 / 0.36 s',
  );
  check(
    impacts.every((imp) => imp.warnDur >= 0.55 && imp.warnDur <= 0.75 && imp.ring && Math.abs(imp.ring.x - imp.x) < 1e-6 && Math.abs(imp.ring.z - imp.z) < 1e-6 && Math.abs(imp.ring.y - (imp.gy + 0.07)) < 1e-6),
    'each impact owns a grounded warning ring',
  );
  check(strikeSnap.timer > 0.5, 'cooldown timer already running during strike', `timer=${strikeSnap.timer.toFixed(2)}`);
  const groundYOk = await page.evaluate(({ pts }) => {
    const world = window.__BREAKPOINT__.game.world;
    return pts.every((p) => Math.abs(world.groundHeightAt(p.x, p.z) - p.gy) < 0.001);
  }, { pts: impacts.map((i) => ({ x: i.x, z: i.z, gy: i.gy })) });
  check(groundYOk, 'impact ground heights resolved from terrain');

  const ring0Start = impacts[0].ring.sx;
  const healthBeforeStrike = strikeSnap.health;
  await page.waitForTimeout(170);
  const mid = await snap(page);
  if (mid.phase === 'strike' && mid.impacts && mid.impacts[0].ring) {
    check(mid.impacts[0].ring.sx < ring0Start * 0.94, 'warning ring shrinks toward detonation', `start=${ring0Start.toFixed(2)} mid=${mid.impacts[0].ring.sx.toFixed(2)}`);
  } else {
    check(false, 'warning ring still present mid-warning');
  }

  await page.waitForFunction(() => window.__strikeSpy.filter((b) => !b.death && b.radius === 2.9 && b.playerDamage === 10).length >= 3, null, { timeout: 3500 });
  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'idle' && e.watcher.strikeCount === 1 && e.watcher.impacts === null);
    },
    null,
    { timeout: 2000 },
  );
  const done = await snap(page);
  const strikeBlasts = done.spy.filter(isStrikeBlast);
  check(strikeBlasts.length === 3, '3 strike explosions fired', `count=${strikeBlasts.length}`);
  check(
    strikeBlasts.every((b) => b.radius === 2.9 && b.blockDamage === 70 && b.playerDamage === 10 && b.color === 16734794),
    'enemyExplode uses radius 2.9, blockDamage 70, playerDamage 10, projectileColor',
    JSON.stringify(strikeBlasts[0] && { r: strikeBlasts[0].radius, b: strikeBlasts[0].blockDamage, p: strikeBlasts[0].playerDamage, c: strikeBlasts[0].color }),
  );
  for (let i = 0; i < 3; i++) {
    const imp = impacts[i];
    const match = strikeBlasts.some((b) => Math.abs(b.x - imp.x) < 0.01 && Math.abs(b.y - imp.gy) < 0.01 && Math.abs(b.z - imp.z) < 0.01);
    check(match, `impact ${i} detonated at its marked ground point`);
  }
  const t0 = strikeBlasts[0].t;
  const gap1 = strikeBlasts[1].t - t0;
  const gap2 = strikeBlasts[2].t - t0;
  check(Math.abs(gap1 - 0.18) < 0.11 && Math.abs(gap2 - 0.36) < 0.15, 'detonations are staggered ~0.18 s apart', `gap1=${gap1.toFixed(3)} gap2=${gap2.toFixed(3)}`);
  check(done.ringVisible === 0 && done.ringTotal === 0, 'markers and warning rings removed after detonation', `visible=${done.ringVisible} total=${done.ringTotal}`);
  check(done.health < healthBeforeStrike - 0.5, 'player standing in the zone takes impact damage', `health ${healthBeforeStrike.toFixed(1)} -> ${done.health.toFixed(1)}`);
  check(done.phase === 'idle' && done.strikeCount === 1, 'watcher returns to idle after strike');
  check(done.timer > 1.0, 'cooldown timer remains after strike resolves', `timer=${done.timer.toFixed(2)}`);
  await page.waitForTimeout(650);
  const later = await snap(page);
  check(
    later.phase === 'idle' && later.strikeCount === 1 && later.spy.filter(isStrikeBlast).length === 3 && later.ringVisible === 0,
    'no overlapping strike starts while recharging',
    `phase=${later.phase} strikes=${later.strikeCount} blasts=${later.spy.filter(isStrikeBlast).length}`,
  );

  // ---------------------------------------------------------------------
  // 3. Red lens weak point
  // ---------------------------------------------------------------------
  console.log('\n[3] Weak point modifier');
  const weak = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = window.__watcherRef;
    const scale = e.scale;
    const yaw = e.yaw;
    const lens = {
      x: e.pos.x - Math.sin(yaw) * 0.66 * scale,
      y: e.pos.y - 0.02 * scale,
      z: e.pos.z - Math.cos(yaw) * 0.66 * scale,
    };
    const body = { x: e.pos.x, y: e.pos.y, z: e.pos.z };
    const far = { x: e.pos.x + 2.5, y: e.pos.y + 0.2, z: e.pos.z };
    const plugin = e.expPlugin;
    const multLens = plugin.modifyDamage(g.enemies, e, 10, lens, null, false);
    const multBody = plugin.modifyDamage(g.enemies, e, 10, body, null, false);
    const multFar = plugin.modifyDamage(g.enemies, e, 10, far, null, false);
    const multBlastLens = plugin.modifyDamage(g.enemies, e, 10, lens, null, true);
    const hp0 = e.hp;
    g.enemies.damageEnemy(e, 10, null, lens);
    const lensDmg = hp0 - e.hp;
    e.hp = hp0;
    g.enemies.damageEnemy(e, 10, null, body);
    const bodyDmg = hp0 - e.hp;
    e.hp = hp0;
    return { multLens, multBody, multFar, multBlastLens, lensDmg, bodyDmg, hp0, hpAfter: e.hp, alive: e.alive };
  });
  check(Math.abs(weak.multLens - 1.65) < 0.02 && weak.multBody === 1 && weak.multFar === 1, 'lens offset returns ~1.65x, body/far return 1x', JSON.stringify({ lens: weak.multLens, body: weak.multBody, far: weak.multFar }));
  check(Math.abs(weak.multBlastLens - 1.65) < 0.02, 'lens modifier also covers blast damage directly on the lens');
  check(Math.abs(weak.lensDmg - 16.5) < 0.2 && Math.abs(weak.bodyDmg - 10) < 0.2, 'damageEnemy applies lens multiplier end-to-end', `lens=${weak.lensDmg.toFixed(2)} body=${weak.bodyDmg.toFixed(2)}`);
  check(weak.alive && Math.abs(weak.hpAfter - weak.hp0) < 0.001, 'weak-point probe leaves watcher alive with restored hp');

  // clean up watcher A before reset tests
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = window.__watcherRef;
    g.enemies.damageEnemy(e, 99999, null, { x: e.pos.x, y: e.pos.y, z: e.pos.z });
    window.__strikeSpy.length = 0;
  });
  await page.waitForTimeout(120);

  // ---------------------------------------------------------------------
  // 4. Reset/restart cleanup while strike rings are active
  // ---------------------------------------------------------------------
  console.log('\n[4] Reset/restart cleanup');
  const infoB = await spawnWatcher(page, 0, -18, 14);
  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'strike' && e.watcher.impacts && e.watcher.impacts.length === 3);
    },
    null,
    { timeout: 5000 },
  );
  let active = await snap(page);
  check(active.ringVisible === 3 && active.ringTotal === 3, 'rings active before restart', `visible=${active.ringVisible} total=${active.ringTotal}`);
  await page.evaluate(() => {
    window.__BREAKPOINT__.start();
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await suppressAmbient(page);
  await page.evaluate(() => {
    window.__strikeSpy.length = 0;
  });
  await page.waitForTimeout(350);
  const afterReset = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const ringChildren = g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing);
    const sceneRings = [];
    g.scene.traverse((o) => {
      if (o.userData && o.userData.watcherRing) sceneRings.push(o.visible);
    });
    return {
      state: g.state,
      enemies: g.enemies.enemies.length,
      pending: g.enemies.pending.length,
      ringGroup: ringChildren.length,
      sceneRingTotal: sceneRings.length,
      sceneRingVisible: sceneRings.filter(Boolean).length,
      spy: window.__strikeSpy.slice(),
    };
  });
  check(afterReset.state === 'playing' && afterReset.enemies === 0, 'restart resets enemy system', `enemies=${afterReset.enemies}`);
  check(afterReset.ringGroup === 0 && afterReset.sceneRingTotal === 0 && afterReset.sceneRingVisible === 0, 'onReset removes/disposes all pooled and active rings', `group=${afterReset.ringGroup} scene=${afterReset.sceneRingTotal}`);
  check(afterReset.spy.length === 0, 'no lingering impacts from cancelled pre-reset strike', `spy=${afterReset.spy.length}`);

  // ---------------------------------------------------------------------
  // 5. Killing Watcher mid-lock cancels pending strike, removes markers
  // ---------------------------------------------------------------------
  console.log('\n[5] Kill mid-lock cancellation');
  const infoC = await spawnWatcher(page, 0, -18, 14);
  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'lock' && e.watcher.marker);
    },
    null,
    { timeout: 5000 },
  );
  const lockC = await snap(page);
  check(lockC.phase === 'lock' && lockC.ringVisible === 1, 'marker active before mid-lock kill');
  const healthC = lockC.health;
  const killC = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = window.__watcherRef;
    g.enemies.damageEnemy(e, 99999, null, { x: e.pos.x, y: e.pos.y, z: e.pos.z });
    return { alive: e.alive };
  });
  check(killC.alive === false, 'watcher killed in lock phase');
  await page.waitForTimeout(140);
  const deadC = await snap(page);
  check(deadC.cancelled === true && deadC.cancelledImpacts === 3, 'onDeath cancels the pending 3-impact strike', `cancelled=${deadC.cancelled} pending=${deadC.cancelledImpacts}`);
  check(deadC.phase === 'dead' || deadC.phase === 'removed', 'watcher state marked dead/removed', `phase=${deadC.phase}`);
  check(deadC.marker === null && deadC.impacts === null, 'marker and impact timers cleared');
  check(deadC.ringVisible === 0 && deadC.ringTotal === 0, 'marker/rings removed immediately on death', `visible=${deadC.ringVisible} total=${deadC.ringTotal}`);
  check(deadC.watcherAlive === 0 && deadC.enemyCount === 0, 'dead watcher removed from enemy list');
  await page.waitForTimeout(2700);
  const postC = await snap(page);
  const strikeC = postC.spy.filter(isStrikeBlast);
  check(strikeC.length === 0, 'no strike explosions occur past the original lock/impact time', `count=${strikeC.length}`);
  check(postC.health === healthC, 'no delayed damage to the player after cancellation', `health=${postC.health}`);
  check(postC.ringVisible === 0 && postC.ringTotal === 0, 'no rings reappear after cancellation');

  // ---------------------------------------------------------------------
  // 6. Killing Watcher mid-strike cancels remaining delayed impacts
  // ---------------------------------------------------------------------
  console.log('\n[6] Kill mid-strike cancellation');
  await page.evaluate(() => {
    window.__strikeSpy.length = 0;
  });
  const infoD = await spawnWatcher(page, 0, -18, 14);
  await page.waitForFunction(
    () => {
      const e = window.__watcherRef;
      return !!(e && e.watcher && e.watcher.phase === 'strike' && e.watcher.impacts && e.watcher.impacts.length === 3);
    },
    null,
    { timeout: 5000 },
  );
  const strikeD = await snap(page);
  check(strikeD.ringVisible === 3, '3 warning rings active before mid-strike kill');
  const healthD = strikeD.health;
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const e = window.__watcherRef;
    g.enemies.damageEnemy(e, 99999, null, { x: e.pos.x, y: e.pos.y, z: e.pos.z });
  });
  await page.waitForTimeout(140);
  const deadD = await snap(page);
  check(deadD.cancelled === true && deadD.cancelledImpacts === 3, 'onDeath cancels all 3 scheduled impacts', `pending=${deadD.cancelledImpacts}`);
  check(deadD.ringVisible === 0 && deadD.ringTotal === 0, 'warning rings removed mid-strike on death');
  await page.waitForTimeout(1350);
  const postD = await snap(page);
  check(postD.spy.filter(isStrikeBlast).length === 0, 'remaining impacts never detonate after mid-strike death', `blasts=${postD.spy.filter(isStrikeBlast).length}`);
  check(postD.health === healthD, 'no delayed damage after mid-strike death', `health=${postD.health}`);
  check(postD.ringVisible === 0 && postD.ringTotal === 0, 'no rings remain after mid-strike death');

  // ---------------------------------------------------------------------
  // 7. Ambient roster reachability + maxAlive cap
  // ---------------------------------------------------------------------
  console.log('\n[7] Ambient pick reachability + cap');
  const ambient = await page.evaluate(() => {
    const B = window.__BREAKPOINT__;
    const g = B.game;
    const en = g.enemies;
    const world = g.world;
    const span = world.zMax - world.target.z;
    const sampleAt = (depth, n) => {
      const z = world.zMax - depth * span;
      B.setPlayer(0, z);
      let count = 0;
      for (let i = 0; i < n; i++) if (en._pickType() === 'watcher') count++;
      return { depth, z, count, n, loaded: world.isLoadedAt(0, z) };
    };
    const mid = sampleAt(0.45, 4000);
    const late = sampleAt(0.8, 4000);
    const z = world.zMax - 0.8 * span;
    const gy = world.groundHeightAt(0, z);
    const w1 = B.spawnEnemy('watcher', 20, gy + 14, z);
    const w2 = B.spawnEnemy('watcher', -20, gy + 14, z);
    let capCount = 0;
    for (let i = 0; i < 2500; i++) if (en._pickType() === 'watcher') capCount++;
    for (const e of en.enemies) {
      if (e.typeId === 'watcher' && e.alive) en._despawnEnemy(e);
    }
    return { mid, late, w1, w2, capCount, aliveAfter: en.enemies.filter((e) => e.alive && e.typeId === 'watcher').length };
  });
  check(ambient.mid.loaded && ambient.late.loaded, 'sampled depths are loaded chunks');
  check(ambient.mid.count > 0, 'watcher reachable in ambient roster near min depth (0.45)', `${ambient.mid.count}/${ambient.mid.n}`);
  check(ambient.late.count > ambient.mid.count, 'watcher weight rises later on the route (0.8 > 0.45)', `${ambient.late.count}/${ambient.late.n} vs ${ambient.mid.count}/${ambient.mid.n}`);
  check(ambient.w1 > 0 && ambient.w2 > 0 && ambient.capCount === 0, 'maxAlive=2 cap blocks a third ambient watcher', `capPick=${ambient.capCount}`);
  await page.waitForTimeout(160);
  const finalRings = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return {
      visible: g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing && c.visible).length,
      total: g.enemies.group.children.filter((c) => c.userData && c.userData.watcherRing).length,
    };
  });
  check(finalRings.visible === 0 && finalRings.total === 0, 'ambient watcher despawn cleaned its rings', `visible=${finalRings.visible} total=${finalRings.total}`);

  // ---------------------------------------------------------------------
  // 8. Console/page errors
  // ---------------------------------------------------------------------
  console.log('\n[8] Runtime errors');
  check(pageErrors.length === 0, 'zero console/page errors', pageErrors.slice(0, 3).join(' | '));
} catch (err) {
  failures++;
  console.error(`\nTEST THREW: ${err && err.stack ? err.stack : err}`);
} finally {
  if (page) await page.close().catch(() => {});
  await browser.close().catch(() => {});
}

console.log(`\nSummary: ${checks - failures}/${checks} checks passed (${failures} failed)`);
if (failures > 0) process.exit(1);
