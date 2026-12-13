// The side panel and the full-screen cards: title, pause, level complete,
// lantern-out and victory. Buttons drawn here report their rectangles so
// the mouse handler in main.js can hit-test the very same boxes.

import { COLORS, PANEL_W, FINAL_LEVEL, formatClock } from './config.js';
import { exploredShare } from './state.js';
import { drawMinimap, minimapRect, roundRect } from './minimap.js';

export const buttons = [];

function button(ctx, id, x, y, w, h, label, accent) {
  buttons.push({ id, x, y, w, h });
  ctx.fillStyle = accent ? '#8a5a17' : '#223154';
  ctx.strokeStyle = accent ? COLORS.gold : COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function stat(ctx, x, y, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.faint;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color || COLORS.ink;
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText(value, x, y + 26);
}

export function drawPanel(ctx, run, viewW, viewH, now, muted) {
  const state = run.levelState;
  const px = viewW;
  buttons.length = 0;

  const grad = ctx.createLinearGradient(px, 0, px + PANEL_W, 0);
  grad.addColorStop(0, '#141f38');
  grad.addColorStop(1, '#0e1628');
  ctx.fillStyle = grad;
  ctx.fillRect(px, 0, PANEL_W, viewH);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(px, 0, 2, viewH);

  const left = px + 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('EMBERWICK', left, 42);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('a lantern maze at dusk', left, 64);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`LEVEL ${run.level} / ${FINAL_LEVEL}`, px + PANEL_W - 22, 42);
  ctx.textAlign = 'left';

  if (!state) return null;

  stat(ctx, left, 92, 'TIME', formatClock(state.elapsed));
  stat(ctx, left + 108, 92, 'SCORE', String(run.score), COLORS.gold);
  stat(ctx, left + 216, 92, 'STEPS', String(state.steps));

  // Lantern oil: the run's real clock. It drains faster in the thorns and
  // a wisp's touch splashes a chunk away.
  ctx.fillStyle = COLORS.faint;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText('LANTERN OIL', left, 140);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.oil < 20 ? COLORS.danger : COLORS.ink;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText(`${Math.ceil(state.oil)}s`, px + PANEL_W - 22, 140);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0a1120';
  roundRect(ctx, left, 148, PANEL_W - 44, 14, 7);
  ctx.fill();
  const oilShare = Math.max(0, Math.min(1, state.oil / state.oilMax));
  ctx.fillStyle = state.oil < 20 ? COLORS.danger : COLORS.oil;
  if (oilShare > 0.01) {
    roundRect(ctx, left + 2, 150, (PANEL_W - 48) * oilShare, 10, 5);
    ctx.fill();
  }

  // Embers held versus embers the gate wants, drawn as little flames.
  ctx.fillStyle = COLORS.faint;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(state.gateOpen ? 'GATE OPEN — RUN FOR THE GOLD DIAMOND' : 'EMBERS TO OPEN THE GATE', left, 188);
  for (let i = 0; i < state.embers.length; i++) {
    const fx = left + 14 + i * 34;
    const fy = 212;
    const held = i < state.embersHeld;
    ctx.fillStyle = held ? COLORS.ember : '#33415f';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 13);
    ctx.quadraticCurveTo(fx + 9, fy - 1, fx + 6, fy + 8);
    ctx.quadraticCurveTo(fx, fy + 13, fx - 6, fy + 8);
    ctx.quadraticCurveTo(fx - 9, fy - 1, fx, fy - 13);
    ctx.fill();
    if (held) {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(fx, fy + 3, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = COLORS.gem;
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`◆ ${state.gemsHeld} gems`, px + PANEL_W - 22, 218);
  ctx.textAlign = 'left';

  ctx.fillStyle = COLORS.faint;
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(`MAP — ${Math.round(exploredShare(state) * 100)}% CHARTED`, left, 246);
  const rect = minimapRect(state, px, PANEL_W, 258, 252);
  drawMinimap(ctx, state, rect, now);

  const controlsY = 258 + rect.h + 34;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px Georgia, serif';
  const lines = [
    'WASD / arrows — walk      Shift — dash',
    'Click a corridor — walk there',
    'Space — chalk mark        P — pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, left, controlsY + i * 19));

  const by = viewH - 52;
  button(ctx, 'pause', left, by, 92, 36, run.phase === 'paused' ? '▶ Resume' : '❚❚ Pause');
  button(ctx, 'chalk', left + 102, by, 92, 36, `✕ Chalk ${state.chalk.length}`);
  button(ctx, 'mute', left + 204, by, 100, 36, muted ? '♪ Sound off' : '♪ Sound on');
  return rect;
}

function card(ctx, viewW, viewH, title, lines, actionLabel) {
  ctx.fillStyle = 'rgba(6,10,20,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  const w = 560;
  const h = 118 + lines.length * 30 + 74;
  const x = (viewW - w) / 2;
  const y = (viewH - h) / 2;
  ctx.fillStyle = 'rgba(18,28,50,0.97)';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText(title, viewW / 2, y + 62);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '18px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 104 + i * 30));
  if (actionLabel) {
    button(ctx, 'confirm', viewW / 2 - 130, y + h - 66, 260, 44, actionLabel, true);
  }
}

export function drawOverlay(ctx, run, viewW, viewH, now) {
  const state = run.levelState;
  if (run.phase === 'title') {
    card(ctx, viewW, viewH, 'EMBERWICK', [
      'The garden gate only opens for a keeper',
      'carrying every ember hidden in the hedges.',
      'Chart the maze on your map, mind the wisps,',
      'and reach the gold EXIT before the oil runs dry.',
      '',
      'WASD / arrows or click a corridor to walk.',
    ], '▶  Light the lantern');
  } else if (run.phase === 'paused') {
    card(ctx, viewW, viewH, 'PAUSED', [
      `Level ${run.level} · ${formatClock(state.elapsed)} · score ${run.score}`,
      'The wisps wait with you. Mostly.',
    ], '▶  Keep walking');
  } else if (run.phase === 'levelDone') {
    card(ctx, viewW, viewH, `LEVEL ${run.level} CLEAR`, [
      `Time ${formatClock(state.elapsed)}   ·   steps ${state.steps}   ·   gems ${state.gemsHeld}`,
      `Oil left ${Math.ceil(state.oil)}s → time bonus +${state.timeBonus}`,
      `Score ${run.score}   ·   map charted ${Math.round(exploredShare(state) * 100)}%`,
      run.level >= FINAL_LEVEL ? 'That was the last garden…' : 'The next garden is bigger, and darker.',
    ], run.level >= FINAL_LEVEL ? '▶  See the dawn' : `▶  Level ${run.level + 1}`);
  } else if (run.phase === 'dark') {
    card(ctx, viewW, viewH, 'THE LANTERN DIED', [
      `Level ${run.level} · ${formatClock(state.elapsed)} · embers ${state.embersHeld}/${state.embers.length}`,
      'Out of oil in the hedges. The wisps keep the dark.',
      'Flasks refill the lantern — detours can pay.',
    ], '↻  Relight and retry');
  } else if (run.phase === 'victory') {
    card(ctx, viewW, viewH, 'DAWN OVER EMBERWICK', [
      `All ${FINAL_LEVEL} gardens crossed.`,
      `Total time ${formatClock(run.totalTime)}   ·   gems ${run.totalGems}   ·   lanterns lost ${run.deaths}`,
      `Final score ${run.score}`,
    ], '↻  Walk it again');
  }

  if (run.message && now < run.messageUntil && run.phase === 'playing') {
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(run.message).width + 44;
    const x = (viewW - w) / 2;
    ctx.fillStyle = 'rgba(10,16,30,0.88)';
    ctx.strokeStyle = COLORS.panelEdge;
    roundRect(ctx, x, 18, w, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(run.message, viewW / 2, 45);
  }
}
