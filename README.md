# Emberwick — a lantern maze at dusk

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/maxinung/makefun-maze-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/maxinung/makefun-maze-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original lantern maze game that runs entirely in the browser. You are
the keeper of Emberwick, carrying a lantern through eight procedural
mazes at dusk. The gilded EXIT gate is marked on your parchment map from
the start — but it only opens once every hidden ember in the maze has
been gathered, and your lantern oil burns down the whole time.

## Play

Open `game/index.html` in a desktop browser — no build step, no network,
no downloads. Or serve the `game/` folder with any static file server.

Each level is bigger than the last (13x9 up to 29x17). Every run is
timed and counted: elapsed time, steps taken and score are always on
screen, and the minimap fills in with the corridors you have explored,
with a charted percentage so you can see how much of the maze is still
dark.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD / arrow keys |
| Dash | Shift |
| Auto-walk to a corridor | Click the maze or the minimap |
| Drop chalk | Space / C |
| Pause | P / Esc |
| Mute | M |
| Restart level | R |

## What is in the maze

- Hidden embers worth finding: the exit stays sealed until all of them
  are collected, so the marked way out is a goal, not a shortcut.
- Lantern oil that drains as you explore. Oil flasks add time, gems and
  embers add score, and leftover oil becomes a bonus at the gate.
- Violet wisps that drift through the corridors hunting your light — a
  touch costs oil and score.
- A parchment minimap that charts itself as you walk, chalk marks for
  the junctions you want to remember, and click-to-walk pathfinding.
- Sound synthesised live with WebAudio — footsteps, chimes, the gate —
  with no audio files and no external assets.

## Source layout

The game is plain scripts under `game/src/`, one job per file: `config`
(levels and constants), `random` (seeded generation), `maze` (layout
and pathfinding), `state` (run state and scoring), `input` (keyboard
and mouse), `render` (the dusk maze), `minimap` (the parchment map),
`hud` (timer, oil and score), `audio` (synthesised sound), `shots`
(screenshot staging) and `main` (the frame loop and screens).

`main.ts` at the repository root is the entry program: it copies `game/`
and `screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library in `vendor/`. Run it locally with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

Built for the make.fun best-maze-game bounty. Join make.fun with
referral code **d14sycdw**.
