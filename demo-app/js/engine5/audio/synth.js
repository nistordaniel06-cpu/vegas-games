// Synth: small Web Audio sound builder. Every method schedules at an absolute time `t` (seconds on the context clock),
// so the same theme code plays live (AudioContext) and renders offline (OfflineAudioContext) for tests and previews.
export const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

export class Synth {
  constructor(ctx, dest) {
    this.ctx = ctx; this.out = dest || ctx.destination;
    let seed = 1234567; this._r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;   // cosmetic variation only, never game results
    this._noise = null;
  }
  noiseBuf() {
    if (!this._noise) {
      const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = this._r() * 2 - 1;
      this._noise = b;
    }
    return this._noise;
  }
  _env(t, vol, a, dur, curve = 'exp') {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + dur); else { g.gain.setValueAtTime(vol, t + dur - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    return g;
  }
  /** one oscillator note. opts: f, dur, type, vol, a, to (slide target Hz), lp (lowpass Hz), lpTo, detune */
  tone(t, o) {
    const c = this.ctx, osc = c.createOscillator(), dur = o.dur ?? 0.2;
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    if (o.detune) osc.detune.value = o.detune;
    let node = osc;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur); osc.connect(f); node = f; }
    const g = this._env(t, o.vol ?? 0.25, o.a ?? 0.005, dur, o.curve); node.connect(g); g.connect(this.out);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  /** filtered noise burst. opts: dur, vol, hp, lp, q, a */
  noise(t, o = {}) {
    const c = this.ctx, src = c.createBufferSource(), dur = o.dur ?? 0.15; src.buffer = this.noiseBuf();
    let node = src;
    if (o.hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; node.connect(f); node = f; }
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur); f.Q.value = o.q ?? 0.7; node.connect(f); node = f; }
    const g = this._env(t, o.vol ?? 0.2, o.a ?? 0.002, dur); node.connect(g); g.connect(this.out);
    src.start(t, this._r() * 1.5); src.stop(t + dur + 0.05);
  }
  /** two-operator FM bell. opts: f, dur, vol, ratio, index */
  bell(t, o) {
    const c = this.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), dur = o.dur ?? 0.9;
    car.frequency.value = o.f; mod.frequency.value = o.f * (o.ratio ?? 3.5);
    mg.gain.setValueAtTime(o.f * (o.index ?? 2.2), t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
    mod.connect(mg); mg.connect(car.frequency);
    const g = this._env(t, o.vol ?? 0.2, 0.002, dur); car.connect(g); g.connect(this.out);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }
  /** soft plucked string / marimba-like note: triangle + quick filter close */
  pluck(t, o) { this.tone(t, { type: o.type || 'triangle', f: o.f, dur: o.dur ?? 0.35, vol: o.vol ?? 0.25, lp: o.lp ?? 3500, lpTo: 300, a: 0.003 }); if (o.sub) this.tone(t, { type: 'sine', f: o.f * 2, dur: (o.dur ?? 0.35) * 0.5, vol: (o.vol ?? 0.25) * 0.4 }); }
  kick(t, vol = 0.5) { this.tone(t, { f: 150, to: 40, dur: 0.22, vol, a: 0.002 }); }
  thump(t, vol = 0.4) { this.tone(t, { f: 90, to: 35, dur: 0.3, vol, a: 0.002 }); this.noise(t, { dur: 0.08, vol: vol * 0.3, lp: 800 }); }
  click(t, vol = 0.25) { this.noise(t, { dur: 0.025, vol, hp: 1800 }); this.tone(t, { f: 1400, to: 500, dur: 0.03, vol: vol * 0.7, type: 'square' }); }
  /** rising sweep (noise + tone) from f0 to f1 over dur */
  riser(t, dur, f0, f1, vol = 0.2) { this.tone(t, { f: f0, to: f1, dur, type: 'sawtooth', vol, lp: f1, lpTo: f1, a: dur * 0.9, curve: 'lin' }); this.noise(t, { dur, vol: vol * 0.8, lp: f0 * 2, lpTo: f1 * 3, a: dur * 0.9 }); }
  boom(t, vol = 0.6) { this.tone(t, { f: 110, to: 28, dur: 0.9, vol, a: 0.002 }); this.noise(t, { dur: 0.7, vol: vol * 0.7, lp: 1800, lpTo: 80 }); }
  /** a shower of n coin pings starting at t, spread over `span` s, around Hz base */
  coins(t, n, span, base = 2400, vol = 0.12) { for (let i = 0; i < n; i++) { const tt = t + (i / n) * span + this._r() * 0.03; this.tone(tt, { f: base * (1 + this._r() * 0.35), type: 'sine', dur: 0.12, vol: vol * (0.6 + this._r() * 0.6), a: 0.001 }); this.tone(tt + 0.015, { f: base * 1.5 * (1 + this._r() * 0.2), dur: 0.1, vol: vol * 0.5, a: 0.001 }); } }
  /** firework crackle: n noise pops across span, each with a falling whistle */
  crackle(t, n, span, vol = 0.18) { for (let i = 0; i < n; i++) { const tt = t + this._r() * span; this.tone(tt, { f: 1800 + this._r() * 1800, to: 400, dur: 0.18, vol: vol * 0.5, type: 'sine' }); this.noise(tt + 0.17, { dur: 0.12, vol, hp: 2500 }); } }
  /** notes: [midi, ...] one after another, step seconds apart, through fn(t, midi) */
  run(t, notes, step, fn) { notes.forEach((n, i) => fn(t + i * step, n, i)); }
}
