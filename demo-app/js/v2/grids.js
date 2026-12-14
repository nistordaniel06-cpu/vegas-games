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
export function tumbleRound(def, ctx, evaluate, fx, mod) {
  const H = def.board.rows, replay = fx?.grids, values = [...(fx?.values || [])];
  const orbVal = () => values.length ? values.shift() : pickOrb(def, ctx.rand);
  const first = replay ? { grid: replay[0], stops: null } : drawGrid(ctx.strips, H, ctx.rand);
  let meter = mod?.meter0 || 0;                 // mod (free spins): meter0 = meter carried in, step(wins, i) = win multiplier of this screen
  const cell = s => { const c = { s }; if (s === def.orb) { c.v = orbVal(); meter += c.v; } return c; };
  let cols = first.grid.map(col => col.map(cell));
  const steps = [];
  let removed = null, drops = null;
  for (let i = 0; ; i++) {
    let wins = evaluate(def, cols, ctx.stake, ctx.k), mult = 1;
    if (mod?.step) { mult = mod.step(wins, i); if (mult !== 1) wins = wins.map(w => ({ ...w, amount: round2(w.amount * mult), x: mult })); }
    const st = { type: i ? 'tumble' : 'spin', grid: cols.map(c => c.map(x => x.s)), wins, total: sum(wins) };
    if (mod?.step) st.mult = mult;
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
  return { game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true, feature: steps.some(s => s.type === 'meter'), meterEnd: meter };
}

// Fixture helper: the next screen after removing `cells` and dropping `fill[r]` (top → bottom) into each reel.
export function collapse(grid, cells, fill) {
  const rm = new Set(cells.map(c => c.join(',')));
  return grid.map((col, r) => { const kept = col.filter((_, row) => !rm.has(r + ',' + row)); const need = col.length - kept.length, add = (fill[r] || []).slice(0, need); if (add.length !== need) throw new Error(`collapse: reel ${r + 1} needs ${need}`); return [...add, ...kept]; });
}
const cellsOf = (grid, s) => grid.flatMap((col, r) => col.map((x, row) => x === s ? [r, row] : null).filter(Boolean));
const tiers = (base, ks) => Object.fromEntries(ks.map((c, i) => [c, base[i]]));

// ---------- Candy Cascade ----------
const CANDY = { 'c-heart': 'Ruby Heart', 'c-gem': 'Blue Candy', 'c-star': 'Violet Gem', 'c-wrap': 'Candy Apple', 'c-swirl': 'Strawberry', 'c-gummy': 'Banana', 'c-drop': 'Lime Gem', 'c-bean': 'Grapes' };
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
const STORM = { 't-bolt': 'Golden Crown', 't-peak': 'Storm Hourglass', 't-cloud': 'Golden Chalice', 't-violet': 'Violet Gem', 't-blue': 'Blue Gem', 't-green': 'Green Gem', 't-amber': 'Amber Gem' };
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


// ---------- Free spins on tumbling grids (r33) ----------
// def.gfs: { eval: 'anywhere' | 'clusters', sym, min, spins: {count: spins}, retrigger: {count: spins}, maxSpins, capX,
//            kind: 'sticky' | 'meter' | 'ladder', start, step, cap }
//   sticky  one multiplier for the whole feature: it grows by `step` after every winning screen (cap `cap`) and multiplies every win
//   meter   Lightning Orbs add to ONE meter that is kept from spin to spin; each spin's chain is multiplied by the meter once
//   ladder  inside one free spin each winning screen pays x1, x2, x3 … (cap `cap`); the ladder starts over with every spin
// The stars are not paying symbols: only 'min' or more on the first screen start the feature. Same code in the browser,
// on the server and in the tests; every random number comes from ctx.rand. The whole round is settled once.
const evalOf = def => def.gfs.eval === 'clusters' ? evalClusters : evalAnywhere;
const starCells = (grid, sym) => grid.flatMap((col, r) => col.map((x, row) => x === sym ? [r, row] : null).filter(Boolean));
const topKey = o => Math.max(...Object.keys(o).map(Number));
const atCount = (o, n) => { let c = Math.min(n, topKey(o)); while (c > 0 && !o[c]) c--; return c ? o[c] : 0; };
function trimTo(steps, excess) {            // take `excess` back from the last winning steps so a capped round pays exactly the cap
  let left = round2(excess);
  for (let i = steps.length - 1; i >= 0 && left > 0; i--) {
    const s = steps[i], cut = round2(Math.min(left, s.total)); if (cut <= 0) continue;
    s.total = round2(s.total - cut); left = round2(left - cut);
    let rest = cut;
    for (let j = s.wins.length - 1; j >= 0 && rest > 0; j--) { const w = s.wins[j], c = round2(Math.min(rest, w.amount)); w.amount = round2(w.amount - c); rest = round2(rest - c); }
    s.capped = true;
  }
}
export function playGridFS(def, ctx, fx) {
  const cfg = def.gfs, stake = ctx.stake, capAmt = round2(stake * (cfg.capX || 5000)), ev = evalOf(def);
  const base = tumbleRound(def, ctx, ev, fx?.grids ? { grids: fx.grids, values: fx.values } : null);
  const steps = base.steps.slice(), sc = starCells(steps[0].grid, cfg.sym);
  const awarded = sc.length >= cfg.min && !ctx.noFeature ? atCount(cfg.spins, sc.length) : 0;   // noFeature: switched off in the admin
  if (!awarded) return base;
  steps[0].trigger = true; steps[0].triggerCells = sc; steps[0].fsAwarded = awarded;
  let left = awarded, given = awarded, n = 0, paid = round2(steps.reduce((a, s) => a + s.total, 0)), meter = 0, mult = cfg.start || 1, capped = false;
  while (left > 0) {
    left--; n++;
    const rung = { n: 0 };                                                 // a ladder starts over with every spin
    const mod = cfg.kind === 'meter' ? { meter0: meter }
      : cfg.kind === 'ladder' ? { step: wins => { const m = Math.min(cfg.cap, 1 + rung.n); if (wins.length) rung.n++; return m; } }
      : { step: wins => { const m = mult; if (wins.length) mult = Math.min(cfg.cap, mult + cfg.step); return m; } };
    const r = tumbleRound(def, ctx, ev, fx?.spins?.[n - 1] ? { grids: fx.spins[n - 1].grids, values: fx.spins[n - 1].values } : fx?.fill ? { grids: [fx.fill] } : null, mod);
    const meterIn = meter; if (cfg.kind === 'meter') meter = r.meterEnd;
    const part = r.steps, head = part[0], found = starCells(head.grid, cfg.sym).length;
    let added = 0;
    if (cfg.retrigger && found >= (cfg.retriggerMin || 3) && given < cfg.maxSpins) { added = Math.min(atCount(cfg.retrigger, found), cfg.maxSpins - given); given += added; left += added; }
    head.type = 'feature'; head.n = n; head.of = given;
    head.bar = `FREE SPIN ${n}/${given}${cfg.kind === 'sticky' && head.mult > 1 ? ' · x' + head.mult : ''}${cfg.kind === 'meter' && meterIn > 0 ? ' · METER x' + meterIn : ''}${added ? ' · +' + added : ''}`;
    if (added) { head.retrigger = added; head.triggerCells = starCells(head.grid, cfg.sym); }
    const sub = round2(part.reduce((a, s) => a + s.total, 0));
    if (paid + sub > capAmt) { trimTo(part, round2(paid + sub - capAmt)); capped = true; left = 0; }
    paid = round2(paid + part.reduce((a, s) => a + s.total, 0));
    steps.push(...part);
  }
  return { game: def.id, v: def.version, stake, steps, total: round2(steps.reduce((a, s) => a + s.total, 0)), done: true, feature: true, ...(capped ? { capped: true } : {}) };
}
export const replayGridFS = (def, ctx, grids, fx) => playGridFS(def, ctx, { ...(fx || {}), grids: fx?.grids || grids });

// r33 fixtures for the free-spin rounds: first screens with the scatter star, and chains with two winning screens
const withStars = (grid, cells) => grid.map((col, r) => col.map((x, row) => cells.some(c => c[0] === r && c[1] === row) ? 'star' : x));
const CS = withStars(C0, [[0, 0], [1, 1], [3, 2], [5, 4]]);                    // Candy: four stars, no win on the first screen
const TS = withStars(T0, [[0, 0], [2, 3], [3, 0], [5, 4]]);                    // Thunder: four stars (the two orbs stay), no win

const FS5 = withStars(F0, [[0, 6], [2, 0], [4, 3], [6, 1], [6, 5]]);           // Fiesta: five stars, no cluster on the first screen
// two winning screens in one chain: the 6-grape and 5-lemon clusters leave, four cherries + one drop in and form a 5-cherry cluster, which then leaves
const F2 = collapse(F1, [[0, 0], [1, 0], [0, 1], [0, 2], [1, 2], [0, 3], [3, 0], [4, 0], [5, 0], [4, 1], [4, 2]], [['cherry', 'cherry', 'cherry', 'cherry'], ['cherry', 'starfruit'], [], ['orange'], ['melon', 'starfruit', 'plum'], ['plum'], []]);
const F2b = collapse(F2, [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0]], [['lemon', 'orange', 'plum', 'grapes'], ['grapes'], [], [], [], [], []]);

const legacyGrid = 'Retired from the old shell for this title: dollar scatter, free spins and Buy Bonus. Kept: Gamble x2 after a round win (the whole tumble chain is one win) and jackpot eligibility.';
const base = { version: 2, family: 'grid', lines: 0, payBasis: 'stake', features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy: legacyGrid };

export const GRIDS = [
  {
    ...base, id: 'candy-cascade', board: { reels: 6, rows: 5 }, label: '6×5 · PAY ANYWHERE',
    symbols: { ...CANDY, star: 'Star (scatter)' }, weights: { ...Object.fromEntries(Object.entries(candyW).map(([k, v]) => [k, v * 2])), star: 4 }, fill: candyW,   // weights doubled so the Star can be tuned in finer steps (same symbol mix)
    gfs: { eval: 'anywhere', sym: 'star', min: 4, spins: { 4: 10, 5: 12, 6: 15 }, retrigger: { 3: 4, 4: 6, 5: 8 }, retriggerMin: 3, maxSpins: 30, kind: 'sticky', start: 1, step: 1, cap: 20, capX: 5000 }, entries: candyEntries, minCount: 8,
    howWin: 'Eight or more of the same candy anywhere on the 6×5 board win, whatever their position. The award depends on how many there are (8–9, 10–11, 12–14 or 15+) and is a multiple of your total stake. Different candies win at the same time and are added.',
    feature: 'Tumble: all winning candies are removed together, the remaining candies fall down and new candies drop in from the top. The new screen is paid again. This repeats as long as a screen wins; the display shows every tumble and the running total. Four or more Stars on the first screen start 10, 12 or 15 Sugar Spins. Stars never pay by themselves. In Sugar Spins a multiplier starts at x1 and grows by 1 after every winning screen, up to x20; it is kept from spin to spin and multiplies every win. 3 or more Stars on the first screen of a Sugar Spin add 4, 6 or 8 spins (30 at most).',
    ending: 'Without a bonus the round ends on the first screen without a win. With a bonus it ends when its spins run out. All wins of the base spin and every Sugar Spin are added and paid once; one round never pays more than 5,000 times your stake.',
    fixtures: [
      { name: 'zero win (no candy reaches 8)', grids: [C0], expect: { steps: 1, total: 0 } },
      { name: 'nine lemon beans, then nine swirls, then no win', grids: [C1, C1b, C1c], expect: { tumbles: 2, wins: ['A:c-bean:9', 'A:c-swirl:9'] } },
      { name: 'four stars start 10 Sugar Spins; the multiplier grows after each winning screen', grids: [CS], fx: { spins: [{ grids: [C1, C1b, C1c] }], fill: C0 }, expect: { featureSteps: 10, wins: ['A:c-bean:9', 'A:c-swirl:9'] } }
    ],
    play: (def, ctx) => playGridFS(def, ctx), replay: replayGridFS
  },
  {
    ...base, id: 'thunder-peak', board: { reels: 6, rows: 5 }, label: '6×5 · PAY ANYWHERE', orb: 'orb',
    symbols: { ...STORM, orb: 'Lightning Orb', star: 'Star (scatter)' }, weights: { ...Object.fromEntries(Object.entries(stormW).map(([k, v]) => [k, v * 2])), orb: 2, star: 9 },   // doubled so the Star can be tuned finely; same symbol mix
    gfs: { eval: 'anywhere', sym: 'star', min: 4, spins: { 4: 8, 5: 12, 6: 15 }, retrigger: { 3: 4, 4: 6, 5: 8 }, retriggerMin: 3, maxSpins: 30, kind: 'meter', capX: 5000 },
    fill: { ...stormW, orb: 1 }, entries: stormEntries, minCount: 8,
    orbValues: { 2: 60, 3: 30, 4: 15, 5: 10, 10: 4, 25: 1 },
    howWin: 'Eight or more of the same symbol anywhere on the 6×5 board win. The award depends on the count (8–9, 10–11, 12–14 or 15+) and is a multiple of your total stake. Lightning Orbs never pay by themselves.',
    feature: 'Tumble chains work like this: winning symbols are removed, the rest fall, new ones drop in and the screen is paid again. Every Lightning Orb that lands during the round adds its value (x2 to x25) to the multiplier meter. When the chain ends with a win, the chain total is multiplied once by the meter. Four or more Stars on the first screen start 8, 12 or 15 Storm Spins and Stars never pay by themselves. In Storm Spins the meter is NOT reset between spins: every orb adds to it for the rest of the feature and each spin is multiplied by the whole meter. 3 or more Stars on the first screen of a Storm Spin add 4, 6 or 8 spins (30 at most).',
    ending: 'Without a bonus the round ends on the first screen without a win; orbs on a round without a win pay nothing and the meter resets every round. With a bonus it ends when its spins run out; the base spin and all Storm Spins are paid once and one round never pays more than 5,000 times your stake.',
    fixtures: [
      { name: 'two orbs but no win: orbs alone pay zero', grids: [T0], fx: { values: [5, 10] }, expect: { steps: 1, total: 0, meter: 15 } },
      { name: 'eight ambers with orbs x3 and x2, one tumble adds orb x5, meter x10 applied once', grids: [T1, T1b], fx: { values: [3, 2, 5] }, expect: { tumbles: 1, meter: 10, wins: ['A:t-amber:8'] } },
      { name: 'four stars start 8 Storm Spins; the orb meter is carried from spin to spin', grids: [TS], fx: { values: [5, 10], spins: [{ grids: [T1, T1b], values: [3, 2, 5] }, { grids: [T1, T1b], values: [2, 2, 2] }], fill: withStars(T0, []).map(c => c.map(x => x === 'orb' ? 't-green' : x)) }, expect: { featureSteps: 8, wins: ['A:t-amber:8', 'A:t-amber:8'] } }
    ],
    play: (def, ctx) => playGridFS(def, ctx), replay: replayGridFS
  },
  {
    ...base, id: 'fruit-fiesta', board: { reels: 7, rows: 7 }, label: '7×7 · CLUSTERS',
    symbols: { ...FIESTA, star: 'Star (scatter)' }, weights: { ...Object.fromEntries(Object.entries(fiestaW).map(([k, v]) => [k, v * 3])), star: 6 }, fill: fiestaW,   // tripled so the Star can be tuned finely; same symbol mix
    gfs: { eval: 'clusters', sym: 'star', min: 5, spins: { 5: 10, 6: 12, 7: 15 }, retrigger: { 3: 4, 4: 6, 5: 8 }, retriggerMin: 3, maxSpins: 30, kind: 'ladder', cap: 10, capX: 5000 }, entries: fiestaEntries, minCount: 5,
    howWin: 'Five or more matching fruits that touch side by side (up, down, left or right) form a cluster and win. Fruits that touch only at a corner are not connected. The award depends on the cluster size (5, 6, 7, 8, 10, 12, 15 or 20+) and is a multiple of your total stake. Separate clusters are paid separately, even of the same fruit.',
    feature: 'Collapse: winning clusters are cleared, the fruits above fall down, new fruits refill the board from the top and the new screen is paid again, until no cluster is left. Five or more Stars on the first screen start 10, 12 or 15 Fiesta Spins; Stars never pay by themselves. In Fiesta Spins the collapses climb a ladder: the first winning screen of a spin pays x1, the next x2, then x3 and so on up to x10, and the ladder starts again with every spin. 3 or more Stars on the first screen of a Fiesta Spin add 4, 6 or 8 spins (30 at most).',
    ending: 'Without a bonus the round ends on the first screen without a cluster. With a bonus it ends when its spins run out. All wins are added and paid once; one round never pays more than 5,000 times your stake.',
    fixtures: [
      { name: 'zero win: plums touching only diagonally', grids: [F0], expect: { steps: 1, total: 0 } },
      { name: 'separate 6-grape and 5-lemon clusters, one collapse', grids: [F1, F1b], expect: { tumbles: 1, wins: ['C:grapes:6', 'C:lemon:5'] } },
      { name: 'five stars start 10 Fiesta Spins; two winning screens climb the ladder x1, x2', grids: [FS5], fx: { spins: [{ grids: [F1, F2, F2b] }], fill: F0 }, expect: { featureSteps: 10, wins: ['C:grapes:6', 'C:lemon:5', 'C:cherry:5'] } }
    ],
    play: (def, ctx) => playGridFS(def, ctx), replay: replayGridFS
  }
];
