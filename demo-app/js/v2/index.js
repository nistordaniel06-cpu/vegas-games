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

export const TARGET_RTP = 0.955;   // proposed parameter, flagged for owner review
export const RULES = Object.fromEntries([...CLASSICS, ...RESPINS, ...HOLDS, ...GRIDS, ...FREESPINS, ...INTERACTIVE, ...ENGINE5].map(d => [d.id, d]));
const strips = new Map();
export const stripsOf = def => { if (!strips.has(def.id)) strips.set(def.id, buildStrips(def)); return strips.get(def.id); };
// Neon Sevens: one factor per reel pair so every pair has the same expected return
export const kOf = (def, choice, noFeature) => (noFeature && CAL[def.id]?.kOff) || (choice != null && CAL[def.id]?.kChoice?.[choice]) || CAL[def.id]?.k || 1;
export const isV2 = id => !!RULES[id];

// Play one round. rand: () => [0,1). Same code in the browser, the server and the tests.
export function playRound(id, stake, rand, opts = {}) {
  const def = RULES[id];
  return def.play(def, { stake: round2(stake), rand, strips: stripsOf(def), k: opts.k ?? kOf(def, opts.choice, opts.noFeature), state: opts.state || null, choice: opts.choice, paid: opts.paid, buy: opts.buy, noFeature: !!opts.noFeature });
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
