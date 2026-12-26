// r37.13 A tournament on the slot you are playing: your place shows on the trophy button and the board is asked again every
// 20 seconds (and soon after a win), only while the page is visible and a tournament is running.
import * as st from './store.js';
export function liveBoard(g, btn) {
  let ev = [], stop = false, t = 0; const live = () => ev.some(e => e.status === 'live' && e.end > Date.now());
  const paint = () => { if (!btn) return; let p = btn.querySelector('.lt-pl'); const e = ev.find(x => x.status === 'live' && x.end > Date.now()); if (!e) return p?.remove(); if (!p) { p = document.createElement('i'); p.className = 'lt-pl'; btn.append(p); } p.textContent = e.me ? '#' + e.me.rank : 'LIVE'; };
  const refresh = async () => { const j = await st.api('evBoard', { game: g.id }, { timeout: 8000 }); ev = j.events || []; paint(); return ev; };
  const next = ms => { clearTimeout(t); if (!stop) t = setTimeout(async () => { if (!document.hidden && navigator.onLine) await refresh().catch(() => {}); next(live() ? 20000 : 300000); }, ms); };
  next(1200); return { live, events: () => ev, refresh, poke: () => { if (live()) next(1500); }, stop: () => { stop = true; clearTimeout(t); } };
}
