// r37.24 Small things of the player's account and of the owner's month: likes, ignored players, poker statistics, the month's target,
// the accountant's file.
import { call } from './_db.js';
import { Fail, getDoc, update, now, round2, GAMES, seatKey } from './_core.js';
import { INSTANT_IDS } from './_tables.js';
import { roStart, roDay, compare, walk } from './_period.js';

// ---------- likes ----------
const known = id => GAMES.some(g => g.id === id) || (id.startsWith('in:') && INSTANT_IDS.includes(id.slice(3)));
export async function like(u, b) {
  const id = String(b.id || '').slice(0, 60), v = [1, -1, 0].includes(Number(b.v)) ? Number(b.v) : null; if (!known(id) || v == null) throw new Fail('Unknown game.'); let was = 0;
  const r = await update('player', u, a => { const L = a.likes ||= {}; was = L[id] || 0; if (was === v) return { abort: true }; if (v) L[id] = v; else delete L[id]; }); if (r.missing) throw new Fail('Please log in again.', 401);
  if (!r.abort) await update('cfg', 'likes', d => { const x = d[id] ||= { u: 0, d: 0 }; if (was) x[was > 0 ? 'u' : 'd'] = Math.max(0, x[was > 0 ? 'u' : 'd'] - 1); if (v) x[v > 0 ? 'u' : 'd']++; }, { create: () => ({}) });
}
export const likeCounts = async () => (await getDoc('cfg', 'likes'))?.data || {};

// ---------- ignored players ---------- the key says who it is without giving the user name away
export async function ignore(u, b) {
  const k = String(b.k || ''), name = String(b.name || '').replace(/[<>]/g, '').slice(0, 24); if (!/^[a-f0-9]{12}$/.test(k)) throw new Fail('Unknown player.'); if (k === seatKey(u)) throw new Fail('This is you.');
  await update('player', u, a => { const L = (a.ign || []).filter(x => x.k !== k); if (b.on !== false) { if (L.length >= 100) throw new Fail('Your list is full. Remove somebody first.'); L.unshift({ k, name, at: now() }); } a.ign = L; });
}

// ---------- poker statistics ---------- from the player's own last 1,000 hands
export async function pokerStats(u) {
  const E = await call('events', { username: u, kind: 'table', game: 'poker', limit: 1000 }), one = (L, om) => {
    const n = L.length, d = L.map(e => ({ s: Math.round(Number(e.stake) * 100) || 0, w: Math.round(Number(e.win) * 100) || 0, m: e.meta || {}, at: Date.parse(e.at) })), won = d.filter(x => x.w > x.s), k = d.filter(x => x.m.vp != null), sd = k.filter(x => x.m.sd), best = d.filter(x => x.m.h).sort((x, y) => cmp(y.m.h.s, x.m.h.s))[0], big = d.reduce((a, x) => x.w - x.s > (a ? a.w - a.s : 0) ? x : a, null);
    return { n, om, won: won.length, net: d.reduce((t, x) => t + x.w - x.s, 0), known: k.length, played: k.filter(x => x.m.vp).length, sd: sd.length, sdWon: sd.filter(x => x.w > x.s).length, noShow: k.filter(x => !x.m.sd && x.w > x.s).length, best: best ? { name: best.m.h.n, cards: best.m.h.c, at: best.at } : null, big: big ? { net: big.w - big.s, at: big.at } : null };
  }, cmp = (a, b) => { for (let i = 0; i < Math.max(a?.length || 0, b?.length || 0); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; };
  // the running result, oldest first, at most 60 points
  let t = 0; const line = [...E].reverse().map(e => (t += Math.round((Number(e.win) - Number(e.stake)) * 100))), step = Math.max(1, Math.ceil(line.length / 60));
  return { capped: E.length >= 1000, from: E.length ? Date.parse(E[E.length - 1].at) : null, all: one(E, false), holdem: one(E.filter(e => !e.meta?.omaha), false), omaha: one(E.filter(e => e.meta?.omaha), true), line: line.filter((_, i) => i % step === step - 1 || i === line.length - 1) };
}

// ---------- the month's target ----------
export const GOALS = ['result', 'stake', 'deposits', 'players', 'fresh'];
let memo = { at: 0, v: null };
export async function goal(set, fresh) {
  if (set) { const kind = GOALS.includes(set.kind) ? set.kind : null, value = Math.round(Number(set.value) * 100) / 100; if (set.off) await update('cfg', 'goal', d => { d.on = false; }, { create: () => ({ on: false }) }); else { if (!kind || !(value > 0) || value > 1e9) throw new Fail('Choose what to follow and a number above 0.'); if (['players', 'fresh'].includes(kind) && value % 1) throw new Fail('A number of players is a whole number.'); await update('cfg', 'goal', d => { d.on = true; d.kind = kind; d.value = value; }, { create: () => ({}) }); } }
  const g = (await getDoc('cfg', 'goal'))?.data; if (!g?.on) return { on: false };
  if (fresh || set || !memo.v || now() - memo.at > 5 * 60e3 || memo.month !== roDay(now()).slice(0, 7)) memo = { at: now(), month: roDay(now()).slice(0, 7), v: await compare('month') };
  const d = roDay(now()), [y, m] = d.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), a = roStart(d.slice(0, 7) + '-01'), z = roStart(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)), share = (now() - a) / (z - a), cur = memo.v.cur[g.kind], left = Math.max(0, round2(g.value - cur)), rest = days - Number(d.slice(8)) + 1;
  return { on: true, kind: g.kind, value: g.value, cur, before: memo.v.prev[g.kind], left, days, day: Number(d.slice(8)), rest, share, perDay: ['players', 'fresh'].includes(g.kind) ? Math.ceil(left / rest) : round2(left / rest), at: memo.at, whole: memo.v.whole };
}

// ---------- the accountant's file: every deposit, withdrawal and correction of a month ----------
export async function ledger(month, names) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month)) || month > roDay(now()).slice(0, 7)) throw new Fail('Choose a month.'); const [y, m] = month.split('-').map(Number), a = roStart(month + '-01'), z = roStart(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)), dep = [], wd = [], adj = [];
  const whole = await walk({ kinds: ['deposit', 'withdrawal', 'admin_adjust'] }, a, z, (e, t) => { const x = e.meta || {}, r = { at: t, player: e.username, amount: Math.round(Number(e.amount) * 100) || 0, ref: String(x.dep || x.wd || ''), pay: String(x.payRef || ''), by: String(x.admin || '') }; if (e.kind === 'deposit') dep.push(r); else if (e.kind === 'withdrawal') wd.push({ ...r, fee: Number(x.fee) || 0, net: Number(x.net) || r.amount }); else if (x.field !== 'freeSpins') adj.push({ ...r, field: x.field === 'bonus' ? 'bonus' : 'cash', why: String(x.reason || '').slice(0, 200) }); }, 20);
  const more = async (L, col, f) => { for (let i = 0; i < L.length; i += 20) await Promise.all(L.slice(i, i + 20).map(async r => { const d = r.ref ? (await getDoc(col, r.ref).catch(() => null))?.data : null; if (d) f(r, d); })); };
  await more(dep, 'dep', (r, d) => { r.method = String(d.method || ''); r.asked = d.created || null; if (names) r.name = String(d.payer || d.holder || ''); }); await more(wd, 'wd', (r, d) => { r.asked = d.created || null; r.method = String(d.dest?.type || d.method || 'bank'); if (names) r.name = String(d.dest?.holder || ''); });
  const sum = (L, k = 'amount') => L.reduce((t, x) => t + x[k], 0); return { month, open: month === roDay(now()).slice(0, 7), at: now(), whole, dep: dep.reverse(), wd: wd.reverse(), adj: adj.reverse(), totals: { dep: sum(dep), wd: sum(wd), fee: sum(wd, 'fee'), net: sum(wd, 'net'), adjCash: sum(adj.filter(x => x.field === 'cash')), adjBonus: sum(adj.filter(x => x.field === 'bonus')) } };
}
