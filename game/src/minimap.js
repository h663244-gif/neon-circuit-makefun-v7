// Fog-of-war minimap for Neon Circuit.
// One job: draw only the cells the player has glimpsed, filling as they move.
import { PALETTE, LASER_GROUP_COLORS } from './config.js';
import { OPEN } from './maze.js';
import { cellKey, laserGroupOn } from './circuit.js';

export function drawMinimap(canvas, world) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#02030a';
  ctx.fillRect(0, 0, w, h);
  const cell = Math.min(w / world.cols, h / world.rows);
  const ox = (w - cell * world.cols) / 2;
  const oy = (h - cell * world.rows) / 2;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (!world.visited.has(cellKey(x, y))) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (world.grid[y][x] === OPEN) {
        ctx.fillStyle = '#16224f';
        ctx.fillRect(px, py, cell, cell);
      } else {
        ctx.fillStyle = '#2b3f7d';
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }
  // Lasers glimpsed, coloured by group and live state.
  for (const laser of world.lasers) {
    if (!world.visited.has(cellKey(laser.x, laser.y))) continue;
    ctx.fillStyle = laserGroupOn(world, laser.group) ? LASER_GROUP_COLORS[laser.group] : '#5a6aa8';
    ctx.fillRect(ox + laser.x * cell, oy + laser.y * cell, cell, cell);
  }
  // Energy cells glimpsed and not yet taken.
  for (const c of world.cells) {
    if (c.taken || !world.visited.has(cellKey(c.x, c.y))) continue;
    ctx.fillStyle = PALETTE.cell;
    ctx.fillRect(ox + c.x * cell + cell * 0.25, oy + c.y * cell + cell * 0.25, cell * 0.5, cell * 0.5);
  }
  // Exit glows on the map once glimpsed.
  if (world.visited.has(cellKey(world.exit.x, world.exit.y))) {
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(ox + world.exit.x * cell, oy + world.exit.y * cell, cell, cell);
  }
  // Player dot.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(ox + (world.player.x + 0.5) * cell, oy + (world.player.y + 0.5) * cell, Math.max(2.5, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.stroke();
}
