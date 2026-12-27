// r37.24 Keno Live: one draw a minute for everybody, 20 numbers of 80. Same rules as _instant4.js: the draw of minute n comes from the
// server's secret (nobody can know it before the bets close), whole cents, every ticket is paid once, also to players who left.
// Returns (admin only): the table of Vegas Keno, 96-97.5% for every count of numbers.
import crypto from 'node:crypto';
import { Fail, now, randHex, events, getDoc, update } from './_core.js';
import { delDoc } from './_db.js';
import { withTg } from './_tables.js';
import { take, give, balC } from './_twallet.js';
import { conf, stakeOf, pay, pushHist, ev } from './_instant.js';
import { KENO } from './_instant2.js';
export const KL = { EVERY: 60000, BET: 40000, RUN: 13000, MAX: 5 };
const SEED = crypto.createHash('sha256').update('vg-kenolive|' + (process.env.VGD_SECRET || 'local-dev-only')).digest();
/** the 20 numbers of draw n, in the order they come out */
export function klDraw(n) {
  const d = Array.from({ length: 80 }, (_, i) => i + 1); let c = 0, buf = Buffer.alloc(0), p = 0;
  const u32 = () => { if (p + 4 > buf.length) { buf = crypto.createHmac('sha256', SEED).update(`${n}:${c++}`).digest(); p = 0; } const v = buf.readUInt32BE(p); p += 4; return v; };
  const upTo = m => { const lim = Math.floor(2 ** 32 / m) * m; let v; do v = u32(); while (v >= lim); return v % m; };   // every number has the same chance
  for (let i = 0; i < 20; i++) { const j = i + upTo(80 - i); [d[i], d[j]] = [d[j], d[i]]; } return d.slice(0, 20);
}
const at = T => Math.floor(T / KL.EVERY), t0 = n => n * KL.EVERY, off = n => t0(n) + KL.BET, over = n => off(n) + KL.RUN;
const mask = s => { s = String(s || 'player'); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '***' : s.slice(0, 2) + '***' + s.slice(-1); };
function settle(g, a, T, c) {
  const done = []; for (const m of g.kl || []) { if (m.done || T < over(m.n)) continue; const d = klDraw(m.n); m.hits = m.picks.filter(x => d.includes(x)).length; m.mult = KENO[m.picks.length][m.hits] || 0; m.back = pay(m.stake, m.mult, c); m.done = true; give(a, m.back, m.stake ? m.real / m.stake : 0);
    pushHist(g, { game: 'kenolive', id: m.id, at: m.at, stake: m.stake, back: m.back, net: m.back - m.stake, detail: { draw: m.n % 1440 + 1, n: m.picks.length, hits: m.hits, mult: m.mult } }); done.push({ ...m }); }
  if (g.kl) g.kl = g.kl.filter(m => !m.done || m.n >= at(T) - 1).slice(-3 * KL.MAX); return done;
}
const log = (u, L) => L.length && events(L.map(m => ev(u, 'kenolive', m.stake, m.back, { round: m.id, draw: m.n, picks: m.picks.join(','), hits: m.hits, mult: m.mult })));
const mine = async (u, T, c) => { let done = []; const r = await withTg(u, (g, a) => { done = settle(g, a, T, c); if (!done.length) return { abort: true, g, a }; }); await log(u, done); return r; };
let swept = 0;
/** pays the finished draws of players who are not looking; called by the page itself and by the scheduled job */
export async function klSweep(T = now()) {
  if (T - swept < 3000) return 0; swept = T; const o = (await getDoc('cfg', 'klopen').catch(() => null))?.data?.rounds || [], old = o.filter(n => T >= over(n)); if (!old.length) return 0; const c = await conf(); let paid = 0;
  for (const n of old.slice(0, 6)) { const d = (await getDoc('klr', String(n)))?.data; let bad = 0; for (const x of d?.p || []) try { await mine(x.id, T, c); paid++; } catch { bad++; }
    if (!bad) { let gone = []; await update('cfg', 'klopen', y => { y.rounds = (y.rounds || []).filter(z => z !== n); y.gone = [...new Set([...(y.gone || []), n])]; gone = y.gone.slice(0, -5); y.gone = y.gone.slice(-5); }).catch(() => { gone = []; }); for (const z of gone) await delDoc('klr', String(z)).catch(() => {}); } }
  return paid;
}
const view = m => ({ id: m.id, n: m.n, picks: m.picks, stake: m.stake, done: !!m.done, back: m.back || 0, hits: m.hits ?? null, mult: m.mult || 0 });
let hot = { n: 0, v: null };
/** how often each number came out in the last 100 draws (for fun: it changes no chance) */
function counts(n) { if (hot.n !== n) { const c = Array(81).fill(0); for (let i = 1; i <= 100; i++) for (const x of klDraw(n - i)) c[x]++; hot = { n, v: c }; } return hot.v; }
export async function klState(u) {
  const T = now(), c = await conf(), n = at(T); await klSweep(T).catch(() => {}); const [r, d] = await Promise.all([mine(u, T, c), getDoc('klr', String(n)).catch(() => null)]), P = d?.data?.p || [];
  return { now: T, n, draw: n % 1440 + 1, start: t0(n), off: off(n), over: over(n), next: t0(n + 1), balls: T >= off(n) ? klDraw(n) : null, last: [1, 2, 3].map(i => ({ draw: (n - i) % 1440 + 1, balls: klDraw(n - i) })), count: counts(n), players: P.length, room: P.slice(-12).map(x => ({ nm: x.nm, stake: x.stake })), my: (r.g.kl || []).filter(m => m.n >= n - 1).map(view), balance: balC(r.a) };
}
export async function klBet(u, b) {
  const c = await conf(); if (!c.kenolive.on) throw new Fail('Keno Live is closed right now.', 403, { code: 'closed' }); const T = now(), n = at(T), picks = [...new Set((Array.isArray(b.picks) ? b.picks : []).map(Number))].sort((x, y) => x - y), k = String(b.k || '').slice(0, 40), stake = stakeOf(b, c);
  if (Number(b.n) !== n || T >= off(n)) throw new Fail('This draw is closed. Your ticket can join the next one.', 409, { code: 'late' });
  if (!picks.length || picks.length > 10 || picks.length !== b.picks.length || picks.some(x => !(Number.isInteger(x) && x >= 1 && x <= 80))) throw new Fail('Choose 1 to 10 numbers.', 400, { code: 'bad_picks' });
  let done = [], nm = '', m = null, again = false; const r = await withTg(u, (g, a) => {
    again = false; done = settle(g, a, T, c); g.kl ||= []; const own = g.kl.filter(x => x.n === n); m = k && own.find(x => x.k === k); if (m) { again = true; return; } if (own.length >= KL.MAX) throw new Fail(`At most ${KL.MAX} tickets for one draw.`, 400, { code: 'limits' }); if (own.reduce((s, x) => s + x.stake, 0) + stake > c.max) throw new Fail(`At most €${(c.max / 100).toFixed(2)} for one draw.`, 400, { code: 'limits' });
    nm = mask(a.anon || a.display || a.username); m = { id: 'KL-' + randHex(5).toUpperCase(), n, at: T, picks, stake, real: take(a, stake), k, done: false }; g.kl.push(m);
  });
  await log(u, done); if (!again) { await update('cfg', 'klopen', d => { d.rounds ||= []; if (d.rounds.includes(n)) return { abort: true }; d.rounds.push(n); }, { create: () => ({ rounds: [] }) }); await update('klr', String(n), d => { const x = d.p.find(y => y.id === u); if (x) x.stake += stake; else d.p.push({ id: u, nm, stake }); }, { create: () => ({ p: [] }) }); }
  return { my: view(m), balance: balC(r.a) };
}
export const view5 = (g, game) => game === 'kenolive' ? { keno: KENO, kmax: KL.MAX } : {};
