// Circuit rules: switches, cycling lasers, energy cells and the exit terminal.
// One job: the rules of a run. Rendering and input live elsewhere.
import { LEVELS, LASER_PERIOD_MS, LASER_ON_MS, HINT_SECONDS_COST, LASER_GROUP_NAMES } from './config.js';
import { generateMaze, farthestOpenCell, openNeighbours, distanceField, OPEN } from './maze.js';
import { makeRng, shuffleInPlace } from './rng.js';

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function createWorld(levelIndex, seedOverride) {
  const level = LEVELS[levelIndex];
  const seed = seedOverride ?? level.seed;
  const grid = generateMaze(level.cols, level.rows, seed);
  const start = { x: 1, y: 1 };
  const exit = farthestOpenCell(grid, start);
  const rng = makeRng(seed + 913);

  const world = {
    levelIndex,
    level,
    grid,
    cols: level.cols,
    rows: level.rows,
    start: { ...start },
    exit: { ...exit },
    player: { ...start },
    previous: { ...start },
    slideFrom: 0,
    slideTo: 0,
    sliding: false,
    switches: [],
    lasers: [],
    laserGroups: [],
    cells: [],
    collectedCells: 0,
    totalCells: level.cells,
    moves: 0,
    elapsedMs: 0,
    penaltyMs: 0,
    started: false,
    won: false,
    paused: false,
    hintPath: [],
    hintUntil: 0,
    toast: '',
    toastUntil: 0,
    bumpUntil: 0,
    bumpCell: null,
    flashUntil: 0,
    visited: new Set(),
    now: 0,
    laserNow: 0,
    switchCooldownUntil: 0,
  };
  placeCircuit(world, rng);
  markVisited(world, start.x, start.y);
  return world;
}

function corridorPath(grid, start, exit) {
  const dist = distanceField(grid, start);
  if (dist[exit.y][exit.x] < 0) return [];
  const path = [];
  let cur = { ...exit };
  while (!(cur.x === start.x && cur.y === start.y)) {
    path.unshift(cur);
    const d = dist[cur.y][cur.x];
    const prev = openNeighbours(grid, cur.x, cur.y).find((n) => dist[n.y][n.x] === d - 1);
    if (!prev) return [];
    cur = prev;
  }
  return path;
}

function distanceFieldBlocked(grid, start, blocked) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  dist[start.y][start.x] = 0;
  const queue = [{ ...start }];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(grid, cell.x, cell.y)) {
      if (blocked.has(cellKey(next.x, next.y))) continue;
      if (dist[next.y][next.x] === -1) {
        dist[next.y][next.x] = dist[cell.y][cell.x] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

function placeCircuit(world, rng) {
  const dist = distanceField(world.grid, world.start);
  const corridor = corridorPath(world.grid, world.start, world.exit);
  const used = new Set([cellKey(world.start.x, world.start.y), cellKey(world.exit.x, world.exit.y)]);

  // Laser barriers sit on the start-to-exit corridor, spread along it,
  // one or two adjacent corridor cells per group, so the route really
  // passes through every laser gate.
  const groupCount = world.level.laserGroups;
  const laserCells = [];
  for (let g = 0; g < groupCount; g += 1) {
    const idx = Math.floor((corridor.length * (g + 1)) / (groupCount + 1));
    const spot = corridor[Math.max(3, Math.min(corridor.length - 2, idx))];
    if (!spot) continue;
    const group = { index: g, flipped: false, offsetMs: g * 1700, cells: [] };
    const spots = [spot];
    const next = corridor[Math.max(3, Math.min(corridor.length - 2, idx)) + 1];
    if (next && !used.has(cellKey(next.x, next.y)) && world.level.cols >= 15) spots.push(next);
    for (const s of spots) {
      if (used.has(cellKey(s.x, s.y))) continue;
      used.add(cellKey(s.x, s.y));
      group.cells.push({ x: s.x, y: s.y, group: g });
      laserCells.push({ x: s.x, y: s.y, group: g });
    }
    if (group.cells.length > 0) world.laserGroups.push(group);
  }
  world.lasers = laserCells;

  // Switches must be reachable without crossing any laser: place them
  // using the distance field that treats laser cells as blocked. They
  // never sit on the main start-to-exit corridor, so flipping a phase
  // is a deliberate detour, never an accidental toggle on every
  // crossing of the main route.
  const blocked = new Set(laserCells.map((c) => cellKey(c.x, c.y)));
  const reach = distanceFieldBlocked(world.grid, world.start, blocked);
  const corridorSet = new Set(corridor.map((c) => cellKey(c.x, c.y)));
  const switchCandidates = [];
  for (let y = 1; y < world.rows - 1; y += 1) {
    for (let x = 1; x < world.cols - 1; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      if (used.has(cellKey(x, y))) continue;
      if (corridorSet.has(cellKey(x, y))) continue;
      if (reach[y][x] < 0) continue;
      switchCandidates.push({ x, y, d: reach[y][x] });
    }
  }
  if (switchCandidates.length < world.laserGroups.length) {
    for (let y = 1; y < world.rows - 1; y += 1) {
      for (let x = 1; x < world.cols - 1; x += 1) {
        if (world.grid[y][x] !== OPEN) continue;
        if (used.has(cellKey(x, y))) continue;
        if (reach[y][x] < 0) continue;
        if (!switchCandidates.some((c) => c.x === x && c.y === y)) {
          switchCandidates.push({ x, y, d: reach[y][x] });
        }
      }
    }
  }
  shuffleInPlace(switchCandidates, rng);
  switchCandidates.sort((a, b) => b.d - a.d);
  world.switches = world.laserGroups.map((group, i) => {
    const spot = switchCandidates[i * 2] || switchCandidates[0] || { x: world.start.x + 1, y: world.start.y };
    used.add(cellKey(spot.x, spot.y));
    return { x: spot.x, y: spot.y, group: group.index };
  });

  // Energy cells: spread far from the start, reachable on the open grid.
  // A cell may sit past a laser gate — lasers cycle off, and switches
  // flip the phase, so every cell stays reachable with timing.
  const cellCandidates = [];
  for (let y = 1; y < world.rows - 1; y += 1) {
    for (let x = 1; x < world.cols - 1; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      if (used.has(cellKey(x, y))) continue;
      if (dist[y][x] < 0) continue;
      cellCandidates.push({ x, y, d: dist[y][x] });
    }
  }
  shuffleInPlace(cellCandidates, rng);
  cellCandidates.sort((a, b) => b.d - a.d);
  const picked = [];
  for (const spacing of [4, 2, 0]) {
    picked.length = 0;
    for (const cell of cellCandidates) {
      if (picked.length >= world.level.cells) break;
      if (picked.every((p) => Math.max(Math.abs(p.x - cell.x), Math.abs(p.y - cell.y)) >= spacing)) {
        picked.push(cell);
      }
    }
    if (picked.length >= world.level.cells) break;
  }
  world.cells = picked.map((c) => ({ x: c.x, y: c.y, taken: false }));
}

export function markVisited(world, x, y) {
  world.visited.add(cellKey(x, y));
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < world.cols && ny >= 0 && ny < world.rows) {
        world.visited.add(cellKey(nx, ny));
      }
    }
  }
}

// A laser group's raw cycle: on for the first part of each period,
// off for the rest, offset per group. A switch flips the phase.
export function laserGroupOn(world, groupIndex) {
  const group = world.laserGroups[groupIndex];
  if (!group) return false;
  const phase = (((world.laserNow - group.offsetMs) % LASER_PERIOD_MS) + LASER_PERIOD_MS) % LASER_PERIOD_MS;
  const cycleOn = phase < LASER_ON_MS;
  return group.flipped ? !cycleOn : cycleOn;
}

export function laserAt(world, x, y) {
  return world.lasers.find((l) => l.x === x && l.y === y) || null;
}

export function laserBlocks(world, x, y) {
  const laser = laserAt(world, x, y);
  if (!laser) return false;
  return laserGroupOn(world, laser.group);
}

export function switchAt(world, x, y) {
  return world.switches.find((s) => s.x === x && s.y === y) || null;
}

export function terminalUnlocked(world) {
  return world.collectedCells >= world.totalCells;
}

export function canEnterCell(world, x, y) {
  if (x < 0 || x >= world.cols || y < 0 || y >= world.rows) return false;
  if (world.grid[y][x] !== OPEN) return false;
  if (laserBlocks(world, x, y)) return false;
  if (x === world.exit.x && y === world.exit.y && !terminalUnlocked(world)) return false;
  return true;
}

export function findPath(world, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const startKey = cellKey(from.x, from.y);
  prev.set(startKey, null);
  const queue = [{ ...from }];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(world.grid, cell.x, cell.y)) {
      if (!canEnterCell(world, next.x, next.y)) continue;
      const key = cellKey(next.x, next.y);
      if (prev.has(key)) continue;
      prev.set(key, cell);
      if (next.x === to.x && next.y === to.y) {
        const path = [];
        let cur = next;
        while (cur && !(cur.x === from.x && cur.y === from.y)) {
          path.unshift(cur);
          cur = prev.get(cellKey(cur.x, cur.y));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return [];
}

export function hintPathFor(world) {
  for (const cell of world.cells) {
    if (cell.taken) continue;
    const path = findPath(world, world.player, cell);
    if (path.length > 0) return path;
  }
  const exitPath = findPath(world, world.player, world.exit);
  if (exitPath.length > 0) return exitPath;
  for (const sw of world.switches) {
    const path = findPath(world, world.player, sw);
    if (path.length > 0) return path;
  }
  return [];
}

export function applyHint(world) {
  const path = hintPathFor(world);
  if (path.length === 0) {
    world.toast = 'No route right now — wait for a laser to cycle off, or hit a switch.';
    world.toastUntil = world.now + 2000;
    return false;
  }
  world.hintPath = path;
  world.hintUntil = world.now + 2600;
  world.penaltyMs += HINT_SECONDS_COST * 1000;
  world.toast = `Route shown (+${HINT_SECONDS_COST}s)`;
  world.toastUntil = world.now + 1800;
  return true;
}

export function isDeadEnd(world, x, y) {
  if (x === world.exit.x && y === world.exit.y) return false;
  if (world.cells.some((c) => c.x === x && c.y === y && !c.taken)) return false;
  if (switchAt(world, x, y)) return false;
  return openNeighbours(world.grid, x, y).length === 1;
}

// One grid step. Returns 'moved' | 'bump' | 'win' | 'blocked' | 'switch' | 'cell'.
export function stepPlayer(world, dx, dy) {
  if (world.won || world.paused) return 'blocked';
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (!canEnterCell(world, nx, ny)) {
    world.bumpCell = { x: nx, y: ny };
    world.bumpUntil = world.now + 220;
    const outOfBounds = nx < 0 || nx >= world.cols || ny < 0 || ny >= world.rows;
    if (nx === world.exit.x && ny === world.exit.y && !terminalUnlocked(world)) {
      world.toast = `Terminal locked — route ${world.totalCells - world.collectedCells} more cell${world.totalCells - world.collectedCells === 1 ? '' : 's'} first!`;
    } else if (laserBlocks(world, nx, ny)) {
      world.toast = 'Laser live! Wait for the cycle or flip its switch.';
    } else {
      world.toast = outOfBounds || world.grid[ny] === undefined || world.grid[ny][nx] !== OPEN ? 'A wall. Turn back!' : 'Blocked.';
    }
    world.toastUntil = world.now + 1400;
    return 'bump';
  }
  world.previous = { ...world.player };
  world.player = { x: nx, y: ny };
  world.slideFrom = world.now;
  world.slideTo = world.now + 110;
  world.sliding = true;
  world.moves += 1;
  world.started = true;
  world.hintPath = [];
  markVisited(world, nx, ny);

  const sw = switchAt(world, nx, ny);
  if (sw && world.now >= world.switchCooldownUntil) {
    const group = world.laserGroups[sw.group];
    if (group) group.flipped = !group.flipped;
    world.switchCooldownUntil = world.now + 350;
    world.flashUntil = world.now + 350;
    world.toast = `${LASER_GROUP_NAMES[sw.group]} laser phase flipped!`;
    world.toastUntil = world.now + 1800;
    collectAt(world, nx, ny);
    return 'switch';
  }
  const gotCell = collectAt(world, nx, ny);
  if (nx === world.exit.x && ny === world.exit.y) {
    world.won = true;
    world.toast = 'Terminal lit — circuit complete!';
    return 'win';
  }
  if (isDeadEnd(world, nx, ny)) {
    world.toast = 'Dead end — a wrong turn costs time.';
    world.toastUntil = world.now + 1600;
  }
  return gotCell ? 'cell' : 'moved';
}

function collectAt(world, x, y) {
  for (const cell of world.cells) {
    if (!cell.taken && cell.x === x && cell.y === y) {
      cell.taken = true;
      world.collectedCells += 1;
      world.toast = `Energy cell ${world.collectedCells}/${world.totalCells} routed!`;
      world.toastUntil = world.now + 1400;
      return true;
    }
  }
  return false;
}

export function updateWorld(world, now, deltaMs) {
  world.now = now;
  world.laserNow = now;
  if (world.paused || world.won) return;
  if (world.started) world.elapsedMs += deltaMs;
}

export function exploredPercent(world) {
  let open = 0;
  let seen = 0;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      open += 1;
      if (world.visited.has(cellKey(x, y))) seen += 1;
    }
  }
  return open === 0 ? 0 : Math.round((seen / open) * 100);
}

export function laserStatusText(world) {
  return world.laserGroups
    .map((g, i) => `${LASER_GROUP_NAMES[i]}:${laserGroupOn(world, i) ? 'ON' : 'OFF'}`)
    .join('  ');
}

export function displaySeconds(world) {
  return Math.floor((world.elapsedMs + world.penaltyMs) / 1000);
}

export function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
