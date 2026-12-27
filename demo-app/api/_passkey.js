// r37.23 Sign in with fingerprint, face or the phone's screen lock (WebAuthn passkeys). The fingerprint never leaves the
// phone: the server only keeps a public key. Adding one needs the password (and the phone code when it is on). The phone
// must confirm who holds it (user verification), so a passkey stands for both the password and the second step at sign-in.
import crypto from 'node:crypto';
import { Fail, getDoc, putDoc, update, delDoc, now, note, devLabel, publicAccount } from './_core.js';
import * as GU from './_guard.js';
import { useCode2 } from './_safety.js';

const MAX = 10, LIFE = 3 * 60e3, sha = b => crypto.createHash('sha256').update(b).digest(), b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(String(s || '').slice(0, 20000), 'base64url');
const bad = (m = 'This passkey was not accepted. Sign in with your password.') => new Fail(m, 400, { code: 'pk' });
// the site itself: the platform sets Host, and a passkey made for one address cannot be used on another
export function site(req) { const h = String(req.headers.host || '').toLowerCase(); if (!/^[a-z0-9.-]+(:\d+)?$/.test(h)) throw bad(); const id = h.split(':')[0]; return { id, origin: (id === 'localhost' ? 'http://' : 'https://') + h }; }
const key = id => String(id || '').slice(0, 700);

// ---------- a small CBOR reader (only what an authenticator sends) ----------
export function cbor(buf) {
  let p = 0; const need = n => { if (n < 0 || p + n > buf.length) throw bad(); };
  const len = a => { if (a < 24) return a; const n = { 24: 1, 25: 2, 26: 4 }[a]; if (!n) throw bad(); need(n); const v = buf.readUIntBE(p, n); p += n; return v; };
  const read = d => {
    if (d > 8) throw bad(); need(1); const b = buf[p++], t = b >> 5, a = b & 31;
    if (t === 7) { if (a === 20) return false; if (a === 21) return true; if (a === 22) return null; throw bad(); }
    const n = len(a); if (t === 0) return n; if (t === 1) return -1 - n;
    if (t === 2 || t === 3) { need(n); const v = buf.subarray(p, p += n); return t === 3 ? v.toString('utf8') : v; }
    if (n > 200) throw bad(); if (t === 4) return Array.from({ length: n }, () => read(d + 1));
    if (t === 5) { const m = new Map(); for (let i = 0; i < n; i++) { const k = read(d + 1); m.set(k, read(d + 1)); } return m; } throw bad();
  };
  const v = read(0); return { v, end: p };
}
function cose(m) {   // → a public key in SPKI form
  const ty = m.get(1), al = m.get(3); let jwk;
  if (ty === 2 && al === -7 && m.get(-1) === 1 && m.get(-2)?.length === 32 && m.get(-3)?.length === 32) jwk = { kty: 'EC', crv: 'P-256', x: b64(m.get(-2)), y: b64(m.get(-3)) };
  else if (ty === 3 && al === -257 && m.get(-1)?.length >= 256 && m.get(-1).length <= 512) jwk = { kty: 'RSA', n: b64(m.get(-1)), e: b64(m.get(-2)) };
  else throw bad('This kind of passkey is not supported here.');
  return crypto.createPublicKey({ key: jwk, format: 'jwk' }).export({ type: 'spki', format: 'der' });
}
function authData(a, S) {   // the site, the person present, the person verified
  if (a.length < 37 || !a.subarray(0, 32).equals(sha(S.id))) throw bad(); const f = a[32]; if (!(f & 1) || !(f & 4)) throw bad('Your phone did not confirm that it is you. Turn on its screen lock and try again.');
  return { flags: f, count: a.readUInt32BE(33) };
}

// ---------- one-time questions ----------
async function ask(kind, u) { const id = 'pk:' + crypto.randomBytes(16).toString('hex'), ch = b64(crypto.randomBytes(32)); await putDoc('sess', id, { kind: 'pk' + kind, ch, u: u || null, exp: now() + LIFE }, { create: true }); return { q: id, challenge: ch }; }
async function answer(q, kind, u, client, S) {
  if (!/^pk:[a-f0-9]{32}$/.test(q || '')) throw bad(); let ch = null;
  const r = await update('sess', q, d => { if (d.kind !== 'pk' + kind || d.used || d.exp < now() || (d.u || null) !== (u || null)) return { abort: true }; d.used = 1; ch = d.ch; });
  if (r.abort || r.missing) throw bad('This took too long. Please try again.'); delDoc('sess', q).catch(() => {});
  let c; try { c = JSON.parse(client.toString('utf8')); } catch { throw bad(); }
  if (c.type !== (kind === 'new' ? 'webauthn.create' : 'webauthn.get') || c.challenge !== ch || c.origin !== S.origin || c.crossOrigin === true) throw bad();
}

/** what the player sees: name of the device, when it was added and last used */
export const list = a => (a.pk || []).map(k => ({ id: k.id.slice(0, 24), label: k.label, at: k.at, last: k.last || 0 }));

export async function manage(req, ses, b) {
  const u = ses.u, S = site(req), a = (await getDoc('player', u)).data, pack = async () => ({ account: publicAccount((await getDoc('player', u)).data) });
  if (b.step === 'start') {
    if (!(await GU.guarded(req, 'playerpw', u, () => GU.checkPass(a, b.password)))) throw new Fail('Your current password is not correct.', 400, { code: 'pw' });
    if (a.totp?.on) { if (!b.code) throw new Fail('Enter the 6-digit code from your phone.', 401, { code: 'need2' }); await useCode2(req, u, b.code); }
    if ((a.pk || []).length >= MAX) throw new Fail('You already have 10. Remove one first.');
    const q = await ask('new', u);
    return { q: q.q, options: { challenge: q.challenge, rp: { id: S.id, name: 'Vegas Games' }, user: { id: b64(sha('vg-player:' + u)), name: a.username, displayName: a.username }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 120000, attestation: 'none',
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' }, excludeCredentials: (a.pk || []).filter(k => k.rp === S.id).map(k => ({ type: 'public-key', id: k.id })) } };
  }
  if (b.step === 'save') {
    const client = un(b.client); await answer(b.q, 'new', u, client, S);
    const att = cbor(un(b.att)).v, ad = att instanceof Map && att.get('authData'); if (!Buffer.isBuffer(ad)) throw bad(); const { flags, count } = authData(ad, S); if (!(flags & 64) || ad.length < 56) throw bad();
    const n = ad.readUInt16BE(53), cid = ad.subarray(55, 55 + n); if (!n || n > 512 || cid.length !== n) throw bad(); const pub = cose(cbor(ad.subarray(55 + n)).v), id = b64(cid);
    // a credential number belongs to one account only
    try { await putDoc('pkey', sha(cid).toString('hex'), { u, at: now() }, { create: true }); } catch (e) { if (e?.name !== 'Conflict') throw e; throw bad('This passkey is already in use.'); }
    await update('player', u, x => { if ((x.pk || []).length >= MAX) return { abort: true }; x.pk = [...(x.pk || []), { id, pub: b64(pub), n: count, rp: S.id, label: devLabel(req), at: now(), last: 0 }]; note(x, `Sign-in with fingerprint or face was turned on (${devLabel(req)}). If this was not you, change your password and remove it in Security.`); });
    return pack();
  }
  if (b.step === 'drop') {
    let gone = null; await update('player', u, x => { gone = (x.pk || []).find(k => k.id.slice(0, 24) === key(b.id)); if (!gone) return { abort: true }; x.pk = x.pk.filter(k => k !== gone); note(x, `Sign-in with fingerprint or face was removed (${gone.label}).`); });
    if (gone) await delDoc('pkey', sha(un(gone.id)).toString('hex')).catch(() => {}); return pack();
  }
  throw new Fail('Unknown step.');
}
/** sign-in, first step: the question for the phone (no name is asked, so nothing tells which accounts exist) */
export async function signStart(req) { const S = site(req), q = await ask('in', null); return { q: q.q, options: { challenge: q.challenge, rpId: S.id, timeout: 120000, userVerification: 'required', allowCredentials: [] } }; }
/** sign-in, second step → the account id; throws when anything does not fit */
export async function signCheck(req, b) {
  const S = site(req), client = un(b.client), ad = un(b.auth), sig = un(b.sig), cid = un(b.id); await answer(b.q, 'in', null, client, S);
  const { count } = authData(ad, S), link = cid.length ? await getDoc('pkey', sha(cid).toString('hex')) : null, d = link && await getDoc('player', link.data.u), k = d?.data.pk?.find(x => x.id === b64(cid) && x.rp === S.id);
  if (!k) throw bad('This passkey is no longer linked to an account. Sign in with your password.');
  let ok = false; try { ok = crypto.verify('sha256', Buffer.concat([ad, sha(client)]), crypto.createPublicKey({ key: un(k.pub), format: 'der', type: 'spki' }), sig); } catch {}
  if (!ok || (k.n && count && count <= k.n)) throw bad();   // a counter that goes back means a copied key
  return { u: link.data.u, a: d.data, used: x => { const y = (x.pk || []).find(z => z.id === k.id); if (y) { y.n = Math.max(y.n || 0, count); y.last = now(); } } };
}
