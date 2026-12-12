// Maze generation for Neon Circuit.
// One job: build a fully connected grid maze and measure distances in it.
import { makeRng, shuffleInPlace } from './rng.js';

export const WALL = 1;
export const OPEN = 0;

// Recursive backtracker on odd-sized grids, then braid a few dead ends
// into loops so a wrong turn is a detour, not always a dead stop.
export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = OPEN;
  const dirs = [
    { dx: 0, dy: -2 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 },
    { dx: 2, dy: 0 },
  ];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    grid[cur.y + pick.dy / 2][cur.x + pick.dx / 2] = OPEN;
    grid[cur.y + pick.dy][cur.x + pick.dx] = OPEN;
    stack.push({ x: cur.x + pick.dx, y: cur.y + pick.dy });
  }
  // Braid: open a wall beside some dead ends to make loops.
  for (let y = 1; y < rows - 1; y += 2) {
    for (let x = 1; x < cols - 1; x += 2) {
      if (grid[y][x] !== OPEN) continue;
      if (openNeighbours(grid, x, y).length !== 1) continue;
      if (rng() < 0.22) {
        const walls = [];
        if (x > 1 && grid[y][x - 1] === WALL && grid[y][x - 2] === OPEN) walls.push({ x: x - 1, y });
        if (x < cols - 2 && grid[y][x + 1] === WALL && grid[y][x + 2] === OPEN) walls.push({ x: x + 1, y });
        if (y > 1 && grid[y - 1][x] === WALL && grid[y - 2][x] === OPEN) walls.push({ x, y: y - 1 });
        if (y < rows - 2 && grid[y + 1][x] === WALL && grid[y + 2][x] === OPEN) walls.push({ x, y: y + 1 });
        if (walls.length > 0) {
          const w = walls[Math.floor(rng() * walls.length)];
          grid[w.y][w.x] = OPEN;
        }
      }
    }
  }
  return grid;
}

export function openNeighbours(grid, x, y) {
  const out = [];
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];
  for (const d of dirs) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length && grid[ny][nx] === OPEN) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

export function distanceField(grid, start) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  dist[start.y][start.x] = 0;
  const queue = [{ ...start }];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(grid, cell.x, cell.y)) {
      if (dist[next.y][next.x] === -1) {
        dist[next.y][next.x] = dist[cell.y][cell.x] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

export function farthestOpenCell(grid, start) {
  const dist = distanceField(grid, start);
  let best = { ...start };
  let bestD = -1;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] === OPEN && dist[y][x] > bestD) {
        bestD = dist[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}
