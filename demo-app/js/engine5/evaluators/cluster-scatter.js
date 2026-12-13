// ClusterScatterEvaluator: pay-anywhere clusters with a tumble loop (6x5 board, no paylines).
//
//  - a symbol wins when `minCluster` or more of it are anywhere on the board; the pay tier is the highest
//    count key <= the number on screen, as a multiple of the TOTAL bet
//  - winning symbols disappear, the rest fall, new symbols fall in from above; repeat until nothing wins
//  - scatter symbols are counted on the first screen of a spin only (they pay and trigger there); refills
//    never bring scatters, so a tumble can not start a bonus by itself
//  - multiplier bombs exist only in free spins (weights.free). They stay on the board while it tumbles; when the
//    sequence ends, all bomb values on screen are summed and multiply the spin's total win (no win: no multiplier)
// The free-spin loop and the Buy Bonus are driven by the caller (sweet game round, step 2) with sequence().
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
    const bombSum = isFree && bomb ? last.bombs.reduce((a, b) => a + b.value, 0) : 0;
    const multiplier = raw > 0 && bombSum > 0 ? bombSum : 1;
    const total = round2(raw * multiplier + scatter.amount);
    return { steps, raw, bombSum, multiplier, scatter: { count: scatter.count, mult: scatter.mult, amount: scatter.amount, cells: scatter.cells }, total };
  }

  /** a single paid spin without bonus handling (the free-spin loop and Buy Bonus arrive with the round driver in step 2) */
  spin(rng, bet) { return this.sequence(rng, bet, 'base'); }
  play(rng, bet, opts) { return this.spin(rng, bet, opts); }
}
