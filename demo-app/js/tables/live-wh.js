// r36 "Vegas Wheel Live": a shared 54-segment wheel drawn in SVG; bets on 1, 3, 12, 25, 51 and the two bonus rounds
// (Chest Hunt: pick one of six chests; Star Race: pick one of five stars). The server picks the segment and every
// bonus value; this file only turns the wheel to that segment and sends the pick.
import { eur, tt, sfx, reduced } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive } from './tt.js';
import { WH_WHEEL } from './core2.js';

const N = WH_WHEEL.length, SEG = 360 / N;
const COL = { 1: '#2b5fb8', 3: '#c0392b', 12: '#11823b', 25: '#b8860b', 51: '#e2b45a', chest: '#7a4a00', race: '#5b21b6' };
const LBL = { chest: '◆', race: '★' };
function wheelSvg() {
  const r = 100, p = a => [r + 96 * Math.sin(a * Math.PI / 180), r - 96 * Math.cos(a * Math.PI / 180)];
  return `<svg viewBox="0 0 200 200" class="wh-svg" aria-hidden="true"><g data-rot>${WH_WHEEL.map((s, i) => {
    const a0 = i * SEG - SEG / 2, a1 = a0 + SEG, [x0, y0] = p(a0), [x1, y1] = p(a1), [tx, ty] = [r + 78 * Math.sin(i * SEG * Math.PI / 180), r - 78 * Math.cos(i * SEG * Math.PI / 180)];
    return `<path d="M100 100L${x0.toFixed(2)} ${y0.toFixed(2)}A96 96 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${COL[s]}" stroke="#1a0d00" stroke-width=".6"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${(i * SEG).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})" text-anchor="middle" dominant-baseline="middle" font-size="${s.length > 1 && !LBL[s] ? 6.5 : 8}" font-weight="800" fill="#fff">${LBL[s] || s}</text>`;
  }).join('')}<circle cx="100" cy="100" r="30" fill="#1a0d00" stroke="#e2b45a" stroke-width="3"/><text x="100" y="100" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="800" fill="#e2b45a">VEGAS</text></g>
    <path d="M100 2l7 14h-14z" fill="#f2cf7a" stroke="#1a0d00"/></svg>`;
}
export async function mount(ctx) {
  let spun = '', rot = 0, raf = 0;
  ctx.onDestroy.push(() => cancelAnimationFrame(raf));
  const setRot = d => { rot = d; const g = ctx.stage.querySelector('[data-rot]'); if (g) g.setAttribute('transform', `rotate(${(-d).toFixed(2)} 100 100)`); };
  function spinTo(pos, dur) {
    const end = Math.ceil(rot / 360) * 360 + 360 * 4 + pos * SEG, start = rot, t0 = performance.now();
    if (reduced() || dur < 800) return setRot(pos * SEG);
    const ease = t => 1 - Math.pow(1 - t, 3);
    const f = ts => { const t = Math.min(1, (ts - t0) / dur); setRot(start + (end - start) * ease(t)); if (t < 1) raf = requestAnimationFrame(f); else sfx.stop?.(); };
    raf = requestAnimationFrame(f);
  }
  const X = xTable(ctx, {
    game: 'wheel',
    phaseText: (T, s) => T.phase === 'spin' ? tt('l.spinning') : T.phase === 'bonus' ? tt('wh.bonus') + ' · ' + s + 's' : tt('l.nextround', { s }),
    spots: (T, A) => `<div class="wh-spots">${['1', '3', '12', '25', '51'].map(k => A.spot(k, k, k + ':1', 'w' + k)).join('')}${A.spot('chest', '◆ ' + tt('wh.chest'), '', 'wchest')}${A.spot('race', '★ ' + tt('wh.race'), '', 'wrace')}</div>`,
    onPhase: (T, prev) => { if (T.phase === 'bonus') sfx.win?.(true); },
    info(T, A, s) {
      if (T.phase === 'bonus') return T.inBonus ? (T.bonus.pick == null ? tt('wh.pick', { s }) : tt('wh.picked')) : tt('wh.notin');
      return '';
    },
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive('wheel', { min: T.min, max: T.max });
      const area = A.q('[data-area]');
      if (!area.querySelector('.wh-svg')) { area.innerHTML = `<div class="wh-wrap">${wheelSvg()}</div><div class="wh-hist" data-wh></div><div class="wh-bonus" data-bonus></div>`; setRot(rot); }
      area.querySelector('[data-wh]').innerHTML = (T.hist || []).slice(0, 14).map(h => `<i class="lr w-${h.s}">${LBL[h.s] || h.s}</i>`).join('');
      if (T.phase === 'spin' && spun !== T.roundId) { spun = T.roundId; sfx.spin?.(); spinTo(T.pos, T.spinElapsed > 1500 ? 0 : T.phaseMs - T.spinElapsed - 300); }
      else if (T.pos != null && T.phase !== 'spin' && spun !== T.roundId) { spun = T.roundId; setRot(T.pos * SEG); }
      const B = T.bonus, box = area.querySelector('[data-bonus]');
      if (!B) { box.innerHTML = ''; return; }
      const canPick = T.phase === 'bonus' && T.inBonus && B.pick == null;
      if (B.kind === 'chest') {
        box.innerHTML = `<h3>◆ ${tt('wh.chest')}</h3><div class="wh-chests">${Array.from({ length: 6 }, (_, i) => `<button type="button" class="wh-chest${B.pick === i ? ' mine' : ''}" data-pick="${i}" ${canPick ? '' : 'disabled'} aria-label="Chest ${i + 1}">${B.vals ? `<b>${B.vals[i]}×</b>` : '◆'}</button>`).join('')}</div>`;
      } else {
        const place = i => B.order ? B.order.indexOf(i) + 1 : null;
        box.innerHTML = `<h3>★ ${tt('wh.race')}</h3><p class="wh-places">${B.place.map((m, i) => `<span>${tt('wh.place', { p: i + 1, m })}</span>`).join('')}</p>
          <div class="wh-lanes">${Array.from({ length: 5 }, (_, i) => `<button type="button" class="wh-lane${B.pick === i ? ' mine' : ''}" data-pick="${i}" ${canPick ? '' : 'disabled'} style="--p:${place(i) ? (6 - place(i)) * 18 : 0}%"><i>★</i><span>Star ${i + 1}</span>${place(i) ? `<b>${place(i)}. · ${B.place[place(i) - 1]}×</b>` : ''}</button>`).join('')}</div>`;
      }
      box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sfx.click(); A.send('pick', { i: +b.dataset.pick, round: T.roundId }); });
    }
  });
  await X.start();
}
