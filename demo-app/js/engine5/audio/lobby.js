// Casino lobby ambience: what you hear when you walk into a casino. Original and synthesized in the browser (no samples).
//   1. a crowd murmur (filtered noise that swells and fades like many people talking far away)
//   2. distant slot machines: tiny chime runs, coin clinks, now and then a small "win" bell, all low-passed with a short echo
//   3. a light lounge loop (soft electric piano chords, a slow bass, brushes), very quiet, under the room sound
// AudioManager plays it as the background music of every game and table. Everything goes through the manager's music bus,
// so the music switch, the music volume and the ducking under big wins keep working as before.
import { mtof } from './synth.js';

// ---------- lounge loop: 8 bars at 72 bpm, ii-V-I turnarounds in C ----------
const CHORDS = [
  [48, [59, 62, 64, 67]],   // Cmaj9 (no 5th): B D E G over C
  [45, [55, 60, 64, 67]],   // Am9
  [50, [57, 60, 64, 65]],   // Dm9
  [43, [57, 59, 65, 64]],   // G13
  [52, [59, 62, 67, 69]],   // Em7 (B D G A)
  [45, [55, 61, 64, 67]],   // A7
  [50, [57, 60, 64, 65]],   // Dm9
  [43, [59, 62, 65, 64]],   // G7sus-ish, leads back to Cmaj9
];
const ep = (S, t, midi, dur, vol) => {                         // electric-piano tine: soft FM + a sine body
  const f = mtof(midi);
  S.bell(t, { f, vol: vol * 0.7, dur, ratio: 1, index: 0.28 });
  S.tone(t, { f, type: 'sine', vol: vol * 0.55, dur: dur * 0.9, a: 0.006 });
};
export const LOBBY_MUSIC = {
  bpm: 72, bars: 8,
  bar(S, t, i, spb) {
    const [bass, notes] = CHORDS[i % CHORDS.length];
    // chord: gently rolled on beat 1, a softer touch on the "and" of beat 3
    notes.forEach((n, k) => ep(S, t + k * 0.035, n, spb * 3.2, 0.07 - k * 0.006));
    notes.slice(1).forEach((n, k) => ep(S, t + spb * 2.5 + k * 0.03, n, spb * 1.2, 0.045));
    // bass: root on 1, fifth on 3
    S.tone(t, { f: mtof(bass), type: 'sine', vol: 0.11, dur: spb * 1.8, a: 0.02 });
    S.tone(t + spb * 2, { f: mtof(bass + 7), type: 'sine', vol: 0.07, dur: spb * 1.4, a: 0.02 });
    // brushes: a soft swish on 2 and 4, a quiet shimmer on the off-beats
    for (const b of [1, 3]) S.noise(t + b * spb, { dur: 0.22, vol: 0.028, hp: 4500, lp: 9000, a: 0.02 });
    for (const b of [0.5, 1.5, 2.5, 3.5]) S.noise(t + b * spb, { dur: 0.07, vol: 0.011, hp: 7000 });
    // a little top-line phrase every other bar, high and soft
    if (i % 2 === 1) [0, 2, 3].forEach((d, k) => ep(S, t + spb * (1.5 + k * 0.75), [72, 76, 79, 74][(i + d) % 4], spb * 1.6, 0.04));
  },
};

// ---------- distant slot machines ----------
const PENT = [72, 74, 76, 79, 81, 84, 86];                    // C major pentatonic, high register
function jingle(S, t, kind, r) {
  const pick = a => a[Math.floor(r() * a.length)];
  if (kind === 0) {                                            // rising chime run
    const n = 4 + Math.floor(r() * 3), s = pick([0, 1, 2]);
    for (let k = 0; k < n; k++) S.bell(t + k * 0.085, { f: mtof(PENT[(s + k) % PENT.length] + 12), vol: 0.075, dur: 0.7, ratio: 3.5, index: 1.4 });
  } else if (kind === 1) {                                     // coin clinks
    S.coins(t, 5 + Math.floor(r() * 5), 0.5, 2600, 0.08);
  } else if (kind === 2) {                                     // a small win bell, a few pairs
    const f = mtof(pick([84, 86, 88]));
    for (let k = 0; k < 4; k++) { S.bell(t + k * 0.18, { f, vol: 0.065, dur: 0.5, ratio: 2.76, index: 1.1 }); S.bell(t + k * 0.18 + 0.07, { f: f * 1.5, vol: 0.045, dur: 0.4, ratio: 2.76, index: 1.1 }); }
  } else {                                                     // reel tick-tick-tick
    for (let k = 0; k < 7; k++) S.click(t + k * 0.06, 0.05);
  }
}

/**
 * Starts the room sound on `dest` (the manager's music bus). Returns { stop(), render(t, dur) }.
 * Live use: murmur runs until stop(); the distant machines are scheduled from a timer.
 */
export function startAmbience(ctx, dest, S, { offline = false, t0 } = {}) {
  const t = t0 ?? ctx.currentTime + 0.05;
  const room = ctx.createGain(); room.gain.setValueAtTime(0.0001, t); room.gain.linearRampToValueAtTime(1, t + 3); room.connect(dest);   // fades in
  const stopAt = [];

  // --- crowd murmur: three formant bands of looping noise, each swelling at its own slow rate ---
  const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0);
  let seed = 98765, last = 0;
  for (let i = 0; i < d.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; const w = seed / 4294967296 * 2 - 1; last = last * 0.96 + w * 0.2; d[i] = last; }   // brownish noise
  const bands = [[320, 0.9, 0.06, 0.17], [680, 1.2, 0.05, 0.23], [1250, 1.5, 0.03, 0.31], [2300, 1.8, 0.012, 0.41]];
  bands.forEach(([f, q, vol, lfoHz], k) => {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = k * 0.7; src.loopEnd = 4;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = lfoHz; lg.gain.value = vol * 0.55; lfo.connect(lg); lg.connect(g.gain);
    const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain(); lfo2.frequency.value = lfoHz * 2.7; lg2.gain.value = vol * 0.2; lfo2.connect(lg2); lg2.connect(g.gain);
    src.connect(bp); bp.connect(g); g.connect(room);
    src.start(t, k * 0.9); lfo.start(t); lfo2.start(t);
    stopAt.push(x => { src.stop(x); lfo.stop(x); lfo2.stop(x); });
  });

  // --- distance bus for the machines: low-passed, a short echo (the hall) ---
  const far = ctx.createGain(); far.gain.value = 1;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; far.connect(lp);
  const dry = ctx.createGain(); dry.gain.value = 0.7; lp.connect(dry); dry.connect(room);
  if (ctx.createDelay) {
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.23; const fb = ctx.createGain(); fb.gain.value = 0.32; const wet = ctx.createGain(); wet.gain.value = 0.45;
    lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(room);
  }
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const FS = new S.constructor(ctx, pan || far); if (pan) { pan.connect(far); }
  const r = () => FS._r();
  const machine = tt => { if (pan) pan.pan.setValueAtTime(r() * 1.6 - 0.8, tt); jingle(FS, tt, Math.floor(r() * 4), r); };

  let timer = null, next = t + 2 + r() * 3;
  const api = {
    stop() {
      if (timer) clearInterval(timer); timer = null;
      const x = ctx.currentTime; room.gain.cancelScheduledValues(x); room.gain.setValueAtTime(room.gain.value, x); room.gain.linearRampToValueAtTime(0.0001, x + 0.6);
      stopAt.forEach(f => { try { f(x + 0.7); } catch {} });
    },
    /** offline rendering: place the machines over [from, from+dur] and end the murmur */
    render(from, dur) {
      for (let tt = from + 1.5 + r() * 2; tt < from + dur - 1; tt += 2.2 + r() * 4.5) machine(tt);
      stopAt.forEach(f => f(from + dur));
    },
  };
  if (!offline) {
    const tick = () => { while (next < ctx.currentTime + 0.8) { machine(next); next += 2.2 + Math.random() * 5; } };
    tick(); timer = setInterval(tick, 400);
  }
  return api;
}
