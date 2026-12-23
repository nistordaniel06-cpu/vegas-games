// r36.99: another slot without going back to the list. Three rows: played recently, favourites, similar ones. The stake goes along
// when the next slot has it. Only opens while nothing is running (the caller checks), so a round can never be left half-way.
import { GAMES } from './data.js';
import * as st from './store.js';
import { modal, esc, goReplace } from './ui.js';
import { entry } from './registry.js';
import { similarity } from './reco.js';
const KEEP = 'vg-keepbet';
export function switchRows(g) {
  const list = GAMES.filter(x => x.enabled !== false && x.id !== g.id), by = id => list.find(x => x.id === id); let rec = []; try { rec = JSON.parse(localStorage.getItem('vg-recent') || '[]').map(by).filter(Boolean).slice(0, 8); } catch {}
  const fav = st.favs().map(by).filter(Boolean).slice(0, 12), like = list.map((x, i) => ({ x, i, s: similarity(g, x) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 10).map(q => q.x);
  return [['Played recently', rec], ['Favorites', fav], ['Similar slots', like]].filter(r => r[1].length);
}
export function openSwitcher(g, { demo, bet }) {
  const card = x => { const c = entry(x).coverImage; return `<button type="button" class="sw-g" data-sw="${x.id}" aria-label="Play ${esc(x.title)}">${c ? `<img src="/${c}" alt="" loading="lazy">` : '<span class="sw-n"></span>'}<b>${esc(x.title)}</b></button>`; };
  modal('Switch game', `${switchRows(g).map(([t, l]) => `<h3 class="sw-h">${t}</h3><div class="sw-row">${l.map(card).join('')}</div>`).join('')}<a class="btn btn-ghost btn-block" href="#/slots" data-close style="margin-top:12px">All slots</a>`, (b, close) => b.addEventListener('click', e => {
    const x = e.target.closest('[data-sw]'); if (!x) return; try { sessionStorage.setItem(KEEP, String(bet)); } catch {} close(); goReplace(`#/game/${x.dataset.sw}${demo ? '?demo' : ''}`); }), null, { vgp: true, cls: 'swbox' });
}
/** the stake brought along, once */
export function keptBet(ladder) { try { const v = Number(sessionStorage.getItem(KEEP)); sessionStorage.removeItem(KEEP); return ladder.includes(v) ? v : null; } catch { return null; } }
