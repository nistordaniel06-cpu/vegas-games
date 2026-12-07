// Minimal Web Push sender (RFC 8291 aes128gcm payload encryption + RFC 8292 VAPID), node:crypto only.
import crypto from 'node:crypto';
const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s), 'base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const expand = (prk, info, len) => hmac(prk, Buffer.concat([info, Buffer.from([1])])).subarray(0, len);

// Encrypt one record. opts.salt / opts.asKey (ECDH) only for tests.
export function encrypt(payload, p256dh, auth, opts = {}) {
  const ua = unb64u(p256dh), secret = unb64u(auth);
  const ecdh = opts.asKey || crypto.createECDH('prime256v1'); if (!opts.asKey) ecdh.generateKeys();
  const asPub = ecdh.getPublicKey(), shared = ecdh.computeSecret(ua);
  const ikm = expand(hmac(secret, shared), Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  const salt = opts.salt || crypto.randomBytes(16), prk = hmac(salt, ikm);
  const cek = expand(prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = expand(prk, Buffer.from('Content-Encoding: nonce\0'), 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = asPub.length;
  return Buffer.concat([head, asPub, body]);
}
// VAPID keys: publicKey = base64url of the 65-byte uncompressed point, privateKey = base64url of d (32 bytes)
export function vapidKeys() { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { publicKey: b64u(e.getPublicKey()), privateKey: b64u(e.getPrivateKey()) }; }
function vapidAuth(endpoint, pub, priv, subject) {
  const p = unb64u(pub), key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: priv, x: b64u(p.subarray(1, 33)), y: b64u(p.subarray(33, 65)) }, format: 'jwk' });
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), body = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}
export async function sendNotification(sub, payload, { publicKey, privateKey, subject = 'mailto:support@vegasgames.app', ttl = 21600 }) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'normal', Authorization: vapidAuth(sub.endpoint, publicKey, privateKey, subject) }, body: encrypt(payload, sub.keys.p256dh, sub.keys.auth) });
  if (!r.ok) { const e = new Error('push failed ' + r.status); e.statusCode = r.status; throw e; }
  return r.status;
}
