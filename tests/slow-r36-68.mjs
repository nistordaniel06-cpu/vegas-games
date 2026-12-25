// r36.68: slow slot rounds are kept (timings only) and shown in the admin panel; the admin "Live now" tab shows who is at
// the live tables and what is staked. Needs the dev servers on :8765 (casino) and :8766 (admin).
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import './age-patch.mjs';
const BASE = 'http://localhost:8765', ADMIN = 'http://localhost:8766';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const mk = base => async (u, b, t) => (await fetch(base + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async (post, p) => { const n = p + Date.now() % 1e7; return { n, t: (await post('/api/play', { a: 'register', username: n, email: n + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token }; };
// 1) a server whose storage answers slowly (300 ms a call): the round is noted with the calls it waited for
const FILE = '/tmp/slow68-' + Date.now() + '.json', root = new URL('..', import.meta.url).pathname;
const srv = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8771'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE, VGD_LOCAL_LAG: '300' } });
await new Promise(r => setTimeout(r, 1500));
try {
  const post = mk('http://localhost:8771'), { n, t } = await reg(post, 'sl');
  const games = (await post('/api/play', { a: 'pub' })).games, gid = Array.isArray(games) ? games[0].id : Object.keys(games)[0];
  const r = await post('/api/play', { a: 'spin', game: gid, bet: 0.2, nonce: 'slow68-' + Date.now() }, t);
  ok(!r.error && r.srvMs > 1200, 'the spin answer carries the server time', JSON.stringify(r.error || r.srvMs));
  await post('/api/play', { a: 'diag', net: 4100, srv: r.srvMs, game: gid, conn: '4g' }, t);
  await post('/api/play', { a: 'diag', net: 900, srv: 100, game: gid }, t);          // not slow: ignored
  await new Promise(r => setTimeout(r, 2500));
  const rows = Object.values(JSON.parse(fs.readFileSync(FILE, 'utf8')).docs).find(d => d.col === 'diag' && d.id === 'slow')?.data.rows || [];
  const s = rows.find(x => x.kind === 'server'), c = rows.find(x => x.kind === 'client');
  ok(s && s.u === n && s.total > 1200 && s.n >= 4 && s.top.length === 3 && /^(get|put|events_add)/.test(s.top[0]), 'a slow round is kept with its phases and slowest storage calls', JSON.stringify(s));
  ok(c && c.total === 4100 && c.srv === r.srvMs && c.conn === '4g', 'the phone’s report (4.1 s waited) is kept beside it', JSON.stringify(c));
  ok(rows.length === 2 && !JSON.stringify(rows).includes('grid') && !JSON.stringify(rows).includes('win'), 'a fast round is not listed; nothing about results is stored', String(rows.length));
} finally { srv.kill(); try { fs.unlinkSync(FILE); } catch {} }
// 2) admin panel: Live now
const post = mk(BASE), P1 = await reg(post, 'lv'), P2 = await reg(post, 'lw');
await post('/api/table', { a: 'mpBjSit', table: 'bj1', seat: 4 }, P1.t);
for (let i = 0; i < 40; i++) { const T = (await post('/api/table', { a: 'mpState', table: 'bj1' }, P1.t)).table; if (T.phase === 'bet') break; await new Promise(r => setTimeout(r, 1000)); }
await post('/api/table', { a: 'mpBjBet', table: 'bj1', bet: 2500, rid: 'r' + Date.now() }, P1.t);
await post('/api/table', { a: 'mpState', table: 'rl1' }, P2.t);
await post('/api/play', { a: 'diag', net: 3300, srv: 240, game: 'test-game', conn: '3g' }, P1.t); await new Promise(r => setTimeout(r, 600));
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const L = (await post('/api/admin', { a: 'liveTables' }, at)).tables, bj = L.find(t => t.id === 'bj1');
ok(bj.staked === 2500 && bj.bettors === 1 && bj.seats === 9 && bj.players.includes(P1.n), 'admin data: Vegas 21 shows €25 staked by 1 of 9 seats', JSON.stringify({ s: bj.staked, b: bj.bettors, seats: bj.seats }));
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
await P.goto(ADMIN + '/#/tables/now'); await P.waitForTimeout(800);
if (await P.locator('input[type=password]').count()) { await P.fill('input[name=u], input[autocomplete=username], input[type=text]', 'e2eowner'); await P.fill('input[type=password]', 'Owner123x'); await P.keyboard.press('Enter'); }
await P.waitForSelector('[data-now] table', { timeout: 10000 });
const txt = await P.locator('[data-now]').innerText();
ok(/Vegas 21[\s\S]*1\/9[\s\S]*25[.,]00/.test(txt) && txt.includes(P1.n), 'the "Live now" tab lists the table with its player, seats and stake', txt.slice(0, 200));
ok(/players/.test(await P.textContent('[data-nowat]')), 'the header sums players and stakes');
const st = await P.locator('[data-slow]').innerText();
ok(st.includes('test-game') && /3\.3 s/.test(st) && /0\.2 s/.test(st) && st.includes('3g'), 'slow rounds are listed with phone and server time', st.slice(0, 200));
await post('/api/table', { a: 'mpBjLeave', table: 'bj1' }, P1.t);
await P.waitForFunction(n => !document.querySelector('[data-now]').innerText.includes(n), P1.n, { timeout: 30000 }).catch(() => {});
ok(!(await P.locator('[data-now]').innerText()).includes(P1.n), 'the list refreshes by itself (the player left)');
ok((await P.textContent('.notice')).includes('account balance'), 'the outdated "Demo credits" notice is corrected');
await P.screenshot({ path: '/tmp/s60/admin-now.png', fullPage: true });
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
