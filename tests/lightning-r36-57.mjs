// r36.57 Lightning Baccarat on the live engine (time mocked): 20% fee charged with the bet, 1–5 Lightning Cards drawn
// when bets close (hidden before), wins multiplied by the Lightning Cards in the winning hand, credits conserved;
// the pure pay rules and a 1M-round simulation of the return (admin/docs figure).
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/lb-r36-57-db.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js');
const C2 = await import('../demo-app/js/tables/core2.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u, av: 1, pic: false });
await putDoc('tg', 'a', { px: [], seats: {}, hist: [] }); await putDoc('player', 'a', { cash: 10000, bonus: 0, real: 0 });
const bal = async u => { const a = (await getDoc('player', u)).data; return Math.round(((a.cash || 0) + (a.bonus || 0)) * 100); };
const hist = async u => (await getDoc('tg', u)).data.hist || [];
const run = async (u, id, ms) => { adv(ms); return MP.state(u, prof(u), id); };
// ---- pure rules
const g = { P: ['7h', '2c'], B: ['5s', '3d'], win: 'player', pt: 9, bt: 8 };
ok(C2.lbBack('player', 1000, g, [{ c: '7h', m: 5 }]) === 6000 && C2.lbBack('player', 1000, g, [{ c: '7s', m: 5 }]) === 2000, 'Player win: 1:1, times the multiplier of a Lightning Card in the hand (exact rank and suit)');
ok(C2.lbBack('player', 1000, g, [{ c: '7h', m: 5 }, { c: '2c', m: 3 }]) === 16000 && C2.lbBack('banker', 1000, g, [{ c: '7h', m: 5 }]) === 0, 'several Lightning Cards multiply together; the losing side gets nothing');
const gb = { P: ['Ks', '4c'], B: ['8d', 'Qh'], win: 'banker' };
ok(C2.lbBack('banker', 1000, gb, []) === 1950 && C2.lbBack('banker', 1000, gb, [{ c: '8d', m: 4 }]) === 4800, 'Banker win: 0.95:1, times the multipliers');
const gt = { P: ['9s', 'Kc'], B: ['9d', 'Jh'], win: 'tie' };
ok(C2.lbBack('tie', 1000, gt, []) === 6000 && C2.lbBack('tie', 1000, gt, [{ c: '9s', m: 2 }, { c: '9d', m: 3 }]) === 31000 && C2.lbBack('player', 1000, gt, [{ c: '9s', m: 8 }]) === 1000, 'Tie 5:1 times the cards of both hands; Player / Banker bets returned on a tie');
ok(C2.lbCost(1000) === 1200 && C2.lbCost(500) === 600, 'the fee is 20% of the bet');
let s = 77; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
let ok5 = true; for (let i = 0; i < 2000; i++) { const l = C2.drawLightning(rnd); if (l.length < 1 || l.length > 5 || new Set(l.map(x => x.c)).size !== l.length || !l.every(x => [2, 3, 4, 5, 8].includes(x.m))) ok5 = false; }
ok(ok5, '1–5 different Lightning Cards a round, multipliers 2/3/4/5/8');
{ const N = 1e6, R = 'A23456789TJQK', S = 'shdc', t = { player: 0, banker: 0, tie: 0 };
  for (let i = 0; i < N; i++) { const lt = C2.drawLightning(rnd), gg = C2.bacPlay(() => R[Math.floor(rnd() * 13)] + S[Math.floor(rnd() * 4)]); for (const k of C2.LB.keys) t[k] += C2.lbBack(k, 100, gg, lt) / 120; }
  const r = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +(v / N).toFixed(4)]));
  ok(r.player > 0.96 && r.player < 0.995 && r.banker > 0.955 && r.banker < 0.985 && r.tie > 0.85 && r.tie < 1.0, 'simulated return per € charged (1M rounds) in the planned range', JSON.stringify(r)); }
// ---- engine
const L = await MP.lobby('a'); ok(L.tables.find(t => t.id === 'ba3')?.lt === true, 'lobby lists Lightning Baccarat with its flag');
let st = await MP.state('a', prof('a'), 'ba3');
ok(st.table.lightning === true && st.table.fee === 0.2 && st.table.lt === null, 'bet phase: the Lightning Cards are not shown yet');
const b0 = await bal('a');
await MP.mpAct('a', prof('a'), 'ba3', 'bet', { bets: { player: 1000, tie: 100, ppair: 500 }, rid: 'l1' });
ok(b0 - (await bal('a')) === 1320, 'charged bets + 20% fee (pair bets do not exist here)', String(b0 - await bal('a')));
let threw = false; try { await MP.mpAct('a', prof('a'), 'ba3', 'bet', { bets: { player: 100, tie: 1000 }, rid: 'l2' }); } catch (e) { threw = e.code === 'limits'; }
ok(threw, 'the Tie bet is at most 5× the main bet');
st = await run('a', 'ba3', 16000);
ok(st.table.phase === 'deal' && Array.isArray(st.table.lt) && st.table.lt.length >= 1, 'when bets close the Lightning Cards are shown', JSON.stringify(st.table.lt));
const lt = st.table.lt, gg = st.table.g;
st = await run('a', 'ba3', 6100);
const want = C2.lbBack('player', 1000, gg, lt) + C2.lbBack('tie', 100, gg, lt);
ok(st.table.phase === 'result' && st.table.result.back === want && st.table.result.staked === 1320, 'paid exactly by the Lightning rules; the round cost includes the fee', JSON.stringify([st.table.result, want]));
for (let k = 0; k < 25; k++) { await run('a', 'ba3', 6100); await MP.mpAct('a', prof('a'), 'ba3', 'bet', { bets: { banker: 500, tie: 100 }, rid: 'k' + k }).catch(() => {}); await run('a', 'ba3', 16000); await run('a', 'ba3', 6100); }
const h = await hist('a'); ok((await bal('a')) === 1000000 - h.reduce((t, r) => t + r.stake, 0) + h.reduce((t, r) => t + r.back, 0) && h.length >= 20, 'credits conserved over many rounds (fee included)', String(h.length));
ok(h.every(r => r.stake % 120 === 0), 'every round cost = bets × 1.2');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
