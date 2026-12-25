// VIP cashback: the server tracks the week's staked and won totals; last week's net loss pays out once at the tier rate, capped.
process.env.VGD_LOCAL_FILE = '/tmp/vgd-cb-' + Date.now() + '.json';
import http from 'node:http';
const { default: handler } = await import('../demo-app/api/play.js');
const core = await import('../demo-app/api/_core.js');
const srv = http.createServer((q, s) => handler(q, s)).listen(0); const BASE = 'http://localhost:' + srv.address().port;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (body, tok) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const u = 'cb' + Date.now() % 1e6; const reg = await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }); const tok = reg.token;
let r = await post({ a: 'cashback' }, tok); ok(r.code === 'none', 'nothing to claim at the start', JSON.stringify(r));
const prev = core.weekMon(Date.now() - 7 * 864e5);
await core.update('player', u, a => { a.cb = { wk: prev, out: 1000, in: 200 }; a.vip = 1000; });          // lost 800 last week, Pro tier (2%)
r = await post({ a: 'cashback' }, tok); ok(r.claimed === 16 && r.account.bonus >= 16, 'Pro gets 2% of an 800 net loss = 16', JSON.stringify([r.claimed, r.error]));
r = await post({ a: 'cashback' }, tok); ok(r.code === 'none', 'it pays only once', JSON.stringify(r));
await core.update('player', u, a => { a.cb = { wk: prev, out: 100000, in: 0 }; a.cbPrev = null; a.vip = 100000; });  // Invincible 8% of 100000 = capped
r = await post({ a: 'cashback' }, tok); ok(r.claimed === 100, 'the weekly cap is 100', JSON.stringify([r.claimed, r.error]));
await core.update('player', u, a => { a.cb = { wk: core.weekMon(Date.now() - 21 * 864e5), out: 1000, in: 0 }; a.cbPrev = null; });
r = await post({ a: 'cashback' }, tok); ok(r.code === 'none', 'older weeks are not paid', JSON.stringify(r));
await core.update('player', u, a => { a.cb = { wk: prev, out: 500, in: 900 }; a.cbPrev = null; });
r = await post({ a: 'cashback' }, tok); ok(r.code === 'none', 'a winning week pays nothing', JSON.stringify(r));
const a2 = {}; core.cbRoll(a2); core.debit({ ...a2, cash: 10, bonus: 0, real: 0 }, 1);
const a3 = { cash: 10, bonus: 0, real: 0 }; core.debit(a3, 2.5); core.creditWin(a3, 1); ok(a3.cb.out === 2.5 && a3.cb.in === 1, 'debit and wins feed the weekly totals', JSON.stringify(a3.cb));
console.log(`\n${pass} passed, ${fail} failed`); srv.close(); process.exit(fail ? 1 : 0);
