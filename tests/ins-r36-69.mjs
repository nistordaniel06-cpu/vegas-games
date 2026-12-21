// r36.69 Blackjack insurance (live tables and single-player) and chip-sized side bets, on the engines directly.
// Time is mocked; the shoe is set by hand so the dealer shows an Ace. Balances are checked to the cent.
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/ins-r36-69.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js'), TB = await import('../demo-app/api/_tables.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u, av: 1, pic: false });
const USERS = ['a', 'b', 'c', 's'];
for (const u of USERS) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { username: u, cash: 1000, bonus: 0, real: 0 }); }
const bal = async u => { const a = (await getDoc('player', u)).data; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };
// the next cards, in the order they are dealt (the shoe is popped from its end)
const stack = async (id, order) => { const d = await getDoc('mpt', id); d.data.shoe.cards.push(...[...order].reverse()); await putDoc('mpt', id, d.data); };
const st = async (u, id) => (await MP.state(u, prof(u), id)).table;
const round = async (id, order, bets, sides = {}) => {
  await toBet(id);
  for (const [u, c] of Object.entries(bets)) await MP.bjBetPack(u, id, { bet: c, side: sides[u], rid: 'b' + u + clock });
  await stack(id, order); adv(16000); return st('a', id);
};
// everybody keeps looking at the table (so no seat is freed) until the next betting phase is open
const toBet = async id => { for (let i = 0; i < 20; i++) { let T; for (const u of ['a', 'b', 'c']) T = await st(u, id); if (T.phase === 'bet' && T.left > 12000) break; adv(4000); }
  for (const [i, u] of ['a', 'b', 'c'].entries()) await MP.bjSitPack(u, prof(u), id, { seat: i }).catch(() => {}); };
const id = 'bj1';
await MP.bjSitPack('a', prof('a'), id, { seat: 0 }); await MP.bjSitPack('b', prof('b'), id, { seat: 1 }); await MP.bjSitPack('c', prof('c'), id, { seat: 2 });

// --- 1) dealer Ace + ten (Blackjack): a insures, b declines, c does not answer
{ const a0 = await bal('a'), b0 = await bal('b'), c0 = await bal('c');
  // deal order: a, b, c, dealer-up, a, b, c, dealer-hole
  let T = await round(id, ['9h', '9d', '9c', 'As', '8h', '8d', '8c', 'Ks'], { a: 1000, b: 1000, c: 1000 });
  ok(T.phase === 'ins' && T.dealer[1] === null && T.ins.ask && T.ins.cost === 500, 'live: an Ace up opens the insurance phase; the hidden card stays hidden', JSON.stringify([T.phase, T.ins]));
  ok(T.options === null, 'live: no Hit/Stand while insurance is asked');
  T = (await MP.bjInsPack('a', id, { take: true, round: T.roundId, rid: 'i1' })).table;
  ok(await bal('a') === a0 - 1500 && T.ins.bet === 500 && !T.ins.ask && T.phase === 'ins', 'live: insurance costs half the bet (€5 on €10)', String(await bal('a')));
  await MP.bjInsPack('a', id, { take: true, round: T.roundId, rid: 'i1b' });
  ok(await bal('a') === a0 - 1500, 'live: answering twice changes nothing');
  await MP.bjInsPack('b', id, { take: false, round: T.roundId, rid: 'i2' });
  ok((await st('a', id)).phase === 'ins', 'live: the dealer waits for the last seat');
  adv(T.left + 300); T = await st('a', id);
  ok(T.phase === 'result' && T.dealer[1] === 'Ks', 'live: time is up → the dealer looks: Blackjack, the round ends', T.phase);
  ok(await bal('a') === a0 && T.ins.back === 1500, 'live: insured → the money comes back (lost €10 bet, insurance returns €15)', String(await bal('a') - a0));
  ok(await bal('b') === b0 - 1000 && await bal('c') === c0 - 1000, 'live: not insured → the bet is lost');
  const h = (await getDoc('tg', 'a')).data.hist[0];
  ok(h.stake === 1500 && h.back === 1500 && h.detail.insurance.bet === 500, 'live: the history row carries the insurance', JSON.stringify([h.stake, h.back, h.detail.insurance])); }

// --- 2) dealer Ace + 6 (no Blackjack): insurance lost, the hand goes on; all answered → no waiting
{ const a0 = await bal('a'), b0 = await bal('b');
  let T = await round(id, ['Th', '9d', 'As', 'Td', '8d', '6s', '4h', '9s'], { a: 1000, b: 1000 });
  ok(T.phase === 'ins', 'live: second round, insurance offered again', T.phase);
  await MP.bjInsPack('a', id, { take: true, round: T.roundId, rid: 'j1' });
  T = (await MP.bjInsPack('b', id, { take: false, round: T.roundId, rid: 'j2' })).table;
  ok(T.phase === 'play' && T.dealer[1] === null, 'live: every seat answered → play starts at once, hole card still hidden', T.phase);
  T = await st('a', id); ok(T.ins.back === 0 && T.options?.includes('stand') && await bal('a') === a0 - 1500, 'live: no Blackjack → insurance lost, a decides as usual');
  T = (await MP.bjActPack('a', id, { act: 'stand', round: T.roundId, turn: T.turnNo, rid: 'k1' })).table;
  const Tb = await st('b', id); await MP.bjActPack('b', id, { act: 'stand', round: Tb.roundId, turn: Tb.turnNo, rid: 'k2' });
  T = await st('a', id);   // dealer A+6 = soft 17 stands; a has 20 → wins, b has 17 → push
  ok(T.phase === 'result' && await bal('a') === a0 - 1500 + 2000 && await bal('b') === b0, 'live: the hand is paid as usual (a wins €10, minus €5 insurance; b pushes)', `${await bal('a') - a0} ${await bal('b') - b0}`); }

// --- 3) a ten up: no insurance, exactly as before
{ let T = await round(id, ['Th', '9d', 'Ks', 'Td', '8d', '7s'], { a: 1000, b: 1000 });
  ok(T.phase === 'play' && T.ins === null, 'live: a ten up offers no insurance', JSON.stringify([T.phase, T.ins]));
  for (const u of ['a', 'b']) { const x = await st(u, id); if (x.options) await MP.bjActPack(u, id, { act: 'stand', round: x.roundId, turn: x.turnNo, rid: 'm' + u }); } }

// --- 4) side bets of any chip amount
{ await toBet(id); let T = await st('a', id); const a0 = await bal('a');
  T = (await MP.bjBetPack('a', id, { bet: 5000, rid: 's1' })).table;
  T = (await MP.bjBetPack('a', id, { bet: 5000, side: { pair: 1700, p3: 0 }, rid: 's2' })).table;
  ok(T.mySide.pair === 1700 && await bal('a') === a0 - 6700, 'side bet: any whole-euro amount (€17 on Pair)', JSON.stringify(T.mySide));
  T = (await MP.bjBetPack('a', id, { bet: 5000, side: { pair: 1700, p3: 4200 }, rid: 's3' })).table;
  ok(T.mySide.p3 === 4200 && await bal('a') === a0 - 10900, 'side bet: Poker 3 €42 beside it');
  let bad = false; try { await MP.bjBetPack('a', id, { bet: 5000, side: { pair: 5100, p3: 0 }, rid: 's4' }); } catch (e) { bad = e.code === 'limits'; }
  ok(bad && await bal('a') === a0 - 10900, 'side bet: more than the main bet is refused');
  T = (await MP.bjBetPack('a', id, { bet: 5000, side: { pair: 0, p3: 4200 }, rid: 's5' })).table;
  ok(!T.mySide.pair && T.mySide.p3 === 4200 && await bal('a') === a0 - 9200, 'side bet: one spot can be cleared alone');
  T = (await MP.bjBetPack('a', id, { bet: 0, rid: 's6' })).table; ok(await bal('a') === a0 && !T.myBet, 'Clear bet takes everything back'); }

// --- 5) single-player
const solo = async (cards, bet = 1000) => { const d = await getDoc('tg', 's'); d.data.shoe = { id: 'x', cards: [...Array(200).fill('5c'), ...[...cards].reverse()] }; if (d.data.bj) d.data.bj.status = 'done'; await putDoc('tg', 's', d.data); return (await TB.bjDeal('s', { bet, k: 'k' + clock++ })).round; };
{ const b0 = await bal('s');   // order: player, dealer-up, player, dealer-hole
  let r = await solo(['9h', 'As', '8h', 'Ks']);
  ok(r.status === 'play' && r.ins === 'offer' && r.options.join() === 'insure,noinsure' && r.dealer[1] === null && r.insCost === 500, 'solo: an Ace up → insurance is asked first', JSON.stringify([r.status, r.ins, r.options]));
  let bad = false; try { await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'hit' }); } catch { bad = true; } ok(bad, 'solo: Hit is refused until the answer');
  r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'insure' })).round;
  ok(r.status === 'done' && r.insBack === 1500 && r.hands[0].result === 'lose' && await bal('s') === b0, 'solo: dealer Blackjack + insurance → the money comes back', `${r.status} ${await bal('s') - b0}`);
  const b1 = await bal('s'); r = await solo(['9h', 'As', '8h', 'Ks']); r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'noinsure' })).round;
  ok(r.status === 'done' && await bal('s') === b1 - 1000, 'solo: dealer Blackjack without insurance → the bet is lost');
  const b2 = await bal('s'); r = await solo(['Th', 'As', '9h', '6s']); r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'insure' })).round;
  ok(r.status === 'play' && r.ins === 'taken' && r.options.includes('stand') && await bal('s') === b2 - 1500, 'solo: no Blackjack → insurance lost, the hand goes on', JSON.stringify([r.status, r.options]));
  r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'stand' })).round;
  ok(r.status === 'done' && r.hands[0].result === 'win' && r.insBack === 0 && await bal('s') === b2 - 1500 + 2000, 'solo: then paid as usual (19 beats soft 17)', `${r.hands[0].result} ${await bal('s') - b2}`);
  const b3 = await bal('s'); r = await solo(['Ah', 'As', 'Kh', '9s']);   // player Blackjack against an Ace
  ok(r.status === 'play' && r.ins === 'offer', 'solo: a player Blackjack against an Ace is asked too');
  r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'noinsure' })).round;
  ok(r.status === 'done' && r.hands[0].result === 'blackjack' && await bal('s') === b3 + 1500, 'solo: declined, dealer has none → Blackjack pays 3:2');
  r = await solo(['9h', 'Ks', '8h', '7s']); ok(!r.ins && r.options.includes('hit'), 'solo: a ten up offers no insurance'); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
