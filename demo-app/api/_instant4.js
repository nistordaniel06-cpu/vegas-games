// r37.21 Vegas Derby, Reel Bingo, Red Dog and Vegas Stud. Same rules as _instant3.js: the server decides, whole cents, stake and round in
// one atomic write; hidden cards and coming results never leave the server. Returns (admin only, never shown to players):
//   derby    every place 95% of its exact chance (winner, first two, pair)
//   rbingo   95.9% by the number of finished lines (30 million games)
//   reddog   eight fresh decks: the ante loses 2.75% with the best play (raise from a spread of 7)
//   stud     five cards against the dealer: the ante loses about 5.2% with good play, 2.6% of everything staked
// Names, tables, art and code are our own.
import crypto from 'node:crypto';
import { Fail, now, randHex, events, getDoc, update } from './_core.js';
import { delDoc } from './_db.js';
import { withTg, rint } from './_tables.js';
import { take, give, balC } from './_twallet.js';
import { conf, stakeOf, pay, pushHist, ev } from './_instant.js';
import { best7, cmpScore } from '../js/tables/core.js';
const R = '23456789TJQKA', SU = 'shdc', id = p => p + '-' + randHex(5).toUpperCase(), key = b => String(b.k || '').slice(0, 40), eu = c => `€${(c / 100).toFixed(2)}`;
const open = (c, k, name) => { if (!c[k].on) throw new Fail(`${name} is closed right now.`, 403, { code: 'closed' }); };
function end(g, a, r, game, back, detail) { r.done = true; r.back = back; give(a, back, r.stake ? r.real / r.stake : 0); pushHist(g, { game, id: r.id, at: r.at, stake: r.stake, back, net: back - r.stake, detail }); }
const mask = s => { s = String(s || 'player'); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '***' : s.slice(0, 2) + '***' + s.slice(-1); };

// ---------- Vegas Derby ---------- one race a minute for everyone: 42 s of bets, 12 s of running, 6 s of results
export const DY = { EVERY: 60000, BET: 42000, RUN: 12000, RET: .95, W: [.28, .22, .17, .14, .11, .08] };
const SEED = crypto.createHash('sha256').update('vg-derby|' + (process.env.VGD_SECRET || 'local-dev-only')).digest();
const unit = (n, k) => { const h = crypto.createHmac('sha256', SEED).update(`${n}:${k}`).digest(); return (h.readUInt32BE(0) * 2 ** 20 + (h.readUInt32BE(4) >>> 12)) / 2 ** 52; };
/** the chances of the six horses in race n (public: the odds say the same) */
export function dyField(n) { const p = [...DY.W]; for (let i = 5; i > 0; i--) { const j = Math.floor(unit(n, 'f' + i) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }
export const dyPair = (p, i, j) => p[i] * p[j] / (1 - p[i]) + p[j] * p[i] / (1 - p[j]);
const fl2 = x => Math.floor(x * 100 + 1e-9) / 100;
/** what each place pays, stake included: w1…w6 winner, p1…p6 in the first two, q12…q56 the pair in any order */
export function dyOdds(n) { const p = dyField(n), o = {}; for (let i = 0; i < 6; i++) { o['w' + (i + 1)] = fl2(DY.RET / p[i]); let s = 0; for (let j = 0; j < 6; j++) if (j !== i) { const q = dyPair(p, i, j); s += q; if (j > i) o[`q${i + 1}${j + 1}`] = fl2(DY.RET / q); } o['p' + (i + 1)] = fl2(DY.RET / s); } return o; }
/** the finishing order of race n, horses 1…6: each place is drawn from the horses still running, by their chances */
export function dyOrder(n) { const p = dyField(n), left = [0, 1, 2, 3, 4, 5], out = []; while (left.length) { let x = unit(n, 'o' + left.length) * left.reduce((s, i) => s + p[i], 0), k = 0; while (k < left.length - 1 && (x -= p[left[k]]) >= 0) k++; out.push(left.splice(k, 1)[0] + 1); } return out; }
export const dyWins = (k, [a, b]) => k[0] === 'w' ? +k[1] === a : k[0] === 'p' ? +k[1] === a || +k[1] === b : k === 'q' + Math.min(a, b) + Math.max(a, b);
const at = T => Math.floor(T / DY.EVERY), t0 = n => n * DY.EVERY, off = n => t0(n) + DY.BET, over = n => off(n) + DY.RUN;
function dySettle(g, a, T, c) {
  const done = []; for (const m of g.dy || []) { if (m.done || T < over(m.n)) continue; const o = dyOdds(m.n), r = dyOrder(m.n); let back = 0; m.wins = {}; for (const [k, v] of Object.entries(m.bets)) if (dyWins(k, r)) { m.wins[k] = Math.floor(v * o[k] + 1e-6); back += m.wins[k]; } end(g, a, m, 'derby', Math.min(c.maxWin, back), { race: m.n % 1440 + 1, order: r.slice(0, 2).join('-') }); done.push({ ...m, order: r }); }
  if (g.dy) g.dy = g.dy.filter(m => !m.done || m.n >= at(T) - 1).slice(-4); return done;
}
const dyLog = (u, L) => L.length && events(L.map(m => ev(u, 'derby', m.stake, m.back, { round: m.id, race: m.n, order: m.order.join(''), bets: m.bets })));
const dyMine = async (u, T, c) => { let done = []; const r = await withTg(u, (g, a) => { done = dySettle(g, a, T, c); if (!done.length) return { abort: true, g, a }; }); await dyLog(u, done); return r; };
let swept = 0;
/** pays the finished races of players who are not looking; called by the race itself and by the scheduled job */
export async function dySweep(T = now()) {
  if (T - swept < 3000) return 0; swept = T; const o = (await getDoc('cfg', 'dyopen').catch(() => null))?.data?.rounds || [], old = o.filter(n => T >= over(n)); if (!old.length) return 0; const c = await conf(); let paid = 0;
  for (const n of old.slice(0, 6)) { const d = (await getDoc('dyr', String(n)))?.data; let bad = 0; const win = {}; for (const x of d?.bets || []) try { const r = await dyMine(x.id, T, c), m = (r.g.dy || []).find(y => y.n === n); if (m?.done) win[x.id] = m.back; paid++; } catch { bad++; }
    if (d) await update('dyr', String(n), y => { for (const x of y.bets) if (x.id in win) x.back = win[x.id]; }).catch(() => {});
    if (!bad) { let gone = []; await update('cfg', 'dyopen', y => { y.rounds = (y.rounds || []).filter(z => z !== n); y.gone = [...new Set([...(y.gone || []), n])]; gone = y.gone.slice(0, -5); y.gone = y.gone.slice(-5); }).catch(() => { gone = []; }); for (const z of gone) await delDoc('dyr', String(z)).catch(() => {}); } }
  return paid;
}
const dyView = m => ({ id: m.id, n: m.n, bets: m.bets, stake: m.stake, done: !!m.done, back: m.back || 0, wins: m.wins || null });
export async function dyState(u) {
  const T = now(), c = await conf(), n = at(T); await dySweep(T).catch(() => {}); const [r, d] = await Promise.all([dyMine(u, T, c), getDoc('dyr', String(n)).catch(() => null)]);
  return { now: T, n, race: n % 1440 + 1, start: t0(n), off: off(n), over: over(n), next: t0(n + 1), odds: dyOdds(n), order: T >= off(n) ? dyOrder(n) : null, last: Array.from({ length: 8 }, (_, i) => dyOrder(n - 1 - i).slice(0, 2)),
    room: (d?.data?.bets || []).slice(-30).map(x => ({ nm: x.nm, stake: x.stake, back: T >= over(n) ? x.back || 0 : 0, me: x.id === u })), my: (r.g.dy || []).filter(m => m.n >= n - 1).map(dyView), balance: balC(r.a) };
}
export async function dyBet(u, b) {
  const c = await conf(); open(c, 'derby', 'Vegas Derby'); const T = now(), n = at(T), o = dyOdds(n), bets = Object.entries(b.bets && typeof b.bets === 'object' && !Array.isArray(b.bets) ? b.bets : {}), k = key(b);
  if (Number(b.n) !== n || T >= off(n)) throw new Fail('This race is closed. Place your bets for the next one.', 409, { code: 'late' });
  if (!bets.length || bets.some(([x, v]) => !Object.hasOwn(o, x) || !Number.isInteger(v) || v < c.min)) throw new Fail(`Place a chip of at least ${eu(c.min)}.`, 400, { code: 'bad_bets' });
  const stake = stakeOf({ stake: bets.reduce((s, x) => s + x[1], 0) }, c); let done = [], nm = '', m = null, again = false;
  const r = await withTg(u, (g, a) => {
    again = false; done = dySettle(g, a, T, c); g.dy ||= []; m = g.dy.find(x => x.n === n); if (m && k && m.ks.includes(k)) { again = true; return; } if ((m?.stake || 0) + stake > c.max) throw new Fail(`At most ${eu(c.max)} for one race.`, 400, { code: 'limits' });
    nm = mask(a.anon || a.display || a.username); const real = take(a, stake); if (!m) { m = { id: id('DY'), n, at: T, bets: {}, stake: 0, real: 0, ks: [], done: false }; g.dy.push(m); }
    for (const [x, v] of bets) m.bets[x] = (m.bets[x] || 0) + v; m.stake += stake; m.real += real; m.ks = [...m.ks, k].slice(-20);
  });
  await dyLog(u, done); if (!again) { const st = m.stake; let all = []; await update('cfg', 'dyopen', d => { d.rounds ||= []; if (!d.rounds.includes(n)) d.rounds.push(n); }, { create: () => ({ rounds: [] }) }); await update('dyr', String(n), d => { d.bets ||= []; const x = d.bets.find(y => y.id === u); if (x) { if (st >= x.stake) { x.stake = st; x.bets = m.bets; } } else d.bets.push({ id: u, nm, stake: st, bets: m.bets }); all = d.bets.map(y => y.bets); }, { create: () => ({ bets: [] }) });
    await import('./_risk.js').then(async K => { if (await K.riskOn()) await K.riskWatch('derby', 'Vegas Derby', n, K.raceRisk(all, o, dyWins)); }).catch(() => {}); }
  return { my: dyView(m), balance: balC(r.a) };
}

// ---------- Reel Bingo ---------- a 5 × 5 card, ten turns of the reel; every column shows a number of its own or a Joker
export const RB = { SPINS: 10, JOKER: 70, pay: { 1: .5, 2: 1, 3: 2.5, 4: 6, 5: 15, 6: 30, 7: 50, 8: 75 } };
const LN = [...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)), ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
export const rbLines = on => LN.filter(l => l.every(i => on.has(i)));
export const rbMult = n => n ? RB.pay[Math.min(8, n)] : 0;
/** where a Joker goes: the free place of its column that is closest to finishing a line */
export function rbBest(on, col) { let best = -1, bs = -1; for (let r = 0; r < 5; r++) { const b = r * 5 + col; if (on.has(b)) continue; let s = 0; for (const l of LN) if (l.includes(b)) s += [0, 1, 8, 60, 1000][l.filter(i => on.has(i)).length]; if (s > bs) { bs = s; best = b; } } return best; }
export function rbGame() {
  const card = Array(25); for (let c = 0; c < 5; c++) { const p = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1); for (let r = 0; r < 5; r++) card[r * 5 + c] = p.splice(rint(p.length), 1)[0]; }
  const on = new Set(), spins = []; for (let s = 0; s < RB.SPINS; s++) { const row = [0, 1, 2, 3, 4].map(c => rint(1000) < RB.JOKER ? 0 : c * 15 + 1 + rint(15)), hit = row.map(v => v ? card.indexOf(v) : -1).map((i, c) => row[c] && i >= 0 && !on.has(i) ? i : -1); hit.forEach(i => i >= 0 && on.add(i)); row.forEach((v, c) => { if (!v) { const i = rbBest(on, c); hit[c] = i; if (i >= 0) on.add(i); } }); spins.push({ row, hit, lines: rbLines(on).length }); }
  return { card, spins, lines: rbLines(on).length };
}
export async function rbPlay(u, b) {
  const c = await conf(); open(c, 'rbingo', 'Reel Bingo'); const stake = stakeOf(b, c), k = key(b); let out, again = false;
  const r = await withTg(u, (g, a) => { again = false; if (g.rb && k && g.rb.k === k) { again = true; out = g.rb; return; } const real = take(a, stake), G = rbGame(); out = { id: id('RB'), k, at: now(), stake, real, ...G, mult: rbMult(G.lines) }; end(g, a, out, 'rbingo', pay(stake, out.mult, c), { lines: G.lines }); g.rb = out; });
  if (!again) await events([ev(u, 'rbingo', stake, out.back, { round: out.id, lines: out.lines, mult: out.mult })]); const { real, k: _k, ...v } = out; return { round: v, balance: balC(r.a) };
}

// ---------- Red Dog ---------- eight fresh decks; the third card has to fall between the first two
export const RD = { 1: 5, 2: 4, 3: 2, more: 1, trips: 11 };
const card8 = n => { const s = n % 52; return R[s >> 2] + SU[s & 3]; }, rk = c => R.indexOf(c[0]);
export const rdSpread = (x, y) => x[0] === y[0] ? -1 : Math.abs(rk(x) - rk(y)) - 1;   // −1 a pair, 0 next to each other
export const rdPays = s => RD[s] || RD.more;
/** what comes back for ante (and the raise): a pair wins only with a third equal card, neighbours give the ante back */
export function rdBack(cards, ante, raise) { const [x, y, z] = cards, s = rdSpread(x, y); if (s === 0) return ante; if (s < 0) return z[0] === x[0] ? ante * (RD.trips + 1) : ante; const lo = Math.min(rk(x), rk(y)), hi = Math.max(rk(x), rk(y)); return rk(z) > lo && rk(z) < hi ? (ante + raise) * (rdPays(s) + 1) : 0; }
const rdView = m => m && { id: m.id, ante: m.ante, raise: m.raise, stake: m.stake, cards: m.done && rdSpread(...m.cards) !== 0 ? m.cards : m.cards.slice(0, 2), spread: rdSpread(...m.cards), pays: rdSpread(...m.cards) > 0 ? rdPays(rdSpread(...m.cards)) : 0, done: !!m.done, back: m.back || 0 };
const rdLog = (u, m) => m && events([ev(u, 'reddog', m.stake, m.back, { round: m.id, cards: m.cards.join(' '), raise: m.raise })]), rdEnd = (g, a, m, c) => { end(g, a, m, 'reddog', Math.min(c.maxWin, rdBack(m.cards, m.ante, m.raise)), { cards: (rdSpread(...m.cards) ? m.cards : m.cards.slice(0, 2)).join(' ') }); return { ...m }; };
export async function rdDeal(u, b) {
  const c = await conf(); open(c, 'reddog', 'Red Dog'); const ante = stakeOf(b, c), k = key(b); if (ante * 2 > c.max) throw new Fail(`Ante and raise together: at most ${eu(c.max)}.`, 400, { code: 'limits' }); let done = null;
  const r = await withTg(u, (g, a) => { done = null; if (g.rd && k && g.rd.k === k) return; if (g.rd && !g.rd.done) throw new Fail('Finish your current hand first.', 400, { code: 'busy' }); const real = take(a, ante), s = new Set(); while (s.size < 3) s.add(rint(416)); const m = g.rd = { id: id('RD'), k, at: now(), ante, raise: 0, stake: ante, real, cards: [...s].map(card8), done: false }; if (rdSpread(...m.cards) < 1) done = rdEnd(g, a, m, c); });
  await rdLog(u, done); return { round: rdView(r.g.rd), balance: balC(r.a) };
}
export async function rdPlay(u, b) {
  const c = await conf(); let done = null; const r = await withTg(u, (g, a) => { done = null; const m = g.rd; if (!m || (b.id && b.id !== m.id)) throw new Fail('Press Deal first.', 400, { code: 'none' }); if (m.done) return; if (b.raise) { m.real += take(a, m.ante); m.raise = m.ante; m.stake += m.ante; } done = rdEnd(g, a, m, c); });
  await rdLog(u, done); return { round: rdView(r.g.rd), balance: balC(r.a) };
}

// ---------- Vegas Stud ---------- five cards each, the second stake is twice the ante, the dealer opens with ace-king
export const ST = { royal: 100, 8: 50, 7: 20, 6: 7, 5: 5, 4: 4, 3: 3, 2: 2, 1: 1, 0: 1 };
export const stScore = cs => best7(cs).score, stKind = s => s[0] === 8 && s[1] === 14 ? 'royal' : s[0];
export const stOpens = s => s[0] > 0 || (s[1] === 14 && s[2] === 13);
export function stBack(p, d, ante, played) { if (!played) return { ante: 0, play: 0 }; const x = stScore(p), y = stScore(d), pl = ante * 2; if (!stOpens(y)) return { ante: ante * 2, play: pl }; const w = cmpScore(x, y); return w > 0 ? { ante: ante * 2, play: pl * (ST[stKind(x)] + 1) } : w === 0 ? { ante, play: pl } : { ante: 0, play: 0 }; }
const stView = m => { if (!m) return null; const d = m.done ? stScore(m.dealer) : null; return { id: m.id, ante: m.ante, stake: m.stake, cards: m.cards, hand: stKind(stScore(m.cards)), dealer: m.done ? m.dealer : [m.dealer[0]], dhand: d ? stKind(d) : null, opens: d ? stOpens(d) : null, played: !!m.played, done: !!m.done, back: m.back || 0, wins: m.wins || null }; };
export async function sdDeal(u, b) {
  const c = await conf(); open(c, 'stud', 'Vegas Stud'); const ante = stakeOf(b, c), k = key(b); if (ante * 3 > c.max) throw new Fail(`Ante and Play together: at most ${eu(c.max)}.`, 400, { code: 'limits' });
  const r = await withTg(u, (g, a) => { if (g.sd && k && g.sd.k === k) return; if (g.sd && !g.sd.done) throw new Fail('Finish your current hand first.', 400, { code: 'busy' }); if (balC(a) < ante * 3) throw new Fail('You need three times the ante: once to start and twice to play the hand.', 400, { code: 'funds' });
    const real = take(a, ante), D = Array.from({ length: 52 }, (_, i) => R[i >> 2] + SU[i & 3]); for (let i = 0; i < 10; i++) { const j = i + rint(52 - i); [D[i], D[j]] = [D[j], D[i]]; } g.sd = { id: id('ST'), k, at: now(), ante, stake: ante, real, cards: D.slice(0, 5), dealer: D.slice(5, 10), done: false }; });
  return { round: stView(r.g.sd), balance: balC(r.a) };
}
export async function sdPlay(u, b) {
  const c = await conf(); let done = null; const r = await withTg(u, (g, a) => { done = null; const m = g.sd; if (!m || (b.id && b.id !== m.id)) throw new Fail('Press Deal first.', 400, { code: 'none' }); if (m.done) return; if (b.play) { m.real += take(a, m.ante * 2); m.stake += m.ante * 2; m.played = true; } m.wins = stBack(m.cards, m.dealer, m.ante, m.played); end(g, a, m, 'stud', Math.min(c.maxWin, m.wins.ante + m.wins.play), { hand: stKind(stScore(m.cards)), played: !!m.played }); done = { ...m }; });
  if (done) await events([ev(u, 'stud', done.stake, done.back, { round: done.id, cards: done.cards.join(' '), dealer: done.dealer.join(' '), played: !!done.played })]); return { round: stView(r.g.sd), balance: balC(r.a) };
}
export const view4 = (g, game) => game === 'reddog' ? { rd: g.rd && !g.rd.done ? rdView(g.rd) : null, pays: RD } : game === 'stud' ? { sd: g.sd && !g.sd.done ? stView(g.sd) : null, pays: ST } : game === 'rbingo' ? { pays: RB.pay, spins: RB.SPINS } : {};
