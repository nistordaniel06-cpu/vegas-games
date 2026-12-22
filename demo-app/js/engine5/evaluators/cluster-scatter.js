// ClusterScatterEvaluator: pay-anywhere clusters with a tumble loop (6x5 board, no paylines).
//
//  - a symbol wins when `minCluster` or more of it are anywhere on the board; the pay tier is the highest
//    count key <= the number on screen, as a multiple of the TOTAL bet
//  - winning symbols disappear, the rest fall, new symbols fall in from above; repeat until nothing wins
//  - scatter symbols are counted on the first screen of a spin only (they pay and trigger there); refills
//    never bring scatters, so a tumble can not start a bonus by itself
//  - multiplier bombs exist only in free spins (weights.free). They stay on the board while it tumbles; when the
//    sequence ends, all bomb values on screen are summed and multiply the spin's total win (no win: no multiplier)
// play() runs a whole round: base spin, free spins (bombs, retrigger) and the Buy Bonus (100x the bet).
import { PaylineEvaluator, round2 } from './base.js';

export class ClusterScatterEvaluator extends PaylineEvaluator {
  constructor(def) {
    super(def);
    this.pay = Object.fromEntries(Object.entries(def.paytable).map(([s, t]) => [s, Object.entries(t).map(([n, m]) => [Number(n), m]).sort((a, b) => a[0] - b[0])]));
    this.minCluster = def.minCluster;
    this.maxTumbles = def.tumble?.maxSteps ?? 60;
  }

  tier(sym, count) { let m = 0; for (const [n, x] of this.pay[sym] || []) if (count >= n) m = x; return m; }

  /** cluster wins of one screen (symbol ids only) */
  evaluate(grid, bet) {
    const cells = {};
    grid.forEach((col, r) => col.forEach((s, row) => { if (this.pay[s]) (cells[s] ||= []).push([r, row]); }));
    const wins = [];
    for (const [sym, list] of Object.entries(cells)) {
      if (list.length < this.minCluster) continue;
      const mult = this.tier(sym, list.length);
      if (mult) wins.push({ kind: 'cluster', sym, count: list.length, mult, cells: list, amount: this.credit(bet, mult) });
    }
    return { wins, total: PaylineEvaluator.sum(wins) };
  }

  /** scatter pay + trigger flag on the first screen */
  evaluateScatter(grid, bet) {
    const sc = this.def.scatter, cells = [];
    grid.forEach((col, r) => col.forEach((s, row) => { if (s === sc.sym) cells.push([r, row]); }));
    const top = Math.max(...Object.keys(sc.pays).map(Number)), c = Math.min(cells.length, top), m = sc.pays[c] || 0;
    return { count: cells.length, cells, mult: m, amount: m ? this.credit(bet, m) : 0 };
  }

  refillWeights(mode) {
    const w = { ...this.weightsFor(mode) }; delete w[this.def.scatter.sym];
    return w;
  }
  bombValue(rng) { return Number(rng.pick(this.def.bomb.values)); }

  /**
   * One spin: first screen, then the tumble loop. mode 'base' | 'free'.
   * Returns { steps, raw, bombSum, multiplier, total, scatter } where each step carries the exact screen and
   * its bomb values, so the client can replay it.
   */
  sequence(rng, bet, mode = 'base') {
    const { reels, rows } = this.def.board, isFree = mode === 'free', bomb = this.def.bomb?.sym;
    // internal board: cells { s, v } (v = bomb value); output keeps ids in `grid` and values in `bombs`
    let board = this.draw(rng, mode).map(col => col.map(s => ({ s, v: s === bomb ? this.bombValue(rng) : 0 })));
    const view = b => ({ grid: b.map(c => c.map(x => x.s)), bombs: b.flatMap((c, r) => c.map((x, row) => x.s === bomb ? { cell: [r, row], value: x.v } : null).filter(Boolean)) });
    const first = view(board), scatter = this.evaluateScatter(first.grid, bet);
    const steps = []; let raw = 0;
    const refill = this.refillWeights(mode);
    for (let t = 0; t <= this.maxTumbles; t++) {
      const v = view(board), r = this.evaluate(v.grid, bet);
      if (!r.wins.length) { steps.push({ type: t ? 'end' : 'spin', ...v, wins: [], total: 0 }); break; }
      raw = round2(raw + r.total);
      const gone = new Set(r.wins.flatMap(w => w.cells.map(([a, b]) => a + ',' + b)));
      steps.push({ type: t ? 'tumble' : 'spin', ...v, wins: r.wins, total: r.total, removed: [...gone].map(k => k.split(',').map(Number)) });
      board = board.map((col, ri) => {
        const keep = col.filter((_, row) => !gone.has(ri + ',' + row));
        const add = Array.from({ length: rows - keep.length }, () => { const s = rng.pick(refill); return { s, v: s === bomb ? this.bombValue(rng) : 0 }; });
        return [...add, ...keep];
      });
    }
    const last = steps[steps.length - 1];
    const bombSum = (isFree || this.def.bomb?.base) && bomb ?   /* r36.88 bomb.base: the multipliers also work in the base game */ last.bombs.reduce((a, b) => a + b.value, 0) : 0;
    const multiplier = raw > 0 && bombSum > 0 ? bombSum : 1;
    const total = round2(raw * multiplier + scatter.amount);
    return { steps, raw, bombSum, multiplier, scatter: { count: scatter.count, mult: scatter.mult, amount: scatter.amount, cells: scatter.cells }, total };
  }

  /** the price of the Buy Bonus for a bet (EUR) */
  buyCost(bet) { return round2(bet * this.def.buyBonus.costMult); }

  /**
   * A whole round, decided on the server:
   *  - normal: one base spin; 4+ scatters on its first screen award 10 free spins
   *  - opts.buy: the player paid buyCost(bet) and goes straight to 10 free spins (no base spin, no scatter pay)
   *  - free spins: every spin is a tumble sequence in mode 'free' (bombs); 3+ scatters on its first screen add 5 spins
   * Returns { game, v, bet, cost, bought, spins:[{mode, ...sequence}], steps (flat, each tagged with its spin), total,
   *           freeSpins:{ awarded, retriggers } }. `cost` is what the round charges (bet, or the Buy Bonus price).
   */
  play(rng, bet, opts = {}) {
    const fs = this.def.freeSpins, spins = [], buy = !!opts.buy;
    let awarded = 0, retriggers = 0;
    // r36.7: opts.spinsBy = spins by scatter count at the trigger (e.g. {4:10, 5:12, 6:15}); the Buy Bonus keeps fs.spins
    const spinsFor = n => { const t = opts.spinsBy; if (!t) return fs.spins; let c = Math.min(n, Math.max(...Object.keys(t).map(Number))); while (c > 0 && !t[c]) c--; return t[c] || fs.spins; };
    if (!buy) {
      const base = this.sequence(rng, bet, 'base'); spins.push({ mode: 'base', ...base });
      if (base.scatter.count >= fs.trigger.count) awarded = spinsFor(base.scatter.count);
    } else awarded = fs.spins;
    const initial = awarded;
    let left = awarded, guard = 0;
    while (left > 0 && guard++ < 500) {
      left--;
      const q = this.sequence(rng, bet, 'free'), re = q.scatter.count >= fs.retrigger.count; spins.push({ mode: 'free', left, ...q, ...(re ? { retrigger: fs.retrigger.spins } : {}) });
      if (re) { left += fs.retrigger.spins; awarded += fs.retrigger.spins; retriggers++; }
    }
    const steps = spins.flatMap((sp, i) => sp.steps.map(st => ({ ...st, spin: i, mode: sp.mode })));
    const total = round2(spins.reduce((a, sp) => a + sp.total, 0));
    return { game: this.def.id, v: this.def.version, bet, cost: buy ? this.buyCost(bet) : bet, bought: buy, spins, steps, total, freeSpins: { awarded, initial, retriggers }, done: true };
  }
}
