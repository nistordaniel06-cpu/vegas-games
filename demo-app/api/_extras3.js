// r37.26 Search in the game history, the player's bonuses, unlocking the app, what a campaign brought, shift handover, how much space is left.
import { call, delDoc } from './_db.js';
import { Fail, getDoc, putDoc, update, now, randHex, round2, note, settings, gameFor } from './_core.js';
import { roStart, roDay, walk, TABLES } from './_period.js';
const DAY = 864e5, H = 36e5, isDay = s => /^\d{4}-\d\d-\d\d$/.test(String(s || '')) && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));
const nextDay = d => new Date(Date.parse(d + 'T12:00:00Z') + DAY).toISOString().slice(0, 10);
export { TABLES };

// ---------- the player's rounds, searched ----------
export const WINS = { all: () => true, won: e => e.win > 0, x10: e => e.stake > 0 && e.win >= e.stake * 10, x50: e => e.stake > 0 && e.win >= e.stake * 50, lost: e => !(e.win > 0) };
/** at most 40 rows a call; `next` goes on from there. Up to 5,000 rounds are read in one call */
export async function findRounds(u, b) {
  const s = await settings(), g = String(b.game || ''), slot = g.startsWith('s:') ? g.slice(2) : '', table = g.startsWith('t:') ? g.slice(2) : ''; if (g && !(slot && gameFor(s, slot)) && !(table && TABLES[table])) throw new Fail('Unknown game.');
  if ((b.from && !isDay(b.from)) || (b.to && !isDay(b.to)) || (b.from && b.to && b.from > b.to)) throw new Fail('Check the days: the first one must be before the last one.');
  const ok = WINS[b.win] || WINS.all, a = b.from ? roStart(b.from) : 0, z = b.to ? roStart(nextDay(b.to)) : Infinity, rows = []; let before = Number.isInteger(b.next) && b.next > 0 ? b.next : null, next = null, read = 0;
  scan: for (let p = 0; p < 5; p++) {
    const L = await call('events', { username: u, kinds: slot ? ['spin'] : table ? ['table'] : ['spin', 'table'], ...(g ? { game: slot || table } : {}), ...(before ? { before } : {}), limit: 1000 });
    for (const e of L) { read++; const t = Date.parse(e.at); if (t < a) { next = null; break scan; } before = Number(e.id); if (t >= z || !ok({ stake: Number(e.stake) || 0, win: Number(e.win) || 0 })) continue; rows.push({ ...e, table: e.kind === 'table' ? TABLES[e.game] || e.game : undefined }); if (rows.length >= 40) { next = before; break scan; } }
    if (L.length < 1000) { next = null; break; } next = before;
  }
  return { rows, next, read };
}
/** every bonus the player ever got, newest first, and the sums by where they came from */
export async function myBonuses(u) {
  const E = await call('events', { username: u, kinds: ['bonus', 'drop', 'wheel', 'mission'], limit: 1000 }), by = {}, rows = [];
  for (const e of E) { const m = e.meta || {}, amount = round2(Number(e.amount) || 0), fs = Number(m.freeSpins || m.spins) || 0; if (!(amount > 0) && !fs) continue; const why = e.kind === 'drop' ? 'Cash drops' : e.kind === 'wheel' ? 'Champion Wheel' : e.kind === 'mission' ? 'Mission reward' : m.campaign ? 'Campaign' : String(m.why || 'Other').slice(0, 60), x = by[why] ||= { why, amount: 0, fs: 0, n: 0 }; x.amount = round2(x.amount + amount); x.fs += fs; x.n++; rows.push({ at: e.at, why, amount, fs }); }
  return { rows: rows.slice(0, 200), by: Object.values(by).sort((x, y) => y.amount - x.amount || y.fs - x.fs), total: round2(rows.reduce((t, x) => t + x.amount, 0)), fs: rows.reduce((t, x) => t + x.fs, 0), n: rows.length, capped: E.length >= 1000 };
}

// ---------- what a campaign brought ---------- the 7 days after it, next to the 7 days before, for the players who got it
export async function campResult(id) {
  const c = (await getDoc('camp', String(id)))?.data; if (!c) throw new Fail('Campaign not found.', 404); if (c.res?.final) return c.res;
  const U = new Map(); for (let off = 0; off < 20000; off += 500) { const p = await call('list', { col: 'player', q: '', sort: 'id', limit: 500, offset: off }); for (const r of p.rows) if (r.data.camps?.includes(c.id)) U.set(r.id, r.data); if (p.rows.length < 500) break; }
  const W = 7 * DAY, end = c.at + W, z = Math.min(now(), end), span = z - c.at, blank = () => ({ play: new Set(), dep: new Set(), stake: 0, win: 0, deposits: 0 }), B = blank(), A = blank();
  const whole = await walk({ kinds: ['spin', 'table', 'deposit'] }, c.at - span, z, (e, t) => { if (!U.has(e.username)) return; const x = t >= c.at ? A : B; if (e.kind === 'deposit') { x.dep.add(e.username); x.deposits += Number(e.amount) || 0; return; } x.play.add(e.username); if (e.game === 'poker') return; x.stake += Number(e.stake) || 0; x.win += Number(e.win) || 0; }, 60);
  const pk = x => ({ played: x.play.size, deposited: x.dep.size, deposits: round2(x.deposits), stake: round2(x.stake), house: round2(x.stake - x.win) }), back = [...A.play].filter(u => !B.play.has(u)).length;
  const res = { id: c.id, n: U.size, sent: c.sent, cost: c.cost, days: Math.max(1, Math.round(span / DAY)), hours: Math.max(1, Math.round(span / H)), after: pk(A), before: pk(B), back, net: round2(pk(A).house - c.cost), more: round2(pk(A).deposits - pk(B).deposits), whole, at: now(), final: now() >= end && whole };
  if (res.final) await update('camp', c.id, d => { d.res = res; }); return res;
}

// ---------- shift handover ----------
const clean = (x, n) => String(x ?? '').replace(/<\/?[a-z][^>]*>/gi, '').replace(/[<>]/g, '').trim().slice(0, n);
export async function handover(adm, b) {
  const me = adm.username, one = f => update('hand', String(b.id || '').slice(0, 40), f).then(r => { if (r.missing) throw new Fail('This note no longer exists.', 404); });
  if (b.step === 'add') { const text = clean(b.text, 1000), todo = (Array.isArray(b.todo) ? b.todo : []).map(x => clean(x, 160)).filter(Boolean).slice(0, 12); if (text.length < 3 && !todo.length) throw new Fail('Write what the next colleague must know.'); const id = String(9e15 - now()).padStart(16, '0') + randHex(3); await putDoc('hand', id, { id, at: now(), by: me, text, todo: todo.map(t => ({ t, done: null })), seen: { [me]: now() } }, { create: true }); }
  if (b.step === 'seen') await one(d => { if (d.seen[me]) return { abort: true }; d.seen[me] = now(); });
  if (b.step === 'done') await one(d => { const x = d.todo[Number(b.i)]; if (!x) throw new Fail('This task no longer exists.', 404); x.done = b.on === false ? null : { by: me, at: now() }; });
  const L = (await call('list', { col: 'hand', sort: 'id', limit: 30 })).rows.map(r => r.data), old = L.filter((d, i) => i && now() - d.at > 60 * DAY); if (old.length) { await Promise.all(old.map(d => delDoc('hand', d.id).catch(() => {}))); }
  return { rows: L.filter(d => !old.includes(d)).slice(0, 20), unseen: L.filter(d => !d.seen[me]).length };
}

// ---------- how much space is left ---------- counted from the number of records and their usual size; the database is asked for no other right
const COLS = ['player', 'dep', 'wd', 'cfg', 'tour', 'tg', 'mpt', 'pkt', 'crr', 'mpown', 'album', 'alert', 'evs', 'chat', 'cpic', 'kyc', 'anote', 'sess', 'push', 'apush', 'diag', 'bak', 'camp', 'klr', 'hand', 'duel'];
export const ROW = 810;   // one round in the log with its indexes, measured on 27 December 2026: 11.4 MB for 14,121 rows
const NAME = { cpic: 'pics', kyc: 'pics', bak: 'copies', chat: 'support', anote: 'support', hand: 'support' };
export async function space(set) {
  if (set != null) { const gb = Number(set); if (!(gb >= .5 && gb <= 2000)) throw new Fail('The limit: between 0.5 and 2,000 GB.'); await update('cfg', 'space', d => { d.gb = gb; d.rang = 0; }, { create: () => ({}) }); }
  const last = (await call('events', { limit: 1 }))[0], ev = Number(last?.id) || 0, parts = { rounds: ev * ROW, players: 0, support: 0, pics: 0, copies: 0 };
  await Promise.all(COLS.map(async col => { const r = await call('list', { col, sort: 'updated', limit: 10 }).catch(() => null); if (!r?.rows?.length) return; const avg = r.rows.reduce((t, x) => t + JSON.stringify(x.data).length, 0) / r.rows.length; parts[NAME[col] || 'players'] += Math.round(r.total * (avg * (avg > 4000 && !NAME[col] ? .5 : 1) + 400)); }));
  // how fast it grows: the number of rounds a week ago, found by halving
  let lo = 1, hi = ev, back = now() - 7 * DAY, first = null; if (ev > 1) { const at = async id => { const e = (await call('events', { before: id + 1, limit: 1 }))[0]; return e ? { id: Number(e.id), t: Date.parse(e.at) } : null; }; for (let i = 0; i < 40 && lo < hi; i++) { const m = Math.floor((lo + hi) / 2), e = await at(m); if (!e || e.t < back) lo = m + 1; else { hi = Math.min(m, e.id); first = e.t; } } }
  const days = Math.max(1, Math.min(7, first ? (now() - Math.max(back, first)) / DAY : 7)), rows = Math.max(0, ev - lo + 1), perDay = Math.round(rows * ROW / days), c = (await getDoc('cfg', 'space'))?.data || {}, gb = c.gb || 8, used = Object.values(parts).reduce((a, b) => a + b, 0), limit = gb * 1024 ** 3, share = used / limit, left = perDay > 0 ? Math.floor(Math.max(0, limit - used) / perDay) : null;
  return { used, parts, gb, share, perDay, roundsDay: Math.round(rows / days), left, rounds: ev, at: now() };
}
/** once a day from the timer: an alert at 70% and at 90%, or when less than 30 days are left */
export async function spaceTick() {
  const c = (await getDoc('cfg', 'space'))?.data || {}; if (now() - (c.tick || 0) < 20 * H) return null; const s = await space(), lvl = s.share >= .9 || (s.left != null && s.left < 30 && s.share > .2) ? 2 : s.share >= .7 ? 1 : 0, ring = lvl > (c.rang || 0);
  await update('cfg', 'space', d => { d.tick = now(); d.rang = lvl; }, { create: () => ({}) });
  if (ring) await (await import('./_support.js')).raiseAlert({ source: 'Storage', reason: `The casino's data uses about ${Math.round(s.share * 100)}% of the space you set (${s.gb} GB)${s.left != null ? `. At this pace it lasts about ${s.left} more days` : ''}.`, severity: lvl === 2 ? 'high' : 'medium' }); return s;
}

// ---------- closing at a set time ----------
export const roMinute = v => { const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)$/.exec(String(v || '')); if (!m) return null; const t0 = roStart(m[1]) + (+m[2] * 60 + +m[3]) * 6e4, want = `${m[2]}:${m[3]}`; for (const d of [0, -H, H]) if (new Date(t0 + d).toLocaleTimeString('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' }) === want && roDay(t0 + d) === m[1]) return t0 + d; return null; };
