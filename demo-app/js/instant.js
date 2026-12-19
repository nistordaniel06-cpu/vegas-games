// r36.51 Instant games: Rocket Rush (crash), Gem Mines (mines) and Gold Drop (plinko). Vegas Games originals:
// the formats are the familiar instant-game mechanics; names, art (Canva) and multiplier tables are our own.
// The server decides every round (api/_instant.js); this page only shows it. Money in cents, from the account.
import * as st from './store.js';
import { $, $$, esc, toast, go } from './ui.js';
import { tapi, eur, uid } from './tables/shell.js';
import { sfx, haptic } from './sound.js';
import { INSTANT } from './instant-cards.js';

const GROW = 0.08, mAt = ms => Math.exp(GROW * Math.max(0, ms) / 1000);
const x2 = m => 'x' + (Math.floor(m * 100) / 100).toFixed(2);
let stopAll = [];
const later = f => stopAll.push(f);
const refreshMe = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => st.api('me').catch(() => {}), 400); }; })();

function stakeBox(S) {
  return `<div class="ig-stake"><label class="lbl" for="igs">Stake</label><div class="ig-sr"><button class="ig-sb" data-st="half" aria-label="Half the stake">½</button><input id="igs" class="inp num" data-stake inputmode="decimal" value="${(S.stake / 100).toFixed(2)}"><button class="ig-sb" data-st="dbl" aria-label="Double the stake">2×</button></div>
    <div class="ig-chips">${[0.2, 1, 5, 10, 50].map(v => `<button class="chip" data-sv="${v}">€${v}</button>`).join('')}</div></div>`;
}
function wireStake(root, S, conf) {
  const inp = $('[data-stake]', root);
  const set = c => { S.stake = Math.max(conf.min, Math.min(conf.max, Math.round(c))); inp.value = (S.stake / 100).toFixed(2); try { localStorage.setItem('vg-ig-stake', String(S.stake)); } catch {} };
  root.addEventListener('click', e => { const b = e.target.closest('[data-st],[data-sv]'); if (!b || S.lock) return; if (b.dataset.sv) set(+b.dataset.sv * 100); else set(b.dataset.st === 'half' ? S.stake / 2 : S.stake * 2); sfx.click(); });
  inp.addEventListener('change', () => set(Math.round(parseFloat(String(inp.value).replace(',', '.')) * 100) || conf.min));
  return set;
}

export async function instantPage(view, id) {
  stopAll.forEach(f => f()); stopAll = [];
  const g = INSTANT.find(x => x.id === id) || INSTANT[0];
  view.innerHTML = `<div class="ig ig-${g.id}"><div class="ig-top"><a class="ig-back" href="#/casino" aria-label="Back to the casino">‹</a><h1>${esc(g.name)}</h1><span class="ig-bal num" data-bal>…</span></div>
    <div data-igbody><p class="muted" style="text-align:center;padding:40px 0">Loading…</p></div></div>`;
  let s;
  try { s = await tapi('inState', { game: g.id }); } catch (e) { $('[data-igbody]', view).innerHTML = `<div class="card" style="text-align:center"><p>${esc(e.message)}</p><a class="btn btn-gold" href="#/casino">Back</a></div>`; return; }
  const setBal = c => { const b = $('[data-bal]', view); if (b) b.textContent = eur(c); };
  setBal(s.balance);
  if (!s.conf.on[g.id]) { $('[data-igbody]', view).innerHTML = `<div class="card" style="text-align:center"><p>${esc(g.name)} is closed right now.</p><a class="btn btn-gold" href="#/casino">Back</a></div>`; return; }
  let saved = 100; try { saved = +localStorage.getItem('vg-ig-stake') || 100; } catch {}
  const S = { stake: Math.max(s.conf.min, Math.min(s.conf.max, saved)), lock: false };
  const body = $('[data-igbody]', view);
  ({ crash, mines, plinko })[g.id](body, s, S, setBal);
  body.insertAdjacentHTML('beforeend', `<details class="card ig-rules"><summary>How to play</summary>${RULES[g.id]}<p class="muted">Stakes €${(s.conf.min / 100).toFixed(2)}–€${(s.conf.max / 100).toFixed(2)} · biggest win of one round ${eur(s.conf.maxWin)}. Every result is decided by the server's random number generator when you play.</p></details>
    <div class="card ig-hist"><h2>Your last rounds</h2><div data-hist>${histHtml(s.hist)}</div></div>`);
}
const RULES = {
  crash: '<p>Place a stake and the rocket launches. The multiplier climbs from x1.00 until the rocket flies away at a random moment. Tap <b>Cash out</b> before that to win your stake times the multiplier. If the rocket flies away first, the stake is lost. Set <b>Auto cash-out</b> to collect automatically at a chosen multiplier.</p>',
  mines: '<p>Choose how many bombs hide under the 25 tiles and place a stake. Each gem you find raises the multiplier; more bombs mean bigger steps. Tap <b>Cash out</b> whenever you like. Hit a bomb and the stake is lost.</p>',
  plinko: '<p>Pick 8, 12 or 16 rows and a risk level, then drop the ball. It bounces left or right at every row and lands in one slot; you win your stake times that slot\'s multiplier. Higher risk: bigger edges, smaller middle.</p>'
};
const histHtml = h => (h || []).length ? `<table class="ig-ht"><tbody>${h.slice(0, 10).map(r => `<tr><td>${new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</td><td class="num">${eur(r.stake)}</td><td>${r.game === 'crash' ? (r.detail.out ? x2(r.detail.out) : `flew at ${x2(r.detail.cp)}`) : r.game === 'mines' ? `${r.detail.gems} gem${r.detail.gems === 1 ? '' : 's'} · ${r.detail.m} bomb${r.detail.m === 1 ? '' : 's'}` : `${x2(r.detail.mult)} · ${r.detail.rows} rows`}</td><td class="num ${r.back > r.stake ? 'ig-w' : ''}">${r.back ? '+' + eur(r.back) : '—'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No rounds yet.</p>';
async function reHist(root, game) { try { const s = await tapi('inState', { game }); const h = $('[data-hist]', root.parentNode); if (h) h.innerHTML = histHtml(s.hist); } catch {} }
const err = e => { toast(e.message, 'red'); if (e.status === 401) go('#/auth?next=' + encodeURIComponent(location.hash)); };

// ===================== Rocket Rush =====================
function crash(root, s, S, setBal) {
  root.innerHTML = `<div class="cr-recent" data-recent aria-label="Recent flights"></div>
    <div class="cr-sky"><canvas data-cv width="720" height="450" aria-hidden="true"></canvas><div class="cr-m num" data-m aria-live="off">x1.00</div><div class="cr-msg" data-msg>Place a stake to launch</div></div>
    <div class="card ig-ctl">${stakeBox(S)}
      <div class="ig-auto"><button class="switch" role="switch" data-auto aria-checked="false" aria-label="Auto cash-out"></button><label for="iga">Auto cash-out at x</label><input id="iga" class="inp num" data-autov inputmode="decimal" value="2.00" style="width:84px"></div>
      <button class="btn btn-gold btn-block ig-go" data-go>BET</button></div>`;
  const cv = $('[data-cv]', root), cx = cv.getContext('2d'), mEl = $('[data-m]', root), msg = $('[data-msg]', root), btn = $('[data-go]', root);
  const bg = new Image(); bg.src = '/assets/instant/crash-bg.webp';
  const rk = new Image(); rk.src = '/assets/instant/rocket.webp';
  wireStake(root, S, s.conf);
  $('[data-auto]', root).onclick = e => { const b = e.currentTarget; b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); };
  let R = s.crash && !s.crash.done ? s.crash : null, t0 = 0, poll = 0, raf = 0, endM = 0, gone = false, busy = false;
  const recent = list => { $('[data-recent]', root).innerHTML = (list || []).slice(0, 14).map(v => `<span class="cr-p ${v >= 10 ? 'hi' : v >= 2 ? 'md' : 'lo'}">${x2(v)}</span>`).join('') || '<span class="muted">Your recent flights show here</span>'; };
  recent(s.recent);
  const W = cv.width, H = cv.height;
  function draw(ms, m) {
    cx.clearRect(0, 0, W, H);
    if (bg.complete) cx.drawImage(bg, 0, (bg.height - bg.width * H / W) * 0.75, bg.width, bg.width * H / W, 0, 0, W, H);
    if (ms <= 0) return;
    // the curve: x = time (rescaled as it grows), y = multiplier
    const sec = Math.max(8, ms / 1000 * 1.15), top = Math.max(2, m * 1.2);
    const px = t => 40 + (W - 120) * (t / sec), py = v => H - 40 - (H - 110) * ((v - 1) / (top - 1));
    cx.beginPath(); cx.moveTo(px(0), py(1));
    const n = 60; for (let i = 1; i <= n; i++) { const t = ms / 1000 * i / n; cx.lineTo(px(t), py(Math.exp(GROW * t))); }
    const ex = px(ms / 1000), ey = py(m);
    const grd = cx.createLinearGradient(0, H, 0, 0); grd.addColorStop(0, 'rgba(255,190,60,.05)'); grd.addColorStop(1, 'rgba(255,200,80,.35)');
    cx.lineWidth = 5; cx.strokeStyle = gone ? '#ff5a5a' : '#ffd35c'; cx.shadowColor = '#ffb000'; cx.shadowBlur = 14; cx.stroke(); cx.shadowBlur = 0;
    cx.lineTo(ex, H - 40); cx.lineTo(px(0), H - 40); cx.closePath(); cx.fillStyle = grd; cx.fill();
    if (rk.complete && !gone) { const sl = Math.atan2(-(py(m) - py(m / 1.02)), 8); cx.save(); cx.translate(ex, ey); cx.rotate(-sl * 0.6 + 0.15); cx.drawImage(rk, -46, -46, 92, 92); cx.restore(); }
  }
  bg.onload = () => draw(0, 1);
  const label = () => { btn.classList.remove('cash'); btn.disabled = false; btn.textContent = `BET ${eur(S.stake)}`; };
  root.addEventListener('click', e => { if (e.target.closest('[data-st],[data-sv]') && !R) setTimeout(label, 0); });
  label();
  function frame() {
    const ms = performance.now() - t0;
    if (!R) return;
    if (ms < 0) { msg.textContent = `Launching in ${Math.ceil(-ms / 1000)}…`; mEl.textContent = 'x1.00'; draw(0, 1); raf = requestAnimationFrame(frame); return; }
    const m = mAt(ms); msg.textContent = R.auto ? `Auto cash-out at ${x2(R.auto)}` : '';
    mEl.textContent = x2(m); mEl.className = 'cr-m num' + (m >= 2 ? ' up' : '');
    btn.textContent = `CASH OUT ${eur(Math.floor(R.stake * Math.floor(m * 100) / 100))}`;
    draw(ms, m); raf = requestAnimationFrame(frame);
  }
  function start(r, serverNow) {
    R = r; gone = false; S.lock = true; t0 = performance.now() - r.el; btn.classList.add('cash'); btn.disabled = false;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    clearInterval(poll); poll = setInterval(async () => { if (busy) return; try { const j = await tapi('crPoll'); if (j.round?.done) finish(j); } catch {} }, 600);
    sfx.rlLaunch?.();
  }
  function finish(j) {
    clearInterval(poll); cancelAnimationFrame(raf);
    const r = j.round; R = null; S.lock = false; setBal(j.balance); recent(j.recent);
    const ms = Math.log(r.cp) / GROW * 1000;
    if (r.out) { mEl.textContent = x2(r.out); mEl.className = 'cr-m num win'; msg.innerHTML = `You cashed out at ${x2(r.out)}: <b>+${eur(r.back)}</b><br><small>The rocket flew away at ${x2(r.cp)}</small>`; sfx.win?.(); haptic('medium'); }
    else { gone = true; draw(ms, r.cp); mEl.textContent = x2(r.cp); mEl.className = 'cr-m num lost'; msg.textContent = r.cp <= 1 ? 'The rocket exploded at launch' : `Flew away at ${x2(r.cp)}`; sfx.bust?.(); }
    label(); refreshMe(); reHist(root, 'crash');
  }
  btn.onclick = async () => {
    if (busy) return; busy = true;
    try {
      if (R) { const j = await tapi('crCash'); if (j.round?.done) finish(j); }
      else {
        const on = $('[data-auto]', root).getAttribute('aria-checked') === 'true', av = parseFloat(String($('[data-autov]', root).value).replace(',', '.'));
        const j = await tapi('crBet', { stake: S.stake, auto: on ? av : 0, k: uid() }); setBal(j.balance); sfx.chip?.(); start(j.round, j.now);
      }
    } catch (e) { err(e); } finally { busy = false; }
  };
  if (R) start(R);
  later(() => { clearInterval(poll); cancelAnimationFrame(raf); });
}

// ===================== Gem Mines =====================
function mines(root, s, S, setBal) {
  let M = s.mines, nb = (M && !M.done ? M.m : +(localStorage.getItem('vg-ig-mines') || 3)) || 3, busy = false;
  root.innerHTML = `<div class="mn-info"><span>Next gem <b class="num" data-next>—</b></span><span>Win now <b class="num" data-now>—</b></span></div>
    <div class="mn-grid" data-grid role="grid" aria-label="Mines board">${Array.from({ length: 25 }, (_, i) => `<button class="mn-c" data-c="${i}" aria-label="Tile ${i + 1}"><img src="/assets/instant/m-tile.webp" alt="" draggable="false"></button>`).join('')}</div>
    <div class="card ig-ctl">${stakeBox(S)}
      <div class="mn-bombs"><label class="lbl" for="mnb">Bombs</label><div class="ig-sr"><button class="ig-sb" data-nb="-1" aria-label="Fewer bombs">−</button><input id="mnb" class="inp num" data-nbv value="${nb}" inputmode="numeric"><button class="ig-sb" data-nb="1" aria-label="More bombs">+</button></div>
        <div class="ig-chips">${[1, 3, 5, 10, 24].map(v => `<button class="chip" data-nbq="${v}">${v}</button>`).join('')}</div></div>
      <button class="btn btn-gold btn-block ig-go" data-go>BET</button></div>`;
  wireStake(root, S, s.conf);
  const grid = $('[data-grid]', root), btn = $('[data-go]', root), nbv = $('[data-nbv]', root);
  const setNb = v => { if (M && !M.done) return; nb = Math.max(1, Math.min(24, Math.round(v) || 1)); nbv.value = nb; try { localStorage.setItem('vg-ig-mines', String(nb)); } catch {} paint(); };
  root.addEventListener('click', e => { const a = e.target.closest('[data-nb]'), q = e.target.closest('[data-nbq]'); if (a) setNb(nb + +a.dataset.nb); if (q) setNb(+q.dataset.nbq); if (e.target.closest('[data-st],[data-sv]')) setTimeout(paint, 0); });
  nbv.onchange = () => setNb(+nbv.value);
  const mult = (m, k) => { let x = 0.97; for (let i = 0; i < k; i++) x *= (25 - i) / (25 - m - i); return Math.floor(x * 100 + 1e-9) / 100; };
  function paint() {
    const live = M && !M.done;
    S.lock = !!live; nbv.disabled = !!live;
    $$('.mn-c', grid).forEach((c, i) => {
      const open = M?.open.includes(i), bomb = M?.done && M.bombs?.includes(i), hit = M?.hit === i;
      c.className = 'mn-c' + (open ? ' gem' : '') + (bomb ? ' bomb' : '') + (hit ? ' hit' : '') + (M?.done && !open && !bomb ? ' dim' : '');
      c.querySelector('img').src = `/assets/instant/m-${open ? 'gem' : bomb ? 'bomb' : M?.done ? 'gem' : 'tile'}.webp`;
      c.disabled = !live || open;
    });
    const k = M ? M.open.length : 0, m = live ? M.m : nb;
    $('[data-next]', root).textContent = k < 25 - m ? x2(mult(m, k + (live ? 1 : 1))) : '—';
    $('[data-now]', root).textContent = live && k ? eur(Math.floor(M.stake * M.mult)) : '—';
    btn.textContent = live ? (k ? `CASH OUT ${eur(Math.floor(M.stake * M.mult))}` : 'Pick a tile') : `BET ${eur(S.stake)}`;
    btn.disabled = !!live && !k; btn.classList.toggle('cash', !!live);
  }
  paint();
  btn.onclick = async () => {
    if (busy) return; busy = true;
    try {
      if (M && !M.done) { const j = await tapi('mnCash'); M = j.round; setBal(j.balance); sfx.win?.(); haptic('medium'); toast(`Cashed out: +${eur(M.back)}`); refreshMe(); reHist(root, 'mines'); }
      else { const j = await tapi('mnStart', { stake: S.stake, m: nb, k: uid() }); M = j.round; setBal(j.balance); sfx.chip?.(); }
      paint();
    } catch (e) { err(e); } finally { busy = false; }
  };
  grid.onclick = async e => {
    const c = e.target.closest('[data-c]'); if (!c || busy || !M || M.done) return; busy = true; c.classList.add('wait');
    try {
      const j = await tapi('mnPick', { cell: +c.dataset.c }); M = j.round; setBal(j.balance);
      if (M.done && M.hit >= 0) { sfx.bust?.(); haptic('heavy'); } else if (M.done) { sfx.win?.(); toast(`All gems found: +${eur(M.back)}`); } else sfx.coin?.();
      if (M.done) { refreshMe(); reHist(root, 'mines'); }
      paint();
    } catch (er) { err(er); } finally { busy = false; c.classList.remove('wait'); }
  };
}

// ===================== Gold Drop =====================
function plinko(root, s, S, setBal) {
  const T = s.tables;
  let rows = +(localStorage.getItem('vg-ig-rows') || 12), risk = localStorage.getItem('vg-ig-risk') || 'med', balls = [], raf = 0, hitSlot = -1, hitAt = 0, pend = 0, lastBal = s.balance;
  if (!T[rows]) rows = 12; if (!T[rows][risk]) risk = 'med';
  root.innerHTML = `<div class="pl-board"><canvas data-cv width="720" height="640" aria-hidden="true"></canvas></div>
    <div class="card ig-ctl">${stakeBox(S)}
      <div class="pl-opts"><div><span class="lbl">Rows</span><div class="seg2">${[8, 12, 16].map(r => `<button class="chip" data-rows="${r}">${r}</button>`).join('')}</div></div>
        <div><span class="lbl">Risk</span><div class="seg2">${[['low', 'Low'], ['med', 'Medium'], ['high', 'High']].map(([k, l]) => `<button class="chip" data-risk="${k}">${l}</button>`).join('')}</div></div></div>
      <button class="btn btn-gold btn-block ig-go" data-go>DROP</button><p class="muted pl-last" data-last aria-live="polite"></p></div>`;
  wireStake(root, S, s.conf);
  const cv = $('[data-cv]', root), cx = cv.getContext('2d'), W = cv.width, H = cv.height, btn = $('[data-go]', root);
  const geo = () => { const gap = Math.min(56, (W - 24) / (rows + 1.6)), top = 46, rowH = (H - 120) / rows; return { gap, top, rowH }; };
  const pegX = (r, i) => W / 2 + (i - r / 2) * geo().gap;
  const col = v => v >= 10 ? '#ff3b30' : v >= 3 ? '#ff8a1e' : v >= 1 ? '#f2b632' : '#7a5b2a';
  const mark = () => { $$('[data-rows]', root).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rows === rows))); $$('[data-risk]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.risk === risk))); btn.textContent = `DROP ${eur(S.stake)}`; };
  root.addEventListener('click', e => {
    const r = e.target.closest('[data-rows]'), k = e.target.closest('[data-risk]');
    if ((r || k) && balls.length) { toast('Wait for the balls to land.', 'red'); return; }
    if (r) { rows = +r.dataset.rows; localStorage.setItem('vg-ig-rows', rows); } if (k) { risk = k.dataset.risk; localStorage.setItem('vg-ig-risk', risk); }
    if (e.target.closest('[data-st],[data-sv],[data-rows],[data-risk]')) setTimeout(() => { mark(); draw(); }, 0);
  });
  function draw() {
    const { gap, top, rowH } = geo(), tab = T[rows][risk];
    cx.clearRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) for (let i = 0; i <= r + 2; i++) {
      const x = W / 2 + (i - (r + 2) / 2) * gap, y = top + r * rowH;
      cx.beginPath(); cx.arc(x, y, Math.max(4, gap * 0.13), 0, 7); cx.fillStyle = '#f7d77a'; cx.shadowColor = '#ffcc55'; cx.shadowBlur = 6; cx.fill(); cx.shadowBlur = 0;
    }
    const sy = top + rows * rowH - 6, sw = gap - 4;
    tab.forEach((v, i) => {
      const x = W / 2 + (i - rows / 2) * gap, lift = i === hitSlot && performance.now() - hitAt < 400 ? 6 : 0;
      cx.fillStyle = col(v); cx.beginPath(); cx.roundRect(x - sw / 2, sy + 4 + lift, sw, 44, 7); cx.fill();
      cx.fillStyle = v >= 1 ? '#2a0c00' : '#f4e3c0'; cx.font = `700 ${Math.round(Math.min(24, gap * 0.52))}px Oswald, Impact, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(v >= 1000 ? v / 1000 + 'K' : String(v), x, sy + 26 + lift);
    });
    for (const b of balls) { cx.beginPath(); cx.arc(b.x, b.y, Math.max(6, gap * 0.2), 0, 7); const g = cx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, 12); g.addColorStop(0, '#fff6c8'); g.addColorStop(1, '#d99a17'); cx.fillStyle = g; cx.fill(); }
  }
  function anim() {
    const now = performance.now(), { top, rowH } = geo();
    for (const b of balls) {
      const step = 230, t = (now - b.t0) / step, k = Math.floor(t), f = t - k;
      if (k >= b.path.length) { b.done = true; continue; }
      let pos = 0; for (let i = 0; i < k; i++) pos += b.path[i];
      const x0 = pegX(k, pos) , x1 = pegX(k + 1, pos + b.path[k]);
      b.x = x0 + (x1 - x0) * f; b.y = top - 20 + (k + f) * rowH - Math.sin(f * Math.PI) * rowH * 0.35;
      if (k !== b.k) { b.k = k; if (k > 0) sfx.tick?.(); }
    }
    for (const b of balls.filter(x => x.done)) { hitSlot = b.slot; hitAt = now; pend -= b.back; setBal(lastBal - pend); $('[data-last]', root).textContent = `${x2(b.mult)} · ${b.back ? '+' + eur(b.back) : 'no win'}`; if (b.mult >= 1) sfx.coin?.(); refreshMe(); }
    if (balls.some(x => x.done)) { balls = balls.filter(x => !x.done); if (!balls.length) reHist(root, 'plinko'); }
    draw(); raf = balls.length || now - hitAt < 450 ? requestAnimationFrame(anim) : 0;
  }
  let inflight = 0;
  btn.onclick = async () => {
    if (inflight >= 3) return; inflight++;
    try { const j = await tapi('plDrop', { stake: S.stake, rows, risk }); const r = j.round; balls.push({ path: r.path, slot: r.slot, mult: r.mult, back: r.back, t0: performance.now(), x: W / 2, y: 0, k: -1 }); lastBal = j.balance; pend += r.back; setBal(lastBal - pend); sfx.ballDrop?.(); if (!raf) raf = requestAnimationFrame(anim); }
    catch (e) { err(e); } finally { inflight--; }
  };
  mark(); draw();
  later(() => cancelAnimationFrame(raf));
}
export const stopInstant = () => { stopAll.forEach(f => f()); stopAll = []; };
