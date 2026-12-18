// Casino lobby ambience (r36.23): what you hear when you walk onto a casino floor. Original and synthesized in the
// browser (no samples, no recordings, no copied music). Styled on how real floors sound: many machines chiming in
// C major so they blend instead of clashing, coins on metal trays, chips and a roulette ball at the tables, a crowd
// that murmurs and now and then cheers a jackpot, and a light Vegas lounge swing playing over the floor speakers.
//   1. crowd murmur: filtered noise that swells and fades like many people talking, plus short cheers
//   2. the slot floor: a steady bed of soft chimes from machines left and right, and every few seconds a
//      nearer event (win jingle, coins in a tray, a reel spin, chips, a roulette ball); a far jackpot bell now and then
//   3. lounge swing: 16 bars at 104 bpm in C (walking bass, ride cymbal, electric-piano comping, a vibraphone line)
// AudioManager plays it as the background music of every game and table. Everything goes through the manager's music
// bus, so the music switch, the music volume and the ducking under big wins keep working as before.
import { mtof } from './synth.js';

// ---------- lounge swing: our own 16-bar changes in C, 104 bpm, swung eighths ----------
// [bass root, chord tones (midi), scale for the walking line and the vibraphone]
const CHANGES = [
  [48, [64, 67, 69, 72], [48, 52, 55, 57]],   // C6
  [45, [61, 64, 67, 69], [45, 49, 52, 55]],   // A7
  [50, [60, 64, 65, 69], [50, 53, 57, 60]],   // Dm9
  [43, [59, 64, 65, 69], [43, 47, 50, 53]],   // G13
  [52, [59, 62, 64, 67], [52, 55, 59, 62]],   // Em7
  [45, [61, 64, 67, 69], [45, 49, 52, 55]],   // A7
  [50, [60, 62, 65, 69], [50, 53, 57, 60]],   // Dm7
  [43, [59, 62, 65, 67], [43, 47, 50, 53]],   // G7
  [53, [57, 60, 64, 65], [53, 57, 60, 64]],   // Fmaj7
  [54, [57, 60, 63, 66], [54, 57, 60, 63]],   // F#dim7
  [43, [60, 64, 67, 72], [43, 48, 52, 55]],   // C/G
  [45, [61, 64, 67, 69], [45, 49, 52, 55]],   // A7
  [50, [60, 62, 66, 69], [50, 54, 57, 60]],   // D9
  [43, [59, 62, 65, 67], [43, 47, 50, 53]],   // G7
  [48, [64, 67, 69, 72], [48, 52, 55, 57]],   // C6
  [43, [59, 63, 65, 67], [43, 47, 51, 53]],   // G7#5, back to the top
];
// vibraphone phrases (scale-degree indexes into the bar's scale, + octaves), one every other bar; written for this loop
const VIBE = [[[0, 2], [1.5, 3], [2.5, 2]], [[0.5, 1], [1, 2], [2, 3], [3, 4]], [[0, 4], [1.5, 3], [3, 2]], [[0.5, 3], [1.5, 2], [2.5, 1], [3, 0]]];
const ep = (S, t, midi, dur, vol) => {                          // electric piano: soft FM tine + a sine body
  const f = mtof(midi);
  S.bell(t, { f, vol: vol * 0.7, dur, ratio: 1, index: 0.3 });
  S.tone(t, { f, type: 'sine', vol: vol * 0.5, dur: dur * 0.9, a: 0.006 });
};
const vibe = (S, t, midi, vol) => { const f = mtof(midi); S.bell(t, { f, vol, dur: 1.4, ratio: 4, index: 0.5 }); S.tone(t, { f, type: 'sine', vol: vol * 0.6, dur: 1.2, a: 0.004 }); };
export const LOBBY_MUSIC = {
  bpm: 104, bars: 16,
  bar(S, t, i, spb) {
    const [root, chord, scale] = CHANGES[i % CHANGES.length], nextRoot = CHANGES[(i + 1) % CHANGES.length][0];
    const sw = spb * 2 / 3;                                     // the swung "and"
    // walking bass: root, a chord tone, the fifth (or a tone above), a half-step into the next bar's root
    const walk = [root, scale[1 + (i % 2)], scale[2] + (i % 3 === 2 ? 2 : 0), nextRoot + (i % 2 ? 1 : -1)];
    walk.forEach((n, b) => S.tone(t + b * spb, { f: mtof(n - 12 >= 31 ? n - 12 : n), type: 'triangle', vol: b ? 0.085 : 0.1, dur: spb * 0.92, a: 0.01, lp: 900 }));
    // ride cymbal: ding (1), ding-da (2, and), ding (3), ding-da (4, and); hi-hat foot on 2 and 4
    [[0, 1], [1, 1], [1 + sw / spb, 0.6], [2, 1], [3, 1], [3 + sw / spb, 0.6]].forEach(([b, v]) => S.noise(t + b * spb, { dur: 0.32, vol: 0.022 * v, hp: 6500, lp: 12000, a: 0.002 }));
    for (const b of [1, 3]) S.noise(t + b * spb, { dur: 0.05, vol: 0.026, hp: 3000, lp: 7000 });
    if (i % 4 === 3) S.noise(t + 3 * spb + sw, { dur: 0.12, vol: 0.03, hp: 1500, lp: 5000 });   // a snare pickup into the next phrase
    // electric piano comping, Charleston rhythm: on 1 and on the "and" of 2
    chord.forEach((n, k) => ep(S, t + k * 0.012, n, spb * 1.1, 0.05 - k * 0.004));
    chord.forEach((n, k) => ep(S, t + spb + sw + k * 0.012, n, spb * 1.6, 0.04 - k * 0.004));
    // vibraphone line every other bar
    if (i % 2 === 1) VIBE[(i >> 1) % VIBE.length].forEach(([b, d]) => vibe(S, t + Math.floor(b) * spb + (b % 1 ? sw : 0), scale[d % 4] + 24 + (d >= 4 ? 12 : 0), 0.05));
  },
};

// ---------- the slot floor ----------
const BED = [72, 76, 79, 84, 88, 91, 96];                       // C major chord tones, high: the "all in C" chime bed
const PENT = [72, 74, 76, 79, 81, 84, 86, 88];
function chime(S, t, r) {                                       // one far machine: 1-3 soft notes
  const n = 1 + Math.floor(r() * 3), s = Math.floor(r() * BED.length), kind = Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const f = mtof(BED[(s + k) % BED.length]), tt = t + k * (0.09 + r() * 0.05);
    if (kind === 0) S.bell(tt, { f, vol: 0.035, dur: 0.6, ratio: 3.5, index: 1.2 });
    else if (kind === 1) S.tone(tt, { f, type: 'square', vol: 0.012, dur: 0.12, lp: 3000 });
    else S.tone(tt, { f, type: 'triangle', vol: 0.03, dur: 0.35 });
  }
}
function machineEvent(S, t, kind, r) {
  const pick = a => a[Math.floor(r() * a.length)];
  if (kind === 0) {                                             // win jingle: a quick arpeggio up and a repeated top note
    const s = Math.floor(r() * 3);
    for (let k = 0; k < 5; k++) S.bell(t + k * 0.075, { f: mtof(PENT[s + k]), vol: 0.06, dur: 0.6, ratio: 3.5, index: 1.4 });
    for (let k = 0; k < 3; k++) S.bell(t + 0.4 + k * 0.13, { f: mtof(PENT[s + 4] + 12), vol: 0.045, dur: 0.5, ratio: 2.76, index: 1.1 });
  } else if (kind === 1) {                                      // coins falling into a metal tray, slowing down
    const n = 10 + Math.floor(r() * 12); let tt = t;
    for (let k = 0; k < n; k++) { tt += 0.035 + k * 0.004 + r() * 0.02; S.bell(tt, { f: 2400 + r() * 1800, vol: 0.05 * (1 - k / n * 0.6), dur: 0.3, ratio: 2.76, index: 1.3 }); if (k % 3 === 0) S.tone(tt, { f: 900 + r() * 300, type: 'sine', vol: 0.02, dur: 0.25 }); }
  } else if (kind === 2) {                                      // a reel spin: fast ticks, then three stops
    for (let k = 0; k < 18; k++) S.click(t + k * 0.055, 0.035);
    for (let k = 0; k < 3; k++) S.tone(t + 1 + k * 0.22, { f: 160 - k * 10, to: 90, type: 'triangle', vol: 0.06, dur: 0.12 });
  } else if (kind === 3) {                                      // chips stacked at a table: a few clacks
    const n = 2 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) { const tt = t + k * (0.06 + r() * 0.08); S.noise(tt, { dur: 0.03, vol: 0.06, hp: 2500, lp: 6000 }); S.tone(tt, { f: 3200 + r() * 800, type: 'sine', vol: 0.02, dur: 0.05 }); }
  } else if (kind === 4) {                                      // a roulette ball: a rolling whirr that slows, then a few bounces
    S.noise(t, { dur: 2.6, vol: 0.03, hp: 1800, lp: 5000, lpTo: 2400, a: 0.2 });
    for (let k = 0; k < 5; k++) S.noise(t + 2.5 + k * (0.12 + k * 0.04), { dur: 0.03, vol: 0.05 * (1 - k * 0.15), hp: 2000, lp: 7000 });
  } else {                                                      // a machine's idle tune
    const s = Math.floor(r() * 4), seq = pick([[0, 2, 4, 2], [0, 1, 2, 4], [4, 2, 0, 2]]);
    seq.forEach((d, k) => S.tone(t + k * 0.16, { f: mtof(PENT[s + d]), type: 'square', vol: 0.018, dur: 0.14, lp: 2500 }));
  }
}
function jackpot(S, t, r) {                                     // far away: an alarm bell ringing, then coins
  for (let k = 0; k < 36; k++) S.bell(t + k * 0.07, { f: 2150 + (k % 2) * 40, vol: 0.03, dur: 0.18, ratio: 2.4, index: 2 });
  for (let k = 0; k < 14; k++) S.bell(t + 2.6 + k * 0.08 + r() * 0.03, { f: 2300 + r() * 1700, vol: 0.03, dur: 0.3, ratio: 2.76, index: 1.3 });
}

/**
 * Starts the room sound on `dest` (the manager's music bus). Returns { stop(), render(t, dur) }.
 * Live use: murmur runs until stop(); the floor is scheduled from a timer a little ahead of the clock.
 */
export function startAmbience(ctx, dest, S, { offline = false, t0 } = {}) {
  const t = t0 ?? ctx.currentTime + 0.05;
  const room = ctx.createGain(); room.gain.setValueAtTime(0.0001, t); room.gain.linearRampToValueAtTime(1, t + 3); room.connect(dest);   // fades in
  const stopAt = [];

  // --- crowd murmur: four formant bands of looping noise, each swelling at its own slow rate ---
  const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0);
  let seed = 98765, last = 0;
  for (let i = 0; i < d.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; const w = seed / 4294967296 * 2 - 1; last = last * 0.96 + w * 0.2; d[i] = last; }   // brownish noise
  const bands = [[300, 0.9, 0.075, 0.17], [650, 1.2, 0.065, 0.23], [1200, 1.5, 0.04, 0.31], [2300, 1.8, 0.016, 0.41]];
  bands.forEach(([f, q, vol, lfoHz], k) => {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = k * 0.7; src.loopEnd = 4;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = lfoHz; lg.gain.value = vol * 0.55; lfo.connect(lg); lg.connect(g.gain);
    const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain(); lfo2.frequency.value = lfoHz * 2.7; lg2.gain.value = vol * 0.2; lfo2.connect(lg2); lg2.connect(g.gain);
    src.connect(bp); bp.connect(g);
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = [-0.6, 0.6, -0.35, 0.35][k]; g.connect(pn); pn.connect(room); } else g.connect(room);   // the crowd all around
    src.start(t, k * 0.9); lfo.start(t); lfo2.start(t);
    stopAt.push(x => { src.stop(x); lfo.stop(x); lfo2.stop(x); });
  });

  // --- the hall: everything on the floor goes through a low-pass and a short echo ---
  const far = ctx.createGain(); far.gain.value = 1;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; far.connect(lp);
  const dry = ctx.createGain(); dry.gain.value = 0.75; lp.connect(dry); dry.connect(room);
  if (ctx.createDelay) {
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.19; const fb = ctx.createGain(); fb.gain.value = 0.35; const wet = ctx.createGain(); wet.gain.value = 0.4;
    lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(room);
  }
  // five places on the floor, left to right, each a little nearer or further
  const R0 = new S.constructor(ctx, far), r = () => R0._r();
  const lanes = [[-0.85, 0.7], [-0.4, 1], [0, 0.55], [0.4, 1], [0.85, 0.7]].map(([p, v]) => {
    const g = ctx.createGain(); g.gain.value = v;
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = p; g.connect(pn); pn.connect(far); } else g.connect(far);
    const L = new S.constructor(ctx, g); L._noise = R0.noiseBuf(); L._r = R0._r; return L;
  });
  const lane = () => lanes[Math.floor(r() * lanes.length)];
  // crowd cheer: a quick swell of the voice bands (a jackpot somewhere)
  const cheer = tt => { R0.noise(tt, { dur: 1.8, vol: 0.05, hp: 500, lp: 2600, a: 0.25 }); R0.noise(tt + 0.1, { dur: 1.4, vol: 0.03, hp: 1200, lp: 3600, a: 0.2 }); };

  let nBed = t + 0.5, nEv = t + 1.5 + r() * 2, nJp = t + 18 + r() * 20;
  const schedule = until => {
    while (nBed < until) { chime(lane(), nBed, r); nBed += 0.22 + r() * 0.6; }
    while (nEv < until) { machineEvent(lane(), nEv, Math.floor(r() * 6), r); nEv += 1.8 + r() * 3.5; }
    while (nJp < until) { const L = lanes[r() < 0.5 ? 0 : 4]; jackpot(L, nJp, r); cheer(nJp + 0.3); nJp += 28 + r() * 30; }
  };
  let timer = null;
  const api = {
    stop() {
      if (timer) clearInterval(timer); timer = null;
      const x = ctx.currentTime; room.gain.cancelScheduledValues(x); room.gain.setValueAtTime(room.gain.value, x); room.gain.linearRampToValueAtTime(0.0001, x + 0.6);
      stopAt.forEach(f => { try { f(x + 0.7); } catch {} });
    },
    /** offline rendering: place the floor over [from, from+dur] and end the murmur */
    render(from, dur) { nBed = from + 0.5; nEv = from + 1.5; nJp = from + Math.min(8, dur * 0.4); schedule(from + dur - 1); stopAt.forEach(f => f(from + dur)); },
  };
  if (!offline) { const tick = () => schedule(ctx.currentTime + 0.8); tick(); timer = setInterval(tick, 300); }
  return api;
}
