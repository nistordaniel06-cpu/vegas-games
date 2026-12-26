// r36.87: the trophy button inside a slot: Stats (with a replay of the best win), Missions and Tournament for this game.
// Stats and the best round are kept in this browser, per account; nothing here can change a balance except the mission
// buttons, which use the same server actions as the Missions page.
import * as st from './store.js';
import { modal, esc, art, toast, confetti, go, when, timeLeft } from './ui.js';
const key = (gid, mode) => `vg-gs:${mode === 'real' ? st.me()?.username || '' : 'guest'}:${gid}`;
const EMPTY = () => ({ n: 0, in: 0, out: 0, best: null, bon: [] });
export const gameStats = (gid, mode) => { try { return { ...EMPTY(), ...JSON.parse(localStorage.getItem(key(gid, mode))) }; } catch { return EMPTY(); } };
const put = (gid, mode, s) => { try { localStorage.setItem(key(gid, mode), JSON.stringify(s)); } catch { try { delete s.best?.round; localStorage.setItem(key(gid, mode), JSON.stringify(s)); } catch {} } };
/** after every finished round: r = { stake, paid (what it cost), win, round, k, bonus (total of the bonus or 0) } */
export function noteGame(gid, mode, r) {
  const s = gameStats(gid, mode), c = v => Math.round(v * 100) / 100;
  s.n++; s.in = c(s.in + (r.paid || 0)); s.out = c(s.out + (r.win || 0));
  if (r.win > 0 && r.stake > 0 && r.win / r.stake > (s.best ? s.best.w / s.best.b : 0)) {
    const round = r.round && r.round.done !== false && Array.isArray(r.round.steps) ? { ...r.round, k: r.k } : null, big = round && JSON.stringify(round).length > 60000;
    s.best = { w: r.win, b: r.stake, t: Date.now(), ...(round && !big ? { round } : {}) };
  }
  if (r.bonus != null) s.bon = [{ w: r.bonus, b: r.stake, t: Date.now() }, ...s.bon].slice(0, 10);
  put(gid, mode, s);
}
const forGame = (m, gid) => m.enabled !== false && (m.game ? m.game === gid : m.games ? m.games.includes(gid) : true);
export const missionReady = gid => { const a = st.me(); return !!a && (st.conf().missions || []).some(m => forGame(m, gid) && st.missionState(a, m).status === 'complete'); };

export function goalsPanel({ g, mode, replay, icon, board }) {
  let tab = board?.live() ? 'tour' : 'stats', ev = board?.events() || null, alb = null;
  const x = v => `${v >= 100 ? Math.round(v) : v.toFixed(1)}×`;
  const stats = () => { const s = gameStats(g.id, mode);
    return `<div class="gs-grid"><div><small>ROUNDS</small><b>${s.n.toLocaleString('en-US')}</b></div><div><small>STAKED</small><b>${st.fmt(s.in)}</b></div><div><small>WON</small><b>${st.fmt(s.out)}</b></div></div>
      <div class="gs-best">${s.best ? `<img src="/img/news/trophy.webp" alt="" width="54" height="54"><span><small>BIGGEST WIN HERE</small><b class="goldtext">${st.fmt(s.best.w)}</b><small>${x(s.best.w / s.best.b)} your stake of ${st.fmt(s.best.b)} · ${when(s.best.t)}</small></span>${s.best.round ? '<button class="btn btn-gold btn-sm" data-replay>▶ Replay</button>' : ''}` : '<span class="muted">Your biggest win in this slot will be kept here, with a replay.</span>'}</div>
      <h3 class="gs-h">Last bonuses</h3>${s.bon.length ? `<ul class="gs-list">${s.bon.map(b => `<li><span>${when(b.t)}</span><b>${st.fmt(b.w)}</b><small>${x(b.w / b.b)}</small></li>`).join('')}</ul>` : '<p class="muted">No bonus here yet.</p>'}
      <p class="muted gs-note">Kept on this phone${mode === 'demo' ? ', Demo play' : ''}.</p>`; };
  const missions = () => { const a = st.me(), rows = (st.conf().missions || []).filter(m => forGame(m, g.id)).map(m => ({ m, s: a ? st.missionState(a, m) : { status: 'available', progress: 0 } })).filter(r => r.s.status !== 'history').sort((p, q) => (q.m.game || q.m.games ? 1 : 0) - (p.m.game || p.m.games ? 1 : 0));
    const o = { complete: 0, active: 1, available: 2, expired: 3 }; rows.sort((p, q) => o[p.s.status] - o[q.s.status]);
    return `${mode === 'demo' ? '<p class="muted gs-note">Missions count Real rounds of a signed-in player.</p>' : ''}${rows.length ? rows.map(({ m, s }) => `<div class="gs-m"><img src="${art(m.icon)}" alt="" width="40" height="40"><span><b>${esc(m.title)}</b><small>${esc(m.text)}</small><i class="gs-bar"><em style="width:${Math.min(100, s.progress / m.goal * 100)}%"></em></i><small>${m.type === 'wager' ? st.fmt(s.progress) + ' / ' + st.fmt(m.goal) : s.progress + ' / ' + m.goal} · ${m.reward.kind === 'fs' ? m.reward.value + ' free spins' : st.fmt(m.reward.value) + ' Bonus'}${s.status === 'active' ? ' · ' + timeLeft(s.started + m.hours * 36e5 - Date.now()) + ' left' : ''}</small></span>${s.status === 'complete' ? `<button class="btn btn-gold btn-sm" data-claim="${m.id}">Claim</button>` : s.status === 'available' ? `<button class="btn btn-ghost btn-sm" data-opt="${m.id}">Join</button>` : s.status === 'expired' ? '<small class="muted">Ended</small>' : ''}</div>`).join('') : '<p class="muted">No missions for this slot right now.</p>'}`; };
  const tour = () => { if (!ev) return '<p class="muted">Loading…</p>'; const list = ev.filter(e => e.kind === 'slots' && e.games.includes(g.id) && e.status !== 'ended');
    const val = (e, v) => e.metric === 'mult' ? x(v) : st.fmt(v);
    return list.length ? list.map(e => `<div class="gs-t"><h3 class="gs-h">${esc(e.name)}</h3><p class="muted">${e.status === 'live' ? 'Ends in ' + timeLeft(e.end - Date.now()) : 'Starts in ' + timeLeft(e.start - Date.now())} · ${e.metric === 'mult' ? 'best win against the stake' : e.metric === 'win' ? 'biggest win' : 'best result'}${e.minStake ? ` · from ${st.fmt(e.minStake)}` : ''}</p>
      ${e.top.length ? `<ol class="gs-list">${e.top.map(t => `<li class="${t.me ? 'me' : ''}"><span>${t.rank}. ${esc(t.name)}</span><b>${val(e, t.v)}</b><small>${e.prizes[t.rank - 1] ? st.fmt(e.prizes[t.rank - 1]) : ''}</small></li>`).join('')}</ol>` : '<p class="muted">Nobody is on the board yet. The first round counts!</p>'}${e.me && e.me.rank > 10 ? `<p>You: place ${e.me.rank} · ${val(e, e.me.v)}</p>` : ''}</div>`).join('')
      : '<p class="muted">No tournament on this slot right now.</p><button class="btn btn-ghost btn-block" data-tours>See all tournaments</button>'; };
  modal(g.title, `<div class="gs-tabs" role="tablist">${[['stats', 'Stats'], ['missions', 'Missions'], ['tour', 'Tournament'], ['alb', 'Album']].map(([k, l]) => `<button role="tab" data-gt="${k}">${l}${k === 'missions' && missionReady(g.id) ? ' <i class="gs-dot"></i>' : ''}</button>`).join('')}</div><div data-gb></div>`, (b, close) => {
    const paint = () => { b.querySelectorAll('[data-gt]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.gt === tab))); b.querySelector('[data-gb]').innerHTML = { stats, missions, tour, alb: () => alb || '<p class="muted">Loading…</p>' }[tab](); };
    paint();
    // r37.13 the board of a live tournament moves while it is open
    const iv = setInterval(async () => { if (!b.isConnected) return clearInterval(iv); if (tab !== 'tour' || !board) return; try { ev = await board.refresh(); } catch { return; } if (b.isConnected && tab === 'tour') paint(); }, 8000);
    b.onclick = async e => {
      const t = e.target.closest('[data-gt]'); if (t) { tab = t.dataset.gt; paint(); if (tab === 'alb' && !alb) { try { alb = await (await import('./symalbum.js')).albumTab(g); } catch (x) { alb = `<p class="muted">${esc(x.message)}</p>`; } if (b.isConnected && tab === 'alb') paint(); } if (tab === 'tour') { try { ev = board ? await board.refresh() : (await st.api('promos', {}, { timeout: 8000 })).events || []; } catch { ev = ev || []; } if (b.isConnected && tab === 'tour') paint(); } return; }
      if (e.target.closest('[data-replay]')) { const r = gameStats(g.id, mode).best; close(); replay(r); return; }
      if (e.target.closest('[data-tours]')) { close(); go('#/promotions'); return; } if (e.target.closest('[data-albp]')) { close(); go('#/symbols'); return; }
      const m = e.target.closest('[data-opt],[data-claim]'); if (!m) return;
      if (!st.me()) { close(); go('#/auth?next=' + encodeURIComponent(location.hash)); return; }
      m.disabled = true; const claim = !!m.dataset.claim;
      try { await st.api('mission', { id: m.dataset.claim || m.dataset.opt, step: claim ? 'claim' : 'opt' }); if (claim) { confetti(); toast('Reward added to your account.'); } else toast('Mission started. Good luck!'); paint(); } catch (err) { toast(err.message, 'red'); m.disabled = false; }
    };
  }, null, { vgp: true, cls: 'goalbox', emblem: icon });
}
