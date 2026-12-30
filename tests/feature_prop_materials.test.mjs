// Lane — props / pickups / deployables / barrels / cars material realism.
// Verifies the shared procedural prop kit (20 cached CanvasTextures), that
// barrels, cars, pickups, weapon cases and support deployables all consume the
// textured materials, gameplay/physics/reset behavior stays intact, performance
// holds, and captures clean close-up screenshots.
//
// Run after `npm run build`:  node tests/feature_prop_materials.test.mjs
import { chromium } from '/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs';
import { build } from 'esbuild';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const CHROME = '/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOT_DIR = process.env.PROP_MATERIAL_SHOT_DIR || '/tmp/bp_prop_materials_shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });
const VIEW = { width: 1280, height: 800 };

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

try {
  // ------------------------------------------------------------------ Part 1
  // Bundle the kit module in isolation and check cached textures/materials.
  const bundle = await build({
    entryPoints: [path.join(ROOT, 'src', 'prop_materials.js')],
    bundle: true,
    format: 'iife',
    globalName: 'PM',
    target: 'es2020',
    write: false,
    logLevel: 'silent',
  });
  const kitCode = bundle.outputFiles[0].text;
  const harness = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const harnessErrors = [];
  harness.on('pageerror', (e) => harnessErrors.push(String(e.message || e)));
  await harness.setContent('<!DOCTYPE html><html><body style="margin:0;background:#0c0e13"></body></html>');
  await harness.addScriptTag({ content: kitCode });

  const kitReport = await harness.evaluate(() => {
    const t0 = performance.now();
    const kit = PM.getPropKit();
    const buildMs = performance.now() - t0;
    const stats = PM.getPropKitStats();
    const tex = kit.textures;
    const dims = {};
    const variance = {};
    for (const [key, t] of Object.entries(tex)) {
      const img = t.image;
      dims[key] = [img.width, img.height];
      const ctx = img.getContext('2d');
      const data = ctx.getImageData(0, 0, img.width, img.height).data;
      let sum = 0;
      let sum2 = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4 * 37) {
        const l = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
        sum += l;
        sum2 += l * l;
        n++;
      }
      const mean = sum / n;
      variance[key] = +(sum2 / n - mean * mean).toFixed(1);
    }
    const barrel = PM.getBarrelMaterials();
    const barrelAgain = PM.getBarrelMaterials();
    const paintA = PM.getCarPaintMaterial('#f0b62c');
    const paintB = PM.getCarPaintMaterial('#f0b62c');
    const paintC = PM.getCarPaintMaterial('#d63a2c');
    const wc = PM.getWeaponCaseMaterials();
    const accA = wc.accentFor(0x9d8bff);
    const accB = wc.accentFor(0x9d8bff);
    const accC = wc.accentFor(0x5ff2ff);
    const statsAfter = PM.getPropKitStats();
    return {
      buildMs: +buildMs.toFixed(1),
      stats,
      statsAfter,
      sameKit: PM.getPropKit() === PM.getPropKit(),
      sameTextures: PM.getPropTextures() === tex,
      keys: Object.keys(tex).sort(),
      expectedKeys: [...PM.PROP_TEXTURE_KEYS].sort(),
      dims,
      variance,
      barrel: {
        same: barrel === barrelAgain,
        keys: Object.keys(barrel),
        bodyMapBarrel: barrel.body.map === tex.barrel,
        bodyBump: barrel.body.bumpMap === tex.metalBump,
        bodyRough: barrel.body.roughnessMap === tex.metalRough,
        bodyMetalness: barrel.body.metalnessMap === tex.metalRough,
        bandMapHazard: barrel.band.map === tex.hazard,
        lidMapTop: barrel.lid.map === tex.barrelTop,
        metalMap: barrel.metal.map === tex.metal,
        beaconEmissive: barrel.beacon.emissiveIntensity,
        allTextured: Object.values(barrel).every((m) => m.map || m.emissiveIntensity > 0),
      },
      paint: {
        sameColour: paintA === paintB,
        differentColour: paintA !== paintC,
        map: paintA.map === tex.paint,
        bump: paintA.bumpMap === tex.paint,
        rough: paintA.roughnessMap === tex.paintRough,
        metal: paintA.metalnessMap === tex.paintRough,
        colorHex: paintA.color.getHexString(),
      },
      weaponCase: {
        keys: Object.keys(wc),
        bodyMap: wc.body.map === tex.metal,
        lidMap: wc.lid.map === tex.metal,
        hazardMap: wc.hazard.map === tex.hazard,
        rubberMap: wc.rubber.map === tex.tire,
        steelMap: wc.steel.map === tex.metal,
        accentCached: accA === accB && accA !== accC,
        accentMap: accA.map === tex.metal,
        accentEmissive: accA.emissiveIntensity,
      },
    };
  });

  check('kit: 20 shared CanvasTextures, cached across calls', kitReport.stats.textureCount === 20 && kitReport.sameKit && kitReport.sameTextures && kitReport.keys.length === 20, `count=${kitReport.stats.textureCount} build=${kitReport.buildMs}ms`);
  check('kit: texture keys cover all prop families', JSON.stringify(kitReport.keys) === JSON.stringify(kitReport.expectedKeys) && ['barrel', 'barrelTop', 'hazard', 'paint', 'paintRough', 'tire', 'glass', 'light', 'metal', 'metalBump', 'metalRough', 'medkit', 'ammo', 'overdrive', 'shield', 'turret', 'drone', 'decoy', 'cache', 'rim'].every((k) => kitReport.keys.includes(k)), kitReport.keys.join(','));
  const badDims = Object.entries(kitReport.dims).filter(([, [w, h]]) => !(w >= 256 && w <= 512 && h >= 128 && h <= 512));
  const flatTex = Object.entries(kitReport.variance).filter(([, v]) => !(v > 30));
  check('kit: every canvas is 256-512px with non-flat procedural detail', badDims.length === 0 && flatTex.length === 0, `dims=${JSON.stringify(kitReport.dims)} flat=${JSON.stringify(flatTex)}`);
  check('kit: barrel materials all textured, cached + shared', kitReport.barrel.same && kitReport.barrel.bodyMapBarrel && kitReport.barrel.bodyBump && kitReport.barrel.bodyRough && kitReport.barrel.bodyMetalness && kitReport.barrel.bandMapHazard && kitReport.barrel.lidMapTop && kitReport.barrel.metalMap && kitReport.barrel.beaconEmissive > 1 && kitReport.barrel.allTextured, JSON.stringify(kitReport.barrel));
  check('kit: car paint cached per colour with albedo/bump/roughness/metalness maps', kitReport.paint.sameColour && kitReport.paint.differentColour && kitReport.paint.map && kitReport.paint.bump && kitReport.paint.rough && kitReport.paint.metal && kitReport.paint.colorHex === 'f0b62c', JSON.stringify(kitReport.paint));
  check('kit: weapon-case materials shared, accents cached per colour', kitReport.weaponCase.bodyMap && kitReport.weaponCase.lidMap && kitReport.weaponCase.hazardMap && kitReport.weaponCase.rubberMap && kitReport.weaponCase.steelMap && kitReport.weaponCase.accentCached && kitReport.weaponCase.accentMap && kitReport.weaponCase.accentEmissive >= 1.4, JSON.stringify(kitReport.weaponCase));
  check('kit: secondary cached calls do not grow texture/material caches', kitReport.statsAfter.paintMaterials === 2 && kitReport.statsAfter.weaponAccentMaterials === 2 && kitReport.statsAfter.textureCount === 20, JSON.stringify(kitReport.statsAfter));
  check('kit: harness zero page errors', harnessErrors.length === 0, harnessErrors.slice(0, 3).join(' | ') || 'none');
  await harness.close();

  // ------------------------------------------------------------------ Part 2
  // Boot + live game audit.
  const page = await browser.newPage({ viewport: VIEW });
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

  const bootT0 = Date.now();
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window.__BREAKPOINT__ && window.__BREAKPOINT__.state().bootReady), null, { timeout: 30000 });
  const bootMs = Date.now() - bootT0;
  check('boot: game reaches bootReady', true, `${bootMs}ms`);
  check('boot: fast boot (< 3s target, < 4s tolerance)', bootMs < 4000, `${bootMs}ms`);

  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    bp.setDifficulty('medium');
    bp.start();
  });
  await page.waitForFunction(() => window.__BREAKPOINT__.state().state === 'playing', null, { timeout: 10000 });
  await page.waitForTimeout(350);

  await page.evaluate(() => {
    for (const sel of ['#hud', '#vignette', '#damage-vignette', '#low-health-fx', '#flash', '.overlay', '#death-screen', '#menu-screen', '#boss-panel']) {
      document.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
    }
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    // Freeze waves for the visual tour; originals are kept for gameplay tests.
    window.__propTest = {
      orig: {
        _updateEncounters: g._updateEncounters,
        _updateExpansionSpawns: g._updateExpansionSpawns,
        _updateWeaponSupplies: g._updateWeaponSupplies,
      },
    };
    g.enemies._ensureLiveSectionPressure = () => {};
    g._updateEncounters = () => {};
    g._updateExpansionSpawns = () => {};
    g._updateWeaponSupplies = () => {};
    for (const e of [...g.enemies.enemies]) if (e.alive) g.enemies._despawnEnemy(e);
    g.enemies.pending.length = 0;
    g.enemies.spawnTimer = 99999;
    // Viewmodel off for clean prop captures.
    window.__propTest.launcherWasVisible = g.launcher.group.visible;
    g.launcher.group.visible = false;
    // Shared look-at helper (uses player ground height + eye 1.62).
    window.__propLook = (px, pz, tx, ty, tz) => {
      bp.setPlayer(px, pz, 0, 0);
      const y = g.player.pos.y;
      const dist = Math.max(0.05, Math.hypot(tx - px, tz - pz));
      const yaw = Math.atan2(-(tx - px), -(tz - pz));
      const pitch = Math.atan2(ty - (y + 1.62), dist);
      bp.setPlayer(px, pz, yaw, pitch);
      return { px, pz, yaw, pitch, dist };
    };
  });

  // ---- live material audit (kit object created and wired into all props) ----
  const liveAudit = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const kit = window.__BREAKPOINT_PROP_KIT__;
    const T = kit && kit.textures;
    const w = g.world;
    const cars = w.cars;
    const palettes = new Set();
    for (const c of cars.list) palettes.add(c.spec.color);
    const kinds = [...new Set(cars.list.map((c) => c.model.kind))];

    // barrels
    const bMats = w.barrelMats;
    const sampleBarrel = w.barrels[0];
    const barrelChildren = sampleBarrel ? sampleBarrel.group.children.length : 0;
    const barrelMeshesUseSharedMats = sampleBarrel
      ? sampleBarrel.group.children.every((m) => Object.values(bMats).includes(m.material)) : false;
    const barrelTest = sampleBarrel ? (() => {
      const b = w.barrels[w.barrels.length - 1];
      const p = b.group.position.clone();
      p.y += 0.7;
      const hit = w.barrelHit(p, 0.05) === b;
      const hp0 = b.hp;
      const r1 = w.damageBarrel(b, 1);
      const hp1 = b.hp;
      const armOk = w.armBarrel(b, 999);
      const armed = armOk === true && b.armed === true && b.fuse === 999;
      // Defuse again so the long test fuse never detonates during the visual tour.
      b.armed = false; b.fuse = 0; b.fuseTotal = 0;
      return { hit, hpDrop: hp0 - hp1, armed, r1hit: r1.hit };
    })() : null;

    // cars
    const carPaintMaterials = [...cars.paintCache.values()];
    const carPaintOk = carPaintMaterials.length >= 5 && carPaintMaterials.every((m) =>
      m.map === T.paint && m.bumpMap === T.paint && m.roughnessMap === T.paintRough && m.metalnessMap === T.paintRough);
    const carMatsOk = cars.mats.tire.map === T.tire && cars.mats.tire.bumpMap === T.tire &&
      cars.mats.glass.map === T.glass && cars.mats.glass.roughnessMap === T.paintRough &&
      cars.mats.rim.map === T.rim && cars.mats.chrome.map === T.metal &&
      cars.mats.trim.map === T.metal && cars.mats.light.emissiveMap === T.light &&
      cars.mats.tail.emissiveMap === T.light && cars.mats.amber.emissiveMap === T.light &&
      cars.mats.policeRed.emissiveMap === T.light && cars.mats.policeBlue.emissiveMap === T.light &&
      cars.mats.taxiSign.emissiveMap === T.light;
    let carWithMerged = 0;
    let carRimMeshes = 0;
    let carGlassMeshes = 0;
    for (const c of cars.list) {
      if (c.mergedGeometries && c.mergedGeometries.length > 0) carWithMerged++;
      c.group.traverse((o) => {
        if (!o.isMesh) return;
        if (o.material === cars.mats.rim) carRimMeshes++;
        if (o.material === cars.mats.glass) carGlassMeshes++;
      });
    }

    // pickups: static + fresh drops for every type
    const stagedDrops = [];
    const dropOrder = ['health', 'ammo', 'overdrive', 'shield', 'turret', 'drone', 'decoy', 'cache'];
    for (let i = 0; i < dropOrder.length; i++) {
      const p = g.pickups.spawnDrop(dropOrder[i], { x: -7 + i * 2.0, y: 0, z: 48 });
      if (p) stagedDrops.push(p);
    }
    const pickupTypes = {};
    for (const p of g.pickups.pickups) {
      if (!p.iconGroup) continue;
      if (!pickupTypes[p.type]) pickupTypes[p.type] = [];
      pickupTypes[p.type].push(p);
    }
    const pickupExpected = {
      health: 'medkit', ammo: 'ammo', overdrive: 'overdrive', shield: 'shield',
      turret: 'turret', drone: 'drone', decoy: 'decoy', cache: 'cache',
    };
    const pickupAudit = {};
    for (const type of dropOrder) {
      const p = (pickupTypes[type] || []).slice(-1)[0];
      if (!p) { pickupAudit[type] = { found: false }; continue; }
      const mappedTex = [];
      let detailMaps = 0;
      let emissiveDetail = 0;
      p.iconGroup.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const m = o.material;
        if (m.map) mappedTex.push(m.map);
        if (m.bumpMap || m.roughnessMap || m.metalnessMap) detailMaps++;
        if (m.emissiveMap) emissiveDetail++;
      });
      const expectedTex = T[pickupExpected[type]];
      const additiveUntouched = !p.ringMat.map && p.ringMat.transparent && p.ringMat.blending === 2 &&
        !p.ring2Mat.map && p.ring2Mat.transparent && p.ring2Mat.blending === 2 &&
        !p.beamMat.map && p.beamMat.transparent && p.beamMat.blending === 2 &&
        !p.beamCoreMat.map && p.beamCoreMat.transparent && p.beamCoreMat.blending === 2 &&
        p.glowMat.blending === 2 && p.motesMat.blending === 2;
      pickupAudit[type] = {
        found: true,
        expectedMap: mappedTex.includes(expectedTex),
        mappedCount: mappedTex.length,
        detailMaps,
        emissiveDetail,
        iconMats: p.iconMats.length,
        allPulseMats: p.iconMats.every((e) => e.mat && Number.isFinite(e.mat.emissiveIntensity)),
        additiveUntouched,
        materialsTracked: p.materials.length,
      };
    }

    // shield AEGIS badge plates: both sides must sit in front of the hex faces so
    // the label reads through the full spin instead of hiding behind the hex.
    const shieldPickup = (pickupTypes['shield'] || []).slice(-1)[0];
    let shieldBadge = { found: false };
    if (shieldPickup) {
      let hex = null;
      const plates = [];
      shieldPickup.iconGroup.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const gp = o.geometry && o.geometry.parameters ? o.geometry.parameters : null;
        if (o.geometry && o.geometry.type === 'CylinderGeometry' && gp && gp.radialSegments === 6) {
          hex = { radius: gp.radiusTop, halfThickness: gp.height / 2, z: o.position.z };
        }
        if (o.material.map === T.shield) {
          plates.push({
            z: +o.position.z.toFixed(3),
            ry: +o.rotation.y.toFixed(2),
            sx: +o.scale.x.toFixed(2),
            mapShield: o.material.map === T.shield,
            emissiveShield: o.material.emissiveMap === T.shield,
          });
        }
      });
      const half = hex ? hex.halfThickness : 0.08;
      const front = plates.find((p) => p.z > half);
      const back = plates.find((p) => p.z < -half);
      shieldBadge = {
        found: true,
        hex,
        plates,
        frontPlate: !!front,
        backPlate: !!back,
        readable: !!front && !!back && front.mapShield && back.mapShield && front.emissiveShield && back.emissiveShield && front.sx >= 1.0 && back.sx >= 1.0,
      };
    }

    // barrel warning label placement: bright FLAMMABLE / DANGER // FUEL text must
    // sit in the readable zone above the lower rib/grime (canvas y < 430).
    const barrelTex = T && T.barrel;
    const bImg = barrelTex && barrelTex.image;
    let barrelLabel = { available: false };
    if (bImg && bImg.width && typeof bImg.getContext === 'function') {
      const bctx = bImg.getContext('2d');
      const bw = bImg.width;
      const bh = bImg.height;
      const data = bctx.getImageData(0, 0, bw, bh).data;
      let brightMid = 0;
      let brightLow = 0;
      let minY = bh;
      let maxY = 0;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          const i = (y * bw + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // label fills: FLAMMABLE #f8f1e2 / DANGER // FUEL #ffd9a0
          if (r >= 245 && g >= 215 && b >= 150) {
            if (y >= 350 && y <= 430) brightMid++;
            if (y > 430) brightLow++;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      barrelLabel = { available: true, w: bw, h: bh, brightMid, brightLow, minY, maxY };
    }

    // weapon cases (6 supply templates; rocket is the default weapon, no case)
    const templates = g.weaponPickupTemplates;
    const templateAudit = {};
    for (const [id, t] of Object.entries(templates)) {
      const crate = t.root.getObjectByName('weapon-crate');
      let crateMapped = 0;
      let crateAccent = 0;
      let crateHazard = 0;
      let decalOk = false;
      const seen = new Set();
      if (crate) {
        crate.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const m = o.material;
          if (m.map) crateMapped++;
          if (m === kit.weaponCase.hazard) crateHazard++;
          if (m.emissiveIntensity >= 1.3 && m.emissive && m.emissive.getHex() !== 0) crateAccent++;
          if (m.alphaTest > 0 && m.map && m.map.image && m.map.image.width === 512 && m.map.image.height === 144) decalOk = true;
          seen.add(m);
        });
      }
      const sprite = t.root.children.find((c) => c.isSprite && c.material && c.material.map && c.material.map.image && c.material.map.image.width === 512 && c.material.map.image.height === 144);
      templateAudit[id] = {
        fields: !!(t.root && t.ring && t.ring2 && t.beam && t.glow && t.spin),
        spinChildren: t.spin ? t.spin.children.length : 0,
        crate: !!crate,
        crateMeshes: crate ? crate.children.length : 0,
        crateMaterials: seen.size,
        crateMapped,
        crateHazard,
        crateAccent,
        decalOk,
        labelSprite: !!sprite,
        additiveUntouched: t.ring.material.blending === 2 && t.ring2.material.blending === 2 && t.beam.material.blending === 2 && t.glow.material.blending === 2 &&
          !t.ring.material.map && !t.ring2.material.map && !t.beam.material.map && t.root.userData.template === true,
      };
    }

    return {
      kitCreated: !!kit,
      kitTextureCount: T ? Object.keys(T).length : 0,
      kitTextureKeys: T ? Object.keys(T).sort() : [],
      barrelCount: w.barrels.length,
      barrelChildren,
      barrelMeshesUseSharedMats,
      barrelMats: {
        bodyMap: bMats.body.map === (T && T.barrel),
        bodyBump: bMats.body.bumpMap === (T && T.metalBump),
        bodyRough: bMats.body.roughnessMap === (T && T.metalRough),
        bandMap: bMats.band.map === (T && T.hazard),
        lidMap: bMats.lid.map === (T && T.barrelTop),
        metalMap: bMats.metal.map === (T && T.metal),
        beaconEmissive: bMats.beacon.emissiveIntensity,
      },
      barrelTest,
      carCount: cars.list.length,
      carPalettes: palettes.size,
      carKinds: kinds,
      carPaintCount: carPaintMaterials.length,
      carPaintOk,
      carMatsOk,
      carWithMerged,
      carRimMeshes,
      carGlassMeshes,
      pickupCount: g.pickups.pickups.length,
      stagedDropCount: stagedDrops.length,
      pickupAudit,
      shieldBadge,
      barrelLabel,
      templateAudit,
      templateCount: Object.keys(templates).length,
    };
  });

  check('live: shared prop kit wired at boot (20 cached textures)', liveAudit.kitCreated && liveAudit.kitTextureCount === 20, `keys=${liveAudit.kitTextureCount}`);
  check('barrels: textured drum mats wired to every mesh (body/band/lid/ribs/beacon)',
    liveAudit.barrelCount >= 15 && liveAudit.barrelChildren >= 7 && liveAudit.barrelMeshesUseSharedMats &&
    liveAudit.barrelMats.bodyMap && liveAudit.barrelMats.bodyBump && liveAudit.barrelMats.bodyRough &&
    liveAudit.barrelMats.bandMap && liveAudit.barrelMats.lidMap && liveAudit.barrelMats.metalMap && liveAudit.barrelMats.beaconEmissive > 1,
    `barrels=${liveAudit.barrelCount} children=${liveAudit.barrelChildren} mats=${JSON.stringify(liveAudit.barrelMats)}`);
  check('barrels: hit-test + damage hp drop + fuse arming intact', liveAudit.barrelTest && liveAudit.barrelTest.hit && liveAudit.barrelTest.r1hit && liveAudit.barrelTest.armed, JSON.stringify(liveAudit.barrelTest));
  check('barrels: FLAMMABLE / DANGER // FUEL label text sits in the readable band above the lower rib/grime',
    liveAudit.barrelLabel &&
      liveAudit.barrelLabel.available &&
      liveAudit.barrelLabel.maxY <= 420 &&
      liveAudit.barrelLabel.brightMid >= 800 &&
      liveAudit.barrelLabel.brightLow === 0,
    JSON.stringify(liveAudit.barrelLabel));
  check('cars: multiple models/palettes all painted with shared mapped materials',
    liveAudit.carCount >= 10 && liveAudit.carKinds.length >= 5 && liveAudit.carPalettes >= 5 && liveAudit.carPaintOk && liveAudit.carMatsOk &&
    liveAudit.carWithMerged >= 10 && liveAudit.carRimMeshes > 0 && liveAudit.carGlassMeshes > 0,
    `cars=${liveAudit.carCount} kinds=${liveAudit.carKinds.join(',')} palettes=${liveAudit.carPalettes} paintMats=${liveAudit.carPaintCount} merged=${liveAudit.carWithMerged} rims=${liveAudit.carRimMeshes} glass=${liveAudit.carGlassMeshes}`);
  const pickupBad = Object.entries(liveAudit.pickupAudit).filter(([, a]) => !(a.found && a.expectedMap && a.mappedCount >= 1 && a.detailMaps >= 1 && a.iconMats >= 1 && a.allPulseMats && a.additiveUntouched));
  check('pickups: all 8 types carry mapped labels + detail maps + emissive maps',
    liveAudit.stagedDropCount === 8 && pickupBad.length === 0,
    `${Object.entries(liveAudit.pickupAudit).map(([k, a]) => `${k}:map=${a.expectedMap ? 1 : 0},detail=${a.detailMaps},em=${a.emissiveDetail},add=${a.additiveUntouched ? 1 : 0}`).join(' ')}`);
  check('pickups: AEGIS shield badge plates sit in front of both hex faces (readable through the spin)',
    liveAudit.shieldBadge &&
      liveAudit.shieldBadge.found &&
      liveAudit.shieldBadge.hex &&
      liveAudit.shieldBadge.frontPlate &&
      liveAudit.shieldBadge.backPlate &&
      liveAudit.shieldBadge.readable &&
      liveAudit.shieldBadge.plates.length >= 2,
    JSON.stringify(liveAudit.shieldBadge));
  const templateBad = Object.entries(liveAudit.templateAudit).filter(([, a]) => !(a.fields && a.spinChildren > 0 && a.crate && a.crateMeshes >= 15 && a.crateMapped >= 12 && a.crateHazard >= 1 && a.crateAccent >= 1 && a.decalOk && a.labelSprite && a.additiveUntouched));
  check('weapon cases: all 6 supply templates have detailed crates + decals + additive rings/beams intact',
    liveAudit.templateCount === 6 && templateBad.length === 0,
    `templates=${liveAudit.templateCount} ${Object.entries(liveAudit.templateAudit).map(([k, a]) => `${k}:meshes=${a.crateMeshes},mapped=${a.crateMapped},decal=${a.decalOk ? 1 : 0},add=${a.additiveUntouched ? 1 : 0}`).join(' ')}`);

  // ---- screenshots: barrels -------------------------------------------------
  const barrelShot = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const b = g.world.barrels.find((x) => Math.abs(x.x - 5.3) < 0.2 && Math.abs(x.z - 22.6) < 0.2) || g.world.barrels[0];
    const cam = window.__propLook(b.x + 0.25, b.z + 2.35, b.x, b.y + 0.72, b.z);
    return { x: b.x, y: b.y, z: b.z, cam };
  });
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(SHOT_DIR, '01_barrel_closeup.png') });
  await page.evaluate(([x, y, z]) => window.__propLook(x - 1.9, z + 1.55, x, y + 0.95, z), [barrelShot.x, barrelShot.y, barrelShot.z]);
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(SHOT_DIR, '02_barrel_top_detail.png') });

  // ---- screenshots: cars ----------------------------------------------------
  const carShots = [];
  const carPicks = [
    ['pickup', '03_car_pickup.png'],
    ['van2', '04_car_van.png'],
    ['sport2', '05_car_sport.png'],
    ['lorry', '06_car_truck.png'],
    ['sedan', '07_car_sedan.png'],
  ];
  for (const [id, file] of carPicks) {
    const cam = await page.evaluate((carId) => {
      const bp = window.__BREAKPOINT__;
      const g = bp.game;
      const car = g.world.cars.list.find((c) => (c.id === carId || c.id.endsWith(':' + carId)) && c.alive);
      if (!car) return null;
      const dist = (car.model.kind === 'truck' || car.model.kind === 'tanker' || car.model.kind === 'bus') ? 7.2 : 4.8;
      const base = car.spec.yaw;
      const candidates = [0.72, -0.72, 1.28, -1.28, 0.28, -0.28, 1.72, 0.5, -0.5];
      for (const frac of candidates) {
        const ang = base + frac * Math.PI;
        const px = car.pos.x + Math.sin(ang) * dist;
        const pz = car.pos.z + Math.cos(ang) * dist;
        if (Math.abs(px) > 60 || pz < -50 || pz > 68) continue;
        const gy = g.world.groundHeightAt(px, pz);
        if (Math.abs(gy) > 0.2 || Math.abs(gy - (car.pos.y - car.half.y)) > 1.2) continue;
        const camP = car.pos.clone();
        camP.set(px, gy + 1.25, pz);
        if (g.world.sphereHit(camP, 0.45)) continue;
        // crude line-of-sight check from camera to car body
        let blocked = false;
        for (let i = 1; i <= 4; i++) {
          const t = i / 5;
          const q = camP.clone().lerp(car.pos, t);
          if (g.world.sphereHit(q, 0.22)) { blocked = true; break; }
        }
        if (blocked) continue;
        window.__propLook(px, pz, car.pos.x, car.pos.y + 0.12, car.pos.z);
        return { id: car.spec.id, kind: car.model.kind, color: car.spec.color, px: +px.toFixed(2), pz: +pz.toFixed(2) };
      }
      return null;
    }, id);
    if (!cam) continue;
    carShots.push(cam);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, file) });
  }
  check('screenshots: car close-ups captured (>=4 types)', carShots.length >= 4, JSON.stringify(carShots.map((c) => `${c.kind}:${c.color}`)));

  // ---- weapon cases screenshots --------------------------------------------
  const caseFixture = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    g._clearWeaponPickups();
    const ids = ['nailer', 'grenade', 'seeker', 'laser', 'railgun', 'gravity'];
    const placed = [];
    for (let i = 0; i < ids.length; i++) {
      const p = g._spawnWeaponPickup(ids[i], 0, 0);
      if (!p) continue;
      const x = -11.5 + i * 4.6;
      const z = 44;
      const gy = g.world.groundHeightAt(x, z);
      p.x = x; p.z = z; p.baseY = gy;
      p.root.position.set(x, gy + 0.02, z);
      p.root.rotation.y = 0;
      p.root.userData.staged = true;
      p.spin.rotation.y = 0;
      placed.push({ id: ids[i], x, z, root: p.root });
    }
    window.__propTest.stagedCases = placed;
    // isolated railgun close-up first
    const rail = placed.find((p) => p.id === 'railgun');
    window.__propLook(rail.x + 0.15, rail.z + 1.65, rail.x, 0.33, rail.z);
    return { ids: placed.map((p) => p.id) };
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOT_DIR, '08_weapon_case_railgun.png') });

  // detail lineup: crates only (additive pedestal effects + floating name plates
  // hidden so every crate face/label is readable in one frame)
  await page.evaluate(() => {
    const placed = window.__propTest.stagedCases;
    for (const p of placed) {
      for (const child of p.root.children) {
        if (child.isSprite || child.isMesh) child.visible = false;
      }
      const spin = p.root.getObjectByName('pickup-spin');
      if (spin) spin.visible = false;
    }
    window.__propLook(0, 49.6, 0, 0.42, 44);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOT_DIR, '09_weapon_cases_detail.png') });

  // natural lineup with pedestal rings/beams/name plates restored
  await page.evaluate(() => {
    const placed = window.__propTest.stagedCases;
    for (const p of placed) {
      for (const child of p.root.children) child.visible = true;
      const spin = p.root.getObjectByName('pickup-spin');
      if (spin) spin.visible = true;
    }
    window.__propLook(0, 51.2, 0, 0.9, 44);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOT_DIR, '10_weapon_cases_lineup.png') });

  // ---- pickups screenshots --------------------------------------------------
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    g._clearWeaponPickups();
    // natural lineup (drops were already staged during live audit)
    window.__propLook(0, 53.4, 0, 0.9, 48);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOT_DIR, '11_pickups_lineup.png') });

  // detail lineup: hide additive beams/rings/pools/glow/motes on staged drops so
  // boxes, labels, badges and icons are readable without bloom overlap.
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    for (const p of g.pickups.pickups) {
      if (p.kind !== 'drop') continue;
      for (const o of [p.pool, p.ring, p.ring2, p.beam, p.beamCore, p.glow, p.motes]) {
        if (o) o.visible = false;
      }
    }
    window.__propLook(0, 51.9, 0, 0.95, 48);
  });
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(SHOT_DIR, '12_pickups_detail.png') });

  // natural close-ups for medkit/ammo and support badges, additive restored
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    for (const p of g.pickups.pickups) {
      if (p.kind !== 'drop') continue;
      for (const o of [p.pool, p.ring, p.ring2, p.beam, p.beamCore, p.glow, p.motes]) {
        if (o) o.visible = true;
      }
    }
    window.__propLook(-6.8, 50.0, -7.0, 1.05, 48);
  });
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(SHOT_DIR, '13_pickup_medkit.png') });
  await page.evaluate(() => window.__propLook(-4.8, 50.0, -5.0, 1.05, 48));
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(SHOT_DIR, '14_pickup_ammo.png') });
  await page.evaluate(() => window.__propLook(2.4, 50.1, 3.0, 1.05, 48));
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(SHOT_DIR, '15_pickup_support.png') });

  // Remove staged drops (keep static pickups) before deployable placement.
  await page.evaluate(() => {
    const g = window.__BREAKPOINT__.game;
    for (let i = g.pickups.pickups.length - 1; i >= 0; i--) {
      const p = g.pickups.pickups[i];
      if (p.kind === 'drop') g.pickups._removePickup(p);
    }
  });

  // ---- deployables: placement scan + audit + screenshots --------------------
  const deployReport = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const kit = window.__BREAKPOINT_PROP_KIT__;
    const T = kit.textures;
    const out = {};
    const blocked = (x, z) => {
      const gy = g.world.groundHeightAt(x, z);
      if (Math.abs(gy) > 0.2) return true;
      const p = g.player.pos.clone();
      p.set(x, gy + 1.2, z);
      return g.world.sphereHit(p, 0.4);
    };
    for (const type of ['turret', 'drone', 'decoy']) {
      let placed = null;
      for (let z = 59; z >= 24 && !placed; z -= 3) {
        for (let x = -22; x <= 22 && !placed; x += 3) {
          for (const [yaw, pz] of [[0, z + 4], [Math.PI, z - 4], [Math.PI / 2, z], [-Math.PI / 2, z]]) {
            const px = (yaw === Math.PI / 2 || yaw === -Math.PI / 2) ? x - (yaw > 0 ? 4 : -4) : x;
            if (blocked(px, pz)) continue;
            bp.setPlayer(px, pz, yaw, 0);
            if (Math.abs(g.player.pos.y) > 0.2) continue;
            bp.giveSupport(type, 1);
            bp.selectSupport(type);
            const ok = bp.deploySupport();
            g.deployables.cooldowns[type] = 0;
            bp.selectWeapon('rocket');
            if (!ok) continue;
            const e = g.deployables.list[g.deployables.list.length - 1];
            if (!e || e.kind !== type) continue;
            const groundOk = type === 'drone' || Math.abs(e.baseY) < 0.25;
            if (!groundOk) {
              g.deployables._destroyEntity(e, { cause: 'test-rescan', silent: true });
              continue;
            }
            placed = { x: e.pos.x, y: e.pos.y, z: e.pos.z, baseY: e.baseY, playerX: px, playerZ: pz, yaw };
          }
        }
      }
      if (!placed) { out[type] = { placed: false }; continue; }
      const e = g.deployables.list.find((d) => d.kind === type && d.alive);
      const mats = e.materials;
      const hasMap = (tex) => mats.some((m) => m.map === tex);
      out[type] = {
        placed: true,
        pos: [+e.pos.x.toFixed(2), +e.pos.y.toFixed(2), +e.pos.z.toFixed(2)],
        baseY: e.baseY == null ? null : +e.baseY.toFixed(2),
        materialCount: mats.length,
        metalMap: hasMap(T.metal),
        hazardMap: hasMap(T.hazard),
        badgeMap: hasMap(T[type]),
        badgeEmissive: mats.some((m) => m.emissiveMap === T[type] && m.emissiveIntensity > 0.3),
        baseMaps: mats.filter((m) => m.bumpMap === T.metalBump && m.roughnessMap === T.metalRough).length,
        rootMeshes: (() => { let n = 0; e.root.traverse((o) => { if (o.isMesh) n++; }); return n; })(),
        holoUntouched: type === 'decoy'
          ? (e.holoMats.length >= 4 && e.holoMats.every((m) => m.blending === 2 && m.transparent && !m.map && !m.emissiveMap))
          : null,
        baseRingAdditive: e.baseRingMat ? (e.baseRingMat.blending === 2 && !e.baseRingMat.map) : null,
      };
    }
    out.counts = g.deployables.getCounts();
    out.listLen = g.deployables.list.length;

    // gameplay: sentry turret shoots a spawned scout in its range
    const turret = g.deployables.list.find((d) => d.kind === 'turret' && d.alive);
    let combat = null;
    if (turret) {
      const sx = turret.pos.x + 5.0;
      const sz = turret.pos.z;
      const id = bp.spawnEnemy('scout', sx, null, sz);
      const enemy = g.enemies.enemies.find((en) => en.id === id);
      if (enemy) {
        const hp0 = enemy.hp;
        await new Promise((r) => setTimeout(r, 1150));
        combat = {
          spawned: true,
          hp0,
          hpAfter: enemy.hp,
          alive: enemy.alive,
          targetSeen: g.deployables.list.some((d) => d.kind === 'turret' && d.target),
        };
        if (enemy.alive) g.enemies._despawnEnemy(enemy);
      }
    }
    out.combat = combat;
    return out;
  });

  const depBad = ['turret', 'drone', 'decoy'].filter((k) => {
    const d = deployReport[k];
    return !(d.placed && d.metalMap && d.hazardMap && d.badgeMap && d.badgeEmissive && d.baseMaps >= 2 && d.rootMeshes >= 12 && (d.baseRingAdditive === null || d.baseRingAdditive === true) && (d.holoUntouched === null || d.holoUntouched === true));
  });
  check('deployables: turret / drone / decoy textured (metal, hazard, badge plates) + holo additive untouched',
    depBad.length === 0 && deployReport.counts.turret >= 1 && deployReport.counts.drone >= 1 && deployReport.counts.decoy >= 1,
    `${JSON.stringify({ turret: deployReport.turret, drone: deployReport.drone, decoy: deployReport.decoy, counts: deployReport.counts })}`);
  check('deployables: turret still acquires + damages a spawned scout', deployReport.combat && deployReport.combat.spawned && (deployReport.combat.hpAfter < deployReport.combat.hp0 || !deployReport.combat.alive), JSON.stringify(deployReport.combat));

  // deployable close-ups: turret + decoy (ground), then live drone after settling
  await page.evaluate((r) => {
    const g = window.__BREAKPOINT__.game;
    const turret = g.deployables.list.find((d) => d.kind === 'turret' && d.alive);
    if (turret) window.__propLook(turret.pos.x + 0.35, turret.pos.z + 2.5, turret.pos.x, (turret.baseY || 0) + 0.95, turret.pos.z);
  }, deployReport);
  await page.waitForTimeout(380);
  await page.screenshot({ path: path.join(SHOT_DIR, '16_deployable_turret.png') });

  await page.evaluate((r) => {
    const g = window.__BREAKPOINT__.game;
    const decoy = g.deployables.list.find((d) => d.kind === 'decoy' && d.alive);
    if (decoy) window.__propLook(decoy.pos.x + 0.45, decoy.pos.z + 2.9, decoy.pos.x, (decoy.baseY || 0) + 1.05, decoy.pos.z);
  }, deployReport);
  await page.waitForTimeout(380);
  await page.screenshot({ path: path.join(SHOT_DIR, '17_deployable_decoy.png') });

  // drone orbits the player at followDist 3.4; wait for it to settle, then look
  // straight at its live position from the player's eye.
  await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const d = g.deployables.list.find((e) => e.kind === 'drone' && e.alive);
    if (d) {
      const px = d.pos.x + 2.0;
      const pz = d.pos.z + 2.0;
      bp.setPlayer(px, pz, 0, 0);
    }
  });
  await page.waitForTimeout(1050);
  // Re-aim on the last frames so the orbiting drone sits near frame centre.
  await page.evaluate(() => new Promise((resolve) => {
    const g = window.__BREAKPOINT__.game;
    const p = g.player;
    const step = (remaining) => {
      const d = g.deployables.list.find((e) => e.kind === 'drone' && e.alive);
      if (d && p) {
        const dist = Math.hypot(d.pos.x - p.pos.x, d.pos.z - p.pos.z);
        p.yaw = Math.atan2(-(d.pos.x - p.pos.x), -(d.pos.z - p.pos.z));
        p.pitch = Math.atan2(d.pos.y - (p.pos.y + p.eye), dist);
        p.syncCamera();
      }
      if (remaining <= 0) resolve();
      else requestAnimationFrame(() => step(remaining - 1));
    };
    requestAnimationFrame(() => step(2));
  }));
  const droneCam = await page.evaluate(() => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const d = g.deployables.list.find((e) => e.kind === 'drone' && e.alive);
    if (!d) return null;
    const px = g.player.pos.x, pz = g.player.pos.z;
    const dist = Math.hypot(d.pos.x - px, d.pos.z - pz);
    return { drone: [+d.pos.x.toFixed(2), +d.pos.y.toFixed(2), +d.pos.z.toFixed(2)], player: [+px.toFixed(2), +pz.toFixed(2)], dist: +dist.toFixed(2) };
  });
  await page.screenshot({ path: path.join(SHOT_DIR, '18_deployable_drone.png') });
  check('screenshots: deployables active for captures (turret/drone/decoy close-ups)', !!droneCam && deployReport.turret.placed && deployReport.decoy.placed, JSON.stringify({ droneCam, turret: deployReport.turret.pos, decoy: deployReport.decoy.pos }));

  // ---- gameplay integration tests ------------------------------------------
  const gameplay = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const T = window.__propTest;
    const out = {};
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    // pickup collection still works (health drop on the player)
    g.player.health = 35;
    const beforePickups = g.pickups.pickups.length;
    const drop = g.pickups.spawnDrop('health', { x: g.player.pos.x, y: g.player.pos.y, z: g.player.pos.z });
    await sleep(380);
    out.pickupCollect = {
      spawned: !!drop,
      healthBefore: 35,
      healthAfter: g.player.health,
      removed: !drop || !g.pickups.pickups.includes(drop),
      countBefore: beforePickups,
      countAfter: g.pickups.pickups.length,
    };

    // car physics/integrity: hit-test, push-out, sanitize, blast tumble
    const car = g.world.cars.list.find((c) => c.alive && c.spec.id === 'pickup' && c.spec.deck === false) || g.world.cars.list.find((c) => c.alive && !c.spec.deck);
    const center = car.pos.clone();
    const hitSelf = g.world.cars.carHit(center, 0.2) === car;
    const probe = center.clone();
    const pushed = g.world.cars.pushOutOfCars(probe, 0.3, 1.7);
    const pushDist = Math.hypot(probe.x - center.x, probe.z - center.z);
    car.half.x = 99;
    g.world.cars._sanitizeCar(car);
    const sanitized = Math.abs(car.half.x - car.model.w / 2) < 1e-6 && Math.abs(car.half.z - car.model.l / 2) < 1e-6;
    const qBefore = [car.quat.x, car.quat.y, car.quat.z, car.quat.w];
    const posBefore = car.pos.clone();
    const hpBefore = car.hp;
    const blastPos = center.clone();
    blastPos.x += 1.8;
    const blastRes = g.world.cars.applyExplosion(blastPos, 2.6, 4.0, {});
    await sleep(420);
    const qAfter = [car.quat.x, car.quat.y, car.quat.z, car.quat.w];
    const qDelta = Math.abs(qAfter[0] - qBefore[0]) + Math.abs(qAfter[1] - qBefore[1]) + Math.abs(qAfter[2] - qBefore[2]) + Math.abs(qAfter[3] - qBefore[3]);
    const moved = car.pos.distanceTo(posBefore);
    out.carPhysics = {
      hitSelf, pushed, pushDist: +pushDist.toFixed(3), sanitized,
      blastHit: blastRes.carsHit >= 1, hpDropped: car.hp < hpBefore, dynamic: car.dynamic, moved: +moved.toFixed(3), qDelta: +qDelta.toFixed(3),
      alive: car.alive, half: car.half.toArray().map((v) => +v.toFixed(2)),
      remainingCars: g.world.cars.list.filter((c) => c.alive).length,
    };

    // weapon case collection still works (restore real supply update briefly)
    g._updateWeaponSupplies = T.orig._updateWeaponSupplies;
    g._clearWeaponPickups();
    const hadNailer = g.ownedWeapons.has('nailer');
    const p = g._spawnWeaponPickup('nailer', 0, 0);
    let caseCollect = { hadNailer, spawned: !!p };
    if (p) {
      const px = g.player.pos.x;
      const pz = g.player.pos.z;
      p.x = px + 0.4; p.z = pz;
      p.baseY = g.world.groundHeightAt(px, pz);
      p.root.position.set(p.x, p.baseY + 0.02, p.z);
      await sleep(220);
      caseCollect = {
        ...caseCollect,
        owned: g.ownedWeapons.has('nailer'),
        removed: !g.weaponPickups.includes(p),
        casesLeft: g.weaponPickups.length,
      };
    }
    g._updateWeaponSupplies = () => {};
    g._clearWeaponPickups();
    out.caseCollect = caseCollect;

    // deployables reset clears entities and frees materials
    g.deployables.reset();
    out.deployReset = { listLen: g.deployables.list.length, groupChildren: g.deployables.group.children.length, counts: g.deployables.getCounts() };

    out.integrity = bp.integrity().length;
    return out;
  });

  check('pickup collection: health drop collected on contact and removed', gameplay.pickupCollect.spawned && gameplay.pickupCollect.healthAfter > gameplay.pickupCollect.healthBefore && gameplay.pickupCollect.removed, JSON.stringify(gameplay.pickupCollect));
  check('car physics: OBB hit-test, push-out, sanitizer, blast tumble all intact',
    gameplay.carPhysics.hitSelf && gameplay.carPhysics.pushed && gameplay.carPhysics.pushDist > 0.1 && gameplay.carPhysics.sanitized &&
    gameplay.carPhysics.blastHit && gameplay.carPhysics.hpDropped && gameplay.carPhysics.dynamic && gameplay.carPhysics.moved > 0.05 &&
    gameplay.carPhysics.qDelta > 0.001 && gameplay.carPhysics.alive,
    JSON.stringify(gameplay.carPhysics));
  check('weapon case: walking over the nailer case unlocks + removes it', !gameplay.caseCollect.hadNailer && gameplay.caseCollect.spawned && gameplay.caseCollect.owned && gameplay.caseCollect.removed, JSON.stringify(gameplay.caseCollect));
  check('deployables: reset empties entities + group', gameplay.deployReset.listLen === 0 && gameplay.deployReset.groupChildren === 0 && gameplay.deployReset.counts.turret === 0 && gameplay.deployReset.counts.drone === 0 && gameplay.deployReset.counts.decoy === 0, JSON.stringify(gameplay.deployReset));
  check('gameplay/integrity remain clean after prop interactions', gameplay.integrity === 0, `integrity=${gameplay.integrity}`);

  // ---- FPS: busy Harbor with props, cases, drops, deployables, enemies ------
  const fps = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // set up a busy props scene in Harbor
    bp.setPlayer(-2, 52, 0.05, -0.04);
    g.world.updateChunks(52);
    g._clearWeaponPickups();
    for (const id of ['nailer', 'grenade', 'seeker', 'laser', 'railgun', 'gravity']) g._spawnWeaponPickup(id, 0, 0);
    for (const type of ['health', 'ammo', 'overdrive', 'shield', 'turret', 'drone', 'decoy', 'cache', 'health', 'ammo']) {
      const p = g.pickups.spawnDrop(type, { x: -18 + Math.random() * 36, y: 0, z: 40 + Math.random() * 16 });
      void p;
    }
    const types = ['scout', 'trooper', 'bomber', 'brute', 'hornet', 'lancer', 'critter', 'rammer'];
    for (let i = 0; i < 10; i++) {
      bp.spawnEnemy(types[i % types.length], -14 + i * 3.0, null, 34 + (i % 3) * 5);
    }
    // deploy whatever supports we can near the player (best effort)
    for (const type of ['turret', 'drone', 'decoy']) {
      bp.giveSupport(type, 1);
      bp.selectSupport(type);
      bp.deploySupport();
      g.deployables.cooldowns[type] = 0;
      bp.selectWeapon('rocket');
    }
    await sleep(260);
    const measure = (ms) => new Promise((resolve) => {
      let frames = 0;
      const t0 = performance.now();
      function tick(now) {
        frames++;
        if (now - t0 < ms) requestAnimationFrame(tick);
        else resolve({ frames, ms: +(now - t0).toFixed(0), fps: +(frames / ((now - t0) / 1000)).toFixed(1) });
      }
      requestAnimationFrame(tick);
    });
    const busy = await measure(2400);
    const renderInfo = {
      calls: g.renderer.info.render.calls,
      triangles: g.renderer.info.render.triangles,
      textures: g.renderer.info.memory.textures,
      geometries: g.renderer.info.memory.geometries,
      programs: g.renderer.info.programs ? g.renderer.info.programs.length : -1,
    };
    // clear stress spawns so reset-cycle metrics are comparable
    for (const e of [...g.enemies.enemies]) if (e.alive) g.enemies._despawnEnemy(e);
    g.enemies.pending.length = 0;
    g.deployables.reset();
    for (let i = g.pickups.pickups.length - 1; i >= 0; i--) {
      const p = g.pickups.pickups[i];
      if (p.kind === 'drop') g.pickups._removePickup(p);
    }
    return { busy, renderInfo };
  });
  check('perf: Harbor busy props+enemies FPS >= 55', fps.busy.fps >= 55, `${fps.busy.fps} fps over ${fps.busy.frames} frames/${fps.busy.ms}ms calls=${fps.renderInfo.calls} tris=${fps.renderInfo.triangles} texMem=${fps.renderInfo.textures} progs=${fps.renderInfo.programs}`);

  // ---- repeated reset/restart cycles: bounded textures/materials/meshes -----
  const cycles = await page.evaluate(async () => {
    const bp = window.__BREAKPOINT__;
    const g = bp.game;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const measure = () => {
      let meshes = 0;
      let materials = 0;
      const matSet = new Set();
      const texSet = new Set();
      g.scene.traverse((o) => {
        if (o.isMesh) meshes++;
        if (o.material) {
          const arr = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of arr) {
            matSet.add(m);
            for (const k of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'normalMap']) {
              const t = m[k];
              if (t && t.source) texSet.add(t.source.uuid);
            }
          }
        }
      });
      const propTex = new Set();
      const addMat = (m) => {
        if (!m) return;
        for (const k of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          const t = m[k];
          if (t && t.source) propTex.add(t.source.uuid);
        }
      };
      addMat(g.world.barrelMats.body); addMat(g.world.barrelMats.band); addMat(g.world.barrelMats.lid); addMat(g.world.barrelMats.metal);
      for (const m of g.world.cars.mats ? Object.values(g.world.cars.mats) : []) addMat(m);
      for (const m of g.world.cars.paintCache ? g.world.cars.paintCache.values() : []) addMat(m);
      for (const p of g.pickups.pickups) for (const m of p.materials || []) addMat(m);
      for (const t of Object.values(g.weaponPickupTemplates || {})) {
        t.root.traverse((o) => { if (o.isMesh && o.material) addMat(o.material); });
      }
      const kit = window.__BREAKPOINT_PROP_KIT__;
      return {
        meshes,
        materials: matSet.size,
        sceneTextures: texSet.size,
        propTextures: propTex.size,
        kitTextures: kit ? Object.keys(kit.textures).length : 0,
        memoryTextures: g.renderer.info.memory.textures,
        memoryGeometries: g.renderer.info.memory.geometries,
        barrels: g.world.barrels.length,
        pickups: g.pickups.pickups.length,
        weaponPickups: g.weaponPickups.length,
        deployables: g.deployables.list.length,
        chunks: [...g.world.chunks.keys()].sort().join(','),
        totalBlocks: g.world.totalBlocks,
        integrity: bp.integrity().length,
      };
    };
    const samples = [];
    // baseline after normal restart with the original simulation hooks restored
    g._updateEncounters = window.__propTest.orig._updateEncounters;
    g._updateExpansionSpawns = window.__propTest.orig._updateExpansionSpawns;
    g._updateWeaponSupplies = window.__propTest.orig._updateWeaponSupplies;
    for (let c = 0; c < 4; c++) {
      bp.start();
      await sleep(520);
      // spawn a few temporary drops + cases to exercise per-spawn materials
      for (let i = 0; i < 14; i++) g.pickups.spawnDrop(['health', 'ammo', 'overdrive', 'shield'][i % 4], { x: -10 + (i % 7) * 3, y: 0, z: 46 + (i > 6 ? 2 : 0) });
      await sleep(180);
      samples.push(measure());
    }
    const kit = window.__BREAKPOINT_PROP_KIT__;
    return {
      samples,
      sameKit: !!kit && kit === window.__BREAKPOINT_PROP_KIT__,
      finalState: bp.state().state,
    };
  });

  const first = cycles.samples[0];
  const last = cycles.samples[cycles.samples.length - 1];
  const allSamples = cycles.samples;
  const stableTex = allSamples.every((s) => s.kitTextures === 20 && s.propTextures <= 20 + 8 && Math.abs(s.sceneTextures - first.sceneTextures) <= 6);
  const stableMemory = allSamples.every((s) => s.memoryTextures <= first.memoryTextures + 4 && s.memoryGeometries <= first.memoryGeometries + 40);
  const stableScene = allSamples.every((s) => Math.abs(s.meshes - first.meshes) <= 350 && Math.abs(s.materials - first.materials) <= 180);
  const allClean = allSamples.every((s) => s.integrity === 0 && s.barrels === first.barrels && s.chunks === first.chunks && s.totalBlocks === first.totalBlocks);
  check('reset/restart x4: shared kit stays 20 textures; GPU textures/geometries bounded',
    stableTex && stableMemory && cycles.sameKit,
    `textures=${allSamples.map((s) => `${s.kitTextures}/${s.sceneTextures}/${s.memoryTextures}`).join(' ')} props=${allSamples.map((s) => s.propTextures).join(' ')}`);
  check('reset/restart x4: mesh + material counts bounded (no leaks)',
    stableScene,
    `meshes=${allSamples.map((s) => s.meshes).join(' ')} materials=${allSamples.map((s) => s.materials).join(' ')}`);
  check('reset/restart x4: world/barrel/chunk counts + integrity stable',
    allClean && cycles.finalState === 'playing',
    `barrels=${allSamples.map((s) => s.barrels).join(' ')} chunks=${allSamples.map((s) => s.chunks).join('|')} blocks=${allSamples.map((s) => s.totalBlocks).join(' ')} integrity=${allSamples.map((s) => s.integrity).join(' ')} state=${cycles.finalState}`);

  check('zero console/page errors across the run', errs.length === 0, errs.slice(0, 6).join(' | ') || 'none');

  // ---- report --------------------------------------------------------------
  const shots = fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(SHOT_DIR, f));
  console.log('\n--- DETAIL ---');
  console.log(`  boot=${bootMs}ms kitBuild=${kitReport.buildMs}ms kitTextures=20`);
  console.log(`  Barrel screenshot origin: (${barrelShot.x.toFixed(2)}, ${barrelShot.y.toFixed(2)}, ${barrelShot.z.toFixed(2)})`);
  console.log(`  Car shots: ${carShots.map((c) => `${c.id}/${c.kind}/${c.color}`).join(', ')}`);
  console.log(`  Deployables: ${JSON.stringify({ turret: deployReport.turret?.pos, drone: deployReport.drone?.pos, decoy: deployReport.decoy?.pos, droneCam })}`);
  console.log(`  Pickup audit: ${Object.entries(liveAudit.pickupAudit).map(([k, a]) => `${k}:mapped=${a.mappedCount},detail=${a.detailMaps},em=${a.emissiveDetail}`).join(' ')}`);
  console.log(`  Case audit: ${Object.entries(liveAudit.templateAudit).map(([k, a]) => `${k}:meshes=${a.crateMeshes},mapped=${a.crateMapped}`).join(' ')}`);
  console.log(`  Gameplay: pickupHealth=${gameplay.pickupCollect.healthBefore}->${gameplay.pickupCollect.healthAfter}, carMoved=${gameplay.carPhysics.moved}, carQuatDelta=${gameplay.carPhysics.qDelta}, caseCollected=${gameplay.caseCollect.owned}, turretCombat=${JSON.stringify(deployReport.combat)}`);
  console.log(`  FPS busy Harbor: ${fps.busy.fps} fps (${fps.busy.frames}f/${fps.busy.ms}ms) render=${JSON.stringify(fps.renderInfo)}`);
  console.log(`  Reset cycles: ${JSON.stringify(allSamples)}`);
  console.log('  Screenshots:');
  for (const s of shots) console.log('    ' + s);
  console.log(`\nRESULT ${failed === 0 ? 'PASS' : 'FAIL'}  passed=${passed} failed=${failed}`);
} catch (e) {
  failed++;
  console.error('TEST RUNNER ERROR:', e && e.stack ? e.stack : e);
} finally {
  await browser.close();
}
process.exit(failed === 0 ? 0 : 1);
