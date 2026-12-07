// Texas Hold'em No-Limit, up to 6 players. The server runs the table and sends each player only their own
// hole cards plus public information; this file draws it and sends decisions. The table refreshes about once a
// second; a decision names the hand and the turn it answers, so a double tap or a retry is applied once.
import { tapi, uid, cardHtml, chipHtml, eur, sfx, toast, esc, tt, reduced, onVisible } from './shell.js';
import { modal, confirmBox, go } from '../ui.js';
import { handName } from './tt.js';

const AVP = ['emerald', 'silver', 'ruby', 'fedora', 'sapphire', 'velvet', 'rose', 'teal'];
const AVC = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
const avatar = s => s.pic && AVP[s.av] ? `<img src="/img/avatars/${AVP[s.av]}.webp" alt="" draggable="false">` : `<span style="background:${AVC[(s.av || 0) % AVC.length]}">${esc((s.name || '?').slice(0, 2).toUpperCase())}</span>`;

export async function mount(ctx) {
  const id = String(ctx.q?.get?.('t') || '').replace(/[^a-z0-9]/gi, '');
  if (!id) return lobby(ctx);
  return table(ctx, id);
}

async function lobby(ctx) {
  const { stage } = ctx;
  let L;
  try { L = await tapi('pkLobby'); const w = await tapi('state'); ctx.setBal(w.demo); } catch (e) { return ctx.err(e); }
  ctx.rules = {};
  stage.innerHTML = `<div class="pk-lobby"><div class="tg-title"><h1>${tt('pk')}</h1><p><span></span>${tt('pk.sub')}<span></span></p></div>
    ${!L.on ? `<div class="tg-closed">${tt('closed')}</div>` : ''}
    <ul class="pk-tables">${L.tables.map(t => `<li><a href="#/table/poker?t=${t.id}" class="pk-trow">
      <span class="pk-tn"><b>${esc(t.name)}</b><small>${tt('blinds')} ${eur(t.sb)} / ${eur(t.bb)} · ${tt('buyin')} ${eur(t.minBuy)}–${eur(t.maxBuy)}</small></span>
      <span class="pk-ts"><i>${tt('seated', { n: t.seated })}</i>${t.mine ? `<em>${tt('you')}</em>` : ''}</span><span class="tg-btn sm gold">${tt('open')}</span></a></li>`).join('')}</ul>
    <p class="tg-note">${tt('demoNote')}</p></div>`;
}

async function table(ctx, id) {
  const { stage } = ctx;
  stage.innerHTML = `<div class="pk">
    <div class="tg-title sm"><h1>${tt('pk')}</h1><p class="pk-blinds" data-blinds></p></div>
    <div class="pk-felt" data-felt>
      <div class="pk-oval" aria-hidden="true"></div>
      ${[0, 1, 2, 3, 4, 5].map(p => `<div class="pk-seat p${p}" data-pos="${p}"></div>`).join('')}
      <div class="pk-center"><div class="pk-pot" data-pot hidden></div><div class="pk-board" data-board></div><div class="pk-say" data-say role="status" aria-live="polite"></div></div>
      <div class="pk-fx" data-fx aria-hidden="true"></div>
    </div>
    <div class="pk-money" data-money></div>
    <div class="pk-ctrl" data-ctrl></div>
  </div>`;
  const q = s => stage.querySelector(s);
  let V = null, base = 0, sentTurn = null, pollT = 0, stopped = false, lastHand = null, lastResultFor = null, fetchedAt = 0, seatSig = Array(6).fill(''), raisePanel = false, firstLoad = true;
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  const posOf = seat => (seat - base + 6) % 6;

  async function poll() {
    if (stopped) return;
    try { const r = await tapi('pkState', { table: id }); if (r.table) apply(r); }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; return ctx.err(e); } }
    if (!stopped) pollT = setTimeout(poll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  function apply(r) {
    ctx.setBal(r.demo); fetchedAt = performance.now();
    const v = r.table, prev = V; V = v;
    ctx.rules = { sb: v.sb, bb: v.bb, minBuy: v.minBuy, maxBuy: v.maxBuy, turnSec: v.turnSec };
    if (firstLoad) { firstLoad = false; if (v.me >= 0 && v.hand && v.hand.mine && !v.hand.ended) toast(tt('reconnected')); }
    base = v.me >= 0 ? v.me : 0;
    q('[data-blinds]').textContent = `${esc(v.name)} · ${eur(v.sb)} / ${eur(v.bb)}`;
    seats(v);
    board(v, prev);
    pot(v, prev);
    controls(v);
    money(v);
  }
  // ---------- seats ----------
  function seats(v) {
    const H = v.hand;
    for (let s = 0; s < 6; s++) {
      const el = q(`[data-pos="${posOf(s)}"]`), st = v.seats[s];
      const active = H && !H.ended && H.toAct === s;
      const mine = st?.me ? H?.mine : null;
      const cards = st && st.inHand && !st.folded ? (st.cards || mine || [null, null]) : null;
      const won = H?.ended && H.result ? H.result.won[s] : 0;
      const sig = JSON.stringify([st, active, cards, won, H?.btn === s, H?.id]);
      el.classList.toggle('turn', !!active); el.classList.toggle('me', !!st?.me);
      if (sig === seatSig[s]) continue;
      seatSig[s] = sig;
      if (!st) { el.className = `pk-seat p${posOf(s)} empty`; el.innerHTML = v.me < 0 ? `<button class="pk-sit" data-sit="${s}">${tt('sit')}</button>` : ''; continue; }
      el.className = `pk-seat p${posOf(s)}${st.me ? ' me' : ''}${active ? ' turn' : ''}${st.folded ? ' folded' : ''}${st.sitOut || st.away ? ' dim' : ''}${won ? ' won' : ''}`;
      const best = H?.ended && H.result?.showdown && st.cards ? H.result.pots.find(p => p.winners.some(w => w.seat === s))?.hand : null;
      el.innerHTML = `<div class="pk-av">${avatar(st)}<svg class="pk-ring" viewBox="0 0 40 40" aria-hidden="true"><circle r="18.5" cx="20" cy="20"/></svg>${H?.btn === s ? '<b class="pk-d">D</b>' : ''}</div>
        <div class="pk-plate"><span class="pk-nm">${st.me ? tt('you') : esc(st.name)}</span><span class="pk-st">${eur(st.stack)}</span>${st.allin ? `<em>${tt('allin')}</em>` : st.sitOut ? `<em>${tt('sitOut')}</em>` : st.away ? `<em>${tt('away')}</em>` : st.folded ? `<em>${tt('folded')}</em>` : ''}</div>
        ${cards ? `<div class="pk-cards${st.me ? ' big' : ''}">${cards.map(c => cardHtml(c)).join('')}</div>` : ''}
        ${best ? `<div class="pk-best">${esc(handName(best))}</div>` : ''}
        ${st.bet ? `<div class="pk-bet">${chipHtml(st.bet >= 2500 ? 2500 : st.bet >= 1000 ? 1000 : st.bet >= 500 ? 500 : 100, 'xs')}<span>${eur(st.bet)}</span></div>` : ''}
        ${won ? `<div class="pk-won">+${eur(won)}</div>` : ''}`;
    }
    stage.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => buyIn(+b.dataset.sit));
  }
  // countdown ring of the player whose turn it is
  const ringT = setInterval(() => {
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
      if (!reduced() && prev?.hand?.id === H.id) { el.animate([{ transform: 'translateY(-40px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, delay: (i - (prev.hand.board?.length || 0)) * 120, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' }); sfx.click(); }
    }
    const say = q('[data-say]');
    if (!H) say.textContent = v.seats.filter(Boolean).length < 2 ? tt('waiting') : tt('nextHand');
    else if (H.ended) {
      // one line per winner with everything they won (main + side pots); a split pot says so
      const won = {}, hand = {}; let split = false;
      for (const x of H.result.pots) { if (x.winners.length > 1) split = true; for (const w of x.winners) { won[w.seat] = (won[w.seat] || 0) + w.amount; if (x.hand) hand[w.seat] = x.hand; } }
      say.textContent = (split ? tt('split2') + ' · ' : '') + Object.entries(won).map(([s2, a]) => tt('wins', { n: v.seats[s2]?.me ? tt('you') : v.seats[s2]?.name || '—', x: eur(a) }) + (hand[s2] ? ' · ' + handName(hand[s2]) : '')).join(' · ');
    } else say.textContent = logLine(v);
  }
  function logLine(v) {
    const e = v.log[v.log.length - 1]; if (!e) return '';
    const n = e.s != null ? (v.seats[e.s]?.me ? tt('you') : v.seats[e.s]?.name || '') : e.name || '';
    const k = { fold: 'l.fold', check: 'l.check', call: 'l.call', bet: 'l.bet', raise: 'l.raise', allin: 'l.allin', join: 'l.join', left: 'l.left', timeout: 'l.timeout', return: 'l.return' }[e.k];
    return k ? tt(k, { n, x: eur(e.a || 0) }) : '';
  }
  // ---------- pot: on a win the chips travel to the winner and stop on the seat ----------
  function pot(v, prev) {
    const el = q('[data-pot]'), H = v.hand;
    el.hidden = !H || !H.pot; if (H) el.innerHTML = `${chipHtml(2500, 'xs')}<span>${tt('pot')} ${eur(H.pot)}</span>`;
    if (H?.ended && lastResultFor !== H.id) {
      lastResultFor = H.id;
      if (prev?.hand?.id === H.id && !prev.hand.ended && !reduced()) {
        const fx = q('[data-fx]'), from = el.getBoundingClientRect(), felt = q('[data-felt]').getBoundingClientRect();
        H.result.pots.forEach(p => p.winners.forEach(w => {
          const seatEl = q(`[data-pos="${posOf(w.seat)}"] .pk-av`); if (!seatEl) return;
          const to = seatEl.getBoundingClientRect(), chip = document.createElement('div');
          chip.className = 'pk-fly'; chip.innerHTML = chipHtml(2500);
          const x0 = from.left + from.width / 2 - felt.left, y0 = from.top + from.height / 2 - felt.top, x1 = to.left + to.width / 2 - felt.left, y1 = to.top + to.height / 2 - felt.top;
          chip.style.left = x1 + 'px'; chip.style.top = y1 + 'px'; fx.append(chip);
          const a = chip.animate([{ transform: `translate(${x0 - x1}px,${y0 - y1}px)` }, { transform: 'translate(0,0)' }], { duration: 650, easing: 'cubic-bezier(.3,.7,.3,1)' });
          a.onfinish = () => ctx.later(() => chip.remove(), 400);       // ends exactly on the seat, then fades out
        }));
        if (H.result.won[v.me] > 0) sfx.win(false); else sfx.coin();
      }
    }
    if (H && lastHand !== H.id) { lastHand = H.id; raisePanel = false; }
  }
  // ---------- my controls ----------
  function controls(v) {
    const box = q('[data-ctrl]'), o = v.options, H = v.hand, me = v.me >= 0 ? v.seats[v.me] : null;
    let html = '';
    if (!me) html = `<p class="pk-hint">${tt('sitHere')}</p>`;
    else if (o && !raisePanel) {
      sentTurn = sentTurn && sentTurn.turn === H.turn ? sentTurn : null;
      if (o.check) html = `<div class="tg-acts n2"><button class="tg-btn" data-a="check">${tt('check')}</button>${o.raise ? `<button class="tg-btn" data-a="open">${tt('betBtn')}</button>` : ''}</div>`;
      else html = `<div class="tg-acts n${o.raise ? 3 : 2}"><button class="tg-btn ghost" data-a="fold">${tt('fold')}</button><button class="tg-btn two" data-a="call"><span>${tt('call', { x: '' }).trim()}</span><small>${eur(o.toCall)}</small></button>${o.raise ? `<button class="tg-btn" data-a="open">${tt('raise')}</button>` : ''}</div>`;
    } else if (o && raisePanel) {
      const r = o.raise, potNow = H.pot, half = Math.max(r.min, Math.min(r.max, H.curBet + Math.round((potNow + (H.curBet - me.bet)) / 2))), full = Math.max(r.min, Math.min(r.max, H.curBet + potNow + (H.curBet - me.bet)));
      html = `<div class="pk-raise"><div class="pk-rv"><b data-rv></b><small data-rsub></small></div>
        <input type="range" min="${r.min}" max="${r.max}" step="${v.sb}" value="${raisePanel.amt || r.min}" data-rng aria-label="${tt('raise')}">
        <div class="pk-pre">${[[tt('min'), r.min], [tt('halfPot'), half], [tt('potBtn'), full], [tt('allin'), r.max]].map(([l, a]) => `<button data-pre="${a}">${l}</button>`).join('')}</div>
        <div class="tg-acts n2"><button class="tg-btn ghost" data-a="cancel">${tt('cancel')}</button><button class="tg-btn gold" data-a="raise">${tt('confirm')}</button></div></div>`;
    } else if (me.sitOut) html = `<div class="tg-acts n2"><button class="tg-btn gold" data-a="sitin">${tt('sitIn')}</button><button class="tg-btn ghost" data-a="leave">${tt('leave')}</button></div>`;
    else html = `<div class="tg-acts n2">${H?.ended && H.canShow ? `<button class="tg-btn" data-a="show">${tt('show')}</button>` : `<span class="pk-wait">${H && !H.ended ? (H.toAct >= 0 ? (v.seats[H.toAct]?.name || '') + '…' : '') : ''}</span>`}<button class="tg-btn ghost" data-a="leave">${tt('leave')}</button></div>`;
    const sig = html + (raisePanel ? 'R' : '');
    if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = html; wire(v); }
    if (o && raisePanel) updRaise(o);
  }
  function updRaise(o) {
    const rng = q('[data-rng]'); if (!rng) return;
    const a = Math.round(+rng.value); raisePanel.amt = a;
    q('[data-rv]').textContent = (o.raise.kind === 'bet' ? tt('betTo', { x: eur(a) }) : tt('raiseTo', { x: eur(a) })) + (a === o.raise.max ? ' · ' + tt('allin') : '');
    q('[data-rsub]').textContent = `−${eur(a - (V.seats[V.me]?.bet || 0))} · ${tt('atTable')} ${eur(o.stack)}`;
  }
  function wire(v) {
    const box = q('[data-ctrl]');
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => press(b.dataset.a));
    const rng = q('[data-rng]'); if (rng) rng.oninput = () => updRaise(V.options);
    box.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { rng.value = b.dataset.pre; updRaise(V.options); });
  }
  async function press(a) {
    const v = V, H = v.hand;
    if (a === 'open') { raisePanel = { amt: v.options.raise.min }; return controls(v); }
    if (a === 'cancel') { raisePanel = false; return controls(v); }
    if (a === 'leave') { if (await confirmBox(tt('leaveQ'), tt('leaveText'), tt('leave'))) { try { const r = await tapi('pkLeave', { table: id }); apply(r); stopped = true; clearTimeout(pollT); go('#/table/poker'); } catch (e) { ctx.err(e); } } return; }
    if (a === 'sitin') { try { apply(await tapi('pkSitIn', { table: id })); } catch (e) { ctx.err(e); } return; }
    if (a === 'show') { try { apply(await tapi('pkShow', { table: id })); } catch (e) { ctx.err(e); } return; }
    if (!H || sentTurn?.turn === H.turn) return;                     // one decision per turn from this screen
    sentTurn = { turn: H.turn };
    const amount = a === 'raise' ? raisePanel.amt : 0;
    raisePanel = false;
    q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true);
    try { sfx.click(); apply(await tapi('pkAct', { table: id, hand: H.id, turn: H.turn, act: a, amount })); }
    catch (e) { sentTurn = null; ctx.err(e); }
  }
  function money(v) {
    const me = v.me >= 0 ? v.seats[v.me] : null;
    q('[data-money]').innerHTML = `<span>${tt('wallet')} <b>${eur(ctx.demo)}</b></span>${me ? `<span>${tt('atTable')} <b>${eur(me.stack)}</b></span>` : `<span>${tt('buyin')} <b>${eur(v.minBuy)}–${eur(v.maxBuy)}</b></span>`}<span>Rake <b>0%</b></span>`;
  }
  async function buyIn(seat) {
    const v = V, max = Math.min(v.maxBuy, ctx.demo);
    if (max < v.minBuy) return toast(tt('noBets'), 'red');
    const start = Math.min(max, Math.max(v.minBuy, v.bb * 100));
    modal(tt('buyQ', { t: v.name }), `<div class="tg-rules pk-buy"><p class="tg-big" data-ba>${eur(start)}</p>
      <input type="range" min="${v.minBuy}" max="${max}" step="${v.bb}" value="${start}" data-br aria-label="${tt('buyin')}">
      <p class="muted">${eur(v.minBuy)} – ${eur(v.maxBuy)} · ${tt('blinds')} ${eur(v.sb)} / ${eur(v.bb)}</p><p>${tt('buyHelp')}</p>
      <button class="btn btn-gold btn-block" data-bgo>${tt('join')}</button></div>`, (b, close) => {
      const r = b.querySelector('[data-br]'), k = uid();
      r.oninput = () => b.querySelector('[data-ba]').textContent = eur(+r.value);
      b.querySelector('[data-bgo]').onclick = async e => {
        e.target.disabled = true;
        try { apply(await tapi('pkJoin', { table: id, seat, amount: +r.value, k })); close(); sfx.coin(); }
        catch (err) { e.target.disabled = false; if (err.code === 'taken') { toast(tt('seatTaken'), 'red'); close(); } else ctx.err(err); }
      };
    }, null, { vgp: true });
  }
  onVisible(ctx, () => { clearTimeout(pollT); poll(); });
  await poll();
}
