// r36 promotions through the real API (dev server on 8765 + admin e2eowner): event tournaments (scores, leaderboard,
// claim once), daily drops (only on chosen slots, never above the day's pool, paid as Bonus), the extra wheel spin after
// N paid spins today, most played, and the admin validation of the settings.
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); j._s = r.status; return j; };
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
ok(!!at, 'admin signs in');
const mk = async p => { const u = p + Date.now().toString(36).slice(-6); const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token; await post('/api/admin', { a: 'adjust', id: u, field: 'cash', delta: 2000, reason: 'promo test' }, at); return { u, tok }; };
const A = await mk('pa'), B = await mk('pb');
const me = async t => (await post('/api/play', { a: 'me' }, t)).account;
const spin = (t, game, i) => post('/api/play', { a: 'spin', game, bet: 0.2, useFree: false, nonce: 'p' + i + Math.random().toString(36).slice(2, 10) }, t);
const settle = async () => {};   // a won round stays open for Gamble; the next spin settles it

// ---- admin validation
let r = await post('/api/admin', { a: 'saveSettings', section: 'events', value: [{ name: 'Bad', kind: 'slots', games: ['blazing-sevens'], start: Date.now(), end: Date.now() - 1, prizes: '10' }] }, at);
ok(r._s === 400 && /end must be after/.test(r.error), 'admin: a tournament that ends before it starts is refused', JSON.stringify(r));
r = await post('/api/admin', { a: 'saveSettings', section: 'drops', value: { on: true, games: [], pool: 5, chance: 10, prizes: '1' } }, at);
ok(r._s === 400, 'admin: drops on with no slot are refused');
// ---- set up: a slot tournament ending in 25 s, drops on Blazing Sevens with a €3 pool, extra wheel spin after 5 paid spins
const end = Date.now() + 25000;
r = await post('/api/admin', { a: 'saveSettings', section: 'events', value: [{ id: 'evtest', name: 'Test Cup', kind: 'slots', metric: 'win', games: ['blazing-sevens'], start: Date.now() - 1000, end, prizes: '10, 5', minStake: 0.2 }] }, at);
ok(r._s === 200, 'admin: tournament saved', JSON.stringify(r).slice(0, 200));
r = await post('/api/admin', { a: 'saveSettings', section: 'drops', value: { on: true, games: ['blazing-sevens'], pool: 3, chance: 10, prizes: '1', minStake: 0.2 } }, at);
ok(r._s === 200, 'admin: drops saved');
const sw = (await post('/api/admin', { a: 'settings' }, at)).settings.wheel;
r = await post('/api/admin', { a: 'saveSettings', section: 'wheel', value: { ...sw, extraAfter: 5 } }, at);
ok(r._s === 200, 'admin: extra wheel spin after 5 paid spins');
await new Promise(z => setTimeout(z, 16000));          // the settings cache on the server is 15 s

// ---- player A: spins on the tournament/drop slot; B: a few spins on another slot (not in the tournament)
const bonus0 = (await me(A.tok)).bonus; let drops = 0, dropSum = 0, n = 0;
for (let i = 0; i < 120; i++) { const s = await spin(A.tok, 'blazing-sevens', i); if (s.error) { await settle(A.tok); continue; } n++; if (s.drop) { drops++; dropSum += s.drop.amount; } await settle(A.tok); }
const bonus1 = (await me(A.tok)).bonus;
ok(n > 50, 'player A played paid spins', String(n));
ok(drops >= 1 && Math.round(dropSum * 100) / 100 <= 3, `drops: ${drops} drop(s) worth €${dropSum.toFixed(2)}, never above the €3 pool`);
ok(bonus1 - bonus0 >= dropSum - 0.001, 'drops: paid as Bonus on the account', `${bonus0} → ${bonus1}`);
for (let i = 0; i < 6; i++) { await spin(B.tok, 'lucky-lemons', 1000 + i); await settle(B.tok); }
let P = await post('/api/play', { a: 'promos' }, A.tok);
const ev = P.events.find(e => e.id === 'evtest');
ok(ev && ev.status === 'live' && ev.me && ev.me.rank === 1, 'tournament: A is ranked while it is live', JSON.stringify(ev?.me));
ok(!ev.top.some(x => x.name.startsWith('pb')), 'tournament: spins on other slots do not count');
ok(P.drops.on && P.drops.left <= 3 && P.drops.left >= 0 && Array.isArray(P.drops.log), 'drops state: pool left and the latest drops', JSON.stringify(P.drops).slice(0, 160));
ok(P.drops.log.every(x => x.name.includes('*')), 'drops log: names are masked');
r = await post('/api/play', { a: 'eventClaim', id: 'evtest' }, A.tok);
ok(r._s === 409, 'claim refused while the tournament is live');
// ---- extra wheel spin
let acc = await me(A.tok);
ok(acc.wheelX && acc.wheelX.n >= 5, 'wheel: paid spins today are counted', JSON.stringify(acc.wheelX));
r = await post('/api/play', { a: 'wheel' }, A.tok); ok(!r.error, 'wheel: the normal daily spin', r.error);
r = await post('/api/play', { a: 'wheel' }, A.tok); ok(!r.error, 'wheel: the extra spin after enough paid spins', r.error);
r = await post('/api/play', { a: 'wheel' }, A.tok); ok(r._s >= 400, 'wheel: only one extra spin per day');
// ---- the end of the tournament: claim once
await new Promise(z => setTimeout(z, Math.max(0, end - Date.now() + 500)));
const b2 = (await me(A.tok)).bonus;
r = await post('/api/play', { a: 'eventClaim', id: 'evtest' }, A.tok);
ok(r.prize === 10 && Math.round((r.account.bonus - b2) * 100) / 100 === 10, '1st place claims €10 as Bonus', JSON.stringify(r).slice(0, 200));
r = await post('/api/play', { a: 'eventClaim', id: 'evtest' }, A.tok); ok(r._s === 409, 'claimed only once');
r = await post('/api/play', { a: 'eventClaim', id: 'evtest' }, B.tok); ok(r._s === 409, 'a player who did not place gets nothing');
P = await post('/api/play', { a: 'promos' });
ok(Array.isArray(P.events) && P.popular && Array.isArray(P.popular.week), 'promos answers without signing in (most played included)');
// clean up: drops off, no tournaments, extra spin default
await post('/api/admin', { a: 'saveSettings', section: 'events', value: [] }, at);
await post('/api/admin', { a: 'saveSettings', section: 'drops', value: { on: false, games: [], pool: 200, chance: 150, prizes: '0.5,1,2,5,10,25' } }, at);
await post('/api/admin', { a: 'saveSettings', section: 'wheel', value: { ...sw, extraAfter: 100 } }, at);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
