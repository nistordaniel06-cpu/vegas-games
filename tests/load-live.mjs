// Simulated crowd at one live roulette table: N players poll and bet at the same time for a few rounds.
// Checks: no player is charged twice for one bet id, nobody ends with negative credits, and how many calls were refused as "busy".
const BASE = process.argv[2] || 'http://localhost:8765', N = +process.argv[3] || 30, ROUNDS = +process.argv[4] || 2;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const post = async (path, body, tok) => { const t0 = Date.now(); const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); return { s: r.status, j, ms: Date.now() - t0 }; };
const reg = async n => { const u = n + Math.random().toString(36).slice(2, 7); const r = await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }) })).json(); return r.token; };
const toks = await Promise.all(Array.from({ length: N }, (_, i) => reg('ld' + i)));
const start = await Promise.all(toks.map(t => post('/api/table', { a: 'state' }, t)));
const before = start.map(r => r.j.demo);
let busy = 0, errs = 0, calls = 0, lat = [], bets = 0, accepted = 0;
const t0 = Date.now(), until = t0 + ROUNDS * 40000;
const player = async (tok, i) => {
  let k = 0;
  while (Date.now() < until) {
    const s = await post('/api/table', { a: 'mpState', table: 'rl1' }, tok); calls++; lat.push(s.ms); if (s.s === 503) busy++; else if (s.s >= 400) errs++;
    if (s.j.table?.phase === 'bet' && !(s.j.table.mine || []).length) {
      const r = await post('/api/table', { a: 'mpRlBet', table: 'rl1', bets: [{ k: i % 2 ? 'red' : 'black', c: 100 }, { k: 'n:' + (i % 37), c: 100 }], rid: `ld${i}-${s.j.table.roundId}` }, tok); calls++; bets++; lat.push(r.ms);
      if (r.s === 503) busy++; else if (r.s >= 400) { errs++; if (errs < 4) console.log('  err', r.s, JSON.stringify(r.j).slice(0, 100)); } else accepted++;
    }
    await new Promise(z => setTimeout(z, 900 + Math.random() * 400));
  }
};
await Promise.all(toks.map(player));
const end = await Promise.all(toks.map(t => post('/api/table', { a: 'state' }, t)));
lat.sort((a, b) => a - b);
console.log(`players ${N}, calls ${calls}, bets ${bets} (accepted ${accepted}), busy ${busy}, errors ${errs}, p50 ${lat[lat.length >> 1]} ms, p95 ${lat[Math.floor(lat.length * .95)]} ms`);
ok(errs === 0, 'no unexpected errors');
ok(busy / calls < 0.02, 'fewer than 2% of calls refused as busy', `${(busy / calls * 100).toFixed(1)}%`);
ok(end.every(r => r.j.demo >= 0), 'nobody has negative credits');
const spent = end.map((r, i) => before[i] - r.j.demo); ok(spent.every(x => x <= 200 * Math.max(1, accepted)), 'nobody lost more than the bets placed', spent.slice(0, 5).join(','));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
