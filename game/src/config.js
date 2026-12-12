// Neon Circuit: level definitions, neon palette and tuning.
// One job: the numbers and names every other module reads.
export const GAME_NAME = 'Neon Circuit';
export const GAME_TAGLINE = 'Route the power. Dodge the lasers. Light the exit terminal.';

export const LEVELS = [
  { cols: 11, rows: 11, seed: 41017, cells: 3, laserGroups: 1, note: 'Learn the grid: one laser gate, three cells to route.' },
  { cols: 13, rows: 13, seed: 82031, cells: 4, laserGroups: 1, note: 'A longer run with a cycling laser gate.' },
  { cols: 15, rows: 15, seed: 13077, cells: 4, laserGroups: 2, note: 'Two laser groups on different cycles — watch the phase.' },
  { cols: 17, rows: 17, seed: 27183, cells: 5, laserGroups: 2, note: 'Bigger grid, two gates, five cells to collect.' },
  { cols: 19, rows: 19, seed: 55109, cells: 5, laserGroups: 3, note: 'Three laser groups. Switches are your only shortcut.' },
  { cols: 21, rows: 21, seed: 90247, cells: 6, laserGroups: 3, note: 'The full circuit: longest maze, every gate live.' },
];

export const LASER_GROUP_COLORS = ['#ff2e88', '#ffb300', '#b537ff'];
export const LASER_GROUP_NAMES = ['MAGENTA', 'AMBER', 'VIOLET'];
export const LASER_PERIOD_MS = 5200;
export const LASER_ON_MS = 3200;
export const HINT_SECONDS_COST = 5;

export const PALETTE = {
  background: '#05070f',
  panel: '#0b1026',
  panelEdge: '#1d2b5c',
  floor: '#0d1330',
  floorTrace: '#1b2a66',
  wall: '#131a3d',
  wallEdge: '#00e5ff',
  player: '#00f0ff',
  playerCore: '#ffffff',
  exit: '#39ff88',
  exitDark: '#0a3d22',
  cell: '#ffe600',
  switch: '#ff2e88',
  text: '#e8f6ff',
  dim: '#8fa3d9',
  hint: '#00e5ff',
  toast: '#ffe600',
};
