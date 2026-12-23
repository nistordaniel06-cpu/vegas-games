// PaylineEvaluator: the contract every evaluator of engine5 follows (abstract class).
// An evaluator is pure: it reads a game definition (the math JSON) and an RNGService and returns plain data.
// A round is { game, v, bet, steps:[{ type, grid, wins, total, ... }], total, done:true, ... }, the same
// shape the v2 rules engine uses, so Practice, Account rounds and history replay render from one structure.
export const round2 = v => Math.round(v * 100) / 100;

export class PaylineEvaluator {
  constructor(def) {
    if (new.target === PaylineEvaluator) throw new Error('PaylineEvaluator is abstract: use a concrete evaluator.');
    if (!def?.id || !def.board?.reels || !def.board?.rows) throw new Error('Game definition needs id and board {reels, rows}.');
    this.def = def;
    this.scale = def.rtp?.scale ?? 1;                 // admin-only payout factor (see rtpScale in rng.js)
  }
  /** credit for a win expressed as a multiple of `base` (line bet or total bet), whole cents */
  credit(base, mult) { return round2(base * mult * this.scale); }
  weightsFor(mode = 'base') { return this.def.weights[mode] || this.def.weights.base; }
  draw(rng, mode = 'base') { return rng.drawGrid(this.weightsFor(mode), this.def.board.reels, this.def.board.rows); }
  /** @abstract pay one finished grid: returns { wins:[...], total } */
  evaluate(/* grid, bet, ctx */) { throw new Error(`${this.constructor.name}.evaluate is not implemented.`); }
  /** @abstract play one complete round for a total bet */
  play(/* rng, bet, opts */) { throw new Error(`${this.constructor.name}.play is not implemented.`); }
  static sum(wins) { return round2(wins.reduce((a, w) => a + w.amount, 0)); }
}

/** r36.95: free spins given by `n` scatters: fs.by = { 3: 10, 4: 15, 5: 20 }; without it always fs.spins */
export const spinsFor = (fs, n) => { if (!fs.by) return fs.spins; let c = Math.min(n, Math.max(...Object.keys(fs.by).map(Number))); while (c > 0 && !fs.by[c]) c--; return fs.by[c] || fs.spins; };
