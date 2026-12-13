// Drawing the garden itself: sand paths, hedge walls with flowers, the
// keeper and her lantern light, pickups, wisps and drifting fireflies.
// The camera follows the keeper; the panel map shows the wider picture.

import { TILE, COLORS, LANTERN_RADIUS } from './config.js';
import { cellIndex } from './maze.js';

export const camera = { x: 0, y: 0 };

function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function updateCamera(state, viewW, viewH, dt) {
  const targetX = state.player.x * TILE - viewW / 2;
  const targetY = state.player.y * TILE - viewH / 2;
  const maxX = state.maze.cols * TILE - viewW;
  const maxY = state.maze.rows * TILE - viewH;
  // A maze smaller than the view sits centred; a larger one scrolls, with
  // half a cell of breathing room past each hedge.
  const clampedX = maxX <= 0 ? maxX / 2 : Math.max(-TILE / 2, Math.min(maxX + TILE / 2, targetX));
  const clampedY = maxY <= 0 ? maxY / 2 : Math.max(-TILE / 2, Math.min(maxY + TILE / 2, targetY));
  const k = dt === 0 ? 1 : Math.min(1, dt * 7);
  camera.x += (clampedX - camera.x) * k;
  camera.y += (clampedY - camera.y) * k;
}

export function snapCamera(state, viewW, viewH) {
  camera.x = state.player.x * TILE - viewW / 2;
  camera.y = state.player.y * TILE - viewH / 2;
  updateCamera(state, viewW, viewH, 0);
}

export function screenToCell(px, py) {
  return {
    x: Math.floor((px + camera.x) / TILE),
    y: Math.floor((py + camera.y) / TILE),
  };
}

export function drawWorld(ctx, run, viewW, viewH, now) {
  const state = run.levelState;
  const { maze } = state;

  const lawn = ctx.createLinearGradient(0, 0, 0, viewH);
  lawn.addColorStop(0, '#123528');
  lawn.addColorStop(1, '#0a2018');
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, viewW, viewH);
  ctx.clip();
  ctx.translate(-camera.x, -camera.y);

  const x0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const x1 = Math.min(maze.cols - 1, Math.ceil((camera.x + viewW) / TILE) + 1);
  const y1 = Math.min(maze.rows - 1, Math.ceil((camera.y + viewH) / TILE) + 1);

  // Ground outside the maze reads as deep night grass.
  ctx.fillStyle = '#0f2c22';
  ctx.fillRect(-TILE * 2, -TILE * 2, (maze.cols + 4) * TILE, (maze.rows + 4) * TILE);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) drawPathCell(ctx, state, x, y);
  }
  drawTrail(ctx, state);
  for (const thorn of state.thorns) drawThorns(ctx, thorn, now);
  for (const mark of state.chalk) drawChalk(ctx, mark);
  drawGate(ctx, state, now);
  for (const ember of state.embers) if (!ember.taken) drawEmber(ctx, ember, now);
  for (const gem of state.gems) if (!gem.taken) drawGem(ctx, gem, now);
  for (const flask of state.flasks) if (!flask.taken) drawFlask(ctx, flask, now);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) drawHedges(ctx, state, x, y);
  }
  for (const wisp of state.wisps) drawWisp(ctx, wisp, now);
  drawKeeper(ctx, state, now);
  drawParticles(ctx, state);
  drawFireflies(ctx, state, now);

  ctx.restore();
  drawLanternShade(ctx, state, viewW, viewH, now);
}

function drawPathCell(ctx, state, x, y) {
  const px = x * TILE;
  const py = y * TILE;
  const explored = state.explored.has(cellIndex(state.maze, x, y));
  ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.path : COLORS.pathDark;
  ctx.fillRect(px, py, TILE, TILE);
  // Pebbles and worn patches, fixed per cell so the ground does not crawl.
  for (let i = 0; i < 3; i++) {
    const rx = px + 8 + hash(x, y, i) * (TILE - 16);
    const ry = py + 8 + hash(x, y, i + 9) * (TILE - 16);
    ctx.fillStyle = i === 0 ? 'rgba(140,115,75,0.35)' : 'rgba(255,244,214,0.28)';
    ctx.beginPath();
    ctx.ellipse(rx, ry, 3 + hash(x, y, i + 20) * 5, 2 + hash(x, y, i + 30) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!explored) {
    ctx.fillStyle = 'rgba(10,18,36,0.28)';
    ctx.fillRect(px, py, TILE, TILE);
  }
}

function hedgeBar(ctx, x, y, w, h, seedX, seedY) {
  ctx.fillStyle = COLORS.hedgeDark;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(w, h) / 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hedge;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 1, w - 4, h - 5, Math.min(w, h) / 2);
  ctx.fill();
  // Leafy bumps and the odd dusk flower along the bar.
  const along = Math.max(w, h);
  const bumps = Math.max(2, Math.floor(along / 13));
  for (let i = 0; i < bumps; i++) {
    const t = (i + 0.5) / bumps;
    const bx = w >= h ? x + t * w : x + w / 2 + (hash(seedX, seedY, i) - 0.5) * 5;
    const by = w >= h ? y + h / 2 + (hash(seedY, seedX, i) - 0.5) * 5 : y + t * h;
    ctx.fillStyle = hash(seedX, seedY, i + 40) > 0.5 ? COLORS.hedgeLight : COLORS.hedge;
    ctx.beginPath();
    ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (hash(seedX, seedY, i + 80) > 0.78) {
      ctx.fillStyle = hash(seedX, seedY, i + 90) > 0.5 ? '#ff9ec4' : '#ffd166';
      ctx.beginPath();
      ctx.arc(bx + 2, by - 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHedges(ctx, state, x, y) {
  const cell = state.maze.cells[cellIndex(state.maze, x, y)];
  const px = x * TILE;
  const py = y * TILE;
  const t = 15;
  if (cell.walls[0]) hedgeBar(ctx, px - 4, py - t / 2, TILE + 8, t, x, y * 3);
  if (cell.walls[3]) hedgeBar(ctx, px - t / 2, py - 4, t, TILE + 8, x * 3, y);
  if (x === state.maze.cols - 1 && cell.walls[1]) hedgeBar(ctx, px + TILE - t / 2, py - 4, t, TILE + 8, x * 5, y);
  if (y === state.maze.rows - 1 && cell.walls[2]) hedgeBar(ctx, px - 4, py + TILE - t / 2, TILE + 8, t, x, y * 5);
}

function drawTrail(ctx, state) {
  ctx.fillStyle = 'rgba(122,92,46,0.30)';
  for (const p of state.trail) {
    ctx.beginPath();
    ctx.ellipse(p.x * TILE, p.y * TILE, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.route.length > 1) {
    ctx.strokeStyle = 'rgba(255,201,77,0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(state.player.x * TILE, state.player.y * TILE);
    for (const step of state.route) ctx.lineTo((step.x + 0.5) * TILE, (step.y + 0.5) * TILE);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawThorns(ctx, thorn, now) {
  const px = thorn.x * TILE;
  const py = thorn.y * TILE;
  ctx.fillStyle = 'rgba(46,26,54,0.55)';
  ctx.beginPath();
  ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.42, TILE * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2b5c';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const bx = px + 10 + hash(thorn.x, thorn.y, i) * (TILE - 20);
    const by = py + TILE - 10;
    const sway = Math.sin(now * 1.4 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + sway, by - 16, bx + sway * 2, by - 26 - hash(thorn.x, thorn.y, i + 5) * 10);
    ctx.stroke();
  }
}

function drawChalk(ctx, mark) {
  const cx = (mark.x + 0.5) * TILE;
  const cy = (mark.y + 0.5) * TILE;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - 11); ctx.lineTo(cx + 11, cy + 11);
  ctx.moveTo(cx + 11, cy - 11); ctx.lineTo(cx - 11, cy + 11);
  ctx.stroke();
}

function drawGate(ctx, state, now) {
  const px = state.exit.x * TILE;
  const py = state.exit.y * TILE;
  const open = state.gateOpen;
  const glow = ctx.createRadialGradient(px + TILE / 2, py + TILE / 2, 4, px + TILE / 2, py + TILE / 2, TILE * 1.15);
  glow.addColorStop(0, open ? 'rgba(125,255,154,0.55)' : 'rgba(255,201,77,0.50)');
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - TILE, py - TILE, TILE * 3, TILE * 3);

  // Stone posts and an arch; bars while locked, open doorway once lit.
  ctx.fillStyle = COLORS.stoneDark;
  ctx.fillRect(px + 4, py + 8, 10, TILE - 8);
  ctx.fillRect(px + TILE - 14, py + 8, 10, TILE - 8);
  ctx.fillStyle = COLORS.stone;
  ctx.fillRect(px + 2, py + 2, TILE - 4, 12);
  ctx.fillStyle = open ? '#dfffe6' : '#2a3350';
  ctx.fillRect(px + 14, py + 14, TILE - 28, TILE - 14);
  if (!open) {
    ctx.strokeStyle = '#c8cede';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const bx = px + 20 + i * 9;
      ctx.beginPath();
      ctx.moveTo(bx, py + 14);
      ctx.lineTo(bx, py + TILE);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    const shimmer = Math.sin(now * 5) * 2;
    ctx.fillRect(px + TILE / 2 - 3 + shimmer, py + 16, 6, TILE - 18);
  }
  ctx.fillStyle = open ? '#7dff9a' : COLORS.gold;
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'OPEN' : 'EXIT', px + TILE / 2, py - 6);
}

function drawEmber(ctx, ember, now) {
  const cx = (ember.x + 0.5) * TILE;
  const cy = (ember.y + 0.5) * TILE + Math.sin(now * 3 + ember.x) * 3;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  glow.addColorStop(0, 'rgba(255,154,60,0.65)');
  glow.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ember;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17);
  ctx.quadraticCurveTo(cx + 11, cy - 2, cx + 7, cy + 10);
  ctx.quadraticCurveTo(cx, cy + 16, cx - 7, cy + 10);
  ctx.quadraticCurveTo(cx - 11, cy - 2, cx, cy - 17);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(cx, cy + 5, 4.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawGem(ctx, gem, now) {
  const cx = (gem.x + 0.5) * TILE;
  const cy = (gem.y + 0.5) * TILE + Math.sin(now * 2.4 + gem.y * 2) * 2.5;
  ctx.fillStyle = COLORS.gem;
  ctx.strokeStyle = '#0d6e5c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 9, cy - 2);
  ctx.lineTo(cx, cy + 13);
  ctx.lineTo(cx - 9, cy - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 9, cy - 2);
  ctx.lineTo(cx, cy - 2);
  ctx.closePath();
  ctx.fill();
}

function drawFlask(ctx, flask, now) {
  const cx = (flask.x + 0.5) * TILE;
  const cy = (flask.y + 0.5) * TILE + Math.sin(now * 2 + flask.x) * 2;
  ctx.fillStyle = '#7a4d1e';
  ctx.fillRect(cx - 4, cy - 16, 8, 7);
  ctx.fillStyle = '#ffb84d';
  ctx.strokeStyle = '#8a5a17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 10, cy - 10, 20, 24, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(cx - 6, cy - 6, 4, 15);
}

function drawWisp(ctx, wisp, now) {
  const cx = wisp.x * TILE;
  const cy = wisp.y * TILE + Math.sin(now * 3.4 + wisp.phase) * 4;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
  glow.addColorStop(0, 'rgba(177,140,255,0.55)');
  glow.addColorStop(1, 'rgba(177,140,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(203,182,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 13, Math.PI, 0);
  ctx.quadraticCurveTo(cx + 13, cy + 12, cx + 7, cy + 8);
  ctx.quadraticCurveTo(cx + 3, cy + 15, cx, cy + 8);
  ctx.quadraticCurveTo(cx - 3, cy + 15, cx - 7, cy + 8);
  ctx.quadraticCurveTo(cx - 13, cy + 12, cx - 13, cy - 4);
  ctx.fill();
  ctx.fillStyle = '#241445';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 4, 2.4, 0, Math.PI * 2);
  ctx.arc(cx + 5, cy - 4, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawKeeper(ctx, state, now) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x * TILE, p.y * TILE);
  ctx.scale(1.28, 1.28);
  ctx.translate(-p.x * TILE, -p.y * TILE);
  const cx = p.x * TILE;
  const cy = p.y * TILE;
  const bob = p.moving ? Math.abs(Math.sin(now * 11)) * 3 : Math.sin(now * 2) * 1;
  const blink = state.invulnerable > 0 && Math.floor(now * 10) % 2 === 0;

  ctx.fillStyle = 'rgba(40,28,14,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (blink) ctx.globalAlpha = 0.45;

  // Coat, scarf, face and the wide keeper's hat.
  ctx.fillStyle = COLORS.keeperCoat;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 16 - bob);
  ctx.quadraticCurveTo(cx - 13, cy - 8 - bob, cx, cy - 10 - bob);
  ctx.quadraticCurveTo(cx + 13, cy - 8 - bob, cx + 12, cy + 16 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(cx - 8, cy - 9 - bob, 16, 5);
  ctx.fillStyle = '#f6c99b';
  ctx.beginPath();
  ctx.arc(cx, cy - 17 - bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.arc(cx + p.faceX * 3 - 3.4, cy - 18 - bob, 1.5, 0, Math.PI * 2);
  ctx.arc(cx + p.faceX * 3 + 3.4, cy - 18 - bob, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.keeperHat;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 24 - bob, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - 9, cy - 36 - bob, 18, 13, 5);
  ctx.fill();

  // The lantern swings from the leading hand.
  const lx = cx + (p.faceX >= 0 ? 17 : -17);
  const ly = cy + 4 - bob + Math.sin(now * (p.moving ? 9 : 2.4)) * 2.5;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  glow.addColorStop(0, 'rgba(255,201,77,0.75)');
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3d14';
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - 6, ly - 8, 12, 16);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(lx - 4, ly - 5, 8, 10);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * TILE, p.y * TILE, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFireflies(ctx, state, now) {
  for (let i = 0; i < 26; i++) {
    const fx = (hash(i, 7, 1) * state.maze.cols + Math.sin(now * 0.35 + i * 1.7) * 0.6) * TILE;
    const fy = (hash(i, 13, 2) * state.maze.rows + Math.cos(now * 0.28 + i * 2.3) * 0.6) * TILE;
    const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(now * 1.6 + i * 2.1));
    ctx.fillStyle = `rgba(255,233,168,${0.55 * twinkle})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Darkness closes in beyond the lantern, but never hides the nearby maze:
// the edge of the light is where a dead end can be felt coming.
function drawLanternShade(ctx, state, viewW, viewH, now) {
  const px = state.player.x * TILE - camera.x;
  const py = state.player.y * TILE - camera.y;
  const flicker = 1 + Math.sin(now * 9.3) * 0.012 + Math.sin(now * 23.7) * 0.008;
  const radius = LANTERN_RADIUS * TILE * flicker;
  const shade = ctx.createRadialGradient(px, py, radius * 0.42, px, py, radius);
  shade.addColorStop(0, 'rgba(6,10,24,0)');
  shade.addColorStop(0.72, 'rgba(6,10,24,0.18)');
  shade.addColorStop(1, 'rgba(5,8,20,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, viewW, viewH);
}
