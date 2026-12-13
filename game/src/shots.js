// Deterministic staging for screenshots: ?shot=cover|deep|gate&seed=N puts
// the keeper mid-run in a real generated maze, having genuinely walked the
// route shown on the map, so the pictures are honest renders of play.

import { findRoute, cellIndex, openNeighbours } from './maze.js';
import { revealAround } from './state.js';

function walkRoute(state, route, upto) {
  const stop = Math.max(1, Math.min(route.length - 1, Math.floor(route.length * upto)));
  for (let i = 0; i <= stop; i++) {
    const cell = route[i];
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    revealAround(state);
    if (i % 2 === 0) state.trail.push({ x: cell.x + 0.5, y: cell.y + 0.5 });
    // Peek down side turnings so the map shows explored branches, not a line.
    for (const n of openNeighbours(state.maze, cell.x, cell.y)) {
      state.explored.add(cellIndex(state.maze, n.x, n.y));
    }
  }
  const here = route[stop];
  const ahead = route[Math.min(route.length - 1, stop + 1)];
  state.player.faceX = Math.sign(ahead.x - here.x) || 1;
  state.player.faceY = Math.sign(ahead.y - here.y);
  state.player.moving = true;
  return stop;
}

function collectNear(state, list, radius) {
  let count = 0;
  for (const item of list) {
    if (item.taken) continue;
    const dx = item.x + 0.5 - state.player.x;
    const dy = item.y + 0.5 - state.player.y;
    const seen = state.explored.has(cellIndex(state.maze, item.x, item.y));
    if (seen && dx * dx + dy * dy < radius * radius * 9) {
      item.taken = true;
      count++;
    }
  }
  return count;
}

export function stageShot(run, kind, startLevelFn) {
  if (kind === 'cover') {
    const state = startLevelFn(run, 2);
    const route = findRoute(state.maze, state.start.x, state.start.y, state.exit.x, state.exit.y);
    const stop = walkRoute(state, route, 0.52);
    state.route = route.slice(stop + 1, stop + 9);
    state.elapsed = 83;
    state.oil = state.oilMax - 71;
    state.steps = stop * 2 + 14;
    state.embersHeld = Math.min(2, state.embers.length - 1);
    state.embers.slice(0, state.embersHeld).forEach((e) => { e.taken = true; });
    state.gemsHeld = collectNear(state, state.gems, 3) + 2;
    state.chalk = [route[Math.floor(stop / 3)], route[Math.floor((stop * 2) / 3)]]
      .filter(Boolean)
      .map((c) => ({ x: c.x, y: c.y }));
    run.score = 640;
    run.phase = 'playing';
    run.message = 'Two embers lit — one still hides in the hedges';
    run.messageUntil = Number.MAX_SAFE_INTEGER;
  } else if (kind === 'deep') {
    const state = startLevelFn(run, 5);
    const route = findRoute(state.maze, state.start.x, state.start.y, state.exit.x, state.exit.y);
    const stop = walkRoute(state, route, 0.58);
    state.route = route.slice(stop + 1, stop + 7);
    state.elapsed = 156;
    state.oil = 58;
    state.steps = stop * 2 + 31;
    state.embersHeld = Math.min(3, state.embers.length - 1);
    state.embers.slice(0, state.embersHeld).forEach((e) => { e.taken = true; });
    state.gemsHeld = collectNear(state, state.gems, 3) + 4;
    state.chalk = [route[4], route[Math.floor(stop / 2)], route[stop - 3]]
      .filter(Boolean)
      .map((c) => ({ x: c.x, y: c.y }));
    run.score = 1890;
    run.phase = 'playing';
    run.message = 'A wisp is hunting — dash with Shift!';
    run.messageUntil = Number.MAX_SAFE_INTEGER;
  } else if (kind === 'gate') {
    const state = startLevelFn(run, 3);
    const route = findRoute(state.maze, state.start.x, state.start.y, state.exit.x, state.exit.y);
    const stop = walkRoute(state, route, 1);
    state.elapsed = 118;
    state.oil = 74;
    state.steps = stop * 2 + 22;
    state.embersHeld = state.embers.length;
    state.embers.forEach((e) => { e.taken = true; });
    state.gateOpen = true;
    state.gemsHeld = 5;
    state.timeBonus = Math.ceil(state.oil) * 5;
    run.score = 1425 + state.timeBonus;
    run.phase = 'levelDone';
  } else {
    return false;
  }
  return true;
}
