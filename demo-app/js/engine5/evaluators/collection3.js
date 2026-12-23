// r36.90: the rules of pack 3 of the collection. The whole round is decided at once (on the server); steps are 'spin' first,
// then 'free', as in StandardLineEvaluator. `grid` is what lands, `view` is what it turns into before it is paid.
import { round2 } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });
const starts = (ev, grid) => { const t = ev.def.freeSpins.trigger; return ev.scatterCells(grid, t.sym).length >= t.count; };

/** Vegas Clover Forge: in the free spins every Gold Nail forges the lowest symbol still in the game into the top one, for all spins left */
export class SymbolForgeEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, { sym, to, order } = fs.forge, steps = [this.spin(rng, bet)], on = starts(this, steps[0].grid); let forged = [];
    for (let n = 0; on && n < fs.spins; n++) {
      const was = forged, turn = (g, list, nails) => g.map(col => col.map(x => list.includes(x) || (nails && x === sym) ? to : x));
      const grid = turn(this.draw(rng, 'free'), was, false), nails = this.scatterCells(grid, sym), newly = order.slice(was.length, was.length + nails.length); forged = [...was, ...newly];
      const view = turn(grid, forged, true), wins = this.evaluateLines(view, bet);
      steps.push({ type: 'free', grid, view, nails, newly, forged, wins, total: add(wins) });
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Oath of Steel: all Ruby Shields on the screen turn into the same symbol; in the free spins they stay in their places */
export class MysteryShieldEvaluator extends StandardLineEvaluator {
  reveal(rng, grid, bet) {
    const { sym, weights } = this.def.mystery, cells = this.scatterCells(grid, sym), to = cells.length ? rng.pick(weights) : null, view = cells.length ? grid.map(col => col.map(x => x === sym ? to : x)) : grid;
    return { cells, to, view, wins: this.evaluateLines(view, bet) };
  }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, first = this.draw(rng, 'base'), a = this.reveal(rng, first, bet), w0 = [...a.wins, ...this.evaluateScatter(first, bet)];
    const steps = [{ type: 'spin', grid: first, view: a.view, cells: a.cells, to: a.to, wins: w0, total: add(w0) }], on = starts(this, first); let held = [];
    for (let n = 0; on && n < fs.spins; n++) {
      const was = held, grid = this.draw(rng, 'free').map((col, r) => col.map((x, y) => was.some(c => c[0] === r && c[1] === y) ? def.mystery.sym : x)), q = this.reveal(rng, grid, bet); held = q.cells;
      steps.push({ type: 'free', grid, view: q.view, held: was, cells: q.cells, to: q.to, wins: q.wins, total: add(q.wins) });
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Dune Clock: lines pay from both sides; in the free spins a spin without a win is turned back and spun again */
export class RewindEvaluator extends StandardLineEvaluator {
  evaluateLines(grid, bet) {
    const n = grid.length, back = super.evaluateLines([...grid].reverse(), bet).filter(w => w.count < n);   // five in a row pays once
    // line shapes are read by position, so the mirrored board needs the mirrored shape: this.lines holds only symmetric pairs (checked in the constructor)
    return [...super.evaluateLines(grid, bet), ...back.map(w => ({ ...w, line: this.mirror[w.line], rtl: true, cells: w.cells.map(([r, y]) => [n - 1 - r, y]) }))];
  }
  constructor(def) { super(def); this.mirror = this.lines.map(l => this.lines.findIndex(m => String(m) === String([...l].reverse()))); if (this.mirror.includes(-1)) throw new Error('A line has no mirror image.'); }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, steps = [this.spin(rng, bet)], on = starts(this, steps[0].grid);
    for (let n = 0; on && n < fs.spins; n++) for (let t = 0; ; t++) {
      const grid = this.draw(rng, 'free'), wins = this.evaluateLines(grid, bet), back = !wins.length && t < fs.rewind.max;
      steps.push({ type: 'free', n: n + 1, turn: t, grid, wins, total: add(wins), ...(back ? { back } : {}) }); if (!back) break;
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}

/** Vegas Ember Codex: in the free spins reels 2, 3 and 4 turn together and stop on one giant symbol */
export class GiantSymbolEvaluator extends StandardLineEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, { reels, weights } = fs.giant, steps = [this.spin(rng, bet)], on = starts(this, steps[0].grid);
    for (let n = 0; on && n < fs.spins; n++) {
      const sym = rng.pick(weights), grid = this.draw(rng, 'free').map((col, r) => reels.includes(r) ? col.map(() => sym) : col), wins = this.evaluateLines(grid, bet);
      steps.push({ type: 'free', grid, giant: { reel: reels[0], size: reels.length, sym }, wins, total: add(wins) });
    }
    return out(def, bet, steps, on ? fs.spins : 0);
  }
}
