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

// r36.25 Shining Vegas 10: bright, ringing, golden. Styled on the tempo, register and feel of the reference video the
// owner sent (a classic crown fruit slot): all synthesized here with our own notes in C, nothing sampled or copied.
const SV_RING = [84, 88, 91, 96, 91, 88];                         // C6 E6 G6 C7 G6 E6: the ringing win counter
const svRing = (S, t, span, vol = 1) => {
  const n = Math.max(4, Math.round(span / 0.09));
  for (let i = 0; i < n; i++) { const tt = t + i * 0.09, f = mtof(SV_RING[i % SV_RING.length]); S.bell(tt, { f, vol: 0.075 * vol, dur: 0.3, ratio: 3.5, index: 1.3 }); if (i % 3 === 0) S.bell(tt, { f: f / 2, vol: 0.04 * vol, dur: 0.4, ratio: 2, index: 0.8 }); }
  return t + n * 0.09;
};
const svBrass = (S, t, notes, dur, vol) => notes.forEach(n => { S.tone(t, { f: mtof(n), dur, type: 'sawtooth', vol, lp: 2400, lpTo: 900, a: 0.02 }); S.tone(t, { f: mtof(n) * 1.003, dur, type: 'square', vol: vol * 0.4, lp: 1800, lpTo: 700, a: 0.02 }); });
const svFanfare = (S, t, bars, vol = 1) => { const CH = [[60, 64, 67, 72], [65, 69, 72, 77], [67, 71, 74, 79], [72, 76, 79, 84]]; for (let i = 0; i < bars; i++) svBrass(S, t + i * 0.6, CH[i % 4], 0.5, 0.035 * vol); };
const svFinale = (S, t, vol = 1) => { [72, 76, 79, 84].forEach((n, i) => S.bell(t + i * 0.012, { f: mtof(n), vol: 0.08 * vol, dur: 1.4, ratio: 3.01, index: 1.2 })); S.noise(t, { dur: 1.2, vol: 0.05 * vol, hp: 6000, a: 0.01 }); };
export const SHINING = {
  ownWins: true, cutOnSpin: true,
  spinStart(S, t) { S.click(t, 0.25); S.bell(t + 0.01, { f: mtof(84), vol: 0.07, dur: 0.3, ratio: 3.5, index: 1 }); S.bell(t + 0.07, { f: mtof(88), vol: 0.06, dur: 0.3, ratio: 3.5, index: 1 }); },
  // called every 80 ms while the reels spin (sound.js): a light reel tick, and a soft chime every 0.32 s
  spinTick(S, t, n = 0) {
    S.noise(t, { dur: 0.018, vol: 0.05, hp: 3500, lp: 9000 });
    if (n % 4 === 0) { const up = Math.floor(n / 4) % 2; S.bell(t, { f: mtof(up ? 91 : 88), vol: 0.035, dur: 0.22, ratio: 3.5, index: 1 }); }
  },
  reelStop(S, t, i = 0) { S.tone(t, { f: 180 + i * 10, to: 100, dur: 0.12, type: 'triangle', vol: 0.3, a: 0.002 }); S.noise(t, { dur: 0.04, vol: 0.1, lp: 1500 }); S.bell(t + 0.01, { f: mtof([72, 74, 76, 79, 81][i % 5]), vol: 0.05, dur: 0.35, ratio: 3.5, index: 1 }); },
  // the crown lights up: a fast golden glissando, a sparkle on each cell it fills, a royal chord when the reel is full
  fxIgnite(S, t) { S.run(t, [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96], 0.03, (tt, n) => S.bell(tt, { f: mtof(n), vol: 0.06, dur: 0.5, ratio: 4, index: 0.8 })); S.noise(t, { dur: 0.5, vol: 0.06, hp: 5000, a: 0.15 }); S.tone(t, { f: 65, to: 98, dur: 0.5, vol: 0.18, a: 0.05 }); },
  fxRing(S, t, k = 1) { const n = [88, 91, 96, 100][Math.min(3, k)]; S.bell(t, { f: mtof(n), vol: 0.09, dur: 0.5, ratio: 3.5, index: 1.2 }); S.bell(t + 0.04, { f: mtof(n + 12), vol: 0.035, dur: 0.35, ratio: 3.5, index: 1 }); },
  fxBoom(S, t) { svBrass(S, t, [60, 64, 67, 72], 0.9, 0.045); S.kick(t, 0.35); svFinale(S, t + 0.05, 0.8); },
  wildExpand(S, t) { SHINING.fxIgnite(S, t); SHINING.fxBoom(S, t + 0.9); },
  win(S, t, m = 1) { const span = 0.6 + Math.min(2.4, m * 0.2), e = svRing(S, t, span, 1); svFinale(S, e, 0.7); },
  bigWin(S, t) { svFanfare(S, t, 8, 1); const e = svRing(S, t, 4.8, 1.1); svFinale(S, e, 1); },
  megaWin(S, t) { svFanfare(S, t, 11, 1.2); const e = svRing(S, t, 6.6, 1.2); svFinale(S, e, 1.2); S.boom(t, 0.25); S.crackle(t + 0.5, 10, 3, 0.1); },
  coin(S, t) { S.bell(t, { f: mtof(96), vol: 0.07, dur: 0.3, ratio: 3.5, index: 1.2 }); },
  tick(S, t, i = 0) { S.bell(t, { f: mtof(SV_RING[i % SV_RING.length]), vol: 0.05, dur: 0.2, ratio: 3.5, index: 1 }); },
  scatter(S, t) { [84, 88, 91].forEach((n, i) => S.bell(t + i * 0.08, { f: mtof(n), vol: 0.09, dur: 0.9, ratio: 3.5, index: 1.2 })); },
  gambleWin(S, t) { [79, 84, 88].forEach((n, i) => S.bell(t + i * 0.07, { f: mtof(n), vol: 0.09, dur: 0.6, ratio: 3.5, index: 1.2 })); },
  gambleLose(S, t) { S.tone(t, { f: 330, to: 110, dur: 0.45, type: 'triangle', vol: 0.18 }); S.kick(t, 0.2); },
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

// ---- r36.88 pack 1 of the collection: original synthesized themes ----
const MIN = [0, 2, 3, 5, 7, 8, 10, 12], min_ = (root, d) => root + MIN[d % 8] + 12 * Math.floor(d / 8), glass = (S, t, n, vol = 0.12, dur = 1.6) => S.bell(t, { f: mtof(n), vol, dur });
export const FROST = {   // an ice cave: glass bells, wind, cracking ice
  spinStart(S, t) { S.noise(t, { dur: 0.7, vol: 0.07, lp: 700, lpTo: 5200 }); glass(S, t + 0.05, 91, 0.06, 0.5); },
  reelStop(S, t, i = 0) { S.noise(t, { dur: 0.06, vol: 0.12, lp: 6000 }); glass(S, t, min_(79, i % 5), 0.1, 0.5); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => glass(S, tt, min_(81, d), 0.15, 1)); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 7, 4, 7, 9, 11], 0.13, (tt, d) => glass(S, tt, min_(74, d), 0.18, 1.8)); S.crackle(t + 0.3, 10, 1.8); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 2, 4, 7, 9, 11, 9, 11, 14, 16], 0.15, (tt, d) => { glass(S, tt, min_(69, d), 0.2, 2.2); glass(S, tt + 0.05, min_(81, d), 0.08, 1.4); }); S.crackle(t + 0.6, 18, 3); },
  special(S, t) { S.riser(t, 1.2, 180, 3200, 0.14); S.run(t + 1.1, [0, 2, 4, 7, 11], 0.09, (tt, d) => glass(S, tt, min_(76, d), 0.2, 2.4)); },
  scatter(S, t) { S.thump(t, 0.3); glass(S, t, 88, 0.2, 1.6); },
  tumble(S, t) { S.noise(t, { dur: 0.18, vol: 0.1, lp: 4200, lpTo: 900 }); },
  pop(S, t) { S.noise(t, { dur: 0.09, vol: 0.18, lp: 8000 }); glass(S, t, 96, 0.08, 0.3); glass(S, t + 0.03, 103, 0.05, 0.25); },
  bombLand(S, t) { glass(S, t, 72, 0.2, 1.4); S.thump(t, 0.3); },
  music: { bpm: 66, bars: 8, bar(S, t, i, spb) { const r = [0, -4, 3, -2][i % 4]; [45, 52, 57].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.2, type: 'sine', vol: 0.03, a: spb * 1.4, curve: 'lin' })); [[7, 4, 2, 4], [9, 7, 4, 2], [7, 9, 11, 7], [4, 2, 4, 0]][i % 4].forEach((d, k) => glass(S, t + k * spb, min_(69, d), 0.05, spb * 2.2)); } }
};
export const MAGMA = {   // a volcano: deep drums, rumble, hot brass-like tones
  spinStart(S, t) { S.noise(t, { dur: 0.6, vol: 0.12, lp: 240, lpTo: 900 }); S.thump(t, 0.4); },
  reelStop(S, t, i = 0) { S.thump(t, 0.42); S.tone(t, { f: mtof(min_(38, i % 5)), dur: 0.16, type: 'triangle', vol: 0.16 }); },
  wildExpand(S, t) { S.riser(t, 0.8, 60, 900, 0.24); S.boom(t + 0.7, 0.5); S.crackle(t + 0.4, 12, 0.9); },
  win(S, t, m = 1) { S.run(t, [0, 3, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.1, (tt, d) => S.pluck(tt, { f: mtof(min_(57, d)), vol: 0.24, dur: 0.4 })); S.thump(t, 0.25); },
  bigWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 4, 7, 4, 7, 9, 11], 0.15, (tt, d) => { S.tone(tt, { f: mtof(min_(50, d)), dur: 0.22, type: 'sawtooth', vol: 0.12, lp: 1400 }); S.thump(tt, 0.25); }); S.coins(t + 0.4, 18, 1.6); },
  megaWin(S, t) { S.boom(t, 0.6); S.run(t, [0, 4, 7, 9, 7, 9, 11, 14, 11, 14], 0.17, (tt, d) => { S.tone(tt, { f: mtof(min_(50, d)), dur: 0.26, type: 'sawtooth', vol: 0.14, lp: 1800 }); S.thump(tt, 0.35); }); S.crackle(t + 0.5, 20, 3); S.coins(t + 1, 30, 2); },
  special(S, t) { S.noise(t, { dur: 1.5, vol: 0.2, lp: 160, lpTo: 1200 }); S.riser(t, 1.4, 50, 900, 0.24); S.boom(t + 1.4, 0.6); },
  scatter(S, t) { S.thump(t, 0.45); S.bell(t, { f: mtof(69), vol: 0.2, dur: 1.2 }); },
  music: { bpm: 92, bars: 8, bar(S, t, i, spb) { const r = [0, 0, -2, 3][i % 4]; S.tone(t, { f: mtof(33 + r), dur: spb * 4, type: 'sawtooth', vol: 0.04, lp: 260 }); [0, 0.75, 1.5, 2, 3, 3.5].forEach((b, k) => S.thump(t + b * spb, k % 3 ? 0.07 : 0.16)); if (i % 2) [0, 3, 4, 2].forEach((d, k) => S.pluck(t + k * spb, { f: mtof(min_(57 + r, d)), dur: spb * 0.8, vol: 0.06 })); } }
};
const peep = (S, t, dur = 0.35, vol = 0.09) => { for (let k = 0; k < Math.round(dur / 0.045); k++) S.tone(t + k * 0.045, { f: k % 2 ? 2350 : 2520, dur: 0.05, type: 'sine', vol }); }, crowd = (S, t, dur = 1.6, vol = 0.12) => { S.noise(t, { dur, vol, lp: 900, lpTo: 2200 }); S.noise(t + 0.1, { dur: dur * 0.8, vol: vol * 0.6, lp: 1600, lpTo: 700 }); };
export const STADIUM = {   // a stadium: referee whistle, crowd, claps and a drum
  spinStart(S, t) { S.thump(t, 0.35); S.noise(t + 0.02, { dur: 0.35, vol: 0.07, lp: 900, lpTo: 2600 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.34); S.noise(t, { dur: 0.05, vol: 0.12, lp: 3000 }); },
  wildExpand(S, t) { crowd(S, t, 1.2, 0.12); [72, 76, 79].forEach((n, k) => S.bell(t + 0.2 + k * 0.08, { f: mtof(n), vol: 0.16 })); },
  win(S, t, m = 1) { [0, 0.14, 0.28].slice(0, 1 + Math.min(2, Math.round(m / 2))).forEach(d => S.noise(t + d, { dur: 0.07, vol: 0.22, lp: 2600 })); S.pluck(t, { f: mtof(72), vol: 0.2 }); S.pluck(t + 0.12, { f: mtof(76), vol: 0.2 }); },
  bigWin(S, t) { crowd(S, t, 2.4, 0.2); [67, 72, 76, 79].forEach((n, k) => S.tone(t + k * 0.16, { f: mtof(n), dur: 0.24, type: 'square', vol: 0.07, lp: 2600 })); S.coins(t + 0.5, 16, 1.4); },
  megaWin(S, t) { peep(S, t, 0.5); crowd(S, t + 0.3, 4, 0.24); [67, 67, 72, 76, 72, 76, 79, 84].forEach((n, k) => S.tone(t + 0.4 + k * 0.18, { f: mtof(n), dur: 0.26, type: 'square', vol: 0.08, lp: 3000 })); S.crackle(t + 1, 16, 2.6); },
  special(S, t) { peep(S, t, 0.3); peep(S, t + 0.42, 0.7); crowd(S, t + 0.6, 2, 0.18); S.boom(t + 1, 0.35); },
  scatter(S, t) { S.thump(t, 0.4); S.bell(t, { f: mtof(79), vol: 0.2 }); },
  holdLock(S, t) { S.thump(t, 0.55); S.noise(t + 0.03, { dur: 0.3, vol: 0.12, lp: 1400, lpTo: 500 }); S.bell(t + 0.05, { f: mtof(76), vol: 0.16 }); },
  holdRespin(S, t) { peep(S, t, 0.14, 0.05); },
  bonusEnd(S, t) { peep(S, t, 0.25); peep(S, t + 0.35, 0.25); peep(S, t + 0.7, 0.8); crowd(S, t + 0.8, 2.2, 0.2); },
  music: { bpm: 112, bars: 4, bar(S, t, i, spb) { S.noise(t, { dur: spb * 4, vol: 0.018, lp: 700, lpTo: 900 }); [0, 1, 2, 2.5, 3].forEach((b, k) => S.kick(t + b * spb, k % 2 ? 0.07 : 0.13)); if (i % 2) [1, 1.5, 3].forEach(b => S.noise(t + b * spb, { dur: 0.06, vol: 0.07, lp: 2600 })); [0, 4, 7, 4].forEach((d, k) => S.tone(t + k * spb, { f: mtof(43 + [0, 5, 7, 5][i % 4] + d), dur: spb * 0.5, type: 'triangle', vol: 0.05 })); } }
};
export const VELVET = {   // a late-night disco: four on the floor, open hats, an octave bass and electric-piano chords
  spinStart(S, t) { S.noise(t, { dur: 0.4, vol: 0.08, lp: 1200, lpTo: 6500 }); S.kick(t, 0.25); },
  reelStop(S, t, i = 0) { S.kick(t, 0.3); S.pluck(t, { f: mtof([57, 60, 64, 67, 71][i % 5]), vol: 0.16, dur: 0.25 }); },
  win(S, t, m = 1) { [69, 72, 76, 79].slice(0, 2 + Math.min(2, Math.floor(m / 3))).forEach((n, k) => S.pluck(t + k * 0.08, { f: mtof(n), vol: 0.22, dur: 0.4 })); S.noise(t + 0.1, { dur: 0.12, vol: 0.1, lp: 7000 }); },
  bigWin(S, t) { [57, 64, 69, 72, 76, 81].forEach((n, k) => { S.pluck(t + k * 0.13, { f: mtof(n), vol: 0.26, dur: 0.6 }); S.kick(t + k * 0.26, 0.25); }); S.coins(t + 0.4, 20, 1.6); },
  megaWin(S, t) { for (let k = 0; k < 12; k++) { S.kick(t + k * 0.25, 0.32); S.noise(t + k * 0.25 + 0.125, { dur: 0.08, vol: 0.12, lp: 8000 }); S.pluck(t + k * 0.25, { f: mtof([57, 60, 64, 69, 72, 76, 72, 76, 81, 84, 81, 88][k]), vol: 0.24, dur: 0.5 }); } S.coins(t + 1, 36, 2.4); },
  special(S, t) { S.riser(t, 1.2, 200, 4200, 0.18); for (let k = 0; k < 8; k++) S.noise(t + k * 0.15, { dur: 0.05, vol: 0.05 + k * 0.012, lp: 6000 }); [57, 64, 69, 72, 76].forEach(n => S.pluck(t + 1.25, { f: mtof(n), vol: 0.18, dur: 1 })); S.boom(t + 1.25, 0.4); },
  scatter(S, t) { S.kick(t, 0.3); [81, 88].forEach((n, k) => S.bell(t + k * 0.06, { f: mtof(n), vol: 0.16, dur: 1 })); },
  music: { bpm: 116, bars: 8, bar(S, t, i, spb) { const r = [0, 0, -4, -2][Math.floor(i / 1) % 4]; for (let b = 0; b < 4; b++) { S.kick(t + b * spb, 0.15); S.noise(t + (b + 0.5) * spb, { dur: 0.07, vol: 0.05, lp: 8000 }); S.pluck(t + b * spb, { f: mtof(33 + r), dur: spb * 0.4, vol: 0.12 }); S.pluck(t + (b + 0.5) * spb, { f: mtof(45 + r), dur: spb * 0.3, vol: 0.09 }); } [57, 60, 64, 67].forEach(n => S.pluck(t + 1.5 * spb, { f: mtof(n + r), dur: spb * 1.2, vol: 0.04 })); } }
};

// ---- r36.89 pack 2 ----
const HIJ = [0, 1, 4, 5, 7, 8, 10, 12], hij = (root, d) => root + HIJ[d % 8] + 12 * Math.floor(d / 8), oud = (S, t, n, vol = 0.22, dur = 0.5) => { S.pluck(t, { f: mtof(n), vol, dur }); S.pluck(t + 0.012, { f: mtof(n) * 1.004, vol: vol * 0.5, dur }); };
export const BAZAAR = {   // a warm courtyard: plucked strings, a frame drum, small finger bells
  spinStart(S, t) { S.noise(t, { dur: 0.4, vol: 0.06, lp: 900, lpTo: 3600 }); S.thump(t, 0.22); },
  reelStop(S, t, i = 0) { S.thump(t, 0.24); oud(S, t, hij(57, i % 5), 0.16, 0.3); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 6].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => oud(S, tt, hij(62, d))); S.bell(t + 0.2, { f: mtof(98), vol: 0.07, dur: 0.6 }); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 2, 4, 6, 7, 9], 0.12, (tt, d) => { oud(S, tt, hij(62, d), 0.26); S.thump(tt, 0.2); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.35); S.run(t, [0, 1, 2, 4, 5, 6, 7, 6, 7, 9, 11, 14], 0.14, (tt, d) => { oud(S, tt, hij(62, d), 0.28, 0.7); S.thump(tt, 0.26); }); S.coins(t + 0.9, 32, 2.2); },
  special(S, t) { S.riser(t, 1, 160, 2400, 0.14); S.run(t + 0.5, [0, 1, 2, 3, 4, 5, 6, 7], 0.07, (tt, d) => oud(S, tt, hij(62, d), 0.2)); [86, 93, 98].forEach((n, k) => S.bell(t + 1.1 + k * 0.05, { f: mtof(n), vol: 0.14, dur: 1.6 })); },
  scatter(S, t) { S.thump(t, 0.3); S.bell(t, { f: mtof(86), vol: 0.18, dur: 1.4 }); },
  music: { bpm: 96, bars: 8, bar(S, t, i, spb) { [0, 1.5, 2.5, 3].forEach((b, k) => S.thump(t + b * spb, k ? 0.07 : 0.13)); S.tone(t, { f: mtof(38), dur: spb * 4, type: 'triangle', vol: 0.035 }); [[0, 2, 4, 3, 2], [4, 5, 4, 2, 1], [7, 6, 5, 4, 2], [2, 1, 0, 1, 0]][i % 4].forEach((d, k) => oud(S, t + k * spb * 0.75, hij(62, d), 0.05, spb)); } }
};
export const ONYX = {   // a night drive: deep synth bass, clipped drums, a neon buzz
  spinStart(S, t) { S.noise(t, { dur: 0.35, vol: 0.09, lp: 400, lpTo: 4200 }); S.tone(t, { f: 55, dur: 0.3, type: 'sawtooth', vol: 0.08, lp: 500 }); },
  reelStop(S, t, i = 0) { S.kick(t, 0.34); S.click(t); },
  wildExpand(S, t) { for (let k = 0; k < 6; k++) S.tone(t + k * 0.06, { f: 120, dur: k % 2 ? 0.02 : 0.05, type: 'square', vol: 0.1, lp: 1800 }); S.riser(t + 0.2, 0.5, 120, 2400, 0.16); S.boom(t + 0.65, 0.3); },
  win(S, t, m = 1) { [64, 67, 71, 76].slice(0, 2 + Math.min(2, Math.floor(m / 3))).forEach((n, k) => S.tone(t + k * 0.08, { f: mtof(n), dur: 0.16, type: 'sawtooth', vol: 0.09, lp: 2400 })); S.kick(t, 0.25); },
  bigWin(S, t) { [52, 59, 64, 67, 71, 76].forEach((n, k) => { S.tone(t + k * 0.13, { f: mtof(n), dur: 0.24, type: 'sawtooth', vol: 0.12, lp: 2800 }); S.kick(t + k * 0.26, 0.3); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.5); for (let k = 0; k < 12; k++) { S.kick(t + k * 0.24, 0.34); S.tone(t + k * 0.24, { f: mtof([40, 52, 47, 59, 43, 55, 50, 62, 52, 64, 71, 76][k]), dur: 0.22, type: 'sawtooth', vol: 0.13, lp: 3200 }); } S.coins(t + 1, 34, 2.2); },
  special(S, t) { S.riser(t, 1.2, 60, 3000, 0.2); S.boom(t + 1.2, 0.5); },
  scatter(S, t) { S.kick(t, 0.35); S.bell(t, { f: mtof(83), vol: 0.14, dur: 0.9 }); },
  music: { bpm: 104, bars: 8, bar(S, t, i, spb) { const r = [0, 0, 3, -2][i % 4]; for (let b = 0; b < 8; b++) S.tone(t + b * spb / 2, { f: mtof((b % 4 === 3 ? 40 : 28) + r), dur: spb * 0.4, type: 'sawtooth', vol: 0.05, lp: 420 }); [0, 2].forEach(b => S.kick(t + b * spb, 0.13)); [1, 3].forEach(b => S.noise(t + b * spb, { dur: 0.09, vol: 0.07, lp: 3200 })); if (i % 2) [52, 59, 64].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 3.8, type: 'sawtooth', vol: 0.012, lp: 900, a: spb })); } }
};
const COS5 = [0, 2, 4, 7, 9], cosm = (root, d) => root + COS5[d % 5] + 12 * Math.floor(d / 5);
export const COSMOS = {   // an observatory at night: wide pads, slow arpeggios, a passing comet
  spinStart(S, t) { S.riser(t, 0.5, 300, 1800, 0.06); S.bell(t, { f: mtof(91), vol: 0.04, dur: 0.6 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.2); S.bell(t, { f: mtof(cosm(74, i % 5)), vol: 0.11, dur: 0.7 }); },
  wildExpand(S, t) { S.noise(t, { dur: 0.9, vol: 0.14, lp: 6000, lpTo: 500 }); S.run(t, [9, 8, 7, 6, 5, 4], 0.07, (tt, d) => S.bell(tt, { f: mtof(cosm(74, d)), vol: 0.12, dur: 0.8 })); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 5].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.1, (tt, d) => S.bell(tt, { f: mtof(cosm(74, d)), vol: 0.16, dur: 1.2 })); },
  bigWin(S, t) { S.run(t, [0, 2, 3, 5, 7, 8, 10], 0.13, (tt, d) => S.bell(tt, { f: mtof(cosm(69, d)), vol: 0.19, dur: 1.8 })); S.crackle(t + 0.6, 10, 1.6); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 2, 3, 5, 7, 8, 10, 12, 13, 15], 0.15, (tt, d) => { S.bell(tt, { f: mtof(cosm(67, d)), vol: 0.2, dur: 2.2 }); S.pluck(tt, { f: mtof(cosm(55, d)), vol: 0.14, dur: 0.6 }); }); S.crackle(t + 0.8, 18, 3); },
  special(S, t) { S.riser(t, 1.5, 90, 2600, 0.16); S.run(t + 1, [0, 2, 4, 5, 7, 9], 0.08, (tt, d) => S.bell(tt, { f: mtof(cosm(74, d)), vol: 0.17, dur: 2 })); S.boom(t + 1.5, 0.35); },
  scatter(S, t) { S.thump(t, 0.28); [81, 88].forEach((n, k) => S.bell(t + k * 0.07, { f: mtof(n), vol: 0.17, dur: 1.6 })); },
  music: { bpm: 72, bars: 8, bar(S, t, i, spb) { const r = [0, 5, -3, 2][i % 4]; [38, 45, 54, 57].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.3, type: 'sine', vol: 0.026, a: spb * 1.3, curve: 'lin' })); [0, 2, 4, 5, 7, 5, 4, 2].forEach((d, k) => S.bell(t + k * spb / 2, { f: mtof(cosm(69 + r, d)), vol: 0.024, dur: spb })); } }
};
export const RAVEN = {   // storm light: low choir-like tones, a harp and distant thunder
  spinStart(S, t) { S.noise(t, { dur: 0.6, vol: 0.1, lp: 500, lpTo: 2200 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.32); S.pluck(t, { f: mtof(min_(50, i % 5)), vol: 0.14, dur: 0.5 }); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => S.pluck(tt, { f: mtof(min_(62, d)), vol: 0.24, dur: 0.8 })); },
  bigWin(S, t) { S.boom(t, 0.35); S.run(t, [0, 2, 4, 7, 9, 11, 14], 0.12, (tt, d) => S.pluck(tt, { f: mtof(min_(57, d)), vol: 0.26, dur: 1 })); [45, 52, 57].forEach(n => S.tone(t, { f: mtof(n), dur: 1.8, type: 'triangle', vol: 0.07, a: 0.2 })); },
  megaWin(S, t) { S.boom(t, 0.6); S.noise(t, { dur: 2, vol: 0.16, lp: 180, lpTo: 700 }); S.run(t, [0, 2, 4, 7, 9, 11, 14, 16, 18, 21], 0.15, (tt, d) => S.pluck(tt, { f: mtof(min_(50, d)), vol: 0.28, dur: 1.4 })); [38, 45, 50, 57, 62].forEach(n => S.tone(t + 0.4, { f: mtof(n), dur: 3, type: 'triangle', vol: 0.06, a: 0.5 })); },
  special(S, t) { S.noise(t, { dur: 1.6, vol: 0.18, lp: 120, lpTo: 900 }); S.boom(t + 0.2, 0.4); S.run(t + 0.8, [0, 2, 4, 7, 9, 11, 14], 0.07, (tt, d) => S.pluck(tt, { f: mtof(min_(62, d)), vol: 0.2, dur: 1.4 })); },
  scatter(S, t) { S.thump(t, 0.35); S.bell(t, { f: mtof(74), vol: 0.2, dur: 1.8 }); },
  tumble(S, t) { S.noise(t, { dur: 0.22, vol: 0.12, lp: 1800, lpTo: 400 }); },
  pop(S, t) { S.pluck(t, { f: mtof(74), vol: 0.14, dur: 0.3 }); S.noise(t, { dur: 0.08, vol: 0.12, lp: 3600 }); },
  music: { bpm: 60, bars: 8, bar(S, t, i, spb) { const r = [0, -4, -2, 3][i % 4]; [38, 45, 50, 53].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.4, type: 'triangle', vol: 0.024, a: spb * 1.4, curve: 'lin' })); [0, 4, 7, 9, 7, 4].forEach((d, k) => S.pluck(t + k * spb * 0.66, { f: mtof(min_(62 + r, d)), dur: spb, vol: 0.045 })); } }
};

// ---- r36.90 pack 3 ----
const DOR3 = [0, 2, 3, 5, 7, 9, 10], dor = (root, d) => root + DOR3[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7), clang = (S, t, n = 76, vol = 0.18) => { S.bell(t, { f: mtof(n), vol, dur: 0.5 }); S.bell(t, { f: mtof(n) * 1.47, vol: vol * 0.5, dur: 0.25 }); S.click(t); };
export const FORGE = {   // a smithy: hammer on the anvil, bellows, a lively fiddle-like tune
  spinStart(S, t) { S.noise(t, { dur: 0.45, vol: 0.1, lp: 300, lpTo: 1800 }); S.thump(t, 0.24); },
  reelStop(S, t, i = 0) { S.thump(t, 0.28); clang(S, t, 72 + i * 2, 0.09); },
  morph(S, t) { [0, 0.16, 0.32].forEach((d, k) => clang(S, t + d, 74 + k * 5, 0.22)); S.crackle(t + 0.3, 8, 0.6); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => S.pluck(tt, { f: mtof(dor(69, d)), vol: 0.22, dur: 0.5 })); clang(S, t, 81, 0.08); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 5, 4, 7, 9, 11], 0.12, (tt, d) => { S.pluck(tt, { f: mtof(dor(69, d)), vol: 0.25, dur: 0.6 }); S.thump(tt, 0.18); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 2, 4, 7, 6, 4, 7, 9, 11, 9, 11, 14], 0.14, (tt, d) => { S.pluck(tt, { f: mtof(dor(69, d)), vol: 0.27, dur: 0.8 }); clang(S, tt, 74, 0.06); }); S.coins(t + 0.9, 34, 2.2); },
  special(S, t) { S.riser(t, 1, 120, 1800, 0.14); [0, 0.3, 0.6, 0.75, 0.9].forEach((d, k) => clang(S, t + d, 69 + k * 3, 0.2)); S.crackle(t + 1, 14, 1.2); },
  scatter(S, t) { S.thump(t, 0.32); clang(S, t, 81, 0.2); },
  music: { bpm: 108, bars: 8, bar(S, t, i, spb) { [0, 2].forEach(b => S.thump(t + b * spb, 0.11)); if (i % 2) clang(S, t + 3 * spb, 86, 0.018); const r = [0, 0, -2, 0][i % 4]; S.tone(t, { f: mtof(45 + r), dur: spb * 4, type: 'triangle', vol: 0.03 }); [[0, 2, 4, 2, 4, 5, 4, 2], [7, 6, 4, 2, 4, 2, 1, 0]][i % 2].forEach((d, k) => S.pluck(t + k * spb / 2, { f: mtof(dor(69 + r, d)), dur: spb * 0.6, vol: 0.045 })); } }
};
const warbr = (S, t, n, vol = 0.1, dur = 0.3) => { S.tone(t, { f: mtof(n), dur, type: 'sawtooth', vol, lp: 1500, a: 0.03 }); S.tone(t, { f: mtof(n) * 1.004, dur, type: 'sawtooth', vol: vol * 0.6, lp: 1100, a: 0.03 }); };
export const OATH = {   // a throne room: horns, war drums, steel
  spinStart(S, t) { S.noise(t, { dur: 0.3, vol: 0.08, lp: 2600, lpTo: 7000 }); S.thump(t, 0.3); },
  reelStop(S, t, i = 0) { S.thump(t, 0.36); S.bell(t, { f: mtof(88 + i), vol: 0.035, dur: 0.3 }); },
  morph(S, t) { S.noise(t, { dur: 0.35, vol: 0.12, lp: 3000, lpTo: 9000 }); [69, 76, 81].forEach((n, k) => S.bell(t + 0.12 + k * 0.05, { f: mtof(n), vol: 0.15, dur: 0.9 })); S.thump(t + 0.3, 0.35); },
  win(S, t, m = 1) { [57, 64, 69, 73].slice(0, 2 + Math.min(2, Math.floor(m / 3))).forEach((n, k) => warbr(S, t + k * 0.1, n, 0.1, 0.22)); },
  bigWin(S, t) { [57, 57, 64, 69, 73, 76].forEach((n, k) => { warbr(S, t + k * 0.15, n, 0.13, 0.28); S.thump(t + k * 0.15, 0.24); }); S.coins(t + 0.5, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.55); [57, 64, 69, 64, 69, 73, 76, 73, 76, 81].forEach((n, k) => { warbr(S, t + k * 0.2, n, 0.14, 0.36); S.thump(t + k * 0.2, 0.3); }); S.coins(t + 1, 34, 2.2); },
  special(S, t) { [0, 0.18, 0.36].forEach(d => S.thump(t + d, 0.4)); [57, 64, 69].forEach(n => warbr(S, t + 0.55, n, 0.11, 1.1)); S.boom(t + 0.55, 0.4); },
  scatter(S, t) { S.thump(t, 0.4); warbr(S, t, 64, 0.1, 0.4); },
  music: { bpm: 76, bars: 8, bar(S, t, i, spb) { const r = [0, -4, 3, -2][i % 4]; [0, 1.5, 2, 3.5].forEach((b, k) => S.thump(t + b * spb, k % 2 ? 0.07 : 0.13)); [45, 52, 57].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.1, type: 'triangle', vol: 0.028, a: spb * 0.6 })); if (i % 2) [57, 60, 64].forEach((n, k) => warbr(S, t + (1 + k) * spb, n + r, 0.014, spb * 0.8)); } }
};
export const DUNES = {   // night in the desert: a soft flute, sand, a slow hand drum
  spinStart(S, t) { S.noise(t, { dur: 0.55, vol: 0.09, lp: 1200, lpTo: 5200 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.24); S.pluck(t, { f: mtof(hij(62, i % 5)), vol: 0.13, dur: 0.4 }); },
  rewind(S, t) { S.noise(t, { dur: 0.8, vol: 0.13, lp: 6000, lpTo: 700 }); S.run(t, [9, 8, 7, 6, 5, 4, 3, 2], 0.08, (tt, d) => S.bell(tt, { f: mtof(hij(74, d)), vol: 0.1, dur: 0.4 })); [0.1, 0.3, 0.5, 0.7].forEach(d => S.click(t + d)); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.1, (tt, d) => { S.tone(tt, { f: mtof(hij(74, d)), dur: 0.3, type: 'sine', vol: 0.13, a: 0.02 }); S.pluck(tt, { f: mtof(hij(62, d)), vol: 0.14, dur: 0.4 }); }); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 5, 7, 9, 11], 0.13, (tt, d) => { S.tone(tt, { f: mtof(hij(74, d)), dur: 0.4, type: 'sine', vol: 0.15, a: 0.02 }); S.pluck(tt, { f: mtof(hij(62, d)), vol: 0.2, dur: 0.6 }); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 1, 2, 4, 5, 7, 6, 7, 9, 11, 14], 0.15, (tt, d) => { S.tone(tt, { f: mtof(hij(74, d)), dur: 0.5, type: 'sine', vol: 0.15, a: 0.02 }); S.pluck(tt, { f: mtof(hij(50, d)), vol: 0.22, dur: 0.8 }); S.thump(tt, 0.2); }); S.coins(t + 0.9, 32, 2.2); },
  special(S, t) { S.riser(t, 1.2, 200, 2600, 0.12); for (let k = 0; k < 6; k++) S.click(t + k * 0.2); S.bell(t + 1.2, { f: mtof(74), vol: 0.24, dur: 2.2 }); S.bell(t + 1.2, { f: mtof(81), vol: 0.14, dur: 2 }); },
  scatter(S, t) { S.thump(t, 0.26); S.bell(t, { f: mtof(86), vol: 0.17, dur: 1.4 }); },
  music: { bpm: 80, bars: 8, bar(S, t, i, spb) { [0, 1.5, 2.5].forEach((b, k) => S.thump(t + b * spb, k ? 0.06 : 0.12)); S.tone(t, { f: mtof(38), dur: spb * 4.2, type: 'triangle', vol: 0.035 }); S.noise(t, { dur: spb * 3.6, vol: 0.008, lp: 900, lpTo: 2400 }); [[4, 5, 4, 2], [0, 1, 2, 0], [7, 5, 4, 5], [2, 1, 0, 0]][i % 4].forEach((d, k) => S.tone(t + k * spb, { f: mtof(hij(74, d)), dur: spb * 0.9, type: 'sine', vol: 0.03, a: 0.08 })); } }
};
export const CODEX = {   // a flying ruin at sunset: rising strings, fire, turning pages
  spinStart(S, t) { [0, 0.07, 0.14].forEach(d => S.noise(t + d, { dur: 0.09, vol: 0.08, lp: 5200 })); S.riser(t, 0.4, 200, 1200, 0.05); },
  reelStop(S, t, i = 0) { S.thump(t, 0.28); S.pluck(t, { f: mtof(dor(57, i % 5)), vol: 0.13, dur: 0.5 }); },
  giant(S, t) { S.boom(t, 0.5); S.thump(t, 0.5); S.crackle(t, 10, 0.8); [50, 57, 62].forEach(n => S.tone(t, { f: mtof(n), dur: 0.9, type: 'sawtooth', vol: 0.06, lp: 1400, a: 0.02 })); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => S.pluck(tt, { f: mtof(dor(62, d)), vol: 0.23, dur: 0.7 })); S.crackle(t, 4, 0.4); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 6, 7, 9, 11], 0.12, (tt, d) => S.pluck(tt, { f: mtof(dor(62, d)), vol: 0.25, dur: 1 })); [50, 57, 62, 65].forEach(n => S.tone(t, { f: mtof(n), dur: 1.8, type: 'sawtooth', vol: 0.035, lp: 1300, a: 0.3 })); S.crackle(t + 0.3, 14, 1.6); },
  megaWin(S, t) { S.boom(t, 0.55); S.run(t, [0, 2, 4, 6, 7, 9, 11, 13, 14, 16, 18], 0.15, (tt, d) => S.pluck(tt, { f: mtof(dor(57, d)), vol: 0.27, dur: 1.3 })); [38, 45, 50, 57, 65].forEach(n => S.tone(t + 0.3, { f: mtof(n), dur: 3, type: 'sawtooth', vol: 0.035, lp: 1500, a: 0.6 })); S.crackle(t + 0.6, 26, 3); },
  special(S, t) { S.riser(t, 1.4, 80, 2800, 0.18); S.crackle(t, 16, 1.4); S.boom(t + 1.4, 0.5); S.run(t + 1.1, [0, 2, 4, 7, 9, 11], 0.06, (tt, d) => S.pluck(tt, { f: mtof(dor(62, d)), vol: 0.2, dur: 1.2 })); },
  scatter(S, t) { S.thump(t, 0.32); [74, 81].forEach((n, k) => S.bell(t + k * 0.06, { f: mtof(n), vol: 0.17, dur: 1.5 })); },
  music: { bpm: 84, bars: 8, bar(S, t, i, spb) { const r = [0, -4, 3, -2][i % 4]; [38, 45, 50, 53].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.2, type: 'sawtooth', vol: 0.011, lp: 700, a: spb })); S.thump(t, 0.1); S.thump(t + 2.5 * spb, 0.06); [0, 2, 4, 7, 4, 2, 4, 2].forEach((d, k) => S.pluck(t + k * spb / 2, { f: mtof(dor(62 + r, d)), dur: spb * 0.8, vol: 0.04 })); } }
};

// ---- r36.91 pack 4 ----
const growl = (S, t, vol = 0.12, dur = 0.8) => { [70, 74, 105].forEach((f, k) => S.tone(t, { f: f * (1 + k * 0.01), dur, type: 'sawtooth', vol: vol * (k ? 0.6 : 1), lp: 700, a: 0.05 })); S.noise(t, { dur, vol: vol * 0.9, lp: 900, lpTo: 260 }); };
export const ROAR = {   // sunset, drums and a lion
  spinStart(S, t) { S.thump(t, 0.3); S.noise(t, { dur: 0.4, vol: 0.09, lp: 500, lpTo: 2400 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.34); S.pluck(t, { f: mtof(cosm(52, i % 5)), vol: 0.12, dur: 0.35 }); },
  roar(S, t) { growl(S, t, 0.16, 0.9); S.thump(t, 0.4); S.crackle(t + 0.15, 8, 0.6); },
  win(S, t, m = 1) { S.run(t, [0, 2, 3, 5].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => { S.pluck(tt, { f: mtof(cosm(64, d)), vol: 0.23, dur: 0.6 }); S.thump(tt, 0.14); }); },
  bigWin(S, t) { S.run(t, [0, 1, 2, 3, 4, 5, 7], 0.12, (tt, d) => { warbr(S, tt, cosm(57, d), 0.1, 0.24); S.thump(tt, 0.26); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { growl(S, t, 0.18, 1.3); S.boom(t, 0.5); S.run(t + 0.4, [0, 2, 3, 5, 4, 5, 7, 8, 10], 0.17, (tt, d) => { warbr(S, tt, cosm(57, d), 0.12, 0.34); S.thump(tt, 0.32); }); S.coins(t + 1.1, 34, 2.2); },
  special(S, t) { S.riser(t, 0.9, 90, 1900, 0.15); [0, 0.2, 0.4, 0.55, 0.7, 0.8].forEach(d => S.thump(t + d, 0.36)); growl(S, t + 0.95, 0.18, 1.2); },
  scatter(S, t) { S.thump(t, 0.36); S.bell(t, { f: mtof(76), vol: 0.17, dur: 1.2 }); },
  music: { bpm: 100, bars: 8, bar(S, t, i, spb) { const r = [0, 0, 5, 3][i % 4]; [0, 0.75, 1.5, 2, 2.75, 3.5].forEach((b, k) => S.thump(t + b * spb, k % 3 ? 0.07 : 0.14)); [40, 47].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.1, type: 'triangle', vol: 0.032 })); [[0, 2, 3, 2], [4, 3, 2, 0]][i % 2].forEach((d, k) => S.pluck(t + k * spb, { f: mtof(cosm(64 + r, d)), dur: spb * 0.8, vol: 0.05 })); } }
};
const harps = (S, t, n, vol = 0.18, dur = 0.5) => { S.pluck(t, { f: mtof(n), vol, dur }); S.pluck(t + 0.006, { f: mtof(n + 12), vol: vol * 0.45, dur: dur * 0.7 }); };
export const GAMBIT = {   // a chess hall: harpsichord, wooden pieces, a ticking clock
  spinStart(S, t) { [0, 0.06, 0.12].forEach(d => S.click(t + d)); S.noise(t, { dur: 0.3, vol: 0.05, lp: 3200 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.26); S.click(t); harps(S, t, min_(57, i % 5), 0.09, 0.3); },
  morph(S, t) { S.click(t); harps(S, t, 76); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => harps(S, tt, min_(69, d))); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 7, 6, 7, 9, 11], 0.11, (tt, d) => harps(S, tt, min_(69, d), 0.22, 0.7)); [45, 52, 57].forEach(n => S.tone(t, { f: mtof(n), dur: 1.4, type: 'triangle', vol: 0.05 })); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 2, 4, 7, 4, 7, 9, 11, 9, 11, 12, 14], 0.14, (tt, d) => { harps(S, tt, min_(69, d), 0.24, 0.9); S.thump(tt, 0.16); }); [57, 64, 69].forEach(n => warbr(S, t + 1.7, n, 0.09, 0.9)); S.coins(t + 1, 34, 2.2); },
  special(S, t) { for (let k = 0; k < 6; k++) S.click(t + k * 0.16); S.run(t + 0.9, [0, 2, 4, 7, 9, 11], 0.07, (tt, d) => harps(S, tt, min_(69, d), 0.2, 0.9)); [57, 64, 69].forEach(n => warbr(S, t + 1.3, n, 0.09, 0.9)); },
  scatter(S, t) { S.thump(t, 0.3); harps(S, t, 81, 0.22, 0.9); S.bell(t, { f: mtof(88), vol: 0.09, dur: 1 }); },
  music: { bpm: 92, bars: 8, bar(S, t, i, spb) { const r = [0, -4, 3, -2][i % 4]; S.tone(t, { f: mtof(45 + r), dur: spb * 3.9, type: 'triangle', vol: 0.035 }); [0, 2, 4, 2, 7, 4, 2, 4].forEach((d, k) => harps(S, t + k * spb / 2, 57 + r + [0, 2, 4, 5, 7, 9, 11, 12][d], 0.028, spb * 0.5)); for (let k = 0; k < 4; k++) S.thump(t + k * spb, k ? 0.025 : 0.06); } }
};
export const NOON = {   // a courtyard at midday: lute, water, a bronze bell
  spinStart(S, t) { S.noise(t, { dur: 0.35, vol: 0.07, lp: 1800, lpTo: 5200 }); S.pluck(t, { f: mtof(57), vol: 0.12, dur: 0.3 }); },
  reelStop(S, t, i = 0) { S.thump(t, 0.24); S.pluck(t, { f: mtof(62 + MAJ[i % 5]), vol: 0.14, dur: 0.4 }); },
  twin(S, t) { [74, 81].forEach((n, k) => { S.bell(t + k * 0.09, { f: mtof(n), vol: 0.17, dur: 0.9 }); S.bell(t + k * 0.09 + 0.02, { f: mtof(n) * 1.003, vol: 0.12, dur: 0.9 }); }); },
  win(S, t, m = 1) { S.run(t, [0, 2, 4, 7].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => S.pluck(tt, { f: mtof(74 + MAJ[d]), vol: 0.24, dur: 0.6 })); },
  bigWin(S, t) { S.run(t, [0, 2, 4, 5, 7, 4, 7], 0.12, (tt, d) => { S.pluck(tt, { f: mtof(74 + MAJ[d]), vol: 0.25, dur: 0.7 }); S.pluck(tt, { f: mtof(62 + MAJ[d]), vol: 0.13, dur: 0.6 }); }); S.coins(t + 0.4, 18, 1.5); },
  megaWin(S, t) { S.bell(t, { f: mtof(50), vol: 0.35, dur: 3 }); S.run(t + 0.2, [0, 2, 4, 7, 5, 4, 5, 7, 4, 7], 0.16, (tt, d) => { S.pluck(tt, { f: mtof(74 + MAJ[d]), vol: 0.27, dur: 0.9 }); S.thump(tt, 0.2); }); S.coins(t + 0.9, 34, 2.2); },
  special(S, t) { [0, 0.5, 1].forEach(d => S.bell(t + d, { f: mtof(57), vol: 0.26, dur: 2 })); S.run(t + 0.6, [0, 2, 4, 7], 0.12, (tt, d) => S.pluck(tt, { f: mtof(74 + MAJ[d]), vol: 0.2, dur: 0.9 })); },
  scatter(S, t) { S.thump(t, 0.26); S.bell(t, { f: mtof(69), vol: 0.22, dur: 1.6 }); },
  music: { bpm: 96, bars: 8, bar(S, t, i, spb) { const r = [0, 5, -2, 0][i % 4]; S.tone(t, { f: mtof(38 + r), dur: spb * 4, type: 'triangle', vol: 0.034 }); [0, 4, 7, 4, 2, 4, 5, 4].forEach((d, k) => S.pluck(t + k * spb / 2, { f: mtof(62 + r + MAJ[d]), dur: spb * 0.7, vol: 0.042 })); [0, 2].forEach(b => S.thump(t + b * spb, 0.06)); S.noise(t, { dur: spb * 3.5, vol: 0.006, lp: 2600 }); } }
};
export const LUNAR = {   // above the clouds: glass, slow tides, a music box
  spinStart(S, t) { S.noise(t, { dur: 0.6, vol: 0.07, lp: 700, lpTo: 2600 }); glass(S, t, 81, 0.05, 0.6); },
  reelStop(S, t, i = 0) { S.thump(t, 0.2); glass(S, t, cosm(69, i % 5), 0.08, 0.7); },
  win(S, t, m = 1) { S.run(t, [0, 2, 3, 5].slice(0, 2 + Math.min(2, Math.floor(m / 3))), 0.09, (tt, d) => glass(S, tt, cosm(81, d), 0.15, 1)); },
  bigWin(S, t) { S.run(t, [0, 1, 2, 3, 4, 5, 6, 7], 0.11, (tt, d) => glass(S, tt, cosm(76, d), 0.16, 1.4)); [52, 59, 64].forEach(n => S.tone(t, { f: mtof(n), dur: 2, type: 'sine', vol: 0.06, a: 0.3 })); S.coins(t + 0.5, 14, 1.5); },
  megaWin(S, t) { S.boom(t, 0.35); S.run(t, [0, 2, 3, 5, 6, 7, 8, 10, 11, 12], 0.15, (tt, d) => glass(S, tt, cosm(69, d), 0.18, 2)); [40, 47, 52, 59, 64].forEach(n => S.tone(t + 0.2, { f: mtof(n), dur: 3.2, type: 'triangle', vol: 0.05, a: 0.7 })); S.coins(t + 1, 30, 2.2); },
  special(S, t) { S.riser(t, 1.4, 160, 1600, 0.09); S.noise(t, { dur: 1.6, vol: 0.09, lp: 400, lpTo: 3000 }); [64, 71, 76, 83].forEach((n, k) => glass(S, t + 1.2 + k * 0.08, n, 0.17, 2.4)); },
  scatter(S, t) { S.thump(t, 0.22); [76, 83].forEach((n, k) => glass(S, t + k * 0.07, n, 0.17, 1.8)); },
  music: { bpm: 66, bars: 8, bar(S, t, i, spb) { const r = [0, -3, 5, -5][i % 4]; [40, 47, 52].forEach(n => S.tone(t, { f: mtof(n + r), dur: spb * 4.4, type: 'sine', vol: 0.034, a: spb })); S.noise(t, { dur: spb * 3.8, vol: 0.007, lp: 500, lpTo: 1500 }); [[2, 4, 5, 3], [5, 4, 2, 0]][i % 2].forEach((d, k) => glass(S, t + k * spb, cosm(76 + r, d), 0.026, 1.8)); } }
};

// ---- r36.94 classic slots: warm bells, plucked runs, coins; every game has its own key, colour and groove ----
const RUN = [0, 2, 4, 7, 9, 12, 14, 16];
const classic = ({ key, voice, bass = 'triangle', bpm = 116, prog = [0, 5, 7, 0], riff = [0, 2, 4, 2], stop = 0.26, start = 1800, drum = 0.08 }) => ({
  spinStart(S, t) { S.noise(t, { dur: 0.22, vol: 0.07, lp: start, lpTo: start * 2 }); S.click(t); voice(S, t, key, 0.1, 0.25); },
  reelStop(S, t, i = 0) { S.thump(t, stop); S.click(t); voice(S, t, key + RUN[i % 6], 0.1, 0.25); },
  win(S, t, m = 1) { S.run(t, RUN.slice(0, 3 + Math.min(3, Math.floor(m / 3))), 0.075, (tt, d) => voice(S, tt, key + 12 + d, 0.2, 0.5)); },
  bigWin(S, t) { S.run(t, [0, 4, 7, 12, 7, 12, 16], 0.11, (tt, d) => { voice(S, tt, key + 12 + d, 0.22, 0.7); S.thump(tt, 0.14); }); S.coins(t + 0.3, 20, 1.6); },
  megaWin(S, t) { S.boom(t, 0.4); S.run(t, [0, 4, 7, 12, 9, 12, 16, 19, 16, 19, 24], 0.14, (tt, d) => { voice(S, tt, key + 12 + d, 0.24, 0.9); S.thump(tt, 0.2); }); [0, 4, 7].forEach(n => warbr(S, t + 1.55, key + n, 0.08, 1)); S.coins(t + 0.8, 36, 2.4); },
  special(S, t) { S.riser(t, 0.9, 200, 2600, 0.13); S.run(t + 0.8, [0, 4, 7, 12, 16], 0.08, (tt, d) => voice(S, tt, key + 12 + d, 0.22, 1)); S.boom(t + 0.9, 0.3); },
  scatter(S, t) { S.thump(t, 0.25); voice(S, t, key + 19, 0.2, 0.9); },
  roar(S, t) { S.crackle(t, 10, 0.6); S.thump(t, 0.3); }, twin(S, t) { voice(S, t, key + 12, 0.2, 0.6); voice(S, t + 0.1, key + 19, 0.2, 0.6); }, morph(S, t) { voice(S, t, key + 16, 0.18, 0.5); },
  dice(S, t) { [0, 0.09, 0.16, 0.27, 0.41, 0.58, 0.8, 1.06, 1.36].forEach((d, k) => { S.thump(t + d, 0.3 - k * 0.025); S.click(t + d); S.click(t + d + 0.03); }); },
  music: { bpm, bars: 8, bar(S, t, i, spb) { const r = prog[i % prog.length]; [0, 2].forEach(b => S.tone(t + b * spb, { f: mtof(key - 24 + r), dur: spb * 1.6, type: bass, vol: 0.034, ...(bass === 'triangle' ? {} : { lp: 420 }) })); for (let k = 0; k < 4; k++) S.thump(t + k * spb, k % 2 ? drum * 0.4 : drum); [...riff, ...riff].forEach((d, k) => voice(S, t + k * spb / 2, key + r + RUN[(d + (i % 2 ? 1 : 0)) % 8], 0.03, spb * 0.5)); } }
});
const vBell = (S, t, n, v, d) => S.bell(t, { f: mtof(n), vol: v * 0.8, dur: d * 1.6 }), vPluck = (S, t, n, v, d) => S.pluck(t, { f: mtof(n), vol: v, dur: d }), vSaw = (S, t, n, v, d) => { S.tone(t, { f: mtof(n), dur: d * 0.7, type: 'sawtooth', vol: v * 0.45, lp: 1900 }); S.pluck(t, { f: mtof(n), vol: v * 0.5, dur: d }); }, vGlass = (S, t, n, v, d) => glass(S, t, n, v * 0.8, d * 1.7), vVibe = (S, t, n, v, d) => { S.tone(t, { f: mtof(n), dur: d, type: 'sine', vol: v * 0.8 }); S.tone(t, { f: mtof(n) * 4, dur: d * 0.25, type: 'sine', vol: v * 0.2 }); }, vHarp = (S, t, n, v, d) => harps(S, t, n, v, d), vReed = (S, t, n, v, d) => S.tone(t, { f: mtof(n), dur: d * 0.6, type: 'square', vol: v * 0.32 });
const TRIO = classic({ key: 62, voice: vBell, bpm: 112, riff: [0, 2, 3, 2] }), SEVENS = classic({ key: 57, voice: vSaw, bass: 'sawtooth', bpm: 126, prog: [0, 0, 5, 7], riff: [0, 3, 2, 4], stop: 0.36, start: 900, drum: 0.13 }), RETURN = classic({ key: 64, voice: vGlass, bpm: 104, prog: [0, -3, 5, 7], riff: [0, 4, 2, 5], drum: 0.05 }),
  DICE = classic({ key: 60, voice: vVibe, bpm: 108, prog: [0, 2, 5, 7], riff: [0, 2, 4, 3], drum: 0.06 }), WHEEL = classic({ key: 65, voice: vBell, bpm: 120, prog: [0, 5, 2, 7], riff: [4, 2, 0, 2], drum: 0.1 }), HORSE = classic({ key: 55, voice: vPluck, bpm: 118, prog: [0, 0, 5, 7], riff: [0, 2, 3, 4], drum: 0.11 }),
  ROYALS = classic({ key: 62, voice: vHarp, bpm: 96, prog: [0, 7, 9, 5], riff: [0, 2, 5, 3], drum: 0.05 }), RETRO = classic({ key: 60, voice: vReed, bpm: 132, prog: [0, 9, 5, 7], riff: [0, 2, 4, 5], stop: 0.4, drum: 0.09 });

const QUEEN = classic({ key: 57, voice: vPluck, bpm: 100, prog: [0, 1, 0, 5], riff: [0, 1, 4, 1], drum: 0.1 }), SPLASH = classic({ key: 67, voice: vGlass, bpm: 124, prog: [0, 5, 9, 7], riff: [0, 4, 2, 4], drum: 0.07 }),   // r36.95
  WAYS = classic({ key: 58, voice: vReed, bpm: 128, prog: [0, 3, 5, 7], riff: [0, 3, 4, 3], stop: 0.38, drum: 0.12 }), SIGNS = classic({ key: 63, voice: vHarp, bpm: 92, prog: [0, 9, 5, 7], riff: [0, 4, 5, 2], drum: 0.04 });

const BONANZA = classic({ key: 72, voice: vGlass, bpm: 132, prog: [0, 7, 9, 5], riff: [0, 2, 4, 5], drum: 0.07 }), OLIMP = classic({ key: 55, voice: vHarp, bpm: 96, prog: [0, 8, 3, 10], riff: [0, 4, 7, 4], stop: 0.4, drum: 0.1 }),   // r36.98
  PIRATE = classic({ key: 57, voice: vReed, bpm: 108, prog: [0, 10, 5, 7], riff: [0, 3, 5, 3], stop: 0.36, drum: 0.12 }), DRAGON = classic({ key: 62, voice: vPluck, bpm: 104, prog: [0, 7, 5, 2], riff: [0, 2, 5, 7], drum: 0.13 }),
  JOKER = classic({ key: 65, voice: vReed, bpm: 136, prog: [0, 5, 7, 5], riff: [0, 4, 7, 9], drum: 0.09 }), CHILLI = classic({ key: 59, voice: vPluck, bpm: 126, prog: [0, 5, 7, 5], riff: [0, 4, 2, 7], drum: 0.11 });
const CROWNDEAL = classic({ key: 60, voice: vHarp, bpm: 112, prog: [0, 5, 7, 0], riff: [0, 4, 7, 12], drum: 0.1 }), HOTSIX = classic({ key: 52, voice: vPluck, bpm: 128, prog: [0, 3, 5, 7], riff: [0, 3, 7, 10], drum: 0.13 }),   // r37.00
  RINGER = classic({ key: 67, voice: vGlass, bpm: 118, prog: [0, 9, 5, 7], riff: [0, 7, 4, 9], drum: 0.09 }), STREAK = classic({ key: 57, voice: vReed, bpm: 140, prog: [0, 8, 10, 7], riff: [0, 5, 7, 12], drum: 0.12 });
const TWOWAY = classic({ key: 64, voice: vBell, bpm: 122, prog: [0, 5, 9, 7], riff: [0, 4, 7, 4], drum: 0.1 }), HOLD = classic({ key: 55, voice: vSaw, bass: 'sawtooth', bpm: 118, prog: [0, 0, 5, 3], riff: [0, 3, 4, 7], stop: 0.34, drum: 0.12 }),   // r37.02
  CATS = classic({ key: 58, voice: vPluck, bpm: 104, prog: [0, 9, 2, 7], riff: [0, 2, 3, 4], drum: 0.09 }), QUAKE = classic({ key: 50, voice: vGlass, bpm: 134, prog: [0, 8, 3, 10], riff: [0, 7, 3, 5], drum: 0.13 });
const HARVEST = classic({ key: 62, voice: vPluck, bpm: 116, prog: [0, 5, 7, 0], riff: [0, 4, 7, 9], drum: 0.1 }), DICESUM = classic({ key: 57, voice: vReed, bpm: 124, prog: [0, 3, 8, 7], riff: [0, 3, 7, 5], drum: 0.11 }),   // r37.05
  CROWNS = classic({ key: 65, voice: vBell, bpm: 114, prog: [0, 9, 5, 7], riff: [0, 4, 9, 7], drum: 0.09 }), KINGROW = classic({ key: 55, voice: vHarp, bpm: 108, prog: [0, 7, 5, 7], riff: [0, 7, 12, 7], drum: 0.12 });
const CORNERS = classic({ key: 63, voice: vGlass, bpm: 112, prog: [0, 5, 9, 7], riff: [0, 7, 4, 12], drum: 0.09 }), DIAMONDS = classic({ key: 68, voice: vGlass, bpm: 128, prog: [0, 7, 5, 7], riff: [0, 4, 7, 11], drum: 0.1 }),   // r37.05
  PHARAOH = classic({ key: 52, voice: vReed, bpm: 100, prog: [0, 1, 5, 0], riff: [0, 1, 4, 5], drum: 0.12 }), DRUMS = classic({ key: 57, voice: vPluck, bpm: 130, prog: [0, 5, 3, 7], riff: [0, 5, 7, 10], drum: 0.15 });
const TWINT = classic({ key: 60, voice: vBell, bpm: 120, prog: [0, 5, 7, 9], riff: [0, 7, 4, 7], drum: 0.1 }), RINGS = classic({ key: 55, voice: vReed, bpm: 134, prog: [0, 3, 5, 10], riff: [0, 7, 10, 12], drum: 0.12 }),   // r37.06
  SUGAR = classic({ key: 72, voice: vPluck, bpm: 122, prog: [0, 9, 5, 7], riff: [0, 4, 7, 4], drum: 0.08 }), HONEY = classic({ key: 67, voice: vHarp, bpm: 106, prog: [0, 5, 2, 7], riff: [0, 2, 4, 9], drum: 0.08 });
const ROLLING = classic({ key: 67, voice: vReed, bpm: 126, prog: [0, 5, 7, 5], riff: [0, 4, 7, 9], drum: 0.12 }), TRAIN = classic({ key: 57, voice: vPluck, bpm: 132, prog: [0, 5, 0, 7], riff: [0, 4, 7, 9], drum: 0.14 }),   // r37.07
  HOWL = classic({ key: 50, voice: vGlass, bpm: 92, prog: [0, 3, 10, 7], riff: [0, 7, 10, 3], drum: 0.08 }), THIEF = classic({ key: 62, voice: vHarp, bpm: 112, prog: [0, 1, 5, 7], riff: [0, 3, 7, 8], drum: 0.09 }),
  TOWER = classic({ key: 64, voice: vBell, bpm: 104, prog: [0, 8, 5, 7], riff: [0, 7, 12, 8], drum: 0.09 }), MINE = classic({ key: 53, voice: vPluck, bpm: 118, prog: [0, 5, 7, 5], riff: [0, 5, 7, 12], drum: 0.14 }),
  MAGNET = classic({ key: 59, voice: vSaw, bpm: 124, prog: [0, 3, 5, 7], riff: [0, 7, 12, 10], drum: 0.12 }), ISLAND = classic({ key: 65, voice: vHarp, bpm: 110, prog: [0, 5, 9, 7], riff: [0, 2, 4, 7], drum: 0.1 });
const PACKS = {   // r37.09
  'vegas-last-midnight': classic({ key: 50, voice: vBell, bpm: 100, prog: [0, 8, 5, 7], riff: [0, 3, 7, 10], stop: 0.4, drum: 0.11 }),   // r37.10
  'vegas-cherry-tide': classic({ key: 65, voice: vPluck, bpm: 118, prog: [0, 5, 7, 5], riff: [0, 4, 7, 12], drum: 0.1 }),
  'vegas-jungle-slice': classic({ key: 57, voice: vPluck, bpm: 122, prog: [0, 3, 5, 7], riff: [0, 5, 7, 10], drum: 0.14 }),
  'vegas-neon-pulse': classic({ key: 60, voice: vSaw, bpm: 128, prog: [0, 8, 3, 10], riff: [0, 7, 12, 10], drum: 0.12 }),
  'vegas-chilli-rush': classic({ key: 62, voice: vReed, bpm: 134, prog: [0, 5, 7, 5], riff: [0, 4, 5, 7], drum: 0.14 }),
  'vegas-ruby-beat': classic({ key: 58, voice: vReed, bpm: 120, prog: [0, 5, 7, 0], riff: [0, 4, 7, 4], drum: 0.15 }),
  'vegas-lemon-flare': classic({ key: 67, voice: vBell, bpm: 130, prog: [0, 5, 7, 9], riff: [0, 7, 4, 12], drum: 0.1 }),
  'vegas-plume-of-dawn': classic({ key: 64, voice: vHarp, bpm: 98, prog: [0, 9, 5, 7], riff: [0, 2, 7, 9], drum: 0.07 }),
  'vegas-cobalt-crater': classic({ key: 54, voice: vGlass, bpm: 116, prog: [0, 3, 8, 10], riff: [0, 7, 10, 14], drum: 0.12 }),
  'vegas-amethyst-court': classic({ key: 69, voice: vHarp, bpm: 104, prog: [0, 8, 5, 7], riff: [0, 4, 9, 12], drum: 0.07 }),
  'vegas-crimson-belfry': classic({ key: 51, voice: vBell, bpm: 94, prog: [0, 3, 8, 7], riff: [0, 3, 7, 12], drum: 0.09 }),
  'vegas-sevens-ladder-5': classic({ key: 60, voice: vReed, bpm: 136, prog: [0, 7, 5, 7], riff: [0, 4, 7, 11], drum: 0.12 }),
  'vegas-royal-fruits-20': classic({ key: 63, voice: vBell, bpm: 116, prog: [0, 5, 9, 7], riff: [0, 4, 7, 9], drum: 0.1 }),
  'vegas-harbour-catch': classic({ key: 59, voice: vReed, bpm: 112, prog: [0, 5, 0, 7], riff: [0, 2, 4, 7], drum: 0.1 }),
  'vegas-temple-fall': classic({ key: 56, voice: vHarp, bpm: 114, prog: [0, 1, 5, 3], riff: [0, 5, 8, 12], drum: 0.13 }),
  'vegas-wild-safari': classic({ key: 61, voice: vPluck, bpm: 126, prog: [0, 5, 3, 7], riff: [0, 3, 5, 10], drum: 0.15 }),
  'vegas-cash-vault': classic({ key: 66, voice: vGlass, bpm: 122, prog: [0, 3, 5, 8], riff: [0, 7, 3, 12], drum: 0.11 })
};
// r37.14: the clover family and Crown Bell Link have their own spin, stop, win and music; the Bell bonus sounds stay the family's
const ownVoice = o => { const c = classic(o); return Object.fromEntries(['spinStart', 'reelStop', 'win', 'bigWin', 'megaWin', 'music'].map(k => [k, c[k]])); };
const CLOVER = key => ({ ...CROWN_BELL_LINK, ...ownVoice({ key, voice: vHarp, bpm: 108, prog: [0, 5, 9, 7], riff: [0, 4, 7, 9], drum: 0.09 }) }), CBL = { ...CROWN_BELL_LINK, ...ownVoice({ key: 58, voice: vBell, bpm: 114, prog: [0, 5, 3, 7], riff: [0, 7, 4, 12], drum: 0.11 }) };
export const THEMES = { ...PACKS, 'vegas-rolling-ways': ROLLING, 'vegas-gold-train': TRAIN, 'vegas-night-howl': HOWL, 'vegas-mask-thief-20': THIEF, 'vegas-tower-climb-20': TOWER, 'vegas-mine-cart-20': MINE, 'vegas-gold-magnet-25': MAGNET, 'vegas-treasure-dig-25': ISLAND, 'vegas-twin-tables-10': TWINT, 'vegas-ring-of-sevens-5': RINGS, 'vegas-sugar-trail': SUGAR, 'vegas-honey-hive': HONEY, 'vegas-four-corners-20': CORNERS, 'vegas-blue-diamonds-5': DIAMONDS, 'vegas-pharaoh-gate-20': PHARAOH, 'vegas-amazon-drum-20': DRUMS, 'vegas-giant-harvest-40': HARVEST, 'vegas-dice-sum-10': DICESUM, 'vegas-twin-crowns-10': CROWNS, 'vegas-kings-row-20': KINGROW, 'vegas-two-way-stars-20': TWOWAY, 'vegas-lucky-hold-10': HOLD, 'vegas-alley-cats-20': CATS, 'vegas-gem-quake': QUAKE, 'vegas-crown-deal-10': CROWNDEAL, 'vegas-hot-six-40': HOTSIX, 'vegas-cash-ringer-20': RINGER, 'vegas-streak-sevens-5': STREAK, 'vegas-bonanza': BONANZA, 'vegas-olimp-gates': OLIMP, 'vegas-pirate-choice-20': PIRATE, 'vegas-dragon-coins-20': DRAGON, 'vegas-joker-reels-5': JOKER, 'vegas-hot-chilli-30': CHILLI, 'vegas-desert-queen-20': QUEEN, 'vegas-splash-fruits-20': SPLASH, 'vegas-ways-27': WAYS, 'vegas-star-signs-20': SIGNS, 'vegas-ruby-trio-5': TRIO, 'vegas-stacked-sevens-40': SEVENS, 'vegas-star-return-10': RETURN, 'vegas-lucky-dice-20': DICE, 'vegas-fortune-wheel-10': WHEEL, 'vegas-horseshoe-30': HORSE, 'vegas-royal-stacks-100': ROYALS, 'vegas-retro-bars-1': RETRO, 'vegas-solar-roar': ROAR, 'vegas-royal-gambit': GAMBIT, 'vegas-sapphire-noon': NOON, 'vegas-lunar-pearl': LUNAR,  'vegas-clover-forge': FORGE, 'vegas-oath-of-steel': OATH, 'vegas-dune-clock': DUNES, 'vegas-ember-codex': CODEX,  'vegas-rose-bazaar': BAZAAR, 'vegas-onyx-avenue': ONYX, 'vegas-comet-atlas': COSMOS, 'vegas-raven-prism': RAVEN,  'vegas-frost-vault': FROST, 'vegas-magma-grove': MAGMA, 'vegas-final-whistle': STADIUM, 'vegas-velvet-orbit': VELVET, 'vegas-golden-clover-20': CLOVER(64), 'vegas-golden-clover-100': CLOVER(67),  'golden-book': GOLDEN_BOOK, 'blazing-fruits': BLAZING_FRUITS, 'burning-hot-vegas': BURNING_HOT, 'burning-vegas-20': BURNING_HOT, 'burning-vegas-40': BURNING_HOT, 'burning-vegas-100': BURNING_HOT, 'shining-vegas-10': SHINING, 'regal-crown': REGAL_CROWN, 'crown-bell-link-40': CBL, 'vegas-golden-bells-40': CROWN_BELL_LINK, 'vegas-golden-bells-20': CROWN_BELL_LINK, 'vegas-golden-bells-100': CROWN_BELL_LINK, 'vegas-golden-bells-10': CROWN_BELL_LINK, 'vegas-golden-bells-6': CROWN_BELL_LINK, 'vegas-golden-clover-40': CLOVER(62), 'sweet-tumble': SWEET_TUMBLE };   // r36.78: the Bell bonus sounds
// r37.08 levels, measured with tests/r37-08.mjs over all games
for (const [ids, level] of [[['burning-hot-vegas', 'burning-vegas-20', 'burning-vegas-40', 'burning-vegas-100'], { wildExpand: .5 }], [['vegas-oath-of-steel'], { morph: .5 }], [['vegas-frost-vault'], { tumble: 3 }], [['vegas-raven-prism'], { spinStart: 3.6, tumble: 3.6 }]]) for (const id of ids) if (THEMES[id]) THEMES[id].level = level;
