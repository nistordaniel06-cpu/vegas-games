// Family: features with a player choice or carried state.
//  - Golden Bell Deluxe: three-chest pick (awards fixed by the server before the pick; only the chosen one pays)
//  - Treasure Vault: 3×3 seal board fixed at entry; the player reveals tokens until the first matching pair
//  - Vegas Nights 40: three-stop city tour (no choice), settled once
//  - Grape Escape: vine progress carried per game AND stake between rounds
//  - Neon Sevens: the player links an adjacent reel pair before the spin; both reels show the same column
// A round that waits for the player has done:false, pending: {kind,...} (public) and hidden: {...}
// (server-side only). resolve(def, ctx, round, hidden, choice) applies one choice.
import { drawGrid, evalLines, evalScatters, evalWays, sum, round2 } from './core.js';

const cellsOf = (grid, s) => grid.flatMap((col, r) => col.map((x, row) => x === s ? [r, row] : null).filter(Boolean));
const pickW = (w, rand) => { const all = Object.entries(w), tot = all.reduce((a, [, n]) => a + n, 0); let x = rand() * tot; for (const [s, n] of all) if ((x -= n) < 0) return s; return all[0][0]; };
const total = steps => round2(steps.reduce((a, s) => a + s.total, 0));
const out = (def, ctx, steps, extra = {}) => ({ game: def.id, v: def.version, stake: ctx.stake, steps, total: total(steps), done: true, feature: steps.length > 1, ...extra });
const put = (grid, cells) => { const g = grid.map(c => c.slice()); for (const [r, row, s] of cells) g[r][row] = s; return g; };
const FRUITS = { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon' };
const SUITS = { 'suit-spade': 'Spade', 'suit-heart': 'Heart', 'suit-diamond': 'Diamond', 'suit-club': 'Club' };
const fill = (...s) => s.map(x => [x, x, x]);
const FILLF = fill('cherry', 'lemon', 'orange', 'plum', 'cherry');
const FILLS = fill('suit-club', 'suit-heart', 'suit-spade', 'suit-diamond', 'suit-club');
const L = (id, pays, subs) => ({ id, set: [id], pays, ...(subs ? { subs } : {}) });
const FRUIT_PAYS = subs => [L('melon', { 3: 15, 4: 50, 5: 150 }, subs), L('grapes', { 3: 15, 4: 50, 5: 150 }, subs), ...['cherry', 'lemon', 'orange', 'plum'].map(s => L(s, { 3: 5, 4: 20, 5: 50 }, subs))];

// ---------- Golden Bell Deluxe ----------
const BELLS = ['bell-bronze', 'bell-silver', 'bell'];
function bellDeluxe(def, ctx, fx) {
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const wins = evalLines(def, a.grid, ctx.stake, ctx.k);
  const st = { type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) };
  const found = BELLS.filter(b => a.grid.some(c => c.includes(b)));
  if (found.length < 3) return out(def, ctx, [st]);
  st.trigger = true; st.triggerCells = BELLS.flatMap(b => cellsOf(a.grid, b));
  const awards = fx?.awards || [0, 1, 2].map(() => +pickW(def.chestAwards, ctx.rand));
  return { ...out(def, ctx, [st]), done: false, feature: true, pending: { kind: 'chests', count: 3, picks: 0 }, hidden: { awards } };
}
function bellResolve(def, ctx, round, hidden, choice) {
  const i = Number(choice);
  if (!(i >= 0 && i < 3)) throw new Error('Choose chest 1, 2 or 3.');
  const m = hidden.awards[i], wins = [{ kind: 'chest', count: 1, chest: i, mult: m, amount: round2(ctx.stake * m * ctx.k) }];
  const steps = [...round.steps, { type: 'pick', kind: 'chest', chosen: i, awards: hidden.awards.slice(), wins, total: sum(wins) }];
  return { round: out(def, ctx, steps, { feature: true }), hidden: null };
}

// ---------- Treasure Vault ----------
const SEALS = ['seal-red', 'seal-blue', 'seal-green', 'seal-gold'];
function vault(def, ctx, fx) {
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const wins = [...evalWays(def, a.grid, ctx.stake, ctx.k), ...evalScatters(def, a.grid, ctx.stake, ctx.k)];
  const st = { type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) };
  const keys = cellsOf(a.grid, 'key');
  if (keys.length < 3) return out(def, ctx, [st]);
  st.trigger = true; st.triggerCells = keys;
  const board = fx?.board || Array.from({ length: 9 }, () => pickW(def.sealWeights, ctx.rand));
  return { ...out(def, ctx, [st]), done: false, feature: true, pending: { kind: 'vault', size: 9, revealed: {} }, hidden: { board } };
}
function vaultResolve(def, ctx, round, hidden, choice) {
  const i = Number(choice), revealed = { ...round.pending.revealed };
  if (!(i >= 0 && i < 9) || revealed[i]) throw new Error('Choose a closed token.');
  const color = hidden.board[i]; revealed[i] = color;
  const same = Object.values(revealed).filter(c => c === color).length;
  const st = { type: 'reveal', at: i, color, revealed: { ...revealed }, wins: [], total: 0 };
  if (same >= 2) {
    const m = def.pairPays[color];
    st.wins = [{ kind: 'pair', sym: color, count: 2, cells: Object.entries(revealed).filter(([, c]) => c === color).map(([k]) => +k), mult: m, amount: round2(ctx.stake * m * ctx.k) }];
    st.total = sum(st.wins); st.board = hidden.board.slice();
    return { round: out(def, ctx, [...round.steps, st], { feature: true }), hidden: null };
  }
  return { round: { ...round, steps: [...round.steps, st], pending: { ...round.pending, revealed } }, hidden };
}

// ---------- Vegas Nights 40 ----------
function vegasNights(def, ctx, fx) {
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const wins = [...evalLines(def, a.grid, ctx.stake, ctx.k), ...evalScatters(def, a.grid, ctx.stake, ctx.k)];
  const steps = [{ type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins) }];
  const sc = cellsOf(a.grid, 'marquee');
  if (sc.length < 3) return out(def, ctx, steps);
  steps[0].trigger = true; steps[0].triggerCells = sc;
  const left = Object.keys(def.landmarks); let sub = 0;
  for (let n = 0; n < 3; n++) {
    const [lm, m] = fx?.tour?.[n] || [left.splice(Math.floor(ctx.rand() * left.length), 1)[0], +pickW(def.tourAwards, ctx.rand)];
    const amount = round2(ctx.stake * m * ctx.k); sub = round2(sub + amount);
    steps.push({ type: 'tour', n: n + 1, of: 3, landmark: lm, subtotal: sub, wins: [{ kind: 'tour', sym: lm, count: 1, mult: m, amount }], total: amount });
  }
  return out(def, ctx, steps);
}

// ---------- Grape Escape ----------
// state: { vine: 0..2 } for this game and stake. A paid spin with at least one winning grape line moves
// the vine one step (once per spin). The third step grants one replay with reel 3 fully wild; the vine
// then starts again from 0.
function grapes(def, ctx, fx) {
  const vine0 = Math.max(0, Math.min(2, ctx.state?.vine | 0));
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const wins = evalLines(def, a.grid, ctx.stake, ctx.k);
  const steps = [{ type: 'spin', grid: a.grid, stops: a.stops, wins, total: sum(wins), vine: vine0 }];
  let vine = vine0;
  if (ctx.paid !== false && wins.some(w => w.entry === 'grapes')) { vine++; steps[0].vine = vine; steps[0].vineStep = true; }
  if (vine >= 3) {
    const b = fx?.replay ? { grid: fx.replay, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
    const view = b.grid.map((c, r) => r === 2 ? ['g-wild', 'g-wild', 'g-wild'] : c);
    const w2 = evalLines(def, view, ctx.stake, ctx.k);
    steps.push({ type: 'replay', grid: b.grid, view, stops: b.stops, expanded: [2], heldReels: [], wins: w2, total: sum(w2), vine: 3 });
    vine = 0;
  }
  return out(def, ctx, steps, { nextState: { vine }, feature: steps.length > 1 });
}

// ---------- Neon Sevens ----------
// choice p (0..3) links reels p+1 and p+2: the right reel shows exactly the left reel's column.
function neon(def, ctx, fx) {
  const p = [0, 1, 2, 3].includes(Number(ctx.choice ?? fx?.choice)) ? Number(ctx.choice ?? fx?.choice) : 1;
  const a = fx?.base ? { grid: fx.base, stops: null } : drawGrid(ctx.strips, 3, ctx.rand);
  const grid = a.grid.map((c, r) => r === p + 1 ? a.grid[p].slice() : c.slice());
  const stops = a.stops ? a.stops.map((s, r) => r === p + 1 ? null : s) : null;
  const wins = evalLines(def, grid, ctx.stake, ctx.k);
  return out(def, ctx, [{ type: 'spin', grid, stops, linked: [p, p + 1], wins, total: sum(wins) }], { choice: p });
}

const legacy = 'Retired from the old shell for this title: dollar scatter, the shared x3 free spins and Buy Bonus. Kept: Gamble x2 after any round win, including feature rounds, and jackpot eligibility.';
const features = { gamble: true, jackpot: true, gambleAfterFeature: true };

export const INTERACTIVE = [
  {
    id: 'golden-bell-deluxe', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 10, label: '10 LINES',
    symbols: { ...FRUITS, seven: 'Red 7', 'bell-bronze': 'Bronze Bell', 'bell-silver': 'Silver Bell', bell: 'Gold Bell' },
    weights: { cherry: 9, lemon: 9, orange: 9, plum: 9, grapes: 7, melon: 6, seven: 3, 'bell-bronze': 1, 'bell-silver': 1, bell: 1 },
    entries: [L('seven', { 3: 50, 4: 200, 5: 750 }), L('bell', { 3: 25, 4: 80, 5: 250 }), L('bell-silver', { 3: 15, 4: 50, 5: 150 }), L('bell-bronze', { 3: 10, 4: 30, 5: 100 }), ...FRUIT_PAYS()],
    chestAwards: { 5: 30, 8: 25, 10: 20, 15: 12, 20: 8, 30: 4, 50: 2, 100: 1 },
    feature: 'Bells come in three finishes: bronze, silver and gold. All three finishes anywhere on the same spin (any reels, any rows) unlock the chest pick: three chests appear, each already holding an award fixed by the game before you choose. You open one chest and are paid only its award; the other two are then shown.',
    ending: 'The pick is one step. If you leave or lose the connection, the same three chests wait for you when you come back to this game; nothing changes until you choose.',
    features, legacy,
    fixtures: [
      { name: 'zero win, only two bell finishes (no pick)', fx: { base: put(FILLF, [[0, 0, 'bell-bronze'], [3, 1, 'bell']]) }, expect: { steps: 1, total: 0 } },
      { name: 'three finishes unlock the pick; chest 2 of [10, 50, 5] pays 50 × stake', fx: { base: put(FILLF, [[0, 0, 'bell-bronze'], [2, 1, 'bell-silver'], [4, 2, 'bell']]), awards: [10, 50, 5], choices: [1] }, expect: { pickMult: 50, steps: 2 } }
    ],
    play: (def, ctx) => bellDeluxe(def, ctx), replay: (def, ctx, _g, fx) => bellDeluxe(def, ctx, fx), resolve: bellResolve
  },
  {
    id: 'treasure-vault', version: 2, family: 'ways', board: { reels: 5, rows: 3 }, lines: 0, ways: 243, waysDiv: 50, label: '243 WAYS',
    symbols: { crown: 'Crown', 'v-chest': 'Treasure Chest', 'v-goblet': 'Goblet', ...SUITS, key: 'Vault Key (scatter)', 'seal-red': 'Red Seal', 'seal-blue': 'Blue Seal', 'seal-green': 'Green Seal', 'seal-gold': 'Gold Seal' },
    virtual: SEALS,
    weights: { crown: 3, 'v-chest': 4, 'v-goblet': 5, 'suit-spade': 8, 'suit-heart': 8, 'suit-diamond': 8, 'suit-club': 8, key: 2 },
    entries: [L('crown', { 3: 10, 4: 40, 5: 120 }), L('v-chest', { 3: 8, 4: 25, 5: 80 }), L('v-goblet', { 3: 5, 4: 15, 5: 50 }), ...Object.keys(SUITS).map(s => L(s, { 3: 2, 4: 5, 5: 15 }))],
    scatters: [{ id: 'key', sym: 'key', name: 'Vault Key', pays: { 3: 1, 4: 5, 5: 25 } }],
    sealWeights: { 'seal-red': 4, 'seal-blue': 3, 'seal-green': 2, 'seal-gold': 1 },
    pairPays: { 'seal-red': 3, 'seal-blue': 6, 'seal-green': 12, 'seal-gold': 40 },
    howWin: 'There are no lines: a win is the same symbol on adjacent reels starting from reel 1, in any row. Every path through matching positions is one way (up to 243). The award is the symbol pay × the number of ways.',
    feature: 'Three or more vault keys anywhere open a 3×3 vault of nine closed tokens. Every token hides a seal colour that is fixed when the vault opens. You open tokens one at a time; as soon as two open tokens show the same colour, that pair is paid once: Red 3×, Blue 6×, Green 12×, Gold 40× your stake. With four colours, a pair always appears by the fifth token.',
    ending: 'The vault ends on the first matching pair. If you leave, the vault reopens exactly as you left it: the same tokens open and the same colours behind the closed ones.',
    features, legacy,
    fixtures: [
      { name: 'zero win, two keys (no vault)', fx: { base: put(FILLS, [[0, 0, 'key'], [2, 2, 'key']]) }, expect: { steps: 1, total: 0 } },
      { name: 'red, blue, green then blue: the blue pair pays once', fx: { base: put(FILLS, [[0, 0, 'key'], [2, 1, 'key'], [4, 2, 'key']]), board: ['seal-red', 'seal-blue', 'seal-green', 'seal-gold', 'seal-blue', 'seal-red', 'seal-gold', 'seal-green', 'seal-red'], choices: [0, 1, 2, 4] }, expect: { pairColor: 'seal-blue', reveals: 4, wins: ['S:key:3', 'V:seal-blue:2'] } },
      { name: 'gold pair on the second and third token', fx: { base: put(FILLS, [[0, 0, 'key'], [2, 1, 'key'], [4, 2, 'key']]), board: ['seal-red', 'seal-gold', 'seal-gold', 'seal-blue', 'seal-green', 'seal-red', 'seal-blue', 'seal-green', 'seal-red'], choices: [1, 2] }, expect: { pairColor: 'seal-gold', reveals: 2 } }
    ],
    play: (def, ctx) => vault(def, ctx), replay: (def, ctx, _g, fx) => vault(def, ctx, fx), resolve: vaultResolve
  },
  {
    id: 'vegas-nights-40', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 40, label: '40 LINES',
    symbols: { seven: 'Red 7', bar3: 'Triple Bar', bar2: 'Double Bar', bar1: 'Single Bar', bell: 'Bell', cherry: 'Cherry', plum: 'Plum', melon: 'Watermelon', marquee: 'Marquee (scatter)', 'l-tower': 'Star Tower', 'l-arch': 'Neon Arch', 'l-fountain': 'Dancing Fountains', 'l-wheel': 'Big Wheel', 'l-chapel': 'Little White Chapel' },
    virtual: ['l-tower', 'l-arch', 'l-fountain', 'l-wheel', 'l-chapel'],
    landmarks: { 'l-tower': 'Star Tower', 'l-arch': 'Neon Arch', 'l-fountain': 'Dancing Fountains', 'l-wheel': 'Big Wheel', 'l-chapel': 'Little White Chapel' },
    weights: { seven: 6, bar3: 9, bar2: 12, bar1: 15, bell: 12, cherry: 21, plum: 21, melon: 18, marquee: 4 },
    entries: [L('seven', { 3: 50, 4: 200, 5: 1000 }), L('bar3', { 3: 30, 4: 100, 5: 400 }), L('bar2', { 3: 20, 4: 60, 5: 250 }), L('bar1', { 3: 10, 4: 40, 5: 150 }), L('bell', { 3: 15, 4: 50, 5: 200 }), L('melon', { 3: 8, 4: 25, 5: 100 }), L('cherry', { 3: 5, 4: 20, 5: 60 }), L('plum', { 3: 5, 4: 20, 5: 60 })],
    scatters: [{ id: 'marquee', sym: 'marquee', name: 'Marquee', pays: { 3: 2, 4: 10, 5: 50 } }],
    tourAwards: { 1: 30, 2: 25, 3: 18, 5: 12, 8: 7, 15: 4, 30: 2, 60: 1 },
    feature: 'Three or more marquees anywhere pay a scatter award and start the City Tour: three stops, each at a different Vegas landmark that reveals one award (a multiple of your stake). The running subtotal is shown after every stop.',
    ending: 'The tour always has three stops and is paid once, as one total, when the last stop is revealed.',
    features, legacy,
    fixtures: [
      { name: 'zero win, two marquees (no tour)', fx: { base: put(FILLF, [[0, 0, 'marquee'], [2, 2, 'marquee']]) }, expect: { steps: 1, total: 0 } },
      { name: 'tour: Big Wheel 5×, Neon Arch 2×, Star Tower 15× = 22× stake', fx: { base: put(FILLF, [[0, 0, 'marquee'], [2, 1, 'marquee'], [4, 2, 'marquee']]), tour: [['l-wheel', 5], ['l-arch', 2], ['l-tower', 15]] }, expect: { tourMult: 22, wins: ['S:marquee:3', 'T:l-wheel:1', 'T:l-arch:1', 'T:l-tower:1'] } }
    ],
    play: (def, ctx) => vegasNights(def, ctx), replay: (def, ctx, _g, fx) => vegasNights(def, ctx, fx)
  },
  {
    id: 'grape-escape', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 20, label: '20 LINES', stateful: true,
    symbols: { ...FRUITS, seven: 'Red 7', 'g-wild': 'Vine Wild (replay only)' }, virtual: ['g-wild'], wild: 'g-wild',
    weights: { cherry: 7, lemon: 7, orange: 7, plum: 7, grapes: 6, melon: 5, seven: 2 },
    entries: [L('seven', { 3: 50, 4: 200, 5: 800 }, ['g-wild']), ...FRUIT_PAYS(['g-wild'])],
    feature: 'Every paid spin with at least one winning grape line moves the vine one step (at most one step per spin, however many grape lines win). The vine has three steps. The third step grants one free replay with reel 3 completely wild; then the vine starts again.',
    ending: 'Vine progress is kept separately for each stake and stays when you leave the game, so changing the stake shows that stake\'s own vine. Free-spin rewards do not move the vine.',
    features, legacy,
    fixtures: [
      { name: 'grape line moves the vine from 1 to 2 (no replay)', state: { vine: 1 }, fx: { base: put(FILLF, [[0, 1, 'grapes'], [1, 1, 'grapes'], [2, 1, 'grapes']]) }, expect: { nextVine: 2, steps: 1, wins: ['L:grapes:3'] } },
      { name: 'third vine step: replay with reel 3 wild (three seven lines through it), vine back to 0', state: { vine: 2 }, fx: { base: put(FILLF, [[0, 1, 'grapes'], [1, 1, 'grapes'], [2, 1, 'grapes'], [3, 0, 'grapes'], [3, 1, 'grapes']]), replay: put(FILLF, [[0, 0, 'seven'], [1, 0, 'seven']]) }, expect: { nextVine: 0, steps: 2, wins: ['L:grapes:4', 'L:seven:3', 'L:seven:3', 'L:seven:3'] } },
      { name: 'no grape win: the vine stays at 2', state: { vine: 2 }, fx: { base: FILLF }, expect: { nextVine: 2, steps: 1, total: 0 } }
    ],
    play: (def, ctx) => grapes(def, ctx), replay: (def, ctx, _g, fx) => grapes(def, ctx, fx)
  },
  {
    id: 'neon-sevens', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 20, label: '20 LINES', choices: [0, 1, 2, 3],
    symbols: { seven: 'Red 7', 'seven-blue': 'Blue 7', bar3: 'Triple Bar', bar2: 'Double Bar', bar1: 'Single Bar', star: 'Neon Star', cherry: 'Cherry', plum: 'Plum' },
    weights: { seven: 2, 'seven-blue': 3, bar3: 4, bar2: 5, bar1: 6, star: 6, cherry: 9, plum: 9 },
    entries: [L('seven', { 3: 50, 4: 200, 5: 1000 }), L('seven-blue', { 3: 30, 4: 120, 5: 500 }), L('bar3', { 3: 25, 4: 80, 5: 300 }), L('bar2', { 3: 15, 4: 50, 5: 200 }), L('bar1', { 3: 10, 4: 30, 5: 120 }), L('star', { 3: 10, 4: 30, 5: 100 }), L('cherry', { 4: 10, 5: 40 }), L('plum', { 4: 10, 5: 40 })],
    feature: 'Before each spin you highlight one adjacent pair of reels (1–2, 2–3, 3–4 or 4–5). The two highlighted reels are linked: they always land on exactly the same column of symbols. The pay factor is calibrated separately for each pair, so every choice has the same expected return.',
    ending: 'Every round is one spin. Your pair choice stays selected until you change it.',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'pair 1–2 linked: reel 2 copies reel 1, three sevens on line 1', choice: 0, fx: { base: put(FILLF, [[0, 1, 'seven'], [2, 1, 'seven']]) }, expect: { linked: [0, 1], wins: ['L:seven:3'] } },
      { name: 'same screen with pair 3–4: no win', choice: 2, fx: { base: put(FILLF, [[0, 1, 'seven'], [2, 1, 'seven']]) }, expect: { linked: [2, 3], total: 0 } }
    ],
    play: (def, ctx) => neon(def, ctx), replay: (def, ctx, _g, fx) => neon(def, ctx, fx)
  }
];
