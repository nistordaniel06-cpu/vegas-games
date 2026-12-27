// Texas Hold'em No-Limit, up to 6 players, phone first: the oval table (Vegas artwork) takes the space above one
// fixed action zone. My seat is at the bottom, the others around the rail, pots above the board in the middle.
// The action zone keeps its size: Check / Bet or Fold / Call [amount] / Raise; Raise opens a compact selector in the
// same zone (to call, raise to, Confirm); the buy-in also opens there (amount + Sit down together).
// The server runs the table and sends each player only their own hole cards plus public information; this file draws
// it and sends decisions. The table refreshes about once a second; a decision names the hand and the turn it answers,
// so a double tap or a retry is applied once. Chips move with keyed animations (bets → pot at the end of a street,
// each pot → its winners at the end of the hand) that are never replayed after a reconnection.
import { seatWait } from './seatwait.js';
import { statsSheet } from './pokerstats.js';
import { tapi, uid, cardHtml, eur, sfx, toast, esc, tt, reduced, onVisible, st } from './shell.js';
import { pageTitle, confirmBox, go } from '../ui.js';
import { handName, rulesOmaha, L as ro } from './tt.js';

const AVP = ['emerald', 'silver', 'ruby', 'fedora', 'sapphire', 'velvet', 'rose', 'teal', 'fox', 'cat', 'lion', 'owl', 'panda', 'tiger', 'rabbit', 'wolf'];   // r36.34: + 8 Canva portraits
const AVC = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
const avatar = s => s.pic && AVP[s.av] ? `<img src="/img/avatars/${AVP[s.av]}.webp" alt="" draggable="false">` : `<span style="background:${AVC[(s.av || 0) % AVC.length]}">${esc((s.name || '?').slice(0, 2).toUpperCase())}</span>`;
const CHIPS = '<img src="/assets/tables/pk-chips.png" alt="" draggable="false">';
const back = () => cardHtml(null, { back: 'pk' });

export async function mount(ctx) {
  const id = String(ctx.q?.get?.('t') || '').replace(/[^a-z0-9]/gi, '');
  if (!id) return lobby(ctx);
  return table(ctx, id);
}

const title = (ctx, om) => { ctx.root.querySelector('.tg-name').textContent = tt(om ? 'om' : 'pk'); ctx.root.setAttribute('aria-label', tt(om ? 'om' : 'pk')); };
async function lobby(ctx) {
  const { stage } = ctx;
  let L;
  try { L = await tapi('pkLobby'); const w = await tapi('state'); ctx.setBal(w.demo); } catch (e) { return ctx.err(e); }
  ctx.rules = {}; const om = ctx.q?.get?.('g') === 'omaha'; if (om) { title(ctx, true); ctx.rulesHtml = () => rulesOmaha({}); }
  stage.innerHTML = `<div class="pk-lobby">${om ? `<h1>${tt('om')}</h1><img class="om-cv" src="${st.tcov('omaha')}" alt="" width="150" height="200"><p class="tg-note">${tt('om.sub')}</p>` : ro() ? `<h1>${tt('pk')}</h1>` : pageTitle('holdem', "Texas Hold'em")}
    ${!L.on ? `<div class="tg-closed">${tt('closed')}</div>` : ''}
    <ul class="pk-tables">${L.tables.filter(t => !om || t.omaha).map(t => `<li><a href="#/table/poker?t=${t.id}" class="pk-trow${t.omaha ? ' om' : ''}">
      <span class="pk-tn"><b>${esc(t.name)}${t.omaha ? ' <i class="pk-om">Omaha · ' + tt('om.four') + '</i>' : ''}</b><small>${tt('blinds')} ${eur(t.sb)} / ${eur(t.bb)} · ${tt('buyin')} ${eur(t.minBuy)}–${eur(t.maxBuy)}</small></span>
      <span class="pk-ts"><i>${tt('seated', { n: t.seated })}</i>${t.mine ? `<em>${tt('you')}</em>` : ''}</span><span class="tg-btn sm gold">${tt('open')}</span></a></li>`).join('')}</ul>
    <button type="button" class="tg-btn" data-pks>${tt('ps.t')}</button><p class="tg-note">${tt('demoNote')}</p></div>`;
  stage.querySelector('[data-pks]').onclick = statsSheet;
}

async function table(ctx, id) {
  const { stage } = ctx;
  stage.innerHTML = `<div class="pk">
    <div class="pk-table"><div class="pk-oval" data-felt>
      <div class="pk-blinds" data-blinds></div>
      ${[0, 1, 2, 3, 4, 5].map(p => `<div class="pk-seat p${p}" data-pos="${p}"></div>`).join('')}
      <div class="pk-center"><div class="pk-pots" data-pots></div><div class="pk-board" data-board></div><div class="pk-board b2" data-board2 hidden></div><div class="pk-say" data-say role="status" aria-live="polite"></div></div>
      <div class="pk-fx" data-fx aria-hidden="true"></div>
    </div></div>
    <div class="pk-ctrl" data-ctrl></div>
  </div>`;
  const q = s => stage.querySelector(s);
  let V = null, base = 0, sentTurn = null, pollT = 0, stopped = false, fetchedAt = 0, seatSig = Array(6).fill(''), panel = null, firstLoad = true;
  const SW = seatWait(ctx, id, () => { if (V && !stopped) controls(V); });   // r37.23
  const played = new Set();                       // keys of chip animations already shown (never replayed)
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  ctx.inHand = () => { const m = V?.me >= 0 ? V.seats[V.me] : null; return !!(m && V.hand && !V.hand.ended && m.inHand && !m.folded); };   // r37.17
  const posOf = seat => (seat - base + 6) % 6;
  const nameOf = (v, s) => v.seats[s]?.me ? tt('you') : v.seats[s]?.name || tt('seat', { n: s + 1 });

  async function poll() {
    if (stopped) return;
    try { const r = await tapi('pkState', { table: id }); if (r.table) apply(r); }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; return ctx.err(e); } }
    if (!stopped) pollT = setTimeout(poll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  let turnKey = '', logKey = '';
  function apply(r) {
    ctx.setBal(r.demo); fetchedAt = performance.now();
    const v = r.table, prev = V; V = v;
    ctx.rules = { sb: v.sb, bb: v.bb, minBuy: v.minBuy, maxBuy: v.maxBuy, turnSec: v.turnSec };
    if (!prev || prev.omaha !== v.omaha) { title(ctx, v.omaha); ctx.rulesHtml = v.omaha ? () => rulesOmaha(ctx.rules) : null; q('.pk').classList.toggle('omaha', !!v.omaha); }   // r37.20
    if (firstLoad) {
      firstLoad = false;
      // a reconnection rebuilds the table at rest: finished deals and transfers are not replayed
      if (v.hand) { played.add('end:' + v.hand.id); played.add('st:' + v.hand.id + ':' + v.hand.street); }
      if (v.me >= 0 && v.hand && v.hand.mine && !v.hand.ended) toast(tt('reconnected'));
    }
    // r36.68: a short chime when it becomes your turn (the same one as at live Blackjack)
    { const H0 = v.hand, k = H0 && !H0.ended && v.me >= 0 && H0.toAct === v.me ? H0.id + ':' + H0.turn : ''; if (k && k !== turnKey && prev) sfx.turn(); turnKey = k; }
    // r37.19: what a player just did is heard: a knock for a check, cards sliding away for a fold, chips for a bet; two cards at a new hand
    { const e = v.log[v.log.length - 1], k = e ? JSON.stringify(e) + v.log.length : '', H0 = v.hand; if (prev && H0 && H0.id !== prev.hand?.id) for (let i = 0; i < 4; i++) ctx.later(() => sfx.tb('deal'), i * 90);
      else if (k !== logKey && prev) sfx.tb({ check: 'knock', fold: 'fold', timeout: 'fold', call: 'chip', bet: 'chip', raise: 'chip', allin: 'pot' }[e?.k] || 'none'); logKey = k; }
    base = v.me >= 0 ? v.me : 0;
    q('[data-blinds]').textContent = `${v.name} · ${eur(v.sb)} / ${eur(v.bb)}`;
    if (prev && v.hand && v.hand.id !== prev.hand?.id) ctx.say?.(tt('dv.newhand'), 'deal', { mute: true });
    if (prev) betsToPot(v, prev);
    seats(v);
    board(v, prev);
    pots(v);
    award(v, prev);
    controls(v);
  }
  // ---------- seats ----------
  function seats(v) {
    const H = v.hand;
    for (let s = 0; s < 6; s++) {
      const el = q(`[data-pos="${posOf(s)}"]`), st = v.seats[s];
      const active = H && !H.ended && H.toAct === s;
      const cards = st && st.inHand && !st.folded ? (st.cards || (st.me ? H?.mine : null) || Array(v.omaha ? 4 : 2).fill(null)) : null;
      const won = H?.ended && H.result ? H.result.won[s] : 0;
      const sig = JSON.stringify([st, active, cards, won, H?.btn === s, H?.id, posOf(s), v.me < 0]);
      if (sig === seatSig[s]) continue;
      seatSig[s] = sig;
      if (!st) { el.className = `pk-seat p${posOf(s)} empty`; el.innerHTML = v.me < 0 ? `<button class="pk-sit" data-sit="${s}" aria-label="${tt('sitHere')} ${s + 1}">${tt('sit')}</button>` : ''; continue; }
      el.className = `pk-seat p${posOf(s)}${st.me ? ' me' : ''}${active ? ' turn' : ''}${st.folded ? ' folded' : ''}${st.sitOut || st.away ? ' dim' : ''}${won ? ' won' : ''}`;
      const best = H?.ended && H.result?.showdown && st.cards ? H.result.pots.find(p => p.winners.some(w => w.seat === s))?.hand : null;
      el.innerHTML = `${cards ? `<div class="pk-cards">${cards.map(c => c ? cardHtml(c) : back()).join('')}</div>` : ''}
        <div class="pk-av">${avatar(st)}<svg class="pk-ring" viewBox="0 0 40 40" aria-hidden="true"><circle r="18.5" cx="20" cy="20"/></svg>${H?.btn === s ? '<i class="pk-d" aria-label="Dealer"></i>' : ''}</div>
        <div class="pk-plate"><span class="pk-nm">${st.me ? tt('you') : esc(st.name)}</span><span class="pk-st">${eur(st.stack)}</span>${st.allin ? `<em>${tt('allin')}</em>` : st.sitOut ? `<em>${tt('sitOut')}</em>` : st.away ? `<em>${tt('away')}</em>` : st.folded ? `<em>${tt('folded')}</em>` : ''}</div>
        ${best ? `<div class="pk-best">${esc(handName(best))}</div>` : ''}
        ${st.bet ? `<div class="pk-bet" data-bet>${CHIPS}<span>${eur(st.bet)}</span></div>` : ''}
        ${won ? `<div class="pk-won">+${eur(won)}</div>` : ''}`;
    }
    stage.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => { panel = { kind: 'buy', seat: +b.dataset.sit, k: uid() }; controls(V); });
  }
  ctx.twice = on => { if (V?.me >= 0) tapi('pkTwice', { table: id, on }).catch(() => {}); };
  const ringT = setInterval(() => {
    if (V?.hand?.vote?.in && !panel) controls(V);
    if (!V?.hand || V.hand.ended || V.hand.toAct < 0) return;
    const left = Math.max(0, V.hand.left - (performance.now() - fetchedAt)), f = left / V.hand.turnMs;
    const c = q(`[data-pos="${posOf(V.hand.toAct)}"] .pk-ring circle`); if (c) c.style.strokeDashoffset = String(116.2 * (1 - f));
  }, 200);
  ctx.onDestroy.push(() => clearInterval(ringT));
  // ---------- board: cards already down stay; new ones slide in ----------
  function board(v, prev) {
    const box = q('[data-board]'), H = v.hand, cards = H?.board || [];
    if (!H || box.dataset.hand !== H.id) { box.innerHTML = ''; box.dataset.hand = H?.id || ''; }
    for (let i = box.children.length; i < cards.length; i++) {
      box.insertAdjacentHTML('beforeend', cardHtml(cards[i]));
      const el = box.lastElementChild;
      if (!reduced() && prev?.hand?.id === H.id) { el.animate([{ transform: 'translateY(-30px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: (i - (prev.hand.board?.length || 0)) * 110, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' }); sfx.tb('deal'); }
    }
    // r37.24 the second run: its own row, the new cards slide in after those of the first one
    const b2 = q('[data-board2]'), two = H?.board2 || null; q('.pk-center').classList.toggle('two', !!two); if (!H?.ended) q('.pk-center').dataset.run = ''; b2.hidden = !two;
    if (two && b2.dataset.hand !== H.id) { b2.dataset.hand = H.id; b2.innerHTML = two.map(c => cardHtml(c)).join(''); if (!reduced() && prev?.hand?.id === H.id) [...b2.children].forEach((el, i) => i >= H.kept && el.animate([{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 650 + (i - H.kept) * 160, fill: 'backwards' })); } if (!two) { b2.innerHTML = ''; b2.dataset.hand = ''; }
    const say = q('[data-say]');
    if (!H) say.textContent = v.seats.filter(Boolean).length < 2 ? tt('waiting') : tt('nextHand');
    else if (!H.ended) say.textContent = logLine(v);
  }
  function logLine(v) {
    const e = v.log[v.log.length - 1]; if (!e) return '';
    const n = e.s != null ? nameOf(v, e.s) : e.name || '';
    const k = { fold: 'l.fold', check: 'l.check', call: 'l.call', bet: 'l.bet', raise: 'l.raise', allin: 'l.allin', join: 'l.join', left: 'l.left', timeout: 'l.timeout', return: 'l.return' }[e.k];
    return k ? tt(k, { n, x: eur(e.a || 0) }) : '';
  }
  // ---------- pots: main + side pots above the board ----------
  const potName = i => i === 0 ? tt('mainPot') : tt('sidePot', { n: i });
  function pots(v) {
    const H = v.hand, el = q('[data-pots]'), list = H?.pots || [];
    const sig = JSON.stringify([H?.id, list.map(p => p.amount), H?.ended]);
    if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    el.innerHTML = list.map((p, i) => `<span class="pk-pot" data-pot="${i}">${CHIPS}<span>${H.result?.pots?.[i]?.run ? tt('r2.run', { n: H.result.pots[i].run }) + ' ' : list.length > 1 ? potName(i) + ' ' : tt('pot') + ' '}${eur(p.amount)}</span></span>`).join('');
  }
  // fly a chip stack from one element to another; it stops exactly on the target and then fades
  function fly(fromEl, toEl, delay = 0) {
    if (!fromEl || !toEl || reduced()) return;
    const fx = q('[data-fx]'), felt = q('[data-felt]').getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - felt.left, y0 = a.top + a.height / 2 - felt.top, x1 = b.left + b.width / 2 - felt.left, y1 = b.top + b.height / 2 - felt.top;
    const chip = document.createElement('div'); chip.className = 'pk-fly'; chip.innerHTML = CHIPS;
    chip.style.left = x1 + 'px'; chip.style.top = y1 + 'px'; chip.style.opacity = '0'; fx.append(chip);
    ctx.later(() => {
      chip.style.opacity = '';
      const an = chip.animate([{ transform: `translate(${x0 - x1}px,${y0 - y1}px)` }, { transform: 'translate(0,0)' }], { duration: 560, easing: 'cubic-bezier(.3,.7,.3,1)' });
      an.onfinish = () => ctx.later(() => chip.remove(), 250);
    }, delay);
  }
  // end of a street: each player's bet travels to the pot (once per hand and street)
  function betsToPot(v, prev) {
    const H = v.hand, P = prev.hand;
    if (!H || !P || H.id !== P.id || H.street === P.street) return;
    const key = 'st:' + H.id + ':' + H.street; if (played.has(key)) return; played.add(key);
    const target = q('[data-pots]');
    prev.seats.forEach((s, i) => { if (s && s.bet > 0) fly(q(`[data-pos="${posOf(i)}"] [data-bet]`) || q(`[data-pos="${posOf(i)}"] .pk-av`), target); });
  }
  // end of the hand: each pot in turn, with its winners (split pots: every winner and amount)
  function award(v, prev) {
    const H = v.hand; if (!H?.ended) { q('.pk-award')?.remove(); return; }
    const key = 'end:' + H.id;
    const sayDone = () => { const won = {}; for (const p of H.result.pots) for (const w of p.winners) won[w.seat] = (won[w.seat] || 0) + w.amount;
      q('[data-say]').textContent = Object.entries(won).map(([s, a]) => tt('wins', { n: nameOf(v, +s), x: eur(a) })).join(' · '); };
    if (played.has(key)) return sayDone();
    played.add(key);
    const list = H.result.pots, felt = q('[data-felt]');
    let t = 0;
    list.forEach((p, i) => {
      ctx.later(() => {
        q('.pk-award')?.remove();
        q(`[data-pot="${i}"]`)?.classList.add('hl'); q('.pk-center').dataset.run = p.run || '';
        const who = p.winners.map(w => `${esc(nameOf(v, w.seat))} ${eur(w.amount)}`).join(' · ');
        felt.insertAdjacentHTML('beforeend', `<div class="pk-award"><small>${p.run ? tt('r2.run', { n: p.run }) : list.length > 1 ? potName(i) : tt('pot')} · ${eur(p.amount)}</small><b>${who}</b>${p.hand ? `<span>${esc(handName(p.hand))}</span>` : ''}</div>`);
        for (const w of p.winners) fly(q(`[data-pot="${i}"]`) || q('[data-pots]'), q(`[data-pos="${posOf(w.seat)}"] .pk-av`), 120);
        if (i === 0) { const me = p.winners.some(w => w.seat === v.me), one = p.winners.length === 1; ctx.say?.(p.hand ? (one ? tt('dv.pkhand', { h: handName(p.hand) }) : tt('split2')) : tt('dv.pkpot'), me ? 'happy' : 'deal'); }
        sfx.tb('pot'); if (p.winners.some(w => w.seat === v.me)) ctx.later(() => sfx.tb('win', { x: 3 }), 260);
      }, t);
      t += reduced() ? 900 : 1700;
    });
    ctx.later(() => { q('.pk-award')?.remove(); q('.pk-center').dataset.run = ''; sayDone(); }, t + 400);
  }
  // ---------- the action zone (fixed size) ----------
  function controls(v) {
    const box = q('[data-ctrl]'), o = v.options, H = v.hand, me = v.me >= 0 ? v.seats[v.me] : null;
    if (panel?.kind === 'raise' && (!o || !o.raise || H?.turn !== panel.turn)) panel = null;
    if (panel?.kind === 'buy' && (me || v.seats[panel.seat])) panel = null;
    const money = `<div class="pk-money"><span>${tt('wallet')} <b data-hidb>${eur(ctx.demo)}</b></span>${me ? `<span>${tt('atTable')} <b>${eur(me.stack)}</b></span>` : `<span>${tt('buyin')} <b>${eur(v.minBuy)}–${eur(v.maxBuy)}</b></span>`}<span>Rake <b>0%</b></span></div>`;
    let html; const vt = H?.vote;
    if (vt?.in) { const sec = Math.max(0, Math.ceil((vt.left - (performance.now() - fetchedAt)) / 1000)); html = `<p class="pk-hint"><b>${tt('r2.q')}</b><br>${vt.ask ? tt('r2.s') : tt('r2.w', { n: vt.yes, m: vt.of })} (${sec}s)</p>${vt.ask ? `<div class="tg-acts n2"><button class="tg-btn" data-a="one">${tt('r2.no')}</button><button class="tg-btn gold" data-a="two">${tt('r2.yes')}</button></div><button type="button" class="pk-never" data-a="never">${tt('r2.never')}</button>` : ''}`; }
    else if (panel?.kind === 'buy') {
      const max = Math.min(v.maxBuy, ctx.demo), amt = panel.amt ?? Math.min(max, Math.max(v.minBuy, v.bb * 100));
      panel.amt = amt;
      html = `<div class="pk-raise"><div class="pk-rv"><b data-ba>${eur(amt)}</b><small>${tt('seat', { n: panel.seat + 1 })} · ${eur(v.minBuy)}–${eur(v.maxBuy)}</small></div>
        <input type="range" min="${v.minBuy}" max="${max}" step="${v.bb}" value="${amt}" data-br aria-label="${tt('buyin')}">
        <div class="tg-acts n2"><button class="tg-btn ghost" data-a="cancel">${tt('cancel')}</button><button class="tg-btn gold" data-a="join">${tt('join')}</button></div></div>`;
    } else if (!me && v.seats.every(Boolean)) { SW.ask(); html = `${money}<p class="pk-hint">${tt(SW.on ? 'sw.wait' : 'sw.full')}</p><div class="tg-acts" style="grid-template-columns:1fr">${SW.html()}</div>`; }
    else if (!me) { SW.reset(); html = `${money}<p class="pk-hint">${tt('chooseSeat')}</p>`; }
    else if (o && panel?.kind === 'raise') {
      const r = o.raise, potNow = H.pot, half = Math.max(r.min, Math.min(r.max, H.curBet + Math.round((potNow + o.toCall) / 2))), full = Math.max(r.min, Math.min(r.max, H.curBet + potNow + o.toCall));
      html = `<div class="pk-raise"><div class="pk-rv"><b data-rv></b><small data-rsub></small></div>
        <input type="range" min="${r.min}" max="${r.max}" step="${v.sb}" value="${panel.amt}" data-rng aria-label="${tt('raise')}">
        <div class="pk-pre">${[[tt('min'), r.min], [tt('halfPot'), half], [tt('potBtn'), r.pl ? r.max : full], ...(r.pl && r.max < o.bet + o.stack ? [] : [[tt('allin'), r.max]])].map(([l, a]) => `<button data-pre="${a}">${l}</button>`).join('')}</div>
        <div class="tg-acts n2"><button class="tg-btn ghost" data-a="cancel">${tt('cancel')}</button><button class="tg-btn gold" data-a="raise">${tt('confirm')}</button></div></div>`;
    } else if (o) {
      sentTurn = sentTurn && sentTurn.turn === H.turn ? sentTurn : null;
      html = `${money}<div class="pk-money"><span>${tt('yourTurn')}${o.toCall ? ` · ${tt('toCall')} <b>${eur(o.toCall)}</b>` : ''}</span></div>` +
        (o.check ? `<div class="tg-acts n2"><button class="tg-btn" data-a="check">${tt('check')}</button>${o.raise ? `<button class="tg-btn" data-a="open">${tt('betBtn')}</button>` : '<span></span>'}</div>`
          : `<div class="tg-acts n${o.raise ? 3 : 2}"><button class="tg-btn ghost" data-a="fold">${tt('fold')}</button><button class="tg-btn two" data-a="call"><span>${tt('call', { x: '' }).trim()}</span><small>${eur(o.toCall)}</small></button>${o.raise ? `<button class="tg-btn" data-a="open">${tt('raise')}</button>` : ''}</div>`);
    } else if (me.sitOut) html = `${money}<div class="tg-acts n2"><button class="tg-btn gold" data-a="sitin">${tt('sitIn')}</button><button class="tg-btn ghost" data-a="leave">${tt('leave')}</button></div>`;
    else html = `${money}<p class="pk-wait">${H && !H.ended && H.toAct >= 0 ? esc(nameOf(v, H.toAct)) + '…' : '&nbsp;'}</p><div class="tg-acts n2">${H?.ended && H.canShow ? `<button class="tg-btn" data-a="show">${tt('show')}</button>` : '<span></span>'}<button class="tg-btn ghost" data-a="leave">${tt('leave')}</button></div>`;
    const sig = panel ? `${panel.kind}|${panel.seat}|${panel.turn}|${o?.raise?.min}|${o?.raise?.max}|${ctx.demo}` : html;   // dragging a slider never redraws it
    if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = html; wire(); }
    if (panel?.kind === 'raise') updRaise();
  }
  function updRaise() {
    const rng = q('[data-rng]'), o = V.options; if (!rng || !o?.raise) return;
    const a = Math.round(+rng.value), mine = V.seats[V.me]?.bet || 0; panel.amt = a;
    q('[data-rv]').textContent = (o.raise.kind === 'bet' ? tt('betTo', { x: eur(a) }) : tt('raiseTo', { x: eur(a) })) + (a === o.bet + o.stack ? ' · ' + tt('allin') : '');
    q('[data-rsub]').textContent = `${o.toCall ? tt('toCall') + ' ' + eur(o.toCall) + ' · ' : ''}−${eur(a - mine)} / ${eur(o.stack)}`;
  }
  function wire() {
    const box = q('[data-ctrl]');
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => press(b.dataset.a)); SW.wire(box);
    const rng = q('[data-rng]'); if (rng) rng.oninput = updRaise;
    box.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { rng.value = b.dataset.pre; updRaise(); });
    const br = q('[data-br]'); if (br) br.oninput = () => { panel.amt = +br.value; q('[data-ba]').textContent = eur(+br.value); };
  }
  async function press(a) {
    const v = V, H = v.hand;
    if (a === 'open') { panel = { kind: 'raise', turn: H.turn, amt: v.options.raise.min }; return controls(v); }
    if (a === 'cancel') { panel = null; return controls(v); }
    if (a === 'join') {
      const p = panel; q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true);
      try { const r = await tapi('pkJoin', { table: id, seat: p.seat, amount: p.amt, k: p.k, r2: st.settings().r2 !== false }); panel = null; apply(r); sfx.tb('chip'); }
      catch (err) { panel = null; if (err.code === 'taken') toast(tt('seatTaken'), 'red'); else ctx.err(err); controls(V); }
      return;
    }
    if (a === 'leave') { if (await confirmBox(tt('leaveQ'), tt('leaveText'), tt('leave'))) { try { const r = await tapi('pkLeave', { table: id }); apply(r); stopped = true; clearTimeout(pollT); go('#/table/poker'); } catch (e) { ctx.err(e); } } return; }
    if (a === 'one' || a === 'two' || a === 'never') { if (a === 'never') { st.settings().r2 = false; st.save(); } q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true); try { apply(await tapi('pkVote', { table: id, hand: H.id, yes: a === 'two', never: a === 'never' })); } catch (e) { ctx.err(e); } return; }
    if (a === 'sitin') { try { apply(await tapi('pkSitIn', { table: id })); } catch (e) { ctx.err(e); } return; }
    if (a === 'show') { try { apply(await tapi('pkShow', { table: id })); } catch (e) { ctx.err(e); } return; }
    if (!H || sentTurn?.turn === H.turn) return;                     // one decision per turn from this screen
    sentTurn = { turn: H.turn };
    const amount = a === 'raise' ? panel.amt : 0;
    panel = null;
    q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true);
    try { apply(await tapi('pkAct', { table: id, hand: H.id, turn: H.turn, act: a, amount })); }
    catch (e) { sentTurn = null; ctx.err(e); }
  }
  onVisible(ctx, () => { clearTimeout(pollT); poll(); });
  await poll();
}
