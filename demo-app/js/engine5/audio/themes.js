// Sound themes: one per game, all synthesized (original compositions, no samples, no third-party recordings).
// A theme is an object of event functions (S, t, arg) plus `music`. Missing events fall back to DEFAULT.
// Win tiers (AudioManager.onWin): win < big (>= 10x bet) < mega (>= 50x bet) ; `special` = feature trigger (free spins, bonus).
import { mtof } from './synth.js';

const stopPitch = [0, 2, 4, 5, 7];                                      // reel stop pitch steps (per reel index)
const chord = (S, t, notes, fn, gap = 0) => notes.forEach((n, i) => fn(t + i * gap, n));

export const DEFAULT = {
  spinStart(S, t) { S.click(t); S.noise(t + 0.02, { dur: 0.35, vol: 0.08, lp: 600, lpTo: 2400 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.25); S.click(t, 0.15); },
  wildExpand(S, t) { S.riser(t, 0.5, 300, 1800, 0.15); S.bell(t + 0.5, { f: mtof(84), vol: 0.2 }); },
  win(S, t, m = 1) { S.coins(t, 4 + Math.min(8, Math.round(m)), 0.5); },
  bigWin(S, t) { S.coins(t, 24, 1.8); S.boom(t, 0.3); },
  megaWin(S, t) { S.coins(t, 40, 3); S.boom(t, 0.5); S.crackle(t + 0.4, 10, 2.4); },
  special(S, t) { S.riser(t, 1.0, 200, 2000, 0.2); S.boom(t + 1.0, 0.4); },
  gambleWin(S, t) { S.bell(t, { f: mtof(79), vol: 0.2 }); S.bell(t + 0.12, { f: mtof(86), vol: 0.2 }); },
  gambleLose(S, t) { S.tone(t, { f: 200, to: 60, dur: 0.5, type: 'sawtooth', vol: 0.2, lp: 600 }); },
  scatter(S, t) { S.bell(t, { f: mtof(88), vol: 0.2 }); },
  tumble(S, t) { S.thump(t, 0.2); },
  pop(S, t) { S.tone(t, { f: 900, to: 200, dur: 0.08, vol: 0.2 }); },
  bombLand(S, t) { S.thump(t, 0.4); },
  explosion(S, t) { S.boom(t, 0.5); },
  fireworks(S, t) { S.crackle(t, 12, 2.5); },
  holdLock(S, t) { S.thump(t, 0.4); S.bell(t, { f: mtof(76), vol: 0.2 }); },
  holdRespin(S, t) { S.click(t); },
  bonusEnd(S, t) { S.bell(t, { f: mtof(72), vol: 0.25 }); },
  music: { bpm: 100, bars: 4, bar() {} }
};

// ---- golden-book: ancient temple. Phrygian-dominant scale, hand drums, oud-like plucks, shimmering bells ----
const PD = [0, 1, 4, 5, 7, 8, 10, 12];                                    // phrygian dominant
const egy = (root, deg) => root + PD[deg % 8] + 12 * Math.floor(deg / 8);
export const GOLDEN_BOOK = {
  spinStart(S, t) { S.thump(t, 0.35); S.thump(t + 0.12, 0.25); S.noise(t + 0.05, { dur: 0.4, vol: 0.07, lp: 500, lpTo: 2000 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.3); S.pluck(t, { f: mtof(egy(50, stopPitch[i % 5])), dur: 0.3, vol: 0.18 }); },
  wildExpand(S, t) { S.riser(t, 0.7, 200, 1600, 0.16); [0, 2, 4, 6, 7].forEach((d, k) => S.bell(t + 0.2 + k * 0.1, { f: mtof(egy(72, d)), vol: 0.14, dur: 1.2 })); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 5].slice(0, 2 + Math.min(2, Math.floor(m / 4))), 0.09, (tt, d) => S.pluck(tt, { f: mtof(egy(67, d)), vol: 0.22 })); S.coins(t + 0.1, 5, 0.4, 2200); },
  bigWin(S, t) { S.thump(t, 0.5); S.run(t, [0, 2, 4, 5, 7, 5, 7, 9], 0.14, (tt, d) => { S.pluck(tt, { f: mtof(egy(60, d)), vol: 0.26, dur: 0.5 }); S.bell(tt, { f: mtof(egy(72, d)), vol: 0.1, dur: 0.8 }); }); S.coins(t + 0.3, 26, 1.7, 2300); },
  megaWin(S, t) { S.thump(t, 0.6); S.thump(t + 0.3, 0.5); S.run(t, [0, 2, 4, 5, 7, 8, 9, 11, 12, 11, 12, 14], 0.16, (tt, d) => { S.pluck(tt, { f: mtof(egy(55, d)), vol: 0.28, dur: 0.6 }); S.bell(tt, { f: mtof(egy(67, d)), vol: 0.12, dur: 1 }); }); S.coins(t, 44, 3.2, 2400); S.crackle(t + 0.8, 12, 2.4); },
  special(S, t) { S.riser(t, 1.4, 120, 2200, 0.2); S.run(t + 1.2, [0, 1, 4, 5, 7], 0.14, (tt, d) => S.bell(tt, { f: mtof(egy(64, d)), vol: 0.2, dur: 1.5 })); S.boom(t + 1.4, 0.5); },
  gambleWin(S, t) { S.pluck(t, { f: mtof(egy(67, 4)), vol: 0.25 }); S.bell(t + 0.1, { f: mtof(egy(79, 7)), vol: 0.2 }); },
  gambleLose(S, t) { S.tone(t, { f: mtof(egy(50, 1)), to: mtof(38), dur: 0.7, type: 'sawtooth', vol: 0.2, lp: 500 }); S.thump(t, 0.4); },
  scatter(S, t) { S.bell(t, { f: mtof(egy(76, 4)), vol: 0.22, dur: 1.2 }); },
  music: { bpm: 72, bars: 8, bar(S, t, i, spb) {
    S.tone(t, { f: mtof(38), dur: spb * 4, type: 'sine', vol: 0.06, a: spb, curve: 'lin' });                      // drone
    [0, 2, 3.5].forEach((b, k) => S.thump(t + b * spb, k === 0 ? 0.16 : 0.08));
    const line = [[0, 1, 4, 1], [4, 5, 4, 1], [0, 1, 4, 7], [7, 5, 4, 1]][i % 4];
    line.forEach((d, k) => S.pluck(t + k * spb, { f: mtof(egy(62, d)), dur: spb * 0.9, vol: 0.09 }));
  } }
};

// ---- blazing-fruits: classic arcade slot. Square-wave arpeggios, mechanical clicks, bright coin dings ----
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12];
const maj = (root, deg) => root + MAJ[deg % 8] + 12 * Math.floor(deg / 8);
export const BLAZING_FRUITS = {
  spinStart(S, t) { S.click(t, 0.3); S.run(t + 0.03, [0, 2, 4, 7], 0.045, (tt, d) => S.tone(tt, { f: mtof(maj(72, d)), dur: 0.06, type: 'square', vol: 0.07 })); },
  reelStop(S, t, i = 0) { S.click(t, 0.3); S.tone(t, { f: mtof(maj(60, stopPitch[i % 5] / 2 | 0 || i)), dur: 0.07, type: 'square', vol: 0.1 }); },
  wildExpand(S, t) { S.run(t, [0, 2, 4, 7, 9, 11, 14], 0.05, (tt, d) => S.tone(tt, { f: mtof(maj(72, d)), dur: 0.08, type: 'square', vol: 0.1 })); },
  win(S, t, m = 1) { const n = 3 + Math.min(4, Math.floor(m / 2)); S.run(t, Array.from({ length: n }, (_, i) => i * 2 % 8), 0.07, (tt, d) => S.tone(tt, { f: mtof(maj(76, d)), dur: 0.1, type: 'square', vol: 0.11 })); S.coins(t + 0.1, 4, 0.3, 3000, 0.1); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 7, 4, 7, 9, 11, 14], 0.1, (tt, d) => { S.tone(tt, { f: mtof(maj(72, d)), dur: 0.14, type: 'square', vol: 0.12 }); S.tone(tt, { f: mtof(maj(60, d)), dur: 0.14, type: 'triangle', vol: 0.12 }); }); S.coins(t + 0.2, 30, 2, 2800); },
  megaWin(S, t) { S.run(t, [0, 2, 4, 7, 9, 11, 14, 11, 14, 16, 18, 21], 0.1, (tt, d) => { S.tone(tt, { f: mtof(maj(72, d)), dur: 0.16, type: 'square', vol: 0.13 }); S.kick(tt, 0.2); }); S.coins(t, 50, 3.4, 2800); S.crackle(t + 0.6, 12, 2.6); },
  special(S, t) { S.run(t, [0, 4, 7, 12, 7, 12, 16, 19], 0.08, (tt, d) => S.tone(tt, { f: mtof(60 + d), dur: 0.12, type: 'square', vol: 0.12 })); S.riser(t + 0.5, 0.6, 400, 3000, 0.12); },
  gambleWin(S, t) { S.run(t, [0, 4, 7], 0.06, (tt, d) => S.tone(tt, { f: mtof(72 + d), dur: 0.1, type: 'square', vol: 0.12 })); },
  gambleLose(S, t) { S.run(t, [7, 4, 0], 0.1, (tt, d) => S.tone(tt, { f: mtof(60 + d), dur: 0.14, type: 'square', vol: 0.12 })); },
  scatter(S, t) { S.tone(t, { f: mtof(91), dur: 0.15, type: 'square', vol: 0.12 }); S.tone(t + 0.08, { f: mtof(96), dur: 0.2, type: 'square', vol: 0.12 }); },
  music: { bpm: 132, bars: 8, bar(S, t, i, spb) {
    const bass = [0, 0, 5, 7][i % 4];
    [0, 1, 2, 3].forEach(k => { S.tone(t + k * spb, { f: mtof(36 + bass), dur: spb * 0.5, type: 'triangle', vol: 0.12 }); if (k % 2 === 0) S.kick(t + k * spb, 0.12); });
    [0, 2, 4, 2, 4, 7, 4, 2].forEach((d, k) => S.tone(t + k * spb / 2, { f: mtof(maj(72 + bass, d)), dur: spb * 0.4, type: 'square', vol: 0.045 }));
  } }
};

// ---- burning-hot-vegas (r36.20): a classic land-based fruit machine, in the spirit of the owner's reference video
// (original synthesis, no samples): a rolling wooden ostinato while the reels spin (one bar every 0.32 s: low pluck,
// tick, two marimba dings), heavy clunks when the reels land, and wins as a pour of coins — low thumps every 0.3 s with
// bright metallic clinks — longer and denser for bigger wins. No background music between spins, like a cabinet.
// r36.21 Burning Hot Vegas: tuned against the reference pack the owner sent (tempo, key, timing, how low and how loud),
// all synthesized here with our own notes: nothing is sampled from the original game.
const fChord = (S, t, notes, vol, dur = 0.9) => notes.forEach((n, i) => S.bell(t + i * 0.004, { f: mtof(n), vol: vol * (i ? 0.75 : 1), dur, ratio: 3.01, index: 1.6 }));
// win music: our own F-minor vamp, one step every 0.3 s — bass on the beat, a two-note stab on the off-beat,
// a kick under every beat and a few coin clinks; ends on a bright F-major chord
const BASS = [41, 41, 48, 51, 41, 41, 44, 46, 41, 41, 48, 53, 46, 44, 43, 48];
const STAB = [[56, 60], [56, 60], [55, 58], [56, 60], [56, 61], [56, 60], [55, 58], [55, 60]];
const winMusic = (S, t, span, vol = 1) => {
  const steps = Math.max(2, Math.round(span / 0.3));
  for (let k = 0; k < steps; k++) {
    const tt = t + k * 0.3, b = BASS[k % BASS.length], st = STAB[k % STAB.length], acc = k % 4 === 0 ? 1 : 0.8;
    S.kick(tt, 0.26 * vol * acc);
    S.tone(tt, { f: mtof(b), dur: 0.28, type: 'sawtooth', vol: 0.3 * vol * acc, lp: 900, lpTo: 400, a: 0.005 });
    S.tone(tt, { f: mtof(b + 12), dur: 0.22, type: 'triangle', vol: 0.2 * vol * acc, a: 0.005 });
    S.tone(tt, { f: mtof(b) / 2, dur: 0.27, type: 'sine', vol: 0.12 * vol * acc, a: 0.005 });
    st.forEach(n => S.tone(tt + 0.15, { f: mtof(n), dur: 0.14, type: 'square', vol: 0.12 * vol, lp: 1400, lpTo: 600, a: 0.006 }));
    if (k % 4 === 0) [53, 56, 60].forEach(n => S.tone(tt, { f: mtof(n), dur: 1.15, type: 'sawtooth', vol: 0.06 * vol, lp: 800, lpTo: 500, a: 0.04 }));
    if (k % 2 === 1) S.bell(tt + 0.07 + S._r() * 0.08, { f: 1700 + S._r() * 600, vol: 0.04 * vol, dur: 0.25, ratio: 2.76, index: 1.1 });
  }
  const te = t + steps * 0.3;
  [53, 57, 60, 65].forEach((n, i) => S.tone(te + i * 0.01, { f: mtof(n), dur: 1.1, type: 'sawtooth', vol: 0.09 * vol, lp: 1800, lpTo: 500, a: 0.01 }));
  S.tone(te, { f: mtof(29), dur: 1.1, type: 'sine', vol: 0.32 * vol, a: 0.01 }); S.kick(te, 0.5 * vol);
};
export const BURNING_HOT = {
  ownWins: true, cutOnSpin: true,
  spinStart(S, t) { S.click(t, 0.3); fChord(S, t + 0.02, [65, 69, 72], 0.16, 0.45); },
  // called every 80 ms while the reels spin (sound.js): a bell chord on F every 4 steps (0.32 s), a soft tick between
  spinTick(S, t, n = 0) {
    const k = n % 4, bar = Math.floor(n / 4) % 2;
    if (k === 0) { fChord(S, t, bar ? [69, 72, 77] : [65, 69, 72], 0.24, 0.45); S.tone(t, { f: mtof(bar ? 53 : 48), dur: 0.22, type: 'triangle', vol: 0.34, a: 0.003 }); }
    if (k === 2) S.click(t, 0.12);
  },
  reelStop(S, t, i = 0) { S.tone(t, { f: 200 + i * 8, to: 110, dur: 0.16, type: 'triangle', vol: 0.34, a: 0.002 }); S.noise(t, { dur: 0.05, vol: 0.12, lp: 1200 }); S.kick(t, 0.18); },
  // the Clover bursts into fire (~1.8 s): a low roar that swells, a rising run of our own on F, then a deep hit
  wildExpand(S, t) {
    S.noise(t, { dur: 1.3, vol: 0.7, lp: 300, lpTo: 900, a: 0.2 });
    S.tone(t, { f: 45, to: 70, dur: 1.3, type: 'sine', vol: 0.5, a: 0.2 });
    S.tone(t, { f: 110, to: 220, dur: 1.1, type: 'sawtooth', vol: 0.3, lp: 700, a: 0.2 });
    S.tone(t, { f: 165, to: 330, dur: 1.1, type: 'triangle', vol: 0.34, a: 0.2 }); S.tone(t, { f: 220, to: 262, dur: 1.2, type: 'sawtooth', vol: 0.14, lp: 500, a: 0.25 });
    S.run(t + 0.45, [65, 69, 72, 74, 77, 81, 84, 86, 89], 0.065, (tt, n) => S.bell(tt, { f: mtof(n), vol: 0.05, dur: 0.5, ratio: 3.01, index: 1.2 }));
    S.kick(t + 1.15, 0.7); S.tone(t + 1.15, { f: 130, to: 55, dur: 0.6, type: 'triangle', vol: 0.4 }); fChord(S, t + 1.15, [65, 69, 72], 0.07);
  },
  win(S, t, m = 1) { winMusic(S, t, 0.9 + Math.min(2.7, m * 0.2), 1.4); },
  bigWin(S, t) { winMusic(S, t, 4.8, 1.6); },
  megaWin(S, t) { winMusic(S, t, 6.6, 1.7); S.boom(t, 0.3); S.crackle(t + 0.6, 8, 3, 0.12); },
  coin(S, t) { S.bell(t, { f: 1900, vol: 0.07, dur: 0.25, ratio: 2.76, index: 1.1 }); S.kick(t, 0.1); },
  tick(S, t, i = 0) { S.tone(t, { f: mtof(BASS[i % BASS.length]), dur: 0.2, type: 'sawtooth', vol: 0.14, lp: 700 }); if (i % 2 === 0) S.kick(t, 0.16); },
  scatter(S, t) { fChord(S, t, [72, 77, 81], 0.15); fChord(S, t + 0.32, [77, 81, 84], 0.12); },
  gambleWin(S, t) { fChord(S, t, [65, 69, 72], 0.14); fChord(S, t + 0.16, [69, 72, 77], 0.14); S.kick(t, 0.2); },
  gambleLose(S, t) { S.tone(t, { f: 220, to: 70, dur: 0.5, type: 'triangle', vol: 0.2 }); S.kick(t, 0.25); },
  music: { bpm: 100, bars: 1, bar() {} }
};

// ---- regal-crown: royal court. Brass-like fanfares, timpani, chimes, major keys ----
const brass = (S, t, midi, dur, vol = 0.14) => { S.tone(t, { f: mtof(midi), dur, type: 'sawtooth', vol, lp: 900, lpTo: 2600, a: 0.04 }); S.tone(t, { f: mtof(midi) * 1.004, dur, type: 'sawtooth', vol: vol * 0.6, lp: 900, lpTo: 2600, a: 0.04 }); };
export const REGAL_CROWN = {
  spinStart(S, t) { S.thump(t, 0.3); S.noise(t + 0.02, { dur: 0.3, vol: 0.06, lp: 800, lpTo: 3000 }); brass(S, t + 0.05, 67, 0.2, 0.08); },
  reelStop(S, t, i = 0) { S.thump(t, 0.28); S.bell(t, { f: mtof(maj(72, stopPitch[i % 5])), vol: 0.1, dur: 0.5, ratio: 2 }); },
  wildExpand(S, t) { brass(S, t, 60, 0.5, 0.12); brass(S, t + 0.1, 67, 0.5, 0.12); brass(S, t + 0.2, 72, 0.7, 0.14); S.bell(t + 0.4, { f: mtof(96), vol: 0.14, dur: 1.2 }); },
  win(S, t, m = 1) { brass(S, t, 67, 0.2, 0.12); brass(S, t + 0.14, 72, 0.3, 0.14); S.coins(t + 0.2, 5 + Math.min(5, Math.round(m / 2)), 0.5, 2200); },
  bigWin(S, t) { S.kick(t, 0.5); [[60, 0], [64, 0.15], [67, 0.3], [72, 0.5]].forEach(([n, d]) => brass(S, t + d, n, 0.7, 0.16)); S.thump(t + 0.5, 0.5); S.coins(t + 0.5, 28, 2, 2200); },
  megaWin(S, t) { S.thump(t, 0.6); [[55, 0], [60, 0.2], [64, 0.4], [67, 0.6], [72, 0.9], [76, 1.2], [79, 1.5]].forEach(([n, d]) => { brass(S, t + d, n, 0.9, 0.17); S.bell(t + d, { f: mtof(n + 24), vol: 0.1, dur: 1.4 }); }); S.coins(t, 50, 3.4, 2200); S.crackle(t + 1, 14, 2.2); },
  special(S, t) { S.riser(t, 1.2, 150, 1800, 0.16); [[60, 1.2], [64, 1.25], [67, 1.3], [72, 1.35]].forEach(([n, d]) => brass(S, t + d, n, 1.2, 0.17)); S.thump(t + 1.2, 0.6); },
  gambleWin(S, t) { brass(S, t, 67, 0.2, 0.12); brass(S, t + 0.12, 74, 0.35, 0.14); },
  gambleLose(S, t) { brass(S, t, 55, 0.5, 0.12); S.thump(t, 0.4); },
  scatter(S, t) { S.bell(t, { f: mtof(91), vol: 0.2, dur: 1, ratio: 2 }); S.bell(t + 0.1, { f: mtof(95), vol: 0.16, dur: 1, ratio: 2 }); },
  music: { bpm: 96, bars: 8, bar(S, t, i, spb) {
    const prog = [0, 5, 7, 0, 4, 5, 7, 0][i % 8];
    S.thump(t, 0.14); S.thump(t + 2 * spb, 0.08);
    [0, 4, 7].forEach(d => S.tone(t, { f: mtof(48 + prog + d), dur: spb * 3.6, type: 'triangle', vol: 0.05, a: 0.3 }));
    [0, 2, 4, 2].forEach((d, k) => S.bell(t + k * spb, { f: mtof(72 + prog + MAJ[d]), vol: 0.05, dur: spb * 1.2, ratio: 2 }));
  } }
};

// ---- crown-bell-link-40: bells and coins. FM bells, coin clinks, hold-and-spin lock stingers, pulsing electro bass ----
export const CROWN_BELL_LINK = {
  spinStart(S, t) { S.click(t); S.bell(t + 0.02, { f: mtof(84), vol: 0.1, dur: 0.4 }); S.noise(t + 0.04, { dur: 0.3, vol: 0.06, lp: 900, lpTo: 3500 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.25); S.bell(t, { f: mtof(maj(79, stopPitch[i % 5])), vol: 0.12, dur: 0.4 }); },
  wildExpand(S, t) { S.riser(t, 0.5, 400, 2400, 0.14); [84, 88, 91, 96].forEach((n, k) => S.bell(t + 0.3 + k * 0.07, { f: mtof(n), vol: 0.14, dur: 1.2 })); },
  win(S, t, m = 1) { S.bell(t, { f: mtof(84), vol: 0.18 }); S.bell(t + 0.1, { f: mtof(88), vol: 0.16 }); S.coins(t + 0.15, 6 + Math.min(6, Math.round(m / 2)), 0.5, 2600, 0.14); },
  bigWin(S, t) { [72, 76, 79, 84, 88, 91].forEach((n, k) => S.bell(t + k * 0.12, { f: mtof(n), vol: 0.2, dur: 1.4 })); S.coins(t + 0.3, 34, 2.2, 2600, 0.16); S.kick(t, 0.4); },
  megaWin(S, t) { S.kick(t, 0.6); [60, 64, 67, 72, 76, 79, 84, 88, 91, 96].forEach((n, k) => S.bell(t + k * 0.14, { f: mtof(n), vol: 0.2, dur: 1.8 })); S.coins(t, 60, 3.6, 2600, 0.16); S.crackle(t + 0.8, 14, 2.6); },
  special(S, t) { S.riser(t, 1.1, 200, 2600, 0.18); [84, 88, 91].forEach((n, k) => S.bell(t + 1.1 + k * 0.06, { f: mtof(n), vol: 0.24, dur: 2 })); S.boom(t + 1.1, 0.5); },
  gambleWin(S, t) { S.bell(t, { f: mtof(84), vol: 0.2 }); S.bell(t + 0.1, { f: mtof(91), vol: 0.2 }); },
  gambleLose(S, t) { S.tone(t, { f: 180, to: 50, dur: 0.5, type: 'sawtooth', vol: 0.18, lp: 500 }); },
  scatter(S, t) { S.bell(t, { f: mtof(91), vol: 0.22 }); },
  holdLock(S, t) { S.thump(t, 0.45); S.coins(t, 3, 0.1, 2800, 0.16); S.bell(t + 0.02, { f: mtof(79), vol: 0.22, dur: 0.9 }); },
  holdRespin(S, t) { S.click(t, 0.2); S.tone(t, { f: 300, to: 900, dur: 0.15, type: 'square', vol: 0.06 }); },
  bonusEnd(S, t) { [72, 76, 79, 84].forEach((n, k) => S.bell(t + k * 0.12, { f: mtof(n), vol: 0.2, dur: 1.4 })); S.coins(t + 0.3, 16, 1.2, 2600); },
  music: { bpm: 118, bars: 8, bar(S, t, i, spb) {
    const root = [0, 0, 3, 5][i % 4];
    for (let k = 0; k < 8; k++) S.tone(t + k * spb / 2, { f: mtof(36 + root), dur: spb * 0.4, type: 'sawtooth', vol: 0.05, lp: 500 });
    S.kick(t, 0.13); S.kick(t + 2 * spb, 0.13);
    [0, 4, 7, 12].forEach((d, k) => S.bell(t + k * spb, { f: mtof(72 + root + d), vol: 0.05, dur: spb * 1.4 }));
  } }
};

// ---- sweet-tumble: candy world. Marimba / glockenspiel, bubble pops, sugar sparkles, big bomb booms ----
const PEN = [0, 2, 4, 7, 9, 12, 14, 16];
const pen = (root, deg) => root + PEN[deg % 8];
const marimba = (S, t, midi, vol = 0.2) => { S.tone(t, { f: mtof(midi), dur: 0.35, vol, a: 0.002 }); S.tone(t, { f: mtof(midi) * 4, dur: 0.08, vol: vol * 0.35, a: 0.001 }); };
export const SWEET_TUMBLE = {
  spinStart(S, t) { S.tone(t, { f: 400, to: 1200, dur: 0.12, vol: 0.12 }); S.run(t + 0.06, [0, 2, 4], 0.05, (tt, d) => marimba(S, tt, pen(72, d), 0.1)); },
  reelStop(S, t, i = 0) { marimba(S, t, pen(60, stopPitch[i % 5] % 8), 0.14); },
  wildExpand(S, t) { S.run(t, [0, 1, 2, 3, 4, 5], 0.05, (tt, d) => marimba(S, tt, pen(76, d), 0.14)); },
  win(S, t, m = 1) { const n = 3 + Math.min(4, Math.floor(m / 2)); S.run(t, Array.from({ length: n }, (_, i) => i), 0.07, (tt, d) => marimba(S, tt, pen(76, d), 0.17)); S.coins(t + 0.1, 3, 0.3, 3200, 0.08); },
  bigWin(S, t) { S.run(t, [0, 1, 2, 3, 4, 5, 6, 7], 0.09, (tt, d) => { marimba(S, tt, pen(67, d), 0.2); S.bell(tt, { f: mtof(pen(91, d)), vol: 0.07, dur: 0.8 }); }); S.coins(t + 0.4, 26, 1.8, 3000, 0.12); S.boom(t + 0.8, 0.3); },
  megaWin(S, t) { S.run(t, [0, 1, 2, 3, 4, 5, 6, 7, 6, 7, 5, 7], 0.1, (tt, d) => { marimba(S, tt, pen(67, d), 0.22); S.bell(tt, { f: mtof(pen(91, d)), vol: 0.09, dur: 1 }); }); S.coins(t, 46, 3.2, 3000, 0.12); S.crackle(t + 0.6, 16, 2.6); S.boom(t + 1.2, 0.4); },
  special(S, t) { S.riser(t, 1.2, 300, 3200, 0.14); S.run(t + 1.1, [0, 2, 4, 7, 5, 7, 9, 12], 0.07, (tt, d) => marimba(S, tt, 72 + d, 0.2)); S.bell(t + 1.7, { f: mtof(96), vol: 0.2, dur: 2 }); },
  gambleWin(S, t) { marimba(S, t, 79, 0.2); marimba(S, t + 0.09, 86, 0.2); },
  gambleLose(S, t) { S.tone(t, { f: 500, to: 120, dur: 0.4, vol: 0.18 }); },
  scatter(S, t) { S.bell(t, { f: mtof(93), vol: 0.2, dur: 1 }); marimba(S, t + 0.05, 84, 0.16); },
  tumble(S, t) { S.tone(t, { f: 700, to: 300, dur: 0.15, vol: 0.12 }); S.thump(t + 0.1, 0.12); },
  pop(S, t) { S.tone(t, { f: 1000 + (t * 997 % 600), to: 250, dur: 0.07, vol: 0.2, a: 0.001 }); S.noise(t, { dur: 0.03, vol: 0.08, hp: 3000 }); },
  bombLand(S, t) { S.thump(t, 0.45); S.tone(t + 0.02, { f: 180, to: 90, dur: 0.2, type: 'square', vol: 0.1 }); },
  explosion(S, t) { S.boom(t, 0.6); S.noise(t, { dur: 0.4, vol: 0.2, hp: 1500 }); },
  fireworks(S, t) { S.crackle(t, 16, 3, 0.2); S.bell(t + 0.5, { f: mtof(96), vol: 0.14, dur: 1.5 }); S.bell(t + 1.4, { f: mtof(100), vol: 0.12, dur: 1.5 }); },
  music: { bpm: 112, bars: 8, bar(S, t, i, spb) {
    const prog = [0, 5, 7, 4][i % 4];
    [0, 2].forEach(k => S.tone(t + k * spb, { f: mtof(40 + prog), dur: spb * 1.6, vol: 0.09, lp: 700 }));
    [0, 2, 4, 3, 2, 4, 5, 2].forEach((d, k) => marimba(S, t + k * spb / 2, pen(72 + prog, d), 0.045));
  } }
};

export const THEMES = { 'golden-book': GOLDEN_BOOK, 'blazing-fruits': BLAZING_FRUITS, 'burning-hot-vegas': BURNING_HOT, 'burning-vegas-20': BURNING_HOT, 'burning-vegas-40': BURNING_HOT, 'burning-vegas-100': BURNING_HOT, 'regal-crown': REGAL_CROWN, 'crown-bell-link-40': CROWN_BELL_LINK, 'sweet-tumble': SWEET_TUMBLE };
