// r36.72 Surrender on the engines (live table, Bet Behind, single-player): half the bet back, first decision only
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/srv-r36-72.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js'), TB = await import('../demo-app/api/_tables.js'), { bjHint } = await import('../demo-app/js/tables/core2.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u, av: 1, pic: false });
for (const u of ['a', 'b', 'w', 's']) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { username: u, cash: 1000, bonus: 0, real: 0 }); }
const bal = async u => { const a = (await getDoc('player', u)).data; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };
const st = async (u, id) => (await MP.state(u, prof(u), id)).table;
const id = 'bj1';
await MP.bjSitPack('a', prof('a'), id, { seat: 0 }); await MP.bjSitPack('b', prof('b'), id, { seat: 1 });
for (let i = 0; i < 20; i++) { let T; for (const u of ['a', 'b']) T = await st(u, id); if (T.phase === 'bet' && T.left > 12000) break; adv(4000); }
const a0 = await bal('a'), b0 = await bal('b'), w0 = await bal('w');
await MP.bjBetPack('a', id, { bet: 2000, rid: 'x1' }); await MP.bjBetPack('b', id, { bet: 1000, rid: 'x2' });
await MP.bjBehindPack('w', prof('w'), id, { seat: 0, bet: 1000, rid: 'x3' });
{ const d = await getDoc('mpt', id); d.data.shoe.cards.push(...['5c', '9s', 'Th', 'Kd', '7d', '6h'].reverse()); await putDoc('mpt', id, d.data); }   // a: T+6=16, b: K+5? order a,b,dealer,a,b,dealer
adv(16000); let T = await st('a', id);
ok(T.phase === 'play' && T.options?.includes('surrender'), 'live: Surrender is offered on the first two cards', JSON.stringify([T.phase, T.options]));
ok(bjHint(T.seats[0].hands[0].cards, T.dealer[0], T.options) === 'surrender', 'the tip says Surrender on hard 16 against a 10', bjHint(T.seats[0].hands[0].cards, T.dealer[0], T.options));
T = (await MP.bjActPack('a', id, { act: 'surrender', round: T.roundId, turn: T.turnNo, rid: 'y1' })).table;
let B = await st('b', id); ok(B.options && !B.options.includes('surrender') === false, 'b is asked next and can surrender too');
await MP.bjActPack('b', id, { act: 'hit', round: B.roundId, turn: B.turnNo, rid: 'y2' }); B = await st('b', id);
if (B.options) { ok(!B.options.includes('surrender'), 'after a hit Surrender is gone'); await MP.bjActPack('b', id, { act: 'stand', round: B.roundId, turn: B.turnNo, rid: 'y3' }); } else ok(true, 'after a hit Surrender is gone');
T = await st('a', id);
ok(T.phase === 'result' && T.seats[0].hands[0].res === 'surrender', 'the hand ends as "surrender"', T.seats[0].hands[0].res);
ok(await bal('a') === a0 - 1000, 'half the bet comes back (€20 bet → €10 lost)', String(await bal('a') - a0));
ok(await bal('w') === w0 - 500, 'Bet Behind on that seat: half back too', String(await bal('w') - w0));
const h = (await getDoc('tg', 'a')).data.hist[0]; ok(h.stake === 2000 && h.back === 1000 && h.detail.hands[0].result === 'surrender', 'history row: stake €20, back €10, surrender');
// single-player
const solo = async cards => { const d = await getDoc('tg', 's'); d.data.shoe = { id: 'x', cards: [...Array(200).fill('5c'), ...[...cards].reverse()] }; if (d.data.bj) d.data.bj.status = 'done'; await putDoc('tg', 's', d.data); return (await TB.bjDeal('s', { bet: 1000, k: 'k' + clock++ })).round; };
{ const s0 = await bal('s'); let r = await solo(['Th', '9s', '6h', '8d']);
  ok(r.status === 'play' && r.options.includes('surrender'), 'solo: Surrender offered', r.options.join());
  r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'surrender' })).round;
  ok(r.status === 'done' && r.hands[0].result === 'surrender' && r.back === 500 && await bal('s') === s0 - 500, 'solo: surrender returns €5 of €10', `${r.hands[0].result} ${r.back}`);
  r = await solo(['8h', '9s', '8d', '7d']); ok(r.options.includes('split') && r.options.includes('surrender'), 'solo: a pair can split or surrender');
  r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'split' })).round; ok(!r.options.includes('surrender'), 'solo: no Surrender after a split', r.options.join());
  while (r.status === 'play') r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'stand' })).round;
  r = await solo(['5h', 'As', '6d', 'Kd']); ok(r.ins === 'offer' && !r.options.includes('surrender'), 'solo: with an Ace up, insurance comes first'); r = (await TB.bjAct('s', { id: r.id, seq: r.seq, act: 'noinsure' })).round;
  ok(r.status === 'done', 'solo: dealer Blackjack ends the hand before any Surrender (late surrender)'); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
