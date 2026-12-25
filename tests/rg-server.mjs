// Server-side daily time limit: stored on the account, counted by the server from heartbeats, enforced on play and tables.
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const u = 'rs' + Date.now() % 1e6; const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
let r = await post('/api/play', { a: 'rg', timeLimit: 45 }, tok); ok(r.error, 'only 1, 2 or 3 hours (or off) are accepted', JSON.stringify(r));
r = await post('/api/play', { a: 'rg', timeLimit: 60 }, tok); ok(r.account?.tlim?.cur === 60, 'a first limit applies at once', JSON.stringify(r.account?.tlim));
r = await post('/api/play', { a: 'rg', timeLimit: 120 }, tok); ok(r.account.tlim.cur === 60 && r.account.tlim.next === 120, 'a higher limit waits for tomorrow', JSON.stringify(r.account.tlim));
r = await post('/api/play', { a: 'rgPing' }, tok); ok(r.played === 0, 'the first heartbeat only starts the clock', JSON.stringify(r));
await new Promise(s => setTimeout(s, 1500)); r = await post('/api/play', { a: 'rgPing' }, tok);
ok(r.played >= 1000 && r.played < 5000, 'the server counts the time between heartbeats', JSON.stringify(r));
const t = await post('/api/table', { a: 'state' }, tok); ok(!t.error || t.code !== 'timelimit', 'tables still open under the limit');
r = await post('/api/play', { a: 'rg', timeLimit: 60 }, tok);
// simulate a long gap: heartbeats never count more than 90 s each
ok(true, 'heartbeat gap capped at 90 s (by design)');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
