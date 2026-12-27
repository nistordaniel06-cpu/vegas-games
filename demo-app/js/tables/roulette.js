import { lettering } from '../wintext.js';
import { reactions } from './live-react.js';
import { netWatch } from './live-net.js';
// European roulette (single zero), phone first (r36.11 redesign). The whole betting table is on one screen, upright:
// 0 on top, 1–36 in 12 rows of 3, dozens and the even-money bets down the left, the 2:1 columns at the bottom.
// Tapping a number bets on it; tapping its edge or corner bets the split, street, corner or six line there. The
// Racetrack view (wheel order) places the announced bets (Voisins, Tiers, Orphelins, Zero) and number + neighbours,
// all made of ordinary bets. At Spin the wheel comes to the middle of the table, tilted, the ball is launched; a close
// view of the pocket shows where it fell, then the wheel leaves and the table shows the winning number and bets.
// The wheel is drawn from the WHEEL table in core.js (order, colours, pocket positions) on the Vegas wheel artwork:
// one geometry for pockets, numbers and the ball. The server picks the pocket; the animation computes its end angle
// from that pocket and the last frame is set exactly, so the ball rests where the next static frame draws it.
import { tapi, uid, chipHtml, eur, sfx, toast, esc, tt, reduced, onVisible } from './shell.js';
import { modal } from '../ui.js';
import { rulesHtml, rulesLive } from './tt.js';
import { WHEEL, colorOf, RL, betInfo, splitKey, cornerKey, PAYS, ANNOUNCED, neighbours } from './core.js';

const SEG = 360 / 37;
const AVP = ['emerald', 'silver', 'ruby', 'fedora', 'sapphire', 'velvet', 'rose', 'teal', 'fox', 'cat', 'lion', 'owl', 'panda', 'tiger', 'rabbit', 'wolf'];   // r36.34: + 8 Canva portraits
const PCOL = ['#38bdf8', '#f472b6', '#a3e635', '#fb923c', '#c084fc', '#2dd4bf', '#facc15', '#f87171', '#60a5fa', '#e879f9'];   // one colour per player at a live table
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
      <image href="/assets/tables/rl-cone2.webp" x="-${R_IN}" y="-${R_IN}" width="${R_IN * 2}" height="${R_IN * 2}"/></g>
  </svg>`;
}


// r36.13: the turret (the brass cross in the middle) stands up off the wheel. Canva art cut into rings by height:
// shadow on the wood, then arms, knobs, collar and dome, each a stack of layers.
// r36.15: drawn with plain 2D transforms (iPhone Safari flattened the CSS 3D of r36.13): the wheel lies tilted by a
// vertical squash (--sy = cos of the tilt), every layer turns with the wheel, is squashed the same way and is lifted
// up the screen by its height (--z × sin of the tilt). The ball is a separate round image placed on the tilted track.
const stack = (k, z0, z1, b0) => { const out = []; for (let z = z0; z <= z1 + .01; z += 1.5) out.push([k, +z.toFixed(1), +(b0 + (1 - b0) * (z - z0) / (z1 - z0)).toFixed(2)]); return out; };
const TUR = [['shadow', 0, 1], ...stack('arms', 7, 13, .45), ...stack('knobs', 9, 18, .4), ...stack('ring', 5, 22, .35), ...stack('dome', 12, 31, .45)];
const turret = () => `<div class="rl-tur" data-tur aria-hidden="true">${TUR.map(([k, z, b]) => `<i class="t-${k}" style="--z:${z};--b:${b}"></i>`).join('')}</div>`;
const wait = ms => new Promise(r => setTimeout(r, ms));
// racetrack geometry (SVG units): an upright stadium, 0 at the bottom, the wheel order running anticlockwise
const RT = { w: 300, h: 560, t: 46 };
function racetrack() {
  const { w, h, t } = RT, r = (w - t) / 2, cx = w / 2, top = t / 2 + r, bot = h - t / 2 - r, Ls = bot - top, P = 2 * Ls + 2 * Math.PI * r;
  // point and outward normal at distance s along the centre line; s = 0 is the bottom middle, going right then up
  const at = s => { s = ((s % P) + P) % P;
    const q1 = Math.PI * r / 2;
    if (s < q1) { const a = s / r; return { x: cx + r * Math.sin(a), y: bot + r * Math.cos(a), nx: Math.sin(a), ny: Math.cos(a) }; }
    if (s < q1 + Ls) { const d = s - q1; return { x: cx + r, y: bot - d, nx: 1, ny: 0 }; }
    if (s < 3 * q1 + Ls) { const a = (s - q1 - Ls) / r; return { x: cx + r * Math.cos(a), y: top - r * Math.sin(a), nx: Math.cos(a), ny: -Math.sin(a) }; }
    if (s < 3 * q1 + 2 * Ls) { const d = s - 3 * q1 - Ls; return { x: cx - r, y: top + d, nx: -1, ny: 0 }; }
    const a = (s - 3 * q1 - 2 * Ls) / r; return { x: cx - r * Math.cos(a), y: bot + r * Math.sin(a), nx: -Math.cos(a), ny: Math.sin(a) }; };
  const off = (p, d) => `${(p.x + p.nx * d).toFixed(1)},${(p.y + p.ny * d).toFixed(1)}`;
  const step = P / 37, band = (s0, s1, d) => { const pts = []; for (let i = 0; i <= 6; i++) pts.push(off(at(s0 + (s1 - s0) * i / 6), d)); return pts; };
  let cells = '';
  WHEEL.forEach((n, i) => {
    const s0 = (i - .5) * step, s1 = (i + .5) * step, m = at(i * step);
    cells += `<g class="rt-c ${colorOf(n)}" data-nb="${n}" role="button" tabindex="0" aria-label="${n}"><path d="M${band(s0, s1, t / 2).join('L')}L${band(s0, s1, -t / 2).reverse().join('L')}Z"/><text x="${m.x.toFixed(1)}" y="${m.y.toFixed(1)}">${n}</text></g>`;
  });
  // inside: four sections, each the inner edge of the track over its numbers (in cell steps), closed by a chord
  const arc = (a, b) => { const pts = [], k = Math.max(3, Math.ceil((b - a) * 2)); for (let i = 0; i <= k; i++) pts.push(at((a + (b - a) * i / k) * step)); return pts; };
  const SECS = { jeu0: [[-4.5, 2.5]], voisins: [[2.5, 7.5], [27.5, 32.5]], orph: [[7.5, 10.5], [22.5, 27.5]], tiers: [[10.5, 22.5]] };
  let secs = '', labs = '';
  for (const [key, arcs] of Object.entries(SECS)) {
    const pts = arcs.flatMap(([a, b]) => arc(a, b)), xy = pts.map(p => off(p, -t / 2));
    const c = pts.reduce((m, p) => ({ x: m.x + (p.x - p.nx * t / 2) / pts.length, y: m.y + (p.y - p.ny * t / 2) / pts.length }), { x: 0, y: 0 });
    secs += `<path class="rt-s ${key}" data-ann="${key}" role="button" tabindex="0" aria-label="${ANNOUNCED[key].name}" d="M${xy.join('L')}Z"/>`;
    labs += `<text class="rt-l" x="${c.x.toFixed(1)}" y="${c.y.toFixed(1)}">${tt('rt.' + key)}</text>`;
  }
  return `<svg class="rt-svg" viewBox="0 0 ${w} ${h}" aria-label="Racetrack">${secs}${cells}${labs}</svg>`;
}

export async function mount(ctx) {
  const { stage } = ctx;
  const LV = String(ctx.q?.get?.('live') || '').replace(/[^a-z0-9]/gi, '');          // live table id: many players, one wheel
  const outs = [['low', '1–18'], ['even', tt('even')], ['red', '<span class="dm r"></span>'], ['black', '<span class="dm b"></span>'], ['odd', tt('odd')], ['high', '19–36']];
  stage.innerHTML = `<div class="rl rl2${LV ? ' live' : ''}">
    ${LV ? `<div class="lv-bar"><b data-lvname></b><span data-lvt role="timer"></span><span class="lv-n" data-lvn></span><button type="button" class="lv-stb" data-stats>${tt('st.btn')}</button></div><div class="lv-pl" data-lvpl aria-label="Players"></div>` : ''}
    <div class="rl-head"><div class="rl-plate"><span>European</span><b>Roulette</b></div>
      <div class="rl-last" data-last aria-label="Last numbers"></div>
      <div class="rl-total2" aria-live="polite"><span>${tt('total')}</span><b data-total>${eur(0)}</b></div>
      ${LV ? '<div class="rl-seats l" data-seatl></div><div class="rl-seats r" data-seatr></div>' : ''}</div>
    ${LV ? '<div class="rl-sk rl-skt" data-sk aria-live="polite" hidden></div>' : ''}
    <div class="rl-mid">
      <div class="tg-seg rl-seg" role="tablist" data-seg><button role="tab" data-v="table" aria-selected="true">${tt('rt.table')}</button><button role="tab" data-v="race" aria-selected="false">${tt('rt.race')}</button></div>
      <div class="rl-felt">
        <div class="rb" data-board>
          <button class="rb-z green" data-n="0" aria-label="0"><span>0</span></button>
          ${Array.from({ length: 36 }, (_, i) => i + 1).map(n => `<button class="rb-n ${colorOf(n)}" data-n="${n}" style="--c:${(n - 1) % 3};--r:${Math.floor((n - 1) / 3)}" aria-label="${n}"><span>${n}</span></button>`).join('')}
          ${[1, 2, 3].map(d => `<button class="rb-o rb-d" data-k="d:${d}" style="--i:${d - 1}"><span>${tt('d' + d)}</span></button>`).join('')}
          ${outs.map(([k, l], i) => `<button class="rb-o rb-e ${k}" data-k="${k}" style="--i:${i}" aria-label="${k}"><span>${l}</span></button>`).join('')}
          ${[1, 2, 3].map(c => `<button class="rb-o rb-c" data-k="col:${c}" style="--i:${c - 1}" aria-label="${tt('c' + c)}"><span>2:1</span></button>`).join('')}
          <div class="rb-chips" data-chips aria-hidden="true"></div>
        </div>
        <div class="rl-race" data-race hidden>${racetrack()}<p class="rl-hint">${tt('rt.hint')}</p></div>
      </div>
      <div class="rl-resc" data-resc role="status" aria-live="polite"></div>
      <div class="rl-win" data-win aria-live="polite"></div><div class="rl-wbox" data-wbox aria-hidden="true"><div class="rl-wheel"><div class="rl-plane">${wheelSvg()}</div>${turret()}<img class="rl-ballx" data-bx src="/assets/tables/rl-ball.png" alt="" draggable="false"></div><div class="rl-zoom" data-zoom></div></div>
    </div>
    <div class="rl-bar">
      <div class="tg-chips" role="group" aria-label="Chip value">${RL.chips.map(c => `<button class="chipbtn" data-chip="${c}" aria-pressed="false" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
      <div class="rl-row">
        <button class="tg-btn ghost undo" data-undo aria-label="${tt('undo')}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
        <button class="tg-btn ghost undo clr" data-clear aria-label="${tt('rt.clear')}" title="${tt('rt.clear')}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg></button>
        <p class="rl-hint rl-thint">${tt('rt.thint')}</p>
        <button class="tg-btn gold spin" data-spin>${tt('spin')}</button></div></div>
  </div>`;
  const q = s => stage.querySelector(s), root = q('.rl');
  // r36.12: on a computer (wide landscape screen) the table lies flat as on a real casino table: wheel on top,
  // racetrack on the left, 0 on the left of three rows of numbers; phones keep the upright r36.11 table.
  const MQ = matchMedia('(min-width:900px) and (min-aspect-ratio:23/20) and (min-height:540px), (orientation:landscape) and (max-height:539px) and (min-width:560px)');
  let W = MQ.matches; root.classList.toggle('wide', W);
  const rot = q('[data-rot]'), tur = q('[data-tur]'), ballX = q('[data-bx]'), wheelEl = q('.rl-wheel'), board = q('[data-board]');
  let SY = .67; const readSY = () => { SY = parseFloat(getComputedStyle(wheelEl).getPropertyValue('--sy')) || .67; };
  let S = null, view = 'table', chip = Number(localStorage.getItem('vg-rl-chip')) || 500, busy = false, raf = 0, last = null, hitN = null;
  if (!RL.chips.includes(chip)) chip = 500;
  let placed = [];                                     // chips in the order they were put down; g groups an announced bet (Undo takes it whole)
  try { placed = JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]').filter(b => betInfo(b.k) && b.c > 0 && b.c % 100 === 0); } catch {}
  if (LV) placed = [];
  const RX = LV ? reactions(ctx, LV) : null;
  ctx.onDestroy.push(() => cancelAnimationFrame(raf));
  const sum = () => placed.reduce((t, b) => t + b.c, 0);
  const byKey = () => { const m = new Map(); for (const b of placed) m.set(b.k, (m.get(b.k) || 0) + b.c); return m; };
  const wire = () => placed.map(({ k, c }) => ({ k, c }));
  const keep = () => sessionStorage.setItem('vg-rl-bets', JSON.stringify(placed));
  const setPhase = p => { root.classList.toggle('spin', p === 'spin'); root.classList.toggle('res', p === 'res'); };

  // ---------- wheel ----------
  const setWheel = (w, b, r) => {
    rot.setAttribute('transform', `rotate(${w.toFixed(3)})`); tur.style.setProperty('--rot', w.toFixed(3) + 'deg');
    const a = b * Math.PI / 180, x = r * Math.sin(a), y = -r * Math.cos(a) * SY;          // the ball on the tilted track, still round
    ballX.style.transform = `translate(calc(${x.toFixed(2)} * var(--u)), calc(${y.toFixed(2)} * var(--u)))`; ballX.classList.toggle('front', y > 0); ballX.dataset.b = b.toFixed(3); ballX.dataset.r = r.toFixed(2);
  };
  const restOn = n => setWheel(0, WHEEL.indexOf(n) * SEG, R_BALL_REST);      // ball resting in pocket n (wheel at 0)
  function spinTo(n, dur = 5200) {
    return new Promise(done => {
      const target = WHEEL.indexOf(n) * SEG;
      if (reduced()) { restOn(n); return done(); }
      readSY();
      const T = Math.max(2000, Math.min(5200, dur)), wTurns = 360 * 2 + 90, wF = wTurns;                     // wheel turns clockwise
      const bF = wF + target, b0 = bF + 360 * 4;                               // the ball runs the other way and ends in pocket n
      const ease = t => 1 - Math.pow(1 - t, 3), easeB = t => 1 - Math.pow(1 - t, 2.4);
      let t0 = 0, tick = 0, dropped = false, hits = 0;
      sfx.rlLaunch(); sfx.rlRoll(T * .68 / 1000);
      // r37.20 close-up: for the last part of the spin the picture comes near the place where the ball will rest (known from the server)
      let shot = null;
      const closeUp = () => {
        const u0 = ballX.getBoundingClientRect(), keepW = [w0, b1, r0]; setWheel(wF % 360, bF % 360, R_BALL_REST); const e = ballX.getBoundingClientRect(), box = q('[data-wbox]').getBoundingClientRect(), wh = wheelEl.getBoundingClientRect(); setWheel(...keepW);
        if (!u0.width || !wh.width) return; const ex = e.left + e.width / 2, ey = e.top + e.height / 2, Z = 1.95;
        const x = (box.left + box.width / 2 - ex) * .8, y = (box.top + box.height / 2 - ey) * .8;
        root.classList.add('near'); shot = wheelEl.animate([{ transform: 'none' }, { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${Z})` }], { duration: T * .26, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
        wheelEl.style.transformOrigin = `${(ex - wh.left).toFixed(1)}px ${(ey - wh.top).toFixed(1)}px`; endShot = () => { endShot = null; root.classList.remove('near'); const a = shot; a.reverse(); a.onfinish = () => { a.cancel(); wheelEl.style.transformOrigin = ''; }; };
      };
      let w0 = 0, b1 = b0, r0 = R_TRACK;
      const frame = ts => {
        if (!ctx.alive) return;
        if (!t0) t0 = ts;
        const t = Math.min(1, (ts - t0) / T);
        const w = wTurns * ease(t), b = b0 + (bF - b0) * easeB(t);
        // the ball runs on the track, leaves it at ~68% and settles into the pocket with a small bounce
        let r = R_TRACK; if (t > .68) { if (!dropped) { dropped = true; sfx.rlRollStop(); sfx.rlHit(1); } const u = Math.min(1, (t - .68) / .24); r = R_TRACK - (R_TRACK - R_BALL_REST) * u + (u < 1 ? Math.sin(u * Math.PI * 3) * 8 * (1 - u) : 0);
          // the bounces of the drop (each time the ball comes down), then the frets rattle as it slows in the pocket ring
          const bounce = Math.floor(u * 3); if (u < 1 && bounce > hits) { hits = bounce; sfx.rlHit(.7 / bounce); }
          if (u >= 1 && hits < 9) { hits = 9; sfx.rlSettle(); } }
        w0 = w; b1 = b; r0 = r; if (t > .7 && t < 1 && !shot) closeUp();
        if (t < 1) { setWheel(w, b, r); const k = Math.floor((b0 - b) / SEG); if (k !== tick && t > .78 && t < .9) { tick = k; sfx.rlHit(.18); } raf = requestAnimationFrame(frame); }
        else { setWheel(wF % 360, bF % 360, R_BALL_REST); done(); }        // exact last frame = the static resting frame
      };
      raf = requestAnimationFrame(frame);
    });
  }

  let endShot = null;
  // the close view of the pocket: the winning number between its wheel neighbours, the ball in it
  function zoom(n) {
    const i = WHEEL.indexOf(n), ns = [-1, 0, 1].map(d => WHEEL[(i + d + 37) % 37]);
    q('[data-zoom]').innerHTML = ns.map((x, j) => `<span class="${colorOf(x)}${j === 1 ? ' hit' : ''}"><b>${x}</b>${j === 1 ? '<i class="zb"></i>' : ''}</span>`).join('');
    root.classList.add('zoom');
  }
  // the wheel comes to the middle of the table, then the spin; afterwards it leaves and the table shows the result
  async function wheelIn() { endShot?.(); ctx.say?.(tt('dv.closed'), 'deal'); root.classList.remove('zoom', 'wout'); setPhase('spin'); await wait(reduced() ? 0 : 650); }
  async function wheelOut(n) { ctx.say?.(`${n}${n ? ', ' + tt(colorOf(n)) : ', ' + tt('zero')}`, 'happy'); if (endShot) await wait(450); endShot?.(); zoom(n); await wait(reduced() ? 300 : 1300); root.classList.add('wout'); await wait(reduced() ? 0 : 450); root.classList.remove('zoom'); }

  // r36.15: WIN on the screen when the spin returns more than the stake (BIG WIN from 10× the stake)
  let winT = 0;
  function winShow(amount, mult) {
    const el = q('[data-win]'); clearTimeout(winT);
    el.innerHTML = `<div class="rw-in"><i class="rw-burst"></i><b class="rw-t">${mult >= 10 ? lettering('BIG WIN') : 'WIN'}</b><span class="rw-a">+${eur(amount)}</span></div>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); el.classList.toggle('big', mult >= 10);
    el.onclick = () => { el.classList.remove('on'); };
    winT = setTimeout(() => el.classList.remove('on'), reduced() ? 1600 : 2600);
  }
  function showResult(r, fresh) {
    const net = r.back - r.staked, c = colorOf(r.n);
    const lines = r.lines.map(l => `<div class="${l.win ? 'w' : ''}"><span>${esc(betLabel(l.k))} · ${eur(l.c)}</span><b>${eur(l.back)}</b></div>`).join('');
    q('[data-resc]').innerHTML = `<div class="rl-num"><span class="rl-ball ${c}" aria-label="${r.n} ${r.n === 0 ? tt('zero') : tt(c)}">${r.n}</span><div class="rl-lines">${lines}</div></div>
      <div class="rl-sum"><div>${tt('returned')}<b>${eur(r.back)}</b></div><div class="net">${tt('net')}<b class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${net > 0 ? '+' : ''}${eur(net)}</b></div><button class="tg-btn ghost" data-again>${tt('newBet')}</button></div>`;
    q('[data-again]').onclick = () => { hitN = null; setPhase(''); paintBoard(); };
    // a tap on the card (outside its button) puts it away; the winning number stays lit on the table
    q('[data-resc]').onclick = e => { if (!e.target.closest('button')) root.classList.remove('res'); };
    hitN = r.n; root.classList.toggle('resb', r.n <= 18); setPhase('res'); paintLast(); paintBoard();   // the card never hides the winning number
    if (fresh) { if (r.back > 0) { r.back > r.staked && sfx.tb('win', { x: r.back / Math.max(1, r.staked) }); if (r.back > r.staked) winShow(r.back, r.back / Math.max(1, r.staked)); } else sfx.tb('lose'); }
  }
  function betLabel(k) {
    const i = betInfo(k); if (!i) return k;
    const simple = { red: tt('red'), black: tt('black'), even: tt('even'), odd: tt('odd'), low: tt('low'), high: tt('high') };
    if (simple[k]) return simple[k];
    if (i.type === 'dozen') return tt('d' + k.slice(2)); if (i.type === 'column') return tt('c' + k.slice(4));
    return (i.type === 'straight' ? '' : tt('m.' + i.type) + ' ') + i.nums.join('-');
  }
  function paintLast() {
    const ns = LV ? (LT?.hist || []).slice(0, 8) : (S?.hist || []).filter(h => h.game === 'roulette').slice(0, 8).map(h => h.detail.n);
    q('[data-last]').innerHTML = ns.map((n, i) => `<span class="${colorOf(n)}${i === 0 ? ' now' : ''}">${n}</span>`).join('');
  }

  // ---------- table ----------
  const topChip = c => [...RL.chips].reverse().find(x => x <= c) || RL.chips[0];
  const cellOf = n => board.querySelector(`[data-n="${n}"]`);
  // where a bet's chip sits on the table (px inside the board)
  function anchor(k) {
    const B = board.getBoundingClientRect(), R = el => { const r = el.getBoundingClientRect(); return { l: r.left - B.left, t: r.top - B.top, r: r.right - B.left, b: r.bottom - B.top, cx: (r.left + r.right) / 2 - B.left, cy: (r.top + r.bottom) / 2 - B.top }; };
    const o = board.querySelector(`[data-k="${k}"]`); if (o) { const r = R(o); return [r.cx, r.cy]; }
    const i = betInfo(k); if (!i) return null; const ns = i.nums, cs = ns.map(n => R(cellOf(n)));
    const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
    if (i.type === 'straight' && ns[0] === 0) return [cs[0].cx, cs[0].cy];
    if (W) {                                         // flat table: streets are columns, 1 at the bottom left, 0 on the left
      if (k === 'f4') return [cs[1].l, cs[1].b];
      if (/^tr:/.test(k)) return [cs[1].l, cs[1].t];
      if (i.type === 'split' && ns[0] === 0) return [cs[1].l, cs[1].cy];
      if (i.type === 'street') return [cs[0].cx, cs[0].b];
      if (i.type === 'line') return [cs[0].r, cs[0].b];
    } else {
      if (k === 'f4') return [cs[1].l, cs[1].t];
      if (/^tr:/.test(k)) return [cs[1].r, cs[1].t];
      if (i.type === 'split' && ns[0] === 0) return [cs[1].cx, cs[1].t];
      if (i.type === 'street') return [cs[0].l, cs[0].cy];
      if (i.type === 'line') return [cs[0].l, cs[0].b];
    }
    return [avg(cs.map(c => c.cx)), avg(cs.map(c => c.cy))];
  }
  function paintBoard() {
    const m = byKey(), win = hitN != null ? n => betInfo(n)?.nums.includes(hitN) : () => false;
    q('[data-chips]').innerHTML = otherChips() + [...m].map(([k, c]) => { const p = anchor(k); return p ? `<span class="bchip${win(k) ? ' win' : ''}" style="left:${p[0].toFixed(1)}px;top:${p[1].toFixed(1)}px" data-bk="${k}">${chipHtml(topChip(c), 'xs')}${c !== topChip(c) ? `<i>${eur(c)}</i>` : ''}</span>` : ''; }).join('');
    board.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('hit', +b.dataset.n === hitN));
    board.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('hit', hitN != null && hitN > 0 && betInfo(b.dataset.k).nums.includes(hitN)));
    q('[data-total]').textContent = eur(sum());
    q('[data-undo]').disabled = q('[data-clear]').disabled = !placed.length || busy;
    q('[data-spin]').disabled = !placed.length || busy;
    if (LV) q('[data-spin]').disabled = true;
  }
  new ResizeObserver(() => paintBoard()).observe(board);
  // on a wide screen the racetrack and the table are both on screen; on a phone the Table / Racetrack switch picks one
  function applyView() { q('[data-race]').hidden = !W && view !== 'race'; board.hidden = !W && view === 'race'; root.classList.toggle('race', !W && view === 'race'); }
  applyView();
  const hintW = () => { q('.rl-thint').textContent = tt(W ? 'rt.thintw' : 'rt.thint'); };
  hintW();
  const onMQ = () => { W = MQ.matches; requestAnimationFrame(readSY); root.classList.toggle('wide', W); applyView(); hintW(); paintBoard(); if (LT) paintSeats(LT); };
  MQ.addEventListener?.('change', onMQ); ctx.onDestroy.push(() => MQ.removeEventListener?.('change', onMQ));
  // r36.12 live: the other players' chips, a small chip in each player's colour around the bet's place (up to 3 per bet)
  const OFF = [[.55, -.5], [-.55, -.5], [.55, .5], [-.55, .5]];
  function otherChips() {
    if (!LV || !LT?.others?.length) return '';
    const by = new Map(); for (const [k, i, c] of LT.others) { const a = by.get(k) || new Map(); a.set(i, (a.get(i) || 0) + c); by.set(k, a); }
    const d = W ? 21 : 13, win = hitN != null ? k => betInfo(k)?.nums.includes(hitN) : () => false;
    let h = '';
    for (const [k, a] of by) {
      const p = anchor(k); if (!p) continue;
      [...a].slice(0, 4).forEach(([i, c], j) => { const pl = LT.players[i]; h += `<span class="ochip${win(k) ? ' win' : ''}" style="left:${(p[0] + OFF[j][0] * d).toFixed(1)}px;top:${(p[1] + OFF[j][1] * d).toFixed(1)}px;--pc:${PCOL[i % PCOL.length]}" title="${esc(pl?.name || '')} · ${eur(c)}"></span>`; });
      if (a.size > 4) h += `<span class="ochip more" style="left:${p[0].toFixed(1)}px;top:${(p[1] + d).toFixed(1)}px">+${a.size - 4}</span>`;
    }
    return h;
  }
  // a tap on a number: the middle bets the number, an edge the split / street, a corner the corner / six line
  function tapCell(e, n) {
    if (n === 0) return put('n:0');
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = (e.clientX ?? r.left + r.width / 2) - r.left, y = (e.clientY ?? r.top + r.height / 2) - r.top;
    const c = (n - 1) % 3, row = Math.floor((n - 1) / 3);
    let dc, dr;
    if (W) {                                           // flat table: the bottom edge is the lower number of the street, the left edge the street before
      const ex = Math.min(14, r.width * .24), ey = Math.min(13, r.height * .26);
      dr = x < ex ? -1 : x > r.width - ex ? 1 : 0; dc = y > r.height - ey ? -1 : y < ey ? 1 : 0;
    } else {
      const ex = Math.min(16, r.width * .22), ey = Math.min(11, r.height * .27);
      dc = x < ex ? -1 : x > r.width - ex ? 1 : 0; dr = y < ey ? -1 : y > r.height - ey ? 1 : 0;
    }
    if (dc === 1 && c === 2) dc = 0; if (dr === 1 && row === 11) dr = 0;
    if (dc === -1 && c === 0) {                                     // left side of the row: street, or six line on a row edge
      if (dr === 0) return put(`st:${row * 3 + 1}`);
      if (dr === -1 && row === 0) return put('f4');
      return put(`l:${Math.min(row, row + dr) * 3 + 1}`);
    }
    if (dr === -1 && row === 0) return put(dc === 0 ? `sp:0-${n}` : (dc === -1 ? c - 1 : c) === 0 ? 'tr:0-1-2' : 'tr:0-2-3');
    if (!dc && !dr) return put('n:' + n);
    if (dc && !dr) return put(splitKey(n, n + dc));
    if (!dc && dr) return put(splitKey(n, n + 3 * dr));
    return put(cornerKey(n, n + dc + 3 * dr));
  }
  board.querySelectorAll('[data-n]').forEach(b => b.onclick = e => tapCell(e, +b.dataset.n));
  board.querySelectorAll('[data-k]').forEach(b => b.onclick = () => put(b.dataset.k));
  function canPut(units) {
    if (busy) return false;
    if (LV && LT?.phase !== 'bet') { toast(tt('l.closed'), 'red'); return false; }
    const L = LV ? { maxTotal: LT?.maxTotal || RL.maxTotal } : (S?.settings?.roulette || RL);
    if (sum() + chip * units > L.maxTotal) { toast(`Max ${eur(L.maxTotal)}`, 'red'); return false; }
    return true;
  }
  function put(k) {
    if (!k || !betInfo(k) || !canPut(1)) return;
    placed.push({ k, c: chip }); after();
  }
  function putMany(keys, label) {                      // an announced bet: several ordinary bets, one Undo
    if (!canPut(keys.length)) return;
    const g = uid(); keys.forEach(k => placed.push({ k, c: chip, g })); after();
    toast(tt('rt.placed', { name: label, u: keys.length, x: eur(chip * keys.length) }));
  }
  const after = () => { keep(); sfx.chipPlace(); hitN = null; setPhase(''); paintBoard(); if (LV) queueSend(); };
  // racetrack
  q('[data-race]').querySelectorAll('[data-nb]').forEach(c => c.onclick = () => { const n = +c.dataset.nb; putMany(neighbours(n).map(x => 'n:' + x), tt('rt.nb', { n })); });
  q('[data-race]').querySelectorAll('[data-ann]').forEach(c => c.onclick = () => { const a = ANNOUNCED[c.dataset.ann]; putMany(a.bets, a.name); });

  // ---------- controls ----------
  stage.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; stage.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-selected', String(x === b))); applyView(); paintBoard(); });
  const chipsUi = () => stage.querySelectorAll('[data-chip]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.chip === chip)));
  stage.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; localStorage.setItem('vg-rl-chip', String(chip)); sfx.click(); chipsUi(); });
  chipsUi();
  q('[data-undo]').onclick = () => {
    if (busy) return; if (LV && LT?.phase !== 'bet') return;
    const g = placed.at(-1)?.g; if (g) placed = placed.filter(b => b.g !== g); else placed.pop();
    keep(); sfx.click(); hitN = null; setPhase(''); paintBoard(); if (LV) queueSend();
  };
  // r36.15: the whole bet off the table in one tap (the ✕ next to Undo, or a long press on Undo)
  const clearAll = () => {
    if (busy || !placed.length) return; if (LV && LT?.phase !== 'bet') return;
    placed = []; keep(); sfx.chipSweep(); hitN = null; setPhase(''); paintBoard(); if (LV) queueSend();
    toast(tt('rt.cleared'));
  };
  q('[data-clear]').onclick = clearAll;
  { let lp = 0; const u = q('[data-undo]');
    u.addEventListener('pointerdown', () => { clearTimeout(lp); lp = setTimeout(() => { lp = -1; clearAll(); }, 650); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => u.addEventListener(e, () => { if (lp !== -1) clearTimeout(lp); }));
    u.addEventListener('click', e => { if (lp === -1) { lp = 0; e.stopImmediatePropagation(); } }, true); }
  q('[data-spin]').onclick = async () => {
    if (busy || !placed.length) return;
    const L = S?.settings?.roulette || RL;
    if (sum() < L.min) return toast(`Min ${eur(L.min)}`, 'red');
    if (ctx.demo < sum()) return toast(tt('noBets'), 'red');
    busy = true; hitN = null; paintBoard();
    try {
      const [r] = await Promise.all([tapi('rlSpin', { bets: wire(), k: uid() }), wheelIn()]);
      ctx.setBal(r.demo - r.round.back);                    // while the ball runs the balance shows only the stake gone
      last = r.round;
      S.hist = [{ game: 'roulette', id: r.round.id, at: r.round.at, stake: r.round.staked, back: r.round.back, net: r.round.back - r.round.staked, detail: { n: r.round.n } }, ...(S.hist || [])];
      await spinTo(r.round.n);
      if (!ctx.alive) return;
      await wheelOut(r.round.n);
      if (!ctx.alive) return;
      ctx.setBal(r.demo); showResult(r.round, true);
    } catch (e) { setPhase(''); ctx.err(e); } finally { busy = false; if (ctx.alive) paintBoard(); }
  };
  // ---------- live table: the server runs the round, everyone sees the same spin ----------
  let oSigLast = '[]';
  let LT = null, curRound = null, spunFor = null, shownFor = null, animating = false, sendT = 0, sending = false, dirty = false, stopped = false, pollT = 0;
  const initial = n => esc(String(n || '?').slice(0, 1).toUpperCase());
  // r36.12: everyone at the table with avatar, name, stake and win; the colour ring matches their chips on the table
  const avatar = p => p.pic && AVP[p.av] ? `<img src="/img/avatars/${AVP[p.av]}.webp" alt="" draggable="false">` : `<i>${initial(p.name)}</i>`;
  const seat = (p, i) => `<span class="lp${p.me ? ' me' : ''}${p.back > 0 ? ' won' : ''}" style="--pc:${p.me ? '#f6d77e' : PCOL[i % PCOL.length]}" title="${esc(p.name)}"><span class="av">${avatar(p)}</span><b>${p.me ? tt('rt.you') : esc(p.name)}</b>${p.back != null && p.back > 0 ? `<em class="w">+${eur(p.back)}</em>` : p.bet ? `<em>${eur(p.bet)}</em>` : ''}</span>`;
  function paintSeats(T) {
    const all = T.players.map((p, i) => [p, i]), me = all.filter(([p]) => p.me), rest = all.filter(([p]) => !p.me);
    const list = [...me, ...rest];                                                   // you first, then the others
    q('[data-lvpl]').innerHTML = list.map(([p, i]) => seat(p, i)).join('');
    const MAX = 10, shown = list.slice(0, MAX), more = list.length - shown.length, half = Math.ceil(shown.length / 2);
    q('[data-seatl]').innerHTML = shown.slice(0, half).map(([p, i]) => seat(p, i)).join('');
    q('[data-seatr]').innerHTML = shown.slice(half).map(([p, i]) => seat(p, i)).join('') + (more > 0 ? `<span class="lp more"><b>+${more}</b></span>` : '');
  }
  function queueSend() { clearTimeout(sendT); sendT = setTimeout(sendBets, 220); }
  async function sendBets() {
    if (sending) { dirty = true; return; }
    sending = true;
    do {
      dirty = false;
      try { const r = await tapi('mpRlBet', { table: LV, bets: wire(), rid: uid() }); ctx.setBal(r.demo); if (!dirty) LT = r.table; }
      catch (e) {
        toast(e.message, 'red');
        try { const r = await tapi('mpState', { table: LV }); LT = r.table; ctx.setBal(r.demo); placed = (LT.mine || []).map(b => ({ k: b.k, c: b.c })); keep(); paintBoard(); } catch {}
        dirty = false;
      }
    } while (dirty);
    sending = false;
  }
  async function finish(viaWheel) {
    const T = LT; if (!T || shownFor === T.roundId || animating) return;
    shownFor = T.roundId;
    if (viaWheel) { animating = true; await wheelOut(T.n); animating = false; if (!ctx.alive) return; }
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
    paintSeats(T);
    const oSig = JSON.stringify(T.others || []);                    // the other players' chips moved: redraw the table
    if (oSig !== oSigLast) { oSigLast = oSig; paintBoard(); }
    if (T.roundId !== curRound) {                                    // a new round: the board is clear, chips come from the server
      curRound = T.roundId;
      if (T.phase === 'bet') { placed = (T.mine || []).map(b => ({ k: b.k, c: b.c })); keep(); busy = false; hitN = null; setPhase(''); paintBoard(); }
    }
    if (T.phase === 'spin' && spunFor !== T.roundId) {
      spunFor = T.roundId; busy = true; hitN = null; paintBoard();
      if (T.spinElapsed > 1500 || reduced()) { setPhase('spin'); restOn(T.n); } else { animating = true; wheelIn().then(() => spinTo(T.n, T.phaseMs - 1300)).then(() => { animating = false; if (ctx.alive && LT?.phase === 'result') finish(true); }); }
    }
    if (T.phase === 'result') { if (spunFor !== T.roundId) { spunFor = T.roundId; restOn(T.n); } finish(root.classList.contains('spin')); }
    paintLast();
  }
  let polling = false;
  const NET = LV ? netWatch(ctx, () => { if (!polling && !stopped) { clearTimeout(pollT); livePoll(); } }) : null;   // r36.68
  async function livePoll() {
    if (stopped || !ctx.alive) return; polling = true;
    try { const r = await tapi('mpState', { table: LV }); if (!sending) ctx.setBal(r.demo); NET.ok(); applyLive(r.table); }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; polling = false; return ctx.err(e); } if (!e.status) NET.fail(); }
    polling = false;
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
  await refresh();
  onVisible(ctx, () => { if (!busy) tapi('state', {}).then(s => { S = s; ctx.setBal(s.demo); }).catch(() => {}); });
}
