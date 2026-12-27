// r37.25 Pictures in the support chat, the hidden name, the path of new players, searches that find nothing.
import crypto from 'node:crypto';
import { call } from './_db.js';
import { Fail, getDoc, putDoc, delDoc, update, now, settings, gameFor, GAMES } from './_core.js';
import { roDay } from './_period.js';
const DAY = 864e5, sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');

// ---------- pictures for support ---------- signed-in players only; the phone makes the picture small and drops its place and camera data
export const PIC = { MAX: 420e3, DAY: 10, KEEP: 20, AGE: 90 * DAY };
/** a real JPEG, whole, without a place or camera block (the app draws the picture again, so it never has one) */
export function readPic(s) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(s || '')); if (!m || m[1].length > PIC.MAX * 1.4) throw new Fail('This picture is too big or not a photo.', 400, { code: 'pic' });
  const b = Buffer.from(m[1], 'base64'); if (b.length < 200 || b.length > PIC.MAX || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) throw new Fail('This picture is too big or not a photo.', 400, { code: 'pic' });
  for (let i = 2; i + 4 < b.length && b[i] === 0xff && b[i + 1] !== 0xda;) { if (b[i + 1] === 0xe1) throw new Fail('This picture is too big or not a photo.', 400, { code: 'pic' }); i += 2 + b.readUInt16BE(i + 2); }
  return b.toString('base64');
}
export async function savePic(chatId, chat, cid, data) {
  const b64 = readPic(data), id = sha(chatId + '|' + cid).slice(0, 32), mine = (chat?.msgs || []).filter(m => m.pic && m.role === 'player'); if (mine.some(m => m.pic === id)) return id;
  if (mine.filter(m => now() - m.at < DAY).length >= PIC.DAY) throw new Fail('At most 10 pictures a day. Write to us in words, please.', 429, { code: 'picday' });
  await putDoc('cpic', id, { chat: chatId, at: now(), b64 }); return id;
}
/** the oldest pictures go: more than 20 in one conversation, or older than 90 days */
export function prunePics(c) { const P = c.msgs.filter(m => m.pic), old = P.filter((m, i) => i < P.length - PIC.KEEP || now() - m.at > PIC.AGE); return old.map(m => { const id = m.pic; delete m.pic; m.gone = true; return id; }); }
export const dropPics = ids => Promise.all(ids.map(id => delDoc('cpic', id).catch(() => {})));
export async function getPic(id, chatId) { const d = /^[a-f0-9]{32}$/.test(String(id)) ? (await getDoc('cpic', id))?.data : null; if (!d || (chatId && d.chat !== chatId)) throw new Fail('This picture is no longer kept.', 404); return { src: 'data:image/jpeg;base64,' + d.b64 }; }
export async function sweepPics() { for (let i = 0; i < 5; i++) { const r = await call('list', { col: 'cpic', sort: 'updated', limit: 200, offset: i * 200 }), old = r.rows.filter(x => now() - (x.data?.at || 0) > PIC.AGE); await dropPics(old.map(x => x.id)); if (r.rows.length < 200) break; } }

// ---------- the hidden name ----------
let hid = { at: 0, v: {} };
/** user name → the name others see, for the players who hide theirs (kept 15 s) */
export async function hiddenNames() { if (now() - hid.at > 15e3) hid = { at: now(), v: (await getDoc('cfg', 'anon'))?.data || {} }; return hid.v; }
export async function setHidden(u, on) {
  let n = 0; const used = new Set(Object.values((await getDoc('cfg', 'anon'))?.data || {})); do n = 1000 + crypto.randomInt(9000); while (used.has('Player ' + n) && used.size < 8000);
  const r = await update('player', u, a => { if (on) { if (a.anon) return; a.anon = 'Player ' + n; } else a.anon = null; }); if (r.missing) throw new Fail('Please log in again.', 401);
  await update('cfg', 'anon', d => { if (on) d[u] = r.data.anon; else delete d[u]; }, { create: () => ({}) }); hid.at = 0; return r.data;
}

// ---------- the path of new players ----------
export const STEPS = ['reg', 'play', 'back', 'ask', 'dep', 'dep2'];
export async function path(days) {
  days = [7, 30, 90].includes(+days) ? +days : 30; const t = now(), from = t - days * DAY, was = from - days * DAY, R = []; let whole = false;
  for (let i = 0; i < 100; i++) { const r = await call('list', { col: 'player', sort: 'created', limit: 200, offset: i * 200 }); R.push(...r.rows.filter(x => x.data.created >= was)); if (r.rows.length < 200 || r.rows.every(x => (x.data.created || 0) < was)) { whole = true; break; } }
  const A = [];
  for (let i = 0; i < R.length; i += 20) A.push(...await Promise.all(R.slice(i, i + 20).map(async ({ id, data: a }) => {
    const D = (await Promise.all((a.deps || []).slice(0, 30).map(x => getDoc('dep', x)))).map(x => x?.data).filter(Boolean), okd = D.filter(d => d.status === 'approved').sort((x, y) => x.created - y.created);
    return { id, at: a.created, last: a.lastSeen || 0, play: (a.wagT || 0) > 0, back: roDay(a.lastSeen || a.created) > roDay(a.created), ask: D.length > 0, dep: okd.length > 0, dep2: okd.length > 1, wait: okd.length ? okd[0].created - a.created : null };
  })));
  const count = L => Object.fromEntries(STEPS.map(k => [k, k === 'reg' ? L.length : L.filter(x => x[k]).length])), cur = A.filter(x => x.at >= from), old = A.filter(x => x.at < from), W = cur.map(x => x.wait).filter(x => x != null && x >= 0).sort((a, b) => a - b), stop = f => cur.filter(f).sort((a, b) => b.last - a.last).slice(0, 15).map(x => ({ id: x.id, at: x.at, last: x.last }));
  return { days, whole, cur: count(cur), prev: count(old), wait: W.length ? W[Math.floor((W.length - 1) / 2)] : null, stop: { play: stop(x => !x.play), ask: stop(x => x.play && !x.ask), dep: stop(x => x.ask && !x.dep) } };
}

// ---------- searches that find nothing ----------
export const nq = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** kept only when it can be the name of a game: never an address, a link, a long number or a sentence */
export async function searchMiss(who, raw) {
  if (/[@:/\\]|\d{4,}|www|\.[a-z]{2,}/i.test(String(raw || ''))) return; const q = nq(raw); if (q.length < 3 || q.length > 30 || q.split(' ').length > 5) return; const w = sha('who:' + who).slice(0, 10), t = now();
  await update('diag', 'search', d => {
    const x = d['q ' + q] ||= { q, n: 0, who: [], first: t }; if (x.who[0] === w && t - x.last < 3600e3) return { abort: true }; x.n++; x.last = t; x.who = [w, ...x.who.filter(y => y !== w)].slice(0, 200);
    const K = Object.keys(d); if (K.length > 300) for (const k of K.sort((a, b) => d[a].who.length - d[b].who.length || d[a].last - d[b].last).slice(0, K.length - 300)) if (k !== 'q ' + q) delete d[k];
  }, { create: () => ({}) });
}
export async function searchList(del) {
  if (del) await update('diag', 'search', d => { delete d['q ' + nq(del)]; }, { create: () => ({}) });
  const s = await settings(), off = GAMES.map(g => gameFor(s, g.id)).filter(g => g && g.enabled === false).map(g => g.title);
  return Object.values((await getDoc('diag', 'search'))?.data || {}).map(x => ({ q: x.q, n: x.n, players: x.who.length, first: x.first, last: x.last, off: off.find(t => nq(t).includes(x.q)) || null })).sort((a, b) => b.players - a.players || b.last - a.last).slice(0, 100);
}
