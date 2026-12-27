// Live Tables lobby (r36): one card per table with its recent results, limits, players, pace and a countdown,
// one row of games and a Filters sheet (limits, pace, favourites, my tables) and favourite tables. The list refreshes every few seconds.
import { L as ro } from './tt.js';
import { pageTitle, modal } from '../ui.js';
import { tapi, eur, esc, tt, st } from './shell.js';
import { colorOf } from './core.js';

const FKEY = 'vg-lvfilt', FAV = 'vg-lvfav';
const load = (k, d) => { try { return JSON.parse((k === FAV ? localStorage : sessionStorage).getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { (k === FAV ? localStorage : sessionStorage).setItem(k, JSON.stringify(v)); } catch {} };
const KIND = t => t.game === 'bju' ? 'blackjack' : t.game;
// one recent result as a small coloured token
function token(t, x) {
  if (t.game === 'roulette') return `<i class="lr ${colorOf(+x)}">${x}</i>`;
  if (t.game === 'baccarat') return `<i class="lr b-${x}">${x === 'p' ? 'P' : x === 'b' ? 'B' : 'T'}</i>`;
  if (t.game === 'wheel') return `<i class="lr w-${esc(x)}">${x === 'chest' ? '◆' : x === 'race' ? '★' : esc(x)}</i>`;
  if (t.game === 'holdem') return `<i class="lr h-${esc(x)}">${{ w: 'W', l: 'L', p: '=', f: '–', q: 'Q' }[x] || '·'}</i>`;
  return `<i class="lr d">${esc(x)}</i>`;
}
export async function mount(ctx) {
  const { stage } = ctx;
  let stopped = false, pollT = 0, secT = 0, got = 0;
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); clearInterval(secT); });
  ctx.rules = {};
  let D = null, tick = 0, pvGame = 'roulette', pvStakes = 'low', L = null, PK = null;
  const F = Object.assign({ g: 'all', lim: 'all', sp: 'all', fav: false, mine: false }, load(FKEY, {}));
  { const qg = ctx.q?.get?.('g'); if (qg && ['roulette', 'blackjack', 'baccarat', 'holdem', 'wheel'].includes(qg)) F.g = qg; if (F.g !== 'all' && st.hid('live:' + F.g)) F.g = 'all'; }   // r36.16: links from the Casino page
  const favs = () => new Set(load(FAV, []));
  const mineKey = 'vg-pv', mine = () => { try { return JSON.parse(localStorage.getItem(mineKey) || '[]').filter(x => Date.now() - x.at < 12 * 36e5); } catch { return []; } };
  const remember = r => { try { localStorage.setItem(mineKey, JSON.stringify([{ id: r.id, game: r.game, name: r.name, at: Date.now() }, ...mine().filter(x => x.id !== r.id)].slice(0, 5))); } catch {} };
  const go = r => { location.hash = `#/table/${r.game}?live=${r.id}`; };
  const phaseTxt = (t, left) => t.on === false ? tt('closed').split('.')[0] : t.phase === 'bet' ? (left > 0 ? tt('lc.bets', { s: Math.ceil(left / 1000) }) : tt('lc.open')) : t.phase === 'result' ? tt('lc.res') : tt('lc.play');
  const paceOn = () => F.g === 'all' || F.g === 'roulette';   // only roulette has a pace
  const show = t => {
    const fv = favs();
    if (F.g !== 'all' && KIND(t) !== F.g) return false;
    if (F.lim === 'low' && t.min > 100) return false;
    if (F.lim === 'high' && t.min < 1000) return false;
    if (paceOn() && F.sp !== 'all' && (t.game !== 'roulette' || (t.speed || 'normal') !== F.sp)) return false;
    if (F.fav && !fv.has(t.id)) return false;
    if (F.mine && !t.mine) return false;
    return true;
  };
  const famOn = g => !st.hid('live:' + g);   // r37.15: hidden in the admin
  function card(t) {
    const fv = favs().has(t.id), left = t.left == null ? 0 : t.left - (Date.now() - got);
    const badges = [t.speed === 'speed' && tt('lc.speed'), t.speed === 'auto' && tt('lc.auto'), t.strike && tt('lc.strike'), t.nc && tt('lc.nc'), t.lt && '⚡ ' + tt('lc.lt'), t.game === 'bju' && tt('lc.unl')].filter(Boolean);
    return `<li class="lc${t.players ? ' busy' : ''}" data-id="${t.id}" data-g="${KIND(t)}"><a href="#/table/${t.route}?live=${t.id}" class="lc-a" aria-label="${esc(t.name)} · ${tt('l.open')}">
      <span class="lc-h"><span class="lv-ic ic-${KIND(t)}" aria-hidden="true"></span><span class="lc-n"><b>${esc(t.name)}</b><small>${tt('g.' + KIND(t))}${badges.map(b => ` · <em>${esc(b)}</em>`).join('')}</small></span></span>
      <span class="lc-r" aria-label="${tt('lc.last')}">${(t.last || []).slice(0, 10).map(x => token(t, x)).join('') || `<small class="tg-note">—</small>`}</span>
      <span class="lc-f"><span>${eur(t.min)}–${eur(t.max)}</span><span${t.players ? ' class="lc-on"' : ''}>${t.seats ? tt('l.seats', { n: t.players, m: t.seats }) : tt('l.pl', { n: t.players })}</span>${t.mine ? `<em>${tt('l.you')}</em>` : ''}<b class="lc-t" data-ph="${t.phase}" data-left="${t.id}">${phaseTxt(t, left)}</b></span></a>
      <button type="button" class="lc-fav" data-fav="${t.id}" aria-pressed="${fv}" aria-label="${fv ? tt('lc.unfav') : tt('lc.fav')}">${fv ? '★' : '☆'}</button></li>`;
  }
  // r37.22: one row with the games; limits, pace, favourites and my tables are behind "Filters". What is on shows as a chip that takes it off
  const GCOV = { roulette: 'roulette', blackjack: 'blackjack', baccarat: 'baccarat', holdem: 'choldem', wheel: 'wheelshow' };
  const active = () => [F.lim !== 'all' && ['lim', tt(F.lim === 'low' ? 'f.low' : 'f.high')], paceOn() && F.sp !== 'all' && ['sp', tt({ normal: 'f.normal', speed: 'f.fast', auto: 'f.auto' }[F.sp])], F.fav && ['fav', '★ ' + tt('f.fav')], F.mine && ['mine', tt('f.mine')]].filter(Boolean);
  const count = () => L ? L.tables.filter(t => t.on !== false && show(t)).length : 0, nT = n => tt(n === 1 ? 'f.n1' : 'f.n', { n }), clearF = () => Object.assign(F, { lim: 'all', sp: 'all', fav: false, mine: false });
  function paintBar() {
    const b = stage.querySelector('[data-bar]'); if (!b) return; const a = active(), h = `<span class="lf-n">${L ? nT(count()) : ''}</span><button type="button" class="lf-b${a.length ? ' on' : ''}" data-filt aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h3m5 0h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="15.5" cy="7" r="2.6" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="9.5" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>${tt('f.t')}${a.length ? ` <b>${a.length}</b>` : ''}</button>${a.length ? `<div class="lf-c">${a.map(([k, l]) => `<button type="button" class="lf-x" data-off="${k}" aria-label="${tt('f.off')}: ${esc(l)}">${esc(l)} <i aria-hidden="true">×</i></button>`).join('')}</div>` : ''}`;
    if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  function openFilters() {
    const grp = (k, t, o) => `<fieldset class="lf-g" data-gr="${k}"><legend>${t}</legend><div data-f="${k}">${o.map(([v, l]) => `<button type="button" class="lf-o" data-v="${v}" aria-pressed="${F[k] === v}">${l}</button>`).join('')}</div></fieldset>`;
    const close = modal(tt('f.t'), `<div class="lf-s">${grp('lim', tt('f.limit'), [['all', tt('g.all')], ['low', tt('f.low')], ['high', tt('f.high')]])}${paceOn() ? grp('sp', tt('f.pace'), [['all', tt('g.all')], ['normal', tt('f.normal')], ['speed', tt('f.fast')], ['auto', tt('f.auto')]]) : ''}
      <fieldset class="lf-g"><legend>${tt('f.only')}</legend><div class="two"><button type="button" class="lf-o" data-t="fav" aria-pressed="${F.fav}">★ ${tt('f.fav')}</button><button type="button" class="lf-o" data-t="mine" aria-pressed="${F.mine}">${tt('f.mine')}</button></div></fieldset>
      <div class="lf-e"><button type="button" class="tg-btn" data-clr>${tt('f.clear')}</button><button type="button" class="tg-btn gold" data-ok></button></div></div>`, b => {
      const up = () => { save(FKEY, F); b.querySelectorAll('[data-f] button').forEach(x => x.setAttribute('aria-pressed', String(F[x.parentElement.dataset.f] === x.dataset.v))); b.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', String(F[x.dataset.t]))); b.querySelector('[data-ok]').textContent = `${tt('f.show')} ${nT(count())}`; b.querySelector('[data-clr]').disabled = !active().length; paintList(); };
      b.querySelectorAll('[data-f] button').forEach(x => x.onclick = () => { F[x.parentElement.dataset.f] = x.dataset.v; up(); }); b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => { F[x.dataset.t] = !F[x.dataset.t]; up(); }); b.querySelector('[data-clr]').onclick = () => { clearF(); up(); }; b.querySelector('[data-ok]').onclick = () => close(); up();
    });
  }
  function paintList() {
    const box = stage.querySelector('[data-list]'); if (!box || !L) return; paintBar();
    // r37.18: the tables where somebody plays now, first
    const now = stage.querySelector('[data-now]'), act = [...L.tables.filter(t => t.on !== false && t.players && famOn(KIND(t))).map(t => [`#/table/${t.route}?live=${t.id}`, t.name, t.seats ? tt('l.seats', { n: t.players, m: t.seats }) : tt(t.players === 1 ? 'l.pl1' : 'l.pl', { n: t.players }), t.players]), ...(PK?.tables || []).filter(t => t.seated).map(t => [`#/table/poker?t=${t.id}`, `${t.omaha ? 'Omaha' : 'Texas Hold’em'} · ${t.name}`, tt('seated', { n: t.seated }), t.seated])].sort((a, b) => b[3] - a[3]).slice(0, 8);
    if (now) { now.hidden = !act.length; now.innerHTML = act.length ? `<b>${tt('lc.now')}</b><div>${act.map(([h, n, s]) => `<a href="${h}"><span>${esc(n)}</span><small>${s}</small></a>`).join('')}</div>` : ''; }
    const rows = L.tables.filter(t => t.on !== false && show(t)), order = ['roulette', 'blackjack', 'baccarat', 'holdem', 'wheel'];
    box.innerHTML = rows.length ? order.map(g => { const r = rows.filter(t => KIND(t) === g).sort((a, b) => (b.players > 0) - (a.players > 0) || b.players - a.players); return r.length ? `<h2 class="lv-h">${tt('g.' + g)}</h2><ul class="lc-list">${r.map(card).join('')}</ul>` : ''; }).join('') : `<div class="lc-none"><p class="tg-note">${tt('f.none')}</p>${active().length ? `<button type="button" class="tg-btn sm gold" data-clrall>${tt('f.clear')}</button>` : ''}</div>`;
    const ca = box.querySelector('[data-clrall]'); if (ca) ca.onclick = () => { clearF(); save(FKEY, F); paintList(); };
    box.querySelectorAll('[data-fav]').forEach(b => b.onclick = e => { e.preventDefault(); const s = favs(); s.has(b.dataset.fav) ? s.delete(b.dataset.fav) : s.add(b.dataset.fav); save(FAV, [...s]); paintList(); });
  }
  function paintTimers() {
    if (!L) return;
    for (const t of L.tables) { const el = stage.querySelector(`[data-left="${t.id}"]`); if (el) el.textContent = phaseTxt(t, t.left == null ? 0 : t.left - (Date.now() - got)); }
  }
  function paintShell() {
    stage.innerHTML = `<div class="pk-lobby lv-lobby">${ro() ? `<h1>${tt('live')}</h1>` : pageTitle('live', 'Live tables')}<img class="lv-hero" src="/assets/games/banners/banner-live.webp" alt="" draggable="false"><p class="tg-note">${tt('l.sub')}</p>
      ${st.hid('lt:rl1') || st.hid('lt:ba1') ? '' : `<a class="duo-l" href="#/table/duo"><img src="${st.tcov('roulette')}" alt="" width="54" height="72"><img src="${st.tcov('baccarat')}" alt="" width="54" height="72"><span><b>${tt('duo')}</b><small>${tt('duo.sub')}</small></span><i aria-hidden="true">›</i></a>`}
      <div class="lc-now" data-now hidden></div>
      <div class="lc-filters">
        <div class="lf-tabs" data-f="g" role="group" aria-label="${tt('f.game')}">${[['all', tt('g.all')], ['roulette', tt('g.roulette')], ['blackjack', tt('g.blackjack')], ['baccarat', tt('g.baccarat')], ['holdem', 'Hold’em'], ['wheel', tt('f.show1')]].filter(([g]) => g === 'all' || famOn(g)).map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${F.g === v}"><img src="${v === 'all' ? '/assets/ui/live.webp' : st.tcov(GCOV[v])}" alt="" width="48" height="48"${v === 'all' ? ' class="ico"' : ''}><span>${l}</span></button>`).join('')}</div>
        <div class="lf-bar" data-bar></div>
      </div>
      <div data-list></div>
      ${['roulette', 'blackjack'].some(famOn) ? `<h2 class="lv-h">${tt('pv.h')}</h2><div class="lv-pv" data-pv></div>` : ''}
      <h2 class="lv-h">${tt('dl.h')}</h2><div class="lv-day" data-day></div>
      <p class="tg-note">${tt('demoNote')}</p></div>`;
    stage.querySelectorAll('.lf-tabs button').forEach(b => b.onclick = () => { F.g = b.dataset.v; save(FKEY, F); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); paintList(); });
    stage.querySelector('[data-bar]').onclick = e => { if (e.target.closest('[data-filt]')) return openFilters(); const o = e.target.closest('[data-off]')?.dataset.off; if (!o) return; F[o] = o === 'lim' || o === 'sp' ? 'all' : false; save(FKEY, F); paintList(); };
    paintBar();
    paintPv();
  }
  function paintPv() {
    const box = stage.querySelector('[data-pv]'); if (!box) return; if (!famOn(pvGame)) pvGame = pvGame === 'roulette' ? 'blackjack' : 'roulette';
    box.innerHTML = `<p class="tg-note">${tt('pv.sub')}</p>
      <div class="lv-seg" data-g>${['roulette', 'blackjack'].filter(famOn).map(g => `<button type="button" data-v="${g}" aria-pressed="${g === pvGame}">${tt(g === 'roulette' ? 'pv.rl' : 'pv.bj')}</button>`).join('')}</div>
      <div class="lv-seg" data-s>${['low', 'high'].map(g => `<button type="button" data-v="${g}" aria-pressed="${g === pvStakes}">${tt('pv.' + g)}</button>`).join('')}</div>
      <button class="tg-btn gold" data-pvnew>${tt('pv.open')}</button>
      <form class="lv-code" data-pvjoin><input name="c" maxlength="7" autocomplete="off" autocapitalize="characters" placeholder="${tt('pv.code')}" aria-label="${tt('pv.code')}"><button class="tg-btn sm">${tt('pv.join')}</button></form>
      ${mine().length ? `<h3 class="lv-h3">${tt('pv.mine')}</h3><ul class="pk-tables">${mine().map(x => `<li><a class="pk-trow lv-row" href="#/table/${x.game}?live=${x.id}"><span class="lv-ic ic-${x.game}" aria-hidden="true"></span><span class="pk-tn"><b>${esc(x.name)}</b><small>${x.id.slice(2).toUpperCase()}</small></span><span class="tg-btn sm gold">${tt('l.open')}</span></a></li>`).join('')}</ul>` : ''}
      <p class="tg-note">${tt('pv.exp')} ${tt('pv.tell')}</p>`;
    box.querySelectorAll('[data-g] button').forEach(b => b.onclick = () => { pvGame = b.dataset.v; paintPv(); });
    box.querySelectorAll('[data-s] button').forEach(b => b.onclick = () => { pvStakes = b.dataset.v; paintPv(); });
    box.querySelector('[data-pvnew]').onclick = async () => { try { const r = await tapi('mpPvCreate', { game: pvGame, stakes: pvStakes }); remember(r); go(r); } catch (e) { ctx.err(e); } };
    box.querySelector('[data-pvjoin]').onsubmit = async e => { e.preventDefault(); try { const r = await tapi('mpPvJoin', { code: e.target.c.value }); remember(r); go(r); } catch (er) { ctx.err(er); } };
  }
  function paintDay() {
    const box = stage.querySelector('[data-day]'); if (!box) return;
    box.innerHTML = `${D?.top?.length ? `<ol>${D.top.map(r => `<li${r.me ? ' class="me"' : ''}><i>${r.rank}</i><span>${esc(r.name)}</span><b>+${eur(r.net)}</b></li>`).join('')}</ol>` : `<p class="tg-note">${tt('dl.none')}</p>`}${D?.me ? `<p class="tg-note">${tt('dl.you', { r: D.me.rank, x: eur(D.me.net) })}</p>` : ''}`;
  }
  async function poll() {
    try { L = await tapi('mpLobby'); got = Date.now(); if (!stopped) { const w = await tapi('state'); ctx.setBal(w.demo); } } catch (e) { if (!stopped) ctx.err(e); }
    if (!stopped && tick % 3 === 0 && !st.hid('poker')) { try { PK = await tapi('pkLobby'); } catch {} }
    if (!stopped && tick++ % 5 === 0) { try { D = (await tapi('tour')).daily; } catch {} paintDay(); }
    if (stopped) return;
    paintList();
    pollT = setTimeout(poll, 4000);
  }
  paintShell();
  secT = setInterval(paintTimers, 1000);
  await poll();
}
