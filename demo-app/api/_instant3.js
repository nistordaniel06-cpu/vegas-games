// r37.14 Two card tables, scratch tickets and the shared bingo hall. Same rules as _instant.js: the server decides, whole cents, stake and
// round in one atomic write; hidden cards and coming balls never leave the server. Returns (admin only, never shown to players):
//   dt       eight fresh decks every round: Dragon / Tiger 96.3%, Tie 97.1%, Suited tie 96.1%, colours 97%
//   tcp      three cards against the dealer: Ante with best play loses 3.37% of the ante, Pair Plus 97.7% (counted over all hands)
//   scratch  six tickets, 96% each (whole table, exact)
//   bingo    40 of 75 balls, one hall for everyone, every five minutes; 95.9% by the number of finished lines
// Names, tables, art and code are our own.
import crypto from 'node:crypto';
import { Fail, now, randHex, events, getDoc, update } from './_core.js';
import { withTg, rint } from './_tables.js';
import { take, give, balC } from './_twallet.js';
import { conf, stakeOf, pay, pushHist, ev } from './_instant.js';
const R = '23456789TJQKA', SU = 'shdc', id = p => p + '-' + randHex(5).toUpperCase(), key = b => String(b.k || '').slice(0, 40);
const open = (c, k, name) => { if (!c[k].on) throw new Fail(`${name} is closed right now.`, 403, { code: 'closed' }); };
function end(g, a, r, game, back, detail) { r.done = true; r.back = back; give(a, back, r.stake ? r.real / r.stake : 0); pushHist(g, { game, id: r.id, at: r.at, stake: r.stake, back, net: back - r.stake, detail }); }
const clean = r => { const { real, k, ...x } = r; return x; };

// ---------- Dragon Tiger ---------- returns include the stake; on a tie Dragon and Tiger give half back; an ace is the lowest card
export const DT = { dragon: 2, tiger: 2, tie: 13, suited: 57, dr: 1.94, db: 1.94, tr: 1.94, tb: 1.94 };
const low = c => (R.indexOf(c[0]) + 1) % 13, red = c => c[1] === 'h' || c[1] === 'd';
export function dtPay(spot, d, t) {
  const x = low(d), y = low(t), v = DT[spot];
  return spot === 'dragon' ? (x > y ? v : x === y ? .5 : 0) : spot === 'tiger' ? (y > x ? v : x === y ? .5 : 0) : spot === 'tie' ? (x === y ? v : 0) : spot === 'suited' ? (d === t ? v : 0) : spot === 'dr' ? (red(d) ? v : 0) : spot === 'db' ? (red(d) ? 0 : v) : spot === 'tr' ? (red(t) ? v : 0) : red(t) ? 0 : v;
}
const card8 = n => { const s = n % 52; return R[s >> 2] + SU[s & 3]; };
export async function dtDeal(u, b) {
  const c = await conf(); open(c, 'dt', 'Dragon Tiger'); const bets = Object.entries(b.bets && typeof b.bets === 'object' && !Array.isArray(b.bets) ? b.bets : {});
  if (!bets.length || bets.some(([k, v]) => !Object.hasOwn(DT, k) || !Number.isInteger(v) || v < c.min)) throw new Fail(`Place a chip of at least €${(c.min / 100).toFixed(2)}.`, 400, { code: 'bad_bets' });
  const stake = stakeOf({ stake: bets.reduce((t, x) => t + x[1], 0) }, c); let out;
  const r = await withTg(u, (g, a) => {
    const real = take(a, stake), i = rint(416); let j = rint(415); if (j >= i) j++; const d = card8(i), t = card8(j), wins = {}; let back = 0; for (const [k, v] of bets) { const w = Math.floor(v * dtPay(k, d, t) + 1e-6); if (w) { wins[k] = w; back += w; } }
    out = { id: id('DT'), at: now(), stake, real, d, t, wins }; end(g, a, out, 'dt', Math.min(c.maxWin, back), { d, t });
  });
  await events([ev(u, 'dt', stake, out.back, { round: out.id, dragon: out.d, tiger: out.t, bets: Object.fromEntries(bets) })]); return { round: clean(out), balance: balC(r.a) };
}

// ---------- three cards against the dealer ----------
export const TCP = { pp: { sflush: 40, trips: 30, straight: 6, flush: 4, pair: 1 }, bonus: { sflush: 5, trips: 4, straight: 1 } };
/** [kind, strength]; straight flush > three of a kind > straight > flush > pair > high card */
export function tcRank(cards) {
  const v = cards.map(c => R.indexOf(c[0])).sort((a, b) => b - a), fl = cards.every(c => c[1] === cards[0][1]), low3 = v[0] === 12 && v[1] === 1 && v[2] === 0, st = low3 || (v[0] - v[1] === 1 && v[1] - v[2] === 1), hi = low3 ? 1 : v[0], k3 = v[0] * 169 + v[1] * 13 + v[2];
  const [t, k] = st && fl ? [5, hi] : v[0] === v[2] ? [4, v[0]] : st ? [3, hi] : fl ? [2, k3] : v[0] === v[1] ? [1, v[0] * 13 + v[2]] : v[1] === v[2] ? [1, v[1] * 13 + v[0]] : [0, k3];
  return [['', 'pair', 'flush', 'straight', 'trips', 'sflush'][t], t * 2300 + k];
}
export const tcOpens = cards => tcRank(cards)[1] >= 10 * 169;   // the dealer needs a queen or better
/** what comes back (cents) for a finished hand; ante / play / pair plus are the stakes */
export function tcSettle(p, d, ante, play, pp) {
  const [h, x] = tcRank(p), y = tcRank(d)[1], q = tcOpens(d), out = { ante: 0, play: 0, bonus: 0, pp: 0 };
  if (play) { if (!q) { out.ante = ante * 2; out.play = play; } else if (x > y) { out.ante = ante * 2; out.play = play * 2; } else if (x === y) { out.ante = ante; out.play = play; } out.bonus = ante * (TCP.bonus[h] || 0); }
  if (pp && TCP.pp[h]) out.pp = pp * (TCP.pp[h] + 1); return out;
}
const tcView = m => m && { id: m.id, ante: m.ante, pp: m.pp, stake: m.stake, cards: m.cards, hand: tcRank(m.cards)[0], dealer: m.done ? m.dealer : null, dhand: m.done ? tcRank(m.dealer)[0] : '', opens: m.done ? tcOpens(m.dealer) : null, played: !!m.played, wins: m.wins || null, done: !!m.done, back: m.back || 0 };
export async function tcDeal(u, b) {
  const c = await conf(); open(c, 'tcp', 'Vegas Three Card'); const ante = stakeOf({ stake: b.ante }, c), pp = b.pp ? stakeOf({ stake: b.pp }, c) : 0, k = key(b); if (ante * 2 + pp > c.max) throw new Fail(`Ante, Play and Pair Plus together: at most €${(c.max / 100).toFixed(2)}.`, 400, { code: 'limits' });
  const r = await withTg(u, (g, a) => {
    if (g.tc && k && g.tc.k === k) return; if (g.tc && !g.tc.done) throw new Fail('Finish your current hand first.', 400, { code: 'busy' });
    if (balC(a) < ante * 2 + pp) throw new Fail('You need the ante twice: once to start and once to play the hand.', 400, { code: 'funds' });
    const real = take(a, ante + pp), D = Array.from({ length: 52 }, (_, i) => R[i >> 2] + SU[i & 3]); for (let i = 0; i < 6; i++) { const j = i + rint(52 - i); [D[i], D[j]] = [D[j], D[i]]; } g.tc = { id: id('TC'), k, at: now(), ante, pp, stake: ante + pp, real, cards: D.slice(0, 3), dealer: D.slice(3, 6), done: false };
  });
  return { round: tcView(r.g.tc), balance: balC(r.a) };
}
export async function tcPlay(u, b) {
  const c = await conf(); let done = null; const r = await withTg(u, (g, a) => {
    done = null; const m = g.tc; if (!m || (b.id && b.id !== m.id)) throw new Fail('Press Deal first.', 400, { code: 'none' }); if (m.done) return;
    if (b.play) { m.real += take(a, m.ante); m.stake += m.ante; m.played = true; } m.wins = tcSettle(m.cards, m.dealer, m.ante, m.played ? m.ante : 0, m.pp);
    end(g, a, m, 'tcp', Math.min(c.maxWin, Object.values(m.wins).reduce((x, y) => x + y, 0)), { hand: tcRank(m.cards)[0], cards: m.cards.join(' '), played: !!m.played }); done = { ...m };
  });
  if (done) await events([ev(u, 'tcp', done.stake, done.back, { round: done.id, cards: done.cards.join(' '), dealer: done.dealer.join(' '), played: !!done.played })]); return { round: tcView(r.g.tc), balance: balC(r.a) };
}

// ---------- scratch tickets ---------- nine places; three equal prizes pay that prize. [multiple, share of the return]
const S = { fruit: [[1, .2], [2, .2], [3, .15], [5, .15], [10, .12], [25, .08], [100, .06]], clover: [[1, .17], [2, .17], [4, .16], [8, .15], [20, .13], [50, .1], [250, .08]], pirate: [[1, .15], [3, .18], [5, .15], [15, .15], [30, .13], [100, .11], [500, .09]], egypt: [[1, .16], [2, .16], [5, .15], [10, .15], [25, .13], [100, .11], [1000, .1]], diamond: [[2, .17], [4, .16], [8, .15], [20, .15], [50, .13], [250, .11], [2500, .09]], royal: [[2, .16], [5, .16], [10, .15], [25, .15], [100, .13], [500, .12], [5000, .09]] };
const SN = 1e9; export const SCR = Object.fromEntries(Object.entries(S).map(([k, t]) => [k, t.map(([m, s]) => [m, Math.round(s / m * SN)])]));   // chances out of a billion
export async function scBuy(u, b) {
  const c = await conf(); open(c, 'scratch', 'Scratch Cards'); const stake = stakeOf(b, c), t = Object.hasOwn(SCR, String(b.t)) ? String(b.t) : ''; if (!t) throw new Fail('Choose a ticket.', 400, { code: 'bad_ticket' });
  let out; const r = await withTg(u, (g, a) => {
    const real = take(a, stake); let x = rint(SN), mult = 0; for (const [m, w] of SCR[t]) { if ((x -= w) < 0) { mult = m; break; } }
    const M = SCR[t].map(z => z[0]), cells = mult ? [mult, mult, mult] : [], n = {}; while (cells.length < 9) { const v = M[rint(M.length)]; if (v !== mult && (n[v] || 0) < 2) { n[v] = (n[v] || 0) + 1; cells.push(v); } } for (let i = 8; i > 0; i--) { const j = rint(i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    out = { id: id('SC'), at: now(), stake, real, t, cells, mult }; end(g, a, out, 'scratch', pay(stake, mult, c), { t, mult });
  });
  await events([ev(u, 'scratch', stake, out.back, { round: out.id, ticket: t, mult: out.mult })]); return { round: clean(out), balance: balC(r.a) };
}

// ---------- the bingo hall ---------- one draw for everyone every five minutes: 40 of 75 balls, one every 1.2 seconds
export const BG = { EVERY: 300000, BALLS: 40, GAP: 1200, MAX: 12, pay: { 1: 1, 2: 3, 3: 8, 4: 20, 5: 60, 6: 200, 7: 500 } };
const SEED = crypto.createHash('sha256').update('vg-bingo-hall|' + (process.env.VGD_SECRET || 'local-dev-only')).digest();
export function bgBalls(n) { const p = Array.from({ length: 75 }, (_, i) => i + 1), out = []; let buf = Buffer.alloc(0), k = 0; const u32 = () => { if (buf.length < 4) buf = crypto.createHmac('sha256', SEED).update(`hall:${n}:${k++}`).digest(); const v = buf.readUInt32BE(0); buf = buf.subarray(4); return v; }; for (let i = 0; i < BG.BALLS; i++) { const m = 75 - i, lim = Math.floor(2 ** 32 / m) * m; let v = u32(); while (v >= lim) v = u32(); out.push(...p.splice(v % m, 1)); } return out; }
const LN = [...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)), ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
export const bgLines = (card, set) => LN.filter(l => l.every(i => i === 12 || set.has(card[i])));
export const bgMult = lines => BG.pay[Math.min(7, lines)] || 0;
const bgCard = () => { const c = Array(25).fill(0); for (let col = 0; col < 5; col++) { const p = Array.from({ length: 15 }, (_, i) => col * 15 + i + 1); for (let r = 0; r < 5; r++) c[r * 5 + col] = p.splice(rint(p.length), 1)[0]; } c[12] = 0; return c; };
const at = T => Math.floor(T / BG.EVERY), startOf = n => n * BG.EVERY, endOf = n => startOf(n) + BG.BALLS * BG.GAP + 1500;   // round n is drawn at n × 5 minutes
const mask = s => { s = String(s || 'player'); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '***' : s.slice(0, 2) + '***' + s.slice(-1); };
function bgSettle(g, a, T, c) {
  const done = []; for (const m of g.bg || []) { if (m.done || T < endOf(m.n)) continue; const set = new Set(bgBalls(m.n)); m.lines = m.cards.map(x => bgLines(x, set).length); end(g, a, m, 'bingo', Math.min(c.maxWin, m.lines.reduce((s, l) => s + pay(m.one, bgMult(l), c), 0)), { cards: m.cards.length, lines: Math.max(...m.lines) }); done.push({ ...m }); }
  if (g.bg) g.bg = g.bg.filter(m => !m.done || m.n >= at(T) - 1).slice(-3); return done;
}
const bgLog = (u, L) => L.length && events(L.map(m => ev(u, 'bingo', m.stake, m.back, { round: m.id, hall: m.n, cards: m.cards.length, lines: m.lines.join(' ') })));
const bgMine = async (u, T, c) => { let done = []; const r = await withTg(u, (g, a) => { done = bgSettle(g, a, T, c); if (!done.length) return { abort: true, g, a }; }); await bgLog(u, done); return r; };
/** pays every finished draw to players who are not looking; called by the hall itself and by the scheduled job */
export async function bgSweep(T = now()) {
  const o = (await getDoc('cfg', 'bgopen').catch(() => null))?.data?.rounds || [], old = o.filter(n => T >= endOf(n)); if (!old.length) return 0; const c = await conf(); let paid = 0;
  for (const n of old.slice(0, 5)) { const d = (await getDoc('bgr', String(n)))?.data; let bad = 0; const win = {}; for (const x of d?.bets || []) try { const r = await bgMine(x.id, T, c), m = (r.g.bg || []).find(y => y.n === n); if (m?.done) win[x.id] = [m.back, Math.max(...m.lines)]; paid++; } catch { bad++; } if (d) await update('bgr', String(n), y => { for (const x of y.bets) if (win[x.id]) [x.back, x.lines] = win[x.id]; }).catch(() => {}); if (!bad) await update('cfg', 'bgopen', y => { y.rounds = (y.rounds || []).filter(z => z !== n); }).catch(() => {}); }
  return paid;
}
const bgView = (m, T) => ({ id: m.id, n: m.n, one: m.one, stake: m.stake, cards: m.cards, done: !!m.done, back: m.back || 0, lines: m.lines || null });
export async function bgState(u) {
  const T = now(), c = await conf(); await bgSweep(T).catch(() => {}); const r = await bgMine(u, T, c), n = at(T), live = T < endOf(n), k = live ? Math.min(BG.BALLS, Math.floor((T - startOf(n)) / BG.GAP) + 1) : BG.BALLS, [cur, nx] = await Promise.all([getDoc('bgr', String(n)).catch(() => null), getDoc('bgr', String(n + 1)).catch(() => null)]), pub = d => (d?.data?.bets || []).map(x => ({ nm: x.nm, cards: x.cards, back: x.back || 0, lines: x.lines || 0, me: x.id === u }));
  return { now: T, live, n, start: startOf(n), next: startOf(n + 1), gap: BG.GAP, balls: bgBalls(n).slice(0, k), total: BG.BALLS, pays: BG.pay, max: BG.MAX, room: pub(cur), queue: pub(nx), my: (r.g.bg || []).filter(m => m.n >= n).map(m => bgView(m, T)), balance: balC(r.a) };
}
export async function bgBuy(u, b) {
  const c = await conf(); open(c, 'bingo', 'Vegas Bingo'); const one = stakeOf(b, c), q = Number(b.q); if (!(Number.isInteger(q) && q >= 1 && q <= BG.MAX)) throw new Fail(`Choose 1 to ${BG.MAX} cards.`, 400, { code: 'bad_cards' });
  const T = now(), n = at(T) + 1, k = key(b), cost = one * q; if (cost > c.max) throw new Fail(`At most €${(c.max / 100).toFixed(2)} for one draw.`, 400, { code: 'limits' }); let done = [], nm = '', m = null, again = false;
  const r = await withTg(u, (g, a) => {
    again = false; done = bgSettle(g, a, T, c); g.bg ||= []; m = g.bg.find(x => x.n === n); if (m && k && m.k === k) { again = true; return; } nm = mask(a.anon || a.display || a.username);
    if (m && m.one !== one) throw new Fail(`Your cards for this draw cost €${(m.one / 100).toFixed(2)} each: choose the same price.`, 400, { code: 'price' }); if ((m?.cards.length || 0) + q > BG.MAX) throw new Fail(`At most ${BG.MAX} cards for one draw.`, 400, { code: 'bad_cards' }); if ((m?.stake || 0) + cost > c.max) throw new Fail(`At most €${(c.max / 100).toFixed(2)} for one draw.`, 400, { code: 'limits' });
    const real = take(a, cost), cards = Array.from({ length: q }, bgCard); if (m) { m.cards.push(...cards); m.stake += cost; m.real += real; m.k = k; } else { m = { id: id('BG'), k, n, at: T, one, stake: cost, real, cards, done: false }; g.bg.push(m); }
  });
  await bgLog(u, done); if (!again) { const cards = m.cards.length; await update('cfg', 'bgopen', d => { d.rounds ||= []; if (!d.rounds.includes(n)) d.rounds.push(n); }, { create: () => ({ rounds: [] }) }); await update('bgr', String(n), d => { d.bets ||= []; const x = d.bets.find(y => y.id === u); if (x) x.cards = cards; else d.bets.push({ id: u, nm, cards }); }, { create: () => ({ bets: [] }) }); }
  return { my: bgView(m, T), balance: balC(r.a) };
}
export const view3 = (g, game) => game === 'dt' ? { dt: DT } : game === 'tcp' ? { tc: g.tc && !g.tc.done ? tcView(g.tc) : null, pays: TCP } : game === 'scratch' ? { tickets: Object.fromEntries(Object.entries(SCR).map(([k, t]) => [k, t.map(x => x[0])])) } : {};

