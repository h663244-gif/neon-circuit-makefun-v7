// Keyboard and click-to-walk input for Neon Circuit.
// One job: turn keys and clicks into steps, and drain a queued walk.
import { stepPlayer, findPath, canEnterCell } from './circuit.js';

export function createInput(getWorld, hooks) {
  let walkQueue = [];
  let nextStepAt = 0;

  function doStep(dx, dy) {
    const world = getWorld();
    const result = stepPlayer(world, dx, dy);
    hooks.onStep(result, world);
    return result;
  }

  function handleKey(event) {
    const world = getWorld();
    if (world.won) return;
    const key = event.key.toLowerCase();
    if (key === 'p') {
      hooks.onPause();
      return;
    }
    if (key === 'r') {
      walkQueue = [];
      hooks.onRestart();
      return;
    }
    if (key === 'n') {
      walkQueue = [];
      hooks.onNewMaze();
      return;
    }
    if (key === 'h') {
      hooks.onHint();
      return;
    }
    if (world.paused) return;
    const dirs = {
      arrowup: [0, -1],
      w: [0, -1],
      arrowdown: [0, 1],
      s: [0, 1],
      arrowleft: [-1, 0],
      a: [-1, 0],
      arrowright: [1, 0],
      d: [1, 0],
    };
    const dir = dirs[key];
    if (dir) {
      event.preventDefault();
      walkQueue = [];
      doStep(dir[0], dir[1]);
    }
  }

  function handleCanvasClick(cell, now) {
    const world = getWorld();
    if (!cell || world.won || world.paused) return;
    if (cell.x === world.player.x && cell.y === world.player.y) return;
    const path = findPath(world, world.player, cell);
    if (path.length === 0) {
      hooks.onUnreachable();
      return;
    }
    walkQueue = path;
    nextStepAt = now;
  }

  function drainWalkQueue(now) {
    if (walkQueue.length === 0) return;
    if (now < nextStepAt) return;
    const world = getWorld();
    if (world.won || world.paused) {
      walkQueue = [];
      return;
    }
    const next = walkQueue[0];
    // A laser may have cycled on since the route was planned: stop
    // the walk instead of stepping into a live beam.
    if (!canEnterCell(world, next.x, next.y)) {
      walkQueue = [];
      world.toast = 'Laser live — walk stopped. Wait or flip its switch.';
      world.toastUntil = world.now + 1600;
      return;
    }
    walkQueue.shift();
    const dx = Math.sign(next.x - world.player.x);
    const dy = Math.sign(next.y - world.player.y);
    doStep(dx, dy);
    nextStepAt = now + 120;
  }

  return { handleKey, handleCanvasClick, drainWalkQueue };
}
