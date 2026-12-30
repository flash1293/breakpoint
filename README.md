# BREAKPOINT

A fast first-person rocket-launcher demolition game built with **three.js**, procedural audio, and fully procedural textures — no external assets.

**Play now:** https://flash1293.github.io/breakpoint/

## The game

Five neon-soaked, streamed districts stand between you and the extraction uplink in **The Core**. Blast through barricades, collapse buildings, wreck vehicles, trigger environmental hazards and fight 35 hostile enemy types — including the Goliath Titan, Behemoth Siege Walker, Condor Carrier and ten new expansion enemies.

- Destructible, physics-driven block city across five districts
- **Seven weapons:** R-6 Launcher, Nailer SMG, GL-4 Cluster, Wasp Homing Seeker, ARC-7 Overload Lance, M-99 Lancet railgun and GRV-2 Singularity gravity launcher
- **ARC-7 OVERLOAD LANCE:** battery-powered beam (~12s continuous fire, BATTERY %/bar HUD instead of bullets); ~0.9s of contact ramps ARC charge to 2.5× damage and triggers a 4s OVERDRIVE window with periodic chain lightning to up to 4 enemies, after an initial overload burst/stun
- **M-99 LANCET** (key 9, Civic Mile): piercing railgun slug (up to 4 enemies + 2 blocks) that applies RAILBURN damage-over-time and primes targets to detonate in chaining plasma arc bursts; kills refund rounds; heavy rail beam/recoil FX
- **GRV-2 SINGULARITY** (key 0, The Core): select an aim point and a huge black hole opens 18m up — pulls, spins and swallows enemies, barrels, cars, destructible blocks and deployables into a space-time-warp vortex, then implodes; getting pulled into the core kills you too
- 35 enemy types, weak-point bosses, mines, shield projectors and aerial drones
- 10 expansion enemies: UNDERMINER, HARPOONER, CINDER WALKER, RAMPART ENGINEER, MAGCRANE, MIRAGE WEAVER, NULL DRONE, WATCHER, SOWER and VULTURE GUNSHIP — each with procedural models, custom attacks, weak points/elites and field counters; all are woven into district encounter waves and extraction-hold waves, and every new type has a guaranteed district spawn point so none can be missed in a run
- **Extraction Hold finale + victory:** last-seconds FINAL SURGE floods the Core courtyard with a mixed horde; completing the hold lifts you inside the tractor beam while the view slowly rotates downward over the converging crowd below, then victory stats and personal bests
- **Five visually distinct districts with per-district mechanics:** Tidal Monsoon Docks (MONSOON SURGE lightning/gusts), Molten Foundry (FURNACE PRESSURE steam geysers), Gaslight Eclipse (drifting gas pockets → chain fireballs), Aegis Plaza (AEGIS SWEEP energy fences) and Reactor Storm Core (REACTOR PULSES shockwave rings, accelerated during the hold)
- **VFX/feedback pass:** size/distance-scaled blast camera shake with directional kick/roll, procedural lens dirt/grime overlay (recovers in ~4–6s), richer airborne debris (chunks, embers, ash, smoke), sprint speed-lines/dust (softened), dramatic jetpack exhaust/shockwave dash effects, layered rocket smoke/flame/ember trails, and jet/booster plumes on Condor Carrier, Vulture and other air enemies
- **Harbor Row realistic rain:** multi-layer camera-following streak curtains, wind/gust slant, ground/puddle/canal splashes, spray/mist and sheet-lightning flicker tied to the monsoon cycle
- **High-detail procedural realism:** upgraded textures for environment, all 35 enemy materials, all 7 weapon viewmodels, barrels, cars, pickups, weapon cases and support deployables; cinematic explosion/sub-bass SFX overhaul
- **MAGCRANE** upgraded into a much larger, tougher elite; ambient spawn weights heavily diversified so all enemy types (including the 10 expansion types) appear regularly
- **EASY** — lighter, checkpoint-free run (15 kills clears a district section)
- **MEDIUM** — a small step up from EASY (slightly tougher waves, hits and drops) with the section-lock gates, checkpoints and six district objectives; clear the district section to unlock each gate (21 kills)
- **HARD** — tough escalating waves, scarce drops, all objectives/gates/checkpoints (33 kills per district section)
- **One section per gate:** clear one district section (not three) to open each gate; while it is uncleared a live hostile is always present in that district so there is never a dead wait for the next spawn
- Minimal HUD: live section kills, objective, health, ammo and boss/waypoint only — score is hidden during play and shown in the pause/results screens
- Collectible **Turret**, **Escort Drone** and **Holo Decoy** powerups: select with `6`–`8` and fire to deploy; turrets/drones auto-fire at enemies while decoys draw enemy fire, and enemies attack all deployables
- **ADS Visor** on right-click: real zoom, clean sight picture, target lock brackets, enemy name/HP/distance and weak-point readout
- Flying enemies path around buildings instead of clipping through them
- Keyboard + mouse, pointer-lock fallback, and gamepad support
- Procedural adaptive soundtrack and fully procedural SFX
- Illustrated game wiki: https://flash1293.github.io/breakpoint/wiki/ (`wiki/index.html`)

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse | Look |
| `Shift` | Sprint |
| `Space` | Jump — press again mid-air for jetpack burst |
| `C` (airborne) | Ground slam |
| `LMB` / `F` | Fire |
| `RMB` | Aim / visor zoom + target lock |
| `R` | Reload |
| `1`–`5`, `9`, `0` / wheel | Weapons (9 M-99 Lancet, 0 GRV-2 Singularity) |
| `6` `7` `8` | Select Turret / Escort Drone / Holo Decoy (once collected) |
| `LMB` with deployable selected | Deploy at aim point |
| `Q` | Cycle weapons + owned deployables |
| `Esc` | Pause |
| `M` | Mute |
| `H` | Capture movement diagnostics report |

## Development

```bash
npm install
npm run build     # bundles src/main.js -> game.js
npm run serve     # optional local HTTP server
```

The game runs directly from `index.html` (including `file://`) and is hosted on GitHub Pages from the repository root.

## Project layout

- `index.html` — menu, HUD, overlays and loading screen
- `game.js` — built playable bundle
- `src/` — game source (`main`, `world`, `player`, `cars`, `enemies`, `effects`, `deployables`, `visor`, `audio`, `hud`, …)
- `src/expansions/` — modular definition + plugin files for the 10 expansion enemies
- `src/districts.js` — per-district gameplay mechanics; `src/lens_fx.js`, `src/movement_fx.js` — lens grime and dash/jetpack feedback; `src/textures.js`, `src/enemy_materials.js`, `src/weapon_materials.js`, `src/prop_materials.js` — procedural surface/material kits
- `wiki/` — illustrated wiki covering every weapon, enemy and support deployable
- `REQUESTS.md` — implementation and verification notes
- `IDEAS.md` — design notes
