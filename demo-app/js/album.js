// r36.99 My best wins: the player's own 20 best rounds by win ÷ stake. Replay shows the stored screens again and pays nothing.
import * as st from './store.js';
import { GAMES } from './data.js';
import { entry } from './registry.js';
import { esc, when, toast } from './ui.js';
import { bigWinTier } from './bigwin.js';
import { others } from './search.js';
const tb = r => { const o = others().find(x => x.id === r.game && x.kind !== 'live') || others().find(x => x.id === r.game); return { title: o?.name || r.game, img: o?.img }; };   // r37.20 a win at a table or an instant game
export async function albumPage(view, { backHead, replayModal }) {
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('My best wins')}<div data-alb><div class="card"><p class="muted">Loading…</p></div></div></div>`; const box = view.querySelector('[data-alb]');
  let rows, J, by = 'x'; try { J = await st.api('album'); rows = J.rows; } catch (e) { box.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; return; } if (!box.isConnected) return;
  const paint = () => { rows = by === 'x' ? J.rows : J.big || J.rows; box.innerHTML = rows.length ? `<div class="seg3 alb-s" role="radiogroup" aria-label="Order">${[['x', 'Times the stake'], ['w', 'Amount']].map(([v, l]) => `<button type="button" role="radio" data-by="${v}" aria-checked="${v === by}">${l}</button>`).join('')}</div><p class="muted alb-i">Your 20 best rounds, slots, tables and instant games. Only you can see them.</p><ol class="alb">${rows.map((r, i) => { const g = !r.tb && GAMES.find(x => x.id === r.game), T = r.tb ? tb(r) : null, c = T ? T.img?.replace(/^\//, '') : g && entry(g).coverImage; return `<li class="${i < 3 ? 'a3' : ''}"><span class="alb-n">${i + 1}</span>${c ? `<img src="/${c}" alt="" loading="lazy" width="66" height="88">` : ''}<div><b>${esc(T ? T.title : r.title)}</b><small>${when(r.at)} · stake ${st.fmt(r.stake)}</small><span class="alb-w"><strong class="goldtext">${st.fmt(r.win)}</strong><em>${r.x >= 100 ? Math.round(r.x).toLocaleString('en-US') : r.x.toFixed(1)}×</em></span></div><div class="alb-b">${r.tb ? '' : `<button class="btn btn-gold btn-sm" data-rp="${r.id}">▶ Replay</button>`}<button class="btn btn-ghost btn-sm" data-sh="${i}">Share</button></div></li>`; }).join('')}</ol>`
    : '<div class="card empty" style="text-align:center"><img src="/img/news/trophy.webp" alt="" width="84" height="84"><p>Your best wins will be kept here. Play a Real round to start your album.</p><a class="btn btn-red" href="#/slots">Choose a slot</a></div>'; };
  paint();
  box.onclick = async e => {
    const o = e.target.closest('[data-by]'); if (o) { by = o.dataset.by; return paint(); }
    const rp = e.target.closest('[data-rp]'), sh = e.target.closest('[data-sh]'), b = rp || sh; if (!b) return; b.disabled = true;
    try { if (rp) { const j = await st.api('albumRound', { id: +rp.dataset.rp }); await replayModal(j.event, { replay: true }); }
      else { const r = rows[+sh.dataset.sh], g = !r.tb && GAMES.find(x => x.id === r.game); await (await import('./game.js')).shareWin(g || { id: r.game, title: r.tb ? tb(r).title : r.title }, g ? entry(g) : {}, r.win, bigWinTier(r.win, r.stake).name || 'YOU WON'); } } catch (err) { toast(err.message, 'red'); } finally { b.disabled = false; }
  };
}
