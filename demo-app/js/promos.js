// r36 promotions in the player app: the Promotions page (event tournaments with live leaderboards, daily drops),
// the game card shown before a game starts (#/about/<id>), the lobby rows "Most played this week" and "Daily Drops",
// and search suggestions. Return figures are never shown here (admin only).
import * as st from './store.js';
import { pageTitle, esc, tile, toast, timeLeft, when, confetti } from './ui.js';
import { GAMES } from './data.js';
import { volLabel } from './collections.js';
import { entry } from './registry.js';
import { lang } from './i18n.js';

let cache = { at: 0, v: null, p: null };
export async function promos(force) {
  if (!force && cache.v && Date.now() - cache.at < 30000) return cache.v;
  if (!force && cache.p) return cache.p;
  cache.p = st.api('promos').then(v => { cache = { at: Date.now(), v, p: null }; return v; }).catch(e => { cache.p = null; throw e; });
  return cache.p;
}
const byId = id => GAMES.find(g => g.id === id);
const TG = { roulette: 'Roulette', blackjack: 'Blackjack', baccarat: 'Baccarat', holdem: "Casino Hold'em", wheel: 'Wheel show' };
const fmtV = (e, v) => e.metric === 'mult' ? `${Number(v).toLocaleString('en-GB', { maximumFractionDigits: 2 })}×` : st.fmt(v);

// ---------------- Promotions page ----------------
// r37.18: what runs every day, as big cards with the player's own state (wheel ready, missions to claim)
function always() {
  const a = st.me(), cd = (st.conf().wheel?.cooldownHours || 24) * 36e5, ready = a && (a.wheel?.last || 0) + cd <= Date.now();
  return [['daily', '#/daily', 'Daily Tournament', 'Best win of the day. New board every night.', 'See the board'], ['weekly', '#/tournaments', 'Weekly Tournaments', 'Two boards: slots and live tables.', 'See the boards'],
    ['wheel', '#/wheel', 'Champion Wheel', ready ? 'Your free spin is ready.' : 'One free spin every day.', 'Spin', ready], ['missions', '#/missions', 'Missions', 'Play, finish them, collect the reward.', 'See missions'],
    ['album', '#/symbols', 'Symbol album', 'Collect six symbols in every slot.', 'Open the album']]
    .map(([k, h, t, d, c, hot]) => `<a class="prc" href="${h}" style="--pi:url(/assets/ui/promo-${k}.webp)"><b>${t}</b><small>${d}</small><i class="btn btn-gold btn-sm">${c}</i>${hot ? '<em>Ready</em>' : ''}</a>`).join('');
}
export async function promotionsPage(view) {
  view.innerHTML = `${pageTitle('promotions', 'Promotions')}<img class="pr-hero" data-prhero hidden src="/assets/tables/promo-hero.webp" alt="" width="1200" height="444" decoding="async"><div data-pr><p class="muted" style="text-align:center">Loading…</p></div>`;
  let P; try { P = await promos(true); } catch (e) { view.querySelector('[data-pr]').innerHTML = `<p class="muted" style="text-align:center">${esc(e.message)}</p>`; return; }
  const box = view.querySelector('[data-pr]'); if (!box) return;
  const ev = P.events || [], D = P.drops || {};
  view.querySelector('[data-prhero]').hidden = !(ev.length || D.on);
  const live = ev.filter(e => e.status === 'live'), next = ev.filter(e => e.status === 'upcoming'), done = ev.filter(e => e.status === 'ended');
  const gameLinks = e => e.kind === 'slots' ? e.games.map(id => byId(id)).filter(Boolean).map(g => `<a href="#/about/${g.id}">${esc(g.title)}</a>`).join(', ') : e.games.map(k => `<a href="#/table/live">${TG[k] || k}</a>`).join(', ');
  // r37.13 a tournament on one slot shows its picture and a button to play
  const one = e => { const g = e.kind === 'slots' && e.games.length === 1 && byId(e.games[0]), c = g && entry(g).coverImage; return g ? `<a class="pr-one" href="#/game/${g.id}">${c ? `<img src="/${c}" alt="" width="90" height="120" loading="lazy">` : ''}<span><b>${esc(g.title)}</b><small>1. ${st.fmt(e.prizes[0])} Bonus</small>${e.status === 'live' ? `<i class="btn btn-gold btn-sm">${lang() === 'ro' ? 'Joacă' : 'Play'}</i>` : ''}</span></a>` : ''; };
  const evCard = e => `<section class="sec card pr-ev" data-ev="${e.id}"><div class="pr-h"><span class="pr-st ${e.status}">${e.status === 'live' ? 'LIVE' : e.status === 'upcoming' ? 'SOON' : 'ENDED'}</span><h2>${esc(e.name)}</h2></div>
    ${one(e)}<p class="pr-t" data-left="${e.status === 'live' ? e.end : e.status === 'upcoming' ? e.start : ''}">${e.status === 'ended' ? 'Ended ' + when(e.end) : ''}</p>
    <ul class="pr-facts"><li><b>Ranking</b> ${esc(P.metrics?.[e.metric] || e.metric)}</li><li><b>Games</b> ${gameLinks(e)}</li><li><b>Minimum stake</b> ${st.fmt(e.minStake)} per round</li>
      <li><b>Prizes</b> ${e.prizes.map((p, i) => `${i + 1}. ${st.fmt(p)}`).join(' · ')} <span class="muted">(Bonus)</span></li><li><b>Players</b> ${e.players}</li></ul>
    ${e.desc ? `<p class="muted">${esc(e.desc)}</p>` : ''}
    ${e.top.length ? `<ol class="pr-board">${e.top.map(r => `<li${r.me ? ' class="me"' : ''}><i>${r.rank}</i><span>${esc(r.name)}</span><b>${fmtV(e, r.v)}</b></li>`).join('')}</ol>` : `<p class="muted">${e.status === 'upcoming' ? 'Starts soon.' : 'No entries yet. Be the first!'}</p>`}
    ${e.me ? `<p class="pr-me">Your place: <b>${e.me.rank}</b> · ${fmtV(e, e.me.v)}</p>` : ''}
    ${e.due ? `<button class="btn btn-gold btn-block" data-claim="${e.id}">Claim ${st.fmt(e.due)}</button>` : e.claimed ? '<p class="pr-me">Prize claimed ✓</p>' : ''}</section>`;
  box.innerHTML = `${D.on ? `<section class="sec card pr-drops"><div class="pr-h"><span class="pr-st live">DAILY</span><h2>Daily Drops</h2></div>
      <p>Every paid spin of at least ${st.fmt(D.minStake)} on the slots below can drop a surprise Bonus prize, until today's pool is used up. A new pool starts at 00:00 UTC.</p>
      <div class="pr-pool"><div><small>Left today</small><b class="num goldtext">${st.fmt(D.left)}</b><small>of ${st.fmt(D.pool)}</small></div><div><small>Prizes</small><b>${st.fmt(Math.min(...D.prizes))} – ${st.fmt(Math.max(...D.prizes))}</b></div><div><small>Ends in</small><b class="num" data-left="${D.endsAt}"></b></div></div>
      <div class="rail">${D.games.map(byId).filter(Boolean).map(g => tile(g)).join('')}</div>
      ${D.log?.length ? `<h3>Latest drops</h3><ul class="pr-log">${D.log.map(x => `<li><span>${esc(x.name)}</span><span>${esc(byId(x.game)?.title || x.game)}</span><b>${st.fmt(x.amount)}</b></li>`).join('')}</ul>` : ''}</section>` : ''}
    ${live.length ? `<h2 class="pr-sec">Live tournaments</h2>${live.map(evCard).join('')}` : ''}
    ${next.length ? `<h2 class="pr-sec">Coming up</h2>${next.map(evCard).join('')}` : ''}
    ${done.length ? `<h2 class="pr-sec">Recently ended</h2>${done.map(evCard).join('')}` : ''}
    <h2 class="pr-sec">${ev.length || D.on ? 'Always on' : 'Every day at Vegas Games'}</h2><div class="pr-cards">${always()}</div>
    <p class="muted" style="font-size:12px;text-align:center">Only paid rounds count. One account per player. Prizes are paid as Bonus.</p>`;
  const tick = () => { for (const el of view.querySelectorAll('[data-left]')) { const t = +el.dataset.left; if (!t) continue; const l = t - Date.now(); el.textContent = el.closest('.pr-ev') ? (el.closest('.pr-ev').querySelector('.pr-st.upcoming') ? 'Starts in ' : 'Ends in ') + timeLeft(l) : timeLeft(l); } };
  tick(); const iv = setInterval(() => { if (!document.contains(box)) return clearInterval(iv); tick(); }, 1000);
  box.querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => {
    if (!st.me()) return location.hash = '#/auth?next=' + encodeURIComponent('#/promotions');
    b.disabled = true;
    try { const r = await st.api('eventClaim', { id: b.dataset.claim }); confetti(); toast(`${st.fmt(r.prize)} added as Bonus.`); promotionsPage(view); }
    catch (e) { b.disabled = false; toast(e.message, 'red'); }
  });
}

// ---------------- game card before the game starts ----------------
export async function gameInfoPage(view, id) {
  const g = byId(id);
  if (!g || g.enabled === false) { view.innerHTML = '<p class="muted" style="text-align:center;padding:40px">This game is not available.</p>'; return; }
  const feats = g.feats?.length ? g.feats : g.tags?.includes('bonus') ? ['Bonus round'] : [];
  view.innerHTML = `<section class="gi"><div class="gi-cv">${tile(g)}</div>
    <div class="gi-tx"><h1>${esc(g.title)}</h1><p class="muted">${esc(g.studio || '')}</p>
      <ul class="gi-facts"><li><b>Board</b> ${esc(g.label || (g.lines ? g.lines + ' LINES' : ''))}</li><li><b>Volatility</b> ${volLabel(g)}</li>
        <li><b>Stakes</b> ${st.fmt(g.minBet ?? 0.2)} – ${st.fmt(g.maxBet ?? 100)}</li>${g.cap ? `<li><b>Max win</b> ${g.cap.toLocaleString('en-GB')}× the stake per round</li>` : ''}
        <li><b>Features</b> ${feats.length ? feats.map(f => `<span class="gi-f">${esc(f)}</span>`).join(' ') : 'Line wins'}</li>
        ${g.jackpot ? '<li><b>Jackpots</b> Mini · Minor · Major · Grand</li>' : ''}<li data-today hidden></li></ul>
      <div class="gi-btns"><a class="btn btn-ghost" href="#/game/${g.id}?demo">Play demo</a><a class="btn btn-gold" href="#/game/${g.id}">Play for real</a></div>
      <p class="muted" style="font-size:12px">Demo uses practice credits in this browser; Real uses your account balance.</p></div></section>`;
  // r36.36: how it plays and its symbols with their top pay, from the same rules the server uses
  try {
    const [{ RULES }, { entry }, { art }] = await Promise.all([import('./v2/index.js'), import('./registry.js'), import('./ui.js')]);
    const def = RULES[g.id], img = entry(g).symbolImages || {}, src = id => img[id] ? '/' + String(img[id]).replace(/^\//, '') : art(id);
    if (def && document.contains(view.querySelector('.gi-tx'))) {
      const ents = (def.entries || []).filter(e => e.pays && Object.keys(e.pays).length).slice(0, 10);
      const top = e => { const k = Math.max(...Object.keys(e.pays).map(Number)); return `${k}× = ${e.pays[k]}×`; };
      view.querySelector('.gi-btns').insertAdjacentHTML('beforebegin', `${def.howWin ? `<p class="muted" style="font-size:13px;line-height:1.45">${esc(def.howWin)}</p>` : ''}${ents.length ? `<h3 style="margin:10px 0 0;font-size:15px">Symbols</h3><div class="gi-syms">${ents.map(e => `<figure><img src="${src(e.id)}" alt="" loading="lazy"><figcaption>${esc(e.name)}<br><b>${top(e)}</b></figcaption></figure>`).join('')}</div><p class="muted" style="font-size:11px">${def.lines ? 'Pays per line bet for the most in a row.' : 'Pays a multiple of your total stake.'} Full table in the game's rules.</p>` : ''}`);
    }
  } catch {}
  try { const P = await promos(); const n = P.popular?.today?.[g.id] || 0, li = view.querySelector('[data-today]'); if (li && n > 0) { li.hidden = false; li.innerHTML = `<b>Today</b> played by ${n} player${n === 1 ? '' : 's'}`; }
    const ev = (P.events || []).filter(e => e.status === 'live' && e.kind === 'slots' && e.games.includes(g.id)), dr = P.drops?.on && P.drops.games.includes(g.id);
    if (ev.length || dr) view.querySelector('.gi-facts').insertAdjacentHTML('beforeend', `<li><b>Promotions</b> ${[dr ? '<a href="#/promotions">Daily Drops</a>' : '', ...ev.map(e => `<a href="#/promotions">${esc(e.name)}</a>`)].filter(Boolean).join(' · ')}</li>`);
  } catch {}
}

// ---------------- lobby rows (filled after the page shows) ----------------
export async function fillLobby(view) {
  const slot = view.querySelector('[data-promorows]'); if (!slot) return;
  let P; try { P = await promos(); } catch { return; }
  if (!document.contains(slot)) return;
  const visible = id => { const g = byId(id); return g && g.enabled !== false ? g : null; };
  const most = (P.popular?.week || []).map(visible).filter(Boolean).slice(0, 10), D = P.drops || {}, live = (P.events || []).filter(e => e.status === 'live');
  // r36.62: the Promotions card shows what is inside (tournaments, Daily Drops, wheel and missions) with Canva art,
  // a LIVE badge when a tournament is running and the money left in today's drops
  slot.innerHTML = promoCard(P) + (D.on && D.games.length ? `<section class="sec" data-dropsrow><div class="sec-h"><h2>Daily <span class="goldtext">Drops</span></h2><a href="#/promotions">${st.fmt(D.left)} left</a></div><div class="rail">${D.games.map(visible).filter(Boolean).map(g => tile(g)).join('')}</div></section>` : '');
  void most; void live;   // "Most played this week" removed in r36.50 ("Popular slots" shows the same ranking)
}
// r36.64: the Promotions card, shared by Home and the Slots page ('slim' = the shorter strip on Slots)
export function promoCard(P, slim = false) {
  const D = P.drops || {}, live = (P.events || []).filter(e => e.status === 'live');
  const chip = (img, t, sub, hot) => `<span class="pv-chip${hot ? ' hot' : ''}"><img src="/assets/ui/${img}.webp" alt="" loading="lazy"><span><b>${t}</b><small>${sub}</small></span></span>`;
  return `<a class="pv-hero pv2${slim ? ' pv-slim' : ''}" href="#/promotions">
      ${slim ? '' : '<span class="pv-pic" aria-hidden="true"></span>'}<span class="pv-shine" aria-hidden="true"></span>
      <span class="pv-txt"><span class="pv-kick">${live.length ? '<i class="pv-live">LIVE</i>' : ''}Promotions</span><b class="pv-h">Win extra every day</b>
        <span class="pv-chips">${chip('trophy', 'Tournaments', live.length ? `${live.length} live now` : 'Daily & weekly', live.length)}${chip('gift', 'Daily Drops', D.on ? `${st.fmt(D.left)} left today` : 'Random prizes')}${chip('wheel', 'Wheel & Missions', 'Free rewards')}</span>
        <span class="pv-cta">See all promotions <i aria-hidden="true">›</i></span></span></a>`;
}
// r36.64: on the Slots page, the strip in place of the big picture
export async function fillSlotsPromo(view) {
  const slot = view.querySelector('[data-slpromo]'); if (!slot) return;
  let P; try { P = await promos(); } catch { P = {}; }
  if (document.contains(slot)) slot.innerHTML = promoCard(P, true);
}

// ---------------- search suggestions ----------------
// r37.19: slots, tables, live tables and instant games, each with its picture; one wrong letter is forgiven
export function suggest(form, list, all) {
  const inp = form?.querySelector('input'); if (!inp) return;
  const box = document.createElement('div'); box.className = 'sugg'; box.setAttribute('role', 'listbox'); box.hidden = true; form.append(box);
  const paint = async () => {
    const q = inp.value.trim(); if (q.length < 2) { box.hidden = true; return; }
    const S = await import('./search.js'); if (inp.value.trim() !== q) return;
    const o = S.findOthers(q).slice(0, 4), g = S.findSlots(list(), q), n = g.length;
    const row = (h, img, t, k) => `<a role="option" href="${h}"><img src="${img}" alt="" width="40" height="40" loading="lazy" decoding="async"><b>${esc(t)}</b><small>${k}</small></a>`;
    S.missed(q, !o.length && !n);
    box.innerHTML = o.length || n ? o.map(x => row(x.href, x.img, x.name, S.KIND[x.kind])).join('') + g.slice(0, 7 - o.length).map(x => row('#/about/' + x.id, entry(x).coverImage || '/assets/ui/seven.webp', x.title, S.KIND.slot)).join('') + (n > 7 - o.length ? `<button type="button" data-sall>See all (${n})</button>` : '') : '<p class="muted">No game found</p>';
    box.hidden = false;
  };
  box.addEventListener('pointerdown', e => { if (e.target.closest('[data-sall]')) { e.preventDefault(); all?.(inp.value.trim()); } });
  inp.addEventListener('input', paint); inp.addEventListener('focus', paint);
  inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 200));
}
