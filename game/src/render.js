// Main maze canvas drawing for Neon Circuit.
// One job: draw the neon grid, lasers, switches, cells and the player.
import { PALETTE, LASER_GROUP_COLORS } from './config.js';
import { OPEN } from './maze.js';
import { laserAt, laserGroupOn, switchAt, terminalUnlocked } from './circuit.js';

export function geometry(canvas, world) {
  const w = canvas.width;
  const h = canvas.height;
  const cell = Math.max(8, Math.floor(Math.min(w / world.cols, h / world.rows)));
  const ox = Math.floor((w - cell * world.cols) / 2);
  const oy = Math.floor((h - cell * world.rows) / 2);
  return { cell, ox, oy };
}

export function cellFromPoint(canvas, world, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (clientX - rect.left) * scaleX;
  const py = (clientY - rect.top) * scaleY;
  const { cell, ox, oy } = geometry(canvas, world);
  const x = Math.floor((px - ox) / cell);
  const y = Math.floor((py - oy) / cell);
  if (x < 0 || x >= world.cols || y < 0 || y >= world.rows) return null;
  return { x, y };
}

function playerPosition(world, now) {
  if (!world.sliding) return { ...world.player };
  const t = world.slideTo > world.slideFrom ? (now - world.slideFrom) / (world.slideTo - world.slideFrom) : 1;
  const k = Math.max(0, Math.min(1, t));
  return {
    x: world.previous.x + (world.player.x - world.previous.x) * k,
    y: world.previous.y + (world.player.y - world.previous.y) * k,
  };
}

export function drawCircuit(canvas, world) {
  const ctx = canvas.getContext('2d');
  const now = world.now || performance.now();
  const { cell, ox, oy } = geometry(canvas, world);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = PALETTE.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Floor + circuit traces between open neighbours.
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (world.grid[y][x] === OPEN) {
        ctx.fillStyle = PALETTE.floor;
        ctx.fillRect(px, py, cell, cell);
        ctx.strokeStyle = PALETTE.floorTrace;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        ctx.strokeStyle = 'rgba(0,229,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(px + cell / 2, py + cell / 2);
        if (x + 1 < world.cols && world.grid[y][x + 1] === OPEN) ctx.lineTo(px + cell * 1.5, py + cell / 2);
        if (y + 1 < world.rows && world.grid[y + 1][x] === OPEN) ctx.lineTo(px + cell / 2, py + cell * 1.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = PALETTE.wall;
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }
  // Neon wall edges: glow where a wall meets open floor.
  ctx.strokeStyle = PALETTE.wallEdge;
  ctx.lineWidth = Math.max(1, cell * 0.05);
  ctx.globalAlpha = 0.55;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      ctx.beginPath();
      if (y === 0 || world.grid[y - 1][x] !== OPEN) ctx.moveTo(px, py), ctx.lineTo(px + cell, py);
      if (y === world.rows - 1 || world.grid[y + 1][x] !== OPEN) ctx.moveTo(px, py + cell), ctx.lineTo(px + cell, py + cell);
      if (x === 0 || world.grid[y][x - 1] !== OPEN) ctx.moveTo(px, py), ctx.lineTo(px, py + cell);
      if (x === world.cols - 1 || world.grid[y][x + 1] !== OPEN) ctx.moveTo(px + cell, py), ctx.lineTo(px + cell, py + cell);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Hint route dots.
  if (world.hintPath.length > 0 && now < world.hintUntil) {
    ctx.fillStyle = PALETTE.hint;
    for (const c of world.hintPath) {
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2, cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Switches: diamonds in the group's colour.
  for (const sw of world.switches) {
    const cx = ox + (sw.x + 0.5) * cell;
    const cy = oy + (sw.y + 0.5) * cell;
    const r = cell * 0.34;
    const color = LASER_GROUP_COLORS[sw.group];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#05070f';
    ctx.font = `bold ${Math.max(9, Math.floor(cell * 0.32))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', cx, cy + 1);
  }

  // Lasers: bright bars when live, dim rails when off.
  for (const laser of world.lasers) {
    const px = ox + laser.x * cell;
    const py = oy + laser.y * cell;
    const on = laserGroupOn(world, laser.group);
    const color = LASER_GROUP_COLORS[laser.group];
    const pulse = 0.65 + 0.35 * Math.sin(now / 130 + laser.x);
    ctx.fillStyle = on ? color : 'rgba(120,130,170,0.35)';
    if (on) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 16 * pulse;
      ctx.fillRect(px + cell * 0.08, py + cell * 0.38, cell * 0.84, cell * 0.24);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + cell * 0.08, py + cell * 0.46, cell * 0.84, cell * 0.08);
    } else {
      ctx.fillRect(px + cell * 0.08, py + cell * 0.42, cell * 0.84, cell * 0.16);
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.max(8, Math.floor(cell * 0.22))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OFF', px + cell / 2, py + cell * 0.78);
    }
  }

  // Energy cells: battery blocks with a charge bar.
  for (const c of world.cells) {
    if (c.taken) continue;
    const px = ox + c.x * cell;
    const py = oy + c.y * cell;
    const w = cell * 0.52;
    const h = cell * 0.34;
    ctx.save();
    ctx.shadowColor = PALETTE.cell;
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.cell;
    ctx.fillRect(px + cell / 2 - w / 2, py + cell / 2 - h / 2, w, h);
    ctx.fillRect(px + cell / 2 + w / 2, py + cell / 2 - h * 0.22, cell * 0.08, h * 0.44);
    ctx.restore();
    ctx.fillStyle = '#05070f';
    ctx.fillRect(px + cell / 2 - w / 2 + 3, py + cell / 2 - h / 2 + 3, w - 6, h - 6);
    ctx.fillStyle = PALETTE.cell;
    ctx.fillRect(px + cell / 2 - w / 2 + 3, py + cell / 2 - h / 2 + 3, (w - 6) * 0.7, h - 6);
  }

  // Exit terminal: glowing green square, labelled EXIT, locked until cells are routed.
  {
    const px = ox + world.exit.x * cell;
    const py = oy + world.exit.y * cell;
    const unlocked = terminalUnlocked(world);
    const glow = 10 + 8 * Math.sin(now / 240);
    ctx.save();
    ctx.shadowColor = PALETTE.exit;
    ctx.shadowBlur = unlocked ? glow + 10 : 6;
    ctx.fillStyle = unlocked ? PALETTE.exit : PALETTE.exitDark;
    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
    ctx.restore();
    ctx.fillStyle = unlocked ? '#05070f' : PALETTE.exit;
    ctx.font = `bold ${Math.max(8, Math.floor(cell * 0.26))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(unlocked ? 'EXIT' : 'LOCK', px + cell / 2, py + cell / 2 - cell * 0.12);
    ctx.font = `${Math.max(8, Math.floor(cell * 0.2))}px sans-serif`;
    ctx.fillText(unlocked ? 'OPEN' : `${world.collectedCells}/${world.totalCells}`, px + cell / 2, py + cell / 2 + cell * 0.2);
  }

  // Start pad marker.
  {
    const cx = ox + (world.start.x + 0.5) * cell;
    const cy = oy + (world.start.y + 0.5) * cell;
    ctx.strokeStyle = 'rgba(232,246,255,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - cell * 0.3, cy - cell * 0.3, cell * 0.6, cell * 0.6);
  }

  // Bump flash on a blocked cell.
  if (world.bumpCell && now < world.bumpUntil) {
    ctx.fillStyle = 'rgba(255,46,136,0.45)';
    ctx.fillRect(ox + world.bumpCell.x * cell, oy + world.bumpCell.y * cell, cell, cell);
  }

  // Player: glowing cyan orb with a white core and a direction ring.
  {
    const pos = playerPosition(world, now);
    const cx = ox + (pos.x + 0.5) * cell;
    const cy = oy + (pos.y + 0.5) * cell;
    const r = cell * 0.32;
    ctx.save();
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 18;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Toast strip at the bottom of the stage.
  if (world.toast && now < world.toastUntil) {
    ctx.font = `bold ${Math.max(13, Math.floor(canvas.width / 52))}px sans-serif`;
    const tw = ctx.measureText(world.toast).width + 28;
    const tx = (canvas.width - tw) / 2;
    const ty = canvas.height - 34;
    ctx.fillStyle = 'rgba(5,7,15,0.88)';
    ctx.fillRect(tx, ty, tw, 26);
    ctx.strokeStyle = PALETTE.toast;
    ctx.strokeRect(tx, ty, tw, 26);
    ctx.fillStyle = PALETTE.toast;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.toast, canvas.width / 2, ty + 14);
  }
  void laserAt;
  void switchAt;
}
