// Texas Hold'em No-Limit, 2–6 players per table. One document per table (pkt/<id>); chips move between a
// player's Demo wallet (tg/<username>) and the table in ONE write of both documents (updateMany), so a
// buy-in or cash-out happens exactly once even with double taps, retries or two tabs.
// The table advances when someone calls the API (actions and the ~1 s refresh of every open client):
// expired turns, the next hand and cash-outs of players who left are applied then.
// Privacy: a player's view holds only their own hole cards; other hole cards appear only when shown at
// showdown or when their owner chooses "Show cards" after the hand.
import { afterAnswer, Fail, now, randHex, events, getDoc } from './_core.js';
import { call, Conflict, apart } from './_db.js';
import { decks, shuffle, best7, bestOmaha, cmpScore, buildPots, splitPot } from '../js/tables/core.js';
import { rint, tableSettings, tgOf } from './_tables.js';
import { take, poolIn, poolPay } from './_twallet.js';

export const SEATS = 6;
const SHOW_MS = 7000, FOLD_END_MS = 3500, AWAY_MS = 15000, LOG = 40, BACK_MS = 8000, IDLE_MS = 60000, VOTE_MS = 9000;
// r37.17 a player who left (the app said goodbye; after a reload there are 8 s to come back) or gave no sign for a minute
const off = (s, at) => (!!s.gone && at - s.gone > BACK_MS) || at - (s.seen || 0) > IDLE_MS;
const blankTable = c => ({ id: c.id, cfg: { ...c }, seats: Array(SEATS).fill(null), button: -1, handNo: 0, hand: null, rev: 1, log: [] });
const occupied = T => T.seats.map((s, i) => s ? i : -1).filter(i => i >= 0);
const nextFrom = (from, ok) => { for (let k = 1; k <= SEATS; k++) { const i = (from + k + SEATS) % SEATS; if (ok(i)) return i; } return -1; };
const say = (T, k, p = {}) => { T.log = [...T.log, { at: now(), k, ...p }].slice(-LOG); };

// r37.20 Omaha: four cards each, the hand is always two of them + three of the board; bets are limited to the pot (Pot Limit)
const handOf = (H, i, bd = H.board) => H.cfg.omaha ? bestOmaha(H.holes[i], bd) : best7([...H.holes[i], ...bd]);
// ---------- hand flow ----------
function canDeal(T, i) { const s = T.seats[i]; return !!s && !s.sitOut && !s.leaving && s.stack > 0; }
function startHand(T) {
  const players = occupied(T).filter(i => canDeal(T, i));
  if (players.length < 2) { T.hand = null; return false; }
  const btn = nextFrom(T.button, i => canDeal(T, i)); T.button = btn;
  const heads = players.length === 2;
  const sb = heads ? btn : nextFrom(btn, i => canDeal(T, i)), bb = nextFrom(sb, i => canDeal(T, i));
  const n = Array(SEATS).fill(0), f = Array(SEATS).fill(false);
  const H = { no: ++T.handNo, id: 'PK-' + randHex(4).toUpperCase(), cfg: { sb: T.cfg.sb, bb: T.cfg.bb, turnSec: T.cfg.turnSec, rake: 0, ...(T.cfg.omaha ? { omaha: true } : {}) },
    deck: shuffle(decks(1), rint), holes: {}, board: [], street: 'preflop', btn, sbSeat: sb, bbSeat: bb,
    dealt: f.map((_, i) => players.includes(i)), folded: [...f], allin: [...f], needs: [...f], canRaise: [...f],
    bets: [...n], contrib: [...n], start: n.map((_, i) => players.includes(i) ? T.seats[i].stack : 0), who: n.map((_, i) => T.seats[i]?.u || null),
    curBet: 0, lastRaise: T.cfg.bb, toAct: -1, turn: 0, deadline: 0, ended: false, shown: {}, result: null };
  T.hand = H;
  // two cards each (four in Omaha), one at a time, starting left of the button
  for (let r = 0; r < (H.cfg.omaha ? 4 : 2); r++) for (let k = 1; k <= SEATS; k++) { const i = (btn + k) % SEATS; if (H.dealt[i]) (H.holes[i] ||= []).push(H.deck.pop()); }
  post(T, sb, T.cfg.sb); post(T, bb, T.cfg.bb);
  H.curBet = Math.max(H.bets[sb], H.bets[bb]);
  for (const i of players) { H.needs[i] = !H.allin[i]; H.canRaise[i] = true; }
  say(T, 'hand', { no: H.no, id: H.id, btn, sb, bb });
  H.toAct = nextFrom(bb, i => H.dealt[i] && !H.folded[i] && !H.allin[i]);
  // nobody left to decide (everyone all-in from the blinds, or one player against all-ins who already match)
  if (H.toAct < 0 || !needsAction(H)) return roundDone(T), true;
  H.deadline = now() + T.cfg.turnSec * 1000; H.turn++;
  return true;
}
function post(T, i, amt) {
  const H = T.hand, s = T.seats[i], a = Math.min(amt, s.stack);
  s.stack -= a; H.bets[i] += a; H.contrib[i] += a; if (s.stack === 0) H.allin[i] = true;
}
const live = H => H.dealt.map((d, i) => d && !H.folded[i]);
const needsAction = H => H.dealt.some((d, i) => d && !H.folded[i] && !H.allin[i] && (H.needs[i] || H.bets[i] < H.curBet));

// what the player at seat i may do now, with amounts (cents). raise amounts are "raise to" totals for the street
export function options(T, i) {
  const H = T.hand; if (!H || H.ended || H.toAct !== i) return null;
  const s = T.seats[i], toCall = Math.min(H.curBet - H.bets[i], s.stack), all = H.bets[i] + s.stack;
  const o = { toCall, check: toCall === 0, stack: s.stack, bet: H.bets[i] };
  const others = H.dealt.some((d, j) => j !== i && d && !H.folded[j] && !H.allin[j]);   // someone left who could answer a raise
  if (s.stack > toCall && H.canRaise[i] && others) {
    // Pot Limit: the most you may raise by is the whole pot as it stands after your call
    const max = H.cfg.omaha ? Math.min(all, H.curBet + H.contrib.reduce((a, b) => a + b, 0) + toCall) : all;
    const minTo = H.curBet === 0 ? Math.min(H.cfg.bb, max) : Math.min(H.curBet + H.lastRaise, max);
    o.raise = { kind: H.curBet === 0 ? 'bet' : 'raise', min: minTo, max, ...(H.cfg.omaha ? { pl: true } : {}) };
  }
  return o;
}
export function act(T, i, a, amount, auto = false) {
  const H = T.hand, s = T.seats[i], o = options(T, i);
  if (!o) throw new Fail('It is not your turn.', 409, { code: 'not_turn' });
  if (a === 'fold') { H.folded[i] = true; say(T, 'fold', { s: i }); }
  else if (a === 'check') { if (!o.check) throw new Fail('You need to call or fold.', 400, { code: 'cant_check' }); say(T, 'check', { s: i }); }
  else if (a === 'call') {
    if (o.check) throw new Fail('Nothing to call.', 400); put(T, i, o.toCall); say(T, H.allin[i] ? 'allin' : 'call', { s: i, a: H.bets[i] });
  } else if (a === 'raise') {
    if (!o.raise) throw new Fail('Raising is not allowed now.', 400, { code: 'no_raise' });
    const to = Math.round(Number(amount));
    if (!(to >= o.raise.min && to <= o.raise.max)) throw new Fail(`Choose between ${o.raise.min / 100} and ${o.raise.max / 100}.`, 400, { code: 'raise_range' });
    const raiseBy = to - H.curBet, full = raiseBy >= H.lastRaise || H.curBet === 0 && to >= H.cfg.bb;
    put(T, i, to - H.bets[i]);
    if (full) { H.lastRaise = H.curBet === 0 ? to : raiseBy; for (const j of occupied(T)) if (j !== i) H.canRaise[j] = true; }
    // an all-in below a full raise does not reopen the betting for players who already acted
    H.curBet = Math.max(H.curBet, to);
    for (let j = 0; j < SEATS; j++) if (j !== i && H.dealt[j] && !H.folded[j] && !H.allin[j]) H.needs[j] = true;
    say(T, H.allin[i] ? 'allin' : o.raise.kind, { s: i, a: to });
  } else throw new Fail('Unknown action.', 400);
  if (!auto && H.street === 'preflop' && (a === 'call' || a === 'raise')) (H.vp ||= {})[i] = true;   // r37.24 played the hand by choice
  H.needs[i] = false; H.canRaise[i] = false;
  if (!auto && s) s.timeouts = 0;
  advance(T);
}
function put(T, i, a) { const H = T.hand, s = T.seats[i]; a = Math.min(a, s.stack); s.stack -= a; H.bets[i] += a; H.contrib[i] += a; if (s.stack === 0) H.allin[i] = true; }
function advance(T) {
  const H = T.hand;
  if (live(H).filter(Boolean).length === 1) return finish(T, false);
  const nx = nextFrom(H.toAct, i => H.dealt[i] && !H.folded[i] && !H.allin[i] && (H.needs[i] || H.bets[i] < H.curBet));
  if (nx >= 0 && needsAction(H)) { H.toAct = nx; H.deadline = now() + H.cfg.turnSec * 1000; H.turn++; return; }
  roundDone(T);
}
// end of a betting round: an uncalled part of the last bet goes back, then the next street or the showdown
function returnUncalled(T) {
  const H = T.hand, order = H.bets.map((b, i) => [b, i]).sort((a, b) => b[0] - a[0]);
  const [top, second] = [order[0], order[1]];
  if (top[0] > second[0] && !H.folded[top[1]]) {   // r37.17: a folded player's bet stays in the pot; it used to vanish when the big blind left the table
 const back = top[0] - second[0], s = T.seats[top[1]]; H.bets[top[1]] -= back; H.contrib[top[1]] -= back; if (s) s.stack += back; if (back && s) H.allin[top[1]] = false; say(T, 'return', { s: top[1], a: back }); }
}
function roundDone(T) {
  const H = T.hand;
  returnUncalled(T);
  if (live(H).filter(Boolean).length === 1) return finish(T, false);
  const canAct = H.dealt.filter((d, i) => d && !H.folded[i] && !H.allin[i]).length;
  if (H.street === 'river' || canAct <= 1) {
    if (H.board.length < 5 && canVote(T)) { H.vote = { yes: [], end: now() + VOTE_MS }; H.toAct = -1; H.deadline = 0; say(T, 'vote'); return; }
    return runOut(T, false);
  }
  H.street = { preflop: 'flop', flop: 'turn', turn: 'river' }[H.street];
  H.board.push(...H.deck.splice(-(H.street === 'flop' ? 3 : 1)));
  say(T, H.street, { board: [...H.board] });
  H.bets = Array(SEATS).fill(0); H.curBet = 0; H.lastRaise = H.cfg.bb;
  for (let i = 0; i < SEATS; i++) { const a = H.dealt[i] && !H.folded[i] && !H.allin[i]; H.needs[i] = a; H.canRaise[i] = a; }
  H.toAct = nextFrom(H.btn, i => H.dealt[i] && !H.folded[i] && !H.allin[i]);   // postflop: first player left of the button (heads-up: the big blind)
  H.deadline = now() + H.cfg.turnSec * 1000; H.turn++;
}
// r37.24 two runs: when nobody can bet any more, the players still in the hand may agree to deal the missing cards twice. Each pot is
// then played as two halves, one for each board. Everybody has to say yes; one no, a player who left or no answer = one run, as always.
const canVote = T => { const H = T.hand; return live(H).every((l, i) => { const s = T.seats[i]; return !l || !!s && s.u === H.who[i] && !s.leaving && s.r2 !== false && !off(s, now()); }); };
export function runOut(T, twice) {
  const H = T.hand, had = [...H.board]; H.vote = null; while (H.board.length < 5) H.board.push(H.deck.pop());   // run out the board when betting is over
  if (twice) { H.board2 = [...had]; H.kept = had.length; while (H.board2.length < 5) H.board2.push(H.deck.pop()); } return finish(T, true);
}
export async function vote(u, id, b) {
  const r = await mutate(id, T => {
    const H = T.hand, i = T.seats.findIndex(x => x?.u === u), s = T.seats[i]; if (!s || !H?.vote || H.id !== b.hand || !live(H)[i] || H.who[i] !== u) return; if (b.never) s.r2 = false;
    if (!b.yes) { say(T, 'one', { s: i }); runOut(T, false); return { changed: true }; } if (H.vote.yes.includes(i)) return; H.vote.yes.push(i); if (live(H).every((l, j) => !l || H.vote.yes.includes(j))) { say(T, 'two'); runOut(T, true); } return { changed: true };
  }); return view(r.T, u);
}
export async function setTwice(u, id, on) { const r = await mutate(id, T => { const s = T.seats.find(x => x?.u === u); if (!s || (s.r2 !== false) === on) return; s.r2 = on; return { changed: true }; }); return view(r.T, u); }
function finish(T, showdown) {
  const H = T.hand; returnUncalled(T); H.vote = null;
  const lv = live(H), pots = buildPots(H.contrib, lv), res = [];
  const won = Array(SEATS).fill(0);
  for (const p0 of pots) for (const [run, bd, p] of showdown && H.board2 && p0.eligible.length > 1 ? [[1, H.board, { ...p0, amount: Math.ceil(p0.amount / 2) }], [2, H.board2, { ...p0, amount: Math.floor(p0.amount / 2) }]] : [[0, H.board, p0]]) {
    if (!p.amount) continue;
    let winners = p.eligible, hand = null;
    if (showdown && p.eligible.length > 1) {
      const sc = p.eligible.map(i => ({ i, b: handOf(H, i, bd) }));
      let best = sc[0]; for (const x of sc) if (cmpScore(x.b.score, best.b.score) > 0) best = x;
      winners = sc.filter(x => cmpScore(x.b.score, best.b.score) === 0).map(x => x.i); hand = best.b.name;
    } else if (showdown) hand = handOf(H, p.eligible[0]).name;
    const split = splitPot(p.amount, winners, H.btn, SEATS);
    for (const w of split) { won[w.seat] += w.amount; if (T.seats[w.seat]) T.seats[w.seat].stack += w.amount; else T.orphan = (T.orphan || 0) + w.amount; }
    res.push({ amount: p.amount, eligible: p.eligible, winners: split, hand, ...(run ? { run } : {}) });
  }
  if (showdown) for (let i = 0; i < SEATS; i++) if (lv[i]) H.shown[i] = H.holes[i];          // hands at showdown are turned up
  H.result = { pots: res, showdown, won };
  H.ended = true; H.endAt = now(); H.toAct = -1; H.deadline = 0;
  for (const r of res) say(T, 'win', { pot: r.amount, winners: r.winners, hand: r.hand });
  // seats with no chips left stand up; seats that asked to leave are paid out after the hand (cashOut)
  for (let i = 0; i < SEATS; i++) { const s = T.seats[i]; if (s && s.stack === 0 && H.dealt[i]) { s.leaving = true; s.busted = true; } }
  const hands = {}; if (showdown) for (let i = 0; i < SEATS; i++) if (lv[i]) { const a = handOf(H, i), b = H.board2 ? handOf(H, i, H.board2) : a, x = cmpScore(b.score, a.score) > 0 ? b : a; hands[i] = { n: x.name, s: x.score, c: x.five.join(' ') }; }
  T.handLog = { id: H.id, no: H.no, contrib: [...H.contrib], won, who: [...H.who], vp: { ...(H.vp || {}) }, hands, two: !!H.board2 };   // written to events once (see mutate)
}

// ---------- time: called on every request ----------
let hold = false; export const holdDeals = v => { hold = !!v; };   // r37.26 no new hand while the casino is closing
export function tick(T, at = now()) {
  let changed = false;
  // r37.17 players who left: their turn is played at once (check when it is free, else fold), an all-in stays in the hand, and
  // the seat is cashed out as soon as it has no part in a running hand. Before this, seat and chips stayed at the table for ever.
  for (let g = 0; g < 24; g++) {
    const H = T.hand, i = H && !H.ended ? H.toAct : -1, s = i >= 0 ? T.seats[i] : null; if (!s || !(off(s, at) || s.leaving)) break;
    act(T, i, options(T, i).check ? 'check' : 'fold', 0, true); changed = true;
  }
  T.seats.forEach((s, i) => { const H = T.hand; if (s && !s.leaving && off(s, at) && !(H && !H.ended && H.dealt[i] && !H.folded[i])) { s.leaving = true; changed = true; } });
  if (T.hand?.vote && (at > T.hand.vote.end || !canVote(T))) { runOut(T, false); changed = true; }   // no answer, or somebody left
  const H = T.hand;
  if (H && !H.ended && H.toAct >= 0 && at > H.deadline) {
    const i = H.toAct, s = T.seats[i], o = options(T, i);
    act(T, i, o.check ? 'check' : 'fold', 0, true); say(T, 'timeout', { s: i });
    if (s) { s.timeouts = (s.timeouts || 0) + 1; if (s.timeouts >= 2) { s.sitOut = true; say(T, 'sitout', { s: i }); } }
    changed = true;
  }
  if (T.hand?.ended && at >= T.hand.endAt + (T.hand.result.showdown ? SHOW_MS : FOLD_END_MS)) { T.hand = null; changed = true; }
  if (!hold && !T.hand && at >= (T.waitUntil || 0) && occupied(T).filter(i => canDeal(T, i)).length >= 2) { startHand(T); changed = true; }
  return changed;
}

// ---------- views (per viewer; never another player's cards) ----------
export function view(T, u, at = now()) {
  const H = T.hand, me = T.seats.findIndex(s => s && s.u === u);
  const seats = T.seats.map((s, i) => s && { name: s.name, av: s.av, pic: s.pic, stack: s.stack, sitOut: !!s.sitOut, leaving: !!s.leaving, away: !!s.gone || at - (s.seen || 0) > AWAY_MS,
    inHand: !!H?.dealt[i] && H.who[i] === s.u, folded: !!H?.folded[i], allin: !!H?.allin[i], bet: H ? H.bets[i] : 0, cards: H?.dealt[i] ? (H.shown[i] || null) : null, me: i === me });
  const hv = H && { no: H.no, id: H.id, street: H.street, board: H.board, btn: H.btn, sb: H.sbSeat, bb: H.bbSeat, curBet: H.curBet, toAct: H.toAct,
    turn: H.turn, left: H.deadline ? Math.max(0, H.deadline - at) : 0, turnMs: H.cfg.turnSec * 1000, pot: H.contrib.reduce((a, b) => a + b, 0), ended: H.ended, board2: H.board2 || null, kept: H.kept || 0, vote: H.vote ? { left: Math.max(0, H.vote.end - at), ms: VOTE_MS, yes: H.vote.yes.length, of: live(H).filter(Boolean).length, ask: me >= 0 && live(H)[me] && H.who[me] === u && !H.vote.yes.includes(me), in: me >= 0 && live(H)[me] } : null,
    result: H.ended ? H.result : null,
    // pots already in the middle (earlier streets): public, from what each seat put in; this street's bets stay at the seats
    pots: H.ended ? H.result.pots.map(p => ({ amount: p.amount, eligible: p.eligible })) : buildPots(H.contrib.map((c, i) => c - H.bets[i]), live(H)).map(p => ({ amount: p.amount, eligible: p.eligible })), mine: me >= 0 && H.dealt[me] && H.who[me] === u ? H.holes[me] : null, canShow: H.ended && me >= 0 && H.dealt[me] && H.who[me] === u && !H.shown[me] };
  return { id: T.id, name: T.cfg.name, sb: T.cfg.sb, bb: T.cfg.bb, minBuy: T.cfg.minBuy, maxBuy: T.cfg.maxBuy, turnSec: T.cfg.turnSec, omaha: !!(H ? H.cfg.omaha : T.cfg.omaha), rake: 0, rev: T.rev,
    seats, me, hand: hv, options: me >= 0 ? options(T, me) : null, log: T.log.slice(-15) };
}

// ---------- one atomic step on a table (+ the wallets it pays or charges) ----------
// fn(T) may return { pay: [{ u, c, tid, why }], charge: [{ u, c, tid }] }; wallets apply each tid once.
async function mutate(id, fn, { create } = {}) {
  const s = await tableSettings();
  const cfg = s.poker.tables.find(t => t.id === id);
  for (let attempt = 0; attempt < 14; attempt++) {
    const d = await getDoc('pkt', id);
    let T = d ? d.data : create ? blankTable(cfg) : null;
    if (!T) throw new Fail('This table does not exist.', 404);
    T = structuredClone(T);
    if (!T.hand && cfg) T.cfg = { ...cfg };               // new settings apply between hands only
    const ticked = tick(T);
    const out = (await fn(T)) || {};
    // seats that are leaving and are no longer in a running hand are paid out now
    const pay = [...(out.pay || [])];
    for (let i = 0; i < SEATS; i++) { const st = T.seats[i]; if (st && st.leaving && (!T.hand || !T.hand.dealt[i] || T.hand.folded[i] || (T.hand.ended && !st.busted))) { pay.push({ u: st.u, c: st.stack, tid: st.tid + ':out', why: st.busted ? 'busted' : 'leave' }); say(T, 'left', { s: i, name: st.name }); T.seats[i] = null; } }
    const changed = ticked || out.changed || pay.length || (out.charge || []).length;
    if (!changed) return { T, out };
    T.rev = (T.rev || 0) + 1;
    const handLog = T.handLog; delete T.handLog;
    const users = [...new Set([...pay, ...(out.charge || [])].map(x => x.u))];
    const tgs = await Promise.all(users.map(x => getDoc('tg', x))), pls = await Promise.all(users.map(x => getDoc('player', x)));
    const docs = [d ? { col: 'pkt', id, data: T, if_version: d.version } : { col: 'pkt', id, data: T, create: true }];
    users.forEach((who, k) => {
      // r36.14: buy-ins come from the account balance and cash-outs go back to it (seats bought with the old play credits pay nothing)
      const g = tgOf(tgs[k]?.data), a = pls[k] ? structuredClone(pls[k].data) : null; g.px = g.px || []; g.acct = g.acct || [];
      let touched = false;
      for (const c of (out.charge || []).filter(x => x.u === who)) {
        if (g.px.includes(c.tid)) continue;
        if (!a) throw new Fail('Please sign in again.', 401, { code: 'auth' });
        poolIn(g, c.c, take(a, c.c, 'Not enough balance for this buy-in.')); touched = true;
        g.px = [...g.px, c.tid].slice(-300); g.acct = [...g.acct, c.tid].slice(-60); g.seats = { ...(g.seats || {}), [id]: c.tid };
      }
      for (const p of pay.filter(x => x.u === who)) {
        if (g.px.includes(p.tid)) continue;
        const base = String(p.tid).replace(/:out$/, '');
        if (a && g.acct.includes(base)) { poolPay(g, a, p.c); touched = true; }
        g.px = [...g.px, p.tid].slice(-300); const st = { ...(g.seats || {}) }; delete st[id]; g.seats = st;
      }
      docs.push(tgs[k] ? { col: 'tg', id: who, data: g, if_version: tgs[k].version } : { col: 'tg', id: who, data: g, create: true });
      if (touched) docs.push({ col: 'player', id: who, data: a, if_version: pls[k].version });
    });
    try { await call('put_many', { docs }); } catch (e) { if (e instanceof Conflict) { await apart(attempt); continue; } throw e; }
    if (d?.data.seats?.every(Boolean) && T.seats.some(x => !x)) await afterAnswer(import('./_seatwait.js').then(W => W.seatFree(id, T.cfg.name, true, T)).catch(e => console.error('seat', e.message)));   // r37.23
    // events once the write is in
    const ev = [];
    for (const c of out.charge || []) ev.push({ kind: 'pk_in', username: c.u, amount: c.c / 100, meta: { table: id, tid: c.tid, cents: c.c, wallet: 'account' } });
    for (const p of pay) ev.push({ kind: 'pk_out', username: p.u, amount: p.c / 100, meta: { table: id, tid: p.tid, cents: p.c, why: p.why, wallet: 'account' } });
    if (handLog) for (let i = 0; i < SEATS; i++) if (handLog.who[i]) ev.push({ kind: 'table', username: handLog.who[i], game: 'poker', stake: handLog.contrib[i] / 100, win: handLog.won[i] / 100, meta: { round: handLog.id, table: id, seat: i, vp: !!handLog.vp?.[i], sd: !!handLog.hands?.[i], ...(handLog.hands?.[i] ? { h: handLog.hands[i] } : {}), ...(handLog.two ? { two: true } : {}), ...(T.cfg.omaha ? { omaha: true } : {}), wallet: 'account', cents: { stake: handLog.contrib[i], back: handLog.won[i] } } });
    if (ev.length) await events(ev);
    return { T, out };
  }
  throw new Fail('The table is busy, please try again.', 503);
}

// ---------- API ----------
export async function lobby(u) {
  const s = await tableSettings();
  const rows = await Promise.all(s.poker.tables.filter(t => t.on).map(async c => {
    const d = await getDoc('pkt', c.id); const T = d?.data;
    return { id: c.id, name: c.name, sb: c.sb, bb: c.bb, minBuy: c.minBuy, maxBuy: c.maxBuy, turnSec: c.turnSec, omaha: !!c.omaha, seated: T ? T.seats.filter(x => x && !(off(x, now()) && !(T.hand && !T.hand.ended))).length : 0, seats: SEATS, mine: !!T?.seats.some(x => x?.u === u && !x.leaving) };
  }));
  return { on: s.poker.on, tables: rows, rake: 0 };
}
const leftAs = (T, u, sid) => !!sid && (T.left || []).some(x => x.u === u && x.s === sid), cleanSid = v => String(v || '').replace(/[^a-z0-9]/gi, '').slice(0, 20);
// tables where somebody left or a turn ran out while nobody watched: the hand goes on and the chips go back to their owners
export async function sweep() {
  let n = 0;
  for (const c of (await tableSettings()).poker.tables) for (let i = 0; i < 6; i++) {
    const T = (await getDoc('pkt', c.id))?.data, at = now(); if (!T || !T.seats.some(s => s && off(s, at)) && !T.seats.some(s => s?.leaving && T.hand && !T.hand.ended && at > T.hand.deadline)) break;
    const rev = T.rev; await mutate(c.id, () => {}).catch(e => console.error('poker', e.message)); n++; if ((await getDoc('pkt', c.id))?.data?.rev === rev) break;
  }
  return n;
}
export async function state(u, id, sid) {
  const r = await mutate(id, T => {
    const s = T.seats.find(x => x?.u === u);
    if (s && !s.leaving && !leftAs(T, u, cleanSid(sid)) && (s.gone || now() - (s.seen || 0) > 5000)) { s.seen = now(); s.gone = 0; return { changed: true }; }
  }, { create: true });
  return view(r.T, u);
}
export async function join(u, prof, id, b) {
  const s = await tableSettings(); if (!s.poker.on) throw new Fail('Poker is closed right now.', 403, { code: 'closed' });
  const cfg = s.poker.tables.find(t => t.id === id && t.on); if (!cfg) throw new Fail('This table is closed.', 404);
  const amt = Math.round(Number(b.amount)), seat = Number(b.seat), tid = 'PJ-' + String(b.k || randHex(6)).slice(0, 24);
  if (!(amt >= cfg.minBuy && amt <= cfg.maxBuy)) throw new Fail(`Buy-in between €${cfg.minBuy / 100} and €${cfg.maxBuy / 100}.`, 400, { code: 'buyin' });
  const r = await mutate(id, T => {
    if (T.seats.some(x => x?.u === u)) return;                         // already seated (double tap / second tab)
    if (!(seat >= 0 && seat < SEATS) || T.seats[seat]) throw new Fail('This seat is taken.', 409, { code: 'taken' });
    T.seats[seat] = { u, name: prof.name, av: prof.av, pic: prof.pic, stack: amt, tid, seen: now(), timeouts: 0, sitOut: false, leaving: false, ...(b.r2 === false ? { r2: false } : {}) };
    say(T, 'join', { s: seat, name: prof.name, a: amt });
    if (!T.hand) T.waitUntil = now() + 4000;        // a short wait so other players can sit down before the first hand
    return { charge: [{ u, c: amt, tid }] };
  }, { create: true });
  return view(r.T, u);
}
export async function action(u, id, b) {
  const r = await mutate(id, T => {
    const i = T.seats.findIndex(x => x?.u === u); if (i < 0) throw new Fail('You are not seated at this table.', 403);
    const H = T.hand;
    // the same decision sent twice (double tap, retry) is applied once: it must name the current hand and turn
    if (!H || H.ended || H.id !== b.hand || H.toAct !== i || Number(b.turn) !== H.turn) return;
    act(T, i, String(b.act), b.amount);
    return { changed: true };
  });
  return view(r.T, u);
}
export async function leave(u, id, b = {}) {
  const sid = cleanSid(b.sid), r = await mutate(id, T => {
    const i = T.seats.findIndex(x => x?.u === u); if (i < 0) return;
    const s = T.seats[i], H = T.hand; if (b.soft) { s.gone = now(); return { changed: true }; }
    if (sid) T.left = [...(T.left || []).filter(x => now() - x.at < 60000), { u, s: sid, at: now() }].slice(-30);
    // rule: leaving during a hand folds the hand (an all-in player stays in it); the chips left are paid
    // to the Demo wallet once the stack is final
    if (H && !H.ended && H.dealt[i] && !H.folded[i] && !H.allin[i]) {
      if (H.toAct === i) act(T, i, 'fold', 0, true); else { H.folded[i] = true; H.needs[i] = false; say(T, 'fold', { s: i }); if (live(H).filter(Boolean).length === 1) finish(T, false); else if (H.vote && live(H).every((l, j) => !l || H.vote.yes.includes(j))) runOut(T, true); }
    }
    s.leaving = true;
    return { changed: true };
  });
  return view(r.T, u);
}
export async function sitIn(u, id) {
  const r = await mutate(id, T => { const s = T.seats.find(x => x?.u === u); if (!s || !s.sitOut) return; s.sitOut = false; s.timeouts = 0; return { changed: true }; });
  return view(r.T, u);
}
export async function show(u, id) {
  const r = await mutate(id, T => {
    const i = T.seats.findIndex(x => x?.u === u), H = T.hand;
    if (i < 0 || !H || !H.ended || !H.dealt[i] || H.who[i] !== u || H.shown[i]) return;          // only after the hand is over
    H.shown[i] = H.holes[i]; say(T, 'show', { s: i, cards: H.holes[i] });
    return { changed: true };
  });
  return view(r.T, u);
}
// admin: tables with seats and stacks (no hole cards)
export async function adminTables() {
  const s = await tableSettings();
  return Promise.all(s.poker.tables.map(async c => { const d = await getDoc('pkt', c.id); const T = d?.data; return { ...c, seats: T ? T.seats.map(x => x && { u: x.u, stack: x.stack, sitOut: !!x.sitOut, ago: now() - (x.seen || 0), leaving: !!x.leaving }) : [], hand: T?.hand ? { no: T.hand.no, id: T.hand.id, street: T.hand.street, pot: T.hand.contrib.reduce((a, b) => a + b, 0), ended: T.hand.ended } : null }; }));
}
