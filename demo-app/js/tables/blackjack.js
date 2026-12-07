// Blackjack table (one seat). The server deals, keeps the shoe and the hole card, and settles; this file draws
// what it returns. Cards already on the table are never redrawn: new ones are added and slide in from the shoe,
// the hole card turns over in place, so the last frame of every animation is the card's resting place.
import { tapi, uid, cardHtml, chipHtml, eur, sfx, toast, esc, tt, reduced, onVisible } from './shell.js';
import { BJ } from './core.js';

export async function mount(ctx) {
  const { stage } = ctx;
  stage.innerHTML = `<div class="bj">
    <div class="tg-title"><h1>${tt('bj')}</h1><p><span></span>${tt('bj.sub')}<span></span></p></div>
    <div class="bj-shoe" aria-hidden="true"><span></span></div>
    <div class="bj-dealer"><div class="bj-cards" data-dealer></div><span class="bj-tot" data-dtot hidden></span></div>
    <div class="bj-arc" aria-hidden="true"><span>BLACKJACK PAYS 3 TO 2</span></div>
    <div class="bj-hands" data-hands></div>
    <div class="bj-msg" data-msg role="status" aria-live="polite"></div>
    <div class="bj-spot" data-spot aria-hidden="true"></div>
    <div class="bj-betpill"><span data-betlbl></span></div>
    <div class="bj-ctrl" data-ctrl></div>
  </div>`;
  const q = s => stage.querySelector(s);
  let S = null, round = null, busy = false, bet = Number(localStorage.getItem('vg-bj-bet')) || 1000, queue = Promise.resolve();
  const lim = () => S?.settings?.blackjack || { min: BJ.min, max: BJ.max };

  // ---------- drawing ----------
  const shoeXY = () => { const r = q('.bj-shoe').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function slideIn(el, delay = 0) {
    if (reduced()) return Promise.resolve();
    const [sx, sy] = shoeXY(), r = el.getBoundingClientRect();
    const dx = sx - (r.left + r.width / 2), dy = sy - (r.top + r.height / 2);
    el.style.opacity = '0';
    return new Promise(ok => ctx.later(() => {
      el.style.opacity = '';
      const a = el.animate([{ transform: `translate(${dx}px,${dy}px) rotate(-14deg) scale(.7)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.25,1)' });
      sfx.click(); a.onfinish = a.oncancel = () => ok();
    }, delay));
  }
  // one card slot: flips over when the face becomes known (hole card)
  const slot = c => `<div class="pcf${c ? ' up' : ''}" data-c="${c || ''}"><div class="pcfi"><div class="pcff">${c ? cardHtml(c) : ''}</div><div class="pcfb">${cardHtml(null)}</div></div></div>`;
  async function placeCards(box, cards, animate) {
    const have = [...box.children];
    // a hidden card that is now known turns over where it lies
    for (let i = 0; i < Math.min(have.length, cards.length); i++) {
      const el = have[i];
      if (!el.dataset.c && cards[i]) {
        el.dataset.c = cards[i]; el.querySelector('.pcff').innerHTML = cardHtml(cards[i]);
        if (animate && !reduced()) { await new Promise(ok => ctx.later(ok, 60)); el.classList.add('up'); sfx.click(); await new Promise(ok => ctx.later(ok, 420)); } else el.classList.add('up');
      }
    }
    for (let i = have.length; i < cards.length; i++) {
      box.insertAdjacentHTML('beforeend', slot(cards[i]));
      if (animate) await slideIn(box.lastElementChild, 40);
    }
  }
  function handsShell(r) {
    const box = q('[data-hands]');
    const want = r ? r.hands.length : 0;
    if (box.children.length !== want || (r && box.dataset.round !== r.id)) {
      // a split turns one hand into two: the two cards move to their own hands (no re-dealing)
      box.dataset.round = r?.id || '';
      box.innerHTML = r ? r.hands.map((h, i) => `<div class="bj-hand" data-h="${i}"><div class="bj-cards"></div><div class="bj-hinfo"><span class="bj-tot"></span><span class="bj-res"></span></div><div class="bj-hbet"></div></div>`).join('') : '';
      return true;
    }
    return false;
  }
  function totalTxt(h) { return h.total > 21 ? h.total : h.soft && h.total < 21 && h.cards.length > 1 ? `${h.total - 10}/${h.total}` : String(h.total); }
  async function draw(r, animate) {
    round = r;
    const fresh = handsShell(r);
    if (!r) { q('[data-dealer]').innerHTML = ''; q('[data-dtot]').hidden = true; controls(); return; }
    if (q('[data-dealer]').dataset.round !== r.id) { q('[data-dealer]').innerHTML = ''; q('[data-dealer]').dataset.round = r.id; }
    // deal order on a new round: player, dealer, player, dealer
    const dealerBox = q('[data-dealer]');
    if (animate && fresh && r.hands.length === 1 && r.hands[0].cards.length === 2 && !dealerBox.children.length) {
      const pb = q('[data-h="0"] .bj-cards');
      await placeCards(pb, [r.hands[0].cards[0]], true); await placeCards(dealerBox, [r.dealer[0]], true);
      await placeCards(pb, r.hands[0].cards, true); await placeCards(dealerBox, [r.dealer[0], null], true);
    }
    if (fresh && r.hands.length === 2) for (let i = 0; i < 2; i++) await placeCards(q(`[data-h="${i}"] .bj-cards`), [r.hands[i].cards[0]], false);   // split: the pair stays, only new cards slide in
    for (let i = 0; i < r.hands.length; i++) {
      const h = r.hands[i], el = q(`[data-h="${i}"]`);
      el.classList.toggle('act', r.status === 'play' && r.active === i && r.hands.length > 1);
      await placeCards(el.querySelector('.bj-cards'), h.cards, animate);
      el.querySelector('.bj-tot').textContent = r.status === 'done' || h.done ? String(h.total) : totalTxt(h);
      el.querySelector('.bj-hbet').innerHTML = `${chipHtml(topChip(h.bet), 'sm')}<span>${eur(h.bet)}${h.doubled ? ' ×2' : ''}</span>`;
      if (r.hands.length > 1) el.setAttribute('aria-label', tt('hand', { n: i + 1 }) + (r.active === i && r.status === 'play' ? ' · ' + tt('active') : ''));
    }
    // the dealer: hole card turns, then any extra cards, one at a time
    await placeCards(dealerBox, r.dealer, animate);
    const dt = q('[data-dtot]'); dt.hidden = false; dt.textContent = r.dealerTotal;
    if (r.status === 'done') {
      r.hands.forEach((h, i) => { const el = q(`[data-h="${i}"] .bj-res`); el.textContent = tt('r.' + h.result); el.className = 'bj-res ' + h.result; });
      const net = r.back - r.staked;
      q('[data-msg]').innerHTML = `<b class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${net > 0 ? '+' : ''}${eur(net)}</b> <small>${tt('returned')} ${eur(r.back)} · ${tt('stake')} ${eur(r.staked)}</small>`;
      if (animate) { if (net > 0) sfx.win(r.hands.some(h => h.result === 'blackjack')); else if (net < 0) sfx.lose(); }
    } else q('[data-msg]').textContent = '';
    controls();
  }
  const topChip = c => [...BJ.chips].reverse().find(x => x <= c) || BJ.chips[0];
  function betSpot() {
    const spot = q('[data-spot]'), playing = round && round.status === 'play';
    const amt = playing ? round.staked : bet;
    spot.innerHTML = amt ? chipStack(amt) : '';
    q('[data-betlbl]').textContent = `${tt('bet')} ${eur(playing ? round.bet : bet)}`;
  }
  const chipStack = amt => { const out = []; let left = amt; for (const c of [...BJ.chips].reverse()) while (left >= c && out.length < 6) { out.push(c); left -= c; } return out.map((c, i) => `<span class="tgstk" style="--i:${i}">${chipHtml(c)}</span>`).join(''); };

  function controls() {
    const box = q('[data-ctrl]'); betSpot();
    if (round && round.status === 'play') {
      const o = round.options;
      box.innerHTML = `<div class="tg-acts n${Math.min(4, o.length)}">${['hit', 'stand', 'double', 'split'].filter(a => o.includes(a)).map(a => `<button class="tg-btn" data-act="${a}">${tt(a)}</button>`).join('')}</div>`;
      box.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act));
      return;
    }
    const L = lim();
    box.innerHTML = `<div class="tg-chips" role="group" aria-label="${tt('bet')}">${BJ.chips.filter(c => c <= L.max).map(c => `<button class="chipbtn" data-chip="${c}" aria-label="+${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
      <div class="tg-acts n2"><button class="tg-btn ghost" data-clear>${tt('clear')}</button><button class="tg-btn gold" data-deal ${bet < L.min ? 'disabled' : ''}>${tt('deal')}</button></div>`;
    box.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const c = +b.dataset.chip; if (round?.status === 'done') { clearTable(); } bet = Math.min(L.max, (bet || 0) + c); sfx.coin(); controls(); });
    box.querySelector('[data-clear]').onclick = () => { bet = 0; clearTable(); controls(); };
    box.querySelector('[data-deal]').onclick = deal;
  }
  function clearTable() { if (round?.status === 'done') { round = null; handsShell(null); q('[data-dealer]').innerHTML = ''; q('[data-dtot]').hidden = true; q('[data-msg]').textContent = ''; } }

  // ---------- server ----------
  async function deal() {
    if (busy) return; const L = lim();
    if (bet < L.min || bet > L.max) return toast(`${eur(L.min)} – ${eur(L.max)}`, 'red');
    if (ctx.demo < bet) return toast(tt('noBets'), 'red');
    busy = true; localStorage.setItem('vg-bj-bet', String(bet));
    try {
      const r = await tapi('bjDeal', { bet, k: uid() });
      clearTable(); handsShell(null); q('[data-dealer]').innerHTML = '';
      ctx.setBal(r.demo);
      queue = queue.then(() => draw(r.round, true));
      await queue;
    } catch (e) { ctx.err(e); } finally { busy = false; }
  }
  async function act(a) {
    if (busy || !round) return; busy = true;
    q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true);
    try {
      const r = await tapi('bjAct', { id: round.id, act: a, seq: round.seq });
      ctx.setBal(r.demo);
      if (a === 'split') { const box = q('[data-hands]'); box.dataset.round = ''; }
      queue = queue.then(() => draw(r.round, true)); await queue;
    } catch (e) { ctx.err(e); await refresh(false); } finally { busy = false; controls(); }
  }
  async function refresh(note) {
    S = await tapi('state');
    ctx.rules = { min: lim().min, max: lim().max };
    ctx.setBal(S.demo);
    if (!S.settings.blackjack.on) { stage.querySelector('.bj').insertAdjacentHTML('afterbegin', `<div class="tg-closed">${tt('closed')}</div>`); }
    if (round && S.bj && S.bj.id === round.id && S.bj.seq === round.seq && S.bj.status === round.status) return;   // nothing new
    if (S.bj && (S.bj.status === 'play' || S.bj.status === 'done')) {
      // reopening: the same hand, stake and decision as before (no deal animation)
      q('[data-hands]').innerHTML = ''; q('[data-dealer]').innerHTML = '';
      await draw(S.bj, false);
      if (S.bj.status === 'play' && note) toast(tt('resumed'));
    } else draw(null, false);
  }
  ctx.onRefill = () => refresh(false);
  await refresh(true);
  onVisible(ctx, () => { if (!busy) refresh(false).catch(() => {}); });
}
