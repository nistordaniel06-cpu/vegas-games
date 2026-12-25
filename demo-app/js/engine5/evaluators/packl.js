// r37.06, pack L: equal corners, Diamonds that multiply, Gates that stay for one more spin, free spins with the best symbols only.
import { round2 } from './base.js';
import { ClassicEvaluator } from './classics.js';
const add = a => round2(a.reduce((t, x) => t + x.amount, 0));
const out = (def, bet, steps, awarded = 0) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, done: true });
const step = (type, grid, wins, extra = {}) => ({ type, grid, ...extra, wins, total: add(wins) });

/** Vegas Four Corners 20: 3 or 4 equal symbols in the four corners of the board pay a multiple of the stake */
export class FourCornersEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), R = grid.length - 1, Y = grid[0].length - 1, at = [[0, 0], [0, Y], [R, 0], [R, Y]], n = {}; at.forEach(([r, y]) => { n[grid[r][y]] = (n[grid[r][y]] || 0) + 1; });
    const sym = Object.keys(n).find(s => n[s] >= 3 && this.def.corners[s]), wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)];
    if (sym) { const mult = this.def.corners[sym][n[sym]]; wins.push({ kind: 'corners', sym, count: n[sym], mult, cells: at.filter(([r, y]) => grid[r][y] === sym), amount: this.credit(bet, mult) }); }
    return out(this.def, bet, [step('spin', grid, wins, sym ? { corners: n[sym] } : {})]);
  }
}

/** Vegas Blue Diamonds 5: the wild Diamonds on the screen are counted and multiply every line win of the spin */
export class DiamondCountEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), n = Math.min(3, this.scatterCells(grid, this.def.wild.sym).length), x = this.def.byCount[n] || 1, line = bet / this.def.lines;
    const wins = this.evaluateLines(grid, bet).map(w => x > 1 ? { ...w, x, amount: this.credit(line, w.mult * x) } : w);
    return out(this.def, bet, [step('spin', grid, wins, n && wins.length ? { diamonds: n, x } : {})]);
  }
}

/** Vegas Pharaoh Gate 20: two Gates stay and the other reels spin once more; the third Gate opens the free spins, where a Pharaoh fills his reel */
export class PharaohGateEvaluator extends ClassicEvaluator {
  gates(grid) { const G = this.def.scatter.sym; return grid.map((c, r) => c.includes(G) ? r : -1).filter(r => r >= 0); }
  play(rng, bet) {
    const fs = this.def.freeSpins, first = this.draw(rng), held = this.gates(first), steps = [step('spin', first, [...this.evaluateLines(first, bet), ...this.evaluateScatter(first, bet)])]; let last = first;
    if (held.length === 2) { last = this.draw(rng).map((c, r) => held.includes(r) ? first[r] : c); steps.push(step('respin', last, [...this.evaluateLines(last, bet), ...this.evaluateScatter(last, bet)], { held })); }
    const on = this.gates(last).length >= 3 ? fs.spins : 0;
    for (let n = 0; n < on; n++) { const g = this.draw(rng, 'free'), { grid, expanded } = this.expandWilds(g, bet); steps.push(step('free', g, this.evaluateLines(grid, bet), { newly: expanded })); }
    return out(this.def, bet, steps, on);
  }
}

/** Vegas Amazon Drum 20: in the free spins the cheap symbols leave the reels */
export class BestSymbolsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const fs = this.def.freeSpins, grid = this.draw(rng), on = this.starts(grid) ? fs.spins : 0, steps = [step('spin', grid, [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)])];
    for (let n = 0; n < on; n++) { const g = this.draw(rng, 'free'); steps.push(step('free', g, this.evaluateLines(g, bet))); }
    return out(this.def, bet, steps, on);
  }
}
