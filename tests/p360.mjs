// r31 (9): admin "Player 360" — search, profile, rounds with pagination, limits, missions, VIP, notes (admin+), CSV export, audit trail, masked IBAN.
// API checks go through the real HTTP handler; the UI check drives the admin panel (:8766) against the casino API (:8765). Emulation (Chrome, Pixel 7), fictional data.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const FILE = '/tmp/p360-' + Date.now() + '.json'; process.env.VGD_LOCAL_FILE = FILE;
const core = await import('../demo-app/api/_core.js');
const mkAdmin = async (u, role, pw) => { const salt = core.randHex(16); await core.putDoc('admin', u, { username: u, role, created: Date.now(), salt, pass: await core.hashPw(pw, salt) }); };
await mkAdmin('p3admin', 'admin', 'Admin12345x'); await mkAdmin('p3support', 'support', 'Support12345x'); await mkAdmin('p3owner', 'owner', 'Owner12345xx');
const now = Date.now(), s = await core.settings();
const mk = async (id, extra = {}) => { const salt = core.randHex(16); await core.putDoc('player', id, { username: id, email: id + '@example.test', display: extra.display || id, created: now - 864e5 * 9, status: 'active', blockReason: '', cash: 120.5, bonus: 10, freeSpins: 3, fsStake: 0.2, vip: 0, favorites: [], missions: {}, wheel: {}, daily: {}, days: [], jpGames: [], credits: [], limits: { daily: 0, weekly: 0, monthly: 0, pending: null }, reminder: 0, breakUntil: 0, excludedUntil: 0, notes: [], welcome: true, avatar: 1, lastSeen: now - 6e4, adminNotes: [], salt, pass: 'x', ...extra }); };
const m0 = s.missions[0];
await mk('anca77', { display: 'Anca V', vip: 1234.5, limits: { daily: 50, weekly: 200, monthly: 500, pending: null }, reminder: 30, tlim: { day: new Date().toISOString().slice(0, 10), cur: 120, next: 120 }, tplay: { day: new Date().toISOString().slice(0, 10), ms: 25 * 6e4 }, payout: { holder: 'Anca Vasile', iban: 'RO49AAAA1B31007593840000' }, missions: { [m0.id]: { started: now - 6e4, progress: 3, seen: [], days: [] } }, adminNotes: [{ at: now - 1e5, by: 'p3owner', text: 'Asked for a higher limit' }] });
await mk('bogdan');
// 60 rounds for anca77 (some bonus), plus 4 plus one formula-named round for bogdan that must not appear for anca77
await core.call('events_add', { rows: [...Array.from({ length: 60 }, (_, i) => ({ kind: 'spin', username: 'anca77', game: i % 2 ? 'sweet-tumble' : 'golden-book', stake: 1, win: i % 5 === 0 ? 4 : 0, meta: i === 7 ? { bought: true } : {} })), ...Array.from({ length: 4 }, () => ({ kind: 'spin', username: 'bogdan', game: 'sweet-tumble', stake: 1, win: 0 })), { kind: 'spin', username: 'bogdan', game: '=HYPERLINK("x")', stake: 1, win: 0 }, { kind: 'bonus', username: 'anca77', amount: 5, meta: { why: 'Welcome package' } }] });
let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const root = new URL('..', import.meta.url).pathname;
const srvA = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8765'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE } });
const srv = spawn('node', [root + 'tests/serve.mjs', root + 'admin-app', '8766', root + 'demo-app'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE } });
await new Promise(r => setTimeout(r, 1500));
const call = async (tok, a, args = {}) => { const r = await fetch('http://localhost:8765/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ a, ...args }) }); return { status: r.status, j: await r.json() }; };
const tokOf = async (u, pw) => (await call(null, 'login', { username: u, password: pw })).j.token;
const [tA, tS] = [await tokOf('p3admin', 'Admin12345x'), await tokOf('p3support', 'Support12345x')];
const auditFor = async act => (await call(tA, 'audit', {})).j.rows.filter(r => r.action === act);

// ---------- API ----------
await ok('search by exact id, by alias and by email part all find the player', async () => {
  for (const q of ['anca77', 'Anca V', 'anca77@exa']) { const r = await call(tS, 'p360Search', { q }); assert.equal(r.status, 200); assert.ok(r.j.rows.some(x => x.id === 'anca77'), q); }
  assert.equal((await call(tS, 'p360Search', { q: 'zzzz-nobody' })).j.rows.length, 0);
  assert.equal((await call(tS, 'p360Search', { q: 'a' })).status, 400);
});
await ok('search needs a login', async () => assert.equal((await call(null, 'p360Search', { q: 'anca77' })).status, 401));
const P = (await call(tA, 'p360', { id: 'anca77' })).j;
await ok('profile: wallet, totals, limits, VIP level, missions, last bonuses', async () => {
  assert.equal(P.profile.username, 'anca77'); assert.equal(P.wallet.cash, 120.5); assert.equal(P.totals.rounds, 60); assert.equal(P.totals.staked, 60); assert.equal(P.totals.won, 48);
  assert.deepEqual(P.limits.topup, { daily: 50, weekly: 200, monthly: 500 }); assert.equal(P.limits.reminderMin, 30); assert.equal(P.limits.timeLimitMin, 120); assert.equal(P.limits.playedTodayMin, 25);
  assert.equal(P.vip.points, 1234.5); assert.ok(P.vip.tier.name); assert.equal(P.missions.length, 1); assert.equal(P.missions[0].progress, 3); assert.equal(P.bonuses[0].amount, 5);
  assert.equal(P.badges.stored, false);
});
await ok('the IBAN is masked for every role, in the page data and nowhere in full', async () => {
  const S = (await call(tS, 'p360', { id: 'anca77' })).j;
  for (const d of [P, S]) { assert.match(d.payout.iban, /^RO49 •••• 0000$/); assert.ok(!JSON.stringify(d).includes('AAAA1B31007593840000')); }
});
await ok('rounds: 25 per page, only this player, cursor paging reaches all 60 without repeats', async () => {
  assert.equal(P.rounds.rows.length, 25); assert.ok(P.rounds.rows.every(r => r.kind === 'spin'));
  let ids = P.rounds.rows.map(r => r.id), next = P.rounds.next, pages = 1;
  while (next) { const r = (await call(tA, 'p360Rounds', { id: 'anca77', before: next })).j; ids.push(...r.rows.map(x => x.id)); next = r.next; pages++; }
  assert.equal(ids.length, 60); assert.equal(new Set(ids).size, 60); assert.equal(pages, 3); assert.ok(ids.every((v, i) => !i || v < ids[i - 1]), 'newest first');
});
await ok('a bought-bonus round is flagged', async () => { const all = [...P.rounds.rows]; let n = P.rounds.next; while (n) { const r = (await call(tA, 'p360Rounds', { id: 'anca77', before: n })).j; all.push(...r.rows); n = r.next; } assert.equal(all.filter(r => r.bonus).length, 1); });
await ok('support: sees the profile but gets no internal notes and cannot write one', async () => {
  const S = (await call(tS, 'p360', { id: 'anca77' })).j;
  assert.equal(S.notes, null); assert.equal(S.canNotes, false); assert.equal(S.canExport, false); assert.ok(!JSON.stringify(S).includes('higher limit'));
  const w = await call(tS, 'p360Note', { id: 'anca77', text: 'sneaky' }); assert.equal(w.status, 403);
  assert.equal((await call(tS, 'p360Export', { id: 'anca77' })).status, 403);
});
await ok('admin: reads and writes notes; the note is stored with the author', async () => {
  assert.equal(P.notes.length, 1); assert.equal(P.canNotes, true);
  const w = await call(tA, 'p360Note', { id: 'anca77', text: 'Called the player back' }); assert.equal(w.status, 200); assert.equal(w.j.notes[0].text, 'Called the player back'); assert.equal(w.j.notes[0].by, 'p3admin'); assert.equal(w.j.notes.length, 2);
  assert.equal((await call(tA, 'p360Note', { id: 'anca77', text: '   ' })).status, 400);
  assert.equal((await call(tA, 'p360Note', { id: 'nobody', text: 'x' })).status, 404);
});
await ok('CSV export: 60 rows plus header, correct sums, formulas defused', async () => {
  const r = (await call(tA, 'p360Export', { id: 'anca77' })).j; const lines = r.csv.trim().split('\n');
  assert.equal(r.rows, 60); assert.equal(lines.length, 61); assert.equal(lines[0], 'id,at,type,game,stake,win,net,bonus_round');
  assert.equal(lines.slice(1).reduce((s, l) => s + Number(l.split(',')[5]), 0), 48); assert.ok(!lines.slice(1).join('\n').includes('bogdan'));
  assert.equal(r.name, 'player-anca77-rounds.csv');
});
await ok('a game name that looks like a formula is exported safely', async () => {
  const r = (await call(tA, 'p360Export', { id: 'bogdan' })).j; assert.match(r.csv.trim().split('\n')[1], /,"'=HYPERLINK\(""x""\)",/);
});
await ok('every read and write left an audit entry (search, view, rounds page, note, export), nothing logged for the denied calls', async () => {
  for (const [act, min] of [['p360_search', 4], ['p360_view', 3], ['p360_rounds', 2], ['p360_note', 1], ['p360_export', 2]]) assert.ok((await auditFor(act)).length >= min, act);
  assert.ok(!(await auditFor('p360_note')).some(r => r.admin === 'p3support')); assert.ok(!(await auditFor('p360_export')).some(r => r.admin === 'p3support'));
  const v = (await auditFor('p360_view'))[0]; assert.equal(v.target, 'anca77'); assert.ok(['p3admin', 'p3support'].includes(v.admin));
});
await ok('unknown player gives a clean 404', async () => { assert.equal((await call(tA, 'p360', { id: 'nobody' })).status, 404); assert.equal((await call(tA, 'p360Rounds', { id: 'nobody' })).status, 404); });

// ---------- UI ----------
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
const login = async (u, pw, hash) => { const c = await b.newContext({ ...devices['Pixel 7'], acceptDownloads: true }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:8766/#/${hash}`); await p.waitForTimeout(800); await p.fill('input[autocomplete=username], [data-f] #u', u); await p.fill('input[type=password]', pw); await p.locator('button:has-text("Sign in")').first().click(); await p.waitForTimeout(1500); return p; };
const a = await login('p3admin', 'Admin12345x', 'p360');
await ok('Player 360 is in the menu and opens on the search box', async () => { assert.equal(await a.locator('a[href="#/p360"]').count(), 1); assert.ok(await a.locator('[data-p3-q]').isVisible()); });
await a.fill('[data-p3-q]', 'Anca V'); await a.locator('[data-p3-form] button').click(); await a.waitForSelector('[data-p3-hit]');
await ok('searching by alias lists the player; clicking opens the profile', async () => { await a.locator('[data-p3-hit]').first().click(); await a.waitForSelector('[data-p3-head]'); assert.match(await a.locator('[data-p3-head]').innerText(), /anca77/); });
await ok('profile shows wallet, limits, VIP level, mission progress and the masked IBAN', async () => {
  assert.match(await a.locator('[data-p3-kpis]').innerText(), /120[.,]50/); assert.match(await a.locator('[data-p3-limits]').innerText(), /30 min[\s\S]*2 h · 25 min/);
  assert.match(await a.locator('[data-p3-vip]').innerText(), /1[,. ]?235/); assert.match(await a.locator('[data-p3-missions]').innerText(), /3 \/ /);
  const iban = await a.locator('[data-p3-iban]').innerText(); assert.match(iban, /RO49 •••• 0000/); assert.ok(!(await a.content()).includes('AAAA1B31007593840000'));
});
await ok('rounds table loads 25, then "Older rounds" adds more until 60 and hides itself', async () => {
  assert.equal(await a.locator('[data-p3-round]').count(), 25);
  await a.locator('[data-p3-more]').click(); await a.waitForFunction(() => document.querySelectorAll('[data-p3-round]').length === 50); await a.locator('[data-p3-more]').click(); await a.waitForFunction(() => document.querySelectorAll('[data-p3-round]').length === 60);
  assert.ok(await a.locator('[data-p3-more]').isHidden()); assert.match(await a.locator('[data-p3-count]').innerText(), /60 shown/);
});
await ok('the admin can add a note and sees it at once', async () => { await a.fill('[data-p3-ntext]', 'UI note: verified by phone'); await a.locator('[data-p3-nform] button').click(); await a.waitForFunction(() => /UI note: verified by phone/.test(document.querySelector('[data-p3-nlist]').innerText)); assert.equal(await a.locator('[data-p3-note]').count(), 3); });
await ok('Export CSV downloads the rounds file', async () => { const [d] = await Promise.all([a.waitForEvent('download'), a.locator('[data-p3-csv]').click()]); assert.equal(d.suggestedFilename(), 'player-anca77-rounds.csv'); const fs = await import('node:fs'); assert.equal(fs.readFileSync(await d.path(), 'utf8').trim().split('\n').length, 61); });
await ok('on a phone the page does not scroll sideways and the limit values are on screen', async () => { const o = await a.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, r: document.querySelector('[data-p3-limits] td.r').getBoundingClientRect().right })); assert.ok(o.sw <= o.cw + 1, `scrollWidth ${o.sw} > ${o.cw}`); assert.ok(o.r <= o.cw, 'value right edge ' + o.r); });
await a.screenshot({ path: '/tmp/s30/p360-admin.png', fullPage: true });
const sp = await login('p3support', 'Support12345x', 'p360/anca77'); await sp.waitForSelector('[data-p3-head]');
await ok('support sees the profile and rounds but no notes box, no CSV button', async () => { assert.ok(await sp.locator('[data-p3-nolock]').isVisible()); assert.equal(await sp.locator('[data-p3-nform]').count(), 0); assert.equal(await sp.locator('[data-p3-csv]').count(), 0); assert.ok(!(await sp.content()).includes('Asked for a higher limit')); assert.equal(await sp.locator('[data-p3-round]').count(), 25); });
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); srvA.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
