// r37.07, pack N: eight slots with a big bonus each (updates 7 to 10). Everything is decided on the server; every bonus can be bought.
import { round2 } from './base.js';
import { ClassicEvaluator } from './classics.js';
export const add = a => round2(a.reduce((t, x) => t + (x.amount ?? x.total), 0)), key = (r, y) => r + ',' + y, cell = k => k.split(',').map(Number), at = (rng, n) => Math.floor(rng.next() * n) % n;
/** a place that is not on the board (a short reel, the empty row above the reels) */
export const NONE = 'hhnone';
export const out = (def, bet, steps, awarded, buy) => ({ game: def.id, v: def.version, bet, steps, total: round2(steps.reduce((t, x) => t + (x.total || 0), 0)), freeSpins: { awarded, initial: awarded, special: null }, cost: round2(bet * (buy ? buy.cost : 1)), bought: !!buy, done: true });
/** the highest win of a round: what goes over it is taken from the last wins of this list; true when the round has to stop */
export const capWins = (wins, room) => { let over = round2(add(wins) - room); if (over < 0) return false; for (let i = wins.length - 1; i >= 0 && over > 0; i--) { const c = Math.min(over, wins[i].amount); wins[i].amount = round2(wins[i].amount - c); over = round2(over - c); } return true; };

export class BonusEvaluator extends ClassicEvaluator {
  constructor(def) { super(def.lines ? def : { ...def, lines: 1, lineShapes: [Array(def.board.reels).fill(0)] }); this.def = def; }
  setOf(set) { return this.def.weights[set] || this.def.weights.base; }
  without(w, list) { return Object.fromEntries(Object.entries(w).filter(([s]) => !list.includes(s))); }
  /** equal symbols on 3 or more reels in a row, from the first one, on any row; columns may have different heights */
  ways(grid, bet) {
    const { paytable, waysDiv } = this.def, W = this.def.wild.sym, wins = [];
    for (const s of this.paying) {
      if (!grid[0].includes(s) && !grid[0].includes(W)) continue; const per = []; for (const col of grid) { const rows = col.flatMap((x, i) => x === s || x === W ? [i] : []); if (!rows.length) break; per.push(rows); }
      const m = paytable[s][per.length]; if (!m) continue; const ways = per.reduce((a, r) => a * r.length, 1);
      wins.push({ kind: 'ways', sym: s, count: per.length, ways, mult: m * ways, cells: per.flatMap((rows, r) => rows.map(y => [r, y])), amount: this.credit(bet / waysDiv, m * ways) });
    }
    return wins;
  }
  /** free spins that start with 3 or more scatters or are bought; base() and free() return the steps of one spin */
  play(rng, bet, opts = {}) {
    const def = this.def, fs = def.freeSpins, cap = round2(bet * def.maxWin), buy = opts.buy != null ? def.buys[opts.buy] : null, steps = []; let total = 0, stop = false, on = !!buy, state = {};
    const push = list => { for (const s of list) { stop = capWins(s.wins, round2(cap - total)); s.total = add(s.wins); total = round2(total + s.total); steps.push(s); if (stop) break; } };
    if (!buy) { const list = this.spinOf(rng, bet, 'base', state); on = !!this.starts(list[0].grid); list[0].wins.push(...this.evaluateScatter(list[0].grid, bet)); push(list); }
    for (let n = 1; on && n <= fs.spins && !stop; n++) { const list = this.spinOf(rng, bet, 'free', state); list[0].n = n; push(list); }
    return out(def, bet, steps, on ? fs.spins : 0, buy);
  }
}

/** Vegas Rolling Ways: every reel stops with 2 to 6 symbols, so the number of ways changes; winners break and the rest falls */
export class RollingWaysEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const { heights, scatter, cascade } = this.def, W = this.setOf(set), D = W.map(w => this.without(w, [scatter.sym])), list = []; let grid = Array.from({ length: this.def.board.reels }, (_, r) => Array.from({ length: +rng.pick(heights[set]) }, () => rng.pick(W[r]))), next = {};
    for (let n = 0; n < cascade.maxSteps; n++) {
      const wins = this.ways(grid, bet); list.push({ type: n ? 'tumble' : set === 'free' ? 'free' : 'spin', grid, ways: grid.reduce((a, c) => a * c.length, 1), wins, ...next }); if (!wins.length) break;
      const gone = new Set(wins.flatMap(w => w.cells.map(c => c.join()))), drops = []; grid = grid.map((col, r) => { const keep = col.filter((_, y) => !gone.has(key(r, y))); drops[r] = col.length - keep.length; return [...Array.from({ length: drops[r] }, () => rng.pick(D[r])), ...keep]; }); next = { removed: [...gone].map(cell), drops };
    }
    return list;
  }
}

/** Vegas Gold Train: now and then a train passes above the reels and leaves one more symbol on reels 2 to 5; in the free spins on every spin */
export class GoldTrainEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const T = this.def.train, g = this.draw(rng, set), on = set === 'free' || rng.next() < T.p, grid = g.map((c, r) => [on && T.reels.includes(r) ? rng.pick(T.cargo) : NONE, ...c.slice(1)]);
    return [{ type: set === 'free' ? 'free' : 'spin', grid, ...(on ? { train: true } : {}), wins: this.ways(grid, bet) }];
  }
}

/** Vegas Night Howl: when the Wolf howls, two of the reels 2 to 5 are full of Wolves; in the free spins he howls on every spin */
export class NightHowlEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const H = this.def.howl, grid = this.draw(rng, set), free = [...H.reels], howl = []; if (set === 'free' || rng.next() < H.p) for (let i = 0; i < H.count; i++) howl.push(...free.splice(at(rng, free.length), 1)); howl.sort();
    const view = grid.map((c, r) => howl.includes(r) ? c.map(() => this.def.wild.sym) : c); return [{ type: set === 'free' ? 'free' : 'spin', grid, ...(howl.length ? { howl } : {}), wins: this.ways(view, bet) }];
  }
}

/** Vegas Mask Thief 20: every Thief on the screen steals the cheapest symbol from all its places; those places spin again and the screen is paid again */
export class MaskThiefEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const T = this.def.wild.sym, S = this.def.scatter.sym, W = this.weightsFor(set); let grid = this.draw(rng, set).map(c => [...c]);
    if (set === 'free' && !grid.some(c => c.includes(T))) grid[1 + at(rng, 3)][at(rng, 3)] = T;
    const list = [{ type: set === 'free' ? 'free' : 'spin', grid, wins: this.evaluateLines(grid, bet) }], stolen = [];
    for (const by of grid.flatMap((c, r) => c.flatMap((s, y) => s === T ? [[r, y]] : []))) {
      const sym = this.paying.find(s => grid.some(c => c.includes(s))); if (!sym) break; stolen.push(sym); const cells = [];
      grid = grid.map((c, r) => c.map((s, y) => { if (s !== sym) return s; cells.push([r, y]); return rng.pick(this.without(W[r], [T, S, ...stolen])); })); list.push({ type: 'steal', grid, stolen: sym, cells, by, wins: this.evaluateLines(grid, bet) });
    }
    return list;
  }
}

/** Vegas Tower Climb 20: in the free spins every Key lifts you one floor; the multiplier of the floor counts for that spin too */
export class TowerClimbEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set, state) {
    const { floors, sym } = this.def.tower, grid = this.draw(rng, set); if (set !== 'free') return [{ type: 'spin', grid, wins: this.evaluateLines(grid, bet) }];
    const up = this.scatterCells(grid, sym), was = state.floor || 0; state.floor = Math.min(floors.length - 1, was + up.length); const x = floors[state.floor], line = bet / this.def.lines;
    return [{ type: 'free', grid, floor: state.floor + 1, mult: x, up: state.floor > was ? up : [], wins: this.evaluateLines(grid, bet).map(w => x > 1 ? { ...w, x, amount: this.credit(line, w.mult * x) } : w) }];
  }
}

/** bonuses that start with a number of equal symbols on the first screen: a bought one gets as many as it needs */
export class TriggerEvaluator extends BonusEvaluator {
  firstScreen(rng, bet, buy) {
    const { trigger } = this.def, grid = this.draw(rng).map(c => [...c]); const count = () => this.scatterCells(grid, trigger.sym).length;
    while (buy && count() < trigger.count) { const free = grid.flatMap((c, r) => c.flatMap((s, y) => s === trigger.sym ? [] : [[r, y]])), [r, y] = free[at(rng, free.length)]; grid[r][y] = trigger.sym; }
    return { grid, cells: this.scatterCells(grid, trigger.sym), wins: this.evaluateLines(grid, bet) };
  }
  finish(bet, steps, buy) { const cap = round2(bet * this.def.maxWin); let total = 0; for (const s of steps) { if (!s.wins) continue; capWins(s.wins, round2(cap - total)); s.total = add(s.wins); total = round2(total + s.total); } return out(this.def, bet, steps, 0, buy); }
}

/** Vegas Mine Cart 20 (a full row of Carts opens one more row above, up to 6) and Vegas Gold Magnet 25 (the Magnet gathers all prizes in one place) */
export class LockEvaluator extends TriggerEvaluator {
  play(rng, bet, opts = {}) {
    const def = this.def, L = def.lock, buy = opts.buy != null ? def.buys[opts.buy] : null, a = this.firstScreen(rng, bet, buy), val = () => Number(rng.pick(L.values)), coins = Object.fromEntries(a.cells.map(([r, y]) => [key(r, y), val()])), steps = [{ type: 'spin', grid: a.grid, coins, wins: a.wins }];
    if (a.cells.length >= def.trigger.count) {
      const R = def.board.reels, Y = def.board.rows, top = L.rows || Y, off = top - Y; let open = Y, left = L.spins, board = Object.fromEntries(Object.entries(coins).map(([k, v]) => { const [r, y] = cell(k); return [key(r, y + off), v]; }));
      const grow = () => { if (!L.rows) return false; let full = 0; for (let y = 0; y < top; y++) if (Array.from({ length: R }, (_, r) => key(r, y)).every(k => k in board)) full++; const o = Math.min(top, Y + full), more = o > open; open = o; return more; };
      grow(); steps.push({ type: 'lock', left, open, board: { ...board }, fresh: [] });
      for (let n = 0; left > 0 && n < 200; n++) {
        const fresh = []; let mag = null;
        for (let r = 0; r < R; r++) for (let y = top - open; y < top; y++) { const k = key(r, y); if (k in board) continue; const x = rng.next(); if (x < L.p) { board[k] = val(); fresh.push(k); } else if (L.magnet && !mag && x < L.p + L.magnet) mag = k; }
        const s = { type: 'lock', fresh }; if (mag) { s.before = { ...board }; s.magnet = mag; board = { [mag]: Object.values(board).reduce((t, v) => t + v, 0) + val() }; }
        const more = grow(); left = fresh.length || mag || more ? L.spins : left - 1; const full = Object.keys(board).length === R * top; if (full) left = 0; steps.push({ ...s, left, open, board: { ...board }, ...(more ? { more } : {}), ...(full ? { full } : {}) }); if (full) break;
      }
      const sum = Object.values(board).reduce((t, v) => t + v, 0); steps.push({ type: 'lockend', board: { ...board }, open, wins: [{ kind: 'collect', sym: def.trigger.sym, count: Object.keys(board).length, mult: sum, cells: a.cells, amount: this.credit(bet, sum) }] });
    }
    return this.finish(bet, steps, buy);
  }
}

/** Vegas Treasure Dig 25: 3 or more Maps open the island. The finds are drawn one by one until the third Rock or the last place */
export class TreasureDigEvaluator extends TriggerEvaluator {
  play(rng, bet, opts = {}) {
    const def = this.def, D = def.dig, buy = opts.buy != null ? def.buys[opts.buy] : null, a = this.firstScreen(rng, bet, buy), steps = [{ type: 'spin', grid: a.grid, wins: a.wins }], n = Math.min(5, a.cells.length);
    if (n >= def.trigger.count) {
      const finds = []; let rocks = 0; while (rocks < D.rocks && finds.length < D.places) { if (rng.next() < D.p) { rocks++; finds.push(0); } else finds.push(Number(rng.pick(D.values))); }
      const by = D.by[n], sum = finds.reduce((t, v) => t + v, 0) * by; steps.push({ type: 'dig', finds, by, wins: sum ? [{ kind: 'collect', sym: def.trigger.sym, count: finds.filter(Boolean).length, mult: sum, cells: a.cells, amount: this.credit(bet, sum) }] : [], total: 0 });
    }
    return this.finish(bet, steps, buy);
  }
}
