[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/neon-circuit-makefun-v7/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/neon-circuit-makefun-v7/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Neon Circuit

Route the power through 6 seeded neon mazes. Step on switch pads to flip
cycling laser barriers, collect every energy cell, and reach the glowing
green EXIT terminal — which stays locked until every cell is routed.

## How to play

- The maze is fully visible, drawn as a neon grid with circuit traces.
  The glowing green square marked EXIT is the way out.
- The live map in the right-hand panel starts dark and fills in only where
  you have walked (fog of war). The exit glows on the map once glimpsed.
- Your run is timed and counted from your first step: time, moves, cells,
  laser status and map percentage are always visible in the top bar.
- Laser bars cycle on and off on their own phase. A live beam blocks the
  corridor; step on the matching switch pad (S, in the laser group's
  colour) to flip that group's phase.
- Energy cells unlock the exit terminal. Stepping on the terminal early
  tells you how many cells are still missing.
- A wrong turn costs time: dead ends are announced, and the Hint button
  shows the route for +5 seconds.
- Levels get harder for a reason: bigger grids, more energy cells, and
  more laser groups on different cycle offsets.

## Controls

- Arrow keys or WASD: move one cell (smooth slide).
- Click any reachable square: the runner walks the shortest route there,
  stopping if a laser cycles on mid-walk.
- R: restart the level. N: new circuit (new seed). H: hint. P: pause.
- Buttons: New Circuit, Hint, Restart, Pause, Sound on/off.

## Features

- 6 levels, seeded recursive-backtracker mazes with braided loops.
- Floor switches that flip laser-barrier phases; lasers on a visible
  on/off cycle with per-group offsets.
- Energy cells that must all be routed before the exit terminal unlocks.
- Fog-of-war minimap, HUD timer / move / cell / laser / map counters.
- Click-to-walk pathfinding, dead-end feedback, bump feedback, pause.
- WebAudio oscillator sounds only — no audio files, no network requests.
- Deterministic screenshot scenes via `?shot=start|play|map|win`.

## How to run

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example:

```
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080/ in the browser. No build step.

## How the screenshots were taken

Each screenshot is a real render of this game's own code in headless
Chrome at 1280x720, driven over the Chrome DevTools Protocol by a capture
script that loads `game/index.html?shot=...` for each scene, waits for the
game to draw, and saves the viewport as a JPEG. The scenes stage a fresh
seeded world and play the real rules forward (scripted moves through the
same step function real play uses, waiting out live lasers), so each frame
is what real play looks like. No screenshot was edited or composited.

## How to run main.ts locally

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` there with the kit's `buildDossier` library.

## Structure

- `game/index.html` — page, layout, HUD, panels and buttons.
- `game/src/config.js` — levels, palette and tuning.
- `game/src/rng.js` — seeded random numbers.
- `game/src/maze.js` — maze generation (recursive backtracker + braid).
- `game/src/circuit.js` — rules: switches, lasers, cells, terminal, win, hints.
- `game/src/input.js` — keyboard, click-to-walk and buttons.
- `game/src/render.js` — main maze canvas drawing.
- `game/src/minimap.js` — fog-of-war map drawing.
- `game/src/audio.js` — WebAudio oscillator sounds.
- `game/src/shots.js` — deterministic `?shot=` scenes.
- `game/src/main.js` — boot, game loop and screen wiring.
- `main.ts` — hand-in program: copies the game and screenshots, writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
