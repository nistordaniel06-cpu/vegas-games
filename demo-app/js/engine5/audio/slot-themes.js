// Sound themes for every game of the casino that is not one of the five engine5 games: the 24 slots and the three table games.
// All sounds are synthesized in the browser (original compositions, no samples, no third-party recordings).
// A theme is built from a small spec (key, scale, instrument, percussion, tempo, motifs), so every game has its own
// sound for the same events: spinStart, reelStop, wildExpand, win (normal), bigWin, megaWin, special (feature/bonus),
// gambleWin, gambleLose, scatter, coin, tick, plus its own background music. Missing events fall back to DEFAULT.
import { mtof } from './synth.js';
import { DEFAULT } from './themes.js';

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], pent: [0, 2, 4, 7, 9], minpent: [0, 3, 5, 7, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], phryg: [0, 1, 3, 5, 7, 8, 10], harmmin: [0, 2, 3, 5, 7, 8, 11], mixo: [0, 2, 4, 5, 7, 9, 10], whole: [0, 2, 4, 6, 8, 10]
};
const stopPitch = [0, 1, 2, 3, 4];
const note = (sp, d) => { const s = SCALES[sp.scale], n = s.length; return sp.root + s[((d % n) + n) % n] + 12 * Math.floor(d / n); };

// one note in the game's instrument
function voice(sp, S, t, midi, { dur = 0.3, vol = 0.2 } = {}) {
  const f = mtof(midi);
  switch (sp.voice) {
    case 'bell': S.bell(t, { f, vol: vol * 0.8, dur: dur * 2.2, ratio: 3.5 }); break;
    case 'glass': S.bell(t, { f: f * 2, vol: vol * 0.6, dur: dur * 2.6, ratio: 2.01, index: 1.2 }); break;
    case 'pluck': S.pluck(t, { f, vol, dur: dur * 1.2 }); break;
    case 'harp': S.pluck(t, { f: f * 2, type: 'sine', vol: vol * 0.9, dur: dur * 1.8, lp: 6000 }); break;
    case 'marimba': S.pluck(t, { f, type: 'sine', vol, dur: dur * 0.8, lp: 2400, sub: true }); S.tone(t, { f: f * 4, dur: 0.05, vol: vol * 0.25, type: 'sine' }); break;
    case 'square': S.tone(t, { f, type: 'square', vol: vol * 0.45, dur: dur * 0.7, lp: 3200 }); break;
    case 'saw': S.tone(t, { f, type: 'sawtooth', vol: vol * 0.5, dur, lp: 2400, lpTo: 900, detune: 6 }); S.tone(t, { f, type: 'sawtooth', vol: vol * 0.3, dur, lp: 2400, lpTo: 900, detune: -7 }); break;
    case 'brass': S.tone(t, { f, type: 'sawtooth', vol: vol * 0.55, dur: dur * 1.3, lp: 700, lpTo: 2600, a: 0.04 }); S.tone(t, { f: f * 2, type: 'square', vol: vol * 0.12, dur: dur, lp: 1800 }); break;
    case 'organ': S.tone(t, { f, type: 'sine', vol: vol * 0.5, dur: dur * 1.4, a: 0.02 }); S.tone(t, { f: f * 2, type: 'sine', vol: vol * 0.3, dur: dur * 1.4, a: 0.02 }); S.tone(t, { f: f * 3, type: 'sine', vol: vol * 0.15, dur: dur * 1.4, a: 0.02 }); break;
    case 'flute': S.tone(t, { f: f * 2, type: 'sine', vol: vol * 0.7, dur: dur * 1.3, a: 0.05 }); S.noise(t, { dur: 0.08, vol: vol * 0.05, hp: 3000 }); break;
    case 'synth': S.tone(t, { f, type: 'sawtooth', vol: vol * 0.45, dur: dur * 1.1, lp: 400, lpTo: 3500, a: 0.01 }); S.tone(t, { f: f / 2, type: 'square', vol: vol * 0.2, dur: dur, lp: 600 }); break;
    case 'sax': S.tone(t, { f, type: 'sawtooth', vol: vol * 0.4, dur: dur * 1.3, lp: 1500, lpTo: 900, a: 0.03 }); S.tone(t, { f, type: 'sine', vol: vol * 0.3, dur: dur * 1.3, a: 0.03 }); break;
    default: S.pluck(t, { f, vol, dur });
  }
}
function perc(sp, S, t, v = 1) {
  switch (sp.perc) {
    case 'taiko': S.thump(t, 0.34 * v); S.thump(t + 0.09, 0.2 * v); break;
    case 'kick': S.kick(t, 0.42 * v); break;
    case 'hand': S.thump(t, 0.24 * v); S.noise(t + 0.01, { dur: 0.05, vol: 0.06 * v, hp: 1500 }); break;
    case 'tick': S.click(t, 0.3 * v); S.tone(t, { f: 180, to: 80, dur: 0.1, vol: 0.18 * v }); break;
    case 'soft': S.tone(t, { f: 110, to: 60, dur: 0.18, vol: 0.2 * v, a: 0.004 }); break;
    case 'water': S.noise(t, { dur: 0.16, vol: 0.09 * v, lp: 900, lpTo: 300 }); S.thump(t, 0.16 * v); break;
    default: S.thump(t, 0.2 * v);
  }
}

// build one theme from its spec
export function makeTheme(sp) {
  const n = d => note(sp, d), v = (S, t, d, o) => voice(sp, S, t, n(d) + (o?.up || 0), o);
  const fan = sp.fan, motif = sp.motif;
  const base = sp.root;
  return {
    spinStart(S, t) { perc(sp, S, t); S.noise(t + 0.02, { dur: 0.32, vol: 0.07, lp: sp.noise[0], lpTo: sp.noise[1] }); v(S, t + 0.03, motif[0], { dur: 0.12, vol: 0.12, up: 12 }); v(S, t + 0.1, motif[2], { dur: 0.12, vol: 0.12, up: 12 }); },
    reelStop(S, t, i = 0) { perc(sp, S, t, 0.8); v(S, t, stopPitch[i % 5] * 1 + sp.stopBase, { dur: 0.22, vol: 0.14, up: 12 }); },
    wildExpand(S, t) { S.riser(t, 0.6, sp.rise[0], sp.rise[1], 0.14); [0, 1, 2, 3, 4].forEach((d, k) => v(S, t + 0.25 + k * 0.08, motif[d % motif.length] + 7, { dur: 0.4, vol: 0.14, up: 12 })); },
    win(S, t, m = 1) { const c = 3 + Math.min(2, Math.floor(m / 3)); for (let k = 0; k < c; k++) v(S, t + k * sp.step, motif[k % motif.length], { dur: 0.3, vol: 0.2, up: 12 }); S.coins(t + 0.08, 5 + Math.min(6, Math.round(m)), 0.45, sp.coin); },
    bigWin(S, t) { perc(sp, S, t, 1.3); fan.forEach((d, k) => { v(S, t + k * sp.step * 1.4, d, { dur: 0.55, vol: 0.22, up: 12 }); if (k % 2 === 0) v(S, t + k * sp.step * 1.4, d - 7, { dur: 0.7, vol: 0.12 }); }); S.coins(t + 0.3, 26, 2, sp.coin); S.boom(t + fan.length * sp.step * 1.4, 0.22); },
    megaWin(S, t) { perc(sp, S, t, 1.5); perc(sp, S, t + 0.3, 1.2); const up = [...fan, ...fan.map(d => d + 2), ...fan.map(d => d + 4)]; up.forEach((d, k) => { v(S, t + k * sp.step * 1.1, d, { dur: 0.6, vol: 0.22, up: 12 }); v(S, t + k * sp.step * 1.1, d - 7, { dur: 0.8, vol: 0.12 }); }); S.coins(t + 0.2, 44, 3.4, sp.coin); S.boom(t + 0.1, 0.4); S.crackle(t + 1.2, 12, 2.4); },
    special(S, t) { S.riser(t, 1.3, sp.rise[0] * 0.7, sp.rise[1], 0.17); [0, 2, 4, 7].forEach((d, k) => v(S, t + 1.25 + k * 0.05, d, { dur: 1.2, vol: 0.16, up: 12 })); perc(sp, S, t + 1.3, 1.6); S.boom(t + 1.3, 0.35); },
    gambleWin(S, t) { v(S, t, motif[1], { dur: 0.3, vol: 0.2, up: 12 }); v(S, t + 0.11, motif[3] + 4, { dur: 0.4, vol: 0.2, up: 12 }); },
    gambleLose(S, t) { S.tone(t, { f: mtof(base + 12), to: mtof(base - 12), dur: 0.6, type: sp.voice === 'square' ? 'square' : 'sawtooth', vol: 0.16, lp: 500 }); perc(sp, S, t, 1.1); },
    scatter(S, t) { v(S, t, motif[2] + 7, { dur: 0.7, vol: 0.18, up: 12 }); v(S, t + 0.09, motif[3] + 9, { dur: 0.7, vol: 0.16, up: 12 }); },
    coin(S, t) { S.bell(t, { f: sp.coin * 0.75, vol: 0.09, dur: 0.4 }); S.bell(t + 0.05, { f: sp.coin, vol: 0.06, dur: 0.3 }); },
    tick(S, t, i = 0) { v(S, t, motif[i % motif.length] + 7, { dur: 0.1, vol: 0.09, up: 12 }); },
    tumble(S, t) { perc(sp, S, t, 0.7); v(S, t + 0.02, motif[1], { dur: 0.15, vol: 0.12, up: 12 }); },
    pop(S, t) { v(S, t, motif[2] + 5, { dur: 0.08, vol: 0.12, up: 12 }); },
    holdLock(S, t) { perc(sp, S, t); v(S, t, motif[0] + 5, { dur: 0.3, vol: 0.18, up: 12 }); },
    holdRespin(S, t) { S.click(t, 0.18); },
    bonusEnd(S, t) { v(S, t, motif[0], { dur: 0.6, vol: 0.2, up: 12 }); v(S, t + 0.12, motif[0] + 4, { dur: 0.7, vol: 0.18, up: 12 }); },
    music: { bpm: sp.bpm, bars: 8, bar(S, t, i, spb) {
      const prog = sp.prog[i % sp.prog.length];
      perc(sp, S, t, 0.45); if (sp.beat > 1) perc(sp, S, t + 2 * spb, 0.3);
      [0, 2, 4].forEach(d => S.tone(t, { f: mtof(n(prog + d) - 12), dur: spb * 3.7, type: sp.pad, vol: 0.045, a: 0.35, lp: 1200 }));
      const line = sp.line[i % sp.line.length];
      line.forEach((d, k) => { if (d != null) voice(sp, S, t + k * spb * (4 / line.length), n(prog + d) + 12, { dur: spb * 0.9, vol: 0.06 }); });
    } }
  };
}

// ---- the 24 slots: key (MIDI root), scale, instrument, percussion, tempo ----
const mk = (root, scale, voice, perc, bpm, o) => ({ root, scale, voice, perc, bpm, pad: 'triangle', beat: 2, step: 0.09, stopBase: 0, coin: 2400, noise: [600, 2600], rise: [200, 1800], motif: [0, 2, 4, 7], fan: [0, 2, 4, 5, 7, 9, 11, 14], prog: [0, 3, 4, 0], line: [[0, 2, 4, 2]], ...o });
export const SLOT_SPECS = {
  'royal-crown-40': mk(48, 'major', 'brass', 'taiko', 98, { motif: [0, 4, 7, 9], fan: [0, 4, 7, 9, 11, 14, 11, 14], prog: [0, 5, 3, 4], coin: 2200, line: [[0, 2, 4, 2]] }),
  'blazing-sevens': mk(52, 'major', 'square', 'kick', 124, { motif: [0, 2, 4, 7], step: 0.07, coin: 2900, pad: 'square', fan: [0, 2, 4, 7, 9, 7, 9, 11], prog: [0, 0, 5, 4], line: [[0, null, 2, 4, 7, 4, 2, null]] }),
  'candy-cascade': mk(60, 'lydian', 'marimba', 'soft', 110, { motif: [0, 2, 4, 6], step: 0.08, coin: 3000, rise: [300, 2600], fan: [0, 2, 4, 6, 7, 9, 11, 13], prog: [0, 4, 5, 3], line: [[0, 4, 2, 6]] }),
  'thunder-peak': mk(43, 'harmmin', 'saw', 'taiko', 88, { motif: [0, 2, 3, 5], step: 0.1, coin: 1900, noise: [300, 2000], rise: [90, 1400], pad: 'sawtooth', fan: [0, 3, 4, 7, 8, 10, 11, 14], prog: [0, 5, 3, 4], line: [[0, null, 3, null]] }),
  '40-golden-bells': mk(55, 'major', 'bell', 'tick', 104, { motif: [0, 4, 2, 7], coin: 3200, fan: [0, 2, 4, 7, 9, 11, 14, 16], prog: [0, 4, 3, 5], line: [[0, 4, 7, 4]] }),
  'lucky-clover-link': mk(50, 'dorian', 'flute', 'hand', 116, { motif: [0, 2, 4, 6], step: 0.085, coin: 2600, noise: [500, 3200], fan: [0, 2, 4, 6, 7, 9, 11, 13], prog: [0, 3, 6, 4], line: [[0, 2, 4, 2, 0, 2, 4, 6]] }),
  'diamond-fortune': mk(57, 'lydian', 'glass', 'soft', 90, { motif: [0, 4, 6, 9], step: 0.11, coin: 3800, rise: [400, 3000], fan: [0, 4, 6, 9, 11, 13, 14, 18], prog: [0, 6, 4, 2], pad: 'sine', line: [[0, null, 4, null, 6, null, 4, null]] }),
  'cherry-inferno': mk(45, 'minpent', 'saw', 'kick', 132, { motif: [0, 2, 3, 4], step: 0.07, coin: 2100, noise: [900, 4200], pad: 'sawtooth', fan: [0, 2, 3, 4, 5, 7, 8, 9], prog: [0, 0, 3, 2], line: [[0, null, 2, 3, null, 2, 0, null]] }),
  'desert-scroll': mk(50, 'harmmin', 'pluck', 'hand', 80, { motif: [0, 1, 4, 5], step: 0.12, coin: 2300, noise: [400, 1800], fan: [0, 1, 4, 5, 7, 5, 7, 8], prog: [0, 1, 0, 4], line: [[0, 1, 4, 1]] }),
  'big-catch-reels': mk(53, 'mixo', 'marimba', 'water', 108, { motif: [0, 2, 4, 5], coin: 2000, noise: [300, 1400], fan: [0, 2, 4, 5, 7, 9, 10, 12], prog: [0, 3, 4, 3], line: [[0, 2, 4, 5, 4, 2, 0, null]] }),
  'ruby-classic-15': mk(52, 'minor', 'organ', 'soft', 100, { motif: [0, 2, 4, 6], coin: 2500, fan: [0, 2, 4, 6, 7, 9, 11, 13], prog: [0, 5, 3, 4], pad: 'sine', line: [[0, 2, 4, 2]] }),
  'fruit-fiesta': mk(62, 'pent', 'marimba', 'hand', 128, { motif: [0, 1, 2, 3], step: 0.075, coin: 3100, fan: [0, 1, 2, 3, 4, 5, 6, 7], prog: [0, 2, 3, 1], line: [[0, 2, 1, 3, 2, 4, 3, null]] }),
  'super-hot-20': mk(47, 'minpent', 'square', 'kick', 140, { motif: [0, 2, 3, 4], step: 0.065, coin: 2800, pad: 'square', fan: [0, 2, 3, 4, 5, 6, 7, 9], prog: [0, 3, 0, 4], line: [[0, 2, 3, 2, 0, 2, 4, 3]] }),
  'golden-bell-deluxe': mk(60, 'pent', 'glass', 'tick', 96, { motif: [0, 2, 4, 3], step: 0.1, coin: 3500, fan: [0, 2, 4, 5, 7, 9, 10, 12], prog: [0, 2, 3, 1], pad: 'sine', line: [[0, 2, 4, 2]] }),
  'neon-sevens': mk(49, 'dorian', 'synth', 'kick', 120, { motif: [0, 3, 4, 6], step: 0.08, coin: 3300, noise: [800, 5000], rise: [150, 3200], pad: 'sawtooth', fan: [0, 3, 4, 6, 7, 10, 11, 13], prog: [0, 3, 5, 4], line: [[0, null, 3, null, 4, null, 3, null]] }),
  'clover-stacks': mk(64, 'pent', 'harp', 'hand', 112, { motif: [0, 2, 3, 4], step: 0.09, coin: 2700, fan: [0, 2, 3, 4, 5, 6, 7, 9], prog: [0, 1, 3, 2], pad: 'sine', line: [[0, 1, 2, 3, 4, 3, 2, 1]] }),
  'crown-of-sevens': mk(41, 'harmmin', 'brass', 'taiko', 92, { motif: [0, 2, 4, 5], step: 0.1, coin: 2000, fan: [0, 2, 4, 5, 7, 8, 10, 11], prog: [0, 5, 4, 3], pad: 'sawtooth', line: [[0, null, 2, 4]] }),
  'midnight-diamonds': mk(46, 'minor', 'glass', 'soft', 76, { motif: [0, 2, 4, 7], step: 0.13, coin: 3700, noise: [300, 1600], rise: [180, 2400], pad: 'sine', fan: [0, 2, 4, 7, 9, 11, 14, 16], prog: [0, 5, 2, 4], line: [[0, null, null, 4, null, 2, null, null]] }),
  'lucky-lemons': mk(65, 'major', 'pluck', 'tick', 136, { motif: [0, 4, 2, 7], step: 0.07, coin: 3400, fan: [0, 4, 7, 9, 11, 14, 16, 18], prog: [0, 3, 4, 0], line: [[0, 4, 2, 4, 0, 4, 7, 4]] }),
  'vegas-nights-40': mk(38, 'dorian', 'sax', 'soft', 104, { motif: [0, 3, 5, 7], step: 0.11, coin: 2300, noise: [500, 2400], pad: 'triangle', fan: [0, 3, 5, 7, 8, 10, 12, 14], prog: [0, 3, 5, 4], line: [[0, null, 3, 5, null, 3, 0, null]] }),
  'grape-escape': mk(57, 'minpent', 'flute', 'hand', 100, { motif: [0, 2, 3, 4], step: 0.1, coin: 2500, fan: [0, 2, 3, 4, 5, 6, 7, 9], prog: [0, 3, 2, 4], pad: 'sine', line: [[0, 2, 3, 4, 3, 2, 0, null]] }),
  'treasure-vault': mk(40, 'phryg', 'organ', 'taiko', 84, { motif: [0, 1, 3, 5], step: 0.12, coin: 1900, noise: [250, 1500], rise: [80, 1500], fan: [0, 1, 3, 5, 7, 8, 10, 12], prog: [0, 1, 0, 3], pad: 'sine', line: [[0, null, 1, null, 3, null, 1, null]] }),
  'hot-melon-5': mk(59, 'pent', 'marimba', 'kick', 126, { motif: [0, 2, 4, 3], step: 0.075, coin: 3000, fan: [0, 2, 4, 5, 6, 7, 9, 11], prog: [0, 3, 1, 4], line: [[0, 2, 4, 2, 0, null, 2, null]] }),
  'star-burst-20': mk(69, 'whole', 'glass', 'tick', 118, { motif: [0, 1, 3, 4], step: 0.08, coin: 4200, noise: [1200, 6000], rise: [500, 4000], pad: 'sine', fan: [0, 1, 2, 3, 4, 5, 6, 7], prog: [0, 2, 4, 1], line: [[0, null, 2, null, 4, null, 2, null]] })
};

// ---- table games: card, chip and ball sounds with their own small theme ----
const TABLE = {
  roulette: { sp: mk(43, 'minor', 'glass', 'tick', 80, { motif: [0, 2, 4, 7], fan: [0, 2, 4, 7, 9, 11, 14, 16], prog: [0, 5, 3, 4], coin: 3000, pad: 'sine', line: [[0, null, 4, null]] }),
    over: { tick(S, t) { S.tone(t, { f: 2200 + Math.random() * 300, to: 1500, dur: 0.03, vol: 0.1, type: 'triangle' }); }, coin(S, t) { S.tone(t, { f: 3400, to: 2800, dur: 0.07, vol: 0.12, type: 'sine' }); S.tone(t + 0.04, { f: 4200, dur: 0.06, vol: 0.08, type: 'sine' }); S.click(t, 0.14); }, spinStart(S, t) { S.noise(t, { dur: 1.1, vol: 0.05, lp: 500, lpTo: 3000 }); S.thump(t, 0.18); } } },
  blackjack: { sp: mk(45, 'dorian', 'sax', 'soft', 92, { motif: [0, 2, 3, 5], fan: [0, 2, 3, 5, 7, 9, 10, 12], prog: [0, 3, 4, 3], coin: 2600, line: [[0, null, 2, 3, null, 2, 0, null]] }),
    over: { tick(S, t) { S.noise(t, { dur: 0.06, vol: 0.14, hp: 2500 }); S.tone(t, { f: 700, to: 300, dur: 0.05, vol: 0.06, type: 'triangle' }); }, coin(S, t) { S.tone(t, { f: 3000, to: 2400, dur: 0.07, vol: 0.12 }); S.click(t, 0.12); } } },
  poker: { sp: mk(40, 'phryg', 'organ', 'soft', 84, { motif: [0, 1, 3, 5], fan: [0, 1, 3, 5, 7, 8, 10, 12], prog: [0, 1, 4, 3], coin: 2300, pad: 'sine', line: [[0, null, 3, null]] }),
    over: { tick(S, t) { S.noise(t, { dur: 0.05, vol: 0.12, hp: 2200 }); }, coin(S, t) { S.tone(t, { f: 2800, to: 2200, dur: 0.08, vol: 0.12 }); S.tone(t + 0.05, { f: 3300, dur: 0.06, vol: 0.08 }); S.click(t, 0.12); } } }
};

export const SLOT_THEMES = Object.fromEntries(Object.entries(SLOT_SPECS).map(([id, sp]) => [id, makeTheme(sp)]));
export const TABLE_THEMES = Object.fromEntries(Object.entries(TABLE).map(([id, x]) => [id, { ...makeTheme(x.sp), ...x.over }]));
export const SLOT_IDS = Object.keys(SLOT_SPECS);
export const themeFor = id => SLOT_THEMES[id] || TABLE_THEMES[id] || null;
void DEFAULT;
