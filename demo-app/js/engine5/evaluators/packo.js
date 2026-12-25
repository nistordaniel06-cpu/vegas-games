// r37.09, packs G to J: sixteen slots, one small rule each. Everything is decided on the server.
import { round2 } from './base.js';
import { BonusEvaluator, TriggerEvaluator, NONE, add, capWins, key, at } from './packn.js';
import { GroupEvaluator } from './packm.js';
const type = set => set === 'free' ? 'free' : 'spin', copy = g => g.map(c => [...c]), diff = (a, b) => a.flatMap((c, r) => c.flatMap((s, y) => s === b[r][y] ? [] : [[r, y, b[r][y]]]));
/** symbols that change after the reels stop: what lands, what it becomes and the list of changes for the screen */
const turned = (grid, view, msg) => { const m = diff(grid, view); return m.length ? { grid, view, morph: m, morphMsg: msg } : { grid }; };

// ---------- G ----------
/** Vegas Cherry Tide: winning Cherries ride one reel to the right and pay again, until one of them would leave the board */
export class CherryTideEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const C = this.def.tide.sym, W = this.weightsFor(set).map(w => this.without(w, [C, this.def.wild.sym])), R = this.def.board.reels; let grid = this.draw(rng, set), wins = this.evaluateLines(grid, bet); const list = [{ type: type(set), grid, wins }];
    for (;;) {
      const ride = (list.length > 1 ? list.at(-1).ride : wins.filter(w => w.sym === C)).filter(w => w.cells.every(([r]) => r + 1 < R)); if (!ride.length) return list.map(({ ride: _, ...s }) => s);
      const from = [...new Set(ride.flatMap(w => w.cells.map(c => c.join())))].map(k => k.split(',').map(Number)), next = copy(grid); from.forEach(([r, y]) => { next[r][y] = rng.pick(W[r]); }); from.forEach(([r, y]) => { next[r + 1][y] = grid[r][y]; });
      const again = ride.map(({ line, ...w }) => ({ ...w, kind: 'tide', cells: w.cells.map(([r, y]) => [r + 1, y]) })); grid = next;
      list.push({ type: 'tide', grid, moves: from.map(c => [c, [c[0] + 1, c[1]]]), ride: again, wins: [...again.map(w => ({ ...w })), ...this.evaluateLines(grid, bet, [C])] });
    }
  }
}
/** Vegas Jungle Slice: every Slice cuts one symbol of the screen in two; it counts as two on its lines */
export class JungleSliceEvaluator extends BonusEvaluator {
  cutLines(grid, bet, split) {
    const wins = [], W = this.def.wild.sym;
    this.lines.forEach((L, li) => { let best = null; const row = L.map((y, r) => grid[r][y]); for (const s of this.paying) { let n = 0, own = 0, two = 0; for (const [r, q] of row.entries()) { if (q !== s && q !== W) break; n++; if (q === s) own++; if (split.has(key(r, L[r]))) two++; } if (!own) continue; const c = Math.min(8, n + two), m = this.def.paytable[s][c] || 0; if (m && (!best || m > best.mult)) best = { sym: s, count: c, n, mult: m }; }
      if (best) wins.push({ kind: 'line', line: li, sym: best.sym, count: best.count, mult: best.mult, cells: L.slice(0, best.n).map((y, r) => [r, y]), amount: this.credit(bet / this.def.lines, best.mult) }); });
    return wins;
  }
  spinOf(rng, bet, set) {
    const W = this.def.wild.sym, grid = copy(this.draw(rng, set)); if (set === 'free' && !grid.some(c => c.includes(W))) grid[1 + at(rng, 3)][at(rng, this.def.board.rows)] = W;
    const free = grid.flatMap((c, r) => c.flatMap((s, y) => this.paying.includes(s) ? [[r, y]] : [])), split = []; for (let i = this.scatterCells(grid, W).length; i > 0; i--) split.push(...free.splice(at(rng, free.length), 1));
    return [{ type: type(set), grid, ...(split.length ? { split } : {}), wins: this.cutLines(grid, bet, new Set(split.map(c => c.join()))) }];
  }
}
/** Vegas Neon Pulse: one line is lit before the reels stop; a win on it pays three times */
export class NeonPulseEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) { const pulse = at(rng, this.def.lines), X = this.def.pulse.x, grid = this.draw(rng, set); return [{ type: type(set), grid, pulse, wins: this.evaluateLines(grid, bet).map(w => w.line === pulse ? { ...w, x: X, amount: this.credit(bet / this.def.lines, w.mult * X) } : w) }]; }
}
/** 8 or more equal symbols anywhere */
class AnywhereBase extends BonusEvaluator {
  perReel(set) { const w = this.weightsFor(set); return Array.isArray(w) ? w : Array(this.def.board.reels).fill(w); }
  many(grid, bet, x = 1) { const wins = []; for (const s of this.paying) { const cells = this.scatterCells(grid, s); let t = 0; for (const n of Object.keys(this.def.paytable[s])) if (+n <= cells.length) t = Math.max(t, +n); if (t) wins.push({ kind: 'anywhere', sym: s, count: cells.length, mult: this.def.paytable[s][t], ...(x > 1 ? { x } : {}), cells, amount: this.credit(bet, this.def.paytable[s][t] * x) }); } return wins; }
  fall(rng, grid, gone, W) { return grid.map((c, r) => { const keep = c.filter((_, y) => !gone.has(key(r, y))); return [...Array.from({ length: c.length - keep.length }, () => rng.pick(W[r])), ...keep]; }); }
}
/** Vegas Chilli Rush: after every screen each Chilli burns its whole row */
export class ChilliRushEvaluator extends AnywhereBase {
  spinOf(rng, bet, set) {
    const C = this.def.burn.sym, W = this.perReel(set).map(w => this.without(w, [this.def.scatter.sym])), list = []; let grid = this.draw(rng, set), next = {};
    for (let n = 0; n < this.def.cascade.maxSteps; n++) {
      const wins = this.many(grid, bet); list.push({ type: n ? 'tumble' : type(set), grid, wins, ...next }); const burn = [...new Set(this.scatterCells(grid, C).map(c => c[1]))].sort(), gone = new Set(wins.flatMap(w => w.cells.map(c => c.join()))); burn.forEach(y => grid.forEach((_, r) => gone.add(key(r, y)))); if (!gone.size) break;
      grid = this.fall(rng, grid, gone, W); next = { removed: [...gone].map(k => k.split(',').map(Number)), ...(burn.length ? { burn } : {}) };
    }
    return list;
  }
}

// ---------- H ----------
/** Vegas Ruby Beat: every 4th spin at the same stake pays twice (state: how many beats were counted) */
export class RubyBeatEvaluator extends BonusEvaluator {
  play(rng, bet, opts = {}) {
    const B = this.def.beat, beat = Math.max(0, Math.min(B.every - 1, opts.state?.vine | 0)) + 1, x = beat === B.every ? B.x : 1, grid = this.draw(rng), wins = this.evaluateLines(grid, bet).map(w => x > 1 ? { ...w, x, amount: this.credit(bet / this.def.lines, w.mult * x) } : w);
    return { game: this.def.id, bet, steps: [{ type: 'spin', grid, beat, ...(x > 1 ? { twice: x } : {}), wins, total: add(wins) }], total: add(wins), freeSpins: { awarded: 0 }, cost: bet, nextState: { vine: beat % B.every }, done: true };
  }
}
/** Vegas Lemon Flare: a burning Lemon is wild, fills its reel, stays, and the other reels turn once more */
export class LemonFlareEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const L = this.def.wild.sym, list = []; let held = [];
    for (;;) {
      const raw = this.draw(rng, set).map((c, r) => held.includes(r) ? c.map(() => L) : c), lit = raw.flatMap((c, r) => !held.includes(r) && c.includes(L) ? [r] : []), grid = raw.map((c, r) => lit.includes(r) ? c.map(() => L) : c);
      list.push({ type: list.length ? 'respin' : type(set), grid: raw, ...(held.length ? { heldReels: held, say: 'THE LEMON BURNS · ONE MORE SPIN' } : {}), ...(lit.length ? { expanded: [...held, ...lit] } : {}), wins: this.evaluateLines(grid, bet) }); held = [...held, ...lit]; if (!lit.length || held.length === this.def.board.reels) return list;
    }
  }
}
/** Vegas Plume of Dawn (a Feather turns the cheapest symbol into the best one) and Vegas Wild Safari (a photo turns the cheapest animal wild), until the end of the free spins */
export class SwapEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set, state) {
    const S = this.def.swap, pay = g => this.def.waysDiv ? this.ways(g, bet) : this.evaluateLines(g, bet), raw = this.draw(rng, set); if (set !== 'free') return [{ type: 'spin', grid: raw, wins: pay(raw) }];
    const done = state.done ||= [], map = l => raw.map(c => c.map(s => l.includes(s) ? S.to : s)), grid = map(done), fresh = S.from.filter(s => !done.includes(s)).slice(0, this.scatterCells(raw, S.sym).length); done.push(...fresh); const view = map(done);
    return [{ type: 'free', ...turned(grid, view, S.msg), swapped: done.length, ...(fresh.length ? { fresh } : {}), wins: pay(view) }];
  }
}
/** Vegas Cobalt Crater: groups of 5; every eruption opens one more row, up to 8. In the free spins the rows stay open */
export class CobaltCraterEvaluator extends GroupEvaluator {
  play(rng, bet, opts = {}) {
    const def = this.def, G = def.grow, R = def.board.reels, top = def.board.rows, fs = def.freeSpins, cap = round2(bet * def.maxWin), steps = [], pad = g => g.map(c => [...Array(top - c.length).fill(NONE), ...c]), up = (cells, h) => cells.map(([r, y]) => [r, y + top - h]); let total = 0, stop = false, rows = G.from, on = false;
    const spin = (set, n) => {
      const W = this.weightsFor(set).slice ? this.weightsFor(set) : Array(R).fill(this.weightsFor(set)), D = W.map(w => Object.fromEntries(Object.entries(w).filter(([s]) => s !== def.scatter.sym))); if (set === 'base') rows = G.from; let grid = Array.from({ length: R }, (_, r) => Array.from({ length: rows }, () => rng.pick(W[r]))), next = {};
      for (let k = 0; k < def.cascade.maxSteps && !stop; k++) {
        const real = this.groups(grid, bet), wins = real.map(w => ({ ...w, cells: up(w.cells, rows) })); if (!k && set === 'base') { const sc = this.evaluateScatter(grid, bet).map(w => ({ ...w, cells: up(w.cells, rows) })); wins.push(...sc); on = !!this.starts(grid); }
        stop = capWins(wins, round2(cap - total)); const t = add(wins); total = round2(total + t); steps.push({ type: k ? 'tumble' : type(set), grid: pad(grid), rows, wins, total: t, ...(n ? { n } : {}), ...next }); if (!real.length) break;
        const gone = new Set(real.flatMap(w => w.cells.map(c => c.join()))), old = rows; rows = Math.min(top, rows + 1); next = { removed: up([...gone].map(c => c.split(',').map(Number)), old), was: old };
        grid = grid.map((c, r) => { const keep = c.filter((_, y) => !gone.has(key(r, y))); return [...Array.from({ length: rows - keep.length }, () => rng.pick(D[r])), ...keep]; });
      }
    };
    spin('base'); if (on) { rows = G.from; for (let n = 1; n <= fs.spins && !stop; n++) spin('free', n); }
    return { game: def.id, bet, steps, total, freeSpins: { awarded: on ? fs.spins : 0 }, cost: bet, done: true };
  }
}

// ---------- I ----------
/** Vegas Amethyst Court: the Tiara is wild, and the reel to the right of it shows the same symbols as its own */
export class TiaraEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const T = this.def.wild.sym, grid = copy(this.draw(rng, set)); if (set === 'free' && !grid.some(c => c.includes(T))) grid[1 + at(rng, 3)][at(rng, 3)] = T;
    const view = copy(grid), links = []; for (let r = 1; r < 4; r++) if (view[r].includes(T) && !links.includes(r - 1)) { view[r + 1] = [...view[r]]; links.push(r); }
    return [{ type: type(set), ...turned(grid, view, 'THE TIARA LINKS TWO REELS!'), ...(links.length ? { links } : {}), wins: this.ways(view, bet) }];
  }
}
/** Vegas Crimson Belfry: 3 or more Bells ring the great bell 1 to 5 times; every stroke adds a prize */
export class BelfryEvaluator extends TriggerEvaluator {
  play(rng, bet) {
    const def = this.def, S = def.strike, a = this.firstScreen(rng, bet, null), steps = [{ type: 'spin', grid: a.grid, wins: a.wins }], n = Math.min(5, a.cells.length);
    if (n >= def.trigger.count) { const prizes = Array.from({ length: +rng.pick(S.times) }, () => +rng.pick(S.values)), by = S.by[n], sum = prizes.reduce((t, v) => t + v, 0) * by; steps.push({ type: 'strike', prizes, by, cells: a.cells, wins: [{ kind: 'collect', sym: def.trigger.sym, count: prizes.length, mult: sum, cells: a.cells, amount: this.credit(bet, sum) }] }); }
    return this.finish(bet, steps, null);
  }
}
/** Vegas Sevens Ladder 5: 4 or more Sevens on the screen climb a ladder with six prizes */
export class LadderEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const L = this.def.ladder, grid = this.draw(rng, set), cells = this.scatterCells(grid, L.sym), m = L.pays[cells.length], wins = this.evaluateLines(grid, bet);
    return [{ type: 'spin', grid, ...(m ? { ladder: cells.length - 3 } : {}), wins: m ? [...wins, { kind: 'ladder', sym: L.sym, count: cells.length, mult: m, cells, amount: this.credit(bet, m) }] : wins }];
  }
}

// ---------- J ----------
/** Vegas Harbour Catch: every Fish shows a prize; in the free spins every Fisherman collects all of them */
export class HarbourEvaluator extends BonusEvaluator {
  spinOf(rng, bet, set) {
    const H = this.def.fish, grid = this.draw(rng, set), fish = Object.fromEntries(this.scatterCells(grid, H.sym).map(c => [c.join(), +rng.pick(H.values)])), men = this.scatterCells(grid, this.def.wild.sym), wins = this.evaluateLines(grid, bet), n = Object.keys(fish).length;
    if (set === 'free' && men.length && n) { const sum = Object.values(fish).reduce((t, v) => t + v, 0) * men.length; wins.push({ kind: 'catch', sym: H.sym, count: n, mult: sum, ...(men.length > 1 ? { x: men.length } : {}), cells: Object.keys(fish).map(k => k.split(',').map(Number)), amount: this.credit(bet, sum) }); }
    return [{ type: type(set), grid, ...(n ? { bells: fish } : {}), ...(set === 'free' && men.length ? { captains: men } : {}), wins }];
  }
}
/** Vegas Temple Fall: every fall raises the multiplier by one; in the free spins it never goes back */
export class TempleFallEvaluator extends AnywhereBase {
  spinOf(rng, bet, set, state) {
    const W = this.perReel(set).map(w => this.without(w, [this.def.scatter.sym])), list = []; let grid = this.draw(rng, set), next = {}, x = set === 'free' ? state.x || 1 : 1;
    for (let n = 0; n < this.def.cascade.maxSteps; n++) { const wins = this.many(grid, bet, x); list.push({ type: n ? 'tumble' : type(set), grid, mult: x, wins, ...next }); if (!wins.length) break; const gone = new Set(wins.flatMap(w => w.cells.map(c => c.join()))); grid = this.fall(rng, grid, gone, W); next = { removed: [...gone].map(k => k.split(',').map(Number)) }; x++; }
    if (set === 'free') state.x = x; return list;
  }
}
/** Vegas Cash Vault: three equal Safes open their own special: Green, all wins x3; Purple, a wild reel on every spin; Red, prizes that stay */
export class CashVaultEvaluator extends TriggerEvaluator {
  play(rng, bet, opts = {}) {
    const def = this.def, V = def.vault, buy = opts.buy != null ? def.buys[opts.buy] : null, grid = copy(this.draw(rng)), has = s => this.scatterCells(grid, s).length, steps = []; if (buy) { const s = V.safes[buy.id]; while (has(s) < 3) { const r = at(rng, 5), y = at(rng, 3); if (grid[r][y] !== s) grid[r][y] = s; } for (const o of Object.values(V.safes)) if (o !== s && has(o) > 2) grid.forEach(c => c.forEach((q, y) => { if (q === o && has(o) > 2) c[y] = this.paying[0]; })); }
    const kind = buy?.id || Object.keys(V.safes).find(k => has(V.safes[k]) >= 3), cells = kind ? this.scatterCells(grid, V.safes[kind]) : []; steps.push({ type: 'spin', grid, wins: this.evaluateLines(grid, bet), ...(kind && kind !== 'red' ? { trigger: true, triggerCells: cells, freeSpins: V[kind].spins } : {}) }); let awarded = 0;
    if (kind === 'red') {
      const L = V.red, val = () => +rng.pick(L.values); let left = 3, board = Object.fromEntries(cells.map(([r, y]) => [key(r, y), val()])); steps.push({ type: 'lock', left, open: 3, board: { ...board }, fresh: [] });
      while (left > 0) { const fresh = []; for (let r = 0; r < 5; r++) for (let y = 0; y < 3; y++) { const k = key(r, y); if (!(k in board) && rng.next() < L.p) { board[k] = val(); fresh.push(k); } } const full = Object.keys(board).length === 15; left = full ? 0 : fresh.length ? 3 : left - 1; steps.push({ type: 'lock', left, open: 3, board: { ...board }, fresh, ...(full ? { full } : {}) }); }
      const sum = Object.values(board).reduce((t, v) => t + v, 0); steps.push({ type: 'lockend', open: 3, board: { ...board }, wins: [{ kind: 'collect', sym: V.safes.red, count: Object.keys(board).length, mult: sum, cells, amount: this.credit(bet, sum) }] });
    } else if (kind) {
      const F = V[kind]; awarded = F.spins; for (let n = 0; n < F.spins; n++) { const g = this.draw(rng, 'free'), reel = kind === 'purple' ? 1 + at(rng, 3) : -1, view = g.map((c, r) => r === reel ? c.map(() => def.wild.sym) : c); steps.push({ type: 'free', grid: g, ...(reel > 0 ? { expand: [reel], pick: def.wild.sym, expandMsg: 'A WILD REEL!' } : {}), ...(F.x ? { allx: F.x } : {}), wins: this.evaluateLines(view, bet).map(w => F.x ? { ...w, x: F.x, amount: this.credit(bet / def.lines, w.mult * F.x) } : w) }); }
    }
    return { ...this.finish(bet, steps, buy), special: kind || null, freeSpins: { awarded } };
  }
}
