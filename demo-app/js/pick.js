// r37.21 "Surprise me" (a slot the player has not played yet) and "Compare two slots". Loaded when used.
import * as st from './store.js';
import { GAMES, JACKPOTS } from './data.js';
import { entry } from './registry.js';
import { esc, modal, go, pageCss } from './ui.js';
import { volLabel } from './collections.js';
import { sfx } from './sound.js';
const open = () => GAMES.filter(g => g.enabled !== false), cov = g => '/' + String(entry(g).coverImage || '').replace(/^\//, ''), still = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('reduce');
const KEY = 'vg-played', local = () => { try { return [...JSON.parse(localStorage.getItem(KEY) || '[]'), ...JSON.parse(localStorage.getItem('vg-recent') || '[]')]; } catch { return []; } };
let last = [];
export async function surprise() {
  pageCss(); let done = new Set(local()); if (st.me()) try { const r = await st.api('played'); done = new Set([...done, ...r.games]); try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch {} } catch {}
  const all = open(); if (!all.length) return; let tm = 0;
  modal('Surprise me', `<div class="sp-b"><div class="sp-c" data-c></div><h3 data-n>&nbsp;</h3><p class="muted" data-s></p><div class="sp-f"><button class="btn btn-ghost" data-again>Another one</button><button class="btn btn-gold" data-play>Play</button></div></div>`, b => {
    const $ = s => b.querySelector(s); let g = null;
    const show = x => { $('[data-c]').innerHTML = `<img src="${cov(x)}" alt="" width="300" height="400">`; };
    const draw = () => {
      clearTimeout(tm); let L = all.filter(x => !done.has(x.id)); const fresh = L.length > 0; if (!fresh) L = all; const M = L.filter(x => !last.includes(x.id)); if (M.length) L = M; g = L[Math.floor(Math.random() * L.length)]; last = [g.id, ...last].slice(0, 8);
      const btn = $('[data-play]'); btn.disabled = $('[data-again]').disabled = true; $('[data-n]').innerHTML = '&nbsp;'; $('[data-s]').textContent = ''; let i = 0; const n = still() ? 0 : 9;
      const step = () => { if (!b.isConnected) return; if (i < n) { show(all[Math.floor(Math.random() * all.length)]); sfx.wheel?.(); tm = setTimeout(step, 60 + i * 16); i++; return; } show(g); $('[data-c]').classList.remove('in'); void $('[data-c]').offsetWidth; $('[data-c]').classList.add('in'); sfx.coin?.(); $('[data-n]').textContent = g.title; $('[data-s]').textContent = fresh ? 'You have not played this one yet.' : 'You have played every slot. Here is one to visit again.'; btn.disabled = $('[data-again]').disabled = false; }; step();
    };
    $('[data-again]').onclick = draw; $('[data-play]').onclick = () => { if (g) go('#/game/' + g.id); }; draw();
  });
}
export function comparePage(view, { q, backHead }) {
  pageCss(); const L = open().slice().sort((a, b) => a.title.localeCompare(b.title)), ok = id => L.some(g => g.id === id); let a = ok(q?.get('a')) ? q.get('a') : '', b = ok(q?.get('b')) ? q.get('b') : ''; const rec = local().filter(ok); a ||= rec[0] || L[0]?.id; b ||= rec.find(x => x !== a) || L.find(g => g.id !== a)?.id;
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('Compare two slots', '#/slots')}<div data-cmp></div></div>`; const box = view.querySelector('[data-cmp]'), by = id => L.find(g => g.id === id); let R = null;
  const sel = (k, v) => `<label class="sr" for="cm${k}">Slot</label><select id="cm${k}" class="inp" data-p="${k}">${L.map(g => `<option value="${g.id}"${g.id === v ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select>`;
  const top = g => { const d = R?.RULES[g.id]; if (!d?.entries) return null; const m = Math.max(...d.entries.flatMap(e => Object.values(e.pays || {})).filter(Number.isFinite)); return m * (d.payBasis === 'stake' ? 1 : 1 / d.lines) * R.kOf(d, d.choices ? 1 : undefined) * (g.payout ?? 100) / 100; };
  const x = v => v == null || !Number.isFinite(v) ? '…' : `×${v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1).replace(/\.0$/, '')}`;
  function paint() {
    const A = by(a), B = by(b); if (!A || !B) return; const f = [A.feats || [], B.feats || []], same = f[0].filter(v => f[1].includes(v)), cap = g => R ? (R.RULES[g.id]?.maxWin ? x(R.RULES[g.id].maxWin) : 'No set limit') : '…', jp = g => JACKPOTS[g.jackpot] ? (st.conf().jackpots?.[g.jackpot]?.name || JACKPOTS[g.jackpot].name) : 'No';
    const rows = [['Lines', A.label || `${A.lines} LINES`, B.label || `${B.lines} LINES`], ['Volatility', volLabel(A), volLabel(B)], ['Lowest stake', st.fmt(A.minBet), st.fmt(B.minBet)], ['Highest stake', st.fmt(A.maxBet), st.fmt(B.maxBet)], ['Best symbol', x(top(A)), x(top(B))], ['Limit of one round', cap(A), cap(B)], ['Jackpot', jp(A), jp(B)]];
    box.innerHTML = `<div class="vsx-h">${[[A, 'a'], [B, 'b']].map(([g, k]) => `<div>${sel(k, g.id)}<a href="#/game/${g.id}"><img src="${cov(g)}" alt="${esc(g.title)}" width="300" height="400"></a><b>${esc(g.title)}</b><a class="btn btn-gold" href="#/game/${g.id}">Play</a></div>`).join('')}</div>
      <div class="card vsx-t"><table><tbody>${rows.map(([n, u, v]) => `<tr><td class="${u !== v ? 'vdf' : ''}">${esc(u)}</td><th scope="row">${n}</th><td class="${u !== v ? 'vdf' : ''}">${esc(v)}</td></tr>`).join('')}</tbody></table><p class="muted">Best symbol and the limit are times the stake. What differs is shown in gold.</p></div>
      <div class="card vsx-f"><h2>Special features</h2><div>${[0, 1].map(i => `<ul>${f[i].map(v => `<li class="${same.includes(v) ? '' : 'vdf'}">${esc(v)}</li>`).join('')}</ul>`).join('')}</div></div>`;
    box.querySelectorAll('[data-p]').forEach(s => s.onchange = () => { const v = s.value; if (s.dataset.p === 'a') { if (v === b) b = a; a = v; } else { if (v === a) a = b; b = v; } history.replaceState(null, '', `#/compare?a=${a}&b=${b}`); paint(); });
  }
  paint(); import('./v2/index.js').then(m => { R = m; if (box.isConnected) paint(); }).catch(() => {});
}
