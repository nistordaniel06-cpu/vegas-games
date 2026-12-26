// r36.98 PayAnywhereEvaluator (Vegas Bonanza, Vegas Olimp Gates): 6x5, 8 or more equal symbols anywhere, tumbles, multiplier orbs.
//  - def.weights holds one set of reels per way to play; def.bets (Special Bets) and def.buys (Buy Feature) name the set and the price
//  - orbs stay on the board while it tumbles; when the spin ends they are added together and multiply its win (no win: nothing)
//  - freeSpins.persist: in the free spins every winning spin adds its orbs to a running total, and that total multiplies the win
//    of a spin that brought new orbs; a winning spin without orbs is paid as it is
//  - def.maxWin: the round stops when it has paid that many times the stake
import { round2 } from './base.js';
import { ClusterScatterEvaluator } from './cluster-scatter.js';

export class PayAnywhereEvaluator extends ClusterScatterEvaluator {
  weightsFor(set) { return this.def.weights[set] || this.def.weights.base; }
  orb(rng, set) { const v = this.def.bomb.values; return Number(rng.pick(v[set] || v.all)); }
  spin(rng, bet, set, run = null) {
    const O = this.def.bomb.sym, rows = this.def.board.rows, refill = this.refillWeights(set), cell = s => ({ s, v: s === O ? this.orb(rng, set) : 0 });
    let board = this.draw(rng, set).map(col => col.map(cell)), raw = 0; const steps = [];
    const view = b => ({ grid: b.map(c => c.map(x => x.s)), bombs: b.flatMap((c, r) => c.map((x, y) => x.s === O ? { cell: [r, y], value: x.v } : null).filter(Boolean)) });
    const scatter = this.evaluateScatter(view(board).grid, bet);
    // r37.10 Vegas Last Midnight: when the 4th fall has landed and is paid, the clock strikes and every cheap symbol leaves too (once per spin)
    const M = this.def.midnight; let struck = false;
    for (let t = 0; t <= this.maxTumbles; t++) {
      const v = view(board), r = this.evaluate(v.grid, bet), low = M && !struck && t === M.fall ? v.grid.flatMap((c, i) => c.flatMap((s, y) => M.syms.includes(s) ? [i + ',' + y] : [])) : [];
      if (!r.wins.length && !low.length) { steps.push({ type: t ? 'end' : 'spin', ...v, wins: [], total: 0 }); break; }
      raw = round2(raw + r.total); const gone = new Set([...r.wins.flatMap(w => w.cells.map(c => c.join())), ...low]); if (low.length) struck = true;
      steps.push({ type: t ? 'tumble' : 'spin', ...v, wins: r.wins, total: r.total, removed: [...gone].map(k => k.split(',').map(Number)), ...(low.length ? { midnight: true } : {}) });
      board = board.map((col, i) => { const keep = col.filter((_, y) => !gone.has(i + ',' + y)); return [...Array.from({ length: rows - keep.length }, () => cell(rng.pick(refill))), ...keep]; });
    }
    const orbs = steps[steps.length - 1].bombs.reduce((a, b) => a + b.value, 0); let multiplier = 1, before = null;
    if (raw > 0 && orbs > 0) { if (run) { before = run.m; run.m += orbs; multiplier = run.m; } else multiplier = orbs; }
    return { steps, raw, orbs, multiplier, ...(run ? { before, runAfter: run.m } : {}), scatter, total: round2(raw * multiplier + scatter.amount) };
  }
  /** opts.buy = index in def.buys (from 0), opts.bet = index in def.bets */
  play(rng, bet, opts = {}) {
    const def = this.def, fs = def.freeSpins, cap = round2(bet * def.maxWin), spins = [], buy = opts.buy != null ? def.buys[opts.buy] : null, way = def.bets?.[opts.bet || 0] || { cost: 1, set: 'base' };
    let awarded = 0, total = 0, set = fs.set || 'free';
    const add = (mode, q, more = {}) => { const room = round2(cap - total), capped = q.total >= room; total = round2(total + Math.min(q.total, room)); spins.push({ mode, ...q, ...more, ...(capped ? { capped: true, paid: room } : {}) }); return capped; };
    let full = false;
    if (buy) { awarded = buy.spins; set = buy.set; }
    else { const q = this.spin(rng, bet, way.set); full = add('base', q); if (!full && q.scatter.count >= fs.trigger.count) awarded = fs.spins; }
    const initial = awarded, run = fs.persist ? { m: 0 } : null; let left = awarded;
    while (left > 0 && !full && spins.length < 400) {
      left--; const q = this.spin(rng, bet, set, run), re = q.scatter.count >= fs.retrigger.count && awarded + fs.retrigger.spins <= (fs.max || 999);
      full = add('free', q, re ? { retrigger: fs.retrigger.spins } : {}); if (re) { left += fs.retrigger.spins; awarded += fs.retrigger.spins; }
    }
    return { game: def.id, v: def.version, bet, cost: round2(bet * (buy ? buy.cost : way.cost)), bought: !!buy, spins, steps: [], total, maxed: full, freeSpins: { awarded, initial }, done: true };
  }
}
