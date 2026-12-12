// Deterministic screenshot scenes for Neon Circuit.
// One job: stage ?shot= scenes by playing the real rules forward from a
// fresh seeded world, waiting out live lasers the way a player must.
import { LEVELS } from './config.js';
import { createWorld, findPath, stepPlayer, canEnterCell, exploredPercent, laserAt } from './circuit.js';

// Advance the laser clock until a cell can be entered, or give up.
function waitForCell(world, cell) {
  for (let i = 0; i < 60; i += 1) {
    if (canEnterCell(world, cell.x, cell.y)) return true;
    world.now += 100;
    world.laserNow = world.now;
  }
  return canEnterCell(world, cell.x, cell.y);
}

function walkPath(world, path) {
  for (const cell of path) {
    if (!waitForCell(world, cell)) return;
    const dx = Math.sign(cell.x - world.player.x);
    const dy = Math.sign(cell.y - world.player.y);
    world.now += 120;
    world.laserNow = world.now;
    stepPlayer(world, dx, dy);
    world.now += 120;
    world.laserNow = world.now;
    if (world.won) break;
  }
}

function walkToward(world, target, maxSteps) {
  let steps = 0;
  while (steps < (maxSteps || 200) && !world.won) {
    const path = findPath(world, world.player, target);
    if (path.length === 0) {
      // No route at this laser phase: wait a beat and try again.
      world.now += 120;
      world.laserNow = world.now;
      steps += 1;
      if (world.player.x === target.x && world.player.y === target.y) break;
      const retry = findPath(world, world.player, target);
      if (retry.length === 0 && steps > 60) break;
      if (retry.length === 0) continue;
      walkPath(world, retry.slice(0, 1));
      steps += 1;
      continue;
    }
    walkPath(world, path.slice(0, 1));
    steps += 1;
    if (world.player.x === target.x && world.player.y === target.y) break;
  }
}

function collectNearestCell(world) {
  let best = null;
  let bestPath = null;
  for (const cell of world.cells) {
    if (cell.taken) continue;
    const path = findPath(world, world.player, cell);
    if (path.length > 0 && (!bestPath || path.length < bestPath.length)) {
      best = cell;
      bestPath = path;
    }
  }
  if (best) walkToward(world, best, 80);
}

export function stageShot(world, shotName) {
  if (shotName === 'start') {
    world.now = 1000;
    world.laserNow = 1000;
    world.elapsedMs = 0;
    return world;
  }
  if (shotName === 'play') {
    // Mid-run: one cell routed, a switch flipped, lasers live, hint shown.
    world.now = 1000;
    world.laserNow = 1000;
    world.started = true;
    // Mid-run, not near-finished: route exactly one cell, then take a
    // few steps toward the exit. The laser stays live in this scene:
    // no switch is stepped on, and any incidental flip is undone so
    // the staged phase shows a live beam.
    collectNearestCell(world);
    const exitPath = findPath(world, world.player, world.exit);
    if (exitPath.length > 4) walkPath(world, exitPath.slice(0, 3));
    for (const group of world.laserGroups) group.flipped = false;
    world.elapsedMs = 83000;
    world.penaltyMs = 0;
    // Freeze the laser clock at a phase where group 0 is live.
    world.now = 1000;
    world.laserNow = 1000;
    world.toast = 'Energy cell routed — keep the current flowing!';
    world.toastUntil = world.now + 30000;
    const hint = findPath(world, world.player, world.exit);
    if (hint.length === 0) {
      const cell = world.cells.find((c) => !c.taken);
      if (cell) world.hintPath = findPath(world, world.player, cell).slice(0, 10);
    } else {
      world.hintPath = hint.slice(0, 10);
    }
    world.hintUntil = world.now + 30000;
    return world;
  }
  if (shotName === 'map') {
    // Deep in level 3: two laser groups, most cells routed, map well filled.
    const deep = createWorld(2);
    deep.now = 1000;
    deep.laserNow = 1000;
    deep.started = true;
    // Two laser groups rarely cycle off together, so flip the switches
    // first — that is the intended route — then collect the cells.
    for (const sw of [...deep.switches]) walkToward(deep, sw, 140);
    for (const cell of [...deep.cells]) walkToward(deep, cell, 140);
    const exitPath = findPath(deep, deep.player, deep.exit);
    if (exitPath.length > 6) walkPath(deep, exitPath.slice(0, 5));
    deep.elapsedMs = 187000;
    deep.now = 1000;
    deep.laserNow = 1000;
    deep.toast = `Map ${exploredPercent(deep)}% explored — lasers live, switches flip the phase!`;
    deep.toastUntil = deep.now + 30000;
    return deep;
  }
  if (shotName === 'win') {
    world.now = 1000;
    world.laserNow = 1000;
    world.started = true;
    for (const cell of [...world.cells]) {
      walkToward(world, cell, 140);
      if (world.won) break;
    }
    if (!world.won) {
      const exitPath = findPath(world, world.player, world.exit);
      walkPath(world, exitPath);
    }
    world.elapsedMs = 96400;
    world.penaltyMs = 5000;
    world.now = 1000;
    world.laserNow = 1000;
    return world;
  }
  return world;
}

export function shotLevelIndex(shotName) {
  if (shotName === 'map') return 2;
  return 0;
}

export function shotSeed(shotName) {
  return LEVELS[shotLevelIndex(shotName)].seed;
}

export function laserCellInShot(world) {
  return world.lasers.find((l) => laserAt(world, l.x, l.y)) || null;
}
