// Rules engine v2: shared building blocks. Pure functions (no DOM), used by the browser (Practice),
// the server (Account rounds), the calibration script and the fixture tests.
//
// A round is a list of steps. Every step carries the exact grid shown and its payout breakdown,
// so Practice, Account and history replay all render from the same data.

export const round2 = v => Math.round(v * 100) / 100;

// Paylines for 5×3 boards (row index per reel). Line n in the rules sheet = LINES[n-1]. 100 shapes; a game uses the first N.
export const LINES = [
  [1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],
  [1,2,2,2,1],[0,1,1,1,0],[2,1,1,1,2],[1,0,1,2,1],[1,2,1,0,1],[0,1,0,1,0],[2,1,2,1,2],[1,1,0,1,1],
  [1,1,2,1,1],[0,0,2,0,0],[2,2,0,2,2],[0,2,2,2,0],[2,0,0,0,2],[1,0,2,0,1],[1,2,0,2,1],[0,2,0,2,0],
  [2,0,2,0,2],[0,2,1,2,0],[2,0,1,0,2],[0,1,2,2,2],[2,1,0,0,0],[0,0,0,1,2],[2,2,2,1,0],[1,0,0,1,2],
  [1,2,2,1,0],[0,1,1,2,2],[2,1,1,0,0],[1,1,1,0,0],[1,1,1,2,2],[0,0,1,1,1],[2,2,1,1,1],[0,1,0,0,0],
  // r36.24: lines 41-100 (Burning Vegas 100), the remaining shapes with the fewest jumps first, each with its mirror
  [0,0,0,0,1],[2,2,2,2,1],[0,0,0,1,1],[2,2,2,1,1],[0,1,1,1,1],[2,1,1,1,1],[1,0,0,0,0],[1,2,2,2,2],
  [1,1,0,0,0],[1,1,2,2,2],[1,1,1,1,0],[1,1,1,1,2],[0,0,1,0,0],[2,2,1,2,2],[0,0,0,1,0],[2,2,2,1,2],
  [0,0,1,1,0],[2,2,1,1,2],[0,0,1,1,2],[2,2,1,1,0],[0,1,1,0,0],[2,1,1,2,2],[0,1,1,1,2],[2,1,1,1,0],
  [1,0,0,1,1],[1,2,2,1,1],[1,0,1,1,1],[1,2,1,1,1],[1,1,0,0,1],[1,1,2,2,1],[1,1,1,0,1],[1,1,1,2,1],
  [2,1,2,2,2],[0,0,1,0,1],[2,2,1,2,1],[0,0,1,2,1],[2,2,1,0,1],[0,1,0,0,1],[2,1,2,2,1],[0,1,0,1,1],
  [2,1,2,1,1],[0,1,1,0,1],[2,1,1,2,1],[0,1,1,2,1],[2,1,1,0,1],[0,1,2,1,1],[2,1,0,1,1],[0,1,2,2,1],
  [2,1,0,0,1],[1,0,0,1,0],[1,2,2,1,2],[1,0,1,0,0],[1,2,1,2,2],[1,0,1,1,0],[1,2,1,1,2],[1,0,1,1,2],
  [1,2,1,1,0],[1,0,1,2,2],[1,2,1,0,0],[1,1,0,1,0]
];

// Deterministic strips from per-reel weights (same strips everywhere for a rules version).
export function buildStrips(def) {
  const out = [];
  for (let r = 0; r < def.board.reels; r++) {
    const w = Array.isArray(def.weights) ? def.weights[r] : def.weights;
    const strip = [];
    for (const [s, n] of Object.entries(w)) for (let i = 0; i < n; i++) strip.push(s);
    let seed = 0;
    for (const ch of def.id + ':' + def.version + ':' + r) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
    seed = seed || 1;
    for (let i = strip.length - 1; i > 0; i--) { seed = seed * 16807 % 2147483647; const j = seed % (i + 1); [strip[i], strip[j]] = [strip[j], strip[i]]; }
    // stacked symbols: regroup their copies into blocks (e.g. three clovers in a row)
    for (const [sym, size] of Object.entries(def.stack || {})) {
      const n = strip.filter(x => x === sym).length, rest = strip.filter(x => x !== sym), blocks = Math.floor(n / size);
      for (let b = 0; b < blocks; b++) { const at = Math.floor((b + .5) * rest.length / blocks); rest.splice(at + b * size, 0, ...Array(size).fill(sym)); }
      strip.splice(0, strip.length, ...rest);
    }
    out.push(strip);
  }
  return out;
}

export function drawGrid(strips, rows, rand) {
  const stops = strips.map(s => Math.floor(rand() * s.length));
  return { stops, grid: strips.map((s, r) => Array.from({ length: rows }, (_, k) => s[(stops[r] + k) % s.length])) };
}

// ---------- line evaluation ----------
// entries: [{ id, name, set: [symbols], subs: [substitutes], pays: {count: multiple of line bet}, lines?: [line indexes] }]
// Per line, every entry is measured from reel 1 (longest run of set ∪ subs, with at least one set symbol);
// the line pays the single highest award among entries.
export function bestOnLine(def, syms, li) {
  let best = null;
  for (const e of def.entries) {
    if (e.lines && !e.lines.includes(li)) continue;
    let n = 0, natural = 0;
    for (const s of syms) {
      if (e.set.includes(s)) { n++; natural++; continue; }
      if (e.subs?.includes(s)) { n++; continue; }
      break;
    }
    if (!natural && !e.subsAlone) continue;
    let c = n; while (c > 0 && !e.pays[c]) c--;     // longest count that has a pay
    if (c && (!best || e.pays[c] > best.mult)) best = { entry: e, count: c, mult: e.pays[c] };
  }
  return best;
}
export function evalLines(def, grid, stake, k) {
  const lineBet = stake / def.lines, wins = [];
  for (let li = 0; li < def.lines; li++) {
    const L = LINES[li], b = bestOnLine(def, L.map((row, r) => grid[r][row]), li);
    if (!b) continue;
    const cells = L.slice(0, b.count).map((row, r) => [r, row]);
    wins.push({ kind: 'line', line: li, entry: b.entry.id, count: b.count, cells, subs: cells.filter(([r, row]) => !b.entry.set.includes(grid[r][row])), amount: round2(lineBet * b.mult * k), mult: b.mult });
  }
  return wins;
}

// Scatter symbols pay a multiple of the total stake for their count anywhere.
export function evalScatters(def, grid, stake, k) {
  const out = [];
  for (const sc of def.scatters || []) {
    const cells = [];
    grid.forEach((col, r) => col.forEach((s, row) => { if (s === sc.sym) cells.push([r, row]); }));
    let c = Math.min(cells.length, Math.max(...Object.keys(sc.pays).map(Number)));
    if (cells.length && sc.pays[c]) out.push({ kind: 'scatter', sym: sc.sym, entry: sc.id, count: cells.length, cells, amount: round2(stake * sc.pays[c] * k), mult: sc.pays[c] });
  }
  return out;
}

export const sum = ws => round2(ws.reduce((a, w) => a + w.amount, 0));

// Default single-spin round for families without features.
export function playBasic(def, ctx) {
  const { grid, stops } = drawGrid(ctx.strips, def.board.rows, ctx.rand);
  return stepRound(def, ctx, grid, stops);
}
export function stepRound(def, ctx, grid, stops) {
  const wins = [...evalLines(def, grid, ctx.stake, ctx.k), ...evalScatters(def, grid, ctx.stake, ctx.k)];
  const total = sum(wins);
  return { game: def.id, v: def.version, stake: ctx.stake, steps: [{ type: 'spin', grid, stops, wins, total }], total, done: true };
}

// ---------- 243 ways ----------
// A way is one symbol position on each of the leftmost consecutive reels. Every matching path from
// reel 1 is counted once: ways = product of matching positions per reel. Pays are multiples of
// (stake ÷ def.waysDiv) per way.
export function evalWays(def, grid, stake, k) {
  const unit = stake / def.waysDiv, wins = [];
  for (const e of def.entries) {
    const per = [];
    for (let r = 0; r < grid.length; r++) {
      const rows = grid[r].map((s, row) => e.set.includes(s) || e.subs?.includes(s) ? row : -1).filter(x => x >= 0);
      if (!rows.length) break; per.push(rows);
    }
    let c = per.length; while (c > 0 && !e.pays[c]) c--;
    if (!c) continue;
    const ways = per.slice(0, c).reduce((a, rows) => a * rows.length, 1);
    const cells = per.slice(0, c).flatMap((rows, r) => rows.map(row => [r, row]));
    wins.push({ kind: 'ways', entry: e.id, sym: e.id, count: c, ways, cells, mult: e.pays[c] * ways, amount: round2(unit * e.pays[c] * ways * k) });
  }
  return wins;
}
