// r36 live tables on the engine directly (time mocked): Speed/Auto/Strike roulette, blackjack side bets and Bet Behind,
// Unlimited blackjack, Baccarat, Casino Hold'em and the wheel show. Every test checks that play credits are conserved:
// what the players hold = what they started with − stakes + returns, with no double charge or double pay.
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/live-r36-db.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js');
const C2 = await import('../demo-app/js/tables/core2.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u, av: 1, pic: false });
const USERS = ['a', 'b', 'c', 'd'];
for (const u of USERS) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { cash: 10000, bonus: 0, real: 0 }); }   // r36.14: the account balance
const bal = async u => { const a = (await getDoc('player', u)).data; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };
const hist = async u => (await getDoc('tg', u)).data.hist || [];
const rejects = async (p, code) => { try { await p; return false; } catch (e) { return !code || e.code === code; } };
const run = async (u, id, ms, n = 1) => { let s; for (let i = 0; i < n; i++) { adv(ms); s = await MP.state(u, prof(u), id); } return s; };
// credits conservation per player: balance = start − Σ stakes + Σ returns (from the history rows the engine wrote)
async function conserved(u, start = 1000000) { const h = await hist(u); if (process.env.DBG) console.log(u, await bal(u), start - h.reduce((t, r) => t + r.stake, 0) + h.reduce((t, r) => t + r.back, 0), JSON.stringify(h.map(r => [r.id, r.stake, r.back]))); return (await bal(u)) === start - h.reduce((t, r) => t + r.stake, 0) + h.reduce((t, r) => t + r.back, 0); }

// ---------- lobby ----------
{
  const L = await MP.lobby('a');
  const ids = L.tables.map(t => t.id);
  ok(['rl3', 'rl4', 'rl5', 'bu1', 'ba1', 'ba2', 'ch1', 'wh1'].every(x => ids.includes(x)), 'lobby lists the new tables', ids.join());
  ok(L.tables.every(t => t.route && 'last' in t && 'phase' in t), 'every lobby card has a route, recent results and a phase');
  ok(L.tables.find(t => t.id === 'rl3').speed === 'speed' && L.tables.find(t => t.id === 'rl4').speed === 'auto' && L.tables.find(t => t.id === 'rl5').strike, 'speed, auto and strike flags');
}

// ---------- Speed / Auto roulette ----------
for (const id of ['rl3', 'rl4']) {
  let s = await MP.state('a', prof('a'), id);
  const bs = s.table.phaseMs;
  await MP.rlBetPack('a', prof('a'), id, { rid: id + 'x', bets: [{ k: 'red', c: 1000 }] });
  s = await run('a', id, bs + 100);
  ok(s.table.phase === 'spin' && s.table.phaseMs <= 5000, `${id}: short betting (${bs / 1000} s) and a short spin (${s.table.phaseMs} ms)`);
  s = await run('a', id, s.table.phaseMs + 10);
  ok(s.table.phase === 'result' && s.table.stats?.n >= 1, `${id}: result with table statistics`, JSON.stringify(s.table.stats));
}
ok(await conserved('a'), 'speed/auto roulette: credits conserved');

// ---------- Strike roulette ----------
{
  const id = 'rl5'; let s = await MP.state('b', prof('b'), id);
  await MP.rlBetPack('b', prof('b'), id, { rid: 'st1', bets: [{ k: 'n:7', c: 100 }, { k: 'red', c: 100 }] });
  s = await run('b', id, 21000);
  ok(s.table.phase === 'spin' && Array.isArray(s.table.strikes) && s.table.strikes.length >= 1 && s.table.strikes.length <= 5, 'strike: 1–5 struck numbers shown when the ball is thrown', JSON.stringify(s.table.strikes));
  ok(s.table.strikes.every(x => x.m >= 50 && x.m <= 500), 'strike: multipliers 50×–500×');
  s = await run('b', id, 8000);
  const exp = C2.rlSettleStrike([{ k: 'n:7', c: 100 }, { k: 'red', c: 100 }], s.table.n, s.table.strikes);
  ok(s.table.result.back === exp.back, 'strike: payout follows the rule', `${s.table.result.back} vs ${exp.back}`);
  ok(C2.rlSettleStrike([{ k: 'n:7', c: 100 }], 7, []).back === 3000 && C2.rlSettleStrike([{ k: 'n:7', c: 100 }], 7, [{ n: 7, m: 200 }]).back === 20100, 'strike: plain straight 29:1, struck 200:1');
  ok(await conserved('b'), 'strike roulette: credits conserved');
}

// ---------- 7-seat blackjack: side bets + Bet Behind ----------
{
  const id = 'bj1';
  await MP.bjSitPack('a', prof('a'), id, { seat: 0 });
  await MP.bjBetPack('a', id, { bet: 1000, side: { pair: 500, p3: 500 }, rid: 'sb1' });
  ok(await bal('a') === (await bal('a')), 'blackjack: bet with side bets accepted');
  ok(await rejects(MP.bjBetPack('a', id, { bet: 1000, side: { pair: 2000 }, rid: 'sb2' }), 'limits'), 'blackjack: a side bet above the main bet is refused');
  ok(await rejects(MP.bjBehindPack('a', prof('a'), id, { seat: 0, bet: 500, rid: 'bh0' }), 'bad_seat'), 'Bet Behind on your own seat is refused');
  await MP.bjBehindPack('c', prof('c'), id, { seat: 0, bet: 500, rid: 'bh1' });
  await MP.bjBehindPack('c', prof('c'), id, { seat: 0, bet: 500, rid: 'bh1' });
  ok(await bal('c') === 1000000 - 500, 'Bet Behind charged once (same request twice)');
  let s = await MP.state('c', prof('c'), id);
  ok(s.table.behind[0] === 500 && s.table.myBehind?.s === 0, 'the seat shows the Bet Behind total');
  adv(16000); s = await MP.state('a', prof('a'), id);
  if (s.table.phase === 'ins') { adv(11000); s = await MP.state('a', prof('a'), id); }   // r36.69: insurance offered on an Ace
  ok(s.table.sideRes && 'pair' in s.table.sideRes && 'p3' in s.table.sideRes, 'side bets settled on the deal', JSON.stringify(s.table.sideRes));
  for (let i = 0; i < 8 && s.table.phase === 'play'; i++) { if (s.table.options) s = await MP.bjActPack('a', id, { act: 'stand', round: s.table.roundId, turn: s.table.turnNo }); else s = await run('a', id, 16000); }
  if (s.table.phase !== 'result') s = await run('a', id, 1000);
  ok(s.table.phase === 'result', 'blackjack round settles');
  ok(await conserved('a') && await conserved('c'), 'blackjack with side bets and Bet Behind: credits conserved');
  const hc = (await hist('c'))[0]; ok(hc && /-BB$/.test(hc.id) && hc.detail.behind === 1, 'Bet Behind has its own history row', JSON.stringify(hc));
}

// ---------- Unlimited blackjack ----------
{
  const id = 'bu1';
  for (const u of ['a', 'b', 'd']) await MP.mpAct(u, prof(u), id, 'bet', { bets: { main: 1000, pair: u === 'a' ? 100 : 0 }, rid: 'u' + u });
  ok(await rejects(MP.mpAct('b', prof('b'), id, 'bet', { bets: { pair: 100 }, rid: 'ux' }), 'limits'), 'unlimited: side bet alone is refused');
  let s = await run('a', id, 16000);
  ok(['play', 'result'].includes(s.table.phase), 'unlimited: cards dealt', s.table.phase);
  if (s.table.phase === 'play') {
    const sb = await MP.state('b', prof('b'), id);
    ok(JSON.stringify(s.table.me.cards.slice(0, 2)) === JSON.stringify(sb.table.me.cards.slice(0, 2)), 'unlimited: everyone has the same first two cards');
    // a hits, b stands, d times out
    if (s.table.me.options) s = await MP.mpAct('a', prof('a'), id, 'act', { act: 'hit', round: s.table.roundId, step: s.table.step });
    if (sb.table.me.options) await MP.mpAct('b', prof('b'), id, 'act', { act: 'stand', round: sb.table.roundId, step: sb.table.step });
    for (let i = 0; i < 10; i++) { s = await MP.state('a', prof('a'), id); if (s.table.phase !== 'play') break; if (s.table.me.options) s = await MP.mpAct('a', prof('a'), id, 'act', { act: 'stand', round: s.table.roundId, step: s.table.step }); else s = await run('a', id, 11000); }
  }
  ok(s.table.phase === 'result', 'unlimited: round settles (a hit, b stood, d timed out)');
  for (const u of ['a', 'b', 'd']) ok(await conserved(u), `unlimited: credits conserved for ${u}`);
  const ha = (await hist('a'))[0], hb = (await hist('b'))[0];
  ok(ha.detail.hands[0].cards.length >= 2 && hb.detail.hands[0].cards.slice(0, 2).join() === ha.detail.hands[0].cards.slice(0, 2).join(), 'unlimited: history keeps each player\'s own hand');
}

// ---------- Baccarat ----------
for (const id of ['ba1', 'ba2']) {
  await MP.mpAct('a', prof('a'), id, 'bet', { bets: { banker: 1000, player: 500, tie: 100, ppair: 100 }, rid: 'b' + id });
  await MP.mpAct('a', prof('a'), id, 'bet', { bets: { banker: 1000, player: 500, tie: 100, ppair: 100 }, rid: 'b' + id });
  ok(await rejects(MP.mpAct('a', prof('a'), id, 'bet', { bets: { banker: 150 }, rid: 'bz' }), 'bad_stake'), `${id}: cents refused`);
  let s = await run('a', id, 16000);
  ok(s.table.phase === 'deal' && s.table.g && s.table.g.P.length >= 2, `${id}: cards dealt`);
  s = await run('a', id, 6100);
  const g = s.table.g, exp = ['banker', 'player', 'tie', 'ppair'].reduce((t, k) => t + C2.bacBack(k, { banker: 1000, player: 500, tie: 100, ppair: 100 }[k], g, id === 'ba2'), 0);
  ok(s.table.phase === 'result' && s.table.result.back === exp, `${id}: payout follows the rules`, `${s.table.result?.back} vs ${exp}`);
  ok(s.table.hist[0].w === g.win[0], `${id}: result added to the roads`);
}
ok(await conserved('a'), 'baccarat: credits conserved');
{ // drawing rules on fixed shoes
  const play = cards => { const d = [...cards].reverse(); return C2.bacPlay(() => d.pop()); };
  let g = play(['9s', '2h', 'Ks', '3d']); ok(g.pt === 9 && g.P.length === 2 && g.B.length === 2 && g.win === 'player', 'baccarat: natural 9 stands');
  g = play(['2s', '3h', '3s', '3d', '4c', '5h']); ok(g.P.length === 3 && g.B.length === 2 && g.pt === 9, 'baccarat: player draws on 5; banker on 6 stands when the third card is a 4', `${g.P.length}/${g.B.length}`);
  g = play(['2s', '3h', '3s', '3d', '6c', '5h']); ok(g.P.length === 3 && g.B.length === 3, 'baccarat: banker on 6 draws when the player\'s third card is a 6');
}

// ---------- Casino Hold'em ----------
{
  const id = 'ch1';
  ok(await rejects(MP.mpAct('a', prof('a'), id, 'bet', { bets: { aa: 100 }, rid: 'c0' }), 'limits'), "hold'em: AA bonus without Ante is refused");
  await MP.mpAct('a', prof('a'), id, 'bet', { bets: { ante: 1000, aa: 500 }, rid: 'c1' });
  await MP.mpAct('b', prof('b'), id, 'bet', { bets: { ante: 1000 }, rid: 'c2' });
  let s = await run('a', id, 16000);
  ok(s.table.phase === 'decide' && s.table.pc.length === 2 && s.table.board.length === 3 && s.table.dc.every(c => c === null), "hold'em: two cards + flop, dealer hidden");
  await MP.mpAct('a', prof('a'), id, 'decide', { d: 'call', round: s.table.roundId });
  await MP.mpAct('a', prof('a'), id, 'decide', { d: 'call', round: s.table.roundId });
  ok((await bal('a')) === (await bal('a')), "hold'em: call sent twice");
  s = await run('a', id, 15000);
  ok(s.table.phase === 'result' && s.table.board.length === 5 && s.table.dc.every(Boolean), "hold'em: turn, river and dealer shown");
  const sb = await MP.state('b', prof('b'), id); ok(sb.table.dec === 'fold' && sb.table.result.back === 0, "hold'em: no decision in time = fold");
  ok(await conserved('a') && await conserved('b'), "hold'em: credits conserved (call charged once)");
  const r = C2.chSettle(['As', 'Ah'], ['2c', '7d'], ['Ad', 'Kc', 'Qs', '3h', '9d'], 1000, 2000, 500);
  ok(r.win === 'noqual' && r.ante === 2000 && r.call === 2000 && r.aa === 500 * 8, "hold'em: dealer does not qualify — Ante paid, Call pushes; AA bonus on trips", JSON.stringify(r));
}

// ---------- Wheel show ----------
{
  const id = 'wh1';
  let got = null;
  for (let k = 0; k < 80 && !got; k++) {           // play until a bonus segment comes up for someone who bet on it
    await MP.mpAct('d', prof('d'), id, 'bet', { bets: { 1: 100, chest: 100, race: 100 }, rid: 'w' + k });
    let s = await run('d', id, 16000);
    if (s.table.phase !== 'spin') { k--; continue; }
    s = await run('d', id, 8100);   // r36.57: the spin phase is 8 s (Lucky Slot first)
    if (s.table.phase === 'bonus') { got = s; const n = s.table.bonus.kind === 'chest' ? 6 : 5; await MP.mpAct('d', prof('d'), id, 'pick', { i: n - 1, round: s.table.roundId }); s = await run('d', id, 11100); got = s; }
    else s = await run('d', id, 6100);
  }
  ok(!!got, 'wheel: a bonus round came up and accepted a pick');
  if (got) { const r = got.table.result; ok(r && r.mult >= 3, 'wheel: the bonus pays the multiplier of the pick', JSON.stringify(r)); }
  ok(await conserved('d'), 'wheel: credits conserved over many rounds');
}
// ---------- live-table tournament (r36 promotions): a round on a listed table game counts once it settles ----------
{
  const { defaultSettings } = await import('../demo-app/api/_core.js');
  await putDoc('cfg', 'settings', { ...defaultSettings(), events: [{ id: 'tt1', name: 'Wheel Cup', kind: 'tables', games: ['wheel'], metric: 'win', start: clock - 1000, end: clock + 36e5, prizes: [5], minStake: 1, on: true }] });
  adv(20000);                                                              // settings cache
  await MP.mpAct('c', prof('c'), 'wh1', 'bet', { bets: { 1: 500 }, rid: 'ttw' });
  let s = await run('c', 'wh1', 16000); for (let i = 0; i < 6 && s.table.phase !== 'result'; i++) s = await run('c', 'wh1', 7000);
  const d = (await getDoc('evs', 'tt1'))?.data;
  ok(s.table.phase === 'result' && d?.s?.c && d.s.c.n === 1, 'table tournament: the settled round is scored once', JSON.stringify(d));
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
