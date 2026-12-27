// Vegas Games demo: hash router and every page except the slot view (game.js).
// r36.48: no pinch or double-tap zoom (owner's choice). Android follows the viewport tag; iOS Safari ignores
// user-scalable=no, so its pinch gesture is stopped here and double-tap zoom by touch-action in the CSS.
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });

const QICON = { all: 'slots', classic: 'fruits', crown: 'crown', clover: 'clover', diamond: 'diamond' };
import { BUILD } from './build.js';
import './diag.js';
import './fxdiag.js';
import './errors.js';
import * as MT from './maint.js';
import * as LK from './applock.js';
import { CATEGORIES, QUICK, STUDIOS, TOP10, JACKPOTS, TIERS, GAMES, CASHBACK, CASHBACK_CAP, BANNER_ART } from './data.js';
import * as st from './store.js';
import { roundsBox } from './rounds.js';
import { maybeWelcome } from './welcome.js';
import { recommend, plays } from './reco.js';
import { COLLECTIONS, VOLS, FEATS, LINES, SORTS, SLOTCATS, CAT_ALIAS, volLabel, collection, applyFilters, loadFilters, saveFilters, catList, topOrder } from './collections.js';
import { badgesHtml, onVisit } from './badges.js';
import { levelCardHtml, wireLevelCard, frameFor, canClaim, dailyAmount } from './levels.js';
import { gameOfDay } from './dailytour.js';
import { applyLite, setLite, liteSeg } from './lite.js';
import { entryScreen, closeEntry } from './entry.js';
import { applyUiSize, setUiSize, sizeSeg } from './uisize.js';
import { applyContrast, a11yCardHtml, wireA11yCard } from './a11y.js';
import { sfx } from './sound.js';
import { I } from './icons.js';
import { tt as ttT } from './tables/tt.js';
import { findOthers, findSlots } from './search.js';
import { instantCards, instantOn, INSTANT } from './instant-cards.js';
import { btnCss, pageCss, pageTitle, $, $$, esc, art, go, goReplace, rememberLobby, toast, modal, confirmBox, tile, confetti, timeLeft, when, cover } from './ui.js';
// the slot engine (game.js and the v2 rules) loads only when a game or a round replay is opened
let gameMod = null;
let duelOff = null;   // r37.20 the duel's strip over the slot
const closeGame = () => { duelOff?.(); duelOff = null; closeEntry(); gameMod?.closeGame(); };
// the table screens are only needed once a table is opened, so they are not part of the lobby's first download
let tableMod = null;
const openTable = (id, q) => import('./tables/shell.js').then(m => { tableMod = m; return m.openTable(id, q); });
const closeTable = () => tableMod?.closeTable();
const openGame = (id, o) => { const g = GAMES.find(x => x.id === id && x.enabled !== false), scr = g && entryScreen(g); return import('./game.js').then(m => { gameMod = m; if (location.hash.split('?')[0] !== '#/game/' + id) return scr?.end(); m.openGame(id, o); duelOff?.(); duelOff = null; if (st.me() && localStorage.getItem('vg-duel')) import('./duel.js').then(d => { if (location.hash.split('?')[0] === '#/game/' + id) duelOff = d.duelBar(id); }).catch(() => {}); const r = document.querySelector('.game'); r ? scr?.ready(r) : scr?.end(); }).catch(e => { scr?.end(); throw e; }); };
import { loadManifest, entry } from './registry.js';
import { maybeNews as newsPopup, newsPage, newsUnread, newsCard } from './news.js';
import { termsPending, TERMS_HTML } from './legal.js';
import { startRg, resetReminder, timeLimit, setTimeLimit, playedMin } from './rg.js';
import { initPWA, appCard, wireAppCard, relinkPush, enablePush, pushState } from './pwa.js';
import { t, LANGS, dateTime, moneyCents, toCents, lang } from './i18n.js';
// no double-tap zoom on iOS Safari (it ignores user-scalable=no)
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
// hero banner photos (art keys from PROMOS)
const PROMO_BG = { seven: '/img/promo/seven.webp', clover: '/img/promo/clover.webp', bell: '/img/promo/bell.webp', ...Object.fromEntries(Object.entries(BANNER_ART).map(([k, v]) => ['bnr-' + k, v])) };

const view = $('#view');
const byId = id => GAMES.find(g => g.id === id);
const games = () => st.visibleGames();
const AV = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
const initials = a => esc((a.display || a.username).slice(0, 2).toUpperCase());
// Portraits keep the existing avatar ids 0–7 (same order as the old colours); `portrait` marks that the player chose one.
const AVP = ['emerald', 'silver', 'ruby', 'fedora', 'sapphire', 'velvet', 'rose', 'teal', 'fox', 'cat', 'lion', 'owl', 'panda', 'tiger', 'rabbit', 'wolf'];   // r36.34: + 8 Canva portraits
const hasPic = a => a && a.portrait && AVP[a.avatar] != null;
const avatar = a => a ? (hasPic(a) ? `<span class="avatar pic" aria-hidden="true"><img src="/img/avatars/${AVP[a.avatar]}.webp" alt="" draggable="false"></span>` : `<span class="avatar" style="background:${AV[a.avatar % AV.length]}" aria-hidden="true">${initials(a)}</span>`) : `<span class="avatar" aria-hidden="true">${I.user}</span>`;
// header version: the same circle with the gold frame on top
// avatar frame by VIP tier (Canva-generated art)
const CAT_IC = { all: 'seven', classic: 'cherry', ways: 'diamond', grid: 'lollipop', bonus: 'gift', high: 'flame' };
const TFRAME = { amateur: 'frame-bronze', pro: 'frame-silver', champion: 'frame-gold', master: 'frame-ruby', invincible: 'frame-crown' };
const avatarFramed = a => `<span class="avframe${a?.frame ? ' shopfr' : ''}">${avatar(a)}<img class="ring" src="${a?.frame ? `/assets/shop/frame-${esc(a.frame)}.webp` : '/img/header/rama-profil.webp'}" alt="" draggable="false"></span>`;   // r36.51 a frame from the VG Coins shop replaces the default ring
const SUIT = Object.fromEntries(Object.entries({ grand: 'spade', major: 'diamond', minor: 'heart', mini: 'club' }).map(([k, v]) => [k, `<img class="suitimg" src="/img/sym/suit-${v}.webp" alt="">`]));
let cleanup = [];
const later = f => cleanup.push(f);
const onView = (type, f) => { view.addEventListener(type, f); later(() => view.removeEventListener(type, f)); };
const busyBtn = async (btn, fn) => { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } };

// ---------------- shell ----------------
const NAV = [
  ['#/', 'nav.home', 'home'], ['#/slots', 'nav.slots', 'slots'], ['#/casino', 'nav.casino', 'cards'], ['#/jackpots', 'nav.jackpots', 'trophy'], ['#/wheel', 'nav.wheelLong', 'wheel'],
  ['#/missions', 'nav.missions', 'medal'], ['#/vip', 'nav.vip', 'crown'], ['#/wallet', 'nav.wallet', 'wallet'], ['#/menu', 'nav.account', 'user']
];
const TABIMG = { '#/': 'home', '#/slots': 'slots', '#/casino': 'casino', '#/jackpots': 'jackpots', '#/menu': 'menu' };
// r36.16: Casino (table games + live tables) has its own tab; the Champion Wheel stays on Home and in Menu
const TABS = [['#/', 'nav.home', 'home'], ['#/slots', 'nav.slots', 'slots'], ['#/casino', 'nav.casino', 'cards'], ['#/jackpots', 'nav.jackpots', 'trophy'], ['#/menu', 'nav.menu', 'menu']];

function routeBase() { const h = location.hash.split('?')[0] || '#/'; return '#/' + (h.slice(2).split('/')[0] || ''); }
function shell() {
  const base = routeBase(), cur = h => (h === base || (h === '#/menu' && ['#/account', '#/auth', '#/notifications'].includes(base))) ? 'aria-current="page"' : '';
  const a = st.me(), n = st.unread(), rwN = todayRewards(a).length;
  $('[data-side]').innerHTML = `<a href="#/" aria-label="Vegas Games home" class="side-logo"><img class="logo" src="img/logo.webp" alt="Vegas Games" loading="lazy"></a>
    ${NAV.map(([h, k, i]) => `<a href="${h}" ${cur(h)}>${I[i]}<span>${t(k)}</span></a>`).join('')}
    <button data-chat>${I.support}<span>${t('nav.support')}</span></button>
    <a href="#/account/limits">${I.hand}<span>${t('nav.rg')}</span></a>
    <a href="#/account/language"><img class="btnic" src="/img/btn/language.webp" alt=""><span>${t('menu.language')}</span></a>
    <div class="sp"></div>
    ${a ? `<button data-logout>${I.logout}<span>${t('nav.logout')}</span></button>` : `<a class="btn btn-red" href="#/auth?tab=register" style="justify-content:center">${t('nav.register')}</a><a class="btn btn-ghost" href="#/auth" style="justify-content:center">${t('nav.signin')}</a>`}
    <p class="muted" style="font-size:12px;padding:8px 4px 0">${cashOpen() ? 'Real money in EUR' : 'Real balance in EUR'} · 18+</p>`;
  $('[data-tabs]').innerHTML = TABS.map(([h, k, i]) => `<a href="${h}" ${cur(h)}><span class="tic"><img src="/img/skin/nav-${TABIMG[h]}.webp" alt="" draggable="false"></span><span>${t(k)}</span>${h === '#/menu' && (n || newsUnread()) ? `<span class="dot">${n + newsUnread()}</span>` : h === '#/menu' && rwN ? `<span class="dot rw" aria-label="${rwN} rewards to collect">${rwN}</span>` : ''}</a>`).join('');
  $('[data-top]').innerHTML = `<a href="#/" aria-label="Home" class="top-logo"><img class="logo" src="img/logo-sm.webp" alt="Vegas Games"></a>
    <form class="search" role="search" data-topsearch><label class="sr" for="tq">Search slots</label><input id="tq" name="q" placeholder="Search slots" autocomplete="off">${I.search}</form>
    <span class="grow"></span>
    ${a ? `<a class="balance bal2" href="#/wallet" aria-label="Balance, add EUR"><span class="bal-t"><b class="num" data-topbal>${st.fmt(st.total(a))}</b><small>EUR</small></span><span class="plus2" aria-hidden="true"></span></a>
      <a href="#/notifications" aria-label="${n ? `Notifications, ${n} unread` : 'Notifications'}" class="bellbtn bell2"><img src="/img/skin/bell.webp" alt="" draggable="false">${n ? `<span class="dot" style="top:0;right:0">${n}</span>` : ''}</a>
      <a href="#/menu" aria-label="My account" class="av-link">${avatarFramed(a)}</a>`
    : `<a class="btn btn-ghost btn-sm" href="#/auth">Sign In</a><a class="btn btn-red btn-sm" href="#/auth?tab=register">Join</a>`}`;
  paintFab();
  const ann = st.conf().announcement, mt = st.conf().maintenance;
  let bar = $('.annbar');
  const text = mt?.on ? mt.message : MT.barText(mt) || ann;
  if (text) { if (!bar) { bar = document.createElement('div'); bar.className = 'annbar'; $('.main').insertBefore(bar, $('#view')); } bar.textContent = text; bar.classList.toggle('red', !!mt?.on || !!MT.barText(mt)); }
  else bar?.remove();
}
document.addEventListener('submit', e => {
  if (e.target.matches('[data-topsearch]')) { e.preventDefault(); go('#/slots?q=' + encodeURIComponent(e.target.q.value.trim())); }
});
// r36.36: press and hold a slot in the lobby to open its card (symbols, features, stakes) instead of starting it
{ let lpT = null, lpDone = false;
  document.addEventListener('pointerdown', e => { const a = e.target.closest('.tile a[href^="#/game/"]'); if (!a || e.button > 0) return; lpDone = false; clearTimeout(lpT); lpT = setTimeout(() => { lpDone = true; go('#/about/' + a.getAttribute('href').slice(7)); }, 550); });
  ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach(t => document.addEventListener(t, () => clearTimeout(lpT), true));
  document.addEventListener('click', e => { if (lpDone && e.target.closest('.tile a[href^="#/game/"]')) { e.preventDefault(); e.stopPropagation(); lpDone = false; } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest('.tile a[href^="#/game/"]')) e.preventDefault(); }); }
document.addEventListener('click', async e => {
  if (e.target.closest('[data-eyeb]')) { e.preventDefault(); e.stopPropagation(); st.settings().hideBal = !st.settings().hideBal; st.save(); st.applyHide(); $$('[data-eyeb]').forEach(b => { b.outerHTML = st.EYE(); }); return; }   // r37.24
  const f = e.target.closest('[data-fav]');
  if (f) { e.preventDefault(); const on = st.toggleFav(f.dataset.fav); f.setAttribute('aria-pressed', on); f.setAttribute('aria-label', (on ? 'Remove from' : 'Add to') + ' favorites'); toast(on ? 'Added to favorites' : 'Removed from favorites'); return; }
  if (e.target.closest('[data-chat]')) { openChat(); return; }
  if (e.target.closest('[data-logout]')) { if (await confirmBox('Log out', 'Log out of Vegas Games on this device?', 'Log out')) { await st.logout(); toast('You are logged out.'); go('#/'); } }
});
st.onChange(() => {
  const a = st.me(), b = $('[data-topbal]');
  if (a && b && !document.querySelector('.game')) b.textContent = st.fmt(st.total(a));
  $$('[data-pool]').forEach(el => { const [g, t] = el.dataset.pool.split('.'); const v = st.pools()[g]?.[t]; if (v != null) el.textContent = st.fmt(v); });
  { const el = $('[data-jtotal]'); if (el) { const P = st.pools(); el.textContent = st.fmt($$('.jcard [data-pool]').reduce((s, x) => { const [g, t] = x.dataset.pool.split('.'); return s + (+P[g]?.[t] || 0); }, 0)); } }   // r36.49 live total
});

// ---------------- router ----------------
function parse() {
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(qs || '') };
}
// r36.42: seasonal theme (Christmas / Easter) switched on from the admin: backdrop, a garland under the top bar, light
// snow or petals (none with reduced motion) and a greeting slide first in the home carousel. Off = the casino as always.
const SEASON = { christmas: { title: 'MERRY', strong: 'CHRISTMAS', line: 'The festive lobby is open. Good luck at the slots!', cta: 'PLAY NOW' }, easter: { title: 'HAPPY', strong: 'EASTER', line: 'Spring is here. Good luck at the slots!', cta: 'PLAY NOW' }, newyear: { title: 'HAPPY', strong: 'NEW YEAR', line: 'A new year of games is here. Good luck at the slots!', cta: 'PLAY NOW' } };
function applySeason(p0) {
  const app = document.querySelector('.app'); if (!app) return;
  const s = SEASON[st.conf().season] && p0 !== 'game' && p0 !== 'table' ? st.conf().season : '';   // nothing over a game or a table
  if (p0 !== 'game' && p0 !== 'table') try { localStorage.setItem('vg-season', s); } catch {}
  ['christmas', 'easter', 'newyear'].forEach(k => app.classList.toggle('season-' + k, s === k));
  let g = document.querySelector('.season-fx');
  if (!s) { g?.remove(); return; }
  if (!g) { g = document.createElement('div'); g.className = 'season-fx'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<div class="season-fall"></div>'; app.appendChild(g); }
  g.dataset.season = s;
}
// r36.86: a game (or table) opens over the page; that page stays as it is underneath, and coming back shows it again at the
// same place instead of building it anew. `under` = the page that is waiting: { hash, y }.
let under = null;
const FRESH = /^#\/(rounds|wins|stats|missions|symbols|daily|tournaments|promotions)\b/;   // r37.13: these change while you play, so they are built again
const saveRet = v => { try { v ? sessionStorage.setItem('vg-ret', JSON.stringify(v)) : sessionStorage.removeItem('vg-ret'); } catch {} };
const toY = y => { let n = 0; const f = () => { scrollTo(0, y); if (Math.abs(scrollY - y) > 2 && ++n < 40) setTimeout(f, 50); }; f(); };
function render() {
  const { parts, q } = parse(), [p0, p1] = parts, over = p0 === 'game' || p0 === 'table';
  if (!over && under && under.hash === (location.hash || '#/') && view.childElementCount && !FRESH.test(under.hash)) {
    const y = under.y; under = null; saveRet(null); closeGame(); closeTable(); view.classList.remove('waiting'); shell(); applySeason(p0); maybeNews();
    scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); return;
  }
  if (!over || !under) { cleanup.forEach(f => f()); cleanup = []; }
  if (!over) { under = null; view.classList.remove('waiting'); }
  if (p0 !== 'game') closeGame();
  if (p0 !== 'table') closeTable();
  shell();
  document.querySelector('.app > .main')?.classList.toggle('lobbybg', !p0);   // patterned background on the lobby only
  document.querySelector('.app')?.classList.add('hall');   // casino-hall backdrop on every page (slots, jackpots, wheel, menu, sign-in, the rest)
  const hm = !p0 || p0 === 'home', gb = p0 !== 'slots'; view.classList.toggle('gbtn', gb); view.classList.toggle('hm', hm); if (gb) btnCss();   // r37.18: the gold buttons; r37.19: on Home too (the order of the page stays)
  applySeason(p0);
  if (q.get?.('chat') === '1' || /[?&]chat=1/.test(location.hash)) setTimeout(openChat, 300);
  const need = () => { if (!st.me()) { go('#/auth?next=' + encodeURIComponent(location.hash)); return true; } };
  const pages = {
    undefined: home, symbols: () => import('./symalbum.js').then(m => m.symbolsPage(view, { backHead })), rounds, wins: () => need() || import('./album.js').then(m => m.albumPage(view, { backHead, replayModal })), reset: () => resetPage(q), stats: () => need() || myStats(), slots: () => slots(q), casino, jackpots, wheel, missions, vip, tournaments: () => import('./tournaments.js').then(m => m.tournaments(view)), daily: () => import('./dailytour.js').then(m => m.dailyPage(view)), menu, notifications,
    auth: () => auth(q), wallet: () => need() || wallet(),
    account: () => p1 === 'language' ? languagePage() : need() || ({ details, verification, security, history: historyPage, limits, bonuses: () => { pageCss(); import('./history2.js').then(m => { if (view.isConnected) m.bonusPage(view, { backHead }); }); } }[p1] || menu)(),
    news: () => newsPage(view), page: () => p1 === 'faq' ? faqPage() : p1 === 'selftest' ? selfTest() : info(p1),
    invite: () => need() || invitePage(),
    compare: () => import('./pick.js').then(m => { if (view.isConnected) m.comparePage(view, { q, backHead }); }),   // r37.21
    duel: () => need() || import('./duel.js').then(m => { if (view.isConnected) later(m.duelPage(view, { q, backHead })); }),   // r37.20
    instant: () => need() || import('./instant.js').then(m => { later(m.stopInstant); return m.instantPage(view, p1); }),   // r36.51
    shop: () => need() || shopPage(),   // r36.51 VG Coins shop
    promotions: () => import('./promos.js').then(m => m.promotionsPage(view)), about: () => import('./promos.js').then(m => m.gameInfoPage(view, p1))
  };
  if ((p0 === 'table' || p0 === 'game') && !navigator.onLine) {   // playing needs the server: say so, stay on the lobby
    goReplace('#/'); setTimeout(() => modal('You are offline', `<div style="text-align:center"><img src="img/logo-sm.webp" alt="" class="m-logo"><p class="muted" data-offline-msg>Playing needs an internet connection. The lobby is available offline; connect to the internet and open the game again.</p><button class="btn btn-red btn-block" data-close>OK</button></div>`), 80);
    return;
  }
  if (p0 === 'table') {                                    // Blackjack, roulette, poker: full-screen table over the lobby
    if (!under && !view.querySelector('.grid,.hero')) home();
    openTable(['blackjack', 'roulette', 'poker', 'live', 'baccarat', 'holdem', 'wheel', 'duo'].includes(p1) ? p1 : 'blackjack', q);
    return;
  }
  if (p0 === 'game') {
    if (!under && !view.querySelector('.grid,.hero') && innerWidth >= 1024) setTimeout(() => { if (!under && /^#\/game\b/.test(location.hash) && !view.querySelector('.grid,.hero')) slots(new URLSearchParams()); }, 2500);   // r36.93: opened from a link: the list behind the game waits (computers) or is drawn on the way back (phones)
    if (under) view.classList.add('waiting');
    openGame(p1, { demo: q.has('demo') });
    return;
  }
  (pages[p0] || home)();
  wireAppCard(view); relinkPush(); if (!maybeNews()) { maybeDaily(); maybeWelcome(); }
  view.focus({ preventScroll: true });
  scrollTo(0, 0);
  // the phone reloaded the app inside a game: the page is new, but the place on it is kept
  try { const r = JSON.parse(sessionStorage.getItem('vg-ret')); if (r && r.hash === (location.hash || '#/')) toY(r.y); saveRet(null); } catch {}
}
const OVER = /^#\/(game|table)\b/, KEEP = /^#\/(?!game|table|auth|instant)/;
addEventListener('hashchange', e => {
  const was = (() => { try { return new URL(e.oldURL).hash || '#/'; } catch { return '#/'; } })();
  if (OVER.test(location.hash) && KEEP.test(was)) { under = { hash: was, y: scrollY }; saveRet(under); rememberLobby(was); }   // the exact page, search and filters included
  else rememberLobby(location.hash);
  render();
});
rememberLobby(location.hash);
initPWA();

// ---------------- offline ----------------
// The lobby opens from the phone's cache without a connection; the person is told clearly that playing needs one.
const offBar = Object.assign(document.createElement('div'), { className: 'offbar', textContent: 'Offline. You can look around; connect to the internet to play.' });
offBar.setAttribute('role', 'status'); document.body.append(offBar);
const syncOffline = () => { offBar.hidden = navigator.onLine; document.documentElement.classList.toggle('offline', !navigator.onLine); };
addEventListener('online', () => { syncOffline(); toast('Back online.'); }); addEventListener('offline', syncOffline); syncOffline();

// ---------------- sign-in prompt for logged-out actions ----------------
function askLogin(why, next) {
  modal('Sign in to continue', `<div style="text-align:center"><img src="img/logo-sm.webp" alt="" class="m-logo"><p class="muted">${esc(why)}</p>
    <div style="display:grid;gap:10px"><a class="btn btn-red btn-block" href="#/auth?next=${encodeURIComponent(next)}" data-close>Sign In</a><a class="btn btn-ghost btn-block" href="#/auth?tab=register&next=${encodeURIComponent(next)}" data-close>Create Account</a></div></div>`);
}

// the lobby backdrop starts at the categories row, so the machine and symbols show around the categories and Top 10 Slots;
// re-measured while banners, covers and fonts load
let lbgRO = null;
function placeLobbyBg() {
  const main = document.querySelector('.app > .main'); if (!main) return;
  const set = () => { const q = view.querySelector('.quick'); if (!q || !main.classList.contains('lobbybg')) return;
    // the 777 reels (about 49% down the picture) sit in the dark gap between the categories and the "Top 10 Slots" title
    const mr = main.getBoundingClientRect(), h = view.querySelector('.top10')?.closest('.sec')?.querySelector('.sec-h');
    const W = innerWidth >= 900 ? Math.min(mr.width, 900) : mr.width, H = W * 1024 / 1536;
    const gap = h ? (q.getBoundingClientRect().bottom + h.getBoundingClientRect().top) / 2 : q.getBoundingClientRect().bottom;
    const y = Math.max(0, Math.round(gap - mr.top - H * 0.49));
    main.style.setProperty('--lbg-y', y + 'px'); };
  set(); lbgRO?.disconnect();
  if ('ResizeObserver' in window) { lbgRO = new ResizeObserver(set); lbgRO.observe(view); }
  view.querySelectorAll('img').forEach(im => im.complete || im.addEventListener('load', set, { once: true }));
}

// support button steps aside while the player scrolls down (it used to cover Play buttons and labels)
addEventListener('scroll', () => document.querySelector('.app')?.classList.toggle('scrolled', scrollY > 8), { passive: true });   // r36.48 slim garland when scrolled
{ let y = scrollY, tmr; addEventListener('scroll', () => { const f = document.querySelector('.fab'); if (!f) return; const d = scrollY - y; y = scrollY;
    if (scrollY < 80 || d < -6) f.classList.remove('fab-away'); else if (d > 6) f.classList.add('fab-away');
    f.classList.remove('fab-dock'); clearTimeout(tmr); tmr = setTimeout(dock, 2500); }, { passive: true });
  // r37.18: at rest it slides half into the edge, so it does not lie on games and buttons; an unread message keeps it out
  const dock = () => { const f = document.querySelector('.fab'); if (f && !f.querySelector('.fab-n:not([hidden])')) f.classList.add('fab-dock'); }; setTimeout(dock, 4000); addEventListener('hashchange', () => { clearTimeout(tmr); tmr = setTimeout(dock, 2500); }); }
// ---------------- home ----------------
const goSlots = q => go('#/slots' + (q ? '?q=' + encodeURIComponent(q) : ''));
function home() {
  onVisit();
  const list = games(), bnr = (st.conf().banners || []).filter(b => !(b.link === '#/table/live' && st.hid('live')) && !(b.link === '#/casino' && !casinoOn())).map(b => ({ title: b.title, strong: b.strong, line: b.line, extra: '', extraSub: '', cta: b.cta, action: b.link, art: 'bnr-' + b.img, first: b.first, bid: b.id }));
  const sea = SEASON[st.conf().season] ? [{ ...SEASON[st.conf().season], extra: '', extraSub: '', action: '#/slots', art: 'bnr-' + st.conf().season, bid: 'season-' + st.conf().season }] : [];
  const promos0 = [...sea, ...bnr.filter(b => b.first), ...(st.conf().promos || []), ...bnr.filter(b => !b.first)];   // r36.28: the admin's banners around the promotions
  // r37.18: the welcome banner says what the button really gives (admin → Lobby → Welcome), and leaves once it is claimed
  const wel = st.conf().welcome || {}, promos = promos0.flatMap(p => p.action !== 'welcome' ? [p] : st.me()?.welcome || !(wel.bonus > 0 || wel.freeSpins > 0) ? [] : [{ ...p, title: wel.bonus > 0 ? st.fmt0(wel.bonus) : String(wel.freeSpins), ...(wel.bonus > 0 ? { extra: wel.freeSpins > 0 ? '+ ' + wel.freeSpins : '', extraSub: wel.freeSpins > 0 ? 'FREE SPINS' : '' } : { strong: 'FREE SPINS', extra: '', extraSub: '' }) }]);
  const newest = list.filter(g => g.badge === 'NEW');
  const popular = list.filter(g => g.badge === 'HOT').concat(list.filter(g => !g.badge)).slice(0, 12);
  const jpTotal = () => Object.keys(JACKPOTS).map(k => `<span><i class="jn">${esc((st.conf().jackpots?.[k]?.name || JACKPOTS[k].name).toUpperCase())}</i> · ${SUIT.grand} <i class="jl">GRAND</i> <b class="num" data-pool="${k}.grand">${st.fmt(st.pools()[k]?.grand)}</b></span>`).join('');
  // r36.93: places left by slots that are switched off are filled with the next ones that are on, so the row is never empty
  const top = [...new Set([...topOrder(st.conf().lobby, TOP10).map(byId), ...popular, ...list])].filter(g => g && g.enabled !== false).slice(0, 10);   // r36.27: the admin can set the Top 10
  let recent = []; try { recent = JSON.parse(localStorage.getItem('vg-recent') || '[]').map(byId).filter(g => g && g.enabled !== false).slice(0, 8); } catch {}
  const recentSec = recent.length ? `<section class="sec" data-hs="recent"><div class="sec-h"><h2>Continue <span class="goldtext">playing</span></h2></div><div class="rail">${recent.map(g => tile(g)).join('')}</div></section>` : '';
  const favGames = st.favs().map(byId).filter(g => g && g.enabled !== false).slice(0, 12);
  const favSec = favGames.length ? `<section class="sec" data-favsec data-hs="favorites"><div class="sec-h"><h2>Your <span class="goldtext">favorites</span></h2><a href="#/slots?cat=fav">View all</a></div><div class="rail">${favGames.map(g => tile(g)).join('')}</div></section>` : '';
  const rec = recommend(list, plays(), 3, st.me()?.likes || {});
  // r36.27: a player with no history yet sees the slots the admin picked (if any); after that it is personal as before
  const recNew = rec ? [] : (st.conf().lobby?.recoNew || []).map(byId).filter(g => g && g.enabled !== false);
  const recSec = rec ? `<section class="sec" data-recsec data-hs="recommended"><div class="sec-h"><h2>Recommended <span class="goldtext">for you</span></h2></div><div class="rail">${[rec.top, ...rec.similar].map((g, i) => tile(g)).join('')}</div><p class="muted" style="font-size:12px;margin:6px 4px 0">Based on the slot you play most: ${esc(rec.top.title)} and three like it.</p></section>` : (recNew.length ? `<section class="sec" data-recsec data-recnew><div class="sec-h"><h2>Recommended <span class="goldtext">for you</span></h2></div><div class="rail">${recNew.map(g => tile(g)).join('')}</div><p class="muted" style="font-size:12px;margin:6px 4px 0">Our picks to start with. Play a few rounds and this row follows your taste.</p></section>` : '');
  const colRows = COLLECTIONS.filter(c => c.id !== 'new' && c.id !== 'buy').map(c => { const l = collection(list, c.id); return l.length >= 3 ? `<section class="sec" data-col="${c.id}" data-hs="collections"><div class="sec-h"><h2>${esc(c.name)} <span class="goldtext">slots</span></h2><a href="#/slots?col=${c.id}">View all (${l.length})</a></div><div class="rail">${l.slice(0, 10).map(g => tile(g)).join('')}</div></section>` : ''; }).join('');
  try { const f = PROMO_BG[promos[0]?.art]; if (f) localStorage.setItem('vg-first', f); } catch {}   // r37.03: index.html paints this picture first next time
  view.innerHTML = `
  <h1 class="sr-only">Vegas Games – online casino: slots, table games and jackpots</h1>
  ${installBar()}
  <section class="hero" data-hs="hero" aria-roledescription="carousel" aria-label="Promotions">
    <div class="hero-track" data-track>${promos.map((p, i) => `<div class="slide ${PROMO_BG[p.art] ? 'photo' : ''}" ${PROMO_BG[p.art] ? (i === 0 ? `style="--pbg:url(${PROMO_BG[p.art]})"` : `data-pbg="${PROMO_BG[p.art]}"`) : ''} role="group" aria-roledescription="slide" aria-label="${i + 1} of ${promos.length}">
      <div><div class="t"><span class="goldtext">${esc(p.title)}</span><br><b class="goldtext">${esc(p.strong)}</b></div>
      <div class="s">${esc(p.line)}</div>${p.extra ? `<div class="x goldtext" style="margin-top:8px">${esc(p.extra)}</div><div class="s" style="margin-top:2px">${esc(p.extraSub)}</div>` : ''}
      <button class="btn btn-gold" data-promo="${esc(p.action)}"${p.bid ? ` data-bid="${esc(p.bid)}"` : ''}>${esc(p.cta)}</button></div>
      ${PROMO_BG[p.art] ? '' : `<img class="art" src="${art(p.art)}" alt="">`}</div>`).join('')}</div>
    <div class="hero-dots">${promos.map((_, i) => `<button data-dot="${i}" aria-label="Show promotion ${i + 1}"></button>`).join('')}</div>
  </section>
  <div class="jtick jt2" data-hs="jackpots" aria-label="Live jackpots"><div class="jtick-v"><div class="jtick-in">${jpTotal()}${jpTotal()}</div></div></div>
  <div class="wtick" data-wtick data-hs="wins" aria-label="Recent wins" hidden></div>
  <form class="searchbox lobby-search" data-lsearch data-hs="search" role="search">${I.search}<label class="sr" for="lsq">Search all games</label><input id="lsq" type="search" placeholder="Search all games" autocomplete="off"></form>
  ${recentSec}${favSec}${recSec}
  ${st.conf().calendar?.on ? `<section class="sec" data-gcal data-hs="gift"><div class="sec-h"><h2>Daily <span class="goldtext">gift</span></h2></div><div class="gcal" data-gdays>${(st.conf().calendar.days || []).map((v, i) => `<div class="gd" data-gd="${i + 1}"><span>Day ${i + 1}</span><img src="/assets/ui/gift/closed.webp" alt="" draggable="false"><b>${v > 0 ? st.fmt(v) : '—'}</b></div>`).join('')}</div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn btn-gold" data-gclaim>Open today's gift</button></div><p class="muted" data-gnote style="font-size:12px;text-align:center;margin:6px 0 0">Open a gift every day in a row; the streak starts again if you skip a day. Gifts are Bonus.</p></section>` : ''}
  <section class="sec" data-hs="top10"><div class="sec-h"><h2>Top 10 <span class="goldtext">Slots</span></h2><a href="#/slots">View all (${list.length})</a></div>
    <div class="rail top10">${top.map((g, i) => `<div class="item"><span class="rank" aria-hidden="true">${i + 1}</span>${tile(g)}</div>`).join('')}</div></section>
  ${gotm()}
  ${wheelCard()}
  <section class="sec" data-hs="shortcuts"><nav class="quick qimg" aria-label="Shortcuts">${[...QUICK.map(c => [`#/slots?cat=${c.id}`, c.name, QICON[c.id]]), ['#/jackpots', 'Jackpots', 'q-jackpots'], ['#/missions', 'Missions', 'q-missions'], ['#/wheel', 'Wheel', 'q-wheel']].map(([h, n, ic]) => `<a href="${h}"><img src="/img/skin/${ic.startsWith('q-') ? ic : 'cat-' + ic}.webp" alt="" width="228" height="228" draggable="false"><span>${n}</span></a>`).join('')}</nav></section>
  <div data-promorows data-hs="promorows"></div>
  ${newest.length >= 3 ? `<section class="sec" data-hs="new"><div class="sec-h"><h2>New <span class="goldtext">releases</span></h2><a href="#/slots?col=new">View all (${newest.length})</a></div><div class="rail">${newest.slice(0, 10).map(g => tile(g)).join('')}</div></section>` : ''}
  ${colRows}
  <div data-hs="app">${st.me() ? appCard('home') : ''}</div>${''/* r36.63: the notifications card is for signed-in players only */}
  <section class="sec tgsec" data-hs="tables"><div class="sec-h"><h2>${tabOn().length || !st.hid('live') ? ttT('cat') : 'Tournaments'}</h2><a href="${casinoOn() ? '#/casino' : '#/tournaments'}">View all</a></div>
    <div data-livehome data-hs="live" hidden></div>
    ${tabOn().length ? `<div class="tg-row">${tabOn().map(([id, k]) => `<a class="tg-card" href="#/table/${id}"><span class="tg-cv"><img src="${st.tcov(id)}" alt="" width="420" height="560" loading="lazy" decoding="async"></span><span class="tg-nm">${esc(ttT(k))}</span></a>`).join('')}</div>
    <div class="tg-row tg-rrow">${tabOn().map(([id]) => `<a class="tg-rlink" href="#/table/${id}?rules">${ttT('rules')}</a>`).join('')}</div>` : ''}
    ${eventCards()}</section>
  ${instantOn().length ? `<section class="sec igsec" data-hs="instant"><div class="sec-h"><h2>Instant <span class="goldtext">games</span></h2><a href="#/casino">View all (${instantOn().length})</a></div>${instantCards(3)}</section>` : ''}
  <section class="sec" data-hs="popular"><div class="sec-h"><h2>Popular <span class="goldtext">slots</span></h2><a href="#/slots">View all (${list.length})</a></div><p class="muted" data-popnote style="font-size:12px;margin:-4px 0 8px" hidden></p><div class="grid" data-popgrid>${popular.map(g => tile(g)).join('')}</div></section>
  <section class="sec" data-hs="studios"><div class="sec-h"><h2>Studios</h2></div><div class="studios">${STUDIOS.map(s => `<a href="#/slots?studio=${encodeURIComponent(s)}">${s}</a>`).join('')}</div></section>
  ${(() => { const jl = list.filter(g => g.jpOld === 'cards'); return jl.length >= 3 ? `<section class="sec" data-hs="jpslots"><div class="sec-h"><h2>Jackpot <span class="goldtext">slots</span></h2><a href="#/jackpots">Jackpots (${list.filter(g => g.jackpot).length})</a></div><div class="rail">${jl.slice(0, 10).map(g => tile(g)).join('')}</div></section>` : ''; })()}
  <section class="sec" data-bigsec data-hs="bigwins"><div class="sec-h"><h2>Big wins</h2><span class="muted" style="font-size:12px">Real rounds</span></div>
    <div class="wins" aria-label="Big wins from real rounds" data-bigwins><div class="empty" style="padding:18px">Loading…</div></div></section>
  ${appInfo()}
  ${footer()}`;
  placeLobbyBg();
  import('./promos.js').then(m => { m.fillLobby(view); m.suggest($('[data-lsearch]'), games, goSlots); }).catch(() => {});
  $('[data-lsearch]')?.addEventListener('submit', e => { e.preventDefault(); goSlots($('#lsq').value.trim()); });
  let i = 0, x0 = null;
  const track = $('[data-track]'), dots = $$('[data-dot]');
  // the first slide's picture is fetched with the page; the others a moment later (or at the first touch), so they do not compete with it
  // r36.93: only the slide that comes next is fetched, one by one
  const warm = n => { const sl = track?.children[(n + promos.length) % promos.length]; if (sl?.dataset.pbg) { sl.style.setProperty('--pbg', `url(${sl.dataset.pbg})`); sl.removeAttribute('data-pbg'); } };
  if (promos.length) { track?.addEventListener('pointerdown', () => { warm(i + 1); warm(i - 1); }, { passive: true }); setTimeout(() => warm(i + 1), 3500); }
  if (promos.length) {
    const show = n => { i = (n + promos.length) % promos.length; warm(i); if (n) warm(i + 1); track.style.transform = `translateX(${-i * 100}%)`; dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i))); };
    show(0);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = still ? 0 : setInterval(() => show(i + 1), 6000); later(() => clearInterval(timer));
    dots.forEach(d => d.onclick = () => show(+d.dataset.dot));
    track.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  } else $('.hero').remove();
  $$('[data-promo]').forEach(b => b.onclick = () => { if (b.dataset.bid) st.api('bclick', { id: b.dataset.bid }).catch(() => {}); promo(b.dataset.promo, b); });   // r36.41: banner taps counted for the admin
  homeHide();   // r36.47: sections the owner switched off in the admin
  $$('[data-inst]').forEach(b => b.onclick = () => import('./pwa.js').then(m => m.install(b.dataset.inst || undefined)));   // r36.48
  $('[data-instx]')?.addEventListener('click', () => { localStorage.setItem('vg-instbar', String(Date.now())); $('[data-instbar]')?.remove(); });
  bigWins(); popularReal(); liveHome(); fillEvents();
  // r36.31: recent real wins (names masked), r36.33: gift calendar
  if (st.conf().ticker?.on !== false) st.api('recentWins').then(j => {
    const el = $('[data-wtick]'); if (!el || !j.rows?.length) return;
    const items = j.rows.map(r => `<a href="#/game/${esc(r.game)}"><b>${esc(r.name)}</b> won <b>${st.fmt(r.win)}</b> on ${esc(r.title)}</a>`).join('');
    el.innerHTML = `<div class="wtick-in">${items}${matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : items}</div>`; el.hidden = false;   // still bar: each win once
  }).catch(() => {});
  const gc = $('[data-gcal]');
  if (gc) {
    const paint = s => { if (!s) return; $$('[data-gd]', gc).forEach(d => { const n = +d.dataset.gd, done = s.claimed ? n <= s.day : n < s.day; d.classList.toggle('done', done); d.classList.toggle('today', !s.claimed && n === s.day); d.querySelector('img').src = `/assets/ui/gift/${done ? 'open' : 'closed'}.webp`; }); const b = $('[data-gclaim]', gc); b.disabled = s.claimed; b.textContent = s.claimed ? 'Come back tomorrow' : `Open day ${s.day}`; };
    if (st.me()) st.api('calendar').then(j => paint(j.state)).catch(() => {});
    $('[data-gclaim]', gc).onclick = async e => {
      if (!st.me()) return askLogin('Create a free account to open the daily gifts.', '#/');
      e.currentTarget.disabled = true;
      try { const r = await st.api('calClaim'); if (r.amount > 0) { confetti(); toast(`Day ${r.day}: ${st.fmt(r.amount)} added as Bonus.`); } paint(r.state); shell(); }
      catch (err) { toast(err.message, 'red'); e.currentTarget.disabled = false; }
    };
  }
}
// r37.18: two gifts, said apart: the one that comes with the account and the welcome package claimed on Home
function signupText() {
  const w = st.conf().welcome, now = w.signupOn === false ? 0 : (w.signupCash || 0) + (w.signupBonus || 0), pack = [w.bonus > 0 ? `${st.fmt0(w.bonus)} Bonus` : '', w.freeSpins > 0 ? `${w.freeSpins} free spins` : ''].filter(Boolean).join(' + ');
  return `${now > 0 ? `You start with ${st.fmt0(now)} to play.` : 'Join Vegas Games.'}${pack ? ` Then claim the welcome package on Home: ${pack}.` : ''}`;
}
async function promo(action, btn) {
  if (String(action).startsWith('#/')) return go(action);   // r36.28: a banner leads to a game or a section
  if (action !== 'welcome') return go({ missions: '#/missions', jackpots: '#/jackpots', wheel: '#/wheel' }[action] || '#/slots');
  if (!st.me()) return askLogin('Create a free account to claim the welcome package.', '#/');
  if (st.me().welcome) { toast('You already claimed the welcome package.'); return; }
  try {
    await busyBtn(btn, () => st.api('welcome'));
    const w = st.conf().welcome;
    confetti(); sfx.jackpot(); shell();
    modal('Welcome to Vegas Games!', `<p style="text-align:center;font:800 34px/1.1 var(--fd)" class="goldtext">${st.fmt0(w.bonus)} + ${w.freeSpins} FREE SPINS</p><p class="muted" style="text-align:center">Free spins are used first, at ${st.fmt(w.fsStake)} each, on any slot.</p><a class="btn btn-gold btn-block" href="#/slots" data-close>Play now</a>`);
  } catch (e) { toast(e.message, 'red'); }
}
// r36.39: "Popular slots" in the order of real rounds played this week (the slots nobody played yet keep the old order)
function popularReal() {
  import('./promos.js').then(m => m.promos()).then(P => {
    const grid = $('[data-popgrid]'), week = (P.popular?.week || []).map(byId).filter(g => g && g.enabled !== false), today = P.popular?.today || {};
    if (!grid || week.length < 4) return;
    const rest = games().filter(g => g.badge === 'HOT').concat(games().filter(g => !g.badge)).filter(g => !week.includes(g));
    grid.innerHTML = [...week, ...rest].slice(0, 12).map(g => tile(g)).join('');
    const n = $('[data-popnote]'), tot = Object.values(today).reduce((a, b) => a + b, 0); if (n) { n.hidden = false; n.textContent = `By real rounds played this week${tot ? ` · ${tot} player${tot > 1 ? 's' : ''} today` : ''}.`; }
  }).catch(() => {});
}
// r36.50 Game of the month (chosen by the owner in Admin → Lobby)
function gotm() {
  const c = st.conf().gotm, g = c && byId(c.id); if (!g || g.enabled === false) return '';
  return `<section class="sec gotm" data-hs="gotm"><a class="gotm-in" href="#/game/${esc(g.id)}"><span class="gotm-cv">${cover(g)}</span>
    <span class="gotm-t"><small>Game of the month</small><b>${esc(g.title)}</b><span>${esc(c.note || `${g.lines ? g.lines + ' lines · ' : ''}${g.studio || 'Vegas Games Studio'}`)}</span><em class="btn btn-gold btn-sm">Play now</em></span></a></section>`;
}
// r36.65: the Daily Tournament, Weekly Tournaments and Live Tables cards: art, today's slot cover, live countdowns,
// the leader, how many tables and players are on now (filled from the server; nothing needs a sign-in)
const CLOCK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const weekEndAt = () => { const d = new Date(), day = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 7); };
const cdTxt = end => { const ms = Math.max(0, end - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? `${d}d ${h}h` : `${h}h ${m}m`; };
const TCARDS = [['blackjack', 'bj'], ['roulette', 'rl'], ['poker', 'pk']], tabOn = () => TCARDS.filter(([id]) => !st.hid(id));   // r37.15: the single tables that are not hidden in the admin
const casinoOn = () => tabOn().length || instantOn().length || !st.hid('live');
function eventCards() {
  const g = gameOfDay(), cv = entry(g).coverImage, dEnd = Math.floor(Date.now() / 864e5) * 864e5 + 864e5;
  return `<div class="evg">
    <a class="evc ev-daily" href="#/daily"><span class="evc-art">${cv ? `<img src="${cv}" alt="" loading="lazy">` : ''}<span class="evc-tag">TODAY</span></span>
      <span class="evc-b"><span class="evc-k"><i class="evc-dot"></i>Daily Tournament</span><b class="evc-t">${esc(g.title)}</b><small>Best win in one round · new slot every day</small>
        <span class="evc-m"><span>${CLOCK}<b data-cd="${dEnd}">${cdTxt(dEnd)}</b></span><span data-dlead><img src="/assets/ui/medal-gold.webp" alt=""><b>Be the first</b></span></span>
        <span class="evc-cta">Play now ›</span></span></a>
    <a class="evc ev-week" href="#/tournaments"><span class="evc-art"><img src="/assets/ui/trophy.webp" alt="" loading="lazy" class="evc-ic"></span>
      <span class="evc-b"><span class="evc-k"><i class="evc-dot"></i>Weekly Tournaments</span><b class="evc-t">Two boards, one week</b><small>${st.hid('live') ? 'Best slot win of the week' : 'Best slot win · most chips won at the live tables'}</small>
        <span class="evc-m"><span>${CLOCK}<b data-cd="${weekEndAt()}">${cdTxt(weekEndAt())}</b></span><span><img src="/assets/ui/medal-gold.webp" alt=""><img src="/assets/ui/medal-silver.webp" alt=""><img src="/assets/ui/medal-bronze.webp" alt=""><b>Top 3</b></span></span>
        <span class="evc-cta">See the boards ›</span></span></a>
    ${st.hid('live') ? '' : `<a class="evc ev-live" href="#/table/live"><span class="evc-art"><img src="/assets/ui/roulette.webp" alt="" loading="lazy" class="evc-ic"><span class="evc-tag live">LIVE</span></span>
      <span class="evc-b"><span class="evc-k"><i class="evc-dot"></i>${ttT('live')}</span><b class="evc-t" data-lvcount>Play together</b><small>${ttT('l.sub')}</small>
        <span class="evc-m evc-games">${['roulette', 'cards', 'chips', 'wheel'].map(i => `<img src="/assets/ui/${i}.webp" alt="">`).join('')}<b data-lvplay></b></span>
        <span class="evc-cta">Join a table ›</span></span></a>`}</div>`;
}
function fillEvents() {
  const box = $('.evg'); if (!box) return;
  const tick = () => { if (!box.isConnected) return clearInterval(t); box.querySelectorAll('[data-cd]').forEach(e => { e.textContent = cdTxt(+e.dataset.cd); }); };
  const t = setInterval(tick, 30000);
  st.api('dtour').then(j => { const el = box.querySelector('[data-dlead]'); if (!el || !j) return; const top = j.top?.[0], pz = (j.prizes || [])[0];
    el.innerHTML = `<img src="/assets/ui/medal-gold.webp" alt=""><b>${top ? `Leader ×${top.m}` : 'Be the first'}</b>${pz > 0 ? `<em>1st ${st.fmt(pz)}</em>` : ''}`; }).catch(() => {});
  fetch('/api/table', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'liveHome' }) }).then(r => r.json()).then(j => {
    if (!box.isConnected || !j.tables) return; const n = j.tables.length + (j.poker || []).length, p = [...j.tables, ...(j.poker || [])].reduce((a, x) => a + (x.players || 0), 0);
    if (!box.querySelector('[data-lvcount]')) return;
    box.querySelector('[data-lvcount]').textContent = `${n} tables open`; box.querySelector('[data-lvplay]').textContent = p ? `${p} playing now` : 'Seats free now';
  }).catch(() => {});
}
// r36.50 live tables on Home: real seats, players and the last results, from the server (no sign-in needed)
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
function liveHome() {
  const box = $('[data-livehome]'); if (!box) return;
  fetch('/api/table', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'liveHome' }) }).then(r => r.json()).then(j => {
    if (!box.isConnected || !j.tables) return;
    const nm = { roulette: 'Roulette', blackjack: 'Blackjack', bju: 'Blackjack', baccarat: 'Baccarat', holdem: 'Casino Hold’em', wheel: 'Wheel show' };
    const tok = (t, x) => t.game === 'roulette' && Number.isInteger(+x) ? `<i class="lh-n ${+x === 0 ? 'g' : RED.has(+x) ? 'r' : 'b'}">${+x}</i>` : typeof x === 'string' && x.length <= 2 ? `<i class="lh-n ${x === 'B' ? 'r' : x === 'P' ? 'bl' : 'g'}">${esc(x)}</i>` : '';
    const cards = [...j.tables.slice(0, 8).map(t => `<a class="lh" href="#/table/${esc(t.route || 'live')}?live=${esc(t.id)}"><span class="lh-h"><span class="lv-ic ic-${esc(t.game === 'bju' ? 'blackjack' : t.game)}" aria-hidden="true"></span><b>${esc(t.name)}</b></span>
        <span class="lh-r">${(t.last || []).map(x => tok(t, x)).join('') || `<small>${nm[t.game] || 'Live'}</small>`}</span>
        <span class="lh-f"><span class="lh-dot${t.players ? ' on' : ''}"></span>${t.seats ? `${t.players}/${t.seats} seats` : `${t.players} playing`}<span>€${t.min}–€${t.max}</span></span></a>`),
      ...j.poker.slice(0, 3).map(t => `<a class="lh" href="#/table/poker"><span class="lh-h"><span class="lv-ic ic-holdem" aria-hidden="true"></span><b>${esc(t.name)}</b></span><span class="lh-r"><small>Texas Hold'em · blinds €${t.sb}/€${t.bb}</small></span><span class="lh-f"><span class="lh-dot${t.seated ? ' on' : ''}"></span>${t.seated}/${t.seats} seats</span></a>`)];
    if (!cards.length) return;
    box.innerHTML = `<div class="lh-head"><b><span class="lh-live">LIVE</span> Tables now</b><a href="#/table/live">All live tables</a></div><div class="rail lh-rail">${cards.join('')}</div>`;
    box.hidden = false; homeHide();
  }).catch(() => {});
}
// r36.48: install the app — a slim bar at the top of Home (hidden for 7 days after ×) and a section at the bottom
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installBar() {
  if (standalone() || Date.now() - (+localStorage.getItem('vg-instbar') || 0) < 7 * 864e5) return '';
  return `<div class="instbar" data-instbar data-hs="installbar"><img src="/img/app-icon-96.webp" alt="" width="44" height="44"><div class="instbar-t"><b>Get the Vegas Games app</b><small>Full screen, faster, wheel reminders</small></div><button type="button" class="btn btn-gold btn-sm" data-inst>Install</button><button type="button" class="instbar-x" data-instx aria-label="Hide for now">×</button></div>`;
}
function appInfo() {
  const ph = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 18h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  return `<section class="sec appsec" data-hs="appinfo"><div class="appsec-in" style="--apbg:url(/img/app-promo.webp)">
    <img class="appsec-ic" src="/img/app-icon-96.webp" alt="" width="64" height="64">
    <h2><span class="goldtext">Vegas Games</span> app</h2><p class="appsec-l">Available on <b>Android</b> and <b>iOS</b></p>
    <p class="appsec-s">Install it from this page in a few seconds: full screen, faster, with a reminder when your free wheel spin is ready.</p>
    ${standalone() ? '<p class="appsec-ok">✓ You are using the app</p>' : `<div class="appsec-b"><button type="button" class="btn btn-gold" data-inst="android">${ph}<span>Install on Android</span></button><button type="button" class="btn btn-dark" data-inst="ios">${ph}<span>Install on iOS</span></button></div>`}
  </div></section>`;
}
// r36.47: Home sections switched off in Admin → Lobby → Home page sections
function homeHide() { const h = st.conf().home?.hidden || []; $$('[data-hs]').forEach(e => e.classList.toggle('hs-off', h.includes(e.dataset.hs))); }
// r36.37: big wins from real rounds only (the server picks wins of 20× the stake or €100 and more, and jackpots)
function bigWins() {
  const box = $('[data-bigwins]'); if (!box) return;
  st.api('bigWins').then(j => {
    if (!box.isConnected) return;
    const ago = t => { const m = Math.max(1, Math.round((Date.now() - Date.parse(t)) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
    const li = r => { const g = byId(r.game); return `<li><a href="#/game/${esc(r.game)}" style="display:contents;color:inherit;text-decoration:none"><img src="${g ? art(g.icon) : art('seven')}" alt=""><span><b class="num">${st.fmt(r.win)}</b> · ${esc(r.name)}${r.jackpot ? ` · <span class="goldtext">${esc(String(r.jackpot).toUpperCase())} JACKPOT</span>` : r.x ? ` · ${r.x}×` : ''}<br><span class="muted">${esc(r.title)} · ${ago(r.at)}</span></span></a></li>`; };
    if (!j.rows?.length) { box.style.height = 'auto'; box.innerHTML = '<div class="empty" style="padding:18px">No big wins yet. Wins of 20× the stake or €100 and more show here.</div>'; return; }
    const items = j.rows.map(li).join('');
    if (j.rows.length < 5) { box.style.height = 'auto'; box.innerHTML = `<ul style="animation:none">${items}</ul>`; } else box.innerHTML = `<ul>${items}${items}</ul>`;
  }).catch(() => { if (box.isConnected) { box.style.height = 'auto'; box.innerHTML = '<div class="empty" style="padding:18px">Big wins could not be loaded.</div>'; } });
}
// r36.56 Spin the wheel on Home (Canva art), with the time left to the next free spin
function wheelCard() {
  const a = st.me(), c = st.conf().wheel || {}, cd = (c.cooldownHours || 24) * 36e5;
  const left = a?.wheel ? Math.max(0, a.wheel.last + cd - Date.now()) : 0, ready = a && (left <= 0 || (a.wheelBuy || 0) > 0);
  return `<section class="sec" data-hs="wheelcard"><a class="whc" href="#/wheel" style="--whbg:url(/assets/wheel/home-wheel.webp)">
    <span class="whc-t"><img src="/img/logo-sm.webp" alt="" width="72" height="47" draggable="false"><b>CHAMPION <span class="goldtext">WHEEL</span></b><small>${a ? (ready ? 'Your free spin is ready!' : 'Next free spin in ' + timeLeft(left)) : 'Sign in and spin once every day'}</small><span class="btn btn-gold btn-sm">${ready || !a ? 'SPIN NOW' : 'SEE PRIZES'}</span></span></a></section>`;
}

// r36.53 the footer comes from Admin → Lobby → Footer (plain text; links to casino pages, https addresses or the chat)
const FOOT_DEF = { logo: true, age: true, ageText: '18+', build: true, links: [['About', '#/page/about'], ['Terms', '#/page/terms'], ['Privacy', '#/page/privacy'], ['Help & FAQ', '#/page/faq'], ['Responsible Gaming', '#/page/responsible'], ['Limits', '#/account/limits'], ['Support', 'chat']].map(([label, href]) => ({ label, href, on: true })), note: "All balances are in EUR. Sign-up gifts and Bonus can be played, not withdrawn.", copy: '© {year} Vegas Games' };
function footer() {
  const f = { ...FOOT_DEF, ...(st.conf().footer || {}) }, links = (f.links || []).filter(l => l.on !== false);
  const link = l => l.href === 'chat' ? `<button data-chat style="color:var(--silver)">${esc(l.label)}</button>` : /^https:/.test(l.href) ? `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>` : `<a href="${esc(l.href)}">${esc(l.label)}</a>`;
  const yr = String(new Date().getFullYear());
  return `<footer class="foot">${f.logo ? '<img src="img/logo-sm.webp" alt="Vegas Games">' : ''}
    ${links.length ? `<nav aria-label="Footer">${links.map(link).join('')}</nav>` : ''}
    ${f.age ? `<div><span class="age" aria-label="${esc(f.ageText)}">${esc(f.ageText)}</span></div>` : ''}
    ${f.build ? `<p class="build">Build ${BUILD}</p>` : ''}
    ${f.note ? `<p>${esc(f.note).replace(/\n/g, '<br>')}</p>` : ''}
    ${f.copy ? `<p>${esc(f.copy.replace(/\{year\}/g, yr))}</p>` : ''}</footer>`;
}

// ---------------- slots catalog ----------------
// r36.51 one-tap filters above the slots (the same filters as the sheet)
const SLQUICK = [['feat:buy', 'Bonus Buy', '/assets/ui/gift.webp'], ['feat:hold', 'Hold & Spin', '/assets/ui/m/grow.webp'], ['feat:jackpot', 'Jackpot', '/assets/ui/m/drop.webp'], ['vol:high', 'High volatility', '/assets/ui/flame.webp'], ['lines:5', '5 lines', '/assets/ui/seven.webp'], ['lines:ways', 'Ways', '/assets/ui/m/rounds.webp']];
function slots(q) {
  // r36.16: one row of categories; "All" shows a section per category (each with "See all"); the other filters sit in a sheet
  const aliasCol = { new: 'new', hot: 'popular', fruit: 'fruit', buy: 'buy', hold: 'hold' };
  let cat = q.get('cat') || aliasCol[q.get('col')] || 'all', text = q.get('q') || '', studio = q.get('studio') || '';
  if (CAT_ALIAS[cat]) cat = CAT_ALIAS[cat];
  const extra = ['crown', 'clover', 'diamond'].includes(cat) ? cat : '';      // home-page shortcuts: a symbol family
  if (extra) cat = 'all';
  const F = loadFilters(); if (q.get('cat') === 'high') F.vol = 'high';
  const cats = SLOTCATS, catOf = id => cats.find(c => c.id === id) || cats[0];
  const icon = c => c.id === 'fav' ? I.heart.replace('<svg', '<svg width="18" height="18"') : `<img class="uic pill-ic" src="/assets/ui/${c.ic}.webp" alt="" width="22" height="22" draggable="false">`;
  view.innerHTML = `${pageTitle('slots', 'Slots')}
    <div data-slpromo>${''/* r36.64: a promotions strip (filled from promos.js) instead of the big picture */}</div>
    <div class="sl-top"><div class="searchbox">${I.search}<label class="sr" for="sq">Search all games</label><input id="sq" type="search" placeholder="Search all games" value="${esc(text)}" autocomplete="off"></div>
      <button class="sl-fbtn" data-filters aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M4 6h16M7 12h10M10 18h4"/></svg><span>Filters</span><b data-fn hidden></b></button></div>
    <div class="sl-two"><button class="btn btn-red" data-surp><img src="/assets/ui/gift.webp" alt="" width="26" height="26">Surprise me</button><a class="btn btn-dark" href="#/compare"><img src="/assets/ui/m/stats.webp" alt="" width="26" height="26">Compare</a></div>
    <div class="rail sl-cats"><div class="sl-tabs" role="tablist" aria-label="Categories">${cats.map(c => `<button class="pill" role="tab" data-cat="${c.id}">${icon(c)}${esc(c.name)}</button>`).join('')}</div><span class="sl-sep" aria-hidden="true"></span>${SLQUICK.map(([k, l, ic]) => `<button class="pill qf" data-qf="${k}"><img class="uic pill-ic" src="${ic}" alt="" width="22" height="22" draggable="false">${esc(l)}</button>`).join('')}</div>
    <div class="sl-active" data-active></div>
    <div data-body></div>${footer()}`;
  $('[data-surp]').onclick = e => { const b = e.currentTarget; b.disabled = true; import('./pick.js').then(m => m.surprise()).catch(() => {}).finally(() => { b.disabled = false; }); };
  import('./promos.js').then(m => m.fillSlotsPromo(view)).catch(() => {});
  const nActive = () => (F.vol ? 1 : 0) + (F.lines ? 1 : 0) + F.feat.length + (studio ? 1 : 0) + (F.sort !== 'popular' ? 1 : 0) + (extra ? 1 : 0);
  const base = () => games().filter(g => (!studio || g.studio === studio) && (!extra || (extra === 'clover' ? (g.wild || g.icon === 'clover') : (g.icon === extra || g.set.includes(extra) && g.icon !== 'seven'))));
  const inCat = (list, c) => {
    if (c.id === 'fav') { const fav = st.favs(); return list.filter(g => fav.includes(g.id)); }
    return catList(list, c, st.conf().lobby, topOrder(st.conf().lobby, TOP10));   // r36.27: automatic rule + the admin's changes
  };
  const grid = (list, empty) => list.length ? `<div class="grid">${list.map(g => tile(g, { vol: volLabel(g) })).join('')}</div>` : `<div class="empty">${empty}</div>`;   // r36.64: no Play buttons (the whole tile opens the game)
  const paint = () => {
    $$('[data-cat]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.cat === cat)));
    const n = nActive(); $('[data-fn]').hidden = !n; $('[data-fn]').textContent = n;
    $$('[data-qf]').forEach(b => { const [k, v] = b.dataset.qf.split(':'); b.setAttribute('aria-pressed', String(k === 'feat' ? F.feat.includes(v) : F[k] === v)); });
    const chips = [extra && [`Symbol: ${extra[0].toUpperCase() + extra.slice(1)}`, 'extra'], F.vol && [`${VOLS.find(v => v[0] === F.vol)[1]} volatility`, 'vol'], F.lines && [LINES.find(x => x[0] === F.lines)?.[1], 'lines'], ...F.feat.map(f => [FEATS.find(x => x[0] === f)?.[1], 'feat:' + f]), studio && [studio, 'studio'], F.sort !== 'popular' && [`Sort: ${SORTS.find(x => x[0] === F.sort)?.[1]}`, 'sort']].filter(Boolean);
    $('[data-active]').innerHTML = chips.map(([l, k]) => `<button class="chip on" data-off="${esc(k)}" aria-label="Remove ${esc(l)}">${esc(l)} <span aria-hidden="true">✕</span></button>`).join('');
    let list = applyFilters(base(), { q: text, vol: F.vol, feat: F.feat, sort: F.sort, lines: F.lines }, topOrder(st.conf().lobby, TOP10));
    if (text && !list.length) list = applyFilters(findSlots(base(), text), { vol: F.vol, feat: F.feat, lines: F.lines, sort: '' });   // r37.19: one wrong letter or a missing accent still finds it
    const body = $('[data-body]');
    if (cat === 'all' && !text && !n) {
      body.innerHTML = cats.filter(c => c.id !== 'all' && c.id !== 'fav').map(c => { const l = inCat(list, c); return l.length ? `<section class="sec sl-sec" data-sec="${c.id}"><div class="sec-h"><h2>${icon(c)}<span>${esc(c.name)}</span></h2><button class="sl-see" data-cat="${c.id}">See all${c.top ? '' : ` (${l.length})`}</button></div><div class="rail">${l.slice(0, 12).map(g => tile(g)).join('')}</div></section>` : ''; }).join('')
        + `<section class="sec" data-sec="all"><div class="sec-h"><h2>All <span class="goldtext">slots</span></h2><span class="muted" style="font-size:14px">${list.length}</span></div>${grid(list, '')}</section>`;
    } else {
      const c = catOf(cat), l = cat === 'all' ? list : inCat(list, c);
      const more = text.length > 1 ? findOthers(text).slice(0, 8) : [];   // r37.19: tables and instant games with this name
      if (text && cat === 'all' && !n) import('./search.js').then(m => m.missed(text, !l.length && !more.length)).catch(() => {});
      body.innerHTML = (more.length ? `<section class="sec igsec" data-others><div class="sec-h"><h2>Tables and instant games</h2></div><div class="tg-row ig-row">${more.map(x => `<a class="tg-card ig-card" href="${x.href}"><span class="tg-cv"><img src="${x.img}" alt="" width="420" height="560" loading="lazy" decoding="async">${x.kind === 'live' ? '<span class="ig-new">LIVE</span>' : ''}</span><span class="tg-nm">${esc(x.name)}</span></a>`).join('')}</div></section>` : '') + `<p class="muted" data-count style="margin:12px 2px 8px;font-size:14px">${l.length} slot${l.length === 1 ? '' : 's'}${cat !== 'all' ? ` · ${esc(c.name)}` : ''}</p>`
        + grid(l, cat === 'fav' ? 'No favorites yet. Tap the heart on any slot to save it here.' : 'No slots match your search or filters. Try removing one.');
    }
  };
  const sync = () => { saveFilters(F); history.replaceState(null, '', '#/slots?' + new URLSearchParams(Object.entries({ cat: extra || cat, studio, q: text }).filter(([, v]) => v && v !== 'all'))); };
  const filterSheet = () => modal('Filters', `<div class="sl-fs">
      <h3>Volatility</h3><div class="sl-fr"><button class="chip" data-fvol="">Any</button>${VOLS.map(([id, nm]) => `<button class="chip" data-fvol="${id}">${nm}</button>`).join('')}</div>
      <h3>Features</h3><div class="sl-fr">${FEATS.map(([id, nm]) => `<button class="chip" data-ffeat="${id}">${esc(nm)}</button>`).join('')}</div>
      <h3>Paylines</h3><div class="sl-fr"><button class="chip" data-flines="">Any</button>${LINES.map(([id, nm]) => `<button class="chip" data-flines="${id}">${esc(nm)}</button>`).join('')}</div>
      <h3>Sort by</h3><div class="sl-fr">${SORTS.map(([id, nm]) => `<button class="chip" data-fsort="${id}">${nm}</button>`).join('')}</div>
      <h3>Studio</h3><div class="sl-fr"><button class="chip" data-fstudio="">All studios</button>${STUDIOS.map(s => `<button class="chip" data-fstudio="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="sl-fact"><button class="btn btn-ghost" data-freset>Reset</button><button class="btn btn-gold" data-close data-fshow></button></div></div>`, b => {
    const mark = () => {
      b.querySelectorAll('[data-fvol]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.fvol === F.vol)));
      b.querySelectorAll('[data-ffeat]').forEach(x => x.setAttribute('aria-pressed', String(F.feat.includes(x.dataset.ffeat))));
      b.querySelectorAll('[data-flines]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.flines === (F.lines || ''))));
      b.querySelectorAll('[data-fsort]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.fsort === F.sort)));
      b.querySelectorAll('[data-fstudio]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.fstudio === studio)));
      const all = applyFilters(base(), { q: text, vol: F.vol, feat: F.feat, sort: F.sort, lines: F.lines }, topOrder(st.conf().lobby, TOP10)), nn = cat === 'all' ? all.length : inCat(all, catOf(cat)).length;
      b.querySelector('[data-fshow]').textContent = `Show ${nn} slot${nn === 1 ? '' : 's'}`;
    };
    b.addEventListener('click', e => {
      const v = e.target.closest('[data-fvol]'), f = e.target.closest('[data-ffeat]'), o = e.target.closest('[data-fsort]'), s = e.target.closest('[data-fstudio]');
      if (v) F.vol = v.dataset.fvol; if (o) F.sort = o.dataset.fsort; if (s) studio = s.dataset.fstudio;
      const ln = e.target.closest('[data-flines]'); if (ln) F.lines = ln.dataset.flines;
      if (f) { const id = f.dataset.ffeat; F.feat = F.feat.includes(id) ? F.feat.filter(x => x !== id) : [...F.feat, id]; }
      if (e.target.closest('[data-freset]')) { F.vol = ''; F.lines = ''; F.feat = []; F.sort = 'popular'; studio = ''; }
      if (v || f || o || s || e.target.closest('[data-freset]')) { mark(); paint(); sync(); }
    });
    mark();
  }, null, { vgp: true });
  $('#sq').addEventListener('input', e => { text = e.target.value.trim(); paint(); sync(); });
  onView('click', e => {
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; paint(); sync(); if (c.matches('.sl-see')) window.scrollTo({ top: $('.sl-cats').offsetTop - 70, behavior: 'smooth' }); c.matches('.pill') && c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
    if (e.target.closest('[data-filters]')) filterSheet();
    const qf = e.target.closest('[data-qf]'); if (qf) { const [k, v] = qf.dataset.qf.split(':'); if (k === 'feat') F.feat = F.feat.includes(v) ? F.feat.filter(x => x !== v) : [...F.feat, v]; else F[k] = F[k] === v ? '' : v; saveFilters(F); paint(); sync(); }
    const off = e.target.closest('[data-off]');
    if (off) { const k = off.dataset.off; if (k === 'vol') F.vol = ''; else if (k === 'lines') F.lines = ''; else if (k === 'studio') studio = ''; else if (k === 'sort') F.sort = 'popular'; else if (k === 'extra') { history.replaceState(null, '', '#/slots'); return render(); } else if (k.startsWith('feat:')) F.feat = F.feat.filter(x => x !== k.slice(5)); paint(); sync(); }
  });
  paint();
  $(`.sl-cats [data-cat="${cat}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

const unfName = k => k.startsWith('in:') ? INSTANT.find(g => 'in:' + g.id === k)?.name || '' : k.startsWith('lt:') ? 'Live Blackjack' : ttT({ blackjack: 'bj', roulette: 'rl', poker: 'pk' }[k]);
// ---------------- casino (r36.16): table games and live tables, apart from the slots ----------------
const LVC = { roulette: 'roulette', blackjack: 'blackjack', baccarat: 'baccarat', holdem: 'choldem', wheel: 'wheelshow' };   // r37.16 covers of the live games
function casino() {
  const g3 = [['roulette', 'rl'], ['blackjack', 'bj'], ['poker', 'pk']].filter(([id]) => !st.hid(id)), ins = instantOn().length, lv = !st.hid('live');
  const live = [['roulette', 'g.roulette', 'roulette'], ['blackjack', 'g.blackjack', 'cards'], ['baccarat', 'g.baccarat', 'cards'], ['holdem', 'g.holdem', 'chips'], ['wheel', 'g.wheel', 'wheel']].filter(([g]) => !st.hid('live:' + g));
  view.innerHTML = `${pageTitle('casino', 'Casino')}
    <img class="hero-bn" src="/assets/games/banners/banner-casino.webp" alt="" width="800" height="450" draggable="false">
    <div class="rail sl-cats" role="tablist" aria-label="Casino">${g3.length ? `<button class="pill" data-jump="cs-tables"><img class="uic pill-ic" src="/assets/ui/roulette.webp" alt="" width="22" height="22">${ttT('cat')}</button>` : ''}${ins ? `<button class="pill" data-jump="cs-instant"><img class="uic pill-ic" src="/assets/shop/coin.webp" alt="" width="22" height="22">Instant</button>` : ''}${lv ? `<button class="pill" data-jump="cs-live"><img class="uic pill-ic" src="/assets/ui/live.webp" alt="" width="22" height="22">${ttT('live')}</button>` : ''}<button class="pill" data-jump="cs-tours"><img class="uic pill-ic" src="/assets/ui/trophy.webp" alt="" width="22" height="22">Tournaments</button></div>
    <div data-unfin></div>${g3.length || ins || lv ? '' : '<p class="muted" style="text-align:center">No casino games are open right now. The slots are.</p>'}
    ${g3.length ? `<section class="sec tgsec" id="cs-tables"><div class="sec-h"><h2>${ttT('cat')}</h2></div>
      <div class="tg-row">${g3.map(([id, k]) => `<a class="tg-card" href="#/table/${id}"><span class="tg-cv"><img src="${st.tcov(id)}" alt="" width="420" height="560" loading="lazy" decoding="async"></span><span class="tg-nm">${esc(ttT(k))}</span></a>`).join('')}</div>
      <div class="tg-row tg-rrow">${g3.map(([id]) => `<a class="tg-rlink" href="#/table/${id}?rules">${ttT('rules')}</a>`).join('')}</div>
      ${st.hid('omaha') ? '' : `<a class="om-card" href="#/table/poker?g=omaha"><img src="${st.tcov('omaha')}" alt="" width="84" height="112" loading="lazy" decoding="async"><span><b>${ttT('om')} <em>NEW</em></b><small>${ttT('om.sub')}</small></span><i aria-hidden="true">›</i></a>`}</section>` : ''}
    ${ins ? `<section class="sec igsec" id="cs-instant"><div class="sec-h"><h2>Instant <span class="goldtext">games</span></h2></div>${instantCards()}</section>` : ''}
    ${lv ? `<section class="sec" id="cs-live"><div class="sec-h"><h2>${ttT('live')}</h2><a href="#/table/live">See all</a></div>
      <a class="lv-banner lvb-live" href="#/table/live"><span class="lv-dot" aria-hidden="true"></span><span><b>${ttT('live')}</b><small>${ttT('l.sub')}</small></span><i aria-hidden="true">›</i></a>
      <div class="cs-live">${live.map(([g, k, ic]) => `<a class="cs-lg" href="#/table/live?g=${g}"><span class="tg-cv"><img src="${st.tcov(LVC[g])}" alt="" width="420" height="560" loading="lazy" decoding="async"><small>Live</small></span><span class="tg-nm">${esc(ttT(k))}</span></a>`).join('')}</div></section>` : ''}
    <section class="sec" id="cs-tours"><div class="sec-h"><h2>Tournaments</h2></div>
      <a class="lv-banner lvb-tour" href="#/tournaments"><span class="lv-dot" aria-hidden="true"></span><span><b>Weekly Tournaments</b><small>${lv ? 'Most chips won at the live tables · best slot win' : 'Best slot win of the week'}</small></span><i aria-hidden="true">›</i></a></section>
    ${st.hid('duel') ? '' : `<a class="om-card" href="#/duel"><img src="/assets/ui/trophy.webp" alt="" width="84" height="84" style="object-fit:contain" loading="lazy"><span><b>Slot duel</b><small>Two players, the same slot, 20 spins each. The biggest multiplier wins.</small></span><i aria-hidden="true">›</i></a>`}
    <p class="muted" style="text-align:center;font-size:13px;margin:10px 0">Table games play from your account balance, the same as the slots.</p>${footer()}`;
  $('[data-jump]')?.setAttribute('aria-selected', 'true');
  // r37.15: a round left open in a game that was hidden meanwhile can still be finished from here
  if (st.me() && (st.conf().casino?.hide || []).length) import('./tables/shell.js').then(m => m.tapi('unfinished')).then(j => { const b = $('[data-unfin]'); if (b && j.rows?.length) b.innerHTML = j.rows.map(r => `<a class="lv-banner" href="${esc(r.href)}"><span class="lv-dot" aria-hidden="true"></span><span><b>Finish your round</b><small>${esc(unfName(r.k))}</small></span><i aria-hidden="true">›</i></a>`).join(''); }).catch(() => {});
  onView('click', e => { const j = e.target.closest('[data-jump]'); if (!j) return; $$('[data-jump]').forEach(x => x.setAttribute('aria-selected', String(x === j))); const el = document.getElementById(j.dataset.jump); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 80, behavior: 'smooth' }); });
}

// ---------------- jackpots ----------------
function jackpots() {
  const p = st.pools(), cfg = st.conf().jackpots || JACKPOTS;
  const keys = Object.keys(JACKPOTS).filter(k => cfg[k]?.enabled !== false), grand = keys.reduce((s, k) => s + TIERS.reduce((a, t) => a + (+p[k]?.[t] || 0), 0), 0);
  const TM = t => `<img class="tmed" src="/assets/ui/m/tier-${t}.webp" alt="" width="22" height="22" draggable="false">`;   // r36.49 Canva tier medallions
  view.innerHTML = `${pageTitle('jackpots', 'Jackpots')}
  <div class="jhero"><img src="/assets/games/banners/hero-jackpots.webp" alt="" width="1200" height="675" draggable="false">
    <div class="jhero-t"><small>All jackpots together</small><b class="num goldtext" data-jtotal>${st.fmt(grand)}</b><span>${keys.length} ${keys.length === 1 ? 'jackpot' : 'jackpots'} · ${TIERS.length} prizes each</span></div></div>
  <p class="muted jlead">Every paid spin in Real mode grows the meters and can drop a jackpot at random.</p>
  <div class="jgrid jgrid2">${keys.map(k => { const gs = games().filter(g => g.jackpot === k); return `<section class="jcard jc-${k}">
    <div class="jc-art"><img src="${JACKPOTS[k].art}" alt="" width="1200" height="600" draggable="false">${(cfg[k]?.name || JACKPOTS[k].name) === JACKPOTS[k].name
      ? `<h2 class="jc-title"><img class="jc-logo jc-logo-${k}" src="${JACKPOTS[k].title}" alt="${esc(JACKPOTS[k].name)}" draggable="false"></h2>`   // r36.74: the Canva title; a name the admin changed is written instead
      : `<h2 class="goldtext">${esc(cfg[k]?.name)}</h2>`}</div>
    <div class="meters">${TIERS.map(t => `<div class="meter ${t}"><small>${TM(t)}${t.toUpperCase()}</small><b class="num" data-pool="${k}.${t}">${st.fmt(p[k]?.[t])}</b></div>`).join('')}</div>
    <p class="jc-n">${gs.length ? `${gs.length} ${gs.length === 1 ? 'slot plays' : 'slots play'} for this jackpot` : 'Slots for this jackpot are coming soon.'}</p>
    ${gs.length ? `<div class="rail">${gs.map(g => tile(g)).join('')}</div>` : ''}</section>`; }).join('')}</div>
  <section class="sec card jhow"><h2 style="font-size:20px">How jackpots <span class="goldtext">work</span></h2>
    <div class="jtiers">${TIERS.map(t => `<span>${TM(t)}<b>${t.toUpperCase()}</b></span>`).join('')}</div>
    <ol class="jsteps"><li><img src="/assets/ui/m/grow.webp" alt=""><div><b>The meters grow</b><span>A small part of every Real-mode stake is added to the four meters of the slot's jackpot.</span></div></li>
      <li><img src="/assets/ui/m/drop.webp" alt=""><div><b>A jackpot drops</b><span>Any paid spin can drop one at random, whatever the stake. Free spins and practice rounds can't.</span></div></li>
      <li><img src="/assets/ui/m/rounds.webp" alt=""><div><b>It starts again</b><span>The meter that dropped goes back to its starting value and grows again.</span></div></li></ol></section>
  <section class="sec card" data-jpw><h2 style="font-size:20px">Last jackpot <span class="goldtext">winners</span></h2><div class="muted" data-jpwl>Loading…</div></section>${footer()}`;
  st.api('jpWinners').then(j => {   // r36.39: real drops only, names hidden
    const el = $('[data-jpwl]'); if (!el) return;
    el.outerHTML = j.rows?.length ? `<table class="tbl" data-jpwt><thead><tr><th>When</th><th>Player</th><th>Jackpot</th><th class="r">Won</th></tr></thead><tbody>${j.rows.map(r => `<tr><td>${when(r.at)}</td><td>${esc(r.name)}</td><td><span class="jwt">${r.tier ? `<img class="tmed" src="/assets/ui/m/tier-${esc(r.tier)}.webp" alt="" width="22" height="22">` : ''}<b>${esc(String(r.tier).toUpperCase())}</b></span><br><a href="#/game/${esc(r.game)}" class="muted">${esc(r.title)}</a></td><td class="r num">${st.fmt(r.amount)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted" data-jpwt>No jackpot has dropped yet. The first winner will show here.</p>';
  }).catch(() => { const el = $('[data-jpwl]'); if (el) el.textContent = 'The winners list could not be loaded.'; });
}

// ---------------- champion wheel ----------------
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
function wheel() {
  const a = st.me(), cfg = st.conf().wheel, segs = cfg.segments, VIPS = st.conf().vip;
  const pts = a?.vip || 0, tier = st.tierOf(pts), next = st.nextTier(pts);
  const idx = Math.max(0, VIPS.findIndex(v => v.id === tier.id)), pct = next ? (idx + (pts - tier.at) / (next.at - tier.at)) / (VIPS.length - 1) * 100 : 100;
  const N = segs.length, seg = 360 / N, C = { black: ['#1d1512', '#0a0706'], red: ['#c0222a', '#6e0b10'], gold: ['#ffe58f', '#c98a18'] };
  const pt = (ang, r) => { const t = (ang - 90) * Math.PI / 180; return `${(100 + r * Math.cos(t)).toFixed(2)} ${(100 + r * Math.sin(t)).toFixed(2)}`; };
  const arc = i => `M100 100 L${pt(i * seg - seg / 2, 96)} A96 96 0 0 1 ${pt(i * seg + seg / 2, 96)}Z`;
  const cd = (cfg.cooldownHours || 24) * 36e5, xa = cfg.extraAfter ?? 100, xs = a?.wheelX, xToday = xs?.day === dayKey();
  const extraOk = !!a && xa > 0 && xToday && xs.n >= xa && !xs.used;            // r36: an extra spin after enough paid spins today
  const bought = (a?.wheelBuy || 0) > 0;   // r36.51 spins bought in the VG Coins shop
  const left = a ? (extraOk || bought ? 0 : a.wheel.last + cd - Date.now()) : 0;
  const streak = a ? (a.wheel.lastDay === dayKey() || a.wheel.lastDay === dayKey(new Date(Date.now() - 864e5)) ? a.wheel.streak : 0) : 0;
  const prize = w => w.kind === 'jackpot' ? ['JACKPOT', 'MINI'] : w.kind === 'bonus' ? ['€' + w.value, 'BONUS'] : [String(w.value), 'FREE SPINS'];
  view.innerHTML = `${pageTitle('wheel', 'Champion Wheel')}
  <div class="tiers" aria-label="VIP tier ${esc(tier.name)}"><div class="names">${VIPS.map(v => `<span class="${v.id === tier.id ? 'on' : ''}">${esc(v.name)}</span>`).join('')}</div>
    <div class="track"><i style="width:${pct}%"></i>${VIPS.map((v, k) => `<em style="left:${k / (VIPS.length - 1) * 100}%" class="${k <= idx ? 'on' : ''}"></em>`).join('')}</div><div class="mults">${VIPS.map(v => `<span>${v.mult}x</span>`).join('')}</div></div>
  <p class="muted" style="text-align:center;margin:-6px 0 6px">${a ? `${esc(tier.name)} · bonus prizes x${tier.mult}${next ? ` · ${Math.ceil(next.at - pts).toLocaleString('en-US')} VIP points to ${esc(next.name)}` : ''}` : 'Sign in to spin once every 24 hours.'}</p>
  <div class="streak" aria-label="Daily streak ${streak} of 7">${Array.from({ length: 7 }, (_, k) => `<span class="${k < streak ? 'on' : ''}">${k + 1}</span>`).join('')}</div>
  <div class="wheelbox wb2"><div class="bulbs" data-bulbs></div>
    <div class="wheel" data-wheel><svg viewBox="0 0 200 200" role="img" aria-label="Prize wheel"><defs>${Object.entries(C).map(([k, [c1, c2]]) => `<radialGradient id="wg-${k}" cx="50%" cy="50%" r="60%"><stop offset="35%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient>`).join('')}</defs>
      ${segs.map((w, i) => { const [l1, l2] = prize(w), dark = w.color === 'gold'; return `<path d="${arc(i)}" fill="url(#wg-${w.color})" stroke="#ffe58f" stroke-width="1.2"/>
      <g transform="rotate(${i * seg} 100 100)"><text x="100" y="${w.kind === 'jackpot' ? 30 : 32}" text-anchor="middle" fill="${dark ? '#3a1a00' : '#FFE07D'}" font-family="Oswald,Impact,sans-serif" font-weight="700" font-size="${l1.length > 4 ? 12 : 16}">${esc(l1)}</text>
      <text x="100" y="${w.kind === 'jackpot' ? 42 : 44}" text-anchor="middle" fill="${dark ? '#3a1a00' : '#fff8eb'}" font-family="Oswald,Impact,sans-serif" font-weight="600" font-size="6.5">${esc(l2)}</text></g>`; }).join('')}</svg></div>
    <img class="wrim" src="/assets/wheel/rim.webp" alt="" draggable="false">
    <button class="hub hub2" data-spinw aria-label="Spin the wheel"><img src="/img/logo-sm.webp" alt="" draggable="false"><span>SPIN</span></button>
    <img class="pointer wptr" src="/assets/wheel/pointer.webp" alt="" draggable="false"></div>
  <button class="spinnow" data-spinw>SPIN NOW</button>
  <div class="cooldown num" data-cool aria-live="polite">${a ? (left > 0 ? 'NEXT FREE SPIN IN ' + timeLeft(left) : 'YOUR FREE SPIN IS READY') : 'SIGN IN TO SPIN'}</div>${bought ? `<p class="muted wx" style="text-align:center;margin:4px 0 0">Shop spins ready: ${a.wheelBuy}</p>` : ''}${a && xa > 0 ? `<p class="muted wx" style="text-align:center;margin:4px 0 0">${extraOk ? 'EXTRA SPIN UNLOCKED: you played ' + xa + ' paid spins today' : xToday && xs.used ? 'Extra spin used today' : `Extra spin: ${Math.min(xa, xToday ? xs.n : 0)}/${xa} paid spins today`}</p>` : ''}${a ? '<div class="notifyme" data-notifyme hidden><button class="btn btn-ghost btn-sm" data-notifyon>Notify me when my spin is ready</button></div>' : ''}
  <section class="sec card"><h2 style="font-size:20px">Prizes</h2><p class="muted">Free spins play at ${st.fmt(st.conf().welcome.fsStake)} on any slot. Bonus prizes are multiplied by your VIP tier (x${tier.mult}). JACKPOT pays the current Vegas Jackpot MINI meter. Spin every day to build your streak.</p></section>${footer()}`;
  pushState().then(ps => { const n = $('[data-notifyme]'); if (n && (ps === 'off' || ps === 'install-first')) { n.hidden = false; n.querySelector('button').onclick = async () => { if (await enablePush()) n.hidden = true; }; } });
  let spinning = false, rot = 0;
  const btns = $$('[data-spinw]');
  const setReady = ready => btns.forEach(b => b.classList.toggle('wait', !ready));
  setReady(!a || left <= 0);
  if (a && left > 0) { const t = setInterval(() => { const l = st.me() ? st.me().wheel.last + cd - Date.now() : 0; const c = $('[data-cool]'); if (!c) return; c.textContent = l > 0 ? 'NEXT FREE SPIN IN ' + timeLeft(l) : 'YOUR FREE SPIN IS READY'; if (l <= 0) { setReady(true); clearInterval(t); } }, 1000); later(() => clearInterval(t)); }
  const spinIt = async () => {
    if (spinning) return;
    const a = st.me();
    if (!a) return askLogin('Sign in or create a free account to spin the Champion Wheel once every 24 hours.', '#/wheel');
    const x2 = a.wheelX, ok2 = xa > 0 && x2?.day === dayKey() && x2.n >= xa && !x2.used;
    const l = ok2 || (a.wheelBuy || 0) > 0 ? 0 : a.wheel.last + cd - Date.now();
    if (l > 0) { toast('Next free spin in ' + timeLeft(l), 'red'); return; }
    spinning = true; setReady(false);
    let r;
    try { r = await st.api('wheel'); } catch (e) { spinning = false; setReady(true); toast(e.message, 'red'); return; }
    $('[data-bulbs]').classList.add('blink');
    const target = ((360 - r.index * seg) % 360 + 360) % 360;
    rot += 360 * 6 + ((target - rot % 360) % 360 + 360) % 360 + (Math.random() - .5) * seg * .5;
    $('[data-wheel]').style.transform = `rotate(${rot}deg)`;
    const tick = setInterval(() => sfx.wheel(), 120); later(() => clearInterval(tick));
    setTimeout(() => clearInterval(tick), 4800);
    setTimeout(() => {
      spinning = false;
      $('[data-bulbs]')?.classList.remove('blink'); confetti(); sfx.jackpot(); shell();
      const msg = r.seg.kind === 'fs' ? `${r.value} FREE SPINS` : r.seg.kind === 'bonus' ? `${st.fmt(r.value)} BONUS` : `MINI JACKPOT ${st.fmt(r.value)}`;
      modal('You won!', `<p style="text-align:center;font:800 38px/1.1 var(--fd)" class="goldtext">${msg}</p><p class="muted" style="text-align:center">${r.seg.kind === 'bonus' && r.mult > 1 ? `VIP x${r.mult} applied. ` : ''}Added to your account. Streak: day ${st.me().wheel.streak} of 7.</p><a class="btn btn-gold btn-block" href="#/slots" data-close>Play slots</a>`, null, () => routeBase() === '#/wheel' && render());
    }, 5600);
  };
  btns.forEach(b => b.addEventListener('click', spinIt));
}

// ---------------- missions ----------------
function missions() {
  let tab = sessionStorage.getItem('vg-mtab') || 'available';
  const list = st.conf().missions, joined = list.some(m => m.on && st.me() && st.missionState(st.me(), m).status === 'active');
  view.innerHTML = `${pageTitle('missions', 'Missions')}
    <div class="tabsbar" role="tablist">${['available', 'active', 'complete', 'expired', 'history'].map(t => `<button role="tab" data-tab="${t}">${t === 'complete' ? 'Completed' : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    ${badgesHtml()}<div data-list></div>${footer()}`;
  const paint = () => {
    const a = st.me();
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    const rows = list.map(m => ({ m, s: a ? st.missionState(a, m) : { status: 'available', progress: 0 } })).filter(x => x.s.status === tab);
    $('[data-list]').innerHTML = rows.length ? rows.map(({ m, s }) => {
      const pct = Math.min(100, s.progress / m.goal * 100), end = s.started ? s.started + m.hours * 36e5 : 0;
      const btn = s.status === 'available' ? `<button class="btn btn-gold" data-opt="${m.id}">Opt in</button>`
        : s.status === 'active' ? `<a class="btn btn-red" href="${m.link || (m.game || m.games ? '#/game/' + (m.game || m.games[0]) : '#/slots')}">Play</a>`
        : s.status === 'complete' ? `<button class="btn btn-gold" data-claim="${m.id}">Claim</button>` : '';
      return `<article class="mcard"><div class="mtop"><img src="${art(m.icon)}" alt=""><div><h3>${esc(m.title)}</h3><p>${esc(m.text)}</p></div>
        <div class="reward"><b class="goldtext">${m.reward.kind === 'fs' ? m.reward.value : '€' + m.reward.value}</b><small>${m.reward.kind === 'fs' ? 'FREE SPINS' : 'BONUS'}</small></div></div>
        <div class="mbot"><div>${m.goal <= 10 ? `<div class="pips">${Array.from({ length: m.goal }, (_, k) => `<span class="${k < s.progress ? 'on' : ''}">${k + 1}</span>`).join('')}</div>` : `<div class="pbar"><i style="width:${pct}%"></i><span>${m.type === 'wager' ? st.fmt(s.progress) + ' / ' + st.fmt(m.goal) : s.progress + ' / ' + m.goal}</span></div>`}
          <div class="timer" ${s.status === 'active' ? `data-end="${end}"` : ''}>${s.status === 'active' ? 'ENDS IN ' + timeLeft(end - Date.now()) : s.status === 'available' ? `${m.hours >= 48 ? m.hours / 24 + ' DAYS' : m.hours + ' HOURS'} TO COMPLETE` : s.status === 'history' ? 'CLAIMED ' + when(s.claimed) : s.status === 'expired' ? 'EXPIRED' : 'READY TO CLAIM'}</div></div>${btn}</div></article>`;
    }).join('') : `<div class="empty">${{ available: 'You have joined every mission.', active: 'No active missions. Opt in from Available.', complete: 'No completed missions waiting.', expired: 'No expired missions.', history: 'Claimed missions show up here.' }[tab]}</div>`;
  };
  onView('click', async e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; sessionStorage.setItem('vg-mtab', tab); paint(); }
    const o = e.target.closest('[data-opt]');
    if (o) {
      if (!st.me()) return askLogin('Sign in to join missions and win free spins and bonuses.', '#/missions');
      try { await busyBtn(o, () => st.api('mission', { id: o.dataset.opt, step: 'opt' })); toast('Mission started. Good luck!'); tab = 'active'; paint(); } catch (err) { toast(err.message, 'red'); }
    }
    const c = e.target.closest('[data-claim]');
    if (c) { try { await busyBtn(c, () => st.api('mission', { id: c.dataset.claim, step: 'claim' })); confetti(); sfx.coin(); toast('Reward added to your account.'); shell(); paint(); } catch (err) { toast(err.message, 'red'); } }
  });
  const t = setInterval(() => $$('[data-end]').forEach(el => { el.textContent = 'ENDS IN ' + timeLeft(+el.dataset.end - Date.now()); }), 1000); later(() => clearInterval(t));
  paint();
  if (joined) st.api('missionSync').then(r => { if (r.account && view.querySelector('[data-list]')) paint(); }).catch(() => {});   // r37.19: rounds at the tables and in the instant games since the last look
}

// ---------------- VIP ----------------
function vip() {
  const a = st.me(), pts = a?.vip || 0, tier = st.tierOf(pts), next = st.nextTier(pts), VIPS = st.conf().vip;
  view.innerHTML = `${pageTitle('vip', 'VIP Club')}
    <div class="card" style="text-align:center"><p class="muted" style="margin:0">Your tier</p><p style="font:800 40px/1.1 var(--fd);margin:4px 0" class="goldtext">${a ? esc(tier.name).toUpperCase() : 'GUEST'}</p>
    <p class="muted">${a ? `${Math.floor(pts).toLocaleString('en-US')} VIP points${next ? ` · ${Math.ceil(next.at - pts).toLocaleString('en-US')} to ${esc(next.name)}` : ' · top tier reached'}` : 'Sign in and play in Real mode to earn VIP points.'}</p>
    ${next ? `<div class="bar"><i style="width:${Math.min(100, (pts - tier.at) / (next.at - tier.at) * 100)}%"></i></div>` : ''}</div>
    ${levelCardHtml()}<div data-perks></div>
    <div class="card"><table class="tbl"><thead><tr><th>Tier</th><th>Points</th><th class="r">Wheel bonus</th></tr></thead><tbody>
    ${VIPS.map(v => `<tr${v.id === tier.id && a ? ' style="color:var(--gold-2)"' : ''}><td><b>${esc(v.name)}</b></td><td>${v.at.toLocaleString('en-US')}+</td><td class="r">x${v.mult}</td></tr>`).join('')}</tbody></table>
    <p class="muted" style="font-size:13px">You earn 1 VIP point for every €1 staked in Real mode. Free spins don't earn points.</p></div>
    <a class="btn btn-gold btn-block" href="#/wheel" style="margin-top:14px">Spin the Champion Wheel</a>${footer()}`;
  import('./perks.js').then(m => m.perksCard($('[data-perks]', view))).catch(() => {});   // r37.14
  wireLevelCard(view);
}

// ---------------- auth ----------------
// r36.99 a new password through a link sent by email (only when the owner has switched the mail service on)
function forgotBox() {
  modal('Reset your password', `<form data-fg novalidate><p class="muted">Write the email of your account. If we know it, a link arrives in a few minutes. It works once, for 30 minutes.</p><label class="lbl" for="fgm">Email</label><input class="inp" id="fgm" type="email" autocomplete="email" required><div class="err" role="alert" data-fge></div><button class="btn btn-gold btn-block" type="submit">Send the link</button></form>`, (b, close) => {
    $('[data-fg]', b).onsubmit = async e => { e.preventDefault(); const bt = $('[type=submit]', b); try { await busyBtn(bt, () => st.api('forgot', { email: $('#fgm', b).value })); b.innerHTML = '<p>If this email belongs to an account, the link is on its way. Look in Spam too.</p><button class="btn btn-gold btn-block" data-close>OK</button>'; } catch (err) { $('[data-fge]', b).textContent = err.message; } };
  });
}
function resetPage(q) {
  const token = q.get('t') || ''; if (token) history.replaceState(null, '', location.pathname + location.search + '#/reset');   // the link does not stay in the address bar or the history
  const eye = id => `<button type="button" data-eye="${id}" aria-label="Show password">${I.eye}</button>`;
  view.innerHTML = `<div class="narrow authpage"><div class="auth-hero"><img src="img/logo.webp" alt="Vegas Games"></div><h1 class="auth-t">New password</h1><form data-rs novalidate class="authform"><label class="field">${I.lock}<span class="sr">New password</span><input id="rp" type="password" autocomplete="new-password" placeholder="New password" required>${eye('rp')}</label><p class="muted" style="font-size:13px;margin:0">At least 8 characters, 1 number and 1 uppercase letter. Every device signed in to the account is signed out.</p><div class="err" role="alert" data-rse></div><button class="btn btn-red btn-block btn-lg" type="submit">Save the new password</button></form></div>`;
  $$('[data-eye]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; });
  $('[data-rs]').onsubmit = async e => { e.preventDefault(); try { await busyBtn($('[type=submit]', e.target), () => st.api('resetPw', { token, password: $('#rp').value })); toast('Password saved. Sign in with it now.'); goReplace('#/auth'); } catch (err) { $('[data-rse]').textContent = err.message; } };
}
function auth(q) {
  if (st.me()) return goReplace(q.get('next') || '#/menu');   // replace: Back must not land here and bounce forward
  let tab = q.get('tab') === 'register' ? 'register' : 'login', needPin = false, needCode = false;
  if (/^[A-Za-z0-9_]{3,20}$/.test(q.get('ref') || '')) { sessionStorage.setItem('vg-ref', q.get('ref')); tab = 'register'; }   // r36.46 invite link
  const next = q.get('next') || '#/';
  const eye = id => `<button type="button" data-eye="${id}" aria-label="Show password">${I.eye}</button>`;
  const paint = () => {
    view.innerHTML = `<div class="narrow authpage"><div class="auth-hero"><img src="img/logo.webp" alt="Vegas Games"></div>
    ${tab === 'register' ? pageTitle('create', 'Create Account') : pageTitle('signin', 'Sign In')}
    <p class="muted" style="text-align:center;margin:-4px 0 14px">${tab === 'register' ? signupText() : 'Access your Vegas Games account'}</p>
    <form data-form novalidate class="authform">${tab === 'register' ? `
      <label class="field">${I.user}<span class="sr">Username</span><input name="username" autocomplete="username" placeholder="Username" required></label>
      <label class="field">${I.chat}<span class="sr">Email</span><input name="email" type="email" autocomplete="email" placeholder="Email" required></label>
      <label class="field">${I.lock}<span class="sr">Password</span><input id="pw" name="password" type="password" autocomplete="new-password" placeholder="Password" required>${eye('pw')}</label>
      <label class="field">${I.lock}<span class="sr">Confirm password</span><input id="pw2" name="confirm" type="password" autocomplete="new-password" placeholder="Confirm Password" required>${eye('pw2')}</label>
      <div class="checks v" data-checks></div>
      <label class="field fdob">${I.cal || I.user}<span class="flab">Date of birth</span><input name="dob" type="date" autocomplete="bday" min="1900-01-01" required></label>
      <label class="cb"><input type="checkbox" name="adult"><span>I am 18+ and agree to the <a href="#/page/terms" style="color:var(--gold-1)">Terms &amp; Conditions</a> and <a href="#/page/privacy" style="color:var(--gold-1)">Privacy Policy</a>.</span></label>`
      : `<label class="field">${I.user}<span class="sr">Username</span><input name="username" autocomplete="username" placeholder="Username" required></label>
      <label class="field">${I.lock}<span class="sr">Password</span><input id="pw" name="password" type="password" autocomplete="current-password" placeholder="Password" required>${eye('pw')}</label>
      ${needPin ? `<label class="field">${I.shield}<span class="sr">6-digit login PIN</span><input id="pin" name="pin" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6-digit login PIN"></label>` : ''}${needCode ? `<label class="field">${I.shield}<span class="sr">Code from your phone</span><input id="cd" name="code" maxlength="12" autocomplete="one-time-code" placeholder="Code from your phone"></label>` : ''}`}
      <div class="err" role="alert" data-err></div>
      <button class="btn btn-red btn-block btn-lg" type="submit">${tab === 'register' ? 'Create Account' : 'Sign In'}</button></form>${tab === 'login' ? '<div class="pkbox" data-pkbox></div>' : ''}
    <div class="or"><span>${tab === 'register' ? 'Already a member?' : 'New to Vegas Games?'}</span></div>
    <button class="btn btn-ghost btn-block btn-lg" data-switch>${tab === 'register' ? 'Sign In' : 'Create Account'}</button>
    ${tab === 'login' ? `<p class="muted" style="text-align:center;font-size:13px">Forgot your password? ${st.conf().mailReset ? '<button type="button" data-forgot style="color:var(--gold-1);min-height:44px">Get a link by email</button>' : 'Contact <button data-chat style="color:var(--gold-1)">support</button> to reset it.'}</p>` : ''}
    <p class="notice" style="margin-top:14px">${cashOpen() ? '<b>Real money.</b> Deposits and withdrawals are in your Wallet. Sign-up gifts and Bonus can be played, not withdrawn.' : '<b>Real balance in EUR.</b> Deposits are not open right now. Sign-up gifts and Bonus can be played, not withdrawn.'}</p></div>`;
    if ($('[data-pkbox]')) PKC().then(m => { const x = $('[data-pkbox]'); if (x) m.signInButton(x, () => { toast('Welcome back!'); goReplace(next); }, t => { const e = $('[data-err]'); if (e) e.textContent = t; }); }).catch(() => {});
    $('[data-forgot]')?.addEventListener('click', forgotBox);
    $('[data-switch]').onclick = () => { tab = tab === 'register' ? 'login' : 'register'; needPin = needCode = false; paint(); };
    $$('[data-eye]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; });
    const checks = () => { const p = $('#pw').value, c = st.pwChecks(p), m = !!p && p === $('#pw2').value, row = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</span>`; $('[data-checks]').innerHTML = row(c.len, 'At least 8 characters') + row(c.mix, 'A mix of letters and numbers') + row(c.up, 'One uppercase letter') + row(m, 'Passwords must match'); };
    if (tab === 'register') { checks(); $('#pw').oninput = checks; $('#pw2').oninput = checks; }
    $('[data-form]').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true; $('[data-err]').textContent = '';
      try {
        if (tab === 'register') { await st.register({ email: f.email.value, username: f.username.value, password: f.password.value, confirm: f.confirm.value, adult: f.adult.checked, dob: f.dob.value, ref: sessionStorage.getItem('vg-ref') || undefined }); toast('Account created. Welcome to Vegas Games!'); confetti(); }
        else { await st.login({ username: f.username.value, password: f.password.value, pin: f.pin?.value, code: f.code?.value }); toast('Welcome back!'); }
        goReplace(next);
      } catch (err) {
        btn.disabled = false;
        if ((err.needPin && !needPin) || (err.code === 'need2' && !needCode)) { const c2 = err.code === 'need2'; if (c2) needCode = true; else needPin = true; const u = f.username.value, p = f.password.value, n = f.pin?.value; paint(); view.querySelector('[name=username]').value = u; $('#pw').value = p; if (n) $('#pin').value = n; $(c2 ? '#cd' : '#pin').focus(); }
        $('[data-err]').textContent = err.message;
      }
    };
  };
  paint();
}

// ---------------- account ----------------
// VIP cashback card: last week's net loss times the tier rate, paid once as Bonus (the server decides and pays)
function cashbackCard(a, tier) {
  const rate = CASHBACK[tier.id] || 0, mon = t => { const d = new Date(Math.floor(t / 864e5) * 864e5); return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); }, wk = mon(Date.now()), pw = mon(Date.now() - 7 * 864e5), p = [a.cb, a.cbPrev].find(x => x && x.wk === pw && wk !== pw) || null;
  const loss = p ? Math.max(0, p.out - p.in) : 0, due = Math.min(loss * rate, CASHBACK_CAP), open = p && !p.claimed && due > 0;
  return `<div class="card cbk"><img class="hero-bn" src="/assets/games/banners/banner-vip.webp" alt="" width="800" height="450" draggable="false" loading="lazy"><h2 style="font-size:19px;margin:0">VIP cashback</h2>
    <p class="muted" style="margin:4px 0 8px;font-size:14px">${rate ? `${tier.name} gets back ${Math.round(rate * 100)}% of last week's net loss as Bonus, up to ${st.fmt(CASHBACK_CAP)}.` : 'Reach Pro to get a share of last week\'s net loss back as Bonus every week.'}</p>
    ${open ? `<button class="btn btn-gold btn-block" data-cbk>Claim ${st.fmt(due)}</button>` : `<div class="muted" style="font-size:14px">${p?.claimed ? 'Last week\'s cashback is claimed.' : 'Nothing to claim right now. A new week starts on Monday.'}</div>`}</div>
  <div class="card" style="display:flex;align-items:center;gap:10px"><div class="grow" style="flex:1"><b>Tournament alerts</b><div class="muted" style="font-size:13px">A message when a prize is waiting and on the last day of the week. Needs notifications turned on.</div></div><button class="chip" data-tpush aria-pressed="${a.tourPush !== false}">${a.tourPush !== false ? 'On' : 'Off'}</button></div>`;
}
// r37.19: my stats live in stats.js (charts), loaded when the page opens
const myStats = () => import('./stats.js').then(m => m.statsPage(view, { byId, footer }));
// r36.51 Today's rewards: what the player can collect right now (wheel, daily bonus, finished missions, level bonus,
// gift calendar). Shown as a count on the Menu tab and as a card at the top of the Menu page.
function todayRewards(a) {
  if (!a) return [];
  const c = st.conf(), now = Date.now(), today = new Date().toISOString().slice(0, 10), out = [];
  const w = c.wheel || {}, cd = (w.cooldownHours || 24) * 36e5, xa = w.extraAfter ?? 100, xs = a.wheelX;
  if (a.wheel && (a.wheel.last + cd <= now || (xa > 0 && xs?.day === today && xs.n >= xa && !xs.used) || (a.wheelBuy || 0) > 0)) out.push({ k: 'wheel', img: '/img/skin/cat-wheel.webp', t: 'Wheel spin', href: '#/wheel' });
  if ((a.daily || {}).lastDay !== today) out.push({ k: 'daily', img: '/img/daily/crown.png', t: 'Daily bonus', href: '#/menu' });
  const done = (c.missions || []).filter(m => { const x = a.missions?.[m.id]; return x && !x.claimed && x.progress >= m.goal; }).length;
  if (done) out.push({ k: 'missions', img: '/img/skin/cat-missions.webp', t: done === 1 ? 'Mission reward' : `${done} mission rewards`, href: '#/missions' });
  if (canClaim() && dailyAmount() > 0) out.push({ k: 'level', img: '/assets/ui/m/grow.webp', t: 'Level bonus', href: '#/menu' });
  if (c.calendar?.on && a.cal?.last !== new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Bucharest' })) out.push({ k: 'gift', img: '/assets/ui/gift/closed.webp', t: 'Daily gift', href: '#/' });
  return out;
}
function rewardsCard(a) {
  const r = todayRewards(a); if (!r.length) return '';
  return `<div class="card rwcard"><h3><img src="/assets/shop/chest.webp" alt="" width="28" height="28" draggable="false"> Collect today <span class="rwn">${r.length}</span></h3><div class="rwrow">${r.map(x => `<a href="${x.href}" data-rw="${x.k}"><img src="${x.img}" alt="" width="40" height="40" draggable="false"><span>${esc(x.t)}</span></a>`).join('')}</div></div>`;
}
function wireRewards(root) {
  root.querySelector('[data-rw="daily"]')?.addEventListener('click', e => { e.preventDefault(); dailyShown = false; try { sessionStorage.removeItem('vg-daily'); } catch {} maybeDaily(); });
  root.querySelector('[data-rw="level"]')?.addEventListener('click', e => { e.preventDefault(); root.querySelector('[data-lvlcard]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}

// r36.51 VG Coins shop
function shopPage() {
  const a = st.me(), sh = st.conf().shop || {};
  if (!sh.on) { view.innerHTML = `<div class="narrow">${backHead('VG Coins shop')}<div class="card" style="text-align:center"><p>The shop is closed right now.</p><a class="btn btn-gold" href="#/">Back to the lobby</a></div></div>`; return; }
  const owned = new Set(a.frames || []);
  const gives = x => x.kind === 'fs' ? `Each spin at ${st.fmt(st.conf().welcome.fsStake)}` : x.kind === 'bonus' ? `${st.fmt(x.value)} Bonus` : x.kind === 'wheel' ? 'One more Champion Wheel spin' : x.kind === 'chest' ? '5, 10 or 20 free spins, or a wheel spin' : 'Avatar frame';
  view.innerHTML = `<div class="narrow shop">${backHead('VG Coins shop')}
    <div class="card shop-h"><img src="/assets/shop/coin.webp" alt="" width="64" height="64" draggable="false"><div><small class="muted">Your coins</small><b class="num goldtext" data-coins>${(a.coins || 0).toLocaleString('en-US')}</b></div><img src="/assets/shop/bag.webp" alt="" width="64" height="64" draggable="false"></div>
    <p class="muted shop-how">Earn ${sh.perEuro > 0 ? `${sh.perEuro} coin${sh.perEuro === 1 ? '' : 's'} for every €1 you stake` : ''}${sh.perEuro > 0 && sh.perMission > 0 ? ' and ' : ''}${sh.perMission > 0 ? `${sh.perMission} coins for each mission you claim` : ''}. Coins have no cash value.</p>
    <div class="shop-grid">${(sh.items || []).map(x => { const have = x.kind === 'frame' && owned.has(x.value), on = x.kind === 'frame' && a.frame === x.value;
      return `<div class="card shop-it${x.kind === 'frame' ? ' fr' : ''}"><div class="shop-im">${x.kind === 'frame' ? `<span class="tframe shopfr">${avatar(a)}<img class="tring" src="/assets/shop/${esc(x.img)}.webp" alt="" draggable="false"></span>` : `<img src="/assets/shop/${esc(x.img)}.webp" alt="" width="84" height="84" draggable="false">`}</div>
        <b>${esc(x.name)}</b><small class="muted">${esc(gives(x))}</small>
        ${have ? `<button class="btn btn-ghost btn-sm" data-wear="${on ? '' : esc(x.value)}">${on ? 'Take off' : 'Wear'}</button>` : `<button class="btn btn-gold btn-sm" data-buy="${esc(x.id)}" ${(a.coins || 0) < x.price ? 'aria-disabled="true"' : ''}><img src="/assets/shop/coin.webp" alt="" width="22" height="22"> ${x.price.toLocaleString('en-US')}</button>${(a.coins || 0) < x.price ? `<small class="shop-need">${(x.price - (a.coins || 0)).toLocaleString('en-US')} more coins needed</small>` : ''}`}</div>`; }).join('')}</div>${footer()}</div>`;
  view.querySelector('.shop').addEventListener('click', async e => {
    const b = e.target.closest('[data-buy]'), w = e.target.closest('[data-wear]');
    if (w) { try { await st.api('profile', { frame: w.dataset.wear }); shell(); shopPage(); } catch (er) { toast(er.message, 'red'); } return; }
    if (!b) return;
    const it = sh.items.find(x => x.id === b.dataset.buy); if (!it) return;
    if ((st.me().coins || 0) < it.price) { toast(`You need ${(it.price - (st.me().coins || 0)).toLocaleString('en-US')} more coins.`, 'red'); return; }
    if (!await confirmBox('Buy ' + it.name + '?', `This costs ${it.price.toLocaleString('en-US')} VG Coins.`, 'Buy')) return;
    try {
      const j = await busyBtn(b, () => st.api('shopBuy', { id: it.id }));
      const g = j.got; confetti();
      toast(g.kind === 'fs' ? `+${g.value} free spins` : g.kind === 'wheel' ? '+1 wheel spin: open the Champion Wheel' : g.kind === 'bonus' ? `+${st.fmt(g.value)} Bonus` : 'New frame on your avatar');
      shell(); shopPage();
    } catch (er) { toast(er.message, 'red'); }
  });
}

function menu() {
  const a = st.me();
  const infoLinks = newsCard() + `<a href="#/account/language"><img class="mic" src="/assets/ui/m/lang.webp" alt="" width="34" height="34" draggable="false">${t('menu.language')}<span class="muted mlang">${LANGS.find(l => l[0] === lang())[1]}</span><span class="chev">${I.chev}</span></a><a href="#/page/faq"><img class="mic" src="/assets/ui/m/help.webp" alt="" width="34" height="34" draggable="false">Help &amp; FAQ<span class="chev">${I.chev}</span></a><a href="#/page/responsible"><img class="mic" src="/assets/ui/m/rg.webp" alt="" width="34" height="34" draggable="false">${t('menu.rg')}<span class="chev">${I.chev}</span></a><a href="#/page/terms"><img class="mic" src="/assets/ui/m/terms.webp" alt="" width="34" height="34" draggable="false">Terms &amp; conditions<span class="chev">${I.chev}</span></a><a href="#/page/privacy"><img class="mic" src="/assets/ui/m/privacy.webp" alt="" width="34" height="34" draggable="false">Privacy policy<span class="chev">${I.chev}</span></a><button data-chat><img class="mic" src="/assets/ui/m/support.webp" alt="" width="34" height="34" draggable="false">Contact support<span class="chev">${I.chev}</span></button>`;
  if (!a) {
    view.innerHTML = `<div class="narrow"><div class="card" style="text-align:center"><img src="img/logo-sm.webp" alt="" class="m-logo"><h1 style="font-size:24px;margin-top:8px">Join Vegas Games</h1>
      <p class="muted">Register free and get EUR to play, daily wheel spins and missions.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><a class="btn btn-ghost" href="#/auth">Sign In</a><a class="btn btn-red" href="#/auth?tab=register">Create Account</a></div></div>
      ${levelCardHtml()}${a11yCardHtml()}${appCard('menu')}<div class="card list">${infoLinks}</div>${footer()}</div>`;
    wireLevelCard(view); wireA11yCard(view);
    return;
  }
  const tier = st.tierOf(a.vip), n = st.unread();
  view.innerHTML = `<div class="narrow">
    <div class="profile-h mprof"><span class="tframe${a.frame ? ' shopfr' : ''}">${avatar(a)}<img class="tring" src="${a.frame ? `/assets/shop/frame-${esc(a.frame)}.webp` : `/assets/ui/${frameFor(Object.keys(TFRAME).indexOf(tier.id), TFRAME[tier.id] || 'frame-bronze')}.webp`}" alt="" draggable="false"></span><div><span class="tierchip"><img class="uic" src="/assets/ui/vip.webp" alt="" draggable="false"> ${esc(tier.name)}</span><h1>${esc(a.display)}</h1><span class="muted">@${esc(a.username)} · Member since ${new Date(a.created).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span>
      <a class="balchip" href="#/wallet">${I.wallet} ${t('menu.balance')}: <b class="num">${st.fmt(st.total(a))}</b></a>${st.EYE()}</div></div>
    <div class="acts2"><a class="btn btn-gold" href="#/wallet" data-gotab="deposit">${t('c.tabDeposit')}</a><a class="btn btn-dark" href="#/wallet" data-gotab="withdraw">${t('c.tabWithdraw')}</a></div>
    ${rewardsCard(a)}
    ${st.conf().shop?.on ? `<a class="card coinbar" href="#/shop"><img src="/assets/shop/coin.webp" alt="" width="44" height="44" draggable="false"><span><b class="num">${(a.coins || 0).toLocaleString('en-US')} VG Coins</b><small>Open the shop: free spins, wheel spins, frames</small></span><img src="/assets/shop/bag.webp" alt="" width="40" height="40" draggable="false"></a>` : ''}
    <div class="tiles4"><a href="#/wallet"><img src="/img/skin/wallet.webp" alt="" draggable="false">${t('nav.wallet')}</a><a href="#/missions"><img src="/img/skin/cat-missions.webp" alt="" draggable="false">${t('nav.missions')}</a><a href="#/wheel"><img src="/img/skin/cat-wheel.webp" alt="" draggable="false">${t('nav.wheel')}</a><a href="#/notifications"><img src="/img/skin/bell.webp" alt="" draggable="false">${t('menu.inbox')}${n ? `<span class="dot">${n}</span>` : ''}</a></div>
    <details class="card fold" data-lvfold${cashbackCard(a, tier).includes('data-cbk') ? ' open' : ''}><summary>Level, cashback and app</summary>${levelCardHtml()}${cashbackCard(a, tier)}${a11yCardHtml()}${appCard('menu')}</details>
    <div class="card list biglist mlist"><h3 class="mlist-h">My account</h3>
      <a href="#/wallet"><img class="mic" src="/img/skin/wallet.webp" alt="" width="34" height="34" draggable="false">${t('nav.wallet')}<span class="chev">${I.chev}</span></a>
      <a href="#/slots?cat=fav"><img class="mic" src="/assets/ui/m/fav.webp" alt="" width="34" height="34" draggable="false">${t('menu.favorites')}<span class="chev">${I.chev}</span></a>
      <a href="#/rounds"><img class="mic" src="/assets/ui/m/rounds.webp" alt="" width="34" height="34" draggable="false">Last 20 rounds<span class="chev">${I.chev}</span></a>
      ${st.hid('duel') ? '' : `<a href="#/duel"><img class="mic" src="/assets/ui/trophy.webp" alt="" width="34" height="34" draggable="false">Slot duel<span class="chev">${I.chev}</span></a>`}
      <a href="#/wins"><img class="mic" src="/img/skin/album.webp" alt="" width="34" height="34" draggable="false">My best wins<span class="chev">${I.chev}</span></a>
      <a href="#/symbols"><img class="mic" src="/img/skin/cat-fruits.webp" alt="" width="34" height="34" draggable="false">${lang() === 'ro' ? 'Albumul de simboluri' : 'Symbol album'}<span class="chev">${I.chev}</span></a>
      <a href="#/stats"><img class="mic" src="/assets/ui/m/stats.webp" alt="" width="34" height="34" draggable="false">My stats<span class="chev">${I.chev}</span></a>${st.conf().refer?.on ? `<a href="#/invite"><img class="mic" src="/assets/ui/m/invite.webp" alt="" width="34" height="34" draggable="false">Invite a friend<span class="chev">${I.chev}</span></a>` : ''}
      <a href="#/account/history"><img class="mic" src="/assets/ui/m/history.webp" alt="" width="34" height="34" draggable="false">${t('menu.history')}<span class="chev">${I.chev}</span></a>
      <a href="#/account/bonuses"><img class="mic" src="/assets/ui/gift.webp" alt="" width="34" height="34" draggable="false">My bonuses<span class="chev">${I.chev}</span></a>
      <a href="#/account/limits"><img class="mic" src="/assets/ui/m/rg.webp" alt="" width="34" height="34" draggable="false">${t('menu.rg')}<span class="chev">${I.chev}</span></a>
      <a href="#/account/details"><img class="mic" src="/assets/ui/m/profile.webp" alt="" width="34" height="34" draggable="false">${t('menu.profile')}<span class="chev">${I.chev}</span></a>
      <a href="#/account/verification"><img class="mic" src="/assets/ui/m/verify.webp" alt="" width="34" height="34" draggable="false">${t('menu.verification')}<span class="chev">${I.chev}</span></a>
      <a href="#/account/security"><img class="mic" src="/assets/ui/m/security.webp" alt="" width="34" height="34" draggable="false">${t('menu.security')}<span class="chev">${I.chev}</span></a>
      <a href="#/vip"><img class="mic" src="/assets/ui/m/vip.webp" alt="" width="34" height="34" draggable="false">${t('nav.vip')}<span class="chev">${I.chev}</span></a></div>
    <div class="card list mlist"><h3 class="mlist-h">Help &amp; settings</h3>${infoLinks}<button data-logout><img class="mic" src="/assets/ui/m/logout.webp" alt="" width="34" height="34" draggable="false">${t('nav.logout')}</button></div>${footer()}</div>`;
  wireLevelCard(view, () => shell()); wireA11yCard(view); wireRewards(view);
  $$('[data-gotab]').forEach(b => b.addEventListener('click', () => sessionStorage.setItem(DEP_TAB, b.dataset.gotab)));
  $('[data-tpush]')?.addEventListener('click', async e => { try { const r = await st.api('pushPrefs', { tour: a.tourPush === false }); a.tourPush = r.tour; render(); } catch (err) { toast(err.message, 'red'); } });
  $('[data-cbk]')?.addEventListener('click', async e => { e.target.disabled = true; try { const r = await st.api('cashback'); if (r.account) st.state().account = r.account; toast(`Cashback ${st.fmt(r.claimed)} added to your Bonus.`); render(); } catch (err) { toast(err.message, 'red'); e.target.disabled = false; } });
}
const backHead = (title, to = '#/menu') => `<div class="backhead"><a href="${to}" aria-label="Back" class="bkimg"><img src="/img/header/inapoi.webp" alt="" draggable="false"></a><h1>${title}</h1></div>`;

// ---------------- wallet / cashier: Deposit · Withdraw · My requests ----------------
// Cash comes only from approved deposits (no free top-up). Withdrawable Cash, Bonus, play money and the amount
// reserved for withdrawals are shown apart. Every +€ in the app opens this page.
const DEP_TAB = 'vg-wtab2';
let depState = null;   // answer of `dep`: cashier settings, open deposit, recent deposits and withdrawals, account
const errText = e => {
  if (!e) return '';
  if (st.offline(e)) return t('d.offline');
  if (!e.code) return e.message;
  const p = { ...(e.p || {}) };
  const m = c => st.fmt(c / 100);
  if (p.minCents != null) p.min = m(p.minCents);
  if (p.maxCents != null) p.max = m(p.maxCents);
  if (p.limCents != null) p.lim = m(p.limCents);
  if (p.eligCents != null) p.elig = m(p.eligCents);
  if (Array.isArray(p.cents)) p.list = p.cents.map(m).join(', ');
  if (p.period) p.period = t('p.' + p.period);
  if (Array.isArray(p.list) && e.code === 'no_method') p.missing = p.list.map(k => t('miss.' + k)).join(', ');
  if (p.s) p.state = t('s.' + p.s);
  const k = 'e.' + e.code; const out = t(k, p); return out === k ? e.message : out;
};
const sKey = (x) => x.kind === 'wd' ? ({ pending: 's.pending', approved: 's.approvedWd', paid: 's.paid', rejected: 's.rejected' }[x.status] || 's.' + x.status) : 's.' + x.status;
const stBadge = x => `<span class="dstate ds-${x.kind === 'wd' && x.status === 'approved' ? 'review' : x.status}">${t(sKey(x))}</span>`;
const histLabel = (h, kind) => kind === 'wd' ? t({ pending: 'h.pending', approved: 'h.approvedWd', paid: 'h.paid', rejected: 'h.rejectedWd' }[h.to] || 'h.' + h.to)
  : h.to === 'awaiting' ? t('h.created') : h.to === 'cancelled' ? t('h.cancelled') : h.to === 'review' ? (h.from === 'clarify' ? t('h.reply') : t('h.sent')) : t('h.' + h.to);
const copyBtn = (v, label) => `<button class="btn btn-sm btn-dark cpy" data-copy="${esc(v)}" aria-label="${esc(t('d.copy') + ' ' + label)}">${t('d.copy')}</button>`;
const ibanFmt = v => String(v || '').replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
const ibanMask = v => { const x = String(v || '').replace(/\s/g, '').toUpperCase(); return x.length > 8 ? `${x.slice(0, 4)} •••• ${x.slice(-4)}` : x; };
const idem = k => { let v = sessionStorage.getItem(k); if (!v) { v = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); sessionStorage.setItem(k, v); } return v; };

function wallet() {
  pageCss();
  const a = st.me();
  let tab = sessionStorage.getItem(DEP_TAB) || 'deposit';
  view.innerHTML = `<div class="narrow">${backHead(t('w.title'))}
    <div class="card balcard" data-balcard>${balCard(a)}</div>
    <div class="seg ctabs" role="tablist" aria-label="${t('c.title')}">${[['deposit', 'c.tabDeposit'], ['withdraw', 'c.tabWithdraw'], ['mine', 'c.tabMine']].map(([k, l]) => `<button role="tab" data-ctab="${k}" aria-selected="${k === tab}">${t(l)}</button>`).join('')}</div>
    <div class="card" data-cpanel><div class="empty">…</div></div>
    <div class="card"><div class="sec-h" style="margin:0"><h2 style="font-size:20px">${t('w.recent')}</h2><a href="#/account/history">${t('w.all')}</a></div><div data-pend></div><div data-tx><div class="empty">…</div></div></div>
    <details class="card fold"><summary>Promo code</summary><form data-promo-code><p class="muted" style="font-size:14px;margin-top:4px">Got a code from Vegas Games? Type it here. Each code works once per account.</p>
      <div class="row" style="gap:8px;border:0"><input class="inp" name="code" maxlength="20" autocomplete="off" placeholder="CODE" style="text-transform:uppercase;flex:1"><button class="btn btn-gold">Apply</button></div></form></details>
    <p class="notice" data-wnotice hidden></p></div>`;
  $('[data-promo-code]').onsubmit = async e => {   // r36.46
    e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
    try { const r = await st.api('promoRedeem', { code: f.code.value }); f.reset(); confetti(); toast(`Code ${r.code}: ${[r.amount > 0 ? '+' + st.fmt(r.amount) + ' Bonus' : '', r.spins > 0 ? r.spins + ' free spins' : ''].filter(Boolean).join(' and ')}.`); shell(); $('[data-balcard]') && ($('[data-balcard]').innerHTML = balCard(st.me())); }
    catch (err) { toast(err.message, 'red'); } finally { btn.disabled = false; }
  };
  $$('[data-ctab]').forEach(b => b.onclick = () => { tab = b.dataset.ctab; sessionStorage.setItem(DEP_TAB, tab); $$('[data-ctab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); paintCashier(); });
  st.api('history', { kind: 'tx' }).then(j => { const el = $('[data-tx]'); if (el) el.innerHTML = txTable(j.rows.slice(0, 8)); }).catch(() => { const el = $('[data-tx]'); if (el) el.innerHTML = `<div class="empty">${t('d.offline')}</div>`; });
  loadDeposits(true);
  // a decision by the team shows up while the wallet is open
  const iv = setInterval(() => { if (document.hidden || !$('[data-cpanel]')) return; const open = depState && ((depState.open && ['review', 'clarify'].includes(depState.open.status)) || (depState.withdrawals || []).some(w => ['pending', 'approved'].includes(w.status))); if (open) loadDeposits(false); }, 15000);
  later(() => clearInterval(iv));
}
function balCard(a) {
  return `<span class="muted">${t('w.total')}</span>${st.EYE()}<div class="big"><span class="goldtext num">${st.fmt(st.total(a))}</span></div><small class="muted">EUR</small>
    <div class="cbal"><div><span>${t('c.available')}</span><b class="num">${st.fmt(a.eligible ?? 0)}</b><small>${t('c.availableSub')}</small></div>
      <div><span>${t('w.bonus')}</span><b class="num">${st.fmt(a.bonus)}</b></div>
      <div><span>🔒 ${t('c.reserved')}</span><b class="num">${st.fmt(a.reserved || 0)}</b></div></div>
    ${a.playCash > 0 ? `<p class="playcash"><span>${t('c.play')}</span><b class="num">${st.fmt(a.playCash)}</b></p>` : ''}
    ${a.freeSpins ? `<p class="playcash"><span>Free spins</span><b class="num">${a.freeSpins}</b></p>` : ''}
    <details class="how"><summary>How your balance works</summary><p>${a.playCash > 0 ? t('c.playHint') + '<br>' : ''}${t('w.bonusAfter')} ${a.freeSpins ? t('w.freeSpins', { n: a.freeSpins }) : ''}</p></details>`;
}

async function loadDeposits(first) {
  try { depState = await st.api('dep', {}); }
  catch (e) { const el = $('[data-cpanel]'); if (first && el) { el.innerHTML = `<p class="err">${esc(errText(e))}</p><button class="btn btn-dark btn-sm" data-dretry>${t('d.refresh')}</button>`; $('[data-dretry]')?.addEventListener('click', () => loadDeposits(true)); } return; }
  paintCashier();
}

function paintCashier() {
  if (!depState || !$('[data-cpanel]')) return;
  const a = depState.account || st.me(), c = depState.cashier;
  $('[data-balcard]').innerHTML = balCard(a);
  const note = $('[data-wnotice]'); note.hidden = !c.test; note.textContent = c.test ? t('w.testNotice') : '';
  const tab = sessionStorage.getItem(DEP_TAB) || 'deposit', el = $('[data-cpanel]');
  if (tab === 'withdraw') paintWithdraw(el, a, c); else if (tab === 'mine') paintMine(el); else paintDeposit(el, c);
  paintPending();
}

// ---- Deposit ----
function paintDeposit(el, c) {
  const o = depState.open;
  const test = c.test ? `<p class="notice red" style="margin:0 0 10px">${t('w.testNotice')}</p>` : '';
  if (!c.enabled) { el.innerHTML = `<p class="muted" style="margin:0">${t('e.dep_off')}</p>`; return; }
  if (o) { el.innerHTML = test + requestCard(o); wireRequest(el); return; }
  const methods = c.methods.length ? c.methods : [];
  if (!methods.length) { el.innerHTML = `${test}<p class="err">${t('e.no_method', { missing: Object.values(c.missing).flat().map(k => t('miss.' + k)).join(', ') || '—' })}</p>`; return; }
  let pick = c.presets[Math.min(1, c.presets.length - 1)] || c.presets[0], method = methods.includes('revolut') ? 'revolut' : methods[0];
  const last = [...(depState.recent || [])].filter(x => x.status === 'approved').sort((x, y) => y.created - x.created)[0], again = last && methods.includes(last.method) && c.presets.includes(last.cents) ? last : null;   // r37.26: only what can still be chosen
  const paint = () => {
    el.innerHTML = `${test}${again ? `<button class="btn btn-gold btn-block dagain" data-dagain><span>Same as last time</span><b class="num">${st.fmt(again.cents / 100)} · ${again.method === 'bank' ? t('c.mBank') : esc(c.revolut?.label || 'Revolut')}</b></button>` : ''}<h3 class="clab">${t('c.package')}</h3>
      <div class="pkgs" role="radiogroup" aria-label="${t('c.package')}">${c.presets.map(v => `<button role="radio" aria-checked="${v === pick}" data-pkg="${v}"><i class="coin" aria-hidden="true"></i><b class="num">${st.fmt0(v / 100)}</b></button>`).join('')}</div>
      <h3 class="clab">${t('c.howPay')}</h3>
      <div class="meths" role="radiogroup" aria-label="${t('c.howPay')}">${methods.map(m => `<button role="radio" aria-checked="${m === method}" data-meth="${m}"><span class="mic" aria-hidden="true">${m === 'bank' ? '🏛' : '↗'}</span><span><b>${m === 'bank' ? t('c.mBank') : t('c.mLink')}</b><small>${m === 'bank' ? t('c.mBankSub') : esc(c.revolut?.label || 'Revolut')}</small></span></button>`).join('')}</div>
      <div class="csum"><div><span>${t('c.youPay')}</span><b class="num">${st.fmt(pick / 100)}</b></div><div><span>${t('c.youGet')}</span><b class="num">${st.fmt(pick / 100)}</b></div></div>
      <div class="err" role="alert" data-derr></div><button class="btn btn-gold btn-block" data-dcreate>${t('c.createDep')}</button>
      <p class="muted" style="font-size:13px;margin-bottom:0">${t('c.balanceAfter')}</p>`;
    $$('[data-pkg]', el).forEach(b => b.onclick = () => { pick = +b.dataset.pkg; paint(); });
    $$('[data-meth]', el).forEach(b => b.onclick = () => { method = b.dataset.meth; paint(); });
    $('[data-dagain]', el)?.addEventListener('click', e => { pick = again.cents; method = again.method; send(e.currentTarget); });
    $('[data-dcreate]', el).onclick = e => send(e.currentTarget);
    const send = async btn => {
      const err = $('[data-derr]', el); err.textContent = '';
      if (st.me() && !st.me().dob && !(await (await SFY()).askDob())) return;
      try { depState = await busyBtn(btn, () => st.api('dep', { step: 'create', cents: pick, method, idem: idem('vg-dep-idem') })); sessionStorage.removeItem('vg-dep-idem'); paintCashier(); }
      catch (x) { err.textContent = errText(x); }
    };
  };
  paint(); if (st.me() && !st.me().deps?.length) SFY().then(m => { if (el.isConnected && el.querySelector('[data-dcreate]')) m.limitOffer(el); });   // r37.03
}

function requestCard(o) {
  const tm = o.terms || {}, amount = st.fmt(o.cents / 100);
  const row = (k, v, copy) => v ? `<div class="drow"><span class="muted">${t(k)}</span><b class="num">${esc(v)}</b>${copy ? copyBtn(v, t(k)) : ''}</div>` : '';
  const pay = o.method === 'bank'
    ? row('d.beneficiary', tm.beneficiary, true) + row('d.iban', tm.iban, true) + row('d.bic', tm.bic, true) + row('d.bank', tm.bank)
    : row('d.beneficiary', tm.beneficiary) + `<a class="btn btn-gold btn-block" href="${esc(tm.link)}" target="_blank" rel="noopener noreferrer">${esc(tm.label || t('d.payLink'))} ↗</a>`;
  const status = o.status;
  return `<div class="dreq" data-dreq="${esc(o.id)}"><div class="dhead"><div><small class="muted">${t('d.request')}</small><div class="damt num">${amount}</div></div>${stBadge(o)}</div>
    ${row('c.exact', amount, false)}
    <div class="drow dref"><span class="muted">${t('d.reference')}</span><b class="num">${esc(o.id)}</b>${copyBtn(o.id, t('d.reference'))}</div>
    <p class="muted" style="font-size:13px;margin:4px 0 10px">${t('d.refHint')}</p>
    ${status === 'awaiting' || status === 'clarify' ? pay : ''}
    ${o.question && status === 'clarify' ? `<div class="notice" style="margin:10px 0"><b>${t('d.question')}:</b> ${esc(o.question)}</div><label class="lbl" for="drep">${t('d.reply')}</label><textarea class="inp" id="drep" maxlength="300" rows="3"></textarea>` : ''}
    <div class="err" role="alert" data-rerr></div>
    ${status === 'awaiting' ? `<button class="btn btn-gold btn-block" data-dsent>${t('c.sentPay')}</button><button class="btn btn-ghost btn-block" data-dcancel style="margin-top:8px">${t('d.cancel')}</button>` : ''}
    ${status === 'clarify' ? `<button class="btn btn-gold btn-block" data-dreply>${t('d.sendReply')}</button>` : ''}
    <p class="cnote">${t('c.balanceAfter')}</p>
    ${status === 'review' ? `<button class="btn btn-dark btn-sm" data-drefresh>${t('d.refresh')}</button>` : ''}
    <details class="dhist"><summary><img class="btnic" src="/img/btn/history.webp" alt="">${t('d.history')}</summary><ol>${(o.history || []).map(h => `<li><span>${histLabel(h)}</span><small class="muted">${dateTime(h.at)}</small>${h.note ? `<q>${esc(h.note)}</q>` : ''}</li>`).join('')}</ol>
      <p class="muted" style="font-size:12px">${t('d.terms')}: ${t('d.m.' + o.method)} · ${t('d.limits', { min: st.fmt((tm.minCents || 0) / 100), max: st.fmt((tm.maxCents || 0) / 100) })}</p></details></div>`;
}

function wireRequest(el) {
  const id = el.querySelector('[data-dreq]')?.dataset.dreq; if (!id) return;
  const err = el.querySelector('[data-rerr]');
  const step = async (btn, args) => { err.textContent = ''; try { depState = await busyBtn(btn, () => st.api('dep', { id, ...args })); paintCashier(); } catch (x) { err.textContent = errText(x); if (x.code === 'state' || x.status === 409) loadDeposits(false); } };
  el.querySelector('[data-dsent]')?.addEventListener('click', async e => {
    const o = depState.open, btn = e.currentTarget;
    let txt = '';
    const ok = await new Promise(res => { let y = false; modal(t('c.sentPay'), `<p class="cbtext">${esc(t('d.sentConfirm', { amount: st.fmt(o.cents / 100), ref: o.id }))}</p><label class="lbl" for="dnote">${t('d.sentNote')}</label><textarea class="inp" id="dnote" maxlength="300" rows="2"></textarea><div class="cbbtns"><button class="btn btn-dark" data-no>${t('d.keep')}</button><button class="btn btn-gold" data-yes>${t('d.confirm')}</button></div>`,
      (b, close) => { b.querySelector('[data-no]').onclick = close; b.querySelector('[data-yes]').onclick = () => { y = true; txt = b.querySelector('#dnote').value; close(); }; }, () => res(y), { center: true, cls: 'confirm' }); });
    if (ok) step(btn, { step: 'sent', note: txt });
  });
  el.querySelector('[data-dreply]')?.addEventListener('click', e => step(e.currentTarget, { step: 'sent', note: el.querySelector('#drep').value }));
  el.querySelector('[data-dcancel]')?.addEventListener('click', async e => { const btn = e.currentTarget; if (await confirmBox(t('d.cancel'), t('d.cancelConfirm'), t('d.confirm'))) step(btn, { step: 'cancel' }); });
  el.querySelector('[data-drefresh]')?.addEventListener('click', e => busyBtn(e.currentTarget, () => loadDeposits(false)));
  wireCopy(el);
}
const wireCopy = el => el.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => { const v = b.dataset.copy.startsWith('VG') ? b.dataset.copy : b.dataset.copy.replace(/\s/g, ''); try { await navigator.clipboard.writeText(v); toast(t('d.copied')); } catch { toast(v); } }));

// ---- Withdraw ----
function paintWithdraw(el, a, c) {
  if (!c.wdOn) { el.innerHTML = `<p class="muted" style="margin:0">${t('e.wd_off')}</p>`; return; }
  const pay = a.payout, elig = Math.floor((a.eligible || 0) * 100 + 1e-6), min = c.minWithdrawCents, bp = c.feeBp || 0;
  const accForm = (h = '', i = '') => `<form data-payf class="payf"><label class="lbl" for="ph">${t('c.holder')}</label><input class="inp" id="ph" autocomplete="name" maxlength="70" value="${esc(h)}">
      <label class="lbl" for="pi">IBAN</label><input class="inp num" id="pi" autocomplete="off" inputmode="text" maxlength="42" value="${esc(ibanFmt(i))}">
      <p class="muted" style="font-size:12px">${t('c.payoutNote')}</p><div class="err" role="alert" data-perr></div><button class="btn btn-gold btn-block">${t('c.savePayout')}</button></form>`;
  const hold = pay?.hold > Date.now() ? `<p class="notice" data-hold style="margin:10px 0">Your account for withdrawals was changed a short time ago. To protect your money, withdrawals open again on <b data-noro>${new Date(pay.hold).toLocaleString(lang() === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b>. <span>If it was not you, change your password and write to support.</span></p>` : '';
  const accCard = pay ? `<div class="payacc"><div><small class="muted">${t('c.payoutAcc')}</small><b>${esc(pay.holder)}</b><b class="num">${esc(ibanFmt(pay.iban))}</b></div><button class="btn btn-dark btn-sm" data-pchange>${t('c.change')}</button></div>` : `<h3 class="clab">${t('c.setPayout')}</h3>${accForm()}`;
  const body = elig < Math.max(1, min) ? `<div class="wempty"><span aria-hidden="true">↑</span><h3>${t('c.nothing')}</h3><p class="muted">${t('c.nothingSub')}</p><p class="muted">${t('c.eligible')}: <b class="num">${st.fmt(elig / 100)}</b> · ${t('c.minWd', { min: st.fmt(min / 100) })}</p></div>`
    : hold ? '' : pay ? `<div class="csum"><div><span>${t('c.eligible')}</span><b class="num">${st.fmt(elig / 100)}</b></div></div>
      <label class="lbl" for="wamt">${t('c.wdAmount')}</label><input class="inp num" id="wamt" inputmode="decimal" autocomplete="off" value="${(Math.min(elig, Math.max(min, 1500)) / 100).toFixed(2).replace(/\.00$/, '')}">
      <p class="muted" style="font-size:12px;margin:4px 0">${t('c.minWd', { min: st.fmt(min / 100) })}</p>
      <div class="csum" data-wsum></div><div class="err" role="alert" data-werr></div><button class="btn btn-gold btn-block" data-wgo>${t('c.requestWd')}</button>` : '';
  el.innerHTML = accCard + hold + body;
  const sum = () => { const cents = toCents($('#wamt', el)?.value); const box = $('[data-wsum]', el); if (!box) return; const fee = cents ? Math.round(cents * bp / 10000) : 0; box.innerHTML = `<div><span>${t('c.fee')} (${(bp / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}%)</span><b class="num">${st.fmt(fee / 100)}</b></div><div><span>${t('c.net')}</span><b class="num">${cents ? st.fmt((cents - fee) / 100) : '—'}</b></div>`; };
  $('#wamt', el)?.addEventListener('input', sum); sum();
  const wireForm = f => f && (f.onsubmit = async e => {
    e.preventDefault(); const err = $('[data-perr]', f); err.textContent = '';
    try { await busyBtn(f.querySelector('button'), () => st.api('dep', { step: 'payout', holder: $('#ph', f).value, iban: $('#pi', f).value })); await loadDeposits(false); }
    catch (x) { err.textContent = errText(x); }
  });
  wireForm($('[data-payf]', el));
  $('[data-pchange]', el)?.addEventListener('click', () => { $('.payacc', el).outerHTML = accForm(pay.holder, pay.iban); wireForm($('[data-payf]', el)); $('[data-payf]', el).insertAdjacentHTML('afterbegin', '<p class="notice" style="margin:0 0 8px">After you change the IBAN, withdrawals wait 24 hours. This protects you if somebody else gets into your account.</p>'); });
  $('[data-wgo]', el)?.addEventListener('click', async e => {
    const err = $('[data-werr]', el); err.textContent = '';
    const cents = toCents($('#wamt', el).value);
    if (cents == null) { err.textContent = t('e.bad_amount'); return; }
    if (cents < min) { err.textContent = t('e.wd_min', { min: st.fmt(min / 100) }); return; }
    if (cents > elig) { err.textContent = t('e.insufficient', { elig: st.fmt(elig / 100) }); return; }
    const fee = Math.round(cents * bp / 10000), btn = e.currentTarget;
    if (!await confirmBox(t('c.requestWd'), t('c.wdConfirm', { amount: st.fmt(cents / 100), iban: ibanMask(pay.iban), net: st.fmt((cents - fee) / 100) }), t('d.confirm'))) return;
    try { depState = await busyBtn(btn, async () => (await SFY()).withCode(code => st.api('dep', { step: 'withdraw', cents, idem: idem('vg-wd-idem'), code }))); sessionStorage.removeItem('vg-wd-idem'); sessionStorage.setItem(DEP_TAB, 'mine'); $$('[data-ctab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.ctab === 'mine'))); paintCashier(); }
    catch (x) { if (x.code === 'kyc') { err.innerHTML = `${esc(t('e.kyc', { over: st.fmt((x.p?.overCents || 0) / 100) }))} <a href="#/account/verification">${t('e.kycGo')}</a>`; return; } err.textContent = errText(x); if (x.status === 409) loadDeposits(false); }
  });
}

// ---- My requests ----
let mineFilter = 'all';
function paintMine(el) {
  const all = [...(depState.recent || []).map(x => ({ ...x, kind: 'dep' })), ...(depState.withdrawals || [])].sort((x, y) => (y.updated || y.created) - (x.updated || x.created));
  const rows = all.filter(x => mineFilter === 'all' || x.kind === mineFilter);
  el.innerHTML = `<div class="seg cfil" role="tablist">${[['all', 'c.fAll'], ['dep', 'c.fDep'], ['wd', 'c.fWd']].map(([k, l]) => `<button role="tab" data-mf="${k}" aria-selected="${k === mineFilter}">${t(l)}</button>`).join('')}</div>
    ${rows.length ? rows.map(x => `<details class="creq" ${x.id === depState.open?.id ? 'open' : ''}><summary><span class="cic ${x.kind}" aria-hidden="true">${x.kind === 'wd' ? '↑' : '↓'}</span>
      <span class="cmid"><b>${t(x.kind === 'wd' ? 'c.withdrawal' : 'c.deposit')}</b><small class="num">${st.fmt(x.cents / 100)}${x.kind === 'wd' && x.feeCents ? ` · ${t('c.net2')} ${st.fmt(x.netCents / 100)}` : ''}</small><small class="muted">${dateTime(x.created)} · ${esc(x.id)}</small></span>${stBadge(x)}</summary>
      <div class="cbody">${x.reason ? `<p><b>${t('d.reason')}:</b> ${esc(x.reason)}</p>` : ''}${x.question && x.status === 'clarify' ? `<p><b>${t('d.question')}:</b> ${esc(x.question)}</p>` : ''}
      ${x.kind === 'wd' ? `<p class="muted" style="font-size:13px">${esc(x.dest?.holder || '')} · <span class="num">${esc(ibanMask(x.dest?.iban))}</span></p>` : ''}
      <ol class="dhistl">${(x.history || []).map(h => `<li><span>${histLabel(h, x.kind)}</span> <small class="muted">${dateTime(h.at)}</small>${h.note ? ` <q>${esc(h.note)}</q>` : ''}</li>`).join('')}</ol>
      ${x.kind === 'dep' && x.id === depState.open?.id ? `<button class="btn btn-dark btn-sm" data-goopen>${t('c.tabDeposit')} →</button>` : ''}</div></details>`).join('') : `<div class="empty">${t('c.none')}</div>`}`;
  $$('[data-mf]', el).forEach(b => b.onclick = () => { mineFilter = b.dataset.mf; paintMine(el); });
  $('[data-goopen]', el)?.addEventListener('click', () => { sessionStorage.setItem(DEP_TAB, 'deposit'); $$('[data-ctab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.ctab === 'deposit'))); paintCashier(); });
}

// Recent activity: open requests (not balance movements yet) above the completed movements
function paintPending() {
  const box = $('[data-pend]'); if (!box || !depState) return;
  const open = [...(depState.open ? [{ ...depState.open, kind: 'dep' }] : []), ...(depState.withdrawals || []).filter(w => ['pending', 'approved'].includes(w.status))];
  box.innerHTML = open.length ? `<ul class="pendl">${open.map(x => `<li><span class="ptag">${t('c.pendingTx')}</span><span>${t(x.kind === 'wd' ? 'c.withdrawal' : 'c.deposit')} · <span class="num">${esc(x.id)}</span><br><small class="muted">${t(sKey(x))}</small></span><b class="num">${x.kind === 'wd' ? '−' : '+'}${st.fmt(x.cents / 100)}</b></li>`).join('')}</ul>` : '';
}

const TXN = { credit: 'tx.credit', deposit: 'tx.deposit', withdrawal: 'c.withdrawal', bonus: 'Bonus', wheel: 'Champion Wheel', mission: 'Mission reward', jackpot: 'Jackpot', buy: 'Buy Bonus', gamble: 'Gamble x2', admin_adjust: 'Adjustment by Vegas Games', register: 'Account created', rg: 'Responsible play' };
const txAmt = x => x.kind === 'buy' ? -x.stake : x.kind === 'gamble' ? (x.win - x.stake) : x.kind === 'withdrawal' ? -x.amount : +x.amount;
const txNote = x => x.kind === 'deposit' ? x.meta?.dep || '' : x.kind === 'withdrawal' ? x.meta?.wd || '' : x.meta?.why || (x.meta?.freeSpins ? x.meta.freeSpins + ' free spins' : '') || (x.game ? byId(x.game)?.title || x.game : '') || (x.meta?.reason || '');
const txName = x => { const k = TXN[x.kind]; return k ? (k.includes('.') ? t(k) : k) : x.kind; };
const txTable = list => list.length ? `<table class="tbl"><thead><tr><th>${t('tx.when')}</th><th>${t('tx.type')}</th><th class="r">€</th></tr></thead><tbody>${list.map(x => { const v = txAmt(x); return `<tr><td>${dateTime(x.at)}</td><td>${esc(txName(x))} <span class="dtag">${t('c.doneTx')}</span>${txNote(x) ? `<br><span class="muted" style="font-size:12px">${esc(txNote(x))}</span>` : ''}</td><td class="r num" style="color:${v < 0 ? '#ff7a7a' : v > 0 ? 'var(--ok)' : 'inherit'}">${v ? (v > 0 ? '+' : '') + st.fmt(v) : '—'}</td></tr>`; }).join('')}</tbody></table>` : `<div class="empty">${t('w.noActivity')}</div>`;

// ---------------- language ----------------
function languagePage() {
  view.innerHTML = `<div class="narrow">${backHead(t('lang.title'))}<div class="card"><p class="muted" style="margin-top:0">${t('lang.intro')}</p>
    <div class="langlist" role="radiogroup" aria-label="${t('lang.title')}">${LANGS.map(([id, name]) => `<button role="radio" aria-checked="${id === lang()}" data-lang="${id}" lang="${id}"><img class="btnic" src="/img/btn/language.webp" alt="">${name}</button>`).join('')}</div>
    <p class="muted" style="font-size:13px;margin-bottom:0">${t('lang.partial')}</p></div></div>`;
  $$('[data-lang]').forEach(b => b.onclick = async () => { b.disabled = true; try { await st.saveLang(b.dataset.lang); toast(t('lang.saved')); render(); } catch (e) { toast(errText(e), 'red'); render(); } });
}

function details() {
  const a = st.me();
  view.innerHTML = `<div class="narrow">${backHead('Profile')}<form class="card" data-f>
    <label class="lbl" id="avl">Avatar</label><div class="avpick avpics" role="group" aria-labelledby="avl">${AVP.map((p, i) => `<button type="button" data-av="${i}" aria-label="${p[0].toUpperCase() + p.slice(1)} portrait" aria-pressed="${hasPic(a) && a.avatar === i}"><img src="/img/avatars/${p}.webp" alt="" draggable="false"></button>`).join('')}</div>
    <label class="lbl">Username</label><input class="inp" value="${esc(a.username)}" disabled>
    <label class="lbl" for="dn">Display name</label><input class="inp" id="dn" name="display" value="${esc(a.display)}" maxlength="24">
    <div class="lm-tg" style="margin:12px 0 4px"><label class="grow" style="display:flex;gap:12px;align-items:center;min-height:44px"><input type="checkbox" data-anon ${a.anon ? 'checked' : ''} style="width:24px;height:24px;flex:none"><span><b>Hide my name</b><br><small class="muted" data-anont></small></span></label></div>
    <label class="lbl" for="em">Email</label><input class="inp" id="em" name="email" type="email" value="${esc(a.email)}">${st.conf().mailReset ? '<div data-emw hidden><label class="lbl" for="epw">Current password (to change the email)</label><input class="inp" id="epw" type="password" autocomplete="current-password"></div>' : ''}
    <label class="lbl" for="dob">Date of birth</label><input class="inp" id="dob" name="dob" type="date" value="${esc(a.dob)}" ${a.dob ? 'disabled' : ''}>${a.dob ? '<p class="muted" style="font-size:12px;margin:4px 0 0">Saved. Contact support if it is wrong.</p>' : ''}
    <div class="err" role="alert" data-err></div><button class="btn btn-gold btn-block" data-save>Save changes</button>
    <p class="muted" style="font-size:13px;margin-bottom:0">Member since ${new Date(a.created).toLocaleDateString('en-GB')}</p></form>
    <div class="card"><h2 style="font-size:20px">Motion</h2><p class="muted" style="font-size:14px;margin-top:4px">System follows your phone. Standard always rolls the reels. Reduced shows results with a short reveal.</p>
      <div class="seg2 seg3">${[['system', 'System'], ['standard', 'Standard'], ['reduced', 'Reduced']].map(([v, l]) => `<button data-motion="${v}" aria-pressed="${st.motionPref() === v}">${l}</button>`).join('')}</div></div>
    <div class="card" data-lite><h2 style="font-size:20px">Light mode</h2><p class="muted" style="font-size:14px;margin-top:4px">For slower phones and slow internet: a still background, fewer effects, smaller pictures. Auto turns it on only when it is needed.</p><div class="seg2 seg3">${liteSeg('data-litev')}</div></div>
    <div class="card"><h2 style="font-size:20px">Display size</h2><p class="muted" style="font-size:14px;margin-top:4px">Compact fits more on the screen. Large makes numbers, labels and slot tiles bigger.</p><div class="seg2 seg3" data-uisz>${sizeSeg('data-uisize')}</div></div><div class="card" data-s4c></div></div>`;
  Promise.all([PKC(), import('./tables/shell.js')]).then(([m, s]) => { const b = $('[data-s4c]'); if (b) m.suitsCard(b, s.cardHtml); }).catch(() => {});
  const anonT = () => { const n = st.me()?.anon; $('[data-anont]').textContent = n ? `Other players see you as ${n}. At a table where you already sit, from the next time you sit down.` : 'Other players see a number instead of your name, at tables and in rankings.'; };
  anonT(); $('[data-anon]').onchange = async e => { const c = e.currentTarget; c.disabled = true; try { await st.api('profile', { anon: c.checked }); anonT(); toast('Saved.'); } catch (err) { c.checked = !c.checked; toast(errText(err), 'red'); } c.disabled = false; };
  let av = a.avatar, pic = hasPic(a);
  $$('[data-av]').forEach(b => b.onclick = async () => {
    av = +b.dataset.av; pic = true; $$('[data-av]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    try { await st.api('profile', { avatar: av, portrait: true }); shell(); const h = $('.profile-h .avatar'); if (h) h.outerHTML = avatar(st.me()); toast('Avatar saved.'); } catch (err) { toast(err.message, 'red'); }
  });
  $$('[data-litev]').forEach(b => b.onclick = () => { setLite(b.dataset.litev); $$('[data-litev]').forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); }); toast('Saved.'); });
  $$('[data-uisize]').forEach(b => b.onclick = () => { setUiSize(b.dataset.uisize); $$('[data-uisize]').forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); }); });
  $$('[data-motion]').forEach(b => b.onclick = () => { st.settings().motion = b.dataset.motion; st.save(); applyMotion(); $$('[data-motion]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  if ($('[data-emw]')) $('#em').oninput = () => { $('[data-emw]').hidden = $('#em').value.trim().toLowerCase() === String(st.me().email || '').toLowerCase(); };
  $('[data-f]').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try { await busyBtn($('[data-save]'), () => st.api('profile', { display: f.display.value, email: f.email.value, password: $('#epw')?.value || undefined, dob: st.me().dob ? undefined : f.dob.value || undefined, avatar: av, portrait: pic })); toast('Profile saved.'); shell(); $('[data-err]').textContent = ''; }
    catch (err) { $('[data-err]').textContent = err.message; }
  };
}
const PKC = () => import('./passkey.js');   // r37.23: fingerprint or face, monthly statement, four-colour cards
const SFY = () => import('./safety.js');   // r37.03: loaded only when it is needed
function verification() {
  view.innerHTML = `<div class="narrow">${backHead('Verification')}<div data-kyc><div class="card"><p class="muted">Loading…</p></div></div></div>`;
  SFY().then(m => { const b = $('[data-kyc]'); if (b) m.kycPage(b); });
}
// r36.45: the player's signed-in devices, with sign out one / all others
async function devices() {
  const box = $('[data-devl]'); if (!box) return;
  try {
    const { rows } = await st.api('sessions'); if (!box.isConnected) return;
    box.innerHTML = `${rows.map(r => `<div class="row" data-dev style="align-items:center;gap:8px"><span style="flex:1"><b>${esc(r.dev)}</b>${r.current ? ' <span class="badge" style="background:#1f9d55;color:#fff;border-radius:8px;padding:1px 6px;font-size:11px">This device</span>' : ''}<br><span class="muted" style="font-size:12px">${r.at ? 'Signed in ' + when(r.at) : 'Signed in earlier'} · until ${when(r.exp)}</span></span>${r.current ? '' : `<button class="btn btn-dark btn-sm" data-devend="${esc(r.id)}">Sign out</button>`}</div>`).join('')}
      ${rows.filter(r => !r.current).length ? '<button class="btn btn-red btn-block" style="margin-top:10px" data-devall>Sign out all other devices</button>' : '<p class="muted" style="font-size:13px">Only this device is signed in.</p>'}`;
    $$('[data-devend]', box).forEach(b => b.onclick = async () => { try { await st.api('sessionEnd', { id: b.dataset.devend }); toast('Device signed out.'); devices(); } catch (e) { toast(e.message, 'red'); } });
    $('[data-devall]', box)?.addEventListener('click', async () => { if (!(await confirmBox('Sign out other devices', 'Sign out every other browser where your account is signed in? This device stays signed in.', 'Sign out'))) return; try { const r = await st.api('sessionEnd', { others: true }); toast(`${r.ended} device${r.ended === 1 ? '' : 's'} signed out.`); devices(); } catch (e) { toast(e.message, 'red'); } });
  } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
}
function security() {
  const a = st.me();
  view.innerHTML = `<div class="narrow">${backHead('Security')}
    <form class="card" data-pw><h2 style="font-size:20px">Change password</h2>
      <label class="lbl" for="cp">Current password</label><input class="inp" id="cp" type="password" autocomplete="current-password">
      <label class="lbl" for="np">New password</label><input class="inp" id="np" type="password" autocomplete="new-password"><div class="checks" data-checks></div>
      <div class="err" role="alert" data-err1></div><button class="btn btn-gold btn-block">Update password</button></form>
    <div class="card"><div class="row" style="border:0"><div><h2 style="font-size:20px">2-step login PIN</h2><p class="muted" style="margin:4px 0 0;font-size:14px">Ask for a 6-digit PIN after your password when you sign in.</p></div>
      <button class="switch" role="switch" data-pin aria-checked="${!!a.pin}" aria-label="2-step login PIN"></button></div><div data-pinbox></div></div>
    <div class="card" data-pkc></div>
    <div class="card" data-lockc></div>
    <div class="card" data-code2></div>
    <div class="card"><h2 style="font-size:20px">This device</h2><div class="row" style="border:0"><span>Signed in on this browser</span><button class="btn btn-dark btn-sm" data-logout>Log out</button></div></div>
    <div class="card" data-devs><h2 style="font-size:20px">Signed-in devices</h2><p class="muted" style="font-size:14px;margin-top:4px">Every browser where your account is signed in. If you don't recognise one, sign it out and change your password.</p><div data-devl><p class="muted">Loading…</p></div></div></div>`;
  devices();   // r36.45
  PKC().then(m => { const b = $('[data-pkc]'); if (b) m.card(b); });
  LK.card($('[data-lockc]'));
  SFY().then(m => { const b = $('[data-code2]'); if (b) m.code2Card(b); });
  // r36.51 your data (GDPR): download a copy, or close the account yourself
  $('.narrow', view)?.insertAdjacentHTML('beforeend', `<div class="card gdpr"><h2 style="font-size:20px">Your data</h2><p class="muted" style="font-size:14px;margin-top:4px">Download a copy of everything we keep about your account: profile, balances, limits, devices and your last 1,000 activity records.</p><button class="btn btn-dark btn-block" data-mydata>Download my data (.json)</button></div>
    <div class="card gdpr"><h2 style="font-size:20px">Close my account</h2><p class="muted" style="font-size:14px;margin-top:4px">Closing signs you out everywhere, removes your email, date of birth and payout details, and cancels any Bonus and free spins. Withdraw your Cash first. By law we keep the records of rounds and payments for the required period. If you want a break from gambling, <a href="#/account/limits">a break or self-exclusion</a> may suit you better.</p>
      <details><summary class="btn btn-ghost btn-block">Close my account…</summary><label class="lbl" for="clr">Why are you leaving? (optional)</label><select class="inp" id="clr"><option value="">Rather not say</option><option>I don't play any more</option><option>I want to control my gambling</option><option>I have another account</option><option>Something else</option></select>
      <label class="lbl" for="clp">Your password</label><input class="inp" id="clp" type="password" autocomplete="current-password"><div class="err" role="alert" data-err3></div><button class="btn btn-red btn-block" data-close-acc>Close my account</button></details></div>`);
  $('[data-mydata]').onclick = async e => {
    try { const j = await busyBtn(e.currentTarget, () => st.api('myData')); const url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' })), l = document.createElement('a'); l.href = url; l.download = `vegas-games-data-${a.username}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast('Your data was downloaded.'); }
    catch (err) { toast(err.message, 'red'); }
  };
  $('[data-close-acc]').onclick = async e => {
    if (!$('#clp').value) { $('[data-err3]').textContent = 'Enter your password.'; return; }
    if (!await confirmBox('Close your account?', 'You will be signed out everywhere. Bonus and free spins are cancelled. This can only be undone by support.', 'Close account')) return;
    try { await busyBtn(e.currentTarget, () => st.api('closeAccount', { password: $('#clp').value, reason: $('#clr').value })); await st.logout(); toast('Your account is closed. Thank you for playing.'); go('#/'); }
    catch (err) { $('[data-err3]').textContent = err.message; }
  };
  const checks = () => { const c = st.pwChecks($('#np').value), row = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</span>`; $('[data-checks]').innerHTML = row(c.len, '8+ characters') + row(c.mix, 'Letters and numbers') + row(c.up, '1 uppercase letter'); };
  checks(); $('#np').oninput = checks;
  $('[data-pw]').onsubmit = async e => { e.preventDefault(); try { await st.api('password', { current: $('#cp').value, next: $('#np').value }); toast('Password updated.'); e.target.reset(); checks(); $('[data-err1]').textContent = ''; } catch (err) { $('[data-err1]').textContent = err.message; } };
  $('[data-pin]').onclick = async () => {
    if (st.me().pin) { if (await confirmBox('Turn off PIN', 'Sign in with your password only?', 'Turn off')) { try { await st.api('pin', { pin: null }); toast('PIN turned off.'); render(); } catch (err) { toast(err.message, 'red'); } } return; }
    $('[data-pinbox]').innerHTML = `<label class="lbl" for="pn">Choose a 6-digit PIN</label><input class="inp" id="pn" inputmode="numeric" maxlength="6" autocomplete="off"><div class="err" role="alert" data-err2></div><button class="btn btn-gold btn-block" data-savepin>Turn on</button>`;
    $('#pn').focus();
    $('[data-savepin]').onclick = async () => { try { await st.api('pin', { pin: $('#pn').value.trim() }); toast('PIN turned on.'); render(); } catch (err) { $('[data-err2]').textContent = err.message; } };
  };
}
// Replays a stored round exactly as it was recorded: every screen and its payout breakdown.
async function replayModal(ev, { replay } = {}) {
  const [{ RULES }, { miniGrid }] = await Promise.all([import('./v2/index.js'), import('./v2/sheet.js')]);
  const def = RULES[ev.game], src = sym => art(sym);
  const label = { spin: 'Spin', respin: 'Respin', replay: 'Free replay', hold: 'Hold & Respin', collect: 'Settlement', feature: 'Feature spin', tumble: 'Tumble', meter: 'Meter', tour: 'City tour stop', pick: 'Chest pick', reveal: 'Vault token' };
  const wl = w => `${esc(w.kind)}${w.line != null ? ' line ' + (w.line + 1) : ''}${w.count ? ' · ' + w.count + '×' : ''}${w.sym || w.entry ? ' ' + esc(def?.symbols[w.sym || w.entry] || w.sym || w.entry) : ''} = ${st.fmt(w.amount)}`;
  const body = (ev.meta.steps || []).map((x, i) => `<li><b>${label[x.type] || esc(x.type)}</b>${x.grid && def ? miniGrid(def, x.grid, [], [], src) : ''}${x.wins?.length ? '<ul>' + x.wins.map(w => `<li>${wl(w)}</li>`).join('') + '</ul>' : '<span class="muted"> no win</span>'}</li>`).join('');
  modal(`${esc(byId(ev.game)?.title || ev.game)} · ${replay ? 'REPLAY' : 'round'}`, `<div class="sheet2">${replay ? '<p class="alb-r">REPLAY · nothing is staked or paid</p>' : ''}<p class="muted">${when(ev.at)} · stake ${st.fmt(ev.stake)} · win ${st.fmt(ev.win)}${ev.meta.rv ? ' · rules version ' + ev.meta.rv : ''}${ev.meta.pair != null ? ` · reels ${ev.meta.pair + 1}–${ev.meta.pair + 2} linked` : ''}</p><ol class="ex">${body}</ol>${ev.meta.pending ? '<p class="muted">This round opened a bonus; its award is paid and listed when the bonus is finished.</p>' : ''}</div>`);
}
// r36.40: the server reads the round back from its log, checks the sums and signs a receipt the player can send to support
async function verifyModal(ev) {
  modal('Verify round', '<div data-vr><p class="muted">Checking with the server…</p></div>', async el => {
    const box = el.querySelector('[data-vr]');
    try {
      const r = await st.api('verifyRound', { id: ev.id });
      const text = `Vegas Games round #${r.id}\n${r.title}\n${new Date(r.at).toISOString().replace('T', ' ').slice(0, 19)} UTC\nStake €${r.stake.toFixed(2)} · Win €${r.win.toFixed(2)}\nReceipt ${r.receipt}`;
      box.innerHTML = `<p style="margin:0 0 8px"><b>${esc(r.title)}</b> · round #${r.id}</p><ul class="vr-list" data-vrl>${r.checks.map(c => `<li class="${c.info ? 'info' : c.ok ? 'ok' : 'bad'}"><span aria-hidden="true">${c.info ? 'ℹ' : c.ok ? '✓' : '✗'}</span>${esc(c.text)}</li>`).join('')}</ul>
        <div class="vr-code"><small>Receipt code</small><b class="num" data-vrc>${esc(r.receipt)}</b></div>
        <p class="muted" style="font-size:12px">The server signs this round with a private key. If you ever have a question about it, send the round number and this code to support: they can confirm that the round in the server's log is exactly this one.</p>
        <button class="btn btn-gold btn-block" data-vrcopy>Copy receipt</button>`;
      box.querySelector('[data-vrcopy]').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Receipt copied.'); } catch { toast('Could not copy. Write down the round number and the code.', 'red'); } };
    } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  });
}
function rounds() {
  const mode = st.me() ? 'real' : 'demo'; let m = mode;
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('Last 20 rounds')}${st.me() ? '<div class="tabsbar" role="tablist"><button role="tab" data-rm="real">Real</button><button role="tab" data-rm="demo">Practice</button></div>' : ''}<div class="card" data-rbox></div></div>`;
  const paint = () => { $$('[data-rm]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rm === m))); roundsBox($('[data-rbox]'), m); };
  $$('[data-rm]').forEach(b => b.onclick = () => { m = b.dataset.rm; paint(); }); paint();
}
const roundRow = (s, i) => `<tr><td>${when(s.at)}</td><td>${esc(s.table || byId(s.game)?.title || s.game)}${s.meta?.free ? `<br><span class="muted" style="font-size:12px">Free spin</span>` : ''}${s.meta?.settles ? `<br><span class="muted" style="font-size:12px">Bonus settled</span>` : s.meta?.pending ? `<br><span class="muted" style="font-size:12px">Bonus opened (paid when finished)</span>` : ''}<br>${s.meta?.steps?.length ? `<button class="linkbtn" data-replay="${i}">View round</button> · ` : ''}${s.kind === 'table' ? '' : `<button class="linkbtn" data-verify="${i}">Verify</button>`}</td><td class="r num">${st.fmt(s.stake)}</td><td class="r num" style="color:${s.win > 0 ? 'var(--ok)' : 'inherit'}">${st.fmt(s.win)}</td></tr>`;
function historyPage() {
  let tab = 'spins';
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('Game history')}<div class="tabsbar" role="tablist"><button role="tab" data-t="spins">Game rounds</button><button role="tab" data-t="tx">Transactions</button></div><div class="card" data-stmc style="margin-bottom:12px"></div><div class="card" data-box></div><button class="btn btn-ghost" data-csv style="margin-top:10px">Download my activity (CSV)</button></div>`;
  PKC().then(m => { const b = $('[data-stmc]'); if (b) m.statementCard(b); });
  $('[data-csv]').onclick = async () => {
    try {
      const [a, b] = await Promise.all([st.api('history', { kind: 'spins' }), st.api('history', { kind: 'tx' })]);
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', iso = t => new Date(t).toISOString();
      const rows = [['time_utc', 'type', 'game_or_note', 'stake_eur', 'win_or_amount_eur'], ...a.rows.map(r => [iso(r.at), 'game round', byId(r.game)?.title || r.game, r.stake, r.win]), ...b.rows.map(r => [iso(r.at), r.kind, txName(r), '', txAmt(r)])];
      const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }));
      const l = document.createElement('a'); l.href = url; l.download = 'vegas-games-activity.csv'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('Your activity was downloaded.');
    } catch (e) { toast(e.message || 'Could not download.', 'red'); }
  };
  const paint = async () => {
    $$('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    const box = $('[data-box]'); box.innerHTML = '<div class="empty">Loading…</div>';
    if (tab === 'spins') { pageCss(); return import('./history2.js').then(m => { if (box.isConnected && tab === 'spins') m.rounds(box, { row: roundRow, wire: (rows, el) => { el.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => replayModal(rows[+b.dataset.replay])); el.querySelectorAll('[data-verify]').forEach(b => b.onclick = () => verifyModal(rows[+b.dataset.verify])); } }); }).catch(() => { box.innerHTML = '<div class="empty">No connection. Check your internet and try again.</div>'; }); }   // r37.26 with filters
    try {
      const { rows } = await st.api('history', { kind: tab });
      if (!box.isConnected) return;
      box.innerHTML = tab === 'tx' ? txTable(rows) : rows.length ? `<table class="tbl"><thead><tr><th>When</th><th>Slot</th><th class="r">Stake</th><th class="r">Win</th></tr></thead><tbody>${rows.map(roundRow).join('')}</tbody></table>
        <p class="muted" style="font-size:13px">Your last ${rows.length} rounds in Real mode.</p>` : '<div class="empty">No Real-mode rounds yet.</div>';
      box.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => replayModal(rows[+b.dataset.replay]));
      box.querySelectorAll('[data-verify]').forEach(b => b.onclick = () => verifyModal(rows[+b.dataset.verify]));
    } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  };
  $$('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; paint(); });
  paint();
}
// r36.43: loss and wager limits (daily / weekly / monthly). Lower = at once, higher or off = after 48 hours.
async function rgLimits() {
  const box = $('[data-rglim]'); if (!box) return;
  let j; try { j = await st.api('rgUsage'); } catch (e) { box.innerHTML = `<div class="card"><p class="muted">${esc(e.message)}</p></div>`; return; }
  if (!box.isConnected) return;
  const P = ['daily', 'weekly', 'monthly'], cap = k => k[0].toUpperCase() + k.slice(1);
  const form = (kind, title, help, L, usedOf) => `<form class="card" data-rgf="${kind}"><h2 style="font-size:20px">${title}</h2><p class="muted" style="margin-top:4px;font-size:14px">${help}</p>
    ${P.map(k => `<label class="lbl" for="${kind}-${k}">${cap(k)} ${kind} limit (€)</label><input class="inp" id="${kind}-${k}" name="${k}" inputmode="numeric" value="${L[k] || 0}">
      <p class="muted" style="font-size:12px;margin:4px 0 0">${usedOf(k)}${L.pending && k in L.pending ? ` · changes to ${L.pending[k] ? st.fmt0(L.pending[k]) : 'no limit'} on ${when(L.pending.at)}` : ''}</p>`).join('')}
    <button class="btn btn-gold btn-block" style="margin-top:14px">Save ${kind} limits</button></form>`;
  box.innerHTML = form('loss', 'Loss limits', 'The most you can lose (staked minus won) in a day, week or month. A stake that could pass it is refused. 0 = no limit.', j.loss, k => `Lost so far: ${st.fmt(j.used[k].lost)}`)
    + form('wager', 'Wager limits', 'The most you can stake in a day, week or month, on slots and tables. 0 = no limit.', j.wager, k => `Staked so far: ${st.fmt(j.used[k].staked)}`);
  $$('[data-rgf]', box).forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const kind = f.dataset.rgf; if (!(await (await SFY()).okRaise(j[kind], { daily: f.daily.value, weekly: f.weekly.value, monthly: f.monthly.value }))) return;
    try { await st.api('limits', { kind, daily: f.daily.value, weekly: f.weekly.value, monthly: f.monthly.value }); const L = st.me()[kind === 'loss' ? 'llim' : 'wlim']; toast(L?.pending ? 'Saved. Higher limits apply in 48 hours.' : 'Limits saved.'); rgLimits(); }
    catch (err) { toast(err.message, 'red'); }
  });
}
function limits() {
  const a = st.me(), p = a.limits.pending;
  view.innerHTML = `<div class="narrow">${backHead('Responsible play')}
    <form class="card" data-lim><h2 style="font-size:20px">Top-up limits</h2><p class="muted" style="margin-top:4px;font-size:14px">Cap how much EUR you can add. Lower limits apply at once, higher limits after 48 hours. 0 = no limit.</p>
      ${['daily', 'weekly', 'monthly'].map(k => `<label class="lbl" for="l-${k}">${k[0].toUpperCase() + k.slice(1)} limit (€)</label><input class="inp" id="l-${k}" name="${k}" inputmode="numeric" value="${a.limits[k]}">
        <p class="muted" style="font-size:12px;margin:4px 0 0">Used: ${st.fmt(st.topupUsed(a, k))}${p && k in p ? ` · changes to ${st.fmt0(p[k])} on ${when(p.at)}` : ''}</p>`).join('')}
      <button class="btn btn-gold btn-block" style="margin-top:14px">Save limits</button></form>
    <div data-rglim><div class="card"><p class="muted">Loading loss and wager limits…</p></div></div>
    <div class="card" data-selftest><h2 style="font-size:20px">Check your play</h2><p class="muted" style="margin-top:4px;font-size:14px">Nine short questions about the last 12 months. Your answers stay on this device.</p><a class="btn btn-dark btn-block" href="#/page/selftest">Take the self-check</a></div>
    <div class="card"><h2 style="font-size:20px">Reality check</h2><p class="muted" style="margin-top:4px;font-size:14px">Get a reminder of how long you've been playing.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '60 min']].map(([v, l]) => `<button class="chip" data-rem="${v}" aria-pressed="${a.reminder === v}">${l}</button>`).join('')}</div></div>
    <div class="card"><h2 style="font-size:20px">Daily time limit</h2><p class="muted" style="margin-top:4px;font-size:14px">Stop playing for the day after this much time. A lower limit applies at once, a higher one after 48 hours. Played today: ${playedMin()} min.${(l => l.cur !== l.next ? ` Now: ${l.cur ? l.cur / 60 + ' h' : 'off'}. From ${l.at ? when(l.at) : 'tomorrow'}: ${l.next ? l.next / 60 + ' h' : 'off'}.` : '')(timeLimit())}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${[[0, 'Off'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours']].map(([v, l]) => `<button class="chip" data-tl="${v}" aria-pressed="${timeLimit().next === v}">${l}</button>`).join('')}</div></div>
    <div class="card"><h2 style="font-size:20px">Take a break</h2><p class="muted" style="margin-top:4px;font-size:14px">${a.breakUntil > Date.now() ? `You're on a break until ${when(a.breakUntil)}. Real-mode play is paused.` : 'Pause Real-mode play for a while. You can still browse.'}</p>
      ${a.breakUntil > Date.now() ? '' : `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[[1, '24 hours'], [7, '7 days'], [30, '30 days']].map(([d, l]) => `<button class="btn btn-dark btn-sm" data-break="${d}">${l}</button>`).join('')}</div>`}</div>
    <div class="card" style="border-color:var(--red-1)"><h2 style="font-size:20px">Self-exclusion</h2><p class="muted" style="margin-top:4px;font-size:14px">Lock your account for 6 months or longer. You will be logged out and can't sign in until it ends. This can't be undone early.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[[182, '6 months'], [365, '1 year']].map(([d, l]) => `<button class="btn btn-red btn-sm" data-excl="${d}">${l}</button>`).join('')}</div></div>
    <p class="notice">If gaming stops being fun, talk to someone you trust, or visit <a href="https://www.begambleaware.org" target="_blank" rel="noopener" style="color:var(--gold-1)">BeGambleAware</a> or <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener" style="color:var(--gold-1)">Gambling Therapy</a> for free, confidential help.</p></div>`;
  rgLimits();   // r36.43
  $('[data-lim]').onsubmit = async e => { e.preventDefault(); const f = e.target; if (!(await (await SFY()).okRaise(a.limits, { daily: f.daily.value, weekly: f.weekly.value, monthly: f.monthly.value }))) return; try { await st.api('limits', { daily: f.daily.value, weekly: f.weekly.value, monthly: f.monthly.value }); toast(st.me().limits.pending ? 'Saved. Higher limits apply in 48 hours.' : 'Limits saved.'); render(); } catch (err) { toast(err.message, 'red'); } };
  $$('[data-rem]').forEach(b => b.onclick = async () => { try { await st.api('rg', { reminder: +b.dataset.rem }); resetReminder(); toast(+b.dataset.rem ? `Reminder every ${b.dataset.rem} minutes.` : 'Reminder off.'); render(); } catch (err) { toast(err.message, 'red'); } });
  $$('[data-tl]').forEach(b => b.onclick = async () => { const n = +b.dataset.tl, c = timeLimit().cur, up = c > 0 && (!n || n > c); if (up && !(await confirmBox('Raise your limit?', 'A longer time limit, or none, starts in 48 hours. Until then the current one stays.', 'Raise in 48 hours'))) return; setTimeLimit(n); toast(up ? 'Saved. It starts in 48 hours.' : n ? `Daily limit: ${b.textContent}.` : 'Daily limit off.'); limits(); });
  $$('[data-break]').forEach(b => b.onclick = async () => { if (await confirmBox('Take a break', `Pause Real-mode play for ${b.textContent}? You can't end the break early.`, 'Start break')) { try { await st.api('rg', { breakDays: +b.dataset.break }); render(); } catch (err) { toast(err.message, 'red'); } } });
  $$('[data-excl]').forEach(b => b.onclick = async () => { if (await confirmBox('Self-exclude', `Lock your account for ${b.textContent}? You will be logged out now and can't sign in until ${new Date(Date.now() + b.dataset.excl * 864e5).toLocaleDateString('en-GB')}.`, 'Lock account')) { try { await st.api('rg', { excludeDays: +b.dataset.excl }); } catch {} await st.logout(); toast('Your account is locked.'); go('#/'); } });
}
function notifications() {
  const a = st.me();
  if (!a) return go('#/auth');
  view.innerHTML = `<div class="narrow">${backHead('Notifications')}<div class="card list mlist">${newsCard()}</div><div class="card">${a.notes?.length ? a.notes.map(n => `<div class="row" style="align-items:flex-start;padding:12px 0"><span>${n.read ? '' : '<span style="color:var(--red-1)">● </span>'}${esc(n.text)}</span><span class="muted" style="font-size:12px;white-space:nowrap">${when(n.at)}</span></div>`).join('') : '<div class="empty">No notifications.</div>'}</div></div>`;
  if (st.unread()) st.api('profile', { notesRead: true }).then(shell).catch(() => {});
}

// ---------------- static pages ----------------
const cashOpen = () => st.conf().cash === true;   // r37.04: the wallet really takes deposits now (the server says so)
const PAGES = {
  about: ['About Vegas Games', `<p>Vegas Games is a slots entertainment product with original slot games from fictional studios, jackpots, a daily Champion Wheel, missions and a VIP club.</p><p>In Real mode you play from your account balance in EUR. Cash from approved deposits and what it wins can be withdrawn; sign-up gifts and Bonus can only be played. Demo mode uses free practice credits.</p>`],
  terms: ['Terms & conditions', TERMS_HTML],
  privacy: ['Privacy policy', `<p>We store your username, email, date of birth, a hashed password and your play history so the service works. Passwords and PINs are stored as salted PBKDF2 hashes.</p><p>To find accounts that belong to the same person we keep a coded mark of your devices and internet connections (90 days for connections), never the address itself. If you send an identity document it is encrypted and deleted after the check.</p><p>Once a day we make an encrypted safety copy of accounts and balances. Copies are kept for 30 days.</p><p>Vegas Games staff can see your account and play history to give support. Ask support to delete your account at any time.</p><p>If the app breaks on your phone it sends us a short technical note: the error, the page or game, the app version, the last pages opened and the kind of phone. It never contains passwords, codes, messages or amounts.</p><p>A picture you send to support is made smaller on your phone, without its place and camera data. We keep at most 20 for each conversation, for 90 days.</p><p>When a search finds no game, we count the words you searched for, without your name.</p>`],
  responsible: ['Responsible play', `<p>Play for fun, set limits and take breaks. Use <a href="#/account/limits" style="color:var(--gold-1)">Responsible play</a> in your account to set top-up limits, reminders, breaks or a full self-exclusion.</p><p>Signs to watch: playing longer than planned, chasing losses, hiding play from others, feeling anxious when not playing.</p><p>Free, confidential help: <a href="https://www.begambleaware.org" target="_blank" rel="noopener" style="color:var(--gold-1)">BeGambleAware</a>, <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener" style="color:var(--gold-1)">Gambling Therapy</a>.</p>`]
};
function info(id) {
  const [t, html] = PAGES[id] || PAGES.about;
  view.innerHTML = `<div class="narrow">${backHead(t, st.me() ? '#/menu' : '#/')}<div class="card" style="line-height:1.6">${html}</div>${footer()}</div>`;
}

// ---------- r36.44 Help & FAQ ----------
const FAQ = [
  ['Account', [
    ['How do I create an account?', 'Tap Join, choose a username and password, confirm you are 18 or older and accept the terms. You can play right away.'],
    ['I forgot my password.', 'Contact support from the menu (Contact support). After we check it is your account, we reset the password and you set a new one in My Account → Security.'],
    ['How do I keep my account safe?', 'Use a password you don\'t use anywhere else, turn on the login PIN in My Account → Security, and check Signed-in devices there: you can sign out any browser you don\'t recognise.'],
    ['Can I have more than one account?', 'No. One account per person. Extra accounts can be closed and their bonuses removed.']]],
  ['Balance and Bonus', [
    ['What is the difference between Cash and Bonus?', 'Your balance has two parts. Stakes use Cash first, then Bonus. Wallet shows both parts and what each one can be used for.'],
    ['How do I use a promo code?', 'Open Wallet, type the code under Promo code and tap Apply. Each code works once per account, while it is active and has uses left.'],
    ['How does Invite a friend work?', 'When it is switched on, Menu → Invite a friend gives you a personal link. When your friend has played the paid rounds shown there, you both get the Bonus shown there.'],
    ['Where do I see what happened to my balance?', 'My Account → Game history lists every round and every transaction. You can download it as a CSV file.']]],
  ['Games', [
    ['Are the results fair?', 'Every result is decided by the server with a cryptographic random number generator, never by your device. In Game history, tap Verify on any round to get a receipt code you can send to support.'],
    ['What is Practice (Demo) mode?', 'Practice rounds use free practice credits on your device only. They don\'t change your balance and don\'t count for tournaments.'],
    ['How do jackpots work?', 'A small part of every paid stake grows the jackpot meters. A jackpot can drop at random on any paid spin. The Jackpots page lists the last winners.'],
    ['How do tournaments work?', 'The Daily Tournament has one slot a day: your best win in one paid round, as a multiple of your stake, places you on the board. Weekly tournaments are on the Tournaments page. Only real players are on the boards.'],
    ['What if my connection drops during a round?', 'The round is finished on the server. Open the game again: an open bonus continues where it stopped, and Game history shows the result.']]],
  ['Responsible play', [
    ['How do I set limits?', 'My Account → Responsible play: top-up, loss and wager limits (daily, weekly, monthly), a daily time limit and reality-check reminders. Lower limits apply at once, higher ones after 48 hours.'],
    ['How do I take a break or self-exclude?', 'My Account → Responsible play: a break of 24 hours, 7 or 30 days, or self-exclusion for 6 months or longer. A break or exclusion can\'t be ended early.'],
    ['Where can I check my play?', 'Responsible play → Check your play: nine short questions. Your answers stay on your device.']]],
  ['Support', [
    ['How do I contact support?', 'Tap the chat button or Menu → Contact support. The assistant answers first; a person from our team takes over when needed.']]]
];
function faqPage() {
  view.innerHTML = `<div class="narrow">${backHead('Help & FAQ', st.me() ? '#/menu' : '#/')}
    <form class="searchbox" data-faqs role="search" style="margin-bottom:10px">${I.search}<input type="search" placeholder="Search the help" data-faqq autocomplete="off" aria-label="Search the help"></form>
    ${FAQ.map(([sec, qs]) => `<section class="card faq" data-faqsec><h2 style="font-size:18px;margin:0 0 6px">${esc(sec)}</h2>${qs.map(([q, a]) => `<details data-faq><summary>${esc(q)}</summary><p class="muted" style="line-height:1.55;margin:6px 0 4px">${esc(a)}</p></details>`).join('')}</section>`).join('')}
    <div class="card" style="text-align:center"><p class="muted">Didn't find your answer?</p><button class="btn btn-gold" data-chat>Contact support</button></div>${footer()}</div>`;
  $('[data-faqs]').onsubmit = e => e.preventDefault();
  $('[data-faqq]').oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('[data-faq]').forEach(d => { const hit = !q || d.textContent.toLowerCase().includes(q); d.hidden = !hit; if (q && hit) d.open = true; }); $$('[data-faqsec]').forEach(s => s.hidden = !$$('[data-faq]', s).some(d => !d.hidden)); };
}
// ---------- r36.44 self-check: nine questions about the last 12 months (answers stay on this device) ----------
const SELF_Q = ['Have you staked more than you could really afford to lose?', 'Have you needed bigger stakes to get the same excitement?', 'Have you come back another day to try to win back money you lost?', 'Have you borrowed money or sold something to get money to play?', 'Have you felt you might have a problem with gambling?', 'Has gambling caused you health problems, including stress or anxiety?', 'Have people criticised your gambling or told you that you had a problem, whatever you thought?', 'Has your gambling caused money problems for you or your household?', 'Have you felt guilty about the way you gamble or what happens when you gamble?'];
function selfTest() {
  const opts = ['Never', 'Sometimes', 'Most of the time', 'Almost always'];
  view.innerHTML = `<div class="narrow">${backHead('Check your play', st.me() ? '#/account/limits' : '#/page/responsible')}
    <div class="card"><p class="muted" style="margin-top:0">Think about the last 12 months. This is a self-check, not a diagnosis. Nothing is sent anywhere.</p>
    <form data-st>${SELF_Q.map((q, i) => `<fieldset class="stq" style="border:0;padding:0;margin:0 0 12px"><legend style="font-weight:700;margin-bottom:6px">${i + 1}. ${esc(q)}</legend><div style="display:flex;gap:6px;flex-wrap:wrap">${opts.map((o, v) => `<label class="chip"><input type="radio" name="q${i}" value="${v}" required> ${o}</label>`).join('')}</div></fieldset>`).join('')}
    <button class="btn btn-gold btn-block">See my result</button></form><div data-str></div></div>${footer()}</div>`;
  $('[data-st]').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target); let sc = 0; for (let i = 0; i < SELF_Q.length; i++) sc += +(f.get('q' + i) || 0);
    const [lvl, txt] = sc === 0 ? ['Low risk', 'Your answers show no signs of a problem. Keep playing for fun and keep your limits.'] : sc <= 2 ? ['Some risk', 'A few answers suggest your play could start to cause problems. Setting loss and wager limits now is a good idea.'] : sc <= 7 ? ['Moderate risk', 'Your answers suggest gambling is causing some problems. Set limits now and consider a break. Talking to someone you trust or a free helpline can help.'] : ['High risk', 'Your answers suggest gambling is causing you serious problems. Please take a break or self-exclude now and reach out for free, confidential help.'];
    $('[data-str]').innerHTML = `<div class="card" style="border-color:${sc > 7 ? 'var(--red-1)' : '#d9a441'};margin-top:12px" data-stres><h2 style="font-size:20px;margin:0">${lvl}</h2><p class="muted">Score ${sc} of ${SELF_Q.length * 3}. ${txt}</p>
      <div style="display:grid;gap:8px">${st.me() ? '<a class="btn btn-gold" href="#/account/limits">Set limits or take a break</a>' : ''}<a class="btn btn-dark" href="https://www.begambleaware.org" target="_blank" rel="noopener">BeGambleAware (free help)</a><a class="btn btn-dark" href="https://www.gamblingtherapy.org" target="_blank" rel="noopener">Gambling Therapy (free, many languages)</a></div></div>`;
    $('[data-stres]').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}
// ---------- r36.46 invite a friend ----------
async function invitePage() {
  view.innerHTML = `<div class="narrow">${backHead('Invite a friend', '#/menu')}<div class="card" data-inv><p class="muted">Loading…</p></div>${footer()}</div>`;
  try {
    const r = await st.api('referInfo'), box = $('[data-inv]'); if (!box) return;
    if (!r.on) { box.innerHTML = '<p class="muted">Invite a friend is not running right now. Check back later.</p>'; return; }
    const link = `${location.origin}/#/auth?tab=register&ref=${encodeURIComponent(r.code)}`;
    box.innerHTML = `<h2 style="font-size:20px;margin-top:0">Play together, get Bonus</h2><p class="muted">Send your link to a friend aged 18 or older. When your friend has played ${r.rounds} paid rounds, ${r.inviter > 0 ? `you get <b>${st.fmt(r.inviter)}</b> Bonus` : ''}${r.inviter > 0 && r.friend > 0 ? ' and ' : ''}${r.friend > 0 ? `your friend gets <b>${st.fmt(r.friend)}</b> Bonus` : ''}. Up to ${r.max} friends a month.</p>
      <input class="inp" readonly value="${esc(link)}" data-invl aria-label="Your invite link"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button class="btn btn-gold" data-invc>Copy link</button><button class="btn btn-dark" data-invs>Share</button></div>
      <div class="mst" style="margin-top:12px"><div class="k"><b>${r.joined}</b><small>friends who started playing</small></div><div class="k"><b>${st.fmt(r.earned)}</b><small>Bonus you received</small></div></div>`;
    $('[data-invc]').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied.'); } catch { $('[data-invl]').select(); } };
    $('[data-invs]').onclick = async () => { if (navigator.share) { try { await navigator.share({ title: 'Vegas Games', text: 'Join me at Vegas Games', url: link }); } catch {} } else { try { await navigator.clipboard.writeText(link); toast('Link copied.'); } catch {} } };
  } catch (e) { $('[data-inv]').innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
}

// ---------------- support chat ----------------
const BOT = [
  [/euro|eur|balance|top.?up|deposit|money|credit/i, 'Open Wallet to see your Cash and Bonus. When deposits are open, choose Deposit there; the amount is added after our team has checked the transfer.'],
  [/withdraw|cash ?out|payout/i, 'Open Wallet → Withdraw. Cash from approved deposits and what it wins can be withdrawn; sign-up gifts and Bonus can only be played.'],
  [/wheel|spin.*day/i, 'You can spin the Champion Wheel once every 24 hours. Bonus prizes are multiplied by your VIP tier.'],
  [/mission/i, 'Open Slot Missions, opt in, then play. When the bar is full, claim your reward under Completed.'],
  [/free ?spin/i, 'Free spins play on any slot in Real mode and are used before your balance. You can switch that off in the stake drawer.'],
  [/jackpot/i, 'Jackpots can drop on any paid spin in Real mode. Each stake grows the ♠ GRAND, ♦ MAJOR, ♥ MINOR and ♣ MINI meters.'],
  [/password|pin|log ?in|sign ?in|account|forgot/i, 'Change your password or turn on the login PIN in My Account → Security. If you forgot your password, our team can reset it for you.'],
  [/limit|break|exclu|addict|stop/i, 'Set limits, reminders, breaks or self-exclusion in My Account → Responsible play. You can also reach BeGambleAware for free help.'],
  [/vip|tier|point/i, 'You get 1 VIP point per €1 staked in Real mode. Tiers: Amateur, Pro, Champion, Master, Invincible.']
];
// ---------- live support: saved on the server, answered by the Vegas Assistant until a person takes over ----------
const CHAT_Q = ['Add EUR', 'Free spins', 'Champion Wheel', 'Jackpots', 'Limits', 'Password'];
// visitors get their own secret for their conversation (only its hash is stored on the server)
const guestSecret = (make) => { try { let g = localStorage.getItem('vg-gs'); if (!g && make) { const a = new Uint8Array(24); crypto.getRandomValues(a); g = btoa(String.fromCharCode(...a)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]); localStorage.setItem('vg-gs', g); } return g; } catch { return null; } };
const chatArgs = () => st.me() ? {} : { gs: guestSecret(true) };
const newCid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
let chatUnread = 0, chatOpen = null;
const PEND = 'vg-chat-pending';
const CPIC = () => import('./chatpic.js');
const loadPend = () => { try { return JSON.parse(localStorage.getItem(PEND)) || []; } catch { return []; } };
const savePend = p => { try { localStorage.setItem(PEND, JSON.stringify(p.filter(x => !x.src))); } catch {} };
function paintFab() {
  const f = $('.fab'); if (!f) return;
  if (!f.querySelector('img[src*="skin/chat"]')) f.innerHTML = '<img src="/img/skin/chat.webp" alt="" draggable="false"><span class="fab-n" hidden></span>';
  const n = f.querySelector('.fab-n'); n.hidden = !chatUnread; n.textContent = chatUnread > 9 ? '9+' : chatUnread;
  f.setAttribute('aria-label', chatUnread ? `Live support, ${chatUnread} unread repl${chatUnread === 1 ? 'y' : 'ies'}` : 'Live support chat');
}
async function pollUnread() {
  if (chatOpen || document.hidden || (!st.me() && !guestSecret(false))) return;
  try { const j = await st.api('chat', chatArgs(), { timeout: 8000 }); chatUnread = j.chat.unread || 0; paintFab(); } catch {}
}
setInterval(pollUnread, 30000); document.addEventListener('visibilitychange', pollUnread); setTimeout(pollUnread, 2500);
const hhmm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const SPADE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 6 4 8.5 4 13a4 4 0 0 0 7 2.6c-.2 2-1 3.6-2.4 5.4h6.8c-1.4-1.8-2.2-3.4-2.4-5.4A4 4 0 0 0 20 13c0-4.5-5-7-8-11z" fill="currentColor"/></svg>';
function openChat() {
  if (chatOpen) return;
  let msgs = [], pend = loadPend(), timer = 0, alive = true, CP = null, pick = null;
  const w = document.createElement('div'); w.className = 'chatw';
  w.innerHTML = `<div class="chatp" role="dialog" aria-modal="true" aria-labelledby="chat-h">
    <div class="chat-top"><img class="chat-logo" src="img/logo-sm.webp" alt="Vegas Games"></div>
    <div class="chat-h"><svg class="chat-hic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><h2 id="chat-h">Live support</h2><button class="chat-x" data-cx aria-label="Close live support">${I.close.replace('<svg', '<svg width="22" height="22"')}</button></div>
    <div class="chat-msgs" data-msgs aria-live="polite"><p class="chat-load">Loading your conversation…</p></div>
    <div class="chat-q">${CHAT_Q.map(q => `<button type="button" class="chat-chip" data-q="${q}">${q}</button>`).join('')}</div>
    <form class="chat-in" data-cf><label class="sr" for="cm">Message</label><input id="cm" placeholder="Type a message" autocomplete="off" maxlength="1000" enterkeyhint="send"><button class="chat-send" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5l2.6 7.4L15 12l-9.4 1.1z" fill="currentColor"/></svg></button></form>
  </div>`;
  document.body.append(w); document.body.classList.add('chat-on'); chatOpen = w;
  const box = $('[data-msgs]', w), inp = $('#cm', w), panel = $('.chatp', w);
  // keep the input and Send above the phone keyboard
  const vv = window.visualViewport;
  const fit = () => { if (!vv) return; panel.style.height = vv.height + 'px'; panel.style.top = vv.offsetTop + 'px'; box.scrollTop = box.scrollHeight; };
  vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); fit();
  const bubble = m => {
    if (m.role === 'player') return `<div class="cm me${m.state ? ' ' + m.state : ''}"><div class="cb">${m.pic || m.src || m.gone ? (CP?.html(m) || '') + (m.text ? `<span class="cp-t">${esc(m.text)}</span>` : '') : esc(m.text)}</div><small>${m.state === 'sending' ? 'Sending…' : m.state === 'failed' ? `Not sent. <button type="button" data-retry="${m.cid}">Retry</button>` : hhmm(m.at)}</small></div>`;
    const bot = m.role === 'bot';
    return `<div class="cm ${bot ? 'bot' : 'agent'}"><span class="cav" aria-hidden="true">${bot ? SPADE : esc((m.author || 'S')[0].toUpperCase())}</span><div><div class="cmh"><b>${bot ? 'Vegas Assistant' : esc(m.author) + ' · Support'}</b><small>${hhmm(m.at)}</small></div><div class="cb">${esc(m.text)}</div></div></div>`;
  };
  const paint = () => {
    const ids = new Set(msgs.map(m => m.cid).filter(Boolean)); pend = pend.filter(p => !ids.has(p.cid)); savePend(pend);
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = [...msgs, ...pend].map(bubble).join('');
    if (near || pend.length) box.scrollTop = box.scrollHeight;
    CP?.fill(msgs, chatArgs(), () => { if (alive) { const y = box.scrollHeight - box.scrollTop; paint(); box.scrollTop = box.scrollHeight - y; } });
  };
  const load = async (read) => {
    try { const j = await st.api(read ? 'chat' : 'chat', { ...chatArgs(), step: read ? 'read' : undefined }, { timeout: 10000 }); const before = msgs.length; msgs = j.chat.msgs; chatUnread = 0; paintFab(); paint(); if (!read && j.chat.unread) load(true); return before !== msgs.length; }
    catch (e) { if (!msgs.length) box.innerHTML = `<p class="chat-load">Can't load the conversation. <button type="button" data-reload>Try again</button></p>`; }
  };
  const send = async p => {
    p.state = 'sending'; paint();
    try { const j = await st.api('chat', { ...chatArgs(), step: 'send', text: p.text, cid: p.cid, ...(p.src ? { pic: p.src } : {}) }, { timeout: p.src ? 40000 : 15000 }); msgs = j.chat.msgs; paint(); if (j.chat.unread) load(true); }
    catch (e) { p.state = 'failed'; savePend(pend); paint(); if (e.status && e.status < 500) toast(e.message, 'red'); }
  };
  const ask = (t, src) => { t = String(t || '').trim(); if (!t && !src) return; const p = { cid: newCid(), role: 'player', text: t, ...(src ? { src } : {}), at: Date.now(), state: 'sending' }; pend.push(p); savePend(pend); send(p); };
  w.addEventListener('click', e => {
    if (e.target === w || e.target.closest('[data-cx]')) return close();
    const q = e.target.closest('[data-q]'); if (q) return ask(lang() === 'ro' ? q.textContent : q.dataset.q);
    const r = e.target.closest('[data-retry]'); if (r) { const p = pend.find(x => x.cid === r.dataset.retry); if (p) send(p); }
    const cp = e.target.closest('[data-cp]'); if (cp) return CP?.open(cp.querySelector('img')?.src);
    if (e.target.closest('[data-reload]')) load(true);
  });
  $('[data-cf]', w).onsubmit = e => { e.preventDefault(); ask(inp.value, pick?.get()); inp.value = ''; inp.focus(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  function close() { alive = false; clearInterval(timer); vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); document.removeEventListener('keydown', onKey); w.remove(); document.body.classList.remove('chat-on'); chatOpen = null; $('.fab')?.focus(); }
  paint(); load(true).then(() => { pend.filter(p => p.state !== 'sending').forEach(p => { p.state = 'failed'; }); paint(); });
  CPIC().then(m => { if (!alive) return; CP = m; m.css(); if (st.me()) pick = m.picker($('[data-cf]', w)); paint(); }).catch(() => {});   // r37.25: pictures, for signed-in players
  timer = setInterval(() => { if (alive && !document.hidden) load(true); }, 4000);
  setTimeout(() => inp.focus({ preventScroll: true }), 50);
}

// ---------------- reality check & motion ----------------
startRg();
function applyMotion() { document.documentElement.classList.toggle('reduced', st.isReduced()); }
try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', applyMotion); } catch {}

applyMotion(); applyLite();
applyUiSize(); applyContrast();
// r36: before the fix, high contrast made the page wider than the screen and the phone zoomed out to fit it (about 720 px wide,
// "desktop" look). The phone keeps that zoom when the app is reopened, so when the page is shown smaller than the screen,
// bring the scale back to 1 once; pinch-zoom stays allowed afterwards.
function resetZoomOut() {
  const m = document.querySelector('meta[name=viewport]'), vv = window.visualViewport;
  const out = (vv && vv.scale < 0.95) || (screen.width > 0 && innerWidth > screen.width * 1.08 && matchMedia('(pointer:coarse)').matches);
  if (!m || !out || m.dataset.fix) return;
  const base = m.getAttribute('content'); m.dataset.fix = '1';
  m.setAttribute('content', base + ',minimum-scale=1,maximum-scale=1');
  setTimeout(() => { m.setAttribute('content', base); delete m.dataset.fix; }, 600);
}
resetZoomOut(); addEventListener('pageshow', resetZoomOut);
// a phone that still shows the app much wider than a phone screen (Chrome's own page zoom is set below 100%): say how to fix it, once per visit
setTimeout(() => {
  const coarse = matchMedia('(pointer:coarse)').matches, tall = innerHeight / innerWidth > 1.6;
  if (coarse && tall && innerWidth >= 560 && !sessionStorage.getItem('vg-zoomtip')) { try { sessionStorage.setItem('vg-zoomtip', '1'); } catch {} toast('The app looks zoomed out. Close it fully and open it again; if it stays small: Chrome › Settings › Accessibility › Page zoom → 100%.'); }
}, 2000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resetZoomOut(); });
view.innerHTML = '<div class="boot"><img src="img/logo-sm.webp" alt="Vegas Games" width="360" height="236"></div>';
// First paint waits for the web fonts too (at most 1.5 s): drawing with the fallback font and swapping
// later changed text heights after the screen was shown.
// The wait is counted from the start of the page load (not from this line), so a slow phone does not wait on top of the time it already spent downloading code.
const fontsReady = Promise.race([document.fonts?.ready || Promise.resolve(), new Promise(r => setTimeout(r, Math.max(300, 1500 - performance.now())))]);
addEventListener('vg:mt', () => { if (!document.querySelector('.game')) shell(); });   // r37.26
addEventListener('vg:hide', () => { if (/^#\/(home|casino)?($|\?)/.test(location.hash || '#/')) { const y = scrollY; render(); scrollTo(0, y); } });   // r37.15: a casino game was hidden or shown in the admin
Promise.all([st.init(), loadManifest(), fontsReady]).finally(() => { LK.check(true); render(); });

// ---------- daily login bonus (signed-in players; once per UTC day, 7-day ladder) ----------
const DAILY_DEF = [{ kind: 'bonus', value: 0.5 }, { kind: 'bonus', value: 1 }, { kind: 'fs', value: 5 }, { kind: 'bonus', value: 2 }, { kind: 'bonus', value: 3 }, { kind: 'fs', value: 15 }, { kind: 'bonus', value: 10 }];
let dailyShown = false;
// r36.86: news first (once per update), then the daily and welcome gifts when it is closed
const maybeNews = () => newsPopup(() => { if (!document.querySelector('.modal,.game')) { maybeDaily(); maybeWelcome(); } });
function maybeDaily() {
  const a = st.me(); if (!a || dailyShown || termsPending() || document.querySelector('.modal,.game')) return;
  const today = new Date().toISOString().slice(0, 10), yday = new Date(Date.now() - 864e5).toISOString().slice(0, 10), d = a.daily || {};
  if (d.lastDay === today) return;
  try { if (sessionStorage.getItem('vg-daily') === today) return; sessionStorage.setItem('vg-daily', today); } catch {}
  dailyShown = true;
  const next = d.lastDay === yday ? (d.streak % 7) + 1 : 1;
  const lbl = r => r.kind === 'fs' ? `${r.value} FS` : st.fmt(r.value);
  const draw = (rw, cur, done) => `<div class="daily">${rw.map((r, i) => `<div class="dd ${i + 1 < cur || (done && i + 1 === cur) ? 'got' : ''} ${i + 1 === cur ? 'cur' : ''} ${i === 6 ? 'big' : ''}"><small>DAY ${i + 1}</small><img src="/img/daily/${r.kind === 'fs' ? 'star.png' : i === 6 ? 'crown.png' : 'coins.webp'}" alt="" draggable="false"><b>${lbl(r)}</b></div>`).join('')}</div>`;
  setTimeout(() => { if (document.querySelector('.modal,.game')) { dailyShown = false; try { sessionStorage.removeItem('vg-daily'); } catch {} return; } modal('Daily bonus', `<p class="muted" style="text-align:center;margin:0 0 10px">Come back every day: the prize grows up to day 7.</p><div data-d>${draw(DAILY_DEF, next, false)}</div><button class="btn btn-gold btn-block" data-claim>Collect day ${next}</button>`, (b, close) => {
    st.api('daily', {}).then(j => { if (j.rewards) b.querySelector('[data-d]').innerHTML = draw(j.rewards, next, false); }).catch(() => {});
    b.querySelector('[data-claim]').onclick = async e => {
      e.target.disabled = true;
      try {
        const j = await st.api('daily', { step: 'claim' });
        b.querySelector('[data-d]').innerHTML = draw(j.rewards, j.day, true);
        confetti(); e.target.textContent = `+${lbl(j.reward)} added`; setTimeout(close, 1400);
      } catch (err) { toast(err.message, 'red'); close(); }
    };
  }, null, { center: true, cls: 'dailybox' }); }, 700);
}
