// Server part of tests/vegas-golden-bells-40.mjs, in its own process: the math is changed for the test before the first
// round (Bells on every cell, every Bell a MINI), so a spin always starts the bonus with 20 jackpot Bells.
process.env.VGD_LOCAL_FILE = '/tmp/vgb40-' + Date.now() + '.json';
import http from 'node:http';
const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { JACKPOTS } = await import('../demo-app/js/data.js');
const id = 'vegas-golden-bells-40', T = MATH[id];
T.weights.base = T.weights.base.map(() => ({ goldbell: 1 }));
T.hold.prizes = [{ kind: 'jackpot', value: 0, label: 'MINI', level: 'mini', w: 1 }];
const ok = (c, m, d = '') => console.log((c ? 'PASS' : 'FAIL') + '\t' + m + '\t' + (c ? '' : d));
const { default: handler } = await import('../demo-app/api/play.js');
const core = await import('../demo-app/api/_core.js');
const srv = http.createServer((q, s) => handler(q, s)).listen(0); const BASE = 'http://localhost:' + srv.address().port;
const post = async (body, tok) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const u = 'gb' + Date.now() % 1e6, tok = (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
await core.update('player', u, x => { x.cash = 1000; x.bonus = 0; });
await core.poolUpdate(p => { p.bell.mini = 321.45; });
const r = await post({ a: 'spin', game: id, bet: 2, nonce: 'n' + Date.now() }, tok);
const P = (await post({ a: 'pools' })).pools.bell;
ok(r.round?.pools?.length === 20 && r.jackpots?.length === 20 && r.jackpots[0].amount === 321.45 && r.jackpots.slice(1).every(j => j.amount === JACKPOTS.bell.seed.mini), '20 MINI Bells: the first pays the meter (€321.45), each next one the seed it went back to', JSON.stringify(r.jackpots?.slice(0, 2)) + ' ' + (r.error || ''));
const sumJ = Math.round(r.jackpots.reduce((t, j) => t + j.amount, 0) * 100) / 100;
ok(Math.abs(r.account.cash + r.account.bonus - (1000 - 2 + r.total + sumJ)) < 0.02, `the balance gets the bonus (€${r.total}) and the jackpots (€${sumJ})`, JSON.stringify({ cash: r.account.cash, total: r.total, sumJ }));
ok(Math.abs(P.mini - (JACKPOTS.bell.seed.mini + 2 * 0.001)) < 0.011, 'the MINI meter is back at its seed (plus this spin\'s share)', P.mini);
{ const s0 = await core.settings(true); s0.games[id] = { ...s0.games[id], jackpot: 'none' }; await core.putDoc('cfg', 'settings', s0); await core.settings(true); }
const r3 = await post({ a: 'spin', game: id, bet: 2, nonce: 'm' + Date.now() }, tok);
ok(r3.jackpots?.length === 20 && r3.jackpots.every(j => j.amount === 40), 'a game moved to "no jackpot" pays fixed amounts instead (MINI = 20× the stake)', JSON.stringify(r3.jackpots?.[0]) + (r3.error || ''));
srv.close();

process.exit(0);
