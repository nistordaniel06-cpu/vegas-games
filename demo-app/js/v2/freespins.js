// Family: fixed-count free-spin features on 5×3 (Desert Scroll, Big Catch Reels, Midnight Diamonds).
// The base spin and every feature spin are steps of ONE round; the round is settled once.
// Feature steps: { type: 'feature', n, of, bar, grid, view?, wins, total, ...feature data }.
import { buildStrips, drawGrid, evalLines, evalScatters, evalWays, sum, round2 } from './core.js';

const fsStrips = new Map();
const featureStrips = def => { if (!fsStrips.has(def.id)) fsStrips.set(def.id, buildStrips({ ...def, id: def.id + ':feature', weights: def.featureWeights })); return fsStrips.get(def.id); };
const cellsOf = (grid, s) => grid.flatMap((col, r) => col.map((x, row) => x === s ? [r, row] : null).filter(Boolean));
const pickW = (w, rand) => { const all = Object.entries(w), tot = all.reduce((a, [, n]) => a + n, 0); let x = rand() * tot; for (const [s, n] of all) if ((x -= n) < 0) return s; return all[0][0]; };
const finish = (def, ctx, steps, feature = false) => ({ game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true, feature });
const SUITS = { 'suit-spade': 'Spade', 'suit-heart': 'Heart', 'suit-diamond': 'Diamond', 'suit-club': 'Club' };
const suitPays = p => Object.keys(SUITS).map(id => ({ id, set: [id], pays: p }));
const fill = (a, b, c, d, e) => [a, b, c, d, e].map(s => [s, s, s]);   // one symbol per reel: never a win
const FILL = fill('suit-club', 'suit-heart', 'suit-spade', 'suit-diamond', 'suit-club');
const put = (grid, cells) => { const g = grid.map(c => c.slice()); for (const [r, row, s] of cells) g[r][row] = s; return g; };

// base spin; scatter wins are paid on it, and enough scatters start the feature
function baseSpin(def, ctx, fx, evaluate) {
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const wins = [...evaluate(def, a.grid, ctx.stake, ctx.k), ...evalScatters(def, a.grid, ctx.stake, ctx.k)];
  const st = { type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) };
  const sc = cellsOf(a.grid, def.scatters[0].sym);
  if (sc.length >= 3) { st.trigger = true; st.triggerCells = sc; }
  return st;
}
const featureGrid = (def, ctx, fx, n) => fx?.spins ? { grid: fx.spins[n] || FILL, stops: null } : drawGrid(featureStrips(def), 3, ctx.rand);

// ---------- Desert Scroll ----------
// One ordinary animal is revealed at feature entry. On a feature spin, when that animal is on at least
// as many reels as its smallest award needs, it expands over those reels and pays on all 10 lines
// (positions need not be adjacent): a bonus award of stake × pay[reels], added to the ordinary line wins.
function desert(def, ctx, fx) {
  const steps = [baseSpin(def, ctx, fx, evalLines)];
  if (!steps[0].trigger) return finish(def, ctx, steps);
  const sym = fx?.pick || def.animals[Math.floor(ctx.rand() * def.animals.length)];
  steps[0].pick = sym;
  const e = def.entries.find(x => x.id === sym), need = Math.min(...Object.keys(e.pays).map(Number));
  for (let n = 0; n < def.spins; n++) {
    const { grid, stops } = featureGrid(def, ctx, fx, n);
    const wins = evalLines(def, grid, ctx.stake, ctx.k);
    const reels = grid.map((c, r) => c.includes(sym) ? r : -1).filter(r => r >= 0);
    let expand = [];
    if (reels.length >= need) {
      expand = reels; let c = reels.length; while (!e.pays[c]) c--;
      wins.push({ kind: 'expand', entry: sym, sym, count: reels.length, cells: reels.flatMap(r => [0, 1, 2].map(row => [r, row])), mult: e.pays[c] * def.lines, amount: round2(ctx.stake * e.pays[c] * ctx.k) });
    }
    steps.push({ type: 'feature', n: n + 1, of: def.spins, bar: `${def.symbols[sym].toUpperCase()} · SPINS LEFT ${def.spins - n - 1}`, pick: sym, grid, stops, expand, wins, total: sum(wins) });
  }
  return finish(def, ctx, steps, true);
}

// ---------- Big Catch Reels ----------
// Fishing spins: every fish shows a value (multiple of the stake). If at least one captain is on the
// screen, all visible fish are collected once (several captains still collect once). No captain, no collection.
function bigCatch(def, ctx, fx) {
  const steps = [baseSpin(def, ctx, fx, evalLines)];
  if (!steps[0].trigger) return finish(def, ctx, steps);
  const values = [...(fx?.values || [])], val = () => values.length ? values.shift() : +pickW(def.fishValues, ctx.rand);
  for (let n = 0; n < def.spins; n++) {
    const { grid, stops } = featureGrid(def, ctx, fx, n);
    const fish = cellsOf(grid, 'fish'), caps = cellsOf(grid, 'captain'), v = {};
    fish.forEach(([r, row]) => { v[r + ',' + row] = val(); });
    const wins = evalLines(def, grid, ctx.stake, ctx.k);
    if (caps.length && fish.length) {
      const m = round2(Object.values(v).reduce((a, b) => a + b, 0));
      wins.push({ kind: 'catch', count: fish.length, captains: caps.length, cells: [...fish, ...caps], mult: m, amount: round2(ctx.stake * m * ctx.k) });
    }
    steps.push({ type: 'feature', n: n + 1, of: def.spins, bar: `FISHING SPINS LEFT ${def.spins - n - 1}`, grid, stops, values: v, captains: caps, wins, total: sum(wins) });
  }
  return finish(def, ctx, steps, true);
}

// ---------- Midnight Diamonds ----------
// Night spins: every row that shows a diamond on reel 1 or reel 5 shows a diamond on BOTH outer reels.
// Ways are then counted once on the mirrored screen.
function midnight(def, ctx, fx) {
  const steps = [baseSpin(def, ctx, fx, evalWays)];
  if (!steps[0].trigger) return finish(def, ctx, steps);
  for (let n = 0; n < def.spins; n++) {
    const { grid, stops } = featureGrid(def, ctx, fx, n);
    const rows = [0, 1, 2].filter(row => grid[0][row] === 'm-diamond' || grid[4][row] === 'm-diamond');
    const mirrored = rows.flatMap(row => [[0, row], [4, row]]).filter(([r, row]) => grid[r][row] !== 'm-diamond');
    const view = put(grid, mirrored.map(([r, row]) => [r, row, 'm-diamond']));
    const wins = evalWays(def, view, ctx.stake, ctx.k);
    steps.push({ type: 'feature', n: n + 1, of: def.spins, bar: `NIGHT SPINS LEFT ${def.spins - n - 1}`, grid, view, stops, mirrored, wins, total: sum(wins) });
  }
  return finish(def, ctx, steps, true);
}

const legacy = 'Retired from the old shell for this title: dollar scatter, the shared x3 free spins and Buy Bonus. Kept: Gamble x2 after any round win, including feature rounds, and jackpot eligibility.';
const features = { gamble: true, jackpot: true, gambleAfterFeature: true };

// Desert Scroll fixtures
const DS1 = put(FILL, [[0, 0, 'scroll'], [2, 1, 'scroll'], [4, 2, 'scroll']]);
const DSF1 = put(FILL, [[0, 1, 'd-falcon'], [2, 0, 'd-falcon'], [4, 2, 'd-falcon']]);   // falcon on reels 1, 3, 5
const DSF2 = put(FILL, [[1, 1, 'd-falcon'], [3, 0, 'd-falcon']]);                         // only 2 reels: no expansion
// Big Catch fixtures
const BC1 = put(FILL, [[1, 0, 'buoy'], [2, 2, 'buoy'], [3, 1, 'buoy']]);
const BCF1 = put(FILL, [[0, 0, 'fish'], [1, 2, 'fish'], [3, 1, 'fish'], [4, 1, 'captain']]);
const BCF2 = put(FILL, [[0, 1, 'fish'], [2, 0, 'fish'], [1, 1, 'captain'], [3, 2, 'captain']]);
const BCF3 = put(FILL, [[0, 2, 'fish'], [2, 1, 'fish'], [4, 0, 'fish']]);
// Midnight fixtures
const MD1 = put(FILL, [[0, 0, 'moon'], [2, 1, 'moon'], [4, 2, 'moon']]);
const MDF1 = put(FILL, [[0, 0, 'm-diamond'], [1, 1, 'm-diamond'], [2, 0, 'm-diamond'], [4, 2, 'm-diamond']]);

export const FREESPINS = [
  {
    id: 'desert-scroll', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 10, label: '10 LINES', spins: 8,
    symbols: { 'd-falcon': 'Pharaoh', 'd-camel': 'Explorer', 'd-scarab': 'Scarab', 'd-fox': 'Jackal God', 'suit-spade': 'A', 'suit-heart': 'K', 'suit-diamond': 'Q', 'suit-club': '10', scroll: 'Eye of Horus (scatter)' },
    animals: ['d-falcon', 'd-camel', 'd-scarab', 'd-fox'],
    weights: { 'd-falcon': 3, 'd-camel': 4, 'd-scarab': 5, 'd-fox': 5, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8, scroll: 2 },
    featureWeights: { 'd-falcon': 4, 'd-camel': 5, 'd-scarab': 6, 'd-fox': 6, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8 },
    entries: [
      { id: 'd-falcon', set: ['d-falcon'], pays: { 2: 2, 3: 20, 4: 100, 5: 500 } }, { id: 'd-camel', set: ['d-camel'], pays: { 3: 15, 4: 60, 5: 250 } },
      { id: 'd-scarab', set: ['d-scarab'], pays: { 3: 10, 4: 40, 5: 150 } }, { id: 'd-fox', set: ['d-fox'], pays: { 3: 10, 4: 40, 5: 150 } },
      ...suitPays({ 3: 5, 4: 15, 5: 50 })
    ],
    scatters: [{ id: 'scroll', sym: 'scroll', name: 'Scroll', pays: { 3: 2, 4: 10, 5: 50 } }],
    feature: 'Three or more Eyes of Horus anywhere pay a scatter award and start 8 free spins. At the start one high symbol (Pharaoh, Explorer, Scarab or Jackal God) is revealed and stays chosen for all 8 spins. On a free spin, when the chosen symbol lands on enough reels for an award (2 reels for the Pharaoh, 3 for the others), it expands over those whole reels and pays on all 10 lines, even when the reels are not next to each other. This bonus award is added to the normal line wins.',
    ending: 'The feature always lasts 8 spins; Eyes of Horus do not land during it, so it cannot restart. The whole feature belongs to the triggering round and is settled once.',
    features, legacy,
    fixtures: [
      { name: 'zero win, two scrolls (no trigger)', fx: { base: put(FILL, [[0, 0, 'scroll'], [3, 1, 'scroll']]) }, expect: { steps: 1, total: 0 } },
      { name: 'Falcon chosen: expands on reels 1, 3, 5; two reels on the next spin also expand', example: true, fx: { base: DS1, pick: 'd-falcon', spins: [DSF1, DSF2] }, expect: { featureSteps: 8, wins: ['S:scroll:3', 'E:d-falcon:3', 'E:d-falcon:2'] } },
      { name: 'Camel chosen: falcons on three reels pay nothing extra', fx: { base: DS1, pick: 'd-camel', spins: [DSF1] }, expect: { featureSteps: 8, wins: ['S:scroll:3'] } }
    ],
    play: (def, ctx) => desert(def, ctx), replay: (def, ctx, _g, fx) => desert(def, ctx, fx)
  },
  {
    id: 'big-catch-reels', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 10, label: '10 LINES', spins: 8,
    symbols: { 'f-boat': 'Off-road Truck', 'f-rod': 'Fishing Rod', 'f-tackle': 'Tackle Box', fish: 'Bass', 'suit-spade': 'A', 'suit-heart': 'K', 'suit-diamond': 'Q', 'suit-club': '10', buoy: 'Leaping Bass (scatter)', captain: 'Fisherman (fishing spins only)' },
    virtual: ['captain'],
    weights: { 'f-boat': 3, 'f-rod': 4, 'f-tackle': 5, fish: 6, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8, buoy: 2 },
    featureWeights: { 'f-boat': 3, 'f-rod': 4, 'f-tackle': 5, fish: 10, 'suit-spade': 7, 'suit-heart': 7, 'suit-diamond': 7, 'suit-club': 7, captain: 2 },
    fishValues: { 0.2: 30, 0.5: 25, 1: 18, 2: 12, 5: 6, 10: 3, 25: 1 },
    entries: [
      { id: 'f-boat', set: ['f-boat'], pays: { 3: 20, 4: 80, 5: 400 } }, { id: 'f-rod', set: ['f-rod'], pays: { 3: 15, 4: 50, 5: 200 } },
      { id: 'f-tackle', set: ['f-tackle'], pays: { 3: 10, 4: 30, 5: 100 } }, { id: 'fish', set: ['fish'], pays: { 3: 5, 4: 20, 5: 100 } },
      ...suitPays({ 3: 4, 4: 10, 5: 40 })
    ],
    scatters: [{ id: 'buoy', sym: 'buoy', name: 'Buoy', pays: { 3: 2, 4: 10, 5: 50 } }],
    feature: 'Three or more Leaping Bass scatters anywhere pay a scatter award and start 8 fishing spins. During fishing spins every bass shows a value (a multiple of your stake). When the fisherman lands, all bass visible on that spin are collected and paid once; two or more fishermen on the same spin still collect once. Bass on a spin without a fisherman pay no collection.',
    ending: 'The feature always lasts 8 spins and cannot restart. Line wins are paid on every fishing spin too. The feature belongs to the triggering round and is settled once.',
    features, legacy,
    fixtures: [
      { name: 'zero win, two buoys (no trigger)', fx: { base: put(FILL, [[1, 0, 'buoy'], [4, 2, 'buoy']]) }, expect: { steps: 1, total: 0 } },
      { name: 'captain collects 3 fish; two captains collect once; fish without captain pay nothing', fx: { base: BC1, spins: [BCF1, BCF2, BCF3], values: [1, 2, 5, 10, 0.5, 25, 25, 25] }, expect: { featureSteps: 8, wins: ['S:buoy:3', 'K:catch:3', 'K:catch:2'], catchMults: [8, 10.5] } }
    ],
    play: (def, ctx) => bigCatch(def, ctx), replay: (def, ctx, _g, fx) => bigCatch(def, ctx, fx)
  },
  {
    id: 'midnight-diamonds', version: 2, family: 'ways', board: { reels: 5, rows: 3 }, lines: 0, ways: 243, waysDiv: 50, label: '243 WAYS', spins: 4,
    symbols: { 'm-diamond': 'Midnight Diamond', 'm-owl': 'Ruby Ring', 'm-lantern': 'Midnight Hourglass', 'm-rose': 'Ruby Heart', ...SUITS, moon: 'Moon (scatter)' },
    weights: { 'm-diamond': 3, 'm-owl': 4, 'm-lantern': 5, 'm-rose': 5, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8, moon: 2 },
    featureWeights: { 'm-diamond': 5, 'm-owl': 4, 'm-lantern': 5, 'm-rose': 5, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8 },
    entries: [
      { id: 'm-diamond', set: ['m-diamond'], pays: { 3: 10, 4: 40, 5: 120 } }, { id: 'm-owl', set: ['m-owl'], pays: { 3: 6, 4: 20, 5: 80 } },
      { id: 'm-lantern', set: ['m-lantern'], pays: { 3: 5, 4: 15, 5: 50 } }, { id: 'm-rose', set: ['m-rose'], pays: { 3: 4, 4: 12, 5: 40 } },
      ...suitPays({ 3: 2, 4: 5, 5: 15 })
    ],
    scatters: [{ id: 'moon', sym: 'moon', name: 'Moon', pays: { 3: 2, 4: 10, 5: 50 } }],
    howWin: 'There are no lines: a win is the same symbol on adjacent reels starting from reel 1, in any row. Every different path through matching positions is one way (up to 3×3×3×3×3 = 243). The award is the symbol pay × the number of ways; each path is counted once.',
    feature: 'Three or more moons anywhere pay a scatter award and start 4 night spins. On every night spin the two outer reels mirror each other\'s diamonds: any row with a diamond on reel 1 or reel 5 shows a diamond on both. The mirrored diamonds are marked before the ways are counted.',
    ending: 'The feature always lasts 4 spins; moons do not land during it. The feature belongs to the triggering round and is settled once.',
    features, legacy,
    fixtures: [
      { name: 'zero win, two moons (no trigger)', fx: { base: put(FILL, [[0, 1, 'moon'], [2, 2, 'moon']]) }, expect: { steps: 1, total: 0 } },
      { name: 'mirrored diamonds make 2 ways of 3 on the first night spin', fx: { base: MD1, spins: [MDF1] }, expect: { featureSteps: 4, mirrored: 2, wins: ['S:moon:3', 'W:m-diamond:3'], ways: [2] } }
    ],
    play: (def, ctx) => midnight(def, ctx), replay: (def, ctx, _g, fx) => midnight(def, ctx, fx)
  }
];
