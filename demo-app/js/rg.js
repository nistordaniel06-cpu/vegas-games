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
  window.dispatchEvent(new Event('vg:pause'));   // autoplay stops when the daily limit is reached
  if (document.querySelector('.rg-ov.limit')) return;
  overlay(`<h2>Daily time limit reached</h2><p class="muted">You set a limit of ${timeLimit().cur} minutes a day. Time to rest. You can play again tomorrow.</p>
    <a class="btn btn-gold btn-block" href="#/account/limits" data-x>Responsible play</a>`, 'limit');
}

let lastPing = 0, last = Date.now(), sessionStart = Date.now(), lastRemind = Date.now();
export function resetReminder() { sessionStart = lastRemind = Date.now(); }

/* ---- session tally: what was staked and won since this page was opened, and in the game being played ---- */
// Whole cents, so sums are exact. A "round" counts when it finishes; free spins add their win but no stake.
const T0 = () => ({ staked: 0, won: 0, rounds: 0, start: Date.now() });
let SESS = T0(), GAME = null, probe = null;
export const noteRound = (stake, win) => { const s = Math.round((Number(stake) || 0) * 100), w = Math.round((Number(win) || 0) * 100); for (const t of [SESS, GAME]) if (t) { t.staked += s; t.won += w; t.rounds++; } };
const view = (t, now = Date.now()) => ({ staked: t.staked / 100, won: t.won / 100, net: (t.won - t.staked) / 100, rounds: t.rounds, minutes: Math.max(0, Math.round((now - t.start) / 6e4)) });
export const sessionStats = (now = Date.now()) => view(SESS, now);
export const startGameTally = () => { GAME = T0(); };
export const endGameTally = (now = Date.now()) => { const g = GAME && view(GAME, now); GAME = null; return g; };
/** game.js tells us when a round is in progress (reels moving, free spins running): the reminder waits for it to end */
export const setBusyProbe = f => { probe = f; };
export const MIN_SUMMARY_ROUNDS = 5;

/* ---- reality-check reminder: every 30 or 60 minutes (accounts can also pick 15). Visitors choose it on this device. ---- */
const K_REM = 'vg-remind';
export const localReminder = () => [0, 30, 60].includes(+rd(K_REM, 0)) ? +rd(K_REM, 0) : 0;
export const reminderMin = () => st.me()?.reminder || localReminder();
export function setReminder(min) {
  min = [0, 15, 30, 60].includes(+min) ? +min : 0; wr(K_REM, min === 15 ? 30 : min); resetReminder();
  if (st.me()) st.api('rg', { reminder: min }).then(r => { if (r?.account) st.state().account = r.account; }).catch(() => {});
}
const money = v => (v < 0 ? '−' : '+') + st.fmt(Math.abs(v));
export function statsHtml(s) {
  const lim = timeLimit().cur;
  return `<table class="tbl rg-st"><tbody><tr><td>Time played</td><td class="r" data-st="min">${s.minutes} min</td></tr><tr><td>Rounds</td><td class="r" data-st="rounds">${s.rounds}</td></tr>
    <tr><td>Staked</td><td class="r" data-st="staked">${st.fmt(s.staked)}</td></tr><tr><td>Won</td><td class="r" data-st="won">${st.fmt(s.won)}</td></tr>
    <tr><td>Net result</td><td class="r ${s.net < 0 ? 'neg' : ''}" data-st="net">${money(s.net)}</td></tr>${lim ? `<tr><td>Daily limit</td><td class="r" data-st="lim">${playedMin()} of ${lim} min</td></tr>` : ''}</tbody></table>`;
}
/** shown when you leave a game after a real stretch of play */
export function summaryScreen(s) {
  if (document.querySelector('.rg-ov')) return;
  const o = overlay(`<h2>Session summary</h2><p class="muted">Here is how this game session went. Demo credits are not money.</p>${statsHtml(s)}<button class="btn btn-gold btn-block" data-ok>Close</button>`, 'sum');
  o.querySelector('[data-ok]').onclick = () => o.remove();
}
function remind(now) {
  lastRemind = now; const s = sessionStats(now), m = Math.round((now - sessionStart) / 6e4);
  window.dispatchEvent(new Event('vg:pause'));   // autoplay stops while the reminder is open
  const o = overlay(`<h2>Reality check</h2><p class="muted">You've been playing for ${m} minutes. Take a break if you need one.</p>${statsHtml({ ...s, minutes: m })}
    <button class="btn btn-gold btn-block" data-go>Continue</button>
    <button class="btn btn-dark btn-block" data-brk>Take a break</button>`, 'rc');
  o.querySelector('[data-go]').onclick = () => o.remove();
  o.querySelector('[data-brk]').onclick = () => { o.remove(); go(st.me() ? '#/account/limits' : '#/page/responsible'); };
}
function tick() {
  const now = Date.now(), dt = Math.min(now - last, 6e4); last = now;
  if (document.visibilityState !== 'visible') return;
  const p = played(); p.ms += dt; wr(K_PLAY, p);
  if (st.me() && now - lastPing >= 55000) { lastPing = now; st.api('rgPing').then(r => { const a = st.me(); if (a && r) { a.tlim = r.limit; a.tplay = { day: day(), ms: r.played }; } }).catch(() => {}); }
  const lim = timeLimit().cur; if (lim && playedMs() >= lim * 6e4) return limitScreen();
  const every = reminderMin();
  if (every && now - lastRemind >= every * 6e4 && !document.querySelector('.rg-ov') && !probe?.()) remind(now);   // waits while a round is running
}
export function startRg() { ageGate(); setInterval(tick, 15000); tick(); }
