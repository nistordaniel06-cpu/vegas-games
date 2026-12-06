// Small Web Audio effects; no audio files.
import { settings } from './store.js';
let ctx = null;
const ac = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());
function tone(freq, dur = .08, type = 'square', vol = .05, when = 0) {
  if (!settings().sound) return;
  try {
    const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
  } catch {}
}
export const sfx = {
  click: () => tone(660, .04, 'triangle', .04),
  spin: () => { for (let i = 0; i < 6; i++) tone(220 + i * 30, .05, 'sawtooth', .02, i * .05); },
  stop: () => tone(140, .07, 'square', .05),
  win: big => { const n = big ? [523, 659, 784, 1046, 1318] : [523, 659, 784]; n.forEach((f, i) => tone(f, .14, 'triangle', .06, i * .09)); },
  lose: () => tone(180, .25, 'sawtooth', .04),
  coin: () => tone(1318, .06, 'square', .03),
  wheel: () => tone(900, .03, 'square', .03),
  jackpot: () => [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, .18, 'triangle', .07, i * .12))
};
