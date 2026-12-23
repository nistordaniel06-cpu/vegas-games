// r36.94: eight classic slots. One small rule each, decided completely on the server. Steps: 'spin' first, then 'free'
// (free spins), 'respin' or 'prize' (a wheel or two dice). Own rules text, paytables and line shapes.
import { round2, spinsFor } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded = 0, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });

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

/** Vegas Horseshoe 30 and Vegas Star Signs 20: free spins (by number of scatters) with every win multiplied; scatters on a free spin add more */
export class TripleFreeEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, line = bet / def.lines, steps = [this.spin(rng, bet)], hit = this.starts(steps[0].rawGrid || steps[0].grid), initial = hit ? spinsFor(fs, hit.length) : 0; let awarded = initial;
    for (let n = 1; n <= awarded; n++) {
      const grid = this.draw(rng, 'free'), sc = this.starts(grid), extra = sc ? Math.min(spinsFor(fs, sc.length), fs.max - awarded) : 0, ex = this.expandWilds(grid, bet);
      const wins = [...this.evaluateLines(ex.grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(line, w.mult * fs.mult) })), ...this.evaluateScatter(grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(bet, w.mult * fs.mult) }))];
      awarded += extra; steps.push({ type: 'free', grid, mult: fs.mult, ...(ex.expanded.length ? { newly: ex.expanded } : {}), wins, total: add(wins), ...(extra ? { retrigger: extra } : {}) });
    }
    return out(def, bet, steps, awarded, { freeSpins: { awarded, initial, special: null } });
  }
}

/** Vegas Desert Queen 20: a line that uses the Queen (wild) pays double; in the free spins one chosen symbol fills its reels and pays on every line */
export class QueenFreeEvaluator extends ClassicEvaluator {
  lineWins(grid, bet, skip = []) {
    const W = this.def.wild, line = bet / this.def.lines;
    return this.evaluateLines(grid, bet, skip).map(w => w.cells.some(([r, y]) => grid[r][y] === W.sym) ? { ...w, x: W.mult, amount: this.credit(line, w.mult * W.mult) } : w);
  }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, grid = this.draw(rng), wins = [...this.lineWins(grid, bet), ...this.evaluateScatter(grid, bet)], steps = [{ type: 'spin', grid, wins, total: add(wins) }];
    const hit = this.starts(grid), initial = hit ? spinsFor(fs, hit.length) : 0, special = hit ? rng.pick(fs.expanding.weights) : null; let awarded = initial;
    for (let n = 1; n <= awarded; n++) {
      const g = this.draw(rng, 'free'), sc = this.starts(g), extra = sc ? Math.min(spinsFor(fs, sc.length), fs.max - awarded) : 0;
      const w = [...this.lineWins(g, bet, [special]), ...this.evaluateScatter(g, bet), ...this.evaluateSpecial(g, bet, special)];
      awarded += extra; steps.push({ type: 'free', grid: g, special, wins: w, total: add(w), ...(extra ? { retrigger: extra } : {}) });
    }
    return out(def, bet, steps, awarded, { freeSpins: { awarded, initial, special } });
  }
}

/** Vegas Splash Fruits 20: the Splash lands on reels 2 to 4 and turns itself and all its neighbours into wilds */
export class SplashWildEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const W = this.def.wild.sym, grid = this.draw(rng), at = this.scatterCells(grid, W), view = at.length ? grid.map((col, r) => col.map((s, y) => at.some(([a, b]) => Math.abs(a - r) < 2 && Math.abs(b - y) < 2) ? W : s)) : grid;
    const wins = this.evaluateLines(view, bet); return out(this.def, bet, [{ type: 'spin', grid, ...(at.length ? { view } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Ways 27: 3×3 without lines, every path pays; the Flame Diamond on reel 2 is wild and the ways through it count double; a full screen doubles again */
export class SmallWaysEvaluator extends ClassicEvaluator {
  constructor(def) { super({ ...def, lines: 1, lineShapes: [[0, 0, 0]] }); this.def = def; }
  play(rng, bet) {
    const { grid } = this.drawStacks(rng), { wild, waysDiv, paytable, fullMult } = this.def, wins = [], full = grid.every(c => c.every(s => s === grid[0][0]));
    for (const s of this.paying) {
      const rows = grid.map(col => col.map((x, y) => x === s || x === wild.sym ? y : -1).filter(y => y >= 0)); if (rows.some(x => !x.length)) continue;
      const flames = grid[1].filter(x => x === wild.sym).length, ways = rows[0].length * (rows[1].length + flames * (wild.mult - 1)) * rows[2].length, mult = paytable[s][3] * ways;
      wins.push({ kind: 'ways', sym: s, count: 3, ways, mult, ...(full ? { x: fullMult } : {}), cells: rows.flatMap((c, r) => c.map(y => [r, y])), amount: this.credit(bet / waysDiv, mult * (full ? fullMult : 1)) });
    }
    return out(this.def, bet, [{ type: 'spin', grid, ...(full ? { full: fullMult } : {}), wins, total: add(wins) }]);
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
