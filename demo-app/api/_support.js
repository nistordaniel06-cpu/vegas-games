import { mayPage } from './_rights.js';
// Live support, admin notifications and suspicion alerts — shared by the player API and the admin API.
// Storage (same backend as everything else, schema vgd):
//   chat/<id>    one conversation: player "p:<username>" or visitor "g:<hash of the visitor's secret>"
//   apush/<id>   an admin device subscription (separate from player subscriptions in "push")
//   anote/<id>   admin notification centre (support / alert / admin), kept even when a push can't be delivered
//   alert/<id>   suspicion alerts: source, reason, severity, account, review status and its history
import crypto from 'node:crypto';
import { savePic, prunePics, dropPics } from './_extras2.js';
import { Fail, call, getDoc, putDoc, delDoc, update, now, randHex } from './_core.js';

const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
export const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- automatic assistant (same answers the site had before, now saved on the server) ----------
const BOT = [
  [/euro|\beur\b|balance|top.?up|deposit|money|credit|\bsold|depun|\bbani/i, 'Open Wallet to see your Cash and Bonus. When deposits are open, choose Deposit there; the amount is added after our team has checked the transfer.'],
  [/withdraw|cash ?out|payout|retrag/i, 'Open Wallet → Withdraw. Cash from approved deposits and what it wins can be withdrawn; sign-up gifts and Bonus can only be played.'],
  [/wheel|spin.*day|\broat/i, 'You can spin the Champion Wheel once every 24 hours. Bonus prizes are multiplied by your VIP tier.'],
  [/mission|misiun/i, 'Open Slot Missions, opt in, then play. When the bar is full, claim your reward under Completed.'],
  [/free ?spin|rotir/i, 'Free spins play on any slot in Real mode and are used before your balance. You can switch that off in the stake drawer.'],
  [/jackpot/i, 'Jackpots can drop on any paid spin in Real mode. Each stake grows the GRAND, MAJOR, MINOR and MINI meters.'],
  [/password|\bpin\b|log ?in|sign ?in|account|forgot|parol|\bcont/i, 'Change your password or turn on the login PIN in My Account → Security. If you forgot your password, our team can reset it for you.'],
  [/limit|break|exclu|addict|stop|pauz|dependen/i, 'Set limits, reminders, breaks or self-exclusion in My Account → Responsible play. You can also reach BeGambleAware for free help.'],
  [/vip|tier|point|punct|nivel/i, 'You get 1 VIP point per €1 staked in Real mode. Tiers: Amateur, Pro, Champion, Master, Invincible.'],
  [/demo/i, 'Demo mode uses a separate €5,000 play balance and doesn\'t touch your account.']
];
export const GREETING = 'Hi! I\'m the Vegas Assistant. How can I help?';
const botAnswer = t => (BOT.find(([r]) => r.test(t)) || [0, 'Thanks! I can help with your EUR balance, free spins, the wheel, missions, jackpots, VIP, security and limits. A member of our team will also see your message.'])[1];

const MAXMSG = 400;
const blankChat = (id, user, name) => ({ id, user, guest: !user, name, status: 'new', assignee: null, botPaused: false, unreadAdmin: 0, unreadPlayer: 0, lastAt: now(), lastText: '', lastRole: 'bot', created: now(), history: [{ at: now(), by: 'system', action: 'created' }], msgs: [{ id: randHex(6), role: 'bot', author: 'Vegas Assistant', text: GREETING, at: now() }] });

// conversation id for a player session or a visitor secret (the secret never leaves the visitor's browser and the server keeps only its hash)
export function chatIdFor(username, guestSecret) {
  if (username) return 'p:' + username;
  const s = String(guestSecret || '');
  if (!/^[A-Za-z0-9_-]{24,80}$/.test(s)) throw new Fail('Your support session expired. Open the chat again.', 400);
  return 'g:' + sha('guest:' + s).slice(0, 32);
}
// what the player sees: their own messages, the assistant and the team (operator first names only)
export const playerView = c => c ? { id: c.id, status: c.status, unread: c.unreadPlayer, msgs: c.msgs.map(m => ({ id: m.id, cid: m.cid, role: m.role, author: m.role === 'agent' ? m.author : m.role === 'bot' ? 'Vegas Assistant' : 'You', text: m.text, at: m.at, ...(m.pic ? { pic: m.pic } : m.gone ? { gone: true } : {}) })) } : { id: null, status: 'new', unread: 0, msgs: [{ id: 'hello', role: 'bot', author: 'Vegas Assistant', text: GREETING, at: now() }] };
export const adminRow = c => ({ id: c.id, user: c.user, guest: c.guest, name: c.name, status: c.status, assignee: c.assignee, botPaused: c.botPaused, unread: c.unreadAdmin, lastAt: c.lastAt, lastText: c.lastText, lastRole: c.lastRole, created: c.created });

export async function playerGet(id) { const d = await getDoc('chat', id); return d?.data || null; }

// Player message. `cid` is the browser's id for this message: a retry with the same cid never stores a second copy
// and never sends a second notification. The reply is sent only after the message is saved.
export async function playerSend(id, { user, name, text, cid, pic }) {
  text = clip(text, 1000); cid = clip(cid, 64);
  if (!text && !pic) throw new Fail('Write a message first.');
  if (!/^[\w-]{8,64}$/.test(cid)) throw new Fail('Please try again.');
  let fresh = false, reopened = false, old = []; const pid = pic ? await savePic(id, await playerGet(id), cid, pic) : null;
  const r = await update('chat', id, c => {
    if (c.msgs.some(m => m.cid === cid)) return;           // already saved (retry)
    fresh = true;
    const t = now();
    c.msgs.push({ id: randHex(6), cid, role: 'player', author: name, text, at: t, ...(pid ? { pic: pid } : {}) });
    if (c.status === 'resolved') { reopened = true; c.status = c.assignee ? 'open' : 'new'; c.history.push({ at: t, by: name, action: 'reopened by player message' }); }
    c.unreadAdmin++; c.lastAt = t; c.lastText = text || '📷'; c.lastRole = 'player'; c.name = name;
    if (!c.botPaused) {                                        // the assistant answers until a person takes over
      const ans = pid ? 'Thanks for the picture! A member of our team will look at it.' : botAnswer(text);
      c.msgs.push({ id: randHex(6), role: 'bot', author: 'Vegas Assistant', text: ans, at: t + 1 });
      c.unreadPlayer++;
    }
    old = pid ? prunePics(c) : []; if (c.msgs.length > MAXMSG) c.msgs = c.msgs.slice(-MAXMSG);
  }, { create: () => blankChat(id, user, name) });
  if (old.length) await dropPics(old);
  if (fresh) await adminNotify('support', { title: 'New support message', body: reopened ? `${name} wrote again in a resolved conversation` : `${name}: ${clip(text, 90) || 'sent a picture'}`, url: `#/support/${encodeURIComponent(id)}`, ref: id });
  return r.data;
}
export async function wipePics(id) { let ids = []; await update('chat', id, c => { ids = c.msgs.filter(m => m.pic).map(m => m.pic); if (!ids.length) return { abort: true }; for (const m of c.msgs) if (m.pic) { delete m.pic; m.gone = true; } }); await dropPics(ids); }
export async function playerRead(id) { const r = await update('chat', id, c => { c.unreadPlayer = 0; }); return r.data || null; }

// ---------- admin side ----------
export async function inbox({ filter = 'all', q = '' } = {}) {
  const rows = [];
  for (let off = 0; off < 2000; off += 200) {
    const r = await call('list', { col: 'chat', sort: 'updated', limit: 200, offset: off });
    rows.push(...r.rows.map(x => x.data)); if (r.rows.length < 200) break;
  }
  const s = q.trim().toLowerCase();
  const counts = { all: rows.length, new: 0, unread: 0, open: 0, resolved: 0 };
  for (const c of rows) { if (c.status === 'new') counts.new++; if (c.unreadAdmin > 0) counts.unread++; if (c.status === 'open') counts.open++; if (c.status === 'resolved') counts.resolved++; }
  const list = rows.filter(c => (!s || String(c.name).toLowerCase().includes(s) || String(c.user || '').includes(s))
    && (filter === 'all' || (filter === 'unread' ? c.unreadAdmin > 0 : c.status === filter)))
    .sort((a, b) => (b.unreadAdmin > 0) - (a.unreadAdmin > 0) || b.lastAt - a.lastAt);
  return { counts, rows: list.slice(0, 200).map(adminRow) };
}
export async function adminOpen(id) {
  const r = await update('chat', id, c => { c.unreadAdmin = 0; });
  if (r.missing) throw new Fail('This conversation no longer exists.', 404);
  return r.data;
}
export async function adminTake(id, adm) {
  const r = await update('chat', id, c => {
    const was = c.assignee;
    c.assignee = adm.username; c.botPaused = true; if (c.status !== 'resolved') c.status = 'open';
    c.history.push({ at: now(), by: adm.username, action: was && was !== adm.username ? `taken over from ${was}` : 'taken', note: 'assistant paused' });
  });
  if (r.missing) throw new Fail('This conversation no longer exists.', 404);
  return r.data;
}
export async function adminReply(id, adm, text, cid) {
  text = clip(text, 2000); cid = clip(cid, 64);
  if (!text) throw new Fail('Write a reply first.');
  let fresh = false;
  const r = await update('chat', id, c => {
    if (cid && c.msgs.some(m => m.cid === cid)) return;
    fresh = true;
    const t = now();
    if (c.assignee !== adm.username || !c.botPaused) { c.history.push({ at: t, by: adm.username, action: c.assignee && c.assignee !== adm.username ? `taken over from ${c.assignee}` : 'taken', note: 'assistant paused' }); c.assignee = adm.username; c.botPaused = true; }
    if (c.status !== 'open') { c.history.push({ at: t, by: adm.username, action: `status ${c.status} → open` }); c.status = 'open'; }
    c.msgs.push({ id: randHex(6), cid: cid || undefined, role: 'agent', author: adm.username, text, at: t });
    c.unreadPlayer++; c.unreadAdmin = 0; c.lastAt = t; c.lastText = text; c.lastRole = 'agent';
    if (c.msgs.length > MAXMSG) c.msgs = c.msgs.slice(-MAXMSG);
  });
  if (r.missing) throw new Fail('This conversation no longer exists.', 404);
  if (fresh && r.data.user) { try { const P = await import('./_push.js'); await withTimeout(P.notifyUser(r.data.user, { title: 'Vegas Games support', body: 'Our team replied to your message.', url: '/#/?chat=1', tag: 'support-reply' }), 2500); } catch {} }
  return r.data;
}
export async function adminStatus(id, adm, status) {
  if (!['open', 'resolved'].includes(status)) throw new Fail('Unknown status.');
  const r = await update('chat', id, c => {
    if (c.status === status) return;
    c.history.push({ at: now(), by: adm.username, action: `status ${c.status} → ${status}` });
    c.status = status; if (status === 'resolved') c.unreadAdmin = 0;
  });
  if (r.missing) throw new Fail('This conversation no longer exists.', 404);
  return r.data;
}

// ---------- admin notifications: notification centre + push to admin devices ----------
const withTimeout = (p, ms) => Promise.race([p, new Promise(res => setTimeout(res, ms))]);
const KINDS = ['support', 'alert', 'admin'];
// Lock-screen text stays discreet unless the admin turned previews on for that device.
const DISCREET = { support: 'New support message', alert: 'New security alert', admin: 'New admin notice' };
export async function adminNotify(kind, { title, body, url, ref, test = false }) {
  if (!KINDS.includes(kind)) kind = 'admin';
  const id = String(9e15 - now()).padStart(16, '0') + randHex(3);          // newest first when listed by id
  const n = { id, kind, title: clip(title, 80), body: clip(body, 200), url: url || '#/notifications', ref: ref || null, test: !!test, at: now() };
  await putDoc('anote', id, n, { create: true });
  let sent = 0;
  try {
    const P = await import('./_push.js');
    const work = (async () => {
      const R = Object.fromEntries((await call('list', { col: 'admin', sort: 'id', limit: 200 })).rows.map(x => [x.data.username, x.data]));   // r37.26: only what the person may open
      for (let off = 0; ; off += 200) {
        const r = await call('list', { col: 'apush', sort: 'id', limit: 200, offset: off });
        for (const d of r.rows) {
          if (d.data.prefs?.[kind] === false || (R[d.data.admin] && !mayPage(R[d.data.admin], n.url))) continue;
          const preview = !!d.data.prefs?.preview;
          const ok = await P.sendSub({ id: d.id, data: d.data }, { title: test ? 'TEST · Vegas Admin' : 'Vegas Admin', body: preview ? n.body : DISCREET[kind], url: '/' + n.url.replace(/^\//, ''), tag: kind + '-' + (ref || id), app: 'admin' }, 'apush');
          if (ok) sent++;
        }
        if (r.rows.length < 200) break;
      }
    })();
    await withTimeout(work, 4000);
  } catch (e) { console.error('admin push', e.message); }
  return { ...n, sent };
}
export async function notes({ before } = {}) {
  const r = await call('list', { col: 'anote', sort: 'id', limit: 100 });
  return r.rows.map(x => x.data).filter(x => !before || x.id > before).slice(0, 100);
}
const subKey = endpoint => sha(String(endpoint)).slice(0, 40);
export async function deviceSave(adm, sub, prefs) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Fail('This phone could not turn on notifications.');
  const id = subKey(sub.endpoint), old = await getDoc('apush', id);
  const p = { support: true, alert: true, admin: true, preview: false, ...(old?.data.prefs || {}), ...(prefs || {}) };
  await putDoc('apush', id, { sub: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }, admin: adm.username, prefs: p, created: old?.data.created || now(), updated: now() });
  return { id, prefs: p };
}
export async function deviceGet(adm, endpoint) { const d = endpoint ? await getDoc('apush', subKey(endpoint)) : null; return d && d.data.admin === adm.username ? { linked: true, prefs: d.data.prefs } : { linked: false }; }
export async function deviceDrop(endpoint) { if (endpoint) await delDoc('apush', subKey(endpoint)).catch(() => {}); }
export async function deviceTest(adm, endpoint) {
  const d = endpoint ? await getDoc('apush', subKey(endpoint)) : null;
  if (!d || d.data.admin !== adm.username) throw new Fail('Turn on notifications on this phone first.');
  const P = await import('./_push.js');
  const ok = await P.sendSub({ id: d.id, data: d.data }, { title: 'TEST · Vegas Admin', body: 'Test notification. Notifications work on this phone.', url: '/#/notifications', tag: 'test-' + now(), app: 'admin' }, 'apush');
  if (!ok) throw new Fail('The push service did not accept the test. Turn notifications off and on again.');
  return { ok: true };
}

// ---------- suspicion alerts ----------
// The project does not yet produce suspicion warnings of its own; raiseAlert() is the entry point for any future source
// (login checks, payment checks, play patterns). Each alert starts a human review; account decisions stay separate.
const SEV = ['low', 'medium', 'high'];
export async function raiseAlert({ source, reason, severity = 'medium', account = null, test = false }) {
  const id = String(9e15 - now()).padStart(16, '0') + randHex(3);
  const a = { id, source: clip(source, 60), reason: clip(reason, 300), severity: SEV.includes(severity) ? severity : 'medium', account: account ? clip(account, 40) : null, at: now(), status: 'new', test: !!test, history: [{ at: now(), by: 'system', status: 'new' }] };
  await putDoc('alert', id, a, { create: true });
  await adminNotify('alert', { title: (test ? 'TEST · ' : '') + 'Security alert', body: `${a.reason}${a.account ? ' · ' + a.account : ''}`, url: `#/alerts/${id}`, ref: id, test });
  return a;
}
export async function alerts() { const r = await call('list', { col: 'alert', sort: 'id', limit: 200 }); return r.rows.map(x => x.data); }
export async function alertGet(id) { const d = await getDoc('alert', id); if (!d) throw new Fail('This alert no longer exists.', 404); return d.data; }
export async function alertStatus(id, adm, status) {
  if (!['review', 'resolved', 'false_positive'].includes(status)) throw new Fail('Unknown status.');
  const r = await update('alert', id, a => { if (a.status === status) return; a.status = status; a.history.push({ at: now(), by: adm.username, status }); });
  if (r.missing) throw new Fail('This alert no longer exists.', 404);
  return r.data;
}
