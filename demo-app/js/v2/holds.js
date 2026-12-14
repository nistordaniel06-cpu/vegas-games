// Family: hold-and-respin features on a 5×3 board.
// Hold steps carry the whole board: locked cells with their values (multiples of the stake),
// the cells that landed on that respin, and the respins left. The award is settled once.
import { drawGrid, evalLines, evalScatters, sum, round2 } from './core.js';

const FRUITS = { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon', bell: 'Golden Bell', seven: 'Red 7' };
const BASE = { cherry: 6, lemon: 6, orange: 6, plum: 6, grapes: 4, melon: 4, bell: 3, seven: 2 };
const linePays = (subs = []) => [
  { id: 'seven', set: ['seven'], subs, pays: { 3: 50, 4: 200, 5: 1000 } }, { id: 'bell', set: ['bell'], subs, pays: { 3: 25, 4: 100, 5: 300 } },
  { id: 'grapes', set: ['grapes'], subs, pays: { 3: 15, 4: 50, 5: 150 } }, { id: 'melon', set: ['melon'], subs, pays: { 3: 15, 4: 50, 5: 150 } },
  ...['cherry', 'lemon', 'orange', 'plum'].map(s => ({ id: s, set: [s], subs, pays: { 3: 5, 4: 20, 5: 50 } }))
];
// Token values in multiples of the total stake (proposed parameter).
export const VALUES = [[1, 30], [2, 22], [3, 16], [4, 10], [5, 8], [8, 5], [10, 4], [15, 2], [25, 2], [50, 1]];
const pickValue = rand => { let x = rand() * VALUES.reduce((a, v) => a + v[1], 0); for (const [v, w] of VALUES) if ((x -= w) < 0) return v; return 1; };
const legacy = 'Retired from the old shell for this title: dollar scatter, the old free spins and Buy Bonus. Kept: Gamble x2 after any round win, including bonus rounds, and jackpot eligibility.';
const cellsOf = (grid, sym) => { const c = []; grid.forEach((col, r) => col.forEach((s, row) => { if (s === sym) c.push([r, row]); })); return c; };
const key = (r, row) => r + ',' + row;
// r34 collector token (def.fsx.collector = { chance, cap }): a token that lands during a respin may be a COLLECTOR. It locks with the SUM of every
// value locked on the board at that moment (capped at `cap` times the stake). Switched off with ctx.noFeature (admin switch, own calibrated pay factor).
const collectorOf = (def, ctx) => (!ctx.noFeature && def.fsx?.collector) || null;
const tokenValue = (col, rand, locked, forced, scripted) => {
  const isC = forced === 'C' || (forced == null && !scripted && col && rand() < col.chance);
  if (isC && col) return { value: Math.min(col.cap, Object.values(locked).reduce((a, v) => a + v, 0)), collector: true };
  return { value: typeof forced === 'number' ? forced : pickValue(rand), collector: false };
};
const finish = (def, ctx, steps, feature) => ({ game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true, feature: !!feature });

// ---------- 40 Golden Bells: six value bells anywhere start a hold-and-respin ----------
function bells(def, ctx, fx) {
  const a = fx?.base || drawGrid(ctx.strips, 3, ctx.rand);
  const values = {};
  cellsOf(a.grid, 'gbell').forEach(([r, row], i) => { values[key(r, row)] = fx?.values?.[i] ?? pickValue(ctx.rand); });
  const wins = evalLines(def, a.grid, ctx.stake, ctx.k);
  const steps = [{ type: 'spin', grid: a.grid, stops: a.stops, values, wins, total: sum(wins) }];
  if (Object.keys(values).length < 6) return finish(def, ctx, steps);
  const locked = { ...values }, col = collectorOf(def, ctx), kinds = {}; let left = 3, i = 0;
  steps[0].trigger = true;
  while (left > 0 && Object.keys(locked).length < 15) {
    const fresh = [];
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) {
      if (locked[key(r, row)] != null) continue;
      const scripted = fx?.respins?.[i];
      const lands = scripted ? scripted.some(c => c[0] === r && c[1] === row) : ctx.rand() < def.respinChance;
      if (lands) { const c = scripted?.find(c => c[0] === r && c[1] === row), t = tokenValue(col, ctx.rand, locked, c?.[2], !!scripted); locked[key(r, row)] = t.value; if (t.collector) kinds[key(r, row)] = 'collector'; fresh.push([r, row]); }
    }
    left = fresh.length ? 3 : left - 1; i++;
    steps.push({ type: 'hold', board: { ...locked }, ...(col ? { kinds: { ...kinds } } : {}), fresh, left, wins: [], total: 0 });
  }
  const award = round2(Object.values(locked).reduce((a, v) => a + v, 0) * ctx.stake * ctx.k);
  steps.push({ type: 'collect', board: { ...locked }, ...(col ? { kinds: { ...kinds } } : {}), full: Object.keys(locked).length === 15, wins: [{ kind: 'collect', count: Object.keys(locked).length, amount: award, mult: Object.values(locked).reduce((a, v) => a + v, 0) }], total: award });
  return finish(def, ctx, steps, true);
}

// ---------- Lucky Clover Link: three keys start a connected-clover respin ----------
function clovers(def, ctx, fx) {
  const a = fx?.base || drawGrid(ctx.strips, 3, ctx.rand);
  const wins = [...evalLines(def, a.grid, ctx.stake, ctx.k)];
  const keys = cellsOf(a.grid, 'key');
  const steps = [{ type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) }];
  if (keys.length < 3) return finish(def, ctx, steps);
  steps[0].trigger = true; steps[0].triggerCells = keys;
  const locked = { [key(2, 1)]: fx?.start ?? pickValue(ctx.rand) }, col = collectorOf(def, ctx), kinds = {};   // start token in the centre
  steps.push({ type: 'hold', board: { ...locked }, ...(col ? { kinds: {} } : {}), fresh: [[2, 1]], left: 3, start: [2, 1], wins: [], total: 0 });
  let left = 3, i = 0;
  const adj = (r, row) => [[r - 1, row], [r + 1, row], [r, row - 1], [r, row + 1]].filter(([x, y]) => x >= 0 && x < 5 && y >= 0 && y < 3);
  while (left > 0 && Object.keys(locked).length < 15) {
    const landed = {};
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) {
      if (locked[key(r, row)] != null) continue;
      const scripted = fx?.respins?.[i];
      const lands = scripted ? scripted.some(c => c[0] === r && c[1] === row) : ctx.rand() < def.respinChance;
      if (lands) { const f = scripted?.find(c => c[0] === r && c[1] === row)?.[2]; landed[key(r, row)] = f != null ? f : !scripted && col && ctx.rand() < col.chance ? 'C' : pickValue(ctx.rand); }
    }
    // keep only clovers joined orthogonally to the connected group (through other new clovers too)
    const fresh = []; let grew = true;
    while (grew) {
      grew = false;
      for (const k of Object.keys(landed)) {
        const [r, row] = k.split(',').map(Number);
        if (adj(r, row).some(([x, y]) => locked[key(x, y)] != null)) { const isC = landed[k] === 'C' && col; locked[k] = isC ? Math.min(col.cap, Object.values(locked).reduce((a, v) => a + v, 0)) : (landed[k] === 'C' ? pickValue(ctx.rand) : landed[k]); if (isC) kinds[k] = 'collector'; fresh.push([r, row]); delete landed[k]; grew = true; }
      }
    }
    const lost = Object.keys(landed).map(k => k.split(',').map(Number));
    left = fresh.length ? 3 : left - 1; i++;
    steps.push({ type: 'hold', board: { ...locked }, ...(col ? { kinds: { ...kinds } } : {}), fresh, lost, left, start: [2, 1], wins: [], total: 0 });
  }
  const m = Object.values(locked).reduce((a, v) => a + v, 0), award = round2(m * ctx.stake * ctx.k);
  steps.push({ type: 'collect', board: { ...locked }, ...(col ? { kinds: { ...kinds } } : {}), start: [2, 1], full: Object.keys(locked).length === 15, wins: [{ kind: 'collect', count: Object.keys(locked).length, amount: award, mult: m }], total: award });
  return finish(def, ctx, steps, true);
}

// ---------- Clover Stacks: three keys start three feature spins; full clover stacks lock as wild reels ----------
function stacks(def, ctx, fx) {
  const a = fx?.base || drawGrid(ctx.strips, 3, ctx.rand);
  const wins = evalLines(def, a.grid, ctx.stake, ctx.k);
  const steps = [{ type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) }];
  const keys = cellsOf(a.grid, 'key');
  if (keys.length < 3) return finish(def, ctx, steps);
  steps[0].trigger = true; steps[0].triggerCells = keys;
  let locked = [];
  for (let n = 0; n < 3; n++) {
    const d = fx?.spins?.[n] ? { grid: fx.spins[n], stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
    const grid = d.grid.map((c, r) => locked.includes(r) ? ['clover', 'clover', 'clover'] : c.slice());
    const fresh = [0, 1, 2, 3, 4].filter(r => !locked.includes(r) && grid[r].every(s => s === 'clover-coin'));
    locked = [...locked, ...fresh].sort();
    const view = grid.map((c, r) => locked.includes(r) ? ['clover', 'clover', 'clover'] : c);
    const w = evalLines(def, view, ctx.stake, ctx.k);
    steps.push({ type: 'feature', n: n + 1, of: 3, grid, view, heldReels: locked.filter(r => !fresh.includes(r)), expanded: locked.slice(), newly: fresh, wins: w, total: sum(w) });
  }
  return finish(def, ctx, steps, true);
}

const blankish = g => g;   // fixtures write grids directly
export const HOLDS = [
  {
    id: '40-golden-bells', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 40, label: '40 LINES', respinChance: 0.09, fsx: { collector: { chance: 0.05, cap: 120 } },
    symbols: { ...FRUITS, gbell: 'Value Bell' }, weights: { ...BASE, gbell: 5 }, entries: linePays(),
    feature: 'Value bells show an amount (a multiple of your stake). Six or more value bells anywhere start the Hold & Respin: the bells lock with their values and you get 3 respins. Every new bell locks and sets the respins back to 3.',
    ending: 'The bonus ends when the respins run out or all 15 positions hold a bell. A bell that lands during the respins can be a COLLECTOR: it locks with the sum of all values on the board at that moment (at most 120 times your stake). All bell values on the board are then paid once.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, legacy,
    fixtures: [
      { name: 'zero win, five bells (no trigger)', fx: { base: { grid: [['gbell', 'plum', 'lemon'], ['orange', 'gbell', 'melon'], ['gbell', 'cherry', 'grapes'], ['grapes', 'orange', 'gbell'], ['bell', 'gbell', 'plum']] }, values: [1, 1, 1, 1, 1] }, expect: { steps: 1, total: 0 } },
      { name: 'six bells, one refill, then exhaustion', fx: { base: { grid: [['gbell', 'plum', 'lemon'], ['orange', 'gbell', 'melon'], ['gbell', 'cherry', 'grapes'], ['grapes', 'orange', 'gbell'], ['gbell', 'gbell', 'plum']] }, values: [2, 1, 5, 3, 1, 10], respins: [[[0, 2, 4]], [], [], []] }, expect: { holdSteps: 4, collectMult: 26 } },
      { name: 'collector token locks with the sum of the board (22) and doubles it', fx: { base: { grid: [['gbell', 'plum', 'lemon'], ['orange', 'gbell', 'melon'], ['gbell', 'cherry', 'grapes'], ['grapes', 'orange', 'gbell'], ['gbell', 'gbell', 'plum']] }, values: [2, 1, 5, 3, 1, 10], respins: [[[0, 2, 'C']], [], [], []] }, expect: { holdSteps: 4, collectMult: 44, collectors: [22] } },
      { name: 'collector value is capped (six bells of 50 = 300, collector pays 120)', fx: { base: { grid: [['gbell', 'plum', 'lemon'], ['orange', 'gbell', 'melon'], ['gbell', 'cherry', 'grapes'], ['grapes', 'orange', 'gbell'], ['gbell', 'gbell', 'plum']] }, values: [50, 50, 50, 50, 50, 50], respins: [[[0, 2, 'C']], [], [], []] }, expect: { holdSteps: 4, collectMult: 420, collectors: [120] } },
      { name: 'full board ends the bonus at once', fx: { base: { grid: [['gbell', 'gbell', 'gbell'], ['gbell', 'gbell', 'gbell'], ['gbell', 'gbell', 'gbell'], ['gbell', 'gbell', 'gbell'], ['gbell', 'gbell', 'plum']] }, values: Array(14).fill(1), respins: [[[4, 2, 1]]] }, expect: { holdSteps: 1, full: true, collectMult: 15 } }
    ],
    play: (def, ctx) => bells(def, ctx), replay: (def, ctx, _g, fx) => bells(def, ctx, fx)
  },
  {
    id: 'lucky-clover-link', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 20, label: '20 LINES', respinChance: 0.16, fsx: { collector: { chance: 0.05, cap: 120 } },
    symbols: { ...FRUITS, key: 'Bonus Key (scatter)', 'clover-coin': 'Gold Coin' }, virtual: ['clover-coin'], weights: { ...BASE, key: 1 }, entries: linePays(),
    feature: 'Three or more Bonus Keys anywhere start Clover Link: a clover token with a value starts in the centre and you get 3 respins. A new clover stays only if it touches the group side by side (not diagonally), directly or through other new clovers; other clovers fade away. Each clover that joins the group sets the respins back to 3.',
    ending: 'The feature ends when the respins run out or the board is full. A clover that joins the group can be a COLLECTOR: it takes the sum of all values in the group at that moment (at most 120 times your stake). The values of all connected clovers are paid once.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, legacy,
    fixtures: [
      { name: 'zero win, two keys (no trigger)', fx: { base: { grid: [['key', 'plum', 'lemon'], ['orange', 'grapes', 'melon'], ['lemon', 'cherry', 'key'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']] } }, expect: { steps: 1, total: 0 } },
      { name: 'connected clover refreshes, diagonal one is lost', fx: { base: { grid: [['key', 'plum', 'lemon'], ['orange', 'key', 'melon'], ['lemon', 'cherry', 'key'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']] }, start: 5, respins: [[[3, 1, 2], [1, 0, 9]], [], [], []] }, expect: { collectMult: 7, lost: 1 } },
      { name: 'a connected collector clover takes the group sum (5) and a lost one is not collected', fx: { base: { grid: [['key', 'plum', 'lemon'], ['orange', 'key', 'melon'], ['lemon', 'cherry', 'key'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']] }, start: 5, respins: [[[3, 1, 'C'], [1, 0, 'C']], [], [], []] }, expect: { collectMult: 10, lost: 1, collectors: [5] } }
    ],
    play: (def, ctx) => clovers(def, ctx), replay: (def, ctx, _g, fx) => clovers(def, ctx, fx)
  },
  {
    id: 'clover-stacks', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 40, label: '40 LINES', wild: 'clover',
    stack: { 'clover-coin': 3 },
    symbols: { ...FRUITS, 'clover-coin': 'Gold Coin', key: 'Bonus Key (scatter)', clover: 'Clover Wild (feature only)' }, virtual: ['clover'], weights: { ...BASE, 'clover-coin': 6, key: 2 },
    entries: [...linePays(['clover']), { id: 'clover-coin', set: ['clover-coin'], subs: ['clover'], pays: { 3: 10, 4: 30, 5: 100 } }],
    feature: 'Three or more Bonus Keys anywhere start 3 feature spins. During the feature, a reel that lands a full stack of three clovers locks as a wild reel until the feature ends. A single clover, or a stack of two, stays an ordinary paying symbol. Every feature spin is paid.',
    ending: 'The feature always lasts exactly 3 spins.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, legacy,
    fixtures: [
      { name: 'zero win, no keys', fx: { base: { grid: [['clover-coin', 'plum', 'lemon'], ['orange', 'grapes', 'melon'], ['lemon', 'cherry', 'bell'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']] } }, expect: { steps: 1, total: 0 } },
      { name: 'full stack locks, a two-stack does not', fx: { base: { grid: [['key', 'plum', 'lemon'], ['orange', 'key', 'melon'], ['lemon', 'cherry', 'key'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']] }, spins: [
        [['plum', 'lemon', 'grapes'], ['clover-coin', 'clover-coin', 'clover-coin'], ['clover-coin', 'clover-coin', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']],
        [['plum', 'lemon', 'grapes'], ['x', 'x', 'x'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']],
        [['plum', 'lemon', 'grapes'], ['x', 'x', 'x'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]] }, expect: { lockedEnd: [1] } }
    ],
    play: (def, ctx) => stacks(def, ctx), replay: (def, ctx, _g, fx) => stacks(def, ctx, fx)
  }
];
void blankish; void evalScatters;
