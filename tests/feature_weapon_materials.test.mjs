// Weapon viewmodel material/texture lane.
// Verifies the procedural weapon material kit (src/weapon_materials.js) applied
// through src/launcher.js: all 7 viewmodels use shared textured/bump/roughness
// materials, accents + emissive patterns are preserved, textures stay bounded
// and cached, launcher reset/selection/ADS/flash behaviour is intact, FPS is
// sane, and each weapon is captured at hip + ADS into a contact sheet.
// Run after `npm run build`:  node tests/feature_weapon_materials.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PAGE_URL = pathToFileURL(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../index.html')).href;
const SHOT_DIR = '/tmp/bp_weapon_materials_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const VIEW = { width: 1280, height: 800 };

const WEAPON_IDS = ['rocket', 'nailer', 'grenade', 'seeker', 'laser', 'railgun', 'gravity'];
// Accent/emissive contract preserved from the original flat-material Launcher.
const ACCENTS = {
  rocket: { name: 'weapon:orange', emissive: 0xff4b0a, minIntensity: 0.35, also: ['weapon:lens'] },
  nailer: { name: 'weapon:amberPaint', emissive: 0xff7a14, minIntensity: 0.35, also: ['weapon:lens'] },
  grenade: { name: 'weapon:orange', emissive: 0xff4b0a, minIntensity: 0.35, also: ['weapon:hazard', 'weapon:lens'] },
  seeker: { name: 'weapon:violet', emissive: 0xa67dff, minIntensity: 2.5, also: ['weapon:violetPaint', 'weapon:violetDim'] },
  laser: { name: 'weapon:cyan', emissive: 0x4fe9ff, minIntensity: 2.5, also: ['weapon:cyanDim', 'weapon:copper'] },
  railgun: { name: 'weapon:amberHot', emissive: 0xffd48a, minIntensity: 2.5, also: ['weapon:copper'] },
  gravity: { name: 'weapon:violet', emissive: 0xa67dff, minIntensity: 2.5, also: ['weapon:violetDim', 'weapon:cyan'] },
};
const PATTERN_EMISSIVE = ['weapon:cyan', 'weapon:cyanDim', 'weapon:amberHot', 'weapon:violet', 'weapon:violetDim', 'weapon:lens'];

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
const page = await browser.newPage({ viewport: VIEW });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

const bootT0 = performance.now();
await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
const bootMs = Math.round(performance.now() - bootT0);
const bootState = await page.evaluate(() => window.__BREAKPOINT__.state());
check('boot reaches bootReady (<6000ms) with weapon kit generated', bootState.bootReady === true && bootMs < 6000, `boot=${bootMs}ms`);
check('debug API exposes unlockAll/selectWeapon/state', await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  return typeof bp.unlockAll === 'function' && typeof bp.selectWeapon === 'function' && typeof bp.state === 'function';
}));

// ---- start run, hide HUD/overlays for clean viewmodel captures ---------------
await page.evaluate(() => window.__BREAKPOINT__.setDifficulty('medium'));
await page.evaluate(() => window.__BREAKPOINT__.start());
await page.waitForTimeout(320);
await page.evaluate(() => {
  for (const sel of ['#hud', '#vignette', '#damage-vignette', '#low-health-fx', '#flash', '.overlay', '#death-screen', '#menu-screen', '#boss-panel', '#crosshair']) {
    document.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
  }
  const g = window.__BREAKPOINT__.game;
  const en = g.enemies;
  en._ensureLiveSectionPressure = () => {};
  g._updateEncounters = () => {};
  g._updateExpansionSpawns = () => {};
  g._updateWeaponSupplies = () => {};
  for (const e of [...en.enemies]) if (e.alive) en._despawnEnemy(e);
  en.pending.length = 0;
  en.spawnTimer = 99999;
  g.hurtPlayer = () => false;
});
const runState = await page.evaluate(() => window.__BREAKPOINT__.state());
check('run started (playing) before weapon inspection', runState.state === 'playing', `state=${runState.state}`);

// ---- unlock all weapons -----------------------------------------------------
const unlocked = await page.evaluate(() => {
  const bp = window.__BREAKPOINT__;
  bp.unlockAll();
  const g = bp.game;
  const ids = Object.keys(g.launcher.states);
  return { ids, owned: ids.map((id) => g.ownedWeapons.has(id)) };
});
check('unlockAll unlocks all 7 weapons', unlocked.ids.length === 7 && unlocked.owned.every(Boolean) && WEAPON_IDS.every((id) => unlocked.ids.includes(id)),
  `ids=${unlocked.ids.join(',')}`);

// ---- inspect all 7 viewmodels + shared kit ----------------------------------
const inspect = await page.evaluate(() => {
  const g = window.__BREAKPOINT__.game;
  const L = g.launcher;
  window.__laneMatsRef = L.mats;
  const allMats = new Map();
  const allTextures = new Map();
  const models = {};

  for (const id of Object.keys(L.models)) {
    const root = L.models[id].root;
    let meshes = 0, nonStandard = 0, noMap = 0, withBump = 0, withRough = 0, withMetal = 0, emissiveMeshes = 0, emissiveMapMeshes = 0, labelMeshes = 0;
    const mats = new Set();
    const textures = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      let mMap = false, mBump = false, mRough = false, mEmissive = false, mEmissiveMap = false;
      for (const mat of list) {
        const name = mat.name || mat.type;
        mats.add(name);
        if (!mat.isMeshStandardMaterial) { nonStandard++; continue; }
        allMats.set(name, mat);
        if (mat.map && mat.map.image) { mMap = true; textures.add(mat.map); }
        if (mat.bumpMap && mat.bumpMap.image) { mBump = true; textures.add(mat.bumpMap); }
        if (mat.roughnessMap && mat.roughnessMap.image) { mRough = true; textures.add(mat.roughnessMap); }
        if (mat.metalnessMap && mat.metalnessMap.image) { withMetal++; textures.add(mat.metalnessMap); }
        if (mat.emissive && mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0) {
          mEmissive = true;
          if (mat.emissiveMap && mat.emissiveMap.image) { mEmissiveMap = true; textures.add(mat.emissiveMap); }
        }
        if (name === 'weapon:label' && mat.map && mat.map.name === 'weapon:labelAtlas') labelMeshes++;
      }
      if (!mMap) noMap++;
      if (mBump) withBump++;
      if (mRough) withRough++;
      if (mEmissive) emissiveMeshes++;
      if (mEmissiveMap) emissiveMapMeshes++;
    });
    for (const t of textures) allTextures.set(t.name || t.uuid, t);
    const matsOut = {};
    for (const name of mats) {
      const m = L.mats;
      const key = Object.keys(m).find((k) => m[k].name === name);
      const mat = allMats.get(name);
      matsOut[name] = mat ? {
        key,
        color: mat.color ? mat.color.getHex() : null,
        emissive: mat.emissive ? mat.emissive.getHex() : null,
        emissiveIntensity: mat.emissiveIntensity ?? null,
        hasEmissiveMap: !!(mat.emissiveMap && mat.emissiveMap.image),
        emissiveMapName: mat.emissiveMap ? mat.emissiveMap.name : null,
        mapName: mat.map ? mat.map.name : null,
        hasBump: !!(mat.bumpMap && mat.bumpMap.image),
        hasRoughnessMap: !!(mat.roughnessMap && mat.roughnessMap.image),
        roughness: mat.roughness ?? null,
        metalness: mat.metalness ?? null,
      } : null;
    }
    models[id] = { meshes, nonStandard, noMap, withBump, withRough, withMetal, emissiveMeshes, emissiveMapMeshes, labelMeshes, mats: matsOut, textures: textures.size };
  }

  // Shared material reuse: how many material names appear on >=2 viewmodels.
  const matModels = {};
  for (const [id, info] of Object.entries(models)) for (const name of Object.keys(info.mats)) (matModels[name] ||= []).push(id);
  const sharedMats = Object.entries(matModels).filter(([, ids]) => ids.length >= 2).map(([name, ids]) => ({ name, count: ids.length }));
  const matUUIDs = new Map([...allMats.entries()].map(([name, m]) => [name, m.uuid]));
  const texList = [...allTextures.values()].map((t) => ({
    name: t.name,
    uuid: t.uuid,
    width: t.image ? t.image.width : 0,
    height: t.image ? t.image.height : 0,
    colorSpace: t.colorSpace,
  }));
  return {
    models,
    sharedMats,
    matUUIDs: Object.fromEntries(matUUIDs),
    textures: texList,
    matKeys: Object.keys(L.mats),
    matCount: allMats.size,
    texCount: allTextures.size,
    launcherStates: Object.keys(L.states),
  };
});

// Texture pixel statistics + memory footprint (bounded/procedural, not flat).
const texStats = await page.evaluate((texList) => {
  const g = window.__BREAKPOINT__.game;
  const L = g.launcher;
  const byName = new Map();
  const seen = new Set();
  for (const id of Object.keys(L.models)) {
    L.models[id].root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of list) {
        for (const slot of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          const t = mat[slot];
          if (t && t.image && !seen.has(t.uuid)) { seen.add(t.uuid); byName.set(t.name, t); }
        }
      }
    });
  }
  const stats = {};
  for (const info of texList) {
    const t = byName.get(info.name);
    if (!t) continue;
    const cv = t.image;
    const ctx = cv.getContext('2d');
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    const step = Math.max(1, Math.floor(Math.sqrt((cv.width * cv.height) / 6000)));
    let n = 0, sum = 0, sumSq = 0, min = 255, max = 0;
    const colors = new Set();
    for (let y = 0; y < cv.height; y += step) for (let x = 0; x < cv.width; x += step) {
      const i = (y * cv.width + x) * 4;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const l = r * 0.299 + gg * 0.587 + b * 0.114;
      n++; sum += l; sumSq += l * l;
      if (l < min) min = l;
      if (l > max) max = l;
      colors.add(((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4));
    }
    const mean = sum / n;
    stats[info.name] = {
      dims: [cv.width, cv.height],
      mean: +mean.toFixed(1),
      sd: +Math.sqrt(Math.max(0, sumSq / n - mean * mean)).toFixed(1),
      range: [Math.round(min), Math.round(max)],
      colors: colors.size,
      colorSpace: t.colorSpace,
      bytes: cv.width * cv.height * 4,
    };
  }
  return stats;
}, inspect.textures);

// ---- kit-level checks -------------------------------------------------------
const texNames = inspect.textures.map((t) => t.name).sort();
const EXPECT_TEX = [
  'weapon:coilAlbedo', 'weapon:coilBump', 'weapon:emissiveCoils', 'weapon:emissiveCore',
  'weapon:hazardStripes', 'weapon:labelAtlas', 'weapon:metalAlbedo', 'weapon:metalBump',
  'weapon:metalORM', 'weapon:paintAlbedo', 'weapon:paintBump', 'weapon:polymerAlbedo', 'weapon:polymerBump',
].sort();
check('viewmodels share bounded procedural texture kit (13 maps, <=14)', inspect.texCount === 13 && texNames.every((n, i) => n === EXPECT_TEX[i]),
  `count=${inspect.texCount} names=${texNames.join(',')}`);
const texDimsOk = inspect.textures.every((t) => t.width > 0 && t.height > 0 && t.width <= 512 && t.height <= 512);
const totalTexBytes = Object.values(texStats).reduce((a, s) => a + s.bytes, 0);
check('all weapon textures 256-512px and memory bounded (<=9MB)', texDimsOk && totalTexBytes <= 9 * 1024 * 1024, `total=${(totalTexBytes / (1024 * 1024)).toFixed(2)}MB`);
const flatTex = Object.entries(texStats).filter(([, s]) => s.sd < 5 || s.colors < 8);
check('every weapon texture carries real detail (sd>=5, >=8 quantized colors)', Object.keys(texStats).length === 13 && flatTex.length === 0,
  flatTex.map(([k, s]) => `${k} sd=${s.sd} colors=${s.colors}`).join('; ') || Object.entries(texStats).map(([k, s]) => `${k}:${s.dims[0]}x${s.dims[1]} sd${s.sd}`).join(' '));
const colorSpaceOk = ['weapon:metalAlbedo', 'weapon:polymerAlbedo', 'weapon:paintAlbedo', 'weapon:coilAlbedo', 'weapon:emissiveCoils', 'weapon:emissiveCore', 'weapon:hazardStripes', 'weapon:labelAtlas']
  .every((n) => texStats[n] && texStats[n].colorSpace === 'srgb') &&
  ['weapon:metalBump', 'weapon:metalORM', 'weapon:polymerBump', 'weapon:paintBump', 'weapon:coilBump'].every((n) => texStats[n] && texStats[n].colorSpace === '');
check('albedo/emissive maps are sRGB, bump/ORM are linear data maps', colorSpaceOk);

check('shared material kit reused across viewmodels (<=20 mats, >=8 shared by 2+ weapons)',
  inspect.matCount <= 20 && inspect.matCount >= 14 && inspect.sharedMats.length >= 8,
  `mats=${inspect.matCount} shared=${inspect.sharedMats.length} e.g. ${inspect.sharedMats.slice(0, 4).map((s) => `${s.name}x${s.count}`).join(',')}`);
const kitMats = Object.values(inspect.models).flatMap((m) => Object.entries(m.mats));
const kitBump = kitMats.filter(([, m]) => m && m.hasBump).length;
const kitRough = kitMats.filter(([, m]) => m && m.hasRoughnessMap).length;
const namedMats = new Map(kitMats.map(([n, m]) => [n, m]));
const allMapped = [...namedMats.values()].every((m) => m && m.mapName);
const bumpMats = [...namedMats.values()].filter((m) => m && m.hasBump).length;
const roughMats = [...namedMats.values()].filter((m) => m && m.hasRoughnessMap).length;
check('all kit materials use albedo detail maps (no flat colors) and most carry bump + ORM', allMapped && bumpMats >= 14 && roughMats >= 8,
  `kit=${namedMats.size} mapped=${[...namedMats.values()].filter((m) => m && m.mapName).length} bumpMats=${bumpMats} roughMats=${roughMats} meshSlots=${kitMats.length}`);

// ---- per-weapon material checks ---------------------------------------------
for (const id of WEAPON_IDS) {
  const info = inspect.models[id];
  if (!info) { check(`${id}: viewmodel present`, false); continue; }
  const exp = ACCENTS[id];
  const fill = info.meshes - info.noMap - info.nonStandard;
  const mats = info.mats;
  const accent = mats[exp.name];
  const accentOk = !!accent && accent.emissive === exp.emissive && accent.emissiveIntensity >= exp.minIntensity;
  const alsoOk = exp.also.every((n) => !!mats[n]);
  const patternOk = PATTERN_EMISSIVE.filter((n) => mats[n]).every((n) => {
    const m = mats[n];
    return m.hasEmissiveMap && ['weapon:emissiveCoils', 'weapon:emissiveCore'].includes(m.emissiveMapName);
  });
  const labelOk = info.labelMeshes === 1 && mats['weapon:label'] && mats['weapon:label'].mapName === 'weapon:labelAtlas';
  check(`${id}: high-detail standard materials cover viewmodel (map/bump/rough)`,
    info.meshes >= 15 && info.nonStandard === 0 && info.noMap === 0 && info.withBump >= Math.floor(info.meshes * 0.6) && info.withRough >= Math.floor(info.meshes * 0.25),
    `meshes=${info.meshes} mapped=${fill} bump=${info.withBump} rough=${info.withRough} metal=${info.withMetal} tex=${info.textures}`);
  check(`${id}: accent + emissive patterns preserved (${exp.name})`, accentOk && alsoOk && patternOk && info.emissiveMeshes >= 2,
    `accent=${accent ? '#' + (accent.emissive ?? 0).toString(16).padStart(6, '0') + '@' + accent.emissiveIntensity : 'missing'} emissiveMeshes=${info.emissiveMeshes} patterns=${PATTERN_EMISSIVE.filter((n) => mats[n]).join(',')}`);
  check(`${id}: designation label decal samples shared atlas`, !!labelOk, `labels=${info.labelMeshes}`);
}

// ---- selection + visibility -------------------------------------------------
const selection = await page.evaluate(async (ids) => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  bp.setPlayer(0, 62, 0.12, 0.03);
  const L = g.launcher;
  const res = {};
  if (L.current === ids[0]) {
    bp.selectWeapon(ids[1]);
    await new Promise((r) => setTimeout(r, 40));
  }
  for (const id of ids) {
    const ok = bp.selectWeapon(id);
    await new Promise((r) => setTimeout(r, 60));
    const visibleRoots = ids.filter((k) => L.models[k].root.visible);
    res[id] = {
      ok: !!ok,
      current: L.current,
      visibleRoots,
      flashVisible: ids.some((k) => L.models[k].flashSprite.visible),
      switchT: +L.switchT.toFixed(2),
    };
  }
  return res;
}, WEAPON_IDS);
for (const id of WEAPON_IDS) {
  const s = selection[id];
  check(`launcher selects ${id} and shows only its viewmodel`, s.ok && s.current === id && s.visibleRoots.length === 1 && s.visibleRoots[0] === id && !s.flashVisible,
    `current=${s.current} visible=${s.visibleRoots.join(',')}`);
}

// ---- hip/ADS captures + ADS behaviour for all 7 -----------------------------
const shots = [];
for (const id of WEAPON_IDS) {
  const hip = path.join(SHOT_DIR, `hip_${id}.png`);
  const ads = path.join(SHOT_DIR, `ads_${id}.png`);
  await page.evaluate(async (wid) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    if (g.launcher.current !== wid) bp.selectWeapon(wid);
    g.input.right = false;
    g.input._mouseRight = false;
    await new Promise((r) => setTimeout(r, 420));
  }, id);
  await page.screenshot({ path: hip });
  shots.push(hip);
  const adState = await page.evaluate(async () => {
    const g = window.__BREAKPOINT__.game;
    const L = g.launcher;
    const pose = L.models[L.current].pose;
    const hipRoot = { x: L.models[L.current].root.position.x, y: L.models[L.current].root.position.y, z: L.models[L.current].root.position.z };
    const hipFov = g.camera.fov;
    g.input.right = true;
    g.input._mouseRight = true;
    await new Promise((r) => setTimeout(r, 520));
    const root = L.models[L.current].root;
    return {
      aiming: !!window.__BREAKPOINT__.state().aiming,
      aimBlend: +L.aimBlend.toFixed(3),
      hipRoot,
      adsRoot: { x: +root.position.x.toFixed(3), y: +root.position.y.toFixed(3), z: +root.position.z.toFixed(3) },
      aimPos: pose.aimPos,
      hipFov,
      adsFov: g.camera.fov,
    };
  });
  await page.screenshot({ path: ads });
  shots.push(ads);
  const posErr = Math.max(
    Math.abs(adState.adsRoot.x - adState.aimPos[0]),
    Math.abs(adState.adsRoot.y - adState.aimPos[1]),
    Math.abs(adState.adsRoot.z - adState.aimPos[2]),
  );
  const movedToCenter = adState.hipRoot.x > adState.aimPos[0] + 0.03 && Math.abs(adState.adsRoot.x - adState.aimPos[0]) < 0.03;
  check(`${id}: ADS steadies viewmodel toward aim pose`, adState.aiming && adState.aimBlend > 0.85 && posErr < 0.03 && movedToCenter,
    `aiming=${adState.aiming} blend=${adState.aimBlend} posErr=${posErr.toFixed(3)} x:${adState.hipRoot.x.toFixed(2)}->${adState.adsRoot.x.toFixed(2)} fov:${adState.hipFov}->${adState.adsFov}`);
  await page.evaluate(async () => {
    const g = window.__BREAKPOINT__.game;
    g.input.right = false;
    g.input._mouseRight = false;
    await new Promise((r) => setTimeout(r, 320));
  });
  const release = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    return { aiming: !!window.__BREAKPOINT__.state().aiming, aimBlend: +g.launcher.aimBlend.toFixed(3) };
  });
  check(`${id}: ADS releases back toward hip`, release.aiming === false && release.aimBlend < 0.35, `aiming=${release.aiming} blend=${release.aimBlend}`);
}

// ---- fire flash, grenade drum, reset + material cache stability -------------
const fx = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const L = g.launcher;
  bp.setPlayer(0, 62, 0.12, 0.24); // aim skyward so test shots do not wound anyone
  bp.selectWeapon('grenade');
  await new Promise((r) => setTimeout(r, 360));
  const gm = L.models.grenade;
  const drumBefore = { rot: gm.drum.rotation.z, target: gm.drumTarget };
  const st = L.states.grenade;
  st.cooldown = 0; st.ammo = st.def.magSize; st.reloading = false;
  const beforeAmmo = st.ammo;
  const fired = g.tryFire();
  await new Promise((r) => setTimeout(r, 28));
  const flashMid = { visible: gm.flashSprite.visible, opacity: +gm.flashSprite.material.opacity.toFixed(2), ammo: st.ammo, drumTarget: gm.drumTarget, drumRot: gm.drum.rotation.z };
  await new Promise((r) => setTimeout(r, 520));
  const flashEnd = { visible: gm.flashSprite.visible, opacity: gm.flashSprite.material.opacity };
  const drumAfter = { rot: gm.drum.rotation.z, target: gm.drumTarget };
  return { fired, beforeAmmo, drumBefore, flashMid, flashEnd, drumAfter };
});
check('launcher fire still drives muzzle flash + grenade drum rotation',
  fx.fired === true && fx.flashMid.ammo === fx.beforeAmmo - 1 && fx.flashMid.visible === true && fx.flashMid.opacity > 0.1 &&
  fx.flashEnd.visible === false && Math.abs(fx.flashMid.drumTarget - fx.drumBefore.target - Math.PI / 3) < 1e-6 && fx.drumAfter.rot > fx.drumBefore.rot + 0.5,
  JSON.stringify({ fired: fx.fired, ammo: fx.flashMid.ammo, flashOp: fx.flashMid.opacity, flashEnd: fx.flashEnd.visible, drumTarget: +fx.flashMid.drumTarget.toFixed(2), drumRot: +fx.drumAfter.rot.toFixed(2) }));

const resetRes = await page.evaluate(async () => {
  const g = window.__BREAKPOINT__.game;
  const L = g.launcher;
  L.reset();
  await new Promise((r) => setTimeout(r, 120));
  const ids = Object.keys(L.models);
  const states = {};
  for (const id of ids) states[id] = { ammo: L.states[id].ammo, mag: L.states[id].def.magSize, reloading: L.states[id].reloading, cooldown: L.states[id].cooldown };
  const gm = L.models.grenade;
  return {
    current: L.current,
    prev: L.prevWeapon,
    states,
    visibleRoots: ids.filter((id) => L.models[id].root.visible),
    flashesVisible: ids.filter((id) => L.models[id].flashSprite.visible || L.models[id].flashSprite.material.opacity !== 0),
    drum: { rot: gm.drum.rotation.z, target: gm.drumTarget },
    aimBlend: L.aimBlend,
    recoil: L.recoil,
    flash: L.flash,
    matsSame: L.mats === window.__laneMatsRef,
  };
});
check('launcher.reset() restores rocket, full ammo, hidden flashes and zeroed drum/ADS/recoil',
  resetRes.current === 'rocket' && resetRes.prev === 'rocket' && resetRes.matsSame &&
  Object.values(resetRes.states).every((s) => s.ammo === s.mag && !s.reloading && s.cooldown === 0) &&
  resetRes.visibleRoots.length === 1 && resetRes.visibleRoots[0] === 'rocket' &&
  resetRes.flashesVisible.length === 0 && resetRes.drum.rot === 0 && resetRes.drum.target === 0 &&
  resetRes.aimBlend === 0 && resetRes.recoil === 0 && resetRes.flash === 0,
  JSON.stringify({ current: resetRes.current, visible: resetRes.visibleRoots, flashes: resetRes.flashesVisible.length, drum: resetRes.drum, aimBlend: resetRes.aimBlend, matsSame: resetRes.matsSame }));

// After reset, cycling still works.
const cycleRes = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const seen = [];
  for (let i = 0; i < 7; i++) {
    const ok = g.launcher.cycle(1);
    await new Promise((r) => setTimeout(r, 30));
    seen.push({ ok, current: g.launcher.current });
  }
  bp.selectWeapon('rocket');
  await new Promise((r) => setTimeout(r, 380));
  return seen;
});
check('weapon cycling visits all 7 and returns to rocket',
  cycleRes.every((s) => s.ok) && new Set(cycleRes.map((s) => s.current)).size === 7 && cycleRes[cycleRes.length - 1].current === 'rocket',
  cycleRes.map((s) => s.current).join('->'));

// Material/texture cache stability across frames, firing and switching.
const stability = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const L = g.launcher;
  const snap = () => {
    const mats = new Map();
    const texs = new Set();
    for (const id of Object.keys(L.models)) {
      L.models[id].root.traverse((o) => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of list) {
          mats.set(mat.name || mat.uuid, mat.uuid);
          for (const slot of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
            if (mat[slot]) texs.add(mat[slot].uuid);
          }
        }
      });
    }
    return { mats, texs, rendererTextures: g.renderer.info.memory.textures, geometries: g.renderer.info.memory.geometries };
  };
  const a = snap();
  // Exercise frames + switches + a shot while sampling.
  for (let i = 0; i < 4; i++) {
    bp.selectWeapon(['nailer', 'laser', 'railgun', 'rocket'][i]);
    await new Promise((r) => setTimeout(r, 260));
    const st = L.states[L.current];
    st.cooldown = 0; st.ammo = st.def.magSize; st.reloading = false;
    g.tryFire();
    await new Promise((r) => setTimeout(r, 120));
  }
  const b = snap();
  const matDiff = [...a.mats.keys()].filter((k) => b.mats.get(k) !== a.mats.get(k));
  const newMats = [...b.mats.keys()].filter((k) => !a.mats.has(k));
  const texGone = [...a.texs].filter((u) => !b.texs.has(u));
  const texNew = [...b.texs].filter((u) => !a.texs.has(u));
  const matsSameRef = L.mats === window.__laneMatsRef;
  return {
    matsSameRef, matDiff, newMats, texGone, texNew,
    texBefore: a.texs.size, texAfter: b.texs.size,
    rendererTextures: [a.rendererTextures, b.rendererTextures],
  };
});
check('no per-frame/per-switch material or texture allocation (cache stable)',
  stability.matsSameRef && stability.matDiff.length === 0 && stability.newMats.length === 0 && stability.texGone.length === 0 && stability.texNew.length === 0 && stability.rendererTextures[0] === stability.rendererTextures[1],
  JSON.stringify(stability));

// Draw-call cost of the active viewmodel (modest).
const drawCalls = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  const L = g.launcher;
  bp.selectWeapon('rocket');
  await new Promise((r) => setTimeout(r, 450));
  const sample = () => new Promise((resolve) => requestAnimationFrame(() => resolve(g.renderer.info.render.calls)));
  const withWeapon = await sample();
  L.setVisible(false);
  await new Promise((r) => setTimeout(r, 120));
  const without = await sample();
  L.setVisible(true);
  await new Promise((r) => setTimeout(r, 150));
  return { withWeapon, without, delta: withWeapon - without };
});
check('active viewmodel adds modest draw calls (<= 160)', drawCalls.delta > 0 && drawCalls.delta <= 160, `with=${drawCalls.withWeapon} without=${drawCalls.without} delta=${drawCalls.delta}`);

// ---- FPS sanity: Harbor with active combat + revealed viewmodels ------------
const fps = await page.evaluate(async () => {
  const bp = window.__BREAKPOINT__;
  const g = bp.game;
  bp.setPlayer(0, 62, 0.12, 0.03);
  g.world.updateChunks(62);
  const types = ['scout', 'trooper', 'bomber', 'brute', 'hornet', 'lancer'];
  for (let i = 0; i < 7; i++) bp.spawnEnemy(types[i % types.length], -8 + i * 2.4, null, 48 - (i % 3) * 5);
  await new Promise((r) => setTimeout(r, 250));
  return await new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    function tick(now) {
      frames++;
      if (now - t0 < 2200) requestAnimationFrame(tick);
      else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
    }
    requestAnimationFrame(tick);
  });
});
check('Harbor FPS with textured viewmodel + 7 enemies >= 50', fps.fps >= 50, `${fps.fps} fps over ${fps.frames} frames/${fps.ms}ms`);

// ---- compact contact sheet from the 14 captures -----------------------------
const sheetPath = path.join(SHOT_DIR, 'contact_sheet.png');
{
  const cells = [];
  for (const id of WEAPON_IDS) {
    for (const kind of ['hip', 'ads']) {
      const file = path.join(SHOT_DIR, `${kind}_${id}.png`);
      const b64 = fs.readFileSync(file).toString('base64');
      cells.push(`<figure><img src="data:image/png;base64,${b64}"><figcaption>${id.toUpperCase()} — ${kind.toUpperCase()}</figcaption></figure>`);
    }
  }
  const sheet = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await sheet.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#0a0c10;color:#e8eef7;font-family:monospace">
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px">${cells.join('')}</div>
    <style>figure{margin:0;position:relative}img{width:100%;height:auto;display:block;border:1px solid #1e2836}figcaption{position:absolute;left:4px;top:4px;background:rgba(6,10,16,.82);padding:2px 6px;font-size:13px;letter-spacing:.4px;color:#dfeaf8}</style>
  </body></html>`);
  await sheet.screenshot({ path: sheetPath, fullPage: true });
  await sheet.close();
}
check('captured 14 viewmodel screenshots + contact sheet', shots.every((f) => fs.existsSync(f) && fs.statSync(f).size > 20000) && fs.existsSync(sheetPath) && fs.statSync(sheetPath).size > 50000,
  `${shots.length} shots, sheet=${sheetPath}`);

// ---- report -----------------------------------------------------------------
check('zero console/page errors', errs.length === 0, errs.slice(0, 6).join(' | ') || 'none');

console.log('\n--- DETAIL ---');
console.log('  Texture kit:');
for (const info of inspect.textures) {
  const s = texStats[info.name];
  console.log(`    ${info.name}: ${s ? `${s.dims[0]}x${s.dims[1]} mean=${s.mean} sd=${s.sd} colors=${s.colors}` : 'missing'} cs=${s ? s.colorSpace || 'linear' : '?'}`);
}
console.log(`  Materials: kit=${inspect.matCount} shared(2+ weapons)=${inspect.sharedMats.length} bumpSlots=${kitBump} roughSlots=${kitRough}`);
console.log('  Viewmodels:');
for (const id of WEAPON_IDS) {
  const m = inspect.models[id];
  console.log(`    ${id}: meshes=${m.meshes} bump=${m.withBump} rough=${m.withRough} emissive=${m.emissiveMeshes} emissiveMap=${m.emissiveMapMeshes} labels=${m.labelMeshes} textures=${m.textures}`);
}
console.log(`  Draw calls: rocket adds ${drawCalls.delta} (with=${drawCalls.withWeapon} without=${drawCalls.without})`);
console.log(`  FPS: Harbor busy=${fps.fps} (${fps.frames}f/${fps.ms}ms)`);
console.log(`  Boot: ${bootMs}ms`);
console.log(`  Screenshots: ${SHOT_DIR}/hip_*.png ads_*.png contact_sheet.png`);
console.log(`\nRESULT ${failed === 0 ? 'PASS' : 'FAIL'}  passed=${passed} failed=${failed}`);

await browser.close();
process.exit(failed === 0 ? 0 : 1);
