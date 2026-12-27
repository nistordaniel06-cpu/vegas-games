// Table games: the full-screen table (Vegas header, the game, bottom bar Back / Rules / History / Sound),
// cards drawn in code, the API and the Demo wallet chip. Layers: decor (CSS) → cards/wheel → chips → text → controls.
import * as st from '../store.js';
import { esc, toast, modal, go, lobbyTarget, confirmBox, btnCss } from '../ui.js';
import { sfx, useGameSound, syncMusic } from '../sound.js';
import { money } from '../i18n.js';
import { tt, rulesHtml } from './tt.js';
import { BUILD } from '../build.js';
import { mixerHtml, mixerWire } from '../mixer.js';
btnCss(); if (!document.getElementById('tblook')) document.head.append(Object.assign(document.createElement('link'), { id: 'tblook', rel: 'stylesheet', href: '/css/tables-look.css' }));   // r37.16 the paint, only where a table opens

export const eur = c => money((Number(c) || 0) / 100);
export class TErr extends Error { constructor(m, status, code) { super(m); this.status = status; this.code = code; } }
let buildAt = 0;
async function newerBuild() {
  if (Date.now() - buildAt < 30000) return false; buildAt = Date.now();
  try {
    const t = await (await fetch('/js/build.js?t=' + Date.now(), { cache: 'no-store' })).text(), m = t.match(/BUILD = '([^']+)'/);
    return !!(m && m[1] !== BUILD && !sessionStorage.getItem('vg-rl-' + m[1]) && (sessionStorage.setItem('vg-rl-' + m[1], '1'), true));   // once per version, never a loop
  } catch { return false; }
}
// r36.67: the live Blackjack table to open: the one you already sit at, else the one with the most players that has a free
// seat (tables whose minimum bet you can afford first; on a tie the lower limits); null = no live table, play solo
async function busiestBj() {
  try {
    const [L, w] = await Promise.all([tapi('mpLobby'), tapi('state').catch(() => null)]);
    const T = (L.tables || []).filter(t => t.game === 'blackjack' && t.on !== false);
    const mine = T.find(t => t.mine); if (mine) return mine.id;
    const free = T.filter(t => t.players < (t.seats || 9)), bal = w ? (w.demo ?? 0) : Infinity;
    const ok = free.filter(t => t.min <= bal), pool = ok.length ? ok : free;
    pool.sort((a, b) => b.players - a.players || a.min - b.min);
    return pool[0]?.id || null;
  } catch { return null; }
}
let SID = '';   // r37.17 one visit to one table; the server ignores requests of a visit that has ended
export async function tapi(a, args = {}, keep = false) {
  const S = st.state();
  if (st.VIEW) throw new TErr('This is a preview: nothing is played or saved.', 409, 'view');
  let r;
  try { r = await fetch('/api/table', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) }, body: JSON.stringify({ a, ...(SID ? { sid: SID } : {}), ...args }), ...(keep ? { keepalive: true } : {}) }); }
  catch { throw new TErr(tt('offline'), 0, 'offline'); }
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw new TErr(j.error || tt('offline'), r.status, j.code);
  return j;
}
// r37.17: leaving a table tells the server at once, so the seat is free and the name is gone for the others. Closing or reloading
// the page says "maybe back" (8 seconds). A bet that is already on the table is played; its round is asked for when it is due.
export function visit(ctx, a, table, own = false) {   // own: the page keeps its visit for itself (two tables on one screen)
  const sid = uid(); if (!own) SID = sid; let live = true;
  const bye = soft => { if (live && st.me()) return tapi(a, { table, sid, ...(soft ? { soft: true } : {}) }, true); return Promise.resolve(null); };
  const onHide = () => { bye(true).catch(() => {}); };
  addEventListener('pagehide', onHide);
  ctx.onDestroy.push(() => {
    removeEventListener('pagehide', onHide); if (SID === sid) SID = '';
    bye(false).then(async r => { let n = 0; while (r?.due != null && n++ < 6) { await new Promise(k => setTimeout(k, Math.min(30000, r.due + 700))); r = await tapi('mpPoke', { table }); } if (r && st.me()) st.api('me').catch(() => {}); }).catch(() => {});
    live = false;
  });
  return sid;
}
export const uid = () => (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 20);
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const rankTxt = r => r === 'T' ? '10' : r;
// a playing card: face (rank + suit in the corners, a large suit in the middle) or the ruby back
export function cardHtml(c, opts = {}) {
  const cls = `pc${opts.cls ? ' ' + opts.cls : ''}${c && 'JQK'.includes(c[0]) ? ' ct ct-' + c[0] : ''}`;
  if (!c) return `<div class="${cls} pcback${opts.back === 'pk' ? ' pk' : ''}" aria-label="Hidden card"></div>`;
  const red = c[1] === 'h' || c[1] === 'd', r = rankTxt(c[0]), s = SUIT[c[1]];
  return `<div class="${cls} ${red ? 'red' : 'blk'}" data-s="${c[1]}" aria-label="${r}${s}"><span class="pcr">${r}<i>${s}</i></span><span class="pcm">${'JQK'.includes(c[0]) ? `<b>${r}</b>` : s}</span><span class="pcr b">${r}<i>${s}</i></span></div>`;
}
// a chip with its value printed on it
export const CHIP_COL = { 100: 'w', 500: 'r', 1000: 'b', 2500: 'g', 10000: 'k', 50000: 'p' };
// the bet marker drawn from the Vegas chip artwork, with the amount printed on it
export const chipImg = (c, cls = '') => `<span class="tgchip ${cls}"><img src="/assets/tables/bj-chip.png" alt="" draggable="false"><b>${eur(c).replace(/[,.]00(?=\D*$)/, '')}</b></span>`;
export const chipHtml = (c, extra = '') => { const l = c >= 100 ? '€' + c / 100 : eur(c); return `<span class="tchip c-${CHIP_COL[c] || 'r'} ${extra}${l.length > 3 ? ' l4' : ''}"><b>${l}</b></span>`; };

let current = null;
export function closeTable() { current?.destroy(); current = null; }
export async function openTable(game, q) {
  closeTable();
  const root = document.createElement('section');
  root.className = 'tg tg-' + game;
  const K = { blackjack: 'bj', roulette: 'rl', poker: 'pk', live: 'live', baccarat: 'g.baccarat', holdem: 'g.holdem', wheel: 'g.wheel', duo: 'duo' }[game];
  root.setAttribute('aria-label', tt(K));
  const title = tt(K);
  root.innerHTML = `<header class="tg-top">
      <a class="tg-logo" href="#/" aria-label="Vegas Games lobby"><img src="img/logo-sm.webp" alt="Vegas Games" draggable="false"></a>
      <img class="tg-gic" src="/assets/ui/${{ blackjack: 'cards', roulette: 'roulette', poker: 'chips', live: 'live', baccarat: 'cards', holdem: 'cards', wheel: 'wheel', duo: 'live' }[game]}.webp" alt="" draggable="false"><b class="tg-name">${esc(title)}</b>
      <button class="tg-wal" data-walbtn aria-label="${esc(tt('demoBal'))}"><b data-bal>…</b></button>
      <a class="tg-plus" href="#/wallet" aria-label="Add EUR (cashier)">+ €</a>
    </header>
    <div class="tg-stage" data-stage></div>
    <nav class="tg-foot" aria-label="Table">
      <button data-back><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M15 5l-7 7 7 7"/></svg><span>${tt('back')}</span></button>
      <button data-rules><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4"/></svg><span>${tt('rules')}</span></button>
      <button data-hist><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v4l3 2"/></svg><span>${tt('history')}</span></button>
      <button data-snd aria-pressed="${st.settings().sound !== false}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path data-wave fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg><span>${tt('sound')}</span></button>${['live', 'duo'].includes(game) ? '' : `
      <button data-look><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 9c0-3 16-3 16 0v3c0 6-16 6-16 0zM8 17v3M16 17v3"/></svg><span>${tt('lk.btn')}</span></button>`}
    </nav>`;
  document.body.append(root); document.documentElement.classList.add('tg-open');
  useGameSound(game); root.addEventListener('click', () => syncMusic());   // the table's own sound theme
  const ctx = { root, game, q, stage: root.querySelector('[data-stage]'), rules: {}, alive: true, timers: new Set(), onDestroy: [] };
  ctx.later = (f, ms) => { const t = setTimeout(() => { ctx.timers.delete(t); if (ctx.alive) f(); }, ms); ctx.timers.add(t); return t; };
  ctx.setBal = c => { root.querySelector('[data-bal]').textContent = eur(c); ctx.demo = c; };
  ctx.err = e => { if (e.status === 401) { askSignIn(ctx); return; } toast(e.message || tt('offline'), 'red'); };
  root.querySelector('[data-back]').onclick = () => { sfx.click(); go(lobbyTarget()); };
  // r37.17: with cards in the hand, leaving is asked first (the hand is stood or folded)
  root.addEventListener('click', e => {
    const x = e.target.closest('.tg-top a,[data-back]'); if (!x || !ctx.inHand?.() || ctx.leaveOk) return;
    e.preventDefault(); e.stopPropagation(); const to = x.getAttribute('href');
    confirmBox(tt('leaveQ'), tt(game === 'poker' ? 'leaveText' : 'leaveBj'), tt('leave')).then(y => { if (y && ctx.alive) { ctx.leaveOk = true; to ? go(to) : go(lobbyTarget()); } });
  }, true);
  root.querySelector('[data-rules]').onclick = () => modal(tt('rules') + ' · ' + root.getAttribute('aria-label'), `<div class="tg-rules">${ctx.rulesHtml ? ctx.rulesHtml() : rulesHtml(game, ctx.rules)}${['live', 'duo'].includes(game) ? '' : `<button class="tg-btn ghost" data-close data-gopen style="width:100%;margin-top:12px">${tt('gd.again')}</button>`}</div>`, b => b.querySelector('[data-gopen]')?.addEventListener('click', () => import('./guide.js').then(m => m.guide(ctx, true))), null, { vgp: true });
  root.querySelector('[data-look]')?.addEventListener('click', () => import('./look.js').then(m => m.lookSheet(ctx)));   // r37.20 felt, card backs, dealer
  root.querySelector('[data-hist]').onclick = () => showHistory(ctx);
  root.querySelector('[data-walbtn]').onclick = () => walletSheet(ctx);
  const snd = root.querySelector('[data-snd]');
  snd.onclick = () => modal(tt('sound'), mixerHtml(), b => { mixerWire(b); b.addEventListener('click', () => snd.setAttribute('aria-pressed', String(st.settings().sound !== false))); }, null, { vgp: true });
  current = { destroy() { if (st.me()) st.api('me').catch(() => {});   // r36.14: the tables play from the account, so the app's balance is fetched again
    useGameSound(null); ctx.alive = false; ctx.timers.forEach(clearTimeout); ctx.onDestroy.forEach(f => { try { f(); } catch {} }); root.remove(); document.documentElement.classList.remove('tg-open'); } };
  if (!st.me()) return askSignIn(ctx);
  // r36.67: opening Blackjack takes the player straight to the busiest live table (Vegas 21 / High Stakes 21) and seats
  // them there; "?solo" (the "Play solo" link on the table) still opens the single-player game
  if (game === 'blackjack' && !q?.has?.('live') && !q?.has?.('solo')) {
    const pick = await busiestBj();
    if (!ctx.alive) return;
    if (pick) { q = new URLSearchParams(q || ''); q.set('live', pick); q.set('auto', '1'); ctx.q = q; history.replaceState(null, '', `#/table/blackjack?${q}`); }
  }
  if (game === 'live' && st.hid('live')) { ctx.stage.innerHTML = `<div class="tg-gate"><p>${tt('closed')}</p><a class="btn btn-gold" href="#/casino">${tt('back')}</a></div>`; return; }   // r37.15
  // r36.70: a table's code is loaded only when the table opens. If a new version was published while the app stayed
  // open, the texts and styles in memory are the old ones and the new table drew raw keys ("lb.clearbet") and no styles.
  // So the published version is checked first, and the app reloads itself on the same table when it differs.
  if (await newerBuild()) { location.reload(); return; }
  const live = q?.has?.('live');
  const lid = String(q?.get?.('live') || '');
  const mod = game === 'duo' ? await import('./duo.js') : game === 'live' ? await import('./live.js') : game === 'blackjack' ? await import(!live ? './blackjack.js' : /^bu/.test(lid) ? './live-bju.js' : './live-bj.js') : game === 'roulette' ? await import('./roulette.js')
    : game === 'baccarat' ? await import('./live-bac.js') : game === 'holdem' ? await import('./live-ch.js') : game === 'wheel' ? await import('./live-wh.js') : await import('./poker.js');
  if (!ctx.alive) return;
  if (live && lid) visit(ctx, 'mpLeave', lid); else if (game === 'poker' && q?.get?.('t')) visit(ctx, 'pkLeave', String(q.get('t')).replace(/[^a-z0-9]/gi, ''));
  // r37.20 the dealer and the player's own colours; what is said before the dealer has come is kept for it
  ctx.say = (...a) => { if (ctx.dlr) ctx.dlr.say(...a); else ctx.dlrQ = a; };
  import('./look.js').then(m => { if (ctx.alive) m.applyLook(ctx); }).catch(() => {});
  const seat = () => import('./dealer.js').then(m => { if (ctx.alive && !ctx.dlr && ctx.stage.firstElementChild && !(game === 'poker' && !q?.get?.('t'))) m.dealer(ctx); }).catch(() => {});
  const mt = mod.mount(ctx); if (game !== 'live' && game !== 'duo') seat();
  try { await mt; } catch (e) { ctx.err(e); }
  if (live && (st.hid('lt:' + lid) || (/^pv/.test(lid) && st.hid('live:' + game))) && ctx.alive) toast(tt('closed'), 'red');   // the round in progress can be watched to its end; no new bets
  if (q?.has?.('rules')) root.querySelector('[data-rules]').click(); else import('./guide.js').then(m => { if (ctx.alive) m.guide(ctx); }).catch(() => {});   // r37.19 three steps at the first visit
}
function askSignIn(ctx) {
  ctx.stage.innerHTML = `<div class="tg-gate"><p>${tt('signin')}</p><a class="btn btn-gold" href="#/auth?next=${encodeURIComponent(location.hash)}">${tt('signinBtn')}</a></div>`;
}
async function showHistory(ctx) {
  let rows = [];
  try { rows = (await tapi('state', ctx.game === 'duo' ? {} : { game: ctx.game })).hist || []; } catch (e) { return ctx.err(e); }
  const name = { blackjack: tt('bj'), roulette: tt('rl'), poker: tt('pk'), baccarat: tt('g.baccarat'), holdem: tt('g.holdem'), wheel: tt('g.wheel'), live: tt('live'), duo: tt('duo') };
  const html = rows.length ? `<table class="tg-hist"><thead><tr><th>#</th><th>${tt('stake')}</th><th>${tt('returned')}</th><th>${tt('net')}</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.id)}</b><br><small>${new Date(r.at).toLocaleTimeString()}${r.detail?.n != null ? ' · ' + r.detail.n : ''}</small></td><td>${eur(r.stake)}</td><td>${eur(r.back)}</td><td class="${r.net > 0 ? 'up' : r.net < 0 ? 'down' : ''}">${r.net > 0 ? '+' : ''}${eur(r.net)}</td></tr>`).join('')}</tbody></table>` : `<p class="muted">${tt('none')}</p>`;
  modal(tt('history') + ' · ' + name[ctx.game], `<div class="tg-rules">${html}</div>`, null, null, { vgp: true });
}
async function walletSheet(ctx) {
  let w; try { w = await tapi('state'); } catch (e) { return ctx.err(e); }
  ctx.setBal(w.demo);
  modal(tt('demoBal'), `<div class="tg-rules"><p class="tg-big">${eur(w.demo)}</p><p>${tt('demoNote')}</p><a class="btn btn-gold btn-block" href="#/wallet">${tt('toWallet')}</a></div>`, null, null, { vgp: true });
}
export function onVisible(ctx, f) { const h = () => { if (document.visibilityState === 'visible') f(); }; document.addEventListener('visibilitychange', h); ctx.onDestroy.push(() => document.removeEventListener('visibilitychange', h)); }
export const reduced = () => st.isReduced();
export { sfx, toast, esc, tt, st };
