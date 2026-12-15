import { reactions } from './live-react.js';
// European roulette (single zero), phone first. One screen without scrolling: the wheel on top takes the space
// the board leaves; Outside keeps the wheel large, Numbers shrinks it and gives the middle to the number picker
// (0 always on screen + the tabs 1–12 / 13–24 / 25–36; a combination can cross two tabs). After Spin the board
// makes way for the wheel, then the result card shows the number, colour, what each bet returned and the net.
// The wheel is drawn from the WHEEL table in core.js (order, colours, pocket positions) on the Vegas wheel artwork:
// one geometry for pockets, numbers and the ball. The server picks the pocket; the animation computes its end angle
// from that pocket and the last frame is set exactly, so the ball rests where the next static frame draws it.
import { tapi, uid, chipHtml, eur, sfx, toast, esc, tt, reduced, onVisible } from './shell.js';
import { modal } from '../ui.js';
import { rulesHtml, rulesLive } from './tt.js';
import { WHEEL, colorOf, RL, betInfo, splitKey, streetKey, lineKey, cornerKey, PAYS } from './core.js';

const SEG = 360 / 37;
// geometry (SVG units, wheel artwork 720 × 720 centred on 0,0): the red band of the artwork holds the pockets
const R_IN = 204, R_POCKET = 230, R_OUT = 264, R_BALL_REST = 217, R_TRACK = 300, BALL = 26;
function wheelSvg() {
  const pt = (r, a) => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
  const sector = (i, ri, ro, cls) => { const a0 = i * SEG - SEG / 2, a1 = a0 + SEG; const [x0, y0] = pt(ro, a0), [x1, y1] = pt(ro, a1), [x2, y2] = pt(ri, a1), [x3, y3] = pt(ri, a0); return `<path class="${cls}" d="M${x0.toFixed(2)} ${y0.toFixed(2)}A${ro} ${ro} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${ri} ${ri} 0 0 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z"/>`; };
  let ring = '', pockets = '', nums = '', frets = '';
  WHEEL.forEach((n, i) => {
    ring += sector(i, R_POCKET, R_OUT, 'sg ' + colorOf(n));
    pockets += sector(i, R_IN, R_POCKET, 'pkt ' + colorOf(n));
    nums += `<text transform="rotate(${(i * SEG).toFixed(3)}) translate(0 ${-(R_POCKET + R_OUT) / 2})" class="nm">${n}</text>`;
    const [fx, fy] = pt(R_OUT, i * SEG - SEG / 2), [gx, gy] = pt(R_IN, i * SEG - SEG / 2);
    frets += `<line x1="${fx.toFixed(2)}" y1="${fy.toFixed(2)}" x2="${gx.toFixed(2)}" y2="${gy.toFixed(2)}"/>`;
  });
  return `<svg class="rl-svg" viewBox="-360 -360 720 720" aria-hidden="true">
    <image href="/assets/tables/rl-table.png" x="-360" y="-360" width="720" height="720"/>
    <g data-rot>${ring}${pockets}<g class="fr">${frets}</g>${nums}
      <circle r="${R_OUT}" fill="none" stroke="#d9a441" stroke-width="3"/><circle r="${R_POCKET}" fill="none" stroke="#d9a441" stroke-width="1.5"/>
      <image href="/assets/tables/rl-cone.png" x="-${R_IN}" y="-${R_IN}" width="${R_IN * 2}" height="${R_IN * 2}"/></g>
    <g data-ball><image data-bc href="/assets/tables/rl-ball.png" x="${-BALL / 2}" y="${-R_TRACK - BALL / 2}" width="${BALL}" height="${BALL}"/></g>
  </svg>`;
}

export async function mount(ctx) {
  const { stage } = ctx;
  const LV = String(ctx.q?.get?.('live') || '').replace(/[^a-z0-9]/gi, '');          // live table id: many players, one wheel
  stage.innerHTML = `<div class="rl${LV ? ' live' : ''}">
    ${LV ? `<div class="lv-bar"><b data-lvname></b><span data-lvt role="timer"></span><span class="lv-n" data-lvn></span><button type="button" class="lv-stb" data-stats>${tt('st.btn')}</button></div><div class="lv-pl" data-lvpl aria-label="Players"></div>` : ''}
    <div class="rl-top">${LV ? '<div class="rl-sk rl-skt" data-sk aria-live="polite" hidden></div>' : ''}<div class="rl-wheel">${wheelSvg()}</div>
      <div class="rl-last" data-last aria-label="Last numbers"></div>
      <div class="rl-total2" aria-live="polite"><span>${tt('total')}</span><b data-total>${eur(0)}</b></div></div>
    <div class="rl-mid">
      <div class="tg-seg" role="tablist" data-seg><button role="tab" data-v="out" aria-selected="true">${tt('outside')}</button><button role="tab" data-v="num" aria-selected="false">${tt('numbers')}</button></div>
      <div class="rl-board" data-board></div>
      <div class="rl-resc" data-resc role="status" aria-live="polite"></div>
    </div>
    <div class="rl-bar"><div class="rl-row">
      <div class="tg-chips" role="group" aria-label="Chip value">${RL.chips.map(c => `<button class="chipbtn" data-chip="${c}" aria-pressed="false" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
      <button class="tg-btn ghost undo" data-undo aria-label="${tt('undo')}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
      <button class="tg-btn gold spin" data-spin>${tt('spin')}</button></div></div>
  </div>`;
  const q = s => stage.querySelector(s), root = q('.rl');
  const rot = q('[data-rot]'), ballG = q('[data-ball]'), ballI = q('[data-bc]');
  let S = null, view = 'out', mode = 'straight', grp = 0, pick = null, chip = Number(localStorage.getItem('vg-rl-chip')) || 500, busy = false, raf = 0, last = null;
  let placed = [];                                     // chips in the order they were put down (Undo takes the last)
  try { placed = JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]').filter(b => betInfo(b.k) && b.c > 0 && b.c % 100 === 0); } catch {}
  if (LV) placed = [];
  const RX = LV ? reactions(ctx, LV) : null;
  ctx.onDestroy.push(() => cancelAnimationFrame(raf));
  const sum = () => placed.reduce((t, b) => t + b.c, 0);
  const byKey = () => { const m = new Map(); for (const b of placed) m.set(b.k, (m.get(b.k) || 0) + b.c); return m; };
  const keep = () => sessionStorage.setItem('vg-rl-bets', JSON.stringify(placed));
  const setPhase = p => { root.classList.toggle('spin', p === 'spin'); root.classList.toggle('res', p === 'res'); };

  // ---------- wheel ----------
  const setWheel = (w, b, r) => { rot.setAttribute('transform', `rotate(${w.toFixed(3)})`); ballG.setAttribute('transform', `rotate(${b.toFixed(3)})`); ballI.setAttribute('y', (-r - BALL / 2).toFixed(2)); };
  const restOn = n => setWheel(0, WHEEL.indexOf(n) * SEG, R_BALL_REST);      // ball resting in pocket n (wheel at 0)
  function spinTo(n, dur = 5200) {
    return new Promise(done => {
      const target = WHEEL.indexOf(n) * SEG;
      if (reduced()) { restOn(n); return done(); }
      const T = Math.max(2000, Math.min(5200, dur)), wTurns = 360 * 2 + 90, wF = wTurns;                     // wheel turns clockwise
      const bF = wF + target, b0 = bF + 360 * 4;                               // the ball runs the other way and ends in pocket n
      const ease = t => 1 - Math.pow(1 - t, 3), easeB = t => 1 - Math.pow(1 - t, 2.4);
      let t0 = 0, tick = 0, dropped = false;
      const frame = ts => {
        if (!ctx.alive) return;
        if (!t0) t0 = ts;
        const t = Math.min(1, (ts - t0) / T);
        const w = wTurns * ease(t), b = b0 + (bF - b0) * easeB(t);
        // the ball runs on the track, leaves it at ~68% and settles into the pocket with a small bounce
        let r = R_TRACK; if (t > .68) { if (!dropped) { dropped = true; sfx.ballDrop(); } const u = Math.min(1, (t - .68) / .24); r = R_TRACK - (R_TRACK - R_BALL_REST) * u + (u < 1 ? Math.sin(u * Math.PI * 3) * 8 * (1 - u) : 0); }
        if (t < 1) { setWheel(w, b, r); const k = Math.floor((b0 - b) / SEG); if (k !== tick && t > .3) { tick = k; sfx.wheel(); } raf = requestAnimationFrame(frame); }
        else { setWheel(wF % 360, bF % 360, R_BALL_REST); done(); }        // exact last frame = the static resting frame
      };
      raf = requestAnimationFrame(frame);
    });
  }
  function showResult(r, fresh) {
    const net = r.back - r.staked, c = colorOf(r.n);
    const lines = r.lines.map(l => `<div class="${l.win ? 'w' : ''}"><span>${esc(betLabel(l.k))} · ${eur(l.c)}</span><b>${eur(l.back)}</b></div>`).join('');
    q('[data-resc]').innerHTML = `<div class="rl-num"><span class="rl-ball ${c}" aria-label="${r.n} ${r.n === 0 ? tt('zero') : tt(c)}">${r.n}</span><div class="rl-lines">${lines}</div></div>
      <div class="rl-sum"><div>${tt('returned')}<b>${eur(r.back)}</b></div><div class="net">${tt('net')}<b class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${net > 0 ? '+' : ''}${eur(net)}</b></div><button class="tg-btn ghost" data-again>${tt('newBet')}</button></div>`;
    q('[data-again]').onclick = () => { setPhase(''); paintBoard(); };
    setPhase('res'); paintLast();
    if (fresh) { if (r.back > 0) sfx.win(r.back >= r.staked * 5); else sfx.lose(); }
  }
  function betLabel(k) {
    const i = betInfo(k); if (!i) return k;
    const simple = { red: tt('red'), black: tt('black'), even: tt('even'), odd: tt('odd'), low: tt('low'), high: tt('high') };
    if (simple[k]) return simple[k];
    if (i.type === 'dozen') return tt('d' + k.slice(2)); if (i.type === 'column') return tt('c' + k.slice(4));
    return (i.type === 'straight' ? '' : tt('m.' + i.type) + ' ') + i.nums.join('-');
  }
  function paintLast() {
    const ns = LV ? (LT?.hist || []).slice(0, 6) : (S?.hist || []).filter(h => h.game === 'roulette').slice(0, 6).map(h => h.detail.n);
    q('[data-last]').innerHTML = ns.map((n, i) => `<span class="${colorOf(n)}${i === 0 ? ' now' : ''}">${n}</span>`).join('');
  }

  // ---------- board ----------
  const topChip = c => [...RL.chips].reverse().find(x => x <= c) || RL.chips[0];
  function paintBoard() {
    const box = q('[data-board]'), m = byKey();
    const mark = k => m.get(k) ? `<span class="bchip">${chipHtml(topChip(m.get(k)), 'xs')}<i>${eur(m.get(k))}</i></span>` : '';
    if (view === 'out') {
      const cells = [['low', tt('low')], ['even', tt('even')], ['red', tt('red') + ' <span class="dm r"></span>'], ['black', tt('black') + ' <span class="dm b"></span>'], ['odd', tt('odd')], ['high', tt('high')]];
      box.innerHTML = `<div class="rl-out">${cells.map(([k, l]) => `<button class="oc ${k}" data-k="${k}"><span>${l}</span>${mark(k)}</button>`).join('')}</div>
        <div class="rl-out">${[1, 2, 3].map(d => `<button class="oc" data-k="d:${d}"><span>${tt('d' + d)}</span>${mark('d:' + d)}</button>`).join('')}${[1, 2, 3].map(c => `<button class="oc" data-k="col:${c}"><span>${tt('c' + c)} <small>2:1</small></span>${mark('col:' + c)}</button>`).join('')}</div>`;
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => put(b.dataset.k));
    } else {
      const modes = ['straight', 'split', 'street', 'corner', 'line'];
      const lo = grp * 12 + 1, nums = Array.from({ length: 12 }, (_, i) => lo + i);
      const outside = k => /^(red|black|even|odd|low|high|d:|col:)/.test(k);
      const inGrp = k => betInfo(k).nums.some(n => n >= lo && n < lo + 12);
      const has = g => [...m.keys()].some(k => !outside(k) && betInfo(k).nums.some(n => n >= g * 12 + 1 && n <= g * 12 + 12));
      const inner = [...m].filter(([k]) => !/^n:/.test(k) && !outside(k) && inGrp(k));
      const cellPos = n => ({ x: ((n - 1) % 3) * 100 / 3 + 50 / 3, y: (Math.floor((n - lo) / 3)) * 25 + 12.5 });
      box.innerHTML = `<div class="rl-tabs" role="tablist"><button class="z${pick === 0 ? ' pick' : ''}" data-n="0" aria-label="0">0${mark('n:0')}</button>${[0, 1, 2].map(g => `<button role="tab" data-g="${g}" aria-selected="${g === grp}">${g * 12 + 1}–${g * 12 + 12}${has(g) ? '<i class="dot"></i>' : ''}</button>`).join('')}</div>
        <div class="rl-modes" role="group">${modes.map(x => `<button data-mode="${x}" aria-pressed="${x === mode}">${tt('m.' + x)}<small>${PAYS[x]}:1</small></button>`).join('')}</div>
        <div class="rl-grid">${nums.map(n => `<button class="nc ${colorOf(n)}${pick === n ? ' pick' : ''}" data-n="${n}">${n}${mark('n:' + n)}</button>`).join('')}
          ${inner.map(([k, c]) => { const ns = betInfo(k).nums.filter(n => n >= lo && n < lo + 12), p = ns.map(cellPos).reduce((a, b) => ({ x: a.x + b.x / ns.length, y: a.y + b.y / ns.length }), { x: 0, y: 0 }); return `<span class="combo" style="left:${p.x}%;top:${p.y}%" title="${k}">${chipHtml(topChip(c), 'xs')}</span>`; }).join('')}</div>
        <p class="rl-hint" data-hint>${pick != null ? `${pick} → ${tt('h.' + mode)}` : tt('h.' + mode)}</p>`;
      box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; pick = null; paintBoard(); });
      box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { grp = +b.dataset.g; paintBoard(); });   // a pick stays while you change tab
      box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => tapNumber(+b.dataset.n));
    }
    q('[data-total]').textContent = eur(sum());
    q('[data-undo]').disabled = !placed.length || busy;
    q('[data-spin]').disabled = !placed.length || busy;
    if (LV) q('[data-spin]').disabled = true;
  }
  function tapNumber(n) {
    if (mode === 'straight') return put('n:' + n);
    if (mode === 'street') return n === 0 ? toast(tt('h.street')) : put(streetKey(n));
    if (mode === 'line') return n === 0 ? toast(tt('h.line')) : put(lineKey(n));
    if (pick == null) { pick = n; return paintBoard(); }
    const lo = Math.min(pick, n), hi = Math.max(pick, n);
    const k = mode === 'split' ? (lo === 0 ? (hi >= 1 && hi <= 3 ? `sp:0-${hi}` : null) : splitKey(lo, hi)) : cornerKey(lo, hi);
    pick = null;
    if (!k) { toast(tt('h.' + mode)); return paintBoard(); }
    put(k);
  }
  function put(k) {
    if (busy || !k || !betInfo(k)) return;
    if (LV && LT?.phase !== 'bet') return toast(tt('l.closed'), 'red');
    const L = LV ? { maxTotal: LT?.maxTotal || RL.maxTotal, min: LT?.min || RL.min } : (S?.settings?.roulette || RL);
    if (sum() + chip > L.maxTotal) return toast(`Max ${eur(L.maxTotal)}`, 'red');
    placed.push({ k, c: chip }); keep(); sfx.coin(); setPhase(''); paintBoard(); if (LV) queueSend();
  }

  // ---------- controls ----------
  stage.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; stage.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-selected', String(x === b))); pick = null; setPhase(''); paintBoard(); });
  const chipsUi = () => stage.querySelectorAll('[data-chip]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.chip === chip)));
  stage.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; localStorage.setItem('vg-rl-chip', String(chip)); sfx.click(); chipsUi(); if (root.classList.contains('res')) { setPhase(''); paintBoard(); } });
  chipsUi();
  q('[data-undo]').onclick = () => { if (busy) return; if (LV && LT?.phase !== 'bet') return; placed.pop(); keep(); setPhase(''); paintBoard(); if (LV) queueSend(); };
  q('[data-spin]').onclick = async () => {
    if (busy || !placed.length) return;
    const L = S?.settings?.roulette || RL;
    if (sum() < L.min) return toast(`Min ${eur(L.min)}`, 'red');
    if (ctx.demo < sum()) return toast(tt('noBets'), 'red');
    busy = true; paintBoard(); setPhase('spin');            // the board makes way for the wheel while it turns
    try {
      const r = await tapi('rlSpin', { bets: placed, k: uid() });
      ctx.setBal(r.demo - r.round.back);                    // while the ball runs the balance shows only the stake gone
      last = r.round;
      S.hist = [{ game: 'roulette', id: r.round.id, at: r.round.at, stake: r.round.staked, back: r.round.back, net: r.round.back - r.round.staked, detail: { n: r.round.n } }, ...(S.hist || [])];
      await spinTo(r.round.n);
      if (!ctx.alive) return;
      ctx.setBal(r.demo); showResult(r.round, true);
    } catch (e) { setPhase(''); ctx.err(e); } finally { busy = false; if (ctx.alive) paintBoard(); }
  };

  // ---------- live table: the server runs the round, everyone sees the same spin ----------
  let LT = null, curRound = null, spunFor = null, shownFor = null, animating = false, sendT = 0, sending = false, dirty = false, stopped = false, pollT = 0;
  const initial = n => esc(String(n || '?').slice(0, 1).toUpperCase());
  function queueSend() { clearTimeout(sendT); sendT = setTimeout(sendBets, 220); }
  async function sendBets() {
    if (sending) { dirty = true; return; }
    sending = true;
    do {
      dirty = false;
      try { const r = await tapi('mpRlBet', { table: LV, bets: placed, rid: uid() }); ctx.setBal(r.demo); if (!dirty) LT = r.table; }
      catch (e) {
        toast(e.message, 'red');
        try { const r = await tapi('mpState', { table: LV }); LT = r.table; ctx.setBal(r.demo); placed = (LT.mine || []).map(b => ({ k: b.k, c: b.c })); keep(); paintBoard(); } catch {}
        dirty = false;
      }
    } while (dirty);
    sending = false;
  }
  function finish() {
    const T = LT; if (!T || shownFor === T.roundId || animating) return;
    shownFor = T.roundId;
    const res = T.result || { back: 0, staked: 0, lines: [] };
    showResult({ n: T.n, back: res.back, staked: res.staked, lines: res.lines }, res.staked > 0);
    busy = false; paintBoard();
  }
  function applyLive(T) {
    LT = T; RX?.feed(T);
    q('[data-lvname]').textContent = T.name;
    q('[data-lvn]').textContent = tt('l.players', { n: T.count });
    const sec = Math.ceil(T.left / 1000);
    q('[data-lvt]').textContent = T.phase === 'bet' ? tt('l.bets', { s: sec }) : T.phase === 'spin' ? tt('l.spinning') : tt('l.next', { s: sec });
    q('[data-lvt]').dataset.ph = T.phase;
    if (T.phase === 'bet' && sec <= 3 && sec > 0 && LT.tickSec !== sec && placed.length) { LT.tickSec = sec; sfx.timer(); }
    q('[data-spin]').textContent = T.phase === 'bet' ? `${sec}s` : T.phase === 'spin' ? '…' : `${sec}s`;
    ctx.rules = { min: T.min, maxTotal: T.maxTotal };
    if (T.strike || T.speed !== 'normal') ctx.rulesHtml = () => rulesHtml('roulette', ctx.rules) + rulesLive(T.strike ? 'strike' : 'speed', { min: T.min, max: T.maxTotal });
    // r36: struck numbers (multiplier table) and the statistics sheet
    const sk = q('[data-sk]');
    if (sk) { const on = T.strike && T.strikes && T.strikes.length && T.phase !== 'bet'; sk.hidden = !on; if (on) { const k = T.roundId + T.phase; if (sk.dataset.k !== k) { sk.dataset.k = k; sk.innerHTML = `<b>${tt('sk.h')}</b>${T.strikes.map(x => `<span class="sk ${colorOf(x.n)}${T.phase === 'result' && x.n === T.n ? ' hit' : ''}"><i>${x.n}</i><em>${x.m}×</em></span>`).join('')}`; } } }
    LT.stats = T.stats;
    q('[data-lvpl]').innerHTML = T.players.map(p => `<span class="lp${p.me ? ' me' : ''}" title="${esc(p.name)}"><i>${initial(p.name)}</i><b>${esc(p.name)}</b>${p.bet ? `<em>${eur(p.bet)}</em>` : ''}${p.back != null && p.back > 0 ? `<em class="w">+${eur(p.back)}</em>` : ''}</span>`).join('');
    if (T.roundId !== curRound) {                                    // a new round: the board is clear, chips come from the server
      curRound = T.roundId;
      if (T.phase === 'bet') { placed = (T.mine || []).map(b => ({ k: b.k, c: b.c })); keep(); busy = false; setPhase(''); paintBoard(); }
    }
    if (T.phase === 'spin' && spunFor !== T.roundId) {
      spunFor = T.roundId; busy = true; setPhase('spin'); paintBoard();
      if (T.spinElapsed > 1500 || reduced()) { restOn(T.n); } else { animating = true; spinTo(T.n, T.phaseMs - 600).then(() => { animating = false; if (ctx.alive && LT?.phase === 'result') finish(); }); }
    }
    if (T.phase === 'result') { if (spunFor !== T.roundId) { spunFor = T.roundId; restOn(T.n); } finish(); }
    paintLast();
  }
  async function livePoll() {
    if (stopped || !ctx.alive) return;
    try { const r = await tapi('mpState', { table: LV }); if (!sending) ctx.setBal(r.demo); applyLive(r.table); }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; return ctx.err(e); } }
    if (!stopped) pollT = setTimeout(livePoll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  if (LV) ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); clearTimeout(sendT); });
  if (LV) q('[data-stats]').onclick = () => {
    const S2 = LT?.stats; if (!S2) return toast(tt('none'));
    const pct = x => Math.round(x * 100 / S2.n) + '%', ball = ([n, c]) => `<span class="sk ${colorOf(n)}"><i>${n}</i><em>${c}×</em></span>`;
    modal(tt('st.h'), `<div class="tg-rules rl-stats"><p class="tg-note">${tt('st.sub', { n: S2.n })}</p>
      <h3>${tt('st.hot')}</h3><div class="rl-sk">${S2.hot.map(ball).join('')}</div><h3>${tt('st.cold')}</h3><div class="rl-sk">${S2.cold.map(ball).join('')}</div>
      <div class="st-bars"><p><span>${tt('red')} ${pct(S2.red)}</span><span>0 ${pct(S2.zero)}</span><span>${tt('black')} ${pct(S2.black)}</span></p><p><span>${tt('even')} ${pct(S2.even)}</span><span>${tt('odd')} ${pct(S2.odd)}</span></p><p><span>1–18 ${pct(S2.low)}</span><span>19–36 ${pct(S2.high)}</span></p></div></div>`, null, null, { vgp: true });
  };

  async function refresh() {
    S = await tapi('state', {});
    ctx.rules = { min: S.settings.roulette.min, maxTotal: S.settings.roulette.maxTotal };
    ctx.setBal(S.demo);
    if (!S.settings.roulette.on && !stage.querySelector('.tg-closed')) root.insertAdjacentHTML('afterbegin', `<div class="tg-closed">${tt('closed')}</div>`);
    if (S.rl && !placed.length) { placed = S.rl.bets.map(b => ({ k: b.k, c: b.c })); keep(); }      // the last round's chips stay on the table
    paintBoard();
    // coming back (also after leaving during a spin): the ball rests in the pocket of the last result
    if (S.rl) { last = S.rl; restOn(S.rl.n); showResult(S.rl, false); } else { setWheel(0, 0, R_TRACK); paintLast(); }
  }
  if (LV) { setWheel(0, 0, R_TRACK); paintBoard(); await livePoll(); return; }
  ctx.onRefill = () => refresh();
  await refresh();
  onVisible(ctx, () => { if (!busy) tapi('state', {}).then(s => { S = s; ctx.setBal(s.demo); }).catch(() => {}); });
}
