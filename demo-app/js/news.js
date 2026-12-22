// r36.86: What's new. A framed card (Canva art) appears once after every update; the same list is in Menu → What's new.
// To announce an update, add an entry at the top. id only has to be new and sort after the previous one.
import { esc } from './ui.js';
import { termsPending } from './legal.js';
const K = 'vg-news';
export const NEWS = [
  { id: '2026-12-22', date: '22 December 2026', title: 'Bells, full screen and more', cta: ['Play Vegas Golden Bells 40', '#/game/vegas-golden-bells-40'], items: [
    ['/assets/slots/vegas-golden-bells-40/symbols/goldbell.webp', 'New slot: Vegas Golden Bells 40', '5 Bells start the bonus. Every new Bell locks and gives 3 more spins.'],
    ['/img/news/full.svg', 'Full screen', 'Tap the corners button under a slot. Back returns to the normal view.'],
    ['/img/news/back.svg', 'Right where you left off', 'Back takes you to the same place, and games open as you left them.'],
    ['/img/news/fast.svg', 'Faster spins', 'No more long waits for the reels.']
  ] }
];
const seen = () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } }, mark = () => { try { localStorage.setItem(K, NEWS[0].id); } catch {} };
export const newsUnread = () => NEWS[0].id > seen() ? 1 : 0;
const rows = n => n.items.map(([img, h, p]) => `<li><img src="${img}" alt="" width="44" height="44" draggable="false"><span><b>${esc(h)}</b><small>${esc(p)}</small></span></li>`).join('');
export const newsCard = () => `<a href="#/news"><img class="mic" src="/img/news/bell.webp" alt="" width="34" height="34" draggable="false">What's new${newsUnread() ? '<span class="nw-new">NEW</span>' : ''}<span class="chev"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></span></a>`;
// a brand-new visitor has just read the Terms and gets the welcome gift: the news waits in the menu for them
addEventListener('vg:terms', e => { if (e.detail.first) mark(); dispatchEvent(new HashChangeEvent('hashchange')); });

let open = false;
/** shows the card when there is an unread update; true = it is (or is about to be) on screen */
export function maybeNews(done) {
  if (open) return true;
  if (!newsUnread() || termsPending() || document.querySelector('.modal,.game,.rg-ov') || /^#\/(news|auth|page)/.test(location.hash)) return false;
  open = true; const n = NEWS[0], o = document.createElement('div');
  o.className = 'newsov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', "What's new");
  o.innerHTML = `<div class="newsc"><button class="nw-x" data-x aria-label="Close">×</button><div class="nw-in"><small>${esc(n.date)}</small><h2>What's new</h2><ul>${rows(n)}</ul>
    <div class="nw-b">${n.cta ? `<a class="btn btn-red btn-block" href="${n.cta[1]}" data-go>${esc(n.cta[0])}</a>` : ''}<button class="btn btn-ghost btn-block" data-x>Got it</button></div></div></div>`;
  const close = go => { mark(); open = false; o.remove(); removeEventListener('keydown', key); if (!go) done?.(); document.querySelectorAll('.nw-new').forEach(x => x.remove()); }, key = e => { if (e.key === 'Escape') close(); };
  o.onclick = e => { if (e.target === o || e.target.closest('[data-x]')) close(); else if (e.target.closest('[data-go]')) close(true); };
  addEventListener('keydown', key);
  const im = new Image(); im.onload = im.onerror = () => { if (document.querySelector('.game')) { open = false; return; } document.body.append(o); o.querySelector('[data-x]').focus({ preventScroll: true }); }; im.src = '/img/news/card.webp';
  return true;
}
export function newsPage(view) {
  mark();
  view.innerHTML = `<div class="narrow"><div class="backhead"><a href="#/menu" aria-label="Back" class="bkimg"><img src="/img/header/inapoi.webp" alt="" draggable="false"></a><h1>What's new</h1></div>${NEWS.map(n => `<div class="newsc page"><div class="nw-in"><small>${esc(n.date)}</small><h2>${esc(n.title)}</h2><ul>${rows(n)}</ul>${n.cta ? `<div class="nw-b"><a class="btn btn-red btn-block" href="${n.cta[1]}">${esc(n.cta[0])}</a></div>` : ''}</div></div>`).join('')}</div>`;
}
