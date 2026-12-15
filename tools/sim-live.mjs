// r36: return of the new live-table bets (admin-only material, never shown to players).
// Exact where the maths is closed (roulette, wheel, Pair, Poker 3), simulation for the rest (10M rounds by default, two threads).
//   node tools/sim-live.mjs [rounds=10000000]   → writes docs/sim/live-r36.json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
const N = +process.argv[2] || 10_000_000, THREADS = 2;
const C = await import('../demo-app/js/tables/core.js'), C2 = await import('../demo-app/js/tables/core2.js');
function rng(seed) { let a = seed >>> 0 || 1, b = 0x9e3779b9; return () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; }; }

// basic strategy without split (dealer stands on all 17): returns 'hit' | 'stand' | 'double'
function basic(cards, up) {
  const { total, soft } = C.bjValue(cards), d = up[0] === 'A' ? 11 : 'TJQK'.includes(up[0]) ? 10 : +up[0], two = cards.length === 2;
  if (soft) {
    if (total >= 19) return 'stand';
    if (total === 18) return two && d >= 3 && d <= 6 ? 'double' : d >= 9 ? 'hit' : 'stand';
    if (two && ((total >= 15 && d >= 4 && d <= 6) || (total >= 13 && d >= 5 && d <= 6) || (total === 17 && d === 3))) return 'double';
    return 'hit';
  }
  if (total >= 17) return 'stand';
  if (total >= 13) return d <= 6 ? 'stand' : 'hit';
  if (total === 12) return d >= 4 && d <= 6 ? 'stand' : 'hit';
  if (total === 11) return two ? 'double' : 'hit';
  if (total === 10) return two && d <= 9 ? 'double' : 'hit';
  if (total === 9) return two && d >= 3 && d <= 6 ? 'double' : 'hit';
  return 'hit';
}

if (!isMainThread) {
  const { game, n, seed } = workerData, R = rng(seed), rint = k => Math.floor(R() * k);
  const out = {};
  const acc = (k, stake, back) => { const x = out[k] ||= { n: 0, s: 0, b: 0, b2: 0 }; x.n++; x.s += stake; x.b += back; x.b2 += back * back; };
  let shoe = [];
  const draw = (decks, at) => () => { if (shoe.length < decks * 52 * (1 - at)) shoe = C.shuffle(C.decks(decks), rint); return shoe.pop(); };
  if (game === 'baccarat') {
    const d = draw(8, 0.8);
    for (let i = 0; i < n; i++) { const g = C2.bacPlay(d); for (const k of C2.BAC_KEYS) acc(k, 1, C2.bacBack(k, 100, g, false) / 100); acc('banker_nc', 1, C2.bacBack('banker', 100, g, true) / 100); }
  } else if (game === 'holdem') {
    for (let i = 0; i < n; i++) {
      const dk = C.shuffle(C.decks(1), rint), pc = [dk.pop(), dk.pop()], dc = [dk.pop(), dk.pop()], board = [dk.pop(), dk.pop(), dk.pop(), dk.pop(), dk.pop()];
      const call = C2.chAdvice(pc, board.slice(0, 3)) === 'call', r = C2.chSettle(pc, dc, board, 1, call ? 2 : 0, 1);
      acc('game', 1 + (call ? 2 : 0), r.ante + r.call); acc('ante_only', 1, r.ante + r.call - (call ? 2 : 0)); acc('aa', 1, r.aa); acc('called', 1, call ? 1 : 0);
    }
  } else if (game === 'bju') {
    const d = draw(8, 0.5);
    for (let i = 0; i < n; i++) {
      const row = [d(), d()], dealer = [d(), d()], up = dealer[0];
      let hits = 0, dbl = false, bet = 1;
      const nat = C.isNatural(row, false), dNat = C.isNatural(dealer, false);
      if (!nat && !dNat) { for (;;) { const cs = row.slice(0, 2 + hits); if (C.bjValue(cs).total >= 21) break; const a = basic(cs, up); if (a === 'stand') break; if (row.length < 3 + hits) row.push(d()); hits++; if (a === 'double') { dbl = true; bet = 2; break; } } }
      const t = C.bjValue(row.slice(0, 2 + hits)).total;
      if (!nat && t <= 21 && !dNat) while (C.bjValue(dealer).total < 17) dealer.push(d());
      const dt = C.bjValue(dealer).total;
      let back = 0;
      if (t > 21) back = 0; else if (nat && !dNat) back = 2.5; else if (dNat && !nat) back = 0; else if (nat && dNat) back = 1; else if (dt > 21 || t > dt) back = 2 * bet; else if (t === dt) back = bet;
      acc('main', bet, back);
    }
  } else if (game === 'strike') {
    for (let i = 0; i < n; i++) { const s = C2.drawStrikes(R), num = rint(37); acc('straight', 1, C2.rlSettleStrike([{ k: 'n:7', c: 1 }], num, s).back); acc('red', 1, C2.rlSettleStrike([{ k: 'red', c: 1 }], num, s).back); }
  } else if (game === 'wheel') {
    for (let i = 0; i < n; i++) {
      const seg = C2.WH_WHEEL[rint(54)], m = seg === 'chest' || seg === 'race' ? C2.drawBonusMult(R, C2.WH_CHEST) : 0;
      for (const k of C2.WH_KEYS) acc(k, 1, C2.whBack(k, 1, seg, m));
    }
  }
  parentPort.postMessage(out);
} else {
  const run = game => Promise.all([...Array(THREADS)].map((_, t) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { game, n: Math.ceil(N / THREADS), seed: 0x1234 + t * 7919 + game.length * 31 } }); w.on('message', ok); w.on('error', no);
  }))).then(parts => { const m = {}; for (const p of parts) for (const [k, x] of Object.entries(p)) { const y = m[k] ||= { n: 0, s: 0, b: 0, b2: 0 }; y.n += x.n; y.s += x.s; y.b += x.b; y.b2 += x.b2; } return m; });
  const fmt = x => ({ rounds: x.n, rtp: +(x.b / x.s).toFixed(5), se: +(Math.sqrt(Math.max(0, x.b2 / x.n - (x.b / x.n) ** 2) / x.n) / (x.s / x.n)).toFixed(5) });
  const res = { at: new Date().toISOString(), rounds: N, exact: {}, sim: {} };
  // exact: 6-deck Pair and Poker 3, roulette and wheel
  { const D = C.decks(6); let p = 0, b = 0;
    const cnt = {}; for (const c of D) cnt[c] = (cnt[c] || 0) + 1; const kinds = Object.keys(cnt), tot = D.length;
    for (const a of kinds) for (const c of kinds) { const w = cnt[a] * (cnt[c] - (a === c ? 1 : 0)); const r = C2.pairSide(a, c); p += w; if (r) b += w * (r.pays + 1); }
    res.exact.bj_pair = +(b / p).toFixed(5);
    let p3 = 0, b3 = 0;
    for (const a of kinds) for (const c of kinds) for (const e of kinds) { let w = cnt[a]; let k2 = cnt[c] - (c === a ? 1 : 0); let k3 = cnt[e] - (e === a ? 1 : 0) - (e === c ? 1 : 0); if (k2 <= 0 || k3 <= 0) continue; w *= k2 * k3; const r = C2.p3Side([a, c, e]); p3 += w; if (r) b3 += w * (r.pays + 1); }
    res.exact.bj_poker3 = +(b3 / p3).toFixed(5); void tot; }
  { const S = C2.STRIKE, ek = S.count.reduce((a, x) => a + x[0] * x[1], 0) / S.count.reduce((a, x) => a + x[1], 0), em = S.mult.reduce((a, x) => a + x[0] * x[1], 0) / S.mult.reduce((a, x) => a + x[1], 0), q = ek / 37;
    res.exact.strike_straight = +(((1 - q) * (S.straight + 1) + q * (em + 1)) / 37).toFixed(5); res.exact.strike_other = +(36 / 37).toFixed(5); }
  { const m = C2.WH_CHEST.reduce((a, x) => a + x[0] * x[1], 0) / C2.WH_CHEST.reduce((a, x) => a + x[1], 0);
    for (const [k, c, p] of C2.WH_SPOTS) res.exact['wheel_' + k] = +((p ? c * (p + 1) : c * m) / 54).toFixed(5); }
  for (const g of ['strike', 'wheel', 'baccarat', 'bju', 'holdem']) {
    const t0 = Date.now(), m = await run(g); res.sim[g] = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, fmt(x)]));
    console.log(g.padEnd(9), ((Date.now() - t0) / 1000).toFixed(0) + 's', JSON.stringify(res.sim[g]));
  }
  console.log('exact', JSON.stringify(res.exact));
  fs.mkdirSync('docs/sim', { recursive: true }); fs.writeFileSync('docs/sim/live-r36.json', JSON.stringify(res, null, 1));
}
