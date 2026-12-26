// Rules registry v2: one versioned definition per migrated game.
// Games not listed here still use the original engine (js/engine.js) until they are migrated.
import { buildStrips, round2 } from './core.js';
import { CLASSICS } from './classics.js';
import { RESPINS } from './respins.js';
import { HOLDS } from './holds.js';
import { GRIDS } from './grids.js';
import { FREESPINS } from './freespins.js';
import { INTERACTIVE } from './interactive.js';
import { CAL } from './cal.js';
import { ENGINE5 } from './engine5.js';
import { setupSpecials, addSpecial } from './special.js';

export const TARGET_RTP = 0.955;   // proposed parameter, flagged for owner review
export const RULES = Object.fromEntries([...CLASSICS, ...RESPINS, ...HOLDS, ...GRIDS, ...FREESPINS, ...INTERACTIVE, ...ENGINE5].map(d => [d.id, d]));
const strips = new Map();
// r34 ANTE BET (def.ante = { cost, sym, ratio }): the player pays `cost` x the stake and the scatter that starts the bonus is `ratio` times as likely on every reel.
// All weights are scaled by 8 so the scatter can grow by a fraction (1.25 = +25%); the bonus-feature reels and every pay stay as they are. Own pay factor: CAL[id].kAnte.
const ANTE_SCALE = 8;
const anteWeights = (def, w) => Object.fromEntries(Object.entries(w).map(([s, n]) => [s, s === def.ante.sym ? Math.round(n * ANTE_SCALE * def.ante.ratio) : n * ANTE_SCALE]));
export const stripsOf = (def, ante) => {
  const id = ante && def.ante ? def.id + ':ante' : def.id;
  if (!strips.has(id)) strips.set(id, buildStrips(ante && def.ante ? { ...def, weights: Array.isArray(def.weights) ? def.weights.map(w => anteWeights(def, w)) : anteWeights(def, def.weights) } : def));
  return strips.get(id);
};
// which slots offer it: the ones whose bonus starts from a scatter on the base reels
const ANTE = { 'lucky-lemons': ['star', 1.25], 'ruby-classic-15': ['star', 1.25], 'super-hot-20': ['star', 1.25], 'hot-melon-5': ['star', 1.25], 'crown-of-sevens': ['star', 1.25],
  '40-golden-bells': ['gbell', 1.125], 'lucky-clover-link': ['key', 1.25], 'candy-cascade': ['star', 1.2], 'thunder-peak': ['star', 1.12], 'fruit-fiesta': ['star', 1.15],
  'desert-scroll': ['scroll', 1.25], 'big-catch-reels': ['buoy', 1.25], 'midnight-diamonds': ['moon', 1.25] };
const WHEEL = { chance: 0.006, segments: [[2, 26], [3, 22], [5, 18], [8, 12], [10, 9], [15, 6], [20, 4], [25, 2], [50, 1], [100, 0.5]] };
for (const id of ['golden-bell-deluxe', 'treasure-vault', 'vegas-nights-40', 'grape-escape']) if (RULES[id]) RULES[id].wheel = WHEEL;
for (const [id, [sym, ratio]] of Object.entries(ANTE)) if (RULES[id]) RULES[id].ante = { cost: 1.25, sym, ratio };
for (const d of Object.values(RULES)) {   // the rules sheet says what the new switches do
  // r36.9: Ante Bet removed from the game screen and the server, so the rules sheet no longer describes it
  if (d.wheel) d.ending += ' BONUS WHEEL: on any paid spin the Bonus Wheel can drop at random after the round. It lands on a multiple of your stake (x2 up to x100) that is added to the round win.';
}
// Neon Sevens: one factor per reel pair so every pair has the same expected return
setupSpecials(RULES, TARGET_RTP);
const kBase = (def, choice, noFeature, ante, buy) => (buy && CAL[def.id]?.kBuy) || (ante && !noFeature && CAL[def.id]?.kAnte) || (noFeature && CAL[def.id]?.kOff) || (choice != null && CAL[def.id]?.kChoice?.[choice]) || CAL[def.id]?.k || 1;
// r37.14: a slot with a new special gives a tenth of its return through it, so its other pays are scaled down by the same tenth
export const kOf = (def, choice, noFeature, ante, buy) => { const k = kBase(def, choice, noFeature, ante, buy); return def.sp && !noFeature && !buy ? k * def.sp.c : k; };
export const isV2 = id => !!RULES[id];

// r34 BONUS WHEEL (def.wheel = { chance, segments: [[multiple, weight], ...] }): after a paid round, with probability `chance` the Bonus Wheel is awarded.
// It is drawn AFTER the round (the round's own random numbers are untouched), lands on a weighted segment and pays that multiple of the stake x the pay factor.
// The win is part of the first step (a 'wheel' win and a `wheel` description for the screen), so it works with rounds that wait for a pick.
function addWheel(def, r, stake, k, rand) {
  const w = def.wheel;
  if (rand() >= w.chance) return;
  let x = rand() * w.segments.reduce((a, [, n]) => a + n, 0), index = 0;
  for (let i = 0; i < w.segments.length; i++) { if ((x -= w.segments[i][1]) < 0) { index = i; break; } }
  const mult = w.segments[index][0], amount = round2(round2(stake) * mult * k), st = r.steps[0];
  st.wheel = { segments: w.segments.map(s => s[0]), index, mult, amount };
  st.wins = [...st.wins, { kind: 'wheel', mult, amount }]; st.total = round2(st.total + amount);
  if (r.done !== false) r.total = round2(r.steps.reduce((a, t) => a + t.total, 0));
  r.feature = true;
}
// Play one round. rand: () => [0,1). Same code in the browser, the server and the tests.
export function playRound(id, stake, rand, opts = {}) {
  const def = RULES[id];
  const ante = !!opts.ante && !!def.ante && !opts.noFeature && !opts.buy;
  const k = opts.k ?? kOf(def, opts.choice, opts.noFeature, ante, !!opts.buy);
  const r = def.play(def, { stake: round2(stake), rand, strips: stripsOf(def, ante), ante, k, state: opts.state || null, choice: opts.choice, paid: opts.paid, buy: opts.buy, way: opts.way || 0, noFeature: !!opts.noFeature });
  if (def.wheel && !opts.noFeature && !opts.buy) addWheel(def, r, stake, k, rand);
  if (def.sp && !opts.noFeature && !opts.buy && opts.paid !== false) addSpecial(def, r, round2(stake), k / kOf(def, opts.choice, false, ante, false), rand);
  r.k = k; if (ante) r.ante = true;      // the pay factor this round used: the screen shows token values with exactly it
  return r;
}
// Apply one player choice to a round that waits for one (round.done === false). round.hidden holds
// what the player must not see yet (server only). Returns the next round (done, or still waiting).
export function resolveRound(id, round, choice, opts = {}) {
  const def = RULES[id];
  if (!def.resolve || round.done) throw new Error('This round is not waiting for a choice.');
  const ctx = { stake: round.stake, k: opts.k ?? kOf(def), rand: opts.rand || Math.random, strips: stripsOf(def) };
  const x = def.resolve(def, ctx, round, round.hidden, choice);
  return x.hidden ? { ...x.round, hidden: x.hidden } : x.round;
}
// What the player may see of a round
export const publicRound = r => { if (!r) return r; const { hidden, ...rest } = r; return rest; };

// Replay a round from fixed screens (fixtures, rules-sheet examples). Single-spin games use grids[0].
import { stepRound } from './core.js';
export function replayRound(def, stake, fixture, k = kOf(def, fixture.choice)) {
  const ctx = { stake: round2(stake), k, strips: stripsOf(def), rand: Math.random, choice: fixture.choice, state: fixture.state || null };
  const grids = fixture.grids || (fixture.grid ? [fixture.grid] : []);
  let r = def.replay ? def.replay(def, ctx, grids, fixture.fx) : stepRound(def, ctx, grids[0], null);
  for (const c of fixture.fx?.choices || []) { if (r.done) break; const x = def.resolve(def, ctx, r, r.hidden, c); r = x.hidden ? { ...x.round, hidden: x.hidden } : x.round; }
  return r;
}
