// r37.02, pack F: two classic slots and two slots with free spins that build up. Everything is decided on the server.
import { round2 } from './base.js';
import { ClassicEvaluator, StarReturnEvaluator } from './classics.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0)), key = c => c.join();
const out = (def, bet, steps, awarded = 0, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });
/** the highest win of a round: what goes over it is taken from the last wins of this list; true when the round has to stop */
const capWins = (wins, room) => { let over = round2(add(wins) - room); if (over < 0) return false; for (let i = wins.length - 1; i >= 0 && over > 0; i--) { const c = Math.min(over, wins[i].amount); wins[i].amount = round2(wins[i].amount - c); over = round2(over - c); } return true; };

/** Vegas Two Way Stars 20: lines pay from both sides; a Star that links a win fills its reel; every free spin has one whole reel of Stars */
export class TwoWayEvaluator extends StarReturnEvaluator {
  play(rng, bet) {
    const fs = this.def.freeSpins, grid = this.draw(rng), newly = this.linking(grid, [], bet), wins = [...this.both(this.fill(grid, newly), bet), ...this.evaluateScatter(grid, bet)], steps = [{ type: 'spin', grid, newly, wins, total: add(wins) }];
    const first = this.starts(grid) ? fs.spins : 0; let awarded = first;
    for (let n = 1; n <= awarded; n++) {
      const g = this.draw(rng, 'free'), star = [1, 2, 3][Math.floor(rng.next() * 3) % 3], more = this.linking(g, [star], bet), on = [star, ...more].sort(), w = [...this.both(this.fill(g, on), bet), ...this.evaluateScatter(g, bet)];
      const extra = this.starts(g) && awarded + fs.spins <= fs.max ? fs.spins : 0; awarded += extra;
      steps.push({ type: 'free', grid: g, newly: on, chilli: 0, wins: w, total: add(w), ...(extra ? { retrigger: extra } : {}) });
    }
    return { ...out(this.def, bet, steps, awarded), freeSpins: { awarded, initial: first, special: null } };
  }
}

/** Vegas Lucky Hold 10: winning symbols are locked and the other places spin again, free, for as long as the win grows. The last screen is paid */
export class LuckyHoldEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    let grid = this.draw(rng), wins = this.evaluateLines(grid, bet); const sc = this.evaluateScatter(grid, bet), steps = [{ type: 'spin', grid, wins: sc, total: add(sc) }];
    for (let n = 0; wins.length && n < 15; n++) {
      const hold = Object.fromEntries(wins.flatMap(w => w.cells.map(([r, y]) => [r + ',' + y, grid[r][y]]))); if (Object.keys(hold).length === 15) break;
      const next = this.draw(rng, 'respin').map((col, r) => col.map((s, y) => hold[r + ',' + y] || s)), more = this.evaluateLines(next, bet), grew = add(more) > add(wins) + 1e-9;
      steps[steps.length - 1].soFar = add(wins); steps.push({ type: 'respin', grid: next, hold, wins: [], total: 0 }); grid = next; wins = more; if (!grew) break;
    }
    const last = steps[steps.length - 1]; last.wins = [...wins, ...last.wins]; last.total = add(last.wins);
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

/** Vegas Alley Cats 20: the Cat House is wild with x2 or x3; in the free spins it stays where it landed until the last one */
export class StickyMultEvaluator extends ClassicEvaluator {
  mults(rng, grid, held = {}) { const W = this.def.wild, m = {}; grid.forEach((c, r) => c.forEach((s, y) => { const k = r + ',' + y; if (s === W.sym) m[k] = held[k] || Number(rng.pick(W.mults)); })); return m; }
  linesX(grid, bet, m) { const line = bet / this.def.lines; return this.evaluateLines(grid, bet).map(w => { const x = w.cells.reduce((t, c) => t + (m[key(c)] || 0), 0); return x ? { ...w, x, amount: this.credit(line, w.mult * x) } : w; }); }
  play(rng, bet) {
    const { freeSpins: fs, maxWin, wild } = this.def, cap = round2(bet * maxWin), grid = this.draw(rng), m = this.mults(rng, grid), wins = [...this.linesX(grid, bet, m), ...this.evaluateScatter(grid, bet)], on = !!this.starts(grid); let total = add(wins), held = {};
    const steps = [{ type: 'spin', grid, mults: m, wins, total }];
    for (let n = 0; on && n < fs.spins; n++) {
      const was = held, g = this.draw(rng, 'free').map((c, r) => c.map((s, y) => was[r + ',' + y] ? wild.sym : s)); held = this.mults(rng, g, was);
      const w = this.linesX(g, bet, held), stop = capWins(w, round2(cap - total)); total = round2(total + add(w)); steps.push({ type: 'free', grid: g, held: was, mults: held, wins: w, total: add(w) }); if (stop) break;
    }
    return out(this.def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Gem Quake: 7x7, 5 or more equal gems that touch win, the rest fall. A place that wins is marked; from its second win on it carries
 *  a multiplier: x2, x4 ... x128. The multipliers of the places in a cluster are added. In the free spins the marks stay from spin to spin */
export class GemQuakeEvaluator extends ClassicEvaluator {
  constructor(def) { super({ ...def, lines: 0, lineShapes: [] }); }   // no lines on this board
  tierOf(s, n) { let k = 0; for (const t of Object.keys(this.def.paytable[s])) if (+t <= n) k = Math.max(k, +t); return k; }
  clusters(grid, bet, spots) {
    const R = grid.length, Y = grid[0].length, seen = new Set(), wins = [];
    for (let r = 0; r < R; r++) for (let y = 0; y < Y; y++) {
      const s = grid[r][y]; if (!this.def.paytable[s] || seen.has(r + ',' + y)) continue; const cells = [], q = [[r, y]]; seen.add(r + ',' + y);
      while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (grid[c]?.[d] === s && !seen.has(c + ',' + d)) { seen.add(c + ',' + d); q.push([c, d]); } }
      const t = this.tierOf(s, cells.length); if (!t) continue; const x = cells.reduce((a, c) => a + (spots[key(c)] > 1 ? spots[key(c)] : 0), 0) || 1, mult = this.def.paytable[s][t];
      wins.push({ kind: 'cluster', sym: s, count: cells.length, tier: t, mult, x, cells, amount: this.credit(bet, mult * x) });
    }
    return wins;
  }
  quake(rng, bet, set, spots) {
    const { scatter, spot, cascade } = this.def, W = this.weightsFor(set).map(w => Object.fromEntries(Object.entries(w).filter(([s]) => s !== scatter.sym))), screens = []; let grid = this.draw(rng, set), next = {}; const first = grid;
    for (let n = 0; n < cascade.maxSteps; n++) {
      const wins = this.clusters(grid, bet, spots); screens.push({ grid, wins, total: add(wins), spots: { ...spots }, ...next }); if (!wins.length) break;
      const gone = new Set(wins.flatMap(w => w.cells.map(key))), drops = []; gone.forEach(k => { spots[k] = !spots[k] ? 1 : Math.min(spot.max, spots[k] * 2); });
      grid = grid.map((col, r) => { const keep = col.filter((_, y) => !gone.has(r + ',' + y)); drops[r] = col.length - keep.length; return [...Array.from({ length: drops[r] }, () => rng.pick(W[r])), ...keep]; });
      next = { removed: [...gone].map(k => k.split(',').map(Number)), drops };
    }
    return { first, screens };
  }
  weightsFor(set) { const w = this.def.weights[set] || this.def.weights.base; return Array.isArray(w) ? w : Array(this.def.board.reels).fill(w); }
  play(rng, bet, opts = {}) {
    const def = this.def, fs = def.freeSpins, cap = round2(bet * def.maxWin), buy = opts.buy != null ? def.buys[opts.buy] : null, steps = []; let total = 0, stop = false, on = !!buy;
    const push = (type, q, sc) => { for (const s of q.screens) { stop = capWins(s.wins, round2(cap - total)); s.total = add(s.wins); total = round2(total + s.total); if (stop) { q.screens.length = q.screens.indexOf(s) + 1; break; } } total = round2(total + add(sc)); steps.push({ type, grid: q.first, screens: q.screens, scatter: sc, total: round2(add(q.screens) + add(sc)) }); };
    if (!buy) { const q = this.quake(rng, bet, 'base', {}); on = !!this.starts(q.first); push('spin', q, this.evaluateScatter(q.first, bet)); }
    const spots = {}; for (let n = 0; on && n < fs.spins && !stop; n++) push('free', this.quake(rng, bet, 'free', spots), []);
    return out(def, bet, steps, on ? fs.spins : 0, { cost: round2(bet * (buy ? buy.cost : 1)), bought: !!buy });
  }
}
