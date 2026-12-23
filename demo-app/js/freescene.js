// r36.95: the picture of the free spins. A full-screen scene with the bonus symbol, the number of spins and START; the same
// picture stays behind the reels during the free spins; a short card with their total closes them. Display only: the
// server has already decided the round.
import { esc } from './ui.js';
import { lettering } from './wintext.js';
const NOTE = {
  'vegas-frost-vault': 'THE MULTIPLIER GROWS', 'vegas-magma-grove': 'WILD REELS STAY', 'vegas-velvet-orbit': 'ONE SYMBOL FILLS ITS REELS', 'vegas-rose-bazaar': 'ROSEBUDS RAISE THE MULTIPLIER', 'vegas-comet-atlas': 'COMETS WALK OVER THE REELS',
  'vegas-raven-prism': 'HIGHER MULTIPLIERS', 'vegas-clover-forge': 'GOLD NAILS FORGE SYMBOLS', 'vegas-oath-of-steel': 'RUBY SHIELDS STAY', 'vegas-dune-clock': 'EMPTY SPINS TURN BACK', 'vegas-ember-codex': 'GIANT SYMBOLS',
  'vegas-solar-roar': 'LIONS WITH x2, x3 OR x5', 'vegas-royal-gambit': 'PAWNS BECOME KINGS', 'vegas-sapphire-noon': 'TWIN REELS', 'vegas-lunar-pearl': 'THE TIDE MULTIPLIER RISES', 'vegas-horseshoe-30': 'ALL WINS x3',
  'vegas-desert-queen-20': 'ONE SYMBOL FILLS ITS REELS', 'vegas-star-signs-20': 'ALL WINS x2'
};
const bits = n => Array.from({ length: n }, (_, i) => `<i style="--x:${(i * 61 + 7) % 100}%;--d:${(i * .37 % 3).toFixed(2)}s;--s:${3 + i * 5 % 6}px"></i>`).join('');
/** the opening scene: { id, img, sym, cells, spins, by } */
export function sceneIntro({ id, img, sym, cells, spins, by, still }) {
  const o = document.createElement('div'); o.className = 'fscene' + (img ? '' : ' own'); if (img) o.style.setProperty('--fsc', `url(${img})`);
  const n = Math.max(1, Math.min(5, cells)), mid = (n - 1) / 2;
  o.innerHTML = `<div class="fsc-bits" aria-hidden="true">${still ? '' : bits(22)}</div><div class="sg-card fsc-card">
    <div class="fsc-syms" style="--n:${n}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="${sym}" alt="" style="--r:${(i - mid) * 11}deg;--y:${Math.abs(i - mid) * Math.abs(i - mid) * 5}px;--i:${i}">`).join('')}</div>
    <b><span class="fsc-n">${spins}</span> <span class="fsc-t">${lettering('FREE SPINS')}</span></b>${NOTE[id] ? `<small class="fsc-note">${esc(NOTE[id])}</small>` : ''}
    ${by ? `<div class="fsc-by">${Object.entries(by).map(([c, v]) => `<span class="${+c === Math.min(5, cells) ? 'on' : ''}"><img src="${sym}" alt="">×${c}<em>${v}</em></span>`).join('')}</div>` : ''}</div>`;
  return o;
}
/** the closing card with the total of the free spins */
export function sceneEnd({ img, spins, amount }) {
  const o = document.createElement('div'); o.className = 'fscene end' + (img ? '' : ' own'); if (img) o.style.setProperty('--fsc', `url(${img})`);
  o.innerHTML = `<div class="sg-card fsc-card" role="status"><small class="fsc-note">${spins} FREE SPINS</small><b><span class="fsc-t">${lettering('YOU WON')}</span> <span class="fsc-n money">${esc(amount)}</span></b></div>`; return o;
}
