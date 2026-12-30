// Playwright verification for the NULL DRONE expansion enemy.
// Run after `npm run build`: node tests/expansions/null.test.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';

const EXE =
  '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const URL = pathToFileURL(path.resolve(HERE, '../../index.html')).href;

const browser = await chromium.launch({
  headless: true,
  executablePath: EXE,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') pageErrors.push('CONSOLE ' + m.text());
});

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
};

try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 120; i++) {
    if (await page.evaluate(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady))) break;
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
    bp.game.enemies._ensureLiveSectionPressure = () => {};
    if (bp.game.districts) bp.game.districts.setEnabled(false);
  });
  await page.waitForTimeout(450);

  const data = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const checks = [];
    const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });

    // Keep the arena deterministic: drop the opening wave and stop ambient spawns.
    while (g.enemies.pending.length) g.enemies._removePending(0, false);
    g.enemies.spawnTimer = 99999;

    // ---- 1. ambient roster reachability + def tuning -------------------------
    const defProbe = g.enemies._pickType;
    const targetZ = g.world.target.z;
    const zMid = g.world.zMax - 0.9 * (g.world.zMax - targetZ);
    bp.setPlayer(0, zMid, 0, 0);
    const depthMid = g.enemies._routeDepth();
    let nullPicks = 0;
    for (let i = 0; i < 3000; i++) if (defProbe.call(g.enemies) === 'null') nullPicks++;
    add('ambient roster can pick null at depth~0.9', nullPicks > 0, `depth=${depthMid.toFixed(2)} picks=${nullPicks}/3000`);

    const px = 0;
    const pz = 63.2;
    bp.setPlayer(px, pz, 0, 0);

    // ---- 2. spawn ~10 m ahead, bubble visible and follows --------------------
    const id = bp.spawnEnemy('null', px, null, pz - 10);
    const e = g.enemies.enemies.find((x) => x.id === id);
    add('null spawns', !!e && e.typeId === 'null', e ? `id=${e.id}` : 'missing');
    if (!e) return { checks, fatal: 'spawn failed' };
    const spec = e.spec;
    add(
      'def ambient fields tuned',
      spec.pickMinDepth === 0.32 &&
        spec.pickWeightEarly === 0.008 &&
        spec.pickWeightLate === 0.035 &&
        spec.maxAlive === 2 &&
        spec.noShoot === true,
      `minDepth=${spec.pickMinDepth} w=${spec.pickWeightEarly}/${spec.pickWeightLate} cap=${spec.maxAlive} noShoot=${spec.noShoot}`,
    );
    await wait(450);
    const bubbles = () => g.enemies.group.children.filter((c) => c.name === 'null-aura');
    const st = e.expNull;
    const bubble = st && st.bubble;
    const outer = bubble && bubble.children[0];
    const r = outer ? outer.scale.x * 0.19 : 0;
    add('aura bubble created in scene', !!bubble && bubbles().length === 1 && bubble.visible === true, `bubbles=${bubbles().length} children=${bubble ? bubble.children.length : 0}`);
    add('aura shell radius ~13 m, additive wireframe', !!outer && Math.abs(r - 13) < 0.05 && outer.material.wireframe === true && outer.material.transparent === true && outer.material.opacity > 0.02, `r=${r.toFixed(2)} opacity=${outer ? outer.material.opacity.toFixed(3) : 'n/a'}`);
    const bubbleFollow = bubble && Math.hypot(bubble.position.x - e.pos.x, bubble.position.y - e.pos.y, bubble.position.z - e.pos.z) < 0.01;
    add('bubble follows enemy', bubbleFollow, `bubble=${bubble ? bubble.position.toArray().map((v) => v.toFixed(2)) : ''} enemy=${e.pos.toArray().map((v) => v.toFixed(2))}`);

    const distP = Math.hypot(e.pos.x - g.player.pos.x, e.pos.y - g.player.pos.y, e.pos.z - g.player.pos.z);
    add('player starts inside aura (<13 m)', distP <= 13, `dist=${distP.toFixed(2)}`);

    // ---- 3. jetpack regen blocked inside aura + overlay ---------------------
    g.player.jetFuel = 50;
    g.player.jetRegenDelay = 0;
    await wait(150);
    const fuel0 = g.player.jetFuel;
    await wait(450);
    const fuel1 = g.player.jetFuel;
    const overlay = document.getElementById('null-jam-overlay');
    add('fuel does NOT regenerate inside aura', Math.abs(fuel1 - fuel0) < 0.06, `f0=${fuel0.toFixed(2)} f1=${fuel1.toFixed(2)} delay=${g.player.jetRegenDelay.toFixed(2)}`);
    add('jetRegenDelay held >0 inside aura', g.player.jetRegenDelay > 0.1, `delay=${g.player.jetRegenDelay.toFixed(3)}`);
    add('amber overlay active while jammed', !!overlay && overlay.classList.contains('is-active') && getComputedStyle(overlay).display === 'block', overlay ? `class=${overlay.className} display=${getComputedStyle(overlay).display}` : 'missing');

    // ---- 4. deployables jammed inside aura ----------------------------------
    bp.giveSupport('turret', 1);
    bp.setPlayer(px, pz, -0.32, 0);
    bp.selectSupport('turret');
    const turretOk = bp.deploySupport();
    bp.giveSupport('decoy', 1);
    bp.setPlayer(px, pz, 0.34, 0);
    bp.selectSupport('decoy');
    const decoyOk = bp.deploySupport();
    bp.setPlayer(px, pz, 0, 0);
    add('turret + decoy deployed near Null', !!turretOk && !!decoyOk, `turret=${turretOk} decoy=${decoyOk}`);
    const turret = g.deployables.list.find((d) => d.kind === 'turret');
    const decoy = g.deployables.list.find((d) => d.kind === 'decoy');
    await wait(150);
    const dTurret = turret ? turret.pos.distanceTo(e.pos) : -1;
    const dDecoy = decoy ? decoy.pos.distanceTo(e.pos) : -1;
    add('deployables are inside aura', dTurret <= 13 && dDecoy <= 13, `turret=${dTurret.toFixed(2)} decoy=${dDecoy.toFixed(2)}`);
    const tJam = turret ? turret.jamT : 0;
    const dJam = decoy ? decoy.jamT : 0;
    add('deployables get jamT refreshed inside aura', tJam > 0.1 && dJam > 0.1, `turret.jamT=${tJam.toFixed(3)} decoy.jamT=${dJam.toFixed(3)}`);
    const hpBefore = e.hp;
    const timer0 = turret ? turret.fireTimer : 0;
    await wait(550);
    const timer1 = turret ? turret.fireTimer : 0;
    const hpJam = e.hp;
    add('jammed turret stops firing (no damage)', Math.abs(hpJam - hpBefore) < 0.01 && Math.abs(timer1 - timer0) < 0.02, `hp ${hpBefore.toFixed(2)}->${hpJam.toFixed(2)} fireTimer ${timer0.toFixed(3)}->${timer1.toFixed(3)}`);

    const stillJammed = turret && decoy && turret.jamT > 0.1 && decoy.jamT > 0.1;
    const aggroJammed = decoy ? g.deployables.pickAggroTarget(e, g.player) : 'none';
    add('pickAggroTarget ignores jammed support/decoy', stillJammed && aggroJammed === null, `jamT=${turret ? turret.jamT.toFixed(2) : 0}/${decoy ? decoy.jamT.toFixed(2) : 0} picked=${aggroJammed && aggroJammed.kind}`);
    if (turret && decoy) {
      turret.jamT = 0;
      const pickedTurret = g.deployables.pickAggroTarget(e, g.player);
      decoy.jamT = 0;
      turret.jamT = 0.25;
      const pickedDecoy = g.deployables.pickAggroTarget(e, g.player);
      add(
        'unjammed deployables are targetable (control)',
        !!pickedTurret && pickedTurret.kind === 'turret' && !!pickedDecoy && pickedDecoy.kind === 'decoy',
        `unjammedTurret=${pickedTurret && pickedTurret.kind} unjammedDecoy=${pickedDecoy && pickedDecoy.kind}`,
      );
      await wait(90);
      add('decoy re-jammed next frame after probe', decoy.jamT > 0.1, `decoy.jamT=${decoy.jamT.toFixed(3)}`);
    }

    // ---- 5. dish weak point damage modifier ---------------------------------
    const dir = e.pos.clone().set(0, 0, 1);
    const s = e.scale;
    const bodyHit = e.pos.clone();
    bodyHit.y -= 0.35 * s;
    const hpB0 = e.hp;
    g.enemies.damageEnemy(e, 10, dir, bodyHit);
    const bodyDmg = hpB0 - e.hp;
    const cos = Math.cos(e.yaw);
    const sin = Math.sin(e.yaw);
    const lx = 0;
    const ly = 0.26;
    const lz = -0.54;
    const dishHit = e.pos.clone();
    dishHit.x += (lx * cos + lz * sin) * s;
    dishHit.y += ly * s;
    dishHit.z += (-lx * sin + lz * cos) * s;
    const hpD0 = e.hp;
    g.enemies.damageEnemy(e, 10, dir, dishHit);
    const dishDmg = hpD0 - e.hp;
    add('dish weak point ~1.6x vs body', Math.abs(bodyDmg - 10) < 0.01 && Math.abs(dishDmg / bodyDmg - 1.6) < 0.03, `body=${bodyDmg.toFixed(2)} dish=${dishDmg.toFixed(2)} ratio=${(dishDmg / bodyDmg).toFixed(2)}`);

    // ---- 6. player moves outside >13 m: regen resumes, overlay clears -------
    bp.setPlayer(px + 22, pz, 0, 0);
    g.player.jetFuel = 50;
    g.player.jetRegenDelay = 0;
    await wait(150);
    const outDist = Math.hypot(e.pos.x - g.player.pos.x, e.pos.y - g.player.pos.y, e.pos.z - g.player.pos.z);
    const out0 = g.player.jetFuel;
    await wait(400);
    const out1 = g.player.jetFuel;
    const overlayOut = document.getElementById('null-jam-overlay');
    add('fuel regenerates outside aura', outDist > 13 && out1 > out0 + 2, `dist=${outDist.toFixed(2)} fuel ${out0.toFixed(2)}->${out1.toFixed(2)}`);
    add('overlay cleared on leaving bubble', !overlayOut || !overlayOut.classList.contains('is-active'), overlayOut ? `class=${overlayOut.className} display=${getComputedStyle(overlayOut).display}` : 'removed');

    // ---- 7. move Null away from deployables: unjam -> turret fires ----------
    e.pos.set(0, 7, 38);
    e.vel.set(0, 0, 0);
    await wait(320);
    const jamOutT = turret ? turret.jamT : -1;
    const jamOutD = decoy ? decoy.jamT : -1;
    add('deployables outside aura are not jammed', jamOutT <= 0.001 && jamOutD <= 0.001, `turret.jamT=${jamOutT.toFixed(3)} decoy.jamT=${jamOutD.toFixed(3)}`);
    const hpOut0 = e.hp;
    await wait(600);
    const hpOut1 = e.hp;
    const aggroOut = decoy ? g.deployables.pickAggroTarget(e, g.player) : null;
    add('unjammed turret resumes firing (Null takes damage)', hpOut1 < hpOut0 - 1, `hp ${hpOut0.toFixed(2)}->${hpOut1.toFixed(2)}`);
    add('unjammed decoy is picked again by pickAggroTarget', !!aggroOut && aggroOut.kind === 'decoy', `picked=${aggroOut && aggroOut.kind}`);

    // ---- 8. kill Null: aura + jam + overlay clean up -------------------------
    bp.setPlayer(px, pz, 0, 0);
    e.pos.set(0, 7, pz - 9.7);
    e.vel.set(0, 0, 0);
    g.player.jetFuel = 50;
    g.player.jetRegenDelay = 0;
    await wait(180);
    const overlayKill = document.getElementById('null-jam-overlay');
    add('re-entered aura re-arms overlay/jam', !!overlayKill && overlayKill.classList.contains('is-active') && turret.jamT > 0.1 && decoy.jamT > 0.1, `overlay=${overlayKill && overlayKill.className} jamT=${turret ? turret.jamT.toFixed(2) : 0}/${decoy ? decoy.jamT.toFixed(2) : 0}`);
    const probePos = e.pos.clone();
    g.enemies.damageEnemy(e, 9999, dir, e.pos.clone());
    await wait(150);
    const overlayDead = document.getElementById('null-jam-overlay');
    add('Null dies', !e.alive, `alive=${e.alive}`);
    add('death removes bubble mesh', bubbles().length === 0 && e.expNull === null, `bubbles=${bubbles().length} expNull=${e.expNull}`);
    add('death clears overlay + deployable jam', (!overlayDead || !overlayDead.classList.contains('is-active')) && (turret ? turret.jamT : 0) === 0 && (decoy ? decoy.jamT : 0) === 0, `overlay=${overlayDead && overlayDead.className} jamT=${turret ? turret.jamT : 0}/${decoy ? decoy.jamT : 0}`);
    const probe = { alive: true, pos: probePos };
    const pickedAfterDeath = g.deployables.pickAggroTarget(probe, g.player);
    add('decoy targetable again after Null death', !!pickedAfterDeath && pickedAfterDeath.kind === 'decoy', `picked=${pickedAfterDeath && pickedAfterDeath.kind}`);
    add('player fuel regen resumes after Null death', await (async () => {
      g.player.jetFuel = 50;
      g.player.jetRegenDelay = 0;
      await wait(150);
      const a = g.player.jetFuel;
      await wait(350);
      const b = g.player.jetFuel;
      return b > a + 2;
    })(), `fuel=${g.player.jetFuel.toFixed(2)}`);

    // ---- 9. reset/restart cleans module DOM + bubbles -----------------------
    bp.setPlayer(px, pz, 0, 0);
    const id2 = bp.spawnEnemy('null', px, null, pz - 10);
    const e2 = g.enemies.enemies.find((x) => x.id === id2);
    await wait(260);
    const overlayPre = document.getElementById('null-jam-overlay');
    add('second Null arms overlay + bubble before restart', !!overlayPre && overlayPre.classList.contains('is-active') && bubbles().length === 1, `overlay=${overlayPre && overlayPre.className} bubbles=${bubbles().length}`);
    bp.start();
    await wait(300);
    add('restart removes overlay element + injected style', document.getElementById('null-jam-overlay') === null && document.getElementById('null-jam-style') === null, `overlay=${!!document.getElementById('null-jam-overlay')} style=${!!document.getElementById('null-jam-style')}`);
    add('restart removes aura bubbles', bubbles().length === 0, `bubbles=${bubbles().length}`);
    add('restart cleared enemy field and per-enemy state', g.enemies.enemies.length === 0 && !!e2 && e2.expNull === null, `enemies=${g.enemies.enemies.length} expNull=${e2 ? e2.expNull : 'missing'}`);

    return { checks, fatal: null };
  });

  for (const c of data.checks) check(c.name, c.ok, c.detail);
  if (data.fatal) check('fatal', false, data.fatal);
  check('no page/console errors', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
} catch (err) {
  check('test execution', false, err && err.stack ? err.stack : String(err));
} finally {
  await browser.close();
}

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  [${r.detail}]` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} checks passed`);
if (pageErrors.length) console.log('PAGE/CONSOLE ERRORS:', pageErrors.slice(0, 8));
process.exit(failed > 0 ? 1 : 0);
