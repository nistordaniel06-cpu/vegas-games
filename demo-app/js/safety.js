// r37.03 Loaded only when it is needed: the code from the phone, the identity check, the date of birth and the first limits.
import * as st from './store.js';
import { esc, modal, toast, confirmBox } from './ui.js';
const $ = (s, r = document) => r.querySelector(s);
const busy = async (b, f, err) => { b.disabled = true; if (err) err.textContent = ''; try { return await f(); } catch (e) { if (err) err.textContent = e.message; else toast(e.message, 'red'); } finally { b.disabled = false; } };
const field = (id, label, x = '') => `<label class="lbl" for="${id}">${label}</label><input class="inp" id="${id}" ${x}>`;
const CODE = 'inputmode="text" maxlength="12" autocomplete="one-time-code" autocapitalize="characters"';

/** asks for a phone code (or a recovery code) → the code, or null when closed */
export const askCode = (text = 'Type the 6-digit code your authenticator app shows, or a recovery code.') => new Promise(res => { let v = null; modal('Code from your phone', `<p class="cbtext">${text}</p>${field('c2c', 'Code', CODE)}<button class="btn btn-gold btn-block" style="margin-top:12px" data-ok>Continue</button>`, (b, close) => { $('#c2c', b).focus(); const go = () => { v = $('#c2c', b).value.trim(); if (v) close(); }; $('[data-ok]', b).onclick = go; $('#c2c', b).onkeydown = e => { if (e.key === 'Enter') go(); }; }, () => res(v), { center: true, cls: 'confirm' }); });
/** runs f(); when the server asks for a phone code, asks the player and runs f(code) */
export async function withCode(f) { try { return await f(); } catch (e) { if (e.code !== 'need2') throw e; const c = await askCode(); if (!c) throw Object.assign(new Error('Nothing was sent.'), { code: undefined }); return f(c); } }

export function code2Card(box) {
  const on = !!st.me()?.code2;
  box.innerHTML = `<div class="row" style="border:0"><div><h2 style="font-size:20px">Code from your phone</h2><p class="muted" style="margin:4px 0 0;font-size:14px">${on ? 'On. It is asked when you sign in and when you withdraw.' : 'A stolen password alone will not open your account. Works with any authenticator app.'}</p></div><button class="switch" role="switch" data-c2 aria-checked="${on}" aria-label="Code from your phone"></button></div>`;
  $('[data-c2]', box).onclick = () => on ? off(box) : start(box);
}
function off(box) {
  modal('Turn off the phone code', `${field('c2p', 'Password', 'type="password" autocomplete="current-password"')}${field('c2c', 'Code from your phone or a recovery code', CODE)}<div class="err" role="alert" data-e></div><button class="btn btn-red btn-block" style="margin-top:12px" data-ok>Turn off</button>`, (b, close) => {
    $('[data-ok]', b).onclick = e => busy(e.currentTarget, async () => { await st.api('code2', { step: 'off', password: $('#c2p', b).value, code: $('#c2c', b).value }); close(); code2Card(box); toast('The phone code is off.'); }, $('[data-e]', b));
  });
}
function start(box) {
  modal('Turn on the phone code', `${field('c2p', 'Your password', 'type="password" autocomplete="current-password"')}<div class="err" role="alert" data-e></div><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok>Continue</button>`, (b, close) => {
    $('[data-ok]', b).onclick = e => busy(e.currentTarget, async () => {
      const j = await st.api('code2', { step: 'start', password: $('#c2p', b).value }), { default: qrcode } = await import('./qrcode.js'), q = qrcode(0, 'M'); q.addData(j.uri); q.make();
      const host = $('[data-ok]', b).parentElement;
      host.innerHTML = `<p style="margin-top:0">1. Add the account to your authenticator app.</p><a class="btn btn-gold btn-block" href="${esc(j.uri)}" data-open>Open in the app on this phone</a>
        <div class="qr" data-qr>${q.createSvgTag({ scalable: true, margin: 2 })}</div><p class="muted" style="font-size:13px;text-align:center">Or type this key by hand:<br><code data-key>${esc(j.secret.replace(/(.{4})/g, '$1 ').trim())}</code></p>
        ${field('c2n', '2. Type the 6-digit code the app shows', 'inputmode="numeric" maxlength="7" autocomplete="one-time-code"')}<div class="err" role="alert" data-e2></div><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok2>Confirm</button>`;
      $('[data-ok2]', host).onclick = e2 => busy(e2.currentTarget, async () => {
        const r = await st.api('code2', { step: 'on', code: $('#c2n', host).value });
        host.innerHTML = `<p style="margin-top:0"><b>The phone code is on. Save these 10 recovery codes now.</b></p><p class="muted">Each one works once, if you lose your phone. They are not shown again.</p><pre class="rcodes" data-codes>${r.codes.join('\n')}</pre><button class="btn btn-dark btn-block" data-cp>Copy the codes</button><button class="btn btn-gold btn-block" style="margin-top:8px" data-done>I saved them</button>`;
        $('[data-cp]', host).onclick = () => navigator.clipboard?.writeText(r.codes.join('\n')).then(() => toast('Copied.'), () => {}); $('[data-done]', host).onclick = close; code2Card(box);
      }, $('[data-e2]', host));
    }, $('[data-e]', b));
  });
}

// ---------- date of birth, once, for accounts opened before it was asked ----------
export const askDob = () => new Promise(res => { let ok = false; modal('Your date of birth', `<p class="cbtext">We need it once before your next deposit. You must be 18 or older. It cannot be changed later.</p>${field('dobq', 'Date of birth', 'type="date" autocomplete="bday" min="1900-01-01"')}<div class="err" role="alert" data-e></div><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok>Save</button>`, (b, close) => {
  $('[data-ok]', b).onclick = e => busy(e.currentTarget, async () => { await st.api('profile', { dob: $('#dobq', b).value }); ok = true; close(); }, $('[data-e]', b)); }, () => res(ok), { center: true, cls: 'confirm' }); });

// ---------- a limit offered before the first deposit ----------
export function limitOffer(el, after) {
  const a = st.me(), K = 'vg-limoffer'; let seen = false; try { seen = localStorage.getItem(K) === a.username; } catch {}
  if (seen || a.deps?.length || ['daily', 'weekly', 'monthly'].some(k => a.limits?.[k])) return;
  const box = document.createElement('div'); box.className = 'card limoffer'; box.innerHTML = `<h3 class="clab" style="margin-top:0">Set a deposit limit first</h3><p class="muted" style="font-size:14px;margin:0 0 10px">The most you can add in a month. You can lower it at any time; raising it takes 48 hours.</p><div class="limpick">${[50, 100, 200, 500].map(v => `<button class="chip" data-v="${v}">${st.fmt0(v)}</button>`).join('')}<button class="chip" data-v="0">No limit</button></div>`;
  el.prepend(box); const done = () => { try { localStorage.setItem(K, a.username); } catch {} box.remove(); };
  box.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; if (!v) return done(); busy(b, async () => { await st.api('limits', { daily: 0, weekly: 0, monthly: v }); done(); toast(`Monthly limit: ${st.fmt0(v)}.`); after?.(); }); };
}

/** true when any of the new limits is higher than now, or removes one: the change waits 48 hours */
export const isRaise = (now, next) => ['daily', 'weekly', 'monthly'].some(k => { const c = Number(now?.[k]) || 0, n = Math.max(0, Math.round(Number(next[k]) || 0)); return c > 0 && (n === 0 || n > c); });
export const okRaise = (now, next) => isRaise(now, next) ? confirmBox('Raise your limit?', 'A higher limit, or no limit, starts in 48 hours. Until then the current one stays. Lower limits start now.', 'Raise in 48 hours') : Promise.resolve(true);

// ---------- identity check ----------
const shrink = async f => { const bmp = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); let q = .86, u; do { u = c.toDataURL('image/jpeg', q); q -= .12; } while (u.length > 1.15e6 && q > .3); return u; };
export async function kycPage(box) {
  let j; try { j = await st.api('kyc'); } catch (e) { box.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
  const a = st.me(), k = j.kyc?.st, row = (l, v, ok) => `<div class="row"><span>${l}</span><span ${ok ? 'style="color:var(--ok)"' : 'class="muted"'}>${v}</span></div>`;
  const facts = `<div class="card">${row('Email', a.email ? 'Saved' : 'Missing')}${row('Date of birth', a.dob ? 'Saved' : 'Missing', !!a.dob)}${row('Identity document', { ok: 'Verified', sent: 'Being checked', no: 'Not accepted' }[k] || (j.on ? 'Not sent' : 'Not needed now'), k === 'ok')}</div>`;
  if (k === 'ok') { box.innerHTML = `<div class="card kycs"><h2>Your account is verified</h2><p class="muted">Nothing else is needed.</p></div>${facts}`; return; }
  if (k === 'sent') { box.innerHTML = `<div class="card kycs"><h2>Your document is being checked</h2><p class="muted">You get a message here when it is done.</p></div>${facts}`; return; }
  if (!j.on) { box.innerHTML = `<div class="card kycs"><h2>No verification needed now</h2><p class="muted">Please do not send identity documents to anyone, not even to someone who says they are from Vegas Games. If we need one, you add it on this page only.</p></div>${facts}`; return; }
  const pick = (id, l) => `<label class="kycpick" for="${id}"><input type="file" id="${id}" accept="image/*" class="sr"><span data-p="${id}">${l}</span></label>`;
  box.innerHTML = `${k === 'no' ? `<div class="notice red"><b>Your document was not accepted.</b> ${esc(j.kyc.why)}</div>` : ''}<div class="card"><h2 style="font-size:20px">Verify your account</h2><p class="muted" style="font-size:14px">Needed once, for withdrawals over ${st.fmt0(j.over)} in 30 days. Take a clear photo of your ID card, passport or driving licence. Your name and date of birth must be easy to read.</p>
    ${pick('kf', 'Front of the document')}${pick('kb', 'Back (not for a passport)')}<div class="err" role="alert" data-e></div><button class="btn btn-gold btn-block" data-send disabled>Send the document</button>
    <p class="muted" style="font-size:13px;margin-bottom:0">The pictures are encrypted. Only the staff member who checks them can open them, every look is recorded, and they are deleted ${j.keepDays} days after the decision.</p></div>${facts}`;
  const P = {}; for (const id of ['kf', 'kb']) $('#' + id, box).onchange = async e => { const f = e.target.files[0]; if (!f) return; const s = $(`[data-p=${id}]`, box); try { P[id] = await shrink(f); s.innerHTML = `<img src="${P[id]}" alt="">`; } catch { $('[data-e]', box).textContent = 'This picture could not be opened. Choose a photo.'; } $('[data-send]', box).disabled = !P.kf; };
  $('[data-send]', box).onclick = e => busy(e.currentTarget, async () => { await st.api('kyc', { step: 'send', front: P.kf, back: P.kb }); toast('Sent. We will check it soon.'); kycPage(box); }, $('[data-e]', box));
}
