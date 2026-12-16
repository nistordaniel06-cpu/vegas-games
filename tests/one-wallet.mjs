// r36.14: one wallet — the table games (solo roulette and blackjack, live tables) play from the account balance
// (Cash, then Bonus, as the slots); the old table play credits are ignored; a win keeps the withdrawable share of the
// stake that produced it. Engine-level test on a local database, time mocked for the live table.
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/one-wallet-db.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const TB = await import('../demo-app/api/_tables.js'), MP = await import('../demo-app/api/_mp.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const acc = async u => (await getDoc('player', u)).data;
const cents = a => Math.round(((a.cash || 0) + (a.bonus || 0)) * 100);
const prof = u => ({ name: u, av: 1, pic: false });
// old play credits still in the table doc must not count
await putDoc('tg', 'ann', { demo: 84500, px: [], seats: {}, hist: [] }); await putDoc('player', 'ann', { cash: 50, bonus: 20, real: 50 });
await putDoc('player', 'bob', { cash: 0, bonus: 30, real: 0 });
{
  const w = await TB.walletOf('ann');
  ok(w.demo === 7000 && w.wallet === 'account' && !w.canRefill, 'the table balance is the account (Cash €50 + Bonus €20 = €70); the old €845 play credits are not counted', JSON.stringify(w));
  let r, k = 0; do { r = await TB.rlSpin('ann', { bets: [{ k: 'red', c: 1000 }], k: 'a' + k++ }); } while (r.round.back === 0 && k < 40);
  const a = await acc('ann');
  ok(r.demo === cents(a), 'after a spin the table shows the account balance', JSON.stringify({ demo: r.demo, a }));
  ok(a.real <= a.cash && a.real > 0, 'a win paid with withdrawable Cash stays withdrawable', JSON.stringify(a));
  const g = (await getDoc('tg', 'ann')).data;
  ok(g.demo === undefined, 'the old play credits are removed from the table doc on the next write');
  const short = await TB.rlSpin('ann', { bets: [{ k: 'red', c: 100000 }], k: 'big' }).catch(e => e);
  ok(short.code === 'funds' || short.code === 'limits', 'a stake over the balance is refused', String(short.code));
}
{
  // Bonus plays too (Cash first, then Bonus), and a win from Bonus is not withdrawable
  const b0 = cents(await acc('bob'));
  const r = await TB.bjDeal('bob', { bet: 1000, k: 'b1' });
  const b1 = r.round.status === 'done' ? cents(await acc('bob')) : null;
  ok(r.demo <= b0 - 1000 + (r.round.back || 0) && (await acc('bob')).real === 0, 'blackjack is paid from Bonus when there is no Cash; nothing becomes withdrawable', JSON.stringify({ b0, b1, demo: r.demo }));
}
{
  // live roulette: the stake leaves the account at once, the payout comes back to it with the same withdrawable share
  await putDoc('player', 'cat', { cash: 100, bonus: 0, real: 100 }); await putDoc('player', 'dan', { cash: 100, bonus: 0, real: 0 });
  await putDoc('tg', 'dan', { demo: 100000, px: [], seats: {}, hist: [] });
  const id = 'rl1';
  await MP.state('cat', prof('cat'), id); await MP.state('dan', prof('dan'), id);
  await MP.rlBetPack('cat', prof('cat'), id, { rid: 'c1', bets: [{ k: 'red', c: 2000 }, { k: 'black', c: 2000 }] });
  await MP.rlBetPack('dan', prof('dan'), id, { rid: 'd1', bets: [{ k: 'red', c: 2000 }, { k: 'black', c: 2000 }] });
  ok(cents(await acc('cat')) === 6000 && cents(await acc('dan')) === 6000, 'live roulette: €40 left each account when the bets were placed');
  adv(31000); let s = await MP.state('cat', prof('cat'), id); adv(9000); s = await MP.state('cat', prof('cat'), id); await MP.state('dan', prof('dan'), id);
  const n = s.table.n, c = await acc('cat'), d = await acc('dan');
  const want = n === 0 ? 6000 : 10000;
  ok(cents(c) === want && cents(d) === want, `live roulette: the payout came back to the accounts (n=${n})`, JSON.stringify({ c, d }));
  ok(n === 0 || (Math.abs(c.real - c.cash) < 0.011 && d.real === 0), 'withdrawable share kept: all-withdrawable stake → withdrawable win; play money stake → play money win', JSON.stringify({ c, d }));
  ok((await TB.walletOf('dan')).demo === cents(d), 'old play credits of a live player are ignored');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
