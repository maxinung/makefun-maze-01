// Maze growing and route-finding. A maze is a grid of cells; each cell
// remembers which of its four sides still carry a hedge.

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, opposite: 1 },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// Depth-first carving makes long winding corridors; afterwards a few extra
// hedges are knocked through (braiding) so later levels offer loops and
// shortcuts instead of one forced route.
export function growMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = current.x + DIRS[d].dx;
      const ny = current.y + DIRS[d].dy;
      if (inside(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].visited) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const next = cells[cellIndex(maze, current.x + DIRS[dir].dx, current.y + DIRS[dir].dy)];
    current.walls[dir] = false;
    next.walls[DIRS[dir].opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  for (const cell of cells) {
    for (const dir of [1, 2]) {
      const nx = cell.x + DIRS[dir].dx;
      const ny = cell.y + DIRS[dir].dy;
      if (!inside(maze, nx, ny) || !cell.walls[dir]) continue;
      if (rng.chance(braidChance)) {
        cell.walls[dir] = false;
        cells[cellIndex(maze, nx, ny)].walls[DIRS[dir].opposite] = false;
      }
    }
  }
  return maze;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (let d = 0; d < 4; d++) {
    if (cell.walls[d]) continue;
    const nx = x + DIRS[d].dx;
    const ny = y + DIRS[d].dy;
    if (inside(maze, nx, ny)) out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances from one cell; used for placing pickups far from
// the start, for click-to-walk routes, and for the wisps' hunting.
export function distanceField(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    for (const n of openNeighbours(maze, x, y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] !== -1) continue;
      dist[i] = dist[cellIndex(maze, x, y)] + 1;
      queue.push(n);
    }
  }
  return dist;
}

export function findRoute(maze, sx, sy, tx, ty) {
  if (!inside(maze, tx, ty)) return null;
  const prev = new Map();
  const seen = new Set([cellIndex(maze, sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (seen.has(i)) continue;
      seen.add(i);
      prev.set(i, cur);
      queue.push(n);
    }
  }
  if (!seen.has(cellIndex(maze, tx, ty))) return null;
  const route = [];
  let cur = { x: tx, y: ty };
  while (!(cur.x === sx && cur.y === sy)) {
    route.push(cur);
    cur = prev.get(cellIndex(maze, cur.x, cur.y));
    if (!cur) return null;
  }
  route.push({ x: sx, y: sy });
  return route.reverse();
}

export function deadEnds(maze) {
  return maze.cells.filter((c) => c.walls.filter(Boolean).length === 3);
}
