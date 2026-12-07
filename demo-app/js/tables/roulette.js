// European roulette (single zero). The wheel is drawn from the WHEEL table in core.js (order, colours, pocket
// positions); the server picks the pocket and settles. The ball's last frame is the pocket the server chose:
// the animation computes its end angle from that pocket and the final frame is set exactly.
import { tapi, uid, chipHtml, eur, sfx, toast, esc, tt, reduced, onVisible } from './shell.js';
import { WHEEL, colorOf, RL, betInfo, splitKey, streetKey, lineKey, cornerKey, PAYS } from './core.js';

const SEG = 360 / 37;
function wheelSvg() {
  const R1 = 150, R2 = 118, R3 = 100;
  const pt = (r, a) => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
  const sector = (i, ri, ro, cls) => { const a0 = i * SEG - SEG / 2, a1 = a0 + SEG; const [x0, y0] = pt(ro, a0), [x1, y1] = pt(ro, a1), [x2, y2] = pt(ri, a1), [x3, y3] = pt(ri, a0); return `<path class="${cls}" d="M${x0.toFixed(2)} ${y0.toFixed(2)}A${ro} ${ro} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${ri} ${ri} 0 0 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z"/>`; };
  let ring = '', pockets = '', nums = '', frets = '';
  WHEEL.forEach((n, i) => {
    ring += sector(i, R2, R1, 'sg ' + colorOf(n));
    pockets += sector(i, R3, R2, 'pk ' + colorOf(n));
    nums += `<text transform="rotate(${(i * SEG).toFixed(3)}) translate(0 ${-(R1 + R2) / 2 + 5})" class="nm">${n}</text>`;
    const [fx, fy] = pt(R1, i * SEG - SEG / 2), [gx, gy] = pt(R3, i * SEG - SEG / 2);
    frets += `<line x1="${fx.toFixed(2)}" y1="${fy.toFixed(2)}" x2="${gx.toFixed(2)}" y2="${gy.toFixed(2)}"/>`;
  });
  return `<svg class="rl-svg" viewBox="-200 -200 400 400" aria-hidden="true">
    <defs>
      <radialGradient id="rlwood" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#7a3a1c"/><stop offset=".7" stop-color="#4a200e"/><stop offset="1" stop-color="#2a1006"/></radialGradient>
      <radialGradient id="rlcone" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#8a4a26"/><stop offset=".55" stop-color="#5a2a12"/><stop offset="1" stop-color="#2e1407"/></radialGradient>
      <linearGradient id="rlgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".45" stop-color="#d9a441"/><stop offset="1" stop-color="#7a4f12"/></linearGradient>
      <radialGradient id="rlball" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e6e0d4"/><stop offset="1" stop-color="#9c9486"/></radialGradient>
    </defs>
    <circle r="196" fill="url(#rlwood)"/><circle r="190" fill="none" stroke="url(#rlgold)" stroke-width="3"/>
    <circle r="172" fill="#1a0c05"/><circle r="171" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="6"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<path class="dia" transform="rotate(${k * 45}) translate(0 -181)" d="M0 -7L4 0L0 7L-4 0Z"/>`).join('')}
    <g data-rot>
      <circle r="${R1 + 2}" fill="url(#rlgold)"/>
      ${ring}${pockets}<g class="fr">${frets}</g>${nums}
      <circle r="${R3}" fill="url(#rlcone)"/><circle r="${R3}" fill="none" stroke="url(#rlgold)" stroke-width="2.5"/>
      ${[0, 1, 2, 3].map(k => `<path transform="rotate(${k * 90})" d="M-3 -10L-3 -78Q0 -86 3 -78L3 -10Z" fill="url(#rlgold)"/>`).join('')}
      <circle r="22" fill="url(#rlgold)"/><circle r="12" fill="#c99a3d" stroke="#fff3c4" stroke-width="1.5"/><circle r="5" fill="#fff6d6"/>
    </g>
    <g data-ball><circle data-bc cx="0" cy="-160" r="7.5" fill="url(#rlball)"/></g>
  </svg>`;
}

export async function mount(ctx) {
  const { stage } = ctx;
  stage.innerHTML = `<div class="rl">
    <div class="tg-title"><h1>${tt('rl')}</h1><p data-sub><span></span>${tt('place')}<span></span></p></div>
    <div class="rl-wheel"><div class="rl-tilt">${wheelSvg()}</div><div class="rl-result" data-res hidden></div></div>
    <div class="rl-last" data-last aria-label="Last numbers"></div>
    <div class="tg-seg" role="tablist"><button role="tab" data-v="out" aria-selected="true">${tt('outside')}</button><button role="tab" data-v="num" aria-selected="false">${tt('numbers')}</button></div>
    <div class="rl-board" data-board></div>
    <div class="rl-bar">
      <div class="tg-chips sm" role="group" aria-label="Chip value">${RL.chips.map(c => `<button class="chipbtn" data-chip="${c}" aria-pressed="false" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
      <div class="rl-row"><button class="tg-btn ghost undo" data-undo><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>${tt('undo')}</button>
      <div class="rl-total"><span>${tt('total')}</span><b data-total>${eur(0)}</b></div>
      <button class="tg-btn gold spin" data-spin>${tt('spin')}</button></div>
    </div>
  </div>`;
  const q = s => stage.querySelector(s);
  const rot = q('[data-rot]'), ballG = q('[data-ball]'), ballC = q('[data-bc]');
  let S = null, view = 'out', mode = 'straight', pick = null, chip = Number(localStorage.getItem('vg-rl-chip')) || 500, busy = false, raf = 0, last = null;
  let placed = [];                                     // chips in the order they were put down (Undo takes the last)
  try { placed = JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]').filter(b => betInfo(b.k) && RL.chips.includes(b.c)); } catch {}
  ctx.onDestroy.push(() => cancelAnimationFrame(raf));
  const sum = () => placed.reduce((t, b) => t + b.c, 0);
  const byKey = () => { const m = new Map(); for (const b of placed) m.set(b.k, (m.get(b.k) || 0) + b.c); return m; };
  const keep = () => sessionStorage.setItem('vg-rl-bets', JSON.stringify(placed));

  // ---------- wheel ----------
  const setWheel = (w, b, r) => { rot.setAttribute('transform', `rotate(${w.toFixed(3)})`); ballG.setAttribute('transform', `rotate(${b.toFixed(3)})`); ballC.setAttribute('cy', (-r).toFixed(2)); };
  const restOn = n => setWheel(0, WHEEL.indexOf(n) * SEG, 109);      // ball resting in pocket n (wheel at 0)
  function spinTo(n) {
    return new Promise(done => {
      const target = WHEEL.indexOf(n) * SEG;
      if (reduced()) { restOn(n); return done(); }
      const T = 5200, w0 = 0, wTurns = 360 * 2 + 90, wF = w0 + wTurns;          // wheel turns clockwise
      const bF = wF + target;                                                    // ball ends inside pocket n
      const b0 = bF + 360 * 4;                                                   // ball runs the other way, 4 turns
      const ease = t => 1 - Math.pow(1 - t, 3), easeB = t => 1 - Math.pow(1 - t, 2.4);
      let t0 = 0, tick = 0;
      const frame = ts => {
        if (!ctx.alive) return;
        if (!t0) t0 = ts;
        const t = Math.min(1, (ts - t0) / T);
        const w = w0 + wTurns * ease(t), b = b0 + (bF - b0) * easeB(t);
        // the ball runs on the track, drops at 70% and settles into the pocket with a small bounce
        let r = 160; if (t > .68) { const u = Math.min(1, (t - .68) / .24); r = 160 - (160 - 109) * u + (u < 1 ? Math.sin(u * Math.PI * 3) * 6 * (1 - u) : 0); }
        if (t < 1) { setWheel(w, b, r); const k = Math.floor((b0 - b) / SEG); if (k !== tick && t > .3) { tick = k; sfx.wheel(); } raf = requestAnimationFrame(frame); }
        else { setWheel(wF % 360, bF % 360, 109); done(); }                       // exact final frame
      };
      raf = requestAnimationFrame(frame);
    });
  }
  function showResult(r, fresh) {
    const res = q('[data-res]'), net = r.back - r.staked, c = colorOf(r.n);
    res.hidden = false; res.className = 'rl-result ' + c;
    res.innerHTML = `<b>${r.n}</b><span>${r.n === 0 ? tt('zero') : tt(c)}</span><em class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${r.back > 0 ? tt('won', { x: eur(r.back) }) : tt('lost')}</em><small>${tt('net')} ${net > 0 ? '+' : ''}${eur(net)}</small>`;
    paintLast(); paintBoard(r);
    if (fresh) { if (r.back > 0) sfx.win(r.back >= r.staked * 5); else sfx.lose(); }
  }
  function paintLast() {
    const ns = (S?.hist || []).filter(h => h.game === 'roulette').slice(0, 10).map(h => h.detail.n);
    q('[data-last]').innerHTML = ns.map((n, i) => `<span class="${colorOf(n)}${i === 0 ? ' now' : ''}">${n}</span>`).join('');
  }

  // ---------- board ----------
  const cellPos = n => n === 0 ? { x: 50, y: 100 / 26 } : { x: ((n - 1) % 3) * 100 / 3 + 50 / 3, y: (Math.floor((n - 1) / 3) + 1) * 100 / 13 + 50 / 13 };
  function paintBoard(res) {
    const box = q('[data-board]'), m = byKey(), win = res ? new Set(res.lines.filter(l => l.win).map(l => l.k)) : null;
    const mark = k => m.get(k) ? `<span class="bchip">${chipHtml(topChip(m.get(k)), 'xs')}<i>${eur(m.get(k))}</i></span>` : '';
    if (view === 'out') {
      const cells = [['low', tt('low')], ['even', tt('even')], ['red', tt('red') + ' <span class="dm r"></span>'], ['black', tt('black') + ' <span class="dm b"></span>'], ['odd', tt('odd')], ['high', tt('high')]];
      box.innerHTML = `<div class="rl-out">${cells.map(([k, l]) => `<button class="oc ${k}${win?.has(k) ? ' win' : ''}" data-k="${k}"><span>${l}</span>${mark(k)}</button>`).join('')}</div>
        <div class="rl-out three">${[1, 2, 3].map(d => `<button class="oc${win?.has('d:' + d) ? ' win' : ''}" data-k="d:${d}"><span>${tt('d' + d)}</span>${mark('d:' + d)}</button>`).join('')}</div>
        <div class="rl-out three">${[1, 2, 3].map(c => `<button class="oc${win?.has('col:' + c) ? ' win' : ''}" data-k="col:${c}"><span>${tt('c' + c)} <small>2:1</small></span>${mark('col:' + c)}</button>`).join('')}</div>`;
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => put(b.dataset.k));
    } else {
      const modes = ['straight', 'split', 'street', 'corner', 'line'];
      const inner = [...m].filter(([k]) => !/^(n:|red|black|even|odd|low|high|d:|col:)/.test(k));
      box.innerHTML = `<div class="rl-modes" role="group">${modes.map(x => `<button data-mode="${x}" aria-pressed="${x === mode}">${tt('m.' + x)} <small>${PAYS[x]}:1</small></button>`).join('')}</div>
        <p class="rl-hint" data-hint>${tt('h.' + mode)}</p>
        <div class="rl-grid">
          <button class="nc green${win?.has('n:0') ? ' win' : ''}${res?.n === 0 ? ' hit' : ''}" data-n="0" style="grid-column:1/4">0${mark('n:0')}</button>
          ${Array.from({ length: 36 }, (_, i) => i + 1).map(n => `<button class="nc ${colorOf(n)}${win?.has('n:' + n) ? ' win' : ''}${res?.n === n ? ' hit' : ''}${pick === n ? ' pick' : ''}" data-n="${n}">${n}${mark('n:' + n)}</button>`).join('')}
          ${inner.map(([k, c]) => { const nums = betInfo(k).nums, p = nums.map(cellPos).reduce((a, b) => ({ x: a.x + b.x / nums.length, y: a.y + b.y / nums.length }), { x: 0, y: 0 }); return `<span class="combo${win?.has(k) ? ' win' : ''}" style="left:${p.x}%;top:${p.y}%" title="${k}">${chipHtml(topChip(c), 'xs')}</span>`; }).join('')}
        </div>`;
      box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; pick = null; paintBoard(); });
      box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => tapNumber(+b.dataset.n));
    }
    q('[data-total]').textContent = eur(sum());
    q('[data-undo]').disabled = !placed.length || busy;
    q('[data-spin]').disabled = !placed.length || busy;
  }
  const topChip = c => [...RL.chips].reverse().find(x => x <= c) || RL.chips[0];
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
    const L = S?.settings?.roulette || RL;
    if (sum() + chip > L.maxTotal) return toast(`Max ${eur(L.maxTotal)}`, 'red');
    placed.push({ k, c: chip }); keep(); sfx.coin(); q('[data-res]').hidden = true; paintBoard();
  }

  // ---------- controls ----------
  stage.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; stage.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-selected', String(x === b))); pick = null; paintBoard(); });
  const chipsUi = () => stage.querySelectorAll('[data-chip]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.chip === chip)));
  stage.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; localStorage.setItem('vg-rl-chip', String(chip)); sfx.click(); chipsUi(); });
  chipsUi();
  q('[data-undo]').onclick = () => { if (busy) return; placed.pop(); keep(); paintBoard(); };
  q('[data-spin]').onclick = async () => {
    if (busy || !placed.length) return;
    const L = S?.settings?.roulette || RL;
    if (sum() < L.min) return toast(`Min ${eur(L.min)}`, 'red');
    if (ctx.demo < sum()) return toast(tt('noBets'), 'red');
    busy = true; paintBoard(); q('[data-res]').hidden = true;
    stage.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });          // the wheel in view while it turns
    try {
      const r = await tapi('rlSpin', { bets: placed, k: uid() });
      ctx.setBal(r.demo - r.round.back);            // while the ball runs the balance shows only the stake gone
      last = r.round;
      S.hist = [{ game: 'roulette', id: r.round.id, at: r.round.at, stake: r.round.staked, back: r.round.back, net: r.round.back - r.round.staked, detail: { n: r.round.n } }, ...(S.hist || [])];
      await spinTo(r.round.n);
      if (!ctx.alive) return;
      ctx.setBal(r.demo); showResult(r.round, true);
    } catch (e) { ctx.err(e); } finally { busy = false; if (ctx.alive) paintBoard(last); }
  };

  async function refresh() {
    S = await tapi('state', {});
    ctx.rules = { min: S.settings.roulette.min, maxTotal: S.settings.roulette.maxTotal };
    ctx.setBal(S.demo);
    if (!S.settings.roulette.on) stage.querySelector('.rl').insertAdjacentHTML('afterbegin', `<div class="tg-closed">${tt('closed')}</div>`);
    // coming back (also after leaving during a spin): the ball rests in the pocket of the last result
    if (S.rl && !placed.length) { placed = S.rl.bets.map(b => ({ k: b.k, c: b.c })); keep(); }      // the last round's chips stay on the table
    if (S.rl) { last = S.rl; restOn(S.rl.n); showResult(S.rl, false); } else { setWheel(0, 0, 160); paintLast(); paintBoard(); }
  }
  ctx.onRefill = () => refresh();
  await refresh();
  onVisible(ctx, () => { if (!busy) tapi('state', {}).then(s => { S = s; ctx.setBal(s.demo); }).catch(() => {}); });
}
