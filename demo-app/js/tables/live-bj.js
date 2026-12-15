// Live blackjack: up to 7 players at one table against the same dealer. The server owns the shoe, the dealer, every
// turn timer and the payouts; this file draws the table it returns (about once a second) and sends my decisions.
// A decision names the round and the turn it answers, so a double tap or a retry is applied once.
import { tapi, uid, cardHtml, chipHtml, eur, sfx, toast, esc, tt, reduced } from './shell.js';
import { BJ } from './core.js';
import { reactions } from './live-react.js';
import { rulesHtml, rulesLive } from './tt.js';
const SIDE_STEPS = [0, 100, 500, 1000, 2500];

const AVC = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
export async function mount(ctx) {
  const { stage } = ctx;
  const id = String(ctx.q?.get?.('live') || '').replace(/[^a-z0-9]/gi, '');
  stage.innerHTML = `<div class="lb">
    <div class="lv-bar"><b data-name></b><span data-timer role="timer"></span><span class="lv-n" data-n></span></div>
    <div class="lb-dealer"><small>${tt('l.dealer')}</small><div class="lb-cards" data-dealer></div><span class="lb-tot" data-dtot></span></div>
    <div class="lb-seats" data-seats></div>
    <div class="lb-ctrl"><div class="lb-info" data-info role="status" aria-live="polite"></div><div class="lb-main" data-ctrl></div></div>
  </div>`;
  const q = s => stage.querySelector(s);
  let V = null, stopped = false, pollT = 0, sending = false, bet = Number(localStorage.getItem('vg-lbj-bet')) || 1000, sig = '', ctlSig = '';
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  ctx.rules = { min: BJ.min, max: BJ.max };
  ctx.rulesHtml = () => rulesHtml('blackjack', ctx.rules) + rulesLive('blackjack');
  const nextSide = (cur, main) => { const i = SIDE_STEPS.indexOf(cur); const n = SIDE_STEPS[(i + 1) % SIDE_STEPS.length]; return n > main ? 0 : n; };
  const cards = (cs, cls = '') => cs.map(c => cardHtml(c, { cls })).join('');
  const resTxt = r => ({ bust: tt('l.bust'), blackjack: tt('l.bjk'), win: tt('l.win'), lose: tt('l.lose'), push: tt('l.push') }[r] || '');

  function paintSeats() {
    const s = JSON.stringify([V.phase, V.roundId, V.seats, V.dealer, V.behind, V.myBehind]);
    if (s === sig) return; sig = s;
    q('[data-dealer]').innerHTML = V.dealer.length ? cards(V.dealer, 'sm') : '';
    q('[data-dtot]').textContent = V.dealer.length ? V.dealerTotal : '';
    q('[data-seats]').innerHTML = V.seats.map((x, i) => {
      if (!x) return `<div class="lb-seat empty"><button data-sit="${i}" ${V.me >= 0 ? 'disabled' : ''} aria-label="${tt('l.sit')} ${i + 1}">${V.me >= 0 ? '' : tt('l.sit')}</button></div>`;
      const h = x.hands.map(hh => `<div class="lb-hand"><div class="lb-cards">${cards(hh.cards, 'xs')}</div><span class="lb-tot">${hh.cards.length ? hh.total : ''}${hh.res ? ` · ${resTxt(hh.res)}` : ''}</span></div>`).join('');
      const bh = V.behind?.[i], canBh = V.phase === 'bet' && !x.me;
      return `<div class="lb-seat${x.me ? ' me' : ''}${x.turn ? ' turn' : ''}${x.away ? ' away' : ''}">
        ${bh ? `<div class="lb-bh${V.myBehind?.s === i ? ' mine' : ''}" title="${tt('bh.h')}">⤴ ${eur(bh)}</div>` : ''}${canBh ? `<button class="lb-bhb" data-bh="${i}" aria-label="${tt('bh.h')} · ${tt('seat', { n: i + 1 })}">${tt('bh.h')}</button>` : ''}
        <div class="lb-nm"><i style="background:${AVC[(x.av || 0) % AVC.length]}">${esc((x.name || '?').slice(0, 1).toUpperCase())}</i><b>${x.me ? tt('you') : esc(x.name)}</b></div>
        ${h || ''}${x.bet ? `<div class="lb-bet">${chipHtml(topChip(x.bet), 'xs')}<em>${eur(x.bet)}</em></div>` : ''}
        ${x.result && x.result.back - x.result.staked !== 0 ? `<div class="lb-net ${x.result.back > x.result.staked ? 'up' : 'down'}">${x.result.back > x.result.staked ? '+' : ''}${eur(x.result.back - x.result.staked)}</div>` : ''}</div>`;
    }).join('');
    stage.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => act('mpBjSit', { seat: +b.dataset.sit }));
    stage.querySelectorAll('[data-bh]').forEach(b => b.onclick = () => { const s2 = +b.dataset.bh, cur = V.myBehind?.s === s2 ? V.myBehind.c : 0; sfx.coin(); act('mpBjBehind', { seat: s2, bet: Math.min(V.max, cur + Math.max(V.min, 500)), rid: uid() }); });
  }
  const topChip = c => [...BJ.chips].reverse().find(x => x <= c) || BJ.chips[0];
  function paintCtl() {
    const sec = Math.ceil(V.left / 1000), me = V.me >= 0 ? V.seats[V.me] : null;
    const mine = me ? me.hands : [];
    let info = '', ctl = '';
    if (!me) info = V.myBehind ? tt('bh.on', { n: V.myBehind.s + 1, x: eur(V.myBehind.c) }) + (V.myBehind.res ? ' · ' + resTxt(V.myBehind.res) : '') : tt('l.pickseat') + ' ' + tt('bh.tap');
    else if (V.phase === 'bet') {
      info = V.myBet ? tt('l.betset', { a: eur(V.myBet) }) + ' · ' + tt('l.wait') : tt('l.betnow', { s: sec });
      const sd = V.mySide || {};
      ctl = `<div class="tg-chips" role="group">${BJ.chips.map(c => `<button class="chipbtn" data-add="${c}" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
        <div class="lb-side" role="group" aria-label="${tt('sb.h')}"><span>${tt('sb.h')}</span>${['pair', 'p3'].map(k => `<button class="tg-btn sm ghost${sd[k] ? ' on' : ''}" data-side="${k}" ${V.myBet ? '' : 'disabled'}>${tt('sb.' + k)}: ${sd[k] ? eur(sd[k]) : tt('sb.off')}</button>`).join('')}</div>
        <div class="lb-btns"><button class="tg-btn ghost" data-clear ${V.myBet ? '' : 'disabled'}>${tt('l.clear')}</button><button class="tg-btn ghost" data-leave>${tt('l.leave')}</button></div>`;
    } else if (V.phase === 'play') {
      const t = V.seats.find(x => x && x.turn);
      if (V.options) { info = tt('l.yourturn', { s: sec }); ctl = `<div class="lb-acts">${V.options.map(o => `<button class="tg-btn ${o === 'hit' ? 'gold' : 'ghost'}" data-act="${o}">${tt('l.' + o)}</button>`).join('')}</div>`; }
      else info = t ? tt('l.turnof', { name: t.me ? tt('you') : t.name, s: sec }) : tt('l.dealerplays');
      if (!mine.length) info = tt('l.nobet');
    } else { info = tt('l.nextround', { s: sec }); if (!mine.length) info += ' · ' + tt('l.nobet'); ctl = `<div class="lb-btns"><button class="tg-btn ghost" data-leave>${tt('l.leave')}</button></div>`; }
    if (V.sideRes && (V.phase === 'play' || V.phase === 'result')) { const r = V.sideRes, w = []; if (r.pair) w.push(tt('sb.won', { k: tt('sb.pair'), x: eur(r.pair) })); if (r.p3) w.push(tt('sb.won', { k: tt('sb.p3'), x: eur(r.p3) })); if (w.length) info += ' · ' + w.join(' · '); }
    if (me && V.myBehind) info += ' · ' + tt('bh.on', { n: V.myBehind.s + 1, x: eur(V.myBehind.c) });
    q('[data-info]').textContent = info;
    if (V.phase === 'bet' && V.myBehind) ctl += `<div class="lb-btns"><button class="tg-btn ghost sm" data-bhclear>${tt('bh.clear')}</button></div>`;
    const k = ctl + V.phase + V.me + (V.options || '') + V.myBet;
    if (k === ctlSig) return; ctlSig = k;
    q('[data-ctrl]').innerHTML = ctl;
    stage.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const a = Math.min(BJ.max, (V.myBet || 0) + +b.dataset.add); sfx.coin(); act('mpBjBet', { bet: a, rid: uid() }); });
    stage.querySelector('[data-clear]')?.addEventListener('click', () => act('mpBjBet', { bet: 0, rid: uid() }));
    stage.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { const k = b.dataset.side, sd = { ...(V.mySide || {}) }; sd[k] = nextSide(sd[k] || 0, V.myBet || 0); sfx.coin(); act('mpBjBet', { bet: V.myBet, side: { pair: sd.pair || 0, p3: sd.p3 || 0 }, rid: uid() }); });
    stage.querySelector('[data-bhclear]')?.addEventListener('click', () => act('mpBjBehind', { seat: V.myBehind.s, bet: 0, rid: uid() }));
    stage.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => act('mpBjLeave', {}));
    stage.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { sfx.click(); act('mpBjAct', { act: b.dataset.act, round: V.roundId, turn: V.turnNo, rid: uid() }); });
  }
  async function act(a, args) {
    if (sending) return; sending = true;
    try { const r = await tapi(a, { table: id, ...args }); ctx.setBal(r.demo); apply(r.table); }
    catch (e) { toast(e.message, 'red'); }
    finally { sending = false; }
  }
  let lastPhase = '';
  let cardsSeen = 0, turnAlert = '';
  function apply(T) {
    RX.feed(T);
    const n = T.dealer.length + T.seats.reduce((t, x) => t + (x ? x.hands.reduce((a, h) => a + h.cards.length, 0) : 0), 0);
    if (n > cardsSeen && V && V.roundId === T.roundId) sfx.deal(); if (V && V.dealer.length === 2 && V.dealer[1] === null && T.dealer[1]) sfx.flip();
    cardsSeen = n;
    if (T.options && turnAlert !== T.roundId + ':' + T.turnNo) { turnAlert = T.roundId + ':' + T.turnNo; sfx.turn(); }
    if (T.options && Math.ceil(T.left / 1000) <= 3 && V?.left !== T.left) sfx.timer();
    if (V && T.me >= 0 && T.seats[T.me].hands.some(h => h.res === 'bust') && !V.seats[T.me].hands.some(h => h.res === 'bust')) sfx.bust();
    V = T; ctx.rev = T.rev;
    q('[data-name]').textContent = T.name;
    q('[data-n]').textContent = tt('l.seats', { n: T.seats.filter(Boolean).length, m: T.seats.length });
    q('[data-timer]').textContent = ({ bet: tt('l.bets', { s: Math.ceil(T.left / 1000) }), play: tt('l.round', { s: Math.ceil(T.left / 1000) }), result: tt('l.nextround', { s: Math.ceil(T.left / 1000) }) })[T.phase];
    if (T.phase !== lastPhase) { if (T.phase === 'result' && T.me >= 0) { const r = T.seats[T.me].result; if (r && r.back > r.staked) { T.seats[T.me].hands.some(h => h.res === 'blackjack') ? sfx.blackjack() : sfx.win(false); } else if (r && r.staked) sfx.lose(); } lastPhase = T.phase; }
    paintSeats(); paintCtl();
  }
  const RX = reactions(ctx, id);
  async function poll() {
    if (stopped || !ctx.alive) return;
    try { if (!sending) { const r = await tapi('mpState', { table: id }); ctx.setBal(r.demo); apply(r.table); } }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; return ctx.err(e); } }
    if (!stopped) pollT = setTimeout(poll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  await poll();
}
