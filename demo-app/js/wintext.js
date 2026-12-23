// r36.96: the big letters of the casino (Canva art in assets/ui/win): BIG WIN, MEGA WIN, EPIC WIN, FREE SPINS, YOU WON, JACKPOT and the
// gold digits. Every picture has its words as hidden text next to it, for screen readers and for the case where it does not load.
import { esc } from './ui.js';
const D = '/assets/ui/win/', W = { 1: .59, 2: .705, 3: .715, 4: .78, 5: .7, 6: .73, 7: .735, 8: .74, 9: .735, 0: .75, '€': .86, '.': .3, ',': .255, '+': .865 }, F = { '€': 'e', '.': 'd', ',': 'c', '+': 'p' };
export const ART = { 'BIG WIN': 'big', 'MEGA WIN': 'mega', 'EPIC WIN': 'epic', 'SUPER WIN': 'super', 'DIVINE WIN': 'divine', 'MAX WIN': 'max', 'COIN BONUS': 'coin', 'FREE SPINS': 'free', 'FREE SPINS WIN': 'free', 'YOU WON': 'you', JACKPOT: 'jack',
  'BELL BONUS': 'bell', 'CLOVER BONUS': 'clover', PENALTIES: 'penalty', 'DICE THROW': 'dice', 'FORTUNE WHEEL': 'wheel', 'HOLD & RESPIN': 'hold', 'BONUS WIN': 'bonus', MINI: 't-mini', MINOR: 't-minor', MAJOR: 't-major', GRAND: 't-grand' };
/** the picture behind each bonus (r36.97) */
export const BONUS_BG = { 'COIN BONUS': 'b-coin', 'BELL BONUS': 'b-bell', 'CLOVER BONUS': 'b-clover', PENALTIES: 'b-pen', 'DICE THROW': 'b-dice', 'FORTUNE WHEEL': 'b-wheel' };
export const winArt = n => n ? `${D}${n}.webp` : null;
const RATIO = { super: 640 / 525, max: 640 / 510, divine: 640 / 474, coin: 640 / 416, big: 640 / 531, mega: 640 / 469, epic: 640 / 608, free: 640 / 519, you: 640 / 523, jack: 640 / 251, bell: 640 / 417, clover: 640 / 422, penalty: 640 / 398, dice: 640 / 437, wheel: 640 / 418, hold: 640 / 394, bonus: 640 / 479, 't-mini': 433 / 149, 't-minor': 611 / 149, 't-major': 604 / 149, 't-grand': 603 / 150 };
/** a title as art: two halves fly in and meet, then a light runs over the letters */
export function lettering(words, cls = '') {
  const a = ART[words]; if (!a) return `<b class="wt-plain">${esc(words)}</b>`;
  const u = `${D}${a}.webp`; return `<span class="wt ${cls}" data-art="${a}" style="--wt:url(${u});--wr:${RATIO[a].toFixed(3)}"><span class="sr">${esc(words)}</span><img class="wt-a" src="${u}" alt="" draggable="false"><img class="wt-b" src="${u}" alt="" draggable="false"><i class="wt-s"></i><i class="wt-k" style="--kx:8%;--ky:12%"></i><i class="wt-k" style="--kx:90%;--ky:16%;--kd:.7s"></i><i class="wt-k" style="--kx:84%;--ky:80%;--kd:1.3s"></i></span>`;
}
/** writes an amount or a number with the gold digits; only the places that changed are touched, so counting up stays light */
export function gold(el, text) {
  text = String(text); if (el._gold === text) return; const old = el._gold || ''; el._gold = text;
  let t = el.querySelector(':scope>.sr'), g = el.querySelector(':scope>.gn');
  if (!g) { el.innerHTML = '<span class="sr"></span><span class="gn" aria-hidden="true"></span>'; [t, g] = el.children; }
  t.textContent = text; const c = [...text], o = old.length === text.length ? [...old] : [];
  while (g.children.length > c.length) g.lastChild.remove();
  let w = 0; c.forEach((x, i) => { w += (W[x] ?? .5) - .03; let s = g.children[i]; if (!s) g.append(s = document.createElement('i')); if (o[i] === x) return;
    if (W[x]) { s.textContent = ''; s.style.cssText = `width:${W[x]}em;background-image:url(${D}n-${F[x] || x}.webp)`; s.className = x === ',' ? 'gc' : ''; } else { s.style.cssText = ''; s.className = 'gx'; s.textContent = x; } });
  g.style.setProperty('--gw', w.toFixed(2));
}
const seen = new Map();   // the pictures stay in memory, decoded, so a digit never blinks while the amount counts up
/** fetches the pictures while the reels still turn */
export function preload(...names) { for (const n of names.flat()) if (!seen.has(n)) { const im = new Image(); im.src = `${D}${n}.webp`; im.decode?.().catch(() => seen.delete(n)); seen.set(n, im); } }
export const DIGITS = [...'0123456789', 'e', 'd', 'c'].map(x => 'n-' + x);
