// r37.05, pack K: four classic slots with one rule each. One spin is one round; everything is decided on the server.
import { round2 } from './base.js';
import { ClassicEvaluator } from './classics.js';
const add = a => round2(a.reduce((t, x) => t + x.amount, 0));
const one = (def, bet, step) => ({ game: def.id, v: def.version, bet, steps: [step], total: step.total, freeSpins: { awarded: 0, initial: 0, special: null }, done: true });
const at = (rng, n) => Math.floor(rng.next() * n) % n;

/** Vegas Giant Harvest 40: a giant fruit takes 2 rows on 2 neighbouring reels; it counts as 4 equal symbols. Up to two of them on a screen */
export class GiantFruitEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const B = this.def.blocks, rows = this.def.board.rows, grid = this.draw(rng).map(c => [...c]), giants = [];
    const place = reel => { const row = at(rng, rows - 1), sym = rng.pick(B.weights); for (const r of [reel, reel + 1]) for (const y of [row, row + 1]) grid[r][y] = sym; giants.push({ reel, row, size: 2, sym }); return reel; };
    const left = rng.next() < B.p ? place(at(rng, 2)) : -1; if (rng.next() < B.p) place(left === 1 ? 3 : 2 + at(rng, 2));
    const wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)];
    return one(this.def, bet, { type: 'spin', grid, ...(giants.length ? { giants } : {}), wins, total: add(wins) });
  }
}

/** Vegas Dice Sum 10: lines of equal dice, and the 5 dice of the middle row are added: very low and very high sums pay a multiple of the stake */
export class DiceSumEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const { points, sums } = this.def, grid = this.draw(rng), row = grid.map(c => c[1]), sum = row.reduce((t, s) => t + points[s], 0), mult = sums[sum] || 0, wins = this.evaluateLines(grid, bet);
    if (mult) wins.push({ kind: 'sum', sym: row[0], count: sum, mult, cells: row.map((_, r) => [r, 1]), amount: this.credit(bet, mult) });
    return one(this.def, bet, { type: 'spin', grid, sum, sumx: mult, wins, total: add(wins) });
  }
}

/** Vegas Twin Crowns 10: two Crowns in one row turn every place between them into a Crown, when that adds to the win */
export class TwinCrownsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const W = this.def.wild.sym, raw = this.draw(rng); let view = raw;
    for (let y = 0; y < raw[0].length; y++) {
      const on = raw.map((c, r) => c[y] === W ? r : -1).filter(r => r >= 0), a = on[0], b = on[on.length - 1]; if (on.length < 2 || b - a < 2) continue;
      const next = view.map((c, r) => r > a && r < b ? c.map((s, k) => k === y ? W : s) : c); if (add(this.evaluateLines(next, bet)) > add(this.evaluateLines(view, bet)) + 1e-9) view = next;
    }
    const wins = [...this.evaluateLines(view, bet), ...this.evaluateScatter(raw, bet)];
    return one(this.def, bet, { type: 'spin', grid: raw, ...(view !== raw ? { view } : {}), wins, total: add(wins) });
  }
}

/** Vegas King's Row 20: a King that links a win fills his whole row, from the first reel to the last */
export class KingsRowEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const W = this.def.wild.sym, raw = this.draw(rng), rows = new Set(this.evaluateLines(raw, bet).flatMap(w => w.cells.filter(([r, y]) => raw[r][y] === W).map(c => c[1])));
    const view = rows.size ? raw.map(c => c.map((s, y) => rows.has(y) ? W : s)) : raw, wins = [...this.evaluateLines(view, bet), ...this.evaluateScatter(raw, bet)];
    return one(this.def, bet, { type: 'spin', grid: raw, ...(rows.size ? { view } : {}), wins, total: add(wins) });
  }
}
