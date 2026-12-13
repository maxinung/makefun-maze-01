// The parchment map in the side panel. Corridors ink themselves in as the
// keeper walks them; the gold gate is marked from the start, so the puzzle
// is finding the route, not guessing where the way out sits.

import { COLORS } from './config.js';
import { cellIndex } from './maze.js';

export function minimapRect(state, panelX, panelW, top, maxH) {
  const { cols, rows } = state.maze;
  const cell = Math.min((panelW - 36) / cols, maxH / rows);
  const w = cell * cols;
  const h = cell * rows;
  return { x: panelX + (panelW - w) / 2, y: top, w, h, cell };
}

export function drawMinimap(ctx, state, rect, now) {
  const { maze, explored } = state;
  const { x, y, w, h, cell } = rect;

  ctx.save();
  ctx.fillStyle = '#0d1526';
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.stroke();

  // Unexplored parchment stays dark, with a whisper of the grid.
  ctx.fillStyle = '#131e33';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,140,180,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 1; gx < maze.cols; gx++) {
    ctx.moveTo(x + gx * cell, y);
    ctx.lineTo(x + gx * cell, y + h);
  }
  for (let gy = 1; gy < maze.rows; gy++) {
    ctx.moveTo(x, y + gy * cell);
    ctx.lineTo(x + w, y + gy * cell);
  }
  ctx.stroke();

  // Explored corridors in warm sand, hedges as green strokes between them.
  for (const i of explored) {
    const c = maze.cells[i];
    ctx.fillStyle = '#e6d3a3';
    ctx.fillRect(x + c.x * cell, y + c.y * cell, cell + 0.5, cell + 0.5);
  }
  ctx.strokeStyle = '#1e5c46';
  ctx.lineWidth = Math.max(2, cell * 0.34);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const i of explored) {
    const c = maze.cells[i];
    const px = x + c.x * cell;
    const py = y + c.y * cell;
    if (c.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.x === maze.cols - 1 && c.walls[1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (c.y === maze.rows - 1 && c.walls[2]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  // Chalk crosses the keeper dropped to mark a junction.
  ctx.strokeStyle = '#7a5c2e';
  ctx.lineWidth = 1.6;
  for (const mark of state.chalk) {
    const px = x + (mark.x + 0.5) * cell;
    const py = y + (mark.y + 0.5) * cell;
    const r = cell * 0.26;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }

  // Known embers glow on the map once their corner has been seen.
  for (const ember of state.embers) {
    if (ember.taken || !explored.has(cellIndex(maze, ember.x, ember.y))) continue;
    dot(ctx, x + (ember.x + 0.5) * cell, y + (ember.y + 0.5) * cell, cell * 0.30, COLORS.ember);
  }

  // The gate: always marked, pulsing gently, labelled so it reads at a glance.
  const ex = x + (state.exit.x + 0.5) * cell;
  const ey = y + (state.exit.y + 0.5) * cell;
  const pulse = 1 + Math.sin(now * 3.2) * 0.18;
  ctx.fillStyle = state.gateOpen ? '#7dff9a' : COLORS.gold;
  ctx.strokeStyle = '#7a4d00';
  ctx.lineWidth = 1.5;
  diamond(ctx, ex, ey, cell * 0.52 * pulse);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 ${Math.max(11, cell * 0.72)}px Georgia, serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('EXIT', ex - cell * 0.75, ey + cell * 0.28);

  // Start flag and the keeper's own dot with a facing tick.
  dot(ctx, x + (state.start.x + 0.5) * cell, y + (state.start.y + 0.5) * cell, cell * 0.24, '#8fb7ff');
  const px = x + state.player.x * cell;
  const py = y + state.player.y * cell;
  ctx.strokeStyle = 'rgba(255,201,77,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, cell * (0.85 + Math.sin(now * 4) * 0.12), 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, px, py, cell * 0.34, COLORS.keeperCoat);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  return rect;
}

function dot(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2, r), 0, Math.PI * 2);
  ctx.fill();
}

function diamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
