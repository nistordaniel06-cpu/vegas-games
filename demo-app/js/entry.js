// r36.99: the picture of the slot while it opens. It lies over the game and lets every tap through, so it never holds the game back;
// it goes as soon as the pictures of the game are there (at the latest a moment after the game is ready) and is not shown at all
// when the game opens at once. The bar counts what has really arrived.
import { entry } from './registry.js';
import { esc } from './ui.js';
let open = null;
const TIP = [['vegas-twin-tables', 'A star on one table is also on the other.'], ['vegas-ring-of', 'Win, and the ring turns and pays again.'], ['vegas-sugar-trail', 'The Caramel leaves wilds where it walked.'], ['vegas-honey-hive', 'Every Honey in a group doubles it.'], ['vegas-four-corners', 'Equal symbols in the corners pay extra.'], ['vegas-blue-diamonds', 'Every Diamond on the screen multiplies the win.'], ['vegas-pharaoh-gate', 'Two Gates stay and the rest spin again.'], ['vegas-amazon-drum', 'Only the best symbols stay in the free spins.'], ['vegas-giant-harvest', 'A giant fruit counts as four.'], ['vegas-dice-sum', 'The middle row is added: very low or very high pays.'], ['vegas-twin-crowns', 'Two Crowns in a row fill the places between them.'], ['vegas-kings-row', 'A winning King fills his whole row.'], ['vegas-two-way', 'Lines pay from both sides.'], ['vegas-lucky-hold', 'Winning symbols lock and the rest spin again.'], ['vegas-alley-cats', 'In the free spins every Cat House stays.'], ['vegas-gem-quake', 'Win twice in the same place for a multiplier.'], ['vegas-crown-deal', 'Buy a spin with 1, 2 or 3 Crown reels.'], ['vegas-hot-six', 'Six in a row pay most.'], ['vegas-cash-ringer', 'A Call Bell on reel 5 pays every Coin.'], ['vegas-streak', 'Win, spin again free, and the multiplier grows.'], ['vegas-bonanza', 'Orbs add up and multiply the whole spin.'], ['vegas-olimp-gates', 'In the free spins the total multiplier keeps growing.'], ['vegas-pirate-choice', '3 Maps: you choose your free spins.'], ['vegas-dragon-coins', '5 Coins lock and the rest turns 3 more times.'], ['golden-bells', '5 Bells start the Bell bonus.'], ['golden-clover', '5 Clovers start the Clover bonus.'], ['vegas-joker', 'Two Joker reels stay and the third turns again.'], ['chilli', 'Every Chilli reel doubles the line.']];
const tipOf = g => TIP.find(([k]) => g.id.includes(k))?.[1] || (g.feats?.includes('Hold & Respin') ? 'Collect the bonus symbols: they lock with their prizes.' : g.feats?.includes('Free spins') ? '3 scatters start the free spins.' : g.feats?.includes('Expanding wild') ? 'A wild that wins fills its whole reel.' : 'After a win you can gamble it on the colour of a card.');
/** returns { ready(root) } to call when the game is on the screen */
export function entryScreen(g) {
  open?.end(); const r = entry(g), t0 = performance.now(), o = document.createElement('div'); let done = false, shown = false, p = .12;
  o.className = 'gentry'; o.setAttribute('aria-hidden', 'true');
  o.innerHTML = `<div class="ge-in">${r.coverImage ? `<img src="/${r.coverImage}" alt="">` : ''}<b>${esc(g.title)}</b><i class="ge-bar"><em></em></i><small>${esc(tipOf(g))}</small></div>`;
  const bar = () => { o.querySelector('em').style.transform = `scaleX(${p})`; }, show = setTimeout(() => { if (!done) { shown = true; document.body.append(o); bar(); } }, 140);
  const end = () => { if (done) return; done = true; clearTimeout(show); clearTimeout(cap); open = null; p = 1; if (shown) { bar(); o.classList.add('out'); setTimeout(() => o.remove(), 260); } }, cap = setTimeout(end, 12000);
  return open = { end, ready(root) {
    if (done) return; p = .5; if (shown) bar(); const im = [...new Set([...root.querySelectorAll('.sym img')].map(i => i.src)), ...(r.background ? [r.background] : []), ...(r.frame ? [r.frame.img] : [])]; let n = 0; if (!im.length) return end();
    const one = () => { n++; p = .5 + .5 * n / im.length; if (shown) bar(); if (n >= im.length) end(); }; for (const s of im) { const i = new Image(); i.onload = i.onerror = one; i.src = s; } setTimeout(end, 900);
  } };
}
export const closeEntry = () => open?.end();
