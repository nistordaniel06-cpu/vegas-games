// r33: admin-only report "bonus slots: observed vs theoretical return" and the secrecy of the simulation data.
// node tests/mech-report.mjs [baseUrl]   (dev server on 8765; e2eowner from tests/mkadmin.mjs)
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).j.token;
const u = 'mr' + Date.now().toString(36).slice(-6);
const ptok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).j.token;
// a few live rounds so the report has something observed
for (let i = 0; i < 30; i++) await post('/api/play', { a: 'spin', game: 'lucky-lemons', bet: 0.2, useFree: true, nonce: 'r' + i + Math.random().toString(36).slice(2, 7) }, ptok);
const r = await post('/api/admin', { a: 'mechReport' }, at);
ok(r.s === 200 && Array.isArray(r.j.rows), 'admin: the report answers', JSON.stringify(r.j).slice(0, 120));
const ids = (r.j.rows || []).map(x => x.game).sort();
ok(ids.length === 18, `the report lists the ${ids.length} slots that have a bonus`, ids.join());
ok((r.j.rows || []).every(x => x.target > 0.9 && x.target < 1 && x.sim && x.sim.rounds >= 10000000 && x.sim.rtp > 0.9 && x.sim.rtp < 1.0), 'every row has the design target and a simulation of at least 10 million rounds');
ok((r.j.rows || []).every(x => ['ok', 'few', 'high', 'low'].includes(x.status)), 'every row has a status');
ok((r.j.rows || []).every(x => Math.abs(x.sim.rtp - x.target) < 3.5 * x.sim.se + 0.012), 'simulated return within the rounding allowance of the target', (r.j.rows || []).map(x => x.game + ' ' + x.sim.rtp).join(' '));
const bad = await post('/api/admin', { a: 'mechReport' }, ptok); ok(bad.s >= 400, 'a player token cannot read the report', String(bad.s));
const anon = await post('/api/admin', { a: 'mechReport' }); ok(anon.s >= 400, 'no token, no report', String(anon.s));
// the simulation file is server-side only
for (const path of ['/api/_sim.js', '/api/_sim', '/docs/sim/lucky-lemons.json']) { const g = await fetch(BASE + path); const t = await g.text(); ok(!(g.ok && /"rtp"|SIM =/.test(t)), `${path} is not served to players`, g.status + ''); }
// players never see a return figure in the game list or the rules sheet payload
const st = await post('/api/play', { a: 'state' }, ptok); ok(!/rtp|return to player/i.test(JSON.stringify(st.j)), 'the player state carries no return figure');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
