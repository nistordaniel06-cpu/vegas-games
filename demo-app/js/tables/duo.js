// r37.20 two live tables on one screen: roulette on top, baccarat below (side by side on a phone held sideways), one row of chips
// for both. They are the ordinary live tables Vegas Roulette (rl1) and Vegas Baccarat (ba1): same rounds, same players, same
// server; only the picture is smaller. Each table has its own visit, so leaving this page leaves both.
import { tapi, uid, visit, chipHtml, cardHtml, eur, sfx, toast, esc, tt, st, reduced, onVisible } from './shell.js';
import { WHEEL, colorOf, betInfo } from './core.js';
import { bacTotal } from './core2.js';
import { rulesHtml, rulesLive } from './tt.js';
const RLT = 'rl1', BAT = 'ba1', CHIPS = [100, 500, 1000, 2500, 10000], CELL = 44;
export async function mount(ctx) {
  const { stage } = ctx; if (st.hid('lt:' + RLT) || st.hid('lt:' + BAT)) { stage.innerHTML = `<div class="tg-gate"><p>${tt('closed')}</p><a class="btn btn-gold" href="#/table/live">${tt('back')}</a></div>`; return; }
  let chip = Number(localStorage.getItem('vg-duochip')) || 500; if (!CHIPS.includes(chip)) chip = 500;
  const outs = [['low', '1–18'], ['even', tt('even')], ['red', '<span class="dm r"></span>'], ['black', '<span class="dm b"></span>'], ['odd', tt('odd')], ['high', '19–36']], strip = [...WHEEL, ...WHEEL, ...WHEEL, ...WHEEL, ...WHEEL];
  const bar = k => `<div class="duo-h"><b data-n="${k}"></b><span data-t="${k}" role="timer"></span><button type="button" class="tg-btn ghost sm" data-clr="${k}">${tt('l.clear')}</button><button type="button" class="tg-btn ghost sm" data-rep="${k}">${tt('again')}</button></div>`;
  stage.innerHTML = `<div class="duo"><section class="duo-t duo-rl" aria-label="${tt('g.roulette')}">${bar('rl')}
      <div class="duo-strip" data-strip><div data-run>${strip.map(n => `<i class="${colorOf(n)}">${n}</i>`).join('')}</div><span class="duo-ptr" aria-hidden="true"></span></div>
      <div class="duo-g"><button class="z" data-k="n:0">0</button>${Array.from({ length: 36 }, (_, i) => i + 1).map(n => `<button class="${colorOf(n)}" data-k="n:${n}" style="grid-column:${Math.ceil(n / 3) + 1};grid-row:${3 - (n - 1) % 3}">${n}</button>`).join('')}</div>
      <div class="duo-o d3">${[1, 2, 3].map(d => `<button data-k="d:${d}">${tt('d' + d)}</button>`).join('')}</div><div class="duo-o">${outs.map(([k, l]) => `<button data-k="${k}" aria-label="${k}">${l}</button>`).join('')}</div><p class="duo-i" data-i="rl" role="status"></p></section>
    <div class="duo-c"><div class="tg-chips" role="group" aria-label="Chip value">${CHIPS.map(c => `<button class="chipbtn" data-chip="${c}" aria-pressed="${c === chip}" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div></div>
    <section class="duo-t duo-ba" aria-label="${tt('g.baccarat')}">${bar('ba')}<div class="duo-hs"><div class="duo-hd p" data-h="P"></div><div class="duo-hd b" data-h="B"></div></div>
      <div class="duo-s">${[['player', 'ba.player', '1:1', 'p'], ['tie', 'ba.tie', '8:1', 't'], ['banker', 'ba.banker', '0.95:1', 'b']].map(([k, l, x, c]) => `<button class="${c}" data-b="${k}"><b>${tt(l)}</b><small>${x}</small><em></em></button>`).join('')}</div><p class="duo-i" data-i="ba" role="status"></p></section></div>`;
  const q = s => stage.querySelector(s), run = q('[data-run]');
  stage.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; localStorage.setItem('vg-duochip', chip); stage.querySelectorAll('[data-chip]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); sfx.click(); });
  ctx.rulesHtml = () => rulesHtml('roulette', {}) + rulesLive('baccarat', {});
  // ---------- one table: its state, my bets (sent as a full set 250 ms after the last tap), the refresh once a second
  function side(k, table, o) {
    const sid = visit(ctx, 'mpLeave', table, true), T = { v: null, pend: null, sending: false, t: 0, last: null, res: '' }; let pt = 0, stop = false;
    try { T.last = JSON.parse(localStorage.getItem('vg-duo-' + k) || 'null'); } catch {}
    ctx.onDestroy.push(() => { stop = true; clearTimeout(pt); clearTimeout(T.t); });
    const mine = () => T.pend || o.mine(T.v), sum = b => Object.values(b).reduce((a, c) => a + c, 0);
    const paint = () => { const v = T.v; if (!v) return; const s = Math.ceil(v.left / 1000), bet = v.phase === 'bet', b = mine();
      q(`[data-n="${k}"]`).textContent = v.name; const te = q(`[data-t="${k}"]`); te.textContent = bet ? tt('l.bets', { s }) : v.phase === 'result' ? tt('duo.next', { s }) : o.busy; te.dataset.ph = v.phase;
      q(`[data-clr="${k}"]`).disabled = !bet || !sum(b); q(`[data-rep="${k}"]`).disabled = !bet || !T.last || !!sum(b); o.paint(v, b, bet);
      const r = v.result; let i = bet ? (sum(b) ? tt('l.betset', { a: eur(sum(b)) }) : tt('place')) : sum(o.mine(v)) ? eur(sum(o.mine(v))) : '';
      if (v.phase === 'result' && o.shown(v)) { i = r?.staked ? (r.back > 0 ? tt('x.won', { x: eur(r.back) }) : tt('x.lost')) : ''; if (r?.staked && T.res !== v.roundId) { T.res = v.roundId; r.back > r.staked ? sfx.tb('win', { x: r.back / r.staked }) : sfx.tb('lose'); } } q(`[data-i="${k}"]`).textContent = i; };
    const apply = r => { if (r.demo != null) ctx.setBal(r.demo); if (T.v && T.v.roundId !== r.table.roundId) T.pend = null; T.v = r.table; paint(); };
    const flush = async () => { if (!T.pend) return; if (T.sending) { T.t = setTimeout(flush, 200); return; } const nb = T.pend; T.sending = true;
      try { const r = await tapi(...o.send(nb), true); if (T.pend === nb) T.pend = null; if (sum(nb)) { T.last = nb; try { localStorage.setItem('vg-duo-' + k, JSON.stringify(nb)); } catch {} } apply(r); } catch (e) { T.pend = null; toast(e.message, 'red'); paint(); } finally { T.sending = false; } };
    const set = nb => { T.pend = nb; paint(); clearTimeout(T.t); T.t = setTimeout(flush, 250); };
    const poll = async () => { clearTimeout(pt); if (stop || !ctx.alive) return; try { if (!T.sending && !T.pend) apply(await tapi('mpState', { table, sid })); } catch (e) { if (e.status === 401 || e.status === 404) { stop = true; return ctx.err(e); } } if (!stop) pt = setTimeout(poll, document.hidden ? 4000 : 1000); };
    q(`[data-clr="${k}"]`).onclick = () => { if (T.v?.phase === 'bet') { sfx.chipSweep(); set({}); } }; q(`[data-rep="${k}"]`).onclick = () => { if (T.v?.phase === 'bet' && T.last) { sfx.tb('chip'); set({ ...T.last }); } };
    onVisible(ctx, poll);
    return { sid, poll, add(b) { if (T.v?.phase !== 'bet') return toast(tt('l.closed'), 'red'); sfx.tb('chip'); const nb = { ...mine() }; nb[b] = (nb[b] || 0) + chip; set(nb); } };
  }
  // ---------- roulette: the numbers run under the pointer and stop on the server's number
  let spun = '', landed = '', anim = null; const mid = () => q('[data-strip]').clientWidth / 2, pos = (i, j = 0) => mid() - (i + .5 + j) * CELL;
  const rest = n => { anim?.cancel(); run.style.transform = `translateX(${pos(37 * 3 + WHEEL.indexOf(n))}px)`; }; rest(0);
  const RL = side('rl', RLT, { busy: tt('l.spinning'), mine: v => Object.fromEntries((v?.mine || []).map(b => [b.k, b.c])), send: b => ['mpRlBet', { table: RLT, sid: RL.sid, bets: Object.entries(b).map(([k, c]) => ({ k, c })), rid: uid() }],
    shown: v => landed === v.roundId, paint(v, b) {
      if (v.phase === 'spin' && spun !== v.roundId) { spun = v.roundId; const left = Math.max(300, v.phaseMs - (v.spinElapsed || 0) - 400), end = 37 * 3 + WHEEL.indexOf(v.n);
        if (reduced() || (v.spinElapsed || 0) > v.phaseMs - 900) { rest(v.n); landed = v.roundId; } else { sfx.rlLaunch(); anim?.cancel(); const id = v.roundId; anim = run.animate([{ transform: `translateX(${pos(end - 74)}px)` }, { transform: `translateX(${pos(end)}px)` }], { duration: left, easing: 'cubic-bezier(.12,.62,.2,1)', fill: 'forwards' }); anim.onfinish = () => { rest(v.n); landed = id; sfx.tb('land'); }; } }
      if (v.phase === 'result' && spun !== v.roundId) { spun = landed = v.roundId; rest(v.n); } if (v.phase === 'result' && landed !== v.roundId && anim?.playState !== 'running') landed = v.roundId;
      const hit = v.phase === 'result' && landed === v.roundId ? v.n : null;
      stage.querySelectorAll('.duo-rl [data-k]').forEach(x => { const c = b[x.dataset.k]; x.classList.toggle('on', !!c); x.dataset.c = c ? String(c / 100) : ''; x.classList.toggle('hit', hit != null && !!betInfo(x.dataset.k)?.nums.includes(hit)); });
    } });
  stage.querySelectorAll('.duo-rl [data-k]').forEach(b => b.onclick = () => RL.add(b.dataset.k));
  // ---------- baccarat: the cards come out one by one, as at the large table
  let had = 0;
  const BA = side('ba', BAT, { busy: tt('lc.play'), mine: v => ({ ...(v?.mine || {}) }), send: b => ['mpAct', { table: BAT, sid: BA.sid, act2: 'bet', bets: b, rid: uid() }], shown: () => true, paint(v, b) {
    const g = v.g, show = v.phase === 'result' ? 9 : v.phase === 'deal' ? Math.floor(v.dealElapsed / 900) + 1 : 0, seq = g ? [['P', 0], ['B', 0], ['P', 1], ['B', 1], ...(g.P[2] ? [['P', 2]] : []), ...(g.B[2] ? [['B', 2]] : [])].slice(0, show) : [], res = v.phase === 'result' && g;
    if (seq.length > had) sfx.tb('deal'); had = seq.length;
    for (const s of ['P', 'B']) { const cs = seq.filter(x => x[0] === s).map(([, i]) => g[s][i]), el = q(`[data-h="${s}"]`), h = `<small>${tt(s === 'P' ? 'ba.player' : 'ba.banker')}</small><div>${cs.length ? cs.map(c => cardHtml(c, { cls: 'bc' })).join('') : '<div class="pc bc ghost"></div><div class="pc bc ghost"></div>'}</div><b>${cs.length ? bacTotal(cs) : '–'}</b>`; if (el.dataset.s !== h) { el.dataset.s = h; el.innerHTML = h; } el.classList.toggle('win', !!res && g.win === (s === 'P' ? 'player' : 'banker')); }
    stage.querySelectorAll('[data-b]').forEach(x => { const c = b[x.dataset.b]; x.classList.toggle('on', !!c); x.querySelector('em').textContent = c ? eur(c) : ''; x.classList.toggle('win', !!res && g.win === x.dataset.b); });
  } });
  stage.querySelectorAll('[data-b]').forEach(b => b.onclick = () => BA.add(b.dataset.b));
  await Promise.all([RL.poll(), BA.poll()]);
}
