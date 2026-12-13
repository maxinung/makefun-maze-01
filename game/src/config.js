// Emberwick: tuning constants and the dusk-garden palette, in one place so
// every other module reads the same numbers.

export const TILE = 56;              // pixels per maze cell in the main view
export const PANEL_W = 348;          // right-hand panel: stats plus minimap
export const WALK_SPEED = 4.6;       // cells per second
export const DASH_MULTIPLIER = 1.65;
export const PLAYER_RADIUS = 0.30;   // in cells, for wall collision
export const REVEAL_RADIUS = 2.7;    // cells of map revealed around the keeper
export const LANTERN_RADIUS = 4.4;   // cells of warm light in the main view
export const CHALK_LIMIT = 14;
export const FINAL_LEVEL = 8;

export const COLORS = {
  night: '#101827',
  panel: '#182238',
  panelEdge: '#2c3a5e',
  ink: '#f3ead2',
  dim: '#a9b4cc',
  faint: '#6d7a99',
  hedge: '#1e5c46',
  hedgeDark: '#14402f',
  hedgeLight: '#2e7d5b',
  stone: '#8d94a6',
  stoneDark: '#5d6478',
  path: '#d9c49a',
  pathDark: '#c3ab7d',
  pathEdge: '#a98f63',
  gold: '#ffc94d',
  ember: '#ff9a3c',
  gem: '#4fe3c1',
  oil: '#ffb84d',
  danger: '#ff6b6b',
  wisp: '#b18cff',
  chalk: '#ffffff',
  keeperCoat: '#c94f42',
  keeperHat: '#f2c14e',
};

// One row per level: the garden grows, the dark gets busier, and the oil
// allowance tightens relative to the size of the maze.
export function levelSpec(level) {
  const n = Math.min(level, FINAL_LEVEL);
  return {
    cols: 13 + n * 2,
    rows: 9 + n,
    embers: 2 + Math.ceil(n / 2),
    gems: 4 + n,
    flasks: 2,
    thorns: n >= 2 ? 2 + n : 0,
    wisps: Math.min(1 + Math.floor(n / 2), 4),
    braid: 0.05 + n * 0.018,
    oilSeconds: 95 + n * 22,
  };
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}
