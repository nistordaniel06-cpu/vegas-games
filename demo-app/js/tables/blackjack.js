// Blackjack table (one seat), phone first: the felt takes the space left above one fixed action zone.
// The action zone has the same size in every phase: placing the bet (stake, chips, Clear, Deal), playing the hand
// (Hit, Stand, Double, Split in fixed places) and the result (a compact band + the same chips and Deal button).
// The server deals, keeps the shoe and the hole card, and settles; this file draws what it returns. Cards already
// on the table are never redrawn: new ones slide in from the shoe and stop in their place, the hole card turns over
// in place, so the last frame of every animation is the card's resting place.
import { tapi, uid, cardHtml, chipHtml, chipImg, eur, sfx, toast, tt, reduced, onVisible, esc } from './shell.js';
import { feltTexts } from './bj-felt.js';
import { me } from '../store.js';
import { BJ, bjValue } from './core.js';
import { bjHint } from './core2.js';

export async function mount(ctx) {
  const { stage } = ctx;
  // r36.77: the same studio table as the live Blackjack tables: the half-oval felt with the rule texts, the shoe,
  // the dealer's row on the felt, your seat on the rim and your hand below; the action zone is unchanged
  const nm = me()?.anon || me()?.display || me()?.username || '?';
  stage.innerHTML = `<div class="bj lb lb2 bjs">
    <div class="lb-area">
      <div class="bj-shoe" aria-hidden="true"></div>
      <div class="lb-table">
        <div class="lb-felt" aria-hidden="true"><svg class="lb-feltsvg"></svg></div>
        <div class="lb-dealer bj-dealer" aria-label="${tt('dealer')}"><small>${tt('dealer')}</small><div class="bj-cards" data-dealer></div><b class="lb-dt" data-dtot hidden></b></div>
        <div class="lb-arc"><div class="lb-st me" style="left:50%;top:88%"><button disabled aria-label="${tt('you')}"><i style="background:#8a0f14">${esc(nm.slice(0, 1).toUpperCase())}</i></button><small>${tt('you')}</small><em data-sbet hidden></em></div></div>
      </div>
      <div class="lb-mine bj-player"><p class="lb-help" data-help>${tt('bj.help')}</p><small class="lb-who" data-who hidden>${tt('lb.yours')}</small><div class="bj-hands" data-hands></div></div>
    </div>
    <div class="bj-ctrl"><div class="bj-info" data-info role="status" aria-live="polite"></div><div class="bj-main" data-ctrl></div></div>
  </div>`;
  const FELT = feltTexts(ctx, stage, [tt('lb.felt1'), tt('lb.felt2'), tt('lb.felt3')]);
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
      const a = el.animate([{ transform: `translate(${dx}px,${dy}px) rotate(-14deg) scale(.7)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.22,.8,.3,1)' });
      sfx.tb('deal'); let o2 = false; const fin = () => { if (!o2) { o2 = true; ok(); } }; a.onfinish = a.oncancel = fin; ctx.later(fin, 340);   // r36.77: the next card leaves the shoe 340 ms later, as at the live table
    }, delay));
  }
  // one card slot (stable key: its position in the hand); it turns over when its face becomes known
  const slot = c => `<div class="pcf${c ? ' up' : ''}" data-c="${c || ''}"><div class="pcfi"><div class="pcff">${c ? cardHtml(c) : ''}</div><div class="pcfb">${cardHtml(null)}</div></div></div>`;
  async function placeCards(box, cards, animate) {
    const have = [...box.children];
    for (let i = 0; i < Math.min(have.length, cards.length); i++) {
      const el = have[i];
      if (!el.dataset.c && cards[i]) {
        el.dataset.c = cards[i]; el.querySelector('.pcff').innerHTML = cardHtml(cards[i]);
        if (animate && !reduced()) { await new Promise(ok => ctx.later(ok, 60)); el.classList.add('up'); sfx.tb('flip'); await new Promise(ok => ctx.later(ok, 420)); } else el.classList.add('up');
      }
    }
    for (let i = have.length; i < cards.length; i++) {
      box.insertAdjacentHTML('beforeend', slot(cards[i]));
      box.classList.toggle('many', box.children.length > (box.closest('.two') ? 2 : 3));
      if (animate) await slideIn(box.lastElementChild, 40);
    }
    box.classList.toggle('many', box.children.length > (box.closest('.two') ? 2 : 3));
  }
  function handsShell(r) {
    const box = q('[data-hands]'), want = r ? r.hands.length : 0;
    if (box.children.length !== want || (r && box.dataset.round !== r.id)) {
      box.dataset.round = r?.id || '';
      box.classList.toggle('two', want > 1);
      box.innerHTML = r ? r.hands.map((h, i) => `<div class="bj-hand" data-h="${i}"><span class="lbl">${want > 1 ? tt('hand', { n: i + 1 }) : ''}</span><div class="bj-cards"></div><div class="bj-hinfo"><span class="bj-tot"></span><span class="bj-res"></span><span class="bj-hbet"></span></div></div>`).join('') : '';
      return true;
    }
    return false;
  }
  const totalTxt = h => h.total > 21 ? h.total : h.soft && h.total < 21 && h.cards.length > 1 ? `${h.total - 10}/${h.total}` : String(h.total);
  async function draw(r, animate) {
    round = r;
    const fresh = handsShell(r);
    const dealerBox = q('[data-dealer]');
    if (!r) { dealerBox.innerHTML = ''; q('[data-dtot]').hidden = true; controls(); return; }
    if (dealerBox.dataset.round !== r.id) { dealerBox.innerHTML = ''; dealerBox.dataset.round = r.id; }
    controls();
    // deal order on a new round: player, dealer, player, dealer (face down)
    if (animate && fresh && r.hands.length === 1 && r.hands[0].cards.length === 2 && !dealerBox.children.length) {
      const pb = q('[data-h="0"] .bj-cards');
      await placeCards(pb, [r.hands[0].cards[0]], true); await placeCards(dealerBox, [r.dealer[0]], true);
      await placeCards(pb, r.hands[0].cards, true); await placeCards(dealerBox, [r.dealer[0], null], true);
    }
    // a split: each card of the pair moves to its own hand (no re-dealing); only the new cards slide in
    if (fresh && r.hands.length === 2) {
      for (let i = 0; i < 2; i++) await placeCards(q(`[data-h="${i}"] .bj-cards`), [r.hands[i].cards[0]], false);
      if (animate && !reduced()) q('[data-hands]').querySelectorAll('.bj-hand').forEach((el, i) => el.animate([{ transform: `translateX(${i ? -40 : 40}%)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.25,1)' }));
    }
    for (let i = 0; i < r.hands.length; i++) {
      const h = r.hands[i], el = q(`[data-h="${i}"]`);
      el.classList.toggle('act', r.status === 'play' && r.active === i && r.hands.length > 1);
      await placeCards(el.querySelector('.bj-cards'), h.cards, animate);
      setHandInfo(el, h, r);
    }
    await placeCards(dealerBox, r.dealer, animate);
    const dt = q('[data-dtot]'); dt.hidden = false; dt.textContent = r.dealerTotal;
    r.hands.forEach((h, i) => setHandInfo(q(`[data-h="${i}"]`), h, r));
    if (r.status === 'done' && animate) { const d = r.dealer?.cards || r.dealer || [], v = Array.isArray(d) && d.length > 1 && d.every(Boolean) ? bjValue(d).total : 0; if (v) ctx.say?.(r.hands.some(h => h.result === 'blackjack') ? 'Blackjack!' : v > 21 ? tt('dv.bust') : tt('dv.has', { n: v }), r.back > r.staked ? 'happy' : 'sorry'); }   // r37.20
    if (r.status === 'done' && animate) { const net = r.back - r.staked; if (net > 0) { r.hands.some(h => h.result === 'blackjack') ? sfx.blackjack() : sfx.tb('win', { x: r.back / r.staked }); } else if (net < 0) { r.hands.every(h => h.result === 'bust') ? sfx.bust() : sfx.tb('lose'); } }   // r36.68: the same Blackjack and bust sounds as the live table
    controls();
  }
  function setHandInfo(el, h, r) {
    el.querySelector('.bj-tot').textContent = r.status === 'done' || h.done ? String(h.total) : totalTxt(h);
    el.querySelector('.bj-hbet').innerHTML = (r.hands.length > 1 || h.doubled) && r.status !== 'done' ? `${chipImg(h.bet)}` : '';   // the result label carries the amount once settled
    const res = el.querySelector('.bj-res');
    if (r.status === 'done' && h.result) { res.textContent = tt('r.' + h.result) + (r.hands.length > 1 ? ' · ' + eur(h.back) : ''); res.className = 'bj-res ' + h.result; } else { res.textContent = ''; res.className = 'bj-res'; }
  }

  // ---------- the action zone (same size in every phase) ----------
  function controls() {
    const info = q('[data-info]'), box = q('[data-ctrl]'), playing = round && round.status === 'play';
    // r36.77: your stake shows under your seat on the felt; "Your hand" over the cards while a hand is on the table
    const sb = q('[data-sbet]'), stake = round ? round.staked : bet; sb.hidden = !stake; sb.textContent = stake ? eur(stake) : '';
    q('[data-who]').hidden = !round; q('[data-help]').hidden = !!round; FELT.watch();
    if (playing) {
      const o = round.options, two = round.hands.length > 1;
      info.innerHTML = `${chipImg(round.staked)}<span>${tt('bet')} <b>${eur(round.staked)}</b>${two ? ` · ${tt('hand', { n: round.active + 1 })} / 2` : ''}</span>`;
      // r36.60: each button says what it does, and the basic-strategy tip is highlighted (the player decides)
      const hh = round.hands[round.active] || round.hands[0], hint = bjHint(hh?.cards, round.dealer?.[0], o);
      const sig = 'p' + o.join() + hint + round.active + (hh?.cards || []).length;
      if (round.ins === 'offer') {
        // r36.69: the dealer shows an Ace: insurance is asked before anything else (half the bet, pays 2:1 on a dealer Blackjack)
        info.innerHTML = `<span>${tt('ins.ask1')}</span>`;
        if (box.dataset.sig !== sig + busy) {
          box.dataset.sig = sig + busy;
          box.innerHTML = `<div class="bj-acts n2 lb-insb"><button class="tg-btn gold lb-a" data-act="insure" ${busy ? 'disabled' : ''}><b>${tt('ins.yes', { x: eur(round.insCost) })}</b><small>${tt('ins.yes2', { x: eur(round.insCost * 3) })}</small></button><button class="tg-btn ghost lb-a" data-act="noinsure" ${busy ? 'disabled' : ''}><b>${tt('ins.no')}</b><small>${tt('ins.no2')}</small></button></div>`;
          box.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act));
        }
        return;
      }
      if (box.dataset.sig !== sig) {
        box.dataset.sig = sig;
        box.innerHTML = `${hint ? `<p class="lb-tip bj-tip">${tt('lbtip', { m: tt(hint) })}</p>` : ''}<div class="bj-acts">${['hit', 'stand', 'double', 'split', ...(o.includes('surrender') ? ['surrender'] : [])].map(a => `<button class="tg-btn${o.includes(a) ? '' : ' off'}${a === hint ? ' gold' : ' ghost'} lb-a${a === 'surrender' ? ' lb-surr' : ''}" data-act="${a}" ${o.includes(a) ? (busy ? 'disabled' : '') : 'disabled aria-hidden="true" tabindex="-1"'}><b>${tt(a)}</b><small>${tt('h.' + a)}</small></button>`).join('')}</div>`;
        box.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act));
      } else box.querySelectorAll('[data-act]').forEach(b => { if (o.includes(b.dataset.act)) b.disabled = busy; });
      return;
    }
    if (round && round.status === 'done') {
      const net = round.back - round.staked;
      info.innerHTML = `<div class="bj-band"><b class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${net > 0 ? '+' : ''}${eur(net)}</b><small>${tt('returned')} <b style="font-size:14px">${eur(round.back)}</b><br>${tt('stake')} ${eur(round.staked)}${round.insBet ? '<br>' + (round.insBack ? tt('ins.paid', { x: eur(round.insBack) }) : tt('ins.lost', { x: eur(round.insBet) })) : ''}</small></div>`;
    } else info.innerHTML = `${chipImg(bet || 0)}<span>${tt('bet')} <b>${eur(bet || 0)}</b></span>`;
    const L = lim(), sig = 'b' + bet + '|' + (round?.status || '') + '|' + L.min + L.max + '|' + busy;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = `<div class="tg-chips" role="group" aria-label="${tt('bet')}">${BJ.chips.filter(c => c <= L.max).map(c => `<button class="chipbtn" data-chip="${c}" aria-label="+${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
      <div class="tg-acts n2"><button class="tg-btn lb-clear" data-clear ${bet ? '' : 'disabled'}>${tt('lb.clearbet')}</button><button class="tg-btn gold two" data-deal ${bet < L.min || busy ? 'disabled' : ''}><span>${round?.status === 'done' && bet ? tt('rebet') : tt('deal')}</span><small>${eur(bet || 0)}</small></button></div>`;
    box.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const c = +b.dataset.chip; clearTable(); bet = Math.min(L.max, (bet || 0) + c); sfx.tb('chip'); controls(); });
    box.querySelector('[data-clear]').onclick = () => { bet = 0; clearTable(); controls(); };
    box.querySelector('[data-deal]').onclick = deal;
  }
  function clearTable() { if (round?.status === 'done') { round = null; handsShell(null); q('[data-dealer]').innerHTML = ''; q('[data-dtot]').hidden = true; } }

  // ---------- server ----------
  async function deal() {
    if (busy) return; const L = lim();
    if (bet < L.min || bet > L.max) return toast(`${eur(L.min)} – ${eur(L.max)}`, 'red');
    if (ctx.demo < bet) return toast(tt('noBets'), 'red');
    busy = true; localStorage.setItem('vg-bj-bet', String(bet)); controls();
    try {
      const r = await tapi('bjDeal', { bet, k: uid() });
      round = null; handsShell(null); q('[data-dealer]').innerHTML = '';
      ctx.setBal(r.demo);
      queue = queue.then(() => draw(r.round, true));
      await queue;
    } catch (e) { ctx.err(e); } finally { busy = false; q('[data-ctrl]').dataset.sig = ''; controls(); }
  }
  async function act(a) {
    if (busy || !round) return; busy = true;
    q('[data-ctrl]').querySelectorAll('button').forEach(b => b.disabled = true);
    try {
      const r = await tapi('bjAct', { id: round.id, act: a, seq: round.seq });
      ctx.setBal(r.demo);
      if (a === 'split') q('[data-hands]').dataset.round = '';
      queue = queue.then(() => draw(r.round, true)); await queue;
    } catch (e) { ctx.err(e); await refresh(false); } finally { busy = false; q('[data-ctrl]').dataset.sig = ''; controls(); }
  }
  async function refresh(note) {
    S = await tapi('state');
    ctx.rules = { min: lim().min, max: lim().max };
    ctx.setBal(S.demo);
    if (!S.settings.blackjack.on && !stage.querySelector('.tg-closed')) stage.querySelector('.bj').insertAdjacentHTML('afterbegin', `<div class="tg-closed">${tt('closed')}</div>`);
    if (round && S.bj && S.bj.id === round.id && S.bj.seq === round.seq && S.bj.status === round.status) return;   // nothing new
    if (S.bj && (S.bj.status === 'play' || S.bj.status === 'done')) {
      // reopening: the same hand, stake and decision as before, drawn at rest (no deal animation)
      q('[data-hands]').innerHTML = ''; q('[data-dealer]').innerHTML = '';
      await draw(S.bj, false);
      if (S.bj.status === 'play' && note) toast(tt('resumed'));
    } else draw(null, false);
  }
  await refresh(true);
  onVisible(ctx, () => { if (!busy) refresh(false).catch(() => {}); });
}
