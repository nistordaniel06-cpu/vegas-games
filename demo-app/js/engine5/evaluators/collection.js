// r36.89: the rules of pack 2 of the collection. All of them decide the whole round at once (on the server) and keep the
// step format of StandardLineEvaluator ('spin' first, then 'free'), so the adapter in v2/engine5.js can show them.
import { round2, spinsFor } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });

/** Vegas Rose Bazaar: in the free spins every Rosebud that lands raises the multiplier for that spin and for the rest of them */
export class RisingMultiplierEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, steps = [this.spin(rng, bet)], sc = this.scatterCells(steps[0].grid, fs.trigger.sym).length, spins = sc >= fs.trigger.count ? spinsFor(fs, sc) : 0; let mult = fs.rise.start;
    for (let n = 0; n < spins; n++) {
      const grid = this.draw(rng, 'free'), up = this.scatterCells(grid, fs.rise.sym); mult = Math.min(fs.rise.max, mult + up.length * fs.rise.step);
      const wins = this.evaluateLines(grid, bet).map(w => ({ ...w, amount: round2(w.amount * mult), x: mult }));
      steps.push({ type: 'free', grid, mult, up, wins, total: add(wins) });
    }
    return out(def, bet, steps, spins);
  }
}

/** Vegas Onyx Avenue: a wild fills its reel, stays and gives a respin; a new one on the respin stays too and gives another */
export class RespinWildEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const { sym, expand } = this.def.wild, first = this.spin(rng, bet), steps = [first], held = [...(first.expanded || [])]; let left = held.length ? 1 : 0;
    while (left > 0 && steps.length <= this.def.respin.max) {
      left--; const was = [...held], grid = this.draw(rng, 'base').map((col, r) => was.includes(r) ? col.map(() => sym) : col), newly = expand.reels.filter(r => !was.includes(r) && grid[r].includes(sym));
      held.push(...newly); if (newly.length) left = 1;
      const wins = [...this.evaluateLines(grid.map((col, r) => held.includes(r) ? col.map(() => sym) : col), bet), ...this.evaluateScatter(grid, bet)];
      steps.push({ type: 'free', grid, held: was, newly, wins, total: add(wins) });
    }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

/** Vegas Comet Atlas: in the free spins a Comet fills its reel and then moves one reel to the left on every spin until it leaves */
export class WalkingWildEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, { sym, step } = fs.walk, steps = [this.spin(rng, bet)], on = this.scatterCells(steps[0].grid, fs.trigger.sym).length >= fs.trigger.count; let at = [];
    for (let n = 0; on && n < fs.spins; n++) {
      at = at.map(r => r + step).filter(r => r >= 0 && r < def.board.reels); const walk = [...at];
      const grid = this.draw(rng, 'free').map((col, r) => walk.includes(r) ? col.map(() => sym) : col), newly = grid.map((col, r) => !walk.includes(r) && col.includes(sym) ? r : -1).filter(r => r >= 0);
      at = [...walk, ...newly];
      const wins = this.evaluateLines(grid.map((col, r) => at.includes(r) ? col.map(() => sym) : col), bet);
      steps.push({ type: 'free', grid, walk, newly, wins, total: add(wins) });
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Raven Prism: ways from the left; winners leave, the rest fall, and every screen of a spin pays with a higher multiplier */
export class WaysCascadeEvaluator extends StandardLineEvaluator {
  constructor(def) { super({ ...def, lines: 1, lineShapes: [[0, 0, 0, 0, 0]] }); this.def = def; }
  evaluateWays(grid, bet, mult) {
    const { wild, paytable, waysDiv } = this.def, wins = [];
    for (const s of this.paying) {
      const per = []; for (const col of grid) { const rows = col.map((x, i) => x === s || x === wild.sym ? i : -1).filter(i => i >= 0); if (!rows.length) break; per.push(rows); }
      const m = paytable[s][per.length]; if (!m || !grid[0].includes(s)) continue;
      const ways = per.reduce((a, r) => a * r.length, 1); wins.push({ kind: 'ways', sym: s, count: per.length, ways, mult: m * ways, x: mult, cells: per.flatMap((rows, r) => rows.map(row => [r, row])), amount: round2(this.credit(bet / waysDiv, m * ways) * mult) });
    }
    return wins;
  }
  cascade(rng, bet, set) {
    const { ladder, cascade, scatter } = this.def, L = ladder[set], W = this.def.weights[set].map(w => Object.fromEntries(Object.entries(w).filter(([s]) => s !== scatter.sym)));
    let grid = this.draw(rng, set); const first = grid, screens = [];
    for (let n = 0; n < cascade.maxSteps; n++) {
      const mult = L[Math.min(n, L.length - 1)], wins = this.evaluateWays(grid, bet, mult); screens.push({ grid, mult, wins, total: add(wins), ...(n ? screens[n - 1].next : {}) });
      if (!wins.length) break;
      const gone = new Set(wins.flatMap(w => w.cells.map(c => c.join()))), drops = [], g2 = grid.map((col, r) => { const keep = col.filter((_, i) => !gone.has(r + ',' + i)), k = col.length - keep.length; drops.push(k); return [...Array.from({ length: k }, () => rng.pick(W[r])), ...keep]; });
      screens[n].next = { removed: [...gone].map(c => c.split(',').map(Number)), drops }; grid = g2;
    }
    screens.forEach(x => delete x.next); return { first, screens };
  }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, one = set => { const { first, screens } = this.cascade(rng, bet, set), sc = set === 'base' ? this.evaluateScatter(first, bet) : []; return { type: set === 'base' ? 'spin' : 'free', grid: first, screens, scatter: sc, total: round2(add(screens) + add(sc)) }; };
    const steps = [one('base')], on = this.scatterCells(steps[0].grid, fs.trigger.sym).length >= fs.trigger.count;
    for (let n = 0; on && n < fs.spins; n++) steps.push(one('free'));
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}
