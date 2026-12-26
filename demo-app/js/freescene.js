// r36.95: the picture of the free spins. A full-screen scene with the bonus symbol, the number of spins and START; the same
// picture stays behind the reels during the free spins; a short card with their total closes them. Display only: the
// server has already decided the round.
import { esc } from './ui.js';
import { lettering } from './wintext.js';
const NOTE = { 'vegas-jungle-slice': 'A SLICE ON EVERY SPIN', 'vegas-chilli-rush': 'MORE CHILLIES', 'vegas-plume-of-dawn': 'FEATHERS IMPROVE THE REELS', 'vegas-cobalt-crater': 'THE ROWS STAY OPEN', 'vegas-amethyst-court': 'A TIARA ON EVERY SPIN', 'vegas-harbour-catch': 'THE FISHERMAN COLLECTS', 'vegas-temple-fall': 'THE MULTIPLIER NEVER DROPS', 'vegas-wild-safari': 'EVERY PHOTO MAKES AN ANIMAL WILD', 'vegas-rolling-ways': 'TALLER REELS, MORE WAYS', 'vegas-gold-train': 'A TRAIN ON EVERY SPIN', 'vegas-night-howl': 'TWO WOLF REELS ON EVERY SPIN', 'vegas-mask-thief-20': 'A THIEF ON EVERY SPIN', 'vegas-tower-climb-20': 'EVERY KEY LIFTS YOU ONE FLOOR', 'vegas-sugar-trail': 'TWO CARAMELS WALK', 'vegas-honey-hive': 'MORE HONEY', 'vegas-pharaoh-gate-20': 'PHARAOHS FILL THE REELS', 'vegas-amazon-drum-20': 'ONLY THE BEST SYMBOLS', 'vegas-two-way-stars-20': 'ONE REEL IS ALL STARS', 'vegas-alley-cats-20': 'CAT HOUSES STAY', 'vegas-gem-quake': 'THE MARKS STAY',
  'vegas-frost-vault': 'THE MULTIPLIER GROWS', 'vegas-magma-grove': 'WILD REELS STAY', 'vegas-velvet-orbit': 'ONE SYMBOL FILLS ITS REELS', 'vegas-rose-bazaar': 'ROSEBUDS RAISE THE MULTIPLIER', 'vegas-comet-atlas': 'COMETS WALK OVER THE REELS',
  'vegas-raven-prism': 'HIGHER MULTIPLIERS', 'vegas-clover-forge': 'GOLD NAILS FORGE SYMBOLS', 'vegas-oath-of-steel': 'RUBY SHIELDS STAY', 'vegas-dune-clock': 'EMPTY SPINS TURN BACK', 'vegas-ember-codex': 'GIANT SYMBOLS',
  'vegas-solar-roar': 'LIONS WITH x2, x3 OR x5', 'vegas-royal-gambit': 'PAWNS BECOME KINGS', 'vegas-sapphire-noon': 'TWIN REELS', 'vegas-lunar-pearl': 'THE TIDE MULTIPLIER RISES', 'vegas-horseshoe-30': 'ALL WINS x3',
  'vegas-desert-queen-20': 'ONE SYMBOL FILLS ITS REELS', 'vegas-star-signs-20': 'ALL WINS x2', 'vegas-bonanza': 'ORBS UP TO x2,500', 'vegas-olimp-gates': 'THE TOTAL MULTIPLIER GROWS', 'vegas-last-midnight': 'THE TOTAL MULTIPLIER GROWS', 'vegas-hot-chilli-30': 'CHILLI REELS x2 · x4 · x8'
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
const coins = n => `<div class="fsc-coins" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<img src="/img/ui/coin.webp" alt="" style="left:${(i * 37 + 5) % 94}%;width:${22 + i * 7 % 24}px;animation-delay:${(i * .13 % 1.7).toFixed(2)}s;animation-duration:${(1.5 + i * .17 % 1).toFixed(2)}s">`).join('')}</div>`;
const shell = (cls, img) => { const o = document.createElement('div'); o.className = `fscene ${cls}${img ? '' : ' own'}`; if (img) o.style.setProperty('--fsc', `url(${img})`); return o; };
/** r36.97: the start of the other bonuses (Bells, Clovers, penalties, dice, wheel) */
export function sceneBonus({ title, img, sym, cells, note, still }) {
  const o = shell('bonus', img), n = Math.max(1, Math.min(5, cells)), mid = (n - 1) / 2; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', title);
  o.innerHTML = `<div class="fsc-bits" aria-hidden="true">${still ? '' : bits(22)}</div><div class="sg-card fsc-card"><div class="fsc-syms" style="--n:${n}" aria-hidden="true">${sym ? Array.from({ length: n }, (_, i) => `<img src="${sym}" alt="" style="--r:${(i - mid) * 11}deg;--y:${Math.abs(i - mid) ** 2 * 5}px;--i:${i}">`).join('') : ''}</div>
    <b><span class="fsc-t">${lettering(title)}</span></b>${note.split('\n').filter(Boolean).map((x, i, a) => `<small class="fsc-note${a.length > 1 && !i ? ' big' : ''}">${esc(x)}</small>`).join('')}</div>`; return o;
}
/** its end: BONUS WIN and the total, with what made it (a full board, jackpots) */
export function sceneTotal({ img, top, foot, still }) {
  const o = shell('end total', img); o.innerHTML = `${still ? '' : coins(24)}<div class="sg-card fsc-card" role="status">${top ? `<small class="fsc-note">${esc(top)}</small>` : ''}<b><span class="fsc-t">${lettering('BONUS WIN')}</span> <span class="fsc-n money"></span></b>${foot ? `<small class="fsc-note">${esc(foot)}</small>` : ''}</div>`; return o;
}
/** a jackpot: one picture per level, the amount and Collect */
export function sceneJackpot({ tier, img, pool, still }) {
  const T = tier.toUpperCase(), o = shell('jackpot jp-' + tier, img); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', `${T} JACKPOT`);
  o.innerHTML = `${still ? '' : coins({ mini: 14, minor: 20, major: 28, grand: 40 }[tier] || 16)}<div class="fsc-bits" aria-hidden="true">${still ? '' : bits(20)}</div><div class="sg-card fsc-card"><b><span class="fsc-tier">${lettering(T)}</span> <span class="fsc-t">${lettering('JACKPOT')}</span> <span class="fsc-n money"></span></b><small class="fsc-note">${esc(pool)} · added to your balance</small><button type="button" class="btn btn-gold fsc-collect" data-close>Collect</button></div>`; return o;
}
/** r36.98 Vegas Pirate Choice 20: three cards, the player picks one; resolves with its number */
export function sceneChoice({ img, sym, count, options, still }) {
  const o = shell('choice', img), NAME = ['MANY SPINS', 'IN BETWEEN', 'BIG SWINGS']; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Choose your free spins');
  o.innerHTML = `<div class="fsc-bits" aria-hidden="true">${still ? '' : bits(22)}</div><div class="sg-card fsc-card"><div class="fsc-syms" style="--n:${count}" aria-hidden="true">${Array.from({ length: count }, (_, i) => `<img src="${sym}" alt="" style="--r:${(i - (count - 1) / 2) * 11}deg;--y:0px;--i:${i}">`).join('')}</div>
    <b><span class="fsc-t">${lettering('FREE SPINS')}</span></b><small class="fsc-note">CHOOSE ONE</small>
    <div class="fch">${options.map((x, i) => `<button type="button" class="fchb c${i}" data-choose="${i}" aria-label="${x.spins} free spins${x.mult > 1 ? `, all wins times ${x.mult}` : ''}"><small>${NAME[i]}</small><b>${x.spins}</b><em>SPINS</em><strong>${x.mult > 1 ? `ALL WINS ×${x.mult}` : 'NORMAL WINS'}</strong></button>`).join('')}</div><small class="fch-n">All three pay the same on average.</small></div>`;
  return o;
}
