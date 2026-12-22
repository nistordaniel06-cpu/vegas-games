// StickyWildEvaluator (r36.88, Vegas Magma Grove): the line game of StandardLineEvaluator; in the free spins every wild that lands
// fills its reel and that reel stays wild until the last free spin. No scatters and no retrigger in the free spins.
import { round2 } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';

export class StickyWildEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const fs = this.def.freeSpins, { sym, expand } = this.def.wild, first = this.spin(rng, bet), steps = [first], landed = first.rawGrid || first.grid;
    const on = this.scatterCells(landed, fs.trigger.sym).length >= fs.trigger.count, held = [];
    for (let n = 0; on && n < fs.spins; n++) {
      const was = [...held], grid = this.draw(rng, 'free').map((col, r) => was.includes(r) ? col.map(() => sym) : col);
      const newly = expand.reels.filter(r => !was.includes(r) && grid[r].includes(sym)); held.push(...newly);
      const wins = this.evaluateLines(grid.map((col, r) => held.includes(r) ? col.map(() => sym) : col), bet);
      steps.push({ type: 'free', grid, held: was, newly, wins, total: round2(wins.reduce((a, w) => a + w.amount, 0)) });
    }
    return { game: this.def.id, v: this.def.version, bet, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), freeSpins: { awarded: on ? fs.spins : 0, initial: on ? fs.spins : 0, special: null }, done: true };
  }
}
