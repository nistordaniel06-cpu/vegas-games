// r37.26 The app lock: after a pause the app asks for the fingerprint, the face, the PIN or the password. It guards an account that is
// signed in on a phone somebody else picks up. The setting belongs to this phone only.
import * as st from './store.js';
import { esc, toast, $ } from './ui.js';
const K = 'vg-lock';
const read = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch { return null; } }, write = v => { try { v ? localStorage.setItem(K, JSON.stringify(v)) : localStorage.removeItem(K); } catch {} };
export const MINS = [0, 1, 5, 15];
export const minutes = () => { const l = read(); return l && l.u === st.me()?.username ? l.m : null; };
export const set = m => { write(m == null ? null : { u: st.me()?.username, m, at: Date.now() }); };
let box = null;
const beat = () => { const l = read(); if (l && !box && st.me() && l.u === st.me().username) write({ ...l, at: Date.now() }); };
export function check(start) { const l = read(); if (!l || box || !st.me()) return; if (l.u !== st.me().username) return write(null); if (l.shut || Date.now() - l.at >= Math.max(l.m * 6e4, start ? 4000 : 0) && (l.m || Date.now() - l.at > 1500)) lock(); }
const canTouch = async () => { try { return !!(st.me()?.passkeys || []).length && !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } };
async function touch() {   // the phone confirms who holds it; the key must be one of this account
  const c = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required', timeout: 60000, rpId: location.hostname } });
  const id = btoa(String.fromCharCode(...new Uint8Array(c.rawId))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), flags = new Uint8Array(c.response.authenticatorData)[32];
  if (!(flags & 4) || !st.me().passkeys.some(k => id.startsWith(k.id))) throw new Error('This key belongs to another account.');
}
export async function lock() {
  if (box || !st.me()) return; const l = read(); if (l) write({ ...l, shut: 1 }); const a = st.me(), pin = !!a.pin;
  box = document.createElement('div'); box.className = 'applock'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'The app is locked');
  box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0d0a08;display:grid;place-items:center;padding:20px;overflow:auto';
  box.innerHTML = `<form style="width:min(360px,100%);display:grid;gap:12px;text-align:center"><img src="/img/logo-sm.webp" alt="Vegas Games" style="width:170px;margin:0 auto"><h1 style="font-size:24px;margin:0">The app is locked</h1><p class="muted" style="margin:0" data-noro>${esc(a.anon || a.display || a.username)}</p>
    <div data-t hidden><button type="button" class="btn btn-gold btn-block btn-lg">Use fingerprint or face</button></div>
    <label class="lbl" for="lkp" style="text-align:left">${pin ? 'Your 6-digit PIN' : 'Your password'}</label><input class="inp" id="lkp" type="password" ${pin ? 'inputmode="numeric" maxlength="6" autocomplete="off"' : 'autocomplete="current-password"'}>
    <div class="err" role="alert" data-e></div><button class="btn btn-gold btn-block" data-go>Unlock</button><button type="button" class="btn btn-dark btn-block" data-out>Log out</button></form>`;
  document.body.append(box); const others = [...document.body.children].filter(x => x !== box && !x.inert); others.forEach(x => { x.inert = true; });
  const open = () => { others.forEach(x => { x.inert = false; }); box?.remove(); box = null; const v = read(); if (v) write({ u: v.u, m: v.m, at: Date.now() }); }, err = $('[data-e]', box), inp = $('#lkp', box);
  $('form', box).onsubmit = async e => { e.preventDefault(); const b = $('[data-go]', box), v = inp.value; if (!v) return; b.disabled = true; err.textContent = ''; try { await st.api('unlock', pin ? { pin: v } : { password: v }); open(); } catch (x) { if (x.status === 401) return location.reload(); err.textContent = x.message; inp.value = ''; inp.focus(); } finally { b.disabled = false; } };
  $('[data-out]', box).onclick = async () => { const z = open; await st.logout().catch(() => {}); write(null); z(); location.hash = '#/'; location.reload(); };
  if (await canTouch() && box) { const t = $('[data-t]', box); t.hidden = false; $('button', t).onclick = async () => { err.textContent = ''; try { await touch(); open(); } catch (x) { err.textContent = x.name === 'NotAllowedError' ? 'Nothing was confirmed on the phone. Try again, or use your password.' : x.message; } }; } else inp.focus();
}
document.addEventListener('visibilitychange', () => document.hidden ? beat() : check()); setInterval(() => { if (!document.hidden) beat(); }, 15000); addEventListener('pagehide', beat);
/** the card on the Security page */
export function card(el) {
  const m = minutes(), a = st.me(); el.innerHTML = `<h2 style="font-size:20px">Lock the app</h2><p class="muted" style="margin:4px 0 10px;font-size:14px">When you leave the app, it asks for your fingerprint, face, PIN or password before it opens again. For this phone only.</p><label class="lbl" for="lkm">Lock</label><select class="inp" id="lkm"><option value="">Off</option>${MINS.map(x => `<option value="${x}"${m === x ? ' selected' : ''}>${x === 0 ? 'At once' : x === 1 ? 'After 1 minute' : `After ${x} minutes`}</option>`).join('')}</select>${m != null ? '<button type="button" class="btn btn-dark btn-block" style="margin-top:10px" data-now>Lock now</button>' : ''}<p class="muted" style="font-size:13px;margin:10px 0 0">${(a.passkeys || []).length || a.pin ? 'You can always use your password by logging out.' : 'Turn on the PIN or the fingerprint on this page, so you do not have to type your password every time.'}</p>`;
  $('#lkm', el).onchange = e => { set(e.target.value === '' ? null : +e.target.value); toast('Saved.'); card(el); }; $('[data-now]', el)?.addEventListener('click', lock);
}
