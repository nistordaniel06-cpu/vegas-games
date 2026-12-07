// Web push (installed app / browser notifications). Subscriptions are docs in col "push", id = sha256(endpoint).
// Keys come from env: VAPID_PUBLIC, VAPID_PRIVATE (never sent to clients except the public key).
import crypto from 'node:crypto';
import { sendNotification, vapidKeys } from './_webpush.js';
import { call, getDoc, putDoc, delDoc, Conflict } from './_db.js';

// Keys: env VAPID_PUBLIC / VAPID_PRIVATE if set, otherwise a key pair generated once and kept in the
// database (doc cfg/push, never sent to clients except the public key). The same doc holds the secret
// the database scheduler sends with its calls.
let K = null;
export async function keys() {
  if (K) return K;
  if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE) return (K = { publicKey: process.env.VAPID_PUBLIC, privateKey: process.env.VAPID_PRIVATE, cron: process.env.PUSH_CRON_SECRET || null });
  let d = await getDoc('cfg', 'push');
  if (!d) {
    const k = vapidKeys();
    try { await putDoc('cfg', 'push', { ...k, cron: crypto.randomBytes(24).toString('base64url'), created: Date.now() }, { create: true }); } catch (e) { if (!(e instanceof Conflict)) throw e; }
    d = await getDoc('cfg', 'push');
  }
  return (K = d.data);
}
export const pushReady = true;
export const publicKey = async () => (await keys()).publicKey;
export const subId = endpoint => crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 40);

export async function saveSub(sub, username) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error('bad subscription');
  const id = subId(sub.endpoint), old = await getDoc('push', id);
  await putDoc('push', id, { sub: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }, user: username || old?.data.user || null, created: old?.data.created || Date.now(), wheelFor: old?.data.wheelFor || 0 });
  return id;
}
export const dropSub = endpoint => delDoc('push', subId(endpoint));

// payload: { title, body, url, tag }
// true = delivered to the push service; false = the device is gone (its doc is removed); null = temporary failure
export async function sendSub(doc, payload, col = 'push') {
  try { const k = await keys(); await sendNotification(doc.data.sub, JSON.stringify(payload), { publicKey: k.publicKey, privateKey: k.privateKey }); return true; }
  catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { await delDoc(col, doc.id).catch(() => {}); return false; } return null; }
}
// every subscription, page by page
export async function* allSubs() {
  for (let off = 0; ; off += 200) {
    const r = await call('list', { col: 'push', sort: 'id', limit: 200, offset: off });
    for (const row of r.rows) yield row;
    if (r.rows.length < 200) break;
  }
}
export async function notifyUser(username, payload) {
  if (!pushReady || !username) return 0;
  let n = 0;
  for await (const d of allSubs()) if (d.data.user === username && await sendSub(d, payload)) n++;
  return n;
}
export async function broadcast(payload, filter = () => true) {
  let sent = 0, total = 0;
  for await (const d of allSubs()) { if (!filter(d)) continue; total++; if (await sendSub(d, payload)) sent++; }
  return { sent, total };
}
