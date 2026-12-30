export const BOARD_MODES = {
  classic: { id: 'classic', name: 'Klasik', size: 10, maxTile: 100, tileSize: 1.4, tileGap: 0.08 },
  quick: { id: 'quick', name: 'Kilat', size: 7, maxTile: 49, tileSize: 1.66, tileGap: 0.09 },
};

export let BOARD_SIZE = 10;
export let MAX_TILE = 100;
export let TILE_SIZE = 1.4;
export let TILE_GAP = 0.08;
export let TILE_STEP = TILE_SIZE + TILE_GAP;
export const BOARD_TOP_Y = 0.22;

export function setActiveBoardMode(modeId = 'classic') {
  const mode = BOARD_MODES[modeId] || BOARD_MODES.classic;
  BOARD_SIZE = mode.size;
  MAX_TILE = mode.maxTile;
  TILE_SIZE = mode.tileSize;
  TILE_GAP = mode.tileGap;
  TILE_STEP = TILE_SIZE + TILE_GAP;
  return mode;
}

export function getBoardMetrics() {
  return {
    size: BOARD_SIZE,
    maxTile: MAX_TILE,
    tileSize: TILE_SIZE,
    tileGap: TILE_GAP,
    tileStep: TILE_STEP,
  };
}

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

// Curated balanced 7x7 Quick Mode layout (1..49, all 25 tiles strictly unique)
export const QUICK_LADDERS = [
  { from: 3, to: 17, color: '#d97706' },
  { from: 9, to: 24, color: '#c26b17' },
  { from: 16, to: 31, color: '#d97706' },
  { from: 27, to: 40, color: '#b45309' },
  { from: 34, to: 46, color: '#d97706' },
];

export const QUICK_SNAKES = [
  { from: 19, to: 5, bodyColor: '#10b981', stripeColor: '#a7f3d0', bellyColor: '#ecfdf5' },
  { from: 29, to: 12, bodyColor: '#f97316', stripeColor: '#fed7aa', bellyColor: '#fff7ed' },
  { from: 37, to: 22, bodyColor: '#8b5cf6', stripeColor: '#ddd6fe', bellyColor: '#f5f3ff' },
  { from: 44, to: 26, bodyColor: '#06b6d4', stripeColor: '#a5f3fc', bellyColor: '#ecfeff' },
  { from: 48, to: 32, bodyColor: '#ef4444', stripeColor: '#fecaca', bellyColor: '#fef2f2' },
];

export const QUICK_MYSTERY_TILES = [6, 14, 21, 33, 41];

export function getDefaultLayoutForMode(modeId = 'classic') {
  if (modeId === 'quick') {
    return {
      ladders: QUICK_LADDERS,
      snakes: QUICK_SNAKES,
      mysteryTiles: QUICK_MYSTERY_TILES,
    };
  }
  return {
    ladders: LADDERS,
    snakes: SNAKES,
    mysteryTiles: MYSTERY_TILES,
  };
}

export const EMOTE_CHOICES = [
  { emoji: '😂', label: 'Ngakak' },
  { emoji: '😱', label: 'Kaget' },
  { emoji: '🔥', label: 'Semangat' },
  { emoji: '👏', label: 'Mantap' },
  { emoji: '😎', label: 'Keren' },
  { emoji: '😭', label: 'Nangis' },
];

export const QUICK_CHAT_CHOICES = [
  'Awas ular! 🐍',
  'Ampun dong! 🙏',
  'Hoki banget! 🍀',
  'Cepet kocok! 🎲',
  'GG! 🔥',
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
 * Generate a balanced, non-overlapping random layout for either Classic (10x10) or Quick (7x7) boards.
 */
export function generateRandomBoardLayout(modeId = 'classic') {
  const mode = BOARD_MODES[modeId] || BOARD_MODES.classic;
  const size = mode.size;
  const maxTile = mode.maxTile;
  const used = new Set([1, maxTile]);
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  const isQuick = size === 7;
  const ladderBands = isQuick
    ? [[2, 7], [8, 14], [15, 22], [23, 30], [31, 37]]
    : [[3, 12], [13, 24], [25, 36], [37, 48], [49, 59], [60, 70], [71, 80]];

  const snakeBands = isQuick
    ? [[14, 20], [21, 27], [28, 34], [35, 41], [42, 48]]
    : [[22, 32], [33, 44], [45, 56], [57, 68], [69, 79], [80, 90], [91, 98]];

  const mysteryBands = isQuick
    ? [[4, 10], [11, 18], [19, 27], [28, 36], [37, 45]]
    : [[6, 15], [16, 26], [27, 37], [38, 48], [49, 59], [60, 70], [71, 82], [83, 93]];

  const ladders = [];
  for (const [minFrom, maxFrom] of ladderBands) {
    let placed = false;
    for (let tries = 0; tries < 45 && !placed; tries++) {
      const from = randInt(minFrom, maxFrom);
      const jump = isQuick ? randInt(8, 16) : randInt(14, 28);
      const to = from + jump;
      if (to >= maxTile - 2 || used.has(from) || used.has(to)) continue;
      const rcFrom = tileToRowCol(from, size);
      const rcTo = tileToRowCol(to, size);
      if (rcTo.row <= rcFrom.row || Math.abs(rcTo.col - rcFrom.col) > (isQuick ? 3 : 4)) continue;
      used.add(from);
      used.add(to);
      ladders.push({ from, to, color: '#d97706' });
      placed = true;
    }
  }

  const snakes = [];
  snakeBands.forEach(([minHead, maxHead], idx) => {
    let placed = false;
    for (let tries = 0; tries < 50 && !placed; tries++) {
      const from = randInt(minHead, maxHead);
      const drop = isQuick ? randInt(9, 17) : randInt(15, 29);
      const to = from - drop;
      if (to <= 2 || used.has(from) || used.has(to)) continue;
      const rcFrom = tileToRowCol(from, size);
      const rcTo = tileToRowCol(to, size);
      if (rcFrom.row <= rcTo.row || Math.abs(rcTo.col - rcFrom.col) > (isQuick ? 3 : 4)) continue;
      used.add(from);
      used.add(to);
      snakes.push({ from, to, ...SNAKE_PALETTES[idx % SNAKE_PALETTES.length] });
      placed = true;
    }
  });

  const mysteryTiles = [];
  for (const [lo, hi] of mysteryBands) {
    for (let tries = 0; tries < 35; tries++) {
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
    weight: 14,
    rare: true,
    needsTarget: true,
  },
  gust: {
    id: 'gust',
    name: 'Angin Topan',
    shortName: 'Topan -3',
    icon: '🌪️',
    desc: 'Dorong 1 lawan mundur 3 petak!',
    cutsceneTitle: 'ANGIN TOPAN!',
    color: '#14b8a6',
    colorDark: '#0f766e',
    hex: 0x14b8a6,
    weight: 22,
    rare: false,
    needsTarget: true,
  },
  golden: {
    id: 'golden',
    name: 'Dadu Emas',
    shortName: 'Dadu Emas',
    icon: '🎯',
    desc: 'Pilih sendiri angka dadu 1–6!',
    cutsceneTitle: 'DADU EMAS!',
    color: '#eab308',
    colorDark: '#b45309',
    hex: 0xeab308,
    weight: 14,
    rare: true,
    needsTarget: false,
    needsNumber: true,
  },
  trap: {
    id: 'trap',
    name: 'Jebakan Pisang',
    shortName: 'Pisang -3',
    icon: '🍌',
    desc: 'Klik petak di papan 3D untuk pasang jebakan! Lawan terpeleset -3 petak.',
    cutsceneTitle: 'JEBAKAN PISANG!',
    color: '#84cc16',
    colorDark: '#4d7c0f',
    hex: 0x84cc16,
    weight: 24,
    rare: false,
    needsTarget: false,
    needsTileClick: true,
  },
};

export const CHAOS_EVENTS = {
  sleepy_snakes: {
    id: 'sleepy_snakes',
    icon: '💤',
    name: 'Ular Tidur',
    cutsceneTitle: 'ULAR TIDUR!',
    desc: 'Semua ular tertidur pulas — aman dilewati selama 1 ronde!',
    pillText: '💤 ULAR TIDUR • 1 Ronde',
    color: '#6366f1',
    colorDark: '#4338ca',
    durationRounds: 1,
  },
  double_fever: {
    id: 'double_fever',
    icon: '🔥',
    name: 'Demam 2× Dadu',
    cutsceneTitle: 'DEMAM 2× DADU!',
    desc: 'Semua pemain otomatis melempar 2 dadu selama 1 ronde!',
    pillText: '🔥 DEMAM 2× DADU • 1 Ronde',
    color: '#f97316',
    colorDark: '#c2410c',
    durationRounds: 1,
  },
  mystery_rain: {
    id: 'mystery_rain',
    icon: '🎁',
    name: 'Hujan Skill',
    cutsceneTitle: 'HUJAN SKILL!',
    desc: 'Semua kotak ? aktif kembali + setiap pemain dapat 1 kartu skill bonus!',
    pillText: '',
    color: '#a855f7',
    colorDark: '#7e22ce',
    durationRounds: 0,
  },
  tailwind: {
    id: 'tailwind',
    icon: '🌬️',
    name: 'Angin Pendorong',
    cutsceneTitle: 'ANGIN PENDORONG!',
    desc: 'Angin kencang mendorong semua pemain maju +2 petak!',
    pillText: '',
    color: '#06b6d4',
    colorDark: '#0e7490',
    durationRounds: 0,
  },
};

export function rollRandomChaosEventId() {
  const keys = Object.keys(CHAOS_EVENTS);
  return keys[Math.floor(Math.random() * keys.length)];
}

export function rollRandomSkillId(boostRare = false) {
  const list = Object.values(SKILLS);
  const weights = list.map((s) => (boostRare && s.rare ? s.weight * 2 : s.weight));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i].id;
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

export const CHARACTER_PASSIVES = {
  '🦊': {
    id: 'fox',
    name: 'Rubah',
    badge: '2× Langka',
    title: 'Cerdik',
    shortDesc: '2x peluang skill langka di kotak ?',
    fullDesc: 'Peluang 2x lebih besar mendapat skill langka (Tukar / Dadu Emas) dari kotak ?.',
  },
  '🐼': {
    id: 'panda',
    name: 'Panda',
    badge: 'Dadu 1→2',
    title: 'Anti-Sial',
    shortDesc: 'Dadu 1 otomatis jadi 2',
    fullDesc: 'Saat melempar angka 1, langkah otomatis naik menjadi 2.',
  },
  '🐸': {
    id: 'frog',
    name: 'Katak',
    badge: '+1 Tangga',
    title: 'Lompat Ekstra',
    shortDesc: '+1 petak usai naik tangga',
    fullDesc: 'Setiap selesai memanjat tangga, langsung melompat +1 petak tambahan.',
  },
  '🦁': {
    id: 'lion',
    name: 'Singa',
    badge: 'Dadu 6→+1',
    title: 'Semangat Raja',
    shortDesc: 'Dadu 6 dapat +1 langkah',
    fullDesc: 'Melempar dadu 6 memberi dorongan +1 langkah ekstra (saat petak < 90).',
  },
  '🐱': {
    id: 'cat',
    name: 'Kucing',
    badge: '+2 Ular',
    title: 'Jatuh Manis',
    shortDesc: 'Pulih +2 petak usai kena ular',
    fullDesc: 'Setelah meluncur turun ular, langsung melompat pulih +2 petak.',
  },
  '🐶': {
    id: 'dog',
    name: 'Anjing',
    badge: '+1 Salip',
    title: 'Salip Cepat',
    shortDesc: '+1 petak saat satu kotak lawan',
    fullDesc: 'Jika berhenti di petak yang sama dengan lawan, langsung melompat +1 petak.',
  },
  '🐰': {
    id: 'rabbit',
    name: 'Kelinci',
    badge: '3× → +1',
    title: 'Kaki Cepat',
    shortDesc: '+1 langkah tiap lemparan ke-3',
    fullDesc: 'Setiap 3 kali lempar dadu, otomatis mendapat +1 langkah bonus.',
  },
  '🦉': {
    id: 'owl',
    name: 'Hantu',
    badge: '2 Skill',
    title: 'Kolektor',
    shortDesc: 'Mulai dengan 2 kartu skill',
    fullDesc: 'Memulai permainan langsung membawa 2 kartu skill acak.',
  },
  '🐙': {
    id: 'octopus',
    name: 'Gurita',
    badge: '3 Slot',
    title: 'Tangan Banyak',
    shortDesc: 'Bisa simpan maks 3 kartu skill',
    fullDesc: 'Kapasitas kartu skill di tangan naik menjadi 3 kartu (normal 2).',
  },
  '🦄': {
    id: 'unicorn',
    name: 'Unicorn',
    badge: 'Perisai',
    title: 'Berkah Magis',
    shortDesc: 'Mulai dengan Perisai Anti-Ular',
    fullDesc: 'Memulai permainan langsung dilindungi Perisai Anti-Ular 3D.',
  },
};

export const COLOR_CHOICES = [
  { css: '#ef4444', hex: 0xef4444 },
  { css: '#3b82f6', hex: 0x3b82f6 },
  { css: '#10b981', hex: 0x10b981 },
  { css: '#f59e0b', hex: 0xf59e0b },
  { css: '#8b5cf6', hex: 0x8b5cf6 },
  { css: '#ec4899', hex: 0xec4899 },
];

/**
 * Convert tile number (1..maxTile) to (row, col) in NxN boustrophedon layout.
 */
export function tileToRowCol(tile, size = BOARD_SIZE) {
  const max = size * size;
  const clamped = Math.max(1, Math.min(max, tile));
  const idx = clamped - 1;
  const row = Math.floor(idx / size);
  const rem = idx % size;
  const col = row % 2 === 0 ? rem : size - 1 - rem;
  return { row, col };
}

/**
 * Convert tile number (1..maxTile) to world (x, y, z) center coordinate.
 * Tile 0 represents staging spot right beside tile 1 (start pad).
 */
export function tileToWorld(tile) {
  const half = ((BOARD_SIZE - 1) * TILE_STEP) / 2;
  if (tile <= 0) {
    return {
      x: -half - TILE_STEP * 0.92,
      y: BOARD_TOP_Y,
      z: half + TILE_STEP * 0.15,
    };
  }
  const { row, col } = tileToRowCol(tile, BOARD_SIZE);
  const x = col * TILE_STEP - half;
  const z = half - row * TILE_STEP;
  return { x, y: BOARD_TOP_Y, z };
}
