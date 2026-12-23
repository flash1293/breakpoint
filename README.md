# BREAKPOINT

A fast first-person rocket-launcher demolition game built with **three.js**, procedural audio, and fully procedural textures — no external assets.

**Play now:** https://flash1293.github.io/breakpoint/

## The game

Five neon-soaked, streamed districts stand between you and the extraction uplink in **The Core**. Blast through barricades, collapse buildings, wreck vehicles, trigger environmental hazards and fight 25 hostile enemy types — including the Goliath Titan, Behemoth Siege Walker and Condor Carrier.

- Destructible, physics-driven block city across five districts
- Five weapons: R-6 Launcher, Nailer SMG, GL-4 Cluster Launcher, Wasp Homing Seeker, ARC-7 Laser
- 25 enemy types, weak-point bosses, mines, shield projectors and aerial drones
- Extraction Hold finale, tractor-beam extraction, victory stats and personal bests
- HARD mode with six objectives, checkpoints and respawns
- EASY mode with a lighter, checkpoint-free run
- Keyboard + mouse, pointer-lock fallback, and gamepad support
- Procedural adaptive soundtrack and fully procedural SFX

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse | Look |
| `Shift` | Sprint |
| `Space` | Jump — press again mid-air for jetpack burst |
| `C` (airborne) | Ground slam |
| `LMB` / `F` | Fire |
| `RMB` | Aim |
| `R` | Reload |
| `1`–`5` / wheel | Weapons |
| `Q` | Cycle weapon |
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
- `src/` — game source (`main`, `world`, `player`, `cars`, `enemies`, `effects`, `audio`, `hud`, …)
- `REQUESTS.md` — implementation and verification notes
- `IDEAS.md` — design notes
