// Admin daily report: active players, rounds, stake and measured RTP per game against the design target; deviation alerts (admin only).
import assert from 'node:assert/strict';
process.env.VGD_LOCAL_FILE = '/tmp/dayreport-' + Date.now() + '.json';
const { targetRtp, rtpStatus, buildDailyReport, MIN_SPINS } = await import('../demo-app/api/_dayreport.js');
const core = await import('../demo-app/api/_core.js');
const { default: handler } = await import('../demo-app/api/admin.js');
let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + (e.message || e).split('\n')[0]); } };

await ok('targets: engine5 math 96%, v2 games 95.5%, scaled by the owner payout setting', () => {
  assert.equal(targetRtp('golden-book'), 0.96); assert.equal(targetRtp('royal-crown-40'), 0.955); assert.equal(targetRtp('golden-book', 95), 0.912);
});
await ok('status: too few rounds → "few"; inside the band → ok; far above → high; far below → low', () => {
  assert.equal(rtpStatus({ spins: MIN_SPINS - 1, stake: 100, win: 500 }, .96).status, 'few');
  assert.equal(rtpStatus({ spins: 20000, stake: 20000, win: 19300 }, .96).status, 'ok');
  assert.equal(rtpStatus({ spins: 20000, stake: 20000, win: 25000 }, .96, 'med').status, 'high');
  assert.equal(rtpStatus({ spins: 20000, stake: 20000, win: 12000 }, .96, 'med').status, 'low');
  assert.equal(rtpStatus({ spins: 1000, stake: 1000, win: 1100 }, .96, 'high').status, 'ok');    // ordinary luck on a volatile game is not an alert
});
const rep = (day, games) => ({ totals: games.reduce((t, g) => ({ spins: t.spins + g.spins, stake: t.stake + g.stake, win: t.win + g.win, players: 7, registrations: 1 }), { spins: 0, stake: 0, win: 0 }), games, days: [{ day, spins: 5, players: 2, stake: 10, win: 9 }] });
const info = id => ({ title: id.toUpperCase(), vol: 'med', payout: 100 });
const built = buildDailyReport({ day: '2026-12-14', info,
  dayRep: rep('2026-12-14', [{ game: 'golden-book', spins: 600, stake: 600, win: 580, players: 4 }, { game: 'sweet-tumble', spins: 100, stake: 100, win: 300, players: 2 }]),
  weekRep: rep('2026-12-14', [{ game: 'golden-book', spins: 9000, stake: 9000, win: 8650, players: 6 }, { game: 'sweet-tumble', spins: 12000, stake: 12000, win: 20000, players: 5 }]) });
await ok('report: totals, per-game rows sorted by stake, measured RTP', () => {
  assert.equal(built.totals.rounds, 700); assert.equal(built.totals.stake, 700); assert.equal(built.totals.rtp, 1.2571); assert.equal(built.games[0].game, 'golden-book');
  assert.equal(built.games[0].rtp, 0.9667); assert.equal(built.games[0].target, 0.96); assert.equal(built.games[1].status, 'few');
});
await ok('alerts come from the 7-day sample: sweet-tumble is far above target, golden-book is fine', () => {
  assert.equal(built.alerts.length, 1); assert.equal(built.alerts[0].game, 'sweet-tumble'); assert.equal(built.alerts[0].kind, 'high');
});
// through the real admin handler (local store): needs a logged-in admin, support role is refused
const mkAdmin = async (name, role) => { await core.putDoc('admin', name, { username: name, role, created: Date.now() }); return core.newSession('admin', name, 1); };
const post = async (token, b) => { let out = { status: 0, body: null }; const req = { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: b }; const res = { statusCode: 0, setHeader() {}, getHeader() {}, end(t) { out.status = this.statusCode; try { out.body = JSON.parse(t); } catch { out.body = t; } } }; await handler(req, res); return out; };
const owner = await mkAdmin('t-admin', 'admin'), sup = await mkAdmin('t-support', 'support');
await core.call('events_add', { rows: Array.from({ length: 6000 }, (_, i) => ({ kind: 'spin', username: 'u' + (i % 5), game: 'sweet-tumble', stake: 1, win: i % 2 ? 4 : 0 })) });
await ok('support role cannot open the daily report', async () => { const r = await post(sup, { a: 'dailyReport' }); assert.equal(r.status, 403); });
await ok('admin gets today\'s report with 5 active players and 6000 rounds', async () => { const r = await post(owner, { a: 'dailyReport' }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.totals.players, 5); assert.equal(r.body.totals.rounds, 6000); assert.equal(r.body.games[0].game, 'sweet-tumble'); assert.equal(r.body.games[0].rtp, 2); });
await ok('a bad day string falls back to today instead of failing', async () => { const r = await post(owner, { a: 'dailyReport', day: 'nonsense' }); assert.equal(r.status, 200); assert.equal(r.body.day, new Date().toISOString().slice(0, 10)); });
await ok('alerts: raised once per game and day, a second run adds nothing', async () => { const a = await post(owner, { a: 'dailyAlerts' }); assert.equal(a.body.found, 1); assert.equal(a.body.raised, 1); const b = await post(owner, { a: 'dailyAlerts' }); assert.equal(b.body.raised, 0); const al = await post(owner, { a: 'alerts' }); assert.equal(al.body.rows.filter(x => x.source === 'RTP').length, 1); assert.match(al.body.rows.find(x => x.source === 'RTP').reason, /above the design target/); });
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
