// r36: the new live tables, run by the same atomic engine as roulette and blackjack (see mutate() in _mp.js):
// Baccarat, Casino Hold'em, the wheel show and Unlimited Blackjack. Each game is a set of pure steps on the table
// document: blank(cfg) → tick(T, at, o) → view(T, u, at) → actions. The server decides every card and every spin
// (crypto RNG); amounts are integer cents; every wallet movement carries a unique id that is applied once.
import { pubLog, Fail, rand } from './_core.js';
import { rint } from './_tables.js';
import { decks, shuffle, bjValue, tenValue, isNatural } from '../js/tables/core.js';
import { BAC, bacPlay, bacBack, BAC_KEYS, LB, drawLightning, lbCost, lbBack, chSettle, WH_WHEEL, WH_KEYS, WH_CHEST, drawBonusMult, drawTop, whBack, pairSide, p3Side, bjuHand, bjuTotal } from '../js/tables/core2.js';

// r37.17: who is at a table. An open table asks for news every second; without news for 20 s, or after leaving, the player is gone
export const AWAY_MS = 20000, here = (p, at) => !!p && !p.gone && at - p.seen <= AWAY_MS;
const hid = () => Math.random().toString(36).slice(2, 6).toUpperCase() + rint(1e4).toString(36).toUpperCase();
const pushH = (T, row, n = 100) => { T.hist = [row, ...(T.hist || [])].slice(0, n); };
function shoeDraw(T, nDecks, at = 0.75) {
  if (!T.shoe || T.shoe.cards.length < nDecks * 52 * (1 - at)) T.shoe = { cards: shuffle(decks(nDecks), rint) };
  return () => T.shoe.cards.pop();
}
const seen = (T, u, prof, at) => { T.players[u] = { ...(T.players[u] || {}), name: prof.name, av: prof.av, pic: prof.pic, seen: at, gone: 0 }; };
const playersOf = (T, u, at, stakeOf) => Object.entries(T.players || {}).filter(([x, p]) => here(p, at) || (!p.gone && stakeOf(x))).slice(0, 40)
  .map(([x, p]) => ({ name: p.name, av: p.av, bet: stakeOf(x), me: x === u }));
const sum = o => Object.values(o || {}).reduce((t, c) => t + (Number(c) || 0), 0);
// bets of one player: { key: cents } → validated copy; total in [min, max]; the difference is charged or paid back
// costOf(bets) = what the bets cost (r36.57: Lightning Baccarat adds its fee); limits apply to the bets themselves
function placeBets(T, at, u, prof, b, keys, check, costOf = sum) {
  const R = T.round;
  if (R.phase !== 'bet' || at >= R.end - 400) throw new Fail('Bets are closed for this round.', 409, { code: 'closed_bets' });
  const nb = {};
  for (const k of keys) { const c = Math.round(Number(b?.bets?.[k] || 0)); if (!Number.isFinite(c) || c < 0 || c % 100) throw new Fail('Stakes are whole euros.', 400, { code: 'bad_stake' }); if (c) nb[k] = c; }
  const total = sum(nb), old = costOf(R.bets[u] || {}), cost = costOf(nb);
  if (total && total < T.cfg.min) throw new Fail(`Minimum bet €${T.cfg.min / 100}.`, 400, { code: 'limits' });
  if (total > T.cfg.max) throw new Fail(`Maximum bet €${T.cfg.max / 100} per round.`, 400, { code: 'limits' });
  check?.(nb);
  seen(T, u, prof, at);
  if (cost === old && JSON.stringify(nb) === JSON.stringify(R.bets[u] || {})) return { changed: true };
  if (total) { R.bets[u] = nb; if (!old && Object.keys(R.bets).length === 1) R.end = Math.max(R.end, at + 8000); } else delete R.bets[u];
  const rid = String(b.rid || hid()).replace(/[^a-z0-9-]/gi, '').slice(0, 24), d = cost - old, out = { changed: true };
  if (d > 0) out.charge = [{ u, c: d, tid: 'XB-' + rid }]; else if (d < 0) out.pay = [{ u, c: -d, tid: 'XR-' + rid, why: 'unbet' }];
  return out;
}
const settleRow = (o, T, R, u, game, staked, back, detail) => {
  if (back > 0) o.pay.push({ u, c: back, tid: `XP-${R.id}-${u}`, why: game });
  o.hist.push({ u, row: { game, id: R.id, at: R.endAt || Date.now(), stake: staked, back, net: back - staked, detail: { ...detail, live: T.id } } });
  o.ev.push({ kind: 'table', username: u, game, stake: staked / 100, win: back / 100, meta: { round: R.id, table: T.id, wallet: 'account', live: true } });
};
const newRound = (T, at, pre, extra = {}) => ({ no: (T.lastNo = (T.lastNo || 0) + 1), id: pre + '-' + hid(), phase: 'bet', end: at + T.cfg.betSec * 1000, bets: {}, results: {}, ...extra });
const idleWait = (T, R, at, o) => { if (!Object.keys(R.bets).length) { R.end = at + T.cfg.betSec * 1000; o.changed = true; return true; } return false; };
const leftOf = (R, at) => Math.max(0, R.end - at);

// ================= Baccarat =================
const BAC_DEAL_MS = 6000, BAC_RES_MS = 6000;
const baccarat = {
  blank: cfg => ({ id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, hist: [], players: {}, log: [], shoe: null }),
  tick(T, at, o) {
    if (!T.round) { T.round = newRound(T, at, 'BA'); o.changed = true; }
    for (let g = 0; g < 4; g++) {
      const R = T.round;
      if (R.phase === 'bet' && at >= R.end) {
        if (idleWait(T, R, at, o)) break;
        const draw = shoeDraw(T, BAC.decks, BAC.reshuffleAt); R.g = bacPlay(draw);
        if (T.cfg.lightning) R.lt = drawLightning(rand);   // r36.57: the Lightning Cards of this round
        R.phase = 'deal'; R.end = at + BAC_DEAL_MS; o.changed = true; break;
      } else if (R.phase === 'deal' && at >= R.end) {
        R.endAt = at;
        for (const [u, bets] of Object.entries(R.bets)) {
          let back = 0; const lines = {};
          for (const [k, c] of Object.entries(bets)) { const r = R.lt ? lbBack(k, c, R.g, R.lt) : bacBack(k, c, R.g, !!T.cfg.nc); lines[k] = r; back += r; }
          const staked = R.lt ? lbCost(sum(bets)) : sum(bets);   // Lightning: the fee is part of what the round cost
          R.results[u] = { staked, back, lines };
          settleRow(o, T, R, u, 'baccarat', staked, back, { win: R.g.win, pt: R.g.pt, bt: R.g.bt, ...(R.lt ? { lt: R.lt } : {}) });
        }
        pushH(T, { w: R.g.win[0], pt: R.g.pt, bt: R.g.bt, pp: R.g.ppair, bp: R.g.bpair, ...(R.lt ? { lx: Math.max(1, ...[...R.g.P, ...R.g.B].map(c => R.lt.find(x => x.c === c)?.m || 1)) } : {}) });
        R.phase = 'result'; R.end = at + BAC_RES_MS; o.changed = true; break;
      } else if (R.phase === 'result' && at >= R.end) { T.round = newRound(T, at, 'BA'); o.changed = true; }
      else break;
    }
  },
  view(T, u, at) {
    const R = T.round, pub = R.phase !== 'bet';
    return { game: 'baccarat', id: T.id, name: T.cfg.name, nc: !!T.cfg.nc, lightning: !!T.cfg.lightning, fee: T.cfg.lightning ? LB.fee : 0, lt: pub && R.lt ? R.lt : null, on: T.cfg.on !== false, min: T.cfg.min, max: T.cfg.max, round: R.no, roundId: R.id, phase: R.phase,
      left: leftOf(R, at), phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : R.phase === 'deal' ? BAC_DEAL_MS : BAC_RES_MS, dealElapsed: R.phase === 'deal' ? BAC_DEAL_MS - leftOf(R, at) : 0,
      g: pub ? R.g : null, mine: R.bets[u] || {}, result: R.phase === 'result' ? R.results[u] || null : null,
      hist: T.hist || [], players: playersOf(T, u, at, x => sum(R.bets[x])), log: pubLog((T.log || []).slice(-8)) };
  },
  lobby: (T, at) => ({ last: (T.hist || []).slice(0, 12).map(h => h.w) }),
  acts: { bet: (T, at, u, prof, b) => T.cfg.lightning ? placeBets(T, at, u, prof, b, LB.keys, nb => { if ((nb.tie || 0) > Math.max(nb.player || 0, nb.banker || 0, T.cfg.min) * 5) throw new Fail('The Tie bet is limited to 5× your main bet.', 400, { code: 'limits' }); }, x => lbCost(sum(x)))
    : placeBets(T, at, u, prof, b, BAC_KEYS, nb => { if ((nb.tie || 0) + (nb.ppair || 0) + (nb.bpair || 0) > Math.max(nb.player || 0, nb.banker || 0, T.cfg.min) * 5) throw new Fail('Side bets are limited to 5× your main bet.', 400, { code: 'limits' }); }) }
};

// ================= Casino Hold'em =================
const CH_DEC_MS = 14000, CH_RES_MS = 8000;
const holdem = {
  blank: cfg => ({ id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, hist: [], players: {}, log: [] }),
  tick(T, at, o) {
    if (!T.round) { T.round = newRound(T, at, 'CH', { dec: {} }); o.changed = true; }
    for (let g = 0; g < 4; g++) {
      const R = T.round;
      if (R.phase === 'bet' && at >= R.end) {
        if (idleWait(T, R, at, o)) break;
        const d = shuffle(decks(1), rint); R.pc = [d.pop(), d.pop()]; R.dc = [d.pop(), d.pop()]; R.board = [d.pop(), d.pop(), d.pop(), d.pop(), d.pop()];
        R.phase = 'decide'; R.end = at + CH_DEC_MS; o.changed = true; break;
      } else if (R.phase === 'decide' && (at >= R.end || Object.keys(R.bets).every(x => R.dec[x]))) {
        R.endAt = at;
        for (const [u, bets] of Object.entries(R.bets)) {
          const called = R.dec[u] === 'call' ? bets.ante * 2 : 0;
          if (!R.dec[u]) R.dec[u] = 'fold';
          const r = chSettle(R.pc, R.dc, R.board, bets.ante, called, bets.aa || 0), back = r.ante + r.call + r.aa, staked = bets.ante + (bets.aa || 0) + called;
          R.results[u] = { ...r, staked, back };
          settleRow(o, T, R, u, 'holdem', staked, back, { pc: R.pc, dc: R.dc, board: R.board, dec: R.dec[u], win: r.win });
        }
        const any = Object.values(R.results)[0];
        pushH(T, { w: any ? (any.qual ? any.win === 'fold' ? 'f' : any.win[0] : 'q') : '-', p: any?.player, d: any?.dealer }, 30);
        R.phase = 'result'; R.end = at + CH_RES_MS; o.changed = true; break;
      } else if (R.phase === 'result' && at >= R.end) { T.round = newRound(T, at, 'CH', { dec: {} }); o.changed = true; }
      else break;
    }
  },
  view(T, u, at) {
    const R = T.round, res = R.phase === 'result';
    return { game: 'holdem', id: T.id, name: T.cfg.name, on: T.cfg.on !== false, min: T.cfg.min, max: T.cfg.max, round: R.no, roundId: R.id, phase: R.phase,
      left: leftOf(R, at), phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : R.phase === 'decide' ? CH_DEC_MS : CH_RES_MS,
      pc: R.pc || null, dc: R.dc ? (res ? R.dc : [null, null]) : null, board: R.board ? (res ? R.board : R.board.slice(0, 3)) : null,
      mine: R.bets[u] || {}, dec: R.dec?.[u] || null, result: res ? R.results[u] || null : null, decided: Object.keys(R.dec || {}).length,
      hist: (T.hist || []).slice(0, 20), players: playersOf(T, u, at, x => sum(R.bets[x])), log: pubLog((T.log || []).slice(-8)) };
  },
  lobby: T => ({ last: (T.hist || []).slice(0, 12).map(h => h.w) }),
  acts: {
    bet: (T, at, u, prof, b) => placeBets(T, at, u, prof, b, ['ante', 'aa'], nb => { if (nb.aa && !nb.ante) throw new Fail('Place an Ante first.', 400, { code: 'limits' }); if ((nb.aa || 0) > (nb.ante || 0)) throw new Fail('The AA Bonus can be at most your Ante.', 400, { code: 'limits' }); }),
    decide(T, at, u, prof, b) {
      const R = T.round; if (R.phase !== 'decide' || !R.bets[u] || R.dec[u] || R.id !== b.round) return;
      const d = b.d === 'call' ? 'call' : 'fold'; R.dec[u] = d; seen(T, u, prof, at);
      const out = { changed: true };
      if (d === 'call') out.charge = [{ u, c: R.bets[u].ante * 2, tid: `XC-${R.id}-${u}` }];
      return out;
    }
  }
};

// ================= Wheel show =================
const WH_SPIN_MS = 8000, WH_BONUS_MS = 11000, WH_RES_MS = 6000;
const wheel = {
  blank: cfg => ({ id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, hist: [], players: {}, log: [] }),
  tick(T, at, o) {
    if (!T.round) { T.round = newRound(T, at, 'WH'); o.changed = true; }
    for (let g = 0; g < 5; g++) {
      const R = T.round;
      if (R.phase === 'bet' && at >= R.end) {
        if (idleWait(T, R, at, o)) break;
        R.pos = rint(WH_WHEEL.length); R.seg = WH_WHEEL[R.pos]; R.top = drawTop(rand);   // r36.57 Lucky Slot
        if (R.seg === 'chest') R.bonus = { kind: 'chest', vals: Array.from({ length: 6 }, () => drawBonusMult(rand, WH_CHEST)), picks: {} };
        if (R.seg === 'race') { const order = shuffle([0, 1, 2, 3, 4], rint); R.bonus = { kind: 'race', place: Array.from({ length: 5 }, () => drawBonusMult(rand, WH_CHEST)), order, picks: {} }; }
        R.phase = 'spin'; R.end = at + WH_SPIN_MS; o.changed = true; break;
      } else if (R.phase === 'spin' && at >= R.end) {
        if (R.bonus && Object.values(R.bets).some(b => b[R.seg])) { R.phase = 'bonus'; R.end = at + WH_BONUS_MS; o.changed = true; break; }
        wheel.settle(T, R, at, o); break;
      } else if (R.phase === 'bonus' && at >= R.end) { wheel.settle(T, R, at, o); break; }
      else if (R.phase === 'result' && at >= R.end) { T.round = newRound(T, at, 'WH'); o.changed = true; }
      else break;
    }
  },
  // the multiplier a player's bonus bet returns: chest = the chest they picked; race = the place their lane finished
  multOf(R, u) {
    const B = R.bonus; if (!B) return 0;
    return B.kind === 'chest' ? B.vals[B.picks[u]] : B.place[B.order.indexOf(B.picks[u])];   // whBack applies the Lucky Slot on top
  },
  settle(T, R, at, o) {
    R.endAt = at;
    if (R.bonus) for (const [u, b] of Object.entries(R.bets)) if (b[R.seg] && R.bonus.picks[u] == null) R.bonus.picks[u] = rint(R.bonus.kind === 'chest' ? 6 : 5);   // no pick in time: a random one
    for (const [u, bets] of Object.entries(R.bets)) {
      const m = wheel.multOf(R, u); let back = 0; const lines = {};
      for (const [k, c] of Object.entries(bets)) { const r = whBack(k, c, R.seg, m, R.top); lines[k] = r; back += r; }
      const tx = R.top?.k && R.top.k === R.seg ? R.top.m : null;
      R.results[u] = { staked: sum(bets), back, lines, mult: R.bonus && bets[R.seg] ? m : null, top: tx };
      settleRow(o, T, R, u, 'wheel', sum(bets), back, { seg: R.seg, mult: R.results[u].mult, top: tx });
    }
    pushH(T, R.top?.k && R.top.k === R.seg ? { s: R.seg, x: R.top.m } : { s: R.seg });
    R.phase = 'result'; R.end = at + WH_RES_MS; o.changed = true;
  },
  view(T, u, at) {
    const R = T.round, pub = R.phase !== 'bet', B = R.bonus, showB = R.phase === 'bonus' || R.phase === 'result';
    const bonus = B && showB ? (B.kind === 'chest'
      ? { kind: 'chest', pick: B.picks[u] ?? null, vals: R.phase === 'result' ? B.vals : null, n: Object.keys(B.picks).length }
      : { kind: 'race', pick: B.picks[u] ?? null, place: B.place, order: R.phase === 'result' ? B.order : null, n: Object.keys(B.picks).length }) : null;
    return { game: 'wheel', id: T.id, name: T.cfg.name, on: T.cfg.on !== false, min: T.cfg.min, max: T.cfg.max, round: R.no, roundId: R.id, phase: R.phase,
      left: leftOf(R, at), phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : R.phase === 'spin' ? WH_SPIN_MS : R.phase === 'bonus' ? WH_BONUS_MS : WH_RES_MS,
      spinElapsed: R.phase === 'spin' ? WH_SPIN_MS - leftOf(R, at) : 0, pos: pub ? R.pos : null, seg: pub ? R.seg : null, top: pub ? R.top || null : null, bonus, inBonus: !!(B && R.bets[u]?.[R.seg]),
      mine: R.bets[u] || {}, result: R.phase === 'result' ? R.results[u] || null : null,
      hist: (T.hist || []).slice(0, 30), players: playersOf(T, u, at, x => sum(R.bets[x])), log: pubLog((T.log || []).slice(-8)) };
  },
  lobby: T => ({ last: (T.hist || []).slice(0, 12).map(h => h.s) }),
  acts: {
    bet: (T, at, u, prof, b) => placeBets(T, at, u, prof, b, WH_KEYS),
    pick(T, at, u, prof, b) {
      const R = T.round, B = R.bonus; if (R.phase !== 'bonus' || !B || !R.bets[u]?.[R.seg] || R.id !== b.round || B.picks[u] != null) return;
      const i = Math.round(Number(b.i)); if (!(i >= 0 && i < (B.kind === 'chest' ? 6 : 5))) throw new Fail('Pick one of the options.', 400);
      B.picks[u] = i; seen(T, u, prof, at); return { changed: true };
    }
  }
};

// ================= Unlimited Blackjack (common draw) =================
const BJU_RES_MS = 8000;
const bju = {
  blank: cfg => ({ id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, hist: [], players: {}, log: [], shoe: null }),
  tick(T, at, o) {
    if (!T.round) { T.round = newRound(T, at, 'BU', { hands: {} }); o.changed = true; }
    for (let g = 0; g < 6; g++) {
      const R = T.round;
      if (R.phase === 'bet' && at >= R.end) {
        if (idleWait(T, R, at, o)) break;
        const draw = shoeDraw(T, 8, 0.7);
        R.row = [draw(), draw()]; R.dealer = [draw(), draw()]; R.step = 0;
        for (const u of Object.keys(R.bets)) R.hands[u] = { hits: 0, done: false, doubled: false };
        const nat = isNatural(R.row, false), up = R.dealer[0], dNat = (up[0] === 'A' || tenValue(up)) && isNatural(R.dealer, false);
        for (const [u, b] of Object.entries(R.bets)) {                       // side bets are settled on the first cards
          const pr = b.pair ? pairSide(R.row[0], R.row[1]) : null, p3 = b.p3 ? p3Side([R.row[0], R.row[1], up]) : null;
          R.hands[u].side = { pair: b.pair ? (pr ? b.pair * (pr.pays + 1) : 0) : null, p3: b.p3 ? (p3 ? b.p3 * (p3.pays + 1) : 0) : null, pk: pr?.kind, p3k: p3?.kind };
          const sb = (R.hands[u].side.pair || 0) + (R.hands[u].side.p3 || 0); if (sb) o.pay.push({ u, c: sb, tid: `XS-${R.id}-${u}`, why: 'side' });
          if (nat || dNat) R.hands[u].done = true;
        }
        R.dpeek = dNat; R.phase = 'play'; R.end = at + T.cfg.turnSec * 1000; o.changed = true;
        bju.advance(T, at, o); break;
      } else if (R.phase === 'play' && at >= R.end) {
        for (const h of Object.values(R.hands)) if (!h.done && h.hits <= R.step) h.done = true;   // time-out: stand
        bju.advance(T, at, o); o.changed = true; break;
      } else if (R.phase === 'result' && at >= R.end) { T.round = newRound(T, at, 'BU', { hands: {} }); o.changed = true; }
      else break;
    }
  },
  // the step ends when every open hand has answered it; the shared row grows one card per step
  advance(T, at, o) {
    const R = T.round, hs = Object.values(R.hands), draw = shoeDraw(T, 8, 0.5);
    const need = 2 + Math.max(0, ...hs.map(h => h.hits)); while (R.row.length < need) R.row.push(draw());
    for (const h of hs) if (!h.done && bjuTotal(R.row, h.hits) >= 21) h.done = true;
    const open = hs.filter(h => !h.done);
    if (!open.length) return bju.settle(T, at, o);
    if (open.every(h => h.hits > R.step)) { R.step++; R.end = at + T.cfg.turnSec * 1000; o.changed = true; }
  },
  settle(T, at, o) {
    const R = T.round; R.endAt = at;
    const live = Object.values(R.hands).some(h => { const t = bjuTotal(R.row, h.hits); return t <= 21 && !(h.hits === 0 && isNatural(R.row, false)); });
    if (live && !R.dpeek) { const draw = shoeDraw(T, 8, 0.5); while (bjValue(R.dealer).total < 17) R.dealer.push(draw()); }
    const d = bjValue(R.dealer).total, dNat = isNatural(R.dealer, false);
    for (const [u, h] of Object.entries(R.hands)) {
      const b = R.bets[u], bet = b.main * (h.doubled ? 2 : 1), t = bjuTotal(R.row, h.hits), nat = h.hits === 0 && isNatural(R.row, false);
      let res, ret;
      if (t > 21) { res = 'bust'; ret = 0; } else if (nat && !dNat) { res = 'blackjack'; ret = bet * 5 / 2; } else if (dNat && !nat) { res = 'lose'; ret = 0; }
      else if (nat && dNat) { res = 'push'; ret = bet; } else if (d > 21 || t > d) { res = 'win'; ret = bet * 2; } else if (t === d) { res = 'push'; ret = bet; } else { res = 'lose'; ret = 0; }
      h.res = res; h.back = ret;
      const sideBack = (h.side?.pair || 0) + (h.side?.p3 || 0), staked = bet + (b.pair || 0) + (b.p3 || 0);
      if (ret > 0) o.pay.push({ u, c: ret, tid: `XP-${R.id}-${u}`, why: 'blackjack' });
      o.hist.push({ u, row: { game: 'blackjack', id: R.id, at, stake: staked, back: ret + sideBack, net: ret + sideBack - staked, detail: { dealer: R.dealer, hands: [{ cards: bjuHand(R.row, h.hits), bet, result: res }], live: T.id } } });
      o.ev.push({ kind: 'table', username: u, game: 'blackjack', stake: staked / 100, win: (ret + sideBack) / 100, meta: { round: R.id, table: T.id, wallet: 'account', live: true } });
    }
    pushH(T, { d: d > 21 ? 'B' : String(d) }, 30);
    R.phase = 'result'; R.end = at + BJU_RES_MS; o.changed = true;
  },
  view(T, u, at) {
    const R = T.round, h = R.hands?.[u], play = R.phase === 'play';
    const hands = Object.values(R.hands || {}), maxHits = Math.max(0, ...hands.map(x => x.hits));
    return { game: 'bju', id: T.id, name: T.cfg.name, on: T.cfg.on !== false, min: T.cfg.min, max: T.cfg.max, round: R.no, roundId: R.id, phase: R.phase, step: R.step || 0,
      left: leftOf(R, at), phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : play ? T.cfg.turnSec * 1000 : BJU_RES_MS,
      dealer: R.dealer ? (play ? [R.dealer[0], null] : R.dealer) : [], dealerTotal: R.dealer ? bjValue(play ? [R.dealer[0]] : R.dealer).total : 0,
      row: R.row ? R.row.slice(0, 2 + Math.max(h ? h.hits : 0, play ? 0 : maxHits)) : [],
      me: h ? { cards: bjuHand(R.row, h.hits), total: bjuTotal(R.row, h.hits), soft: bjValue(bjuHand(R.row, h.hits)).soft, done: h.done, doubled: h.doubled, res: h.res || null, back: h.back ?? null, side: h.side || null,
        options: play && !h.done && h.hits === R.step ? ['hit', 'stand', ...(h.hits === 0 ? ['double'] : [])] : null } : null,
      mine: R.bets[u] || {}, waiting: hands.filter(x => !x.done && x.hits <= (R.step || 0)).length, inPlay: hands.length,
      hist: (T.hist || []).slice(0, 20), players: playersOf(T, u, at, x => sum(R.bets[x])), log: pubLog((T.log || []).slice(-8)) };
  },
  lobby: T => ({ last: (T.hist || []).slice(0, 12).map(h => h.d) }),
  acts: {
    bet: (T, at, u, prof, b) => placeBets(T, at, u, prof, b, ['main', 'pair', 'p3'], nb => { if ((nb.pair || nb.p3) && !nb.main) throw new Fail('Place a main bet first.', 400, { code: 'limits' }); if ((nb.pair || 0) > (nb.main || 0) || (nb.p3 || 0) > (nb.main || 0)) throw new Fail('A side bet can be at most your main bet.', 400, { code: 'limits' }); }),
    act(T, at, u, prof, b) {
      const R = T.round, h = R.hands?.[u];
      if (R.phase !== 'play' || !h || h.done || R.id !== b.round || Number(b.step) !== R.step || h.hits !== R.step) return;
      const a = String(b.act), out = { changed: true };
      if (a === 'hit') h.hits++;
      else if (a === 'stand') h.done = true;
      else if (a === 'double' && h.hits === 0) { out.charge = [{ u, c: R.bets[u].main, tid: `XD-${R.id}-${u}` }]; h.doubled = true; h.hits = 1; h.done = true; }
      else throw new Fail('That is not possible now.', 400, { code: 'bad_action' });
      seen(T, u, prof, at);
      const o = { pay: [], hist: [], ev: [], changed: false }; bju.advance(T, at, o);
      out.pay = o.pay; out.hist = o.hist; out.ev = o.ev; return out;
    }
  }
};

export const GAMES2 = { baccarat, holdem, wheel, bju };
