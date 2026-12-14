// Last 20 rounds: Demo rounds are kept on the device, Real rounds come from the server's own round log.
import * as st from './store.js';
import { GAMES } from './data.js';
import { esc, when } from './ui.js';
const KEEP = 20;
const title = id => GAMES.find(g => g.id === id)?.title || id;
export function logRound(game, stake, win, free = false) {
  const g = st.state().guest; if (!g) return;
  (g.rounds ||= []).unshift({ at: Date.now(), game, stake: st.round2(stake), win: st.round2(win), free: !!free });
  g.rounds.length = Math.min(g.rounds.length, KEEP); st.save();
}
export async function recentRounds(mode) {
  if (mode === 'real' && st.me()) { const { rows } = await st.api('history', { kind: 'spins' }); return rows.slice(0, KEEP).map(r => ({ at: r.at, game: r.game, stake: r.stake, win: r.win, free: !!r.meta?.free })); }
  return (st.state().guest?.rounds || []).slice(0, KEEP);
}
export function roundsHtml(rows, mode) {
  if (!rows.length) return `<div class="empty">${mode === 'real' ? 'No Real-mode rounds yet.' : 'Play a few Demo rounds and they show up here.'}</div>`;
  const best = rows.reduce((m, r) => Math.max(m, r.win), 0), total = rows.reduce((s, r) => s + r.win - (r.free ? 0 : r.stake), 0);
  return `<table class="tbl rnd"><thead><tr><th>When</th><th>Slot</th><th class="r">Stake</th><th class="r">Win</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.win > 0 ? 'rw' : ''}"><td>${when(r.at)}</td><td>${esc(title(r.game))}${r.free ? '<br><span class="muted" style="font-size:12px">Free spin</span>' : ''}</td><td class="r num">${st.fmt(r.stake)}</td><td class="r num">${r.win > 0 ? '<b>' + st.fmt(r.win) + '</b>' : '—'}</td></tr>`).join('')}</tbody></table>
    <p class="muted" style="font-size:13px;margin-top:10px">Last ${rows.length} rounds · biggest win <b>${st.fmt(best)}</b> · net <b>${total >= 0 ? '+' : '−'}${st.fmt(Math.abs(total))}</b></p>`;
}
export async function roundsBox(el, mode) {
  el.innerHTML = '<div class="empty">Loading…</div>';
  try { const rows = await recentRounds(mode); if (el.isConnected) el.innerHTML = roundsHtml(rows, mode); }
  catch (e) { if (el.isConnected) el.innerHTML = `<div class="empty">${esc(e.message || 'Could not load.')}</div>`; }
}
