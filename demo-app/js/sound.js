// Casino-style sound and haptics, made in the browser with Web Audio (no audio files to download).
// Every sound goes through one master bus with a compressor, so stacked effects stay punchy, not harsh.
import { settings } from './store.js';
import { AudioManager } from './engine5/audio/audio-manager.js';
let ctx = null, bus = null, out = null, noiseBuf = null;
const UA = navigator.userAgent, IOS = /iP(hone|ad|od)/.test(UA) || (/Mac/.test(UA) && navigator.maxTouchPoints > 1), DROID = /Android/.test(UA);
function ac() {
  if (ctx && ctx.state === 'closed') { mgr?.stopMusic(); mgr = null; ctx = null; }   // r36.5: a context the phone closed is rebuilt
  if (!ctx) {
    // r37.08: Android gets a larger sound buffer; its fastest path cut the sound every millisecond after the app came back
    ctx = new (window.AudioContext || window.webkitAudioContext)(DROID ? { latencyHint: 'balanced' } : undefined);
    out = ctx.createDynamicsCompressor(); out.threshold.value = -4; out.knee.value = 3; out.ratio.value = 20; out.attack.value = .002; out.release.value = .12; out.connect(ctx.destination);   // effects and music together never go over the top
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .18;
    bus = ctx.createGain(); bus.gain.value = .9 * (Number.isFinite(Number(settings().vol)) ? Number(settings().vol) : 1); bus.connect(comp).connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;    setTimeout(loadBank, 0);
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});   // 'suspended' (Android) or 'interrupted' (iPhone)
  return ctx;
}
const on = () => settings().sound !== false;
// ---------- win sounds: recorded samples (audio/win/*.mp3, the sound pack the owner supplied); the synthesized sounds below are the fallback ----------
const SAMPLES = ['win-small', 'win-line', 'win-classic', 'win-collect', 'win-big', 'win-mega', 'win-epic', 'jackpot-mini', 'jackpot-minor', 'jackpot-major', 'jackpot-grand'];
const bank = {}; let bankLoading = false, sampleUntil = 0;
function loadBank() {
  if (bankLoading || !ctx) return; bankLoading = true;
  SAMPLES.forEach(n => fetch(`/audio/win/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(buf => { bank[n] = buf; }).catch(() => {}));
}
/** plays one sample through the master bus; false when it is not loaded yet (the caller then falls back to the synthesized sound) */
function sample(name, gain = 1) {
  const buf = bank[name]; if (!buf) return false;
  try {
    const c = ac(), s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = gain; s.connect(g).connect(bus); s.start();
    sampleUntil = performance.now() + buf.duration * 1000; sample.last = name; return true;
  } catch { return false; }
}
export const samplesLoaded = () => Object.keys(bank);
export const lastSample = () => sample.last || null;

// ---------- mixer: master + music volume (0..1, saved in settings) and ducking of the music under big sounds ----------
export const vol = () => { const v = Number(settings().vol); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; };
/** which loop plays behind the game: the casino 'lobby' lounge + room sound (default) or the game's own 'game' music */
export const musicStyle = () => settings().musicStyle === 'game' ? 'game' : 'lobby';
export const musicVol = () => { const v = Number(settings().musicVol); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; };
export function applyMix() {
  try {
    if (bus) bus.gain.setTargetAtTime(.9 * vol(), ctx.currentTime, .03);
    if (mgr?.master && !mgr.muted) mgr.master.gain.setTargetAtTime(.9 * vol(), ctx.currentTime, .03);
    if (mgr?.music) mgr.music.gain.setTargetAtTime(.55 * musicVol(), ctx.currentTime, .05);
  } catch {}
}
/** dip the background music while a big effect plays, then bring it back */
export function duck(ms = 1500) {
  try { if (!mgr?.music) return; const g = mgr.music.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.55 * musicVol() * .2, t, .04); g.setTargetAtTime(.55 * musicVol(), t + ms / 1000, .35); } catch {}
}
// iOS and Android only allow audio after a touch: unlock on the first one, and again on any touch after the
// sound was stopped (r36.5: the listener used to run only once, so sound stayed off after leaving the app)
['pointerdown', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => { try { if (on() && (!ctx || ctx.state !== 'running')) { ac(); wakeMusic(); } } catch {} }, { passive: true, capture: true }));
// r36.5: leaving the app (home screen, another app, screen off) pauses all sound; coming back resumes it and restarts
// the music from now. Android otherwise kept a 'running' but silent context after the app came back.
function sleepAudio() { slept = true; try { mgr?.stopMusic(); if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); } catch {} }
function wakeMusic() { try { if (gid && on()) { mgr?.stopMusic(); syncMusic(); } } catch {} }
let slept = false;
// r37.08: after WhatsApp, a call or the home screen the old sound output can stay broken on Android (a buzz over every note), so the
// app opens a new one. An iPhone allows a new one only after a touch, so there the old one goes on.
function renewAudio() { if (IOS || !ctx) return; const old = ctx; mgr?.stopMusic(); mgr = null; ctx = bus = out = null; old.close?.().catch(() => {}); ac(); }
function wakeAudio() {
  if (!ctx || document.hidden || !on()) return;
  if (slept) { slept = false; try { renewAudio(); } catch {} } else if (ctx.state === 'running' && mgr?.musicOn) return;   // a second signal of the same return
  try { (ctx.state === 'running' ? Promise.resolve() : ctx.resume()).then(wakeMusic, wakeMusic); } catch {}
}
document.addEventListener('visibilitychange', () => document.hidden ? sleepAudio() : wakeAudio());
addEventListener('pagehide', sleepAudio); addEventListener('pageshow', wakeAudio); addEventListener('focus', wakeAudio);

function osc(freq, { type = 'sine', when = 0, dur = .2, vol = .2, attack = .004, slide = 0, out } = {}) {
  const c = ac(), t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(out || bus); o.start(t); o.stop(t + dur + .05);
}
function noise({ when = 0, dur = .1, vol = .2, type = 'bandpass', f = 2000, q = 1, f2 = 0 } = {}) {
  const c = ac(), t = c.currentTime + when, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(fl).connect(g).connect(bus); s.start(t); s.stop(t + dur + .02);
}
// a struck bell / coin: inharmonic partials that ring out
function bell(freq, when = 0, vol = .12, dur = .9) {
  [[1, 1], [2.76, .45], [5.4, .25], [8.9, .12]].forEach(([m, v]) => osc(freq * m, { when, dur: dur / Math.sqrt(m), vol: vol * v, type: 'sine', attack: .002 }));
}
const safe = f => (...a) => { if (!on() || document.hidden) return;   // sounds asked for while the app is away would all play at once later
  try { f(...a); } catch {} };

// ---------- haptics: Android vibrates; iOS 18+ Safari ticks through a hidden switch control ----------
let iosSwitch = null;
function iosTick() {
  if (!iosSwitch) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; l.innerHTML = '<input type="checkbox" switch>'; document.body.append(l); iosSwitch = l; }
  iosSwitch.click();
}
export function haptic(kind = 'light') {
  if (settings().haptics === false) return;
  const pat = { light: 8, stop: 12, win: [18, 40, 18], big: [30, 50, 30, 50, 60], bonus: [40, 60, 40, 60, 120] }[kind] ?? 10;
  try { if (navigator.vibrate) { navigator.vibrate(pat); return; } } catch {}
  try { const n = Array.isArray(pat) ? Math.ceil(pat.length / 2) : 1; for (let i = 0; i < n; i++) setTimeout(iosTick, i * 90); } catch {}
}

// ---------- per-game sound: every game has its own theme (js/engine5/audio); the older sounds below are the fallback ----------
let gid = null, mgr = null;
const memStore = { getItem: () => null, setItem: () => {} };
const gm = () => {
  if (!gid || !on()) return null;
  try {
    const c = ac();
    if (!mgr || mgr.gameId !== gid) { mgr?.stopMusic(); mgr = new AudioManager(gid, { ctx: c, out, storage: memStore, volume: .9 * vol(), lobby: musicStyle() !== 'game' }); applyMix(); }
    return mgr;
  } catch { return null; }
};
const themed = (name, arg) => { if (document.hidden) return true; const m = gm(); if (!m || typeof m.theme[name] !== 'function') return false; m.play(name, arg); return true; };
/** the game (or table) whose sound theme is active; null when the player leaves it */
export function useGameSound(id) {
  if (id !== gid) { mgr?.stopMusic(); mgr = null; }
  gid = id;
}
/** background music of the active game: on when sound and music are both enabled */
export function syncMusic() {
  const m = gm(), want = !!m && settings().music !== false;
  if (m && want) { const lobby = musicStyle() !== 'game'; if (m.lobby !== lobby) { m.stopMusic(); m.lobby = lobby; } m.startMusic(); } else mgr?.stopMusic();
}
export const activeTheme = () => gid;

// r37.19 card: [filter from, to, length, thump], chip: [pitch, sharpness], win: steps of the scale in semitones, ins: the instrument
const TBL = {
  blackjack: { card: [3200, 1400, .07, 180], chip: [3400, 2.5], root: 523.25, win: [0, 4, 7, 12], ins: 'bell' },
  roulette: { card: [3200, 1400, .07, 180], chip: [3400, 2.5], root: 440, win: [0, 5, 9, 14], ins: 'bell' },
  baccarat: { card: [2300, 850, .11, 150], chip: [2700, 3.2], root: 587.33, win: [0, 2, 5, 7, 9], ins: 'pluck' },
  holdem: { card: [3900, 1900, .06, 210], chip: [3900, 2.2], root: 440, win: [0, 4, 7, 11, 14], ins: 'vibe' },
  poker: { card: [2800, 1100, .08, 160], chip: [3050, 4], root: 392, win: [0, 7, 12, 16], ins: 'brass' },
  wheel: { card: [3200, 1400, .07, 180], chip: [4300, 2], root: 659.25, win: [0, 4, 7, 9], ins: 'bell' }
};
let loopT = null, endT = null, stopIx = 0;
// r36.87 the Bell bonus: a soft pulse in A minor under the respins that gets faster and higher with every locked Bell, and
// a struck bell one step up the scale each time one locks (made here with Web Audio, original)
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]; let hT = null, hN = 0, hI = 0;
const hStep = () => { clearTimeout(hT); if (hT === null) return; try { if (on() && !document.hidden) { const lift = Math.min(12, Math.max(0, hN - 5)), root = 110 * 2 ** (Math.floor(lift / 4) * 2 / 12), b = [0, 7, 12, 7, 3, 7, 10, 7][hI % 8]; osc(root * 2 ** (b / 12), { type: 'triangle', dur: .22, vol: .07 }); if (hI % 4 === 0) osc(root / 2, { type: 'sine', dur: .4, vol: .12, slide: .8 }); if (lift > 3 && hI % 2) noise({ dur: .03, vol: .03, f: 6000, q: 3 }); } } catch {} hI++; hT = setTimeout(hStep, 330 - Math.min(170, Math.max(0, hN - 5) * 14)); };
export const holdMusic = { start(n) { hN = n; hI = 0; clearTimeout(hT); hT = 0; duck(1200); hStep(); }, level(n) { hN = n; }, stop() { clearTimeout(hT); hT = null; }, get on() { return hT !== null; } };
export const sfx = {
  // r37.14 the seven specials of the 28 older slots, one sound each (made here with Web Audio, original); i = how far it got
  special: safe((mode, i = 0) => {
    const up = 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, i)] / 12);
    if (mode === 'rings') { osc(1500, { type: 'square', dur: .03, vol: .05, slide: .6 }); noise({ dur: .03, vol: .07, type: 'bandpass', f: 3200, q: 3 }); }
    else if (mode === 'ladder') { osc(262 * up, { type: 'triangle', dur: .26, vol: .16 }); osc(393 * up, { type: 'sine', dur: .3, vol: .1, when: .07 }); haptic('light'); }
    else if (mode === 'drop') bell(1100 + (i * 137) % 500, 0, .07, .25);
    else if (mode === 'drums') { osc(110, { type: 'sine', dur: .28, vol: .32, slide: .5 }); bell(523 * up, .03, .12, .8); haptic('stop'); }
    else if (mode === 'match') { noise({ dur: .09, vol: .1, type: 'bandpass', f: 2600, f2: 4800, q: 1 }); bell(784 * up, .06, .09, .5); }
    else if (mode === 'race') [0, .09].forEach((w, k) => osc(170 - k * 30, { type: 'sine', dur: .07, vol: .22, slide: .6, when: w }));
    else if (mode === 'pump') { noise({ dur: .3, vol: .12, type: 'lowpass', f: 500, f2: 1700, q: .7 }); osc(196 * up, { type: 'sine', dur: .34, vol: .16, slide: 1.35, attack: .04 }); haptic('light'); }
  }),
  bellLock: safe(n => { const s = SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 5))]; bell(523.25 * 2 ** (s / 12), 0, .16, 1.1); bell(784 * 2 ** (s / 12), .06, .07, .9); haptic('win'); }),
  // r36.91 pack 4 of the collection
  roar: safe(() => { if (themed('roar')) { haptic('medium'); return; } osc(140, { type: 'sawtooth', dur: .5, vol: .08, slide: .5 }); }),
  dice: safe(() => { if (themed('dice')) { haptic('medium'); return; } [0, .12, .2, .34, .5, .72, .98].forEach((d, i) => bell(900 + i * 70, d, .05, .06)); }),
  twin: safe(() => { if (themed('twin')) { haptic('light'); return; } bell(1318, 0, .1, .6); bell(1318, .1, .1, .6); }),
  // r36.90 pack 3 of the collection
  morph: safe(() => { if (themed('morph')) { haptic('light'); return; } bell(1318, 0, .1, .5); bell(1760, .08, .08, .5); }),
  rewind: safe(() => { if (themed('rewind')) { haptic('light'); return; } osc(880, { type: 'triangle', dur: .6, vol: .08, slide: .4 }); }),
  giant: safe(() => { if (themed('giant')) { haptic('stop'); return; } osc(80, { type: 'sine', dur: .3, vol: .3, slide: .5 }); }),
  train: safe(() => { [0, .34].forEach(w => [392, 494, 587].forEach(f => osc(f, { type: 'triangle', dur: w ? .55 : .22, vol: .06, when: w }))); for (let i = 0; i < 7; i++) noise({ dur: .1, vol: .07, f: 900, f2: 300, q: .8, when: .25 + i * .13 }); }),   // r37.07
  howl: safe(() => { osc(294, { type: 'triangle', dur: .5, vol: .12, slide: 1.9, attack: .08 }); osc(560, { type: 'triangle', dur: 1, vol: .12, slide: .72, when: .42, attack: .05 }); osc(280, { type: 'sine', dur: 1, vol: .06, slide: .72, when: .42, attack: .05 }); }),
  magnet: safe(() => { osc(90, { type: 'sawtooth', dur: .9, vol: .06, slide: 3.2, attack: .1 }); osc(182, { type: 'triangle', dur: .9, vol: .08, slide: 3, attack: .1 }); }),
  slice: safe(() => { noise({ dur: .16, vol: .2, type: 'bandpass', f: 5200, f2: 1800, q: 1.4 }); osc(2400, { type: 'sine', when: .03, dur: .22, vol: .05, slide: .6 }); noise({ when: .1, dur: .12, vol: .13, type: 'lowpass', f: 1200 }); }),   // r37.09
  wave: safe(() => { noise({ dur: .9, vol: .2, type: 'lowpass', f: 300, f2: 2600, q: .6 }); noise({ when: .55, dur: .7, vol: .1, type: 'highpass', f: 3200 }); }),
  toll: safe((i = 0) => { const f = 196 * 2 ** (i * 2 / 12); [[1, .2, 2.4], [2, .1, 1.8], [2.4, .08, 1.5], [3, .06, 1.2], [5.4, .03, .6]].forEach(([m, v, d]) => osc(f * m, { dur: d, vol: v, attack: .003 })); noise({ dur: .04, vol: .12, f: 1800 }); }),
  tease: safe(() => { osc(220, { type: 'sawtooth', dur: 1, vol: .035, slide: 2.2, attack: .2 }); noise({ dur: 1, vol: .05, f: 400, f2: 5000, q: 1.2 }); }),
  collectAll: safe(() => { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(587.33 * 2 ** (s / 12), i * .07, .11, .8)); }),
  click: safe(() => { osc(1800, { type: 'triangle', dur: .035, vol: .06 }); }),
  // lever pull: a short whoosh plus a rising chord, then a soft reel rattle until the reels stop
  spin: safe(() => {
    stopIx = 0; clearInterval(loopT);
    if (themed('spinStart')) {
      // r36.20: a theme with its own spin loop (Burning Hot Vegas) plays it every 80 ms until the reels land
      if (gm()?.theme?.spinTick) { let n = 0; loopT = setInterval(() => { if (!on() || n > 90) return clearInterval(loopT); themed('spinTick', n++); }, 80); }
      return;
    }
    noise({ dur: .32, vol: .18, f: 500, f2: 3500, q: .8 });
    osc(196, { type: 'triangle', dur: .18, vol: .08, slide: 1.5 });
    clearInterval(loopT); let n = 0;
    loopT = setInterval(() => { if (!on() || ++n > 60) return clearInterval(loopT); noise({ dur: .03, vol: .035, f: 2600 + (n % 2) * 600, q: 4 }); }, 70);
  }),
  // each reel lands with a weighty thunk; later reels a touch higher
  stop: safe(() => {
    const k = stopIx++; clearTimeout(endT); endT = setTimeout(() => clearInterval(loopT), 480);
    if (gm()?.theme?.spinTick) clearInterval(loopT);    // r36.22: a theme's spin loop ends as the first reel lands, never under the stops
    if (themed('reelStop', k)) { haptic('stop'); return; }
    osc(120 + k * 9, { type: 'sine', dur: .16, vol: .32, slide: .55, attack: .002 });
    noise({ dur: .05, vol: .16, type: 'lowpass', f: 1800 });
    osc(900 + k * 60, { type: 'triangle', dur: .05, vol: .05 });
    haptic('stop');
  }),
  allStopped: () => clearInterval(loopT),
  // wins: bright bell arpeggios; bigger wins climb higher and ring longer
  // mult = win as a multiple of the stake: from 20x the big-win fanfare plays instead (fanfare below)
  win: safe((big, mult = big ? 10 : 1) => {
    clearInterval(loopT);
    if (mult >= 20 && gid) { haptic('big'); return; }          // the big-win fanfare plays its own sample (or the theme's coin pour)
    const smp = mult < 1 ? 'win-small' : mult < 3 ? 'win-line' : mult < 10 ? 'win-classic' : 'win-big';
    if (!gm()?.theme?.ownWins && sample(smp, big ? 1 : .9)) { if (big) duck(2400); haptic(big ? 'big' : 'win'); return; }
    if (gid) { themed(big ? 'bigWin' : 'win', mult); if (big) duck(1800); haptic(big ? 'big' : 'win'); return; }
    const n = big ? [523, 659, 784, 1046, 1318, 1568] : [784, 988, 1175];
    n.forEach((f, i) => bell(f, i * (big ? .085 : .07), big ? .14 : .11, big ? 1.2 : .7));
    if (big) [262, 330, 392].forEach(f => osc(f, { type: 'sawtooth', when: .1, dur: .9, vol: .03 }));
    haptic(big ? 'big' : 'win');
  }),
  // ---- table sounds (cards, chips, turn alerts); generic, they sit under the table's own theme ----
  deal: safe(() => { noise({ dur: .07, vol: .127, type: 'bandpass', f: 3200, f2: 1400, q: .9 }); osc(180, { type: 'sine', dur: .06, vol: .07, slide: .6 }); }),   // r36.68: +3 dB (measured: cards were 6 dB under the chips)
  flip: safe(() => { noise({ dur: .05, vol: .1, type: 'highpass', f: 4500 }); osc(520, { type: 'triangle', dur: .04, vol: .042 }); }),   // r36.68: +3 dB
  chip: safe(() => { bell(2400, 0, .06, .22); noise({ dur: .02, vol: .05, type: 'highpass', f: 5000 }); haptic('light'); }),
  chipStack: safe(() => { [0, .05, .1].forEach((w, i) => bell(2100 + i * 160, w, .05, .2)); }),
  turn: safe(() => { osc(880, { type: 'sine', dur: .14, vol: .1 }); osc(1320, { type: 'sine', when: .12, dur: .2, vol: .1 }); haptic('win'); }),
  timer: safe(() => { osc(1000, { type: 'square', dur: .05, vol: .035 }); }),
  ballDrop: safe(() => { for (let i = 0; i < 5; i++) noise({ when: i * .09 * (1 + i * .25), dur: .03, vol: .09 / (1 + i * .5), type: 'bandpass', f: 3400 - i * 300, q: 6 }); osc(300, { type: 'sine', when: .5, dur: .1, vol: .08, slide: .6 }); }),
  bust: safe(() => { osc(196, { type: 'sawtooth', dur: .35, vol: .09, slide: .5 }); osc(147, { type: 'sawtooth', when: .08, dur: .4, vol: .09, slide: .5 }); }),   // r36.68: +5 dB, level with `lose`
  blackjack: safe(() => { [659, 784, 988, 1319].forEach((f, i) => bell(f, i * .07, .1, .8)); duck(1200); haptic('big'); }),
  gambleWin: safe(() => { if (!themed('gambleWin')) sfx.win(false); }),
  gambleLose: safe(() => { if (!themed('gambleLose')) osc(220, { type: 'triangle', dur: .35, vol: .1, slide: .6 }); }),
  // r37.04 falling games: the winners break like glass, the new ones land with a soft knock
  shatter: safe((n = 8) => { const v = Math.min(1, .6 + n * .03); noise({ dur: .05, vol: .2 * v, type: 'highpass', f: 2600 }); noise({ when: .03, dur: .26, vol: .13 * v, type: 'bandpass', f: 6200, f2: 2600, q: 1.2 }); osc(150, { type: 'sine', dur: .14, vol: .2 * v, slide: .5 }); for (let i = 0; i < 7; i++) bell(2300 + Math.random() * 2600, .03 + i * .032 + Math.random() * .02, .03 * v, .22); haptic('medium'); }),
  land: safe((i = 0) => { osc(150 + i * 8, { type: 'sine', dur: .09, vol: .13, slide: .6, attack: .002 }); noise({ dur: .03, vol: .06, type: 'lowpass', f: 1500 }); }),
  lose: safe(() => { osc(220, { type: 'triangle', dur: .35, vol: .1, slide: .6 }); }),
  coin: safe(() => { if (themed('coin')) return; bell(1975, 0, .08, .45); bell(2637, .05, .05, .35); }),
  tick: safe(i => { if (performance.now() < sampleUntil || gm()?.theme?.ownWins) return;   // r36.22: a theme with its own win music has no count-up ticks on top
    if (themed('tick', i)) return; bell(1568 + (i % 4) * 110, 0, .045, .18); }),
  wheel: safe(() => { if (themed('tick', 0)) return; osc(1400, { type: 'square', dur: .02, vol: .03 }); }),
  bonus: safe(() => {
    clearInterval(loopT);
    if (themed('special')) { duck(2200); haptic('bonus'); return; }
    [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => { bell(f, i * .09, .12, 1); osc(f / 2, { type: 'sawtooth', when: i * .09, dur: .25, vol: .025 }); });
    noise({ when: .6, dur: 1.2, vol: .07, type: 'highpass', f: 6000 });
    haptic('bonus');
  }),
  jackpot: safe(tier => {
    clearInterval(loopT);
    if (sample({ grand: 'jackpot-grand', major: 'jackpot-major', minor: 'jackpot-minor', mini: 'jackpot-mini' }[tier] || 'jackpot-major')) { duck(tier === 'grand' ? 8000 : 4500); haptic('bonus'); return; }
    if (themed('megaWin')) { setTimeout(() => themed('fireworks'), 700); duck(3500); haptic('bonus'); return; }
    [523, 659, 784, 1046, 784, 1046, 1318, 1568, 2093].forEach((f, i) => bell(f, i * .11, .14, 1.3));
    [131, 165, 196].forEach(f => osc(f, { type: 'sawtooth', dur: 1.6, vol: .035, attack: .05 }));
    haptic('bonus');
  }),
  // big-win fanfare under the coin shower
  fanfare: safe(level => {
    if (!gm()?.theme?.ownWins && sample(level >= 3 ? 'win-epic' : level >= 2 ? 'win-mega' : 'win-big')) { duck(level >= 3 ? 5600 : level >= 2 ? 4200 : 3000); haptic('big'); return; }
    if (gid) { duck(level >= 2 ? 3200 : 2000); themed(level >= 2 ? 'megaWin' : 'bigWin', level >= 2 ? 50 : 20); if (level >= 3) setTimeout(() => themed('fireworks'), 900); haptic('big'); return; }
    const base = level >= 3 ? 1.26 : level >= 2 ? 1.12 : 1;
    [[523, 0], [659, .12], [784, .24], [1046, .4], [784, .62], [1046, .74], [1318, .9]].forEach(([f, t]) => { osc(f * base, { type: 'square', when: t, dur: .22, vol: .045 }); bell(f * base, t, .08, .8); });
    [131, 196, 262].forEach(f => osc(f * base, { type: 'sawtooth', when: .4, dur: 1.8, vol: .03, attack: .1 }));
    haptic('big');
  })
};
// ---- r36.15: roulette, made to sound like a real wheel (all synthesized here, original) ----
// the ball is flicked onto the track, rolls with a hollow rumble that slows and darkens, hits the diamonds,
// rattles across the pocket frets and settles with a final clack; chips are clay chips landing on felt
let rollStop = null;
Object.assign(sfx, {
  rlLaunch: safe(() => {
    noise({ dur: .05, vol: .22, type: 'bandpass', f: 4200, q: 3 });                  // the flick
    noise({ when: .02, dur: .45, vol: .1, type: 'bandpass', f: 900, f2: 2600, q: .7 }); // the push of the wheel
    osc(140, { type: 'sine', dur: .35, vol: .12, slide: .7 });
  }),
  // a rolling ball for `sec` seconds: band noise whose pitch and loudness fall as it slows, with a slow wobble
  rlRoll: safe(sec => {
    rollStop?.(); const c = ac(), t = c.currentTime;
    const mk = (type, f0, f1, q, v0, v1) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q;
      fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + sec);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v0, t + .25); g.gain.exponentialRampToValueAtTime(v1, t + sec);
      lfo.frequency.setValueAtTime(11, t); lfo.frequency.linearRampToValueAtTime(3.5, t + sec); lg.gain.value = v0 * .45;
      lfo.connect(lg).connect(g.gain); s.connect(fl).connect(g).connect(bus); s.start(t); lfo.start(t); s.stop(t + sec + .3); lfo.stop(t + sec + .3);
      return () => { try { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(.0001, c.currentTime, .05); s.stop(c.currentTime + .3); lfo.stop(c.currentTime + .3); } catch {} };
    };
    const a = mk('bandpass', 3000, 1300, 2.2, .07, .03), b = mk('lowpass', 260, 140, .7, .09, .04);
    rollStop = () => { a(); b(); rollStop = null; };
  }),
  rlRollStop: () => { try { rollStop?.(); } catch {} },
  // the ball strikes a diamond or a pocket fret: a hard, bright tock (i = 0 loud … quieter after)
  rlHit: safe((v = 1) => {
    noise({ dur: .03, vol: .2 * v, type: 'bandpass', f: 3600 + Math.random() * 900, q: 7 });
    osc(1900 + Math.random() * 400, { type: 'triangle', dur: .04, vol: .05 * v });
    osc(420, { type: 'sine', dur: .06, vol: .05 * v, slide: .8 });
  }),
  // the last clatter in the pocket and the final clack
  rlSettle: safe(() => {
    [0, .07, .13, .18, .22, .25].forEach((w, i) => noise({ when: w, dur: .025, vol: .12 / (1 + i * .6), type: 'bandpass', f: 3000 - i * 150, q: 6 }));
    noise({ when: .3, dur: .05, vol: .12, type: 'bandpass', f: 1800, q: 2 }); osc(260, { type: 'sine', when: .3, dur: .12, vol: .08, slide: .7 });
  }),
  // a clay chip landing on the felt (two quick contacts and a soft body)
  chipPlace: safe(() => {
    noise({ dur: .022, vol: .16, type: 'bandpass', f: 3400, q: 2.5 });
    noise({ when: .028, dur: .018, vol: .08, type: 'bandpass', f: 2900, q: 2.5 });
    osc(1150, { type: 'sine', dur: .05, vol: .04, slide: .85 });
    haptic('light');
  }),
  // r37.19 the voice of each table (made here, original): its own card material, chips, scale and instrument, so roulette, blackjack,
  // baccarat, hold'em, poker and the wheel are told apart with the eyes closed. kind: deal flip chip close win lose knock fold pot tick land
  tb: safe((kind, o = {}) => {
    const V = TBL[gid] || TBL.blackjack, st = i => V.root * 2 ** (V.win[i % V.win.length] / 12 + Math.floor(i / V.win.length));
    const play = (f, w, v, d) => V.ins === 'pluck' ? (osc(f, { type: 'triangle', when: w, dur: d * .7, vol: v * 1.25, attack: .002 }), osc(f * 2.01, { when: w, dur: d * .3, vol: v * .5 }))
      : V.ins === 'vibe' ? (osc(f, { when: w, dur: d * 1.3, vol: v * 1.3, attack: .006 }), osc(f * 4, { when: w, dur: d * .4, vol: v * .3 }))
      : V.ins === 'brass' ? (osc(f, { type: 'sawtooth', when: w, dur: d * .8, vol: v * .32, attack: .03 }), osc(f, { type: 'triangle', when: w, dur: d, vol: v, attack: .012 })) : bell(f, w, v, d);
    if (kind === 'deal') { noise({ dur: V.card[2], vol: .127, type: 'bandpass', f: V.card[0], f2: V.card[1], q: .9 }); osc(V.card[3], { dur: .06, vol: .07, slide: .6 }); return; }
    if (kind === 'flip') { noise({ dur: .05, vol: .1, type: 'highpass', f: V.card[0] * 1.35 }); osc(V.card[3] * 2.7, { type: 'triangle', dur: .045, vol: .045 }); return; }
    if (kind === 'chip') { const [f, q] = V.chip; [0, .03].forEach((w, i) => noise({ when: w, dur: .022, vol: .15 / (1 + i), type: 'bandpass', f: f - i * 420, q })); osc(f * .36, { dur: .05, vol: .045, slide: .85 }); haptic('light'); return; }
    if (kind === 'pot') { for (let i = 0; i < 7; i++) noise({ when: i * .042, dur: .02, vol: .1 - i * .008, type: 'bandpass', f: V.chip[0] - 500 + (i % 3) * 330, q: 3 }); return; }
    if (kind === 'knock') { [0, .13].forEach(w => { osc(150, { when: w, dur: .07, vol: .2, slide: .6 }); noise({ when: w, dur: .03, vol: .07, type: 'lowpass', f: 700 }); }); return; }
    if (kind === 'fold') { noise({ dur: .2, vol: .08, type: 'bandpass', f: 2600, f2: 700, q: .7 }); return; }
    if (kind === 'close') { play(st(2), 0, .06, .35); play(st(0), .13, .06, .5); return; }
    if (kind === 'tick') { osc(1250, { type: 'square', dur: .012, vol: .022 }); noise({ dur: .012, vol: .05, type: 'bandpass', f: 3600, q: 4 }); return; }
    if (kind === 'land') { play(st(0), 0, .09, .7); play(st(3), .1, .08, .9); haptic('stop'); return; }
    if (kind === 'lose') { play(st(1) / 2, 0, .055, .3); play(st(0) / 2, .14, .055, .45); return; }
    if (kind === 'win') {   // o.x = what came back as a multiple of the stake: more notes, and a chord under them from 5× up
      const x = o.x || 2, big = x >= 5, n = x < 3 ? 4 : x < 5 ? 6 : x < 15 ? 9 : 13;
      for (let i = 0; i < n; i++) play(st(i), i * (big ? .075 : .085), big ? .1 : .085, big ? 1 : .7);
      if (big) { [0, 2, 3].forEach(i => osc(st(i) / 2, { type: 'triangle', when: .05, dur: 1.4, vol: .05, attack: .05 })); duck(1900); }
      haptic(big ? 'big' : 'win');
    }
  }),
  // all chips swept off the table
  chipSweep: safe(() => {
    noise({ dur: .32, vol: .1, type: 'bandpass', f: 1400, f2: 4200, q: .8 });
    [0, .05, .11, .16].forEach((w, i) => noise({ when: .08 + w, dur: .02, vol: .07, type: 'bandpass', f: 3200 + i * 120, q: 3 }));
    haptic('light');
  })
});
// ---- r36.17: Burning Hot Vegas fire (synthesized here, original): the Clover catches fire with a deep whoomp and a
// crackle, every cell it jumps to answers with a rising flare and a bright chime a step higher, and the burning reel
// lands with a warm boom and a sizzle
Object.assign(sfx, {
  fireIgnite: safe(() => {
    if (themed('fxIgnite')) { haptic('medium'); return; }   // r36.25: a game can give the burst its own sound (Shining Vegas: the crown shines)
    noise({ dur: .55, vol: .22, type: 'lowpass', f: 300, f2: 3200, q: .8 });              // the whoomp of the flame
    osc(90, { type: 'sine', dur: .5, vol: .2, slide: 1.8 });
    for (let i = 0; i < 9; i++) noise({ when: .08 + i * .045 + Math.random() * .03, dur: .015, vol: .06, type: 'bandpass', f: 2500 + Math.random() * 2500, q: 4 });   // crackle
    bell(1318.5, .25, .07, .7);
    haptic('medium');
  }),
  fireRing: safe((k = 1) => {
    if (themed('fxRing', k)) { haptic('light'); return; }
    noise({ dur: .3, vol: .14, type: 'bandpass', f: 700, f2: 3600, q: 1.2 });             // the flare swirling round
    const n = [659.25, 783.99, 987.77, 1174.66][Math.min(3, k)];
    bell(n, .16, .09, .55); bell(n * 2, .18, .035, .35);
    haptic('light');
  }),
  fireBoom: safe(() => {
    if (themed('fxBoom')) { haptic('heavy'); return; }
    osc(70, { type: 'sine', dur: .7, vol: .26, slide: .55 }); noise({ dur: .4, vol: .14, type: 'lowpass', f: 900, f2: 200, q: .7 });
    for (let i = 0; i < 14; i++) noise({ when: .1 + i * .06 + Math.random() * .04, dur: .014, vol: .045 * (1 - i / 16), type: 'bandpass', f: 3000 + Math.random() * 3000, q: 5 });   // sizzle
    [523.25, 659.25, 783.99].forEach((f, i) => bell(f, .05 + i * .05, .06, 1));
    haptic('heavy');
  })
});
/** what is playing behind the game (read by tests and diagnostics) */
/** the audio context itself, for tests only */
export const _audioCtx = () => ctx;
export const audioInfo = () => ({ game: gid, style: musicStyle(), lobby: mgr ? mgr.lobby : null, ambience: !!mgr?._amb, state: ctx ? ctx.state : null, music: !!mgr?.musicOn });
