// r37.23 Sign in with fingerprint or face, the monthly statement and the four-colour cards. Loaded only where they are shown.
import * as st from './store.js';
import { esc, modal, toast, confirmBox } from './ui.js';
import { withCode } from './safety.js';
import { isIOS, isStandalone } from './pwa.js';
const $ = (s, r = document) => r.querySelector(s), K = 'vg-pk';
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
/** this browser can ask for the fingerprint, the face or the screen lock */
export const can = async () => { try { return !!window.PublicKeyCredential && !!navigator.credentials?.create && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } };
export const used = () => { try { return !!localStorage.getItem(K); } catch { return false; } };
const mark = v => { try { v ? localStorage.setItem(K, st.me()?.username || '1') : localStorage.removeItem(K); } catch {} };
const why = e => e?.name === 'NotAllowedError' || e?.name === 'AbortError' ? new Error('Nothing was confirmed on the phone. Try again, or use your password.') : e?.name === 'InvalidStateError' ? new Error('This phone is already added.') : e?.name === 'SecurityError' || e?.name === 'NotSupportedError' ? new Error('This phone or browser does not support it here.') : e;

export async function signIn() {
  const { q, options: o } = await st.api('pkStart'); let c;
  try { c = await navigator.credentials.get({ publicKey: { ...o, challenge: un(o.challenge) } }); } catch (e) { throw why(e); } if (!c) throw why({ name: 'NotAllowedError' });
  await st.passkeyIn({ q, id: b64(c.rawId), client: b64(c.response.clientDataJSON), auth: b64(c.response.authenticatorData), sig: b64(c.response.signature) }); mark(true);
}
/** the button on the sign-in page; first when this phone has used it before */
export async function signInButton(box, done, fail) {
  if (!(await can()) || !box.isConnected) return; box.classList.toggle('pk1', used());
  box.innerHTML = `<button type="button" class="btn ${used() ? 'btn-gold' : 'btn-dark'} btn-block btn-lg pkb"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 7.5A9 9 0 0 1 19 7.5M3.5 12.5a8.5 8.5 0 0 1 17 0c0 2-.2 3.6-.6 5M7 19.500c.8-2 1-4.300 1-7a4 4 0 0 1 8 0c0 3.200-.4 5.800-1.300 8M12 12.500c0 3.600-.4 6.300-1.400 8.500"/></svg><span>Sign in with fingerprint or face</span></button>`;
  $('button', box).onclick = async e => { const b = e.currentTarget; b.disabled = true; fail(''); try { await signIn(); done(); } catch (x) { fail(x.message); } finally { b.disabled = false; } };
}
const here = () => { try { return localStorage.getItem(K) === st.me()?.username; } catch { return false; } };
export async function card(box) {
  const L = st.me()?.passkeys || [], ok = await can(); if (!box.isConnected) return;
  const day = t => new Date(t).toLocaleDateString(document.documentElement.lang === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  box.innerHTML = `<h2 style="font-size:20px">Fingerprint or face</h2><p class="muted" style="margin:4px 0 0;font-size:14px">Sign in without typing your password. Your fingerprint and face stay on your phone; we never receive them.</p>
    ${L.map(k => `<div class="row" data-pkr><span style="flex:1"><b>${esc(k.label)}</b><br><span class="muted" style="font-size:12px"><span>Added</span> ${day(k.at)}${k.last ? ` · <span>last used</span> ${day(k.last)}` : ''}</span></span><button class="btn btn-dark btn-sm" data-pkd="${esc(k.id)}">Remove</button></div>`).join('')}
    ${ok && L.length && here() ? '<p class="muted" style="margin:12px 0 0;font-size:14px">This phone is set up. To add another one, open this page on it.</p>' : ok ? `<button class="btn btn-gold btn-block" style="margin-top:12px" data-pka>${L.length ? 'Add this phone too' : 'Turn on for this phone'}</button>` : '<p class="notice" style="margin:12px 0 0">This phone or browser cannot do it. It needs a screen lock (fingerprint, face or PIN) and an up-to-date browser.</p>'}`;
  $('[data-pka]', box)?.addEventListener('click', () => add(box));
  box.querySelectorAll('[data-pkd]').forEach(b => b.onclick = async () => { if (!(await confirmBox('Remove this sign-in?', 'That phone will need your password again.', 'Remove'))) return; try { await st.api('passkey', { step: 'drop', id: b.dataset.pkd }); if (!st.me().passkeys.length) mark(false); toast('Removed.'); card(box); } catch (e) { toast(e.message, 'red'); } });
}
function add(box) {
  modal('Fingerprint or face', `<p class="cbtext">Type your password once. Then your phone asks for your fingerprint, face or screen lock.</p><label class="lbl" for="pkp">Your password</label><input class="inp" id="pkp" type="password" autocomplete="current-password"><div class="err" role="alert" data-e></div><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok>Continue</button>`, (b, close) => {
    const go = $('[data-ok]', b), err = $('[data-e]', b); $('#pkp', b).onkeydown = e => { if (e.key === 'Enter') go.click(); };
    go.onclick = async () => { go.disabled = true; err.textContent = '';
      try {
        const password = $('#pkp', b).value, { q, options: o } = await withCode(code => st.api('passkey', { step: 'start', password, code })); let c;
        try { c = await navigator.credentials.create({ publicKey: { ...o, challenge: un(o.challenge), user: { ...o.user, id: un(o.user.id) }, excludeCredentials: o.excludeCredentials.map(x => ({ ...x, id: un(x.id) })) } }); } catch (e) { throw why(e); }
        await st.api('passkey', { step: 'save', q, client: b64(c.response.clientDataJSON), att: b64(c.response.attestationObject) }); mark(true); close(); toast('Done. Next time, sign in with your fingerprint or face.'); if (box.isConnected) card(box);
      } catch (e) { err.textContent = e.message; } finally { go.disabled = false; } };
  });
}

// ---------- monthly statement ----------
export function statementCard(box) {
  const ro = () => document.documentElement.lang === 'ro', a = st.me(), mon = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }).slice(0, 7), first = mon(a.created || Date.now()), list = []; let m = mon(Date.now());
  while (m >= first && list.length < 36) { list.push(m); const [y, k] = m.split('-').map(Number); m = new Date(Date.UTC(y, k - 2, 1)).toISOString().slice(0, 7); }
  const nm = x => { const s = new Date(x + '-15T12:00:00Z').toLocaleDateString(ro() ? 'ro-RO' : 'en-GB', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
  box.innerHTML = `<h2 style="font-size:20px;margin:0">Monthly statement</h2><p class="muted" style="margin:4px 0 10px;font-size:14px">Deposits, withdrawals, bonuses and what you staked and won on every game, in one PDF.</p><label class="lbl" for="stm">Month</label><select class="inp" id="stm">${list.map(x => `<option value="${x}">${nm(x)}</option>`).join('')}</select><button class="btn btn-gold btn-block" style="margin-top:12px" data-stm>Download PDF</button>`;
  $('[data-stm]', box).onclick = async e => { const b = e.currentTarget; b.disabled = true; try {
    const month = $('#stm', box).value, [r, P] = await Promise.all([st.api('statement', { month }), import('./pdf.js')]), blob = P.statementPdf(r, (en, r2) => ro() ? r2 : en), name = `Vegas-Games-${month}.pdf`, file = new File([blob], name, { type: 'application/pdf' });
    if (isIOS() && isStandalone() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (x) { if (x.name !== 'AbortError') throw x; } return; }   // the installed iPhone app cannot download: it opens the share sheet
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Your statement is ready.');
  } catch (x) { toast(x.message, 'red'); } finally { b.disabled = false; } };
}
// ---------- four-colour cards ----------
export function suitsCard(box, cardHtml) {
  const on = () => !!st.settings().suits4, c = ['As', 'Kh', 'Qd', 'Tc'];
  box.innerHTML = `<div class="row" style="border:0;padding:0"><div><h2 style="font-size:20px">Four-colour cards</h2><p class="muted" style="margin:4px 0 0;font-size:14px">Every suit has its own colour: spades black, hearts red, diamonds blue, clubs green.</p></div><button class="switch" role="switch" data-s4 aria-checked="${on()}" aria-label="Four-colour cards"></button></div><div class="s4p" aria-hidden="true">${c.map(x => cardHtml(x)).join('')}</div>`;
  $('[data-s4]', box).onclick = e => { st.settings().suits4 = !on(); st.save(); st.applySuits(); e.currentTarget.setAttribute('aria-checked', String(on())); };
}
