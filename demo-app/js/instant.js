// r36.52 Instant games, full screen on one page (no scrolling), art from Canva:
//  • Rocket Rush: one shared round for everyone online (players list, bails on the curve, Manual / Auto, Bail)
//  • Mine Field: step-by-step minesweeper on a grass field, 12 rows of 5 tiles, 1-3 bombs a row, Collect any time
//  • Gold Drop: plinko with 8-16 lines, Low / Normal / High risk, round PLAY button, Manual / Auto
// The server decides every round (api/_instant.js); this page only shows it. Money in cents, from the account.
import { lang } from './i18n.js';
import * as st from './store.js';
import { $, $$, esc, toast, go } from './ui.js';
import { tapi, eur, uid } from './tables/shell.js';
import { sfx, haptic } from './sound.js';
import { INSTANT } from './instant-cards.js';
import { winFx, lookCss } from './instant-fx.js';

const GROW = 0.08, mAt = ms => Math.exp(GROW * Math.max(0, ms) / 1000), msFor = m => Math.log(m) / GROW * 1000;
export const x2 = m => (Math.floor(m * 100) / 100).toFixed(2) + 'x';
let stopAll = [];
import * as LK from './likes.js';
export const onLeave = f => stopAll.push(f);
const later = f => stopAll.push(f);
const refreshMe = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => st.api('me').catch(() => {}), 500); }; })();
const err = e => { toast(e.message, 'red'); if (e.status === 401) go('#/auth?next=' + encodeURIComponent(location.hash)); };
const sv = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };
const ld = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };

export const stopInstant = () => { stopAll.forEach(f => f()); stopAll = []; document.documentElement.classList.remove('igopen'); };

export async function instantPage(view, id) {
  stopInstant();
  const g = INSTANT.find(x => x.id === id) || INSTANT[0], own = ['crash', 'mines', 'plinko'].includes(g.id); let X = null;
  document.documentElement.classList.add('igopen');
  view.innerHTML = `<div class="igx ig-${g.id}" data-ig><div class="igx-top"><a class="igx-back" href="#/casino" aria-label="Back to the casino">‹</a><b class="igx-t">${esc(g.name)}</b><span class="igx-bal num" data-bal>…</span><button class="igx-i" data-help aria-label="How to play and your last rounds">?</button></div><div class="igx-body" data-body></div></div>`;
  const root = $('[data-ig]', view), body = $('[data-body]', root);
  const setBal = c => { const b = $('[data-bal]', root); if (b && c != null) b.textContent = eur(c); };
  let s;
  try { [s, X] = await Promise.all([tapi('inState', { game: g.id }), own ? null : import(g.id === 'kenolive' ? './instant5.js' : ['derby', 'rbingo', 'reddog', 'stud'].includes(g.id) ? './instant4.js' : ['dt', 'tcp', 'scratch', 'bingo'].includes(g.id) ? './instant3.js' : './instant2.js').then(async m => (await m.load(), m))]); } catch (e) { body.innerHTML = `<div class="igx-msg"><p>${esc(e.message)}</p><a class="btn btn-gold" href="#/casino">Back</a></div>`; if (e.status === 401) go('#/auth?next=' + encodeURIComponent(location.hash)); return; }
  await lookCss(); if (!root.isConnected) return;
  setBal(s.balance);
  const mid = { mines: s.mines && !s.mines.done, jacks: s.vp && !s.vp.done, deuces: s.vp && !s.vp.done, hilo: s.hl, tcp: s.tc, reddog: s.rd, stud: s.sd }[g.id];   // r37.15: an open round can be finished in a hidden game
  if (!s.conf.on[g.id] && !mid) { body.innerHTML = `<div class="igx-msg"><p>${esc(g.name)} is closed right now.</p><a class="btn btn-gold" href="#/casino">Back</a></div>`; return; }
  const S = { stake: Math.max(s.conf.min, Math.min(s.conf.max, +ld('vg-ig-stake', 100) || 100)), conf: s.conf };
  $('[data-help]', root).onclick = async () => {
    let h = s.hist; try { h = (await tapi('inState', { game: g.id })).hist; } catch {}
    const m = document.createElement('div'); m.className = 'igx-sheet'; m.innerHTML = `<div class="igx-sh"><button class="igx-x" aria-label="Close">×</button><h2>How to play</h2>${X ? X.RULES2[g.id]() : (lang() === 'ro' ? RULES_RO : RULES)[g.id]}<p class="muted">Stakes ${eur(s.conf.min)}–${eur(s.conf.max)} · biggest win of one round ${eur(s.conf.maxWin)}. Every result is decided by the server's random number generator.</p><h2>Your last rounds</h2>${histHtml(h, X)}</div>`;
    m.querySelector('.igx-sh').insertAdjacentHTML('beforeend', LK.likeRow('in:' + g.id)); LK.likeWire(m); root.appendChild(m); m.onclick = e => { if (e.target === m || e.target.closest('.igx-x')) m.remove(); };
  };
  (X ? X.SCREENS[g.id] : { crash: rocket, mines: field, plinko: drop }[g.id])(body, s, S, setBal);
}
const RULES_RO = {
  crash: '<p>Toți cei conectați zboară în aceeași rundă. Pui miza cât se pregătește racheta de lansare (sau în timpul zborului, pentru runda următoare). Multiplicatorul urcă de la 1.00x până când racheta zboară, într-un moment la întâmplare. Apasă <b>Ieși</b> înainte ca să câștigi miza înmulțită cu multiplicatorul. La <b>Auto</b> ieși singur la multiplicatorul ales. Înainte de lansare poți anula miza.</p>',
  mines: '<p>Alegi 1, 2 sau 3 bombe pe rând și apeși <b>Start</b>. Pășești pe o placă din rândul următor: fără bombă mergi mai departe și multiplicatorul crește. <b>Încasează</b> oricând vrei. Dacă pici pe o bombă, miza e pierdută. La ultimul dintre cele 12 rânduri iei multiplicatorul maxim.</p>',
  plinko: '<p>Alegi între 8 și 16 linii și riscul, apoi apeși <b>Joacă</b>. Bila sare la stânga sau la dreapta pe fiecare linie și cade într-o căsuță; câștigi miza înmulțită cu acea căsuță. Risc mare: margini mai mari, mijloc mai mic. <b>Auto</b> lasă bilele una după alta până apeși Oprește.</p>'
};
const RULES = {
  crash: '<p>Everyone online flies in the same round. Place a wager while the rocket is preparing for launch (or during a flight, for the next round). The multiplier climbs from 1.00x until the rocket flies away at a random moment. Tap <b>Bail</b> before that to win your wager times the multiplier. In <b>Auto</b>, you bail automatically at the multiplier you choose. Before launch you can cancel your wager.</p>',
  mines: '<p>Choose 1, 2 or 3 bombs a row and press <b>Start</b>. Step onto one tile in the next row: no bomb and you move on and the multiplier grows. <b>Collect</b> whenever you like. Step on a bomb and the stake is lost. Reach the last of the 12 rows to collect the top multiplier.</p>',
  plinko: '<p>Pick 8 to 16 lines and a risk level, then press <b>Play</b>. The ball bounces left or right on every line and lands in one box; you win your bet times that box. High risk: bigger edges, smaller middle. <b>Auto</b> drops balls one after another until you press Stop.</p>'
};
const histHtml = (h, X) => (h || []).length ? `<table class="ig-ht"><tbody>${h.slice(0, 12).map(r => `<tr><td>${new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</td><td class="num">${eur(r.stake)}</td><td>${X ? X.detail(r) : r.game === 'crash' ? (r.detail.out ? 'bailed ' + x2(r.detail.out) : `flew at ${x2(r.detail.cp)}`) : r.game === 'mines' ? `${r.detail.steps ?? r.detail.gems ?? 0} step${(r.detail.steps ?? 0) === 1 ? '' : 's'} · ${r.detail.b ?? r.detail.m} bomb${(r.detail.b ?? r.detail.m) === 1 ? '' : 's'}` : `${x2(r.detail.mult)} · ${r.detail.rows} lines`}</td><td class="num ${r.back > r.stake ? 'ig-w' : ''}">${r.back ? '+' + eur(r.back) : '—'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No rounds yet.</p>';
export function betRow(S, onChange) {
  const html = `<div class="igx-bet"><button class="igx-sb" data-bv="min">Min</button><button class="igx-sb" data-bv="-" aria-label="Lower bet">−</button><span class="igx-bv"><small>Bet</small><b class="num" data-bvv>${eur(S.stake)}</b></span><button class="igx-sb" data-bv="+" aria-label="Raise bet">+</button><button class="igx-sb" data-bv="max">Max</button></div>`;
  const STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
  const wire = root => root.addEventListener('click', e => {
    const b = e.target.closest('[data-bv]'); if (!b || S.lock) return;
    const v = b.dataset.bv, c = S.conf, cur = S.stake;
    const n = v === 'min' ? c.min : v === 'max' ? c.max : v === '+' ? (STEPS.find(x => x > cur) ?? c.max) : ([...STEPS].reverse().find(x => x < cur) ?? c.min);
    S.stake = Math.max(c.min, Math.min(c.max, n)); sv('vg-ig-stake', S.stake);
    $$('[data-bvv]', root).forEach(x => x.textContent = eur(S.stake)); sfx.click(); onChange?.();
  });
  return { html, wire };
}

// ===================== Rocket Rush (shared rounds) =====================
function rocket(root, s, S, setBal) {
  const B = betRow(S, () => paintBtn());
  root.innerHTML = `<div class="rr-hist" data-rh aria-label="Last rounds"></div>
    <div class="rr-sky"><canvas data-cv aria-hidden="true"></canvas>
      <div class="rr-pl" data-pl aria-label="Players this round"></div>
      <div class="rr-c"><small data-info></small><b class="num" data-m>—</b><span data-sub></span></div></div>
    <div class="rr-ctl"><div class="rr-tabs" role="tablist"><button role="tab" data-mode="manual">Manual</button><button role="tab" data-mode="auto">Auto</button></div>
      ${B.html}<div class="rr-auto" data-autorow><label for="rra">Auto bail at</label><button class="igx-sb" data-av="-" aria-label="Lower">−</button><input id="rra" class="inp num" data-autov inputmode="decimal" value="${ld('vg-rr-auto', '2.00')}"><button class="igx-sb" data-av="+" aria-label="Higher">+</button></div>
      <button class="btn btn-gold igx-go" data-go>PLACE WAGER</button></div>`;
  B.wire(root);
  const cv = $('[data-cv]', root), cx = cv.getContext('2d'), sky = $('.rr-sky', root);
  const bg = new Image(); bg.src = '/assets/instant/crash-scene.webp';
  const rk = new Image(); rk.src = '/assets/instant/rocket.webp';
  const boom = new Image(); boom.src = '/assets/instant/boom.webp';
  const logo = new Image(); logo.src = '/img/logo-sm.webp';
  let mode = ld('vg-rr-mode', 'manual'), st0 = null, off = 0, my = null, busy = false, raf = 0, poll = 0, lastPhase = '', W = 0, H = 0, dpr = 1;
  const setMode = m => { mode = m; sv('vg-rr-mode', m); $$('[data-mode]', root).forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === m))); $('[data-autorow]', root).hidden = m !== 'auto'; };
  setMode(mode);
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-mode]'); if (t && !(my && !my.done)) setMode(t.dataset.mode);
    const a = e.target.closest('[data-av]'); if (a) { const i = $('[data-autov]', root); let v = parseFloat(String(i.value).replace(',', '.')) || 2; v = a.dataset.av === '+' ? (v < 2 ? v + 0.1 : v < 10 ? v + 0.5 : v + 5) : (v <= 2 ? v - 0.1 : v <= 10 ? v - 0.5 : v - 5); i.value = Math.max(1.01, Math.min(10000, v)).toFixed(2); sv('vg-rr-auto', i.value); }
  });
  $('[data-autov]', root).onchange = e => { const v = Math.max(1.01, Math.min(10000, parseFloat(String(e.target.value).replace(',', '.')) || 2)); e.target.value = v.toFixed(2); sv('vg-rr-auto', e.target.value); };
  const size = () => { const r = sky.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = Math.max(200, r.width); H = Math.max(160, r.height); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  size(); const ro = new ResizeObserver(size); ro.observe(sky); later(() => ro.disconnect());
  const T = () => Date.now() + off;
  const btn = $('[data-go]', root);
  function paintBtn() {
    const R = st0?.round, t = T();
    btn.classList.remove('bail', 'cancel'); btn.disabled = false;
    if (my && !my.done && R && my.n === R.n && R.phase === 'fly' && t >= R.launch) { const m = Math.floor(mAt(t - R.launch) * 100) / 100; btn.classList.add('bail'); btn.innerHTML = `BAIL <span class="num">${eur(Math.floor(my.stake * m))}</span>`; return; }
    if (my && !my.done) { btn.classList.add('cancel'); btn.innerHTML = `CANCEL <small>${my.n === R?.n ? 'wager' : 'waiting for next round'}</small>`; return; }
    btn.innerHTML = R && R.phase !== 'bet' ? `PLACE WAGER <small>next round · ${eur(S.stake)}</small>` : `PLACE WAGER <small class="num">${eur(S.stake)}</small>`;
  }
  function plist() {
    const R = st0?.round, t = T(), m = R?.phase === 'fly' ? mAt(t - R.launch) : R?.phase === 'end' ? R.cp : 1;
    const L = (st0?.bets || []).map(b => ({ ...b, bailed: b.out || (b.auto && R?.phase !== 'bet' && b.auto <= m && (R.phase === 'fly' || b.auto <= R.cp) ? b.auto : 0) }));
    L.sort((a, b) => b.stake - a.stake);
    $('[data-pl]', root).innerHTML = L.length ? L.slice(0, 14).map(b => `<div class="${b.me ? 'me ' : ''}${b.bailed ? 'ok' : R?.phase === 'end' ? 'lost' : ''}"><span>${esc(b.me ? 'You' : b.nm)}</span><span class="num">${eur(b.stake)}</span><span class="num">${b.bailed ? x2(b.bailed) : ''}</span></div>`).join('') + (L.length > 14 ? `<div class="more">+${L.length - 14} more</div>` : '') : '<div class="none">No wagers yet</div>';
    return L;
  }
  function axes(sec, top, padL, padB, padR, padT) {
    cx.font = '600 10px Manrope, sans-serif'; cx.fillStyle = 'rgba(255,240,210,.7)'; cx.strokeStyle = 'rgba(255,230,180,.12)'; cx.lineWidth = 1;
    const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000], sy = steps.find(v => (top - 1) / v <= 6) || 5000;
    cx.textAlign = 'right';
    for (let v = 1; v <= top + 1e-9; v += sy) { const y = H - padB - (H - padB - padT) * ((v - 1) / (top - 1)); cx.beginPath(); cx.moveTo(padL, y); cx.lineTo(W - padR + 4, y); cx.stroke(); cx.fillText(v.toFixed(v < 10 ? 2 : 0) + 'x', W - 4, y + 3); }
    const sx = [1, 2, 5, 10, 20, 30, 60].find(v => sec / v <= 6) || 60; cx.textAlign = 'center';
    for (let q = 0; q <= sec; q += sx) { const x = padL + (W - padL - padR) * (q / sec); cx.fillText(q + 's', x, H - 6); }
  }
  function draw() {
    const R = st0?.round; if (!R) return;
    const t = T(), ph = R.phase;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    if (bg.complete && bg.naturalWidth) { const sc = Math.max(W / bg.width, H / bg.height); cx.drawImage(bg, (W - bg.width * sc) / 2, H - bg.height * sc, bg.width * sc, bg.height * sc); }
    if (logo.complete && logo.naturalWidth) { const lw = Math.min(W * 0.62, 300), lh = lw * logo.height / logo.width; cx.globalAlpha = ph === 'bet' ? 0.9 : 0; cx.drawImage(logo, (W - lw) / 2, ph === 'bet' ? H * 0.52 : H * 0.42, lw, lh); cx.globalAlpha = 1; }
    const L = plist(), padL = 8, padB = 22, padR = 44, padT = 10;
    const info = $('[data-info]', root), mEl = $('[data-m]', root), sub = $('[data-sub]', root);
    if (ph === 'bet') {
      const left = Math.max(0, (R.launch - t) / 1000);
      info.textContent = 'Preparing for launch'; mEl.textContent = left.toFixed(2) + 's'; mEl.className = 'num cd'; sub.textContent = `${L.length} player${L.length === 1 ? '' : 's'} on board`;
      axes(10, 2.2, padL, padB, padR, padT);
      if (rk.complete) { const x = padL + 34, y = H - padB - 34 - Math.sin(t / 120) * 1.5; cx.save(); cx.translate(x, y); cx.rotate(-0.55); cx.drawImage(rk, -34, -34, 68, 68); cx.restore(); }
      return;
    }
    const ms = ph === 'end' ? msFor(R.cp) : Math.max(0, t - R.launch), m = ph === 'end' ? R.cp : mAt(ms);
    const sec = Math.max(10, ms / 1000 * 1.18), top = Math.max(2.2, m * 1.18);
    axes(sec, top, padL, padB, padR, padT);
    const px = q => padL + (W - padL - padR) * (q / sec), py = v => H - padB - (H - padB - padT) * ((v - 1) / (top - 1));
    cx.beginPath(); cx.moveTo(px(0), py(1));
    for (let i = 1; i <= 80; i++) { const q = ms / 1000 * i / 80; cx.lineTo(px(q), py(Math.exp(GROW * q))); }
    cx.lineWidth = 3.5; cx.strokeStyle = ph === 'end' ? '#ff4d4d' : '#ffcf4a'; cx.shadowColor = ph === 'end' ? '#ff0000' : '#ffae00'; cx.shadowBlur = 10; cx.stroke(); cx.shadowBlur = 0;
    cx.font = '600 10px Manrope, sans-serif'; cx.textAlign = 'left';
    for (const b of L.filter(x => x.bailed)) { const q = msFor(b.bailed) / 1000, x = px(q), y = py(b.bailed); cx.beginPath(); cx.arc(x, y, 3.5, 0, 7); cx.fillStyle = b.me ? '#ffe07d' : '#6fe36a'; cx.fill(); cx.fillStyle = '#e9ffe4'; cx.fillText(eur(Math.floor(b.stake * b.bailed)), x + 5, y + 12); }
    if (my && my.n === R.n && my.auto && !my.done) { cx.setLineDash([5, 5]); cx.strokeStyle = '#7bd86e'; cx.lineWidth = 1; const y = py(my.auto); if (y > padT) { cx.beginPath(); cx.moveTo(padL, y); cx.lineTo(W - padR, y); cx.stroke(); } cx.setLineDash([]); }
    const ex = px(ms / 1000), ey = py(m);
    if (ph !== 'end' && rk.complete) { const a = Math.atan2(py(m) - py(Math.max(1, m * 0.97)), px(ms / 1000) - px(Math.max(0, ms / 1000 - 0.4))); cx.save(); cx.translate(ex, ey); cx.rotate(a + Math.PI / 4); cx.drawImage(rk, -30, -30, 60, 60); cx.restore(); }
    if (ph === 'end') {   // the rocket blows up where it stopped (Canva explosion), then fades
      R.seenAt = R.seenAt || t; const k = Math.min(1, Math.max(0, (t - R.seenAt) / 1100)), sz = Math.min(W, H) * (0.22 + 0.28 * Math.min(1, k * 2.2));
      if (boom.complete && boom.naturalWidth) { cx.globalAlpha = k < 0.6 ? 1 : Math.max(0.4, 1 - (k - 0.6) * 1.5); cx.drawImage(boom, Math.min(W - sz / 2, Math.max(sz / 2, ex)) - sz / 2, Math.max(0, ey - sz / 2), sz, sz); cx.globalAlpha = 1; }
      else { cx.beginPath(); cx.arc(ex, ey, 10 + 26 * k, 0, 7); cx.fillStyle = `rgba(255,120,40,${0.6 * (1 - k)})`; cx.fill(); }
    }
    const bailed = L.filter(x => x.bailed).length;
    info.textContent = ph === 'end' ? `${bailed} player${bailed === 1 ? '' : 's'} bailed` : `${bailed}/${L.length} players have bailed`;
    mEl.textContent = x2(m); mEl.className = 'num' + (ph === 'end' ? ' lost' : m >= 2 ? ' up' : '');
    const mine = my && my.n === R.n ? my : null;
    sub.innerHTML = mine ? (mine.done && mine.out ? `Won = <b class="num">${eur(mine.back)}</b>` : ph === 'end' ? 'Flew away' : `Current payout <b class="num">${eur(Math.floor(mine.stake * Math.floor(m * 100) / 100))}</b>`) : ph === 'end' ? 'Flew away' : '';
  }
  function frame() { draw(); paintBtn(); raf = requestAnimationFrame(frame); }
  async function pull() {
    const a = Date.now();
    try {
      const j = await tapi('rkState'); off = j.now - (a + Date.now()) / 2;
      const was = st0?.round; st0 = j;
      my = j.my && (j.my.n >= j.round.n - 1) ? { ...j.my, toasted: my?.toasted && my.n === j.my.n } : j.my === null ? null : my;
      if (j.balance != null) setBal(j.balance);
      if (was && was.n === j.round.n && was.phase !== 'end' && j.round.phase === 'end') { if (my && my.n === j.round.n && !my.out) sfx.bust?.(); refreshMe(); }
      if (was && j.round.phase === 'fly' && was.phase === 'bet') sfx.rlLaunch?.();
      $('[data-rh]', root).innerHTML = j.hist.map(v => `<span class="${v >= 10 ? 'hi' : v >= 2 ? 'md' : 'lo'}">${x2(v)}</span>`).join('');
      lastPhase = j.round.phase;
    } catch {}
    clearTimeout(poll); poll = setTimeout(pull, lastPhase === 'fly' ? 600 : 1000);
  }
  btn.onclick = async () => {
    if (busy) return; busy = true;
    try {
      if (my && !my.done) { const j = await tapi('rkCash'); setBal(j.balance); if (j.cancel) { my = null; toast('Wager cancelled.'); } else { my = j.my; if (my?.out) { sfx.win?.(); haptic('medium'); toast(`Bailed at ${x2(my.out)}: +${eur(my.back)}`); winFx(root, my.back, my.stake); refreshMe(); } } }
      else { const auto = mode === 'auto' ? parseFloat(String($('[data-autov]', root).value).replace(',', '.')) : 0; const j = await tapi('rkBet', { stake: S.stake, auto }); my = j.my; setBal(j.balance); sfx.chip?.(); if (j.next) toast('You are in the next round.'); }
      pull();
    } catch (e) { err(e); } finally { busy = false; }
  };
  pull(); raf = requestAnimationFrame(frame);
  later(() => { cancelAnimationFrame(raf); clearTimeout(poll); });
}

// ===================== Mine Field =====================
function field(root, s, S, setBal) {
  let M = s.mines && !s.mines.done ? s.mines : null, nb = M ? M.b : (+ld('vg-mf-b', 1) || 1), busy = false, lastEnd = null;
  const ROWS = 12, LAD = s.ladders;
  const B = betRow(S, () => paint());
  root.innerHTML = `<div class="mf-info"><span>Next <b class="num" data-next></b></span><span data-state></span><span>Win <b class="num" data-now>—</b></span></div>
    <div class="mf-win" data-win><div class="mf-tilt"><div class="mf-board" data-board></div></div><img class="mf-logo" src="/img/logo-sm.webp" alt="" draggable="false"></div>
    <div class="mf-ctl"><div class="mf-diff" role="radiogroup" aria-label="Bombs a row">${[1, 2, 3].map(v => `<button class="chip" data-b="${v}" role="radio">${v} bomb${v > 1 ? 's' : ''}</button>`).join('')}</div>
      <div class="mf-row2">${B.html}<button class="mf-go" data-go aria-label="Start"></button></div></div>`;
  B.wire(root);
  const board = $('[data-board]', root), win = $('[data-win]', root);
  function build() {
    const lad = LAD[M ? M.b : nb];
    let h = '';
    for (let r = ROWS - 1; r >= 0; r--) h += `<div class="mf-r" data-r="${r}">${[0, 1, 2, 3, 4].map(c => `<button class="mf-t" data-c="${c}" aria-label="Row ${r + 1}, tile ${c + 1}"></button>`).join('')}<span class="mf-x num">${x2(lad[r])}</span></div>`;
    h += `<div class="mf-r start" data-r="-1">${[0, 1, 2, 3, 4].map(c => `<span class="mf-t ${c === 2 ? 'flag' : 'pad'}"></span>`).join('')}<span class="mf-x"></span></div>`;
    board.innerHTML = h;
  }
  function paint() {
    const live = M && !M.done, R = live ? M : lastEnd, b = live ? M.b : nb, cur = live ? M.path.length : -1;
    S.lock = !!live;
    $$('[data-b]', root).forEach(x => { x.setAttribute('aria-checked', String(+x.dataset.b === b)); x.disabled = !!live; });
    $$('.mf-r[data-r]', board).forEach(row => {
      const r = +row.dataset.r; if (r < 0) return;
      row.classList.toggle('cur', !!live && r === cur); row.classList.toggle('done', !!R && r < R.path.length);
      $$('.mf-t', row).forEach((t, c) => {
        const stepped = R && R.path[r] === c, bomb = R && R.done && R.rows?.[r]?.includes(c), hit = bomb && stepped;
        t.className = 'mf-t' + (stepped && !hit ? ' dug' : '') + (bomb ? ' bomb' : '') + (hit ? ' hit' : '') + (stepped && live && r === R.path.length - 1 ? ' me' : '');
        t.disabled = !(live && r === cur);
      });
    });
    const k = live ? M.path.length : 0;
    $('[data-next]', root).textContent = k < ROWS ? x2(LAD[b][k]) : '—';
    $('[data-now]', root).textContent = live && k ? eur(Math.floor(M.stake * M.mult)) : '—';
    $('[data-state]', root).textContent = live ? (k ? `Row ${k} of ${ROWS}` : 'Step onto row 1') : lastEnd ? (lastEnd.back ? `Collected ${eur(lastEnd.back)}` : 'Boom! Try again') : 'Press START';
    const go = $('[data-go]', root);
    go.classList.toggle('collect', !!live && k > 0); go.disabled = !!live && !k;
    go.innerHTML = live ? `<img src="/assets/instant/mf-bag.webp" alt="" draggable="false"><span>${k ? 'COLLECT' : 'STEP'}</span>${k ? `<small class="num">${eur(Math.floor(M.stake * M.mult))}</small>` : ''}` : `<img src="/assets/instant/mf-steps.webp" alt="" draggable="false"><span>START</span><small class="num">${eur(S.stake)}</small>`;
    // keep the current row in view: the field moves, not the page
    const rh = board.querySelector('.mf-r')?.offsetHeight || 50, view = win.clientHeight, total = (ROWS + 1) * rh;
    const want = total - (cur + 1 + 2.5) * rh;           // top of the part to show, so 2.5 rows below the current one stay visible
    const y = Math.max(0, Math.min(total - view, total - view - Math.max(0, total - want - view)));
    board.style.transform = `translateY(${-y}px)`;
  }
  root.addEventListener('click', e => { const x = e.target.closest('[data-b]'); if (x && !(M && !M.done)) { nb = +x.dataset.b; sv('vg-mf-b', nb); lastEnd = null; build(); paint(); } });
  $('[data-go]', root).onclick = async () => {
    if (busy) return; busy = true;
    try {
      if (M && !M.done) { const j = await tapi('mfCash'); lastEnd = j.round; M = null; setBal(j.balance); sfx.win?.(); haptic('medium'); toast(`Collected ${eur(lastEnd.back)}`); winFx(root, lastEnd.back, lastEnd.stake); refreshMe(); }
      else { const j = await tapi('mfStart', { stake: S.stake, b: nb, k: uid() }); M = j.round; lastEnd = null; setBal(j.balance); sfx.chip?.(); build(); }
      paint();
    } catch (e) { err(e); } finally { busy = false; }
  };
  board.addEventListener('click', async e => {
    const t = e.target.closest('button.mf-t'); if (!t || busy || !M || M.done) return;
    const row = +t.closest('[data-r]').dataset.r; if (row !== M.path.length) return;
    busy = true; t.classList.add('wait');
    try {
      const j = await tapi('mfStep', { cell: +t.dataset.c, row }), r = j.round; setBal(j.balance);
      if (r.done) {
        lastEnd = r; M = null; refreshMe();
        if (r.back) { sfx.win?.(); toast(`All ${ROWS} rows! +${eur(r.back)}`); winFx(root, r.back, r.stake); }
        else { (sfx.fireBoom || sfx.bust)?.(); haptic('heavy'); win.classList.add('shake'); setTimeout(() => win.classList.remove('shake'), 500); }
      } else { M = r; sfx.coin?.(); }
      paint();
    } catch (er) { err(er); } finally { busy = false; t.classList.remove('wait'); }
  });
  build(); paint();
  const ro = new ResizeObserver(() => paint()); ro.observe(win); later(() => ro.disconnect());
}

// ===================== Gold Drop =====================
function drop(root, s, S, setBal) {
  const T = s.tables;
  let rows = +ld('vg-ig-rows', 12), risk = ld('vg-ig-risk', 'med'), mode = 'manual', balls = [], raf = 0, hits = [], pend = 0, lastBal = s.balance, auto = 0, inflight = 0, winT = 0;
  if (!T[rows]) rows = 12; if (!T[rows][risk]) risk = 'med';
  const B = betRow(S);
  root.innerHTML = `<div class="gd-board"><canvas data-cv aria-hidden="true"></canvas>
      <div class="gd-lines" role="radiogroup" aria-label="Lines"><small>Lines</small>${[8, 9, 10, 11, 12, 13, 14, 15, 16].map(n => `<button data-rows="${n}" role="radio">${n}</button>`).join('')}</div>
      <div class="gd-winb" data-winb hidden></div></div>
    <div class="gd-ctl"><div class="gd-side"><small>Risk level</small>${[['high', 'High'], ['med', 'Normal'], ['low', 'Low']].map(([k, l]) => `<button data-risk="${k}" role="radio">${l}</button>`).join('')}</div>
      <button class="gd-play" data-go aria-label="Play"><span>PLAY</span></button>
      <div class="gd-side"><small>Bet mode</small><button data-mode="manual" role="radio">Manual</button><button data-mode="auto" role="radio">Auto</button></div></div>
    ${B.html}`;
  B.wire(root);
  const cv = $('[data-cv]', root), cx = cv.getContext('2d'), box = $('.gd-board', root);
  const imgs = {}; for (const k of ['ball', 'dropper', 'plinko-scene', 'peg', 'box0', 'box1', 'box2', 'box3', 'box4']) { imgs[k] = new Image(); imgs[k].src = `/assets/instant/${k}.webp`; imgs[k].onload = () => draw(); }
  const logo = new Image(); logo.src = '/img/logo-sm.webp'; logo.onload = () => draw();
  let W = 0, H = 0, dpr = 1;
  const geo = () => { const right = 46, top = 66, slotH = 28, avail = W - right - 12, gap = Math.min(avail / (rows + 1.6), (H - top - slotH - 40) / (rows - 0.2)), rowH = Math.min(gap * 1.55, (H - top - slotH - 46) / (rows - 0.4)), cxm = 8 + avail / 2; return { gap, top, rowH, cxm, slotY: top + (rows - 1) * rowH + rowH * 0.62, slotH }; };
  const pegX = (r, i) => { const g = geo(); return g.cxm + (i - (r + 2) / 2) * g.gap; };
  const col = v => v >= 10 ? ['#ff3b2f', '#fff'] : v >= 3 ? ['#ff7a1a', '#2a0b00'] : v >= 1.5 ? ['#f2b632', '#2a1300'] : v >= 1 ? ['#e6d27a', '#2a1300'] : ['#7a1c2c', '#f6e2c5'];
  const mark = () => { $$('[data-rows]', root).forEach(b => b.setAttribute('aria-checked', String(+b.dataset.rows === rows))); $$('[data-risk]', root).forEach(b => b.setAttribute('aria-checked', String(b.dataset.risk === risk))); $$('[data-mode]', root).forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === mode))); $('[data-go] span', root).textContent = auto ? 'STOP' : 'PLAY'; $('[data-go]', root).classList.toggle('stop', !!auto); };
  root.addEventListener('click', e => {
    const r = e.target.closest('[data-rows]'), k = e.target.closest('[data-risk]'), m = e.target.closest('[data-mode]');
    if ((r || k) && (balls.length || auto)) { toast('Wait for the balls to land.', 'red'); return; }
    if (r) { rows = +r.dataset.rows; sv('vg-ig-rows', rows); } if (k) { risk = k.dataset.risk; sv('vg-ig-risk', risk); } if (m && !auto) mode = m.dataset.mode;
    if (r || k || m) { mark(); draw(); sfx.click(); }
  });
  function draw() {
    if (!W) return;
    const g = geo(), tab = T[rows][risk], now = performance.now();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    const bg = imgs['plinko-scene']; if (bg.complete && bg.naturalWidth) { cx.drawImage(bg, 0, 0, W, H); }
    if (logo.complete && logo.naturalWidth) { const lw = Math.min(110, W * 0.26), lh = lw * logo.height / logo.width; cx.globalAlpha = 0.95; cx.drawImage(logo, 16, 10, lw, lh); cx.globalAlpha = 1; }
    const dr = imgs.dropper, ds = Math.max(30, g.gap * 1.25); if (dr.complete && dr.naturalWidth) cx.drawImage(dr, g.cxm - ds / 2, g.top - ds - 4, ds, ds);
    const pr = Math.max(3.2, g.gap * 0.17), peg = imgs.peg, pegOk = peg.complete && peg.naturalWidth;
    for (let r = 0; r < rows; r++) for (let i = 0; i <= r + 2; i++) {
      const x = pegX(r, i), y = g.top + r * g.rowH, lit = hits.some(h => h.r === r && h.i === i && now - h.t < 220), rr = lit ? pr * 1.45 : pr;
      if (lit) { cx.beginPath(); cx.arc(x, y, rr * 1.7, 0, 7); cx.fillStyle = 'rgba(255,220,120,.35)'; cx.fill(); }
      if (pegOk) cx.drawImage(peg, x - rr, y - rr, rr * 2, rr * 2); else { cx.beginPath(); cx.arc(x, y, rr, 0, 7); cx.fillStyle = '#f6dc8f'; cx.fill(); }
    }
    const sw = g.gap - 3, fs = Math.max(8, Math.min(13, g.gap * 0.36));
    tab.forEach((v, i) => {
      const x = g.cxm + (i - rows / 2) * g.gap, hit = hits.some(h => h.slot === i && now - h.t < 380), y = g.slotY + (hit ? 4 : 0), [bgc, fg] = col(v);
      const bi2 = imgs['box' + (v >= 10 ? 0 : v >= 3 ? 1 : v >= 1.5 ? 2 : v >= 1 ? 3 : 4)];
      if (bi2.complete && bi2.naturalWidth) cx.drawImage(bi2, x - sw / 2 - 1, y - 1, sw + 2, g.slotH + 2); else { cx.fillStyle = bgc; cx.beginPath(); cx.roundRect(x - sw / 2, y, sw, g.slotH, 5); cx.fill(); }
      if (hit) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(x - sw / 2, y, sw, g.slotH, 5); cx.stroke(); }
      cx.fillStyle = v >= 1.5 && v < 3 || (v >= 1 && v < 1.5) ? '#2a1300' : '#fff'; cx.shadowColor = '#000a'; cx.shadowBlur = v >= 1 && v < 3 ? 0 : 3; cx.font = `800 ${fs}px Oswald, Impact, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(String(v >= 1000 ? v / 1000 + 'K' : v), x, y + g.slotH / 2 + 1); cx.shadowBlur = 0;
    });
    const br = Math.max(6, g.gap * 0.3), bi = imgs.ball;
    for (const b of balls) if (bi.complete) cx.drawImage(bi, b.x - br, b.y - br, br * 2, br * 2);
  }
  const size = () => { const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; draw(); };
  // the ball: falls from the dropper, then at every line moves half a gap left or right (the path from the server)
  function anim() {
    const now = performance.now(), g = geo();
    for (const b of balls) {
      const step = Math.max(140, 250 - rows * 6), t = (now - b.t0) / step, k = Math.floor(t), f = t - k;
      if (k > rows) { b.done = true; continue; }
      const X = j => { let p = 0; for (let i = 0; i < j; i++) p += b.path[i]; return g.cxm + (p - j / 2) * g.gap; };
      const Y = j => j < 0 ? g.top - 26 : j < rows ? g.top + j * g.rowH - g.gap * 0.34 : g.slotY + 6;
      const xa = k === 0 ? g.cxm : X(k - 1), xb = X(k), ya = Y(k - 1), yb = Y(k);
      b.x = xa + (xb - xa) * f; b.y = ya + (yb - ya) * f - (k ? Math.sin(f * Math.PI) * g.rowH * 0.3 : 0);
      if (b.k !== k) { b.k = k; if (k > 0) { hits.push({ r: k - 1, i: Math.round((X(k - 1) - g.cxm) / g.gap + (k + 1) / 2), t: now }); if (k % 2) sfx.tick?.(); } }
    }
    for (const b of balls.filter(x => x.done)) {
      hits.push({ slot: b.slot, t: now }); pend -= b.back; setBal(lastBal - pend);
      const wb = $('[data-winb]', root); clearTimeout(winT); wb.hidden = false; wb.innerHTML = b.back ? `Win <b class="num">${eur(b.back)}</b>` : x2(b.mult); wb.classList.toggle('big', b.mult >= 3); winT = setTimeout(() => { wb.hidden = true; }, 1500);
      if (b.mult >= 1) sfx.coin?.(); if (b.mult >= 5) winFx(root, b.back, b.back / b.mult); refreshMe();
    }
    balls = balls.filter(x => !x.done); hits = hits.filter(h => now - h.t < 400);
    draw(); raf = balls.length || hits.length ? requestAnimationFrame(anim) : 0;
  }
  async function one() {
    if (inflight >= 4) return true; inflight++;
    try {
      const j = await tapi('plDrop', { stake: S.stake, rows, risk }), r = j.round;
      balls.push({ path: r.path, slot: r.slot, mult: r.mult, back: r.back, t0: performance.now(), x: 0, y: 0, k: -1 });
      lastBal = j.balance; pend += r.back; setBal(lastBal - pend); sfx.ballDrop?.(); if (!raf) raf = requestAnimationFrame(anim); return true;
    } catch (e) { err(e); return false; } finally { inflight--; }
  }
  $('[data-go]', root).onclick = () => {
    if (mode === 'manual') { one(); return; }
    if (auto) { clearInterval(auto); auto = 0; mark(); return; }
    let n = 0; const stop = () => { clearInterval(auto); auto = 0; mark(); };
    auto = setInterval(async () => { if (++n > 100) return stop(); if (!await one()) stop(); }, 450); mark();
  };
  const ro = new ResizeObserver(size); ro.observe(box); later(() => { ro.disconnect(); cancelAnimationFrame(raf); clearInterval(auto); });
  mark(); size();
}
