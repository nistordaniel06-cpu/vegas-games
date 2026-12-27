// Table games API: POST /api/table { a, ...args } with the player's Bearer token (same login as /api/play).
// Blackjack and roulette rounds and poker seats are decided and stored here; see _tables.js and _poker.js.
import { cors, body, Fail, send, readSession, getDoc, settings, now, timeUp } from './_core.js';
import { throttle } from './_guard.js';
import * as TB from './_tables.js';
import * as PK from './_poker.js';
import * as MP from './_mp.js';
import * as TR from './_tour.js';
import * as I2 from './_instant2.js';
import * as I3 from './_instant3.js';
import * as I4 from './_instant4.js';
import * as I5 from './_instant5.js';
import * as IN from './_instant.js';
import * as CS from './_casino.js';

// r37.26 closing at a set time: from 90 seconds before it no new round can be started at the tables; the ones already started have
// five more minutes to finish, then the usual rules for players who are away apply.
const START = new Set(['rkBet', 'mfStart', 'plDrop', 'dtDeal', 'tcDeal', 'scBuy', 'bgBuy', 'dyBet', 'rbPlay', 'rdDeal', 'sdDeal', 'vpDeal', 'knPlay', 'hlStart', 'dcRoll', 'd3Roll', 'klBet', 'bjDeal', 'rlSpin', 'pkJoin', 'pkSitIn', 'mpPvCreate', 'mpRlBet', 'mpBjSit', 'mpBjBet', 'mpBjBehind']), GRACE = 5 * 6e4;
export const isStart = b => START.has(b.a) || (b.a === 'mpAct' && b.act2 === 'bet');
function closed(req, s) {
  const m = s.maintenance || {}, b = req._b || {}, p = m.plan, t = now(), soon = !!p && t >= p.at - 9e4; PK.holdDeals(soon || !!m.on);
  if (!m.on && !soon) return; if (isStart(b)) throw new Fail(m.on ? m.message || 'Maintenance in progress.' : 'We are closing for a short time. No new rounds now.', 503, { code: 'closing' });
  if (m.on && !(p && t < p.at + GRACE)) throw new Fail(m.message || 'Maintenance in progress.', 503);
}
async function who(req) {
  const ses = await readSession(req, 'player');
  if (!ses) throw new Fail('Please sign in to play table games.', 401, { code: 'auth' });
  const p = (await getDoc('player', ses.u))?.data;
  if (!p) throw new Fail('Please sign in again.', 401, { code: 'auth' });
  const s = await settings();
  closed(req, s);
  if (p.status === 'blocked' || p.status === 'closed') throw new Fail('Your account is blocked. Contact support.', 403);   // r36.68: closed accounts too, like the slots
  if (p.excludedUntil > now()) throw new Fail('Your account is self-excluded.', 403);
  if (p.breakUntil > now()) throw new Fail('You are on a break.', 403);
  if (timeUp(p)) throw new Fail('You reached your daily time limit. You can play again tomorrow.', 403, { code: 'timelimit' });
  return { u: ses.u, p, prof: { name: String(p.anon || p.display || ses.u).slice(0, 16), av: p.avatar || 0, pic: !!p.portrait } };
}
// leaving a table is always possible, also on a break, at the time limit or with a blocked account
async function sess(req) { const s = await readSession(req, 'player'); if (!s) throw new Fail('Please sign in to play table games.', 401, { code: 'auth' }); return s; }
let sweptAt = 0;
async function sweepTables() { if (now() - sweptAt < 8000) return; sweptAt = now(); await Promise.all([MP.settleClosed().catch(e => console.error('settle', e.message)), PK.sweep().catch(e => console.error('poker', e.message))]); }   // r37.17
const pub = s => ({ wallet: s.wallet, blackjack: s.blackjack, roulette: s.roulette, poker: { on: s.poker.on, rake: 0 } });

const A = {};
A.state = async (req, b) => {
  const { u, p } = await who(req);
  const [s, d] = await Promise.all([TB.tableSettings(), getDoc('tg', u)]);
  const g = TB.tgOf(d?.data);
  return { settings: pub(s), ...TB.walletView(g, p), bj: TB.bjView(g.bj), rl: TB.rlView(g.rl), hist: (g.hist || []).filter(h => !b.game || h.game === b.game).slice(0, 20) };
};
// r36.51 Instant games (Rocket Rush, Gem Mines, Gold Drop), see _instant.js
A.inState = async (req, b) => { const { u } = await who(req); return IN.instantState(u, TB.INSTANT_IDS.includes(b.game) ? b.game : ''); };
A.rkState = async req => { let u = null; try { u = (await who(req)).u; } catch {} return IN.rocketState(u); };   // watching needs no account
A.rkBet = async (req, b) => { const { u } = await who(req); return IN.rocketBet(u, b); };
A.rkCash = async req => { const { u } = await who(req); return IN.rocketCash(u); };
A.mfStart = async (req, b) => { const { u } = await who(req); return IN.mfStart(u, b); };
A.mfStep = async (req, b) => { const { u } = await who(req); return IN.mfStep(u, b); };
A.mfCash = async req => { const { u } = await who(req); return IN.mfCash(u); };
A.plDrop = async (req, b) => { const { u } = await who(req); return IN.plinkoDrop(u, b); };
for (const a of ['dtDeal', 'tcDeal', 'tcPlay', 'scBuy', 'bgBuy', 'bgState']) A[a] = async (req, b) => { const { u } = await who(req); return I3[a](u, b); };   // r37.14
for (const a of ['dyState', 'dyBet', 'rbPlay', 'rdDeal', 'rdPlay', 'sdDeal', 'sdPlay']) A[a] = async (req, b) => { const { u } = await who(req); return I4[a](u, b); };   // r37.21
for (const [a, f] of Object.entries({ vpDeal: 'vpDeal', vpDraw: 'vpDraw', knPlay: 'kenoPlay', hlStart: 'hlStart', hlPick: 'hlPick', hlSkip: 'hlSkip', hlCash: 'hlCash', dcRoll: 'diceRoll', d3Roll: 'dice3Roll' })) A[a] = async (req, b) => { const { u } = await who(req); return I2[f](u, b); };   // r37.13, see _instant2.js
for (const a of ['klState', 'klBet']) A[a] = async (req, b) => { const { u } = await who(req); return I5[a](u, b); };   // r37.24
A.refill = async req => { const { u } = await who(req); return TB.refill(u); };
A.bjDeal = async (req, b) => { const { u } = await who(req); return TB.bjDeal(u, b); };
A.bjAct = async (req, b) => { const { u } = await who(req); return TB.bjAct(u, b); };
A.rlSpin = async (req, b) => { const { u } = await who(req); return TB.rlSpin(u, b); };
A.pkLobby = async req => { const { u } = await who(req); await sweepTables(); return PK.lobby(u); };
const tid = b => String(b.table || '').replace(/[^a-z0-9]/gi, '').slice(0, 8);
const withWallet = async (u, v) => ({ table: v, ...(await TB.walletOf(u)) });
A.pkState = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.state(u, tid(b), b.sid)); };
A.pkJoin = async (req, b) => { const { u, prof } = await who(req); return withWallet(u, await PK.join(u, prof, tid(b), b)); };
A.pkAct = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.action(u, tid(b), b)); };
A.pkLeave = async (req, b) => { const { u } = await sess(req); return withWallet(u, await PK.leave(u, tid(b), b)); };
A.pkVote = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.vote(u, tid(b), b)); };   // r37.24 two runs at all-in
A.pkTwice = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.setTwice(u, tid(b), b.on !== false)); };
A.pkStats = async req => { const { u } = await who(req); return (await import('./_extras.js')).pokerStats(u); };
A.pkSitIn = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.sitIn(u, tid(b))); };
A.pkShow = async (req, b) => { const { u } = await who(req); return withWallet(u, await PK.show(u, tid(b))); };

// ---- live multiplayer tables (roulette + blackjack), see _mp.js ----
const mid = b => String(b.table || '').replace(/[^a-z0-9]/gi, '').slice(0, 8);
A.mpLobby = async req => { const { u } = await who(req); await sweepTables(); return MP.lobby(u); };
A.mpState = async (req, b) => { const { u, prof } = await who(req); return MP.state(u, prof, mid(b), b.sid); };
A.seatWait = async (req, b) => { const { u } = await who(req); return (await import('./_seatwait.js')).wait(u, mid(b), b); };   // r37.23
A.mpLeave = async (req, b) => { const { u } = await sess(req); return MP.leaveTable(u, mid(b), b); };
A.mpPoke = async (req, b) => { const { u } = await sess(req); return MP.pokeTable(u, mid(b)); };
A.mpPvCreate = async (req, b) => { const { u, prof } = await who(req); return MP.pvCreate(u, prof, b); };
A.mpPvJoin = async (req, b) => { await who(req); return MP.pvJoin(b.code); };
A.mpChat = async (req, b) => { const { u, prof } = await who(req); return MP.chat(u, prof, mid(b), b); };
A.mpReact = async (req, b) => { const { u, prof } = await who(req); return MP.react(u, prof, mid(b), String(b.e || '')); };
A.mpRlBet = async (req, b) => { const { u, prof } = await who(req); return MP.rlBetPack(u, prof, mid(b), b); };
A.mpBjSit = async (req, b) => { const { u, prof } = await who(req); return MP.bjSitPack(u, prof, mid(b), b); };
A.mpBjBet = async (req, b) => { const { u } = await who(req); return MP.bjBetPack(u, mid(b), b); };
A.mpBjIns = async (req, b) => { const { u } = await who(req); return MP.bjInsPack(u, mid(b), b); };
A.mpBjAct = async (req, b) => { const { u } = await who(req); return MP.bjActPack(u, mid(b), b); };
A.mpBjLeave = async (req, b) => { const { u } = await sess(req); return MP.bjLeavePack(u, mid(b)); };
A.mpBjBehind = async (req, b) => { const { u, prof } = await who(req); return MP.bjBehindPack(u, prof, mid(b), b); };
// r36: baccarat, Casino Hold'em, wheel show, unlimited blackjack — b.act = bet | decide | pick | act
A.mpAct = async (req, b) => { const { u, prof } = await who(req); return MP.mpAct(u, prof, mid(b), String(b.act2 || ''), b); };

A.tour = async req => { const { u } = await who(req); return TR.state(u); };
A.tourClaim = async req => { const { u } = await who(req); const r = await TR.claim(u); return { ...r, ...(await TB.walletOf(u)) }; };

// r36.50: what the Home page shows about the live tables — real seats and recent results, no sign-in needed
let liveCache = { at: 0, v: null };
A.unfinished = async req => { const { u } = await who(req); return { rows: await CS.unfinished(u) }; };   // r37.15: open rounds in hidden games
A.liveHome = async () => {
  if (liveCache.v && now() - liveCache.at < 15000) return liveCache.v;
  await sweepTables();
  const [m, p] = await Promise.all([MP.lobby(null).catch(() => ({ tables: [] })), PK.lobby(null).catch(() => ({ on: false, tables: [] }))]);
  const tables = (m.tables || []).filter(t => t.on !== false).map(t => ({ id: t.id, game: t.game, route: t.route, name: t.name, min: t.min, max: t.max, seats: t.seats, players: t.players, last: (t.last || []).slice(0, 6) }));
  const poker = p.on ? (p.tables || []).map(t => ({ id: t.id, name: t.name, sb: t.sb, bb: t.bb, seated: t.seated, seats: t.seats })) : [];
  liveCache = { at: now(), v: { tables, poker } }; return liveCache.v;
};
export default async function handler(req, res) {
  cors(req, res, '*');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  try {
    const b = req.method === 'GET' ? Object.fromEntries(new URL(req.url, 'http://x').searchParams) : await body(req);
    const fn = Object.hasOwn(A, b.a) ? A[b.a] : null;
    throttle(req, 'table', 25, 80);
    req._b = b;
    if (!fn) throw new Fail('Unknown action.', 404);
    send(res, 200, await fn(req, b));
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    send(res, e.status || 500, { error: e instanceof Fail ? e.message : 'Something went wrong. Please try again.', code: e instanceof Fail ? e.code : undefined });
  }
}
