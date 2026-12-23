// r36.94: eight classic slots. One small rule each, decided completely on the server. Steps: 'spin' first, then 'free'
// (free spins), 'respin' or 'prize' (a wheel or two dice). Own rules text, paytables and line shapes.
import { round2, spinsFor } from './base.js';
import { StandardLineEvaluator } from './standard-line.js';
const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0));
const out = (def, bet, steps, awarded = 0, extra = {}) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + x.total, 0)), freeSpins: { awarded, initial: awarded, special: null }, ...extra, done: true });

export class ClassicEvaluator extends StandardLineEvaluator {
  /** reels where one symbol fills the whole reel: def.stack = { p: chance per reel, sym | weights, one: the same symbol for the whole screen } */
  drawStacks(rng, set = 'base') {
    const S = this.def.stack, grid = this.draw(rng, set); if (!S) return { grid };
    const one = S.sym || (S.one ? rng.pick(S.weights) : null), full = [];
    const g = grid.map((col, r) => { if (!(rng.next() < S.p[r])) return col; full.push(r); const s = one || rng.pick(S.weights); return col.map(() => s); });
    return { grid: g, stack: one, full };
  }
  starts(grid) { const t = this.def.trigger || this.def.freeSpins?.trigger; const cells = t ? this.scatterCells(grid, t.sym) : []; return cells.length >= (t?.count ?? 99) ? cells : null; }
}

/** Vegas Ruby Trio 5: 3×3; a screen full of one symbol pays every line twice */
export class FullScreenEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const { grid } = this.drawStacks(rng), full = grid.every(c => c.every(s => s === grid[0][0])), line = bet / this.def.lines;
    const wins = this.evaluateLines(grid, bet).map(w => full ? { ...w, x: this.def.fullMult, amount: this.credit(line, w.mult * this.def.fullMult) } : w);
    return out(this.def, bet, [{ type: 'spin', grid, ...(full ? { full: this.def.fullMult } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Stacked Sevens 40 (wild Sevens in whole reels) and Vegas Royal Stacks 100 (a new symbol fills reels on every spin) */
export class StackedReelsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const { grid, stack, full } = this.drawStacks(rng), wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)];
    return out(this.def, bet, [{ type: 'spin', grid, ...(full.length ? { stack, stacked: full } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Star Return 10: lines pay from both sides; a Star that links a win fills its reel, stays and gives a respin, up to 3 */
export class StarReturnEvaluator extends ClassicEvaluator {
  both(grid, bet) {
    const L = this.evaluateLines(grid, bet), R = this.def.board.reels, flip = [...grid].reverse();
    const back = this.evaluateLines(flip, bet).filter(w => w.count < R).map(w => ({ ...w, back: true, cells: w.cells.map(([r, y]) => [R - 1 - r, y]) }));
    return [...L, ...back];
  }
  fill(grid, reels) { return grid.map((col, r) => reels.includes(r) ? col.map(() => this.def.wild.sym) : col); }
  /** the reels with a Star that adds to the pay when it is filled (the others stay as they landed) */
  linking(grid, held, bet) {
    const pay = k => add(this.both(this.fill(grid, [...held, ...k]), bet)); let keep = grid.map((c, r) => !held.includes(r) && c.includes(this.def.wild.sym) ? r : -1).filter(r => r >= 0);
    for (let i = 0; i < 4 && keep.length; i++) { const base = pay(keep), next = keep.filter(r => pay(keep.filter(x => x !== r)) < base - 1e-9); if (next.length === keep.length) break; keep = next; }
    return keep;
  }
  play(rng, bet) {
    const steps = []; let held = [];
    for (let n = 0; n <= this.def.respin.max; n++) {
      const was = held, grid = this.fill(this.draw(rng), was), newly = this.linking(grid, was, bet); held = [...was, ...newly].sort();
      const wins = this.both(this.fill(grid, held), bet); steps.push({ type: n ? 'respin' : 'spin', grid, held: was, newly, wins, total: add(wins) });
      if (!newly.length) break;
    }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

/** Vegas Lucky Dice 20: 3 or more Gold Dice give one throw of two dice; the points are a multiple of the stake and a double counts twice */
export class DiceTossEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), wins = this.evaluateLines(grid, bet), cells = this.starts(grid), steps = [{ type: 'spin', grid, wins, total: add(wins) }], D = this.def.dice;
    if (cells) {
      const a = 1 + Math.floor(rng.next() * 6) % 6, b = 1 + Math.floor(rng.next() * 6) % 6, n = Math.min(cells.length, 5), mult = (a + b) * (a === b ? D.double : 1) * D.by[n], amount = this.credit(bet, mult);
      steps.push({ type: 'prize', kind: 'dice', dice: [a, b], by: D.by[n], double: a === b, mult, wins: [{ kind: 'dice', mult, amount, cells, sym: this.def.trigger.sym, count: cells.length }], total: amount });
    }
    return out(this.def, bet, steps, 0, { cells });
  }
}

/** Vegas Fortune Wheel 10: 3 Wheels turn the big wheel once; it stops on a multiple of the stake */
export class FortuneWheelEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const grid = this.draw(rng), wins = this.evaluateLines(grid, bet), cells = this.starts(grid), steps = [{ type: 'spin', grid, wins, total: add(wins) }], S = this.def.wheel;
    if (cells) {
      const index = +rng.pick(Object.fromEntries(S.map((x, i) => ['i' + i, x.w]))).slice(1), mult = S[index].x, amount = this.credit(bet, mult);
      steps.push({ type: 'prize', kind: 'wheel', index, mult, segments: S.map(x => x.x), wins: [{ kind: 'wheel', mult, amount, cells, sym: this.def.trigger.sym, count: cells.length }], total: amount });
    }
    return out(this.def, bet, steps, 0, { cells });
  }
}

/** Vegas Horseshoe 30 and Vegas Star Signs 20: free spins (by number of scatters) with every win multiplied; scatters on a free spin add more */
export class TripleFreeEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, line = bet / def.lines, steps = [this.spin(rng, bet)], hit = this.starts(steps[0].rawGrid || steps[0].grid), initial = hit ? spinsFor(fs, hit.length) : 0; let awarded = initial;
    for (let n = 1; n <= awarded; n++) {
      const grid = this.draw(rng, 'free'), sc = this.starts(grid), extra = sc ? Math.min(spinsFor(fs, sc.length), fs.max - awarded) : 0, ex = this.expandWilds(grid, bet);
      const wins = [...this.evaluateLines(ex.grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(line, w.mult * fs.mult) })), ...this.evaluateScatter(grid, bet).map(w => ({ ...w, x: fs.mult, amount: this.credit(bet, w.mult * fs.mult) }))];
      awarded += extra; steps.push({ type: 'free', grid, mult: fs.mult, ...(ex.expanded.length ? { newly: ex.expanded } : {}), wins, total: add(wins), ...(extra ? { retrigger: extra } : {}) });
    }
    return out(def, bet, steps, awarded, { freeSpins: { awarded, initial, special: null } });
  }
}

/** Vegas Desert Queen 20: a line that uses the Queen (wild) pays double; in the free spins one chosen symbol fills its reels and pays on every line */
export class QueenFreeEvaluator extends ClassicEvaluator {
  lineWins(grid, bet, skip = []) {
    const W = this.def.wild, line = bet / this.def.lines;
    return this.evaluateLines(grid, bet, skip).map(w => w.cells.some(([r, y]) => grid[r][y] === W.sym) ? { ...w, x: W.mult, amount: this.credit(line, w.mult * W.mult) } : w);
  }
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, grid = this.draw(rng), wins = [...this.lineWins(grid, bet), ...this.evaluateScatter(grid, bet)], steps = [{ type: 'spin', grid, wins, total: add(wins) }];
    const hit = this.starts(grid), initial = hit ? spinsFor(fs, hit.length) : 0, special = hit ? rng.pick(fs.expanding.weights) : null; let awarded = initial;
    for (let n = 1; n <= awarded; n++) {
      const g = this.draw(rng, 'free'), sc = this.starts(g), extra = sc ? Math.min(spinsFor(fs, sc.length), fs.max - awarded) : 0;
      const w = [...this.lineWins(g, bet, [special]), ...this.evaluateScatter(g, bet), ...this.evaluateSpecial(g, bet, special)];
      awarded += extra; steps.push({ type: 'free', grid: g, special, wins: w, total: add(w), ...(extra ? { retrigger: extra } : {}) });
    }
    return out(def, bet, steps, awarded, { freeSpins: { awarded, initial, special } });
  }
}

/** Vegas Splash Fruits 20: the Splash lands on reels 2 to 4 and turns itself and all its neighbours into wilds */
export class SplashWildEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const W = this.def.wild.sym, grid = this.draw(rng), at = this.scatterCells(grid, W), view = at.length ? grid.map((col, r) => col.map((s, y) => at.some(([a, b]) => Math.abs(a - r) < 2 && Math.abs(b - y) < 2) ? W : s)) : grid;
    const wins = this.evaluateLines(view, bet); return out(this.def, bet, [{ type: 'spin', grid, ...(at.length ? { view } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Ways 27: 3×3 without lines, every path pays; the Flame Diamond on reel 2 is wild and the ways through it count double; a full screen doubles again */
export class SmallWaysEvaluator extends ClassicEvaluator {
  constructor(def) { super({ ...def, lines: 1, lineShapes: [[0, 0, 0]] }); this.def = def; }
  play(rng, bet) {
    const { grid } = this.drawStacks(rng), { wild, waysDiv, paytable, fullMult } = this.def, wins = [], full = grid.every(c => c.every(s => s === grid[0][0]));
    for (const s of this.paying) {
      const rows = grid.map(col => col.map((x, y) => x === s || x === wild.sym ? y : -1).filter(y => y >= 0)); if (rows.some(x => !x.length)) continue;
      const flames = grid[1].filter(x => x === wild.sym).length, ways = rows[0].length * (rows[1].length + flames * (wild.mult - 1)) * rows[2].length, mult = paytable[s][3] * ways;
      wins.push({ kind: 'ways', sym: s, count: 3, ways, mult, ...(full ? { x: fullMult } : {}), cells: rows.flatMap((c, r) => c.map(y => [r, y])), amount: this.credit(bet / waysDiv, mult * (full ? fullMult : 1)) });
    }
    return out(this.def, bet, [{ type: 'spin', grid, ...(full ? { full: fullMult } : {}), wins, total: add(wins) }]);
  }
}

/** Vegas Retro Bars 1: one line on a 3×3 window; two equal symbols on reels 1 and 2 without a win turn reel 3 once more, free */
export class ThirdReelEvaluator extends ClassicEvaluator {
  pays(grid, bet) {
    const L = this.lines[0], s = L.map((y, r) => grid[r][y]), best = this.bestOnLine(s), A = this.def.anyOf;
    if (A.syms.includes(s[0]) && s.every(x => A.syms.includes(x)) && !(best && best.mult >= A.mult)) return [{ kind: 'line', line: 0, sym: s[0], any: true, count: 3, mult: A.mult, cells: L.map((y, r) => [r, y]), amount: this.credit(bet, A.mult) }];
    return this.evaluateLines(grid, bet);
  }
  play(rng, bet) {
    const y = this.lines[0], grid = this.draw(rng), wins = this.pays(grid, bet), steps = [{ type: 'spin', grid, wins, total: add(wins) }];
    if (!wins.length && grid[0][y[0]] === grid[1][y[1]]) { const g = [grid[0], grid[1], this.draw(rng)[2]], w = this.pays(g, bet); steps.push({ type: 'respin', grid: g, held: [0, 1], newly: [], wins: w, total: add(w) }); }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

// ---------- r36.98, pack D ----------
/** Vegas Pirate Choice 20: 3 or more Maps let the player choose the free spins: many with single wins, or few with multiplied wins (the same average) */
export class ChoiceFreeEvaluator extends ClassicEvaluator {
  options(n) { const c = Math.min(n, 5); return this.def.freeSpins.options.map(o => ({ spins: o.by[c], mult: o.mult })); }
  play(rng, bet) {
    const grid = this.draw(rng), wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)], hit = this.starts(grid);
    return { ...out(this.def, bet, [{ type: 'spin', grid, wins, total: add(wins) }]), cells: hit, ...(hit ? { choice: this.options(hit.length) } : {}) };
  }
  /** the free spins of the chosen option */
  free(rng, bet, { spins, mult }) {
    const fs = this.def.freeSpins, line = bet / this.def.lines, steps = []; let awarded = spins;
    for (let n = 1; n <= awarded; n++) {
      const grid = this.draw(rng, 'free'), extra = this.starts(grid) && awarded + fs.extra <= fs.max ? fs.extra : 0;
      const wins = [...this.evaluateLines(grid, bet).map(w => ({ ...w, x: mult, amount: this.credit(line, w.mult * mult) })), ...this.evaluateScatter(grid, bet).map(w => ({ ...w, x: mult, amount: this.credit(bet, w.mult * mult) }))];
      awarded += extra; steps.push({ type: 'free', grid, mult, wins, total: add(wins), ...(extra ? { retrigger: extra } : {}) });
    }
    return steps;
  }
}

/** Vegas Dragon Coins 20: 5 or more Coins lock; exactly 3 more spins for the free places; a reel full of Coins pays its sum twice */
export class CoinLockEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const C = this.def.coins, { reels, rows } = this.def.board, grid = this.draw(rng), wins = this.evaluateLines(grid, bet), prize = () => Number(rng.pick(C.values)), cells = this.scatterCells(grid, C.sym);
    const start = cells.map(cell => ({ cell, value: prize() })), steps = [{ type: 'spin', grid, wins, total: add(wins), ...(start.length ? { coins: start } : {}) }];
    if (start.length < C.trigger) return out(this.def, bet, steps);
    const all = new Map(start.map(p => [p.cell.join(), p])), log = [];
    for (let left = C.spins - 1; left >= 0; left--) {
      const landed = []; if (all.size === reels * rows) break;
      for (let r = 0; r < reels; r++) for (let y = 0; y < rows; y++) if (!all.has(r + ',' + y) && rng.next() < C.land) { const p = { cell: [r, y], value: prize() }; all.set(r + ',' + y, p); landed.push(p); }
      log.push({ left, landed });
    }
    const list = [...all.values()], full = Array.from({ length: reels }, (_, r) => r).filter(r => list.filter(p => p.cell[0] === r).length === rows);
    const mult = list.reduce((t, p) => t + p.value * (full.includes(p.cell[0]) ? C.reelMult : 1), 0), total = this.credit(bet, mult);
    steps.push({ type: 'hold', start, log, list, full, mult, total }); return out(this.def, bet, steps);
  }
}

/** Vegas Joker Reels 5: Jokers on exactly two reels fill both; after the spin is paid they stay and the third reel turns once more */
export class JokerReelsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const J = this.def.wild.sym, grid = this.draw(rng), at = [0, 1, 2].filter(r => grid[r].includes(J)), two = at.length === 2, fill = g => g.map((c, r) => at.includes(r) ? c.map(() => J) : c);
    const w = this.evaluateLines(two ? fill(grid) : grid, bet), steps = [{ type: 'spin', grid, ...(two ? { newly: at } : {}), wins: w, total: add(w) }];
    if (two) { const g = fill(this.draw(rng)), v = this.evaluateLines(g, bet); steps.push({ type: 'respin', grid: g, held: at, newly: [], wins: v, total: add(v) }); }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}

/** Vegas Hot Chilli 30: in the free spins every Chilli fills its reel, and each Chilli reel on a winning line doubles it (×2, ×4, ×8) */
export class ChilliReelsEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const def = this.def, fs = def.freeSpins, W = def.wild.sym, line = bet / def.lines, grid = this.draw(rng), wins = [...this.evaluateLines(grid, bet), ...this.evaluateScatter(grid, bet)], hit = this.starts(grid);
    const steps = [{ type: 'spin', grid, wins, total: add(wins) }], initial = hit ? spinsFor(fs, hit.length) : 0; let awarded = initial;
    for (let n = 1; n <= awarded; n++) {
      const g = this.draw(rng, 'free'), sc = this.starts(g), extra = sc ? Math.min(spinsFor(fs, sc.length), fs.max - awarded) : 0, reels = g.map((c, r) => c.includes(W) ? r : -1).filter(r => r >= 0), view = g.map((c, r) => reels.includes(r) ? c.map(() => W) : c);
      const w = [...this.evaluateLines(view, bet).map(q => { const x = 2 ** q.cells.filter(([r]) => reels.includes(r)).length; return x > 1 ? { ...q, x, amount: this.credit(line, q.mult * x) } : q; }), ...this.evaluateScatter(g, bet)];
      awarded += extra; steps.push({ type: 'free', grid: g, chilli: reels.length, ...(reels.length ? { newly: reels } : {}), wins: w, total: add(w), ...(extra ? { retrigger: extra } : {}) });
    }
    return out(def, bet, steps, awarded, { freeSpins: { awarded, initial, special: null } });
  }
}

// ---------- r37.00, pack E ----------
/** Vegas Crown Deal 10: a Crown that links a win fills its reel. The next spin can be bought with 1, 2 or 3 Crown reels (opts.buy, from 0),
 *  and with the SURE WIN bet (opts.bet = 1) the reels are drawn again until at least one line wins */
export class CrownDealEvaluator extends ClassicEvaluator {
  play(rng, bet, opts = {}) {
    const def = this.def, W = def.wild.sym, reels = def.wild.expand.reels, buy = opts.buy != null ? def.buys[opts.buy] : null, way = def.bets[opts.bet || 0] || def.bets[0]; let raw, ex, wins, given = null;
    if (buy) {
      raw = this.draw(rng); const pool = [...reels]; given = []; while (given.length < buy.crowns) given.push(pool.splice(Math.floor(rng.next() * pool.length) % pool.length, 1)[0]); given.sort();
      raw = raw.map((col, r) => { if (!given.includes(r)) return col; const at = Math.floor(rng.next() * col.length) % col.length; return col.map((s, y) => y === at ? W : s); });
      const on = reels.filter(r => raw[r].includes(W)); ex = { grid: raw.map((c, r) => on.includes(r) ? c.map(() => W) : c), expanded: on }; wins = this.evaluateLines(ex.grid, bet);
    } else for (let i = 0; i < (way.sure ? 1000 : 1); i++) { raw = this.draw(rng); ex = this.expandWilds(raw, bet); wins = this.evaluateLines(ex.grid, bet); if (wins.length) break; }
    const all = [...wins, ...this.evaluateScatter(raw, bet)];
    return out(def, bet, [{ type: 'spin', grid: ex.grid, ...(ex.expanded.length ? { expanded: ex.expanded, rawGrid: raw } : {}), wins: all, total: add(all) }], 0, { cost: round2(bet * (buy ? buy.cost : way.cost)), bought: !!buy, given });
  }
}

/** Vegas Hot Six 40: six reels, 40 lines, six in a row pays most; a Clover that links a win fills its reel */
export class HotSixEvaluator extends ClassicEvaluator { play(rng, bet) { return out(this.def, bet, [this.spin(rng, bet)]); } }

/** Vegas Cash Ringer 20: Coins on reels 1 to 4 show a prize; a Call Bell on reel 5 pays them all at once, two Bells pay them twice, three pay them three times */
export class CashRingerEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const C = this.def.coins, grid = this.draw(rng), wins = this.evaluateLines(grid, bet), coins = this.scatterCells(grid, C.sym).map(cell => ({ cell, value: Number(rng.pick(C.values)) })), bells = this.scatterCells(grid, C.bell);
    if (coins.length && bells.length) { const mult = coins.reduce((t, c) => t + c.value, 0) * bells.length; wins.push({ kind: 'collect', sym: C.sym, count: coins.length, x: bells.length, mult, cells: [...coins.map(c => c.cell), ...bells], amount: this.credit(bet, mult) }); }
    return out(this.def, bet, [{ type: 'spin', grid, coins, bells, wins, total: add(wins) }]);
  }
}

/** Vegas Streak Sevens 5: every winning spin gives one more spin, free, with the next multiplier; the round ends with the first spin that does not win */
export class StreakEvaluator extends ClassicEvaluator {
  play(rng, bet) {
    const X = this.def.streak, line = bet / this.def.lines, steps = [];
    for (let n = 0; n < 200; n++) {
      const x = X[Math.min(n, X.length - 1)], grid = this.draw(rng), wins = this.evaluateLines(grid, bet).map(w => x > 1 ? { ...w, x, amount: this.credit(line, w.mult * x) } : w);
      steps.push({ type: n ? 'respin' : 'spin', grid, held: [], newly: [], mult: x, streak: n, wins, total: add(wins) }); if (!wins.length) break;
    }
    return out(this.def, bet, steps, 0, { respins: steps.length - 1 });
  }
}
