// HoldAndSpinEvaluator: 5x3 (or 5x4 with own line shapes), 40 paylines (StandardLineEvaluator as base game) + a hold-and-respin bonus.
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
  // r36.78 (hold.pool, Vegas Golden Bells 40): a jackpot Bell names a level of the casino's jackpot meters (paid by the
  // server from the meter, not by this evaluator); its chance grows with the stake up to hold.jpFullStake (jpScale 0..1):
  // a jackpot drawn above that chance is drawn again among the cash prizes
  // r36.81: a prize marked only:'respin' (the BOOST Bell) is drawn only during the respins; the meter jackpots (level) are the
  // ones whose chance grows with the stake; fixed jackpots (value > 0, MINI / MINOR) are paid by this evaluator
  prize(rng, jpScale = 1, respin = true) {
    const list = respin ? this.hold.prizes : this.hold.prizes.filter(x => x.only !== 'respin');
    let p = list[rng.pick(Object.fromEntries(list.map((x, i) => [i, x.w])))];
    if (p.kind === 'jackpot' && p.level && this.hold.pool && rng.next() >= jpScale) { const cash = this.hold.prizes.filter(x => x.kind === 'cash'); p = cash[rng.pick(Object.fromEntries(cash.map((x, i) => [i, x.w])))]; }
    return { kind: p.kind, value: p.value, ...(p.label ? { label: p.label } : {}), ...(p.level ? { level: p.level } : {}) };
  }
  /** r36.81 (hold.bellsOnReels): every Bell that lands carries its prize from the start; the bonus starts with exactly these */
  bellPrizes(rng, grid, jpScale) {
    const out = {}; for (const [r, row] of this.bonusCells(grid)) out[r + ',' + row] = this.prize(rng, jpScale, false); return out;
  }

  /** run the bonus from the screen that triggered it; returns the locked board, the respin log and the total win */
  bonus(rng, bet, trigGrid, jpScale = 1, startPrizes = null) {
    const locked = new Map();      // "r,row" -> prize
    for (const [r, row] of this.bonusCells(trigGrid)) locked.set(r + ',' + row, startPrizes?.[r + ',' + row] || this.prize(rng, jpScale));
    const start = [...locked].map(([k, p]) => ({ cell: k.split(',').map(Number), ...p }));
    const log = []; let left = this.hold.respins, guard = 0;
    while (left > 0 && locked.size < this.cells && guard++ < 200) {
      left--; const landed = [];
      for (let r = 0; r < this.def.board.reels; r++) for (let row = 0; row < this.def.board.rows; row++) {
        if (locked.has(r + ',' + row)) continue;
        if (rng.next() < this.hold.land) { const p = this.prize(rng, jpScale); locked.set(r + ',' + row, p); landed.push({ cell: [r, row], ...p }); }
      }
      // r36.87 COLLECT: a Collector that lands takes the sum of all the cash prizes on the board at that moment (this respin's
      // included, other Collectors not), at most hold.collectCap; the Bells it counted keep their own prizes
      for (const l of landed) if (l.kind === 'collect') { const v = Math.min(this.hold.collectCap || Infinity, [...locked.values()].filter(p => p.kind === 'cash').reduce((a, p) => a + p.value, 0)); l.value = v; locked.get(l.cell.join()).value = v; }
      // r36.88 '+1' (kind extra): the count goes back to its start plus one for each of them; it carries no money
      if (landed.length) left = this.hold.respins + landed.filter(p => p.kind === 'extra').length;
      log.push({ left, landed });
    }
    const all = [...locked.values()];
    const cash = all.filter(p => p.kind === 'cash' || p.kind === 'collect').reduce((a, p) => a + p.value, 0);
    const jackpots = all.filter(p => p.kind === 'jackpot').reduce((a, p) => a + p.value, 0);
    const mult = Math.min(this.hold.maxMult, 1 + all.filter(p => p.kind === 'mult').reduce((a, p) => a + (p.value - 1), 0));
    const full = locked.size === this.cells;
    // r36.78 hold.fullMult: a full board multiplies the Bells' cash (Vegas Golden Bells 40: x2)
    const raw = (cash * mult * (full && this.hold.fullMult ? this.hold.fullMult : 1)) + jackpots + (full ? this.hold.grand : 0);
    // paid by the server from the jackpot meters; a level with hold.need[level] (GRAND: 3 red Bells) is paid once when enough are collected
    const need = this.hold.need || {}, lv = all.filter(p => p.kind === 'jackpot' && p.level).map(p => p.level);
    const pools = !this.hold.pool ? [] : [...lv.filter(l => !need[l]), ...Object.keys(need).filter(l => lv.filter(x => x === l).length >= need[l])];
    return { start, log, locked: [...locked].map(([k, p]) => ({ cell: k.split(',').map(Number), ...p })), full, cashMult: cash, mult, ...(full && this.hold.fullMult ? { fullMult: this.hold.fullMult } : {}), ...(pools.length ? { pools } : {}), total: this.credit(bet, raw) };
  }

  play(rng, bet, opts = {}) {
    const spin = this.base.spin(rng, bet), steps = [spin];
    let bonus = null;
    // r36.80: Bells are counted as they landed (a Crown that fills its reel does not cover them)
    const landed = spin.rawGrid || spin.grid;
    const bells = this.hold.bellsOnReels && this.bonusCells(landed).length ? this.bellPrizes(rng, landed, opts.jpScale ?? 1) : null;
    if (bells) spin.bells = bells;
    if (this.bonusCells(landed).length >= this.hold.trigger) {
      bonus = this.bonus(rng, bet, landed, opts.jpScale ?? 1, bells);
      steps.push({ type: 'hold', grid: landed, wins: [], total: bonus.total, bonus });
    }
    return { game: this.def.id, v: this.def.version, bet, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), freeSpins: { awarded: 0, special: null }, done: true };
  }
}
