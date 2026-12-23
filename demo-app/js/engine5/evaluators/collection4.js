// r36.91: the rules of pack 4 of the collection. The whole round is decided at once (on the server); steps are 'spin' first, then 'free'.
import { round2, PaylineEvaluator, spinsFor } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
import { WaysCascadeEvaluator } from './collection.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, done: true });
const starts = (ev, grid) => { const t = ev.def.freeSpins.trigger; return ev.scatterCells(grid, t.sym).length >= t.count; };

/** r36.95: how many free spins this screen starts (0 = none) */
const spinsOf = (ev, grid) => { const fs = ev.def.freeSpins, n = ev.scatterCells(grid, fs.trigger.sym).length; return n >= fs.trigger.count ? spinsFor(fs, n) : 0; };

/** Vegas Solar Roar: in the free spins every Lion (wild) carries a multiplier; those on one winning line are added together */
export class WildMultiplierEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, W = def.wild.sym, steps = [this.spin(rng, bet)], spins = spinsOf(this, steps[0].grid), line = bet / def.lines;
    for (let n = 0; n < spins; n++) {
      const grid = this.draw(rng, 'free'), mults = {}; this.scatterCells(grid, W).forEach(c => { mults[c.join()] = +rng.pick(fs.wildMult.weights); });
      const wins = this.evaluateLines(grid, bet).map(w => { const x = w.cells.reduce((t, c) => t + (mults[c.join()] || 0), 0) || 1; return x > 1 ? { ...w, x, amount: this.credit(line, w.mult * x) } : w; });
      steps.push({ type: 'free', grid, mults, wins, total: add(wins) });
    }
    return out(def, bet, steps, spins);
  }
}

/** Vegas Royal Gambit: in the free spins Pawns are wild and climb one row on every spin; on the top row a Pawn becomes a King, fills its reel for that spin and leaves */
export class PawnPromotionEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, P = fs.pawn.sym, W = def.wild.sym, steps = [this.spin(rng, bet)], on = starts(this, steps[0].grid); let held = [];
    for (let n = 0; on && n < fs.spins; n++) {
      const was = held, grid = this.draw(rng, 'free').map((col, r) => col.map((x, y) => was.some(c => c[0] === r && c[1] === y) ? P : x));
      const crowned = grid.map((col, r) => col[0] === P ? r : -1).filter(r => r >= 0), pay = grid.map((col, r) => crowned.includes(r) ? col.map(() => W) : col.map(x => x === P ? W : x)), wins = this.evaluateLines(pay, bet);
      const pawns = this.scatterCells(grid, P).filter(c => !crowned.includes(c[0])); held = pawns.map(([r, y]) => [r, y - 1]);
      steps.push({ type: 'free', grid, held: was, crowned, pawns: pawns.length, wins, total: add(wins) });
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Sapphire Noon: 243 ways; in the free spins 2 to 5 neighbouring reels stop on the same symbols */
export class TwinReelsEvaluator extends WaysCascadeEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, first = this.draw(rng, 'base'), pay = (grid, sc) => { const wins = [...this.evaluateWays(grid, bet, 1), ...(sc ? this.evaluateScatter(grid, bet) : [])]; return { wins, total: add(wins) }; };
    const steps = [{ type: 'spin', grid: first, ...pay(first, true) }], spins = spinsOf(this, first), R = def.board.reels;
    for (let n = 0; n < spins; n++) {
      const g = this.draw(rng, 'free'), size = +rng.pick(fs.twin.weights), from = Math.floor(rng.next() * (R - size + 1)) % (R - size + 1);
      const same = Array.from({ length: def.board.rows }, () => rng.pick(fs.twin.symbols)), grid = g.map((col, r) => r >= from && r < from + size ? [...same] : col);
      steps.push({ type: 'free', grid, twin: { reel: from, size }, ...pay(grid, false) });
    }
    return out(def, bet, steps, spins);
  }
}

/** Vegas Lunar Pearl: 5 or more touching symbols win and leave, the rest fall; in the free spins every winning screen raises the tide multiplier, which never falls */
export class ClusterTideEvaluator extends PaylineEvaluator {
  scatterCells(grid, sym) { return grid.flatMap((col, r) => col.flatMap((s, y) => s === sym ? [[r, y]] : [])); }
  tierOf(s, n) { let k = 0; for (const t of Object.keys(this.def.paytable[s])) if (+t <= n) k = Math.max(k, +t); return k; }
  clusters(grid, bet, x) {
    const { wild, paytable } = this.def, wins = [], R = grid.length, Y = grid[0].length;
    for (const s of Object.keys(paytable)) {
      const seen = new Set();
      for (let r = 0; r < R; r++) for (let y = 0; y < Y; y++) {
        if (grid[r][y] !== s || seen.has(r + ',' + y)) continue;      // a cluster starts from a real symbol; wilds join any cluster they touch
        const cells = [], q = [[r, y]], mine = new Set([r + ',' + y]);
        while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) { const k = c + ',' + d; if (c < 0 || d < 0 || c >= R || d >= Y || mine.has(k) || (grid[c][d] !== s && grid[c][d] !== wild.sym)) continue; mine.add(k); q.push([c, d]); } }
        mine.forEach(k => seen.add(k)); const t = this.tierOf(s, cells.length); if (t) wins.push({ kind: 'cluster', sym: s, count: cells.length, tier: t, mult: paytable[s][t], x, cells: cells.sort((p, q) => p[0] - q[0] || p[1] - q[1]), amount: this.credit(bet, paytable[s][t] * x) });
      }
    }
    return wins;
  }
  cascade(rng, bet, set, tide) {
    const { cascade, scatter, freeSpins } = this.def, W = this.weightsFor(set).map(w => Object.fromEntries(Object.entries(w).filter(([s]) => s !== scatter.sym))), screens = []; let grid = this.draw(rng, set), x = tide, next = {}; const first = grid;
    for (let n = 0; n < cascade.maxSteps; n++) {
      const wins = this.clusters(grid, bet, x); screens.push({ grid, mult: x, wins, total: add(wins), ...next }); if (!wins.length) break;
      if (set === 'free') x = Math.min(freeSpins.tide.max, x + 1);
      const gone = new Set(wins.flatMap(w => w.cells.map(c => c.join()))), drops = []; grid = grid.map((col, r) => { const keep = col.filter((_, i) => !gone.has(r + ',' + i)), k = col.length - keep.length; drops.push(k); return [...Array.from({ length: k }, () => rng.pick(W[r])), ...keep]; });
      next = { removed: [...gone].map(c => c.split(',').map(Number)), drops };
    }
    return { first, screens, tide: x };
  }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, a = this.cascade(rng, bet, 'base', 1), cells = this.scatterCells(a.first, fs.trigger.sym), top = Math.max(...Object.keys(def.scatter.pays).map(Number)), m = def.scatter.pays[Math.min(top, cells.length)], sc = m ? [{ kind: 'scatter', sym: def.scatter.sym, count: cells.length, mult: m, cells, amount: this.credit(bet, m) }] : [];
    const steps = [{ type: 'spin', grid: a.first, screens: a.screens, scatter: sc, total: round2(add(a.screens) + add(sc)) }], on = cells.length >= fs.trigger.count; let tide = 1;
    for (let n = 0; on && n < fs.spins; n++) { const f = this.cascade(rng, bet, 'free', tide); tide = f.tide; steps.push({ type: 'free', grid: f.first, screens: f.screens, scatter: [], total: add(f.screens) }); }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}
