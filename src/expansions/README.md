# Expansion enemy modules

Each expansion enemy owns exactly two files:

- `src/expansions/defs/<id>.js` — plain config object merged into `ENEMIES.types` by `src/config.js`.
- `src/expansions/plugins/<id>.js` — behavior plugin consumed by `EnemySystem` (`src/enemies.js`).

Do not edit shared files (`config.js`, `enemies.js`, `main.js`, `hud.js`, `deployables.js`, `index.html`, `wiki/`) from an enemy lane. Everything needed is exposed through the plugin hooks below or existing `EnemySystem` methods.

## Plugin hook contract

```js
export default {
  id: 'underminer',
  buildMesh(system, typeId) { /* return visual object */ },
  init(system, enemy) { /* per-enemy state, after boss init */ },
  update(system, enemy, dt, playing, tx, ty, tz) { /* per-frame AI; tx/ty/tz = resolved aggro target */ },
  onDeath(system, enemy, byPlayer, hitPos) { /* cleanup / death burst / clone collapse */ },
  onWeakPointBreak(system, enemy, wp, worldPos) { /* reaction to boss weak point break */ },
  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) { /* return damage multiplier, e.g. 1.6 on exposed core */ },
  onRemove(system, enemy, reason) { /* idempotent cleanup (death, despawn, reset) */ },
  onReset(system) { /* clear module-level pooled visuals/state on run reset */ },
};
```

All hooks are optional. `enemy.pos`, `enemy.vel`, `enemy.yaw`, `enemy.root`, `enemy.tilt`, `enemy.spec`, `enemy.hp/maxHp`, `enemy.alive`, `enemy.visual` (the object returned by `buildMesh`), `enemy.expPlugin` are available.

### EnemySystem helpers and conventions

- `system.unitBox` (1×1×1 BoxGeometry), `system.cylGeo`, `system.orbGeo`, `system.eyeGeo`, `system.wheelGeo`, `system.coilGeo`, `system.lineGeo`; shared materials `system.mats.{body,dark,steel,armor,tire,glowWhite}`; `system.fx.glowTexture`.
- Build meshes from primitives only (no external assets). Root origin sits at `enemy.pos`; ground enemies use `centerH` and local ground at `y = -spec.centerH / spec.scale` inside `tilt`.
- `system._rr(min, max)` deterministic random; `system.rand`.
- Ground movement: easiest is to call `system._updateGroundEnemy(e, dt, playing, tx, ty, tz)` as the base (it handles A* nav, facing, walk legs, flash/tilt, and firing when `spec.fire*` is configured), then layer the custom attacks/state in the plugin. For custom locomotion, use `system._moveGround(e, dt, wantVx, wantVz, accel)` + `system._settleGround` and copy patterns from `_updateMinelayer` / `_updateArtillery` / `_updateRammer`.
- Air movement: easiest is to call `system._updateAirEnemy(e, dt, playing, tx, ty, tz)` as the base (orbit, hover, tilt, rotors, flash, firing when configured), then layer custom attacks/state; or implement custom orbit/approach with `system._airMove(e, tx, ty, tz, speed, accel, dt, xLim=64, yMin=2.8, yMax=27, zLo?, zHi?, maxSpeed?)` which handles building avoidance.
- Projectiles: standard shots via `system._maybeFire(e, dt, px, py, pz, maxRange, minRange)` or `system._fire(e)` when `spec.shotSpeed/shot...` are configured; lobbed shells via `system._fireArtillery(e, px, py, pz)`. Custom attacks may create their own THREE objects; keep counts/allocations bounded and dispose/return to pools in `onRemove`/`onReset`.
- Explosions/player damage: `system.game.hurtPlayer(amount, sourcePos, knockback, flash)` (difficulty scaling included); `system.game.enemyExplode(pos, { radius, blockDamage, playerDamage, death:false, color })` for world/FX/player damage; `system._damageDeployablesArea(pos, radius, amount, source)`; `system._aggroTarget(e)` returns deployable target if aggro is on a deployable.
- Player impulse: `system.player.damage(0, ix, iz, iy)` applies knockback without health loss; `system.player.pos`, `vel`, `grounded`, `jetRegenDelay`, `jetFuel` are public.
- Boss/weak points: put `boss: { weakPoints: [...], phases: [...], staggerMax, ... }` in the def. `_initBoss` runs before `init`. Call `system._updateBossState(e, dt, playing)` in update whenever `e.boss` exists. Read `e.boss.weakPoints.find(...).broken` and `e.boss.staggered`; `onWeakPointBreak` fires on break. `e.boss.mods` holds phase multipliers.
- Extra destructible targets (barricades, holo clones, etc.): `system.registerExpTarget({ id, pos, radius, alive:true, takeDamage(amount, hitPos, dir) { ... return { hit:true, killed:false } }, onUpdate(dt, playing) { ... } })`; remove via `system.unregisterExpTarget(target)`. `onUpdate` runs each playing frame for alive targets (even if the owner enemy is stunned) and is useful for solid world obstacles that must keep colliding/animating. They are automatically hit by `hitscanHit`, `projectileHit`, `damageEnemy`, and `applyExplosion`. They do not count for sector quotas unless the plugin awards kills itself.
- Existing mines: `system.mines` entries are detected by `hitscanHit`, triggered by `damageMinesAt`, and updated/detonated by `_updateMines`. A plugin may push custom mine-like entries with compatible fields (`pos`, `mesh`, `age`, `fuse`, `armed`, `armT`, `triggerRadius`, `triggerT`, `speed?`, `spec`, `blastRadius`, `playerDamage`, `blockDamage`, `glow`, `ring`, `glowMat`, `ringMat`, `beaconMat`, `triggered`), or maintain its own projectiles.
- Audio: reuse existing `system.audio` methods where available (`enemyShot`, `enemyAlert`, `enemyDown`, `mineArm`, `mineExplode`, `artilleryFire`, `projectileHit`, etc.); guard optional methods with `if (method) ...`.
- Rendering/performance: keep new per-enemy geometry modest (≤ ~45 boxes/cyls), avoid per-frame allocations/Three object creation in `update`, avoid extra real-time lights; cap projectiles/mines/patches globally (≤ 8–12); check `playing` before attacks/damage; check `system.game.state === 'playing'` before `hurtPlayer` / `enemyExplode`.
- On `onRemove`, hide/remove any visuals added to `system.group` or `scene`, dispose owned geometry/materials, unregister expTargets. Make it idempotent. `onReset` clears module-level pooled groups/state.

## Def fields

Required/base fields already in stub defs: `id`, `name`, `ground`, `hp`, `score`, `speed`, `accel`, `prefDist`, `hover`, `centerH`, `radius`, `scale`, `fireMin`, `fireMax`, `shotSpeed`, `shotRadius`, `shotBlockDamage`, `shotPlayerDamage`, `directPlayerDamage`, `deathRadius`, `deathBlockDamage`, `deathPlayerDamage`, `color`, `projectileColor`.

Add/tune:
- Ambient pick: `pickMinDepth` (0..1), `pickWeightEarly`, `pickWeightLate`, `maxAlive`. Stub values are zero until the worker sets them. All ten must be reachable in the ambient roster at reasonable depths (roughly 0.16–0.5) with balanced small weights and maxAlive 1–2 (big elites 1).
- Marker: `spawnBig: true` for Magcrane/Vulture.
- Custom flags/values as needed by the plugin (read via `e.spec`).

## Build + verify in each lane

```bash
npm run build
node tests/expansions/<id>.test.mjs
```

Playwright: `/opt/homebrew/lib/node_modules/openclaw/node_modules/playwright-core/index.mjs`; Chrome at `/Users/joereuter/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`; launch args `--use-angle=metal --enable-webgl --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required`. Open `file://<lane-cwd>/index.html`, wait for `window.__BREAKPOINT__.state().bootReady`, click/start via `window.__BREAKPOINT__.start()`.

Useful debug API: `window.__BREAKPOINT__.spawnEnemy(type, x, y, z)` (pass `y = null` to auto-place at ground/hover height), `setPlayer(x,z,yaw,pitch,y)`, `setDifficulty('medium'|'easy'|'hard')`, `state()`, `game.enemies.enemies`, `game.enemies.pending`, `game.enemies.areaAtZ(z)`, `game.world`, `game.hurt`.
