// r37.06, pack M: two tables that share their wilds, a ring that turns after a win, a Caramel that leaves a trail of wilds, a board of hexagons.
import { round2 } from './base.js';
import { ClassicEvaluator } from './classics.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0)), key = c => c.join(), cell = k => k.split(',').map(Number);
const at = (rng, n) => Math.floor(rng.next() * n) % n;
const out = (def, bet, steps, awarded = 0, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });
/** the highest win of a round: what goes over it is taken from the last wins of this list; true when the round has to stop */
const capWins = (wins, room) => { let over = round2(add(wins) - room); if (over < 0) return false; for (let i = wins.length - 1; i >= 0 && over > 0; i--) { const c = Math.min(over, wins[i].amount); wins[i].amount = round2(wins[i].amount - c); over = round2(over - c); } return true; };

/** Vegas Twin Tables 10: rows 1-3 are the upper table, rows 4-6 the lower one; a wild on one table is also on the same place of the other */
export class TwinTablesEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const W = this.def.wild.sym, S = this.def.scatter?.sym, grid = this.draw(rng), view = grid.map(c => c.map((s, y) => s !== S && c[(y + 3) % 6] === W ? W : s)), wins = [...this.evaluateLines(view, bet), ...this.evaluateScatter(grid, bet)];
    return out(this.def, bet, [{ type: 'spin', grid, view, wins, total: add(wins) }]);
  }
}

/** the eight outer places of a 3x3 board, clockwise from the top left */
export const RING = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
/** Vegas Ring of Sevens 5: after a win the outer places turn one place clockwise and the screen is paid again, for as long as it wins */
export class RingEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    let grid = this.draw(rng); const steps = [];
    for (let n = 0; n <= this.def.ring.max; n++) {
      const wins = this.evaluateLines(grid, bet); steps.push({ type: n ? 'ring' : 'spin', grid, wins, total: add(wins) }); if (!wins.length) break;
      const g = grid.map(c => [...c]); RING.forEach(([r, y], i) => { const [a, b] = RING[(i + 1) % 8]; g[a][b] = grid[r][y]; }); grid = g;
    }
    return out(this.def, bet, steps, 0, { turns: steps.length - 1 });
  }
}

/** groups of equal symbols that touch; wilds join every group they touch; the winners leave and the rest falls */
export class GroupEvaluator extends ClassicEvaluator {
  constructor(def) { super({ ...def, lines: 0, lineShapes: [] }); this.wilds = def.wilds || [def.wild.sym]; }
  near(r, y) { return [[r + 1, y], [r - 1, y], [r, y + 1], [r, y - 1]]; }
  tierOf(s, n) { let k = 0; for (const t of Object.keys(this.def.paytable[s])) if (+t <= n) k = Math.max(k, +t); return k; }
  weightsOf(set, scatter = true) { const w = this.def.weights[set] || this.def.weights.base, S = this.def.scatter.sym; return this.lens.map(() => scatter ? w : Object.fromEntries(Object.entries(w).filter(([s]) => s !== S))); }
  get lens() { return this.def.columns || Array(this.def.board.reels).fill(this.def.board.rows); }
  deal(rng, set) { const W = this.weightsOf(set); return this.lens.map((n, r) => Array.from({ length: n }, () => rng.pick(W[r]))); }
  groups(grid, bet) {
    const wins = [];
    for (const s of Object.keys(this.def.paytable)) {
      const seen = new Set();
      grid.forEach((col, r) => col.forEach((q, y) => {
        if (q !== s || seen.has(r + ',' + y)) return; const mine = new Set([r + ',' + y]), todo = [[r, y]];
        while (todo.length) { const [a, b] = todo.pop(); for (const [c, d] of this.near(a, b)) { const k = c + ',' + d, x = grid[c]?.[d]; if (x == null || mine.has(k) || (x !== s && !this.wilds.includes(x))) continue; mine.add(k); todo.push([c, d]); } }
        mine.forEach(k => seen.add(k)); const t = this.tierOf(s, mine.size); if (!t) return;
        const cells = [...mine].map(cell).sort((p, q) => p[0] - q[0] || p[1] - q[1]), x = this.multOf(cells.map(([a, b]) => grid[a][b])), mult = this.def.paytable[s][t];
        wins.push({ kind: 'cluster', sym: s, count: cells.length, tier: t, mult, ...(x > 1 ? { x } : {}), cells, amount: this.credit(bet, mult * x) });
      }));
    }
    return wins;
  }
  multOf() { return 1; }
  start(rng, set) { return { grid: this.deal(rng, set) }; }
  after(rng, grid) { return { grid }; }
  stays() { return false; }
  cascade(rng, bet, set) {
    const W = this.weightsOf(set, false), screens = []; let s = this.start(rng, set), next = {}; const first = s.grid;
    for (let n = 0; n < this.def.cascade.maxSteps; n++) {
      const view = s.view || s.grid, wins = this.groups(view, bet); screens.push({ grid: s.grid, ...(s.view ? { view: s.view, walk: s.walk } : {}), wins, total: add(wins), ...next }); if (!wins.length) break;
      const gone = new Set(wins.flatMap(w => w.cells.filter(([r, y]) => !this.stays(view[r][y])).map(key))), drops = [];
      const grid = view.map((col, r) => { const keep = col.filter((_, y) => !gone.has(r + ',' + y)); drops[r] = col.length - keep.length; return [...Array.from({ length: drops[r] }, () => rng.pick(W[r])), ...keep]; });
      next = { removed: [...gone].map(cell), drops }; s = this.after(rng, grid);
    }
    return { first, screens };
  }
  play(rng, bet, opts = {}) {
    const def = this.def, fs = def.freeSpins, cap = round2(bet * def.maxWin), buy = opts.buy != null ? def.buys[opts.buy] : null, steps = []; let total = 0, stop = false, on = !!buy;
    const push = (type, q, sc) => { for (const s of q.screens) { stop = capWins(s.wins, round2(cap - total)); s.total = add(s.wins); total = round2(total + s.total); if (stop) { q.screens.length = q.screens.indexOf(s) + 1; break; } } total = round2(total + add(sc)); steps.push({ type, grid: q.first, screens: q.screens, scatter: sc, total: round2(add(q.screens) + add(sc)) }); };
    if (!buy) { const q = this.cascade(rng, bet, 'base'); on = !!this.starts(q.first); push('spin', q, this.evaluateScatter(q.first, bet)); }
    for (let n = 0; on && n < fs.spins && !stop; n++) push('free', this.cascade(rng, bet, 'free'), []);
    return out(def, bet, steps, on ? fs.spins : 0, { cost: round2(bet * (buy ? buy.cost : 1)), bought: !!buy });
  }
}

/** Vegas Sugar Trail: the Caramel is wild and never leaves; after every fall it walks one place and leaves a wild where it stood */
export class SugarTrailEvaluator extends GroupEvaluator {
  stays(s) { return s === this.def.walker.sym; }
  start(rng, set) {
    const grid = this.deal(rng, set), free = grid.flatMap((c, r) => c.flatMap((s, y) => s === this.def.scatter.sym ? [] : [[r, y]]));
    for (let n = 0; n < this.def.walker[set]; n++) { const [[r, y]] = free.splice(at(rng, free.length), 1); grid[r][y] = this.def.walker.sym; } return { grid };
  }
  after(rng, grid) {
    const C = this.def.walker.sym, S = this.def.scatter.sym, view = grid.map(c => [...c]), walk = [];
    for (const [r, y] of grid.flatMap((c, r) => c.flatMap((s, y) => s === C ? [[r, y]] : []))) {
      const to = this.near(r, y).filter(([a, b]) => view[a]?.[b] != null && view[a][b] !== C && view[a][b] !== S); if (!to.length) continue;
      const [a, b] = to[at(rng, to.length)]; view[a][b] = C; view[r][y] = this.def.walker.trail; walk.push([[r, y], [a, b]]);
    }
    return { grid, view, walk };
  }
}

/** Vegas Honey Hive: 37 hexagons, every place touches up to six others; each Honey in a group doubles it */
export class HoneyHiveEvaluator extends GroupEvaluator {
  near(r, y) { const L = this.lens, side = c => c < 0 || c >= L.length ? [] : L[c] > L[r] ? [[c, y], [c, y + 1]] : [[c, y - 1], [c, y]]; return [[r, y - 1], [r, y + 1], ...side(r - 1), ...side(r + 1)]; }
  multOf(syms) { return Math.min(this.def.honey.max, 2 ** syms.filter(s => s === this.def.wild.sym).length); }
}
