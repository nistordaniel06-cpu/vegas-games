// Live blackjack: up to 7 players at one table against the same dealer. The server owns the shoe, the dealer, every
// turn timer and the payouts; this file draws the table it returns (about once a second) and sends my decisions.
// A decision names the round and the turn it answers, so a double tap or a retry is applied once.
import { chipImg, tapi, uid, cardHtml, chipHtml, eur, sfx, toast, esc, tt, reduced } from './shell.js';
import { BJ } from './core.js';
import { bjHint } from './core2.js';
import { reactions } from './live-react.js';
import { netWatch } from './live-net.js';
import { go } from '../ui.js';
import { rulesHtml, rulesLive } from './tt.js';
const SIDE_STEPS = [0, 100, 500, 1000, 2500];

const AVC = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
export async function mount(ctx) {
  const { stage } = ctx;
  const id = String(ctx.q?.get?.('live') || '').replace(/[^a-z0-9]/gi, '');
  // r36.60: one screen on the Canva felt: the steps (1 Sit · 2 Bet · 3 Play · 4 Result), the dealer, the seven seats on an
  // arc (tap + to sit, tap a player to Bet Behind), your hand in big cards with its total, and big Hit / Stand /
  // Double / Split buttons that say what they do, with the basic-strategy tip.
  stage.innerHTML = `<div class="lb lb2">
    <div class="lv-bar"><b data-name></b><span data-timer role="timer"></span><span class="lv-n" data-n></span><a class="lb-solo" href="#/table/blackjack?solo">${tt('lb.solo')}</a></div>
    <div class="lb-area">
      <ol class="ch-steps lb-steps" data-steps hidden></ol>
      <div class="bj-shoe" aria-hidden="true"></div>
      <div class="lb-table">
        <div class="lb-felt" aria-hidden="true"><svg class="lb-feltsvg" data-feltsvg></svg></div>
        <div class="lb-dealer"><small>${tt('l.dealer')}</small><div class="lb-cards" data-dealer></div><b class="lb-dt" data-dtot></b></div>
        <div class="lb-arc" data-seats></div>
      </div>
      <div class="lb-mine" data-mine></div>
    </div>
    <div class="lb-ctrl"><div class="lb-info" data-info role="status" aria-live="polite"></div><p class="lb-tip" data-tip hidden></p><div class="lb-main" data-ctrl></div></div>
  </div>`;
  const q = s => stage.querySelector(s);
  let V = null, stopped = false, pollT = 0, sending = false, bet = Number(localStorage.getItem('vg-lbj-bet')) || 1000, sig = '', ctlSig = '';
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  ctx.rules = { min: BJ.min, max: BJ.max };
  ctx.rulesHtml = () => rulesHtml('blackjack', ctx.rules) + rulesLive('blackjack');
  const nextSide = (cur, main) => { const i = SIDE_STEPS.indexOf(cur); const n = SIDE_STEPS[(i + 1) % SIDE_STEPS.length]; return n > main ? 0 : n; };
  const cards = (cs, cls = '') => cs.map(c => cardHtml(c, { cls })).join('');
  const SU = { s: '♠', h: '♥', d: '♦', c: '♣' };
  const mini = (c, k) => `<b class="lb-mcc${c[1] === 'h' || c[1] === 'd' ? ' red' : ''}" data-ck="${k}">${c[0] === 'T' ? '10' : c[0]}<i>${SU[c[1]] || ''}</i></b>`;
  const resTxt = r => ({ bust: tt('l.bust'), blackjack: tt('l.bjk'), win: tt('l.win'), lose: tt('l.lose'), push: tt('l.push'), surrender: tt('l.surr') }[r] || '');

  function paintSeats() {
    const s = JSON.stringify([V.phase, V.roundId, V.seats, V.dealer, V.behind, V.myBehind, V.me]);
    if (s === sig) return; sig = s;
    q('[data-dealer]').innerHTML = V.dealer.length ? cards(V.dealer, 'md') : `<div class="pc md ghost"></div><div class="pc md ghost"></div>`;
    q('[data-dealer]').querySelectorAll('.pc:not(.ghost)').forEach((e, i) => { e.dataset.ck = V.dealer[i] ? 'd' + i : 'd' + i + 'b'; });
    q('[data-dtot]').textContent = V.dealer.length ? V.dealerTotal : '';
    q('[data-dtot]').hidden = !V.dealer.length;
    const step = V.me < 0 ? 1 : V.phase === 'bet' ? 2 : V.phase === 'play' ? 3 : 4;
    q('[data-steps]').innerHTML = ['lb.s1', 'lb.s2', 'lb.s3', 'lb.s4'].map((k, i) => `<li class="${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}"><i>${i + 1}</i>${tt(k)}</li>`).join('');
    const n = V.seats.length;
    // seats on an arc under the dealer: seat 1 (the dealer's left) on the right, as at a real table
    q('[data-seats]').innerHTML = V.seats.map((x, i) => {
      // r36.66: up to 9 small seats on two staggered rows along a smile-shaped arc (seat 1 on the right, as at a real table),
      // so neighbours never cover each other's name; your own hand is the big one below
      // r36.72: the seats sit on the rim of the half-oval table, seat 1 on the right (as at a real table, like the photo)
      const th = Math.PI * (0.13 + 0.74 * i / (n - 1)), pos = `left:${(50 + 45 * Math.cos(th)).toFixed(1)}%;top:${(88 * Math.sin(th)).toFixed(1)}%`;
      if (!x) return `<div class="lb-st empty" style="${pos}"><button data-sit="${i}" ${V.me >= 0 ? 'disabled' : ''} aria-label="${tt('l.sit')} ${i + 1}"><b>+</b><small>${V.me >= 0 ? i + 1 : tt('l.sit')}</small></button></div>`;
      const h = x.hands[0], tot = x.hands.filter(y => y.cards.length).map(y => y.total).join(' / '), res = x.hands.map(y => y.res).filter(Boolean)[0];
      const bh = V.behind?.[i], canBh = V.phase === 'bet' && !x.me && V.me < 0;
      const net = x.result ? x.result.back - x.result.staked : 0;
      return `<div class="lb-st${x.me ? ' me' : ''}${x.turn ? ' turn' : ''}${x.away ? ' away' : ''}" data-s="${i}" style="${pos}">
        <button ${canBh ? `data-bh="${i}"` : 'disabled'} aria-label="${x.me ? tt('you') : esc(x.name)}${canBh ? ' · ' + tt('bh.h') : ''}"><i style="background:${AVC[(x.av || 0) % AVC.length]}">${esc((x.name || '?').slice(0, 1).toUpperCase())}</i></button>
        ${tot ? `<span class="lb-mc${res ? ' r-' + res : ''}" aria-label="${esc(tot)}">${x.hands.map((y, k) => y.cards.map((c, j) => mini(c, `s${i}h${k}c${j}`)).join('')).join('<i class="lb-mcs"></i>')}<em>${tot}</em></span>` : ''}
        <small>${x.me ? tt('you') : esc(x.name)}</small>${x.bet ? `<em>${eur(x.bet)}</em>` : ''}${bh ? `<span class="lb-bh${V.myBehind?.s === i ? ' mine' : ''}">⤴ ${eur(bh)}</span>` : ''}
        ${net ? `<span class="lb-net ${net > 0 ? 'up' : 'down'}">${net > 0 ? '+' : ''}${eur(net)}</span>` : ''}</div>`;
    }).join('');
    // the big hand: yours, or the player whose turn it is, or a hint how to start
    const me = V.me >= 0 ? V.seats[V.me] : null, who = me && me.hands.some(y => y.cards.length) ? me : V.seats.find(x => x && x.turn) || (V.myBehind ? V.seats[V.myBehind.s] : null);
    const mine = q('[data-mine]');
    if (who && who.hands.some(y => y.cards.length)) {
      const act = who.hands.findIndex(y => !y.done && !y.res);
      mine.innerHTML = `<small class="lb-who">${who.me ? tt('lb.yours') : esc(who.name)}${who.hands.length > 1 ? ' · ' + tt('lb.split') : ''}</small><div class="lb-hands">${who.hands.map((y, k) => `<div class="lb-hh${who.hands.length > 1 && k === act && V.phase === 'play' ? ' cur' : ''}"><div class="lb-cards">${cards(y.cards, 'md')}</div>
        <div class="lb-tr"><b class="lb-tt${y.res ? ' r-' + y.res : ''}">${y.total}${y.soft && y.total < 21 && !y.res ? ` <small>${tt('lb.soft')}</small>` : ''}${y.doubled ? ' · ×2' : ''}</b>${y.res ? `<span class="lb-res r-${y.res}">${resTxt(y.res)}</span>` : ''}</div></div>`).join('')}</div>`;
      const ws = V.seats.indexOf(who);
      mine.querySelectorAll('.lb-hh').forEach((hh, k) => hh.querySelectorAll('.pc').forEach((e, j) => { e.dataset.ck = `s${ws}h${k}c${j}`; }));
    } else mine.innerHTML = `<p class="lb-help">${tt(V.me < 0 ? (V.seats.every(Boolean) ? 'lb.help0' : 'lb.help1') : V.phase === 'bet' ? 'lb.help2' : 'lb.help3')}</p>`;
    FX.after();   // r36.75: new cards fly in from the shoe
    CH?.bubbles();
    stage.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => act('mpBjSit', { seat: +b.dataset.sit }));
    stage.querySelectorAll('[data-bh]').forEach(b => b.onclick = () => { const s2 = +b.dataset.bh, cur = V.myBehind?.s === s2 ? V.myBehind.c : 0; sfx.coin(); act('mpBjBehind', { seat: s2, bet: Math.min(V.max, cur + Math.max(V.min, 500)), rid: uid() }); });
  }
  const topChip = c => [...BJ.chips].reverse().find(x => x <= c) || BJ.chips[0];
  // ---------- r36.75 table chat: quick phrases and short messages; a new message also shows over its player's seat ----------
  const CH = (() => {
    const PH = ['Good luck!', 'Nice hand!', 'GG', 'Wow!', 'Thanks!', 'Unlucky…', "Let's go!", 'Hi all!'];
    const box = document.createElement('div'); box.className = 'lb-chat';
    box.innerHTML = `<button type="button" class="lb-chatb" data-chato aria-label="${tt('ch.open')}" aria-expanded="false">💬<span class="lb-chn" data-chn hidden></span></button>
      <section class="lb-chatp" data-chatp hidden role="dialog" aria-label="${tt('ch.title')}"><header><b>${tt('ch.title')}</b><button type="button" data-chatx aria-label="${tt('ch.close')}">✕</button></header>
        <ol class="lb-chatl" data-chatl aria-live="polite"></ol>
        <div class="lb-chatq">${PH.map((t, i) => `<button type="button" data-p="${i}">${esc(t)}</button>`).join('')}</div>
        <form class="lb-chatf" data-chatf><input data-chati maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="${tt('ch.ph')}" aria-label="${tt('ch.ph')}"><button class="tg-btn gold sm">${tt('ch.send')}</button></form></section>`;
    stage.querySelector('.lb2').append(box);
    const panel = box.querySelector('[data-chatp]'), list = box.querySelector('[data-chatl]'), badge = box.querySelector('[data-chn]'), ob = box.querySelector('[data-chato]');
    let open = false, seenId = null, unread = 0, sig2 = null, busy2 = false;
    const setOpen = v => { open = v; panel.hidden = !v; ob.setAttribute('aria-expanded', v); if (v) { unread = 0; badge.hidden = true; list.scrollTop = list.scrollHeight; } };
    ob.onclick = () => setOpen(!open); box.querySelector('[data-chatx]').onclick = () => setOpen(false);
    const send = async b => {
      if (busy2) return; busy2 = true;
      try { const r = await tapi('mpChat', { table: id, ...b }); ctx.setBal(r.demo); apply(r.table); box.querySelector('[data-chati]').value = ''; }
      catch (e) { toast(e.message, 'red'); } finally { busy2 = false; }
    };
    box.querySelector('.lb-chatq').onclick = e => { const b = e.target.closest('[data-p]'); if (b) send({ p: +b.dataset.p }); };
    box.querySelector('[data-chatf]').onsubmit = e => { e.preventDefault(); const t = box.querySelector('[data-chati]').value.trim(); if (t) send({ text: t }); };
    return {
      feed(T) {
        const msgs = T.chat || [], k = msgs.map(m => m.id + (m.del ? 'x' : '')).join();
        if (k === sig2) return; sig2 = k;
        list.innerHTML = msgs.length ? msgs.map(m => `<li class="${m.me ? 'me' : ''}${m.del ? ' del' : ''}"><b>${m.me ? tt('you') : esc(m.name)}</b> ${m.del ? `<i>${tt('ch.del')}</i>` : esc(m.t)}</li>`).join('') : `<li class="lb-chat0">${tt('ch.empty')}</li>`;
        if (seenId === null) seenId = msgs.length ? msgs[msgs.length - 1].id : '';
        else { const i = msgs.findIndex(m => m.id === seenId), fresh = msgs.slice(i + 1).filter(m => !m.me && !m.del); if (msgs.length) seenId = msgs[msgs.length - 1].id; if (!open && fresh.length) { unread += fresh.length; badge.textContent = unread > 9 ? '9+' : unread; badge.hidden = false; } }
        if (open) list.scrollTop = list.scrollHeight;
        this.bubbles();
      },
      // the newest message of each player, for 5 seconds, over the seat (messages there when the table opened are not shown)
      bubbles() {
        const now2 = Date.now(), first = !this.t; this.t = this.t || {}; const last = {};
        for (const m of V?.chat || []) { if (!(m.id in this.t)) this.t[m.id] = first ? 0 : now2; if (!m.del && m.s >= 0 && this.t[m.id] && now2 - this.t[m.id] < 5000) last[m.s] = m; }
        stage.querySelectorAll('.lb-say').forEach(e => e.remove());
        for (const [si, m] of Object.entries(last)) {
          const seat = stage.querySelector(`.lb-st[data-s="${si}"]`); if (!seat) continue;
          const sb = document.createElement('span'); sb.className = 'lb-say'; sb.textContent = m.t; seat.append(sb);
          setTimeout(() => sb.remove(), 5000 - (now2 - this.t[m.id]));
        }
      }
    };
  })();
  // ---------- r36.75 dealing: every new card leaves the shoe (top left), slides to its place and turns face up ----------
  const FX = (() => {
    const done = new Set(), queued = new Map(); let round = '', lastAt = 0, first = true;
    const order = k => { const m = k.match(/^s(\d+)h(\d+)c(\d+)$/), d = k.match(/^d(\d+)/); return m ? +m[3] * 100 + +m[1] + +m[2] * 10 : d ? +d[1] * 100 + 99 : 9999; };
    const els = k => [...stage.querySelectorAll(`[data-ck="${k}"]`)];
    function land(k) {
      queued.delete(k); done.add(k);
      for (const e of els(k)) { e.classList.remove('lb-wait'); if (!reduced()) e.animate([{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }], { duration: 220, easing: 'ease-out' }); }
    }
    function fly(k) {
      const shoe = q('.bj-shoe'), list = els(k), t = list.find(e => e.classList.contains('pc')) || list[0];
      if (!shoe || !t || reduced() || document.hidden) return land(k);
      const a = shoe.getBoundingClientRect(), b = t.getBoundingClientRect(), f = document.createElement('div');
      f.className = 'lb-fly'; f.innerHTML = cardHtml(null, { cls: 'md' }); stage.append(f);
      const w = b.width || 40, sx = a.left + a.width / 2 - w / 2, sy = a.top + a.height / 2 - w * .7;
      Object.assign(f.style, { width: w + 'px', left: sx + 'px', top: sy + 'px' });
      sfx.deal();
      f.animate([{ transform: 'translate(0,0) rotate(-14deg) scale(.7)', opacity: .9 }, { transform: `translate(${b.left - sx}px,${b.top - sy}px) rotate(0) scale(1)`, opacity: 1 }],
        { duration: 560, easing: 'cubic-bezier(.22,.8,.3,1)' }).onfinish = () => { f.remove(); land(k); };
    }
    return {
      after() {
        if (V.roundId !== round) { round = V.roundId; done.clear(); queued.clear(); }
        const keys = [...new Set([...stage.querySelectorAll('[data-ck]')].map(e => e.dataset.ck))];
        if (first) { first = false; keys.forEach(k => done.add(k)); return; }        // opened mid-round: no replay
        const fresh = keys.filter(k => !done.has(k) && !queued.has(k));
        for (const k of fresh) {
          const back = k.match(/^d(\d+)$/) && done.has(k + 'b');
          if (back) { done.add(k); land(k); sfx.flip(); continue; }                   // the dealer's hidden card turns over where it lies
        }
        const go2 = fresh.filter(k => !done.has(k)).sort((x, y) => order(x) - order(y));
        let t = Math.max(performance.now(), lastAt);
        for (const k of go2) { queued.set(k, t); const at = t; setTimeout(() => { if (queued.get(k) === at) fly(k); }, at - performance.now()); t += 340; }
        lastAt = t;
        for (const k of queued.keys()) els(k).forEach(e => e.classList.add('lb-wait'));   // not landed yet: hidden in its place
      }
    };
  })();
  function paintCtl() {
    const sec = Math.ceil(V.left / 1000), me = V.me >= 0 ? V.seats[V.me] : null;
    const mine = me ? me.hands : [];
    let info = '', ctl = '', tip = '', band = '';
    if (!me && !V.myBehind && V.seats.every(Boolean)) { info = tt('lb.fullt'); if (other.t) ctl = `<div class="lb-btns" style="grid-template-columns:1fr"><button class="tg-btn primary" data-move="${esc(other.t.id)}">${tt('lb.goto', { n: esc(other.t.name) })}</button></div>`; }
    else if (!me) info = V.myBehind ? tt('bh.on', { n: V.myBehind.s + 1, x: eur(V.myBehind.c) }) + (V.myBehind.res ? ' · ' + resTxt(V.myBehind.res) : '') : tt('lb.pick');
    else if (V.phase === 'bet') {
// r36.69: three spots (Main bet, Pair, Poker 3). Tap a spot, then the chips add to it, so a side bet takes any
      // amount (whole euros, at most the main bet). "Clear" empties the chosen spot; on the main bet it takes everything back.
      const sd = V.mySide || {}; if (!V.myBet) target = 'main';
      info = V.myBet ? (target === 'main' ? tt('l.wait') : tt('sb.add', { k: tt('sb.' + target), x: eur(V.myBet) })) + ` (${sec}s)` : tt('lb.betnow', { s: sec });
      const spot = (k, lab, v, off) => `<button class="lb-spot${target === k ? ' on' : ''}${v ? ' has' : ''}" data-spot="${k}" ${off ? 'disabled' : ''} aria-pressed="${target === k}"><small>${lab}</small><b>${eur(v || 0)}</b></button>`;
      ctl = `<div class="lb-spots" role="group" aria-label="${tt('bet')}">${spot('main', tt('sb.main'), V.myBet, false)}${spot('pair', tt('sb.pair'), sd.pair, !V.myBet)}${spot('p3', tt('sb.p3'), sd.p3, !V.myBet)}</div>
        <div class="lb-chiprow"><button class="lb-round" data-undo ${undoRound === V.roundId && undo.length ? '' : 'disabled'} aria-label="${tt('lb.undo')}"><i aria-hidden="true">↶</i><small>${tt('lb.undo')}</small></button>
          <div class="tg-chips" role="group">${BJ.chips.map(c => `<button class="chipbtn" data-add="${c}" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
          <button class="lb-round" data-x2 ${V.myBet ? '' : 'disabled'} aria-label="${tt('lb.x2')}"><i aria-hidden="true">2x</i><small>${tt('lb.x2')}</small></button></div>
        <div class="lb-btns">${!V.myBet && last ? `<button class="tg-btn gold lb-rep" data-repeat>${tt('lb.repeat', { x: lastTxt() })}</button>`   // r36.76: Repeat sits where Clear is while nothing is bet, one row less
          : `<button class="tg-btn lb-clear" data-clear ${(target === 'main' ? V.myBet : sd[target]) ? '' : 'disabled'}>${target === 'main' ? tt('lb.clearbet') : tt('lb.clearside', { k: tt('sb.' + target) })}</button>`}<button class="tg-btn ghost" data-leave>${tt('l.leave')}</button></div>`;
    } else if (V.phase === 'ins') {
      // r36.69: the dealer shows an Ace. Insurance costs half the bet and pays 2:1 if the dealer has Blackjack.
      const I = V.ins;
      if (I?.ask) {
        info = tt('ins.ask', { s: sec });
        ctl = `<div class="lb-acts lb-insb"><button class="tg-btn gold lb-a" data-ins="1"><b>${tt('ins.yes', { x: eur(I.cost) })}</b><small>${tt('ins.yes2', { x: eur(I.cost * 3) })}</small></button><button class="tg-btn ghost lb-a" data-ins="0"><b>${tt('ins.no')}</b><small>${tt('ins.no2')}</small></button></div>`;
      } else info = (mine.length ? (I?.bet ? tt('ins.took', { x: eur(I.bet) }) : tt('ins.none')) + ' · ' : '') + tt('ins.wait', { s: sec });
    } else if (V.phase === 'play') {
      const t = V.seats.find(x => x && x.turn);
      if (V.options) {
        info = tt('l.yourturn', { s: sec });
        const h = mine.find(y => !y.done && !y.res) || mine[0], hint = h ? bjHint(h.cards, V.dealer[0], V.options) : null;
        tip = hint ? tt('lb.tip', { m: tt('l.' + hint) }) : '';
        ctl = `<div class="lb-acts">${V.options.map(o => `<button class="tg-btn ${o === hint ? 'gold' : 'ghost'} lb-a${o === 'surrender' ? ' lb-surr' : ''}" data-act="${o}"><b>${tt('l.' + o)}</b><small>${tt('lb.h.' + o)}</small></button>`).join('')}</div>`;
      }
      else info = t ? tt('l.turnof', { name: t.me ? tt('you') : t.name, s: sec }) : tt('l.dealerplays');
      if (!mine.length) info = tt('l.nobet');
    } else { info = tt('l.nextround', { s: sec }); if (!mine.length) info += ' · ' + tt('l.nobet');
      ctl = `<div class="lb-btns"${me && last ? '' : ' style="grid-template-columns:1fr"'}>${me && last ? `<button class="tg-btn ${rpQueued ? 'ghost' : 'gold'} lb-rep" data-repeat>${rpQueued ? tt('lb.repeaton', { x: lastTxt() }) : tt('lb.repeat', { x: lastTxt() })}</button>` : ''}<button class="tg-btn ghost" data-leave>${tt('l.leave')}</button></div>`; }
    if (V.sideRes && (V.phase === 'play' || V.phase === 'result')) { const r = V.sideRes, w = []; if (r.pair) w.push(tt('sb.won', { k: tt('sb.pair'), x: eur(r.pair) })); if (r.p3) w.push(tt('sb.won', { k: tt('sb.p3'), x: eur(r.p3) })); if (w.length) info += ' · ' + w.join(' · '); }
    if (V.ins?.bet && (V.phase === 'play' || V.phase === 'result')) info += ' · ' + (V.ins.back ? tt('ins.paid', { x: eur(V.ins.back) }) : tt('ins.lost', { x: eur(V.ins.bet) }));
    if (me && V.myBehind) info += ' · ' + tt('bh.on', { n: V.myBehind.s + 1, x: eur(V.myBehind.c) });
    q('[data-info]').textContent = info;
    const tp = q('[data-tip]'); tp.hidden = !tip; tp.textContent = tip;
    if (V.phase === 'bet' && V.myBehind) ctl += `<div class="lb-btns"><button class="tg-btn ghost sm" data-bhclear>${tt('bh.clear')}</button></div>`;
    // r36.75: the controls area keeps the tallest height it has had on this screen, so the table above never
    // grows or shrinks between phases (it looked like the screen zoomed in and out)
    requestAnimationFrame(() => { const c = q('.lb-ctrl'); if (!c) return;
      // r36.76: the steady height is kept only while you have a seat; watching, the table gets the room
      const seated = V?.me >= 0; c.classList.toggle('lb-res', seated); if (!seated) { ctlMax = 0; c.style.minHeight = ''; return; }
      const h = c.offsetHeight; if (h > ctlMax) { ctlMax = h; c.style.minHeight = h + 'px'; } });
    const k = ctl + V.phase + V.me + (V.options || '') + V.myBet + target + undo.length;
    if (k === ctlSig) return; ctlSig = k;
    q('[data-ctrl]').innerHTML = ctl;
    stage.querySelectorAll('[data-spot]').forEach(b => b.onclick = () => { target = b.dataset.spot; sfx.click(); ctlSig = ''; paintCtl(); });
    stage.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      const c = +b.dataset.add; sfx.coin();
      const x = snap();
      if (target === 'main') { x.bet = Math.min(V.max || BJ.max, x.bet + c); if (x.bet === snap().bet) return; return setBet(x); }
      const v = Math.min(x.bet, x[target] + c);
      if (v === x[target]) return toast(tt('sb.cap', { x: eur(x.bet) }));
      x[target] = v; setBet(x);
    });
    stage.querySelector('[data-clear]')?.addEventListener('click', () => { const x = snap(); if (target === 'main') { x.bet = 0; x.pair = 0; x.p3 = 0; } else x[target] = 0; setBet(x); });
    stage.querySelector('[data-undo]')?.addEventListener('click', () => { if (undoRound !== V.roundId || !undo.length) return; sfx.click(); setBet(undo.pop(), false); });
    stage.querySelector('[data-x2]')?.addEventListener('click', () => { const x = snap(); if (!x.bet) return; const m = Math.min(V.max || BJ.max, x.bet * 2); sfx.coin(); setBet({ bet: m, pair: Math.min(m, x.pair * 2), p3: Math.min(m, x.p3 * 2) }); });
    stage.querySelector('[data-repeat]')?.addEventListener('click', () => { if (V.phase === 'bet') return repeatBet(); rpQueued = !rpQueued; sfx.click(); ctlSig = ''; paintCtl(); });
    stage.querySelectorAll('[data-ins]').forEach(b => b.onclick = () => { sfx.click(); act('mpBjIns', { take: b.dataset.ins === '1', round: V.roundId, rid: uid() }); });
    stage.querySelector('[data-bhclear]')?.addEventListener('click', () => act('mpBjBehind', { seat: V.myBehind.s, bet: 0, rid: uid() }));
    stage.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => { leftMine = true; act('mpBjLeave', {}); });
    stage.querySelectorAll('[data-move]').forEach(b => b.onclick = () => go(`#/table/blackjack?live=${b.dataset.move}&auto=1`));
    stage.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { sfx.click(); act('mpBjAct', { act: b.dataset.act, round: V.roundId, turn: V.turnNo, rid: uid() }); });
  }
  async function act(a, args) {
    if (sending) return; sending = true;
    try { const r = await tapi(a, { table: id, ...args }); ctx.setBal(r.demo); apply(r.table); }
    catch (e) { toast(e.message, 'red'); }
    finally { sending = false; }
  }
  let lastPhase = '';
  // r36.72: the writing on the felt follows the table's curve (drawn to its real size, so the letters never stretch)
  const feltSvg = q('[data-feltsvg]');
  function paintFelt() {
    const W = feltSvg.clientWidth, H = feltSvg.clientHeight; if (!W || !H) return;
    // r36.76: the felt texts sit in the band between the dealer's cards and the players' seats and are sized to that band,
    // so on a short table they get smaller instead of covering the cards and the seats
    const fr = feltSvg.getBoundingClientRect(), kids = [...stage.querySelectorAll('.lb-table .lb-dealer > *')].map(e => e.getBoundingClientRect()).filter(r => r.width);
    const dl = kids.length ? { left: Math.min(...kids.map(r => r.left)), right: Math.max(...kids.map(r => r.right)), bottom: Math.max(...kids.map(r => r.bottom)), height: Math.max(...kids.map(r => r.height)), width: 1 } : null;   // what is drawn in the dealer's row
    const top = Math.max(H * 0.3, dl && dl.height > 20 ? dl.bottom - fr.top : H * 0.36), bottom = H * 0.88 - 22;   // 88 % = lowest seat centre
    const cx = W / 2, RX = W * 0.47, half = dl && dl.width ? Math.min(RX * 0.9, Math.max(Math.abs(dl.left - fr.left - cx), Math.abs(dl.right - fr.left - cx)) + 6) : W * 0.2;
    const k = 1 / Math.sqrt(1 - (half / RX) ** 2);   // how much deeper the middle of the arc must be so its sides pass under the dealer's row
    let three = true, big = (bottom - k * (top + 2) - 8) / (1.15 * k + 1.48);
    if (big < 10) { three = false; big = (bottom - k * (top + 2) - 4) / (1.15 * k + 0.8); }   // short table: the small middle line is left out
    big = Math.max(three ? 10 : 9, Math.min(17, W * 0.04, big)); const mid = Math.max(8, big * 0.8), small = Math.max(8, big * 0.68);
    const y1 = k * (top + big * 1.15 + 2), y2 = y1 + small + 4, y3 = (three ? y2 : y1) + mid + 4, y4 = y3 + 6;
    const arc = (n, ry) => `<path id="lbf${n}" d="M ${cx - RX} 0 A ${RX} ${ry} 0 0 0 ${cx + RX} 0" fill="none"/>`;
    const t = (n, txt, cls, fs) => `<text class="${cls}" style="font-size:${fs.toFixed(1)}px"><textPath href="#lbf${n}" startOffset="50%" text-anchor="middle">${esc(txt)}</textPath></text>`;
    feltSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    feltSvg.innerHTML = `<defs>${arc(1, y1)}${arc(2, y2)}${arc(3, y3)}${arc(4, y4)}</defs>
      <use href="#lbf4" class="lbf-line"/>${t(1, tt('lb.felt1'), 'lbf-big', big)}${three ? t(2, tt('lb.felt2'), 'lbf-small', small) : ''}${t(3, tt('lb.felt3'), 'lbf-mid', mid)}`;
  }
  const feltRO = new ResizeObserver(paintFelt); feltRO.observe(feltSvg); ctx.onDestroy.push(() => feltRO.disconnect());
  let feltDl = null; const feltWatch = () => { const d = stage.querySelector('.lb-table .lb-dealer'); if (d && d !== feltDl) { feltDl = d; feltRO.observe(d); } };   // r36.76: repaint when the dealer row gets its size
  let ctlMax = 0; const onRs = () => { ctlMax = 0; const c = q('.lb-ctrl'); if (c) c.style.minHeight = ''; }; addEventListener('resize', onRs); ctx.onDestroy.push(() => removeEventListener('resize', onRs));
  let cardsSeen = 0, turnAlert = '', target = 'main', rpQueued = false, last = null;
  try { last = JSON.parse(localStorage.getItem('vg-lbj-last-' + id) || 'null'); } catch {}
  const lastTxt = () => eur(last.bet + last.pair + last.p3);
  // r36.72 Undo / 2x: every change of my bet in this betting phase is remembered, so Undo puts back the step before it
  let undo = [], undoRound = '';
  const snap = () => ({ bet: V.myBet || 0, pair: V.mySide?.pair || 0, p3: V.mySide?.p3 || 0 });
  const setBet = (x, push = true) => { if (sending) return; if (push) { if (undoRound !== V.roundId) { undo = []; undoRound = V.roundId; } undo.push(snap()); } return act('mpBjBet', { bet: x.bet, side: { pair: x.bet ? x.pair : 0, p3: x.bet ? x.p3 : 0 }, rid: uid() }); };
  function repeatBet() { if (!last || !V || V.phase !== 'bet' || V.me < 0) return; sfx.coin(); setBet(last); }
  function apply(T) {
    RX.feed(T); CH.feed(T);
    const n = T.dealer.length + T.seats.reduce((t, x) => t + (x ? x.hands.reduce((a, h) => a + h.cards.length, 0) : 0), 0);
    // r36.75: the deal and flip sounds now play with each card's flight (FX)
    cardsSeen = n;
    if (T.options && turnAlert !== T.roundId + ':' + T.turnNo) { turnAlert = T.roundId + ':' + T.turnNo; sfx.turn(); }
    if (T.ins?.ask && turnAlert !== T.roundId + ':ins') { turnAlert = T.roundId + ':ins'; sfx.turn(); }   // r36.69: insurance is offered to you
    if (T.options && Math.ceil(T.left / 1000) <= 3 && V?.left !== T.left) sfx.timer();
    if (V && T.me >= 0 && T.seats[T.me].hands.some(h => h.res === 'bust') && !V.seats[T.me].hands.some(h => h.res === 'bust')) sfx.bust();
    // r36.71 Repeat bet: the last bet (main + side bets) is remembered when the betting closes with my bet on the table
    if (V && V.phase === 'bet' && T.phase !== 'bet' && V.myBet > 0 && V.roundId === T.roundId) { last = { bet: V.myBet, pair: V.mySide?.pair || 0, p3: V.mySide?.p3 || 0 }; try { localStorage.setItem('vg-lbj-last-' + id, JSON.stringify(last)); } catch {} }
    // asked for during the result: placed as soon as the next betting opens
    if (rpQueued && T.phase === 'bet' && T.me >= 0 && !T.myBet && !sending && T.left > 1500) { rpQueued = false; setTimeout(repeatBet, 0); }
    if (T.phase === 'bet' && T.myBet) rpQueued = false;
    V = T; ctx.rev = T.rev;
    q('[data-name]').textContent = T.name; stage.querySelector('.lb2').dataset.tid = id;
    q('[data-n]').textContent = tt('l.seats', { n: T.seats.filter(Boolean).length, m: T.seats.length });
    q('[data-timer]').textContent = ({ bet: tt('l.bets', { s: Math.ceil(T.left / 1000) }), ins: tt('ins.timer', { s: Math.ceil(T.left / 1000) }), play: tt('l.round', { s: Math.ceil(T.left / 1000) }), result: tt('l.nextround', { s: Math.ceil(T.left / 1000) }) })[T.phase];
    if (T.phase !== lastPhase) { if (T.phase === 'result' && T.me >= 0) { const r = T.seats[T.me].result; if (r && r.back > r.staked) { T.seats[T.me].hands.some(h => h.res === 'blackjack') ? sfx.blackjack() : sfx.win(false); } else if (r && r.staked) sfx.lose(); } lastPhase = T.phase; }
    paintSeats(); paintCtl(); feltWatch();
    // r36.68: back from the background or from a lost connection and the seat was freed meanwhile (the server frees a
    // seat after a minute away): sit back on the same seat when it is still free, else say what happened
    if (T.me >= 0) { mySeat = T.me; if (document.visibilityState === 'visible' && !NET.down) NET.wasAway(); }
    else if (mySeat >= 0 && !sending) {
      const was = mySeat; mySeat = -1;
      if (NET.wasAway() && !T.seats[was] && T.on !== false) { toast(tt('lb.back')); act('mpBjSit', { seat: was }); }
      else if (!leftMine) toast(tt('lb.freed'));
      leftMine = false;
    }
    // a full table (opened from a link, or it filled up): offer the other Blackjack table that has a free seat
    if (T.me < 0 && T.seats.every(Boolean)) { if (!other.asked) { other.asked = true; tapi('mpLobby').then(L => { const o = (L.tables || []).filter(x => x.game === 'blackjack' && x.id !== id && x.on !== false && x.players < (x.seats || 9)).sort((x, y) => y.players - x.players)[0]; other.t = o || null; if (o && autoSit) { autoSit = false; toast(tt('lb.moved', { a: T.name, b: o.name })); go(`#/table/blackjack?live=${o.id}&auto=1`); } else { autoSit = false; ctlSig = ''; paintCtl(); } }).catch(() => {}); } }
    else { other.asked = false; other.t = null; }
    // r36.67: opened from the Blackjack card: take the free seat nearest the middle of the table once
    if (autoSit && T.me < 0 && !sending) { const f = T.seats.map((x, i) => x ? -1 : i).filter(i => i >= 0).sort((a, b) => Math.abs(a - (T.seats.length - 1) / 2) - Math.abs(b - (T.seats.length - 1) / 2)); if (f.length) { autoSit = false; act('mpBjSit', { seat: f[0] }); } }
    else if (T.me >= 0) autoSit = false;
  }
  let autoSit = !!ctx.q?.has?.('auto'), mySeat = -1, leftMine = false; const other = { asked: false, t: null };
  const RX = reactions(ctx, id);
  let polling = false;
  const NET = netWatch(ctx, () => { if (!polling && !stopped) { clearTimeout(pollT); poll(); } });   // r36.68
  async function poll() {
    if (stopped || !ctx.alive) return; polling = true;
    try { if (!sending) { const r = await tapi('mpState', { table: id }); ctx.setBal(r.demo); NET.ok(); apply(r.table); } }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; polling = false; return ctx.err(e); } if (!e.status) NET.fail(); }
    polling = false;
    if (!stopped) pollT = setTimeout(poll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  await poll();
}
