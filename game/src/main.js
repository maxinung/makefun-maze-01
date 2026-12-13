// Emberwick — a lantern maze at dusk. This module wires everything together:
// the frame loop, walking and wall collision, pickups, wisps, the oil clock,
// scoring, and what each phase of the run does when the player acts.

import { PANEL_W, WALK_SPEED, DASH_MULTIPLIER, PLAYER_RADIUS, CHALK_LIMIT, FINAL_LEVEL } from './config.js';
import { seedFromText } from './random.js';
import { findRoute, cellIndex, openNeighbours } from './maze.js';
import { newRun, startLevel, revealAround, say } from './state.js';
import { createInput } from './input.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import { drawWorld, updateCamera, snapCamera, screenToCell } from './render.js';
import { drawPanel, drawOverlay, buttons } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const VIEW_W = canvas.width - PANEL_W;
const VIEW_H = canvas.height;

const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : seedFromText(String(Date.now()));
const run = newRun(seed || 1234567);
startLevel(run, 1);
snapCamera(run.levelState, VIEW_W, VIEW_H);

let mapRect = null;
let stepDistance = 0;
let bumpCooldown = 0;
let lockedCooldown = 0;

const input = createInput(canvas, {
  onChalk: () => dropChalk(),
  onPause: () => togglePause(),
  onMute: () => { ensureAudio(); say(run, toggleMute() ? 'Sound off' : 'Sound on', clock); },
  onRestart: () => restartLevel(),
  onConfirm: () => confirm(),
  onClick: (x, y) => handleClick(x, y),
});

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function beginRun() {
  ensureAudio();
  run.score = 0;
  run.totalTime = 0;
  run.totalGems = 0;
  run.deaths = 0;
  startLevel(run, 1);
  snapCamera(run.levelState, VIEW_W, VIEW_H);
  run.phase = 'playing';
  say(run, 'Find every ember, then run for the EXIT', clock, 3.4);
  announce('Level 1. Find the embers and reach the exit before the lantern oil runs out.');
}

function restartLevel() {
  if (run.phase === 'title' || run.phase === 'victory') return;
  ensureAudio();
  startLevel(run, run.level);
  snapCamera(run.levelState, VIEW_W, VIEW_H);
  run.phase = 'playing';
  say(run, 'Back at the garden gate, lantern full', clock);
}

function togglePause() {
  if (run.phase === 'playing') run.phase = 'paused';
  else if (run.phase === 'paused') run.phase = 'playing';
}

function confirm() {
  ensureAudio();
  if (run.phase === 'title' || run.phase === 'victory') beginRun();
  else if (run.phase === 'paused') run.phase = 'playing';
  else if (run.phase === 'dark') restartLevel();
  else if (run.phase === 'levelDone') {
    if (run.level >= FINAL_LEVEL) {
      run.phase = 'victory';
      announce(`Victory. Final score ${run.score}.`);
    } else {
      startLevel(run, run.level + 1);
      snapCamera(run.levelState, VIEW_W, VIEW_H);
      run.phase = 'playing';
      say(run, `Level ${run.level} — a bigger garden, a longer dark`, clock, 3.2);
      announce(`Level ${run.level}.`);
    }
  }
}

function dropChalk() {
  const state = run.levelState;
  if (run.phase !== 'playing' || !state) return;
  const cx = Math.floor(state.player.x);
  const cy = Math.floor(state.player.y);
  const existing = state.chalk.findIndex((m) => m.x === cx && m.y === cy);
  if (existing >= 0) {
    state.chalk.splice(existing, 1);
    say(run, 'Chalk mark rubbed out', clock, 1.4);
    return;
  }
  if (state.chalk.length >= CHALK_LIMIT) {
    say(run, 'Out of chalk — rub out an old mark first', clock);
    return;
  }
  state.chalk.push({ x: cx, y: cy });
  sfx.chalk();
  say(run, `Chalk mark ${state.chalk.length} of ${CHALK_LIMIT}`, clock, 1.4);
}

function handleClick(x, y) {
  ensureAudio();
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.id === 'confirm') confirm();
      else if (b.id === 'pause') togglePause();
      else if (b.id === 'chalk') dropChalk();
      else if (b.id === 'mute') say(run, toggleMute() ? 'Sound off' : 'Sound on', clock);
      return;
    }
  }
  if (run.phase !== 'playing') return;
  const state = run.levelState;
  let target = null;
  if (x < VIEW_W) {
    target = screenToCell(x, y);
  } else if (mapRect && x >= mapRect.x && x <= mapRect.x + mapRect.w && y >= mapRect.y && y <= mapRect.y + mapRect.h) {
    target = {
      x: Math.floor((x - mapRect.x) / mapRect.cell),
      y: Math.floor((y - mapRect.y) / mapRect.cell),
    };
    if (!state.explored.has(cellIndex(state.maze, target.x, target.y))) {
      say(run, 'That part of the map is still blank', clock);
      return;
    }
  }
  if (!target) return;
  const route = findRoute(
    state.maze,
    Math.floor(state.player.x), Math.floor(state.player.y),
    target.x, target.y,
  );
  if (route && route.length > 1) {
    state.route = route.slice(1);
    say(run, `Walking there — ${route.length - 1} turns of path`, clock, 1.6);
  }
}

// Circle-versus-hedge collision, resolved one axis at a time so the keeper
// slides along walls instead of sticking to them.
function blockedAt(state, x, y) {
  const { maze } = state;
  const r = PLAYER_RADIUS;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return true;
  const cell = maze.cells[cellIndex(maze, cx, cy)];
  if (cell.walls[0] && y - cy < r) return true;
  if (cell.walls[2] && cy + 1 - y < r) return true;
  if (cell.walls[3] && x - cx < r) return true;
  if (cell.walls[1] && cx + 1 - x < r) return true;
  return false;
}

function movePlayer(state, dx, dy, dt) {
  const p = state.player;
  const nx = p.x + dx * dt;
  const ny = p.y + dy * dt;
  let moved = 0;
  if (!blockedAt(state, nx, p.y)) { moved += Math.abs(nx - p.x); p.x = nx; }
  if (!blockedAt(state, p.x, ny)) { moved += Math.abs(ny - p.y); p.y = ny; }
  if (moved === 0 && (dx !== 0 || dy !== 0) && bumpCooldown <= 0) {
    sfx.bump();
    bumpCooldown = 0.35;
  }
  return moved;
}

function burst(state, x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 2.2;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function collectPickups(state) {
  const p = state.player;
  const near = (item) => {
    const dx = item.x + 0.5 - p.x;
    const dy = item.y + 0.5 - p.y;
    return dx * dx + dy * dy < 0.32;
  };
  for (const ember of state.embers) {
    if (ember.taken || !near(ember)) continue;
    ember.taken = true;
    state.embersHeld++;
    run.score += 150;
    sfx.ember();
    burst(state, ember.x + 0.5, ember.y + 0.5, '#ff9a3c', 20);
    if (state.embersHeld >= state.embers.length) {
      state.gateOpen = true;
      sfx.gate();
      say(run, 'Every ember lit — the EXIT gate stands open!', clock, 3.6);
      announce('All embers collected. The exit gate is open.');
    } else {
      say(run, `Ember ${state.embersHeld} of ${state.embers.length} — the gate wants them all`, clock, 2.8);
    }
  }
  for (const gem of state.gems) {
    if (gem.taken || !near(gem)) continue;
    gem.taken = true;
    state.gemsHeld++;
    run.totalGems++;
    run.score += 100;
    sfx.gem();
    burst(state, gem.x + 0.5, gem.y + 0.5, '#4fe3c1', 12);
    say(run, `Gem +100 · score ${run.score}`, clock, 1.5);
  }
  for (const flask of state.flasks) {
    if (flask.taken || !near(flask)) continue;
    flask.taken = true;
    state.oil = Math.min(state.oilMax, state.oil + 30);
    sfx.flask();
    burst(state, flask.x + 0.5, flask.y + 0.5, '#ffb84d', 12);
    say(run, 'Oil flask: +30s of lantern light', clock, 2.2);
  }
}

function updateWisps(state, dt) {
  const p = state.player;
  for (const wisp of state.wisps) {
    const wx = Math.floor(wisp.x);
    const wy = Math.floor(wisp.y);
    const distToPlayer = Math.hypot(p.x - wisp.x, p.y - wisp.y);
    if (wisp.route.length === 0) {
      wisp.wait -= dt;
      if (wisp.wait > 0) continue;
      let target;
      if (distToPlayer < 5.5) {
        target = { x: Math.floor(p.x), y: Math.floor(p.y) };
      } else {
        const options = openNeighbours(state.maze, wx, wy);
        target = options.length ? options[Math.floor(Math.random() * options.length)] : { x: wx, y: wy };
        // Wander a few cells at a time so patrols feel purposeful.
        for (let hop = 0; hop < 3; hop++) {
          const next = openNeighbours(state.maze, target.x, target.y);
          if (!next.length) break;
          target = next[Math.floor(Math.random() * next.length)];
        }
      }
      const route = findRoute(state.maze, wx, wy, target.x, target.y);
      wisp.route = route && route.length > 1 ? route.slice(1) : [];
      wisp.wait = 0.25 + Math.random() * 0.5;
    }
    const next = wisp.route[0];
    if (next) {
      const tx = next.x + 0.5;
      const ty = next.y + 0.5;
      const dx = tx - wisp.x;
      const dy = ty - wisp.y;
      const d = Math.hypot(dx, dy);
      const speed = distToPlayer < 5.5 ? 2.55 : 1.7;
      if (d < 0.06) wisp.route.shift();
      else {
        wisp.x += (dx / d) * speed * dt;
        wisp.y += (dy / d) * speed * dt;
      }
    }
    if (distToPlayer < 0.55 && state.invulnerable <= 0) {
      state.invulnerable = 2.2;
      state.oil = Math.max(0, state.oil - 8);
      run.score = Math.max(0, run.score - 50);
      sfx.wisp();
      burst(state, p.x, p.y, '#b18cff', 22);
      say(run, 'A wisp splashed your lantern: −8s oil, −50 score', clock, 2.8);
      // The wisp spends itself and reforms back at its haunt.
      wisp.x = wisp.homeX + 0.5;
      wisp.y = wisp.homeY + 0.5;
      wisp.route = [];
      wisp.wait = 1.2;
    }
  }
}

function finishLevel(state) {
  state.finished = true;
  state.timeBonus = Math.ceil(state.oil) * 5;
  run.score += 300 + state.timeBonus;
  run.totalTime += state.elapsed;
  run.phase = 'levelDone';
  sfx.win();
  burst(state, state.exit.x + 0.5, state.exit.y + 0.5, '#ffc94d', 40);
  announce(`Level ${run.level} complete. Score ${run.score}.`);
}

function update(dt) {
  const state = run.levelState;
  if (!state) return;
  bumpCooldown = Math.max(0, bumpCooldown - dt);
  lockedCooldown = Math.max(0, lockedCooldown - dt);

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.4 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (run.phase !== 'playing') return;

  state.elapsed += dt;
  const onThorns = state.thorns.some(
    (t) => t.x === Math.floor(state.player.x) && t.y === Math.floor(state.player.y),
  );
  state.oil -= dt * (onThorns ? 2.4 : 1);
  if (onThorns && Math.random() < dt * 2) sfx.thorn();
  state.invulnerable = Math.max(0, state.invulnerable - dt);

  if (state.oil <= 0) {
    state.oil = 0;
    run.deaths++;
    run.phase = 'dark';
    sfx.dark();
    announce('The lantern died. Retry the level.');
    return;
  }

  // Held keys override a click-route; a click-route walks cell to cell.
  let dx = input.axisX;
  let dy = input.axisY;
  if (dx !== 0 || dy !== 0) state.route = [];
  if (dx === 0 && dy === 0 && state.route.length > 0) {
    const next = state.route[0];
    const tx = next.x + 0.5 - state.player.x;
    const ty = next.y + 0.5 - state.player.y;
    if (Math.hypot(tx, ty) < 0.09) state.route.shift();
    else { dx = tx; dy = ty; }
  }
  const length = Math.hypot(dx, dy);
  state.player.moving = length > 0;
  if (length > 0) {
    dx /= length;
    dy /= length;
    state.player.faceX = dx;
    state.player.faceY = dy;
    const dashing = input.dash && state.stamina > 0.05;
    state.stamina = Math.max(0, Math.min(1, state.stamina + (dashing ? -dt * 0.45 : dt * 0.3)));
    const speed = WALK_SPEED * (dashing ? DASH_MULTIPLIER : 1) * (onThorns ? 0.55 : 1);
    const moved = movePlayer(state, dx * speed, dy * speed, dt);
    stepDistance += moved;
    if (stepDistance > 0.5) {
      stepDistance = 0;
      state.steps++;
      state.trail.push({ x: state.player.x, y: state.player.y });
      if (state.trail.length > 90) state.trail.shift();
      sfx.step();
    }
    revealAround(state);
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.3);
  }

  collectPickups(state);
  updateWisps(state, dt);

  const atExit = Math.floor(state.player.x) === state.exit.x
    && Math.floor(state.player.y) === state.exit.y;
  if (atExit && state.gateOpen && !state.finished) finishLevel(state);
  else if (atExit && !state.gateOpen && lockedCooldown <= 0) {
    lockedCooldown = 2.4;
    sfx.locked();
    const missing = state.embers.length - state.embersHeld;
    say(run, `The gate is barred — ${missing} ember${missing === 1 ? '' : 's'} still hide${missing === 1 ? 's' : ''} in the hedges`, clock, 3);
  }

  updateCamera(state, VIEW_W, VIEW_H, dt);
}

let clock = 0;
let last = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  clock += dt;
  update(dt);
  drawWorld(ctx, run, VIEW_W, VIEW_H, clock);
  mapRect = drawPanel(ctx, run, VIEW_W, VIEW_H, clock, isMuted());
  drawOverlay(ctx, run, VIEW_W, VIEW_H, clock);
  requestAnimationFrame(frame);
}

// Screenshot staging and a tiny self-check hook for headless verification:
// ?shot=cover|deep|gate&seed=N, or ?probe=1 to expose the run summary.
const shotKind = params.get('shot');
if (shotKind && stageShot(run, shotKind, startLevel)) {
  snapCamera(run.levelState, VIEW_W, VIEW_H);
  clock = 4.25;
}
if (params.has('probe')) {
  window.__emberwick = () => ({
    phase: run.phase,
    level: run.level,
    score: run.score,
    embers: run.levelState ? run.levelState.embersHeld : 0,
    explored: run.levelState ? run.levelState.explored.size : 0,
    cells: run.levelState ? run.levelState.maze.cols * run.levelState.maze.rows : 0,
  });
}

announce('Emberwick. Press Enter or click Light the lantern to play.');
requestAnimationFrame(frame);
