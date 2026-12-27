// r37.24 Players whose messages and reactions you do not want to see. Kept in the account, so it works on every phone.
import { st, tt, esc, toast } from './shell.js';
import { modal } from '../ui.js';
export const ignored = p => !!p && (st.me()?.ign || []).some(x => x.k === p);
/** the sheet: who wrote or reacted lately, and who is ignored now */
export function ignoreSheet(T, done) {
  const seen = new Map(); for (const m of [...(T?.chat || []), ...(T?.log || []).filter(l => l.k === 'react')]) if (m.p && !m.me && m.name) { seen.delete(m.p); seen.set(m.p, m.name); }
  modal(tt('ig.t'), '<div class="tg-rules ign" data-ign></div>', b => {
    const box = b.querySelector('[data-ign]'), row = (k, n, on) => `<div class="ign-r"><b>${esc(n)}</b><button type="button" class="tg-btn sm ${on ? 'ghost' : 'gold'}" data-k="${k}" data-n="${esc(n)}" data-on="${on ? 0 : 1}">${tt(on ? 'ig.show' : 'ig.hide')}</button></div>`;
    const paint = () => { const I = st.me()?.ign || [], N = [...seen].reverse().filter(([k]) => !I.some(x => x.k === k)).slice(0, 12); box.innerHTML = `<p>${tt('ig.sub')}</p>${N.length ? `<h3>${tt('ig.now')}</h3>${N.map(([k, n]) => row(k, n, false)).join('')}` : ''}<h3>${tt('ig.list')}</h3>${I.length ? I.map(x => row(x.k, x.name || '…', true)).join('') : `<p>${tt('ig.none')}</p>`}`; };
    box.onclick = async e => { const x = e.target.closest('[data-k]'); if (!x) return; x.disabled = true; try { await st.api('ignore', { k: x.dataset.k, name: x.dataset.n, on: x.dataset.on === '1' }); paint(); done?.(); } catch (err) { toast(err.message, 'red'); x.disabled = false; } }; paint();
  }, null, { vgp: true });
}
