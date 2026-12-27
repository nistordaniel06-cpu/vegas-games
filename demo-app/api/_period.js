// r37.23 Periods in Romanian time: the player's monthly statement and the admin's comparison of two periods.
import { call } from './_db.js';
import { Fail, getDoc, now, round2, settings, gameFor, eligible } from './_core.js';
const TZ = 'Europe/Bucharest', DAY = 864e5;
export const TABLES = { roulette: 'Roulette', blackjack: 'Blackjack', baccarat: 'Baccarat', holdem: "Casino Hold'em", wheel: 'Vegas Wheel Live', poker: 'Poker', crash: 'Rocket Rush', mines: 'Mine Field', plinko: 'Gold Drop', jacks: 'Vegas Jacks', deuces: 'Vegas Deuces', keno: 'Vegas Keno', hilo: 'High Card', dice: 'Lucky Line', dice3: 'Three Dice', dt: 'Dragon Tiger', tcp: 'Vegas Three Card', scratch: 'Scratch Cards', bingo: 'Vegas Bingo', derby: 'Vegas Derby', rbingo: 'Reel Bingo', reddog: 'Red Dog', stud: 'Vegas Stud', kenolive: 'Keno Live' };
/** the moment a Romanian day begins (summer and winter time) */
export const roStart = d => { const u = Date.parse(d + 'T00:00:00Z'), o = x => Date.parse(new Date(x).toLocaleString('sv-SE', { timeZone: TZ }).replace(' ', 'T') + 'Z') - x; return u - o(u - o(u)); };
export const roDay = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: TZ });
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10), monthPlus = (m, n) => { const [y, k] = m.split('-').map(Number); return new Date(Date.UTC(y, k - 1 + n, 1)).toISOString().slice(0, 7); };
/** the number of the first record at or after t: about 20 tiny questions instead of reading everything newer */
export async function idAt(t) {
  const [top] = await call('events', { limit: 1 }); if (!top || Date.parse(top.at) < t) return null; let lo = 1, hi = Number(top.id);
  while (lo < hi) { const m = Math.floor((lo + hi) / 2), [e] = await call('events', { before: m + 1, limit: 1 }); if (e && Date.parse(e.at) >= t) hi = Math.min(m, Number(e.id)); else lo = m + 1; }
  return lo;
}
// every record from z back to a, newest first; true = complete
export async function walk(q, a, z, fn, pages) {
  let before = z < now() ? await idAt(z) : null;
  for (let i = 0; i < pages; i++) { const p = await call('events', { ...q, limit: 1000, ...(before ? { before } : {}) }); for (const e of p) { const t = Date.parse(e.at); if (t < a) return true; if (t < z) fn(e, t); } if (p.length < 1000) return true; before = Number(p[p.length - 1].id); }
  return false;
}

// ---------- the player's statement for one month ----------
export async function statement(u, month) {
  const cur = roDay(now()).slice(0, 7), A = (await getDoc('player', u)).data, first = roDay(A.created || now()).slice(0, 7); month = String(month || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > cur || month < first) throw new Fail('There is no statement for this month.');
  const a = roStart(month + '-01'), z = roStart(monthPlus(month, 1) + '-01'), s = await settings(), G = {}, dep = [], wd = [], adj = [], B = {}; let jack = 0, jn = 0, gam = { rounds: 0, stake: 0, win: 0 };
  const row = (o, e) => { o.stake += Number(e.stake) || 0; o.win += Number(e.win) || 0; };
  const whole = await walk({ username: u }, a, z, (e, t) => { const v = Number(e.amount) || 0, m = e.meta || {};
    if (e.kind === 'spin' || e.kind === 'table' || e.kind === 'buy') { const k = (e.kind === 'table' ? 't:' : 's:') + e.game, o = (G[k] ||= { rounds: 0, stake: 0, win: 0 }); if (e.kind !== 'buy') o.rounds++; row(o, e); }
    else if (e.kind === 'gamble') { gam.rounds++; row(gam, e); } else if (e.kind === 'jackpot') { jack += v; jn++; }
    else if (e.kind === 'deposit') dep.push({ at: t, amount: v, ref: String(m.dep || '') }); else if (e.kind === 'withdrawal') wd.push({ at: t, amount: v, ref: String(m.wd || ''), fee: round2((Number(m.fee) || 0) / 100) });
    else if (e.kind === 'admin_adjust') { if (m.field !== 'freeSpins') adj.push({ at: t, amount: v, field: m.field === 'bonus' ? 'bonus' : 'cash' }); } else if (e.kind === 'bonus' && v) { const k = String(m.why || 'Bonus').slice(0, 60); B[k] = (B[k] || 0) + v; } }, 25);
  const games = Object.entries(G).map(([k, o]) => ({ title: k[0] === 't' ? TABLES[k.slice(2)] || k.slice(2) : (gameFor(s, k.slice(2)) || {}).title || k.slice(2), rounds: o.rounds, stake: round2(o.stake), win: round2(o.win) })).sort((x, y) => y.stake - x.stake), sum = (l, f) => round2(l.reduce((t, x) => t + (x[f] || 0), 0));
  gam = { ...gam, stake: round2(gam.stake), win: round2(gam.win) }; const st = round2(sum(games, 'stake') + gam.stake), wi = round2(sum(games, 'win') + gam.win + jack);
  return { month, open: month === cur, first, at: now(), whole, username: A.username, created: A.created || 0, deposits: dep.reverse(), withdrawals: wd.reverse(), adjust: adj.reverse(), bonus: Object.entries(B).map(([why, v]) => ({ why, amount: round2(v) })).sort((x, y) => y.amount - x.amount), games, gamble: gam, jackpots: { n: jn, win: round2(jack) },
    totals: { deposits: sum(dep, 'amount'), withdrawals: sum(wd, 'amount'), bonus: round2(Object.values(B).reduce((t, v) => t + v, 0)), rounds: games.reduce((t, g) => t + g.rounds, 0), staked: st, won: wi, net: round2(wi - st) }, balance: { cash: round2(A.cash || 0), bonus: round2(A.bonus || 0), reserved: round2(A.reserved || 0), eligible: eligible(A) } };
}

// ---------- the admin's comparison ----------
export function periods(kind, at = now()) {   // the open period is compared with the same part of the one before
  const d = roDay(at), wd = (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7, m = d.slice(0, 7), P = (f, t) => [roStart(f), roStart(t)], part = (a, b) => { const e = at - roStart(a); return [[roStart(a), at], [roStart(b), Math.min(roStart(b) + e, roStart(a))]]; };
  const mon = plus(d, -wd);
  return kind === 'day' ? part(d, plus(d, -1)) : kind === 'week' ? part(mon, plus(mon, -7)) : kind === 'month' ? part(m + '-01', monthPlus(m, -1) + '-01')
    : kind === 'week1' ? [P(plus(mon, -7), mon), P(plus(mon, -14), plus(mon, -7))] : kind === 'month1' ? [P(monthPlus(m, -1) + '-01', m + '-01'), P(monthPlus(m, -2) + '-01', monthPlus(m, -1) + '-01')] : null;
}
export async function compare(kind) {
  const P = periods(kind); if (!P) throw new Fail('Choose a period.'); const [N, O] = P, s = await settings(), X = [N, O].map(() => ({ U: new Set(), D: new Set(), T: {} })), side = t => t >= N[0] && t < N[1] ? X[0] : t >= O[0] && t < O[1] ? X[1] : null;
  const [rn, ro, whole] = await Promise.all([...P.map(([a, z]) => call('report', { from: new Date(a).toISOString(), to: new Date(z).toISOString() })), walk({ kinds: ['spin', 'table', 'deposit'] }, O[0], N[1], (e, t) => { const x = side(t); if (!x) return; if (e.kind === 'deposit') return void x.D.add(e.username); x.U.add(e.username); if (e.kind === 'table' && e.game !== 'poker') { const o = (x.T[e.game] ||= { rounds: 0, stake: 0, win: 0 }); o.rounds++; o.stake += Number(e.stake) || 0; o.win += Number(e.win) || 0; } }, 40)]);
  const G = {}, pack = (r, x, i) => { const t = r.totals, tb = Object.entries(x.T), sum = k => tb.reduce((v, [, o]) => v + o[k], 0);
    for (const g of r.games || []) (G['s:' + g.game] ||= [0, 0])[i] = round2(g.stake); for (const [k, o] of tb) (G['t:' + k] ||= [0, 0])[i] = round2(o.stake); const st = round2((t.stake || 0) + sum('stake')), w = round2((t.win || 0) + sum('win'));
    return { players: Math.max(x.U.size, t.players || 0), fresh: t.registrations || 0, payers: x.D.size, deposits: t.deposits || 0, withdrawals: t.withdrawals || 0, bonus: t.bonus || 0, jackpots: t.jackpots || 0, rounds: (t.spins || 0) + sum('rounds'), stake: st, win: w, result: round2(st - w) }; };
  const cur = pack(rn, X[0], 0), prev = pack(ro, X[1], 1);
  const games = Object.entries(G).map(([k, [n, o]]) => ({ title: k[0] === 't' ? TABLES[k.slice(2)] || k.slice(2) : (gameFor(s, k.slice(2)) || {}).title || k.slice(2), now: n, before: o, d: round2(n - o) })).filter(g => g.d);
  return { kind, now: N, before: O, whole, cur, prev, up: games.filter(g => g.d > 0).sort((x, y) => y.d - x.d).slice(0, 5), down: games.filter(g => g.d < 0).sort((x, y) => x.d - y.d).slice(0, 5) };
}
