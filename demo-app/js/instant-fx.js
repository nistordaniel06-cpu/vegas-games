// r37.16 What the 13 instant games share for the eye: the win show, the rolling 3D dice and the look (css/instant-look.css).
// It only shows results the server already decided and paid.
import { eur, reduced } from './tables/shell.js';
import { lang } from './i18n.js';

export function lookCss() {
  // always the last style sheet, after the ones each game brings (they are the plain layout, this one is the paint)
  let l = document.getElementById('iglook'); const S = document.querySelectorAll('link[rel=stylesheet],style'); if (l && S[S.length - 1] === l) return;
  l ||= Object.assign(document.createElement('link'), { id: 'iglook', rel: 'stylesheet', href: '/css/instant-look.css' }); document.head.append(l);
  return new Promise(r => { l.onload = l.onerror = r; });
}
let cur = null;
/** a shower of coins and the amount counting up, only when more comes back than was bet; bigger from 10, 25 and 100 times the stake. Never takes taps, gone in 1–3 s */
export function winFx(root, cents, stake) {
  const box = document.querySelector('[data-ig]'); if (!box || !(cents > stake)) return; cur?.remove();   // money back that is not more than the bet is not a win to celebrate
  const m = cents / Math.max(1, stake), big = m >= 100 ? 'epic' : m >= 25 ? 'mega' : m >= 10 ? 'big' : '', el = document.createElement('div'); el.className = 'igw' + (big ? ' ' + big : ''); el.setAttribute('aria-hidden', 'true'); cur = el;
  const n = reduced() ? 0 : big ? 34 : m >= 2 ? 18 : 9;
  el.innerHTML = `<div class="igw-in">${big ? `<img src="/assets/ui/win/${big}.webp" alt="">` : `<small>${lang() === 'ro' ? 'CÂȘTIG' : 'WIN'}</small>`}<b class="num">${eur(0)}</b></div>${Array.from({ length: n }, (_, i) => `<i style="--x:${Math.round(Math.random() * 260 - 130)}px;--y:${Math.round(-90 - Math.random() * 170)}px;--d:${Math.round(Math.random() * 260)}ms;--s:${(.6 + Math.random() * .8).toFixed(2)};--r:${Math.round(Math.random() * 900 - 450)}deg"></i>`).join('')}`;
  box.append(el);
  const b = el.querySelector('b'), T = reduced() ? 1 : big ? 1100 : 450, t0 = performance.now(), step = () => { const k = Math.min(1, (performance.now() - t0) / T); b.textContent = eur(Math.round(cents * (1 - (1 - k) ** 3))); if (k < 1 && el.isConnected) requestAnimationFrame(step); }; step();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, big ? 2700 : 1250);
}

// ---- 3D dice: a real cube of six faces; the shown face is the server's number ----
const PIP = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const TURN = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };   // how to turn the cube so that a face looks at the player
const face = n => `<i class="cf cf${n}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<s${PIP[n].includes(i) ? ' class="o"' : ''}></s>`).join('')}</i>`;
const pos = (n, a = 0, b = 0) => `--rx:${TURN[n][0] + a * 360}deg;--ry:${TURN[n][1] + b * 360}deg`;
export const die3 = n => `<span class="cube" role="img" aria-label="${n}" data-v="${n}"><span class="cb" style="${pos(n)}">${[1, 2, 3, 4, 5, 6].map(face).join('')}</span></span>`;
export function roll3(box, nums) {
  box.querySelectorAll('.cube').forEach((c, i) => {
    const b = c.firstElementChild, k = (c._k = (c._k || 0) + 2 + (i % 2)); c.style.setProperty('--dl', i * 70 + 'ms'); c.dataset.v = nums[i]; c.setAttribute('aria-label', nums[i]);
    c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); b.style.cssText = pos(nums[i], k, k + 1);
  });
}
