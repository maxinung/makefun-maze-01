// Run state: everything about the current attempt, and how a fresh level
// is stocked with embers, gems, oil flasks, thorns and wisps.

import { levelSpec } from './config.js';
import { makeRng } from './random.js';
import { growMaze, distanceField, deadEnds, cellIndex } from './maze.js';

export function newRun(seed) {
  return {
    seed,
    level: 1,
    score: 0,
    totalTime: 0,
    totalGems: 0,
    deaths: 0,
    phase: 'title',        // title | playing | paused | levelDone | dark | victory
    levelState: null,
    message: '',
    messageUntil: 0,
  };
}

export function startLevel(run, level) {
  const spec = levelSpec(level);
  const rng = makeRng(run.seed + level * 7919);
  const maze = growMaze(spec.cols, spec.rows, rng, spec.braid);
  const start = { x: 0, y: spec.rows - 1 };
  const exit = { x: spec.cols - 1, y: 0 };
  const dist = distanceField(maze, start.x, start.y);
  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);

  const farCells = maze.cells
    .filter((c) => dist[cellIndex(maze, c.x, c.y)] >= 6)
    .sort((a, b) => dist[cellIndex(maze, b.x, b.y)] - dist[cellIndex(maze, a.x, a.y)]);
  const ends = rng.shuffle(deadEnds(maze).filter((c) => dist[cellIndex(maze, c.x, c.y)] >= 5));

  function claim(candidates, count, minGap) {
    const chosen = [];
    for (const c of candidates) {
      if (chosen.length >= count) break;
      const i = cellIndex(maze, c.x, c.y);
      if (taken.has(i)) continue;
      if (chosen.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < minGap)) continue;
      taken.add(i);
      chosen.push({ x: c.x, y: c.y });
    }
    return chosen;
  }

  // Embers hide in dead ends first: the detour is the price of the gate key.
  const emberSpots = claim([...ends, ...farCells], spec.embers, 4);
  const gemSpots = claim(rng.shuffle(farCells), spec.gems, 3);
  const flaskSpots = claim(rng.shuffle(farCells), spec.flasks, 5);
  const thornSpots = claim(rng.shuffle(farCells), spec.thorns, 4);

  const wisps = [];
  const wispSpots = claim(rng.shuffle(farCells.slice(0, 40)), spec.wisps, 6);
  for (const spot of wispSpots) {
    wisps.push({
      x: spot.x + 0.5, y: spot.y + 0.5,
      homeX: spot.x, homeY: spot.y,
      route: [], step: 0, wait: rng.range(0, 1.5),
      phase: rng.range(0, Math.PI * 2),
    });
  }

  run.level = level;
  run.levelState = {
    spec,
    maze,
    start,
    exit,
    player: { x: start.x + 0.5, y: start.y + 0.5, faceX: 1, faceY: 0, moving: false },
    embers: emberSpots.map((p) => ({ ...p, taken: false })),
    gems: gemSpots.map((p) => ({ ...p, taken: false })),
    flasks: flaskSpots.map((p) => ({ ...p, taken: false })),
    thorns: thornSpots,
    wisps,
    chalk: [],
    explored: new Set(),
    trail: [],
    route: [],
    embersHeld: 0,
    gemsHeld: 0,
    steps: 0,
    elapsed: 0,
    oil: spec.oilSeconds,
    oilMax: spec.oilSeconds,
    stamina: 1,
    invulnerable: 0,
    gateOpen: false,
    finished: false,
    timeBonus: 0,
    particles: [],
    rng,
  };
  revealAround(run.levelState);
  return run.levelState;
}

export function revealAround(state) {
  const { maze, player, explored } = state;
  const radius = 2.7;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - player.y;
      if (dx * dx + dy * dy <= radius * radius) explored.add(cellIndex(maze, x, y));
    }
  }
}

export function exploredShare(state) {
  return state.explored.size / (state.maze.cols * state.maze.rows);
}

export function say(run, text, now, seconds = 2.6) {
  run.message = text;
  run.messageUntil = now + seconds;
}
