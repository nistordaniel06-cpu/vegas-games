// r36.86: Terms & Conditions of the casino and the first-visit screen (18+ and the Terms together).
// TERMS_V is the date of the text: raise it when the text changes in a way players must accept again.
import * as st from './store.js';
export const TERMS_V = '2026-12-22';
const K = 'vg-terms', K_AGE = 'vg-age';
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// [title, paragraphs]
const T = [
  ['Who can play', ['You must be at least 18 years old, or the legal gambling age where you live if that is higher.', 'You may use Vegas Games only where doing so is legal for you. You are responsible for checking the law that applies to you.', 'We can ask for proof of age and identity at any time. An account that cannot be verified can be suspended, and one that belongs to a minor is closed.']],
  ['The operator', ['The company name, registration details and gambling licence of the operator will be published in this section before play for real money is offered. Until they appear here, Vegas Games is offered as entertainment with play balances.']],
  ['Your account', ['One account per person. The details you give must be true and up to date.', 'Keep your password and PIN secret. Play made from your account counts as yours. Tell support at once if you think somebody else has used it.', 'Accounts cannot be sold, lent or shared. You can close yours at any time in Security or through support.']],
  ['Balances', ['Play money (sign-up gift, free top-ups, rewards) can be played but never withdrawn and has no cash value.', 'Bonus is for playing only and cannot be withdrawn.', 'Withdrawable Cash comes only from deposits we approved and from what they win. Your wallet always shows these parts separately.', 'A stake is taken from Cash first, then from Bonus. A win returns to the parts in the same proportion as the stake.']],
  ['Deposits and withdrawals', ['This section applies whenever deposits are open in your wallet. The methods, limits and any fee are shown there before you confirm.', 'Use only a payment account in your own name. A deposit is added after our team has checked the transfer.', 'A withdrawal goes to an account in your own name, after a check of the request and, when needed, of your identity. The amount is reserved until it is paid or refused; if it is refused, it goes back to your balance and you see the reason.', 'We can hold a payment while we look into suspected fraud, money laundering or a breach of these Terms.']],
  ['Games and results', ['Every result is drawn at random on our server at the moment you play. The animation only shows it, and earlier rounds never change later ones.', 'The rules, symbols and pays of each game are on its information page. Your stake is always shown before you spin.', 'A round accepted by the server counts even if your connection drops. An open bonus waits for you, and every round is in your history with a receipt you can check.', 'A malfunction voids the affected pays and plays; the stake of a voided round is returned.']],
  ['Jackpots, bonuses and promotions', ['Jackpot meters grow with a share of the stakes and go back to their starting amount after they are won.', 'Each promotion shows its own conditions (who can take part, dates, prizes). One reward per person unless it says otherwise.', 'A promotion can be changed or ended. Rewards already credited stay yours unless they were obtained by abuse.']],
  ['Responsible play', ['Play for fun and only with what you can afford. In Responsible play you can set deposit, loss, stake and time limits, reminders, a break or self-exclusion.', 'A lower limit applies at once. A higher one applies only after a waiting period. A break or self-exclusion cannot be lifted early.', 'If gambling stops being fun, free and confidential help is available from <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener">Gambling Therapy</a> and <a href="https://www.begambleaware.org" target="_blank" rel="noopener">BeGambleAware</a>.']],
  ['What is not allowed', ['Several accounts, bots or automatic play outside our Autoplay, using errors in a game, agreements between players at the tables, false documents, payments from other people’s accounts, and abusive messages in chat.', 'For these we can cancel the winnings and bonuses obtained this way and suspend or close the account. You are told the reason and can ask support to review it.']],
  ['Your data', ['We keep your account details, play history and payment requests to run the service, to protect you and to meet legal duties. See the <a href="#/page/privacy" data-tclose>Privacy policy</a>. You can ask for a copy, a correction or deletion, except for what the law makes us keep.']],
  ['Availability and responsibility', ['We do our best to keep the service running but cannot promise it is never interrupted. We are not responsible for losses caused by your device or internet connection. Nothing here limits rights the law gives you as a consumer.']],
  ['Complaints and changes', ['Write to support in the chat first, with the round number if it is about a game. We answer as soon as we can.', 'If we change these Terms in an important way, we show you the new version and ask you to accept it before you go on playing.']]
];
export const TERMS_HTML = `<p class="muted">Version of ${TERMS_V.split('-').reverse().join('.')}</p>${T.map(([h, ps], i) => `<h3 class="tm-h">${i + 1}. ${h}</h3>${ps.map(p => `<p>${p}</p>`).join('')}`).join('')}`;

// accepted here (this browser) or on the account; a visitor who accepted and then signs in has it noted on the account
const okHere = () => /^(regular|vip)\./.test(st.VIEW || '') || String(get(K)?.v || get(K) || '') >= TERMS_V;
export function termsPending() {
  const a = st.me();
  if (a) return !okHere() && (a.termsV || '') < TERMS_V;
  return !st.state().token && !okHere();
}
// a moment after signing in: the account arrives before its session is stored, and a request without it would sign the player out
let sent = 0;
function note() { const a = st.me(); if (!a || !okHere() || (a.termsV || '') >= TERMS_V || sent) return; sent = setTimeout(() => { if (st.me() && st.state().token) st.api('terms', { v: TERMS_V }).catch(() => {}); sent = 0; }, 1500); }

export function termsGate() {
  st.onChange(() => { note(); if (termsPending()) show(); });
  note(); if (termsPending()) show();
}
function show() {
  if (document.querySelector('.rg-ov.terms') || /^#\/page\//.test(location.hash)) return;
  const first = !get(K_AGE) && !st.me(), o = document.createElement('div');
  o.className = 'rg-ov terms'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Terms and Conditions');
  o.innerHTML = `<div class="rg-box tm-box"><img src="/img/logo-sm.webp" alt="Vegas Games" width="150"><h2>${first ? 'Welcome to Vegas Games' : 'Our Terms have changed'}</h2>
    <p class="muted">Adults only (18+). Please read and accept the Terms &amp; Conditions to continue.</p>
    <div class="tm-text" tabindex="0">${TERMS_HTML}</div>
    <label class="tm-ck"><input type="checkbox" data-a><span>I am 18 or older.</span></label>
    <label class="tm-ck"><input type="checkbox" data-t><span>I have read and accept the Terms &amp; Conditions.</span></label>
    <button class="btn btn-gold btn-block" data-yes disabled>Enter the casino</button>
    <button class="btn btn-dark btn-block" data-no>I am under 18</button></div>`;
  document.body.append(o);
  const q = s => o.querySelector(s), upd = () => { q('[data-yes]').disabled = !(q('[data-a]').checked && q('[data-t]').checked); };
  q('[data-a]').onchange = q('[data-t]').onchange = upd;
  q('[data-tclose]')?.addEventListener('click', () => { o.remove(); addEventListener('hashchange', function back() { if (!/^#\/page\//.test(location.hash)) { removeEventListener('hashchange', back); if (termsPending()) show(); } }); });
  q('[data-yes]').onclick = () => { set(K_AGE, true); set(K, { v: TERMS_V, at: Date.now() }); note(); o.remove(); dispatchEvent(new CustomEvent('vg:terms', { detail: { first } })); };
  q('[data-no]').onclick = () => { q('.rg-box').className = 'rg-box'; q('.rg-box').innerHTML = `<h2>Sorry, this is for adults only</h2><p class="muted">You need to be 18 or older to use Vegas Games.</p><a class="btn btn-gold btn-block" href="https://www.begambleaware.org" rel="noopener">Leave this site</a>`; };
}
