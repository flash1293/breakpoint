# BREAKPOINT

A fast first-person rocket-launcher demolition game built with **three.js**, procedural audio, and fully procedural textures — no external assets.

**Play now:** https://flash1293.github.io/breakpoint/

## The game

Five neon-soaked, streamed districts stand between you and the extraction uplink in **The Core**. Blast through barricades, collapse buildings, wreck vehicles, trigger environmental hazards and fight 25 hostile enemy types — including the Goliath Titan, Behemoth Siege Walker and Condor Carrier.

- Destructible, physics-driven block city across five districts
- Five weapons: R-6 Launcher, Nailer SMG, GL-4 Cluster Launcher, Wasp Homing Seeker, ARC-7 Laser
- 25 enemy types, weak-point bosses, mines, shield projectors and aerial drones
- Extraction Hold finale, tractor-beam extraction, victory stats and personal bests
- **EASY** — lighter, checkpoint-free run
- **MEDIUM** — a small step up from EASY (slightly tougher waves, hits and drops) with the section-lock gates, checkpoints and six district objectives; clear all 3 sectors per district (7 kills each)
- **HARD** — tough escalating waves, scarce drops, all objectives/gates/checkpoints (11 kills per sector)
- Minimal HUD: live sector kills, objective, health, ammo and boss/waypoint only — score is hidden during play and shown in the pause/results screens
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
| `1`–`5` / wheel | Weapons |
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
- `wiki/` — illustrated wiki covering every weapon, enemy and support deployable
- `REQUESTS.md` — implementation and verification notes
- `IDEAS.md` — design notes
