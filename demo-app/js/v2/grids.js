// Family: tumbling grids (pay-anywhere and clusters) on boards other than 5×3.
// A round is the spin plus one 'tumble' step per collapse: each step carries the full grid shown,
// the cells removed from the previous screen, how many new symbols dropped into each reel, and the
// wins on that screen. Thunder Peak adds a final 'meter' step that applies the multiplier once.
import { drawGrid, sum, round2 } from './core.js';

const MAX_TUMBLES = 40;
// highest tier reached by a count (tiers are minimum counts)
export const tierOf = (pays, n) => { let t = null; for (const c of Object.keys(pays).map(Number).sort((a, b) => a - b)) if (n >= c) t = c; return t; };
const pickW = (w, rand) => { const all = Object.entries(w), tot = all.reduce((a, [, n]) => a + n, 0); let x = rand() * tot; for (const [s, n] of all) if ((x -= n) < 0) return s; return all[0][0]; };
const pickOrb = (def, rand) => +pickW(def.orbValues, rand);

// Eight or more of a symbol anywhere: pays by total count (multiple of the total stake).
export function evalAnywhere(def, cols, stake, k) {
  const at = {};
  cols.forEach((col, r) => col.forEach((c, row) => { (at[c.s] ||= []).push([r, row]); }));
  const wins = [];
  for (const e of def.entries) {
    const cells = at[e.id] || [], t = tierOf(e.pays, cells.length);
    if (t) wins.push({ kind: 'anywhere', entry: e.id, sym: e.id, count: cells.length, tier: t, cells, mult: e.pays[t], amount: round2(stake * e.pays[t] * k) });
  }
  return wins;
}
// Orthogonally connected groups of one fruit (diagonal contact never joins a group).
export function evalClusters(def, cols, stake, k) {
  const R = cols.length, H = cols[0].length, seen = new Set(), wins = [];
  const pays = Object.fromEntries(def.entries.map(e => [e.id, e]));
  for (let r = 0; r < R; r++) for (let row = 0; row < H; row++) {
    const s = cols[r][row].s, e = pays[s];
    if (!e || seen.has(r + ',' + row)) continue;
    const cells = [], todo = [[r, row]]; seen.add(r + ',' + row);
    while (todo.length) {
      const [x, y] = todo.pop(); cells.push([x, y]);
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (a < 0 || a >= R || b < 0 || b >= H || seen.has(a + ',' + b) || cols[a][b].s !== s) continue;
        seen.add(a + ',' + b); todo.push([a, b]);
      }
    }
    const t = tierOf(e.pays, cells.length);
    if (t) wins.push({ kind: 'cluster', entry: s, sym: s, count: cells.length, tier: t, cells: cells.sort((p, q) => p[0] - q[0] || p[1] - q[1]), mult: e.pays[t], amount: round2(stake * e.pays[t] * k) });
  }
  return wins;
}

// Spin, then remove every paying cell together, let the rest fall, refill from the top and pay again
// until a screen has no award. fx (fixtures): { grids: [every screen in order], values: [orb values] }.
export function tumbleRound(def, ctx, evaluate, fx) {
  const H = def.board.rows, replay = fx?.grids, values = [...(fx?.values || [])];
  const orbVal = () => values.length ? values.shift() : pickOrb(def, ctx.rand);
  const first = replay ? { grid: replay[0], stops: null } : drawGrid(ctx.strips, H, ctx.rand);
  let meter = 0;
  const cell = s => { const c = { s }; if (s === def.orb) { c.v = orbVal(); meter += c.v; } return c; };
  let cols = first.grid.map(col => col.map(cell));
  const steps = [];
  let removed = null, drops = null;
  for (let i = 0; ; i++) {
    const wins = evaluate(def, cols, ctx.stake, ctx.k);
    const st = { type: i ? 'tumble' : 'spin', grid: cols.map(c => c.map(x => x.s)), wins, total: sum(wins) };
    if (!i) st.stops = first.stops; else { st.n = i; st.removed = removed; st.drops = drops; }
    if (def.orb) { st.values = {}; cols.forEach((col, r) => col.forEach((c, row) => { if (c.v != null) st.values[r + ',' + row] = c.v; })); st.meter = meter; }
    steps.push(st);
    if (!wins.length || i >= MAX_TUMBLES) break;
    const rm = new Set(wins.flatMap(w => w.cells.map(c => c.join(','))));
    removed = [...rm].map(x => x.split(',').map(Number)); drops = [];
    cols = cols.map((col, r) => {
      const kept = col.filter((_, row) => !rm.has(r + ',' + row)), n = H - kept.length;
      drops.push(n);
      let top;
      if (replay) {
        const next = replay[i + 1];
        if (!next) throw new Error(`fixture ${def.id}: screen ${i + 2} missing`);
        if (next[r].slice(n).join() !== kept.map(x => x.s).join()) throw new Error(`fixture ${def.id}: screen ${i + 2} reel ${r + 1} does not follow the collapse`);
        top = next[r].slice(0, n);
      } else top = Array.from({ length: n }, () => pickW(def.fill, ctx.rand));
      return [...top.map(cell), ...kept];
    });
  }
  const sub = round2(steps.reduce((a, s) => a + s.total, 0));
  if (def.orb && sub > 0 && meter > 0) {   // the meter multiplies the chain subtotal once
    const last = steps[steps.length - 1], amount = round2(sub * meter - sub);
    steps.push({ type: 'meter', grid: last.grid, values: last.values, meter, base: sub, wins: [{ kind: 'meter', mult: meter, base: sub, amount }], total: amount });
  }
  return { game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true, feature: steps.some(s => s.type === 'meter') };
}

// Fixture helper: the next screen after removing `cells` and dropping `fill[r]` (top → bottom) into each reel.
export function collapse(grid, cells, fill) {
  const rm = new Set(cells.map(c => c.join(',')));
  return grid.map((col, r) => { const kept = col.filter((_, row) => !rm.has(r + ',' + row)); const need = col.length - kept.length, add = (fill[r] || []).slice(0, need); if (add.length !== need) throw new Error(`collapse: reel ${r + 1} needs ${need}`); return [...add, ...kept]; });
}
const cellsOf = (grid, s) => grid.flatMap((col, r) => col.map((x, row) => x === s ? [r, row] : null).filter(Boolean));
const tiers = (base, ks) => Object.fromEntries(ks.map((c, i) => [c, base[i]]));

// ---------- Candy Cascade ----------
const CANDY = { 'c-heart': 'Ruby Heart', 'c-gem': 'Blue Drop', 'c-star': 'Violet Star', 'c-wrap': 'Wrapped Toffee', 'c-swirl': 'Swirl Pop', 'c-gummy': 'Orange Gummy', 'c-drop': 'Lime Drop', 'c-bean': 'Lemon Bean' };
const CT = [8, 10, 12, 15];
const candyEntries = [
  ['c-heart', [6, 15, 40, 120]], ['c-gem', [4, 10, 25, 60]], ['c-star', [3, 6, 15, 40]], ['c-wrap', [2, 4, 10, 25]],
  ['c-swirl', [1, 2, 5, 12]], ['c-gummy', [0.8, 1.5, 4, 10]], ['c-drop', [0.6, 1.2, 3, 8]], ['c-bean', [0.5, 1, 2.5, 6]]
].map(([id, p]) => ({ id, set: [id], pays: tiers(p, CT) }));
const candyW = { 'c-bean': 12, 'c-drop': 12, 'c-gummy': 11, 'c-swirl': 11, 'c-wrap': 10, 'c-star': 9, 'c-gem': 8, 'c-heart': 7 };
const C0 = [
  ['c-bean', 'c-drop', 'c-gummy', 'c-swirl', 'c-wrap'], ['c-star', 'c-gem', 'c-heart', 'c-bean', 'c-drop'], ['c-gummy', 'c-swirl', 'c-wrap', 'c-star', 'c-gem'],
  ['c-heart', 'c-bean', 'c-drop', 'c-gummy', 'c-swirl'], ['c-wrap', 'c-star', 'c-gem', 'c-heart', 'c-bean'], ['c-drop', 'c-gummy', 'c-swirl', 'c-wrap', 'c-star']
];
// 9 lemon beans, then a second screen with 8 swirls, then nothing
const C1 = [
  ['c-bean', 'c-drop', 'c-bean', 'c-swirl', 'c-wrap'], ['c-bean', 'c-gem', 'c-heart', 'c-bean', 'c-drop'], ['c-gummy', 'c-bean', 'c-wrap', 'c-star', 'c-gem'],
  ['c-heart', 'c-bean', 'c-drop', 'c-gummy', 'c-bean'], ['c-wrap', 'c-star', 'c-bean', 'c-heart', 'c-gummy'], ['c-drop', 'c-gummy', 'c-swirl', 'c-wrap', 'c-bean']
];
const C1b = collapse(C1, cellsOf(C1, 'c-bean'), [['c-swirl', 'c-swirl', 'c-swirl'], ['c-swirl', 'c-swirl'], ['c-swirl'], ['c-swirl', 'c-gem'], ['c-star'], ['c-swirl']]);
const C1c = collapse(C1b, cellsOf(C1b, 'c-swirl'), [['c-gem', 'c-drop', 'c-heart', 'c-gummy'], ['c-wrap', 'c-star'], ['c-drop'], ['c-gem', 'c-wrap'], [], ['c-heart', 'c-drop']]);

// ---------- Thunder Peak ----------
const STORM = { 't-bolt': 'Gold Bolt', 't-peak': 'Storm Peak', 't-cloud': 'Thundercloud', 't-violet': 'Violet Rune', 't-blue': 'Blue Rune', 't-green': 'Green Rune', 't-amber': 'Amber Rune' };
const stormEntries = [
  ['t-bolt', [8, 20, 50, 150]], ['t-peak', [4, 10, 25, 60]], ['t-cloud', [2.5, 6, 15, 40]],
  ['t-violet', [1.2, 2.5, 6, 15]], ['t-blue', [1, 2, 5, 12]], ['t-green', [0.8, 1.5, 4, 10]], ['t-amber', [0.6, 1.2, 3, 8]]
].map(([id, p]) => ({ id, set: [id], pays: tiers(p, CT) }));
const stormW = { 't-amber': 26, 't-green': 26, 't-blue': 24, 't-violet': 24, 't-cloud': 22, 't-peak': 20, 't-bolt': 18 };
const T0 = [
  ['t-amber', 'orb', 't-blue', 't-violet', 't-cloud'], ['t-peak', 't-bolt', 't-amber', 't-green', 't-blue'], ['t-violet', 't-cloud', 't-peak', 't-bolt', 't-amber'],
  ['t-green', 't-blue', 't-violet', 't-cloud', 't-peak'], ['t-bolt', 't-amber', 'orb', 't-blue', 't-violet'], ['t-cloud', 't-peak', 't-bolt', 't-amber', 't-green']
];
const T1 = [
  ['t-amber', 'orb', 't-amber', 't-violet', 't-cloud'], ['t-amber', 't-bolt', 't-amber', 't-green', 't-blue'], ['t-violet', 't-amber', 't-peak', 't-bolt', 't-amber'],
  ['t-green', 't-blue', 't-violet', 't-cloud', 't-peak'], ['t-bolt', 't-amber', 'orb', 't-blue', 't-violet'], ['t-cloud', 't-peak', 't-bolt', 't-amber', 't-green']
];
const T1b = collapse(T1, cellsOf(T1, 't-amber'), [['t-blue', 't-green'], ['orb', 't-peak'], ['t-cloud', 't-blue'], [], ['t-green'], ['t-violet']]);

// ---------- Fruit Fiesta ----------
const FIESTA = { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Cantaloupe', starfruit: 'Starfruit' };
const FT = [5, 6, 7, 8, 10, 12, 15, 20];
const fiestaEntries = [
  ['starfruit', [2, 3, 5, 8, 15, 30, 80, 250]], ['melon', [1, 1.5, 2.5, 4, 8, 15, 40, 120]], ['grapes', [0.6, 1, 1.5, 2.5, 5, 10, 25, 80]],
  ['plum', [0.4, 0.6, 1, 1.5, 3, 6, 15, 50]], ['orange', [0.3, 0.5, 0.8, 1.2, 2.5, 5, 12, 40]], ['lemon', [0.25, 0.4, 0.6, 1, 2, 4, 10, 30]], ['cherry', [0.2, 0.3, 0.5, 0.8, 1.5, 3, 8, 25]]
].map(([id, p]) => ({ id, set: [id], pays: tiers(p, FT) }));
const fiestaW = { cherry: 16, lemon: 15, orange: 14, plum: 13, grapes: 11, melon: 8, starfruit: 5 };
const F = 'cherry lemon orange plum grapes melon starfruit'.split(' ');
const fgrid = rows => Array.from({ length: 7 }, (_, r) => rows.map(line => line[r]));
const ab = s => ({ c: 'cherry', l: 'lemon', o: 'orange', p: 'plum', g: 'grapes', m: 'melon', s: 'starfruit' })[s];
const fr = text => fgrid(text.trim().split(/\s+/).map(line => [...line].map(ab)));   // 7 text rows, 7 letters each
// diagonal staircase of plums: touching only at corners, never a cluster
const F0 = fr(`
  pclogms
  lpcgmos
  oglpmsc
  gmolpcs
  mscolpg
  socmglp
  clsogmo`);
// one 6-grape cluster + a separate 5-lemon cluster
const F1 = fr(`
  ggmlllc
  gocplms
  ggsplom
  gmocsml
  smoclpc
  pclmoso
  mscpocp`);
const F1b = collapse(F1, [...[[0, 0], [1, 0], [0, 1], [0, 2], [1, 2], [0, 3]], ...[[3, 0], [4, 0], [5, 0], [4, 1], [4, 2]]], [['p', 'm', 'c', 'o'].map(ab), ['s', 'c'].map(ab), [], ['o'].map(ab), ['m', 's', 'c'].map(ab), ['p'].map(ab), []]);

const legacyGrid = 'Retired from the old shell for this title: dollar scatter, free spins and Buy Bonus. Kept: Gamble x2 after a round win (the whole tumble chain is one win) and jackpot eligibility.';
const base = { version: 2, family: 'grid', lines: 0, payBasis: 'stake', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, legacy: legacyGrid };

export const GRIDS = [
  {
    ...base, id: 'candy-cascade', board: { reels: 6, rows: 5 }, label: '6×5 · PAY ANYWHERE',
    symbols: CANDY, weights: candyW, fill: candyW, entries: candyEntries, minCount: 8,
    howWin: 'Eight or more of the same candy anywhere on the 6×5 board win, whatever their position. The award depends on how many there are (8–9, 10–11, 12–14 or 15+) and is a multiple of your total stake. Different candies win at the same time and are added.',
    feature: 'Tumble: all winning candies are removed together, the remaining candies fall down and new candies drop in from the top. The new screen is paid again. This repeats as long as a screen wins; the display shows every tumble and the running total.',
    ending: 'The round ends on the first screen without a win. All tumble wins are added and paid once.',
    fixtures: [
      { name: 'zero win (no candy reaches 8)', grids: [C0], expect: { steps: 1, total: 0 } },
      { name: 'nine lemon beans, then nine swirls, then no win', grids: [C1, C1b, C1c], expect: { tumbles: 2, wins: ['A:c-bean:9', 'A:c-swirl:9'] } }
    ],
    play: (def, ctx) => tumbleRound(def, ctx, evalAnywhere), replay: (def, ctx, grids, fx) => tumbleRound(def, ctx, evalAnywhere, { grids, values: fx?.values })
  },
  {
    ...base, id: 'thunder-peak', board: { reels: 6, rows: 5 }, label: '6×5 · PAY ANYWHERE', orb: 'orb',
    symbols: { ...STORM, orb: 'Lightning Orb' }, weights: { ...stormW, orb: 1 }, fill: { ...stormW, orb: 1 }, entries: stormEntries, minCount: 8,
    orbValues: { 2: 60, 3: 30, 4: 15, 5: 10, 10: 4, 25: 1 },
    howWin: 'Eight or more of the same symbol anywhere on the 6×5 board win. The award depends on the count (8–9, 10–11, 12–14 or 15+) and is a multiple of your total stake. Lightning Orbs never pay by themselves.',
    feature: 'Tumble chains work like this: winning symbols are removed, the rest fall, new ones drop in and the screen is paid again. Every Lightning Orb that lands during the round adds its value (x2 to x25) to the multiplier meter. When the chain ends with a win, the chain total is multiplied once by the meter.',
    ending: 'The round ends on the first screen without a win. Orbs on a round without any win pay nothing; the meter resets every round.',
    fixtures: [
      { name: 'two orbs but no win: orbs alone pay zero', grids: [T0], fx: { values: [5, 10] }, expect: { steps: 1, total: 0, meter: 15 } },
      { name: 'eight ambers with orbs x3 and x2, one tumble adds orb x5, meter x10 applied once', grids: [T1, T1b], fx: { values: [3, 2, 5] }, expect: { tumbles: 1, meter: 10, wins: ['A:t-amber:8'] } }
    ],
    play: (def, ctx) => tumbleRound(def, ctx, evalAnywhere), replay: (def, ctx, grids, fx) => tumbleRound(def, ctx, evalAnywhere, { grids, values: fx?.values })
  },
  {
    ...base, id: 'fruit-fiesta', board: { reels: 7, rows: 7 }, label: '7×7 · CLUSTERS',
    symbols: FIESTA, weights: fiestaW, fill: fiestaW, entries: fiestaEntries, minCount: 5,
    howWin: 'Five or more matching fruits that touch side by side (up, down, left or right) form a cluster and win. Fruits that touch only at a corner are not connected. The award depends on the cluster size (5, 6, 7, 8, 10, 12, 15 or 20+) and is a multiple of your total stake. Separate clusters are paid separately, even of the same fruit.',
    feature: 'Collapse: winning clusters are cleared, the fruits above fall down, new fruits refill the board from the top and the new screen is paid again, until no cluster is left.',
    ending: 'The round ends on the first screen without a cluster. All wins of the round are added and paid once.',
    fixtures: [
      { name: 'zero win: plums touching only diagonally', grids: [F0], expect: { steps: 1, total: 0 } },
      { name: 'separate 6-grape and 5-lemon clusters, one collapse', grids: [F1, F1b], expect: { tumbles: 1, wins: ['C:grapes:6', 'C:lemon:5'] } }
    ],
    play: (def, ctx) => tumbleRound(def, ctx, evalClusters), replay: (def, ctx, grids, fx) => tumbleRound(def, ctx, evalClusters, { grids, values: fx?.values })
  }
];
