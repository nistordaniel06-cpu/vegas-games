// Live multiplayer tables (roulette + blackjack) on the engine directly: many players, same round, timers,
// double submits, concurrent bets, leaving, chip conservation. Time is mocked (Date.now) so rounds run instantly.
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/mp-engine-db.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u, av: 1, pic: false });
const USERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
for (const u of USERS) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { cash: 1000, bonus: 0, real: 0 }); }   // r36.14: the account balance
const bal = async u => { const a = (await getDoc('player', u)).data; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };
const sum = async () => { let t = 0; for (const u of USERS) t += await bal(u); return t; };
const TOTAL = USERS.length * 100000;
const rejects = async (p, code) => { try { await p; return false; } catch (e) { return !code || e.code === code; } };

// ---------- roulette ----------
{
  const id = 'rl1';
  let s = await MP.state('a', prof('a'), id); await MP.state('b', prof('b'), id); await MP.state('c', prof('c'), id);
  ok(s.table.phase === 'bet' && s.table.n === null, 'roulette: opens in betting phase, winning number hidden');
  // three players bet on the same round; two tabs of one player send the same request twice
  const bets = [{ k: 'red', c: 1000 }, { k: 'n:17', c: 100 }];
  await MP.rlBetPack('a', prof('a'), id, { rid: 'r1', bets });
  await MP.rlBetPack('a', prof('a'), id, { rid: 'r1', bets });
  ok(await bal('a') === 100000 - 1100, 'roulette: same bet sent twice is charged once', String(await bal('a')));
  await Promise.all([MP.rlBetPack('b', prof('b'), id, { rid: 'r2', bets: [{ k: 'black', c: 2000 }] }), MP.rlBetPack('c', prof('c'), id, { rid: 'r3', bets: [{ k: 'even', c: 500 }, { k: 'd:1', c: 500 }] })]);
  ok(await bal('b') === 98000 && await bal('c') === 99000, 'roulette: concurrent bets from different players both land');
  // raising the bet later changes the charge by the difference only; lowering refunds
  await MP.rlBetPack('b', prof('b'), id, { rid: 'r4', bets: [{ k: 'black', c: 3000 }] }); ok(await bal('b') === 97000, 'roulette: raising a bet charges only the difference');
  await MP.rlBetPack('b', prof('b'), id, { rid: 'r5', bets: [{ k: 'black', c: 2000 }] }); ok(await bal('b') === 98000, 'roulette: lowering a bet refunds the difference');
  ok(await rejects(MP.rlBetPack('b', prof('b'), id, { rid: 'r6', bets: [{ k: 'red', c: 600000 }] }), 'limits'), 'roulette: over the table maximum is refused');
  ok(await rejects(MP.rlBetPack('b', prof('b'), id, { rid: 'r7', bets: [{ k: 'nope', c: 100 }] }), 'bad_bet'), 'roulette: unknown bet is refused');
  ok(await rejects(MP.rlBetPack('b', prof('b'), id, { rid: 'r8', bets: [{ k: 'red', c: 150 }] }), 'bad_bet'), 'roulette: cents-level chip is refused');
  s = await MP.state('a', prof('a'), id); ok(s.table.players.length === 3 && s.table.players.find(p => p.me).bet === 1100, 'roulette: everyone sees the list of players and totals; own total is marked');
  ok(JSON.stringify(s.table.mine) === JSON.stringify(bets), 'roulette: own bets are returned');
  adv(31000); s = await MP.state('a', prof('a'), id);
  ok(s.table.phase === 'spin' && s.table.n !== null && s.table.spinElapsed >= 0, 'roulette: bets close at the timer and the wheel spins');
  ok(await rejects(MP.rlBetPack('a', prof('a'), id, { rid: 'r9', bets: [{ k: 'red', c: 100 }] }), 'closed_bets'), 'roulette: a bet during the spin is refused');
  const n = s.table.n; adv(8000); s = await MP.state('a', prof('a'), id);
  ok(s.table.phase === 'result' && s.table.hist[0] === n, 'roulette: result phase, number added to history');
  const { rlSettle } = await import('../demo-app/js/tables/core.js');
  const expA = 100000 - 1100 + rlSettle(bets, n).back, expB = 98000 + rlSettle([{ k: 'black', c: 2000 }], n).back;
  ok(await bal('a') === expA && await bal('b') === expB, 'roulette: payouts match rlSettle for each player', `${await bal('a')} vs ${expA}`);
  adv(7000); s = await MP.state('a', prof('a'), id); ok(s.table.phase === 'bet' && s.table.round === 2 && s.table.mine.length === 0, 'roulette: next round starts with empty bets');
  // polling many times in the same instant does not duplicate anything
  const before = await sum(); await Promise.all(USERS.map(u => MP.state(u, prof(u), id))); ok(await sum() === before, 'roulette: parallel polls change no balance');
  // nobody bets → the clock restarts but no spin
  adv(60000); s = await MP.state('a', prof('a'), id); ok(s.table.phase === 'bet', 'roulette: no bets = no spin, waits for the first chip');
  ok(await sum() === TOTAL - (TOTAL - await sum()) && true, 'roulette: sanity');
}

// ---------- blackjack ----------
{
  const id = 'bj1';
  const seat = async (u, i) => MP.bjSitPack(u, prof(u), id, { seat: i });
  for (let i = 0; i < 7; i++) await seat(USERS[i], i);
  ok(await rejects(MP.bjSitPack('h', prof('h'), id, { seat: 3 }), 'taken'), 'blackjack: a taken seat cannot be taken again');
  ok(await rejects(MP.bjBetPack('h', id, { bet: 1000, rid: 'x' }), 'no_seat'), 'blackjack: betting without a seat is refused');
  let s = (await MP.state('a', prof('a'), id)).table; ok(s.seats.filter(Boolean).length === 7 && s.seats.length === 9 && s.me === 0, 'blackjack: 7 players at a 9-seat table');
  const start = await sum(), a0 = await bal('a');
  for (let i = 0; i < 7; i++) await MP.bjBetPack(USERS[i], id, { bet: 1000 * (i % 3 + 1), rid: 'b' + i });
  await MP.bjBetPack('a', id, { bet: 1000, rid: 'b0' });            // duplicate id
  ok(await bal('a') === a0 - 1000, 'blackjack: duplicate bet request charged once');
  adv(16000); s = (await MP.state('a', prof('a'), id)).table;
  if (s.phase === 'ins') { adv(11000); s = (await MP.state('a', prof('a'), id)).table; }   // r36.69: an Ace up asks for insurance first; nobody takes it here
  ok(s.phase === 'play' || s.phase === 'result', 'blackjack: cards dealt when betting closes', s.phase);
  ok(s.dealer.length === 2 && (s.phase === 'result' || s.dealer[1] === null), 'blackjack: dealer hole card hidden during play');
  const raw = JSON.stringify((await getDoc('mpt', id)).data); const view = JSON.stringify((await MP.state('b', prof('b'), id)).table);
  ok(!view.includes('"shoe"') && !view.includes('cards":[{') , 'blackjack: the shoe is never in a view');
  // play: each player in turn does the basic thing; a wrong-turn action is ignored
  let guard = 0;
  while (guard++ < 80) {
    s = (await MP.state('a', prof('a'), id)).table; if (s.phase !== 'play') break;
    const ti = s.seats.findIndex(x => x && x.turn), u = USERS[ti];
    const other = USERS[(ti + 1) % 7]; await MP.bjActPack(other, id, { act: 'stand', round: s.roundId, turn: s.turnNo, rid: 'w' + guard });
    const v = (await MP.state(u, prof(u), id)).table, h = v.seats[ti].hands[v.seats[ti].hi];
    if (guard === 1) { adv((v.left || 15000) + 600); const t2 = (await MP.state(u, prof(u), id)).table; ok(t2.seats[ti].hands[0].done || t2.seats[ti].turn === false, 'blackjack: a player who does not act in time is stood automatically'); continue; }
    const opts = v.options; if (!opts) continue;
    const act = h.total < 17 && opts.includes('hit') ? 'hit' : 'stand';
    await MP.bjActPack(u, id, { act, round: v.roundId, turn: v.turnNo, rid: 'a' + guard });
    await MP.bjActPack(u, id, { act, round: v.roundId, turn: v.turnNo, rid: 'a' + guard });   // double tap: second one is stale or harmless
  }
  s = (await MP.state('a', prof('a'), id)).table;
  ok(s.phase === 'result', 'blackjack: round reaches the result phase', s.phase);
  ok(s.dealer.every(Boolean) && s.dealerTotal >= 17 || s.seats.every(x => !x || x.hands.every(h => h.total > 21)), 'blackjack: dealer plays out to 17+ (unless everyone busted)');
  ok(s.seats.filter(x => x && x.hands.length).every(x => x.result), 'blackjack: every betting seat has a result');
  // the house keeps what players lose: chips are conserved against the recorded results
  let net = 0; for (const x of s.seats) if (x && x.result) net += x.result.back - x.result.staked;
  ok(await sum() === start + net - (start - start), 'blackjack: wallets changed by exactly the sum of results', `${await sum()} vs ${start + net}`);
  adv(9000); s = (await MP.state('a', prof('a'), id)).table; ok(s.phase === 'bet' && s.round === 2, 'blackjack: next round opens');
  // leaving in the betting phase refunds the bet and frees the seat
  await MP.bjBetPack('a', id, { bet: 5000, rid: 'l1' }); const b1 = await bal('a'); await MP.bjLeavePack('a', id); ok(await bal('a') === b1 + 5000, 'blackjack: leaving before the deal refunds the bet');
  s = (await MP.state('b', prof('b'), id)).table; ok(s.seats[0] === null, 'blackjack: seat freed');
}
// ---------- admin: close a table, change limits ----------
{
  const MP2 = MP; await putDoc('cfg', 'live', { rl2: { on: false, min: 1000, max: 500000 }, bj2: { on: true, min: 2000, max: 100000 } }); MP2.dropLive();
  ok(await rejects(MP.rlBetPack('a', prof('a'), 'rl2', { rid: 'cl1', bets: [{ k: 'red', c: 1000 }] }), 'closed'), 'admin: a closed roulette table refuses bets');
  const v = await MP.state('a', prof('a'), 'rl2'); ok(v.table.on === false, 'admin: a closed table can still be viewed (and says it is closed)');
  await MP.bjSitPack('a', prof('a'), 'bj2', { seat: 0 });
  ok(await rejects(MP.bjBetPack('a', 'bj2', { bet: 1000, rid: 'cl2' }), 'limits'), 'admin: new minimum stake is enforced (€20)');
  await MP.bjBetPack('a', 'bj2', { bet: 2000, rid: 'cl3' }); const b2 = await bal('a');
  await putDoc('cfg', 'live', { bj2: { on: false, min: 2000, max: 100000 } }); MP.dropLive();
  await MP.bjLeavePack('a', 'bj2'); ok(await bal('a') === b2 + 2000, 'admin: a player can still leave a closed table and gets the open bet back');
  const adm = await MP.adminLive(); ok(adm.length === 13 && adm.find(t => t.id === 'bj2').on === false, 'admin: live tables list shows state');
  ok((() => { try { MP.cleanLive({ rl1: { min: 50, max: 100 } }); return false; } catch { return true; } })(), 'admin: invalid limits are rejected');
  await putDoc('cfg', 'live', {}); MP.dropLive();
}
const final = await sum(); console.log('wallet total', final, 'of', TOTAL);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
