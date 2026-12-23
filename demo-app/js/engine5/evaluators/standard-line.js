// StandardLineEvaluator: fixed paylines, left to right, wild substitution, scatter pays anywhere.
// Used by the three classic games (golden-book, blazing-fruits, regal-crown) and as the base game of crown-bell-link-40.
//
// Features switched on by the math file:
//   wild.expand            wild symbols on the listed reels grow to fill the reel (when it improves the win, or always)
//   scatter                pays a multiple of the TOTAL bet for N symbols anywhere
//   freeSpins              scatter count triggers spins; optional expanding special symbol chosen at the trigger
import { PaylineEvaluator, round2 } from './base.js';
import { LINES } from '../../v2/core.js';       // the 100 shared payline shapes for 5x3; the first N are used

export class StandardLineEvaluator extends PaylineEvaluator {
  constructor(def) {
    super(def);
    // r36.78: a game can bring its own line shapes (Vegas Golden Bells 40: 40 lines on a 5x4 board)
    const shapes = def.lineShapes || LINES;
    if (def.lines > shapes.length) throw new Error(`Only ${shapes.length} paylines exist.`);
    if (!def.lineShapes && (def.board.reels !== 5 || def.board.rows !== 3)) throw new Error('StandardLineEvaluator needs a 5x3 board or its own line shapes.');
    if (def.lineShapes && def.lineShapes.some(l => l.length !== def.board.reels || l.some(r => r < 0 || r >= def.board.rows))) throw new Error('A line shape leaves the board.');   // r36.94: 3-reel boards too
    this.lines = shapes.slice(0, def.lines);
    this.paying = Object.keys(def.paytable);
  }

  /** best pay of one line: longest run from reel 1 per paying symbol (wild substitutes), highest award wins */
  bestOnLine(syms, exclude = []) {
    const { wild } = this.def;
    let best = null;
    for (const s of this.paying) {
      if (exclude.includes(s)) continue;
      const subs = wild && s !== wild.sym && !(wild.notFor || []).includes(s);
      let n = 0, natural = 0;
      for (const x of syms) { if (x === s) { n++; natural++; } else if (subs && x === wild.sym) n++; else break; }
      if (!natural) continue;                         // a run of pure wilds is paid as the wild's own symbol
      let c = n; while (c > 0 && !this.def.paytable[s][c]) c--;
      const m = c ? this.def.paytable[s][c] : 0;
      if (m && (!best || m > best.mult)) best = { sym: s, count: c, mult: m };
    }
    return best;
  }

  evaluateLines(grid, bet, exclude = []) {
    const lineBet = bet / this.def.lines, wins = [];
    this.lines.forEach((L, li) => {
      const b = this.bestOnLine(L.map((row, r) => grid[r][row]), exclude);
      if (b) wins.push({ kind: 'line', line: li, sym: b.sym, count: b.count, mult: b.mult, cells: L.slice(0, b.count).map((row, r) => [r, row]), amount: this.credit(lineBet, b.mult) });
    });
    return wins;
  }

  scatterCells(grid, sym) { const cells = []; grid.forEach((col, r) => col.forEach((s, row) => { if (s === sym) cells.push([r, row]); })); return cells; }

  // one scatter (def.scatter) or several (def.scatters, r36.10: Burning Hot Vegas has stars and dollars), each paid on its own
  evaluateScatter(grid, bet) {
    const all = [this.def.scatter, ...(this.def.scatters || [])].filter(Boolean), out = [];
    for (const sc of all) {
      const cells = this.scatterCells(grid, sc.sym), top = Math.max(...Object.keys(sc.pays).map(Number));
      const c = Math.min(cells.length, top), m = sc.pays[c];
      if (m) out.push({ kind: 'scatter', sym: sc.sym, count: cells.length, mult: m, cells, amount: this.credit(bet, m) });
    }
    return out;
  }

  /** wild expansion: reels that hold a wild become all-wild. Returns the grid to pay (expanded only if it pays more, or always). */
  expandWilds(grid, bet) {
    const ex = this.def.wild?.expand; if (!ex) return { grid, expanded: [] };
    const reels = ex.reels.filter(r => grid[r].includes(this.def.wild.sym));
    if (!reels.length) return { grid, expanded: [] };
    const g2 = grid.map((col, r) => reels.includes(r) ? col.map(() => this.def.wild.sym) : col);
    if (ex.mode === 'always') return { grid: g2, expanded: reels };
    // r36.19 'ifWins' (Burning Hot Vegas): a Clover reel fills only when that reel is part of at least one winning line
    // (repeated until stable, since dropping one reel can break a line through another). Pays the same as 'always'.
    if (ex.mode === 'ifWins') {
      let keep = reels;
      for (let i = 0; i < 4; i++) {
        const gk = grid.map((col, r) => keep.includes(r) ? col.map(() => this.def.wild.sym) : col);
        const used = new Set(this.evaluateLines(gk, bet).flatMap(w => w.cells.map(c => c[0])));
        const next = keep.filter(r => used.has(r));
        if (next.length === keep.length) return keep.length ? { grid: gk, expanded: keep } : { grid, expanded: [] };
        keep = next;
      }
      return keep.length ? { grid: grid.map((col, r) => keep.includes(r) ? col.map(() => this.def.wild.sym) : col), expanded: keep } : { grid, expanded: [] };
    }
    // r36.81 'ifHelps' (Vegas Golden Bells 40): a reel fills only if filling it adds to the line pay, i.e. the Crown links
    // something; a filled reel that would pay the same without filling stays as it landed
    if (ex.mode === 'ifHelps') {
      const pay = keep => this.evaluateLines(grid.map((col, r) => keep.includes(r) ? col.map(() => this.def.wild.sym) : col), bet).reduce((t, w) => t + w.amount, 0);
      let keep = reels;
      for (let i = 0; i < 4; i++) { const base = pay(keep), next = keep.filter(r => pay(keep.filter(x => x !== r)) < base - 1e-9); if (next.length === keep.length) break; keep = next; }
      return keep.length ? { grid: grid.map((col, r) => keep.includes(r) ? col.map(() => this.def.wild.sym) : col), expanded: keep } : { grid, expanded: [] };
    }
    const a = this.evaluateLines(grid, bet).reduce((t, w) => t + w.amount, 0), b = this.evaluateLines(g2, bet).reduce((t, w) => t + w.amount, 0);
    return b > a ? { grid: g2, expanded: reels } : { grid, expanded: [] };
  }

  /** pay one grid: lines + scatter (+ the free-spin expanding symbol when ctx.special is set) */
  evaluate(grid, bet, ctx = {}) {
    const wins = [...this.evaluateLines(grid, bet, ctx.special ? [ctx.special] : []), ...this.evaluateScatter(ctx.scatterGrid || grid, bet)];
    if (ctx.special) wins.push(...this.evaluateSpecial(grid, bet, ctx.special));
    return { wins, total: PaylineEvaluator.sum(wins) };
  }

  /** free-spin special symbol: every reel that holds it expands; pays by number of reels, anywhere on them */
  evaluateSpecial(grid, bet, sym) {
    const pays = this.def.freeSpins.expanding.pays[sym]; if (!pays) return [];
    const reels = grid.map((col, r) => col.includes(sym) ? r : -1).filter(r => r >= 0);
    const c = Math.min(reels.length, Math.max(...Object.keys(pays).map(Number))), m = pays[c];
    if (!m) return [];
    return [{ kind: 'special', sym, count: reels.length, mult: m, reels, cells: reels.flatMap(r => grid[r].map((_, row) => [r, row])), amount: this.credit(bet, m) }];
  }

  /** one spin of the base game */
  spin(rng, bet) {
    // r36.18: with mode 'always' (Burning Hot Vegas) every Clover fills its reel; the scatters are counted as they landed,
    // so a Star or a Dollar under a growing Clover still counts
    let raw = this.draw(rng, 'base'), booster = null;
    // r36.78 Reels Booster (def.booster): now and then one of the listed reels turns into wilds before the spin is paid
    const B = this.def.booster;
    if (B && rng.next() < B.p) { const reel = B.reels[Math.floor(rng.next() * B.reels.length) % B.reels.length]; booster = { reel, before: raw[reel] }; raw = raw.map((col, r) => r === reel ? col.map(() => B.sym) : col); }
    const { grid, expanded } = this.expandWilds(raw, bet), r = this.evaluate(grid, bet, ['always', 'ifWins', 'ifHelps'].includes(this.def.wild?.expand?.mode) ? { scatterGrid: raw } : {});
    return { type: 'spin', grid, ...(expanded.length ? { expanded, rawGrid: raw } : {}), ...(booster ? { booster } : {}), wins: r.wins, total: r.total };
  }

  /** a whole round: the base spin and, when it triggers, the free spins (all decided here, on the server) */
  // opts.spinsBy (r36.7): spins by scatter count, e.g. {3:10, 4:15, 5:20}, for the trigger and for retriggers; default fs.spins
  play(rng, bet, opts = {}) {
    const def = this.def, steps = [this.spin(rng, bet)];
    const fs = def.freeSpins; let awarded = 0, initial = 0, special = null;
    const spinsFor = n => { const t = opts.spinsBy || fs.by; if (!t) return fs.spins; let c = Math.min(n, Math.max(...Object.keys(t).map(Number))); while (c > 0 && !t[c]) c--; return t[c] || fs.spins; };
    if (fs) {
      const trig = this.scatterCells(steps[0].grid, fs.trigger.sym).length;
      if (trig >= fs.trigger.count) {
        awarded = initial = spinsFor(trig); special = fs.expanding ? rng.pick(fs.expanding.weights) : null;
        let left = initial, guard = 0;
        while (left > 0 && guard++ < 200) {
          left--;
          const grid = this.draw(rng, 'free'), r = this.evaluate(grid, bet, { special });
          const nsc = fs.retrigger ? this.scatterCells(grid, fs.trigger.sym).length : 0, again = nsc >= fs.trigger.count, add = again ? spinsFor(nsc) : 0;
          if (again) { left += add; awarded += add; }
          steps.push({ type: 'free', grid, wins: r.wins, total: r.total, special, ...(again ? { retrigger: add } : {}) });
        }
      }
    }
    const total = round2(steps.reduce((a, s) => a + s.total, 0));
    return { game: def.id, v: def.version, bet, steps, total, freeSpins: { awarded, initial, special }, done: true };
  }
}
