// Enemy materials/textures realism lane.
// Verifies: shared procedural detail kit (16 bounded maps) applied to all
// EnemySystem shared mats + every core/expansion enemy type, colors/emissives/
// flags preserved, transparent/holo/beam materials untouched, organic types
// remapped to cached chitin variants, repeated spawn/kill cycles keep
// geometries/materials/textures bounded, reset path works, FPS with 20+ enemies
// stays sane, zero console/page errors, and captures lineup screenshots.
//
// Run after `npm run build`:  node tests/feature_enemy_materials.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_URL = new URL('../index.html', import.meta.url).href;
const SHOT_DIR = process.env.ENEMY_MATERIALS_SHOT_DIR || '/tmp/bp_lane_enemylook_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const CORE_TYPES = ['scout', 'bomber', 'trooper', 'brute', 'rammer', 'critter', 'lancer', 'hornet', 'artillery', 'bulwark', 'hatcher', 'rocketeer', 'shrieker', 'overseer', 'leaper', 'giant', 'behemoth', 'splitter', 'tether', 'tesla', 'gnat', 'welder', 'carrier', 'minelayer', 'projector'];
const EXPANSION_TYPES = ['underminer', 'harpooner', 'cinder', 'rampart', 'magcrane', 'mirage', 'null', 'watcher', 'sower', 'vulture'];
const ALL_TYPES = [...CORE_TYPES, ...EXPANSION_TYPES];
const ORGANIC_TYPES = ['critter', 'hatcher', 'gnat', 'sower'];

let passed = 0;
let failed = 0;
const failures = [];
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS  ${name}${detail ? `  [${detail}]` : ''}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? `  [${detail}]` : ''}`);
  }
}
const num = (v, d = 2) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

let pageErrors = [];
let consoleErrors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  const bootT0 = Date.now();
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
  const bootMs = Date.now() - bootT0;
  check('boots to bootReady with zero console/page errors', pageErrors.length === 0 && consoleErrors.length === 0, `coldBoot=${bootMs}ms errors=${pageErrors.length + consoleErrors.length}`);
  // warm reload measurement (cold file load can be slower in CI)
  const warmT0 = Date.now();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
  const warmBootMs = Date.now() - warmT0;
  check('warm boot duration < 3000ms', warmBootMs < 3000, `${warmBootMs}ms (cold ${bootMs}ms)`);

  await page.evaluate(() => { const bp = window.__BREAKPOINT__; bp.setDifficulty('medium'); bp.start(); });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await page.waitForTimeout(350);

  // ------------------------------------------------------------------ kit + shared mats
  const kitReport = await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    const en = g.enemies;
    const kit = en.enemyMaterials;
    const out = { hasKit: !!kit };
    if (!kit) return out;
    out.textureCount = kit.textureCount;
    out.size = kit.size;
    out.sets = {};
    for (const [name, set] of Object.entries(kit.textures)) {
      const stat = {};
      for (const slot of ['albedo', 'bump', 'rough', 'metal', 'emissive']) {
        const tex = set[slot];
        if (!tex) { stat[slot] = null; continue; }
        const cv = tex.image;
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0, sum2 = 0, min = 1, max = 0;
        const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          const v = d[i] / 255;
          sum += v; sum2 += v * v;
          if (v < min) min = v;
          if (v > max) max = v;
        }
        const mean = sum / n;
        stat[slot] = {
          w: cv.width, h: cv.height,
          isTexture: !!tex.isTexture,
          colorSpace: tex.colorSpace,
          wrap: [tex.wrapS, tex.wrapT],
          mean: +mean.toFixed(3),
          std: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(3),
          min: +min.toFixed(2), max: +max.toFixed(2),
        };
      }
      out.sets[name] = stat;
    }
    const roleInfo = {};
    const expectedColors = {
      body: [0x5a6775, 0, 1], dark: [0x47515c, 0, 1], steel: [0xc6d0d8, 0, 1],
      rotor: [0x46505a, 0, 1], armor: [0x8a98a6, 0, 1], tire: [0x2c3138, 0, 1],
      glowWhite: [0xfff6e0, 0xffe2a6, 2.4],
    };
    for (const key of Object.keys(expectedColors)) {
      const m = en.mats[key];
      const [c, e, ei] = expectedColors[key];
      const setKey = m.userData.enemyDetail === 'energy' ? 'glow' : m.userData.enemyDetail;
      const set = kit.textures[setKey] || {};
      roleInfo[key] = {
        detail: m.userData.enemyDetail,
        color: m.color.getHex(),
        emissive: m.emissive ? m.emissive.getHex() : 0,
        emissiveIntensity: m.emissiveIntensity,
        emissiveMap: !!m.emissiveMap && m.emissiveMap === kit.textures.glow.emissive,
        map: !!m.map && m.map === set.albedo,
        bumpMap: !!m.bumpMap && m.bumpMap === set.bump,
        roughnessMap: !!m.roughnessMap && (m.roughnessMap === set.rough || m.roughnessMap === set.bump),
        metalnessMap: !!m.metalnessMap && m.metalnessMap === set.metal,
        roughness: m.roughness, metalness: m.metalness,
      };
      roleInfo[key].colorMatches = m.color.getHex() === c;
      roleInfo[key].emissiveMatches = (m.emissive ? m.emissive.getHex() : 0) === e && m.emissiveIntensity === ei;
    }
    out.roles = roleInfo;
    out.aim = { isBasic: !!en.aimMat.isMeshBasicMaterial, transparent: en.aimMat.transparent, blending: en.aimMat.blending, map: !!en.aimMat.map, detail: en.aimMat.userData.enemyDetail ?? null };
    out.heal = { isBasic: !!en.healMat.isMeshBasicMaterial, transparent: en.healMat.transparent, blending: en.healMat.blending, map: !!en.healMat.map, detail: en.healMat.userData.enemyDetail ?? null };
    out.orb = {};
    for (const type of Object.keys(en.orbMats)) {
      const m = en.orbMats[type];
      out.orb[type] = {
        detail: m.userData.enemyDetail,
        emissiveMap: m.emissiveMap === kit.textures.glow.emissive,
        bumpMap: m.bumpMap === kit.textures.glow.bump,
        emissiveIntensity: m.emissiveIntensity,
        color: m.color.getHex(),
        emissive: m.emissive.getHex(),
      };
    }
    out.glowSpriteUntouched = Object.values(en.glowMats).every((m) => m.isSpriteMaterial && !m.userData.enemyDetail && !m.bumpMap && !m.emissiveMap);
    out.stats = { ...kit.stats };
    out.variantCount = kit.variantList.length;
    return out;
  });

  check('enemy material kit exists with bounded 16 textures @256px', kitReport.hasKit && kitReport.textureCount === 16 && kitReport.size === 256, `count=${kitReport.textureCount} size=${kitReport.size}`);
  const setChecks = [];
  for (const [name, set] of Object.entries(kitReport.sets || {})) {
    for (const [slot, stat] of Object.entries(set)) {
      if (!stat) continue;
      setChecks.push({ name, slot, ...stat });
    }
  }
  check('all kit maps are 256x256 wrap-repeat CanvasTextures', setChecks.length === 16 && setChecks.every((s) => s.w === 256 && s.h === 256 && s.isTexture && s.wrap[0] === 1000 && s.wrap[1] === 1000), `maps=${setChecks.length}`);
  check('albedo sRGB / bump+rough+metal linear color spaces', setChecks.filter((s) => s.slot === 'albedo' || s.slot === 'emissive').every((s) => s.colorSpace === 'srgb') && setChecks.filter((s) => s.slot === 'bump' || s.slot === 'rough' || s.slot === 'metal').every((s) => s.colorSpace === ''), setChecks.map((s) => `${s.name}.${s.slot}:${s.colorSpace || 'linear'}`).join(' '));
  const detailSets = ['armor', 'steel', 'rubber', 'chitin'];
  check('every opaque map set carries non-flat albedo/bump/rough detail (std > 0.01)', detailSets.every((name) => {
    const set = kitReport.sets[name];
    return ['albedo', 'bump', 'rough'].every((s) => set[s] && set[s].std > 0.01);
  }), detailSets.map((n) => `${n}:albedoStd=${kitReport.sets[n].albedo.std},bumpStd=${kitReport.sets[n].bump.std},roughStd=${kitReport.sets[n].rough.std}`).join(' '));
  check('emissive lens map carries strong radial contrast', kitReport.sets.glow.emissive && kitReport.sets.glow.emissive.std > 0.03 && kitReport.sets.glow.emissive.max > 0.9 && kitReport.sets.glow.bump.std > 0.01, JSON.stringify({ e: kitReport.sets.glow.emissive, b: kitReport.sets.glow.bump }));

  const roleExpect = { body: ['armor', true], dark: ['steel', true], steel: ['steel', true], rotor: ['steel', true], armor: ['armor', true], tire: ['rubber', false], glowWhite: ['energy', 'energy'] };
  for (const [key, [cat, metal]] of Object.entries(roleExpect)) {
    const r = kitReport.roles?.[key];
    if (!r) { check(`shared mat ${key} upgraded`, false, 'missing'); continue; }
    const mapsOk = cat === 'energy'
      ? r.detail === 'energy' && r.emissiveMap !== false && r.bumpMap && r.roughnessMap
      : r.detail === cat && r.map && r.bumpMap && r.roughnessMap && (metal === true ? r.metalnessMap : r.metalnessMap === false);
    const energyOk = cat === 'energy' ? r.emissiveMatches : true;
    check(`shared mat ${key} -> ${cat} maps + preserved color/emissive`, mapsOk && r.colorMatches && energyOk && r.emissiveMatches, `detail=${r.detail} color=#${r.color.toString(16)} metalMap=${r.metalnessMap}`);
  }
  check('shared aim/heal additive beams untouched', kitReport.aim.isBasic && kitReport.aim.transparent && kitReport.aim.blending === 2 && kitReport.aim.map === false && kitReport.aim.detail === null && kitReport.heal.isBasic && kitReport.heal.transparent && kitReport.heal.blending === 2 && kitReport.heal.map === false && kitReport.heal.detail === null, JSON.stringify({ aim: kitReport.aim, heal: kitReport.heal }));
  const orbVals = Object.values(kitReport.orb || {});
  check('shared projectile orbMats get emissive lens map with glow intensity preserved', orbVals.length > 0 && orbVals.every((o) => o.detail === 'energy' && o.emissiveMap && o.bumpMap && o.emissiveIntensity === 3.6 && o.color === 0x240900), `n=${orbVals.length}`);
  check('additive projectile glow sprites untouched', kitReport.glowSpriteUntouched === true);

  // ------------------------------------------------------------------ synthetic materials
  const synth = await page.evaluate(() => {
    const en = window.__BREAKPOINT__.game.enemies;
    const kit = en.enemyMaterials;
    const Std = en.mats.body.constructor;
    const out = {};
    const snapshot = (m) => ({
      color: m.color ? m.color.getHex() : null,
      emissive: m.emissive ? m.emissive.getHex() : null,
      emissiveIntensity: m.emissiveIntensity,
      roughness: m.roughness, metalness: m.metalness,
      transparent: m.transparent, opacity: m.opacity, blending: m.blending,
      side: m.side, depthWrite: m.depthWrite, fog: m.fog, toneMapped: m.toneMapped,
      hasMap: !!m.map, emissiveMap: !!m.emissiveMap, bump: !!m.bumpMap, rough: !!m.roughnessMap, metal: !!m.metalnessMap,
      detail: m.userData.enemyDetail ?? null,
    });
    const run = (mat, typeId = 'trooper') => {
      const before = snapshot(mat);
      const root = { traverse(fn) { fn(this); }, isMesh: true, material: mat };
      const summary = kit.upgradeVisual(root, typeId);
      const after = snapshot(mat);
      return { before, after, summary };
    };
    const inv = (a, b) => {
      for (const k of ['color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness', 'transparent', 'opacity', 'blending', 'side', 'depthWrite', 'fog', 'toneMapped']) {
        if (a[k] !== b[k]) return `${k}:${a[k]}!=${b[k]}`;
      }
      return '';
    };
    const mkArmor = new Std({ color: 0x336699, roughness: 0.5, metalness: 0.42 });
    const rArmor = run(mkArmor);
    out.armor = { ...rArmor, inv: inv(rArmor.before, rArmor.after), mapsOk: rArmor.after.detail === 'armor' && rArmor.after.hasMap && !rArmor.after.emissiveMap && rArmor.after.bump && rArmor.after.rough && rArmor.after.metal };

    const mkSteel = new Std({ color: 0xabcdef, roughness: 0.3, metalness: 0.8 });
    const rSteel = run(mkSteel);
    out.steel = { ...rSteel, inv: inv(rSteel.before, rSteel.after), mapsOk: rSteel.after.detail === 'steel' && rSteel.after.hasMap && rSteel.after.bump && rSteel.after.rough && rSteel.after.metal };

    const mkRubber = new Std({ color: 0x1b1e22, roughness: 0.9, metalness: 0.05 });
    const rRubber = run(mkRubber);
    out.rubber = { ...rRubber, inv: inv(rRubber.before, rRubber.after), mapsOk: rRubber.after.detail === 'rubber' && rRubber.after.hasMap && rRubber.after.bump && rRubber.after.rough && !rRubber.after.metal };

    const mkEnergy = new Std({ color: 0x2a0700, emissive: 0xff00ff, emissiveIntensity: 2.5, roughness: 0.3, metalness: 0.1 });
    const rEnergy = run(mkEnergy);
    out.energy = { ...rEnergy, inv: inv(rEnergy.before, rEnergy.after), mapsOk: rEnergy.after.detail === 'energy' && !rEnergy.after.hasMap && rEnergy.after.emissiveMap && rEnergy.after.bump && rEnergy.after.rough };

    const skipped = {};
    const mkHolo = new Std({ color: 0x33ccff, transparent: true, opacity: 0.45, side: 2, blending: 2, depthWrite: false, roughness: 0.2, metalness: 0.1 });
    skipped.holo = run(mkHolo);
    const mkDepth = new Std({ color: 0x44ff99, depthWrite: false, roughness: 0.5, metalness: 0.4 });
    skipped.depthWriteFalse = run(mkDepth);
    const mkWire = new Std({ color: 0xffaa00, wireframe: true, roughness: 0.5, metalness: 0.4 });
    skipped.wireframe = run(mkWire);
    const mkOpacity = new Std({ color: 0x112233, opacity: 0.5, roughness: 0.5, metalness: 0.4 });
    skipped.opacity = run(mkOpacity);
    const Basic = en.aimMat.constructor;
    const mkBasic = new Basic({ color: 0x00ff00 });
    skipped.basic = run(mkBasic);
    out.skipped = {};
    for (const [k, r] of Object.entries(skipped)) {
      out.skipped[k] = { inv: inv(r.before, r.after), untouched: r.after.detail === null && !r.after.hasMap && !r.after.emissiveMap && !r.after.bump && !r.after.rough && !r.after.metal && r.summary.upgraded === 0 && r.summary.skipped === 1 };
    }

    // organic remap: shared armor/body -> cached chitin variant (max 2 variants)
    const sharedBefore = kit.textures.armor.albedo;
    const root1 = { traverse(fn) { fn(this); }, isMesh: true, material: en.mats.body };
    const root2 = { traverse(fn) { fn(this); }, isMesh: true, material: en.mats.body };
    const root3 = { traverse(fn) { fn(this); }, isMesh: true, material: en.mats.armor };
    kit.upgradeVisual(root1, 'critter');
    kit.upgradeVisual(root2, 'critter');
    kit.upgradeVisual(root3, 'hatcher');
    out.organic = {
      bodyRemapped: root1.material !== en.mats.body && root1.material.userData.enemyDetail === 'chitin',
      bodyMapIsChitin: root1.material.map === kit.textures.chitin.albedo && root1.material.map !== sharedBefore,
      cachedAcrossSpawns: root1.material === root2.material,
      armorRemapped: root3.material !== en.mats.armor && root3.material.map === kit.textures.chitin.albedo,
      sharedBodyStillArmor: en.mats.body.map === kit.textures.armor.albedo && en.mats.body.userData.enemyDetail === 'armor',
      variantCount: kit.variantList.length,
      colorsKept: root1.material.color.getHex() === 0x5a6775 && root3.material.color.getHex() === 0x8a98a6,
    };
    // array material path
    const arrMat = new Std({ color: 0x888888, roughness: 0.5, metalness: 0.4 });
    const arrRoot = { traverse(fn) { fn(this); }, isMesh: true, material: [arrMat] };
    kit.upgradeVisual(arrRoot, 'trooper');
    out.arrayMaterial = Array.isArray(arrRoot.material) && arrRoot.material[0] === arrMat && arrMat.userData.enemyDetail === 'armor';
    return out;
  });

  for (const key of ['armor', 'steel', 'rubber', 'energy']) {
    const r = synth[key];
    check(`synthetic ${key} material gets detail maps, identity preserved`, r.mapsOk && r.inv === '', `${r.inv || 'unchanged'} detail=${r.after.detail}`);
  }
  const skippedKeys = Object.keys(synth.skipped);
  check('transparent/additive/depthWrite/wireframe/opacity/basic materials skipped untouched', skippedKeys.length === 5 && skippedKeys.every((k) => synth.skipped[k].untouched && synth.skipped[k].inv === ''), skippedKeys.map((k) => `${k}:${synth.skipped[k].untouched ? 'skip' : 'BAD'}`).join(' '));
  check('organic types remap shared armor/body to cached chitin variants (bounded, color kept)', synth.organic.bodyRemapped && synth.organic.bodyMapIsChitin && synth.organic.cachedAcrossSpawns && synth.organic.armorRemapped && synth.organic.sharedBodyStillArmor && synth.organic.colorsKept && synth.organic.variantCount <= 2, JSON.stringify(synth.organic));
  check('material arrays keep array structure', synth.arrayMaterial === true);

  // ------------------------------------------------------------------ spawn all 35 types
  const coverage = await page.evaluate((ALL_TYPES) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const kit = en.enemyMaterials;
    const NORMAL = 1;
    const upgradable = (m) => m && m.isMeshStandardMaterial === true && m.transparent !== true && !(m.opacity < 1) && m.wireframe !== true && m.depthWrite !== false && m.blending === NORMAL;
    const upgradableFromSig = (s) => s.isStd && s.transparent !== true && !(s.opacity < 1) && s.wireframe !== true && s.blending === NORMAL && s.depthWrite !== false;
    const dispose = (e) => {
      en.group.remove(e.root);
      en._disposeEnemyVisual(e);
      let i = en.enemies.indexOf(e);
      if (i >= 0) en.enemies.splice(i, 1);
      i = en.expTargets.indexOf(e);
      if (i >= 0) en.expTargets.splice(i, 1);
    };
    const clearAll = () => {
      for (const e of [...en.enemies]) dispose(e);
      en.pending.length = 0;
    };
    const spawn = (type) => {
      const id = bp.spawnEnemy(type, 0, null, 61.5);
      return en.enemies.find((e) => e.id === id) || null;
    };
    const sigOf = (e) => {
      const list = [];
      e.visual.root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          list.push({
            isStd: m.isMeshStandardMaterial === true,
            color: m.color ? m.color.getHex() : null,
            emissive: m.emissive ? m.emissive.getHex() : null,
            emissiveIntensity: m.emissiveIntensity,
            roughness: m.roughness, metalness: m.metalness,
            transparent: m.transparent, opacity: m.opacity, blending: m.blending, wireframe: m.wireframe === true,
            side: m.side, depthWrite: m.depthWrite, fog: m.fog, toneMapped: m.toneMapped,
            hasMap: !!m.map, hasEmissiveMap: !!m.emissiveMap, hasBump: !!m.bumpMap, hasRough: !!m.roughnessMap, hasMetal: !!m.metalnessMap,
            detail: (m.userData && m.userData.enemyDetail) || null,
          });
        }
      });
      return list;
    };
    const report = { types: {}, missing: [], mismatches: [], uncovered: [], skipTouched: [], noMaps: [], eyeKept: 0, eyeTotal: 0, accentKept: 0, accentTotal: 0, detailCounts: {} };
    clearAll();
    const origUpgrade = kit.upgradeVisual;
    for (const type of ALL_TYPES) {
      // raw (un-upgraded unique mats) capture for color/emissive preservation
      let rawSig = null;
      let rawEye = null;
      let rawAccent = null;
      kit.upgradeVisual = () => null;
      let raw = null;
      try {
        raw = spawn(type);
        if (raw) {
          rawSig = sigOf(raw);
          rawEye = raw.eyeMat ? { emissive: raw.eyeMat.emissive.getHex(), ei: raw.eyeMat.emissiveIntensity, color: raw.eyeMat.color.getHex(), rough: raw.eyeMat.roughness } : null;
          rawAccent = raw.accentMat ? { color: raw.accentMat.color.getHex(), rough: raw.accentMat.roughness, metal: raw.accentMat.metalness } : null;
        }
      } finally {
        kit.upgradeVisual = origUpgrade;
        if (raw) dispose(raw);
      }
      const e = spawn(type);
      if (!e) { report.missing.push(type); continue; }
      const upSig = sigOf(e);
      if (!rawSig) { report.missing.push(type + ':raw'); dispose(e); continue; }
      if (upSig.length !== rawSig.length) report.mismatches.push(`${type}:meshCount ${rawSig.length}->${upSig.length}`);
      const t = { meshes: upSig.length, upgradable: 0, detailed: 0, skipped: 0, cats: {}, eye: false, accent: false };
      for (let i = 0; i < Math.min(upSig.length, rawSig.length); i++) {
        const a = rawSig[i];
        const b = upSig[i];
        for (const k of ['isStd', 'wireframe', 'color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness', 'transparent', 'opacity', 'blending', 'side', 'depthWrite', 'fog', 'toneMapped']) {
          if (a[k] !== b[k]) report.mismatches.push(`${type}[${i}].${k}: ${a[k]} -> ${b[k]}`);
        }
        const up = upgradableFromSig(b);
        if (up) {
          t.upgradable++;
          const energy = b.detail === 'energy';
          const mapsOk = b.detail === 'energy' ? (b.hasEmissiveMap && b.hasBump && b.hasRough) : (b.hasMap && b.hasBump && b.hasRough);
          if (b.detail && mapsOk) {
            t.detailed++;
            t.cats[b.detail] = (t.cats[b.detail] || 0) + 1;
            report.detailCounts[b.detail] = (report.detailCounts[b.detail] || 0) + 1;
          } else if (!b.detail) {
            report.uncovered.push(`${type}[${i}]`);
          } else {
            report.noMaps.push(`${type}[${i}]:${b.detail}`);
          }
        } else {
          t.skipped++;
          if (b.detail) report.skipTouched.push(`${type}[${i}]:${b.detail}`);
          if (b.hasMap !== a.hasMap || b.hasEmissiveMap !== a.hasEmissiveMap || b.hasBump !== a.hasBump || b.hasRough !== a.hasRough || b.hasMetal !== a.hasMetal) report.skipTouched.push(`${type}[${i}]:mapsChanged`);
        }
      }
      if (rawEye && e.eyeMat) {
        t.eye = true;
        report.eyeTotal++;
        const ok = e.eyeMat.emissive.getHex() === rawEye.emissive && e.eyeMat.emissiveIntensity === rawEye.ei && e.eyeMat.color.getHex() === rawEye.color && e.eyeMat.roughness === rawEye.rough;
        if (ok) report.eyeKept++; else report.mismatches.push(`${type}.eyeMat changed`);
        const em = e.eyeMat;
        if (upgradable(em)) {
          if (em.userData.enemyDetail !== 'energy' || em.emissiveMap !== kit.textures.glow.emissive) report.noMaps.push(`${type}.eyeMat:missingGlow`);
        }
      }
      if (rawAccent && e.accentMat) {
        t.accent = true;
        report.accentTotal++;
        const ok = e.accentMat.color.getHex() === rawAccent.color && e.accentMat.roughness === rawAccent.rough && e.accentMat.metalness === rawAccent.metal;
        if (ok) report.accentKept++; else report.mismatches.push(`${type}.accentMat changed`);
      }
      report.types[type] = t;
      dispose(e);
      if (en.expTargets.length) en.expTargets.length = 0;
    }
    report.stats = { ...kit.stats };
    report.variantCount = kit.variantList.length;
    report.enemiesLeft = en.enemies.length;
    return report;
  }, ALL_TYPES);

  check('all 35 enemy types spawn (25 core + 10 expansion)', coverage.missing.length === 0 && Object.keys(coverage.types).length === 35, `missing=${coverage.missing.join(',') || 'none'}`);
  const typesOk = ALL_TYPES.filter((t) => coverage.types[t] && coverage.types[t].upgradable > 0 && coverage.types[t].detailed === coverage.types[t].upgradable);
  check('every enemy type has all opaque MeshStandardMaterials detailed', typesOk.length === 35, `types=${typesOk.length}/35 uncovered=${coverage.uncovered.join(',') || 'none'} noMaps=${coverage.noMaps.join(',') || 'none'}`);
  check('all detail categories applied across lineup (armor/steel/rubber/chitin/energy)', ['armor', 'steel', 'rubber', 'chitin', 'energy'].every((c) => (coverage.detailCounts[c] || 0) > 0), JSON.stringify(coverage.detailCounts));
  check('organic enemy types use chitin carapace category', ORGANIC_TYPES.every((t) => coverage.types[t] && (coverage.types[t].cats.chitin || 0) > 0), ORGANIC_TYPES.map((t) => `${t}:chitin=${coverage.types?.[t]?.cats?.chitin || 0}`).join(' '));
  check('colors/emissives/roughness/metalness/flags preserved across all 35 types', coverage.mismatches.length === 0, coverage.mismatches.slice(0, 6).join('; ') || 'all match');
  check('transparent/additive/holo/wireframe materials untouched', coverage.skipTouched.length === 0, `skipped=${Object.values(coverage.types).reduce((s, t) => s + t.skipped, 0)} touched=${coverage.skipTouched.slice(0, 5).join(',') || 'none'}`);
  check('eye/emissive materials keep glow intensity and get lens emissive map', coverage.eyeTotal >= 25 && coverage.eyeKept === coverage.eyeTotal, `eyes=${coverage.eyeKept}/${coverage.eyeTotal}`);
  check('accent materials keep color identity', coverage.accentTotal >= 25 && coverage.accentKept === coverage.accentTotal, `accents=${coverage.accentKept}/${coverage.accentTotal}`);
  check('chitin variant cache bounded (<=2 shared variants)', coverage.variantCount <= 2 && coverage.stats.remapped > 0, `variants=${coverage.variantCount} remapped=${coverage.stats.remapped}`);
  check('all spawned enemies cleaned up', coverage.enemiesLeft === 0);

  // ------------------------------------------------------------------ bounded cycles
  const cycleReport = await page.evaluate(async (ALL_TYPES) => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const r = g.renderer;
    const dispose = (e) => {
      en.group.remove(e.root);
      en._disposeEnemyVisual(e);
      let i = en.enemies.indexOf(e);
      if (i >= 0) en.enemies.splice(i, 1);
      i = en.expTargets.indexOf(e);
      if (i >= 0) en.expTargets.splice(i, 1);
    };
    const clearAll = () => {
      for (const e of [...en.enemies]) dispose(e);
      en.pending.length = 0;
      en.expTargets.length = 0;
    };
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const snapshot = () => {
      const mats = new Set();
      const geos = new Set();
      en.group.traverse((o) => {
        if (o.isMesh && o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) { mats.add(m.uuid); if (m.map) mats.add('tex:' + m.map.uuid); }
        }
        if (o.geometry) geos.add(o.geometry.uuid);
      });
      return { groupMaterials: mats.size, groupGeometries: geos.size, textures: r.info.memory.textures, geometries: r.info.memory.geometries };
    };
    // park player looking at the lineup, disable game spawn pressure
    for (const sel of ['#hud', '#vignette', '#damage-vignette', '#low-health-fx', '#flash', '.overlay', '#death-screen', '#menu-screen', '#boss-panel']) {
      document.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
    }
    g._updateEncounters = () => {};
    g._updateExpansionSpawns = () => {};
    en._ensureLiveSectionPressure = () => {};
    en.spawnTimer = 99999;
    g.hurtPlayer = () => false;
    clearAll();
    bp.setPlayer(0, 56.4, 0, 0.02);
    await frame();
    const base = snapshot();
    const cycles = [];
    for (let c = 0; c < 3; c++) {
      clearAll();
      for (const type of ALL_TYPES) {
        const id = bp.spawnEnemy(type, 0, null, 61.5);
        const e = en.enemies.find((q) => q.id === id);
        if (e) { e.stunT = 1e9; e.flash = 0; e.spawning = false; e.root.position.copy(e.pos); e.root.scale.setScalar(e.spec.scale); }
      }
      await frame();
      const loaded = snapshot();
      clearAll();
      await frame();
      const cleared = snapshot();
      cycles.push({ loaded, cleared });
    }
    return { base, cycles, enemiesLeft: en.enemies.length };
  }, ALL_TYPES);

  const c1 = cycleReport.cycles[0];
  const c3 = cycleReport.cycles[2];
  check('spawn/kill cycles keep materials/geometries bounded', c1.cleared.groupMaterials <= cycleReport.base.groupMaterials && c3.cleared.groupMaterials <= c1.cleared.groupMaterials && c3.cleared.groupGeometries <= c1.cleared.groupGeometries && c3.loaded.groupMaterials <= c1.loaded.groupMaterials + 2 && c3.loaded.groupGeometries <= c1.loaded.groupGeometries + 2,
    `baseMat=${cycleReport.base.groupMaterials} c1=${c1.cleared.groupMaterials} c3=${c3.cleared.groupMaterials} geo: base=${cycleReport.base.groupGeometries} c1=${c1.cleared.groupGeometries} c3=${c3.cleared.groupGeometries}`);
  check('renderer texture memory stabilized across 3×35 spawn/kill cycles', c3.loaded.textures <= c1.loaded.textures + 2 && c3.cleared.textures <= c1.cleared.textures + 2 && c3.cleared.textures <= cycleReport.base.textures + 24,
    `textures base=${cycleReport.base.textures} c1=${c1.loaded.textures}/${c1.cleared.textures} c3=${c3.loaded.textures}/${c3.cleared.textures}`);
  check('renderer geometry memory stabilized across cycles', c3.loaded.geometries <= c1.loaded.geometries + 2, `geometries base=${cycleReport.base.geometries} c1=${c1.loaded.geometries} c3=${c3.loaded.geometries}`);
  check('all enemies cleaned after cycles', cycleReport.enemiesLeft === 0);

  // ------------------------------------------------------------------ reset path
  const resetReport = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    const kit = en.enemyMaterials;
    g.hurtPlayer = () => false;
    g.resetRun();
    await new Promise((res) => setTimeout(res, 250));
    const state = g.state;
    const sharedMaps = !!(en.mats.body.map && en.mats.body.bumpMap && en.mats.body.roughnessMap && en.mats.tire.map && en.mats.glowWhite.emissiveMap);
    const ids = [];
    for (const type of ['trooper', 'cinder', 'critter', 'mirage']) {
      const id = bp.spawnEnemy(type, 0, null, 61.5);
      const e = en.enemies.find((q) => q.id === id);
      ids.push(!!e && !!e.visual && !!e.visual.root && e.visual.root.children.length > 0);
      if (e) {
        let ok = false;
        e.visual.root.traverse((o) => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m.userData && m.userData.enemyDetail) ok = true; } });
        ids[ids.length - 1] = ids[ids.length - 1] && ok;
      }
    }
    let cleaned = 0;
    for (const e of [...en.enemies]) { en.group.remove(e.root); en._disposeEnemyVisual(e); cleaned++; }
    en.enemies.length = 0;
    en.expTargets.length = 0;
    return { state, sharedMaps, spawnedOkay: ids.every(Boolean), cleaned, textureCount: kit.textureCount, kitSame: kit === en.enemyMaterials };
  });
  check('resetRun works and detail kit survives with shared maps intact', resetReport.state === 'playing' && resetReport.sharedMaps && resetReport.spawnedOkay && resetReport.kitSame && resetReport.textureCount === 16, JSON.stringify(resetReport));

  // ------------------------------------------------------------------ FPS with 20+ enemies
  const perf = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const en = g.enemies;
    g.hurtPlayer = () => false;
    for (const e of [...en.enemies]) { en.group.remove(e.root); en._disposeEnemyVisual(e); }
    en.enemies.length = 0;
    en.pending.length = 0;
    const lineup = ['trooper', 'brute', 'rammer', 'critter', 'bulwark', 'scout', 'lancer', 'bomber', 'hornet', 'hatcher', 'cinder', 'harpooner', 'magcrane', 'rampart', 'mirage', 'null', 'watcher', 'vulture', 'sower', 'underminer', 'tesla', 'gnat', 'splitter', 'welder'];
    bp.setPlayer(0, 56.4, 0, 0.03);
    let n = 0;
    for (let i = 0; i < lineup.length; i++) {
      const type = lineup[i];
      const x = -6 + (i % 6) * 2.4;
      const z = 52.5 + Math.floor(i / 6) * 2.2;
      const id = bp.spawnEnemy(type, x, null, z);
      const e = en.enemies.find((q) => q.id === id);
      if (e) { e.flash = 0; e.spawning = false; n++; }
    }
    await new Promise((r) => setTimeout(r, 300));
    const alive = en.enemies.filter((e) => e.alive).length;
    const r = g.renderer;
    const info = { calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries };
    const fps = await new Promise((resolve) => {
      const dts = [];
      let last = performance.now();
      const t0 = last;
      function step(t) {
        dts.push(t - last);
        last = t;
        if (t - t0 < 1800) requestAnimationFrame(step);
        else {
          const sorted = [...dts].sort((a, b) => a - b);
          const sum = dts.reduce((a, b) => a + b, 0);
          resolve({ frames: dts.length, fps: +(dts.length / ((t - t0) / 1000)).toFixed(1), avgMs: +(sum / dts.length).toFixed(1), p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(1) });
        }
      }
      requestAnimationFrame(step);
    });
    return { spawned: n, alive, info, fps };
  });
  check('20+ enemies alive in view for FPS sample', perf.spawned >= 20 && perf.alive >= 20, `spawned=${perf.spawned} alive=${perf.alive}`);
  check('FPS with 20+ enemies sane (avg >= 50fps, p95 frame < 34ms)', perf.fps.fps >= 50 && perf.fps.p95Ms < 34, JSON.stringify(perf.fps));
  check('renderer budgets with 24 enemies safe (textures < 400, calls < 6000, tris < 2M)', perf.info.textures < 400 && perf.info.calls < 6000 && perf.info.triangles < 2000000, JSON.stringify(perf.info));

  // ------------------------------------------------------------------ lineup screenshots
  const shots = [];
  async function clearAndStage(spawns, view) {
    await page.evaluate(({ spawns, view }) => {
      const bp = window.__BREAKPOINT__;
      const g = bp.game;
      const en = g.enemies;
      // freeze simulation + transient FX so the lineup reads as clean close-ups
      en.update = () => {};
      g.hurtPlayer = () => false;
      if (g.launcher && g.launcher.setVisible) g.launcher.setVisible(false);
      if (g.fx && typeof g.fx.clear === 'function') g.fx.clear();
      if (typeof g._hideExtractionBeam === 'function') g._hideExtractionBeam(true);
      if (g.weaponPickupGroup) g.weaponPickupGroup.visible = false;
      for (const sel of ['#hud', '#vignette', '#damage-vignette', '#low-health-fx', '#flash', '.overlay', '#death-screen', '#menu-screen', '#boss-panel', '#extraction-hud']) {
        document.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
      }
      for (const e of [...en.enemies]) { en.group.remove(e.root); en._disposeEnemyVisual(e); }
      en.enemies.length = 0;
      en.pending.length = 0;
      en.expTargets.length = 0;
      for (const p of [...en.projectiles]) en._disposeProjectile(p);
      en.projectiles.length = 0;
      for (const [type, x, y, z, yaw] of spawns) {
        const id = bp.spawnEnemy(type, x, null, z);
        const e = en.enemies.find((q) => q.id === id);
        if (!e) continue;
        e.stunT = 1e9; e.flash = 0; e.spawning = false;
        if (y !== null && y !== undefined) e.pos.y = y;
        e.yaw = yaw ?? 0;
        e.root.position.copy(e.pos);
        e.root.rotation.y = e.yaw;
        e.root.scale.setScalar(e.spec.scale);
      }
      bp.setPlayer(view[0], view[1], 0, 0);
      const p = g.player;
      const dx = view[2] - p.pos.x, dy = view[3] - (p.pos.y + p.eye), dz = view[4] - p.pos.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      p.syncCamera();
    }, { spawns, view });
    await page.waitForTimeout(900);
  }
  const stageShots = [
    ['01_core_lineup.png', [['trooper', -3.4, null, 52.4], ['brute', -1.2, null, 52.2], ['rammer', 1.0, null, 52.4], ['critter', 2.6, null, 52.2], ['bulwark', 4.0, null, 52.6]], [0, 56.7, 0.2, 1.25, 52.2]],
    ['02_air_organic.png', [['scout', -2.6, 2.3, 52.2], ['lancer', -0.8, 2.2, 52.0], ['bomber', 1.0, 2.3, 52.2], ['hornet', 2.6, 2.0, 52.2], ['hatcher', 4.0, null, 52.6], ['sower', 5.4, 1.6, 52.4]], [1.2, 56.6, 1.2, 1.85, 52.2]],
    ['03_expansion_lineup.png', [['cinder', -3.8, null, 53.0], ['harpooner', -2.0, null, 52.6], ['magcrane', 0.0, null, 52.2], ['rampart', 2.2, null, 52.8], ['mirage', 4.2, 2.4, 52.6], ['null', 5.6, 2.2, 52.6]], [0.6, 57.0, 0.8, 1.35, 52.6]],
  ];
  for (const [name, spawns, view] of stageShots) {
    await clearAndStage(spawns, view);
    const file = path.join(SHOT_DIR, name);
    await page.screenshot({ path: file });
    shots.push(file);
  }
  const shotSizes = shots.map((f) => fs.statSync(f).size);
  check('lineup screenshots captured', shots.length === 3 && shotSizes.every((s) => s > 30000), shots.map((f, i) => `${path.basename(f)}=${Math.round(shotSizes[i] / 1024)}KB`).join(' '));

  // final error audit
  await page.waitForTimeout(200);
  check('zero console/page errors for entire run', pageErrors.length === 0 && consoleErrors.length === 0, `${pageErrors.length + consoleErrors.length} errors${pageErrors.concat(consoleErrors).slice(0, 3).map((e) => ' | ' + e).join('') || ''}`);

  console.log(`\nSUMMARY  passed=${passed} failed=${failed}`);
  if (failed) console.log('FAILED: ' + failures.join(' | '));
  console.log('SHOTS: ' + shots.join(', '));
} catch (err) {
  failed++;
  console.error('TEST ERROR', err);
  console.log(`\nSUMMARY  passed=${passed} failed=${failed}`);
} finally {
  await browser.close();
}
process.exit(failed > 0 ? 1 : 0);
