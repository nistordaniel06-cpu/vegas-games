// r36 "Vegas Wheel Live": a shared 54-segment wheel drawn in SVG; bets on 1, 3, 12, 25, 51 and the two bonus rounds
// (Chest Hunt: pick one of six chests; Star Race: pick one of five stars). The server picks the segment, the Lucky Slot
// and every bonus value; this file only shows them and sends the pick.
// r36.57: one screen, no scrolling: the Lucky Slot (two reels: a bet spot and a multiplier) above a big wheel in a
// gold rim with lights (Canva art), the pointer on top, results and bonus rounds over the wheel, the seven bets in one row.
import { eur, tt, sfx, reduced } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive } from './tt.js';
import { WH_WHEEL, WH_TOP } from './core2.js';

const N = WH_WHEEL.length, SEG = 360 / N, SLOT_MS = 1800;
const COL = { 1: '#1f6fff', 3: '#e3262f', 12: '#12a24a', 25: '#ffa51f', 51: '#ffe27a', chest: '#c2185b', race: '#7b2cff' };
const IMG = { chest: '/assets/tables/wh-chest.webp', race: '/assets/tables/wh-star.webp' };
const NAME = k => k === 'chest' ? tt('wh.chest') : k === 'race' ? tt('wh.race') : k;
const sym = k => IMG[k] ? `<img src="${IMG[k]}" alt="${NAME(k)}" draggable="false">` : `<b class="wn n${k}">${k}</b>`;
function wheelSvg() {
  const r = 100, p = (a, d) => [r + d * Math.sin(a * Math.PI / 180), r - d * Math.cos(a * Math.PI / 180)];
  return `<svg viewBox="0 0 200 200" class="wh-svg" aria-hidden="true"><g data-rot>${WH_WHEEL.map((s, i) => {
    const a0 = i * SEG - SEG / 2, a1 = a0 + SEG, [x0, y0] = p(a0, 100), [x1, y1] = p(a1, 100), [tx, ty] = p(i * SEG, 82), rot = (i * SEG).toFixed(2);
    const mark = IMG[s] ? `<image href="${IMG[s]}" x="${(tx - 7).toFixed(1)}" y="${(ty - 7).toFixed(1)}" width="14" height="14" transform="rotate(${rot} ${tx.toFixed(1)} ${ty.toFixed(1)})"/>`
      : `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${rot} ${tx.toFixed(1)} ${ty.toFixed(1)})" text-anchor="middle" dominant-baseline="central" font-size="${s.length > 1 ? 8 : 10}" font-weight="900" fill="${s === '51' || s === '25' ? '#2a1300' : '#fff'}" stroke="#0006" stroke-width=".4" paint-order="stroke">${s}</text>`;
    return `<path d="M100 100L${x0.toFixed(2)} ${y0.toFixed(2)}A100 100 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${COL[s]}" stroke="#ffe9a8" stroke-width=".55"/>${mark}`;
  }).join('')}<circle cx="100" cy="100" r="58" fill="none" stroke="#ffe9a866" stroke-width="1"/></g>
    <defs><radialGradient id="whsh" cx="50%" cy="50%" r="50%"><stop offset=".3" stop-color="#000" stop-opacity=".5"/><stop offset=".62" stop-color="#000" stop-opacity=".06"/><stop offset=".9" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient><linearGradient id="whgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <circle cx="100" cy="100" r="100" fill="url(#whsh)"/><path d="M4 88A97 97 0 0 1 196 88Q100 40 4 88Z" fill="url(#whgl)"/>
    <circle cx="100" cy="100" r="27" fill="#14060a" stroke="#e2b45a" stroke-width="3"/><image href="/img/logo-sm.webp" x="78" y="86" width="44" height="29"/></svg>`;
}
export async function mount(ctx) {
  let spun = '', slotFor = '', rot = 0, raf = 0, slotT = 0, wheelT = 0, ro = null;
  ctx.onDestroy.push(() => { cancelAnimationFrame(raf); clearInterval(slotT); clearTimeout(wheelT); ro?.disconnect(); });
  const setRot = d => { rot = d; const g = ctx.stage.querySelector('[data-rot]'); if (g) g.setAttribute('transform', `rotate(${(-d).toFixed(2)} 100 100)`); };
  function spinTo(pos, dur) {
    const end = Math.ceil(rot / 360) * 360 + 360 * 4 + pos * SEG, start = rot, t0 = performance.now();
    if (reduced() || dur < 800) return setRot(pos * SEG);
    const ease = t => 1 - Math.pow(1 - t, 3);
    let pin = Math.floor(start / SEG), at = 0;   // r37.19: a click for every pin that passes the pointer, slower and slower
    const f = ts => { const t = Math.min(1, (ts - t0) / dur), d = start + (end - start) * ease(t), n = Math.floor(d / SEG); setRot(d); if (n !== pin) { pin = n; if (ts - at > 48) { at = ts; sfx.tb('tick'); } } if (t < 1) raf = requestAnimationFrame(f); else sfx.tb('land'); };
    raf = requestAnimationFrame(f);
  }
  // the Lucky Slot: idle, spinning, or showing what the server drew
  function slotShow(top, state) {
    const box = ctx.stage.querySelector('[data-slot]'); if (!box) return;
    const r1 = box.querySelector('[data-r1]'), r2 = box.querySelector('[data-r2]');
    box.dataset.st = state;
    if (state === 'idle') { r1.innerHTML = `<b class="wq">?</b>`; r2.innerHTML = `<b class="wq">?</b>`; return; }
    if (state === 'spin') { const k = WH_TOP.reel[Math.floor(Math.random() * 5)], m = WH_TOP.mult[Math.floor(Math.random() * 5)][0]; r1.innerHTML = sym(k); r2.innerHTML = `<b class="wm">×${m}</b>`; return; }
    const k = top?.k || top?.near?.[0], m = top?.k ? top.m : top?.near?.[1];
    r1.innerHTML = k ? sym(k) : ''; r2.innerHTML = m ? `<b class="wm">×${m}</b>` : '';
  }
  function runSlot(T, ms) {
    clearInterval(slotT);
    if (reduced() || ms <= 0) { slotShow(T.top, T.top?.k ? 'hit' : 'miss'); return; }
    slotShow(null, 'spin'); slotT = setInterval(() => slotShow(null, 'spin'), 90);
    ctx.later(() => { clearInterval(slotT); slotShow(T.top, T.top?.k ? 'hit' : 'miss'); if (T.top?.k) sfx.tb('win', { x: 3 }); }, ms);
  }
  function size() {
    const big = ctx.stage.querySelector('.wh-big'); if (!big) return;
    const W = big.clientWidth, H = big.clientHeight, R = Math.min(W * 1.18, (H - 6) * 1.6, 620);
    big.style.setProperty('--R', R + 'px'); big.style.setProperty('--top', Math.max(6, (H - R) / 2) + 'px');
  }
  const X = xTable(ctx, {
    game: 'wheel',
    sayResult: T => T.seg ? tt('wh.stop', { k: NAME(T.seg) }) : '',
    phaseText: (T, s) => T.phase === 'spin' ? tt('l.spinning') : T.phase === 'bonus' ? tt('wh.bonus') + ' · ' + s + 's' : tt('l.nextround', { s }),
    spots: (T, A) => {
      const hit = T.phase !== 'bet' && T.top?.k ? T.top : null;
      return `<div class="wh-spots">${['1', '3', '12', '25', '51', 'chest', 'race'].map(k => {
        const x = hit && hit.k === k ? `<i class="wh-x">×${hit.m}</i>` : '';
        return A.spot(k, (IMG[k] ? `<img class="wh-si" src="${IMG[k]}" alt="" draggable="false">` : `<span class="wh-sn n${k}">${k}</span>`) + x, IMG[k] ? (k === 'chest' ? 'Chest' : 'Star') : k + ':1', 'w' + k + (T.phase !== 'bet' && T.seg === k && T.phase === 'result' ? ' won' : ''));
      }).join('')}</div>`;
    },
    onPhase: (T, prev) => { if (T.phase === 'bonus') sfx.tb('win', { x: 6 }); },
    info(T, A, s) {
      if (T.phase === 'bonus') return T.inBonus ? (T.bonus.pick == null ? tt('wh.pick', { s }) : tt('wh.picked')) : tt('wh.notin');
      if (T.phase === 'spin' && T.spinElapsed >= SLOT_MS - 200) return T.top?.k ? tt('wh.slothit', { k: NAME(T.top.k), m: T.top.m }) : tt('wh.slotmiss');
      if (T.phase === 'bet' && !A.total()) return tt('wh.tap');
      return '';
    },
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive('wheel', { min: T.min, max: T.max });
      const area = A.q('[data-area]');
      if (!area.querySelector('.wh-svg')) {
        area.classList.add('wh-area');
        area.innerHTML = `<div class="wh-slot" data-slot data-st="idle" aria-label="${tt('wh.slot')}"><img class="wh-slotf" src="/assets/tables/wh-slot.webp" alt="" draggable="false"><span class="wr r1" data-r1></span><span class="wr r2" data-r2></span></div>
          <div class="wh-big"><div class="wh-disc">${wheelSvg()}<img class="wh-rim" src="/assets/wheel/rim.webp" alt="" draggable="false"></div><img class="wh-ptr" src="/assets/wheel/pointer.webp" alt="" draggable="false">
            <div class="wh-hist" data-wh></div><div class="wh-over" data-over></div></div>`;
        setRot(rot); slotShow(null, 'idle');
        ro = new ResizeObserver(size); ro.observe(area.querySelector('.wh-big')); size();
      }
      area.querySelector('[data-wh]').innerHTML = (T.hist || []).slice(0, 12).map(h => `<i class="lr w-${h.s}">${h.s === 'chest' ? '◆' : h.s === 'race' ? '★' : h.s}${h.x ? `<sup>×${h.x}</sup>` : ''}</i>`).join('');
      // the slot spins for the first 1.8 s of the spin phase, then the wheel turns to the segment the server drew
      if (T.phase === 'spin' && spun !== T.roundId) {
        spun = T.roundId; slotFor = T.roundId;
        const el = T.spinElapsed || 0;
        runSlot(T, SLOT_MS - el);
        clearTimeout(wheelT);
        const go = () => spinTo(T.pos, T.phaseMs - Math.max(el, SLOT_MS) - 300);
        if (el < SLOT_MS && !reduced()) wheelT = setTimeout(go, SLOT_MS - el); else go();
      } else if (T.pos != null && T.phase !== 'spin' && spun !== T.roundId) { spun = T.roundId; setRot(T.pos * SEG); }
      if (T.phase === 'bet' && slotFor && slotFor !== T.roundId) { slotFor = ''; clearInterval(slotT); slotShow(null, 'idle'); }
      else if (T.phase !== 'bet' && T.phase !== 'spin' && slotFor !== T.roundId) { slotFor = T.roundId; slotShow(T.top, T.top?.k ? 'hit' : 'miss'); }
      const over = area.querySelector('[data-over]'), B = T.bonus; let html = '';
      if (!B) {
        if (T.phase === 'result' && T.seg) {
          const x = T.top?.k === T.seg ? T.top.m : 0, r = T.result;
          html = `<div class="wh-res"><span class="wh-tok w-${T.seg}">${sym(T.seg)}${x ? `<i>×${x}</i>` : ''}</span><b>${r ? (r.back > 0 ? tt('x.won', { x: eur(r.back) }) : tt('x.lost')) : tt('wh.stop', { k: NAME(T.seg) })}</b></div>`;
        }
        if (over.dataset.h !== html) { over.dataset.h = html; over.innerHTML = html; }   // only when it changed: the banner animates once
        return;
      }
      const canPick = T.phase === 'bonus' && T.inBonus && B.pick == null;
      const x = T.top?.k === T.seg ? `<i class="wh-bx">×${T.top.m}</i>` : '';
      if (B.kind === 'chest') {
        html = `<div class="wh-bonus"><h3><img src="${IMG.chest}" alt="">${tt('wh.chest')}${x}</h3><div class="wh-chests">${Array.from({ length: 6 }, (_, i) => `<button type="button" class="wh-chest${B.pick === i ? ' mine' : ''}${B.vals ? ' open' : ''}" data-pick="${i}" ${canPick ? '' : 'disabled'} aria-label="Chest ${i + 1}"><img src="${IMG.chest}" alt="" draggable="false">${B.vals ? `<b>${B.vals[i]}×</b>` : ''}</button>`).join('')}</div></div>`;
      } else {
        const place = i => B.order ? B.order.indexOf(i) + 1 : null;
        html = `<div class="wh-bonus"><h3><img src="${IMG.race}" alt="">${tt('wh.race')}${x}</h3><p class="wh-places">${B.place.map((m, i) => `<span>${tt('wh.place', { p: i + 1, m })}</span>`).join('')}</p>
          <div class="wh-lanes">${Array.from({ length: 5 }, (_, i) => `<button type="button" class="wh-lane${B.pick === i ? ' mine' : ''}" data-pick="${i}" ${canPick ? '' : 'disabled'} style="--p:${place(i) ? (6 - place(i)) * 18 : 0}%"><img src="${IMG.race}" alt="" draggable="false"><span>Star ${i + 1}</span>${place(i) ? `<b>${place(i)}. · ${B.place[place(i) - 1]}×</b>` : ''}</button>`).join('')}</div></div>`;
      }
      if (over.dataset.h === html) return;
      over.dataset.h = html; over.innerHTML = html;
      over.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sfx.click(); A.send('pick', { i: +b.dataset.pick, round: T.roundId }); });
    }
  });
  await X.start();
}
