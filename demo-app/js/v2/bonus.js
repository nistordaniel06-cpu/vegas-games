// Free Spins add-on for 5×3 line games (r33).
//
// One shared component, configured per game with `def.fs`:
//   sym        scatter symbol that starts the feature (needs `def.scatters` and the symbol in `def.weights`)
//   spins      { count: free spins }              e.g. { 3: 8, 4: 12, 5: 16 }
//   retrigger  { count: extra spins } | null      scatters landing during the feature add spins
//   maxSpins   hard limit of free spins in one feature
//   mult       { start, step, cap, on }           win multiplier; it grows by `step` after every free spin that wins (on: 'spin' = after every free spin), up to `cap`
//   boost      { symbolId: times }                awards of these symbols are multiplied again during the feature
//   capX       the whole round pays at most this multiple of the stake (the feature stops when it is reached)
//   weights    optional separate strip weights for the free spins
//
// The base spin and every free spin are steps of ONE round, settled once. Step shapes are the ones the casino
// screen already renders (spin with `trigger`, then `feature` steps with `bar`). Same code runs in the browser
// (Practice), on the server (Account) and in the tests; every random number comes from ctx.rand.
import { buildStrips, drawGrid, evalLines, evalScatters, sum, round2 } from './core.js';

const stripCache = new Map();
const fsStrips = def => {
  const key = def.id + ':fs';
  if (!stripCache.has(key)) stripCache.set(key, buildStrips({ ...def, id: key, weights: def.fs.weights || def.weights }));
  return stripCache.get(key);
};
const cellsOf = (grid, s) => grid.flatMap((col, r) => col.map((x, row) => x === s ? [r, row] : null).filter(Boolean));
const top = o => Math.max(...Object.keys(o).map(Number));
const at = (o, n) => { let c = Math.min(n, top(o)); while (c > 0 && !o[c]) c--; return c ? o[c] : 0; };
const scale = (wins, m) => m === 1 ? wins : wins.map(w => ({ ...w, amount: round2(w.amount * m), x: m }));

// no-win filler for fixtures that script only some spins: two alternating symbols that never pay on this game
const fillerCache = new Map();
const filler = def => {
  if (fillerCache.has(def.id)) return fillerCache.get(def.id);
  const syms = Object.keys(def.symbols).filter(x => x !== def.fs.sym);
  for (const a of syms) for (const b of syms) {
    if (a === b) continue;
    const g = [0, 1, 2, 3, 4].map(r => Array(def.board.rows).fill(r % 2 ? b : a));
    if (!evalLines(def, g, 1, 1).length && !evalScatters(def, g, 1, 1).length) { fillerCache.set(def.id, g); return g; }
  }
  throw new Error('no win-free filler for ' + def.id);
};

export function playFreeSpins(def, ctx, fx) {
  const cfg = def.fs, stake = ctx.stake, capAmt = round2(stake * (cfg.capX || 5000));
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, def.board.rows, ctx.rand);
  const baseWins = [...evalLines(def, a.grid, stake, ctx.k), ...evalScatters(def, a.grid, stake, ctx.k)];
  const first = { type: 'spin', grid: a.grid, stops: a.stops, wins: baseWins, total: sum(baseWins) };
  const steps = [first];
  const sc = cellsOf(a.grid, cfg.sym), awarded = sc.length >= 3 && !ctx.noFeature ? at(cfg.spins, sc.length) : 0;   // noFeature: switched off in the admin; scatters still pay
  const finish = () => ({ game: def.id, v: def.version, stake, steps, total: round2(steps.reduce((t, s) => t + s.total, 0)), done: true, feature: awarded > 0 });
  if (!awarded) return finish();
  first.trigger = true; first.triggerCells = sc; first.fsAwarded = awarded;

  let left = awarded, given = awarded, n = 0, mult = cfg.mult?.start || 1, paid = first.total;
  while (left > 0) {
    left--; n++;
    const { grid, stops } = fx?.spins ? { grid: fx.spins[n - 1] || filler(def), stops: null } : drawGrid(fsStrips(def), def.board.rows, ctx.rand);
    let lines = evalLines(def, grid, stake, ctx.k);
    if (cfg.boost) lines = lines.map(w => cfg.boost[w.entry] ? { ...w, amount: round2(w.amount * cfg.boost[w.entry]), boost: cfg.boost[w.entry] } : w);
    const scat = evalScatters(def, grid, stake, ctx.k);
    let wins = scale([...lines, ...scat], mult), total = sum(wins);
    const used = mult;
    // retrigger: scatters landing on a free spin add spins (never beyond the limit)
    let added = 0;
    const found = cellsOf(grid, cfg.sym).length;
    if (cfg.retrigger && found >= 3 && given < cfg.maxSpins) { added = Math.min(at(cfg.retrigger, found), cfg.maxSpins - given); given += added; left += added; }
    // win cap: the round never pays more than capX × stake
    let capped = false;
    if (paid + total > capAmt) {
      const room = round2(Math.max(0, capAmt - paid));
      if (wins.length && total > 0) {
        let rest = room; wins = wins.map((w, i) => { const v = i === wins.length - 1 ? rest : Math.min(rest, w.amount); rest = round2(rest - v); return { ...w, amount: v }; });
        total = sum(wins);
      }
      capped = true; left = 0;
    }
    paid = round2(paid + total);
    if (cfg.mult?.step && (total > 0 || cfg.mult.on === 'spin') && !capped) mult = Math.min(cfg.mult.cap || 99, mult + cfg.mult.step);   // on: 'spin' = rises after every free spin, win or not
    steps.push({
      type: 'feature', n, of: given,
      bar: `FREE SPIN ${n}/${given}${used > 1 ? ' · x' + used : ''}${added ? ' · +' + added : ''}`,
      grid, stops, wins, total, mult: used, ...(added ? { retrigger: added, triggerCells: cellsOf(grid, cfg.sym) } : {}), ...(capped ? { capped: true } : {})
    });
  }
  return finish();
}
// fixtures: `grid` fixtures (no fx) replay the base screen only; `fx: { base, spins }` script a whole feature
export const replayFreeSpins = (def, ctx, grids, fx) => playFreeSpins(def, ctx, fx || { base: grids[0], spins: [] });
