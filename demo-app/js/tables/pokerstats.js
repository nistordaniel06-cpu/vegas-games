// r37.24 My poker statistics (server: api/_extras.js), from the player's own last 1,000 hands.
import { tapi, eur, tt, cardHtml } from './shell.js';
import { modal } from '../ui.js';
import { handName, L as ro } from './tt.js';
const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', day = t => new Date(t).toLocaleDateString(ro() ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Bucharest' });
export function statsSheet() {
  modal(tt('ps.t'), `<div class="tg-rules pks" data-pks><p>${tt('ps.load')}</p></div>`, async b => {
    const box = b.querySelector('[data-pks]'); let j, k = 'all'; try { j = await tapi('pkStats'); } catch (e) { box.textContent = e.message; return; }
    const paint = () => {
      const s = j[k], c = (v, l, cls = '') => `<div class="k"><b class="${cls}">${v}</b><small>${l}</small></div>`; if (!j.all.n) { box.innerHTML = `<p>${tt('ps.none')}</p>`; return; }
      const L = [0, ...j.line], lo = Math.min(0, ...L), hi = Math.max(0, ...L), h = hi - lo || 1, X = i => L.length > 1 ? i / (L.length - 1) * 300 : 150, Y = v => 6 + (hi - v) / h * 78;
      box.innerHTML = `<div class="tg-seg" role="group">${[['all', tt('ps.all')], ['holdem', 'Hold’em'], ['omaha', 'Omaha']].map(([x, l]) => `<button type="button" data-k="${x}" aria-selected="${x === k}">${l}</button>`).join('')}</div>
        ${!s.n ? `<p>${tt('ps.none')}</p>` : `<div class="pks-g">${c(s.n, tt('ps.hands'))}${c(`${s.won} (${pc(s.won, s.n)})`, tt('ps.won'))}${c((s.net > 0 ? '+' : s.net < 0 ? '−' : '') + eur(Math.abs(s.net)), tt('ps.net'), s.net < 0 ? 'neg' : 'pos')}${s.big ? c('+' + eur(s.big.net), `${tt('ps.big')}, ${day(s.big.at)}`) : ''}${s.known ? c(pc(s.played, s.known), tt('ps.vp')) + c(pc(s.sdWon, s.sd), tt('ps.sd')) : ''}</div>
        ${s.best ? `<h3>${tt('ps.best')}</h3><div class="pks-b"><div>${s.best.cards.split(' ').map(x => cardHtml(x)).join('')}</div><b>${handName(s.best.name)}</b><small>${day(s.best.at)}</small></div>` : ''}`}
        ${k === 'all' && L.length > 2 ? `<h3>${tt('ps.line')}</h3><svg class="pks-l" viewBox="0 0 300 90" role="img" aria-label="${tt('ps.line')}: ${eur(L[L.length - 1])}"><line x1="0" x2="300" y1="${Y(0)}" y2="${Y(0)}"/><polyline points="${L.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/></svg><p class="pks-e"><span>0</span><b>${(L[L.length - 1] < 0 ? '−' : '+') + eur(Math.abs(L[L.length - 1]))}</b></p>` : ''}
        <p class="pks-n">${j.capped ? tt('ps.cap') : ''} ${s.n && s.known < s.n ? tt('ps.new') : ''}</p>`;
      box.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { k = x.dataset.k; paint(); });
    }; paint();
  }, null, { vgp: true });
}
