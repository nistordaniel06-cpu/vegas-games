// HoldAndSpinEvaluator: 5x3, 40 paylines (StandardLineEvaluator as base game) + a hold-and-respin bonus.
//
//  - bonus symbols (weights: def.hold.sym) have a prize drawn from def.hold.prizes when they land
//  - `trigger` or more bonus symbols anywhere on the base screen start the bonus: they lock with their prizes
//  - 3 respins; every respin, each empty cell may land a bonus symbol (probability def.hold.land);
//    a new symbol locks and resets the respins to 3; the bonus ends when respins run out or the board is full
//  - prize kinds: cash (multiple of the total bet), jackpot (fixed multiple: mini/minor/major/grand), mult
//    (adds to the multiplier applied to the cash total at the end; capped by def.hold.maxMult)
//  - a full board (15 locked symbols) also pays the grand prize
import { PaylineEvaluator, round2 } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';

export class HoldAndSpinEvaluator extends PaylineEvaluator {
  constructor(def) {
    super(def);
    this.base = new StandardLineEvaluator({ ...def, freeSpins: undefined });
    this.hold = def.hold;
    this.cells = def.board.reels * def.board.rows;
  }
  evaluate(grid, bet) { return this.base.evaluate(grid, bet); }
  bonusCells(grid) { return this.base.scatterCells(grid, this.hold.sym); }

  /** draw one prize: { kind:'cash'|'jackpot'|'mult', value, label? }  value in multiples of the total bet (mult: factor) */
  prize(rng) {
    const p = this.hold.prizes[rng.pick(Object.fromEntries(this.hold.prizes.map((x, i) => [i, x.w])))];
    return { kind: p.kind, value: p.value, ...(p.label ? { label: p.label } : {}) };
  }

  /** run the bonus from the screen that triggered it; returns the locked board, the respin log and the total win */
  bonus(rng, bet, trigGrid) {
    const locked = new Map();      // "r,row" -> prize
    for (const [r, row] of this.bonusCells(trigGrid)) locked.set(r + ',' + row, this.prize(rng));
    const start = [...locked].map(([k, p]) => ({ cell: k.split(',').map(Number), ...p }));
    const log = []; let left = this.hold.respins, guard = 0;
    while (left > 0 && locked.size < this.cells && guard++ < 200) {
      left--; const landed = [];
      for (let r = 0; r < this.def.board.reels; r++) for (let row = 0; row < this.def.board.rows; row++) {
        if (locked.has(r + ',' + row)) continue;
        if (rng.next() < this.hold.land) { const p = this.prize(rng); locked.set(r + ',' + row, p); landed.push({ cell: [r, row], ...p }); }
      }
      if (landed.length) left = this.hold.respins;
      log.push({ left, landed });
    }
    const all = [...locked.values()];
    const cash = all.filter(p => p.kind === 'cash').reduce((a, p) => a + p.value, 0);
    const jackpots = all.filter(p => p.kind === 'jackpot').reduce((a, p) => a + p.value, 0);
    const mult = Math.min(this.hold.maxMult, 1 + all.filter(p => p.kind === 'mult').reduce((a, p) => a + (p.value - 1), 0));
    const full = locked.size === this.cells;
    const raw = (cash * mult) + jackpots + (full ? this.hold.grand : 0);
    return { start, log, locked: [...locked].map(([k, p]) => ({ cell: k.split(',').map(Number), ...p })), full, cashMult: cash, mult, total: this.credit(bet, raw) };
  }

  play(rng, bet) {
    const spin = this.base.spin(rng, bet), steps = [spin];
    let bonus = null;
    if (this.bonusCells(spin.grid).length >= this.hold.trigger) {
      bonus = this.bonus(rng, bet, spin.grid);
      steps.push({ type: 'hold', grid: spin.grid, wins: [], total: bonus.total, bonus });
    }
    return { game: this.def.id, v: this.def.version, bet, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), freeSpins: { awarded: 0, special: null }, done: true };
  }
}
