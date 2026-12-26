// r37.14 Owner tools around bonuses. Everything here is off or empty until the owner uses it.
//  1. level and birthday rewards (settings.perks): Bonus the player collects on the VIP page, once per level / once a year
//  2. bonusCosts: what every bonus cost the house, by day and by kind (from the event log)
//  3. campaigns: a Bonus and / or a message for a group of players. Players with limits, on a break, self-excluded (now or before),
//     blocked or closed are always left out, whatever the owner picks. Each player gets a campaign at most once.
import { Fail, now, round2, events, getDoc, putDoc, update, call, note, DAY, tierOf, dayKey } from './_core.js';
const num = (v, lo, hi, what) => { const x = round2(Number(v)); if (!Number.isFinite(x) || x < lo || x > hi) throw new Fail(`${what}: between ${lo} and ${hi}.`); return x; };
// ---------- 1. rewards ----------
export const cleanPerks = (v, s) => ({ lvOn: !!v?.lvOn, levels: Object.fromEntries(s.vip.slice(1).map(t => [t.id, num(v?.levels?.[t.id] ?? 0, 0, 5000, t.name)])), bdOn: !!v?.bdOn, bd: num(v?.bd ?? 0, 0, 1000, 'Birthday reward') });
/** days since the last birthday (0 = today); 29 February counts as 28 February in other years */
export function sinceBirthday(dob, t = now()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(dob || ''); if (!m) return null; const d = new Date(t), T = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const at = y => { const leap = new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1; return Date.UTC(y, +m[2] - 1, m[2] === '02' && m[3] === '29' && !leap ? 28 : +m[3]); }; let b = at(d.getUTCFullYear()); if (b > T) b = at(d.getUTCFullYear() - 1); return Math.round((T - b) / DAY);
}
const BD_DAYS = 7, BD_AGE = 30;   // seven days to collect; the account must be 30 days old
export function perksOf(a, s) {
  const P = s.perks || {}, i = s.vip.findIndex(t => t.id === tierOf(s, a?.vip || 0).id), d = a ? sinceBirthday(a.dob) : null;
  return { levels: P.lvOn ? s.vip.slice(1).map((t, k) => ({ id: t.id, name: t.name, at: t.at, amount: P.levels?.[t.id] || 0, state: a?.lvPaid?.[t.id] ? 'paid' : a && k + 1 <= i ? 'ready' : 'locked' })).filter(x => x.amount > 0) : [],
    bd: P.bdOn && P.bd > 0 ? { amount: P.bd, state: !a?.dob ? 'nodob' : a.bdAt && now() - a.bdAt < 300 * DAY ? 'paid' : now() - a.created < BD_AGE * DAY ? 'young' : d < BD_DAYS ? 'ready' : 'wait' } : null };
}
export async function claimPerk(u, s, id, playable) {
  let amount = 0; const r = await update('player', u, a => {
    playable(a, s); const p = perksOf(a, s), x = id === 'birthday' ? p.bd : p.levels.find(l => l.id === id); if (!x) throw new Fail('This reward is not available right now.', 409, { code: 'closed' });
    if (x.state === 'paid') throw new Fail('You already collected this reward.', 409, { code: 'paid' }); if (x.state !== 'ready') throw new Fail('This reward is not open yet.', 409, { code: 'early' });
    amount = x.amount; if (id === 'birthday') a.bdAt = now(); else (a.lvPaid ||= {})[id] = now(); a.bonus = round2((a.bonus || 0) + amount); note(a, id === 'birthday' ? `Happy birthday! +€${amount.toFixed(2)} bonus.` : `${x.name} level reached: +€${amount.toFixed(2)} bonus.`);
  });
  if (r.missing) throw new Fail('Please log in again.', 401); await events([{ kind: 'bonus', username: u, amount, meta: { why: id === 'birthday' ? 'Birthday' : 'Level reward', id, wallet: 'bonus' } }]); return { amount, a: r.data };
}
// ---------- 2. what bonuses cost ----------
export async function bonusCosts(days) {
  const from = Date.parse(dayKey(now() - (days - 1) * DAY) + 'T00:00:00Z'), by = {}, day = {}; let before = null, n = 0, more = false;
  for (let p = 0; p < 40; p++) { const rows = await call('events', { kinds: ['bonus', 'drop'], before, limit: 1000 }); let end = rows.length < 1000; for (const e of rows) { const t = Date.parse(e.at) || +e.at; if (t < from) { end = true; break; } n++; const why = e.kind === 'drop' ? 'Cash drops' : e.meta?.campaign ? 'Campaign' : e.meta?.why || 'Other', x = by[why] ||= { why, amount: 0, n: 0, fs: 0, u: new Set() }; x.amount += +e.amount || 0; x.n++; x.fs += +(e.meta?.freeSpins || e.meta?.spins) || 0; x.u.add(e.username); const k = new Date(t).toISOString().slice(0, 10); day[k] = (day[k] || 0) + (+e.amount || 0); } if (end) break; before = rows.at(-1).id; more = p === 39; }
  const rep = await call('report', { from: new Date(from).toISOString() }), T = rep.totals || {}, rows = Object.values(by).map(({ u, ...x }) => ({ ...x, amount: round2(x.amount), players: u.size })).sort((a, b) => b.amount - a.amount), total = round2(rows.reduce((s, x) => s + x.amount, 0));
  return { days, from, rows, total, n, more, house: round2((+T.stake || 0) - (+T.win || 0)), stake: +T.stake || 0, daily: Array.from({ length: days }, (_, i) => { const k = dayKey(from + i * DAY); return { day: k, amount: round2(day[k] || 0) }; }) };
}
// ---------- 3. campaigns ----------
export const GROUPS = ['new', 'active', 'vip', 'all'];
const anyLim = L => !!L && (['daily', 'weekly', 'monthly'].some(k => +L[k] > 0) || !!L.pending);
/** why a player is left out of every campaign ('' = may receive it) */
export const leftOut = (a, t = now()) => a.status === 'blocked' || a.status === 'closed' ? 'blocked' : a.excludedUntil > 0 ? 'excluded' : a.breakUntil > t ? 'break' : anyLim(a.limits) || anyLim(a.llim) || anyLim(a.wlim) || a.tlim?.cur > 0 || a.tlim?.next > 0 ? 'limits' : '';
export const inGroup = (a, g, s, t = now()) => g === 'all' ? true : g === 'new' ? t - a.created <= 7 * DAY : g === 'active' ? t - (a.lastSeen || 0) <= 7 * DAY : s.vip.findIndex(x => x.id === tierOf(s, a.vip || 0).id) >= 1;
const page = off => call('list', { col: 'player', q: '', sort: 'id', limit: 100, offset: off });
export async function campPreview(b, s) {
  if (!GROUPS.includes(b.group)) throw new Fail('Choose a group.'); const amount = num(b.amount || 0, 0, 100, 'Bonus'), out = { blocked: 0, excluded: 0, break: 0, limits: 0 }; let n = 0, all = 0;
  for (let off = 0; off < 20000; off += 100) { const p = await page(off); for (const r of p.rows) { all++; if (!inGroup(r.data, b.group, s)) continue; const w = leftOut(r.data); if (w) out[w]++; else n++; } if (p.rows.length < 100) break; }
  return { n, all, out, amount, cost: round2(n * amount) };
}
const clean = (x, n) => String(x ?? '').replace(/[<>]/g, '').trim().slice(0, n);
export async function campCreate(b, s, by) {
  const p = await campPreview(b, s), title = clean(b.title, 60), text = clean(b.text, 180); if (text.length < 3) throw new Fail('Write the message players will see.'); if (!p.n) throw new Fail('No player is in this group.');
  if (Number(b.expect) !== p.n) throw new Fail(`The group changed: ${p.n} players now. Check and confirm again.`, 409, { code: 'changed' });
  const id = 'c' + now().toString(36), d = { id, at: now(), by, group: b.group, title, text, amount: p.amount, planned: p.n, off: 0, sent: 0, skipped: 0, cost: 0, done: false }; await putDoc('camp', id, d); return d;
}
/** one batch (100 players); the panel calls it until done. A player already served is skipped, so a repeated call never pays twice */
export async function campRun(id, s) {
  const d = (await getDoc('camp', String(id)))?.data; if (!d) throw new Fail('Campaign not found.', 404); if (d.done) return d; const p = await page(d.off), paid = []; let skipped = 0;
  for (const r of p.rows) { if (!inGroup(r.data, d.group, s, d.at)) continue; let got = false; await update('player', r.id, a => { got = false; if (a.camps?.includes(d.id) || leftOut(a)) return; a.camps = [...(a.camps || []), d.id].slice(-40); if (d.amount > 0) a.bonus = round2((a.bonus || 0) + d.amount); note(a, `${d.title ? d.title + ': ' : ''}${d.text}${d.amount > 0 ? ` (+€${d.amount.toFixed(2)} bonus)` : ''}`); got = true; }); if (got) paid.push(r.id); else skipped++; }
  if (paid.length && d.amount > 0) await events(paid.map(u => ({ kind: 'bonus', username: u, amount: d.amount, meta: { why: 'Campaign', campaign: d.id, wallet: 'bonus' } })));
  const x = await update('camp', d.id, c => { if (c.off !== d.off) { c.sent += paid.length; c.cost = round2(c.cost + paid.length * c.amount); return; } c.off += 100; c.sent += paid.length; c.skipped += skipped; c.cost = round2(c.cost + paid.length * c.amount); c.done = p.rows.length < 100; if (c.done) c.end = now(); }); return x.data;
}
export const campList = async () => (await call('list', { col: 'camp', q: '', sort: 'updated', limit: 20 })).rows.map(r => r.data);
