// r36.94: eight classic slots. One small rule each, decided completely on the server. Steps: 'spin' first, then 'free'
// (free spins), 'respin' or 'prize' (a wheel or two dice). Own rules text, paytables and line shapes.
import { round2 } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded = 0, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded ? def.freeSpins.spins : 0, special: null }, ...extra, done: true });

export class ClassicEvaluator extends StandardLineEvaluator {
  /** reels where one symbol fills the whole reel: def.stack = { p: chance per reel, sym | weights, one: the same symbol for the whole screen } */
  drawStacks(rng, set = 'base') {
    const S = this.def.stack, grid = this.draw(rng, set); if (!S) return { grid };
    const one = S.sym || (S.one ? rng.pick(S.weights) : null), full = [];
    const g = grid.map((col, r) => { if (!(rng.next() < S.p[r])) return col; full.push(r); const s = one || rng.pick(S.weights); return col.map(() => s); });
    return { grid: g, stack: one, full };
  }
  starts(grid) { const t = this.def.trigger || this.def.freeSpins?.trigger; const cells = t ? this.scatterCells(grid, t.sym) : []; return cells.length >= (t?.count ?? 99) ? cells : null; }
}

/** Vegas Ruby Trio 5: 3×3; a screen full of one symbol pays every line twice */
export class FullScreenEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const { grid } = this.drawStacks(rng), full = grid.every(c => c.every(s => s === grid[0][0])), line = bet / this.def.lines;
    const wins = this.evaluateLines(grid, bet).map(w => full ? { ...w, x: this.def.fullMult, amount: this.credit(line, w.mult * this.def.fullMult) } : w);
    return out(this.def, bet, [{ type: 'spin', grid, ...(full ? { full: this.def.fullMult } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Stacked Sevens 40 (wild Sevens in whole reels) and Vegas Royal Stacks 100 (a new symbol fills reels on every spin) */
export class StackedReelsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const { grid, stack, full } = this.drawStacks(rng), wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)];
    return out(this.def, bet, [{ type: 'spin', grid, ...(full.length ? { stack, stacked: full } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Star Return 10: lines pay from both sides; a Star that links a win fills its reel, stays and gives a respin, up to 3 */
export class StarReturnEvaluator extends ClassicEvaluator {
  both(grid, bet) {
    const L = this.evaluateLines(grid, bet), R = this.def.board.reels, flip = [...grid].reverse();
    const back = this.evaluateLines(flip, bet).filter(w => w.count < R).map(w => ({ ...w, back: true, cells: w.cells.map(([r, y]) => [R - 1 - r, y]) }));
    return [...L, ...back];
  }
  fill(grid, reels) { return grid.map((col, r) => reels.includes(r) ? col.map(() => this.def.wild.sym) : col); }
  /** the reels with a Star that adds to the pay when it is filled (the others stay as they landed) */
  linking(grid, held, bet) {
    const pay = k => add(this.both(this.fill(grid, [...held, ...k]), bet)); let keep = grid.map((c, r) => !held.includes(r) && c.includes(this.def.wild.sym) ? r : -1).filter(r => r >= 0);
    for (let i = 0; i < 4 && keep.length; i++) { const base = pay(keep), next = keep.filter(r => pay(keep.filter(x => x !== r)) < base - 1e-9); if (next.length === keep.length) break; keep = next; }
    return keep;
  }
  play(rng, bet) {
    const steps = []; let held = [];
    for (let n = 0; n <= this.def.respin.max; n++) {
      const was = held, grid = this.fill(this.draw(rng), was), newly = this.linking(grid, was, bet); held = [...was, ...newly].sort();
      const wins = this.both(this.fill(grid, held), bet); steps.push({ type: n ? 'respin' : 'spin', grid, held: was, newly, wins, total: add(wins) });
      if (!newly.length) break;
    }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

/** Vegas Lucky Dice 20: 3 or more Gold Dice give one throw of two dice; the points are a multiple of the stake and a double counts twice */
export class DiceTossEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), wins = this.evaluateLines(grid, bet), cells = this.starts(grid), steps = [{ type: 'spin', grid, wins, total: add(wins) }], D = this.def.dice;
    if (cells) {
      const a = 1 + Math.floor(rng.next() * 6) % 6, b = 1 + Math.floor(rng.next() * 6) % 6, n = Math.min(cells.length, 5), mult = (a + b) * (a === b ? D.double : 1) * D.by[n], amount = this.credit(bet, mult);
      steps.push({ type: 'prize', kind: 'dice', dice: [a, b], by: D.by[n], double: a === b, mult, wins: [{ kind: 'dice', mult, amount, cells, sym: this.def.trigger.sym, count: cells.length }], total: amount });
    }
    return out(this.def, bet, steps, 0, { cells });
  }
}

/** Vegas Fortune Wheel 10: 3 Wheels turn the big wheel once; it stops on a multiple of the stake */
export class FortuneWheelEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), wins = this.evaluateLines(grid, bet), cells = this.starts(grid), steps = [{ type: 'spin', grid, wins, total: add(wins) }], S = this.def.wheel;
    if (cells) {
      const index = +rng.pick(Object.fromEntries(S.map((x, i) => ['i' + i, x.w]))).slice(1), mult = S[index].x, amount = this.credit(bet, mult);
      steps.push({ type: 'prize', kind: 'wheel', index, mult, segments: S.map(x => x.x), wins: [{ kind: 'wheel', mult, amount, cells, sym: this.def.trigger.sym, count: cells.length }], total: amount });
    }
    return out(this.def, bet, steps, 0, { cells });
  }
}

/** Vegas Horseshoe 30: 10 free spins with every win tripled; 3 more Stables add 10 */
export class TripleFreeEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, line = bet / def.lines, steps = [this.spin(rng, bet)]; let awarded = this.starts(steps[0].grid) ? fs.spins : 0;
    for (let n = 1; n <= awarded; n++) {
      const grid = this.draw(rng, 'free'), again = this.starts(grid) && awarded + fs.spins <= fs.max;
      const wins = [...this.evaluateLines(grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(line, w.mult * fs.mult) })), ...this.evaluateScatter(grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(bet, w.mult * fs.mult) }))];
      if (again) awarded += fs.spins; steps.push({ type: 'free', grid, mult: fs.mult, wins, total: add(wins), ...(again ? { retrigger: fs.spins } : {}) });
    }
    return out(def, bet, steps, awarded);
  }
}

/** Vegas Retro Bars 1: one line on a 3×3 window; two equal symbols on reels 1 and 2 without a win turn reel 3 once more, free */
export class ThirdReelEvaluator extends ClassicEvaluator {
  pays(grid, bet) {
    const L = this.lines[0], s = L.map((y, r) => grid[r][y]), best = this.bestOnLine(s), A = this.def.anyOf;
    if (A.syms.includes(s[0]) && s.every(x => A.syms.includes(x)) && !(best && best.mult >= A.mult)) return [{ kind: 'line', line: 0, sym: s[0], any: true, count: 3, mult: A.mult, cells: L.map((y, r) => [r, y]), amount: this.credit(bet, A.mult) }];
    return this.evaluateLines(grid, bet);
  }
  play(rng, bet) {
    const y = this.lines[0], grid = this.draw(rng), wins = this.pays(grid, bet), steps = [{ type: 'spin', grid, wins, total: add(wins) }];
    if (!wins.length && grid[0][y[0]] === grid[1][y[1]]) { const g = [grid[0], grid[1], this.draw(rng)[2]], w = this.pays(g, bet); steps.push({ type: 'respin', grid: g, held: [0, 1], newly: [], wins: w, total: add(w) }); }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}
