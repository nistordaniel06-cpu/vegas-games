// r36: what the new live tables share (Baccarat, Casino Hold'em, the wheel show, Unlimited Blackjack):
// the bar with the table name and timer, the players strip, the chip selector, bet spots that add the selected chip,
// Clear / Repeat, the polling loop (≈1 s) and one sender that names the request so a retry is applied once.
import { tapi, uid, chipHtml, eur, sfx, toast, esc, tt } from './shell.js';
import { reactions } from './live-react.js';
import { netWatch } from './live-net.js';

export function xTable(ctx, o) {
  const { stage } = ctx;
  const id = String(ctx.q?.get?.('live') || '').replace(/[^a-z0-9]/gi, '');
  const chips = o.chips || [100, 500, 1000, 2500, 10000];
  const ck = 'vg-xchip-' + o.game, rk = 'vg-xlast-' + id;
  let chip = Number(localStorage.getItem(ck)) || chips[1], V = null, stopped = false, pollT = 0, sending = false, sendT = 0, pend = null, lastBets = null;
  try { lastBets = JSON.parse(localStorage.getItem(rk) || 'null'); } catch {}
  stage.innerHTML = `<div class="lx lx-${o.game}">
    <div class="lv-bar"><b data-name></b><span data-timer role="timer"></span><span class="lv-n" data-n></span></div>
    <div class="lv-pl" data-pl aria-label="Players"></div>
    <div class="lx-area" data-area></div>
    <div class="lx-ctrl"><div class="lx-info" data-info role="status" aria-live="polite"></div><div data-spots></div>
      <div class="lx-row" data-chiprow><div class="tg-chips" role="group" aria-label="Chip value">${chips.map(c => `<button class="chipbtn" data-chip="${c}" aria-pressed="${c === chip}" aria-label="${eur(c)}">${chipHtml(c)}</button>`).join('')}</div>
        <button class="tg-btn ghost sm" data-clear>${tt('l.clear')}</button><button class="tg-btn ghost sm" data-repeat>${tt('again')}</button></div>
      <div class="lx-act" data-act></div></div>
  </div>`;
  const q = s => stage.querySelector(s);
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); clearTimeout(sendT); });
  stage.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; localStorage.setItem(ck, chip); stage.querySelectorAll('[data-chip]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); sfx.click(); });
  const mine = () => pend || { ...(V?.mine || {}) };
  // bets are kept locally for 250 ms and sent as one request with the full set (the server charges the difference)
  function setBets(nb) { pend = nb; paint(); clearTimeout(sendT); sendT = setTimeout(flush, 250); }
  async function flush() {
    if (!pend) return; if (sending) { sendT = setTimeout(flush, 200); return; }
    const nb = pend; sending = true;
    try { const r = await tapi('mpAct', { table: id, act2: 'bet', bets: nb, rid: uid() }); ctx.setBal(r.demo); if (pend === nb) pend = null; apply(r.table); if (Object.keys(nb).length) { lastBets = nb; try { localStorage.setItem(rk, JSON.stringify(nb)); } catch {} } }
    catch (e) { pend = null; toast(e.message, 'red'); }
    finally { sending = false; }
  }
  const api = {
    id, chip: () => chip, mine, q,
    add(k) { if (!V || V.phase !== 'bet') return; const nb = mine(); nb[k] = (nb[k] || 0) + chip; sfx.tb('chip'); setBets(nb); },
    async send(act2, args) { if (sending) return; sending = true; try { const r = await tapi('mpAct', { table: id, act2, ...args, rid: uid() }); ctx.setBal(r.demo); apply(r.table); } catch (e) { toast(e.message, 'red'); } finally { sending = false; } },
    spot: (k, label, sub = '', cls = '') => { const c = mine()[k] || 0; return `<button type="button" class="lx-spot ${cls}${c ? ' on' : ''}" data-spot="${k}" ${V?.phase !== 'bet' ? 'disabled' : ''}><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}${c ? `<em>${eur(c)}</em>` : ''}</button>`; },
    total: () => Object.values(mine()).reduce((t, c) => t + c, 0)
  };
  q('[data-clear]').onclick = () => { if (V?.phase === 'bet') setBets({}); };
  q('[data-repeat]').onclick = () => { if (V?.phase === 'bet' && lastBets) setBets({ ...lastBets }); };
  const RX = reactions(ctx, id);
  let lastPhase = '', resShown = '';
  function paint() {
    if (!V) return;
    const T = V, sec = Math.ceil(T.left / 1000);
    q('[data-name]').textContent = T.name;
    q('[data-n]').textContent = tt('l.players', { n: T.players.length });
    q('[data-pl]').innerHTML = T.players.map(p => `<span class="lp${p.me ? ' me' : ''}"><i>${esc((p.name || '?').slice(0, 1).toUpperCase())}</i><b>${p.me ? tt('you') : esc(p.name)}</b>${p.bet ? `<em>${eur(p.bet)}</em>` : ''}</span>`).join('');
    q('[data-timer]').textContent = T.phase === 'bet' ? tt('l.bets', { s: sec }) : o.phaseText?.(T, sec) || tt('lc.play');
    q('[data-timer]').dataset.ph = T.phase;
    const bet = T.phase === 'bet';
    q('[data-chiprow]').hidden = !bet;
    q('[data-spots]').innerHTML = o.spots(T, api);
    stage.querySelectorAll('[data-spot]').forEach(b => b.onclick = () => api.add(b.dataset.spot));
    o.paint(T, api, sec);
    let info = o.info?.(T, api, sec) ?? '';
    if (T.phase === 'result') {
      const r = T.result;
      info = info || (r ? (r.back > 0 ? tt('x.won', { x: eur(r.back) }) : tt('x.lost')) : tt('x.nobet'));
      if (resShown !== T.roundId && r) { resShown = T.roundId; r.back > r.staked ? sfx.tb('win', { x: r.back / Math.max(1, r.staked) }) : sfx.tb('lose'); }
    } else if (bet && !info) info = api.total() ? tt('l.betset', { a: eur(api.total()) }) : tt('place');
    q('[data-info]').textContent = info;
  }
  function apply(T) {
    RX.feed(T);
    if (lastPhase !== T.phase) { if (lastPhase === 'bet') { sfx.tb('close'); ctx.say?.(tt('dv.closed'), 'deal'); } else if (T.phase === 'bet') ctx.say?.(tt('place')); o.onPhase?.(T, lastPhase);
      if (T.phase === 'result' && o.sayResult) { const m = T.result ? T.result.back > T.result.staked ? 'happy' : 'sorry' : 'deal'; const t = o.sayResult(T); if (t) ctx.say?.(t, m); } lastPhase = T.phase; if (T.phase === 'bet') pend = null; }
    V = T; ctx.rules = { min: T.min, max: T.max };
    paint();
  }
  let polling = false;
  const NET = netWatch(ctx, () => { if (!polling && !stopped) { clearTimeout(pollT); poll(); } });   // r36.68
  async function poll() {
    if (stopped || !ctx.alive) return; polling = true;
    try { if (!sending && !pend) { const r = await tapi('mpState', { table: id }); ctx.setBal(r.demo); NET.ok(); apply(r.table); } }
    catch (e) { if (e.status === 401 || e.status === 404) { stopped = true; polling = false; return ctx.err(e); } if (!e.status) NET.fail(); }
    polling = false;
    if (!stopped) pollT = setTimeout(poll, document.visibilityState === 'visible' ? 1000 : 4000);
  }
  api.start = poll;
  return api;
}
