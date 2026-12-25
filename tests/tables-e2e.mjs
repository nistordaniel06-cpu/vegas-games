// Table games, server side: the three demonstrations plus double taps, retries, two tabs and chip conservation.
// node tests/tables-e2e.mjs [base] [out]  — writes a readable log to <out>/tables-e2e.txt
import fs from 'node:fs';
const [BASE = 'http://localhost:8765', OUT = '/tmp/tables'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const log = []; let pass = 0, fail = 0;
const say = s => { log.push(s); console.log(s); };
const ok = (c, m, d = '') => { c ? pass++ : fail++; say((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const E = c => (c / 100).toFixed(2) + ' €';
async function post(path, b, t) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || r.status); e.code = j.code; e.status = r.status; throw e; } return j; }
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const login = async u => (await post('/api/play', { a: 'login', username: u, password: 'Secret123' })).token;
const T = (a, b, t) => post('/api/table', { a, ...b }, t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = Date.now() % 1e6;
const bal = async t => (await T('state', {}, t)).demo;
// r36.14: the tables play from the account balance (no play credits); a low balance is topped up by the test admin (cash adjustment)
let ADT = null;
const adminPost = async b => (await (await fetch(BASE + '/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(ADT ? { authorization: 'Bearer ' + ADT } : {}) }, body: JSON.stringify(b) })).json());
const userOf = {};
const refillIfLow = async t => { if (await bal(t) >= 10000) return; ADT ||= (await adminPost({ a: 'login', username: 'e2eowner', password: 'Owner123x' })).token; await adminPost({ a: 'adjust', id: userOf[t], field: 'cash', delta: 2000, reason: 'tables-e2e top-up' }); };
const acct = async t => { const a = (await post('/api/play', { a: 'me' }, t)).account; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };

// ================= Blackjack =================
say('\n=== BLACKJACK ===');
const bj = await reg('bj' + tag); userOf[bj] = 'bj' + tag;
// 1) natural blackjack at €10 → €25 returned in total
{
  let r, tries = 0, b0;
  for (;;) {
    await refillIfLow(bj); b0 = await bal(bj);
    r = await T('bjDeal', { bet: 1000, k: 'n' + tries }, bj); tries++;
    const h = r.round.hands[0];
    if (r.round.status === 'done' && h.result === 'blackjack') break;
    while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, bj);
    if (tries > 400) break;
  }
  const h = r.round.hands[0];
  say(`Natural after ${tries} deals · round ${r.round.id}: player ${h.cards.join(' ')} · dealer ${r.round.dealer.join(' ')}`);
  say(`  balance before ${E(b0)} · stake ${E(1000)} · returned ${E(r.round.back)} · balance after ${E(r.demo)}`);
  ok(h.result === 'blackjack' && r.round.back === 2500 && r.demo === b0 - 1000 + 2500, 'natural blackjack at €10 returns €25 in total (3:2)', JSON.stringify({ back: r.round.back, b0, after: r.demo }));
}
// 2) a hand with a split
{
  let r, tries = 0, b0;
  for (;;) {
    await refillIfLow(bj); b0 = await bal(bj);
    r = await T('bjDeal', { bet: 1000, k: 's' + tries }, bj); tries++;
    if (r.round.status === 'play' && r.round.options.includes('split')) break;
    while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, bj);
    if (tries > 400) break;
  }
  const pair = r.round.hands[0].cards.join(' ');
  // a double tap on Split: the same decision twice → one split, one extra stake
  const [s1, s2] = await Promise.all([T('bjAct', { id: r.round.id, act: 'split', seq: r.round.seq }, bj), T('bjAct', { id: r.round.id, act: 'split', seq: r.round.seq }, bj).catch(e => ({ err: e }))]);
  r = s1.round.seq >= (s2.round?.seq || 0) ? s1 : s2;
  ok(r.round.hands.length === 2 && r.round.staked === 2000, 'Split double tap → two hands, one extra stake', JSON.stringify({ hands: r.round.hands.length, staked: r.round.staked }));
  say(`Split after ${tries} deals · round ${r.round.id}: pair ${pair}`);
  while (r.round.status === 'play') { say(`  hand ${r.round.active + 1} active: ${r.round.hands[r.round.active].cards.join(' ')} (${r.round.hands[r.round.active].total}) → stand`); r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, bj); }
  r.round.hands.forEach((h, i) => say(`  hand ${i + 1}: ${h.cards.join(' ')} = ${h.total} · stake ${E(h.bet)} · ${h.result} · returned ${E(h.back)}`));
  say(`  dealer ${r.round.dealer.join(' ')} = ${r.round.dealerTotal}`);
  say(`  balance before ${E(b0)} · total stake ${E(r.round.staked)} · returned ${E(r.round.back)} · balance after ${E(r.demo)}`);
  ok(r.demo === b0 - r.round.staked + r.round.back, 'split hand settles both hands in the balance');
  ok(r.round.hands.every(h => h.result !== 'blackjack'), '21 after a split is not paid as blackjack');
}
// 3) leaving and coming back: same hand, same stake, same decision (new session = like a refresh on another device)
{
  await refillIfLow(bj);
  let r = await T('bjDeal', { bet: 1000, k: 'resume' }, bj);
  while (r.round.status !== 'play' || r.round.ins === 'offer') { if (r.round.ins === 'offer') { let x = r; while (x.round.status === 'play') x = await T('bjAct', { id: x.round.id, act: x.round.ins === 'offer' ? 'noinsure' : 'stand', seq: x.round.seq }, bj); } r = await T('bjDeal', { bet: 1000, k: 'resume' + Math.random() }, bj); }
  const again = await T('bjDeal', { bet: 1000, k: r.round.k || 'resume' }, bj).catch(e => e);
  const tok2 = await login('bj' + tag);
  const s = await T('state', {}, tok2);
  ok(s.bj.id === r.round.id && JSON.stringify(s.bj.hands) === JSON.stringify(r.round.hands) && s.bj.seq === r.round.seq && s.bj.dealer[1] === null && JSON.stringify(s.bj.options) === JSON.stringify(r.round.options),
    'after a refresh / new session: same hand, stake and pending decision; hole card still hidden', JSON.stringify(s.bj).slice(0, 200));
  ok(!/"shoe"|"deck"|"holes"/.test(JSON.stringify(s)), 'the shoe is never sent to the browser');
  say(`Resume: round ${s.bj.id} · player ${s.bj.hands[0].cards.join(' ')} · dealer ${s.bj.dealer[0]} + hidden · options ${s.bj.options.join('/')}`);
  // a second deal while the hand is open is refused (one round at a time)
  const dup = await T('bjDeal', { bet: 1000, k: 'other' }, bj).catch(e => e);
  ok(dup.code === 'in_play', 'a new deal while a hand is open is refused');
  let rr = s; let rs = { round: s.bj }; while (rs.round.status === 'play') rs = await T('bjAct', { id: rs.round.id, act: rs.round.ins === 'offer' ? 'noinsure' : 'stand', seq: rs.round.seq }, tok2);
}

// ================= Roulette =================
say('\n=== ROULETTE ===');
const rl = await reg('rl' + tag); userOf[rl] = 'rl' + tag;
{
  // r36.14: one wallet — the table balance is the account balance; no refill; a spin moves the account itself
  const a0 = await acct(rl), t0 = await bal(rl);
  ok(t0 === a0 && t0 > 0, 'one wallet: the table balance is the account balance (Cash + Bonus)', JSON.stringify({ a0, t0 }));
  const rf = await T('refill', {}, rl).catch(e => e);
  ok(rf.code === 'refill_gone', 'no play-credit refill any more');
  const r = await T('rlSpin', { bets: [{ k: 'red', c: 500 }], k: 'acct1' }, rl), a1 = await acct(rl);
  say(`  account before ${E(a0)} · stake ${E(500)} · returned ${E(r.round.back)} · account after ${E(a1)}`);
  ok(a1 === a0 - 500 + r.round.back && r.demo === a1, 'a roulette spin is paid from the account and its win goes back to it', JSON.stringify({ a0, a1, back: r.round.back, demo: r.demo }));
}
async function until(n, bets, label) {
  let r, b0, tries = 0;
  for (;;) { await refillIfLow(rl); b0 = await bal(rl); r = await T('rlSpin', { bets, k: label + tries }, rl); tries++; if (r.round.n === n || tries > 600) break; }
  return { r, b0, tries };
}
{
  const { r, b0, tries } = await until(17, [{ k: 'red', c: 500 }, { k: 'n:17', c: 100 }], 'r17-');
  say(`17 came after ${tries} spins · round ${r.round.id}: bets red 5 € + 17 1 €`);
  r.round.lines.forEach(l => say(`  ${l.k}: stake ${E(l.c)} → returned ${E(l.back)}`));
  say(`  balance before ${E(b0)} · stake ${E(r.round.staked)} · returned ${E(r.round.back)} · net ${E(r.round.back - r.round.staked)} · balance after ${E(r.demo)}`);
  ok(r.round.n === 17 && r.round.back === 3600 && r.round.back - r.round.staked === 3000 && r.demo === b0 + 3000, 'example: 5 € red + 1 € on 17, 17 wins → 36 € returned, net +30 €');
  const hist = (await T('state', { game: 'roulette' }, rl)).hist[0];
  ok(hist.id === r.round.id && hist.detail.n === 17, 'history shows the same round and number');
}
{
  const { r, b0, tries } = await until(0, [{ k: 'red', c: 500 }, { k: 'even', c: 500 }, { k: 'd:1', c: 500 }, { k: 'n:0', c: 100 }], 'r0-');
  say(`Zero came after ${tries} spins · round ${r.round.id}: red 5 € + even 5 € + 1st 12 5 € + 0 1 €`);
  r.round.lines.forEach(l => say(`  ${l.k}: stake ${E(l.c)} → returned ${E(l.back)}`));
  say(`  balance before ${E(b0)} · stake ${E(r.round.staked)} · returned ${E(r.round.back)} · net ${E(r.round.back - r.round.staked)} · balance after ${E(r.demo)}`);
  ok(r.round.n === 0 && r.round.lines.filter(l => l.k !== 'n:0').every(l => l.back === 0) && r.round.back === 3600, 'zero: every outside bet loses, 0 pays 35:1');
}
{
  // the same spin sent twice (double tap / retry) and from two tabs at once → one debit, one result
  await refillIfLow(rl); const b0 = await bal(rl);
  const [a, b] = await Promise.all([T('rlSpin', { bets: [{ k: 'black', c: 100 }], k: 'dup1' }, rl), T('rlSpin', { bets: [{ k: 'black', c: 100 }], k: 'dup1' }, rl)]);
  const b1 = await bal(rl);
  ok(a.round.id === b.round.id && b1 === b0 - 100 + a.round.back, 'one spin for a repeated request', JSON.stringify({ a: a.round.id, b: b.round.id, b0, b1 }));
  const bad = await T('rlSpin', { bets: [{ k: 'sp:3-4', c: 100 }], k: 'bad' }, rl).catch(e => e);
  ok(bad.code === 'bad_bet', 'an invalid bet (3-4 is not a split) is refused');
}

// ================= Poker =================
say('\n=== POKER ===');
// fresh table id from the settings (the default table p2: blinds 1/2, buy-in 40–400)
const P = ['pa' + tag, 'pb' + tag, 'pc' + tag], tok = {};
for (const n of P) { tok[n] = await reg(n); userOf[tok[n]] = n; }
const TBL = 'p2';
const view = async n => (await T('pkState', { table: TBL }, tok[n])).table;
const conserve = async () => { let s = 0; for (const n of P) s += await bal(tok[n]); const v = await view(P[0]); return s + v.seats.reduce((a, x) => a + (x ? x.stack : 0), 0) + (v.hand && !v.hand.ended ? v.hand.pot : 0); };
const b00 = {}; for (const n of P) b00[n] = await bal(tok[n]);
const start = P.reduce((t, n) => t + b00[n], 0);
// two tabs + a double tap on "Sit down": one seat, one buy-in
await Promise.all([T('pkJoin', { table: TBL, seat: 0, amount: 4000, k: 'A1' }, tok[P[0]]), T('pkJoin', { table: TBL, seat: 0, amount: 4000, k: 'A1' }, tok[P[0]]).catch(e => e), T('pkJoin', { table: TBL, seat: 3, amount: 4000, k: 'A2' }, tok[P[0]]).catch(e => e)]);
const va = await view(P[0]);
ok(va.seats.filter(s => s && s.me).length === 1 && await bal(tok[P[0]]) === b00[P[0]] - 4000, 'two tabs + double tap on Sit down → one seat, one buy-in of 40 €', JSON.stringify(va.seats.map(s => s && s.stack)));
await T('pkJoin', { table: TBL, seat: 1, amount: 20000, k: 'B1' }, tok[P[1]]);
await T('pkJoin', { table: TBL, seat: 2, amount: 20000, k: 'C1' }, tok[P[2]]);
for (const n of P) say(`  ${n}: wallet ${E(await bal(tok[n]))}`);
await sleep(4500);
let v0 = await view(P[0]);
ok(v0.hand && v0.hand.no >= 1, 'a hand starts with three players seated');
ok(await conserve() === start, 'chips conserved after buy-ins (wallets + stacks + pot)');
const [A, B, C] = P;
let reconnected = false, leak = false, steps = [];
const hand = v0.hand.id;
for (let i = 0; i < 80; i++) {
  const vs = {}; for (const n of P) vs[n] = await view(n);
  const h = vs[A].hand; if (!h || h.id !== hand) break;
  // privacy: each player sees only their own hole cards before the showdown
  for (const x of P) for (const y of P) if (x !== y && !h.ended) { const mine = vs[y].hand.mine || []; const js = JSON.stringify(vs[x]); if (mine.some(c => js.includes('"' + c + '"') && !h.board.includes(c))) leak = true; }
  if (h.ended) break;
  // reconnection: C loses the connection and comes back with a new session in the middle of the hand
  if (!reconnected && h.street !== 'preflop') {
    const before = vs[C];
    tok[C] = await login(C);
    const after = await view(C);
    ok(after.me === before.me && JSON.stringify(after.hand.mine) === JSON.stringify(before.hand.mine) && after.seats[after.me].stack === before.seats[before.me].stack, 'reconnection: same seat, same cards, same stack', JSON.stringify([before.hand.mine, after.hand.mine]));
    say(`  reconnect: ${C} back on seat ${after.me + 1} with ${after.hand.mine.join(' ')}`);
    reconnected = true;
  }
  const actor = P.find(n => vs[n].me === h.toAct), o = vs[actor].options; if (!o) { await sleep(200); continue; }
  let a = o.check ? 'check' : 'call', amount = 0;
  if (actor === A && o.raise) { a = 'raise'; amount = o.raise.max; }
  else if (actor === B && h.street === 'preflop' && o.raise && h.curBet < 10000) { a = 'raise'; amount = Math.max(10000, o.raise.min); }
  // a double tap: the same decision sent twice is applied once
  await Promise.all([T('pkAct', { table: TBL, hand: h.id, turn: h.turn, act: a, amount }, tok[actor]), T('pkAct', { table: TBL, hand: h.id, turn: h.turn, act: a, amount }, tok[actor])]);
  steps.push(`${h.street} ${actor} ${a}${amount ? ' ' + E(amount) : ''}`);
}
steps.forEach(s => say('  ' + s));
ok(!leak, 'no player received another player’s hole cards before the showdown');
const vEnd = await view(A);
const res = vEnd.hand?.result;
if (res) {
  res.pots.forEach((p, i) => say(`  pot ${i + 1}: ${E(p.amount)} · eligible seats ${p.eligible.map(x => x + 1).join(',')} · winners ${p.winners.map(w => 'seat ' + (w.seat + 1) + ' ' + E(w.amount)).join(', ')}${p.hand ? ' · ' + p.hand : ''}`));
  say(`  board ${vEnd.hand.board.join(' ')} · shown ${Object.entries(vEnd.seats).filter(([, s]) => s?.cards).map(([i, s]) => 'seat ' + (+i + 1) + ': ' + s.cards.join(' ')).join(' · ')}`);
}
ok(res && res.pots.length === 2 && res.pots[0].eligible.length === 3 && res.pots[1].eligible.length === 2 && res.pots[0].amount === 12000 && res.pots[1].amount === 12000, 'all-in with a side pot: main pot 120 € (3 players), side pot 120 € (2 players)', JSON.stringify(res?.pots));
ok(await conserve() === start, 'chips conserved after the hand (wallets + stacks + pot)', String(await conserve()));
// leaving: chips back once, even when Leave is pressed twice
for (const n of P) {
  const v = await view(n), stack = v.me >= 0 ? v.seats[v.me]?.stack : 0, b0 = await bal(tok[n]);
  await Promise.all([T('pkLeave', { table: TBL }, tok[n]), T('pkLeave', { table: TBL }, tok[n])]);
  await sleep(300); await view(n);
  const b1 = await bal(tok[n]);
  say(`  ${n} leaves: stack ${E(stack || 0)} · wallet ${E(b0)} → ${E(b1)}`);
  ok(b1 === b0 + (stack || 0), `${n}: stack returned once when leaving (pressed twice)`, JSON.stringify({ b0, b1, stack }));
}
let tot = 0; for (const n of P) tot += await bal(tok[n]);
ok(tot === start, 'after everyone left: the three accounts hold exactly what they started with', String(tot));

say(`\n${pass} passed, ${fail} failed`);
fs.writeFileSync(OUT + '/tables-e2e.txt', log.join('\n') + '\n');
process.exit(fail ? 1 : 0);
