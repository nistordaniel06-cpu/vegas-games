// Shared UI helpers: escaping, toasts, modals, game tiles, confetti.
import { lang } from './i18n.js';
import { I } from './icons.js';
import { favs } from './store.js';
import { entry, ownCover } from './registry.js';

export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// painted versions of the classic symbols (used everywhere a game has no art of its own)
const PAINTED = new Set(['seven', 'bell', 'melon', 'grapes', 'cherry', 'lemon', 'orange', 'plum', 'star', 'crown', 'clover', 'dollar', 'diamond', 'key', 'suit-heart', 'suit-diamond', 'suit-spade', 'suit-club']);
export const art = s => PAINTED.has(s) ? `img/sym/${s}.webp` : `img/art/${s}.svg`;
// r37.17: the look of the buttons in all games (css/buttons.css), loaded when the first game opens
export const pageCss = () => { if (!document.getElementById('pgcss')) document.head.append(Object.assign(document.createElement('link'), { id: 'pgcss', rel: 'stylesheet', href: '/css/pages.css' })); };   // r37.19
export const btnCss = () => { if (!document.getElementById('btncss')) document.head.append(Object.assign(document.createElement('link'), { id: 'btncss', rel: 'stylesheet', href: '/css/buttons.css' })); };
export const go = hash => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
// Same, but replaces the current history entry (used where going back to this entry would bounce
// forward again, e.g. the sign-in page that forwards to `next`).
export const goReplace = hash => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.replace(location.pathname + location.search + hash); };
// Where "leave the game" goes: the last lobby page the player was on (never a game or the sign-in page).
let lobbyHash = '#/';
export const rememberLobby = h => { if (!/^#\/(game|auth|table)\b/.test(h)) lobbyHash = h || '#/'; };
export const lobbyTarget = () => lobbyHash;

export function toast(text, kind = '') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + kind; t.textContent = text; box.append(t);
  setTimeout(() => t.remove(), 3200);
}

let openModals = 0;
export function modal(title, html, onMount, onClose, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal' + (opts.center ? ' center' : '') + (opts.vgp ? ' vgp' : '') + (opts.cls ? ' ' + opts.cls : '') + (document.querySelector('.tg,.igx,.game,.gbtn') ? ' gmodal' : '');
  // opts.vgp: the game-panel look (onyx, gold rules, optional round emblem and subtitle); the body scrolls, the head stays
  wrap.innerHTML = opts.vgp
    ? `<div class="sheet vgp-sheet${opts.emblem ? ' has-emb' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">${opts.emblem ? `<div class="vgp-emb" aria-hidden="true">${opts.emblem}</div>` : ''}<div class="sheet-h"><h2><span>${esc(title)}</span></h2><button class="x" data-close aria-label="Close">${I.close.replace('<svg', '<svg width="24" height="24"')}</button></div>${opts.sub ? `<p class="vgp-sub">${opts.sub}</p>` : ''}<div class="sheet-b">${html}</div></div>`
    : `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h2>${esc(title)}</h2><button class="x" data-close aria-label="Close">${I.close.replace('<svg', '<svg width="26" height="26"')}</button></div><div class="sheet-b">${html}</div></div>`;
  const prev = document.activeElement;
  let closed = false;
  const close = () => { if (closed) return; closed = true; wrap.remove(); openModals--; document.removeEventListener('keydown', onKey); prev?.focus?.(); onClose?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap); openModals++;
  onMount?.(wrap.querySelector('.sheet-b'), close);
  wrap.querySelector('.x').focus();
  return close;
}

export function confirmBox(title, text, okLabel = 'Confirm') {
  return new Promise(res => {
    let ok = false;
    modal(title, `<p class="cbtext">${esc(text)}</p><div class="cbbtns"><button class="btn btn-dark" data-no>Cancel</button><button class="btn btn-gold" data-yes>${esc(okLabel)}</button></div>`,
      (b, close) => { b.querySelector('[data-no]').onclick = close; b.querySelector('[data-yes]').onclick = () => { ok = true; close(); }; },
      () => res(ok), { center: true, cls: 'confirm' });
  });
}

// r36.92: these covers carry the name of the game in the picture, so the lobby does not write it a second time over it
export const TITLED = new Set(['vegas-frost-vault', 'vegas-magma-grove', 'vegas-final-whistle', 'vegas-velvet-orbit', 'vegas-rose-bazaar', 'vegas-onyx-avenue', 'vegas-comet-atlas', 'vegas-raven-prism', 'vegas-clover-forge', 'vegas-oath-of-steel', 'vegas-dune-clock', 'vegas-ember-codex', 'vegas-solar-roar', 'vegas-royal-gambit', 'vegas-sapphire-noon', 'vegas-lunar-pearl',
  'vegas-ruby-trio-5', 'vegas-stacked-sevens-40', 'vegas-star-return-10', 'vegas-lucky-dice-20', 'vegas-fortune-wheel-10', 'vegas-horseshoe-30', 'vegas-royal-stacks-100', 'vegas-retro-bars-1',
  'vegas-desert-queen-20', 'vegas-splash-fruits-20', 'vegas-ways-27', 'vegas-star-signs-20', 'vegas-bonanza', 'vegas-olimp-gates', 'vegas-last-midnight', 'royal-crown-40', 'blazing-sevens', 'candy-cascade', 'thunder-peak', '40-golden-bells', 'lucky-clover-link', 'diamond-fortune', 'cherry-inferno', 'desert-scroll', 'big-catch-reels', 'ruby-classic-15', 'fruit-fiesta', 'super-hot-20', 'golden-bell-deluxe', 'neon-sevens', 'clover-stacks', 'crown-of-sevens', 'midnight-diamonds', 'lucky-lemons', 'vegas-nights-40', 'grape-escape', 'treasure-vault', 'hot-melon-5', 'star-burst-20', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble', 'vegas-golden-bells-10', 'vegas-golden-bells-6', 'vegas-pirate-choice-20', 'vegas-dragon-coins-20', 'vegas-joker-reels-5', 'vegas-hot-chilli-30', 'vegas-crown-deal-10', 'vegas-hot-six-40', 'vegas-cash-ringer-20', 'vegas-streak-sevens-5', 'vegas-two-way-stars-20', 'vegas-lucky-hold-10', 'vegas-alley-cats-20', 'vegas-gem-quake', 'vegas-giant-harvest-40', 'vegas-dice-sum-10', 'vegas-twin-crowns-10', 'vegas-kings-row-20', 'vegas-four-corners-20', 'vegas-blue-diamonds-5', 'vegas-pharaoh-gate-20', 'vegas-amazon-drum-20', 'vegas-twin-tables-10', 'vegas-ring-of-sevens-5', 'vegas-sugar-trail', 'vegas-honey-hive', 'vegas-rolling-ways', 'vegas-gold-train', 'vegas-night-howl', 'vegas-mask-thief-20', 'vegas-tower-climb-20', 'vegas-mine-cart-20', 'vegas-gold-magnet-25', 'vegas-treasure-dig-25', 'vegas-cherry-tide', 'vegas-jungle-slice', 'vegas-neon-pulse', 'vegas-chilli-rush', 'vegas-ruby-beat', 'vegas-lemon-flare', 'vegas-plume-of-dawn', 'vegas-cobalt-crater', 'vegas-amethyst-court', 'vegas-crimson-belfry', 'vegas-sevens-ladder-5', 'vegas-royal-fruits-20', 'vegas-harbour-catch', 'vegas-temple-fall', 'vegas-wild-safari', 'vegas-cash-vault']);
/** r37.01: the heading of a page as a picture (made in Canva); the words stay in the heading for screen readers */
const TW = { slots: 228, casino: 264, jackpots: 377, promotions: 448, vip: 337, stats: 366, tournaments: 518, missions: 352, wheel: 589, live: 422, daily: 642, holdem: 532, wins: 512, signin: 287, create: 583, news: 458 };
// the same titles in Romanian (img/titles/ro): width and height; letters with marks above or below are taller
const TR = { casino: [290, 100], create: [398, 100], daily: [575, 100], jackpots: [498, 100], live: [426, 100], missions: [323, 100], promotions: [394, 130], signin: [585, 127], slots: [330, 100], stats: [767, 100], tournaments: [302, 100], vip: [367, 100] };
export const pageTitle = (k, text) => lang() === 'ro' && TR[k] ? `<h1 class="ptitle"><img src="/img/titles/ro/${k}.webp" alt="${esc(text)}" width="${TR[k][0]}" height="${TR[k][1]}" style="height:${Math.round(TR[k][1] * .42)}px" draggable="false" decoding="async"></h1>` : `<h1 class="ptitle"><img src="/img/titles/${k}.webp" alt="${esc(text)}" width="${TW[k]}" height="96" draggable="false" decoding="async"></h1>`;
export function cover(g) {
  const r = entry(g), tl = TITLED.has(g.id) && !ownCover(g.id), sub = g.label || (g.mode === 'ways' ? '243 WAYS' : g.lines === 1 ? '1 LINE' : g.lines + ' LINES');
  if (r.coverImage) return `<div class="cover img${tl ? ' titled' : ''}"><img src="${r.coverImage}" alt="${tl ? esc(g.title) : ''}" loading="lazy" decoding="async">${tl ? '' : r.logo ? `<img class="poster-logo" src="${r.logo}" alt="${esc(g.title)}" width="520" height="240" loading="lazy" decoding="async">` : `<span class="poster-title">${esc(g.title)}</span>`}<span class="poster-lines${sub.length > 12 ? ' long' : ''}">${sub}</span>${g.badge ? `<span class="badge">${g.badge}</span>` : ''}</div>`;
  return `<div class="cover t-${r.themeId}" style="--c1:${g.colors[0]};--c2:${g.colors[1]};--tbg:${r.theme.bg};--tpat:${r.theme.pattern};--tglow:${r.theme.glow}">
    <span class="rays"></span><span class="glow"></span>
    <img class="hero-sym" src="${art(g.icon)}" alt="" loading="lazy"><img class="side-sym l" src="${art(g.set[g.set.length - 1] === g.icon ? 'cherry' : g.set[g.set.length - 1])}" alt="" loading="lazy"><img class="side-sym r" src="${art(g.wild ? 'clover' : g.scatter || 'star')}" alt="" loading="lazy">
    <span class="ttl">${esc(g.title)}</span><span class="sub">${sub}</span>${g.badge ? `<span class="badge">${g.badge}</span>` : ''}</div>`;
}

export function tile(g, opts = {}) {
  const fav = favs().includes(g.id);
  return `<div class="tile${g.badge === 'NEW' ? ' t-new' : ''}${g.skin ? ' t-' + g.skin : ''}" data-tid="${g.id}">
    <a href="#/game/${g.id}">${cover(g)}</a>
    <button class="fav" data-fav="${g.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${I.heartFill}</button>
    <a class="tinfo" href="#/about/${g.id}" aria-label="About ${esc(g.title)}">i</a>
    <div class="name">${esc(g.title)}</div>
    ${opts.vol ? `<div class="vol" data-volt="${esc(opts.vol)}">${esc(opts.vol)} volatility</div>` : ''}
    ${opts.acts ? `<div class="acts"><a class="btn btn-gold btn-sm" href="#/game/${g.id}">Play</a></div>` : ''}
  </div>`;
}

export function confetti() {
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.append(c);
  const x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
  const P = Array.from({ length: 160 }, () => ({ x: W / 2, y: H / 2, vx: (Math.random() - .5) * 14, vy: Math.random() * -14 - 4, s: 4 + Math.random() * 6, c: ['#F5B82E', '#FFE07D', '#B81D24', '#fff'][Math.floor(Math.random() * 4)], r: Math.random() * 6 }));
  let t = 0;
  (function f() {
    x.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    if (++t < 150) requestAnimationFrame(f); else c.remove();
  })();
}

export const timeLeft = ms => {
  ms = Math.max(0, ms); const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
  return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
};
export const when = t => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
