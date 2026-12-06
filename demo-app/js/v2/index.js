// Rules registry v2: one versioned definition per migrated game.
// Games not listed here still use the original engine (js/engine.js) until they are migrated.
import { buildStrips, round2 } from './core.js';
import { CLASSICS } from './classics.js';
import { CAL } from './cal.js';

export const TARGET_RTP = 0.955;   // proposed parameter, flagged for owner review
export const RULES = Object.fromEntries([...CLASSICS].map(d => [d.id, d]));
const strips = new Map();
export const stripsOf = def => { if (!strips.has(def.id)) strips.set(def.id, buildStrips(def)); return strips.get(def.id); };
export const kOf = def => CAL[def.id]?.k ?? 1;
export const isV2 = id => !!RULES[id];

// Play one round. rand: () => [0,1). Same code in the browser, the server and the tests.
export function playRound(id, stake, rand, opts = {}) {
  const def = RULES[id];
  return def.play(def, { stake: round2(stake), rand, strips: stripsOf(def), k: opts.k ?? kOf(def), state: opts.state || null });
}
