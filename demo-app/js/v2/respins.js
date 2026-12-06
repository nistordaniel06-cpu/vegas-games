// Family: expanding wilds and respins (5×3 fixed lines). Rounds have several steps; each step
// carries the exact grid shown, what is held, which reels are expanded, and its own paid wins.
import { drawGrid, evalLines, sum, round2 } from './core.js';

const FRUITS = { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon', bell: 'Golden Bell', seven: 'Red 7' };
const W = (wild, extra = {}) => [0, 1, 2, 3, 4].map(r => ({ cherry: 6, lemon: 6, orange: 6, plum: 6, grapes: 4, melon: 4, bell: 3, seven: 2, ...extra, ...(wild && r >= 1 && r <= 3 ? wild : {}) }));
const pays = (wild) => [
  { id: 'seven', set: ['seven'], subs: [wild], pays: { 3: 50, 4: 200, 5: 1000 } },
  { id: 'bell', set: ['bell'], subs: [wild], pays: { 3: 25, 4: 100, 5: 300 } },
  { id: 'grapes', set: ['grapes'], subs: [wild], pays: { 3: 15, 4: 50, 5: 150 } },
  { id: 'melon', set: ['melon'], subs: [wild], pays: { 3: 15, 4: 50, 5: 150 } },
  ...['cherry', 'lemon', 'orange', 'plum'].map(s => ({ id: s, set: [s], subs: [wild], pays: { 3: 5, 4: 20, 5: 50 } }))
];
const legacy = 'Retired from the old shell for this title: dollar scatter, free spins and Buy Bonus. Kept: Gamble x2 after a round win and jackpot eligibility.';
const expandReel = (grid, r, wild) => grid.map((c, i) => i === r ? c.map(() => wild) : c.slice());
const step = (def, ctx, type, grid, view, extra) => { const wins = evalLines(def, view, ctx.stake, ctx.k); return { type, grid, view, wins, total: sum(wins), ...extra }; };
const done = (def, ctx, steps) => ({ game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true });

// Royal Crown 40: a crown on reel 2, 3 or 4 is wild and expands to a full wild reel only if that
// raises the line award. The best set of expansions is chosen (fewest reels on a tie).
function royal(def, ctx, fixed) {
  const { grid, stops } = fixed || drawGrid(ctx.strips, 3, ctx.rand);
  const crowns = [1, 2, 3].filter(r => grid[r].includes('crown'));
  let best = null;
  for (let m = 0; m < 1 << crowns.length; m++) {
    const exp = crowns.filter((_, i) => m >> i & 1);
    const view = exp.reduce((g, r) => expandReel(g, r, 'crown'), grid);
    const s = step(def, ctx, 'spin', grid, view, { stops, expanded: exp });
    if (!best || s.total > best.total || (s.total === best.total && exp.length < best.expanded.length)) best = s;
  }
  return done(def, ctx, [best]);
}

// Star Burst 20: a nova on reel 2, 3 or 4 expands to a full wild reel, stays locked, and gives a
// respin of the other reels. A respin only follows a newly expanded reel; at most 3 expansions.
function starburst(def, ctx, fixed) {
  const steps = []; let locked = [];
  let { grid, stops } = fixed?.[0] || drawGrid(ctx.strips, 3, ctx.rand);
  for (let i = 0; ; i++) {
    const fresh = [1, 2, 3].filter(r => !locked.includes(r) && grid[r].includes('nova'));
    const now = [...locked, ...fresh].slice(0, 3);
    const view = now.reduce((g, r) => expandReel(g, r, 'nova'), grid);
    steps.push(step(def, ctx, i ? 'respin' : 'spin', grid, view, { stops, expanded: now, newly: fresh, heldReels: locked.slice() }));
    if (!fresh.length || now.length >= 3) break;
    locked = now;
    const d = fixed?.[i + 1] || drawGrid(ctx.strips, 3, ctx.rand);
    grid = d.grid.map((c, r) => locked.includes(r) ? view[r].slice() : c); stops = d.stops;
  }
  return done(def, ctx, steps);
}

// Diamond Fortune: a diamond wild on reel 3 holds reel 3 for one free respin of the other reels.
// Both screens are scored; the held diamond cannot trigger another respin.
function diamond(def, ctx, fixed) {
  const a = fixed?.[0] || drawGrid(ctx.strips, 3, ctx.rand), steps = [step(def, ctx, 'spin', a.grid, a.grid, { stops: a.stops })];
  if (a.grid[2].includes('diamond')) {
    const b = fixed?.[1] || drawGrid(ctx.strips, 3, ctx.rand), g = b.grid.map((c, r) => r === 2 ? a.grid[2].slice() : c);
    steps.push(step(def, ctx, 'respin', g, g, { stops: b.stops, heldReels: [2] }));
  }
  return done(def, ctx, steps);
}

// Cherry Inferno: a winning cherry line ignites its cherry positions for one free replay; those
// cherries stay, every other position spins again. Several cherry lines hold their union once.
function inferno(def, ctx, fixed) {
  const a = fixed?.[0] || drawGrid(ctx.strips, 3, ctx.rand), first = step(def, ctx, 'spin', a.grid, a.grid, { stops: a.stops });
  const marks = []; const seen = new Set();
  for (const w of first.wins) if (w.entry === 'cherry') for (const c of w.cells) if (!seen.has(c.join())) { seen.add(c.join()); marks.push(c); }
  const steps = [first];
  if (marks.length) {
    first.ignite = marks;
    const b = fixed?.[1] || drawGrid(ctx.strips, 3, ctx.rand), g = b.grid.map(c => c.slice());
    marks.forEach(([r, row]) => { g[r][row] = 'cherry'; });
    steps.push(step(def, ctx, 'replay', g, g, { stops: b.stops, heldCells: marks }));
  }
  return done(def, ctx, steps);
}

export const RESPINS = [
  {
    id: 'royal-crown-40', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 40, label: '40 LINES', wild: 'crown',
    symbols: { ...FRUITS, crown: 'Crown (wild, reels 2–4)' }, weights: W({ crown: 2 }), entries: pays('crown'),
    feature: 'The crown appears only on reels 2, 3 and 4 and substitutes for every paying symbol. When turning a crown into a full wild reel raises the line award, that reel opens into crowns before the winning lines are shown; when it would not help, the crown stays a single wild.',
    ending: 'Every round is one spin; expansions happen on the same screen.',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'zero win', grids: [[['plum', 'lemon', 'grapes'], ['orange', 'melon', 'cherry'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]], expect: { total: 0 } },
      { name: 'crown expands because it adds lines', grids: [[['seven', 'seven', 'seven'], ['seven', 'crown', 'lemon'], ['seven', 'plum', 'seven'], ['orange', 'grapes', 'cherry'], ['bell', 'lemon', 'melon']]], expect: { expanded: [1] } },
      { name: 'crown stays single when expanding adds nothing', grids: [[['plum', 'cherry', 'lemon'], ['orange', 'crown', 'melon'], ['bell', 'grapes', 'bell'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']]], expect: { expanded: [], linesWon: 0 } }
    ],
    play: (def, ctx) => royal(def, ctx), replay: (def, ctx, grids) => royal(def, ctx, { grid: grids[0], stops: null })
  },
  {
    id: 'star-burst-20', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 20, label: '20 LINES', wild: 'nova',
    symbols: { ...FRUITS, diamond: 'Diamond', nova: 'Nova (expanding wild, reels 2–4)' }, weights: W({ nova: 1 }, { cherry: 8, lemon: 8, orange: 8, plum: 8, diamond: 3 }),
    entries: [...pays('nova'), { id: 'diamond', set: ['diamond'], subs: ['nova'], pays: { 3: 15, 4: 60, 5: 200 } }],
    feature: 'A nova on reel 2, 3 or 4 expands to fill its reel with wilds, stays locked and gives one respin of the other reels. Only a newly expanded reel gives another respin, so a round has at most three expansions. Every screen is paid.',
    ending: 'The round ends when a respin brings no new nova, or when reels 2, 3 and 4 are all expanded.',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'zero win', grids: [[['plum', 'lemon', 'grapes'], ['orange', 'melon', 'cherry'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]], expect: { steps: 1, total: 0 } },
      { name: 'one nova, respin brings a second (chain of two)', grids: [
        [['seven', 'plum', 'lemon'], ['orange', 'nova', 'melon'], ['bell', 'cherry', 'grapes'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']],
        [['seven', 'plum', 'lemon'], ['x', 'x', 'x'], ['bell', 'nova', 'grapes'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']],
        [['plum', 'lemon', 'grapes'], ['x', 'x', 'x'], ['x', 'x', 'x'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]], expect: { steps: 3, expanded: [1, 2] } }
    ],
    play: (def, ctx) => starburst(def, ctx), replay: (def, ctx, grids) => starburst(def, ctx, grids.map(g => ({ grid: g, stops: null })))
  },
  {
    id: 'diamond-fortune', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 10, label: '10 LINES', wild: 'diamond',
    symbols: { ...FRUITS, diamond: 'Diamond (wild, reel 3)' }, weights: [0, 1, 2, 3, 4].map(r => ({ cherry: 6, lemon: 6, orange: 6, plum: 6, grapes: 4, melon: 4, bell: 3, seven: 2, ...(r === 2 ? { diamond: 3 } : {}) })),
    entries: pays('diamond'),
    feature: 'The diamond appears only on reel 3 and substitutes for every paying symbol. When it lands, reel 3 is held and the other four reels spin once more for free. Both screens are paid. The held diamond cannot give a second respin.',
    ending: 'The round ends after the free respin (or after the spin when no diamond lands).',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'zero win', grids: [[['plum', 'lemon', 'grapes'], ['orange', 'melon', 'cherry'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]], expect: { steps: 1, total: 0 } },
      { name: 'diamond holds reel 3 for one respin', grids: [[['seven', 'plum', 'lemon'], ['seven', 'cherry', 'melon'], ['bell', 'diamond', 'grapes'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']], [['plum', 'bell', 'lemon'], ['orange', 'bell', 'cherry'], ['x', 'x', 'x'], ['lemon', 'bell', 'melon'], ['bell', 'plum', 'orange']]], expect: { steps: 2 } }
    ],
    play: (def, ctx) => diamond(def, ctx), replay: (def, ctx, grids) => diamond(def, ctx, grids.map(g => ({ grid: g, stops: null })))
  },
  {
    id: 'cherry-inferno', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 5, label: '5 LINES',
    symbols: FRUITS, weights: W(null, { cherry: 7 }),
    entries: [...pays(null).map(e => ({ ...e, subs: [] })).map(e => e.id === 'cherry' ? { ...e, pays: { 2: 1, 3: 5, 4: 20, 5: 50 } } : e)],
    feature: 'A winning cherry line ignites its cherry positions. They stay in place for one free replay while every other position spins again; the replay is paid, then the flames go out. When several cherry lines win, every ignited position is held once.',
    ending: 'The round ends after the replay (or after the spin when no cherry line wins). The replay cannot ignite another replay.',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'zero win', grids: [[['plum', 'lemon', 'grapes'], ['orange', 'melon', 'cherry'], ['lemon', 'grapes', 'bell'], ['cherry', 'orange', 'melon'], ['bell', 'plum', 'orange']]], expect: { steps: 1, total: 0 } },
      { name: 'cherry line ignites two positions for a replay', grids: [[['plum', 'cherry', 'lemon'], ['orange', 'cherry', 'melon'], ['bell', 'plum', 'grapes'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']], [['plum', 'x', 'lemon'], ['orange', 'x', 'melon'], ['bell', 'cherry', 'grapes'], ['grapes', 'orange', 'melon'], ['bell', 'lemon', 'plum']]], expect: { steps: 2, held: 2 } }
    ],
    play: (def, ctx) => inferno(def, ctx), replay: (def, ctx, grids) => inferno(def, ctx, grids.map(g => ({ grid: g, stops: null })))
  }
];
