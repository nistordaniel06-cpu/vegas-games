// Responsible play: the 18+ entry check, the reality-check dialog and the self-set daily time limit.
// Everything here is kept in this browser (localStorage); the account-level limits live in the server API.
import * as st from './store.js';
import { go, esc } from './ui.js';

const K_AGE = 'vg-age', K_PLAY = 'vg-play', K_LIM = 'vg-tlimit';
const day = () => new Date().toISOString().slice(0, 10);
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---- 18+ entry check (visitors without an account; accounts confirmed their age when they registered) ---- */
function overlay(html, cls = '') {
  const o = document.createElement('div'); o.className = 'rg-ov ' + cls; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  o.innerHTML = `<div class="rg-box">${html}</div>`; document.body.append(o); return o;
}
export function ageGate() {
  if (st.me() || st.state().token || rd(K_AGE, false)) return;
  const o = overlay(`<img src="img/logo-sm.webp" alt="Vegas Games" width="120"><h2>Are you 18 or older?</h2>
    <p class="muted">Vegas Games is a play-money entertainment demo for adults. No real money can be won or lost.</p>
    <button class="btn btn-gold btn-block" data-yes>Yes, I am 18 or older</button>
    <button class="btn btn-dark btn-block" data-no>No, I am under 18</button>`, 'age');
  o.querySelector('[data-yes]').onclick = () => { wr(K_AGE, true); o.remove(); };
  o.querySelector('[data-no]').onclick = () => {
    o.querySelector('.rg-box').innerHTML = `<h2>Sorry, this is for adults only</h2><p class="muted">You need to be 18 or older to use Vegas Games.</p>
      <a class="btn btn-gold btn-block" href="https://www.begambleaware.org" rel="noopener">Leave this site</a>`;
  };
}

/* ---- daily time limit: counts the minutes this page is open and visible; lower applies now, higher from tomorrow ---- */
// Signed-in players: the server holds the limit and counts the time (the heartbeat below); the browser copy is only for visitors.
const srv = () => st.me()?.tlim ? (() => { const l = { ...st.me().tlim }; if (l.day !== day()) { l.cur = l.next; l.day = day(); } return l; })() : null;
export const timeLimit = () => { const sv = srv(); if (sv) return sv; return localLimit(); };
const localLimit = () => { const l = rd(K_LIM, { cur: 0, next: 0, day: day() }); if (l.day !== day()) { l.cur = l.next; l.day = day(); wr(K_LIM, l); } return l; };
export function setTimeLimit(min) {
  if (st.me()) { st.api('rg', { timeLimit: min }).then(r => { if (r?.account) st.state().account = r.account; }).catch(() => {}); const a = st.me(), l = a.tlim || { cur: 0, next: 0, day: day() }; l.next = min; if (!min || !l.cur || min < l.cur) l.cur = min; l.day = day(); a.tlim = l; return l; }
  const l = localLimit(); l.next = min; if (!l.cur || min < l.cur || !min) l.cur = min; wr(K_LIM, l); return l;
}
const played = () => { const p = rd(K_PLAY, { day: day(), ms: 0 }); return p.day === day() ? p : { day: day(), ms: 0 }; };
const playedMs = () => Math.max(played().ms, st.me()?.tplay?.day === day() ? st.me().tplay.ms : 0);
export const playedMin = () => Math.floor(playedMs() / 6e4);

function limitScreen() {
  if (document.querySelector('.rg-ov.limit')) return;
  overlay(`<h2>Daily time limit reached</h2><p class="muted">You set a limit of ${timeLimit().cur} minutes a day. Time to rest. You can play again tomorrow.</p>
    <a class="btn btn-gold btn-block" href="#/account/limits" data-x>Responsible play</a>`, 'limit');
}

let lastPing = 0, last = Date.now(), sessionStart = Date.now(), lastRemind = Date.now();
export function resetReminder() { sessionStart = lastRemind = Date.now(); }
function tick() {
  const now = Date.now(), dt = Math.min(now - last, 6e4); last = now;
  if (document.visibilityState !== 'visible') return;
  const p = played(); p.ms += dt; wr(K_PLAY, p);
  if (st.me() && now - lastPing >= 55000) { lastPing = now; st.api('rgPing').then(r => { const a = st.me(); if (a && r) { a.tlim = r.limit; a.tplay = { day: day(), ms: r.played }; } }).catch(() => {}); }
  const lim = timeLimit().cur; if (lim && playedMs() >= lim * 6e4) return limitScreen();
  const a = st.me();
  if (a?.reminder && now - lastRemind >= a.reminder * 6e4 && !document.querySelector('.rg-ov')) {
    lastRemind = now; const m = Math.round((now - sessionStart) / 6e4);
    const o = overlay(`<h2>Reality check</h2><p class="muted">You've been playing for ${m} minutes. Take a break if you need one.</p>
      <button class="btn btn-gold btn-block" data-go>Keep playing</button>
      <button class="btn btn-dark btn-block" data-brk>Take a break</button>`, 'rc');
    o.querySelector('[data-go]').onclick = () => o.remove();
    o.querySelector('[data-brk]').onclick = () => { o.remove(); go('#/account/limits'); };
  }
}
export function startRg() { ageGate(); setInterval(tick, 15000); tick(); }
