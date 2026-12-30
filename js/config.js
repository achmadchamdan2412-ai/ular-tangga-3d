export const BOARD_SIZE = 10;
export const TILE_SIZE = 1.4;
export const TILE_GAP = 0.08;
export const TILE_STEP = TILE_SIZE + TILE_GAP;
export const BOARD_TOP_Y = 0.22;

export const LADDERS = [
  { from: 4, to: 25, color: '#d97706' },
  { from: 13, to: 46, color: '#c26b17' },
  { from: 33, to: 49, color: '#d97706' },
  { from: 42, to: 63, color: '#b45309' },
  { from: 50, to: 69, color: '#d97706' },
  { from: 62, to: 81, color: '#c26b17' },
  { from: 74, to: 92, color: '#b45309' },
];

export const SNAKES = [
  { from: 27, to: 7, bodyColor: '#10b981', stripeColor: '#a7f3d0', bellyColor: '#ecfdf5' },
  { from: 40, to: 3, bodyColor: '#f97316', stripeColor: '#fed7aa', bellyColor: '#fff7ed' },
  { from: 54, to: 31, bodyColor: '#8b5cf6', stripeColor: '#ddd6fe', bellyColor: '#f5f3ff' },
  { from: 66, to: 45, bodyColor: '#06b6d4', stripeColor: '#a5f3fc', bellyColor: '#ecfeff' },
  { from: 76, to: 58, bodyColor: '#ec4899', stripeColor: '#fbcfe8', bellyColor: '#fdf2f8' },
  { from: 89, to: 53, bodyColor: '#eab308', stripeColor: '#fef08a', bellyColor: '#fefce8' },
  { from: 97, to: 78, bodyColor: '#ef4444', stripeColor: '#fecaca', bellyColor: '#fef2f2' },
];

export const LADDER_MAP = new Map(LADDERS.map((l) => [l.from, l]));
export const SNAKE_MAP = new Map(SNAKES.map((s) => [s.from, s]));

// Mystery '?' tiles that grant a skill card (guaranteed no overlap with snakes/ladders/1/100)
export const MYSTERY_TILES = [9, 19, 29, 37, 48, 59, 71, 84];
export const MYSTERY_SET = new Set(MYSTERY_TILES);

export const EMOTE_CHOICES = [
  { emoji: '😂', label: 'Ngakak' },
  { emoji: '😱', label: 'Kaget' },
  { emoji: '🔥', label: 'Semangat' },
  { emoji: '👏', label: 'Mantap' },
  { emoji: '😎', label: 'Keren' },
  { emoji: '😭', label: 'Nangis' },
];

export const THEMES = {
  sunny: {
    id: 'sunny',
    name: 'Cerah',
    icon: '☀️',
    bgHex: 0xe6efff,
    fogNear: 28,
    fogFar: 58,
    floorHex: 0xdbe7fe,
    baseHex: 0x3b82f6,
    frameHex: 0xf8fafc,
    tileSideHex: 0xe2e8f0,
    coasterRingHex: 0x3b82f6,
    hemiSky: 0xffffff,
    hemiGround: 0xc7d7f5,
    hemiInt: 0.92,
    dirColor: 0xfff9f0,
    dirInt: 1.15,
    rimColor: 0x93c5fd,
    rimInt: 0.42,
    tilePalette: ['#ffffff', '#eef4ff', '#f0fdf7', '#fff8ee'],
    tileBorder: '#dbe4f4',
    tileText: '#334155',
    startBg: '#dbeafe',
    startBorder: '#93c5fd',
    startText: '#1d4ed8',
    finishBg: '#fef3c7',
    finishBorder: '#fbbf24',
    finishText: '#b45309',
    ladderBg: '#ecfdf5',
    ladderBorder: '#6ee7b7',
    ladderText: '#047857',
    snakeBg: '#fef2f2',
    snakeBorder: '#fca5a5',
    snakeText: '#b91c1c',
    mysteryBg: '#f5f3ff',
    mysteryBorder: '#c4b5fd',
    mysteryText: '#6d28d9',
    pageBg: 'radial-gradient(circle at 50% 25%, #eef4ff 0%, #d8e5ff 100%)',
  },
  forest: {
    id: 'forest',
    name: 'Malam',
    icon: '🌙',
    bgHex: 0x131d36,
    fogNear: 26,
    fogFar: 56,
    floorHex: 0x0f1a2e,
    baseHex: 0x10b981,
    frameHex: 0x1e293b,
    tileSideHex: 0x0f172a,
    coasterRingHex: 0x34d399,
    hemiSky: 0x93c5fd,
    hemiGround: 0x1e293b,
    hemiInt: 0.78,
    dirColor: 0xe0f2fe,
    dirInt: 1.05,
    rimColor: 0xfbbf24,
    rimInt: 0.55,
    tilePalette: ['#1e293b', '#24344d', '#1b3438', '#262b46'],
    tileBorder: '#334155',
    tileText: '#e2e8f0',
    startBg: '#1e3a5f',
    startBorder: '#38bdf8',
    startText: '#7dd3fc',
    finishBg: '#422006',
    finishBorder: '#f59e0b',
    finishText: '#fde68a',
    ladderBg: '#133a2e',
    ladderBorder: '#34d399',
    ladderText: '#6ee7b7',
    snakeBg: '#3f1d24',
    snakeBorder: '#f87171',
    snakeText: '#fca5a5',
    mysteryBg: '#2e1d4a',
    mysteryBorder: '#a78bfa',
    mysteryText: '#ddd6fe',
    pageBg: 'radial-gradient(circle at 50% 25%, #1e2d4f 0%, #0f172a 100%)',
  },
  beach: {
    id: 'beach',
    name: 'Pantai',
    icon: '🏝️',
    bgHex: 0xcffafe,
    fogNear: 28,
    fogFar: 60,
    floorHex: 0x38bdf8,
    baseHex: 0x0ea5e9,
    frameHex: 0xfef3c7,
    tileSideHex: 0xfde68a,
    coasterRingHex: 0xf59e0b,
    hemiSky: 0xffffff,
    hemiGround: 0xfde68a,
    hemiInt: 0.98,
    dirColor: 0xfffbeb,
    dirInt: 1.22,
    rimColor: 0x67e8f9,
    rimInt: 0.45,
    tilePalette: ['#fffbeb', '#fef9c3', '#ecfeff', '#ffedd5'],
    tileBorder: '#fde68a',
    tileText: '#78350f',
    startBg: '#cffafe',
    startBorder: '#22d3ee',
    startText: '#0e7490',
    finishBg: '#fef08a',
    finishBorder: '#f59e0b',
    finishText: '#b45309',
    ladderBg: '#dcfce7',
    ladderBorder: '#4ade80',
    ladderText: '#15803d',
    snakeBg: '#ffe4e6',
    snakeBorder: '#fb7185',
    snakeText: '#be123c',
    mysteryBg: '#f3e8ff',
    mysteryBorder: '#c084fc',
    mysteryText: '#7e22ce',
    pageBg: 'radial-gradient(circle at 50% 25%, #ecfeff 0%, #bae6fd 100%)',
  },
  snow: {
    id: 'snow',
    name: 'Salju',
    icon: '❄️',
    bgHex: 0xdbeafe,
    fogNear: 26,
    fogFar: 56,
    floorHex: 0xf0f9ff,
    baseHex: 0x0284c7,
    frameHex: 0xffffff,
    tileSideHex: 0xcbd5e1,
    coasterRingHex: 0x38bdf8,
    hemiSky: 0xffffff,
    hemiGround: 0xbae6fd,
    hemiInt: 1.0,
    dirColor: 0xf0f9ff,
    dirInt: 1.12,
    rimColor: 0x7dd3fc,
    rimInt: 0.5,
    tilePalette: ['#ffffff', '#f0f9ff', '#e0f2fe', '#f8fafc'],
    tileBorder: '#bae6fd',
    tileText: '#0369a1',
    startBg: '#bae6fd',
    startBorder: '#38bdf8',
    startText: '#0369a1',
    finishBg: '#fef3c7',
    finishBorder: '#fbbf24',
    finishText: '#b45309',
    ladderBg: '#d1fae5',
    ladderBorder: '#34d399',
    ladderText: '#047857',
    snakeBg: '#fee2e2',
    snakeBorder: '#f87171',
    snakeText: '#b91c1c',
    mysteryBg: '#ede9fe',
    mysteryBorder: '#a78bfa',
    mysteryText: '#6d28d9',
    pageBg: 'radial-gradient(circle at 50% 25%, #f0f9ff 0%, #dbeafe 100%)',
  },
};

const SNAKE_PALETTES = [
  { bodyColor: '#10b981', stripeColor: '#a7f3d0', bellyColor: '#ecfdf5' },
  { bodyColor: '#f97316', stripeColor: '#fed7aa', bellyColor: '#fff7ed' },
  { bodyColor: '#8b5cf6', stripeColor: '#ddd6fe', bellyColor: '#f5f3ff' },
  { bodyColor: '#06b6d4', stripeColor: '#a5f3fc', bellyColor: '#ecfeff' },
  { bodyColor: '#ec4899', stripeColor: '#fbcfe8', bellyColor: '#fdf2f8' },
  { bodyColor: '#eab308', stripeColor: '#fef08a', bellyColor: '#fefce8' },
  { bodyColor: '#ef4444', stripeColor: '#fecaca', bellyColor: '#fef2f2' },
];

/**
 * Generate a balanced, non-overlapping random layout of 7 ladders, 7 snakes, and 8 mystery tiles.
 */
export function generateRandomBoardLayout() {
  const used = new Set([1, 100]);
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  const ladders = [];
  const ladderBands = [
    [3, 12],
    [13, 24],
    [25, 36],
    [37, 48],
    [49, 59],
    [60, 70],
    [71, 80],
  ];

  for (const [minFrom, maxFrom] of ladderBands) {
    let placed = false;
    for (let tries = 0; tries < 40 && !placed; tries++) {
      const from = randInt(minFrom, maxFrom);
      const jump = randInt(14, 28);
      const to = from + jump;
      if (to >= 96 || used.has(from) || used.has(to)) continue;
      const rcFrom = tileToRowCol(from);
      const rcTo = tileToRowCol(to);
      if (rcTo.row <= rcFrom.row || Math.abs(rcTo.col - rcFrom.col) > 4) continue;
      used.add(from);
      used.add(to);
      ladders.push({ from, to, color: '#d97706' });
      placed = true;
    }
  }

  const snakes = [];
  const snakeBands = [
    [22, 32],
    [33, 44],
    [45, 56],
    [57, 68],
    [69, 79],
    [80, 90],
    [91, 98],
  ];

  snakeBands.forEach(([minHead, maxHead], idx) => {
    let placed = false;
    for (let tries = 0; tries < 45 && !placed; tries++) {
      const from = randInt(minHead, maxHead);
      const drop = randInt(15, 29);
      const to = from - drop;
      if (to <= 2 || used.has(from) || used.has(to)) continue;
      const rcFrom = tileToRowCol(from);
      const rcTo = tileToRowCol(to);
      if (rcFrom.row <= rcTo.row || Math.abs(rcTo.col - rcFrom.col) > 4) continue;
      used.add(from);
      used.add(to);
      snakes.push({ from, to, ...SNAKE_PALETTES[idx % SNAKE_PALETTES.length] });
      placed = true;
    }
  });

  // 8 well-spaced mystery '?' tiles across the board
  const mysteryTiles = [];
  const mysteryBands = [
    [6, 15],
    [16, 26],
    [27, 37],
    [38, 48],
    [49, 59],
    [60, 70],
    [71, 82],
    [83, 93],
  ];
  for (const [lo, hi] of mysteryBands) {
    for (let tries = 0; tries < 30; tries++) {
      const t = randInt(lo, hi);
      if (!used.has(t)) {
        used.add(t);
        mysteryTiles.push(t);
        break;
      }
    }
  }

  return { ladders, snakes, mysteryTiles };
}

export const SKILLS = {
  shield: {
    id: 'shield',
    name: 'Perisai Ular',
    shortName: 'Perisai',
    icon: '🛡️',
    desc: 'Kebal dari 1x gigitan ular!',
    cutsceneTitle: 'PERISAI AKTIF!',
    color: '#0ea5e9',
    colorDark: '#0284c7',
    hex: 0x0ea5e9,
    weight: 30,
    needsTarget: false,
  },
  turbo: {
    id: 'turbo',
    name: 'Dadu Ganda',
    shortName: '2x Dadu',
    icon: '⚡',
    desc: 'Lempar 2 dadu 3D sekaligus!',
    cutsceneTitle: 'DADU GANDA!',
    color: '#f59e0b',
    colorDark: '#d97706',
    hex: 0xf59e0b,
    weight: 30,
    needsTarget: false,
  },
  freeze: {
    id: 'freeze',
    name: 'Beku Lawan',
    shortName: 'Beku',
    icon: '❄️',
    desc: 'Bekukan 1 lawan selama 1 giliran!',
    cutsceneTitle: 'BEKU LAWAN!',
    color: '#38bdf8',
    colorDark: '#0284c7',
    hex: 0x38bdf8,
    weight: 25,
    needsTarget: true,
  },
  swap: {
    id: 'swap',
    name: 'Tukar Posisi',
    shortName: 'Tukar',
    icon: '🔄',
    desc: 'Tukar posisi dengan 1 lawan!',
    cutsceneTitle: 'TUKAR POSISI!',
    color: '#8b5cf6',
    colorDark: '#6d28d9',
    hex: 0x8b5cf6,
    weight: 15,
    needsTarget: true,
  },
};

export function rollRandomSkillId() {
  const list = Object.values(SKILLS);
  const total = list.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  for (const s of list) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return list[0].id;
}

export const PLAYER_PRESETS = [
  { name: 'Pemain 1', color: '#ef4444', hex: 0xef4444, avatar: '🦊', isBot: false },
  { name: 'Bot Biru', color: '#3b82f6', hex: 0x3b82f6, avatar: '🐼', isBot: true },
  { name: 'Bot Hijau', color: '#10b981', hex: 0x10b981, avatar: '🐸', isBot: true },
  { name: 'Bot Kuning', color: '#f59e0b', hex: 0xf59e0b, avatar: '🦁', isBot: true },
];

export const AVATAR_CHOICES = ['🦊', '🐼', '🐸', '🦁', '🐱', '🐶', '🐰', '🦉', '🐙', '🦄'];

export const COLOR_CHOICES = [
  { css: '#ef4444', hex: 0xef4444 },
  { css: '#3b82f6', hex: 0x3b82f6 },
  { css: '#10b981', hex: 0x10b981 },
  { css: '#f59e0b', hex: 0xf59e0b },
  { css: '#8b5cf6', hex: 0x8b5cf6 },
  { css: '#ec4899', hex: 0xec4899 },
];

/**
 * Convert tile number (1..100) to (row, col) in 10x10 boustrophedon layout.
 * Tile 1 is bottom-left (row 0, col 0), Tile 100 is top-left (row 9, col 0).
 */
export function tileToRowCol(tile) {
  const clamped = Math.max(1, Math.min(100, tile));
  const idx = clamped - 1;
  const row = Math.floor(idx / BOARD_SIZE);
  const rem = idx % BOARD_SIZE;
  const col = row % 2 === 0 ? rem : BOARD_SIZE - 1 - rem;
  return { row, col };
}

/**
 * Convert tile number (1..100) to world (x, y, z) center coordinate.
 * Tile 0 represents staging spot right beside tile 1 (start pad).
 */
export function tileToWorld(tile) {
  const half = ((BOARD_SIZE - 1) * TILE_STEP) / 2;
  if (tile <= 0) {
    // Staging zone cleanly beside tile 1
    return {
      x: -half - TILE_STEP * 0.92,
      y: BOARD_TOP_Y,
      z: half + TILE_STEP * 0.15,
    };
  }
  const { row, col } = tileToRowCol(tile);
  const x = col * TILE_STEP - half;
  const z = half - row * TILE_STEP;
  return { x, y: BOARD_TOP_Y, z };
}
