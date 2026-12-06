// Slot engine: reel strips, spins, line and ways evaluation, free spins, gamble.
// Pure functions (no DOM), so the same code runs in the browser and in the calibration script.

export const ROWS = 3, REELS = 5;

export const LINES = [
  [1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],
  [1,2,2,2,1],[0,1,1,1,0],[2,1,1,1,2],[1,0,1,2,1],[1,2,1,0,1],[0,1,0,1,0],[2,1,2,1,2],[1,1,0,1,1],
  [1,1,2,1,1],[0,0,2,0,0],[2,2,0,2,2],[0,2,2,2,0],[2,0,0,0,2],[1,0,2,0,1],[1,2,0,2,1],[0,2,0,2,0],
  [2,0,2,0,2],[0,2,1,2,0],[2,0,1,0,2],[0,1,2,2,2],[2,1,0,0,0],[0,0,0,1,2],[2,2,2,1,0],[1,0,0,1,2],
  [1,2,2,1,0],[0,1,1,2,2],[2,1,1,0,0],[1,1,1,0,0],[1,1,1,2,2],[0,0,1,1,1],[2,2,1,1,1],[0,1,0,0,0]
];

// Pays, as multiples of the line bet (ways games: of the way bet), by number of matching symbols.
export const PAYS = {
  cherry:  {2: 1, 3: 4, 4: 10, 5: 40},
  lemon:   {3: 4, 4: 10, 5: 40},
  orange:  {3: 4, 4: 10, 5: 40},
  plum:    {3: 4, 4: 10, 5: 40},
  grapes:  {3: 10, 4: 40, 5: 100},
  melon:   {3: 10, 4: 40, 5: 100},
  bell:    {3: 20, 4: 50, 5: 200},
  diamond: {3: 15, 4: 60, 5: 200},
  crown:   {3: 20, 4: 80, 5: 300},
  seven:   {3: 20, 4: 200, 5: 1000}
};
// Scatters pay a multiple of the total stake, anywhere on the screen.
export const SCATTER_PAYS = { star: {3: 2, 4: 10, 5: 50}, dollar: {3: 5, 4: 20, 5: 100} };
export const FREE_SPINS = { count: 10, mult: 2 };

// Reel strip composition by volatility. Wild (clover) only on reels 2-4.
const BASE_WEIGHTS = {
  low:  {cherry: 7, lemon: 7, orange: 7, plum: 7, grapes: 5, melon: 5, bell: 4, diamond: 3, crown: 3, seven: 2},
  med:  {cherry: 7, lemon: 7, orange: 7, plum: 7, grapes: 4, melon: 4, bell: 3, diamond: 2, crown: 2, seven: 2},
  high: {cherry: 8, lemon: 8, orange: 8, plum: 8, grapes: 4, melon: 4, bell: 2, diamond: 2, crown: 2, seven: 1}
};

export function rng() { // crypto-backed where available
  if (globalThis.crypto?.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
  return Math.random();
}

export function buildReels(game) {
  const w = BASE_WEIGHTS[game.vol];
  const reels = [];
  for (let r = 0; r < REELS; r++) {
    const strip = [];
    for (const s of game.set) if (w[s]) for (let i = 0; i < w[s]; i++) strip.push(s);
    if (game.wild && r >= 1 && r <= 3) for (let i = 0; i < game.wildCount; i++) strip.push('clover');
    if (game.scatter) for (let i = 0; i < game.scatterCount; i++) strip.push(game.scatter);
    // deterministic shuffle so a game always has the same strips
    let seed = (game.id.length * 7919 + r * 104729) % 2147483647;
    for (let i = strip.length - 1; i > 0; i--) { seed = seed * 16807 % 2147483647; const j = seed % (i + 1); [strip[i], strip[j]] = [strip[j], strip[i]]; }
    reels.push(strip);
  }
  return reels;
}

export function drawGrid(reels, rand = rng) {
  const grid = [];
  for (let r = 0; r < REELS; r++) {
    const strip = reels[r], stop = Math.floor(rand() * strip.length);
    grid.push([0, 1, 2].map(k => strip[(stop + k) % strip.length]));
  }
  return grid; // grid[reel][row]
}

const round2 = v => Math.round(v * 100) / 100;

export function evaluate(game, grid, bet, mult = 1) {
  const expanded = [];
  const g = grid.map((col, r) => {
    if (game.wild && game.expand && col.includes('clover')) { expanded.push(r); return ['clover', 'clover', 'clover']; }
    return col.slice();
  });
  const k = game.scale;
  const wins = [];
  if (game.mode === 'ways') {
    const wayBet = bet / 20;
    for (const sym of Object.keys(PAYS)) {
      if (!game.set.includes(sym)) continue;
      let n = 0, ways = 1;
      const cells = [];
      for (let r = 0; r < REELS; r++) {
        const hit = [0, 1, 2].filter(row => g[r][row] === sym || g[r][row] === 'clover');
        if (!hit.length) break;
        n++; ways *= hit.length; hit.forEach(row => cells.push([r, row]));
      }
      const p = PAYS[sym][n];
      if (p) wins.push({ sym, count: n, ways, cells, amount: round2(p * wayBet * ways * k * mult) });
    }
  } else {
    const lineBet = bet / game.lines;
    for (let li = 0; li < game.lines; li++) {
      const line = LINES[li];
      let sym = null, n = 0;
      for (let r = 0; r < REELS; r++) {
        const s = g[r][line[r]];
        if (s === game.scatter) break;
        if (s === 'clover') { n++; continue; }
        if (sym === null) { sym = s; n++; continue; }
        if (s === sym) { n++; continue; }
        break;
      }
      if (sym === null) sym = 'seven'; // a line of wilds pays as sevens
      const p = PAYS[sym]?.[n];
      if (p) wins.push({ line: li, sym, count: n, cells: line.slice(0, n).map((row, r) => [r, row]), amount: round2(p * lineBet * k * mult) });
    }
  }
  let scatter = null, fs = 0;
  if (game.scatter) {
    const cells = [];
    g.forEach((col, r) => col.forEach((s, row) => { if (s === game.scatter) cells.push([r, row]); }));
    const p = SCATTER_PAYS[game.scatter][Math.min(cells.length, 5)];
    if (p) {
      scatter = { sym: game.scatter, count: cells.length, cells, amount: round2(p * bet * k * mult) };
      if (game.freeSpins && game.scatter === 'dollar') fs = FREE_SPINS.count;
    }
  }
  const total = round2(wins.reduce((a, w) => a + w.amount, 0) + (scatter?.amount || 0));
  return { grid, view: g, expanded, wins, scatter, total, freeSpins: fs };
}

export function spin(game, reels, bet, opts = {}) {
  const grid = drawGrid(reels, opts.rand || rng);
  return evaluate(game, grid, bet, opts.mult || 1);
}

// A whole free-spins round (used for Buy Bonus pricing and in play).
export function freeRoundValue(game, reels, bet, rand = rng) {
  let left = FREE_SPINS.count, total = 0, played = 0;
  while (left > 0 && played < 200) {
    left--; played++;
    const r = spin(game, reels, bet, { rand, mult: FREE_SPINS.mult });
    total += r.total; left += r.freeSpins;
  }
  return total;
}

export function gambleDraw(rand = rng) { return rand() < 0.5 ? 'red' : 'black'; }
